import * as THREE from 'three';
import { buildVoxelMesh } from './VoxelMesher';
import {
  applyWeatherMoistureToVoxelMaterials,
  createVoxelBucketMaterials,
  VOXEL_BUCKET_KEYS,
  type VoxelBucketMaterials,
} from './VoxelPalette';
import type {
  VoxelAsset,
  VoxelMaterialDef,
  VoxelMeshStats,
  VoxelPlacement,
} from './VoxelTypes';

type BucketKey = VoxelMaterialDef['bucket'];

export interface VoxelSceneStats {
  uniqueAssets: number;
  placedInstances: number;
  instancedBatches: number;
  totalSolidVoxels: number;
  totalTriangles: number;
  totalDrawCalls: number;
  totalMeshBuildMs: number;
  perAsset: VoxelMeshStats[];
}

/**
 * Shared-geometry & GPU-instanced Three.js renderer for VoxelAssets.
 *
 * - Groups repeated placements of the same `VoxelAsset` automatically into
 *   `THREE.InstancedMesh` batches (1 draw call per PBR bucket across all instances!).
 * - Single placements reuse the cached `BufferGeometry` from `buildVoxelMesh()`.
 * - Shares only 4 calibrated `MeshStandardMaterial` buckets across the entire scene.
 * - Exposes clean `.setVisible()`, `.getStats()`, and `.dispose()` lifecycle hooks.
 */
export class VoxelRenderer {
  public readonly root: THREE.Group;
  private readonly materials: VoxelBucketMaterials;
  private readonly ownedMeshes: Array<THREE.Mesh | THREE.InstancedMesh> = [];
  private stats: VoxelSceneStats = {
    uniqueAssets: 0,
    placedInstances: 0,
    instancedBatches: 0,
    totalSolidVoxels: 0,
    totalTriangles: 0,
    totalDrawCalls: 0,
    totalMeshBuildMs: 0,
    perAsset: [],
  };

  constructor(name = 'VoxelRendererRoot') {
    this.root = new THREE.Group();
    this.root.name = name;
    this.materials = createVoxelBucketMaterials();
  }

  /**
   * Builds and attaches all placements to `this.root`.
   * Repeated assets (>1 placement) automatically use `THREE.InstancedMesh` so
   * draw calls stay tiny even for dense ruin environments.
   */
  public populate(placements: VoxelPlacement[]): VoxelSceneStats {
    this.clearMeshes();

    const grouped = new Map<string, { asset: VoxelAsset; items: VoxelPlacement[] }>();
    for (const p of placements) {
      const key = `${p.asset.meta.id}_r${p.asset.revision}`;
      let entry = grouped.get(key);
      if (!entry) {
        entry = { asset: p.asset, items: [] };
        grouped.set(key, entry);
      }
      entry.items.push(p);
    }

    const dummy = new THREE.Object3D();
    const perAsset: VoxelMeshStats[] = [];
    let totalSolidVoxels = 0;
    let totalTriangles = 0;
    let totalDrawCalls = 0;
    let totalMeshBuildMs = 0;
    let instancedBatches = 0;

    for (const { asset, items } of grouped.values()) {
      const bundle = buildVoxelMesh(asset, true);
      perAsset.push(bundle.stats);
      totalMeshBuildMs += bundle.stats.meshBuildMs;

      const count = items.length;
      const castShadow = items.some((it) => it.castShadow !== false);
      const receiveShadow = items.some((it) => it.receiveShadow !== false);

      totalSolidVoxels += bundle.stats.solidVoxels * count;
      totalTriangles += bundle.stats.triangleCount * count;

      for (const bucket of VOXEL_BUCKET_KEYS) {
        const geo = bundle.geometriesByBucket[bucket];
        if (!geo) continue;

        const mat = this.materials[bucket];
        totalDrawCalls += 1;

        if (count === 1) {
          const it = items[0];
          const mesh = new THREE.Mesh(geo, mat);
          mesh.name = `${asset.meta.id}_${bucket}`;
          mesh.position.set(it.position[0], it.position[1], it.position[2]);
          mesh.rotation.y = it.rotationY ?? 0;
          const s = it.scale ?? 1;
          mesh.scale.set(s, s, s);
          mesh.castShadow = it.castShadow ?? true;
          mesh.receiveShadow = it.receiveShadow ?? true;
          this.root.add(mesh);
          this.ownedMeshes.push(mesh);
        } else {
          const inst = new THREE.InstancedMesh(geo, mat, count);
          inst.name = `${asset.meta.id}_${bucket}_instanced`;
          inst.castShadow = castShadow;
          inst.receiveShadow = receiveShadow;
          for (let i = 0; i < count; i++) {
            const it = items[i];
            dummy.position.set(it.position[0], it.position[1], it.position[2]);
            dummy.rotation.set(0, it.rotationY ?? 0, 0);
            const s = it.scale ?? 1;
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
          this.root.add(inst);
          this.ownedMeshes.push(inst);
          instancedBatches += 1;
        }
      }
    }

    this.stats = {
      uniqueAssets: grouped.size,
      placedInstances: placements.length,
      instancedBatches,
      totalSolidVoxels,
      totalTriangles,
      totalDrawCalls,
      totalMeshBuildMs: Math.round(totalMeshBuildMs * 100) / 100,
      perAsset,
    };
    return this.stats;
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  public setWeatherMoisture(moisture01: number) {
    applyWeatherMoistureToVoxelMaterials(this.materials, moisture01);
  }

  public getStats(): VoxelSceneStats {
    return this.stats;
  }

  private clearMeshes() {
    for (const m of this.ownedMeshes) {
      this.root.remove(m);
      if (m instanceof THREE.InstancedMesh) {
        m.dispose();
      }
    }
    this.ownedMeshes.length = 0;
  }

  public dispose() {
    this.clearMeshes();
    for (const mat of Object.values(this.materials)) {
      mat.dispose();
    }
  }
}
