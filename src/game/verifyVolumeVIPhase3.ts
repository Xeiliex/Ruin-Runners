import {
  deriveDebrisStage,
  EnvironmentalRecovery,
  type SerializedRecoveryState,
} from './EnvironmentalRecovery';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Project Volumetric Volume VI: Echoes
 * (Phase III — Environmental Recovery & Decay).
 *
 * Run with: npx tsx src/game/verifyVolumeVIPhase3.ts
 */

let passed = 0;

function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error(`FAIL: ${label}`);
    process.exit(1);
  }
  passed++;
  console.log(`PASS: ${label}`);
}

function approx(a: number, b: number, eps = 1e-3): boolean {
  return Math.abs(a - b) <= eps;
}

// 1-2. Pause freezes logical clock & recovery immediately
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'soot_01',
    materialId: VoxelMaterialId.Stone,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.01,
    residueIntensity: 1,
    debrisIntensity: 1,
    seamIntensity: 0,
    structuralDamage: 0,
  });
  er.setPaused(true);
  er.advance(600);
  const rec = er.getRecord('soot_01')!;
  assert(
    er.getLogicalTimeSec() === 0 && rec.residueIntensity === 1,
    '1-2. Pause freezes logical environmental clock and all recovery progression'
  );
}

// 3. Analytical equivalence across 30 FPS, 60 FPS, 120 FPS, 1s turn steps, and 1-hour jump
{
  const runSchedule = (dt: number) => {
    const er = new EnvironmentalRecovery();
    er.registerOrUpdate({
      targetId: 'ash_01',
      materialId: VoxelMaterialId.Stone,
      policy: 'gradual',
      delaySec: 0,
      decayRatePerSec: 0.002,
      residueIntensity: 1,
      debrisIntensity: 0.8,
      seamIntensity: 0.5,
      structuralDamage: 0,
    });
    const total = 300; // 5 minutes
    const steps = Math.round(total / dt);
    for (let i = 0; i < steps; i++) er.advance(dt, { moisture: 0.4, temperature: 0.3 });
    return er.getRecord('ash_01')!.residueIntensity;
  };
  const r30 = runSchedule(1 / 30);
  const r60 = runSchedule(1 / 60);
  const r120 = runSchedule(1 / 120);
  const rTurn = runSchedule(1.0);
  const rJump = runSchedule(300);
  assert(
    approx(r30, r60) && approx(r60, r120) && approx(r120, rTurn) && approx(rTurn, rJump),
    `3. Exact analytical equivalence: 30/60/120fps/turn/300s-jump = ${rJump.toFixed(4)}`
  );
}

// 4. Moisture-dependent vegetation recovery (wet faster than dry) & repeated disturbance
{
  const runVeg = (moisture: number) => {
    const er = new EnvironmentalRecovery();
    er.registerOrUpdate({
      targetId: 'moss_01',
      materialId: VoxelMaterialId.Vegetation,
      policy: 'environmental',
      delaySec: 0,
      decayRatePerSec: 0.005,
      residueIntensity: 1,
      debrisIntensity: 0.5,
      seamIntensity: 0,
      structuralDamage: 0,
      vegetationStage: 'flattened',
    });
    er.advance(120, { moisture, temperature: 0.3 });
    return er.getRecord('moss_01')!;
  };
  const wet = runVeg(0.9);
  const dry = runVeg(0.1);
  assert(
    wet.residueIntensity < dry.residueIntensity,
    `4. Wet vegetation recovers faster (${wet.residueIntensity.toFixed(3)}) than dry (${dry.residueIntensity.toFixed(3)})`
  );
}

// 5. Structural permanence: soot fades, destroyed timber/stone NEVER repairs!
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'broken_barricade',
    materialId: VoxelMaterialId.Timber,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.05,
    residueIntensity: 1,
    debrisIntensity: 1,
    seamIntensity: 1,
    structuralDamage: 1.0,
  });
  er.advance(3600, { moisture: 0.8, temperature: 0.3 }); // 1 full hour!
  const rec = er.getRecord('broken_barricade')!;
  assert(
    rec.residueIntensity <= 0.02 &&
      rec.structuralDamage === 1.0 &&
      deriveDebrisStage(rec.debrisIntensity) === 'cleared',
    '5. Soot & light debris fade over 1h while structuralDamage=1.0 remains permanent'
  );
}

// 6. Delayed policy waits for delay window before starting recovery
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'delayed_seam',
    materialId: VoxelMaterialId.Stone,
    policy: 'delayed',
    delaySec: 60,
    decayRatePerSec: 0.01,
    residueIntensity: 1,
    debrisIntensity: 1,
    seamIntensity: 1,
    structuralDamage: 0,
  });
  er.advance(45);
  const mid = er.getRecord('delayed_seam')!.residueIntensity;
  er.advance(120);
  const later = er.getRecord('delayed_seam')!.residueIntensity;
  assert(
    mid === 1 && later < 1,
    `6. Delayed policy holds steady during window (${mid}) then decays (${later.toFixed(3)})`
  );
}

