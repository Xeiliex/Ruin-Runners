import * as THREE from 'three';
import type { StageSpec } from '../stagespecs/stageSpec';
import type { StagePathCurve } from '../rendering/StagePathCurve';

/**
 * Rising depth pass (prototype, 2026-12-23): near-camera foreground framing
 * for StageSpec stages, after Eiyuden Chronicle: Rising's layered side view.
 *
 * Sparse clusters (dark moss foliage silhouettes, broken stone, exposed
 * roots, fern fronds) sit on the meadow in FRONT of the combat lane
 * (lat >= 4.6; lane front curb is lat 3.75, heroes/enemies lat ~0), below
 * the retaining wall, following the winding spine via StagePathCurve.
 * Tops are height-capped by lateral distance so a cluster frames the bottom
 * of the frame without ever covering the lane, platform rects, or actors:
 * nearer clusters may be taller because they project lower in frame.
 * Clusters are seeded per stage and ~1 in 5 slots is left empty — gaps,
 * not a picket fence.
 *
 * Cost: 4 InstancedMeshes total (foliage / stone / roots / fronds),
 * no shadow casting, procedural geometry only, no new assets.
 * Palette stays inside WORLD_ART_DIRECTION.md (moss #264222-#689143 low
 * end, limestone #574f45-#9c907b low-mid, dark oak #2e1e13-#69482e);
 * foreground reads darker than the lane so heroes pop (Rising separation).
 */

export interface ForegroundDepthResult {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  instances: number;
}

const MEADOW_Y = -0.32; // surrounding ground plane height in the renderer

// Deterministic pseudo-random from a string seed (stable across reloads).
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

interface Inst {
  pos: THREE.Vector3;
  yaw: number; tiltX: number; tiltZ: number;
  scale: [number, number, number];
  color: number;
}

/** Highest world Y a foreground piece at this lat may reach. */
const topCap = (lat: number) => 0.3 + Math.max(0, lat - 4.5) * 0.17;

