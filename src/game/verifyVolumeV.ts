import {
  EXPERIMENTAL_EMBRITTLE_COST,
  EXPERIMENTAL_INITIAL_BORROWED_RESONANCE,
  ResonanceSimulation,
  TOLLHOUSE_INVALID_TARGET_ID,
  TOLLHOUSE_STONE_TARGET_ID,
  TOLLHOUSE_TIMBER_TARGET_ID,
} from './ResonanceSimulation';

/**
 * Automated Regression Suite — Project Volumetric Volume V Phase I (The Material World).
 * Covers all 11 verification scenarios required by the milestone specification.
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

// 1. Successful timber transmutation
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const preview = sim.inspectTarget(TOLLHOUSE_TIMBER_TARGET_ID);
  assert(
    preview !== null && preview.eligibility === 'eligible' && preview.resourceCost === 1,
    '1. Timber inspection reports eligible with cost 1 Borrowed Resonance'
  );
  const res = sim.executeCommand({
    commandId: 'cmd_timber_01',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: sim.getSimTimeSec(),
  });
  assert(
    res.status === 'applied' && res.target?.state === 'brittle' && res.event?.kind === 'transmutation_applied',
    '1b. Successful timber transmutation transitions intact -> brittle'
  );
}

// 2. Measurable difference between treated (2 hits) and untreated (4 hits) timber
{
  const untreated = new ResonanceSimulation();
  untreated.seedTollhousePrototypeTargets();
  let untreatedHits = 0;
  while (untreated.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    untreated.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    untreatedHits++;
  }

  const treated = new ResonanceSimulation();
  treated.seedTollhousePrototypeTargets();
  treated.executeCommand({
    commandId: 'cmd_treat',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  let treatedHits = 0;
  while (treated.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    treated.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    treatedHits++;
  }
  assert(
    untreatedHits === 4 && treatedHits === 2,
    `2. Untreated timber fractures in ${untreatedHits} hits; Brittle timber fractures in ${treatedHits} hits`
  );
}

// 3. Correct resource expenditure exactly once
{
  const sim = new ResonanceSimulation(EXPERIMENTAL_INITIAL_BORROWED_RESONANCE);
  sim.seedTollhousePrototypeTargets();
  const r1 = sim.executeCommand({
    commandId: 'cmd_once_a',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  const r2 = sim.executeCommand({
    commandId: 'cmd_once_b',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  assert(
    r1.resourceSpent === EXPERIMENTAL_EMBRITTLE_COST &&
      r2.status === 'rejected_already_transmuted' &&
      r2.resourceSpent === 0 &&
      sim.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE - EXPERIMENTAL_EMBRITTLE_COST,
    '3. Resource expended strictly once on valid transmutation; repeat rejected at 0 cost'
  );
}

// 4. Resistant stone feedback without expenditure
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const before = sim.getBorrowedResonance();
  const report = sim.inspectTarget(TOLLHOUSE_STONE_TARGET_ID);
  const res = sim.executeCommand({
    commandId: 'cmd_stone',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  assert(
    report?.eligibility === 'resistant' &&
      report.resourceCost === 0 &&
      res.status === 'rejected_resistant' &&
      res.resourceSpent === 0 &&
      sim.getBorrowedResonance() === before,
    '4. Resistant stone rejects Embrittle with 0 resource spent'
  );
}

// 5. Invalid-target rejection
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const before = sim.getBorrowedResonance();
  const report = sim.inspectTarget(TOLLHOUSE_INVALID_TARGET_ID);
  const res = sim.executeCommand({
    commandId: 'cmd_invalid',
    targetId: TOLLHOUSE_INVALID_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  assert(
    report?.eligibility === 'invalid' &&
      res.status === 'rejected_invalid' &&
      res.resourceSpent === 0 &&
      sim.getBorrowedResonance() === before,
    '5. Invalid target rejected cleanly with 0 resource spent'
  );
}

// 6. Insufficient-resource rejection
{
  const sim = new ResonanceSimulation(0);
  sim.seedTollhousePrototypeTargets();
  const res = sim.executeCommand({
    commandId: 'cmd_no_res',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  assert(
    res.status === 'rejected_insufficient_resource' &&
      res.resourceSpent === 0 &&
      sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state === 'intact',
    '6. Insufficient Borrowed Resonance rejects without mutating target'
  );
}

// 7. Duplicate-command protection
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r1 = sim.executeCommand({
    commandId: 'cmd_dup',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  const r2 = sim.executeCommand({
    commandId: 'cmd_dup',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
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

// 8. Pause and resume consistency (timers frozen, inspection still available)
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({
    commandId: 'cmd_pause',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  const pulseBefore = sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!.pulseTimer;
  sim.setPaused(true);
  sim.step(2.0);
  const pausedInspect = sim.inspectTarget(TOLLHOUSE_TIMBER_TARGET_ID);
  const pulseWhilePaused = sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!.pulseTimer;
  const timeWhilePaused = sim.getSimTimeSec();
  sim.setPaused(false);
  sim.step(0.5);
  assert(
    pausedInspect !== null &&
      pausedInspect.state === 'brittle' &&
      timeWhilePaused === 0 &&
      pulseWhilePaused === pulseBefore &&
      approx(sim.getSimTimeSec(), 0.5),
    '8. Pause freezes sim time & pulse timers while inspection remains available; resume continues cleanly'
  );
}

// 9. Equivalent outcomes at 30, 60, 120 FPS and logical turn steps
{
  const runAtStep = (stepSec: number) => {
    const s = new ResonanceSimulation();
    s.seedTollhousePrototypeTargets();
    s.executeCommand({
      commandId: 'cmd_rate',
      targetId: TOLLHOUSE_TIMBER_TARGET_ID,
      process: 'embrittle',
      issuedAtSimTime: 0,
    });
    const steps = Math.round(5 / stepSec);
    for (let i = 0; i < steps; i++) s.step(stepSec);
    s.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    const mid = s.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!;
    s.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    const end = s.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)!;
    return {
      midHp: mid.hp,
      endState: end.state,
      res: s.getBorrowedResonance(),
      pulse: end.pulseTimer,
      simT: s.getSimTimeSec(),
    };
  };
  const r30 = runAtStep(1 / 30);
  const r60 = runAtStep(1 / 60);
  const r120 = runAtStep(1 / 120);
  const rTurn = runAtStep(1.0);
  assert(
    r30.midHp === 2 &&
      r60.midHp === 2 &&
      r120.midHp === 2 &&
      rTurn.midHp === 2 &&
      r30.endState === 'fractured' &&
      r60.endState === 'fractured' &&
      r120.endState === 'fractured' &&
      rTurn.endState === 'fractured' &&
      r30.res === r60.res &&
      r60.res === r120.res &&
      r120.res === rTurn.res &&
      approx(r30.simT, 5, 1e-4) &&
      approx(r60.simT, 5, 1e-4) &&
      approx(r120.simT, 5, 1e-4) &&
      approx(rTurn.simT, 5, 1e-4),
    '9. Identical outcomes at 30 FPS, 60 FPS, 120 FPS, and 1.0s logical turn steps'
  );
}

// 10. Chamber return / serialization round-trip behavior
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({
    commandId: 'cmd_ser',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  sim.step(1.25);
  const snap = JSON.parse(JSON.stringify(sim.serialize()));

  const restored = new ResonanceSimulation();
  restored.restore(snap);
  const dup = restored.executeCommand({
    commandId: 'cmd_ser',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 1.25,
  });
  assert(
    restored.getBorrowedResonance() === EXPERIMENTAL_INITIAL_BORROWED_RESONANCE - 1 &&
      restored.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state === 'brittle' &&
      approx(restored.getSimTimeSec(), 1.25) &&
      dup.status === 'rejected_duplicate' &&
      restored.getEvents().length === 1,
    '10. Serialization round-trip preserves brittle state, resource count, simTime, events, and duplicate protection'
  );
}

// 11. Ordered consequence event sequence integrity
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({
    commandId: 'e1',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  sim.executeCommand({
    commandId: 'e2',
    targetId: TOLLHOUSE_TIMBER_TARGET_ID,
    process: 'embrittle',
    issuedAtSimTime: 0,
  });
  sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
  sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
  const kinds = sim.getEvents().map((e) => e.kind);
  const seqs = sim.getEvents().map((e) => e.seq);
  assert(
    JSON.stringify(kinds) ===
      JSON.stringify([
        'transmutation_rejected',
        'transmutation_applied',
        'target_damaged',
        'target_fractured',
      ]) &&
      JSON.stringify(seqs) === JSON.stringify([1, 2, 3, 4]),
    '11. Consequence events emitted strictly in monotonic deterministic order'
  );
}

console.log(`\nALL ${passed} VOLUME V PHASE I VERIFICATION CHECKS PASSED!`);
