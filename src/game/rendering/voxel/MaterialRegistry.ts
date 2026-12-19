import {
  VoxelMaterialId,
  type VoxelMaterialDef,
} from './VoxelTypes';

/**
 * Project Volumetric Pass III — Centralized Material Registry.
 *
 * Single source of truth for physical, rendering, weathering, resonance, and
 * alchemical properties across all voxel materials (Stone, Timber, Iron, Bronze,
 * Soil, Vegetation, Glass, Crystal, Cloth + specialized sub-variants).
 *
 * Stored once per `VoxelMaterialId` (never duplicated per voxel).
 * Alchemical & resonance affinities are configurable game-design data aligned
 * with existing salvage crafting without inventing conflicting lore.
 */
export const MATERIAL_REGISTRY: Record<VoxelMaterialId, VoxelMaterialDef> = {
  [VoxelMaterialId.Empty]: {
    id: VoxelMaterialId.Empty,
    name: 'Empty',
    density: 0,
    hardness: 0,
    fractureResistance: 0,
    flammability: 0,
    thermalConductivity: 0.02,
    moistureAbsorption: 0,
    electricalConductivity: 0,
    roughness: 1,
    metalness: 0,
    weatheringBehavior: 'none',
    impactReaction: 'none',
    resonanceAffinity: 0,
    bucket: 'matte',
  },
  [VoxelMaterialId.Stone]: {
    id: VoxelMaterialId.Stone,
    name: 'Stone',
    density: 2.55,
    hardness: 0.78,
    fractureResistance: 0.72,
    flammability: 0.0,
    thermalConductivity: 0.25,
    moistureAbsorption: 0.22,
    electricalConductivity: 0.02,
    roughness: 0.88,
    metalness: 0.04,
    weatheringBehavior: 'mossy',
    impactReaction: 'stoneDust',
    resonanceAffinity: 0.35,
    alchemicalEssence: 'earth_mineral',
    bucket: 'matte',
  },
  [VoxelMaterialId.DampStone]: {
    id: VoxelMaterialId.DampStone,
    name: 'Damp Stone',
    density: 2.65,
    hardness: 0.74,
    fractureResistance: 0.68,
    flammability: 0.0,
    thermalConductivity: 0.35,
    moistureAbsorption: 0.65,
    electricalConductivity: 0.14,
    roughness: 0.42,
    metalness: 0.1,
    weatheringBehavior: 'mossy',
    impactReaction: 'stoneDust',
    resonanceAffinity: 0.4,
    alchemicalEssence: 'earth_silt',
    bucket: 'damp',
  },
  [VoxelMaterialId.Moss]: {
    id: VoxelMaterialId.Moss,
    name: 'Moss',
    density: 0.35,
    hardness: 0.08,
    fractureResistance: 0.12,
    flammability: 0.32,
    thermalConductivity: 0.06,
    moistureAbsorption: 0.88,
    electricalConductivity: 0.08,
    roughness: 0.96,
    metalness: 0.0,
    weatheringBehavior: 'mossy',
    impactReaction: 'foliageScatter',
    resonanceAffinity: 0.18,
    alchemicalEssence: 'verdant_spore',
    bucket: 'matte',
  },
  [VoxelMaterialId.Timber]: {
    id: VoxelMaterialId.Timber,
    name: 'Timber',
    density: 0.72,
    hardness: 0.42,
    fractureResistance: 0.46,
    flammability: 0.82,
    thermalConductivity: 0.12,
    moistureAbsorption: 0.48,
    electricalConductivity: 0.04,
    roughness: 0.84,
    metalness: 0.03,
    weatheringBehavior: 'rot',
    impactReaction: 'timberSplinters',
    resonanceAffinity: 0.28,
    alchemicalEssence: 'heartwood_resin',
    bucket: 'matte',
  },
  [VoxelMaterialId.Iron]: {
    id: VoxelMaterialId.Iron,
    name: 'Iron',
    density: 7.87,
    hardness: 0.92,
    fractureResistance: 0.9,
    flammability: 0.0,
    thermalConductivity: 0.76,
    moistureAbsorption: 0.05,
    electricalConductivity: 0.86,
    roughness: 0.44,
    metalness: 0.8,
    weatheringBehavior: 'oxidize',
    impactReaction: 'metalSparks',
    resonanceAffinity: 0.52,
    alchemicalEssence: 'ferrous_slag',
    bucket: 'metal',
  },
  [VoxelMaterialId.Bronze]: {
    id: VoxelMaterialId.Bronze,
    name: 'Bronze',
    density: 8.8,
    hardness: 0.84,
    fractureResistance: 0.82,
    flammability: 0.0,
    thermalConductivity: 0.88,
    moistureAbsorption: 0.02,
    electricalConductivity: 0.92,
    roughness: 0.34,
    metalness: 0.85,
    weatheringBehavior: 'oxidize',
    impactReaction: 'metalSparks',
    resonanceAffinity: 0.88,
    alchemicalEssence: 'cast_chime_alloy',
    bucket: 'metal',
  },
  [VoxelMaterialId.Verdigris]: {
    id: VoxelMaterialId.Verdigris,
    name: 'Oxidized Verdigris',
    density: 4.1,
    hardness: 0.56,
    fractureResistance: 0.48,
    flammability: 0.0,
    thermalConductivity: 0.42,
    moistureAbsorption: 0.25,
    electricalConductivity: 0.45,
    roughness: 0.78,
    metalness: 0.22,
    weatheringBehavior: 'oxidize',
    impactReaction: 'metalSparks',
    resonanceAffinity: 0.62,
    alchemicalEssence: 'copper_patina',
    bucket: 'matte',
  },
  [VoxelMaterialId.Ember]: {
    id: VoxelMaterialId.Ember,
    name: 'Hearth Ember',
    density: 1.4,
    hardness: 0.35,
    fractureResistance: 0.25,
    flammability: 1.0,
    thermalConductivity: 0.65,
    moistureAbsorption: 0.1,
    electricalConductivity: 0.15,
    roughness: 0.4,
    metalness: 0.0,
    emissive: 0xf97316,
    emissiveIntensity: 1.4,
    weatheringBehavior: 'none',
    impactReaction: 'stoneDust',
    resonanceAffinity: 0.45,
    alchemicalEssence: 'cinder_ash',
    bucket: 'emissive',
  },
  [VoxelMaterialId.Snow]: {
    id: VoxelMaterialId.Snow,
    name: 'Snow',
    density: 0.28,
    hardness: 0.06,
    fractureResistance: 0.05,
    flammability: 0.0,
    thermalConductivity: 0.1,
    moistureAbsorption: 0.95,
    electricalConductivity: 0.04,
    roughness: 0.94,
    metalness: 0.0,
    weatheringBehavior: 'melt',
    impactReaction: 'foliageScatter',
    resonanceAffinity: 0.12,
    alchemicalEssence: 'frost_melt',
    bucket: 'matte',
  },
  [VoxelMaterialId.Soil]: {
    id: VoxelMaterialId.Soil,
    name: 'Soil',
    density: 1.55,
    hardness: 0.22,
    fractureResistance: 0.18,
    flammability: 0.05,
    thermalConductivity: 0.18,
    moistureAbsorption: 0.78,
    electricalConductivity: 0.12,
    roughness: 0.95,
    metalness: 0.0,
    weatheringBehavior: 'erode',
    impactReaction: 'soilClods',
    resonanceAffinity: 0.15,
    alchemicalEssence: 'loam_peat',
    bucket: 'matte',
  },
  [VoxelMaterialId.Vegetation]: {
    id: VoxelMaterialId.Vegetation,
    name: 'Vegetation',
    density: 0.42,
    hardness: 0.14,
    fractureResistance: 0.18,
    flammability: 0.64,
    thermalConductivity: 0.08,
    moistureAbsorption: 0.82,
    electricalConductivity: 0.06,
    roughness: 0.92,
    metalness: 0.0,
    weatheringBehavior: 'mossy',
    impactReaction: 'foliageScatter',
    resonanceAffinity: 0.22,
    alchemicalEssence: 'highland_herb',
    bucket: 'matte',
  },
  [VoxelMaterialId.Glass]: {
    id: VoxelMaterialId.Glass,
    name: 'Glass',
    density: 2.5,
    hardness: 0.55,
    fractureResistance: 0.14,
    flammability: 0.0,
    thermalConductivity: 0.3,
    moistureAbsorption: 0.0,
    electricalConductivity: 0.0,
    roughness: 0.14,
    metalness: 0.12,
    weatheringBehavior: 'none',
    impactReaction: 'glassShatter',
    resonanceAffinity: 0.68,
    alchemicalEssence: 'silica_pane',
    bucket: 'crystal',
  },
  [VoxelMaterialId.Crystal]: {
    id: VoxelMaterialId.Crystal,
    name: 'Crystal',
    density: 3.1,
    hardness: 0.86,
    fractureResistance: 0.45,
    flammability: 0.0,
    thermalConductivity: 0.48,
    moistureAbsorption: 0.0,
    electricalConductivity: 0.35,
    roughness: 0.18,
    metalness: 0.24,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    weatheringBehavior: 'none',
    impactReaction: 'glassShatter',
    resonanceAffinity: 0.94,
    alchemicalEssence: 'aether_quartz',
    bucket: 'crystal',
  },
  [VoxelMaterialId.Cloth]: {
    id: VoxelMaterialId.Cloth,
    name: 'Cloth',
    density: 0.3,
    hardness: 0.08,
    fractureResistance: 0.22,
    flammability: 0.88,
    thermalConductivity: 0.05,
    moistureAbsorption: 0.85,
    electricalConductivity: 0.02,
    roughness: 0.94,
    metalness: 0.0,
    weatheringBehavior: 'rot',
    impactReaction: 'clothTear',
    resonanceAffinity: 0.1,
    alchemicalEssence: 'woven_linen',
    bucket: 'matte',
  },
};

