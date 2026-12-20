import { PersistentWorldState, makePersistentKey } from './PersistentWorldState';
import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import {
  buildContinuitySummary,
  getStructuralCondition,
  hasEntranceBeenDiscovered,
  hasRegionRecovered,
  hasUniqueRewardBeenClaimed,
  isBarrierDestroyed,
  isCoverPositionUsable,
  isRouteAccessible,
} from './WorldFacts';
import { createInitialSave, importSaveJson, loadSave, loadSaveWithStatus, persistSaveWithStatus } from './save';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Project Volumetric Volume VI: Echoes
 * (Phase V — Continuity: The Persistent Campaign).
 *
 * Run with: npx tsx src/game/verifyVolumeVIPhase5.ts
 */

// In-memory mock localStorage for deterministic Node verification (never touches browser saves)
const memStore = new Map<string, string>();
let forceWriteFail = false;
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (forceWriteFail) throw new Error('QuotaExceededError');
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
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

// 1-2. Backup recovery on invalid JSON & honest write-failure status
{
  memStore.clear();
  const s1 = createInitialSave();
  s1.gold = 345;
  const w1 = persistSaveWithStatus(s1, 1);
  const s2 = { ...s1, gold: 999 };
  const w2 = persistSaveWithStatus(s2, 1);
  // Simulate corrupted primary JSON after backup was written
  for (const k of Array.from(memStore.keys())) {
    if (!k.endsWith('_backup')) memStore.set(k, '{CORRUPT');
  }
  const recovered = loadSave(1);
  forceWriteFail = true;
  const failedWrite = persistSaveWithStatus(s2, 1);
  forceWriteFail = false;
  assert(
    w1.ok && w2.ok && recovered !== null && recovered.gold === 345 && !failedWrite.ok && Boolean(failedWrite.error),
    `1-2. Save backup recovers from invalid JSON (gold=${recovered?.gold}) and failed writes report error honestly`
  );
}

// 3-5. Legacy placeholder slot migration, cross-slot rejection & slot isolation
{
  const legacyPw = new PersistentWorldState('default');
  legacyPw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'timber_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    structuralDamage: 1,
    severity: 'destroyed',
    collisionBlocked: false,
    rewardClaimed: true,
    logicalTimestampSec: 12,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const migrated = new PersistentWorldState('slot_1');
  const okMig = migrated.restore(legacyPw.serialize(), { expectedSlotId: 'slot_1' });

  const otherSlot = new PersistentWorldState('slot_2');
  otherSlot.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'stone_01',
    kind: 'masonry',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'intact',
    currentState: 'damaged',
    hp: 2,
    maxHp: 4,
    structuralDamage: 0.5,
    severity: 'moderate',
    collisionBlocked: true,
    logicalTimestampSec: 20,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const crossReject = migrated.restore(otherSlot.serialize(), { expectedSlotId: 'slot_1' });
  assert(
    okMig.status === 'ok' &&
      crossReject.status === 'rejected_slot_mismatch' &&
      isBarrierDestroyed(migrated, 'tollhouse', 'courtyard', 'timber_01') &&
      !isBarrierDestroyed(migrated, 'tollhouse', 'courtyard', 'stone_01'),
    '3-5. Legacy default slot migrates into slot_1; cross-slot mismatch rejects without corrupting slot_1'
  );
}

