import { playableHeroes, STAGES } from './data';
import { createInitialSave, normalizeSave, persistSaveWithStatus, loadSaveWithStatus } from './save';
import { PersistentWorldState } from './PersistentWorldState';
import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — 12-Stage Campaign Progression & Dev Encounter Isolation.
 * Run with: npx tsx src/game/verifyCampaignProgression.ts
 */

const memStore = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => memStore.set(k, v),
    removeItem: (k: string) => memStore.delete(k),
  },
  configurable: true,
});

let passed = 0;

function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error(`FAIL: ${label}`);
    process.exit(1);
  }
  passed++;
  console.log(`PASS: ${label}`);
}

// 1. Sequential 12-stage unlock progression & exact hero unlock milestones
{
  let save = createInitialSave();
  const unlocksByStage: Record<number, string[]> = {
    0: ['alina'],
    1: ['alina'],
    2: ['alina', 'sareth'],
    3: ['alina', 'sareth'],
    4: ['alina', 'sareth', 'garren'],
    5: ['alina', 'sareth', 'garren'],
    6: ['alina', 'sareth', 'garren', 'vespera'],
  };

  for (let i = 0; i < STAGES.length; i++) {
    const stage = STAGES[i];
    if (!save.clearedStages.includes(stage.id)) save.clearedStages.push(stage.id);
    save.unlockedStageIndex = Math.max(save.unlockedStageIndex, Math.min(STAGES.length - 1, i + 1));
    if (stage.isFinalApproach) save.completedFinale = true;

    const heroes = playableHeroes(save);
    if (save.unlockedStageIndex in unlocksByStage) {
      const expected = unlocksByStage[save.unlockedStageIndex];
      assert(
        expected.every((h) => heroes.includes(h as any)) && heroes.length === expected.length,
        `1.${i + 1} After ${stage.id} (unlockedIdx=${save.unlockedStageIndex}): eligible=[${heroes.join(', ')}]`
      );
    }
  }
  assert(
    save.clearedStages.length === 12 &&
      save.completedFinale &&
      STAGES[STAGES.length - 1].id === 'alderbrook-ridge',
    '2. All 12 stages cleared sequentially; finale unlocked on alderbrook-ridge'
  );
}

// 3. Dev encounter rollback leaves campaign SaveData, PersistentWorldState & EnvironmentalRecovery unchanged
{
  const campaignSave = createInitialSave();
  campaignSave.gold = 250;
  const pw = new PersistentWorldState('slot_1');
  const er = new EnvironmentalRecovery();
  const snapSave = JSON.stringify(campaignSave);
  const snapPw = pw.serialize();
  const snapEr = er.serialize();

  // Simulate dirty dev-encounter writes (victory / defeat / abandonment)
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'mossbound-tollhouse',
    roomId: 'courtyard',
    targetId: 'dev_barricade',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    structuralDamage: 1,
    severity: 'destroyed',
    collisionBlocked: false,
    logicalTimestampSec: 4,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  er.registerOrUpdate({
    targetId: 'aressia:mossbound-tollhouse:courtyard:dev_barricade',
    materialId: VoxelMaterialId.Timber,
    policy: 'gradual',
    delaySec: 0,
    decayRatePerSec: 0.01,
    residueIntensity: 1,
    debrisIntensity: 1,
    seamIntensity: 0,
    structuralDamage: 1,
  });

  // Rollback upon dev encounter exit
  pw.restore(snapPw, { expectedSlotId: 'slot_1' });
  er.restore(snapEr);
  const restored = normalizeSave(JSON.parse(snapSave), 'slot_1');
  assert(
    pw.serialize().records.length === 0 &&
      er.serialize().records.length === 0 &&
      restored !== null &&
      restored.gold === 250 &&
      !restored.completedFinale,
    '3. Dev encounter rollback restores campaign SaveData, PersistentWorldState, and EnvironmentalRecovery cleanly'
  );
}

// 4. Independent save slots stay isolated across saves/loads
{
  memStore.clear();
  const s1 = createInitialSave();
  s1.gold = 111;
  s1.clearedStages = ['mossbound-tollhouse'];
  const s2 = createInitialSave();
  s2.gold = 999;
  s2.clearedStages = ['mossbound-tollhouse', 'sunken-granary'];
  persistSaveWithStatus(s1, 1);
  persistSaveWithStatus(s2, 2);
  const l1 = loadSaveWithStatus(1).data;
  const l2 = loadSaveWithStatus(2).data;
  assert(
    l1?.gold === 111 &&
      l2?.gold === 999 &&
      l1.clearedStages.length === 1 &&
      l2.clearedStages.length === 2,
    '4. Independent campaign save slots (1 & 2) remain isolated'
  );
}

console.log(`\nALL ${passed} CAMPAIGN PROGRESSION & ISOLATION CHECKS PASSED!`);
