import * as THREE from 'three';
import type { GearRarity, HeroId, SaveData } from '../../types';
import type { VoxelBucketMaterials } from '../voxel/VoxelPalette';

/**
 * Project Volumetric — Volume IV (Sections 4, 6, 8)
 * Reusable Modular Character Appearance, Surface State & Movement Identity Interface.
 *
 * Designed for shared reuse across both Ruin Runners (Action-RPG) and Tactics Bell
 * (Turn-Based / RTWP), cleanly decoupling visual equipment & animation from combat hitboxes.
 */

export type CharacterSocketId =
  | 'head'
  | 'hairBack'
  | 'braidLeft'
  | 'braidRight'
  | 'torso'
  | 'leftPauldron'
  | 'rightPauldron'
  | 'leftArm'
  | 'rightArm'
  | 'mainHand'
  | 'offHand'
  | 'backMount'
  | 'beltAccessory'
  | 'cloak'
  | 'leftLeg'
  | 'rightLeg';

export type CharacterRenderMode = 'classic' | 'hdSprite' | 'voxel' | 'hybrid' | 'foundry';

/**
 * Compact visual equipment state derived directly from existing `SaveData`.
 * Swapping any field replaces ONLY the targeted attachment socket mesh without
 * rebuilding the character body.
 */
export interface CharacterEquipmentVisual {
  weaponTier: number;
  weaponRarity: GearRarity;
  armorTier: 'standard' | 'reinforced' | 'gilded';
  hasTravelCloak: boolean;
  hasBackScabbard: boolean;
  helmStyle: 'headband' | 'circlet' | 'crest';
  auraColor: string;
}

/**
 * Compact scalar cosmetic surface-state representation (never per-voxel!).
 * Driven by authoritative `EnvironmentalState` & weather; zero gameplay penalties.
 */
export interface CharacterSurfaceState {
  moisture: number; // 0..1 rain / puddle wetness sheen
  dirt: number;     // 0..1 courtyard dust & soil accumulation
  soot: number;     // 0..1 scorched battle soot
  snow: number;     // 0..1 alpine snow dusting
  wear: number;     // 0..1 battle scuffing during expedition
}

export interface CharacterMovementProfile {
  heroId: HeroId;
  idleBreathRate: number;
  idleBreathAmp: number;
  strideTempo: number;
  strideAngle: number;
  kneeLift: number;
  forwardLean: number;
  weightSquash: number;
  anticipationTwist: number;
  followThroughTwist: number;
  turnSpeed: number;
  hairInertia: number;
}

export interface CharacterRenderStats {
  mode: CharacterRenderMode;
  meshCount: number;
  materialCount: number;
  triangleCount: number;
  activeSockets: number;
  lastAnimUpdateMs: number;
}

/**
 * Distinct movement identities per hero (Volume IV Section 8).
 * Alina: agile, athletic swordswoman with decisive follow-through.
 * Sareth: coiled, low-center scout.
 * Garren: heavy, grounded armored vanguard.
 * Vespera: airy, poised arcane caster.
 */
export const CHARACTER_MOVEMENT_PROFILES: Record<HeroId, CharacterMovementProfile> = {
  alina: {
    heroId: 'alina',
    idleBreathRate: 3.1,
    idleBreathAmp: 0.024,
    strideTempo: 15.2,
    strideAngle: 0.78,
    kneeLift: 0.92,
    forwardLean: 0.16,
    weightSquash: 0.12,
    anticipationTwist: 0.72,
    followThroughTwist: 0.88,
    turnSpeed: 18.0,
    hairInertia: 1.0,
  },
  sareth: {
    heroId: 'sareth',
    idleBreathRate: 3.5,
    idleBreathAmp: 0.018,
    strideTempo: 16.4,
    strideAngle: 0.84,
    kneeLift: 0.98,
    forwardLean: 0.24,
    weightSquash: 0.09,
    anticipationTwist: 0.52,
    followThroughTwist: 0.62,
    turnSpeed: 21.0,
    hairInertia: 0.85,
  },
  garren: {
    heroId: 'garren',
    idleBreathRate: 2.3,
    idleBreathAmp: 0.016,
    strideTempo: 12.2,
    strideAngle: 0.58,
    kneeLift: 0.68,
    forwardLean: 0.11,
    weightSquash: 0.18,
    anticipationTwist: 0.85,
    followThroughTwist: 0.95,
    turnSpeed: 12.5,
    hairInertia: 0.55,
  },
  vespera: {
    heroId: 'vespera',
    idleBreathRate: 2.7,
    idleBreathAmp: 0.028,
    strideTempo: 13.8,
    strideAngle: 0.62,
    kneeLift: 0.72,
    forwardLean: 0.08,
    weightSquash: 0.07,
    anticipationTwist: 0.45,
    followThroughTwist: 0.58,
    turnSpeed: 16.5,
    hairInertia: 1.25,
  },
};

