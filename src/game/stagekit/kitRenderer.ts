import * as THREE from 'three';
import { createGltfLoader } from '../rendering/meshoptLoader';
import { assetUrl } from '../assetUrl';
import { kitById, type KitPiece } from './kitRegistry';
import { resolveSpecRectY, type StageSpec, type SpecPiece } from '../stagespecs/stageSpec';
import type { StagePathCurve } from '../rendering/StagePathCurve';

/**
 * Kit rendering (2026-12-23): renders StageSpec kit pieces per-piece in the
 * 3D renderer, aligned to their gameplay rects — the ruin IS the platform.
 * Static stonework is collected into 3 InstancedMeshes (masonry / trim /
 * dark timber) across all pieces; GLB-backed pieces (waystone arch, bramble
 * arch, gatehouse balcony tower, root arch, crates) load async from
 * existing Foundry/Meshy assets, cloned per instance. Destructible/mutable
 * pieces (pillar, crate stack) render as individual named groups carrying
 * their stable instanceId + mutable family so the damage system can
 * hide/swap them without touching instanced batches.
 *
 * Meshy foreground queue (2026-12-24): root-arch-road now uses the true
 * open root-arch GLB; the two-leaning-dead-trees workaround remains the
 * fallback if it fails to load. broken-bridge-span carries the damage
 * severity pair (moderate standing, severe breached) as a presentation
 * contract: named group + userData.setDamageSeverity('moderate'|'severe')
 * + KitRenderResult.damageSpans. No gameplay trigger calls it yet — the
 * damage system owns voxel props, not kit pieces, and the severe breach
 * vs the standable rect is a gameplay call (see FOREGROUND-INTEGRATION.md).
 * Existing broken_bridge_span.glb remains the fallback if the moderate
 * GLB fails; procedural deck/piers/arch stay under every variant.
 */

export const KIT_WORLD_SCALE = 1 / 52; // 52 sim px = 1 world unit (matches renderer)
const GROUND_Y = 584;
const topYOf = (simY: number) => (GROUND_Y - simY) * KIT_WORLD_SCALE;

export interface KitRenderContext {
  spec: StageSpec;
  worldLen3d: number;
  stagePath: StagePathCurve;
  masonryMat: THREE.Material;
  trimMat: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  isAlive: () => boolean;
}

export type DamageSpanSeverity = 'moderate' | 'severe';
export interface DamageSpanHandle {
  instanceId: string;
  getSeverity: () => DamageSpanSeverity;
  /** Presentation swap only; false if that variant GLB never loaded. */
  setSeverity: (severity: DamageSpanSeverity) => boolean;
}

export interface KitRenderResult {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  /** Resolves when async GLB pieces have been added (or failed soft). */
  glbReady: Promise<{ loaded: string[]; failed: string[] }>;
  disposeGlbs: () => void;
  /** Damage-span presentation handles, keyed by stable instanceId. */
  damageSpans: DamageSpanHandle[];
}

const ROOT_ARCH_URL = assetUrl('/assets/foundry/kit/root_arch.glb');
const ROOT_ARCH_FALLBACK_URL = assetUrl('/assets/foundry/vegetation/dead_twisted_tree.glb');
const DAMAGE_SPAN_URLS: Record<DamageSpanSeverity, string> = {
  moderate: assetUrl('/assets/foundry/kit/damage_span_moderate.glb'),
  severe: assetUrl('/assets/foundry/kit/damage_span_severe.glb'),
};
const DAMAGE_SPAN_FALLBACK_URL = assetUrl('/assets/foundry/kit/broken_bridge_span.glb');

type MatKind = 0 | 1 | 2; // masonry, trim, dark
interface BoxInst {
  pos: THREE.Vector3; yaw: number; tilt: number;
  size: [number, number, number]; mat: MatKind;
}

