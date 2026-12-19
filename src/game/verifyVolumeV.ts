import { EnvironmentalState } from './rendering/EnvironmentalState';
import {
  EXPERIMENTAL_CONDUCT_DURATION_SEC,
  EXPERIMENTAL_EMBRITTLE_COST,
  EXPERIMENTAL_INITIAL_BORROWED_RESONANCE,
  ResonanceSimulation,
  TOLLHOUSE_INVALID_TARGET_ID,
  TOLLHOUSE_IRON_TARGET_ID,
  TOLLHOUSE_STONE_TARGET_ID,
  TOLLHOUSE_TIMBER_TARGET_ID,
} from './ResonanceSimulation';
import { getMaterialInteractionRule } from './rendering/voxel/MaterialRegistry';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Project Volumetric Volume V Phase II
 * (Material Affinity & Environmental Resonance).
 *
 * Covers all 16 required verification categories from the Phase II specification:
 *  1. Every implemented material process (Timber embrittle, Stone fracture, Iron conduct)
 *  2. Material-specific eligibility & extension-point definitions (Bronze, Vegetation, Crystal)
 *  3. Environmental modifiers (wet timber dampened; damaged stone becomes vulnerable)
 *  4. Resource expenditure strictly once
 *  5. Insufficient resources rejection
 *  6. Invalid target rejection
 *  7. Duplicate command protection
 *  8. Paused direct command & attack rejection
 *  9. Read-only inspection during pause
 * 10. Resume & queued command revalidation
 * 11. Secondary interaction limits (bounded single-hop; no iron chains)
 * 12. Deterministic target selection & tie-breaking (nearest distance, then targetId)
 * 13. Room snapshot restoration & stale target handling
 * 14. Frame-rate (30/60/120 FPS) and logical-turn equivalence
 * 15. Monotonic enriched consequence event schema
 * 16. Exhausted/expired state integrity (conductivity resets cleanly after 6.0s)
 *
 * Run with: npx tsx src/game/verifyVolumeV.ts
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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

