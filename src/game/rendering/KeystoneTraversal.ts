import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlatformRect, StageTheme } from '../types';
import { PLATFORM_Z_MIN, PLATFORM_Z_MAX } from '../PhysicsWorld';
import type { KeystoneBenchmarkResult } from './ArchitecturalAssembly';
import type { StagePathCurve } from './StagePathCurve';

/** Keystone II: visual-only assemblies for non-benchmark ruin traversal. */
export type TraversalStyle = 'timber' | 'arcade' | 'buttress';
export interface TraversalAssemblySpec {
  readonly id: string;
  readonly platform: PlatformRect;
  readonly style: TraversalStyle;
  readonly decking: number;
  readonly timber: number;
  readonly accent: number;
  readonly moss: number;
  readonly rearHeight: number;
}

const PROFILES: Record<Exclude<StageTheme, 'camp'>, {
  styles: readonly TraversalStyle[]; decking: number; timber: number; accent: number; moss: number; rearHeight: number;
}> = {
  tollhouse: { styles: ['timber', 'arcade', 'buttress'], decking: 0x827665, timber: 0x624936, accent: 0xa19681, moss: 0x526745, rearHeight: 1.20 },
  granary: { styles: ['timber', 'timber', 'buttress'], decking: 0x857761, timber: 0x71583d, accent: 0x98846b, moss: 0x586547, rearHeight: 0.88 },
  watchtower: { styles: ['buttress', 'arcade', 'buttress'], decking: 0x777d83, timber: 0x594a3a, accent: 0x9c9a91, moss: 0x535c46, rearHeight: 0.95 },
  abbey: { styles: ['arcade', 'buttress', 'arcade'], decking: 0x8b9790, timber: 0x554c3e, accent: 0xa3afa3, moss: 0x435b44, rearHeight: 1.45 },
  kiln: { styles: ['buttress', 'timber', 'buttress'], decking: 0x78594a, timber: 0x62412b, accent: 0x8d6c55, moss: 0x5e5041, rearHeight: 0.82 },
  scar: { styles: ['buttress', 'arcade', 'buttress'], decking: 0x6e5a4c, timber: 0x4a3428, accent: 0x9a7a52, moss: 0x4c4038, rearHeight: 0.9 },
  caveApproach: { styles: ['buttress', 'arcade', 'buttress'], decking: 0x737875, timber: 0x514434, accent: 0x8d9086, moss: 0x4c5846, rearHeight: 0.76 },
};

/** Camp/training and small chambers retain their previous presentation. Phase I selection runs first. */
export function resolveKeystoneTraversalSpec(theme: StageTheme, platform: PlatformRect, index: number, platformCount: number): TraversalAssemblySpec | null {
  if (theme === 'camp' || platformCount < 3 || platform.w <= 0 || !Number.isFinite(platform.x + platform.y + platform.w)) return null;
  if (theme === 'tollhouse' && (index === 0 || index === 3 || index === 6)) return null;
  const profile = PROFILES[theme];
  if (!profile) return null;
  const { styles, ...palette } = profile;
  // Repeated tier rhythm gives high routes sturdy masonry rather than arbitrary floating slabs.
  const style = styles[index % styles.length];
  return { id: `keystone_${theme}_${style}_${index}`, platform, style, ...palette };
}

export interface StripBounds { sMin: number; sMax: number; latMin: number; latMax: number; yTop: number; yBottom: number }

/** Closed, exact-length deck/fascia. The generic terrain strip is intentionally open underneath;
 * elevated surfaces need all six faces, especially when the camera looks up during a jump. */
