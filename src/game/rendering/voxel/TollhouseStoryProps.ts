import { TOLLHOUSE_PALETTE } from './VoxelPalette';
import { VoxelVolumeBuilder, type VoxelAsset } from './VoxelTypes';

/**
 * Art Pass II — Mossbound Tollhouse Environmental Storytelling Props & Biome Vegetation
 *
 * Makes Mossbound Tollhouse unmistakably an abandoned imperial tollhouse:
 * - Broken toll barrier gate (counterweighted boom arm)
 * - Toll-keeper's coin scales & weathered trade ledger desk
 * - Stacked barrels, salt sacks & overturned merchant cargo
 * - Damaged Silvervein road signpost
 * - Discarded watchman halberd & buckler
 * - Biome-aware vegetation (fern fronds, wildflowers, exposed roots, fallen branches)
 */

function h3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** 1. Broken Imperial Toll Barrier Gate (`prop_toll_barrier`) */
export function createTollBarrier(): VoxelAsset {
  const sx = 28;
  const sy = 22;
  const sz = 12;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Heavy mossy stone stanchion base (left side x=2..9)
  b.fillBox(2, 0, 3, 9, 3, 9, (x, y) => (y <= 1 ? 7 : (x + y) % 2 === 0 ? 3 : 4));
  // Forked dark-oak pivot post with iron collar
  b.fillBox(4, 4, 5, 7, 14, 7, (x, y) => (y === 11 || y === 12 ? 18 : x === 4 ? 14 : 15));
  // Heavy iron-bound stone counterweight hanging behind pivot (x=0..3)
  b.fillBox(0, 7, 4, 3, 11, 8, (x, y) => (x === 1 && y === 9 ? 18 : 6));
  // Snapped red-and-timber striped barrier boom arm angling up & broken at x=22
  for (let x = 3; x <= 23; x++) {
    const y = Math.round(12 + (x - 5) * 0.36);
    if (y >= 0 && y < sy - 1) {
      const isBand = Math.floor(x / 3) % 2 === 0;
      const col = x === 5 || x === 6 ? 18 : isBand ? 28 : 16;
      b.fillBox(x, y, 5, x, y + 1, 7, () => col);
    }
  }
  // Splintered broken tip resting on the ground at right (x=21..27)
  b.fillBox(20, 0, 6, 26, 1, 7, (x) => (x % 3 === 0 ? 28 : 15));
  // Moss gripping stanchion foot
  b.fillBox(2, 0, 9, 9, 1, 10, (x, y, z) => (h3(x, y, z) > 0.45 ? 11 : -1));

  return b.build({
    id: 'prop_toll_barrier',
    name: 'Broken Imperial Toll Barrier',
    voxelSize: 0.085,
    pivot: [6, 0, 6],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/** 2. Toll-Keeper's Coin Scales & Trade Ledger Desk (`prop_coin_scales_desk`) */
export function createCoinScalesDesk(): VoxelAsset {
  const sx = 20;
  const sy = 18;
  const sz = 12;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Four sturdy dark-oak table legs & stretchers
  for (const lx of [2, 17]) {
    for (const lz of [2, 9]) {
      b.fillBox(lx, 0, lz, lx + 1, 8, lz + 1, () => 14);
    }
  }
  b.fillBox(3, 2, 3, 16, 2, 3, () => 14);
  b.fillBox(3, 2, 8, 16, 2, 8, () => 14);
  // Tabletop oak planks with iron corner brackets
  b.fillBox(1, 8, 1, 18, 9, 10, (x, _y, z) =>
    (x <= 2 || x >= 17) && (z <= 2 || z >= 9) ? 18 : z % 2 === 0 ? 15 : 16
  );

  // Brass Coin Balance Scales (left side x=4..10)
  b.fillBox(6, 10, 5, 8, 10, 6, () => 20); // weighted bronze base
  b.fillBox(7, 11, 5, 7, 16, 5, () => 21); // upright post
  b.fillBox(4, 15, 5, 10, 15, 5, () => 21); // tilted beam
  b.fillBox(3, 12, 4, 5, 12, 6, () => 22); // oxidized left pan
  b.fillBox(9, 13, 4, 11, 13, 6, () => 20); // brass right pan
  b.set(4, 13, 5, 18);
  b.set(4, 14, 5, 18);
  b.set(10, 14, 5, 18);

  // Open weathered trade ledger & scattered parchment documents (right side x=12..17)
  b.fillBox(12, 10, 3, 16, 10, 8, (x) => (x === 14 ? 14 : 27));
  b.fillBox(13, 11, 4, 15, 11, 6, () => 27);
  // Spilled coin glints & fallen scroll on floor beside leg
  b.set(11, 10, 8, 21);
  b.set(17, 10, 4, 21);
  b.fillBox(14, 0, 10, 17, 0, 11, () => 27);

  return b.build({
    id: 'prop_coin_scales_desk',
    name: 'Toll-Keeper Coin Scales & Ledger Desk',
    voxelSize: 0.075,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/** 3. Stacked Barrels, Salt Sacks & Trade Cargo (`prop_barrel_sack_cluster`) */
export function createBarrelSackCluster(): VoxelAsset {
  const sx = 22;
  const sy = 15;
  const sz = 16;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Upright iron-hooped oak barrel (left x=2..9, z=3..10)
  for (let y = 0; y <= 11; y++) {
    const bulge = 1 - Math.abs(y - 5.5) * 0.04;
    const rad = 3.6 * bulge;
    for (let z = 2; z <= 11; z++) {
      for (let x = 1; x <= 10; x++) {
        const d = Math.hypot(x - 5.5, z - 6.5);
        if (d <= rad) {
          const isHoop = (y === 2 || y === 9) && d > rad - 0.9;
          b.set(x, y, z, isHoop ? 18 : (x + z) % 2 === 0 ? 15 : 14);
        }
      }
    }
  }

  // Second barrel resting on its side (right x=11..19, z=2..9)
  for (let x = 11; x <= 19; x++) {
    for (let y = 0; y <= 7; y++) {
      for (let z = 2; z <= 9; z++) {
        const d = Math.hypot(y - 3.5, z - 5.5);
        if (d <= 3.3) {
          const isHoop = (x === 13 || x === 17) && d > 2.4;
          b.set(x, y, z, isHoop ? 18 : (y + z) % 2 === 0 ? 15 : 16);
        }
      }
    }
  }

  // Slumped weathered salt-linen trade sacks in front (x=7..15, z=9..14)
  for (let y = 0; y <= 6; y++) {
    for (let z = 8; z <= 14; z++) {
      for (let x = 7; x <= 15; x++) {
        const d = ((x - 11) / 4.0) ** 2 + ((y - 2.5) / 3.2) ** 2 + ((z - 11.2) / 2.8) ** 2;
        if (d < 1.0) b.set(x, y, z, y > 4 ? 27 : 17);
      }
    }
  }

  return b.build({
    id: 'prop_barrel_sack_cluster',
    name: 'Merchant Barrels & Salt Sacks',
    voxelSize: 0.08,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/** 4. Damaged Silvervein Road Signpost (`prop_damaged_signpost`) */
export function createDamagedSignpost(): VoxelAsset {
  const sx = 18;
  const sy = 26;
  const sz = 10;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Small cairn of stones around crooked timber post
  b.fillBox(6, 0, 3, 11, 2, 6, (x, y) => (y === 0 ? 7 : (x % 2 === 0 ? 3 : 4)));
  for (let y = 2; y <= 23; y++) {
    const leanX = Math.round(8 + y * 0.07);
    b.fillBox(leanX, y, 4, leanX + 1, y, 5, () => (y % 5 === 0 ? 14 : 15));
  }
  // Upper arrow board pointing right (toward Silvervein / Abbey)
  b.fillBox(4, 18, 4, 15, 21, 5, (x, y) => (x === 15 && (y === 18 || y === 21) ? -1 : y === 19 ? 16 : 15));
  b.set(16, 19, 4, 16);
  b.set(16, 20, 4, 16);
  // Lower broken crooked board hanging at angle pointing left (Wayside)
  for (let x = 2; x <= 11; x++) {
    const y = Math.round(13 - (x - 2) * 0.25);
    b.fillBox(x, y, 6, x, y + 1, 6, () => (x === 9 ? 18 : 14));
  }
  // Moss tuft on cairn
  b.set(6, 2, 6, 11);
  b.set(11, 1, 6, 12);

  return b.build({
    id: 'prop_damaged_signpost',
    name: 'Crooked Silvervein Road Signpost',
    voxelSize: 0.085,
    pivot: [9, 0, 5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/** 5. Discarded Watchman Equipment (`prop_discarded_gear`) */
export function createDiscardedWatchGear(): VoxelAsset {
  const sx = 16;
  const sy = 22;
  const sz = 12;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Low weathered stone block they leaned against
  b.fillBox(3, 0, 2, 11, 7, 6, (x, y, z) => (y <= 1 ? 7 : h3(x, y, z) > 0.5 ? 3 : 4));

  // Cracked round iron-rimmed toll-guard buckler leaning in front (x=3..9, y=0..7, z=7)
  for (let y = 0; y <= 7; y++) {
    for (let x = 3; x <= 9; x++) {
      const d = Math.hypot(x - 6, y - 3.5);
      if (d <= 3.5) {
        if (x === 7 && y >= 5) continue; // battle cleft!
        b.set(x, y, 7, d > 2.7 ? 18 : d < 1.3 ? 20 : 28);
      }
    }
  }

  // Leaning rusted iron halberd (y=0..20)
  for (let y = 0; y <= 19; y++) {
    const hx = Math.round(11 - y * 0.14);
    b.set(hx, y, 6, 15);
  }
  // Axe head & pike tip
  b.fillBox(7, 15, 6, 9, 18, 6, (x) => (x === 7 ? 19 : 18));
  b.fillBox(8, 19, 6, 8, 21, 6, () => 19);

  // Fallen rusted watchman helm at base
  b.fillBox(11, 0, 7, 14, 3, 10, (x, y) => (y === 3 ? 19 : 18));

  return b.build({
    id: 'prop_discarded_gear',
    name: 'Discarded Watchman Halberd & Buckler',
    voxelSize: 0.08,
    pivot: [8, 0, 6],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== BIOME-AWARE VEGETATION & TERRAIN EDGE DETAILS ====================

/** 6. Wildflower & Fern Moss Patch (`veg_wildflower_fern`) */
export function createWildflowerFernPatch(): VoxelAsset {
  const sx = 16;
  const sy = 10;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Dirt & small mossy cobbles base
  for (let z = 2; z < sz - 2; z++) {
    for (let x = 2; x < sx - 2; x++) {
      const d = ((x - 7.5) / 5.5) ** 2 + ((z - 6.5) / 4.8) ** 2;
      if (d < 1.0) {
        const r = h3(x, 0, z);
        b.set(x, 0, z, r < 0.35 ? 25 : r < 0.65 ? 10 : 7);
        if (r > 0.52) b.set(x, 1, z, r > 0.8 ? 12 : 11);
      }
    }
  }
  // Arching fern shoots
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    for (let s = 1; s <= 4; s++) {
      b.set(Math.round(7.5 + dx * s * 1.15), Math.round(1 + s * 1.1 - s * s * 0.12), Math.round(6.5 + dz * s), s >= 3 ? 13 : 12);
    }
  }
  // Highland wildflowers (gold & pale bluebell blossoms!)
  for (const [fx, fy, fz, col] of [
    [4, 3, 5, 29],
    [11, 4, 8, 30],
    [9, 4, 4, 29],
    [5, 3, 9, 30],
    [12, 3, 5, 29],
  ]) {
    b.set(fx, fy - 1, fz, 11);
    b.set(fx, fy, fz, col);
  }

  return b.build({
    id: 'veg_wildflower_fern',
    name: 'Highland Wildflower & Fern Cluster',
    voxelSize: 0.08,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/** 7. Fallen Mossy Branch & Leaf Litter (`veg_fallen_branch`) */
export function createFallenBranchCluster(): VoxelAsset {
  const sx = 22;
  const sy = 8;
  const sz = 10;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Curved mossy fallen oak bough
  for (let x = 2; x <= 19; x++) {
    const z = Math.round(5 + Math.sin(x * 0.28) * 1.6);
    const y = x < 6 ? 1 : 0;
    b.fillBox(x, y, z, x, y + 1, z + 1, (_xx, yy) => (yy === y + 1 && h3(x, yy, z) > 0.55 ? 11 : 26));
  }
  // Forked twig & small mossy stones + leaf litter
  b.fillBox(13, 1, 7, 17, 2, 8, () => 25);
  b.fillBox(4, 0, 2, 6, 1, 4, () => 6);
  b.fillBox(15, 0, 2, 18, 0, 4, () => 25);

  return b.build({
    id: 'veg_fallen_branch',
    name: 'Fallen Mossy Oak Branch & Stones',
    voxelSize: 0.08,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

export interface TollhouseStoryProps {
  tollBarrier: VoxelAsset;
  coinScalesDesk: VoxelAsset;
  barrelSackCluster: VoxelAsset;
  damagedSignpost: VoxelAsset;
  discardedGear: VoxelAsset;
  wildflowerFern: VoxelAsset;
  fallenBranch: VoxelAsset;
  all: VoxelAsset[];
}

let cachedProps: TollhouseStoryProps | null = null;

export function getTollhouseStoryProps(): TollhouseStoryProps {
  if (cachedProps) return cachedProps;
  const tollBarrier = createTollBarrier();
  const coinScalesDesk = createCoinScalesDesk();
  const barrelSackCluster = createBarrelSackCluster();
  const damagedSignpost = createDamagedSignpost();
  const discardedGear = createDiscardedWatchGear();
  const wildflowerFern = createWildflowerFernPatch();
  const fallenBranch = createFallenBranchCluster();
  cachedProps = {
    tollBarrier,
    coinScalesDesk,
    barrelSackCluster,
    damagedSignpost,
    discardedGear,
    wildflowerFern,
    fallenBranch,
    all: [
      tollBarrier,
      coinScalesDesk,
      barrelSackCluster,
      damagedSignpost,
      discardedGear,
      wildflowerFern,
      fallenBranch,
    ],
  };
  return cachedProps;
}
