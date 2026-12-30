import * as THREE from 'three';
import { type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createGltfLoader } from '../meshoptLoader';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getMaterialDef } from '../voxel/MaterialRegistry';
import { VoxelMaterialId, type VoxelMaterialDef } from '../voxel/VoxelTypes';
import { assetUrl } from '../../assetUrl';

/**
 * Project Foundry — Phase 4: Shared Three.js Asset Registry & Cached GLB Loader.
 *
 * Shared across Ruin Runners and Tactics Bell:
 * - Single cached GLTFLoader with deduplicated in-flight & completed asset promises
 * - Shared GPU geometry, material, and texture caching with reference-counted disposal
 * - Skinned mesh instancing via SkeletonUtils.clone (independent skeletons & mixers)
 * - Named animation clips & named equipment attachment sockets (`SwordGrip`, `Socket_*`)
 * - Companion `.meta.json` metadata & MaterialRegistry linkage
 * - Automatic procedural fallback support when a GLB is unavailable
 */

export type FoundryAssetCategory =
  | 'characters'
  | 'creatures'
  | 'architecture'
  | 'vegetation'
  | 'equipment'
  | 'artifacts';

export interface FoundryAssetBounds {
  min: [number, number, number];
  max: [number, number, number];
  size: [number, number, number];
}

export interface FoundryAssetMetadata {
  schemaVersion: string;
  assetId: string;
  category: FoundryAssetCategory;
  blenderVersion: string;
  runtimeUrl: string;
  sourceBlend: string;
  glbBytes: number;
  glbSha256Short: string;
  exportDurationMs: number;
  validation: {
    valid: boolean;
    errors: string[];
    warnings: string[];
    meshCount: number;
    triangleCount: number;
    triangleBudget: number;
    uvMeshCount: number;
    colorAttrMeshCount: number;
    boneCount: number;
    sockets: string[];
    clips: string[];
    materials: string[];
    materialRegistryKeys: string[];
    boundsBlenderZUp: FoundryAssetBounds;
    boundsThreeYUp: FoundryAssetBounds;
  };
  previews?: string[];
  extra?: Record<string, unknown>;
}

export interface FoundryAssetDescriptor {
  assetId: string;
  category: FoundryAssetCategory;
  url: string;
  metaUrl?: string;
  fallbackUrl?: string;
}

export interface FoundryAssetInstance {
  assetId: string;
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  sockets: Map<string, THREE.Object3D>;
  metadata: FoundryAssetMetadata | null;
  materialDefs: VoxelMaterialDef[];
  isFallback: boolean;
  stats: {
    meshCount: number;
    triangleCount: number;
    loadMs: number;
  };
  release: () => void;
}

interface CachedEntry {
  descriptor: FoundryAssetDescriptor;
  gltf: GLTF;
  metadata: FoundryAssetMetadata | null;
  materialDefs: VoxelMaterialDef[];
  meshCount: number;
  triangleCount: number;
  loadMs: number;
  refCount: number;
  disposed: boolean;
}

const REGISTRY_KEY_TO_ID: Record<string, VoxelMaterialId> = {
  Stone: VoxelMaterialId.Stone,
  Timber: VoxelMaterialId.Timber,
  Iron: VoxelMaterialId.Iron,
  Bronze: VoxelMaterialId.Bronze,
  Soil: VoxelMaterialId.Soil,
  Vegetation: VoxelMaterialId.Vegetation,
  Glass: VoxelMaterialId.Glass,
  Crystal: VoxelMaterialId.Crystal,
  Cloth: VoxelMaterialId.Cloth,
};

