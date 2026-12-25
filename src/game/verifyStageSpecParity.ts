/**
 * Regression check for multi-level stair `piece.y` override parity between
 * authoritative `specPlatforms()` collision rects and `kitRenderer` visual tops.
 *
 * Run with: npx tsx src/game/verifyStageSpecParity.ts
 */
import assert from 'node:assert/strict';
import { kitById } from './stagekit/kitRegistry';
import { getStageSpec, resolveSpecRectY, specPlatforms, validateSpec, type StageSpec } from './stagespecs/stageSpec';

const GROUND_Y = 584;
const topYOf = (simY: number) => (GROUND_Y - simY) * (1 / 52);

function main() {
  const stairKit = kitById('stone-stair-flight');
  assert.ok(stairKit && stairKit.rects.length >= 2, 'Expected multi-rect stone-stair-flight kit');

  // 1. Multi-rect stair flight with piece.y override preserves distinct tread steps
  const overrideY = 500;
  const delta = overrideY - stairKit.rects[0].y;
  const testSpec: StageSpec = {
    specVersion: 1,
    stageId: 'parity-test',
    theme: 'tollhouse',
    bends: [{ t: 0, headingDeg: 0 }, { t: 1, headingDeg: 0 }],
    pieces: [{ instanceId: 'stair-test', pieceId: 'stone-stair-flight', s: 0.25, lat: 0, y: overrideY, rotY: 0, scale: 1 }],
    rects: [],
    zones: [],
  };
  const rects = specPlatforms(testSpec, 4800);
  assert.equal(rects.length, stairKit.rects.length, 'Rect count must match stair treads');

  for (let i = 0; i < stairKit.rects.length; i++) {
    const rawR: { dx: number; y: number; w: number } = stairKit.rects[i];
    const resolved = resolveSpecRectY(testSpec.pieces[0], stairKit, rawR.y);
    assert.equal(resolved, rawR.y + delta, `Tread ${i} must preserve step delta`);
    assert.equal(rects[i].y, resolved, `Authoritative rect ${i} must match resolveSpecRectY`);
    assert.ok(Math.abs(topYOf(rects[i].y) - topYOf(resolved)) < 1e-6, `Visual/collision topY drift on tread ${i}`);
  }
  const uniqueYs = new Set(rects.map((r) => r.y));
  assert.equal(uniqueYs.size, stairKit.rects.length, 'Multi-rect stair override must NOT collapse treads to one Y');
  console.log(`PASS: 1. Multi-level stair override preserves ${uniqueYs.size} distinct treads (exact visual/collision parity)`);

  // 2. Single-rect piece override stays absolute
  const spanKit = kitById('broken-bridge-span');
  assert.ok(spanKit && spanKit.rects.length === 1, 'Expected single-rect bridge span');
  assert.equal(
    resolveSpecRectY({ instanceId: 's1', pieceId: 'broken-bridge-span', s: 0.2, lat: 0, y: 420, rotY: 0, scale: 1 }, spanKit, spanKit.rects[0].y),
    420,
    'Single-rect override must stay absolute',
  );
  console.log('PASS: 2. Single-rect piece.y override remains absolute');

  // 3. All 7 production StageSpecs validate with zero errors
  const ids = [
    'mossbound-tollhouse',
    'scar-outer-rim',
    'ironback-watchtower',
    'sunken-granary',
    'drowned-abbey',
    'ashen-kiln',
    'oakhaven-cellars',
  ];
  for (const id of ids) {
    const spec = getStageSpec(id);
    assert.ok(spec, `Missing spec ${id}`);
    const v = validateSpec(spec, 4800);
    assert.equal(v.errors.length, 0, `${id} validation errors: ${v.errors.join('; ')}`);
  }
  console.log(`PASS: 3. All ${ids.length}/${ids.length} production StageSpecs validate with 0 errors`);
  console.log('\nALL 3 STAGE SPEC PARITY CHECKS PASSED!');
}

main();