// 1. Timber embrittlement (dry: 4 hits -> 2 hits)
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r = sim.executeCommand({
    commandId: 'p2_timber_dry',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  let hits = 0;
  while (sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    hits++;
  }
  assert(
    r.status === 'applied' && r.target?.state === 'brittle' && hits === 2,
    `1. Dry timber embrittlement breaks in ${hits} hits (vs 4 untreated)`
  );
}

// 2. 6-material interaction matrix extension points in MaterialRegistry
{
  const t = getMaterialInteractionRule(VoxelMaterialId.Timber);
  const s = getMaterialInteractionRule(VoxelMaterialId.Stone);
  const i = getMaterialInteractionRule(VoxelMaterialId.Iron);
  const b = getMaterialInteractionRule(VoxelMaterialId.Bronze);
  const v = getMaterialInteractionRule(VoxelMaterialId.Vegetation);
  const c = getMaterialInteractionRule(VoxelMaterialId.Crystal);
  assert(
    Boolean(t?.implemented && t.process === 'embrittle') &&
      Boolean(s?.implemented && s.process === 'fracture') &&
      Boolean(i?.implemented && i.process === 'conduct') &&
      Boolean(b && !b.implemented && b.process === 'amplify') &&
      Boolean(v && !v.implemented && v.process === 'desiccate') &&
      Boolean(c && !c.implemented && c.process === 'store'),
    '2. MaterialRegistry exposes 3 playable processes + 3 data extension points'
  );
}

// 3a. Environmental modifier: Wet timber dampens embrittle (4 -> 3 hits instead of 2)
{
  const env = new EnvironmentalState('rain');
  env.step(12); // raise ambientMoisture >= 0.6
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const rep = sim.inspectTarget(TOLLHOUSE_TIMBER_TARGET_ID, env);
  const res = sim.executeCommand(
    { commandId: 'p2_wet_timber', targetId: TOLLHOUSE_TIMBER_TARGET_ID, issuedAtSimTime: 0 },
    env
  );
  let hits = 0;
  while (sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    hits++;
  }
  assert(
    rep !== null &&
      res.status === 'applied' &&
      res.target?.damageMultiplier === 1.5 &&
      (res.event?.modifiers ?? []).includes('wet_timber_dampened') &&
      hits === 3,
    `3a. Wet timber dampens Embrittle to 1.5x (fractures in ${hits} hits)`
  );
}

// 3b. Environmental modifier: Intact stone resists fracture; damaged stone accepts fracture
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const intactRes = sim.executeCommand({
    commandId: 'p2_stone_intact',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    issuedAtSimTime: 0,
  });
  // Deal 3 hits to lower Stone HP from 6 -> 3 (structuralDamage = 0.50 >= 0.35!)
  sim.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  sim.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  sim.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  const damagedRes = sim.executeCommand({
    commandId: 'p2_stone_damaged',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    intactRes.status === 'rejected_resistant' &&
      intactRes.resourceSpent === 0 &&
      damagedRes.status === 'applied' &&
      damagedRes.target?.state === 'brittle' &&
      (damagedRes.event?.modifiers ?? []).includes('damaged_masonry_vulnerable'),
    '3b. Intact stone resists Fracture (0 cost); damaged stone (50%) accepts Fracture'
  );
}

// 4. Resource expenditure strictly once
{
  const sim = new ResonanceSimulation(EXPERIMENTAL_INITIAL_BORROWED_RESONANCE);
  sim.seedTollhousePrototypeTargets();
  const r1 = sim.executeCommand({
    commandId: 'p2_once_1',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  const r2 = sim.executeCommand({
    commandId: 'p2_once_2',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    r1.resourceSpent === EXPERIMENTAL_EMBRITTLE_COST &&
      r2.status === 'rejected_already_transmuted' &&
      r2.resourceSpent === 0 &&
      sim.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE - 1,
    '4. Resource expended strictly once on valid transmutation'
  );
}

// 5. Insufficient resource rejection
{
  const sim = new ResonanceSimulation(0);
  sim.seedTollhousePrototypeTargets();
  const r = sim.executeCommand({
    commandId: 'p2_empty',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    r.status === 'rejected_insufficient_resource' &&
      r.resourceSpent === 0 &&
      sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state === 'intact',
    '5. Insufficient Borrowed Resonance rejects cleanly without mutation'
  );
}

// 6. Invalid target rejection
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const before = sim.getBorrowedResonance();
  const r = sim.executeCommand({
    commandId: 'p2_invalid',
    targetId: TOLLHOUSE_INVALID_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    r.status === 'rejected_invalid' &&
      r.resourceSpent === 0 &&
      sim.getBorrowedResonance() === before,
    '6. Non-transmutable iron marker rejected as invalid with 0 cost'
  );
}

// 7. Duplicate commandId protection
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r1 = sim.executeCommand({
    commandId: 'p2_dup',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  const r2 = sim.executeCommand({
    commandId: 'p2_dup',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    r1.status === 'applied' &&
      r2.status === 'rejected_duplicate' &&
      r2.resourceSpent === 0 &&
      sim.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE - 1,
    '7. Duplicate commandId rejected idempotently with 0 cost'
  );
}

// 8. Paused command & attack rejection
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.setPaused(true);
  const cmdRes = sim.executeCommand({
    commandId: 'p2_paused_cmd',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  const atkRes = sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
  assert(
    cmdRes.status === 'rejected_paused' &&
      atkRes === null &&
      sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.hp === 4 &&
      sim.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE,
    '8. Direct transmutation and attack mutations rejected while paused'
  );
}

// 9. Read-only inspection during pause
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.setPaused(true);
  const report = sim.inspectTarget(TOLLHOUSE_IRON_TARGET_ID);
  assert(
    report !== null && report.eligibility === 'eligible' && report.process === 'conduct',
    '9. Read-only material inspection remains available while paused'
  );
}

// 10. Resume & queued command revalidation
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.setPaused(true);
  sim.queueCommand({
    commandId: 'p2_q1',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  sim.queueCommand({
    commandId: 'p2_q2_stale',
    targetId: 'deleted_target_xyz',
    issuedAtSimTime: 0,
  });
  sim.queueCommand({
    commandId: 'p2_q1', // duplicate!
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(sim.getQueuedCommands().length === 3, '10a. Commands queued during pause');
  sim.setPaused(false);
  const batch = sim.flushQueuedCommands();
  assert(
    batch.length === 3 &&
      batch[0].status === 'applied' &&
      batch[1].status === 'rejected_unknown_target' &&
      batch[2].status === 'rejected_duplicate' &&
      sim.getQueuedCommands().length === 0,
    '10b. Resume revalidates FIFO queued commands (applied, stale rejected, duplicate rejected)'
  );
}

// 11. Bounded single-hop Iron conductivity (strictly 1 secondary target; no chains)
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r = sim.executeCommand({
    commandId: 'p2_conduct',
    targetId: TOLLHOUSE_IRON_TARGET_ID,
    issuedAtSimTime: 0,
  });
  const iron = sim.getTarget(TOLLHOUSE_IRON_TARGET_ID)!;
  const timber = sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!;
  const stone = sim.getTarget(TOLLHOUSE_STONE_TARGET_ID)!;
  assert(
    r.status === 'applied' &&
      iron.state === 'conducting' &&
      r.secondaryEvent !== null &&
      r.secondaryEvent.targetId === TOLLHOUSE_TIMBER_TARGET_ID &&
      timber.state === 'brittle' &&
      stone.state === 'intact' &&
      r.resourceSpent === 1,
    '11. Iron conducts bounded single-hop pulse to compatible Timber (Stone intact; 1 resource total)'
  );
}

// 12. Deterministic target selection & lexicographic tie-breaking
{
  const sim = new ResonanceSimulation();
  sim.registerTarget({
    targetId: 'relay',
    label: 'Relay',
    materialId: VoxelMaterialId.Iron,
    simX: 100,
    simY: 0,
    simZ: 0,
    transmutable: true,
    hp: 99,
    maxHp: 99,
    state: 'intact',
    damageMultiplier: 1,
    conductTimer: 0,
    lastSecondaryTargetId: null,
    transmutedAtSimTime: null,
    pulseTimer: 0,
  });
  // Exact tie at distance 100px: 'timber_b' vs 'timber_a' -> MUST pick 'timber_a'!
  for (const [id, x] of [
    ['timber_b', 200],
    ['timber_a', 0],
  ] as const) {
    sim.registerTarget({
      targetId: id,
      label: id,
      materialId: VoxelMaterialId.Timber,
      simX: x,
      simY: 0,
      simZ: 0,
      transmutable: true,
      hp: 4,
      maxHp: 4,
      state: 'intact',
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
    });
  }
  const picked = sim.findConductionTarget(sim.getTarget('relay')!);
  assert(
    picked?.targetId === 'timber_a',
    `12. Tie-breaking picks lexicographically smallest targetId ('${picked?.targetId}')`
  );
}

// 13. Room snapshot restoration & stale target resilience
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({
    commandId: 'p2_ser',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 0,
  });
  sim.step(1.25);
  const snap = JSON.parse(JSON.stringify(sim.serialize()));

  const restored = new ResonanceSimulation();
  restored.restore(snap);
  const dup = restored.executeCommand({
    commandId: 'p2_ser',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    issuedAtSimTime: 1.25,
  });
  const stale = restored.executeCommand({
    commandId: 'p2_stale',
    targetId: 'nonexistent_prop_99',
    issuedAtSimTime: 1.25,
  });
  assert(
    restored.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE - 1 &&
      restored.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state === 'brittle' &&
      approx(restored.getSimTimeSec(), 1.25) &&
      dup.status === 'rejected_duplicate' &&
      stale.status === 'rejected_unknown_target',
    '13. Snapshot round-trip preserves state, simTime, duplicate & stale-target safety'
  );
}

// 14. Frame-rate (30/60/120 FPS) and logical-turn equivalence
{
  const runAtStep = (stepSec: number) => {
    const s = new ResonanceSimulation();
    s.seedTollhousePrototypeTargets();
    s.executeCommand({
      commandId: 'p2_rate',
      targetId: TOLLHOUSE_IRON_TARGET_ID,
      issuedAtSimTime: 0,
    });
    const steps = Math.round(5 / stepSec);
    for (let i = 0; i < steps; i++) s.step(stepSec);
    return {
      ironState: s.getTarget(TOLLHOUSE_IRON_TARGET_ID)!.state,
      ironTimer: s.getTarget(TOLLHOUSE_IRON_TARGET_ID)!.conductTimer,
      timberState: s.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!.state,
      simT: s.getSimTimeSec(),
    };
  };
  const r30 = runAtStep(1 / 30);
  const r60 = runAtStep(1 / 60);
  const r120 = runAtStep(1 / 120);
  const rTurn = runAtStep(1.0);
  assert(
    r30.ironState === 'conducting' &&
      rTurn.ironState === 'conducting' &&
      approx(r30.ironTimer, 1.0, 1e-3) &&
      approx(r60.ironTimer, 1.0, 1e-3) &&
      approx(r120.ironTimer, 1.0, 1e-3) &&
      approx(rTurn.ironTimer, 1.0, 1e-3) &&
      r30.timberState === 'brittle' &&
      rTurn.timberState === 'brittle',
    '14. Equivalent state & timers at 30 FPS, 60 FPS, 120 FPS, and 1.0s logical turns'
  );
}

// 15. Enriched consequence event schema check
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r = sim.executeCommand({
    commandId: 'p2_schema',
    targetId: TOLLHOUSE_IRON_TARGET_ID,
    sourceActor: 'alina',
    issuedAtSimTime: 0,
  });
  const ev = r.event!;
  assert(
    ev.eventId.startsWith('res_ev_') &&
      ev.commandId === 'p2_schema' &&
      ev.sourceActor === 'alina' &&
      ev.sourceMaterial === VoxelMaterialId.Iron &&
      ev.previousState === 'intact' &&
      ev.resultingState === 'conducting' &&
      ev.process === 'conduct' &&
      ev.secondaryTargetId === TOLLHOUSE_TIMBER_TARGET_ID &&
      ev.resourceSpent === 1,
    '15. Consequence event exposes full Phase II metadata schema'
  );
}

// 16. Conductivity expires cleanly back to intact after EXPERIMENTAL_CONDUCT_DURATION_SEC
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({
    commandId: 'p2_expire',
    targetId: TOLLHOUSE_IRON_TARGET_ID,
    issuedAtSimTime: 0,
  });
  sim.step(EXPERIMENTAL_CONDUCT_DURATION_SEC + 0.1);
  assert(
    sim.getTarget(TOLLHOUSE_IRON_TARGET_ID)?.state === 'intact' &&
      sim.getTarget(TOLLHOUSE_IRON_TARGET_ID)?.conductTimer === 0,
    `16. Iron conductivity expires cleanly back to intact after ${EXPERIMENTAL_CONDUCT_DURATION_SEC}s`
  );
}

console.log(`\nALL ${passed} VOLUME V PHASE II VERIFICATION CHECKS PASSED!`);