export const BUILTIN_FOUNDRY_ASSETS: Record<string, FoundryAssetDescriptor> = {
  alina_hero: {
    assetId: 'alina_hero',
    category: 'characters',
    url: assetUrl('/assets/foundry/characters/AlinaCombatV2.glb'),
    metaUrl: assetUrl('/assets/foundry/characters/alina_hero.meta.json'),
    fallbackUrl: assetUrl('/assets/foundry/characters/alina_hero.glb'),
  },
  scavenger_brigand: {
    assetId: 'scavenger_brigand',
    category: 'creatures',
    url: assetUrl('/assets/foundry/creatures/scavenger_brigand_ivb.glb'),
    metaUrl: assetUrl('/assets/foundry/creatures/scavenger_brigand.meta.json'),
    fallbackUrl: assetUrl('/assets/foundry/creatures/scavenger_brigand.glb'),
  },
  tollhouse_waystone_arch: {
    assetId: 'tollhouse_waystone_arch',
    category: 'architecture',
    url: assetUrl('/assets/foundry/architecture/tollhouse_waystone_arch.glb'),
    metaUrl: assetUrl('/assets/foundry/architecture/tollhouse_waystone_arch.meta.json'),
  },
  mossbound_cypress_pine: {
    assetId: 'mossbound_cypress_pine',
    category: 'vegetation',
    url: assetUrl('/assets/foundry/vegetation/mossbound_cypress_pine.glb'),
    metaUrl: assetUrl('/assets/foundry/vegetation/mossbound_cypress_pine.meta.json'),
  },
};

function disposeObjectResources(root: THREE.Object3D, disposeGeoAndMat: boolean) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      obj.skeleton?.dispose();
    }
    if (obj instanceof THREE.Mesh && disposeGeoAndMat) {
      if (obj.geometry) geos.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m) continue;
        mats.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) texs.add(std.map);
        if (std.normalMap) texs.add(std.normalMap);
        if (std.bumpMap) texs.add(std.bumpMap);
        if (std.roughnessMap) texs.add(std.roughnessMap);
        if (std.metalnessMap) texs.add(std.metalnessMap);
        if (std.emissiveMap) texs.add(std.emissiveMap);
      }
    }
  });

  if (disposeGeoAndMat) {
    for (const g of geos) g.dispose();
    for (const t of texs) t.dispose();
    for (const m of mats) m.dispose();
  }
}

function collectSockets(root: THREE.Object3D): Map<string, THREE.Object3D> {
  const sockets = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj.name === 'SwordGrip' || obj.name.startsWith('Socket_')) {
      sockets.set(obj.name, obj);
    }
  });
  return sockets;
}

function measureScene(root: THREE.Object3D): { meshCount: number; triangleCount: number } {
  let meshCount = 0;
  let triangleCount = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      const idx = obj.geometry.getIndex();
      const pos = obj.geometry.getAttribute('position');
      triangleCount += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
    }
  });
  return { meshCount, triangleCount: Math.round(triangleCount) };
}

export type FoundryAssetLoadState = 'idle' | 'loading' | 'ready' | 'failed';

export class FoundryAssetRegistry {
  private readonly loader = createGltfLoader();
  private readonly descriptors = new Map<string, FoundryAssetDescriptor>();
  private readonly inflight = new Map<string, Promise<CachedEntry>>();
  private readonly cache = new Map<string, CachedEntry>();
  private readonly failures = new Map<string, unknown>();
  // Hero / brigand templates are retained for the whole session. Disposing
  // them on every area change was one half of the old-sprite pop-in: the
  // next renderer had to fetch and parse the same GLB again while the
  // legacy sprite was already on screen.
  private readonly retainedAssetIds = new Set(['alina_hero', 'scavenger_brigand']);

  constructor() {
    for (const desc of Object.values(BUILTIN_FOUNDRY_ASSETS)) {
      this.descriptors.set(desc.assetId, desc);
    }
  }

  public register(desc: FoundryAssetDescriptor) {
    this.descriptors.set(desc.assetId, desc);
  }

  public getDescriptor(assetId: string): FoundryAssetDescriptor | undefined {
    return this.descriptors.get(assetId);
  }

