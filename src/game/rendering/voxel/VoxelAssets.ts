import { TOLLHOUSE_PALETTE } from './VoxelPalette';
import { VoxelVolumeBuilder, type VoxelAsset } from './VoxelTypes';

/**
 * Procedural MagicaVoxel-grade dark-fantasy asset library for the
 * Mossbound Tollhouse visual benchmark.
 *
 * Design principles (Volumetric HD-2D Dark Fantasy):
 * - Fine miniature voxel scale (0.08–0.10m) for rich architectural masonry, bevels, and moss.
 * - Grounded weathered stone, damp plinths, dark oak, forged iron, and verdigris bronze.
 * - Strictly lore-aligned: the bronze toll artifact is a cracked pre-Collapse counterfeit
 *   toll-chime casing, NOT a glowing true Bell or Stillbell.
 * - Every asset can also be exported to `.vox` via `serializeMagicaVoxel()` for hand-polishing
 *   in MagicaVoxel and re-imported via `parseMagicaVoxel()`.
 */

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Picks a weathered ashlar stone block palette index with mortar seams and damp base. */
function pickAshlarStone(x: number, y: number, z: number, dampHeight = 5): number {
  const course = Math.floor(y / 4);
  const blockLen = 6;
  const xOff = course % 2 === 0 ? 0 : 3;
  const inRowSeam = y % 4 === 0;
  const inColSeam = (x + xOff) % blockLen === 0;
  const h = hash3(Math.floor((x + xOff) / blockLen), course, Math.floor(z / 4));

  if (y < dampHeight) {
    if (inRowSeam || inColSeam) return 1;
    return h < 0.45 ? 7 : h < 0.8 ? 8 : 9;
  }
  if (inRowSeam && h > 0.25) return 1;
  if (inColSeam && h > 0.35) return 2;
  if (h < 0.2) return 2;
  if (h < 0.58) return 3;
  if (h < 0.84) return 4;
  if (h < 0.94) return 6;
  return 5;
}

/** Picks an organic moss tone based on height & light exposure. */
function pickMoss(x: number, y: number, z: number, sunlit = false): number {
  const h = hash3(x * 1.3, y * 1.7, z * 1.1);
  if (sunlit) return h < 0.35 ? 11 : h < 0.78 ? 12 : 13;
  return h < 0.45 ? 10 : h < 0.85 ? 11 : 12;
}

/**
 * 1. Detailed Ruined Stone Wall (`tollhouse_stone_wall`)
 * Layered ashlar masonry, damp stepped plinth, recessed arched guard-lantern alcove
 * with forged iron bars & faint residual ember, eroded stepped collapse, and creeping moss.
 */
