import * as THREE from 'three';
import { ALL_STAGES } from '../data';
import { GROUND_Y, PLATFORM_Z_MIN, PLATFORM_Z_MAX } from '../PhysicsWorld';
import type { PlatformRect } from '../types';
import { resolveTollhouseKeystoneSpec } from './ArchitecturalAssembly';
import { buildClosedTraversalStrip, buildKeystoneTraversal, resolveKeystoneTraversalSpec } from './KeystoneTraversal';
import { getStageBendControls, StagePathCurve } from './StagePathCurve';

const scale = 1 / 52;
function check(condition: unknown, msg: string): asserts condition {
  if (!condition) throw new Error(msg);
}
const mat = new THREE.MeshStandardMaterial();
const rim = new THREE.MeshStandardMaterial();
const snow = new THREE.MeshStandardMaterial();
const shared = { worldScale: scale, masonryMat: mat, trimStoneMat: rim, snowCapMat: snow, isSnowing: false, castShadow: true, receiveShadow: true };
const close = (a: number, b: number, eps = 1e-4) => Math.abs(a - b) < eps;

// Small strips must not grow to the sampling resolution; check end faces and underside from below.
const straight = new StagePathCurve(10);
const strip = buildClosedTraversalStrip(straight, { sMin: 1.0, sMax: 1.12, latMin: -1, latMax: 0, yTop: 2, yBottom: 1.8 });
strip.computeBoundingBox();
check(close(strip.boundingBox!.min.x, 1) && close(strip.boundingBox!.max.x, 1.12), 'short strip endpoints');
const stripMesh = new THREE.Mesh(strip, mat);
for (const [origin, direction] of [
  [new THREE.Vector3(1.06, 1, -.5), new THREE.Vector3(0, 1, 0)],
  [new THREE.Vector3(0, 1.9, -.5), new THREE.Vector3(1, 0, 0)],
  [new THREE.Vector3(2, 1.9, -.5), new THREE.Vector3(-1, 0, 0)],
] as const) {
  check(new THREE.Raycaster(origin, direction).intersectObject(stripMesh).length > 0, 'closed strip face missing / incorrect winding');
}
strip.dispose();

let assemblies = 0, benchmarks = 0, maxMeshes = 0, maxTris = 0;
const themes = new Set<string>();
for (const stage of ALL_STAGES) {
  // Mirrors existing GameEngine.buildStageLayout for representative geometry regression.
  // The production renderer consumes actual PlatformRects directly, never this test fixture.
  const len = Math.round(stage.length * 1.24);
  const at = (percent: number) => Math.round(len * percent);
  const platforms: PlatformRect[] = [
    { x:440,y:462,w:220 }, { x:690,y:342,w:215 }, { x:at(.2),y:228,w:235 },
    { x:at(.34),y:462,w:230 }, { x:at(.41),y:342,w:225 }, { x:at(.47),y:228,w:235 },
    { x:at(.56),y:342,w:215 }, { x:at(.62),y:228,w:225 }, { x:at(.7),y:462,w:225 },
    { x:at(.76),y:342,w:220 }, { x:at(.82),y:228,w:240 },
  ];
  if ((stage.secretRoomCount ?? (len >= 4200 ? 2 : 1)) >= 3) platforms.push({x:at(.89),y:342,w:230});
  const path = new StagePathCurve(len * scale, getStageBendControls(stage.theme, false));
  for (const [i, plat] of platforms.entries()) {
    const before = JSON.stringify(plat);
    const old = resolveTollhouseKeystoneSpec(stage.theme, plat, i);
    const spec = resolveKeystoneTraversalSpec(stage.theme, plat, i, platforms.length);
    if (old) { check(spec === null, 'benchmark was replaced'); benchmarks++; continue; }
    check(spec, `${stage.id}/${i}: no spec`);
    const top = (GROUND_Y - plat.y) * scale;
    const built = buildKeystoneTraversal(spec, path, {...shared, topY:top});
    check(JSON.stringify(plat) === before, 'PlatformRect mutated');
    check(built.group.name === spec.id, 'stable root id');
    check(built.cutawayMat && built.cutawayMat.transparent, 'no independently fadeable foreground');
    check(built.snowCaps.length === 1 && !built.snowCaps[0].visible, 'weather cap policy');
    check(!built.materials.includes(mat) && !built.materials.includes(rim) && !built.materials.includes(snow), 'shared material ownership');
    const meshes = built.group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    check(meshes.some(m => m.name === 'foreground_cutaway' && m.material === built.cutawayMat && !m.castShadow), 'foreground batching/shadow policy');
    const opaque = meshes.filter(m => m.name === 'opaque_structure');
    let tris = 0;
    for (const m of meshes) {
      const g = m.geometry;
      check(built.geometries.includes(g), 'missing disposal tracking');
      for (const k of ['position','normal','uv']) {
        const values = g.getAttribute(k).array;
        check(Array.from(values).every(Number.isFinite), `non-finite ${k}`);
      }
      tris += (g.index?.count ?? g.getAttribute('position').count) / 3;
    }
    check(meshes.length <= 11 && tris <= 4500, `${spec.id}: static render budget exceeded (${meshes.length}, ${tris})`);
    // Probe center and near both physics lane edges at the exact landing datum. Exclude overlay/foreground.
    for (const fraction of [.12,.5,.88]) {
      const f = path.sample((plat.x + plat.w * fraction) * scale);
      for (const lat of [PLATFORM_Z_MIN*scale+.07, -.9, PLATFORM_Z_MAX*scale-.07]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(f.x+f.rx*lat,top+.08,f.z+f.rz*lat),new THREE.Vector3(0,-1,0),0,.15);
        const hit = ray.intersectObjects(opaque)[0];
        check(hit && close(hit.point.y, top, .027), `${stage.id}/${i}: landing face missing at ${fraction},${lat}`);
      }
    }
    const bounds = new THREE.Box3().setFromObject(built.group);
    check(close(bounds.min.y, 0), 'foundation not grounded');
    maxMeshes = Math.max(maxMeshes, meshes.length); maxTris = Math.max(maxTris,tris); assemblies++;
    themes.add(stage.theme);
    built.geometries.forEach(g=>g.dispose()); built.materials.forEach(m=>m.dispose());
  }
}
check(benchmarks === 3, `expected 3 untouched benchmarks, got ${benchmarks}`);
check(resolveKeystoneTraversalSpec('camp',{x:20,y:462,w:220},0,11) === null,'camp rollout unexpectedly enabled');
check(resolveKeystoneTraversalSpec('abbey',{x:20,y:462,w:220},0,2) === null,'compact chamber rollout unexpectedly enabled');
check(themes.size === 7, `expected 7 themes, got ${themes.size}: ${Array.from(themes)}`);
mat.dispose(); rim.dispose(); snow.dispose();
console.log(`PASS — ${assemblies} extended assemblies across ${themes.size} themes; ${benchmarks} original benchmarks retained; max ${maxMeshes} mesh batches / ${maxTris} triangles per new assembly. Exact strip endpoints, underside/end faces, collision-lane landing probes, foundations, cutaway, resource tracking and camp/chamber exclusions verified.`);