export function buildClosedTraversalStrip(path: StagePathCurve, b: StripBounds): THREE.BufferGeometry {
  const steps = Math.max(1, Math.ceil((b.sMax - b.sMin) / 0.65));
  const positions: number[] = [], uvs: number[] = [];
  const point = (s: number, lat: number, y: number): [number, number, number] => {
    const f = path.sample(s);
    return [f.x + f.rx * lat, y, f.z + f.rz * lat];
  };
  type Point = [number, number, number];
  type UV = [number, number];
  const quad = (a: Point, c: Point, d: Point, e: Point, uv: [UV, UV, UV, UV] = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    positions.push(...a, ...c, ...d, ...a, ...d, ...e);
    uvs.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]);
  };
  const corners = (s: number) => ({
    rt: point(s, b.latMin, b.yTop), ft: point(s, b.latMax, b.yTop),
    rb: point(s, b.latMin, b.yBottom), fb: point(s, b.latMax, b.yBottom),
  });
  let a = corners(b.sMin);
  quad(a.rb, a.fb, a.ft, a.rt); // left end
  for (let i = 0; i < steps; i++) {
    const c = corners(b.sMin + (b.sMax - b.sMin) * (i + 1) / steps);
    const u0 = (b.sMax - b.sMin) * i / steps, u1 = (b.sMax - b.sMin) * (i + 1) / steps;
    const depth = b.latMax - b.latMin, height = b.yTop - b.yBottom;
    quad(a.rt, a.ft, c.ft, c.rt, [[u0, 0], [u0, depth], [u1, depth], [u1, 0]]); // top
    quad(a.fb, a.rb, c.rb, c.fb, [[u0, depth], [u0, 0], [u1, 0], [u1, depth]]); // underside
    quad(a.fb, c.fb, c.ft, a.ft, [[u0, 0], [u1, 0], [u1, height], [u0, height]]); // front
    quad(c.rb, a.rb, a.rt, c.rt, [[u1, 0], [u0, 0], [u0, height], [u1, height]]); // back
    a = c;
  }
  quad(a.fb, a.rb, a.rt, a.ft); // right end
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

interface Options {
  worldScale: number;
  topY: number;
  masonryMat: THREE.MeshStandardMaterial;
  trimStoneMat: THREE.MeshStandardMaterial;
  snowCapMat: THREE.MeshStandardMaterial;
  isSnowing: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
}

