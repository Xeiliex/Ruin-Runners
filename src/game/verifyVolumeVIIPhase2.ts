import { CombatSimulation } from './combat/CombatSimulation';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Ruin Runners / Tactics Bell
 * Volume VII: TACTICS (Phase II — The Tactical Pause).
 *
 * Run with: npx tsx src/game/verifyVolumeVIIPhase2.ts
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

function makeSim(encounterId = 'tollhouse_courtyard_enc') {
  const sim = new CombatSimulation({ encounterId, seed: 0x20260702, maxQueuePerActor: 3, ownsEnvClock: false });
  sim.registerActor({
    actorId: 'alina',
    team: 'player',
    label: 'Alina',
    x: 100,
    z: -32,
    facing: 1,
    hp: 100,
    maxHp: 100,
    atk: 28,
    moveSpeed: 220,
    attackRange: 96,
    mp: 15, // Enough for ONLY ONE 10-MP Echo Strike!
    maxMp: 30,
    cooldownSec: 0,
    actionPhase: 'idle',
    activeCommandId: null,
    activeCommandKind: null,
    activeTargetId: null,
    actionTimerSec: 0,
    moveTargetX: null,
    moveTargetZ: null,
    hitAppliedForAction: false,
    defeated: false,
  });
  sim.registerActor({
    actorId: 'brigand_01',
    team: 'enemy',
    label: 'Scavenger Brigand',
    x: 260,
    z: -32,
    facing: -1,
    hp: 80,
    maxHp: 80,
    atk: 14,
    moveSpeed: 132,
    attackRange: 90,
    mp: 0,
    maxMp: 0,
    cooldownSec: 0,
    actionPhase: 'idle',
    activeCommandId: null,
    activeCommandKind: null,
    activeTargetId: null,
    actionTimerSec: 0,
    moveTargetX: null,
    moveTargetZ: null,
    hitAppliedForAction: false,
    defeated: false,
  });
  sim.registerStructure({
    targetId: 'timber_01',
    materialId: VoxelMaterialId.Timber,
    x: 190,
    z: -32,
    hp: 2,
    maxHp: 2,
    destroyed: false,
  });
  return sim;
}

