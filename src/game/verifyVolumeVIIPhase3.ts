import { CombatSimulation } from './combat/CombatSimulation';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Ruin Runners / Tactics Bell
 * Volume VII: TACTICS (Phase III — Measured Steel: Timeline-Based Turn-Based Combat).
 *
 * Run with: npx tsx src/game/verifyVolumeVIIPhase3.ts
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

function makeEncounter() {
  const sim = new CombatSimulation({
    encounterId: 'tollhouse_measured_steel',
    seed: 0x20260703,
    maxQueuePerActor: 3,
    ownsEnvClock: false,
  });
  sim.setMode('turn_based');
  sim.registerActor({
    actorId: 'alina',
    team: 'player',
    label: 'Alina',
    x: 100,
    z: -32,
    facing: 1,
    hp: 100,
    maxHp: 100,
    atk: 30,
    moveSpeed: 220,
    attackRange: 96,
    mp: 30,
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
    label: 'Brigand',
    x: 320,
    z: -32,
    facing: -1,
    hp: 70,
    maxHp: 70,
    atk: 14,
    moveSpeed: 132,
    attackRange: 90,
    mp: 0,
    maxMp: 0,
    cooldownSec: 0.2,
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
    actorId: 'crossbow_01',
    team: 'enemy',
    label: 'Crossbowman',
    x: 420,
    z: -32,
    facing: -1,
    hp: 50,
    maxHp: 50,
    atk: 12,
    moveSpeed: 112,
    attackRange: 420,
    mp: 0,
    maxMp: 0,
    cooldownSec: 0, // Ties with Alina -> tie-break ascending actorId ('alina' < 'crossbow_01')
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
    x: 210,
    z: -32,
    hp: 2,
    maxHp: 2,
    destroyed: false,
  });
  return sim;
}

// 1. Initiative order & deterministic simultaneous tie-breaking
{
  const sim = makeEncounter();
  const tl = sim.getInitiativeTimeline();
  assert(
    tl.length === 3 &&
      tl[0].actorId === 'alina' &&
      tl[1].actorId === 'crossbow_01' &&
      tl[2].actorId === 'brigand_01',
    `1. Initiative sorted deterministically: ${tl.map((e) => `${e.actorId}@${e.nextReadySec}s`).join(' -> ')}`
  );
}

