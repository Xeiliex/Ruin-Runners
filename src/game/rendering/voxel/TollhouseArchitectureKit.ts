import { TOLLHOUSE_PALETTE } from './VoxelPalette';
import { VoxelVolumeBuilder, type VoxelAsset } from './VoxelTypes';

/**
 * Art Pass II — Mossbound Tollhouse Architectural Voxel Library
 * ("Volumetric Hi-Bit Fantasy")
 *
 * Implements the full reusable architectural kit specified in Section 3:
 * - 6 Wall Variants (intact ashlar, buttressed lantern niche, arrow-slit battlement,
 *   carved Brasswright frieze, heavily moss-overgrown, stepped foundation wall)
 * - 4 Damaged Wall Variants (central breach, diagonal collapse, toppled parapet, root-split)
 * - 4 Pillar Designs with bases & capitals (intact fluted, square pilaster, fractured drum, iron-braced)
 * - 3 Intact Archway Designs (imperial tollgate, vaulted colonnade, carved relief keystone)
 * - 3 Broken Archway Designs (right-shoulder collapse, missing crown gap, weathered stub piers)
 * - 4 Masonry Floor Variants (imperial toll strip, cracked mossy cobble, damp sunken paver, rubble-dusted)
 * - Stone Stairs, Buttressed Retaining Wall, Carved Toll Edict Relief & Collapsed Structural Section
 */