// 1-2. Tactical pause freezes position, windup, cooldown, RNG & wall-clock planning causes zero catch-up burst
{
  const sim = makeSim();
  sim.submitCommand({ commandId: 'a1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.step(0.1);
  const before = sim.serialize();
  sim.setPaused(true);
  // Simulate 30 seconds spent planning while paused
  sim.step(30.0);
  const after = sim.serialize();
  assert(
    before.logicalTimeSec === after.logicalTimeSec &&
      before.tickCount === after.tickCount &&
      before.rngState === after.rngState &&
      after.actors[0].actionPhase === 'windup' &&
      before.actors[0].actionTimerSec === after.actors[0].actionTimerSec,
    '1-2. Tactical pause freezes time, ticks, windup timer, and RNG completely (zero catch-up)'
  );
}

// 3. 100 automated pause/resume cycles preserve stability with zero drift
{
  const sim = makeSim();
  const baseTick = sim.getTickCount();
  for (let i = 0; i < 100; i++) {
    sim.setPaused(true);
    sim.step(0.5);
    sim.setPaused(false);
    sim.step(1 / 60);
  }
  assert(
    sim.getTickCount() === baseTick + 100 && !sim.isPaused(),
    '3. 100 pause/resume cycles completed with exact tick count (100) and zero drift'
  );
}

// 4-5. 3-command queue cap & MP resource overcommit prevention
{
  const sim = makeSim();
  sim.setPaused(true);
  const q1 = sim.queueCommand({ commandId: 'q1', kind: 'use_ability', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  // Alina has 15 MP; q1 reserves 10 MP -> second ability MUST reject!
  const qOver = sim.queueCommand({ commandId: 'q_over', kind: 'use_ability', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0.9 });
  const q2 = sim.queueCommand({ commandId: 'q2', kind: 'wait', actorId: 'alina', issuedAtSec: 1.0 });
  const q3 = sim.queueCommand({ commandId: 'q3', kind: 'wait', actorId: 'alina', issuedAtSec: 1.1 });
  const q4 = sim.queueCommand({ commandId: 'q4', kind: 'wait', actorId: 'alina', issuedAtSec: 1.2 });
  assert(
    q1.status === 'queued' &&
      qOver.status === 'rejected_resource' &&
      sim.getReservedMpForActor('alina') === 10 &&
      q2.status === 'queued' &&
      q3.status === 'queued' &&
      q4.status === 'rejected_queue_full',
    '4-5. Queue enforces 3-order cap and blocks MP overcommit across queued commands'
  );
}

// 6. Remove & replace queued commands (invalid replacement rolls back cleanly)
{
  const sim = makeSim();
  sim.setPaused(true);
  sim.queueCommand({ commandId: 'r1', kind: 'wait', actorId: 'alina', issuedAtSec: 0 });
  const badRep = sim.replaceQueuedCommand('r1', { commandId: 'r_bad', kind: 'attack', actorId: 'alina', targetId: 'missing', issuedAtSec: 0 });
  const afterBad = sim.getPendingCommands('alina');
  const goodRep = sim.replaceQueuedCommand('r1', { commandId: 'r_good', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  const removed = sim.removeQueuedCommand('r_good');
  assert(
    badRep.status === 'rejected_invalid' &&
      afterBad[0]?.commandId === 'r1' &&
      goodRep.status === 'queued' &&
      removed &&
      sim.getPendingCommandCount() === 0,
    '6. Replace rolls back on invalid command, swaps valid command, and removes cleanly'
  );
}

// 7. Encounter mismatch rejection & unpresented event deduplication after snapshot restore
{
  const sim = makeSim('enc_a');
  sim.submitCommand({ commandId: 'e1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.advanceDiscrete(0.9);
  const firstBatch = sim.consumeUnpresentedEvents();
  const snap = sim.serialize();

  const wrongEnc = makeSim('enc_b');
  const mismatch = wrongEnc.restore(snap);

  const sameEnc = makeSim('enc_a');
  const ok = sameEnc.restore(snap);
  const replayBatch = sameEnc.consumeUnpresentedEvents();
  assert(
    firstBatch.length > 0 &&
      !mismatch.ok &&
      ok.ok &&
      replayBatch.length === 0,
    `7. Encounter mismatch rejected; restored snapshot replays 0 duplicate presentation events (initial=${firstBatch.length})`
  );
}

// 8. Exact equivalence between real-time and tactical-pause planned execution
{
  const rt = makeSim();
  rt.queueCommand({ commandId: 'p1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  rt.queueCommand({ commandId: 'p2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0.9 });
  for (let i = 0; i < 120; i++) rt.step(1 / 60);

  const tp = makeSim();
  tp.setPaused(true);
  tp.queueCommand({ commandId: 'p1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  tp.queueCommand({ commandId: 'p2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0.9 });
  tp.setPaused(false);
  for (let i = 0; i < 120; i++) tp.step(1 / 60);

  assert(
    rt.getStructure('timber_01')?.destroyed === true &&
      tp.getStructure('timber_01')?.destroyed === true &&
      rt.serialize().rngState === tp.serialize().rngState &&
      rt.getEvents().length === tp.getEvents().length,
    '8. Real-time and tactical-pause planned executions produce identical final state & RNG'
  );
}

// 9. Three same-timestamp queued orders execute STRICTLY SEQUENTIALLY (no overwritten windups!)
{
  const sim = makeSim();
  sim.setPaused(true);
  // Queue 2 structure strikes (destroys timber_01) + 1 attack against brigand_01 ALL at issuedAtSec: 0
  sim.queueCommand({ commandId: 'seq_1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.queueCommand({ commandId: 'seq_2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.queueCommand({ commandId: 'seq_3', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  sim.setPaused(false);
  sim.advanceDiscrete(3.0);
  const committed = sim.getEvents().filter((e) => e.kind === 'command_committed').map((e) => e.detail);
  const brigandHp = sim.getActor('brigand_01')?.hp ?? 80;
  assert(
    committed.length === 3 &&
      committed[0] === 'attack_structure' &&
      committed[1] === 'attack_structure' &&
      committed[2] === 'attack' &&
      sim.getStructure('timber_01')?.destroyed === true &&
      brigandHp < 80,
    `9. 3 same-timestamp orders executed sequentially (${committed.join(' -> ')}), Brigand HP 80 -> ${brigandHp}`
  );
}

// 10. Movement followed by attack waits until movement completes; target death releases queued MP
{
  const sim = makeSim();
  sim.registerActor({
    ...sim.getActor('brigand_01')!,
    actorId: 'brigand_low',
    hp: 10,
    maxHp: 10,
  });
  sim.setPaused(true);
  sim.queueCommand({ commandId: 'm1', kind: 'move', actorId: 'alina', targetX: 160, targetZ: -32, issuedAtSec: 0 });
  sim.queueCommand({ commandId: 'a_kill', kind: 'attack', actorId: 'alina', targetId: 'brigand_low', issuedAtSec: 0 });
  sim.queueCommand({ commandId: 'ab_dead', kind: 'use_ability', actorId: 'alina', targetId: 'brigand_low', issuedAtSec: 0 });
  sim.setPaused(false);
  // Step enough for move + attack (no cover between x=160 and x=260 if timber_01 removed)
  sim.removeStructure('timber_01');
  sim.advanceDiscrete(2.5);
  const alinaAfter = sim.getActor('alina')!;
  const events = sim.getEvents();
  const moveDoneIdx = events.findIndex((e) => e.kind === 'movement_completed');
  const atkCommitIdx = events.findIndex((e) => e.kind === 'command_committed' && e.detail === 'attack');
  const rejectedAfterDeath = events.some((e) => e.kind === 'command_rejected' && e.targetId === 'brigand_low');
  assert(
    moveDoneIdx >= 0 &&
      atkCommitIdx > moveDoneIdx &&
      rejectedAfterDeath &&
      alinaAfter.mp === 15, // MP was NOT spent on the dead target!
    `10. Move->Attack sequenced strictly; dead target rejected & MP preserved (${alinaAfter.mp}/15)`
  );
}

// 11. Full deep event-trace equality across 30/60/120 FPS & discrete turn steps
{
  const runTrace = (mode: '30' | '60' | '120' | 'turn') => {
    const sim = makeSim();
    sim.queueCommand({ commandId: 't1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
    sim.queueCommand({ commandId: 't2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
    sim.queueCommand({ commandId: 't3', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
    if (mode === 'turn') {
      sim.advanceDiscrete(3.0);
    } else {
      const dt = 1 / Number(mode);
      const frames = Math.round(3.0 / dt);
      for (let i = 0; i < frames; i++) sim.step(dt);
    }
    return JSON.stringify(sim.getEvents());
  };
  const tr30 = runTrace('30');
  const tr60 = runTrace('60');
  const tr120 = runTrace('120');
  const trTurn = runTrace('turn');
  assert(
    tr30 === tr60 && tr60 === tr120 && tr120 === trTurn,
    '11. Full deep JSON event-trace identical across 30 FPS, 60 FPS, 120 FPS, and discrete turn steps'
  );
}

console.log(`\nALL ${passed} VOLUME VII PHASE II TACTICAL PAUSE CHECKS PASSED!`);
