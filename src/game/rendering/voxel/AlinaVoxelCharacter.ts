import * as THREE from 'three';
import type { PlayerEntity } from '../../types';
import {
  CharacterAnimator,
  type AnimationStepEvents,
  type ArticulatedJoints,
  type SkeletonGroundingMetrics,
} from '../character/CharacterAnimator';
import {
  applyCharacterSurfaceState,
  CHARACTER_MOVEMENT_PROFILES,
  createDefaultSurfaceState,
  replaceSocketAttachment,
  type CharacterEquipmentVisual,
  type CharacterRenderStats,
  type CharacterSocketId,
  type CharacterSurfaceState,
} from '../character/ModularCharacter';
import { buildVoxelMesh } from './VoxelMesher';
import {
  createVoxelBucketMaterials,
  VOXEL_BUCKET_KEYS,
  type VoxelBucketMaterials,
} from './VoxelPalette';
import {
  VoxelMaterialId,
  VoxelVolumeBuilder,
  type VoxelAsset,
  type VoxelPaletteEntry,
} from './VoxelTypes';

/**
 * Project Volumetric — Volume IV-B (P1 Benchmark Approach C)
 * Refined High-Density Sculpted Voxel Miniature: Alina.
 *
 * Corrective Art Improvements over Volume IV:
 * - Finer 0.036m voxel pitch (0.032m on sword/details) with rounded/tapered
 *   anatomical contours: natural female shoulder width, cinched waist, soft
 *   tapered jaw/chin, expressive eyes with specular catchlights, layered hair.
 * - Overlapping rounded joint caps at shoulders, elbows, hips, and knees so
 *   ZERO air gaps appear during deep combat lunges or aerial tucks.
 * - Exact analytical sole-contact grounding (`ALINA_VOXEL_GROUNDING_METRICS`,
 *   matching `AlinaHybridRig`'s exact standing height and `y = 0.000m` boot soles!).
 * - Identical modular equipment sockets (`mainHand`, `leftPauldron`, `rightPauldron`,
 *   `cloak`, `backMount`, `headgear`) for apples-to-apples comparison against Mode D.
 */

const VOX = 0.036;

export const ALINA_VOXEL_GROUNDING_METRICS: SkeletonGroundingMetrics = {
  hipOffsetY: -0.02,
  thighLength: 9 * VOX, // 0.324m exact
  shinToSoleLength: 11 * VOX, // 0.396m exact (total standing pelvis Y = 0.740m, matching Hybrid!)
};

const ALINA_SCULPTED_PALETTE: VoxelPaletteEntry[] = [
  { color: 0x000000, material: VoxelMaterialId.Empty }, // 0: Air
  { color: 0xf4ccb0, material: VoxelMaterialId.Stone }, // 1: Warm lit skin
  { color: 0xdca888, material: VoxelMaterialId.Stone }, // 2: Shaded skin / cheek contour
  { color: 0x222630, material: VoxelMaterialId.Stone }, // 3: Lash / brow / dark boot sole
  { color: 0x28c6be, material: VoxelMaterialId.Crystal }, // 4: Bright aqua-teal eyes
  { color: 0xd88882, material: VoxelMaterialId.Stone }, // 5: Warm lip / smile
  { color: 0x6e3518, material: VoxelMaterialId.Timber }, // 6: Deep chestnut hair shadow
  { color: 0xa65326, material: VoxelMaterialId.Timber }, // 7: Mid chestnut-copper hair
  { color: 0xdf8246, material: VoxelMaterialId.Timber }, // 8: Sunlit copper hair highlight
  { color: 0x165e76, material: VoxelMaterialId.Cloth }, // 9: Deep cerulean-teal tunic shadow
  { color: 0x2492b0, material: VoxelMaterialId.Cloth }, // 10: Bright cerulean-teal armor / headband / kneeguard
  { color: 0x52bdd6, material: VoxelMaterialId.Cloth }, // 11: Lit teal edge trim
  { color: 0xeaf0f5, material: VoxelMaterialId.Stone }, // 12: Crisp ivory-white pauldron / bodice plastron
  { color: 0xc2ccd6, material: VoxelMaterialId.Stone }, // 13: Shaded ivory-grey leggings / bevel
  { color: 0x4b2a17, material: VoxelMaterialId.Timber }, // 14: Dark wrapped leather / strap / glove
  { color: 0x7a4728, material: VoxelMaterialId.Timber }, // 15: Mid chestnut leather pouches / boots
  { color: 0xb2703d, material: VoxelMaterialId.Timber }, // 16: Warm lit leather bracer / cuff
  { color: 0xe6b43c, material: VoxelMaterialId.Bronze }, // 17: Gold emblem / buckle / pommel / trim
  { color: 0x6e7b8a, material: VoxelMaterialId.Iron }, // 18: Winged steel crossguard / shaded bevel
  { color: 0xc7d2de, material: VoxelMaterialId.Iron }, // 19: Mid steel blade bevel
  { color: 0xf1f6fb, material: VoxelMaterialId.Iron }, // 20: Gleaming steel ridge / eye catchlight
  { color: 0x2d5472, material: VoxelMaterialId.Cloth }, // 21: Slate-cerulean travel cloak
  { color: 0x4c789c, material: VoxelMaterialId.Cloth }, // 22: Lit cloak pleat highlight
  { color: 0x5eead4, material: VoxelMaterialId.Crystal }, // 23: Relic blade crystal accent
];