  public getRegistryStats() {
    let totalRefs = 0;
    let totalCachedTris = 0;
    for (const e of this.cache.values()) {
      totalRefs += e.refCount;
      totalCachedTris += e.triangleCount;
    }
    return {
      registeredCount: this.descriptors.size,
      cachedCount: this.cache.size,
      activeInstances: totalRefs,
      cachedTriangles: totalCachedTris,
    };
  }

  private async fetchMetadata(metaUrl?: string): Promise<FoundryAssetMetadata | null> {
    if (!metaUrl || typeof fetch === 'undefined') return null;
    try {
      const res = await fetch(metaUrl);
      if (!res.ok) return null;
      return (await res.json()) as FoundryAssetMetadata;
    } catch {
      return null;
    }
  }

  private async loadEntry(assetId: string): Promise<CachedEntry> {
    const existing = this.cache.get(assetId);
    if (existing && !existing.disposed) return existing;

    const pending = this.inflight.get(assetId);
    if (pending) return pending;

    const desc = this.descriptors.get(assetId);
    if (!desc) {
      throw new Error(`FoundryAssetRegistry: Unknown assetId '${assetId}'`);
    }

    const promise = (async () => {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      // Metadata used to be fetched only after the GLB finished, adding a
      // second serial round-trip to the exact window where the sprite
      // fallback was visible. Fetch both together.
      const metadataPromise = this.fetchMetadata(desc.metaUrl);
      let gltf: GLTF;
      try {
        gltf = await this.loader.loadAsync(desc.url);
      } catch (primaryErr) {
        if (desc.fallbackUrl) {
          gltf = await this.loader.loadAsync(desc.fallbackUrl);
        } else {
          throw primaryErr;
        }
      }
      const metadata = await metadataPromise;
      const loadMs =
        Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) /
        100;
      const metrics = measureScene(gltf.scene);

      const materialDefs: VoxelMaterialDef[] = [];
      for (const key of metadata?.validation?.materialRegistryKeys ?? []) {
        const matId = REGISTRY_KEY_TO_ID[key];
        if (matId !== undefined) materialDefs.push(getMaterialDef(matId));
      }

      const entry: CachedEntry = {
        descriptor: desc,
        gltf,
        metadata,
        materialDefs,
        meshCount: metrics.meshCount,
        triangleCount: metrics.triangleCount,
        loadMs,
        refCount: 0,
        disposed: false,
      };
      this.cache.set(assetId, entry);
      this.failures.delete(assetId);
      this.inflight.delete(assetId);
      return entry;
    })();