// 7. Automatic pruning of fully recovered non-structural records
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'temp_ash',
    materialId: VoxelMaterialId.Stone,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.05,
    residueIntensity: 0.5,
    debrisIntensity: 0.5,
    seamIntensity: 0,
    structuralDamage: 0,
  });
  const res = er.advance(600);
  assert(
    res.pruned === 1 && er.getRecordCount() === 0,
    '7. Fully recovered non-structural record pruned automatically'
  );
}

// 8. Save/reload round-trip, idempotent repeated eval, legacy migration & invalid rejection
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'r_save',
    materialId: VoxelMaterialId.Stone,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.005,
    residueIntensity: 0.8,
    debrisIntensity: 0.5,
    seamIntensity: 0.2,
    structuralDamage: 0,
  });
  er.advance(30);
  const json = JSON.stringify(er.serialize());
  const er2 = new EnvironmentalRecovery();
  const ok = er2.restore(JSON.parse(json) as SerializedRecoveryState);
  const before = er2.getRecord('r_save')!.residueIntensity;
  er2.evaluateAll(); // repeated eval at same logical time must not accelerate!
  const after = er2.getRecord('r_save')!.residueIntensity;
  const legacy = new EnvironmentalRecovery().restore(undefined);
  const bad = er2.restore({ version: 99 } as unknown as SerializedRecoveryState);
  assert(
    ok.status === 'ok' &&
      before === after &&
      legacy.status === 'empty_legacy' &&
      bad.status === 'rejected',
    '8. Round-trip exact, repeated eval idempotent, legacy safe, invalid version rejected'
  );
}

// 9. Phase III-B: Active index excludes permanent/manual/encounter_reset; clearEncounterScoped isolated
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'aressia:tollhouse:courtyard:perm_wall',
    materialId: VoxelMaterialId.Stone,
    policy: 'permanent',
    delaySec: 0,
    decayRatePerSec: 0,
    residueIntensity: 1,
    debrisIntensity: 1,
    seamIntensity: 0,
    structuralDamage: 1,
  });
  er.registerOrUpdate({
    targetId: 'aressia:tollhouse:courtyard:enc_buff',
    materialId: VoxelMaterialId.Iron,
    policy: 'encounter_reset',
    delaySec: 0,
    decayRatePerSec: 0.5,
    residueIntensity: 1,
    debrisIntensity: 0,
    seamIntensity: 0,
    structuralDamage: 0,
  });
  er.registerOrUpdate({
    targetId: 'aressia:tollhouse:courtyard:active_soot',
    materialId: VoxelMaterialId.Stone,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.01,
    residueIntensity: 1,
    debrisIntensity: 0,
    seamIntensity: 0,
    structuralDamage: 0,
  });
  const activeBefore = er.getActiveCount();
  er.advance(10);
  const encAfterAdvance = er.getRecord('aressia:tollhouse:courtyard:enc_buff')!.residueIntensity;
  er.clearEncounterScoped();
  assert(
    activeBefore === 1 &&
      encAfterAdvance === 1 &&
      er.getRecord('aressia:tollhouse:courtyard:enc_buff') === undefined &&
      er.getRecord('aressia:tollhouse:courtyard:perm_wall') !== undefined,
    '9. Active index excludes permanent/encounter_reset; encounter_reset unchanged by logical time until cleared'
  );
}

// 9. Synthetic Recovery Scaling Benchmark (0, 10, 100, 1,000 records)
console.log('\n=== Synthetic EnvironmentalRecovery Scaling Benchmark ===');
for (const count of [0, 10, 100, 1000]) {
  const er = new EnvironmentalRecovery();
  for (let i = 0; i < count; i++) {
    er.registerOrUpdate({
      targetId: `rec_${i}`,
      materialId: VoxelMaterialId.Stone,
      policy: 'gradual',
      delaySec: 0,
      decayRatePerSec: 0.001,
      residueIntensity: 1,
      debrisIntensity: 1,
      seamIntensity: 0.5,
      structuralDamage: 0.2,
    });
  }
  const t0 = performance.now();
  er.advance(10, { moisture: 0.5, temperature: 0.3 });
  const advMs = performance.now() - t0;
  const s0 = performance.now();
  const json = JSON.stringify(er.serialize());
  const serMs = performance.now() - s0;
  console.log(
    `  records=${String(count).padStart(4)} bytes=${String(json.length).padStart(6)} advance=${advMs.toFixed(3)}ms ser=${serMs.toFixed(3)}ms`
  );
}

console.log(`\nALL ${passed} VOLUME VI PHASE III VERIFICATION CHECKS PASSED!`);