export function createDefaultSurfaceState(): CharacterSurfaceState {
  return { moisture: 0, dirt: 0, soot: 0, snow: 0, wear: 0 };
}

/** Derives modular character equipment visuals cleanly from existing `SaveData`. */
export function resolveEquipmentVisualFromSave(
  save: SaveData | undefined,
  heroId: HeroId,
  auraColor: string
): CharacterEquipmentVisual {
  if (!save) {
    return {
      weaponTier: 1,
      weaponRarity: 'Common',
      armorTier: 'standard',
      hasTravelCloak: false,
      hasBackScabbard: true,
      helmStyle: 'headband',
      auraColor,
    };
  }

  const eq = save.equipped[heroId];
  const findItem = (id: string | null) => (id ? save.inventory.find((it) => it.id === id) : undefined);
  const wItem = findItem(eq?.weapon ?? null);
  const aItem = findItem(eq?.armor ?? null);
  const cItem = findItem(eq?.charm ?? null);

  const wTier = Math.max(1, save.weaponTiers[heroId] ?? 1);
  const armorTier: CharacterEquipmentVisual['armorTier'] =
    aItem?.rarity === 'Relic' || aItem?.rarity === 'Epic'
      ? 'gilded'
      : aItem?.rarity === 'Rare'
        ? 'reinforced'
        : 'standard';

  return {
    weaponTier: wTier,
    weaponRarity: wItem?.rarity ?? 'Common',
    armorTier,
    hasTravelCloak: Boolean(aItem && (aItem.rarity === 'Rare' || aItem.rarity === 'Epic' || aItem.rarity === 'Relic')),
    hasBackScabbard: true,
    helmStyle: cItem?.rarity === 'Epic' || cItem?.rarity === 'Relic' ? 'crest' : cItem ? 'circlet' : 'headband',
    auraColor,
  };
}

/**
 * Applies compact cosmetic surface state (moisture, soot, snow, dirt) onto shared
 * character PBR bucket materials without allocating per-voxel state.
 */
export function applyCharacterSurfaceState(
  mats: VoxelBucketMaterials,
  surface: CharacterSurfaceState
) {
  const moist = Math.max(0, Math.min(1, surface.moisture));
  const soot = Math.max(0, Math.min(1, surface.soot));
  const snow = Math.max(0, Math.min(1, surface.snow));
  const dirt = Math.max(0, Math.min(1, surface.dirt));

  // Rain moisture lowers roughness & boosts subtle specular rim; dirt dulls matte surfaces slightly
  mats.matte.roughness = Math.max(0.45, Math.min(0.98, 0.86 - moist * 0.3 + dirt * 0.08));
  mats.matte.envMapIntensity = 0.58 + moist * 0.55;
  mats.metal.roughness = Math.max(0.18, 0.34 - moist * 0.14 + soot * 0.12);
  mats.metal.envMapIntensity = 1.25 + moist * 0.35;

  // Subtle cosmetic color tinting: soot darkens slightly, snow adds cool frosty sheen
  const dark = 1 - soot * 0.22 - dirt * 0.07;
  const r = Math.min(1.08, dark + snow * 0.08);
  const g = Math.min(1.08, dark + snow * 0.1);
  const b = Math.min(1.12, dark + snow * 0.14);
  mats.matte.color.setRGB(r, g, b);
}

/** Clean socket host helper: swaps only the attached visual child in a socket without touching the rig. */
export function replaceSocketAttachment(socket: THREE.Group, nextChild: THREE.Object3D | null) {
  while (socket.children.length > 0) {
    socket.remove(socket.children[0]);
  }
  if (nextChild) {
    socket.add(nextChild);
  }
}
