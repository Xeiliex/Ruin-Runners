import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { DamageSeverity } from '../PersistentWorldState';
import { FOUNDRY_DAMAGE_VARIANTS, type FoundryDamageVariantSpec } from './DamageArtwork';
import { assetUrl } from '../assetUrl';

/**
 * Registry-driven optional GLB loader for the 14 approved environmental destruction variants.
 *
 * Strictly optional: gameplay & collision never depend on authored `.glb` presence.
 * Missing, invalid, or failed fetches safely resolve to `status: 'fallback_procedural'`
 * so `SharedDamageArtworkPool` renders seamlessly with zero runtime errors.
 */

export const APPROVED_DAMAGE_FAMILIES = [
  'timber_barricade_dmg',
  'waystone_masonry_dmg',
  'debris_splinter_cluster',
  'debris_stone_rubble',
] as const;

export type ApprovedDamageFamily = (typeof APPROVED_DAMAGE_FAMILIES)[number];

export interface LoadedDamageAssetResult {
  variantId: string;
  assetFamily: string;
  url: string;
  source: 'foundry_glb' | 'procedural_fallback';
  status: 'loaded' | 'cached' | 'fallback_missing' | 'fallback_error';
  payload?: ArrayBuffer;
  error?: string;
}

export type DamageFetchFn = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>;

const BASE_PATH = assetUrl('/assets/foundry/damage');

export const ART_PASS_II_FAMILIES = [
  'crystal_prism_fractured',
  'metal_conduit_worn',
  'bramble_disturbed',
] as const;

export const ALL_FOUNDRY_DAMAGE_VARIANT_IDS = [
  'timber_barricade_dmg_minor',
  'timber_barricade_dmg_moderate',
  'timber_barricade_dmg_severe',
  'timber_barricade_dmg_destroyed',
  'waystone_masonry_dmg_minor',
  'waystone_masonry_dmg_moderate',
  'waystone_masonry_dmg_severe',
  'waystone_masonry_dmg_destroyed',
  'debris_splinter_01',
  'debris_splinter_02',
  'debris_splinter_03',
  'debris_rubble_01',
  'debris_rubble_02',
  'debris_rubble_03',
  // Art Pass II upcoming identifiers (procedural fallback active until supplied)
  'crystal_prism_chipped',
  'crystal_prism_fractured',
  'metal_conduit_dented',
  'metal_bronze_tarnished',
  'bramble_crushed',
  'bramble_desiccated',
] as const;

/** Lists the 6 upcoming Art Pass II variant specs cleanly without changing the 14 Art Pass I assets. */
export function getArtPassIIVariants(): FoundryDamageVariantSpec[] {
  const familySet = new Set<string>(ART_PASS_II_FAMILIES);
  return FOUNDRY_DAMAGE_VARIANTS.filter((v) => familySet.has(v.assetFamily));
}

/** Deterministic Art Pass II variant lookup (Crystal=13, Iron=5, Bronze=6, Vegetation=11). */
export function resolveArtPassIIVariant(
  materialId: 5 | 6 | 11 | 13,
  severity: DamageSeverity
): FoundryDamageVariantSpec | null {
  if (severity === 'intact') return null;
  if (materialId === 5) return getArtPassIIVariants().find((v) => v.variantId === 'metal_conduit_dented') ?? null;
  if (materialId === 6) return getArtPassIIVariants().find((v) => v.variantId === 'metal_bronze_tarnished') ?? null;
  if (materialId === 13) {
    const id = severity === 'minor' || severity === 'moderate' ? 'crystal_prism_chipped' : 'crystal_prism_fractured';
    return getArtPassIIVariants().find((v) => v.variantId === id) ?? null;
  }
  const id = severity === 'minor' || severity === 'moderate' ? 'bramble_crushed' : 'bramble_desiccated';
  return getArtPassIIVariants().find((v) => v.variantId === id) ?? null;
}

/** Lists the 14 approved structural & debris variants (strictly excluding optional secondary kits). */
export function getApprovedFourteenVariants(): FoundryDamageVariantSpec[] {
  const familySet = new Set<string>(APPROVED_DAMAGE_FAMILIES);
  return FOUNDRY_DAMAGE_VARIANTS.filter((v) => familySet.has(v.assetFamily));
}

/** Deterministic structural variant lookup (never mixes debris clusters with standing structures). */
export function resolveStructuralVariant(
  materialId: 1 | 4,
  severity: DamageSeverity
): FoundryDamageVariantSpec | null {
  if (severity === 'intact') return null;
  const family: ApprovedDamageFamily =
    materialId === 4 ? 'timber_barricade_dmg' : 'waystone_masonry_dmg';
  return (
    getApprovedFourteenVariants().find(
      (v) => v.assetFamily === family && v.severity === severity
    ) ?? null
  );
}

/** Deterministic debris cluster selection keyed strictly to integer `scarSeed`. */
export function resolveDebrisVariant(
  materialId: 1 | 4,
  scarSeed: number
): FoundryDamageVariantSpec | null {
  const family: ApprovedDamageFamily =
    materialId === 4 ? 'debris_splinter_cluster' : 'debris_stone_rubble';
  const matches = getApprovedFourteenVariants().filter((v) => v.assetFamily === family);
  if (matches.length === 0) return null;
  return matches[Math.abs(scarSeed) % matches.length];
}