export function buildForegroundDepth(
  spec: StageSpec,
  worldLen3d: number,
  stagePath: StagePathCurve,
  stoneMaterial?: THREE.Material,
): ForegroundDepthResult {
  const rnd = seeded(`fg-depth:${spec.stageId}`);
  const group = new THREE.Group();
  group.name = `ForegroundDepth_${spec.stageId}`;

  const foliage: Inst[] = [];
  const stone: Inst[] = [];
  const roots: Inst[] = [];
  const fronds: Inst[] = [];
  const tmp = new THREE.Vector3();

  const place = (
    list: Inst[], s: number, lat: number, y: number,
    scale: [number, number, number], color: number,
    yawOff = 0, tiltX = 0, tiltZ = 0,
  ) => {
    const f = stagePath.sample(s);
    stagePath.mapPoint(s, y, lat, tmp);
    list.push({ pos: tmp.clone(), yaw: f.yaw + yawOff, tiltX, tiltZ, scale, color });
  };

  // Scar crater: ash/basalt/vitrified-crystal foreground, not moss/oak.
  const ash = spec.theme === 'scar';
  // Watchtower climb: snowdrift/frost-scrub foreground — no moss in snow.
  // Drifts stay blue-grey (darker than the lane snow so heroes pop against
  // the twilight ridge), scrub is slate-pine, never moss green. Shared by
  // future watchtower-theme specs (Vaelor, Iron Choir) when they land.
  const snow = spec.theme === 'watchtower';
  // Indoor vaults (Granary sinks, first indoor spec): dark river-silt
  // mounds, broken brick/stone slabs and fallen timber silhouettes in
  // torchlight — no moss, no fronds, nothing that grew here. Keyed by
  // theme so future indoor specs inherit it (Oakhaven/Archives on
  // 'granary'); spec stages only, as with every branch.
  const indoor = spec.theme === 'granary';
  // Kiln burns: inherits the indoor slab/timber foreground, charred —
  // charcoal ash mounds, slag slabs, burnt timber silhouettes. Ember is
  // spent on the magma plane and furnace cracks, not the foreground:
  // restrained heat, never saturated lava. Spec stages only.
  const ember = spec.theme === 'kiln';
  // Abbey floods: inherits the indoor silt/slab/timber foreground, drowned
  // in teal — flat silt mounds, wet stone slabs, waterlogged timber, and
  // fronds read as fen reeds at the waterline. Shared by future abbey-theme
  // specs (Salt Causeway tides) when they land.
  const flood = spec.theme === 'abbey';
  const MOSS = ash
    ? [0x2c2624, 0x3a2f2a, 0x241f22, 0x4a382c, 0x33291f, 0x54402e]
    : snow
      ? [0x8fa3b8, 0x7d92a8, 0xa8bccb, 0x2c3e46, 0x6e8299, 0x36494f]
      : flood
        ? [0x173a36, 0x1e4a42, 0x122e2c, 0x27594c, 0x1a4038, 0x2f6650]
        : ember
          ? [0x241a16, 0x2e201a, 0x1c1411, 0x38261c, 0x2a1d17, 0x42301f]
          : indoor
          ? [0x2e2118, 0x3a2a1c, 0x241a12, 0x463322, 0x332619, 0x4f3a26]
          : [0x264222, 0x2e4f28, 0x1f3820, 0x38582c, 0x2a4630, 0x416636];
  // Near-white tints: they multiply the shared masonry texture (cold in
  // snow, warm brick-brown indoors).
  const STONE = ash ? [0x9a8878, 0x8a7666, 0xa89480, 0x7a6656]
    : snow ? [0xaebac4, 0x9fadb9, 0xbcc8d2, 0x8d9dab]
    : flood ? [0x8fa8a4, 0x7d9894, 0x9db5ae, 0x6e8884]
    : ember ? [0x8a6a58, 0x77594a, 0x977a66, 0x664c3e]
    : indoor ? [0xa88a70, 0x96785e, 0xb89a7c, 0x86684f]
    : [0xb8ab98, 0xa79a86, 0xc4b8a4, 0x978a76];
  const OAK = ash ? [0x1f1a18, 0x2c211c, 0x3a2a20]
    : snow ? [0x2a2320, 0x372c26, 0x211c1a]
    : flood ? [0x1c2422, 0x26302c, 0x161e1c]
    : ember ? [0x17100d, 0x201612, 0x120c0a]
    : indoor ? [0x241812, 0x322218, 0x1c130e]
    : [0x2e1e13, 0x3d2817, 0x4a3421];
  const pick = (arr: number[]) => arr[Math.floor(rnd() * arr.length)];

  const addBlob = (s: number, lat: number, r: number) => {
    // Indoor blobs are silt mounds: flatter, settled, half-buried.
    const squash = indoor || flood || ember ? 0.26 + rnd() * 0.16 : 0.42 + rnd() * 0.24;
    const top = Math.min(MEADOW_Y + r * squash * 2 * 0.82, topCap(lat));
    const cy = top - r * squash;
    place(foliage, s, lat, cy, [r * (0.9 + rnd() * 0.5), r * squash, r * (0.8 + rnd() * 0.4)],
      pick(MOSS), rnd() * Math.PI * 2, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3);
  };

  const addFronds = (s: number, lat: number, n: number, big: number) => {
    // Nothing grows in the vaults: frond slots become extra silt mounds.
    if (indoor || ember) { addBlob(s, Math.max(4.6, lat), 0.55 * big); return; }
    for (let i = 0; i < n; i++) {
      const fs = s + (rnd() - 0.5) * 1.5 * big;
      const flat = lat + (rnd() - 0.5) * 0.9;
      const h = Math.min((0.7 + rnd() * 0.65) * big, topCap(flat) - MEADOW_Y + 0.25);
      place(fronds, fs, flat, MEADOW_Y + h / 2 - 0.06,
        [0.95 * big * (0.8 + rnd() * 0.5), h, 0.38 * big],
        pick(MOSS), rnd() * Math.PI * 2, (rnd() - 0.5) * 0.85, (rnd() - 0.5) * 0.85);
    }
  };

  const addRoots = (s: number, lat: number, big: number) => {
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const heading = (i / n) * Math.PI * 2 + rnd() * 0.8;
      const len = (1.1 + rnd() * 1.1) * big;
      // Root lies mostly flat, arcing out of the moss; centre offset along
      // its heading so roots radiate from the cluster heart.
      const rs = s + Math.cos(heading) * len * 0.32;
      const rlat = Math.max(4.55, lat + Math.sin(heading) * len * 0.32);
      place(roots, rs, rlat, MEADOW_Y + 0.1 + rnd() * 0.12,
        [1, len, 1], pick(OAK),
        -heading, 0, Math.PI / 2 - 0.18 - rnd() * 0.3);
    }
    // One broken stump the roots belong to.
    const stumpH = Math.min(0.55 * big, topCap(lat) - MEADOW_Y);
    place(roots, s, lat, MEADOW_Y + stumpH / 2 - 0.08,
      [2.6 * big, stumpH, 2.6 * big], pick(OAK), rnd() * 3, (rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22);
  };

  const addStone = (s: number, lat: number, big: number) => {
    // One tilted stub (broken pier / waystone base) ...
    const stubH = Math.min((0.7 + rnd() * 0.6) * big, topCap(lat) - MEADOW_Y + 0.1);
    place(stone, s, lat, MEADOW_Y + stubH / 2 - 0.12,
      [0.55 * big, stubH, 0.5 * big], pick(STONE),
      rnd() * 0.9, (rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.2);
    // ... and fallen slabs half-buried around it.
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const ss = s + (rnd() - 0.5) * 2.2 * big;
      const slat = Math.max(4.55, lat + (rnd() - 0.5) * 1.1);
      place(stone, ss, slat, MEADOW_Y + 0.08 + rnd() * 0.1,
        [(0.6 + rnd() * 0.8) * big, 0.2 + rnd() * 0.16, (0.45 + rnd() * 0.5) * big],
        pick(STONE), rnd() * Math.PI, (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.35);
    }
  };

  // --- Framing clusters along the spine -----------------------------------
  // Bands: edge (just below retaining wall, small), mid, near (big
  // silhouettes cropped by the bottom of frame, rarer).
  let s = -3 + rnd() * 3;
  while (s < worldLen3d + 4) {
    const slot = rnd();
    if (slot > 0.25) { // ~25% of slots stay empty: breathing gaps
      const band = rnd();
      const lat = band < 0.34 ? 4.9 + rnd() * 1.1
        : band < 0.78 ? 6.2 + rnd() * 1.9
        : 8.6 + rnd() * 2.6;
      const big = lat < 6 ? 0.75 : lat < 8.4 ? 1.05 : 1.5;
      const kind = rnd();
      if (kind < 0.42) {
        // Root + stump cluster with moss and fronds.
        addRoots(s, lat, big);
        addBlob(s + (rnd() - 0.5) * 1.6, Math.max(4.6, lat + (rnd() - 0.5)), 0.85 * big);
        if (rnd() < 0.7) addBlob(s + (rnd() - 0.5) * 2.4, Math.max(4.6, lat + (rnd() - 0.5) * 1.2), 0.6 * big);
        addFronds(s, lat, 3 + Math.floor(rnd() * 3), big);
      } else if (kind < 0.76) {
        // Broken stone with a moss cap.
        addStone(s, lat, big);
        addBlob(s + (rnd() - 0.5) * 1.2, Math.max(4.6, lat + 0.3), 0.62 * big);
        addFronds(s, lat, 2 + Math.floor(rnd() * 3), big * 0.9);
      } else {
        // Pure foliage silhouette mass.
        const n = 3 + Math.floor(rnd() * 3);
        for (let i = 0; i < n; i++) {
          addBlob(
            s + (i - (n - 1) / 2) * 0.95 * big + (rnd() - 0.5) * 0.5,
            Math.max(4.6, lat + (rnd() - 0.5) * 1.1),
            (0.95 - Math.abs(i - (n - 1) / 2) * 0.16) * big,
          );
        }
        addFronds(s, lat, 3 + Math.floor(rnd() * 4), big);
      }
    }
    s += 6.4 + rnd() * 4.0;
  }

  // --- Low moss mounds between clusters ------------------------------------
  // Breaks up the flat meadow read at small scale; kept very low so the
  // lane edge stays clean. Same instanced foliage mesh, no extra cost.
  let ms = -2 + rnd() * 2;
  while (ms < worldLen3d + 3) {
    if (rnd() > 0.35) {
      const lat = 4.7 + rnd() * 2.1;
      addBlob(ms, lat, 0.36 + rnd() * 0.34);
      if (rnd() < 0.4) addFronds(ms, lat, 2, 0.62);
    }
    ms += 2.3 + rnd() * 1.3;
  }

  // --- Build the 4 instanced meshes ----------------------------------------
  const blobGeo = new THREE.IcosahedronGeometry(1, 2);
  { // Deterministic radial noise so blobs aren't perfect spheres.
    const pos = blobGeo.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = Math.sin(v.x * 5.1 + v.y * 3.7) * 0.5 + Math.cos(v.z * 4.3 - v.y * 2.9) * 0.5;
      v.multiplyScalar(1 + n * 0.22);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    blobGeo.computeVertexNormals();
  }
  const stoneGeo = new THREE.BoxGeometry(1, 1, 1);
  const rootGeo = new THREE.CylinderGeometry(0.045, 0.13, 1, 6);
  const frondGeo = new THREE.ConeGeometry(0.5, 1, 5);
  frondGeo.translate(0, 0, 0);

  const foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.0, flatShading: true });
  const stoneMat = stoneMaterial ?? new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02, flatShading: true });
  const rootMat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.0, flatShading: true });
  const frondMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.0, flatShading: true, side: THREE.DoubleSide });

  const geometries = [blobGeo, stoneGeo, rootGeo, frondGeo];
  const materials = stoneMaterial ? [foliageMat, rootMat, frondMat] : [foliageMat, stoneMat, rootMat, frondMat];
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const col = new THREE.Color();
  let instances = 0;

  const build = (list: Inst[], geo: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
    if (list.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.name = name;
    list.forEach((b, i) => {
      dummy.position.copy(b.pos);
      dummy.rotation.set(b.tiltX, b.yaw, b.tiltZ);
      dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, col.setHex(b.color));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false; // foreground framing: keep it out of the shadow pass
    inst.receiveShadow = true;
    group.add(inst);
    instances += list.length;
  };

  build(foliage, blobGeo, foliageMat, 'ForegroundDepth_foliage');
  build(stone, stoneGeo, stoneMat, 'ForegroundDepth_stone');
  build(roots, rootGeo, rootMat, 'ForegroundDepth_roots');
  build(fronds, frondGeo, frondMat, 'ForegroundDepth_fronds');

  return { group, geometries, materials, instances };
}
