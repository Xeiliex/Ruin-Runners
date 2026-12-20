import * as THREE from 'three';
import type { DamageSeverity } from '../PersistentWorldState';

/**
 * Volume VI Phase II-B — Material-Specific Damage Artwork & Foundry Variant Registry.
 *
 * Uses shared geometries and shared PBR materials so adding localized cracks,
 * exposed wood splinters, masonry fissures, and settled debris creates zero
 * per-impact material/texture leaks.
 *
 * Clearly distinguishes procedural fallback artwork (active today) from future
 * local Project Foundry `.glb` damage kit exports documented in
 * `FOUNDRY_DAMAGE_ASSET_REQUESTS.md`.
 */

export interface FoundryDamageVariantSpec {
  assetFamily: string;
  materialId: number;
  severity: Exclude<DamageSeverity, 'intact'>;
  variantId: string;
  source: 'procedural_fallback' | 'foundry_glb';
}

export const FOUNDRY_DAMAGE_VARIANTS: readonly FoundryDamageVariantSpec[] = [
  // Timber barricade (4)
  { assetFamily: 'timber_barricade_dmg', materialId: 4, severity: 'minor', variantId: 'timber_barricade_dmg_minor', source: 'procedural_fallback' },
  { assetFamily: 'timber_barricade_dmg', materialId: 4, severity: 'moderate', variantId: 'timber_barricade_dmg_moderate', source: 'procedural_fallback' },
  { assetFamily: 'timber_barricade_dmg', materialId: 4, severity: 'severe', variantId: 'timber_barricade_dmg_severe', source: 'procedural_fallback' },
  { assetFamily: 'timber_barricade_dmg', materialId: 4, severity: 'destroyed', variantId: 'timber_barricade_dmg_destroyed', source: 'procedural_fallback' },
  // Waystone masonry (4)
  { assetFamily: 'waystone_masonry_dmg', materialId: 1, severity: 'minor', variantId: 'waystone_masonry_dmg_minor', source: 'procedural_fallback' },
  { assetFamily: 'waystone_masonry_dmg', materialId: 1, severity: 'moderate', variantId: 'waystone_masonry_dmg_moderate', source: 'procedural_fallback' },
  { assetFamily: 'waystone_masonry_dmg', materialId: 1, severity: 'severe', variantId: 'waystone_masonry_dmg_severe', source: 'procedural_fallback' },
  { assetFamily: 'waystone_masonry_dmg', materialId: 1, severity: 'destroyed', variantId: 'waystone_masonry_dmg_destroyed', source: 'procedural_fallback' },
  // Debris clusters (6)
  { assetFamily: 'debris_splinter_cluster', materialId: 4, severity: 'destroyed', variantId: 'debris_splinter_01', source: 'procedural_fallback' },
  { assetFamily: 'debris_splinter_cluster', materialId: 4, severity: 'destroyed', variantId: 'debris_splinter_02', source: 'procedural_fallback' },
  { assetFamily: 'debris_splinter_cluster', materialId: 4, severity: 'destroyed', variantId: 'debris_splinter_03', source: 'procedural_fallback' },
  { assetFamily: 'debris_stone_rubble', materialId: 1, severity: 'destroyed', variantId: 'debris_rubble_01', source: 'procedural_fallback' },
  { assetFamily: 'debris_stone_rubble', materialId: 1, severity: 'destroyed', variantId: 'debris_rubble_02', source: 'procedural_fallback' },
  { assetFamily: 'debris_stone_rubble', materialId: 1, severity: 'destroyed', variantId: 'debris_rubble_03', source: 'procedural_fallback' },
  // Crystal (2), Metal (2), Vegetation (2)
  { assetFamily: 'crystal_prism_fractured', materialId: 13, severity: 'minor', variantId: 'crystal_prism_chipped', source: 'procedural_fallback' },
  { assetFamily: 'crystal_prism_fractured', materialId: 13, severity: 'severe', variantId: 'crystal_prism_fractured', source: 'procedural_fallback' },
  { assetFamily: 'metal_conduit_worn', materialId: 5, severity: 'minor', variantId: 'metal_conduit_dented', source: 'procedural_fallback' },
  { assetFamily: 'metal_conduit_worn', materialId: 6, severity: 'minor', variantId: 'metal_bronze_tarnished', source: 'procedural_fallback' },
  { assetFamily: 'bramble_disturbed', materialId: 11, severity: 'moderate', variantId: 'bramble_crushed', source: 'procedural_fallback' },
  { assetFamily: 'bramble_disturbed', materialId: 11, severity: 'severe', variantId: 'bramble_desiccated', source: 'procedural_fallback' },
];