function h3(x: number, y: number, z: number, seed = 0): number {
  const n = Math.sin((x + seed * 13.7) * 127.1 + (y + seed * 7.3) * 311.7 + (z + seed * 5.1) * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function ashlar(x: number, y: number, z: number, dampH = 5, seed = 0): number {
  const course = Math.floor(y / 4);
  const xOff = course % 2 === 0 ? 0 : 3;
  const rowSeam = y % 4 === 0;
  const colSeam = (x + xOff) % 6 === 0;
  const r = h3(Math.floor((x + xOff) / 6), course, Math.floor(z / 4), seed);

  if (y < dampH) {
    if (rowSeam || colSeam) return 1;
    return r < 0.45 ? 7 : r < 0.8 ? 8 : 9;
  }
  if (rowSeam && r > 0.24) return 1;
  if (colSeam && r > 0.36) return 2;
  if (r < 0.18) return 2;
  if (r < 0.56) return 3;
  if (r < 0.82) return 4;
  if (r < 0.92) return 6;
  return 5;
}

function mossTone(x: number, y: number, z: number, sunlit = false): number {
  const r = h3(x * 1.2, y * 1.6, z * 1.1);
  if (sunlit) return r < 0.32 ? 11 : r < 0.76 ? 12 : 13;
  return r < 0.45 ? 10 : r < 0.84 ? 11 : 12;
}

function drapeMoss(b: VoxelVolumeBuilder, density = 0.55, vineChance = 0.32, seed = 0) {
  for (let x = 1; x < b.sx - 1; x++) {
    for (let z = 1; z < b.sz - 1; z++) {
      for (let y = b.sy - 2; y >= 2; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          const n = h3(x * 0.42, y * 0.22, z * 0.42, seed);
          if (n > 1 - density) {
            b.set(x, y + 1, z, mossTone(x, y + 1, z, true));
            if (n > 0.82 && y + 2 < b.sy) b.set(x, y + 2, z, mossTone(x, y + 2, z, true));
            if (z >= b.sz - 5 && n > 1 - vineChance) {
              const drop = 2 + Math.floor(h3(x, 71, z, seed) * 6);
              for (let d = 1; d <= drop; d++) {
                if (y - d > 4 && z + 1 < b.sz && b.get(x, y - d, z + 1) === 0) {
                  b.set(x, y - d, z + 1, mossTone(x, y - d, z + 1, d < 2));
                }
              }
            }
          }
          break;
        }
      }
      // Damp foot dirt/moss accumulation
      if (z === b.sz - 2 && b.get(x, 0, z - 1) !== 0 && h3(x, 3, z, seed) > 0.48) {
        b.set(x, 0, z, h3(x, 9, z, seed) > 0.45 ? mossTone(x, 0, z, false) : 25);
        if (h3(x, 6, z, seed) > 0.68) b.set(x, 1, z, mossTone(x, 1, z, true));
      }
    }
  }
}

// ==================== 6 WALL VARIANTS ====================

export function createWallVariant(
  variant: 'intact' | 'niche' | 'arrowSlit' | 'carvedFrieze' | 'overgrown' | 'steppedBase'
): VoxelAsset {
  const sx = 42;
  const sy = 34;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const seed = variant.length * 3.1;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Variant-specific parapet profile
        let maxY = 29;
        if (variant === 'intact' || variant === 'arrowSlit') {
          const isMerlon = (x >= 2 && x <= 9) || (x >= 16 && x <= 25) || (x >= 32 && x <= 39);
          maxY = isMerlon ? 32 : 28;
        } else if (variant === 'carvedFrieze') {
          maxY = 30;
        } else if (variant === 'overgrown') {
          maxY = 27 + Math.round(Math.sin(x * 0.25) * 2.2);
        } else if (variant === 'steppedBase') {
          maxY = x < 21 ? 30 : 25;
        } else {
          maxY = x < 28 ? 30 : 28 - Math.floor((x - 28) * 0.4);
        }
        if (y > maxY) continue;

        let zMin = 3;
        let zMax = 10;
        if (y <= (variant === 'steppedBase' ? 5 : 2)) {
          zMin = 1;
          zMax = 12;
        } else if (y <= (variant === 'steppedBase' ? 9 : 5)) {
          zMin = 2;
          zMax = 11;
        } else if (y === 25 || y === 26) {
          zMin = 2;
          zMax = 11; // projecting stone cornice
        }
        if (z < zMin || z > zMax) continue;

        // Recessed architectural relief bays
        if (variant === 'arrowSlit' && z >= 6 && Math.abs(x - 20.5) <= 1.2 && y >= 11 && y <= 21) {
          continue; // vertical arrow embrasure
        }
        if (variant === 'arrowSlit' && z >= 8 && Math.abs(x - 20.5) <= 2.4 && y === 16) {
          continue; // crossbow cross-slit
        }
        if (variant === 'niche' && z >= 6) {
          const dx = x - 20.5;
          if ((Math.abs(dx) <= 3.6 && y >= 10 && y <= 16) || (y > 16 && dx * dx + (y - 16) ** 2 <= 13)) {
            if (y === 10 && z <= 10) b.set(x, y, z, 5);
            continue;
          }
        }
        if (variant === 'carvedFrieze' && z === zMax && y >= 14 && y <= 20 && x >= 6 && x <= 35) {
          // Recessed geometric Aressian Imperial toll relief band
          const pattern = ((x - 6) % 6 === 0 || y === 14 || y === 20 || (y === 17 && (x % 3 !== 0)));
          b.set(x, y, z, pattern ? 5 : 2);
          continue;
        }

        // Corner/mid buttresses
        const isButtress = x <= 4 || x >= sx - 5;
        if (!isButtress && y > 6 && y < 25 && z === zMax && (x % 12 === 6)) continue;

        b.set(x, y, z, ashlar(x, y, z, variant === 'overgrown' ? 8 : 5, seed));
      }
    }
  }

  if (variant === 'niche') {
    // Iron grate & faint residual ember lantern
    for (let y = 11; y <= 18; y++) {
      b.set(19, y, 8, 18);
      b.set(22, y, 8, 18);
    }
    b.fillBox(20, 11, 6, 21, 12, 7, (x, y) => (y === 12 && x === 20 ? 23 : 20));
    b.set(21, 12, 7, 23);
  }
  if (variant === 'carvedFrieze') {
    // Tarnished bronze imperial medallion centered on frieze (scales & coin emblem, no Stillbell)
    b.fillBox(19, 15, 10, 22, 19, 11, (x, y) => (y === 17 || x === 20 || x === 21 ? 20 : 22));
    b.set(20, 17, 11, 21);
  }
  if (variant === 'intact') {
    // Faded crimson tollhouse banner hanging from iron wall bracket
    b.fillBox(18, 24, 11, 23, 24, 12, () => 18);
    for (let y = 14; y <= 23; y++) {
      for (let x = 19; x <= 22; x++) {
        if (y === 14 && (x === 20 || x === 21)) continue; // tattered swallowtail hem
        b.set(x, y, 11, (x === 19 || x === 22) && y % 3 === 0 ? 20 : 28);
      }
    }
  }

  drapeMoss(
    b,
    variant === 'overgrown' ? 0.85 : 0.52,
    variant === 'overgrown' ? 0.58 : 0.26,
    seed
  );

  return b.build({
    id: `tollhouse_wall_${variant}`,
    name: `Tollhouse Stone Wall (${variant})`,
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== 4 DAMAGED WALL VARIANTS ====================

export function createDamagedWallVariant(
  variant: 'breach' | 'diagonalCollapse' | 'toppledParapet' | 'rootSplit'
): VoxelAsset {
  const sx = 42;
  const sy = 32;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const seed = variant.length * 5.7;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        let maxY = 28;
        if (variant === 'breach') {
          const dCenter = Math.abs(x - 21);
          maxY = dCenter < 11 ? Math.round(7 + dCenter * 1.7 + Math.sin(x * 1.1) * 1.8) : 28;
        } else if (variant === 'diagonalCollapse') {
          maxY = Math.round(29 - Math.max(0, x - 12) * 0.82 + Math.sin(x * 0.65) * 1.7);
        } else if (variant === 'toppledParapet') {
          maxY = 20 + Math.round(Math.sin(x * 0.45) * 3.5 + (h3(x, 0, z, seed) > 0.5 ? 1 : 0));
        } else {
          // rootSplit: thick tree root wedge cleaving right side
          maxY = 26 - Math.floor(Math.max(0, x - 26) * 0.65);
        }
        if (y > maxY) continue;

        let zMin = 3;
        let zMax = 10;
        if (y <= 3) {
          zMin = 1;
          zMax = 12;
        } else if (y <= 6) {
          zMin = 2;
          zMax = 11;
        }
        if (z < zMin || z > zMax) continue;

        // Irregular chipped outer face near fracture line exposes darker inner core masonry
        const nearTop = y >= maxY - 2;
        if (nearTop && (z === zMin || z === zMax) && h3(x, y, z, seed) > 0.48) continue;

        // Jagged structural crack on rootSplit
        if (variant === 'rootSplit') {
          const splitX = 22 + Math.sin(y * 0.35) * 1.8;
          if (Math.abs(x - splitX) < 1.35 && y > 4) continue;
        }

        const col = nearTop ? (h3(x, y, z, seed) > 0.5 ? 2 : 6) : ashlar(x, y, z, 6, seed);
        b.set(x, y, z, col);
      }
    }
  }

  if (variant === 'rootSplit') {
    // Exposed twisted gnarled root wedged through the masonry fracture!
    for (let y = 0; y <= 20; y++) {
      const rx = Math.round(22 + Math.sin(y * 0.35) * 1.6);
      const rz = Math.round(9 + Math.cos(y * 0.25) * 1.4);
      b.fillBox(rx - 1, y, Math.max(2, rz - 1), rx + 1, y, Math.min(sz - 2, rz + 1), (x, yy) =>
        (x + yy) % 2 === 0 ? 25 : 26
      );
    }
    // Spreading roots gripping the stone base
    for (let step = 0; step < 8; step++) {
      b.set(22 - step, Math.max(0, 3 - Math.floor(step * 0.45)), 11, 26);
      b.set(23 + step, Math.max(0, 2 - Math.floor(step * 0.3)), 11, 25);
    }
  }

  // Fallen loose stone blocks & dirt mound resting at foot of breached wall
  if (variant === 'breach' || variant === 'diagonalCollapse') {
    const cx = variant === 'breach' ? 21 : 32;
    for (let y = 0; y < 5; y++) {
      for (let z = 9; z < sz; z++) {
        for (let x = cx - 6; x <= cx + 6; x++) {
          if (Math.abs(x - cx) + y * 1.5 + (z - 9) * 0.8 < 7.2 && h3(x, y, z, seed) > 0.28) {
            b.set(x, y, z, y === 0 ? 25 : ashlar(x, y, z, 2, seed));
          }
        }
      }
    }
  }

  drapeMoss(b, 0.68, 0.42, seed);

  return b.build({
    id: `tollhouse_wall_dmg_${variant}`,
    name: `Damaged Tollhouse Wall (${variant})`,
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== 4 PILLAR DESIGNS ====================

export function createPillarDesign(
  variant: 'flutedIntact' | 'squarePilaster' | 'fracturedDrum' | 'ironBraced'
): VoxelAsset {
  const sx = 16;
  const sy = variant === 'fracturedDrum' ? 24 : 36;
  const sz = 16;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 7.5;
  const cz = 7.5;
  const seed = variant.length * 2.9;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        if (variant === 'fracturedDrum') {
          const shear = 17 + (x - cx) * 0.65 - (z - cz) * 0.3 + (h3(x, 0, z, seed) - 0.5) * 1.4;
          if (y > shear) continue;
        }
        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const dist = Math.sqrt(dx * dx + dz * dz);

        // Stepped base plinth (y=0..5)
        if (y <= 2) {
          if (dx <= 6.8 && dz <= 6.8) b.set(x, y, z, ashlar(x, y, z, 4, seed));
          continue;
        }
        if (y <= 5) {
          if (dx <= 5.5 && dz <= 5.5 && dx + dz <= 9.2) b.set(x, y, z, y === 5 ? 5 : ashlar(x, y, z, 5, seed));
          continue;
        }

        // Carved capital (for full-height pillars)
        if (variant !== 'fracturedDrum' && y >= sy - 5) {
          const capSpan = y >= sy - 2 ? 6.8 : 5.6;
          if (dx <= capSpan && dz <= capSpan) {
            b.set(x, y, z, y === sy - 1 || y === sy - 4 ? 5 : 4);
          }
          continue;
        }

        // Shaft profile
        if (variant === 'squarePilaster') {
          if (dx <= 4.4 && dz <= 4.4 && !(dx > 3.6 && dz > 3.6)) {
            const insetPanel = y > 8 && y < sy - 7 && (dx <= 1.8 || dz <= 1.8) && (dx > 3.5 || dz > 3.5);
            if (!insetPanel) b.set(x, y, z, ashlar(x, y, z, 6, seed));
          }
        } else {
          const angle = Math.atan2(z - cz, x - cx);
          const flute = variant === 'flutedIntact' ? Math.cos(angle * 8) * 0.36 : 0;
          if (dist <= 4.1 + flute) {
            if (variant === 'ironBraced' && (y === 12 || y === 22) && dist > 3.2) {
              b.set(x, y, z, (x + z) % 3 === 0 ? 19 : 18);
            } else {
              b.set(x, y, z, ashlar(x, y, z, 6, seed));
            }
          }
        }
      }
    }
  }

  drapeMoss(b, 0.55, 0.22, seed);

  return b.build({
    id: `tollhouse_pillar_${variant}`,
    name: `Tollhouse Pillar (${variant})`,
    voxelSize: 0.09,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== 3 INTACT ARCHWAYS + 3 BROKEN ARCHWAYS ====================

export function createArchwayDesign(
  variant:
    | 'imperialTollgate'
    | 'vaultedColonnade'
    | 'reliefKeystone'
    | 'brokenRight'
    | 'brokenCrownGap'
    | 'brokenStubs'
): VoxelAsset {
  const sx = 50;
  const sy = 44;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 24.5;
  const springY = variant === 'vaultedColonnade' ? 18 : 20;
  const innerR = variant === 'vaultedColonnade' ? 12.2 : 13.0;
  const outerR = innerR + 4.2;
  const seed = variant.length * 4.1;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const dx = x - cx;
        const absDx = Math.abs(dx);

        // Apply structural damage profiles for the 3 broken arch variants
        if (variant === 'brokenRight') {
          const line = 41 - Math.max(0, x - 20) * 0.88 + Math.sin(x * 0.55) * 1.8;
          if (y > line) continue;
        } else if (variant === 'brokenCrownGap') {
          if (y > 26 && absDx < 6.5 + (y - 26) * 0.35 + Math.sin(y) * 1.1) continue;
          if (y > 39) continue;
        } else if (variant === 'brokenStubs') {
          const leftH = 26 - Math.max(0, x - 9) * 0.9;
          const rightH = 19 - Math.max(0, 39 - x) * 0.85;
          if (x < 24 && y > leftH) continue;
          if (x >= 24 && y > rightH) continue;
        } else if (y > (variant === 'imperialTollgate' ? 42 : 39)) {
          continue;
        }

        let inStruct = false;
        let isVoussoir = false;
        let isKeystone = false;
        let zMin = 3;
        let zMax = 10;

        if (y <= 3) {
          zMin = 1;
          zMax = 12;
          if ((x >= 1 && x <= 14) || (x >= 35 && x <= 48)) inStruct = true;
        } else if (y <= 6) {
          zMin = 2;
          zMax = 11;
          if ((x >= 2 && x <= 13) || (x >= 36 && x <= 47)) inStruct = true;
        } else if (y < springY) {
          if ((x >= 3 && x <= 12) || (x >= 37 && x <= 46)) {
            inStruct = true;
            if (y === springY - 1 || y === springY - 2) {
              zMin = 2;
              zMax = 11;
            }
          }
        } else {
          const dy = y - springY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < innerR) continue;
          if (dist <= outerR) {
            isVoussoir = true;
            isKeystone = absDx <= 2.3 && dy > innerR - 1;
            zMin = isKeystone ? 1 : 2;
            zMax = isKeystone ? 12 : 11;
            inStruct = true;
          } else if (x >= 3 && x <= 46 && y <= 38) {
            inStruct = true;
            if (y === 36 || y === 37) {
              zMin = 2;
              zMax = 11;
            }
          }
        }

        if (!inStruct || z < zMin || z > zMax) continue;

        let col: number;
        if (isKeystone) {
          col = variant === 'reliefKeystone' && z === zMax ? 20 : 5;
        } else if (isVoussoir) {
          const aIdx = Math.floor((Math.atan2(y - springY, dx) / Math.PI) * 14);
          col = aIdx % 2 === 0 ? 4 : 3;
        } else {
          col = ashlar(x, y, z, 6, seed);
        }
        b.set(x, y, z, col);
      }
    }
  }

  // Iron tie-plates & imperial tollgate cornice teeth
  if (variant === 'imperialTollgate') {
    for (let x = 5; x <= 44; x += 6) {
      b.fillBox(x, 39, 3, x + 3, 41, 10, (xx, yy, zz) => ashlar(xx, yy, zz, 4, seed));
    }
    // Raised weathered iron portcullis spikes under arch crown
    for (let x = 15; x <= 34; x += 4) {
      b.fillBox(x, 29, 7, x, 33, 7, () => 18);
    }
  }
  if (variant === 'reliefKeystone') {
    // Bronze imperial shield plaque above keystone
    b.fillBox(22, 34, 11, 27, 37, 11, (x, y) => ((x + y) % 2 === 0 ? 20 : 22));
  }

  drapeMoss(b, variant.startsWith('broken') ? 0.72 : 0.48, 0.36, seed);

  return b.build({
    id: `tollhouse_arch_${variant}`,
    name: `Tollhouse Archway (${variant})`,
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== 4 MASONRY FLOOR VARIANTS ====================

export function createFloorVariant(
  variant: 'tollStrip' | 'mossyCobble' | 'sunkenPuddle' | 'rubbleDusted'
): VoxelAsset {
  const sx = 28;
  const sy = 4;
  const sz = 20;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const seed = variant.length * 6.3;

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      b.set(x, 0, z, 7);
      b.set(x, 1, z, 1);

      const tileRow = Math.floor(z / 5);
      const xShift = tileRow % 2 === 0 ? 0 : 3;
      const inJoint = z % 5 === 0 || (x + xShift) % 7 === 0;
      const r = h3(Math.floor((x + xShift) / 7), tileRow, 2, seed);

      if (variant === 'tollStrip' && (x === 13 || x === 14) && z >= 2 && z <= sz - 3) {
        b.set(x, 2, z, h3(x, 2, z, seed) < 0.45 ? 22 : 20);
        continue;
      }

      if (inJoint) {
        const mossProb = variant === 'mossyCobble' ? 0.25 : 0.58;
        if (h3(x, 5, z, seed) > mossProb) b.set(x, 2, z, mossTone(x, 2, z, false));
        continue;
      }

      if (variant === 'sunkenPuddle' && x >= 7 && x <= 20 && z >= 6 && z <= 13) {
        // Damp recessed rain-slick basin
        b.set(x, 2, z, r < 0.5 ? 7 : 8);
        continue;
      }

      const col = r < 0.28 ? 2 : r < 0.68 ? 3 : r < 0.88 ? 4 : 6;
      b.set(x, 2, z, col);
      if (variant === 'rubbleDusted' && h3(x, 8, z, seed) > 0.78) {
        b.set(x, 3, z, h3(x, 11, z, seed) > 0.5 ? 25 : 5);
      } else if (r > 0.52 && x > 1 && x < sx - 2 && z > 1 && z < sz - 2) {
        b.set(x, 3, z, col === 3 ? 4 : col);
      }
    }
  }

  return b.build({
    id: `tollhouse_floor_${variant}`,
    name: `Tollhouse Masonry Floor (${variant})`,
    voxelSize: 0.1,
    pivot: [sx * 0.5, 2.25, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

// ==================== STONE STAIRS, RETAINING WALL, RELIEF & COLLAPSED SECTION ====================

export function createStoneStairs(): VoxelAsset {
  const sx = 24;
  const sy = 18;
  const sz = 18;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let step = 0; step < 6; step++) {
    const yTop = (step + 1) * 2;
    const zBack = sz - 1 - step * 2;
    for (let y = 0; y <= yTop; y++) {
      for (let z = 0; z <= zBack; z++) {
        for (let x = 2; x < sx - 2; x++) {
          // Chipped worn stair tread corners
          if (y === yTop && z === zBack && h3(x, y, z) > 0.82) continue;
          b.set(x, y, z, y === yTop ? (h3(x, y, z) > 0.4 ? 4 : 5) : ashlar(x, y, z, 3, 2));
        }
      }
    }
  }
  // Low stone cheek walls flanking the stair flight
  for (let z = 0; z < sz; z++) {
    const wallH = Math.min(16, Math.round(5 + (sz - z) * 0.68));
    for (let y = 0; y <= wallH; y++) {
      b.fillBox(0, y, z, 2, y, z, (x, yy, zz) => ashlar(x, yy, zz, 4, 3));
      b.fillBox(sx - 3, y, z, sx - 1, y, z, (x, yy, zz) => ashlar(x, yy, zz, 4, 4));
    }
  }
  drapeMoss(b, 0.5, 0.15, 7);

  return b.build({
    id: 'tollhouse_stone_stairs',
    name: 'Worn Ruin Stone Staircase',
    voxelSize: 0.09,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

export function createCarvedTollRelief(): VoxelAsset {
  const sx = 24;
  const sy = 20;
  const sz = 8;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Heavy framed stone charter stele & wall relief
  b.fillBox(1, 0, 1, sx - 2, sy - 2, 5, (x, y, z) => ashlar(x, y, z, 4, 9));
  // Protruding carved frame border
  b.fillBox(0, 0, 4, sx - 1, 2, 6, () => 4);
  b.fillBox(0, sy - 3, 4, sx - 1, sy - 1, 7, () => 5);
  b.fillBox(0, 2, 4, 2, sy - 3, 6, () => 4);
  b.fillBox(sx - 3, 2, 4, sx - 1, sy - 3, 6, () => 4);

  // Imperial Tollhouse Scales relief carved in bronze & pale stone (NO Stillbell)
  b.fillBox(11, 5, 6, 12, 14, 6, () => 20); // balance post
  b.fillBox(5, 13, 6, 18, 13, 6, () => 21); // crossbar beam
  b.fillBox(5, 9, 6, 8, 10, 6, () => 22); // left scale pan (oxidized verdigris)
  b.fillBox(15, 10, 6, 18, 11, 6, () => 20); // right scale pan
  b.set(6, 11, 6, 18);
  b.set(6, 12, 6, 18);
  b.set(17, 12, 6, 18);

  drapeMoss(b, 0.48, 0.25, 11);

  return b.build({
    id: 'tollhouse_carved_relief',
    name: 'Carved Aressian Toll Charter Relief',
    voxelSize: 0.085,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

export function createCollapsedSection(): VoxelAsset {
  const sx = 32;
  const sy = 20;
  const sz = 18;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Fallen upper arch cornice tilted diagonally into a rubble & dirt drift
  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Mound of fallen stone rubble
        const mound = ((x - 16) / 15) ** 2 + ((z - 9) / 8.5) ** 2 + y * 0.095;
        if (mound < 0.92 + (h3(x, y, z, 15) - 0.5) * 0.25) {
          b.set(x, y, z, y <= 1 ? 25 : ashlar(x, y, z, 3, 15));
        }
        // Tilted intact masonry lintel slab jutting out at a 28° angle
        const localY = y - (x - 8) * 0.42;
        if (x >= 7 && x <= 25 && z >= 4 && z <= 13 && localY >= 4 && localY <= 9.5) {
          b.set(x, y, z, localY > 8.4 ? 5 : ashlar(x, y, z, 2, 16));
        }
      }
    }
  }
  drapeMoss(b, 0.64, 0.2, 15);

  return b.build({
    id: 'tollhouse_collapsed_section',
    name: 'Collapsed Archway & Lintel Section',
    voxelSize: 0.09,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * Pass III (Section 5) — Construction-Aware Tollhouse Guardhouse Wall (`tollhouse_constructed_guardwall`)
 *
 * Demonstrates the two-stage pipeline:
 * Stage 1 (Construct Intact): stepped foundation footing -> coursed ashlar wall ->
 *   engaged pilaster supports -> relieving stone lintel -> leaded glass watch-window (`Glass`) ->
 *   timber roof-beam sockets & stone eave corbels -> carved cornice.
 * Stage 2 (Plausible Deterioration): deterministic fracture cracks from window corners,
 *   missing individual blocks, partial roof-beam collapse, soot/battle scars, root pry,
 *   and damp moss settling strictly on upward-facing exposed ledges.
 */
export function createConstructionAwareGuardWall(): VoxelAsset {
  const sx = 44;
  const sy = 36;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // STAGE 1: CONSTRUCT INTACT ARCHITECTURAL FORM
  // 1a. Stepped Foundation Footing (y=0..4)
  b.fillBox(0, 0, 1, sx - 1, 2, 12, (x, y, z) => ashlar(x, y, z, 5, 21));
  b.fillBox(1, 3, 2, sx - 2, 4, 11, (x, y, z) => ashlar(x, y, z, 5, 21));

  // 1b. Coursed Ashlar Main Wall Body (y=5..28)
  b.fillBox(2, 5, 3, sx - 3, 28, 10, (x, y, z) => ashlar(x, y, z, 6, 21));

  // 1c. Structural Engaged Pilasters with Bases & Capitals (x=2..6, x=37..41)
  for (const px0 of [2, 37]) {
    b.fillBox(px0, 5, 2, px0 + 4, 27, 11, (x, y, z) => ashlar(x, y, z, 6, 22));
    b.fillBox(px0 - 1, 5, 1, px0 + 5, 6, 12, () => 5); // pilaster base molding
    b.fillBox(px0 - 1, 26, 1, px0 + 5, 28, 12, () => 5); // pilaster capital
  }

  // 1d. Carved Stone Eaves Cornice & Timber Roof-Beam Corbel Sockets (y=28..33)
  b.fillBox(1, 28, 2, sx - 2, 30, 11, (x, y) => (y === 29 ? 5 : 4));
  for (let bx = 9; bx <= 34; bx += 6) {
    // Projecting aged-oak roof purlin beam stubs + stone corbel beneath
    b.fillBox(bx, 27, 11, bx + 1, 27, 12, () => 5);
    b.fillBox(bx, 29, 2, bx + 1, 31, 12, () => 15);
  }
  // Upper stone parapet crown
  b.fillBox(2, 31, 3, sx - 3, 33, 10, (x, y, z) => ashlar(x, y, z, 4, 23));

  // 1e. Recessed Toll-Keeper's Watch Window with Stone Relieving Lintel, Mullion & Leaded Glass (`Glass` = 32)
  b.fillBox(16, 12, 4, 27, 22, 10, () => 0); // Carve window bay
  b.fillBox(15, 11, 2, 28, 12, 11, () => 5); // Beveled stone sill
  b.fillBox(14, 22, 2, 29, 24, 11, () => 4); // Heavy structural relieving lintel
  b.fillBox(15, 13, 3, 16, 21, 10, () => 4); // Left jamb
  b.fillBox(27, 13, 3, 28, 21, 10, () => 4); // Right jamb
  // Iron mullions + leaded glass panes (material = Glass!)
  b.fillBox(17, 13, 6, 26, 21, 6, (x, y) => (x === 21 || x === 22 || y === 17 ? 18 : 32));
  // Subtle warm interior hearth ember tucked behind lower-left pane
  b.fillBox(18, 13, 4, 20, 14, 5, () => 23);

  // STAGE 2: APPLY STRUCTURALLY PLAUSIBLE DETERIORATION
  // 2a. Partial upper-right collapse (only drops unsupported parapet & roof beam above fracture slope)
  for (let y = 21; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 28; x < sx; x++) {
        const collapseH = 33 - (x - 28) * 0.92 + Math.sin(x * 0.65) * 1.4;
        if (y > collapseH) b.set(x, y, z, 0);
      }
    }
  }
  // 2b. Stress fracture cracks radiating from upper-right window lintel corner & shattered right glass pane
  for (let step = 0; step < 9; step++) {
    const cx = 27 + Math.round(step * 0.6);
    const cy = 22 + Math.round(Math.sin(step * 0.7));
    b.set(cx, cy, 10, 0);
    b.set(cx, cy - 1, 10, 1);
  }
  // Broken leaded glass shard gap in upper-right pane
  b.fillBox(23, 18, 6, 25, 20, 6, () => 0);

  // 2c. Historical battle damage: scorched soot patch near left window sill & missing individual blocks
  b.fillBox(10, 10, 10, 14, 15, 10, (x, y, z) => (h3(x, y, z, 29) > 0.45 ? 31 : b.get(x, y, z)));
  b.fillBox(9, 17, 10, 11, 19, 10, () => 0); // missing single stone block revealing mortar shadow
  b.fillBox(32, 9, 10, 34, 11, 10, () => 0);

  // 2d. Damp moss & creeping roots settling ONLY on upward-facing exposed ledges
  drapeMoss(b, 0.58, 0.34, 27);

  return b.build({
    id: 'tollhouse_constructed_guardwall',
    name: 'Construction-Aware Tollhouse Guardhouse Wall',
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * Pass III (Section 6) — Terrain Breakup: Sunken Stone Drainage Culvert & Worn Earth Verge
 * Breaks up continuous uniform masonry with drainage grates, exposed soil, broken paving & moss.
 */
export function createTerrainDrainageCulvert(): VoxelAsset {
  const sx = 28;
  const sy = 5;
  const sz = 22;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // Base soil & damp silt bed
      b.set(x, 0, z, 25);
      b.set(x, 1, z, z >= 8 && z <= 13 ? 7 : 25);

      // Sunken stone drainage channel running across z = 8..13 with iron grate bars!
      if (z >= 8 && z <= 13) {
        if (z === 8 || z === 13) {
          b.set(x, 2, z, 8);
          b.set(x, 3, z, x % 4 === 0 ? 4 : 3); // curbing lip
        } else if (x >= 9 && x <= 18 && (x % 2 === 0 || z === 9 || z === 12)) {
          b.set(x, 2, z, 18); // forged iron drainage grate!
        }
        continue;
      }

      // Worn earth path & broken irregular paving slabs flanking the culvert
      const r = h3(x * 0.35, 2, z * 0.35, 33);
      if (r < 0.34) {
        b.set(x, 2, z, 25); // exposed earth patch!
        if (h3(x, 4, z, 33) > 0.72) b.set(x, 3, z, mossTone(x, 3, z, true));
      } else {
        b.set(x, 2, z, r < 0.65 ? 3 : 4);
        if (r > 0.76) b.set(x, 3, z, 5);
      }
    }
  }

  return b.build({
    id: 'tollhouse_drainage_culvert',
    name: 'Stone Drainage Culvert & Worn Earth Verge',
    voxelSize: 0.1,
    pivot: [sx * 0.5, 2.35, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

export interface TollhouseArchitectureKit {
  walls: VoxelAsset[];
  damagedWalls: VoxelAsset[];
  pillars: VoxelAsset[];
  intactArches: VoxelAsset[];
  brokenArches: VoxelAsset[];
  floors: VoxelAsset[];
  stairs: VoxelAsset;
  carvedRelief: VoxelAsset;
  collapsedSection: VoxelAsset;
  constructedGuardWall: VoxelAsset;
  drainageCulvert: VoxelAsset;
  all: VoxelAsset[];
}

let cachedKit: TollhouseArchitectureKit | null = null;

export function getTollhouseArchitectureKit(): TollhouseArchitectureKit {
  if (cachedKit) return cachedKit;
  const walls = [
    createWallVariant('intact'),
    createWallVariant('niche'),
    createWallVariant('arrowSlit'),
    createWallVariant('carvedFrieze'),
    createWallVariant('overgrown'),
    createWallVariant('steppedBase'),
  ];
  const damagedWalls = [
    createDamagedWallVariant('breach'),
    createDamagedWallVariant('diagonalCollapse'),
    createDamagedWallVariant('toppledParapet'),
    createDamagedWallVariant('rootSplit'),
  ];
  const pillars = [
    createPillarDesign('flutedIntact'),
    createPillarDesign('squarePilaster'),
    createPillarDesign('fracturedDrum'),
    createPillarDesign('ironBraced'),
  ];
  const intactArches = [
    createArchwayDesign('imperialTollgate'),
    createArchwayDesign('vaultedColonnade'),
    createArchwayDesign('reliefKeystone'),
  ];
  const brokenArches = [
    createArchwayDesign('brokenRight'),
    createArchwayDesign('brokenCrownGap'),
    createArchwayDesign('brokenStubs'),
  ];
  const floors = [
    createFloorVariant('tollStrip'),
    createFloorVariant('mossyCobble'),
    createFloorVariant('sunkenPuddle'),
    createFloorVariant('rubbleDusted'),
  ];
  const stairs = createStoneStairs();
  const carvedRelief = createCarvedTollRelief();
  const collapsedSection = createCollapsedSection();
  const constructedGuardWall = createConstructionAwareGuardWall();
  const drainageCulvert = createTerrainDrainageCulvert();

  cachedKit = {
    walls,
    damagedWalls,
    pillars,
    intactArches,
    brokenArches,
    floors,
    stairs,
    carvedRelief,
    collapsedSection,
    constructedGuardWall,
    drainageCulvert,
    all: [
      ...walls,
      ...damagedWalls,
      ...pillars,
      ...intactArches,
      ...brokenArches,
      ...floors,
      stairs,
      carvedRelief,
      collapsedSection,
      constructedGuardWall,
      drainageCulvert,
    ],
  };
  return cachedKit;
}