export function createTollhouseStoneWall(): VoxelAsset {
  const sx = 44;
  const sy = 34;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Eroded diagonal silhouette on right half & broken battlement notches on left
        let maxY = 29;
        if (x > 26) {
          maxY = Math.round(29 - (x - 26) * 0.88 + Math.sin(x * 0.7) * 1.6);
        } else if (x >= 4 && x <= 11) {
          maxY = 32; // intact merlon
        } else if (x >= 16 && x <= 23) {
          maxY = 31;
        }
        // Subtle ragged top edge
        if (y > maxY + (hash3(x, 0, z) > 0.6 ? 1 : 0)) continue;

        // Stepped plinth thickness (wider at base y=0..4, cornice lip at y=25..26)
        let zMin = 3;
        let zMax = 10;
        if (y <= 2) {
          zMin = 1;
          zMax = 12;
        } else if (y <= 5) {
          zMin = 2;
          zMax = 11;
        } else if (y === 25 || y === 26) {
          zMin = 2;
          zMax = 11;
        }
        if (z < zMin || z > zMax) continue;

        // Buttress ribs at x=1..5 and x=24..27
        const isButtress = (x >= 1 && x <= 5) || (x >= 24 && x <= 27);
        if (!isButtress && y > 5 && y < 25 && (z === zMin || z === zMax)) {
          // Slight inset panel between buttresses for real depth relief
          if (x > 6 && x < 23 && y > 7 && y < 23) {
            if (z === zMax) continue;
          }
        }

        // Recessed arched guard-lantern alcove on front face (center x=14..15, y=10..20)
        const dx = x - 14.5;
        const dy = y - 15.5;
        const inArchRect = Math.abs(dx) <= 3.6 && y >= 10 && y <= 16;
        const inArchRound = y > 16 && dx * dx + (y - 16) * (y - 16) <= 13.5;
        if ((inArchRect || inArchRound) && z >= 6) {
          // Keep stone sill at y=10
          if (y === 10 && z <= 10) {
            b.set(x, y, z, 5);
          }
          continue;
        }

        // Deep jagged fracture crack running down right side of arch
        const crackX = 29 + Math.sin(y * 0.35) * 1.4;
        if (Math.abs(x - crackX) < 0.7 && y > 7 && z >= 8) continue;

        // Exposed rough mortar / inner rubble on broken right edge
        const isBrokenEdge = y >= maxY - 1 || (x > 34 && hash3(x, y, z) > 0.72);
        const col = isBrokenEdge ? (hash3(x, y, z) > 0.5 ? 2 : 6) : pickAshlarStone(x, y, z, 5);
        b.set(x, y, z, col);
      }
    }
  }

  // Iron lantern grate & faint ember brazier inside recessed alcove
  for (let y = 11; y <= 18; y++) {
    b.set(13, y, 8, 18);
    b.set(16, y, 8, 18);
  }
  for (let x = 12; x <= 17; x++) {
    b.set(x, 14, 8, 18);
  }
  // Small bronze/iron lantern bracket with warm ember heart
  b.fillBox(14, 11, 6, 15, 11, 7, () => 18);
  b.fillBox(14, 12, 6, 15, 13, 7, (x, y) => (y === 12 && x === 14 ? 23 : 20));
  b.set(15, 12, 7, 23);

  // Volumetric moss creeping over cornice, alcove rim, broken edge, and damp foot
  for (let x = 1; x < sx - 1; x++) {
    for (let z = 1; z < sz - 1; z++) {
      // Find topmost solid voxel at (x, z)
      for (let y = sy - 2; y >= 1; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          const mossNoise = hash3(x * 0.45, y * 0.2, z * 0.45);
          if (mossNoise > 0.42 || (x > 25 && mossNoise > 0.28)) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, true));
            if (mossNoise > 0.72 && y + 2 < sy) {
              b.set(x, y + 2, z, pickMoss(x, y + 2, z, true));
            }
            // Hanging front vine tendrils
            if (z >= 9 && mossNoise > 0.65) {
              const drop = 2 + Math.floor(hash3(x, 99, z) * 5);
              for (let d = 1; d <= drop; d++) {
                if (y - d > 4 && b.get(x, y - d, z + 1) === 0) {
                  b.set(x, y - d, z + 1, pickMoss(x, y - d, z + 1, d < 2));
                }
              }
            }
          }
          break;
        }
      }
      // Foot moss along front plinth
      if (z === 12 && hash3(x, 2, z) > 0.48) {
        b.set(x, 0, z, pickMoss(x, 0, z, false));
        if (hash3(x, 5, z) > 0.65) b.set(x, 1, z, pickMoss(x, 1, z, true));
      }
    }
  }

  return b.build({
    id: 'tollhouse_stone_wall',
    name: 'Mossbound Tollhouse Ruined Stone Wall',
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 2. Partially Collapsed Archway (`tollhouse_collapsed_arch`)
 * Stepped pier plinths, chamfered limestone piers, arched voussoir ring with keystone,
 * intact left entablature, jagged collapsed right shoulder, iron tie-plates, and hanging moss.
 */
export function createTollhouseCollapsedArch(): VoxelAsset {
  const sx = 50;
  const sy = 44;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 24.5;
  const archSpringY = 20;
  const innerR = 13.0;
  const outerR = 17.2;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Dramatic diagonal collapse cutting away the upper-right section
        const collapseLine = 42 - Math.max(0, x - 21) * 0.85 + Math.sin(x * 0.55) * 1.8;
        if (y > collapseLine) continue;

        const dx = x - cx;
        const absDx = Math.abs(dx);

        // Determine pier vs arch span
        let inStructure = false;
        let isVoussoir = false;
        let isKeystone = false;
        let isCornice = false;

        // Pier horizontal footprint: x in [3..12] and [37..46]
        const inLeftPier = x >= 3 && x <= 12;
        const inRightPier = x >= 37 && x <= 46;

        // Stepped plinth bases
        let zMin = 3;
        let zMax = 10;
        if (y <= 3) {
          zMin = 1;
          zMax = 12;
          if ((x >= 1 && x <= 14) || (x >= 35 && x <= 48)) inStructure = true;
        } else if (y <= 6) {
          zMin = 2;
          zMax = 11;
          if ((x >= 2 && x <= 13) || (x >= 36 && x <= 47)) inStructure = true;
        } else if (y < archSpringY) {
          // Chamfered piers with pilaster bands
          if (inLeftPier || inRightPier) {
            const pierEdge = x === 3 || x === 12 || x === 37 || x === 46;
            const zEdge = z === 3 || z === 10;
            if (!(pierEdge && zEdge)) inStructure = true;
          }
          // Capital collar right beneath arch springline
          if (y === archSpringY - 1 || y === archSpringY - 2) {
            zMin = 2;
            zMax = 11;
            if ((x >= 2 && x <= 13) || (x >= 36 && x <= 47)) {
              inStructure = true;
              isCornice = true;
            }
          }
        } else {
          // Upper arch & spandrel wall
          const dy = y - archSpringY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < innerR) continue; // Hollow arch opening!

          // Arch voussoir ring protrudes slightly in Z for crisp silhouette & shadow catch
          if (dist >= innerR && dist <= outerR) {
            isVoussoir = true;
            isKeystone = absDx <= 2.2 && dy > innerR - 1;
            zMin = isKeystone ? 1 : 2;
            zMax = isKeystone ? 12 : 11;
            inStructure = true;
          } else if (x >= 3 && x <= 46 && y <= 38) {
            // Spandrel wall above arch
            inStructure = true;
            if (y === 36 || y === 37) {
              zMin = 2;
              zMax = 11;
              isCornice = true;
            }
          }
        }

        if (!inStructure || z < zMin || z > zMax) continue;

        // Carve weathered chip pockets near collapsed right edge
        if (y > collapseLine - 2 && hash3(x, y, z) > 0.62) continue;

        let col: number;
        if (isKeystone) {
          col = (x + y) % 2 === 0 ? 5 : 4;
        } else if (isVoussoir) {
          const angleIdx = Math.floor((Math.atan2(y - archSpringY, dx) / Math.PI) * 15);
          col = angleIdx % 2 === 0 ? 4 : 3;
          if (z === zMin || z === zMax) col = angleIdx % 2 === 0 ? 5 : 4;
        } else if (isCornice) {
          col = y % 2 === 0 ? 5 : 3;
        } else {
          col = pickAshlarStone(x, y, z, 6);
        }

        b.set(x, y, z, col);
      }
    }
  }

  // Forged iron structural tie-plates bolted into the piers
  for (const px of [7, 42]) {
    b.fillBox(px - 1, 13, 11, px + 1, 14, 11, () => 18);
    b.set(px, 13, 12, 19);
    b.fillBox(px - 1, 13, 2, px + 1, 14, 2, () => 18);
  }

  // Draped volumetric moss & ivy across top ledge, collapsed fracture, and pier footings
  for (let x = 2; x < sx - 2; x++) {
    for (let z = 2; z < sz - 2; z++) {
      for (let y = sy - 2; y >= 2; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          const n = hash3(x * 0.35, y * 0.25, z * 0.35);
          if (n > 0.4) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, true));
            if (n > 0.72 && y + 2 < sy) b.set(x, y + 2, z, pickMoss(x, y + 2, z, true));
            // Hanging vines into the arch opening!
            if (z >= 9 && n > 0.62 && y > 18) {
              const vineLen = 2 + Math.floor(hash3(x, 42, z) * 7);
              for (let d = 1; d <= vineLen; d++) {
                if (b.get(x, y - d, z + 1) === 0) {
                  b.set(x, y - d, z + 1, pickMoss(x, y - d, z + 1, d <= 2));
                }
              }
            }
          }
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_collapsed_arch',
    name: 'Mossbound Tollhouse Partially Collapsed Archway',
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 3. Broken Fluted Pillar (`tollhouse_broken_pillar`)
 * Stepped damp pedestal, chamfered fluted column shaft, forged-iron repair collar,
 * diagonal fractured crown, and moss mantle.
 */