    this.inflight.set(assetId, promise);
    promise.catch((error) => {
      this.inflight.delete(assetId);
      this.failures.set(assetId, error);
    });
    return promise;
  }

  public getLoadState(assetId: string): FoundryAssetLoadState {
    const entry = this.cache.get(assetId);
    if (entry && !entry.disposed) return 'ready';
    if (this.inflight.has(assetId)) return 'loading';
    if (this.failures.has(assetId)) return 'failed';
    return 'idle';
  }

  /** Starts (or joins) a template load without creating an instance. */
  public async preload(assetId: string): Promise<boolean> {
    if (this.getLoadState(assetId) === 'ready') return true;
    if (this.getLoadState(assetId) === 'failed') return false;
    try {
      await this.loadEntry(assetId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synchronous instantiation from an already-parsed template. This is the
   * pop-in fix for area transitions: when Alina / the brigand was loaded in
   * the previous area, the new renderer can bind the model in its
   * constructor, before the first frame, instead of showing the legacy
   * sprite for the duration of an async promise.
   */
  public instantiateCached(
    assetId: string,
    opts: { castShadow?: boolean; receiveShadow?: boolean; skinned?: boolean } = {}
  ): FoundryAssetInstance | null {
    const entry = this.cache.get(assetId);
    if (!entry || entry.disposed) return null;
    return this.createInstance(entry, opts);
  }

  /**
   * Instantiates a cached GLB asset with proper SkeletonUtils cloning for skinned meshes,
   * independent socket maps, shared GPU geometries/materials, and reference-counted release.
   */
  public async instantiate(
    assetId: string,
    opts: { castShadow?: boolean; receiveShadow?: boolean; skinned?: boolean } = {}
  ): Promise<FoundryAssetInstance> {
    const cached = this.instantiateCached(assetId, opts);
    if (cached) return cached;
    const entry = await this.loadEntry(assetId);
    return this.createInstance(entry, opts);
  }

  private createInstance(
    entry: CachedEntry,
    opts: { castShadow?: boolean; receiveShadow?: boolean; skinned?: boolean } = {}
  ): FoundryAssetInstance {
    entry.refCount++;

    const hasSkinned =
      opts.skinned ??
      (() => {
        let found = false;
        entry.gltf.scene.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) found = true;
        });
        return found;
      })();

    const cloned = hasSkinned
      ? SkeletonUtils.clone(entry.gltf.scene)
      : entry.gltf.scene.clone(true);

    const castShadow = opts.castShadow ?? true;
    const receiveShadow = opts.receiveShadow ?? true;
    cloned.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = castShadow;
        o.receiveShadow = receiveShadow;
        if (o instanceof THREE.SkinnedMesh) {
          o.frustumCulled = false;
        }
      }
    });

    const sockets = collectSockets(cloned);
    let released = false;

    return {
      assetId: entry.descriptor.assetId,
      scene: cloned,
      clips: entry.gltf.animations,
      sockets,
      metadata: entry.metadata,
      materialDefs: entry.materialDefs,
      isFallback: false,
      stats: {
        meshCount: entry.meshCount,
        triangleCount: entry.triangleCount,
        loadMs: entry.loadMs,
      },
      release: () => {
        if (released) return;
        released = true;
        cloned.removeFromParent();
        // Dispose instance skeletons only; shared geometry/materials stay owned by cache!
        disposeObjectResources(cloned, false);
        entry.refCount = Math.max(0, entry.refCount - 1);
      },
    };
  }

  /**
   * Loads a Foundry GLB with an automatic procedural fallback builder so gameplay
   * never breaks if a GLB is offline or missing.
   */
  public async instantiateWithFallback(
    assetId: string,
    createFallback: () => THREE.Object3D,
    opts: { castShadow?: boolean; receiveShadow?: boolean; skinned?: boolean } = {}
  ): Promise<FoundryAssetInstance> {
    try {
      return await this.instantiate(assetId, opts);
    } catch {
      const fb = createFallback();
      const metrics = measureScene(fb);
      let released = false;
      return {
        assetId,
        scene: fb,
        clips: [],
        sockets: collectSockets(fb),
        metadata: null,
        materialDefs: [],
        isFallback: true,
        stats: {
          meshCount: metrics.meshCount,
          triangleCount: metrics.triangleCount,
          loadMs: 0,
        },
        release: () => {
          if (released) return;
          released = true;
          fb.removeFromParent();
          disposeObjectResources(fb, true);
        },
      };
    }
  }

  /** Disposes cached GPU resources for any asset with zero live instances. */
  public disposeUnused(): number {
    let freed = 0;
    for (const [id, entry] of this.cache.entries()) {
      if (this.retainedAssetIds.has(id)) continue;
      if (entry.refCount <= 0) {
        entry.disposed = true;
        disposeObjectResources(entry.gltf.scene, true);
        this.cache.delete(id);
        freed++;
      }
    }
    return freed;
  }

  /** Force-disposes every cached GLB template and GPU resource. */
  public disposeAll() {
    for (const entry of this.cache.values()) {
      entry.disposed = true;
      disposeObjectResources(entry.gltf.scene, true);
    }
    this.cache.clear();
    this.inflight.clear();
    this.failures.clear();
  }
}

export const foundryAssetRegistry = new FoundryAssetRegistry();
