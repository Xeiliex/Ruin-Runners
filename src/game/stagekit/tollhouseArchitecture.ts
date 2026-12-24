import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../assetUrl';
import type { StageSpec } from '../stagespecs/stageSpec';
import { kitById } from './kitRegistry';
import type { StagePathCurve } from '../rendering/StagePathCurve';

/**
 * Christmas Push Section 3 — Mossbound Tollhouse architectural presentation
 * layer (2026-12-24). Visual only, Tollhouse only, reversible by removing
 * the single call site in Hd2dSceneRenderer.
 *
 * StageSpec cannot express visual-only placement without overloading
 * gameplay piece IDs, so this isolated layer anchors to the same datum the
 * spec uses: arc-length fraction `s` along the StagePathCurve spine, `lat`
 * across it (- rear, + camera), world Y with ground at 0. It reads spec
 * pieces only to put supports under their authoritative rects; it writes
 * nothing back. No rects, zones, bends, physics, enemies, save IDs, hidden
 * discoveries, or persistence are touched. Destructible pieces keep their
 * own meshes/state; supports sit behind/below decks and never conceal them.
 *
 * Rooms, not a row: entry court -> compressed gate -> crossing viaduct ->
 * broad courtyard -> compressed vault -> release. Rear wall returns,
 * buttresses, cornices, recesses, damp line, repair mortar, filled arch,
 * door sockets, beam ends (micro-history, purely visual). Foreground
 * partial-ruin stubs stay below the sightline with gaps at combat beats.
 * Deep-background silhouettes sit in fog with sky gaps between.
 *
 * Cost: 3 InstancedMeshes (textured stone / plain stone / timber),
 * no shadow casting, existing materials only, no new assets.
 *
 * M1 arcade return (2026-12-24, Christmas Push Section 5): the Foundry
 * blind-arch connector GLB (4.8 x 3.9 x 1.3 m, sole Y=0, front +Z) replaces
 * stretches of the procedural rear wall at eight placements as ONE
 * InstancedMesh. Procedural instances inside those footprints are built
 * into rear-fallback meshes that stay visible until the GLB loads, so a
 * missing/failed GLB leaves the current architecture byte-for-byte the
 * fallback. Visual only: no rects, collision, destructibles, discoveries,
 * or StageSpec data are touched. Reversible by removing this block.
 */

export interface TollhouseArchitectureResult {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  instances: number;
  /** Resolves true once the M1 arcade GLB is instanced, false on fallback. */
  arcadeReady: Promise<boolean>;
  disposeArcade: () => void;
}

// M1 placements along the route (arc-length fraction, rear lat). Chosen to
// flank thresholds/landmark and sit behind kit decks: entry, pre-gate,
// post-gate, crossing, mid-vault approach, courtyard, vault, release.
const ARCADE_PLACEMENTS: { t: number; lat: number }[] = [
  { t: 0.065, lat: -3.7 },
  { t: 0.165, lat: -3.75 },
  { t: 0.315, lat: -3.7 },
  { t: 0.435, lat: -3.75 },
  { t: 0.54, lat: -3.7 },
  { t: 0.665, lat: -3.75 },
  { t: 0.795, lat: -3.7 },
  { t: 0.925, lat: -3.75 },
];
const ARCADE_HALF_W = 2.55; // 2.4 m half-width + margin, metres along spine

let arcadeCache: Promise<THREE.Group | null> | null = null;
function loadArcade(): Promise<THREE.Group | null> {
  if (!arcadeCache) {
    const loader = new GLTFLoader();
    arcadeCache = fetch(assetUrl('/assets/foundry/kit/tollhouse_arcade_return.glb'))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((buf) => new Promise<THREE.Group | null>((resolve) => {
        loader.parse(buf, '', (g) => resolve(g.scene), () => resolve(null));
      }))
      .catch(() => null);
  }
  return arcadeCache;
}

interface Inst {
  pos: THREE.Vector3;
  yaw: number;
  tiltZ: number;
  scale: [number, number, number];
  color: number;
}

const GROUND_Y = 584; // sim px, mirrors HD2D_GROUND_Y
const PX = 1 / 52; // sim px -> world units, mirrors WORLD_SCALE

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

// Room profile along the route: rear-wall height + density per room.
const ROOMS: { to: number; wallH: number; density: number; name: string }[] = [
  { to: 0.18, wallH: 3.4, density: 0.82, name: 'entry-court' },
  { to: 0.34, wallH: 5.6, density: 0.96, name: 'gate-threshold' },
  { to: 0.58, wallH: 4.4, density: 0.78, name: 'crossing-viaduct' },
  { to: 0.78, wallH: 3.1, density: 0.7, name: 'courtyard' },
  { to: 0.92, wallH: 5.9, density: 0.95, name: 'vault' },
  { to: 1.01, wallH: 3.8, density: 0.8, name: 'release' },
];
const roomAt = (t: number) => ROOMS.find((r) => t < r.to) ?? ROOMS[ROOMS.length - 1];

