import { CombatSimulation } from './combat/CombatSimulation';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Ruin Runners / Tactics Bell
 * Volume VII: TACTICS (Phase IV — Company of Heroes Foundation).
 *
 * Uses established canonical characters Alina + Garren (zero new canon).
 * Run with: npx tsx src/game/verifyVolumeVIIPhase4.ts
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

function makePartyEncounter() {
  const sim = new CombatSimulation({
    encounterId: 'tollhouse_company',
    seed: 0x20260704,
    maxQueuePerActor: 3,
    ownsEnvClock: false,
  });
  sim.setMode('turn_based');
  sim.registerActor({
    actorId: 'alina',
    team: 'player',
    label: 'Alina',
    x: 120,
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
    actorId: 'garren',
    team: 'player',
    label: 'Garren',
    x: 60,
    z: -10,
    facing: 1,
    hp: 130,
    maxHp: 130,
    atk: 26,
    moveSpeed: 185,
    attackRange: 92,
    mp: 20,
    maxMp: 20,
    cooldownSec: 0.1,
    actionPhase: 'idle',
    activeCommandId: null,
    activeCommandKind: null,
    activeTargetId: null,
    actionTimerSec: 0,
    moveTargetX: null,
    moveTargetZ: null,
    hitAppliedForAction: false,
    defeated: false,
    companionStance: 'assist',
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
    cooldownSec: 0.25,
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
    cooldownSec: 0.35,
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
    x: 220,
    z: -32,
    hp: 2,
    maxHp: 2,
    destroyed: false,
  });
  return sim;
}

// 1. Generalized party roster with independent stats, resources & initiative
{
  const sim = makePartyEncounter();
  const party = sim.getPlayerParty();
  const tl = sim.getInitiativeTimeline();
  assert(
    party.length === 2 &&
      party[0].actorId === 'alina' &&
      party[1].actorId === 'garren' &&
      tl[0].actorId === 'alina' &&
      tl[1].actorId === 'garren',
    `1. Party roster initialized (Alina + Garren) with deterministic initiative: ${tl.map((e) => e.actorId).join(' -> ')}`
  );
}

// 2. Independent turn-based decision ownership (Garren cannot act on Alina's turn!)
{
  const sim = makePartyEncounter();
  const oot = sim.submitCommand({
    commandId: 'garren_early',
    kind: 'attack_structure',
    actorId: 'garren',
    targetId: 'timber_01',
    issuedAtSec: 0,
  });
  sim.endTurn('alina', 0.6);
  const next = sim.advanceToNextDecision(2.0);
  const garrenTurn = sim.submitCommand({
    commandId: 'garren_ok',
    kind: 'attack_structure',
    actorId: 'garren',
    targetId: 'timber_01',
    issuedAtSec: sim.getLogicalTimeSec(),
  });
  assert(
    oot.status === 'rejected_not_your_turn' && next === 'garren' && garrenTurn.status === 'queued',
    '2. Out-of-turn companion rejected; Garren acts cleanly on his own initiative turn'
  );
}