// Existing GLB per pieceId. url + how to fit: 'rectTop' scales width to the
// standable rect and aligns bbox top to rect topY; 'footprint' scales to
// kit footprint width, sole on ground; 'tower' sole on ground behind deck.
const GLB_PIECES: Record<string, { url: string; fit: 'rectTop' | 'footprint' | 'tower'; latOff: number; rotY?: number }> = {
  // Meshy kit session 2026-12-23 (art-direction gated winners); procedural
  // stonework below remains the fallback if a GLB fails to load.
  'arch-bridge-span': { url: assetUrl('/assets/foundry/kit/arch_bridge_span.glb'), fit: 'rectTop', latOff: -0.7 },
  'stone-stair-flight': { url: assetUrl('/assets/foundry/kit/stone_stair_flight.glb'), fit: 'footprint', latOff: -0.4, rotY: Math.PI / 2 },
  'terrace-wall-top': { url: assetUrl('/assets/foundry/kit/terrace_wall_segment.glb'), fit: 'rectTop', latOff: -1.2 },
  'rear-wall-walk': { url: assetUrl('/assets/foundry/kit/terrace_wall_segment.glb'), fit: 'rectTop', latOff: -1.2 },
  'collapsed-arch-ledge': { url: assetUrl('/assets/foundry/kit/collapsed_arch_ledge.glb'), fit: 'footprint', latOff: -0.7 },
  'waystone-arch-top': { url: assetUrl('/assets/foundry/architecture/tollhouse_waystone_arch.glb'), fit: 'rectTop', latOff: 0 },
  'gatehouse-balcony': { url: assetUrl('/assets/foundry/kit/balcony_tower.glb'), fit: 'tower', latOff: -1.5 },
  'bramble-arch': { url: assetUrl('/assets/foundry/vegetation/bramble_arch.glb'), fit: 'footprint', latOff: 0 },
  'crate-stack': { url: assetUrl('/assets/foundry/props/crates_sacks.glb'), fit: 'footprint', latOff: 0 },
};

const glbCache = new Map<string, Promise<THREE.Group | null>>();
const gltfLoader = createGltfLoader();
function loadGlb(url: string): Promise<THREE.Group | null> {
  let p = glbCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((buf) => new Promise<THREE.Group | null>((resolve) => {
        gltfLoader.parse(buf, '', (g) => resolve(g.scene), () => resolve(null));
      }))
      .catch(() => null);
    glbCache.set(url, p);
  }
  return p;
}

// Deterministic pseudo-random from a string seed (stable across reloads).
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