export function createTollhouseBrokenPillar(): VoxelAsset {
  const sx = 16;
  const sy = 30;
  const sz = 16;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 7.5;
  const cz = 7.5;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Diagonal sheared fracture crown
        const shearY = 23 + (x - cx) * 0.55 - (z - cz) * 0.25 + (hash3(x, 0, z) - 0.5) * 1.5;
        if (y > shearY) continue;

        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (y <= 2) {
          if (dx <= 6.8 && dz <= 6.8) b.set(x, y, z, pickAshlarStone(x, y, z, 4));
        } else if (y <= 5) {
          if (dx <= 5.5 && dz <= 5.5 && dx + dz <= 9.2) {
            b.set(x, y, z, y === 5 ? 5 : pickAshlarStone(x, y, z, 5));
          }
        } else if (y === 6 || y === 15) {
          // Molded stone torus collar (y=6) & forged iron clamp ring (y=15)
          if (dist <= 4.7) {
            b.set(x, y, z, y === 15 && dist > 3.6 ? 18 : 5);
          }
        } else {
          // Fluted cylindrical shaft
          const angle = Math.atan2(z - cz, x - cx);
          const flute = Math.cos(angle * 8) * 0.35;
          if (dist <= 4.2 + flute) {
            const col = dist > 3.8 ? pickAshlarStone(x, y, z, 6) : 2;
            b.set(x, y, z, col);
          }
        }
      }
    }
  }

  // Moss growing over sheared crown & damp left side
  for (let z = 1; z < sz - 1; z++) {
    for (let x = 1; x < sx - 1; x++) {
      for (let y = sy - 2; y >= 2; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          if (x < 9 || hash3(x, y, z) > 0.45) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, true));
          }
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_broken_pillar',
    name: 'Broken Fluted Limestone Pillar',
    voxelSize: 0.09,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 4. Volumetric Stone Threshold Flooring (`tollhouse_flagstone_slab`)
 * Staggered bevelled flagstones with mossy mortar joints, damp rain corners,
 * and an oxidized bronze imperial toll boundary inlay.
 */
