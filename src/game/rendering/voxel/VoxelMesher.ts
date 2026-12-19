import * as THREE from 'three';
import { VOXEL_MATERIALS } from './VoxelPalette';
import {
  VoxelMaterialId,
  voxelIndex,
  type VoxelAsset,
  type VoxelMaterialDef,
  type VoxelMeshBundle,
} from './VoxelTypes';

type BucketKey = VoxelMaterialDef['bucket'];

interface BucketBuffers {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

// Smooth 4-level baked voxel corner Ambient Occlusion curve (0 = fully open, 3 = deep crevice)
const AO_CURVE = [1.0, 0.82, 0.65, 0.46];

const tempColor = new THREE.Color();

/**
 * Computes classic 4-neighbor vertex ambient occlusion (0..3) at a quad corner.
 * side1 & side2 are the two edge-adjacent neighbor voxels on the face plane;
 * corner is the diagonal neighbor voxel.
 */
function vertexAoLevel(side1: number, side2: number, corner: number): number {
  if (side1 && side2) return 3;
  return (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
}

/** Deterministic subtle per-voxel micro-variation so adjacent stones breathe organically. */
function stoneMicroShade(x: number, y: number, z: number): number {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  const f = h - Math.floor(h);
  return 0.94 + f * 0.12;
}

const meshCache = new Map<string, VoxelMeshBundle>();

export function clearVoxelMeshCache() {
  for (const bundle of meshCache.values()) {
    for (const geo of Object.values(bundle.geometriesByBucket)) {
      geo?.dispose();
    }
  }
  meshCache.clear();
}

/**
 * High-performance Voxel Mesher implementing:
 * 1. Hidden-face removal (only exposed faces adjacent to air are emitted)
 * 2. Baked 4-neighbor per-vertex Ambient Occlusion (with AO-aware diagonal flip)
 * 3. Material-aware & AO-aware 2D Greedy Meshing (merges coplanar matching faces into single quads)
 * 4. Shared geometry caching keyed by `asset.meta.id` + `asset.revision`
 */
export function buildVoxelMesh(asset: VoxelAsset, useCache = true): VoxelMeshBundle {
  const cacheKey = `${asset.meta.id}_r${asset.revision}`;
  if (useCache) {
    const cached = meshCache.get(cacheKey);
    if (cached) return cached;
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { sx, sy, sz, paletteIndices, materials, palette } = asset;
  const vs = asset.meta.voxelSize;
  const [px, py, pz] = asset.meta.pivot;

  const isOpaque = (x: number, y: number, z: number): number => {
    if (x < 0 || x >= sx || y < 0 || y >= sy || z < 0 || z >= sz) return 0;
    return paletteIndices[voxelIndex(x, y, z, sx, sz)] !== 0 ? 1 : 0;
  };

  let solidVoxels = 0;
  for (let i = 0; i < paletteIndices.length; i++) {
    if (paletteIndices[i] !== 0) solidVoxels++;
  }

  const buckets: Record<BucketKey, BucketBuffers> = {
    matte: { positions: [], normals: [], colors: [], indices: [] },
    damp: { positions: [], normals: [], colors: [], indices: [] },
    metal: { positions: [], normals: [], colors: [], indices: [] },
    emissive: { positions: [], normals: [], colors: [], indices: [] },
    crystal: { positions: [], normals: [], colors: [], indices: [] },
  };

  let culledQuads = 0;
  let mergedQuads = 0;

  const dims = [sx, sy, sz];

  // Sweep all 3 axes (0 = X, 1 = Y, 2 = Z) and both face signs (+1, -1)
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3;
    const v = (d + 2) % 3;
    const dimD = dims[d];
    const dimU = dims[u];
    const dimV = dims[v];

    // Mask packs: paletteIdx (8 bits) | ao0..ao3 (2 bits each = 8 bits) | bucketIdx (2 bits)
    // Using Int32Array avoids per-cell object allocation!
    const mask = new Int32Array(dimU * dimV);
    const cellBucket = new Uint8Array(dimU * dimV);
    const cellMicro = new Float32Array(dimU * dimV);

    const bucketNames: BucketKey[] = ['matte', 'damp', 'metal', 'emissive', 'crystal'];
    const bucketToCode: Record<BucketKey, number> = {
      matte: 0,
      damp: 1,
      metal: 2,
      emissive: 3,
      crystal: 4,
    };

    const coord = [0, 0, 0];
    const q = [0, 0, 0];

    for (const sign of [-1, 1] as const) {
      q[0] = 0;
      q[1] = 0;
      q[2] = 0;
      q[d] = sign;

      const normal = [q[0], q[1], q[2]];

      for (let slice = 0; slice < dimD; slice++) {
        mask.fill(0);
        coord[d] = slice;

        // 1. Build exposed-face mask for this 2D slice with baked corner AO
        for (let j = 0; j < dimV; j++) {
          coord[v] = j;
          for (let i = 0; i < dimU; i++) {
            coord[u] = i;
            const pIdx = paletteIndices[voxelIndex(coord[0], coord[1], coord[2], sx, sz)];
            if (pIdx === 0) continue;

            // Hidden-face culling: skip if neighbor along face normal is opaque
            const nx = coord[0] + q[0];
            const ny = coord[1] + q[1];
            const nz = coord[2] + q[2];
            if (isOpaque(nx, ny, nz)) continue;

            culledQuads++;

            // Sample 8 surrounding voxels on the neighbor plane (nx, ny, nz) for smooth 4-corner AO
            const samplePlane = (du: number, dv: number): number => {
              const sc = [nx, ny, nz];
              sc[u] += du;
              sc[v] += dv;
              return isOpaque(sc[0], sc[1], sc[2]);
            };

            const nU0 = samplePlane(-1, 0);
            const nU1 = samplePlane(1, 0);
            const nV0 = samplePlane(0, -1);
            const nV1 = samplePlane(0, 1);
            const c00 = samplePlane(-1, -1);
            const c10 = samplePlane(1, -1);
            const c11 = samplePlane(1, 1);
            const c01 = samplePlane(-1, 1);

            const ao00 = vertexAoLevel(nU0, nV0, c00);
            const ao10 = vertexAoLevel(nU1, nV0, c10);
            const ao11 = vertexAoLevel(nU1, nV1, c11);
            const ao01 = vertexAoLevel(nU0, nV1, c01);

            const matId = (materials[voxelIndex(coord[0], coord[1], coord[2], sx, sz)] ||
              VoxelMaterialId.Stone) as VoxelMaterialId;
            const bKey = VOXEL_MATERIALS[matId]?.bucket ?? 'matte';
            const bCode = bucketToCode[bKey];

            // Quantize subtle tonal variation on 2x2x2 masonry blocks so greedy meshing merges flats cleanly
            const micro = stoneMicroShade(coord[0] >> 1, coord[1] >> 1, coord[2] >> 1);
            const microBand = micro > 1.0 ? 1 : 0;

            const cellIdx = i + j * dimU;
            mask[cellIdx] =
              pIdx |
              (ao00 << 8) |
              (ao10 << 10) |
              (ao11 << 12) |
              (ao01 << 14) |
              (bCode << 16) |
              (microBand << 19);
            cellBucket[cellIdx] = bCode;
            cellMicro[cellIdx] = microBand === 1 ? 1.03 : 0.96;
          }
        }

        // 2. 2D Greedy Meshing over the slice mask
        for (let j = 0; j < dimV; j++) {
          for (let i = 0; i < dimU; ) {
            const cellIdx = i + j * dimU;
            const key = mask[cellIdx];
            if (key === 0) {
              i++;
              continue;
            }

            // Decode AO corners to ensure greedy expansion only merges along axes with constant AO
            const ao00 = (key >> 8) & 0x3;
            const ao10 = (key >> 10) & 0x3;
            const ao11 = (key >> 12) & 0x3;
            const ao01 = (key >> 14) & 0x3;
            const canMergeU = ao00 === ao10 && ao01 === ao11;
            const canMergeV = ao00 === ao01 && ao10 === ao11;

            // Expand width along U
            let w = 1;
            if (canMergeU) {
              while (i + w < dimU && mask[cellIdx + w] === key) {
                w++;
              }
            }

            // Expand height along V
            let h = 1;
            if (canMergeV) {
              outer: while (j + h < dimV) {
                for (let k = 0; k < w; k++) {
                  if (mask[i + k + (j + h) * dimU] !== key) {
                    break outer;
                  }
                }
                h++;
              }
            }

            // Clear merged region from mask
            for (let l = 0; l < h; l++) {
              for (let k = 0; k < w; k++) {
                mask[i + k + (j + l) * dimU] = 0;
              }
            }

            mergedQuads++;

            // Decode remaining packed attributes
            const pIdx = key & 0xff;
            const bKey = bucketNames[cellBucket[cellIdx]];
            const microShade = cellMicro[cellIdx];
            const buf = buckets[bKey];

            // Compute quad 4 corner coordinates in asset world space
            const base = [0, 0, 0];
            base[d] = slice + (sign > 0 ? 1 : 0);
            base[u] = i;
            base[v] = j;

            const duVec = [0, 0, 0];
            duVec[u] = w;
            const dvVec = [0, 0, 0];
            dvVec[v] = h;

            // 4 corners in (u,v) order: (0,0), (w,0), (w,h), (0,h)
            const cPos: [number, number, number][] = [
              [base[0], base[1], base[2]],
              [base[0] + duVec[0], base[1] + duVec[1], base[2] + duVec[2]],
              [
                base[0] + duVec[0] + dvVec[0],
                base[1] + duVec[1] + dvVec[1],
                base[2] + duVec[2] + dvVec[2],
              ],
              [base[0] + dvVec[0], base[1] + dvVec[1], base[2] + dvVec[2]],
            ];
            const cAo = [AO_CURVE[ao00], AO_CURVE[ao10], AO_CURVE[ao11], AO_CURVE[ao01]];

            // Crisp 3-plane directional face shading inspired by architectural diorama lighting:
            // bright sunlit top (+Y), clear front (+Z), distinct side facets (+X/-X), deep underside (-Y)
            const faceShade =
              d === 1
                ? sign > 0
                  ? 1.09
                  : 0.68
                : d === 2
                  ? sign > 0
                    ? 0.99
                    : 0.81
                  : sign > 0
                    ? 0.91
                    : 0.84;

            const hex = palette[pIdx]?.color ?? 0x777066;
            tempColor.setHex(hex);
            // Convert sRGB palette hex to linear space for vertexColors on MeshStandardMaterial
            tempColor.convertSRGBToLinear();

            const baseVert = buf.positions.length / 3;
            for (let ci = 0; ci < 4; ci++) {
              buf.positions.push(
                (cPos[ci][0] - px) * vs,
                (cPos[ci][1] - py) * vs,
                (cPos[ci][2] - pz) * vs
              );
              buf.normals.push(normal[0], normal[1], normal[2]);
              const shade = cAo[ci] * faceShade * microShade;
              buf.colors.push(tempColor.r * shade, tempColor.g * shade, tempColor.b * shade);
            }

            // Flip quad diagonal based on AO to avoid shading crease artifacts,
            // respecting outward CCW winding for +sign vs -sign faces!
            const flipDiag = ao00 + ao11 > ao10 + ao01;
            if (sign > 0) {
              if (flipDiag) {
                buf.indices.push(
                  baseVert + 1, baseVert + 2, baseVert + 3,
                  baseVert + 1, baseVert + 3, baseVert + 0
                );
              } else {
                buf.indices.push(
                  baseVert + 0, baseVert + 1, baseVert + 2,
                  baseVert + 0, baseVert + 2, baseVert + 3
                );
              }
            } else {
              if (flipDiag) {
                buf.indices.push(
                  baseVert + 1, baseVert + 3, baseVert + 2,
                  baseVert + 1, baseVert + 0, baseVert + 3
                );
              } else {
                buf.indices.push(
                  baseVert + 0, baseVert + 2, baseVert + 1,
                  baseVert + 0, baseVert + 3, baseVert + 2
                );
              }
            }

            i += w;
          }
        }
      }
    }
  }

  const geometriesByBucket: Partial<Record<BucketKey, THREE.BufferGeometry>> = {};
  let totalTris = 0;
  let totalVerts = 0;
  let drawCalls = 0;

  for (const key of ['matte', 'damp', 'metal', 'emissive', 'crystal'] as const) {
    const buf = buckets[key];
    if (buf.indices.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3));
    geo.setIndex(buf.indices);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    geometriesByBucket[key] = geo;
    totalTris += buf.indices.length / 3;
    totalVerts += buf.positions.length / 3;
    drawCalls += 1;
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const reduction = culledQuads > 0 ? ((culledQuads - mergedQuads) / culledQuads) * 100 : 0;

  const bundle: VoxelMeshBundle = {
    assetId: asset.meta.id,
    revision: asset.revision,
    geometriesByBucket,
    stats: {
      assetId: asset.meta.id,
      solidVoxels,
      culledQuads,
      mergedQuads,
      triangleCount: totalTris,
      vertexCount: totalVerts,
      greedyReductionPct: Math.round(reduction * 10) / 10,
      meshBuildMs: Math.round((t1 - t0) * 100) / 100,
      drawCalls,
    },
  };

  if (useCache) {
    meshCache.set(cacheKey, bundle);
  }
  return bundle;
}