export function buildKitPieces(ctx: KitRenderContext): KitRenderResult {
  const { spec, worldLen3d, stagePath } = ctx;
  const group = new THREE.Group();
  group.name = `StageKit_${spec.stageId}`;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9, metalness: 0.02 });
  materials.push(darkMat);
  const boxes: BoxInst[] = [];
  const glbJobs: Promise<{ loaded: string[]; failed: string[] }>[] = [];
  const glbRoots: THREE.Group[] = [];
  const damageSpans: DamageSpanHandle[] = [];

  const tmp = new THREE.Vector3();
  // Add a box in piece-local coords: sOff/latOff in metres along/across the
  // spine from the piece origin, y = world height of box centre.
  const addBox = (
    piece: SpecPiece, sOff: number, y: number, latOff: number,
    size: [number, number, number], mat: MatKind, tilt = 0,
  ) => {
    const s = piece.s * worldLen3d + sOff;
    const f = stagePath.sample(s);
    stagePath.mapPoint(s, y, piece.lat + latOff, tmp);
    boxes.push({ pos: tmp.clone(), yaw: f.yaw + piece.rotY, tilt, size, mat });
  };

  const deck = (piece: SpecPiece, kit: KitPiece, broken = false) => {
    const rnd = seeded(piece.instanceId);
    for (const r of kit.rects) {
      const w = r.w * KIT_WORLD_SCALE * piece.scale;
      const cx = (r.dx + r.w / 2) * KIT_WORLD_SCALE * piece.scale;
      const topY = topYOf(resolveSpecRectY(piece, kit, r.y));
      const tilt = broken ? 0.045 : 0;
      // Stone slab + lighter cap whose top face is exactly the rect top.
      addBox(piece, cx, topY - 0.21, 0, [w, 0.3, 2.6], 0, tilt);
      addBox(piece, cx, topY - 0.05, 0, [w + 0.14, 0.1, 2.74], 1, tilt);
      // Broken kerb blocks along the front lip — ruin, not scaffold.
      const n = Math.max(3, Math.floor(w / 0.72));
      for (let i = 0; i < n; i++) {
        if (rnd() < (broken ? 0.45 : 0.22)) continue;
        const bx = cx - w / 2 + (i + 0.5) * (w / n);
        const bh = 0.12 + rnd() * 0.22;
        addBox(piece, bx, topY + bh / 2 - 0.02, 1.24, [w / n - 0.09, bh, 0.24], rnd() < 0.5 ? 1 : 0, (rnd() - 0.5) * 0.08);
      }
      // Rear lip rubble / fallen blocks.
      for (let i = 0; i < 3; i++) {
        if (rnd() < 0.35) continue;
        const bx = cx + (rnd() - 0.5) * w * 0.8;
        addBox(piece, bx, topY + 0.11, -1.05 - rnd() * 0.3, [0.34 + rnd() * 0.3, 0.22, 0.3], 0, (rnd() - 0.5) * 0.5);
      }
    }
  };

  const pier = (piece: SpecPiece, sOff: number, topY: number, latOff = -0.7, wdt = 0.62, brokenAt = 1) => {
    const h = Math.max(0.4, topY * brokenAt);
    addBox(piece, sOff, h / 2, latOff, [wdt, h, 0.9], 0);
    addBox(piece, sOff, 0.18, latOff, [wdt + 0.34, 0.36, 1.2], 1); // plinth
    if (brokenAt >= 1) addBox(piece, sOff, topY - 0.42, latOff, [wdt + 0.3, 0.24, 1.1], 1); // capital
  };

  const rearWall = (piece: SpecPiece, w: number, cx: number, height: number, latOff = -1.75, gaps = false) => {
    const rnd = seeded(piece.instanceId + ':wall');
    if (!gaps) {
      addBox(piece, cx, height / 2, latOff, [w + 0.5, height, 0.5], 0);
      addBox(piece, cx, height + 0.1, latOff, [w + 0.66, 0.2, 0.66], 1);
      return;
    }
    // Segmented parapet with broken gaps (wall-walk / balcony ruin line).
    const n = Math.max(4, Math.floor(w / 0.8));
    for (let i = 0; i < n; i++) {
      const segH = height * (0.72 + rnd() * 0.28);
      if (rnd() < 0.16) continue;
      addBox(piece, cx - w / 2 + (i + 0.5) * (w / n), segH / 2, latOff, [w / n - 0.06, segH, 0.5], rnd() < 0.3 ? 1 : 0);
    }
  };

  for (const piece of spec.pieces) {
    const kit = kitById(piece.pieceId);
    if (!kit) continue;
    const rnd = seeded(piece.instanceId);
    const rect0 = kit.rects[0];
    const topY = rect0 ? (piece.y !== undefined ? topYOf(piece.y) : topYOf(rect0.y)) : 0;
    const w0 = rect0 ? rect0.w * KIT_WORLD_SCALE * piece.scale : kit.footprint[0] * piece.scale;
    const cx0 = rect0 ? (rect0.dx + rect0.w / 2) * KIT_WORLD_SCALE * piece.scale : (kit.footprint[0] / 2) * piece.scale;

    switch (piece.pieceId) {
      case 'broken-bridge-span':
      case 'arch-bridge-span': {
        deck(piece, kit, piece.pieceId === 'broken-bridge-span');
        pier(piece, cx0 - w0 * 0.42, topY - 0.3);
        pier(piece, cx0 + w0 * 0.42, topY - 0.3, -0.7, 0.62, piece.pieceId === 'broken-bridge-span' ? 0.55 : 1);
        // Voussoir arch blocks under the deck between piers.
        const n = 7;
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1);
          const ax = cx0 + (u - 0.5) * w0 * 0.84;
          const ay = topY - 0.55 - Math.sin(u * Math.PI) * -0.55 - 0.55;
          addBox(piece, ax, ay, -0.7, [w0 * 0.84 / n - 0.04, 0.34, 0.8], i % 2 ? 1 : 0, (u - 0.5) * 0.7);
        }
        break;
      }
      case 'stone-stair-flight': {
        for (const r of kit.rects) {
          const w = r.w * KIT_WORLD_SCALE * piece.scale;
          const cx = (r.dx + r.w / 2) * KIT_WORLD_SCALE * piece.scale;
          const ty = topYOf(resolveSpecRectY(piece, kit, r.y));
          addBox(piece, cx, ty / 2, -0.4, [w, ty, 2.2], 0); // solid stepped mass
          addBox(piece, cx, ty - 0.05, -0.4, [w + 0.1, 0.1, 2.34], 1);
        }
        rearWall(piece, kit.footprint[0] * piece.scale, cx0, topYOf(342) + 0.8, -1.85, true);
        break;
      }
      case 'terrace-wall-top': {
        deck(piece, kit);
        rearWall(piece, w0, cx0, topY + 1.5, -1.7, true);
        pier(piece, cx0 - w0 * 0.4, topY - 0.3, -0.5, 0.8);
        pier(piece, cx0 + w0 * 0.4, topY - 0.3, -0.5, 0.8);
        addBox(piece, cx0, (topY - 0.3) / 2, -1.35, [w0, topY - 0.3, 0.55], 0); // terrace retaining wall
        break;
      }
      case 'waystone-arch-top': {
        deck(piece, kit); // walkable cap aligned to rect; GLB arch carries the silhouette
        break;
      }
      case 'gatehouse-balcony': {
        deck(piece, kit);
        pier(piece, cx0 - w0 * 0.42, topY - 0.3, -0.6, 0.7);
        pier(piece, cx0 + w0 * 0.42, topY - 0.3, -0.6, 0.7);
        // Broken parapet segments at rear lip (tower GLB behind).
        rearWall(piece, w0, cx0, topY + 0.85, -1.45, true);
        break;
      }
      case 'collapsed-arch-ledge': {
        deck(piece, kit, true);
        pier(piece, cx0 - w0 * 0.42, topY - 0.3, -0.7, 0.62, 0.8);
        // Rubble pile under the collapsed end.
        for (let i = 0; i < 9; i++) {
          const rx = cx0 + w0 * (0.18 + rnd() * 0.34);
          const ry = 0.16 + rnd() * rnd() * (topY - 1.2);
          addBox(piece, rx, ry, -0.7 + (rnd() - 0.5) * 1.1,
            [0.36 + rnd() * 0.55, 0.26 + rnd() * 0.3, 0.36 + rnd() * 0.4], rnd() < 0.4 ? 1 : 0, (rnd() - 0.5) * 0.9);
        }
        break;
      }
      case 'rear-wall-walk': {
        deck(piece, kit);
        rearWall(piece, w0, cx0, topY + 1.15, -1.55, true);
        addBox(piece, cx0, (topY - 0.3) / 2, -1.25, [w0, topY - 0.3, 0.5], 0);
        pier(piece, cx0 - w0 * 0.44, topY - 0.3, -0.4, 0.55);
        pier(piece, cx0 + w0 * 0.44, topY - 0.3, -0.4, 0.55);
        break;
      }
      case 'destructible-pillar':
      case 'crate-stack': {
        // Individual named group (not instanced): damage system owns these.
        const sub = new THREE.Group();
        sub.name = `KitPiece_${piece.instanceId}`;
        sub.userData = { instanceId: piece.instanceId, pieceId: piece.pieceId, mutable: piece.mutable ?? { family: kit.mutable, persistent: true } };
        const s = piece.s * worldLen3d + cx0;
        const f = stagePath.sample(s);
        stagePath.mapPoint(s, 0, piece.lat, tmp);
        sub.position.copy(tmp);
        sub.rotation.y = f.yaw + piece.rotY;
        if (piece.pieceId === 'destructible-pillar') {
          const segGeo = new THREE.BoxGeometry(0.78, 0.62, 0.78);
          const capGeo = new THREE.BoxGeometry(1.05, 0.26, 1.05);
          geometries.push(segGeo, capGeo);
          for (let i = 0; i < 4; i++) {
            const seg = new THREE.Mesh(segGeo, ctx.masonryMat);
            seg.position.set((rnd() - 0.5) * 0.07, 0.31 + i * 0.62, (rnd() - 0.5) * 0.07);
            seg.rotation.y = (rnd() - 0.5) * 0.14;
            seg.castShadow = ctx.castShadow; seg.receiveShadow = ctx.receiveShadow;
            sub.add(seg);
          }
          const cap = new THREE.Mesh(capGeo, ctx.trimMat);
          cap.position.y = 2.61; cap.castShadow = ctx.castShadow;
          sub.add(cap);
        }
        group.add(sub);
        break;
      }
      default:
        // bramble-arch / root-arch-road: GLB-only dressing, no rects.
        break;
    }

    // Async GLB overlay for GLB-backed pieces.
    const fitClone = (root: THREE.Group, fit: 'rectTop' | 'footprint' | 'tower', latOff: number, rotY = 0) => {
      const c = root.clone(true);
      const box = new THREE.Box3().setFromObject(c);
      const size = new THREE.Vector3(); box.getSize(size);
      let sc = piece.scale;
      let baseY = -box.min.y * sc;
      if (fit === 'rectTop' && rect0) {
        sc = (w0 / Math.max(0.1, size.x)) * 1.0;
        baseY = topY - size.y * sc - box.min.y * sc;
      } else if (fit === 'footprint') {
        const fitDim = rotY ? size.z : size.x;
        sc = (kit.footprint[0] * piece.scale) / Math.max(0.1, fitDim);
        baseY = -box.min.y * sc;
      } else if (fit === 'tower') {
        sc = ((topY + 1.6) / Math.max(0.1, size.y)) * piece.scale;
        baseY = -box.min.y * sc;
      }
      const s = piece.s * worldLen3d + cx0;
      const f = stagePath.sample(s);
      stagePath.mapPoint(s, 0, piece.lat + latOff, tmp);
      c.position.set(tmp.x, baseY, tmp.z);
      c.rotation.y = f.yaw + piece.rotY + rotY;
      c.scale.setScalar(sc);
      c.traverse((o) => {
        if (o instanceof THREE.Mesh) { o.castShadow = ctx.castShadow; o.receiveShadow = ctx.receiveShadow; }
      });
      return c;
    };
    const addGlbRoot = (c: THREE.Group) => { group.add(c); glbRoots.push(c); };

    if (piece.pieceId === 'root-arch-road') {
      // True open root arch (Meshy v1); two leaning dead trees remain the
      // fallback if the GLB fails — prior look preserved, never a hole.
      glbJobs.push(loadGlb(ROOT_ARCH_URL).then(async (root) => {
        if (!ctx.isAlive()) return { loaded: [], failed: [piece.instanceId] };
        if (root) {
          const c = fitClone(root, 'footprint', 0);
          c.name = `KitPiece_${piece.instanceId}`;
          c.userData = { instanceId: piece.instanceId, pieceId: piece.pieceId, mutable: piece.mutable ?? { family: kit.mutable, persistent: true } };
          addGlbRoot(c);
          return { loaded: [piece.instanceId], failed: [] };
        }
        const tree = await loadGlb(ROOT_ARCH_FALLBACK_URL);
        if (!tree || !ctx.isAlive()) return { loaded: [], failed: [piece.instanceId] };
        for (const side of [-1, 1]) {
          const c = tree.clone(true);
          const box = new THREE.Box3().setFromObject(c);
          const h = Math.max(0.1, box.max.y - box.min.y);
          const sc = (4.6 * piece.scale) / h;
          const s = piece.s * worldLen3d + cx0 + side * 1.7 * piece.scale;
          const f = stagePath.sample(s);
          stagePath.mapPoint(s, 0, piece.lat + side * 0.4, tmp);
          c.position.set(tmp.x, -box.min.y * sc, tmp.z);
          c.rotation.set(0, f.yaw + piece.rotY + side * 0.5, side * -0.32);
          c.scale.setScalar(sc);
          c.name = `RootArchFallback_${piece.instanceId}`;
          c.traverse((o) => {
            if (o instanceof THREE.Mesh) { o.castShadow = ctx.castShadow; o.receiveShadow = ctx.receiveShadow; }
          });
          addGlbRoot(c);
        }
        return { loaded: [piece.instanceId], failed: [] };
      }));
    } else if (piece.pieceId === 'broken-bridge-span') {
      // Damage severity pair, presentation contract: moderate standing,
      // severe breached, swap via userData.setDamageSeverity / damageSpans.
      // No gameplay trigger yet (damage system owns voxel props, not kit
      // pieces); rects/collision/persistence untouched either way.
      glbJobs.push(Promise.all([
        loadGlb(DAMAGE_SPAN_URLS.moderate),
        loadGlb(DAMAGE_SPAN_URLS.severe),
      ]).then(async ([moderate, severe]) => {
        if (!ctx.isAlive()) return { loaded: [], failed: [piece.instanceId] };
        const sub = new THREE.Group();
        sub.name = `KitPiece_${piece.instanceId}`;
        const variants: Partial<Record<DamageSpanSeverity, THREE.Group>> = {};
        if (moderate) {
          const c = fitClone(moderate, 'rectTop', -0.7);
          c.name = 'DamageSpan_moderate';
          variants.moderate = c; sub.add(c);
        } else {
          // Existing span GLB stays the fallback; procedural deck under it.
          const fallback = await loadGlb(DAMAGE_SPAN_FALLBACK_URL);
          if (!ctx.isAlive()) return { loaded: [], failed: [piece.instanceId] };
          if (fallback) {
            const c = fitClone(fallback, 'rectTop', -0.7);
            c.name = 'DamageSpan_moderateFallback';
            variants.moderate = c; sub.add(c);
          }
        }
        if (severe) {
          const c = fitClone(severe, 'rectTop', -0.7);
          c.name = 'DamageSpan_severe';
          c.visible = false;
          variants.severe = c; sub.add(c);
        }
        let severity: DamageSpanSeverity = 'moderate';
        const setSeverity = (next: DamageSpanSeverity): boolean => {
          if (!variants[next]) return false;
          severity = next;
          if (variants.moderate) variants.moderate.visible = next === 'moderate';
          if (variants.severe) variants.severe.visible = next === 'severe';
          sub.userData.damageSeverity = severity;
          return true;
        };
        sub.userData = {
          instanceId: piece.instanceId, pieceId: piece.pieceId,
          mutable: piece.mutable ?? { family: kit.mutable, persistent: true },
          damageSeverity: severity, setDamageSeverity: setSeverity,
        };
        damageSpans.push({ instanceId: piece.instanceId, getSeverity: () => severity, setSeverity });
        addGlbRoot(sub);
        return variants.moderate
          ? { loaded: [piece.instanceId], failed: [] }
          : { loaded: [], failed: [piece.instanceId] };
      }));
    } else {
      const glb = GLB_PIECES[piece.pieceId];
      if (glb) {
        glbJobs.push(loadGlb(glb.url).then((root) => {
          if (!root || !ctx.isAlive()) return { loaded: [], failed: [piece.instanceId] };
          const c = fitClone(root, glb.fit, glb.latOff, glb.rotY ?? 0);
          if (piece.pieceId === 'crate-stack') {
            c.name = `KitPiece_${piece.instanceId}`;
            c.userData = { instanceId: piece.instanceId, pieceId: piece.pieceId, mutable: piece.mutable ?? { family: kit.mutable, persistent: true } };
          }
          addGlbRoot(c);
          return { loaded: [piece.instanceId], failed: [] };
        }));
      }
    }
  }

  // Free rects (no owning piece): plain ruin deck so nothing floats faceless.
  for (const r of spec.rects) {
    const pseudo: SpecPiece = { instanceId: `free-${r.x}`, pieceId: '', s: r.x / (worldLen3d / KIT_WORLD_SCALE), lat: -1.15, rotY: 0, scale: 1 };
    deck(pseudo, { pieceId: '', label: '', cls: '', rects: [{ dx: 0, y: r.y, w: r.w }], solids: [], mutable: 'none', dc: 0, footprint: [0, 0], asset: '' });
    const topY = topYOf(r.y);
    const w = r.w * KIT_WORLD_SCALE;
    pier(pseudo, w * 0.08, topY - 0.3);
    pier(pseudo, w * 0.92, topY - 0.3);
  }

  // Build the 3 instanced meshes.
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  geometries.push(unitBox);
  const mats: THREE.Material[] = [ctx.masonryMat, ctx.trimMat, darkMat];
  const dummy = new THREE.Object3D();
  for (let m = 0; m < 3; m++) {
    const list = boxes.filter((b) => b.mat === m);
    if (list.length === 0) continue;
    const inst = new THREE.InstancedMesh(unitBox, mats[m], list.length);
    inst.name = `StageKitInstanced_${['masonry', 'trim', 'dark'][m]}`;
    list.forEach((b, i) => {
      dummy.position.copy(b.pos);
      dummy.rotation.set(0, b.yaw, b.tilt);
      dummy.scale.set(b.size[0], b.size[1], b.size[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = ctx.castShadow;
    inst.receiveShadow = ctx.receiveShadow;
    group.add(inst);
  }

  return {
    group,
    geometries,
    materials,
    glbReady: Promise.all(glbJobs).then((rs) => ({
      loaded: rs.flatMap((r) => r.loaded),
      failed: rs.flatMap((r) => r.failed),
    })),
    damageSpans,
    disposeGlbs: () => {
      // Clones share geometry/materials with the module GLB cache; only
      // detach them. Cache is bounded to the 5 kit GLBs.
      for (const root of glbRoots) root.removeFromParent();
      glbRoots.length = 0;
    },
  };
}