export function createTollhouseFlagstoneSlab(): VoxelAsset {
  const sx = 28;
  const sy = 4;
  const sz = 20;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // Base bed
      b.set(x, 0, z, 7);
      b.set(x, 1, z, 1);

      const tileRow = Math.floor(z / 5);
      const xShift = tileRow % 2 === 0 ? 0 : 3;
      const inZJoint = z % 5 === 0;
      const inXJoint = (x + xShift) % 7 === 0;

      // Central imperial oxidized bronze toll marker strip along x = 13..14
      const isInlay = (x === 13 || x === 14) && z >= 2 && z <= sz - 3;

      if (isInlay) {
        const worn = hash3(x, 2, z);
        b.set(x, 2, z, worn < 0.45 ? 22 : worn < 0.8 ? 20 : 21);
        continue;
      }

      if (inZJoint || inXJoint) {
        // Sunken damp mortar with creeping moss tufts in seams
        if (hash3(x, 9, z) > 0.55) {
          b.set(x, 2, z, pickMoss(x, 2, z, false));
        }
        continue;
      }

      const h = hash3(Math.floor((x + xShift) / 7), tileRow, 3);
      // Slight elevation jitter (y=2 vs y=3) gives authentic uneven ancient flagstones
      const dampCorner = (x < 5 || z < 4 || z > sz - 5) && h < 0.6;
      const col = dampCorner ? (h < 0.3 ? 8 : 9) : h < 0.3 ? 2 : h < 0.7 ? 3 : h < 0.9 ? 4 : 6;
      b.set(x, 2, z, col);
      if (h > 0.48 && x > 1 && x < sx - 2 && z > 1 && z < sz - 2) {
        b.set(x, 3, z, col === 3 ? 4 : col);
      }
    }
  }

  return b.build({
    id: 'tollhouse_flagstone_slab',
    name: 'Weathered Imperial Tollhouse Flagstone Slab',
    voxelSize: 0.1,
    pivot: [sx * 0.5, 2.2, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 5. Fallen Masonry & Rubble Cluster (`tollhouse_rubble_pile`)
 * Half-buried fallen fluted column drum, tumbled ashlar blocks, stone splinters, and moss.
 */
export function createTollhouseRubblePile(): VoxelAsset {
  const sx = 22;
  const sy = 14;
  const sz = 18;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Mound of damp earth & splintered stone base
  for (let y = 0; y < 7; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const dx = (x - 10.5) / 9.5;
        const dz = (z - 8.5) / 7.5;
        const r = dx * dx + dz * dz + y * 0.14;
        if (r < 0.95 + (hash3(x, y, z) - 0.5) * 0.25) {
          b.set(x, y, z, y <= 1 ? 7 : pickAshlarStone(x, y, z, 2));
        }
      }
    }
  }

  // Fallen column drum resting diagonally on left side
  for (let y = 2; y < 11; y++) {
    for (let z = 4; z < 14; z++) {
      for (let x = 3; x < 12; x++) {
        const dy = y - 6.2;
        const dz = z - 8.8;
        if (dy * dy + dz * dz <= 12.2) {
          const brokenEnd = x === 3 && hash3(x, y, z) > 0.5;
          if (!brokenEnd) b.set(x, y, z, x === 11 ? 5 : pickAshlarStone(x, y, z, 3));
        }
      }
    }
  }

  // Tilted rectangular ashlar block wedged on right side
  b.fillBox(12, 2, 6, 18, 7, 12, (x, y, z) => (y === 7 ? 4 : pickAshlarStone(x, y, z, 2)));
  // Smaller stone fragments
  b.fillBox(14, 7, 7, 17, 10, 10, (x, y, z) => pickAshlarStone(x, y, z, 2));

  // Moss blankets tucked into rubble crevices
  for (let z = 1; z < sz - 1; z++) {
    for (let x = 1; x < sx - 1; x++) {
      for (let y = sy - 2; y >= 1; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          if (hash3(x * 0.5, y, z * 0.5) > 0.52) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, y > 5));
          }
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_rubble_pile',
    name: 'Collapsed Masonry & Fallen Column Drum',
    voxelSize: 0.085,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 6. Abandoned Wooden Supply Cart (`tollhouse_abandoned_cart`)
 * Aged dark-oak handcart with iron corner straps, spoked wheel with iron tire,
 * splintered second wheel, bound supply crate, salt-linen sacks, and undercarriage moss.
 */
export function createTollhouseAbandonedCart(): VoxelAsset {
  const sx = 28;
  const sy = 18;
  const sz = 18;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  // Cart wooden bed (slightly tilted left-to-right because right wheel broke)
  for (let x = 5; x <= 21; x++) {
    const tiltY = x > 14 ? 4 : 5;
    for (let z = 3; z <= 14; z++) {
      // Deck planks
      const plank = (z % 2 === 0) ? 15 : 14;
      b.set(x, tiltY, z, plank);
      // Side rails
      if (z === 3 || z === 14 || x === 5 || x === 21) {
        const railH = x === 21 ? 2 : 4; // broken rear tailgate
        for (let h = 1; h <= railH; h++) {
          if (h === 3 && (x === 10 || x === 16)) continue; // slat gap
          const isIronCorner = (x === 5 || x === 21) && (z === 3 || z === 14) && (h === 1 || h === 3);
          b.set(x, tiltY + h, z, isIronCorner ? 18 : h === railH ? 16 : 15);
        }
      }
    }
  }

  // Front pull handles extending left (x=0..4)
  for (let x = 0; x <= 4; x++) {
    const hy = Math.max(2, 5 - Math.floor((5 - x) * 0.5));
    b.set(x, hy, 5, 16);
    b.set(x, hy, 12, 16);
  }

  // Iron axle & undercarriage
  b.fillBox(12, 3, 2, 13, 4, 15, () => 18);

  // Intact front-facing spoked wooden wheel at z=16, centered at (12.5, 4.5)
  for (let y = 0; y <= 9; y++) {
    for (let x = 8; x <= 17; x++) {
      const dx = x - 12.5;
      const dy = y - 4.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 3.6 && d <= 4.7) {
        b.set(x, y, 16, d > 4.2 ? 18 : 15); // iron tire over oak rim
      } else if (d <= 1.3) {
        b.set(x, y, 16, 19); // steel hub
      } else if (d < 3.6) {
        const onCross = Math.abs(dx) < 0.7 || Math.abs(dy) < 0.7 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.65;
        if (onCross) b.set(x, y, 16, 16);
      }
    }
  }

  // Splintered rear wheel half-collapsed at z=1
  for (let y = 0; y <= 6; y++) {
    for (let x = 9; x <= 16; x++) {
      const dx = x - 12.5;
      const dy = y - 3.2;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 2.8 && d <= 3.8 && y <= 5) {
        b.set(x, y, 1, d > 3.4 ? 18 : 14);
      }
    }
  }

  // Bound wooden supply crate inside cart (x=7..13, z=5..11)
  b.fillBox(7, 6, 5, 13, 12, 11, (x, y, z) => {
    const edge = x === 7 || x === 13 || y === 6 || y === 12 || z === 5 || z === 11;
    if (edge && (y === 9 || x === 10)) return 18; // iron crate strapping
    return edge ? 16 : 15;
  });

  // Two weathered salt-linen trade sacks slumped in back of cart (x=14..19)
  for (let y = 5; y <= 11; y++) {
    for (let z = 5; z <= 12; z++) {
      for (let x = 14; x <= 20; x++) {
        const d1 = ((x - 16.5) / 2.6) ** 2 + ((y - 7.5) / 2.6) ** 2 + ((z - 7.5) / 2.4) ** 2;
        const d2 = ((x - 17.8) / 2.4) ** 2 + ((y - 7.0) / 2.3) ** 2 + ((z - 10.8) / 2.2) ** 2;
        if (d1 < 1.0 || d2 < 1.0) {
          b.set(x, y, z, y > 9 ? 17 : hash3(x, y, z) > 0.4 ? 17 : 16);
        }
      }
    }
  }

  // Moss creeping around stationary wheel & axle base
  b.fillBox(9, 0, 14, 15, 1, 17, (x, y, z) => (hash3(x, y, z) > 0.45 ? pickMoss(x, y, z, y === 1) : -1));
  b.fillBox(6, 0, 2, 11, 1, 5, (x, y, z) => (hash3(x, y, z) > 0.55 ? pickMoss(x, y, z, false) : -1));

  return b.build({
    id: 'tollhouse_abandoned_cart',
    name: 'Abandoned Tollhouse Supply Cart',
    voxelSize: 0.085,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 7. Oxidized Bronze & Iron Toll Artifact (`tollhouse_bronze_artifact`)
 * Lore-compliant pre-Collapse counterfeit toll-chime casing suspended on a weathered
 * iron yoke atop a mossy carved plinth — cracked, tilted, oxidized with verdigris.
 * Explicitly NOT a glowing magical Stillbell.
 */
export function createTollhouseBronzeArtifact(): VoxelAsset {
  const sx = 18;
  const sy = 26;
  const sz = 18;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 8.5;
  const cz = 8.5;

  // Carved stone plinth (y = 0..8)
  for (let y = 0; y <= 8; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const limit = y <= 1 ? 7.5 : y <= 6 ? 5.8 : 6.6;
        if (dx <= limit && dz <= limit && dx + dz <= limit * 1.65) {
          b.set(x, y, z, y === 8 ? 5 : pickAshlarStone(x, y, z, 4));
        }
      }
    }
  }

  // Forged iron yoke frame rising from plinth (y = 9..23)
  for (let y = 9; y <= 23; y++) {
    b.fillBox(3, y, 8, 4, y, 9, () => (y % 4 === 0 ? 19 : 18));
    b.fillBox(13, y, 8, 14, y, 9, () => (y % 4 === 0 ? 19 : 18));
  }
  // Iron crossbeam & finial cap
  b.fillBox(2, 22, 7, 15, 23, 10, (x, y) => (y === 23 && (x === 3 || x === 14) ? 19 : 18));
  b.fillBox(7, 24, 8, 10, 25, 9, () => 18);

  // Cracked, tilted oxidized bronze toll-bell casing suspended from y=11..21
  for (let y = 11; y <= 21; y++) {
    const t = (y - 11) / 10; // 0 = flared lip, 1 = crown
    const tiltX = (y - 16) * 0.14;
    const outerR = 4.6 * (1 - t * 0.45) + (t < 0.2 ? 0.65 : 0);
    const innerR = Math.max(0, outerR - 1.15);

    for (let z = 2; z < sz - 2; z++) {
      for (let x = 2; x < sx - 2; x++) {
        const dx = x - (cx + tiltX);
        const dz = z - cz;
        const r = Math.sqrt(dx * dx + dz * dz);
        const isCrown = y >= 20 && r <= outerR;
        const isShell = r <= outerR && r >= innerR;
        if (!isCrown && !isShell) continue;

        // Vertical foundry crack on front-right face (shows this is a broken counterfeit casing)
        if (dz > 1.2 && Math.abs(dx - 1.4 - (y - 11) * 0.12) < 0.65 && y < 18) continue;

        // Material distribution: tarnished bronze core, burnished lip rim, heavy verdigris streaks
        const h = hash3(x * 1.4, y * 1.1, z * 1.4);
        let col = 20; // tarnished bronze
        if (y === 11 || y === 12) {
          col = h > 0.35 ? 21 : 20; // burnished bronze lip edge
        } else if (h > 0.52 || (y > 16 && h > 0.35)) {
          col = 22; // oxidized verdigris patina
        } else if (h < 0.16) {
          col = 21;
        }
        b.set(x, y, z, col);
      }
    }
  }

  // Rusted iron clapper hanging motionless inside
  b.fillBox(8, 10, 8, 9, 15, 9, () => 18);
  b.fillBox(8, 9, 8, 9, 10, 9, () => 19);

  // Moss gripping the stone plinth base
  for (let z = 1; z < sz - 1; z++) {
    for (let x = 1; x < sx - 1; x++) {
      if (b.get(x, 8, z) !== 0 && hash3(x, 8, z) > 0.68) {
        b.set(x, 9, z, pickMoss(x, 9, z, true));
      }
      if (b.get(x, 1, z) !== 0 && b.get(x, 2, z) === 0 && hash3(x, 1, z) > 0.45) {
        b.set(x, 2, z, pickMoss(x, 2, z, false));
      }
    }
  }

  return b.build({
    id: 'tollhouse_bronze_artifact',
    name: 'Cracked Oxidized Bronze Toll Chime',
    voxelSize: 0.08,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 8. Overgrown Moss & Ruin Fern Cluster (`tollhouse_moss_cluster`)
 * Organic stepped cushion of damp stone, layered moss mounds, and fern-like shoots.
 */
export function createTollhouseMossCluster(): VoxelAsset {
  const sx = 16;
  const sy = 12;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let y = 0; y < 8; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const d1 = ((x - 6.5) / 5.5) ** 2 + ((y - 1.5) / 4.2) ** 2 + ((z - 6.5) / 5.0) ** 2;
        const d2 = ((x - 10.5) / 4.2) ** 2 + ((y - 1.0) / 3.4) ** 2 + ((z - 7.5) / 4.2) ** 2;
        if (d1 < 1.0 || d2 < 1.0) {
          const isTop = y >= 3 || hash3(x, y, z) > 0.3;
          b.set(x, y, z, isTop ? pickMoss(x, y, z, y >= 4) : 7);
        }
      }
    }
  }

  // Arching voxel fern fronds rising out of the moss cushion
  const frondDirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [fx, fz] of frondDirs) {
    for (let step = 0; step < 5; step++) {
      const px = Math.round(7 + fx * step * 1.15);
      const py = Math.round(4 + step * 1.15 - step * step * 0.14);
      const pz = Math.round(6 + fz * step * 1.05);
      b.set(px, py, pz, step >= 3 ? 13 : 12);
    }
  }

  return b.build({
    id: 'tollhouse_moss_cluster',
    name: 'Overgrown Tollhouse Moss & Fern Cluster',
    voxelSize: 0.085,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 9. Destructible Weathered Supply Crate (`tollhouse_voxel_crate`)
 * Compact oak-plank supply crate with corner cleats and forged iron strapping
 * designed for Phase D localized voxel chipping and shattering.
 */
export function createTollhouseVoxelCrate(): VoxelAsset {
  const sx = 12;
  const sy = 12;
  const sz = 12;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const edgeX = x === 0 || x === sx - 1;
        const edgeY = y === 0 || y === sy - 1;
        const edgeZ = z === 0 || z === sz - 1;
        const edgeCount = (edgeX ? 1 : 0) + (edgeY ? 1 : 0) + (edgeZ ? 1 : 0);

        // Leave interior hollow so shattering emits clean wooden shell planks & iron bands
        if (x >= 2 && x <= sx - 3 && y >= 2 && y <= sy - 3 && z >= 2 && z <= sz - 3) continue;

        if (edgeCount >= 2) {
          // Corner cleats & iron corner brackets
          const isIronCorner = (y <= 1 || y >= sy - 2) && (x <= 1 || x >= sx - 2) && (z <= 1 || z >= sz - 2);
          b.set(x, y, z, isIronCorner ? 18 : 16);
        } else if (edgeCount === 1) {
          // Slightly recessed plank faces: skip outer face center on alternating bands for real relief
          const isIronBand = y === 5 || y === 6;
          if (isIronBand) {
            b.set(x, y, z, 18);
          } else {
            const isPlankGap = y === 3 || y === 8;
            if (!isPlankGap) {
              b.set(x, y, z, (x + y + z) % 3 === 0 ? 14 : 15);
            }
          }
        } else {
          // Backing shell behind recessed plank seams
          b.set(x, y, z, 14);
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_voxel_crate',
    name: 'Destructible Tollhouse Supply Crate',
    voxelSize: 0.068,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 10. Destructible Fractured Limestone Cover Pillar (`tollhouse_destructible_pillar`)
 * Pre-weathered cracked stone pillar with iron clamp ring and mossy foot that chips
 * dynamically on combat impacts, showering bounded voxel stone debris onto the courtyard.
 */
export function createTollhouseDestructiblePillar(): VoxelAsset {
  const sx = 14;
  const sy = 26;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 6.5;
  const cz = 6.5;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const topShear = 21 + (x - cx) * 0.48 + (hash3(x, 0, z) - 0.5) * 1.4;
        if (y > topShear) continue;

        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const dist = Math.sqrt(dx * dx + dz * dz);

        // Pre-existing jagged stress fracture slicing diagonally across mid-shaft
        const crackZ = cz + Math.sin(y * 0.42) * 1.1;
        if (y >= 9 && y <= 16 && Math.abs(x - (cx + (y - 12) * 0.35)) < 0.75 && z >= crackZ) {
          continue;
        }

        if (y <= 2) {
          if (dx <= 5.8 && dz <= 5.8) b.set(x, y, z, pickAshlarStone(x, y, z, 4));
        } else if (y <= 4) {
          if (dx <= 4.8 && dz <= 4.8 && dx + dz <= 8.2) b.set(x, y, z, y === 4 ? 5 : pickAshlarStone(x, y, z, 4));
        } else if (y === 12) {
          if (dist <= 4.1) b.set(x, y, z, dist > 3.1 ? 18 : 3);
        } else if (dist <= 3.7) {
          b.set(x, y, z, pickAshlarStone(x, y, z, 5));
        }
      }
    }
  }

  // Moss cushion along damp base & sheared top
  for (let z = 1; z < sz - 1; z++) {
    for (let x = 1; x < sx - 1; x++) {
      for (let y = sy - 2; y >= 1; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          if (hash3(x, y, z) > 0.52) b.set(x, y + 1, z, pickMoss(x, y + 1, z, y > 10));
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_destructible_pillar',
    name: 'Fractured Destructible Ruin Pillar',
    voxelSize: 0.085,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: true,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 11. Diegetic Background-Blended Secret Entrance (`tollhouse_secret_entrance`)
 * Moss-draped weathered stone masonry wall section containing a recessed dark vaulted
 * postern archway so secret room entrances blend organically into background ruins.
 */
export function createTollhouseSecretEntrance(): VoxelAsset {
  const sx = 30;
  const sy = 28;
  const sz = 12;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 14.5;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        // Organic eroded ruin wall silhouette that feathers down on left/right edges
        const edgeDist = Math.abs(x - cx);
        const maxY = edgeDist > 10 ? 25 - (edgeDist - 10) * 1.9 + Math.sin(x) * 1.2 : 26 + (hash3(x, 0, z) > 0.65 ? 1 : 0);
        if (y > maxY) continue;

        let zMin = 1;
        let zMax = 9;
        if (y <= 2) {
          zMin = 0;
          zMax = 10;
        }
        if (z < zMin || z > zMax) continue;

        // Recessed vaulted archway opening (inner width 12 voxels, arch radius 6)
        const dx = x - cx;
        const inRect = Math.abs(dx) <= 6.0 && y >= 1 && y <= 14;
        const inArch = y > 14 && dx * dx + (y - 14) * (y - 14) <= 36.0;
        if ((inRect || inArch) && z >= 3) {
          // Deep shadowed tunnel cavity inside the wall!
          continue;
        }

        // Protruding carved stone arch surround (voussoir collar)
        const distArch = Math.sqrt(dx * dx + Math.max(0, y - 14) ** 2);
        const isArchCollar =
          ((y <= 14 && Math.abs(dx) > 6.0 && Math.abs(dx) <= 8.2) ||
            (y > 14 && distArch > 6.0 && distArch <= 8.5)) &&
          z >= 7;

        if (z <= 2 && (inRect || inArch)) {
          // Deep shadowed interior stone backing (very dark damp stone)
          b.set(x, y, z, 1);
          continue;
        }

        b.set(x, y, z, isArchCollar ? ((x + y) % 2 === 0 ? 4 : 5) : pickAshlarStone(x, y, z, 4));
      }
    }
  }

  // Subtle recessed warm sconce ember tucked deep inside upper arch ceiling (faint hint, not neon)
  b.set(14, 18, 4, 23);
  b.set(15, 18, 4, 23);
  // Subtle bronze keystone mark at crown of arch
  b.fillBox(14, 21, 9, 15, 22, 10, () => 20);
  b.set(14, 21, 10, 22);

  // Overhanging moss & ivy partially cloaking the arch lintel so it blends into ruins
  for (let x = 2; x < sx - 2; x++) {
    for (let z = 2; z < sz - 1; z++) {
      for (let y = sy - 2; y >= 3; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          const n = hash3(x * 0.4, y * 0.25, z * 0.4);
          if (n > 0.36) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, true));
            if (z >= 8 && n > 0.56) {
              const drop = 2 + Math.floor(hash3(x, 77, z) * 6);
              for (let d = 1; d <= drop; d++) {
                if (y - d > 9 && b.get(x, y - d, z + 1) === 0) {
                  b.set(x, y - d, z + 1, pickMoss(x, y - d, z + 1, d < 3));
                }
              }
            }
          }
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_secret_entrance',
    name: 'Concealed Mossy Postern Entrance',
    voxelSize: 0.092,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 11b. Flush Concealed Stone Door Slab (`tollhouse_secret_slab`)
 * Sits inside `tollhouse_secret_entrance` while sealed, featuring flush ashlar seams,
 * rusted iron ring latch, and subtle moss so it camouflages into the stone wall until opened.
 */
export function createTollhouseSecretSlab(): VoxelAsset {
  const sx = 12;
  const sy = 20;
  const sz = 4;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 5.5;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const dx = x - cx;
        if (y > 13 && dx * dx + (y - 13) * (y - 13) > 35.0) continue;
        // Weathered timber-and-stone recessed postern door with iron bands
        const isIronBand = y === 4 || y === 12;
        const isEdgeSeam = x === 0 || x === sx - 1;
        if (isIronBand && z >= 2) {
          b.set(x, y, z, 18);
        } else if (isEdgeSeam) {
          b.set(x, y, z, 1);
        } else {
          b.set(x, y, z, z === 3 ? pickAshlarStone(x + 4, y, z, 3) : 14);
        }
      }
    }
  }

  // Oxidized bronze latch ring on right center
  b.fillBox(8, 8, 3, 9, 9, 3, () => 20);
  b.set(9, 8, 3, 22);

  return b.build({
    id: 'tollhouse_secret_slab',
    name: 'Concealed Postern Stone Slab',
    voxelSize: 0.092,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

/**
 * 12. Diegetic Background-Blended Stage Exit Gatehouse (`tollhouse_exit_gatehouse`)
 * Monumental weathered ruined stone gatehouse archway with buttressed flanks, raised
 * iron portcullis teeth, hanging ivy, and recessed warm lantern sconces.
 */
export function createTollhouseExitGatehouse(): VoxelAsset {
  const sx = 38;
  const sy = 34;
  const sz = 14;
  const b = new VoxelVolumeBuilder(sx, sy, sz, TOLLHOUSE_PALETTE);
  const cx = 18.5;
  const archSpringY = 16;
  const innerR = 8.5;

  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const absDx = Math.abs(x - cx);
        // Tapered outer buttress walls blending organically into canyon/ruins
        const maxY = absDx > 14 ? 28 - (absDx - 14) * 2.4 : 31 + (absDx < 6 ? 2 : 0);
        if (y > maxY + (hash3(x, 0, z) > 0.6 ? 1 : 0)) continue;

        let zMin = 1;
        let zMax = 10;
        if (y <= 3) {
          zMin = 0;
          zMax = 12;
        } else if (y === 27 || y === 28) {
          zMin = 1;
          zMax = 11;
        }
        if (z < zMin || z > zMax) continue;

        const dy = Math.max(0, y - archSpringY);
        const inOpening =
          (y <= archSpringY && absDx <= innerR) ||
          (y > archSpringY && absDx * absDx + dy * dy <= innerR * innerR);

        if (inOpening && z >= 3) {
          // Raised rusted iron portcullis teeth hanging at top of archway (y=19..24, z=7)
          if (z === 7 && y >= 19 && y <= 24 && Math.round(x) % 3 === 0) {
            b.set(x, y, z, 18);
          }
          continue;
        }

        if (inOpening && z <= 2) {
          // Deep shadowed tunnel backing
          b.set(x, y, z, 1);
          continue;
        }

        // Protruding voussoir stones around arch
        const dist = Math.sqrt(absDx * absDx + dy * dy);
        const isVoussoir = y > archSpringY && dist > innerR && dist <= innerR + 2.8 && z >= 8;
        b.set(x, y, z, isVoussoir ? ((Math.floor(x / 2) + y) % 2 === 0 ? 5 : 4) : pickAshlarStone(x, y, z, 5));
      }
    }
  }

  // Twin recessed iron wall sconces with warm welcoming hearth embers flanking the gatehouse
  for (const sxOff of [-11, 11]) {
    const lx = Math.round(cx + sxOff);
    b.fillBox(lx - 1, 11, 10, lx + 1, 12, 11, () => 18);
    b.fillBox(lx, 13, 11, lx, 14, 11, () => 23);
  }

  // Draped moss along battlements & arch top
  for (let x = 2; x < sx - 2; x++) {
    for (let z = 2; z < sz - 2; z++) {
      for (let y = sy - 2; y >= 4; y--) {
        if (b.get(x, y, z) !== 0 && b.get(x, y + 1, z) === 0) {
          const n = hash3(x * 0.35, y * 0.25, z * 0.35);
          if (n > 0.38) {
            b.set(x, y + 1, z, pickMoss(x, y + 1, z, true));
            if (z >= 9 && n > 0.62) {
              const drop = 2 + Math.floor(hash3(x, 31, z) * 6);
              for (let d = 1; d <= drop; d++) {
                if (y - d > 12 && b.get(x, y - d, z + 1) === 0) {
                  b.set(x, y - d, z + 1, pickMoss(x, y - d, z + 1, d < 2));
                }
              }
            }
          }
          break;
        }
      }
    }
  }

  return b.build({
    id: 'tollhouse_exit_gatehouse',
    name: 'Ruined Tollhouse Exit Gatehouse',
    voxelSize: 0.095,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'procedural',
    license: 'Project Original',
  });
}

export interface TollhouseVoxelLibrary {
  stoneWall: VoxelAsset;
  collapsedArch: VoxelAsset;
  brokenPillar: VoxelAsset;
  flagstoneSlab: VoxelAsset;
  rubblePile: VoxelAsset;
  abandonedCart: VoxelAsset;
  bronzeArtifact: VoxelAsset;
  mossCluster: VoxelAsset;
  voxelCrate: VoxelAsset;
  destructiblePillar: VoxelAsset;
  secretEntrance: VoxelAsset;
  secretSlab: VoxelAsset;
  exitGatehouse: VoxelAsset;
  all: VoxelAsset[];
}

let cachedLibrary: TollhouseVoxelLibrary | null = null;

export function getTollhouseVoxelLibrary(): TollhouseVoxelLibrary {
  if (cachedLibrary) return cachedLibrary;
  const stoneWall = createTollhouseStoneWall();
  const collapsedArch = createTollhouseCollapsedArch();
  const brokenPillar = createTollhouseBrokenPillar();
  const flagstoneSlab = createTollhouseFlagstoneSlab();
  const rubblePile = createTollhouseRubblePile();
  const abandonedCart = createTollhouseAbandonedCart();
  const bronzeArtifact = createTollhouseBronzeArtifact();
  const mossCluster = createTollhouseMossCluster();
  const voxelCrate = createTollhouseVoxelCrate();
  const destructiblePillar = createTollhouseDestructiblePillar();
  const secretEntrance = createTollhouseSecretEntrance();
  const secretSlab = createTollhouseSecretSlab();
  const exitGatehouse = createTollhouseExitGatehouse();
  cachedLibrary = {
    stoneWall,
    collapsedArch,
    brokenPillar,
    flagstoneSlab,
    rubblePile,
    abandonedCart,
    bronzeArtifact,
    mossCluster,
    voxelCrate,
    destructiblePillar,
    secretEntrance,
    secretSlab,
    exitGatehouse,
    all: [
      stoneWall,
      collapsedArch,
      brokenPillar,
      flagstoneSlab,
      rubblePile,
      abandonedCart,
      bronzeArtifact,
      mossCluster,
      voxelCrate,
      destructiblePillar,
      secretEntrance,
      secretSlab,
      exitGatehouse,
    ],
  };
  return cachedLibrary;
}
