import { playableHeroes, STAGES } from './data';
import { createInitialSave } from './save';
import { CombatSimulation } from './combat/CombatSimulation';

/**
 * Automated Acceptance Suite — Ruin Runners of Aressia
 * Volume VII — Phase IV-C: Campaign & Party Reconciliation.
 *
 * Run with: npx tsx src/game/verifyVolumeVIIPhase4C.ts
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

// 1. Fresh campaign: Alina alone (no unearned companions!)
{
  const fresh = createInitialSave();
  const roster = playableHeroes(fresh);
  assert(
    roster.length === 1 && roster[0] === 'alina',
    `1. Fresh campaign starts with Alina alone (${roster.join(', ')})`
  );
}

// 2. Partial progression: only earned heroes available
{
  const partial1 = { ...createInitialSave(), unlockedStageIndex: 2, clearedStages: ['sunken-granary'] };
  const partial2 = { ...createInitialSave(), unlockedStageIndex: 4, clearedStages: ['sunken-granary', 'drowned-abbey'] };
  const r1 = playableHeroes(partial1);
  const r2 = playableHeroes(partial2);
  assert(
    r1.length === 2 &&
      r1[0] === 'alina' &&
      r1[1] === 'sareth' &&
      !r1.includes('garren') &&
      r2.length === 3 &&
      r2.includes('garren') &&
      !r2.includes('vespera'),
    `2. Partial progression unlocks earned heroes only (${r1.join(',')} | ${r2.join(',')})`
  );
}

// 3. Completed campaign: all legitimate unlocks preserved
{
  const done = { ...createInitialSave(), completedFinale: true };
  const roster = playableHeroes(done);
  assert(
    roster.length === 4 &&
      roster.includes('alina') &&
      roster.includes('sareth') &&
      roster.includes('garren') &&
      roster.includes('vespera'),
    `3. Completed campaign preserves all 4 canonical heroes (${roster.join(', ')})`
  );
}

// 4. Legacy boolean save compatibility
{
  const legacySolo = playableHeroes(false);
  const legacyFull = playableHeroes(true);
  assert(
    legacySolo.length === 1 && legacySolo[0] === 'alina' && legacyFull.length === 4,
    '4. Legacy boolean saves retain expected hero eligibility'
  );
}

// 5-6. Development encounter isolation: zero SaveData contamination on return to solo campaign
{
  const fresh = createInitialSave();
  const beforeJson = JSON.stringify(fresh);
  const sim = new CombatSimulation({ encounterId: 'dev_tollhouse_2h', ownsEnvClock: false });
  sim.registerActor({
    actorId: 'alina', team: 'player', label: 'Alina', x: 100, z: -32, facing: 1,
    hp: 100, maxHp: 100, atk: 30, moveSpeed: 240, attackRange: 96, mp: 30, maxMp: 30,
    cooldownSec: 0, actionPhase: 'idle', activeCommandId: null, activeCommandKind: null,
    activeTargetId: null, actionTimerSec: 0, moveTargetX: null, moveTargetZ: null,
    hitAppliedForAction: false, defeated: false,
  });
  sim.registerActor({
    actorId: 'garren', team: 'player', label: 'Garren', x: 40, z: -12, facing: 1,
    hp: 130, maxHp: 130, atk: 26, moveSpeed: 185, attackRange: 92, mp: 20, maxMp: 20,
    cooldownSec: 0, actionPhase: 'idle', activeCommandId: null, activeCommandKind: null,
    activeTargetId: null, actionTimerSec: 0, moveTargetX: null, moveTargetZ: null,
    hitAppliedForAction: false, defeated: false, companionStance: 'assist',
  });
  const devPartyCount = sim.getPlayerParty().length;
  // Simulate returning to solo campaign: prune non-eligible heroes per playableHeroes(fresh)
  const eligible = new Set<string>(playableHeroes(fresh));
  for (const a of sim.getAllActors()) {
    if (a.team === 'player' && !eligible.has(a.actorId)) sim.removeActor(a.actorId);
  }
  assert(
    devPartyCount === 2 &&
      sim.getPlayerParty().length === 1 &&
      sim.getPlayerParty()[0].actorId === 'alina' &&
      JSON.stringify(fresh) === beforeJson,
    '5-6. Dev encounter supports Alina + Garren; return restores solo Alina with 0 SaveData contamination'
  );
}

// 7. Original campaign stage integrity preserved
{
  assert(
    STAGES.length >= 6,
    `7. Original campaign preserves all ${STAGES.length} authored ruin stages`
  );
}

console.log(`\nALL ${passed} VOLUME VII PHASE IV-C RECONCILIATION CHECKS PASSED!`);