function buildPart(
  id: string,
  sx: number,
  sy: number,
  sz: number,
  pivot: [number, number, number],
  draw: (b: VoxelVolumeBuilder) => void,
  voxelSize = VOX
): VoxelAsset {
  const b = new VoxelVolumeBuilder(sx, sy, sz, ALINA_SCULPTED_PALETTE);
  draw(b);
  return b.build({
    id,
    name: id,
    voxelSize,
    pivot,
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

function makeVoxelMeshGroup(
  asset: VoxelAsset,
  mats: VoxelBucketMaterials,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const bundle = buildVoxelMesh(asset, true);
  for (const bKey of VOXEL_BUCKET_KEYS) {
    const geo = bundle.geometriesByBucket[bKey];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mats[bKey]);
    m.castShadow = castShadow;
    m.receiveShadow = false;
    g.add(m);
  }
  g.userData.triangles = bundle.stats.triangleCount;
  return g;
}

export class AlinaVoxelRig {
  public readonly root: THREE.Group;
  public readonly sockets: Partial<Record<CharacterSocketId, THREE.Group>> = {};

  private readonly joints: ArticulatedJoints;
  private readonly animator: CharacterAnimator;
  private readonly materials: VoxelBucketMaterials;
  private readonly slashMat: THREE.MeshBasicMaterial;
  private readonly slashGeo: THREE.RingGeometry;
  private readonly castShadow: boolean;

  private visualScale = 1.24;
  private lastEquipmentKey = '';
  private currentEquipment: CharacterEquipmentVisual = {
    weaponTier: 1,
    weaponRarity: 'Common',
    armorTier: 'standard',
    hasTravelCloak: false,
    hasBackScabbard: true,
    helmStyle: 'headband',
    auraColor: '#fbbf24',
  };
  private surfaceState: CharacterSurfaceState = createDefaultSurfaceState();
  private lastAnimUpdateMs = 0;

  constructor(castShadow = true) {
    this.castShadow = castShadow;
    this.root = new THREE.Group();
    this.root.name = 'AlinaRefinedVoxelRig';
    this.materials = createVoxelBucketMaterials();
    this.animator = new CharacterAnimator(
      CHARACTER_MOVEMENT_PROFILES.alina,
      ALINA_VOXEL_GROUNDING_METRICS
    );

    const standingPelvisY =
      ALINA_VOXEL_GROUNDING_METRICS.thighLength +
      ALINA_VOXEL_GROUNDING_METRICS.shinToSoleLength -
      ALINA_VOXEL_GROUNDING_METRICS.hipOffsetY; // 0.740m exact!

    // 1. Sculpted Pelvis, Flared Tunic Hem, Leather Utility Belt, Gold Buckle & Explorer Satchel
    const pelvis = new THREE.Group();
    pelvis.position.set(0, standingPelvisY, 0);
    this.root.add(pelvis);

    const pelvisAsset = buildPart('alina_v4b_pelvis', 14, 7, 10, [7, 4, 5], (b) => {
      // Rounded flared tunic skirt & cerulean hip wrap (conceals hip pivots cleanly!)
      for (let y = 0; y <= 3; y++) {
        const rx = y === 0 ? 4.4 : y === 1 ? 4.2 : 3.9;
        const rz = y === 0 ? 3.2 : 3.0;
        for (let x = 2; x <= 11; x++) {
          for (let z = 1; z <= 8; z++) {
            const dx = (x - 6.5) / rx;
            const dz = (z - 4.5) / rz;
            if (dx * dx + dz * dz <= 1.0) {
              if (y === 0 && (x === 6 || x === 7) && z >= 7) continue; // subtle front hem slit
              b.set(x, y, z, y === 0 ? 10 : 9);
            }
          }
        }
      }
      // Leather utility belt + iconic square gold buckle
      for (let x = 2; x <= 11; x++) {
        for (let z = 1; z <= 8; z++) {
          const dx = (x - 6.5) / 4.2;
          const dz = (z - 4.5) / 3.2;
          if (dx * dx + dz * dz <= 1.0 && dx * dx + dz * dz >= 0.42) {
            for (let y = 4; y <= 6; y++) {
              const isBuckle = z >= 7 && x >= 6 && x <= 7 && y >= 4 && y <= 5;
              b.set(x, y, z, isBuckle ? 17 : y === 5 ? 15 : 14);
            }
          }
        }
      }
      // Layered left explorer satchel with ivory flap & gold clasp
      b.fillBox(0, 1, 3, 2, 4, 7, (x, y, z) =>
        x === 0 && y === 3 && z === 5 ? 17 : y === 4 ? 12 : y === 1 ? 14 : 15
      );
      // Right hip leather pouch with lit flap
      b.fillBox(11, 1, 3, 13, 4, 7, (_x, y) => (y === 4 ? 16 : y === 1 ? 14 : 15));
    });
    pelvis.add(makeVoxelMeshGroup(pelvisAsset, this.materials, castShadow));

    // 2. Sculpted Female Torso (Cinched Waist, Contoured Chest, Ivory Plastron, Gold Emblem & Cross-Strap)
    const spine = new THREE.Group();
    spine.position.set(0, 0.1, 0);
    pelvis.add(spine);

    const torsoAsset = buildPart('alina_v4b_torso', 12, 13, 9, [6, 0, 4.5], (b) => {
      for (let y = 0; y <= 11; y++) {
        // Organic waist cinch -> chest fullness -> natural shoulder slope
        const rx = y <= 3 ? 3.2 : y <= 6 ? 3.8 : y <= 9 ? 4.3 : y === 10 ? 3.4 : 2.1;
        const rz = y <= 3 ? 2.4 : y <= 8 ? 2.8 : y <= 10 ? 2.5 : 1.9;
        for (let x = 1; x <= 10; x++) {
          for (let z = 1; z <= 7; z++) {
            const dx = (x - 5.5) / rx;
            const dz = (z - 4.0) / rz;
            if (dx * dx + dz * dz > 1.0) continue;

            // Neck column on top row
            if (y === 11) {
              b.set(x, y, z, 1);
              continue;
            }
            // Diagonal leather satchel cross-strap across front & back
            const diagTarget = Math.round(2.5 + (y / 10) * 5.2);
            const onFront = z >= 6;
            const onStrap = Math.abs(x - diagTarget) <= 0.6 && (z >= 6 || z <= 2);

            if (y === 10 && onFront && x >= 5 && x <= 6) {
              b.set(x, y, z, 1); // warm neckline
            } else if (onStrap && y >= 1 && y <= 9) {
              b.set(x, y, z, y === 6 && onFront ? 17 : 14);
            } else if (onFront && y === 7 && (x === 5 || x === 6)) {
              b.set(x, y, z, 17); // canonical gold chest emblem
            } else if (onFront && y >= 1 && y <= 6 && x >= 4 && x <= 7) {
              b.set(x, y, z, y <= 2 ? 13 : 12); // crisp ivory corset plastron
            } else if (y === 9) {
              b.set(x, y, z, 11); // bright teal shoulder yoke trim
            } else {
              b.set(x, y, z, y >= 7 ? 10 : 9);
            }
          }
        }
      }
      // Subtle neck blend voxel up to head
      b.fillBox(5, 11, 3, 6, 12, 5, () => 1);
    });
    const torsoSocket = new THREE.Group();
    torsoSocket.add(makeVoxelMeshGroup(torsoAsset, this.materials, castShadow));
    spine.add(torsoSocket);
    this.sockets.torso = torsoSocket;

    // Back Mount Scabbard & Pleated Cloak Sockets
    const backMount = new THREE.Group();
    backMount.position.set(0, 0.22, -0.15);
    spine.add(backMount);
    this.sockets.backMount = backMount;

    const cloak = new THREE.Group();
    cloak.position.set(0, 0.39, -0.12);
    spine.add(cloak);
    this.sockets.cloak = cloak;

    // 3. Sculpted Rounded Miniature Head (Tapered Chin, Expressive Eyes w/ Catchlights, Layered Hair)
    const head = new THREE.Group();
    head.position.set(0, 0.44, 0.01);
    spine.add(head);
    this.sockets.head = head;

    const headAsset = buildPart('alina_v4b_head', 11, 11, 10, [5.5, 1, 5], (b) => {
      // Elliptical sculpted head (softer narrowed chin at y=1..2, full cranium at y=4..9)
      for (let y = 1; y <= 9; y++) {
        const rx = y === 1 ? 2.2 : y === 2 ? 3.0 : y <= 7 ? 3.5 : y === 8 ? 3.2 : 2.5;
        const rz = y === 1 ? 2.2 : y === 2 ? 3.0 : y <= 7 ? 3.4 : y === 8 ? 3.0 : 2.4;
        for (let x = 1; x <= 9; x++) {
          for (let z = 1; z <= 8; z++) {
            const dx = (x - 5) / rx;
            const dz = (z - 4.8) / rz;
            if (dx * dx + dz * dz <= 1.0) {
              const cheekShade = z >= 7 && (x <= 2 || x >= 8);
              b.set(x, y, z, cheekShade ? 2 : 1);
            }
          }
        }
      }
      // Expressive Aqua-Teal Eyes + Catchlight + Lashes + Brows + Warm Smile (z = 8 front plane)
      b.set(3, 4, 8, 4);
      b.set(4, 4, 8, 4);
      b.set(3, 5, 8, 20); // crisp catchlight
      b.set(4, 5, 8, 3);
      b.set(6, 4, 8, 4);
      b.set(7, 4, 8, 4);
      b.set(6, 5, 8, 20); // crisp catchlight
      b.set(7, 5, 8, 3);
      // Warm brows
      b.set(3, 6, 8, 6);
      b.set(4, 6, 8, 6);
      b.set(6, 6, 8, 6);
      b.set(7, 6, 8, 6);
      // Warm subtle smile
      b.set(4, 2, 8, 5);
      b.set(5, 2, 8, 5);
      b.set(6, 2, 8, 5);

      // Layered Chestnut-Copper Hair Crown, Sweeping Asymmetric Bangs & Side Locks
      for (let y = 7; y <= 10; y++) {
        const rx = y === 10 ? 3.4 : 4.4;
        const rz = y === 10 ? 3.2 : 4.2;
        for (let x = 0; x <= 10; x++) {
          for (let z = 0; z <= 9; z++) {
            const dx = (x - 5) / rx;
            const dz = (z - 4.4) / rz;
            if (dx * dx + dz * dz <= 1.0 && (y >= 8 || z <= 3 || x <= 2 || x >= 8)) {
              const isHi = y === 9 && (x === 3 || x === 7) && z >= 4;
              b.set(x, y, z, isHi ? 8 : (x + y + z) % 3 === 0 ? 6 : 7);
            }
          }
        }
      }
      // Swept bangs across forehead
      b.fillBox(1, 7, 7, 4, 8, 9, (_x, y) => (y === 8 ? 8 : 7));
      b.fillBox(6, 7, 7, 9, 8, 9, (_x, y) => (y === 8 ? 8 : 7));
      b.set(2, 6, 8, 7);
      b.set(8, 6, 8, 7);
      // Side framing locks & back hair coverage
      b.fillBox(1, 2, 2, 1, 7, 6, (_x, y) => (y >= 6 ? 8 : 7));
      b.fillBox(9, 2, 2, 9, 7, 6, (_x, y) => (y >= 6 ? 8 : 7));
      b.fillBox(2, 2, 1, 8, 7, 2, (x, y) => ((x + y) % 2 === 0 ? 6 : 7));
    });
    head.add(makeVoxelMeshGroup(headAsset, this.materials, castShadow));

    const helmSocket = new THREE.Group();
    head.add(helmSocket);
    this.sockets.beltAccessory = helmSocket;

    // Flowing Sculpted Back Hair
    const hairBack = new THREE.Group();
    hairBack.position.set(0, 0.14, -0.14);
    const backHairAsset = buildPart('alina_v4b_hairback', 9, 10, 4, [4.5, 9, 3], (b) => {
      for (let y = 0; y <= 9; y++) {
        const hw = y < 2 ? 2 : y < 4 ? 3 : 4;
        for (let x = 4 - hw; x <= 4 + hw; x++) {
          if (y === 0 && (x === 3 || x === 5)) continue; // natural lock tips
          b.set(x, y, 1, (x + y) % 3 === 0 ? 8 : y % 2 === 0 ? 7 : 6);
          if (y >= 3) b.set(x, y, 2, (x + y) % 2 === 0 ? 7 : 6);
        }
      }
    });
    hairBack.add(makeVoxelMeshGroup(backHairAsset, this.materials, castShadow));
    head.add(hairBack);
    this.sockets.hairBack = hairBack;

    // Twin Tapered Sculpted Copper Front Braids with Teal Hair Ties
    const frontBraidAsset = buildPart('alina_v4b_frontbraid', 3, 10, 3, [1.5, 9, 1.5], (b) => {
      for (let y = 0; y <= 9; y++) {
        if (y === 1) {
          b.set(1, y, 1, 10); // cerulean ribbon tie
        } else {
          b.set(1, y, 1, y % 2 === 0 ? 8 : 7);
          if (y >= 2 && y <= 8) {
            b.set(y % 2 === 0 ? 0 : 2, y, 1, y % 2 === 0 ? 7 : 6);
          }
        }
      }
    });
    const braidLeft = new THREE.Group();
    braidLeft.position.set(-0.14, 0.05, 0.11);
    braidLeft.add(makeVoxelMeshGroup(frontBraidAsset, this.materials, castShadow));
    head.add(braidLeft);
    this.sockets.braidLeft = braidLeft;

    const braidRight = new THREE.Group();
    braidRight.position.set(0.14, 0.05, 0.11);
    braidRight.add(makeVoxelMeshGroup(frontBraidAsset, this.materials, castShadow));
    head.add(braidRight);
    this.sockets.braidRight = braidRight;

    // 4. Natural-Width 2-Segment Arms (Overlapping Rounded Shoulder & Elbow Caps — ZERO Gaps!)
    const upperArmAsset = buildPart('alina_v4b_upperarm', 4, 8, 4, [2, 6, 2], (b) => {
      // Rounded shoulder cap overlapping joint pivot cleanly
      b.fillBox(0, 5, 1, 3, 7, 2, () => 10);
      b.fillBox(1, 5, 0, 2, 7, 3, () => 10);
      // Tapered skin upper arm + rounded elbow overlap down to y=0
      b.fillBox(1, 0, 1, 2, 4, 2, (_x, y) => (y === 0 ? 2 : 1));
    });
    const bracerAsset = buildPart('alina_v4b_bracer', 5, 9, 5, [2.5, 7, 2.5], (b) => {
      // Rounded elbow cap overlap at y=7..8
      b.fillBox(1, 7, 1, 3, 8, 3, () => 1);
      // Crisp ivory cuff + warm sculpted leather bracer
      b.fillBox(1, 6, 1, 3, 6, 3, () => 12);
      b.fillBox(1, 2, 1, 3, 5, 3, (_x, y) => (y === 4 ? 16 : y === 2 ? 14 : 15));
      // Gloved sculpted hand at bottom (y=0..1)
      b.fillBox(1, 0, 1, 3, 1, 3, () => 14);
    });

    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(0.215, 0.365, 0.01);
    spine.add(rightShoulder);

    const rightPauldronSocket = new THREE.Group();
    rightShoulder.add(rightPauldronSocket);
    this.sockets.rightPauldron = rightPauldronSocket;
    rightShoulder.add(makeVoxelMeshGroup(upperArmAsset, this.materials, castShadow));

    const rightElbow = new THREE.Group();
    rightElbow.position.set(0, -6 * VOX, 0); // -0.216m
    rightShoulder.add(rightElbow);
    rightElbow.add(makeVoxelMeshGroup(bracerAsset, this.materials, castShadow));

    const mainHandSocket = new THREE.Group();
    mainHandSocket.position.set(0, -6.5 * VOX, 0.025);
    rightElbow.add(mainHandSocket);
    this.sockets.mainHand = mainHandSocket;

    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-0.215, 0.365, 0.01);
    spine.add(leftShoulder);

    const leftPauldronSocket = new THREE.Group();
    leftShoulder.add(leftPauldronSocket);
    this.sockets.leftPauldron = leftPauldronSocket;
    leftShoulder.add(makeVoxelMeshGroup(upperArmAsset, this.materials, castShadow));

    const leftElbow = new THREE.Group();
    leftElbow.position.set(0, -6 * VOX, 0);
    leftShoulder.add(leftElbow);
    leftElbow.add(makeVoxelMeshGroup(bracerAsset, this.materials, castShadow));

    const offHandSocket = new THREE.Group();
    offHandSocket.position.set(0, -6.5 * VOX, 0.025);
    leftElbow.add(offHandSocket);
    this.sockets.offHand = offHandSocket;

    // 5. Tapered 2-Segment Legs with Overlapping Knee Caps & EXACT y = -11*VOX Boot Soles!
    const buildThighAsset = (withStrap: boolean) =>
      buildPart(withStrap ? 'alina_v4b_thigh_l' : 'alina_v4b_thigh_r', 5, 11, 5, [2.5, 9, 2.5], (b) => {
        // Rounded hip cap at y=9..10 (tucked cleanly under skirt) + tapered thigh down to knee y=0
        b.fillBox(1, 8, 1, 3, 10, 3, () => 13);
        b.fillBox(1, 0, 1, 3, 7, 3, (x, y, z) => {
          if (withStrap && y === 6) return x === 1 && z === 3 ? 17 : 14;
          return y >= 5 ? 12 : 13;
        });
      });

    // Lower leg: pivot at y = 11 -> boot sole bottom at y = 0 sits at EXACT -11 * VOX (-0.396m)!
    const lowerLegAsset = buildPart('alina_v4b_shinboot', 5, 13, 8, [2.5, 11, 3.5], (b) => {
      // Rounded overlapping knee cap at y=10..12
      b.fillBox(1, 10, 2, 3, 12, 4, () => 13);
      // Faceted sculpted Cerulean-Teal Knee Guard protruding forward (+Z)
      b.fillBox(1, 9, 5, 3, 11, 6, (_x, y) => (y === 11 ? 11 : 10));
      b.set(2, 10, 7, 11);
      // Upper shin calf in ivory-grey leggings (y=8..9)
      b.fillBox(1, 8, 2, 3, 9, 4, () => 13);
      // Turned-down warm leather boot cuff + gold buckle (y=6..7)
      b.fillBox(0, 6, 1, 4, 7, 5, (x, y, z) => {
        if ((x === 0 || x === 4) && (z === 1 || z === 5)) return 0; // beveled corners!
        if (x === 2 && y === 7 && z === 5) return 17;
        return 16;
      });
      // Tapered chestnut leather boot shaft (y=2..5)
      b.fillBox(1, 2, 2, 3, 5, 5, () => 15);
      // Shaped boot instep & rounded toe box (y=1..2)
      b.fillBox(1, 1, 2, 3, 2, 6, (_x, _y, z) => (z === 6 ? 14 : 15));
      // Flat treaded dark boot sole at EXACT y = 0 (bottom = -11 * VOX = -0.396m)!
      b.fillBox(1, 0, 2, 3, 0, 7, () => 3);
    });

    const leftHip = new THREE.Group();
    leftHip.position.set(-0.1, ALINA_VOXEL_GROUNDING_METRICS.hipOffsetY, 0);
    leftHip.add(makeVoxelMeshGroup(buildThighAsset(true), this.materials, castShadow));
    const leftKnee = new THREE.Group();
    leftKnee.position.set(0, -ALINA_VOXEL_GROUNDING_METRICS.thighLength, 0);
    leftKnee.add(makeVoxelMeshGroup(lowerLegAsset, this.materials, castShadow));
    leftHip.add(leftKnee);
    pelvis.add(leftHip);
    this.sockets.leftLeg = leftHip;

    const rightHip = new THREE.Group();
    rightHip.position.set(0.1, ALINA_VOXEL_GROUNDING_METRICS.hipOffsetY, 0);
    rightHip.add(makeVoxelMeshGroup(buildThighAsset(false), this.materials, castShadow));
    const rightKnee = new THREE.Group();
    rightKnee.position.set(0, -ALINA_VOXEL_GROUNDING_METRICS.thighLength, 0);
    rightKnee.add(makeVoxelMeshGroup(lowerLegAsset, this.materials, castShadow));
    rightHip.add(rightKnee);
    pelvis.add(rightHip);
    this.sockets.rightLeg = rightHip;

    // 6. Attached 3D Sweeping Crescent Weapon Slash Ribbon
    this.slashGeo = new THREE.RingGeometry(0.45, 1.32, 22, 1, -Math.PI * 0.45, Math.PI * 0.95);
    this.slashGeo.rotateX(-Math.PI * 0.5);
    this.slashMat = new THREE.MeshBasicMaterial({
      color: 0x7ef5ec,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const weaponSlashMesh = new THREE.Mesh(this.slashGeo, this.slashMat);
    weaponSlashMesh.position.set(0, 0.34, 0.14);
    weaponSlashMesh.visible = false;
    spine.add(weaponSlashMesh);

    this.joints = {
      pelvis,
      spine,
      head,
      hairBack,
      braidLeft,
      braidRight,
      cloak,
      rightShoulder,
      rightElbow,
      leftShoulder,
      leftElbow,
      leftHip,
      leftKnee,
      rightHip,
      rightKnee,
      weaponSlashMesh,
    };

    this.applyEquipment(this.currentEquipment);
    this.root.scale.setScalar(this.visualScale);
  }

  public setVisualScale(scale: number) {
    this.visualScale = Math.max(0.7, Math.min(1.8, scale));
    this.root.scale.setScalar(this.visualScale);
  }

  public getVisualScale(): number {
    return this.visualScale;
  }

  private disposeSocketGeometries(socket?: THREE.Group) {
    if (!socket) return;
    for (const ch of socket.children) {
      ch.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }
  }

  /** Swaps ONLY affected modular equipment sockets without rebuilding Alina's body. */
  public applyEquipment(eq: CharacterEquipmentVisual) {
    const key = `${eq.weaponTier}_${eq.weaponRarity}_${eq.armorTier}_${eq.hasTravelCloak}_${eq.hasBackScabbard}_${eq.helmStyle}`;
    this.currentEquipment = eq;
    this.slashMat.color.set(eq.auraColor || '#7ef5ec');
    if (key === this.lastEquipmentKey) return;
    this.lastEquipmentKey = key;

    // 1. High-Density Sculpted Voxel Broadsword (0.032m pitch for crisp winged guard & beveled edge)
    this.disposeSocketGeometries(this.sockets.mainHand);
    const swordTierKey = eq.weaponTier >= 6 ? 'relic' : eq.weaponTier >= 3 ? 'tempered' : 'frontier';
    const swordAsset = buildPart(
      `alina_v4b_sword_${swordTierKey}`,
      9,
      5,
      33,
      [4.5, 2.5, 3.5],
      (b) => {
        // Wrapped leather grip & gold pommel centered cleanly inside right glove
        b.fillBox(4, 2, 0, 4, 2, 5, (_x, _y, z) => (z === 0 ? 17 : 14));
        const gCol = swordTierKey === 'frontier' ? 18 : 17;
        const gHi = swordTierKey === 'frontier' ? 19 : 17;
        // Ornate swept winged crossguard
        b.fillBox(1, 1, 6, 7, 3, 7, (x, y) => (y === 3 || x === 1 || x === 7 ? gHi : gCol));
        b.set(0, 2, 8, gHi);
        b.set(8, 2, 8, gHi);
        b.set(1, 2, 8, gCol);
        b.set(7, 2, 8, gCol);
        b.set(4, 3, 7, 23); // central guard crest gem
        // Tapered diamond-beveled steel blade
        for (let z = 8; z <= 31; z++) {
          const hw = z > 27 ? 0 : z > 22 ? 1 : 2;
          for (let x = 4 - hw; x <= 4 + hw; x++) {
            const isRidge = x === 4;
            const isFuller = swordTierKey === 'relic' && isRidge && z >= 10 && z <= 23;
            b.set(x, 2, z, isFuller ? 23 : isRidge ? 20 : Math.abs(x - 4) === 1 ? 19 : 18);
            if (isRidge && z <= 28) b.set(x, 1, z, 19);
          }
        }
        b.set(4, 2, 32, 20);
      },
      0.032
    );
    replaceSocketAttachment(
      this.sockets.mainHand!,
      makeVoxelMeshGroup(swordAsset, this.materials, this.castShadow)
    );

    // 2. Sculpted Curved Ivory/Gold Shoulder Pauldrons
    this.disposeSocketGeometries(this.sockets.leftPauldron);
    this.disposeSocketGeometries(this.sockets.rightPauldron);
    const pauldronAsset = buildPart(`alina_v4b_pauldron_${eq.armorTier}`, 6, 5, 6, [3, 2, 3], (b) => {
      for (let x = 1; x <= 4; x++) {
        for (let y = 1; y <= 3; y++) {
          for (let z = 1; z <= 4; z++) {
            if (y === 3 && (x === 1 || x === 4) && (z === 1 || z === 4)) continue; // beveled dome!
            const isTrim = y === 1;
            const col =
              eq.armorTier === 'gilded' && (isTrim || y === 3)
                ? 17
                : eq.armorTier === 'reinforced' && isTrim
                  ? 17
                  : isTrim
                    ? 10
                    : z === 4
                      ? 13
                      : 12;
            b.set(x, y, z, col);
          }
        }
      }
      if (eq.armorTier === 'gilded') {
        b.set(2, 4, 2, 17);
        b.set(3, 4, 3, 17);
      }
    });
    replaceSocketAttachment(
      this.sockets.leftPauldron!,
      makeVoxelMeshGroup(pauldronAsset, this.materials, this.castShadow)
    );
    replaceSocketAttachment(
      this.sockets.rightPauldron!,
      makeVoxelMeshGroup(pauldronAsset, this.materials, this.castShadow)
    );

    // 3. Canonical Arching Cerulean-Teal Headband / Gold Circlet / Crest
    this.disposeSocketGeometries(this.sockets.beltAccessory);
    const helmAsset = buildPart(`alina_v4b_helm_${eq.helmStyle}`, 11, 12, 10, [5.5, 1, 5], (b) => {
      for (let x = 1; x <= 9; x++) {
        const archY = x <= 1 || x >= 9 ? 8 : x <= 2 || x >= 8 ? 9 : x <= 3 || x >= 7 ? 10 : 11;
        b.set(x, archY, 5, eq.helmStyle === 'headband' ? 10 : 17);
        b.set(x, archY, 4, 3);
        if (archY === 11) b.set(x, 11, 6, eq.helmStyle === 'crest' ? 23 : 11);
      }
    });
    replaceSocketAttachment(
      this.sockets.beltAccessory!,
      makeVoxelMeshGroup(helmAsset, this.materials, this.castShadow)
    );

    // 4. Modular Back Scabbard Socket
    this.disposeSocketGeometries(this.sockets.backMount);
    if (eq.hasBackScabbard) {
      const scabbardAsset = buildPart('alina_v4b_scabbard', 11, 14, 3, [5.5, 7, 1.5], (b) => {
        for (let i = 0; i < 11; i++) {
          const x = Math.min(10, i);
          const y = Math.min(13, i + 1);
          b.set(x, y, 1, i === 0 || i === 10 ? 17 : 14);
          if (i > 1 && i < 9) b.set(x, y - 1, 1, 15);
        }
      });
      replaceSocketAttachment(
        this.sockets.backMount!,
        makeVoxelMeshGroup(scabbardAsset, this.materials, this.castShadow)
      );
    } else {
      replaceSocketAttachment(this.sockets.backMount!, null);
    }

    // 5. Layered Pleated Voxel Cloak (Explorer Mantle at base, Full Travel Cloak at Rare+ — matches Mode D!)
    this.disposeSocketGeometries(this.sockets.cloak);
    const cloakH = eq.hasTravelCloak ? 22 : 13;
    const cloakAsset = buildPart(
      `alina_v4b_cloak_${eq.hasTravelCloak ? 'full' : 'mantle'}`,
      14,
      cloakH,
      4,
      [7, cloakH - 1, 3],
      (b) => {
        for (let y = 0; y < cloakH; y++) {
          const tDown = (cloakH - 1 - y) / Math.max(1, cloakH - 1);
          const hw = Math.round(3.6 + tDown * (eq.hasTravelCloak ? 2.6 : 1.6));
          for (let x = 7 - hw; x <= 6 + hw; x++) {
            if (y === 0 && (x === 6 || x === 7)) continue;
            // Subtle 3D cloth pleat folds in Z!
            const pleatZ = (x % 3 === 0 ? 1 : 2) - (tDown > 0.6 ? 1 : 0);
            const zClamped = Math.max(0, Math.min(2, pleatZ));
            const col = y === cloakH - 1 ? 17 : y === 1 ? 22 : x % 3 === 0 ? 22 : 21;
            b.set(x, y, zClamped, col);
          }
        }
      }
    );
    replaceSocketAttachment(
      this.sockets.cloak!,
      makeVoxelMeshGroup(cloakAsset, this.materials, this.castShadow)
    );
  }

  public updateSurfaceState(partial: Partial<CharacterSurfaceState>, dt: number) {
    const rate = Math.min(1, dt * 1.4);
    if (partial.moisture !== undefined) {
      this.surfaceState.moisture += (partial.moisture - this.surfaceState.moisture) * rate;
    }
    if (partial.soot !== undefined) {
      this.surfaceState.soot += (partial.soot - this.surfaceState.soot) * rate;
    }
    if (partial.snow !== undefined) {
      this.surfaceState.snow += (partial.snow - this.surfaceState.snow) * rate;
    }
    if (partial.dirt !== undefined) {
      this.surfaceState.dirt += (partial.dirt - this.surfaceState.dirt) * rate;
    }
    applyCharacterSurfaceState(this.materials, this.surfaceState);
  }

  public getSurfaceState(): CharacterSurfaceState {
    return { ...this.surfaceState };
  }

  public update(
    p: PlayerEntity,
    worldTime: number,
    pathYaw: number,
    dt = 0.016,
    overrideYawRad?: number | null
  ): AnimationStepEvents {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const events = this.animator.update(
      this.root,
      this.joints,
      p,
      worldTime,
      dt,
      pathYaw,
      overrideYawRad
    );
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.lastAnimUpdateMs = Math.round((t1 - t0) * 1000) / 1000;
    return events;
  }

  public getStats(): CharacterRenderStats {
    let meshCount = 0;
    let triangleCount = 0;
    const matSet = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        meshCount++;
        const idx = obj.geometry.getIndex();
        const pos = obj.geometry.getAttribute('position');
        triangleCount += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
        if (Array.isArray(obj.material)) obj.material.forEach((m) => matSet.add(m));
        else if (obj.material) matSet.add(obj.material);
      }
    });
    let activeSockets = 0;
    for (const s of Object.values(this.sockets)) {
      if (s && s.children.length > 0) activeSockets++;
    }
    return {
      mode: 'voxel',
      meshCount,
      materialCount: matSet.size,
      triangleCount: Math.round(triangleCount),
      activeSockets,
      lastAnimUpdateMs: this.lastAnimUpdateMs,
    };
  }

  public dispose() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.slashGeo.dispose();
    this.slashMat.dispose();
    for (const mat of Object.values(this.materials)) {
      mat.dispose();
    }
  }
}
