import * as THREE from 'three';
import { MATERIAL_REGISTRY } from './MaterialRegistry';
import {
  VoxelMaterialId,
  type VoxelMaterialDef,
  type VoxelPaletteEntry,
} from './VoxelTypes';

/**
 * Single-source-of-truth alias to `MATERIAL_REGISTRY` so all voxel modules
 * share identical physical, PBR, weathering, and impact-reaction definitions.
 */
export const VOXEL_MATERIALS: Record<VoxelMaterialId, VoxelMaterialDef> = MATERIAL_REGISTRY;

/**
 * Rich grounded dark-fantasy palette for Mossbound Tollhouse & Silvervein ruins.
 * Maps cleanly onto the 9 Pass III core materials (Stone, Timber, Iron, Bronze,
 * Soil, Vegetation/Moss, Glass, Crystal, Cloth) + specialized damp/ember accents.
 */
export const TOLLHOUSE_PALETTE: VoxelPaletteEntry[] = [
  { color: 0x000000, material: VoxelMaterialId.Empty }, // 0: Air
  // 1..6: Weathered Ashlar Limestone & Mortar
  { color: 0x3b352e, material: VoxelMaterialId.Stone }, // 1: Deep mortar / crack crevice
  { color: 0x574f45, material: VoxelMaterialId.Stone }, // 2: Dark shadowed stone
  { color: 0x6f6557, material: VoxelMaterialId.Stone }, // 3: Mid warm tollhouse limestone
  { color: 0x867b69, material: VoxelMaterialId.Stone }, // 4: Sun-warmed sandstone block
  { color: 0x9c907b, material: VoxelMaterialId.Stone }, // 5: Chiseled edge highlight stone
  { color: 0x5c5c56, material: VoxelMaterialId.Stone }, // 6: Cool grey slate stone
  // 7..9: Damp Base & Wet Crevice Stone
  { color: 0x323330, material: VoxelMaterialId.DampStone }, // 7: Rain-darkened plinth stone
  { color: 0x454742, material: VoxelMaterialId.DampStone }, // 8: Wet river-silt stone
  { color: 0x565a53, material: VoxelMaterialId.DampStone }, // 9: Moist slate flagstone
  // 10..13: Organic Ruin Moss & Vine Foliage
  { color: 0x264222, material: VoxelMaterialId.Moss }, // 10: Deep shaded moss
  { color: 0x385e2b, material: VoxelMaterialId.Moss }, // 11: Mid forest moss
  { color: 0x4f7a36, material: VoxelMaterialId.Vegetation }, // 12: Sunlit moss tuft / fern
  { color: 0x689143, material: VoxelMaterialId.Vegetation }, // 13: Lichen / clover tip
  // 14..17: Weathered Timber & Woven Burlap Cloth
  { color: 0x2e1e13, material: VoxelMaterialId.Timber }, // 14: Charred / dark oak
  { color: 0x4a311f, material: VoxelMaterialId.Timber }, // 15: Aged cart plank
  { color: 0x69482e, material: VoxelMaterialId.Timber }, // 16: Sun-bleached timber
  { color: 0x8a785d, material: VoxelMaterialId.Cloth }, // 17: Weathered rope / salt-linen sack
  // 18..22: Forged Iron, Cast Bronze & Oxidized Verdigris
  { color: 0x2c2f36, material: VoxelMaterialId.Iron }, // 18: Forged iron band
  { color: 0x4b515c, material: VoxelMaterialId.Iron }, // 19: Worn steel bevel
  { color: 0x8f6626, material: VoxelMaterialId.Bronze }, // 20: Tarnished bell bronze
  { color: 0xc49238, material: VoxelMaterialId.Bronze }, // 21: Burnished brass trim
  { color: 0x3d7363, material: VoxelMaterialId.Verdigris }, // 22: Oxidized bronze verdigris
  // 23..24: Residual Ember & Snow Accent
  { color: 0xf59e0b, material: VoxelMaterialId.Ember }, // 23: Warm hearth coal glow
  { color: 0xdbe5f0, material: VoxelMaterialId.Snow }, // 24: Optional snow dust
  // 25..33: Pass III — Soil, Roots, Parchment, Cloth, Wildflowers, Scorch, Glass & Crystal
  { color: 0x3a2a1d, material: VoxelMaterialId.Soil }, // 25: Damp peat soil / exposed earth
  { color: 0x543c28, material: VoxelMaterialId.Timber }, // 26: Exposed root / fallen branch
  { color: 0xc2b28f, material: VoxelMaterialId.Cloth }, // 27: Old trade parchment / ledger paper
  { color: 0x7c2d26, material: VoxelMaterialId.Cloth }, // 28: Faded imperial tollhouse banner cloth
  { color: 0xd9b84a, material: VoxelMaterialId.Vegetation }, // 29: Wildflower gold bloom
  { color: 0x8ea4c8, material: VoxelMaterialId.Vegetation }, // 30: Wildflower highland bluebell
  { color: 0x22201e, material: VoxelMaterialId.Stone }, // 31: Scorched / soot-darkened masonry
  { color: 0x9ec5d6, material: VoxelMaterialId.Glass }, // 32: Leaded tollhouse lantern glass
  { color: 0x5eead4, material: VoxelMaterialId.Crystal }, // 33: Subtle highland quartz / crystal seam
];

export type VoxelBucketMaterials = Record<VoxelMaterialDef['bucket'], THREE.MeshStandardMaterial>;

export const VOXEL_BUCKET_KEYS: ReadonlyArray<VoxelMaterialDef['bucket']> = [
  'matte',
  'damp',
  'metal',
  'emissive',
  'crystal',
];

/** Creates the 5 shared PBR materials consumed by VoxelRenderer & VoxelDestructionSystem. */
export function createVoxelBucketMaterials(): VoxelBucketMaterials {
  return {
    matte: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.89,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
    damp: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      metalness: 0.12,
      envMapIntensity: 1.15,
    }),
    metal: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.82,
      envMapIntensity: 1.25,
    }),
    emissive: new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 1.35,
      roughness: 0.45,
      metalness: 0.0,
    }),
    crystal: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.18,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.84,
    }),
  };
}

/** Modulates shared PBR surface roughness/reflection smoothly from authoritative weather moisture (0..1). */
export function applyWeatherMoistureToVoxelMaterials(
  mats: VoxelBucketMaterials,
  moisture01: number
) {
  const m = Math.max(0, Math.min(1, moisture01));
  mats.matte.roughness = 0.91 - m * 0.24;
  mats.matte.envMapIntensity = 0.5 + m * 0.48;
  mats.damp.roughness = 0.46 - m * 0.28;
  mats.damp.envMapIntensity = 1.0 + m * 0.65;
  mats.metal.roughness = 0.38 - m * 0.12;
}
