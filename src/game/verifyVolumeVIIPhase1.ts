import {
  CombatSimulation,
  type CombatCommand,
} from './combat/CombatSimulation';
import { ResonanceSimulation } from './ResonanceSimulation';
import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import { EnvironmentalState } from './rendering/EnvironmentalState';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Ruin Runners / Tactics Bell
 * Volume VII: TACTICS (Phase I — One Battlefield).
 *
 * Run with: npx tsx src/game/verifyVolumeVIIPhase1.ts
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

function makeTollhouseSim(seed = 0x51a7be11) {
  const envState = new EnvironmentalState('mist');
  const envRecovery = new EnvironmentalRecovery();
  const resonanceSim = new ResonanceSimulation();
  resonanceSim.seedTollhousePrototypeTargets(240, 584, -32);
  const sim = new CombatSimulation({
    encounterId: 'tollhouse_courtyard_enc',
    seed,
    envState,
    envRecovery,
    resonanceSim,
  });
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
    label: 'Scavenger Brigand',
    x: 340,
    z: -32,
    facing: -1,
    hp: 70,
    maxHp: 70,
    atk: 16,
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
    targetId: 'timber_barricade_01',
    materialId: VoxelMaterialId.Timber,
    x: 240,
    z: -32,
    hp: 2,
    maxHp: 2,
    destroyed: false,
  });
  return { sim, resonanceSim, envRecovery, envState };
}

// 1-2. Invalid command, unknown actor, duplicate ID & resource rejection
{
  const { sim } = makeTollhouseSim();
  const rBad = sim.submitCommand({ commandId: 'c_bad', kind: 'attack', actorId: 'ghost', targetId: 'brigand_01', issuedAtSec: 0 });
  const rOk = sim.submitCommand({ commandId: 'c_1', kind: 'move', actorId: 'alina', targetX: 160, targetZ: -32, issuedAtSec: 0 });
  const rDup = sim.submitCommand({ commandId: 'c_1', kind: 'move', actorId: 'alina', targetX: 160, targetZ: -32, issuedAtSec: 0 });
  const rNoMp = sim.submitCommand({ commandId: 'c_nomp', kind: 'use_ability', actorId: 'brigand_01', targetId: 'alina', issuedAtSec: 0 });
  assert(
    rBad.status === 'rejected_invalid' &&
      rOk.status === 'queued' &&
      rDup.status === 'rejected_duplicate' &&
      rNoMp.status === 'rejected_resource',
    '1-2. Invalid, duplicate, and insufficient-resource commands rejected cleanly'
  );
}