export class FoundryDamageLoader {
  private readonly cache = new Map<string, LoadedDamageAssetResult>();
  private readonly parsedCache = new Map<string, THREE.Group>();
  private readonly inFlight = new Map<string, Promise<LoadedDamageAssetResult>>();
  private readonly parsedInFlight = new Map<string, Promise<THREE.Group | null>>();
  private readonly gltfLoader = new GLTFLoader();
  private readonly fetchFn: DamageFetchFn;
  private generation = 0;

  constructor(fetchFn?: DamageFetchFn) {
    this.fetchFn = fetchFn ?? ((url: string) => fetch(url));
  }

  public getUrl(variantId: string): string {
    return `${BASE_PATH}/${variantId}.glb`;
  }

  public getCacheSize(): number {
    return this.cache.size;
  }

  public async loadVariant(spec: FoundryDamageVariantSpec): Promise<LoadedDamageAssetResult> {
    const cached = this.cache.get(spec.variantId);
    if (cached) return { ...cached, status: 'cached' };

    const pending = this.inFlight.get(spec.variantId);
    if (pending) return pending;

    const url = this.getUrl(spec.variantId);
    const task = (async (): Promise<LoadedDamageAssetResult> => {
      try {
        const res = await this.fetchFn(url);
        if (!res.ok) {
          const miss: LoadedDamageAssetResult = {
            variantId: spec.variantId,
            assetFamily: spec.assetFamily,
            url,
            source: 'procedural_fallback',
            status: 'fallback_missing',
            error: `HTTP ${res.status}`,
          };
          this.cache.set(spec.variantId, miss);
          return miss;
        }
        const buf = await res.arrayBuffer();
        const ok: LoadedDamageAssetResult = {
          variantId: spec.variantId,
          assetFamily: spec.assetFamily,
          url,
          source: 'foundry_glb',
          status: 'loaded',
          payload: buf,
        };
        this.cache.set(spec.variantId, ok);
        return ok;
      } catch (err) {
        const fail: LoadedDamageAssetResult = {
          variantId: spec.variantId,
          assetFamily: spec.assetFamily,
          url,
          source: 'procedural_fallback',
          status: 'fallback_error',
          error: err instanceof Error ? err.message : 'Fetch error',
        };
        this.cache.set(spec.variantId, fail);
        return fail;
      } finally {
        this.inFlight.delete(spec.variantId);
      }
    })();

    this.inFlight.set(spec.variantId, task);
    return task;
  }

  /**
   * Parses a fetched GLB into a validated, reusable Three.js Group template.
   * Rejects empty scenes, missing meshes, or invalid bounds so corrupt assets safely fall back.
   */
  public async loadParsedVariant(spec: FoundryDamageVariantSpec): Promise<THREE.Group | null> {
    const cached = this.parsedCache.get(spec.variantId);
    if (cached) return cached.clone(true);

    const inflight = this.parsedInFlight.get(spec.variantId);
    if (inflight) {
      const tpl = await inflight;
      return tpl ? tpl.clone(true) : null;
    }

    const gen = this.generation;
    const task = (async (): Promise<THREE.Group | null> => {
      const res = await this.loadVariant(spec);
      if (gen !== this.generation || res.source !== 'foundry_glb' || !res.payload) return null;
      return await new Promise<THREE.Group | null>((resolve) => {
        this.gltfLoader.parse(
          res.payload!.slice(0),
          '',
          (gltf) => {
            if (gen !== this.generation) {
              resolve(null);
              return;
            }
            const root = gltf.scene;
            let meshCount = 0;
            root.traverse((obj) => {
              if (obj instanceof THREE.Mesh && obj.geometry && obj.material) {
                meshCount++;
                obj.castShadow = true;
                obj.receiveShadow = true;
              }
            });
            const box = new THREE.Box3().setFromObject(root);
            const validBounds =
              meshCount > 0 &&
              !box.isEmpty() &&
              Number.isFinite(box.min.y) &&
              Number.isFinite(box.max.y);
            if (!validBounds) {
              resolve(null);
              return;
            }
            this.parsedCache.set(spec.variantId, root);
            resolve(root);
          },
          () => resolve(null)
        );
      });
    })().finally(() => {
      this.parsedInFlight.delete(spec.variantId);
    });

    this.parsedInFlight.set(spec.variantId, task);
    const tpl = await task;
    return tpl ? tpl.clone(true) : null;
  }

  public dispose() {
    this.generation += 1;
    const disposedGeo = new Set<THREE.BufferGeometry>();
    const disposedMat = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const;
    for (const root of this.parsedCache.values()) {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeo.has(obj.geometry)) {
            disposedGeo.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !disposedMat.has(m)) {
              disposedMat.add(m);
              const std = m as unknown as Record<string, unknown>;
              for (const slot of texSlots) {
                const tex = std[slot];
                if (tex instanceof THREE.Texture && !disposedTex.has(tex)) {
                  disposedTex.add(tex);
                  tex.dispose();
                }
              }
              m.dispose();
            }
          }
        }
      });
    }
    this.parsedCache.clear();
    this.parsedInFlight.clear();
    this.cache.clear();
    this.inFlight.clear();
  }
}