// 6-10. Full continuity journey + read-only WorldFacts + cover/recovery consistency
{
  const pw = new PersistentWorldState('slot_3');
  const er = new EnvironmentalRecovery();
  // Masonry partially damaged (0.5)
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'masonry_wall',
    kind: 'masonry',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'intact',
    currentState: 'damaged',
    hp: 2,
    maxHp: 4,
    structuralDamage: 0.5,
    severity: 'moderate',
    collisionBlocked: true,
    logicalTimestampSec: 5,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  // Timber barricade destroyed (1.0)
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'timber_gate',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    structuralDamage: 1,
    severity: 'destroyed',
    collisionBlocked: false,
    rewardClaimed: true,
    logicalTimestampSec: 8,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  // Secret chamber discovered
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'tollhouse_postern',
    kind: 'secret_entrance',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'sealed',
    currentState: 'discovered',
    unlocked: true,
    opened: true,
    discovered: true,
    rewardClaimed: true,
    logicalTimestampSec: 15,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  // Vegetation disturbed then recovered over logical time
  const vegKey = makePersistentKey('aressia', 'tollhouse', 'courtyard', 'bramble_01');
  er.registerOrUpdate({
    targetId: vegKey,
    materialId: VoxelMaterialId.Vegetation,
    policy: 'environmental',
    delaySec: 0,
    decayRatePerSec: 0.02,
    residueIntensity: 1,
    debrisIntensity: 0,
    seamIntensity: 0,
    structuralDamage: 0,
    vegetationStage: 'desiccated',
  });
  er.advance(600, { moisture: 0.85, temperature: 0.3 });

  // Simulate save -> restart -> reload via export/import JSON
  const save = createInitialSave();
  save.persistentWorld = pw.serialize();
  save.environmentalRecovery = er.serialize();
  const reloaded = importSaveJson(JSON.stringify(save), 'slot_3');
  const pw2 = new PersistentWorldState('slot_3');
  const er2 = new EnvironmentalRecovery();
  if (reloaded?.persistentWorld) pw2.restore(reloaded.persistentWorld, { expectedSlotId: 'slot_3' });
  if (reloaded?.environmentalRecovery) er2.restore(reloaded.environmentalRecovery);

  const masonryCond = getStructuralCondition(pw2, 'tollhouse', 'courtyard', 'masonry_wall');
  const summary = buildContinuitySummary(pw2, er2, 'slot_3');
  assert(
    hasEntranceBeenDiscovered(pw2, 'tollhouse', 'courtyard', 'tollhouse_postern') &&
      isBarrierDestroyed(pw2, 'tollhouse', 'courtyard', 'timber_gate') &&
      isRouteAccessible(pw2, 'tollhouse', 'courtyard', 'timber_gate') &&
      hasUniqueRewardBeenClaimed(pw2, 'tollhouse', 'courtyard', 'timber_gate') &&
      masonryCond.structuralDamage === 0.5 &&
      masonryCond.collisionBlocked &&
      isCoverPositionUsable(pw2, er2, 'tollhouse', 'courtyard', 'masonry_wall', VoxelMaterialId.Stone) &&
      !isCoverPositionUsable(pw2, er2, 'tollhouse', 'courtyard', 'timber_gate', VoxelMaterialId.Timber) &&
      hasRegionRecovered(er2, 'tollhouse', 'courtyard', 'bramble_01') &&
      summary.discoveredSecrets.length === 1 &&
      summary.destroyedBarriers.length === 1,
    `6-10. Full continuity journey + WorldFacts + cover restoration verified (${summary.serializedBytes}B)`
  );
}

// 11. Unsupported schema version & duplicate record safety
{
  const pw = new PersistentWorldState('slot_1');
  const badVer = pw.restore({ version: 99, slotId: 'slot_1', records: [] } as any, { expectedSlotId: 'slot_1' });
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'dup_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'damaged',
    hp: 3,
    maxHp: 4,
    structuralDamage: 0.25,
    severity: 'minor',
    collisionBlocked: true,
    logicalTimestampSec: 1,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'dup_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    structuralDamage: 1,
    severity: 'destroyed',
    collisionBlocked: false,
    logicalTimestampSec: 2,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  assert(
    badVer.status === 'rejected_version' && pw.serialize().records.length === 1,
    '11. Unsupported schema version rejected; duplicate entity writes collapse deterministically to 1 record'
  );
}