// 3. Independent MP reservation queues across party members (zero cross-actor bleed!)
{
  const sim = makePartyEncounter();
  sim.setMode('realtime');
  sim.setPaused(true);
  sim.queueCommand({ commandId: 'a_ab1', kind: 'use_ability', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  sim.queueCommand({ commandId: 'g_ab1', kind: 'use_ability', actorId: 'garren', targetId: 'brigand_01', issuedAtSec: 0 });
  assert(
    sim.getReservedMpForActor('alina') === 10 &&
      sim.getReservedMpForActor('garren') === 10 &&
      sim.getPendingCommands('alina').length === 1 &&
      sim.getPendingCommands('garren').length === 1,
    '3. Independent per-member MP reservations and command queues stay isolated'
  );
}

// 4. Companion AI stances: hold, defend, follow, assist (cover-aware!)
{
  const sim = makePartyEncounter();
  sim.endTurn('alina', 0.8);
  sim.advanceToNextDecision();

  sim.setCompanionStance('garren', 'hold');
  const holdRes = sim.executeCompanionAction('garren', 'alina', 'brigand_01');
  sim.advanceDiscrete(0.1);

  sim.setCompanionStance('garren', 'follow');
  // Move Alina further away so follow actually triggers movement
  sim.registerActor({ ...sim.getActor('alina')!, x: 260 });
  const followRes = sim.executeCompanionAction('garren', 'alina', 'brigand_01');
  sim.advanceDiscrete(0.1);

  sim.setCompanionStance('garren', 'assist');
  sim.registerActor({ ...sim.getActor('alina')!, x: 120 });
  const assistRes = sim.executeCompanionAction('garren', 'alina', 'brigand_01');
  assert(
    holdRes.action === 'hold' &&
      followRes.action === 'follow' &&
      assistRes.action === 'attack_structure' &&
      assistRes.targetId === 'timber_01',
    `4. Companion stances verified (hold -> follow -> assist blocked cover ${assistRes.targetId})`
  );
}

// 5. Snapshot round-trip preserves full party state, companion stance & initiative
{
  const sim = makePartyEncounter();
  sim.setCompanionStance('garren', 'defend');
  sim.registerActor({ ...sim.getActor('alina')!, hp: 62, mp: 20 });
  sim.endTurn('alina', 0.6);
  const snap = sim.serialize();

  const sim2 = new CombatSimulation({ encounterId: 'tollhouse_company', ownsEnvClock: false });
  const ok = sim2.restore(snap);
  assert(
    ok.ok &&
      sim2.getPlayerParty().length === 2 &&
      sim2.getActor('alina')?.hp === 62 &&
      sim2.getActor('alina')?.mp === 20 &&
      sim2.getActor('garren')?.companionStance === 'defend' &&
      sim2.getActiveDecisionActorId() === 'garren',
    '5. Snapshot restore preserves full party HP/MP, companion stance, and active decision actor'
  );
}

// 6. Complete multi-hero turn cycle: Alina -> Garren -> Enemies -> back to player
{
  const sim = makePartyEncounter();
  sim.submitCommand({ commandId: 'p4_a1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_01', issuedAtSec: 0 });
  sim.advanceDiscrete(0.46); // Resolve Alina's hit while keeping staggered readiness!
  sim.endTurn('alina', 0.8);

  const gTurn = sim.advanceToNextDecision(2.0);
  const gAct = sim.executeCompanionAction('garren', 'alina', 'brigand_01');
  sim.advanceDiscrete(0.55);
  sim.endTurn('garren', 0.8);

  let nextPlayer: string | null = null;
  for (let i = 0; i < 6; i++) {
    const id = sim.advanceToNextDecision(4.0);
    if (!id) break;
    const actor = sim.getActor(id);
    if (!actor || actor.defeated) continue;
    if (actor.team === 'player') {
      nextPlayer = id;
      break;
    }
    sim.executeEnemyTurn(id);
  }
  assert(
    Boolean(gTurn) &&
      gAct.action === 'attack_structure' &&
      (sim.getStructure('timber_01')?.hp ?? 2) <= 1 &&
      (nextPlayer === 'alina' || nextPlayer === 'garren'),
    `6. Multi-hero turn cycle verified (Alina -> Garren:${gAct.action} -> enemies -> ${nextPlayer})`
  );
}

// 7. Headless simulation benchmark (NOT rendered FPS!): 2 heroes vs 4, 8, and 16 enemies
{
  console.log('\n=== Headless CombatSimulation Benchmark (2 heroes vs N enemies, 120 ticks) ===');
  for (const enemyCount of [4, 8, 16]) {
    const sim = makePartyEncounter();
    for (let i = 2; i < enemyCount; i++) {
      sim.registerActor({
        actorId: `enemy_${i}`,
        team: 'enemy',
        label: `Brigand ${i}`,
        x: 360 + i * 24,
        z: -32 + (i % 3) * 18,
        facing: -1,
        hp: 70,
        maxHp: 70,
        atk: 12,
        moveSpeed: 132,
        attackRange: 90,
        mp: 0,
        maxMp: 0,
        cooldownSec: i * 0.1,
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
    }
    const t0 = performance.now();
    for (let t = 0; t < 120; t++) sim.step(1 / 60);
    const totalMs = performance.now() - t0;
    const snapBytes = JSON.stringify(sim.serialize()).length;
    console.log(
      `  2v${String(enemyCount).padStart(2)}: total=${totalMs.toFixed(3)}ms avgTick=${(totalMs / 120).toFixed(4)}ms snap=${snapBytes}B`
    );
    assert(totalMs < 200, `7. Headless 2v${enemyCount} 120 ticks completed in ${totalMs.toFixed(2)}ms`);
  }
}

console.log(`\nALL ${passed} VOLUME VII PHASE IV COMPANY OF HEROES CHECKS PASSED!`);