export function getMaterialDef(id: VoxelMaterialId): VoxelMaterialDef {
  return MATERIAL_REGISTRY[id] ?? MATERIAL_REGISTRY[VoxelMaterialId.Stone];
}

/**
 * Volume V — Phase II Experimental Material Interaction Matrix.
 * Data-driven extension points reading from `MATERIAL_REGISTRY` without
 * hardcoding prop names into general gameplay rules.
 *
 * Timber, Stone, and Iron are implemented & playable in Phase II.
 * Bronze, Vegetation, and Crystal define schema extension points for future phases.
 */
export type ExperimentalMaterialProcess =
  | 'embrittle'
  | 'fracture'
  | 'conduct'
  | 'amplify'
  | 'desiccate'
  | 'store';

export interface MaterialInteractionRule {
  materialId: VoxelMaterialId;
  process: ExperimentalMaterialProcess;
  implemented: boolean;
  baseResourceCost: number;
  resourceKind: 'borrowed_resonance';
  /** Bounded duration (seconds) for temporary active states. */
  durationSec?: number;
  /** Bounded amplification factor (Bronze only; non-recursive). */
  amplificationFactor?: number;
  /** Maximum capacity for resonance storage (Crystal only). */
  storageCapacity?: number;
  summary: string;
  /** Minimum structural damage (0..1) when conditional vulnerability applies. */
  damagedThreshold?: number;
  /** Minimum moisture (0..1) that modifies reaction efficiency. */
  moistureThreshold?: number;
  /** Maximum conduction radius in simulation pixels (strictly bounded). */
  maxConductionRadiusPx?: number;
}