// Combat-beat fractions: foreground stays empty here (deliberate gaps).
const BEATS = [0.12, 0.25, 0.48, 0.69, 0.87];

export function buildTollhouseArchitecture(
  spec: StageSpec,
  worldLen3d: number,
  stagePath: StagePathCurve,
  masonryMaterial?: THREE.Material,
  isAlive: () => boolean = () => true,
): TollhouseArchitectureResult {
  const rnd = seeded('tollhouse-architecture:v1');
  const group = new THREE.Group();
  group.name = 'TollhouseArchitecture_presentation';
  const stone: Inst[] = []; // textured masonry (supports, near architecture)
  const plain: Inst[] = []; // flat limestone (rear wall, background, recesses)
  const timber: Inst[] = []; // beam ends, sockets' timber traces
  // Rear-wall instances inside M1 footprints: visible until the GLB loads,
  // then hidden. RNG consumption is identical either way, so the rest of
  // the layer (and the whole fallback look) is unchanged.
  const fallbackStone: Inst[] = [];
  const fallbackPlain: Inst[] = [];
  const fallbackTimber: Inst[] = [];
  const inArcade = (t: number) =>
    ARCADE_PLACEMENTS.some((p) => Math.abs(t - p.t) * worldLen3d < ARCADE_HALF_W);
  const tmp = new THREE.Vector3();

  const LIMESTONE = [0x6f6455, 0x5f564a, 0x7a6f5e, 0x554c40, 0x675c4e];
  const DARK = [0x3a352c, 0x2e2a24, 0x453e33];
  const MOSS_DAMP = [0x35452e, 0x2c3d28, 0x40543a];
  const REPAIR = [0xb0a48e, 0xa29880];
  const FOG_SILHOUETTE = [0x7d8478, 0x868c7e, 0x747c70];
  const pick = (arr: number[]) => arr[Math.floor(rnd() * arr.length)];

  const put = (
    list: Inst[], t: number, lat: number, yCenter: number,
    size: [number, number, number], color: number, tiltZ = 0, yawOff = 0,
  ) => {
    const s = t * worldLen3d;
    const f = stagePath.sample(s);
    stagePath.mapPoint(s, yCenter, lat, tmp);
    list.push({ pos: tmp.clone(), yaw: f.yaw + yawOff, tiltZ, scale: size, color });
  };
  const box = (
    list: Inst[], t: number, lat: number, yBase: number, h: number,
    len: number, depth: number, color: number, tiltZ = 0,
  ) => put(list, t, lat, yBase + h / 2, [len, h, depth], color, tiltZ);

  // ---- Rear architecture: connected wall with returns, buttresses, cornice
  const SEG = 1.18 / worldLen3d; // ~1.18 m wall segments
  for (let t = 0.005; t < 1; t += SEG) {
    const room = roomAt(t);
    if (rnd() > room.density) continue; // sky/vista gaps, denser at thresholds
    const h = room.wallH * (0.72 + rnd() * 0.45);
    const lat = -3.55 - rnd() * 0.35;
    const stoneL = inArcade(t) ? fallbackStone : stone;
    const plainL = inArcade(t) ? fallbackPlain : plain;
    box(stoneL, t, lat, -0.25, h * 0.84, 1.24, 0.85, pick(LIMESTONE));
    // Masonry course lines: two thin shadow strips per segment.
    for (const cy of [0.34, 0.67]) {
      if (h * cy > 0.8) box(plainL, t, lat + 0.44, h * cy, 0.07, 1.24, 0.04, pick(DARK));
    }
    // Broken cornice where the wall survives high.
    if (h > 3.6 && rnd() < 0.75) box(stoneL, t, lat + 0.18, h - 0.28, 0.3, 1.3, 1.15, pick(LIMESTONE));
    // Damp/moss line at the base.
    box(plainL, t, lat + 0.45, -0.05, 0.55 + rnd() * 0.4, 1.24, 0.05, pick(MOSS_DAMP));
    // Repair mortar patches (micro-history).
    if (rnd() < 0.16) box(plainL, t + SEG * 0.2, lat + 0.45, 0.9 + rnd() * 1.8, 0.5 + rnd() * 0.7, 0.55, 0.05, pick(REPAIR));
    // Recessed blind arch: dark inset with a lintel, depth not doorway.
    if (rnd() < 0.1 && h > 3.2) {
      box(plainL, t, lat + 0.46, 0.25, 2.3, 0.95, 0.06, 0x211d18);
      box(stoneL, t, lat + 0.42, 2.55, 0.32, 1.25, 0.22, pick(LIMESTONE));
    }
  }
  // Buttresses / wall returns tying rear wall toward the lane.
  for (let t = 0.04; t < 1; t += 0.062) {
    const room = roomAt(t);
    const h = room.wallH * (0.8 + rnd() * 0.3);
    const stoneL = inArcade(t) ? fallbackStone : stone;
    box(stoneL, t, -3.05, -0.2, h, 0.72, 1.7, pick(LIMESTONE));
    box(stoneL, t, -2.95, -0.2, 0.85, 0.95, 2.0, pick(DARK)); // battered footing
    if (rnd() < 0.6) box(stoneL, t, -3.0, h - 0.15, 0.34, 0.9, 1.5, pick(LIMESTONE)); // cap
  }
  // Filled arch (courtyard micro-history) + door sockets at thresholds.
  box(fallbackPlain, 0.66, -3.08, 0.2, 2.6, 1.15, 0.1, pick(REPAIR));
  box(fallbackStone, 0.66, -3.05, 2.8, 0.34, 1.45, 0.24, pick(LIMESTONE));
  for (const t of [0.24, 0.84]) {
    box(plain, t, -3.06, 0.9, 1.5, 0.34, 0.08, 0x1d1a15);
    box(timber, t, -2.98, 2.35, 0.22, 0.5, 0.16, 0x2e1e13);
  }
  // Broken beam ends protruding from the rear wall.
  for (let i = 0; i < 26; i++) {
    const t = 0.03 + rnd() * 0.94;
    put(inArcade(t) ? fallbackTimber : timber, t, -2.95, 2.2 + rnd() * 2.4, [1, 0.75 + rnd() * 0.5, 1], 0x3d2817, Math.PI / 2 - 0.12);
  }

  // ---- Playable middle: supports under authoritative rects
  for (const piece of spec.pieces) {
    const kit = kitById(piece.pieceId);
    if (!kit || kit.rects.length === 0) continue;
    for (const r of kit.rects) {
      const deckY = (GROUND_Y - (piece.y ?? r.y)) * PX;
      if (deckY < 1.5) continue; // ground-tier pieces need no pier
      const rectT = piece.s + ((r.dx + r.w / 2) * PX) / worldLen3d;
      const halfLen = (r.w * PX) / 2;
      // Piers near both ends, behind the deck front edge, with footings.
      for (const end of [-0.78, 0.78]) {
        const pt = rectT + (end * halfLen) / worldLen3d;
        box(stone, pt, piece.lat - 0.55, -0.2, deckY - 0.05, 0.62, 0.95, pick(LIMESTONE));
        box(stone, pt, piece.lat - 0.55, -0.2, 0.8, 0.92, 1.25, pick(DARK)); // footing
        box(stone, pt, piece.lat - 0.5, deckY - 0.42, 0.34, 0.85, 1.1, pick(LIMESTONE)); // corbel
      }
      // Underside shadow beam so decks read as carried, not floating.
      box(plain, rectT, piece.lat - 0.62, deckY - 0.55, 0.4, r.w * PX * 0.96, 0.5, pick(DARK));
      // Balconies/wall-walks tie back into the rear architecture.
      if (piece.pieceId === 'gatehouse-balcony' || piece.pieceId === 'rear-wall-walk') {
        box(plain, rectT, -2.75, deckY - 1.15, 1.0, r.w * PX * 0.9, 1.9, pick(LIMESTONE));
      }
    }
  }
  // Retaining wall along the lane front edge: low, broken, coping stones.
  for (let t = 0.01; t < 1; t += SEG * 0.9) {
    if (rnd() < 0.22) continue;
    const h = 0.2 + rnd() * 0.18;
    box(stone, t, 4.14, -0.32, h, 1.1, 0.34, pick(LIMESTONE));
    if (rnd() < 0.7) box(stone, t, 4.14, -0.32 + h, 0.09, 1.16, 0.42, pick(DARK));
  }

  // ---- Thresholds: rear arch frames compress the route without hiding it
  for (const t of [0.25, 0.58, 0.85]) {
    for (const side of [-1, 1]) {
      const pt = t + (side * 1.55) / worldLen3d;
      box(stone, pt, -2.85, -0.2, 4.6, 0.8, 1.15, pick(LIMESTONE));
      box(stone, pt, -2.85, -0.2, 0.9, 1.05, 1.45, pick(DARK));
    }
    box(stone, t, -2.85, 4.4, 0.62, 3.9, 1.05, pick(LIMESTONE)); // lintel
    box(plain, t, -3.3, 3.1, 1.3, 2.4, 0.3, 0x241f1a); // vault shadow behind
    // Broken front stub: compression read on the camera side, below sightline.
    box(stone, t + 1.7 / worldLen3d, 4.35, -0.32, 1.05, 0.85, 0.8, pick(DARK), 0.05);
  }

  // ---- Foreground: dark partial-ruin stubs below sightline, beat gaps
  for (let t = 0.02; t < 1; t += 0.028 + rnd() * 0.03) {
    if (BEATS.some((b) => Math.abs(b - t) < 0.032)) continue;
    if (rnd() < 0.35) continue;
    const lat = 7.2 + rnd() * 2.4;
    const h = 0.55 + rnd() * 0.6;
    box(plain, t, lat, -0.4, h, 0.8 + rnd() * 0.9, 0.75, pick(DARK), (rnd() - 0.5) * 0.09);
    if (rnd() < 0.55) box(plain, t + 0.008, lat + 0.5, -0.4, h * 0.45, 0.7, 0.6, pick(MOSS_DAMP), 0.12);
  }

  // ---- Deep background: distant silhouettes in fog, sky gaps between
  for (const [t, h, w] of [
    [0.05, 7.5, 2.6], [0.3, 9.5, 3.2], [0.55, 6.8, 2.3], [0.8, 9, 3.0], [0.97, 7.5, 2.5],
  ] as const) {
    box(plain, t, -30 - rnd() * 5, -0.5, h, w, 3.2, pick(FOG_SILHOUETTE));
    box(plain, t, -30, h - 0.6, 1.1, w * 0.55, 3.0, pick(FOG_SILHOUETTE)); // broken crown
  }
  for (let t = 0.02; t < 1; t += 0.045) {
    if (rnd() < 0.45) continue;
    box(plain, t, -16 - rnd() * 2.5, -0.4, 1.6 + rnd() * 1.6, 3.4, 1.6, pick(FOG_SILHOUETTE));
  }

  // ---- Build 3 instanced meshes
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.09, 0.12, 1, 6);
  const plainMat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.02, flatShading: true });
  const timberMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.0, flatShading: true });
  const stoneMat = masonryMaterial ?? plainMat;
  const geometries = [boxGeo, cylGeo];
  const materials = masonryMaterial ? [plainMat, timberMat] : [plainMat, timberMat];
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const col = new THREE.Color();
  let instances = 0;
  const build = (list: Inst[], geo: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.name = name;
    list.forEach((b, i) => {
      dummy.position.copy(b.pos);
      dummy.rotation.set(0, b.yaw, b.tiltZ);
      dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, col.setHex(b.color));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    group.add(inst);
    instances += list.length;
  };
  build(stone, boxGeo, stoneMat, 'TollhouseArchitecture_stone');
  build(plain, boxGeo, plainMat, 'TollhouseArchitecture_plain');
  build(timber, cylGeo, timberMat, 'TollhouseArchitecture_timber');
  build(fallbackStone, boxGeo, stoneMat, 'TollhouseArchitecture_rearFallback_stone');
  build(fallbackPlain, boxGeo, plainMat, 'TollhouseArchitecture_rearFallback_plain');
  build(fallbackTimber, cylGeo, timberMat, 'TollhouseArchitecture_rearFallback_timber');
  const fallbackMeshes = group.children.filter((c) => c.name.includes('_rearFallback_'));

  // M1 arcade return: one InstancedMesh for all placements. On any failure
  // the rear-fallback meshes simply stay visible (current architecture).
  let arcadeMesh: THREE.InstancedMesh | null = null;
  let arcadeDisposed = false;
  const arcadeReady = loadArcade().then((root) => {
    if (!root || arcadeDisposed || !isAlive()) return false;
    root.updateMatrixWorld(true);
    let src: THREE.Mesh | null = null;
    root.traverse((o) => { if (!src && o instanceof THREE.Mesh) src = o; });
    if (!src) return false;
    const mesh = src as THREE.Mesh;
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const inst = new THREE.InstancedMesh(geo, mesh.material, ARCADE_PLACEMENTS.length);
    inst.name = 'TollhouseArchitecture_arcadeReturn';
    ARCADE_PLACEMENTS.forEach((p, i) => {
      const s = p.t * worldLen3d;
      const f = stagePath.sample(s);
      stagePath.mapPoint(s, 0, p.lat, tmp);
      dummy.position.copy(tmp);
      dummy.rotation.set(0, f.yaw, 0); // GLB +Z front -> camera-side lat
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    group.add(inst);
    arcadeMesh = inst;
    for (const m of fallbackMeshes) m.visible = false;
    return true;
  }).catch(() => false);
  const disposeArcade = () => {
    arcadeDisposed = true;
    if (arcadeMesh) {
      arcadeMesh.removeFromParent();
      arcadeMesh.geometry.dispose(); // clone owned here; material/textures stay in the bounded cache
      arcadeMesh = null;
    }
  };
  return { group, geometries, materials, instances, arcadeReady, disposeArcade };
}