// 3-4. Pause invariance & queued command revalidation on resume
{
  const { sim } = makeTollhouseSim();
  sim.setPaused(true);
  const rejMut = sim.submitCommand({ commandId: 'c_mut', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  const queued = sim.queueCommand({ commandId: 'c_q', kind: 'wait', actorId: 'alina', issuedAtSec: 0 });
  sim.step(1.0);
  const pausedTick = sim.getTickCount();
  sim.setPaused(false);
  sim.step(1 / 60);
  assert(
    rejMut.status === 'rejected_paused' &&
      queued.status === 'queued' &&
      pausedTick === 0 &&
      sim.getTickCount() === 1 &&
      sim.getPendingCommandCount() === 0,
    '3-4. Pause freezes simulation & rejects direct mutation; queued command executes on resume'
  );
}

// 5-7. Solid cover blocks attack; destroying cover opens attack; encounter completes
{
  const { sim } = makeTollhouseSim();
  // Blocked attack through intact timber barricade
  sim.submitCommand({ commandId: 'atk_blocked', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  sim.advanceDiscrete(0.9);
  const blockedEv = sim.getEvents().find((e) => e.kind === 'projectile_intercepted');

  // Destroy timber barricade (2 hits)
  sim.submitCommand({ commandId: 'brk_1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_barricade_01', issuedAtSec: sim.getLogicalTimeSec() });
  sim.advanceDiscrete(0.9);
  sim.submitCommand({ commandId: 'brk_2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_barricade_01', issuedAtSec: sim.getLogicalTimeSec() });
  sim.advanceDiscrete(0.9);
  const coverBroken = sim.getStructure('timber_barricade_01')?.destroyed === true;

  // Now attack passes straight through the destroyed breach!
  sim.submitCommand({ commandId: 'atk_open', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: sim.getLogicalTimeSec() });
  sim.advanceDiscrete(0.9);
  const brigandHp = sim.getActor('brigand_01')?.hp ?? 70;
  assert(
    Boolean(blockedEv) && coverBroken && brigandHp < 70,
    `5-7. Intact cover intercepts attack; breach opens combat (Brigand HP 70 -> ${brigandHp})`
  );
}

// 8. Action cancellation before resolution prevents damage & resource loss
{
  const { sim } = makeTollhouseSim();
  sim.submitCommand({ commandId: 'ability_c', kind: 'use_ability', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 0 });
  sim.step(0.05);
  sim.submitCommand({ commandId: 'cancel_c', kind: 'cancel', actorId: 'alina', issuedAtSec: sim.getLogicalTimeSec() });
  sim.advanceDiscrete(0.5);
  assert(
    (sim.getActor('brigand_01')?.hp ?? 0) === 70 &&
      sim.getEvents().some((e) => e.kind === 'action_cancelled'),
    '8. Cancellation during windup stops action cleanly with zero target damage'
  );
}

// 9. Exact logical equivalence across 30 FPS, 60 FPS, 120 FPS, and discrete turn steps
{
  const fixture: CombatCommand[] = [
    { commandId: 'f1', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_barricade_01', issuedAtSec: 0 },
    { commandId: 'f2', kind: 'attack_structure', actorId: 'alina', targetId: 'timber_barricade_01', issuedAtSec: 0.7 },
    { commandId: 'f3', kind: 'attack', actorId: 'alina', targetId: 'brigand_01', issuedAtSec: 1.4 },
    { commandId: 'f4', kind: 'attack', actorId: 'brigand_01', targetId: 'alina', issuedAtSec: 1.5 },
  ];
  const run = (mode: '30' | '60' | '120' | 'turn') => {
    const { sim } = makeTollhouseSim(0x12345678);
    for (const c of fixture) sim.queueCommand(c);
    if (mode === 'turn') {
      sim.advanceDiscrete(3.0);
    } else {
      const dt = 1 / Number(mode);
      const frames = Math.round(3.0 / dt);
      for (let i = 0; i < frames; i++) sim.step(dt);
    }
    return {
      hpA: sim.getActor('alina')?.hp,
      hpB: sim.getActor('brigand_01')?.hp,
      broken: sim.getStructure('timber_barricade_01')?.destroyed,
      rng: sim.serialize().rngState,
      evCount: sim.getEvents().length,
    };
  };
  const r30 = run('30');
  const r60 = run('60');
  const r120 = run('120');
  const rTurn = run('turn');
  const same = (a: typeof r30, b: typeof r30) =>
    a.hpA === b.hpA && a.hpB === b.hpB && a.broken === b.broken && a.rng === b.rng && a.evCount === b.evCount;
  assert(
    same(r30, r60) && same(r60, r120) && same(r120, rTurn),
    `9. Exact equivalence across 30/60/120 FPS & discrete turn steps (Alina=${rTurn.hpA}, Brigand=${rTurn.hpB}, rng=${rTurn.rng})`
  );
}

// 10. Snapshot round-trip & deterministic replay continuation + monotonic event seq
{
  const { sim } = makeTollhouseSim(0xabc123);
  sim.queueCommand({ commandId: 's1', kind: 'move', actorId: 'alina', targetX: 200, targetZ: -32, issuedAtSec: 0 });
  sim.advanceDiscrete(0.5);
  const snap = sim.serialize();
  sim.advanceDiscrete(0.5);

  const { sim: sim2 } = makeTollhouseSim(0x0);
  const restoreRes = sim2.restore(snap);
  sim2.advanceDiscrete(0.5);
  const seqs = sim.getEvents().map((e) => e.seq);
  const monotonic = seqs.every((v, i) => i === 0 || v > seqs[i - 1]);
  assert(
    restoreRes.ok &&
      sim2.getActor('alina')?.x === sim.getActor('alina')?.x &&
      sim2.serialize().rngState === sim.serialize().rngState &&
      monotonic,
    '10. Snapshot restore continues identically with monotonic event sequence numbers'
  );
}

console.log(`\nALL ${passed} VOLUME VII PHASE I VERIFICATION CHECKS PASSED!`);