// 2. previewAction() agrees with actual LOS cover block & breach opening
{
  const sim = makeEncounter();
  const blockedPrev = sim.previewAction({
    commandId: 'prev_1',
    kind: 'attack',
    actorId: 'alina',
    targetId: 'brigand_01',
    issuedAtSec: 0,
  });
  // Break timber_01 via shared commands (advance full windup + cooldown per strike)
  sim.submitCommand({ commandId: 'tb_1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.advanceDiscrete(0.9);
  sim.submitCommand({ commandId: 'tb_2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: sim.getLogicalTimeSec() });
  sim.advanceDiscrete(0.9);
  const openPrev = sim.previewAction({
    commandId: 'prev_2',
    kind: 'attack',
    actorId: 'alina',
    targetId: 'brigand_01',
    issuedAtSec: sim.getLogicalTimeSec(),
  });
  assert(
    !blockedPrev.valid &&
      blockedPrev.blockedByTargetId === 'timber_01' &&
      sim.getStructure('timber_01')?.destroyed === true &&
      openPrev.valid &&
      openPrev.estimatedDamage === 30,
    '2. Action preview matches simulation LOS block before breach and valid 30-dmg hit after breach'
  );
}

// 3. Turn-based decision freeze & endTurn scheduling
{
  const sim = makeEncounter();
  const activeBefore = sim.getActiveDecisionActorId();
  sim.endTurn('alina', 0.6);
  const activeAfter = sim.getActiveDecisionActorId();
  const nextReady = sim.advanceToNextDecision();
  assert(
    activeBefore === 'alina' && activeAfter === 'crossbow_01' && nextReady === 'crossbow_01',
    `3. endTurn advances readiness cleanly (${activeBefore} -> ${activeAfter}, next=${nextReady})`
  );
}

// 4. Snapshot round-trip preserves turn_based mode & initiative timeline
{
  const sim = makeEncounter();
  sim.endTurn('alina', 0.6);
  const snap = sim.serialize();
  const sim2 = new CombatSimulation({ encounterId: 'tollhouse_measured_steel', ownsEnvClock: false });
  const res = sim2.restore(snap);
  assert(
    res.ok &&
      sim2.getMode() === 'turn_based' &&
      sim2.getActiveDecisionActorId() === sim.getActiveDecisionActorId() &&
      JSON.stringify(sim2.getInitiativeTimeline()) === JSON.stringify(sim.getInitiativeTimeline()),
    '4. Snapshot restore preserves turn_based mode and exact initiative timeline'
  );
}

// 5. Cross-mode equivalence: Real-Time vs Tactical Pause vs Turn-Based
{
  const runMode = (mode: 'realtime' | 'pause' | 'turn_based') => {
    const sim = makeEncounter();
    sim.setMode(mode === 'turn_based' ? 'turn_based' : 'realtime');
    if (mode === 'pause') sim.setPaused(true);
    sim.queueCommand({ commandId: 'eq1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
    sim.queueCommand({ commandId: 'eq2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
    sim.queueCommand({ commandId: 'eq3', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
    if (mode === 'pause') sim.setPaused(false);
    if (mode === 'turn_based') {
      sim.advanceDiscrete(3.0);
    } else {
      for (let i = 0; i < 180; i++) sim.step(1 / 60);
    }
    return {
      brigandHp: sim.getActor('brigand_01')?.hp,
      destroyed: sim.getStructure('timber_01')?.destroyed,
      rng: sim.serialize().rngState,
      trace: JSON.stringify(sim.getEvents()),
    };
  };
  const rRT = runMode('realtime');
  const rTP = runMode('pause');
  const rTB = runMode('turn_based');
  assert(
    rRT.trace === rTP.trace && rTP.trace === rTB.trace && rRT.rng === rTB.rng,
    `5. Real-Time, Tactical Pause, and Turn-Based traces match byte-for-byte (Brigand HP=${rTB.brigandHp})`
  );
}

// 6. Out-of-turn ownership enforcement & dead actor skipped in initiative
{
  const sim = makeEncounter();
  const outOfTurn = sim.submitCommand({
    commandId: 'oot_1',
    kind: 'attack',
    actorId: 'brigand_01',
    targetId: 'alina',
    issuedAtSec: 0,
  });
  // Defeat crossbow_01 -> must never be selected as active decision actor
  const xbow = sim.getActor('crossbow_01')!;
  sim.registerActor({ ...xbow, hp: 0, defeated: true });
  sim.endTurn('alina', 0.6);
  const nextActive = sim.getActiveDecisionActorId();
  assert(
    outOfTurn.status === 'rejected_not_your_turn' && nextActive === 'brigand_01',
    `6. Out-of-turn rejected (${outOfTurn.status}); defeated actor skipped (next=${nextActive})`
  );
}

// 7. Enemy turn automation routes through shared LOS/cover & prevents duplicate damage events
{
  const sim = makeEncounter();
  sim.endTurn('alina', 0.8);
  const xbowAction = sim.executeEnemyTurn('crossbow_01');
  const firstConsumed = sim.consumeUnpresentedEvents();
  const secondConsumed = sim.consumeUnpresentedEvents();
  assert(
    xbowAction.action === 'attack_structure' &&
      xbowAction.targetId === 'timber_01' &&
      (sim.getStructure('timber_01')?.hp ?? 2) === 1 &&
      firstConsumed.length > 0 &&
      secondConsumed.length === 0,
    `7. Automated enemy turn attacked blocking cover (${xbowAction.targetId} HP=1); 0 duplicate consumed events`
  );
}

// 8. Complete production turn cycle: Player action -> endTurn -> advanceToNextDecision -> enemy turns -> back to Alina
{
  const sim = makeEncounter();
  sim.setMode('turn_based');
  sim.submitCommand({ commandId: 'cyc_1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.advanceDiscrete(0.9);
  sim.endTurn('alina', 0.55);
  const enemyLog: string[] = [];
  let returnedToAlina = false;
  for (let i = 0; i < 8; i++) {
    const nextId = sim.advanceToNextDecision(4.0);
    if (!nextId) break;
    if (nextId === 'alina') {
      returnedToAlina = true;
      break;
    }
    const actor = sim.getActor(nextId);
    if (!actor || actor.defeated || actor.team === 'player') break;
    const res = sim.executeEnemyTurn(nextId);
    enemyLog.push(`${nextId}:${res.action}`);
  }
  assert(
    returnedToAlina &&
      enemyLog.length >= 1 &&
      sim.getStructure('timber_01')?.destroyed === true &&
      sim.getActiveDecisionActorId() === 'alina',
    `8. Full turn cycle completed (${enemyLog.join(', ')}) -> timber_01 destroyed -> returned to Alina`
  );
}

console.log(`\nALL ${passed} VOLUME VII PHASE III MEASURED STEEL CHECKS PASSED!`);