export const EXPERIMENTAL_MATERIAL_INTERACTIONS: Partial<
  Record<VoxelMaterialId, MaterialInteractionRule>
> = {
  [VoxelMaterialId.Timber]: {
    materialId: VoxelMaterialId.Timber,
    process: 'embrittle',
    implemented: true,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    summary: 'Reduced structural durability (dampened when wet: moisture >= 0.60).',
    moistureThreshold: 0.6,
  },
  [VoxelMaterialId.Stone]: {
    materialId: VoxelMaterialId.Stone,
    process: 'fracture',
    implemented: true,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    summary: 'Weakens damaged or vulnerable masonry (structuralDamage >= 0.35 or moisture >= 0.60).',
    damagedThreshold: 0.35,
    moistureThreshold: 0.6,
  },
  [VoxelMaterialId.Iron]: {
    materialId: VoxelMaterialId.Iron,
    process: 'conduct',
    implemented: true,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    durationSec: 6.0,
    summary: 'Temporarily conducts a single controlled resonance pulse to 1 compatible nearby target.',
    maxConductionRadiusPx: 260,
  },
  [VoxelMaterialId.Bronze]: {
    materialId: VoxelMaterialId.Bronze,
    process: 'amplify',
    implemented: false,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    durationSec: 8.0,
    amplificationFactor: 1.25,
    summary: 'Extension point: increases response to a compatible resonance event (bounded 1.25x, non-recursive).',
  },
  [VoxelMaterialId.Vegetation]: {
    materialId: VoxelMaterialId.Vegetation,
    process: 'desiccate',
    implemented: false,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    durationSec: 10.0,
    moistureThreshold: 0.15,
    summary: 'Extension point: reduces localized moisture and increases vulnerability.',
  },
  [VoxelMaterialId.Crystal]: {
    materialId: VoxelMaterialId.Crystal,
    process: 'store',
    implemented: false,
    baseResourceCost: 1,
    resourceKind: 'borrowed_resonance',
    durationSec: 20.0,
    storageCapacity: 2,
    summary: 'Extension point: temporarily retains up to 2 resonance charges for controlled discharge.',
  },
};

export function getMaterialInteractionRule(
  id: VoxelMaterialId
): MaterialInteractionRule | undefined {
  return EXPERIMENTAL_MATERIAL_INTERACTIONS[id];
}