// 12. Long-term synthetic sparse storage scaling (0, 10, 100, 1000, 5000 entities)
{
  console.log('\n=== Synthetic Continuity Storage Scaling Benchmark ===');
  for (const count of [0, 10, 100, 1000, 5000]) {
    const pw = new PersistentWorldState('slot_1');
    for (let i = 0; i < count; i++) {
      pw.recordChange({
        worldId: 'aressia',
        stageId: `stage_${Math.floor(i / 50)}`,
        roomId: 'courtyard',
        targetId: `ent_${String(i).padStart(4, '0')}`,
        kind: i % 2 === 0 ? 'timber_barricade' : 'masonry',
        materialId: i % 2 === 0 ? VoxelMaterialId.Timber : VoxelMaterialId.Stone,
        authoredState: 'intact',
        currentState: 'damaged',
        hp: 2,
        maxHp: 4,
        structuralDamage: 0.5,
        severity: 'moderate',
        collisionBlocked: true,
        logicalTimestampSec: i,
        classification: 'persistent',
        recoveryPolicy: 'never',
      });
    }
    const t0 = performance.now();
    const ser = pw.serialize();
    const encoded = JSON.stringify(ser);
    const serMs = performance.now() - t0;

    const pwRestore = new PersistentWorldState('slot_1');
    const t1 = performance.now();
    const res = pwRestore.restore(JSON.parse(encoded), { expectedSlotId: 'slot_1' });
    const resMs = performance.now() - t1;
    console.log(
      `  entities=${String(count).padStart(4)} bytes=${String(encoded.length).padStart(7)} ser=${serMs.toFixed(3)}ms restore=${resMs.toFixed(3)}ms status=${res.status}`
    );
    assert(res.status === 'ok', `12. Scale ${count} restored cleanly`);
  }
}

// 13. Structurally invalid primary recovers from backup; unsupported version NEVER replaced by backup
{
  memStore.clear();
  const validSave = createInitialSave();
  validSave.gold = 512;
  persistSaveWithStatus(validSave, 2);

  // Corrupt primary with valid JSON that is structurally invalid (missing level/gold)
  const slot2Key = Array.from(memStore.keys()).find((k) => !k.endsWith('_backup'))!;
  persistSaveWithStatus({ ...validSave, gold: 600 }, 2);
  memStore.set(slot2Key, JSON.stringify({ bogus: true }));
  const recInvalid = loadSaveWithStatus(2);

  // Now put a newer unsupported schema version into primary — must NOT fall back to older backup!
  memStore.set(slot2Key, JSON.stringify({ ...validSave, schemaVersion: 99 }));
  const recFuture = loadSaveWithStatus(2);

  assert(
    recInvalid.status === 'recovered_from_backup' &&
      recInvalid.fromBackup &&
      recInvalid.data?.gold === 512 &&
      recFuture.status === 'unsupported_version' &&
      recFuture.data === null &&
      !recFuture.fromBackup,
    `13. Structurally invalid primary recovers (${recInvalid.status}); unsupported v99 never replaced by backup (${recFuture.status})`
  );
}

// 14. WorldFacts distinguishes unknown identities from intact authored targets & modified records
{
  const pw = new PersistentWorldState('slot_1');
  const authored = new Set(['intact_wall', 'broken_wall']);
  pw.recordChange({
    worldId: 'aressia',
    stageId: 'tollhouse',
    roomId: 'courtyard',
    targetId: 'broken_wall',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    structuralDamage: 1,
    severity: 'destroyed',
    collisionBlocked: false,
    logicalTimestampSec: 1,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const intactFact = getStructuralCondition(pw, 'tollhouse', 'courtyard', 'intact_wall', 'aressia', authored);
  const brokenFact = getStructuralCondition(pw, 'tollhouse', 'courtyard', 'broken_wall', 'aressia', authored);
  const unknownFact = getStructuralCondition(pw, 'tollhouse', 'courtyard', 'no_such_id', 'aressia', authored);
  assert(
    intactFact.provenance === 'authored_intact' &&
      intactFact.collisionBlocked &&
      brokenFact.provenance === 'modified' &&
      brokenFact.destroyed &&
      unknownFact.provenance === 'unknown' &&
      !unknownFact.collisionBlocked,
    '14. WorldFacts distinguishes authored_intact, modified, and unknown target identities cleanly'
  );
}

console.log(`\nALL ${passed} VOLUME VI PHASE V CONTINUITY CHECKS PASSED!`);
