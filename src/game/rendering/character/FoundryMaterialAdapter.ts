import * as THREE from 'three';
import type { CharacterSurfaceState } from './ModularCharacter';

/**
 * Project Foundry — material adapter for skinned character GLBs.
 *
 * Why this exists: the specialized Alina binder used to replace EVERY skinned
 * mesh's material with one vertex-color, flat-shaded, FrontSide material
 * (matching the canonical Blender faceted look of `AlinaCombatV2.glb`, which
 * ships no materials/textures at all — COLOR_0 only). That silently discarded
 * authored materials: PBR atlas, normal/roughness maps, smooth shading, and
 * double-sided cloth (single-surface cloak backfaces were culled).
 *
 * Adapter rule, per material slot:
 * - Authored material (named slot, any texture map, non-FrontSide, or
 *   transparent): clone it per instance and respect it — maps, roughness /
 *   metalness, side, and the loader's vertexColors flag (set when COLOR_0
 *   exists, per glTF spec multiplication) all survive. Shading is smooth
 *   (glTF has no flat-shading flag; three.js defaults to smooth).
 * - No authored material (unnamed loader default, today's AlinaCombatV2):
 *   the exact legacy material, shared across meshes, so the current model
 *   renders pixel-identical.
 *
 * Cloning matters: `FoundryAssetRegistry` instances share cached materials
 * (SkeletonUtils.clone does not clone materials), so mutating an authored
 * material in place would leak surface tint / hit-flash into every instance
 * and back into the cache. Each adapted material is an instance-owned clone;
 * dispose() releases clones only, never shared textures.
 *
 * Preserved behaviors on BOTH paths:
 * - Environmental surface state (moisture/soot): color tone multiply and
 *   roughness drop, relative to each material's authored base values.
 *   For the legacy material this reproduces the old formula exactly.
 * - Hit-flash: emissive driven to white (same mechanism/intensity as
 *   FoundryEnemy), restored to the authored emissive afterwards.
 */

export interface AdaptedMaterialEntry {
  material: THREE.MeshStandardMaterial;
  /** True when the GLB authored this material; false for the legacy fallback. */
  authored: boolean;
  baseColor: THREE.Color;
  baseRoughness: number;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
}

const LEGACY_PARAMS = {
  vertexColors: true,
  color: new THREE.Color(0.95, 0.96, 1.0),
  roughness: 0.9,
  metalness: 0.02,
  envMapIntensity: 0.14,
  flatShading: true,
  side: THREE.FrontSide,
} as const;

/** True when a GLB material slot carries artist intent worth respecting. */
export function isAuthoredMaterial(mat: THREE.Material | undefined | null): boolean {
  if (!mat) return false;
  if (mat.name && mat.name.trim().length > 0) return true;
  if (mat.side !== THREE.FrontSide) return true;
  if (mat.transparent) return true;
  const std = mat as THREE.MeshStandardMaterial;
  return Boolean(
    std.map ||
      std.normalMap ||
      std.roughnessMap ||
      std.metalnessMap ||
      std.emissiveMap ||
      std.aoMap ||
      std.bumpMap ||
      std.alphaMap
  );
}

export class FoundryMaterialAdapter {
  readonly entries: AdaptedMaterialEntry[] = [];
  private readonly bySource = new Map<THREE.Material, AdaptedMaterialEntry>();
  private legacyEntry: AdaptedMaterialEntry | null = null;
  private hitFlash = 0;

  /**
   * Adapt every skinned mesh under `scene` in place. Returns counts for
   * logging/verification. Non-skinned meshes are untouched.
   */
  adapt(scene: THREE.Object3D): { authored: number; legacy: number } {
    let authored = 0;
    let legacy = 0;
    scene.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const slots = Array.isArray(o.material) ? o.material : [o.material];
      const adapted = slots.map((slot) => {
        const entry = this.adaptSlot(slot);
        if (entry.authored) authored++;
        else legacy++;
        return entry.material;
      });
      o.material = Array.isArray(o.material) ? adapted : adapted[0];
    });
    return { authored, legacy };
  }

  private adaptSlot(slot: THREE.Material): AdaptedMaterialEntry {
    const existing = this.bySource.get(slot);
    if (existing) return existing;

    let entry: AdaptedMaterialEntry;
    if (isAuthoredMaterial(slot) && slot instanceof THREE.MeshStandardMaterial) {
      const mat = slot.clone();
      // glTF carries no flat-shading flag; authored organic models expect
      // smooth normals. Everything else (maps, side, roughness, metalness,
      // vertexColors-from-COLOR_0) is the artist's and stays.
      mat.flatShading = false;
      entry = {
        material: mat,
        authored: true,
        baseColor: mat.color.clone(),
        baseRoughness: mat.roughness,
        baseEmissive: mat.emissive.clone(),
        baseEmissiveIntensity: mat.emissiveIntensity,
      };
    } else {
      // No authored material: exact legacy look, one shared instance.
      if (!this.legacyEntry) {
        const mat = new THREE.MeshStandardMaterial({
          vertexColors: LEGACY_PARAMS.vertexColors,
          color: LEGACY_PARAMS.color.clone(),
          roughness: LEGACY_PARAMS.roughness,
          metalness: LEGACY_PARAMS.metalness,
          envMapIntensity: LEGACY_PARAMS.envMapIntensity,
          flatShading: LEGACY_PARAMS.flatShading,
          side: LEGACY_PARAMS.side,
        });
        this.legacyEntry = {
          material: mat,
          authored: false,
          baseColor: mat.color.clone(),
          baseRoughness: mat.roughness,
          baseEmissive: mat.emissive.clone(),
          baseEmissiveIntensity: mat.emissiveIntensity,
        };
        this.entries.push(this.legacyEntry);
      }
      entry = this.legacyEntry;
    }

    this.bySource.set(slot, entry);
    if (entry.authored) this.entries.push(entry);
    return entry;
  }

  /**
   * Environmental weathering (moisture/soot), relative to authored bases.
   * Legacy material: identical to the pre-adapter formula.
   */
  applySurfaceState(s: Partial<CharacterSurfaceState>) {
    const moisture = s.moisture ?? 0;
    const soot = s.soot ?? 0;
    const tone = 1 - 0.22 * moisture - 0.26 * soot;
    for (const e of this.entries) {
      e.material.color.copy(e.baseColor).multiplyScalar(tone);
      e.material.roughness = THREE.MathUtils.clamp(
        e.baseRoughness - 0.36 * moisture,
        0.05,
        1
      );
    }
  }

  /**
   * Hit-flash 0..1: emissive to white at FoundryEnemy intensity, authored
   * emissive restored at 0. Works on textured materials (emissive color
   * multiplies emissiveMap; with no emissiveMap it is a flat glow).
   */
  setHitFlash(intensity: number) {
    const flash = THREE.MathUtils.clamp(intensity, 0, 1);
    if (flash === this.hitFlash) return;
    this.hitFlash = flash;
    for (const e of this.entries) {
      if (flash > 0) {
        e.material.emissive.setHex(0xffffff);
        e.material.emissiveIntensity = 0.52 * flash;
      } else {
        e.material.emissive.copy(e.baseEmissive);
        e.material.emissiveIntensity = e.baseEmissiveIntensity;
      }
    }
  }

  /** Release instance-owned material clones. Shared textures stay cached. */
  dispose() {
    for (const e of this.entries) e.material.dispose();
    this.entries.length = 0;
    this.bySource.clear();
    this.legacyEntry = null;
  }
}