export function selectDamageVariantId(
  materialId: number,
  severity: DamageSeverity,
  seed = 0
): string | null {
  if (severity === 'intact') return null;
  const matches = FOUNDRY_DAMAGE_VARIANTS.filter(
    (v) => v.materialId === materialId && v.severity === severity
  );
  if (matches.length === 0) return null;
  const idx = Math.abs(seed) % matches.length;
  return matches[idx].variantId;
}

/** Deterministic PRNG (Mulberry32) keyed strictly to integer scarSeed. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DamageArtworkInput {
  materialId: number;
  severity: DamageSeverity;
  seed: number;
  localImpactX?: number;
  localImpactY?: number;
  localImpactDir?: -1 | 1;
  resonanceSeam?: boolean;
  /** 0..1 remaining light settled debris density from EnvironmentalRecovery. */
  debrisIntensity?: number;
  /** 0..1 remaining surface residue/soot intensity from EnvironmentalRecovery. */
  residueIntensity?: number;
}

/** Shared GPU resources pool for procedural Battle Scars & settled debris. */
export class SharedDamageArtworkPool {
  private readonly crackGeo = new THREE.BoxGeometry(0.56, 0.065, 0.52);
  private readonly splinterGeo = new THREE.BoxGeometry(0.32, 0.075, 0.09);
  private readonly rubbleGeo = new THREE.DodecahedronGeometry(0.11, 0);
  private readonly woodInnerMat = new THREE.MeshStandardMaterial({
    color: 0xc8a170, // Exposed lighter heartwood
    roughness: 0.9,
    metalness: 0.02,
  });
  private readonly fissureMat = new THREE.MeshStandardMaterial({
    color: 0x2a2824, // Recessed dark mortar crack
    roughness: 0.95,
    metalness: 0.0,
  });
  private readonly seamMat = new THREE.MeshStandardMaterial({
    color: 0x9aa9b2, // Subtle pale matte resonance seam (zero permanent glow!)
    roughness: 0.88,
    metalness: 0.04,
  });
  private readonly stoneChipMat = new THREE.MeshStandardMaterial({
    color: 0x625f58,
    roughness: 0.92,
    metalness: 0.04,
  });
  private readonly timberChipMat = new THREE.MeshStandardMaterial({
    color: 0x6d4729,
    roughness: 0.88,
    metalness: 0.02,
  });