/** Batched static structure. Geometry belongs to this assembly; external shared materials do not. */
export function buildKeystoneTraversal(spec: TraversalAssemblySpec, path: StagePathCurve, opts: Options): KeystoneBenchmarkResult {
  const { worldScale, topY, masonryMat, trimStoneMat, snowCapMat, isSnowing, castShadow, receiveShadow } = opts;
  const group = new THREE.Group(); group.name = spec.id;
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [], snowCaps: THREE.Mesh[] = [];
  const batch = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const own = <T extends THREE.Material>(m: T): T => { materials.push(m); return m; };
  const make = (color: number, roughness = 0.91, metalness = 0.02) => own(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  const timber = make(spec.timber);
  const accent = make(spec.accent);
  const moss = make(spec.moss);
  const cutawayMat = own((spec.style === 'timber' ? timber : masonryMat).clone());
  cutawayMat.transparent = true;
  cutawayMat.opacity = 1;
  const sMin = spec.platform.x * worldScale, sMax = (spec.platform.x + spec.platform.w) * worldScale;
  const width = sMax - sMin, center = (sMin + sMax) / 2;
  const latMin = PLATFORM_Z_MIN * worldScale, latMax = PLATFORM_Z_MAX * worldScale;
  const latMid = (latMin + latMax) / 2;
  const thickness = spec.style === 'timber' ? 0.24 : 0.30;
  const underside = topY - thickness;
  const frontLat = latMax - 0.22, rearLat = latMin + 0.25;
  const plinth = spec.style === 'timber' ? .24 : .34;
  const supportWidth = spec.style === 'timber' ? .28 : .46;
  const supports = width >= 3.4 ? 3 : 2;
  const inset = Math.min(0.38, width * .17);
  const stations = Array.from({ length: supports }, (_, i) => sMin + inset + (width - 2 * inset) * i / (supports - 1));

  // All generated primitives are converted to non-indexed for one draw per material per assembly.
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    if (g.index) { const non = g.toNonIndexed(); g.dispose(); g = non; }
    const bucket = batch.get(m) ?? [];
    bucket.push(g); batch.set(m, bucket);
  };
  const box = (m: THREE.Material, s: number, y: number, lat: number, w: number, h: number, d: number, rz = 0) => {
    if (w <= 0 || h <= 0 || d <= 0) return;
    const f = path.sample(s);
    const g = new THREE.BoxGeometry(w, h, d);
    if (rz) g.rotateZ(rz);
    g.rotateY(f.yaw); g.translate(f.x + f.rx * lat, y, f.z + f.rz * lat);
    add(g, m);
  };
  const strip = (m: THREE.Material, bounds: StripBounds) => add(buildClosedTraversalStrip(path, bounds), m);
  const slab = (m: THREE.Material, a: number, b: number, l: number, r: number, top: number, bottom: number) => strip(m, { sMin: a, sMax: b, latMin: l, latMax: r, yTop: top, yBottom: bottom });

  if (spec.style === 'timber') {
    // Recessed continuous base and distinct long planks; the board faces are exactly at the landing plane.
    slab(timber, sMin, sMax, latMin, latMax, topY - .025, underside);
    const lightWood = make(new THREE.Color(spec.timber).lerp(new THREE.Color(0xb3a18a), .21).getHex());
    const boardCount = 7;
    for (let i = 0; i < boardCount; i++) {
      const l = latMin + (latMax - latMin) * i / boardCount;
      const r = latMin + (latMax - latMin) * (i + 1) / boardCount;
      slab(i % 3 === 1 ? lightWood : timber, sMin, sMax, l + (i === 0 ? 0 : .006), r - (i === boardCount - 1 ? 0 : .006), topY, topY - .025);
    }
  } else {
    // Stone integrates with the region's masonry texture; the trim remains a distinct below-top fascia.
    const stoneSurface = own(masonryMat.clone());
    stoneSurface.color.setHex(spec.decking).lerp(new THREE.Color(0xffffff), .65);
    slab(stoneSurface, sMin, sMax, latMin, latMax, topY, underside);
  }
  // Nosing never projects longitudinally beyond the actual collision surface or above it.
  slab(accent, sMin, sMax, latMax, latMax + .09, topY, underside + .035);
  slab(spec.style === 'timber' ? timber : trimStoneMat, sMin, sMax, rearLat - .21, rearLat + .21, underside, underside - .20);
  slab(cutawayMat, sMin, sMax, frontLat - .19, frontLat + .19, underside, underside - .20);

  // Ground-contact bases and front/rear supports. For true arches the posts stop at the springline.
  const baySpan = stations[1] - stations[0];
  const radius = Math.max(.16, (baySpan - supportWidth) / 2);
  const ring = Math.min(.19, radius * .42);
  const spring = Math.max(plinth + .30, underside - .20 - radius - ring);
  const arch = spec.style === 'arcade' && spring + radius + ring <= underside + .001;
  const supportTop = arch ? spring : underside - .16;
  for (const s of stations) {
    for (const [lat, mat] of [[rearLat, spec.style === 'timber' ? timber : masonryMat], [frontLat, cutawayMat]] as const) {
      const footMat = lat === frontLat ? cutawayMat : trimStoneMat;
      box(footMat, s, plinth / 2, lat, supportWidth + .26, plinth, supportWidth + .30);
      box(mat, s, (plinth + supportTop) / 2, lat, supportWidth, supportTop - plinth, supportWidth + .04);
      // Capital seats and damp foundation feet; no raised props in the landing strip.
      box(mat, s, supportTop - .07, lat, supportWidth + .10, .14, supportWidth + .14);
      if (lat === rearLat) box(moss, s + .08, .075, lat - .23, .30, .15, .30);
    }
    if (spec.style === 'timber') {
      box(timber, s, underside - .10, latMid, .18, .20, latMax - latMin);
      // At the rear the braces frame the loading bays; foreground uses cutaway material.
      const offset = s < center ? .27 : -.27;
      box(timber, s + offset, underside - .53, rearLat, .13, .92, .17, offset > 0 ? -.66 : .66);
      box(cutawayMat, s + offset, underside - .53, frontLat, .13, .92, .17, offset > 0 ? -.66 : .66);
    }
  }
  if (arch) {
    // True open voussoir rings (not black rectangles over an opaque wall), each bay sampled on the curve.
    for (let i = 0; i < stations.length - 1; i++) {
      const s = (stations[i] + stations[i + 1]) / 2;
      const f = path.sample(s);
      for (const lat of [rearLat, frontLat]) {
        const mat = lat === frontLat ? cutawayMat : masonryMat;
        for (let k = 0; k < 7; k++) {
          const a = Math.PI * k / 7 + .006, b = Math.PI * (k + 1) / 7 - .006;
          const inner = radius, outer = radius + ring;
          const shape = new THREE.Shape();
          shape.moveTo(inner * Math.cos(a), inner * Math.sin(a));
          shape.lineTo(outer * Math.cos(a), outer * Math.sin(a));
          shape.lineTo(outer * Math.cos(b), outer * Math.sin(b));
          shape.lineTo(inner * Math.cos(b), inner * Math.sin(b)); shape.closePath();
          const g = new THREE.ExtrudeGeometry(shape, { depth: .44, bevelEnabled: false, steps: 1 });
          g.translate(0, spring, -.22); g.rotateY(f.yaw);
          g.translate(f.x + f.rx * lat, 0, f.z + f.rz * lat);
          add(g, mat);
        }
      }
    }
  } else if (spec.style !== 'timber') {
    // Buttresses flare toward the terrain under a narrow gallery rather than hanging beneath the deck.
    for (const s of [stations[0], stations[stations.length - 1]]) {
      box(masonryMat, s, underside * .25, rearLat - .16, .62, underside * .50, .68);
      box(trimStoneMat, s, underside * .50, rearLat, .64, .14, .60);
    }
  }

  // Low, broken rear enclosure, varied by regional architectural use. Keep the playable deck open.
  const rearWallLat = latMin - .18;
  if (spec.style === 'timber') {
    for (let i = 0; i < stations.length; i++) {
      const h = spec.rearHeight * (i % 2 === 0 ? 1 : .64);
      box(timber, stations[i], topY + h / 2, rearWallLat, .15, h, .20);
    }
    slab(timber, sMin, sMax, rearWallLat - .09, rearWallLat + .09, topY + .34, topY + .16);
  } else {
    for (let i = 0; i < stations.length; i++) {
      const h = spec.rearHeight * (i % 2 === 0 ? 1 : .58);
      const w = Math.min(.62, baySpan * .5);
      box(masonryMat, stations[i], topY + h / 2, rearWallLat, w, h, .42);
      box(accent, stations[i], topY + h - .07, rearWallLat, w + .08, .14, .46);
    }
    // A broken rear sill and end piers suggest a surviving gallery without enclosing the jump path.
    slab(masonryMat, sMin, sMax, rearWallLat - .20, rearWallLat + .19, topY + .30, topY);
  }

  // Small ground-level stone/earth-transition pieces, anchored beyond the playable deck lane.
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i] + (i % 2 === 0 ? .19 : -.16);
    box(trimStoneMat, s, .09 * Math.cos(.14) + .17 * Math.sin(.14), latMin - .36, .34, .18, .31, .14 * (i % 2 ? 1 : -1));
  }

  for (const [mat, pieces] of batch) {
    const merged = mergeGeometries(pieces, false);
    for (const piece of pieces) piece.dispose();
    if (!merged) throw new Error(`Keystone traversal merge failed: ${spec.id}`);
    merged.computeBoundingSphere(); geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = mat === cutawayMat ? 'foreground_cutaway' : 'opaque_structure';
    mesh.castShadow = castShadow && mat !== cutawayMat;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  }
  const aoMat = own(new THREE.MeshBasicMaterial({ color: 0x08090a, transparent: true, opacity: .23, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  // Narrow contact shadows at rear supports, not a broad artificial neon platform footprint.
  const aoGeo = path.buildCurvedStripGeometry({ sStart: sMin, sEnd: sMax, latMin: latMin - .40, latMax: latMin + .64, yTop: .013, segmentLen: .65 });
  geometries.push(aoGeo); group.add(new THREE.Mesh(aoGeo, aoMat));
  const snowGeo = buildClosedTraversalStrip(path, { sMin, sMax, latMin: latMin + .06, latMax: latMax - .06, yTop: topY + .04, yBottom: topY + .004 });
  const snow = new THREE.Mesh(snowGeo, snowCapMat); snow.visible = isSnowing; snow.receiveShadow = receiveShadow;
  snow.name = 'weather_snow'; geometries.push(snowGeo); snowCaps.push(snow); group.add(snow);
  return { group, cutawayMat, snowCaps, geometries, materials };
}
