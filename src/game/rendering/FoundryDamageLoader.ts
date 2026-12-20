import type { DamageSeverity } from '../PersistentWorldState';
import { FOUNDRY_DAMAGE_VARIANTS, type FoundryDamageVariantSpec } from './DamageArtwork';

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

const BASE_PATH = '/assets/foundry/damage';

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
  private readonly inFlight = new Map<string, Promise<LoadedDamageAssetResult>>();
  private readonly fetchFn: DamageFetchFn;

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

  public dispose() {
    this.cache.clear();
    this.inFlight.clear();
  }
}
