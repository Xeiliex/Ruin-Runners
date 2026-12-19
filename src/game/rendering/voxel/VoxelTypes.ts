import type * as THREE from 'three';

/**
 * Compact material classes for Volumetric HD-2D PBR rendering.
 * Each class maps to calibrated roughness/metalness/emissive behavior
 * so bronze gleams metallically while stone & moss stay natural and tactile.
 */
export const enum VoxelMaterialId {
  Empty = 0,
  Stone = 1,
  DampStone = 2,
  Moss = 3,
  Timber = 4,
  Iron = 5,
  Bronze = 6,
  Verdigris = 7,
  Ember = 8,
  Snow = 9,
  Soil = 10,
  Vegetation = 11,
  Glass = 12,
  Crystal = 13,
  Cloth = 14,
}

export type MaterialImpactKind =
  | 'none'
  | 'stoneDust'
  | 'timberSplinters'
  | 'metalSparks'
  | 'glassShatter'
  | 'foliageScatter'
  | 'soilClods'
  | 'clothTear';

export type WeatheringBehavior = 'none' | 'mossy' | 'oxidize' | 'rot' | 'erode' | 'melt';

export interface VoxelMaterialDef {
  id: VoxelMaterialId;
  name: string;
  /** Physical & gameplay properties (shared once per material ID, never duplicated per voxel). */
  density: number;
  hardness: number;
  fractureResistance: number;
  flammability: number;
  thermalConductivity: number;
  moistureAbsorption: number;
  electricalConductivity: number;
  /** Rendering PBR parameters */
  roughness: number;
  metalness: number;
  emissive?: number;
  emissiveIntensity?: number;
  /** Weathering, impact & configurable game-design affinities */
  weatheringBehavior: WeatheringBehavior;
  impactReaction: MaterialImpactKind;
  resonanceAffinity: number;
  alchemicalEssence?: string;
  /** Bucket used by VoxelMesher to minimize draw calls while preserving distinct PBR response. */
  bucket: 'matte' | 'damp' | 'metal' | 'emissive' | 'crystal';
}

export interface VoxelPaletteEntry {
  /** Linear-ready RGB hex (e.g. 0x6f6658). */
  color: number;
  material: VoxelMaterialId;
}

export interface VoxelAssetMetadata {
  id: string;
  name: string;
  /** World-space size (meters / Three.js units) of a single voxel cube. */
  voxelSize: number;
  /** Asset-local pivot in voxel coordinates (e.g. [sx/2, 0, sz/2] for bottom-center grounding). */
  pivot: [number, number, number];
  destructible: boolean;
  provenance: 'procedural' | 'magicavoxel' | 'external';
  license: string;
}

/**
 * Immutable compact voxel volume stored in flat typed arrays.
 * Index formula: idx = x + z * sx + y * sx * sz
 * Value 0 in `paletteIndices` means empty air.
 */
export interface VoxelAsset {
  meta: VoxelAssetMetadata;
  sx: number;
  sy: number;
  sz: number;
  /** Palette index (1..255) per voxel; 0 = empty. */
  paletteIndices: Uint8Array;
  /** Material class per voxel (mirrors palette entry or local surface override). */
  materials: Uint8Array;
  /** Palette lookup table (index 0 unused/empty). */
  palette: VoxelPaletteEntry[];
  /** Monotonic revision incremented only if a cloned mutable volume is modified. */
  revision: number;
}

export interface VoxelMeshStats {
  assetId: string;
  solidVoxels: number;
  culledQuads: number;
  mergedQuads: number;
  triangleCount: number;
  vertexCount: number;
  greedyReductionPct: number;
  meshBuildMs: number;
  drawCalls: number;
}

export interface VoxelMeshBundle {
  assetId: string;
  revision: number;
  geometriesByBucket: Partial<Record<VoxelMaterialDef['bucket'], THREE.BufferGeometry>>;
  stats: VoxelMeshStats;
}

export interface VoxelPlacement {
  asset: VoxelAsset;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function voxelIndex(x: number, y: number, z: number, sx: number, sz: number): number {
  return x + z * sx + y * sx * sz;
}

/**
 * Mutable builder helper for authoring procedural voxel volumes cleanly
 * before sealing them into an immutable `VoxelAsset`.
 */
export class VoxelVolumeBuilder {
  public readonly sx: number;
  public readonly sy: number;
  public readonly sz: number;
  public readonly paletteIndices: Uint8Array;
  public readonly materials: Uint8Array;
  public readonly palette: VoxelPaletteEntry[];

  constructor(sx: number, sy: number, sz: number, palette: VoxelPaletteEntry[]) {
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    this.palette = palette;
    const total = sx * sy * sz;
    this.paletteIndices = new Uint8Array(total);
    this.materials = new Uint8Array(total);
  }

  public set(x: number, y: number, z: number, paletteIdx: number) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (ix < 0 || ix >= this.sx || iy < 0 || iy >= this.sy || iz < 0 || iz >= this.sz) return;
    const idx = voxelIndex(ix, iy, iz, this.sx, this.sz);
    this.paletteIndices[idx] = paletteIdx;
    this.materials[idx] = paletteIdx === 0 ? VoxelMaterialId.Empty : (this.palette[paletteIdx]?.material ?? VoxelMaterialId.Stone);
  }

  public get(x: number, y: number, z: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (ix < 0 || ix >= this.sx || iy < 0 || iy >= this.sy || iz < 0 || iz >= this.sz) return 0;
    return this.paletteIndices[voxelIndex(ix, iy, iz, this.sx, this.sz)];
  }

  public fillBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    pickPalette: (x: number, y: number, z: number) => number
  ) {
    const minX = Math.max(0, Math.floor(x0));
    const maxX = Math.min(this.sx - 1, Math.floor(x1));
    const minY = Math.max(0, Math.floor(y0));
    const maxY = Math.min(this.sy - 1, Math.floor(y1));
    const minZ = Math.max(0, Math.floor(z0));
    const maxZ = Math.min(this.sz - 1, Math.floor(z1));
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const p = pickPalette(x, y, z);
          if (p >= 0) this.set(x, y, z, p);
        }
      }
    }
  }

  public build(meta: VoxelAssetMetadata): VoxelAsset {
    return {
      meta,
      sx: this.sx,
      sy: this.sy,
      sz: this.sz,
      paletteIndices: this.paletteIndices,
      materials: this.materials,
      palette: this.palette,
      revision: 1,
    };
  }
}