  /** Populates a reusable THREE.Group with localized fracture & settled debris meshes. */
  public populate(group: THREE.Group, info: DamageArtworkInput) {
    group.clear();
    if (info.severity === 'intact') return;

    const rng = makeRng(info.seed);
    const isTimber = info.materialId === 4;
    const isStone = info.materialId === 1;
    const impactX = Math.max(-0.42, Math.min(0.42, (info.localImpactX ?? 0) * 0.42));
    // Map normalized impactY (-1..1) onto visible barricade/pylon face height (0.28..1.25m)
    const impactY = Math.max(0.28, Math.min(1.25, 0.72 + (info.localImpactY ?? 0) * 0.46));
    const dir = info.localImpactDir ?? 1;

    // 1. Primary localized fracture seam anchored exactly at recorded impact coordinates
    const seamMat = info.resonanceSeam ? this.seamMat : isTimber ? this.woodInnerMat : this.fissureMat;
    const primary = new THREE.Mesh(this.crackGeo, seamMat);
    primary.position.set(impactX, impactY, 0.03);
    primary.rotation.z = (0.18 + rng() * 0.25) * dir;
    primary.scale.set(
      info.severity === 'minor' ? 0.55 : info.severity === 'moderate' ? 0.95 : 1.32,
      info.severity === 'minor' ? 0.65 : 1.15,
      1
    );
    group.add(primary);

    // 2. Secondary branching fissure / splinter on moderate+ damage
    if (info.severity === 'moderate' || info.severity === 'severe' || info.severity === 'destroyed') {
      const branch = new THREE.Mesh(this.crackGeo, isTimber ? this.woodInnerMat : this.fissureMat);
      branch.position.set(impactX + dir * 0.14, Math.max(0.22, impactY - 0.18), 0.04);
      branch.rotation.z = -0.35 * dir;
      branch.scale.set(0.68, 0.85, 1);
      group.add(branch);
    }

    // 3. Settled deterministic debris fragments on the ground around base (strictly Timber/Stone only — never metal/crystal!)
    if (isTimber || isStone) {
      const baseDebrisCount =
        info.severity === 'minor'
          ? 1
          : info.severity === 'moderate'
            ? 2
            : info.severity === 'severe'
              ? 4
              : 6;
      const debFrac = Math.max(0, Math.min(1, info.debrisIntensity ?? 1));
      const debrisCount = debFrac <= 0.02 ? 0 : Math.max(1, Math.round(baseDebrisCount * debFrac));
      const debrisGeo = isTimber ? this.splinterGeo : this.rubbleGeo;
      const debrisMat = isTimber ? this.timberChipMat : this.stoneChipMat;
      for (let i = 0; i < debrisCount; i++) {
        const piece = new THREE.Mesh(debrisGeo, debrisMat);
        const angle = rng() * Math.PI * 2;
        const dist = 0.42 + rng() * 0.48;
        piece.position.set(
          Math.cos(angle) * dist + dir * 0.12,
          isTimber ? 0.04 : 0.08,
          Math.sin(angle) * dist * 0.55
        );
        piece.rotation.set(rng() * 0.25, rng() * Math.PI, rng() * 0.25);
        const sc = 0.72 + rng() * 0.68;
        piece.scale.set(sc, sc * (isTimber ? 1 : 0.68), sc);
        group.add(piece);
      }
      // Subtle surface soot/residue patch (fades independently of permanent structural fissures)
      const resFrac = Math.max(0, Math.min(1, info.residueIntensity ?? 0));
      if (resFrac > 0.08) {
        const soot = new THREE.Mesh(this.crackGeo, this.fissureMat);
        soot.position.set(impactX * 0.6, 0.018, 0.02);
        soot.scale.set(1.1 + resFrac * 0.65, 0.22, 1.0 + resFrac * 0.5);
        group.add(soot);
      }
    }

    // 4. Jagged broken support post when timber is destroyed (stays low so traversal path is open!)
    if (isTimber && info.severity === 'destroyed') {
      const stump = new THREE.Mesh(this.splinterGeo, this.woodInnerMat);
      stump.position.set(-0.34, 0.16, 0);
      stump.rotation.z = 1.28;
      stump.scale.set(1.25, 1.35, 1.5);
      group.add(stump);
    }

    // Unused variable guard: keep stone readability explicit
    if (isStone && info.severity === 'severe') {
      const chip = new THREE.Mesh(this.rubbleGeo, this.fissureMat);
      chip.position.set(impactX + dir * 0.22, impactY + 0.08, 0.16);
      chip.scale.set(0.8, 0.55, 0.65);
      group.add(chip);
    }
  }

  public dispose() {
    this.crackGeo.dispose();
    this.splinterGeo.dispose();
    this.rubbleGeo.dispose();
    this.woodInnerMat.dispose();
    this.fissureMat.dispose();
    this.seamMat.dispose();
    this.stoneChipMat.dispose();
    this.timberChipMat.dispose();
  }
}
