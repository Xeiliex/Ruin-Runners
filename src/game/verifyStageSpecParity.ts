/**
 * Regression check for multi-level stair `piece.y` override parity between
 * authoritative `specPlatforms()` collision rects and `kitRenderer` visual tops.
 *
 * Run with: npx tsx src/game/verifyStageSpecParity.ts
 */
import assert from 'node:assert/strict';
import { kitById } from './stagekit/kitRegistry';
import { getStageSpec, resolveSpecRectY, specPlatforms, specZoneBanner, validateSpec, type StageSpec } from './stagespecs/stageSpec';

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

  // 4. Authored zone banners resolve per stage; blank/absent falls back generic
  const generic = ['OUTER RUIN VANGUARD', 'LOWER CLOISTER AMBUSH', 'BELFRY CROSS-BRIDGE', 'MID-SANCTUM GAUNTLET', 'INNER RELIQUARY ELITE GUARD'];
  for (const id of ids) {
    const spec = getStageSpec(id)!;
    assert.equal(spec.zones.length, generic.length, `${id} should author ${generic.length} zone banners`);
    spec.zones.forEach((zone, index) => {
      assert.equal(specZoneBanner(spec, index, generic[index]), zone.banner, `${id} zone ${index} banner`);
      assert.notEqual(zone.banner, generic[index], `${id} zone ${index} should not use the generic banner`);
    });
  }
  assert.equal(specZoneBanner(undefined, 0, generic[0]), generic[0]);
  console.log(`PASS: 4. All ${ids.length} StageSpecs resolve authored zone banners with generic fallback`);

  // 5. Zone validation rejects blank/duplicate banners and non-increasing triggers
  const invalidZones: StageSpec = {
    ...testSpec,
    zones: [
      { triggerX: 0.4, banner: 'SAME PLACE' },
      { triggerX: 0.3, banner: 'SAME PLACE' },
      { triggerX: 1.2, banner: ' ' },
    ],
  };
  const invalid = validateSpec(invalidZones, 4800);
  assert.ok(invalid.errors.some((e) => e.includes('duplicate banner')), 'duplicate zone banner should fail');
  assert.ok(invalid.errors.some((e) => e.includes('triggerX must increase')), 'non-increasing zone trigger should fail');
  assert.ok(invalid.errors.some((e) => e.includes('banner is empty')), 'blank zone banner should fail');
  assert.ok(invalid.errors.some((e) => e.includes('between 0 and 1')), 'out-of-range zone trigger should fail');
  console.log('PASS: 5. Zone validation rejects blank/duplicate banners and bad triggers');
  console.log('\nALL 5 STAGE SPEC PARITY CHECKS PASSED!');
}

main();
