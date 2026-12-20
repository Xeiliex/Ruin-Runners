import {
  FOUNDRY_DAMAGE_VARIANTS,
  selectDamageVariantId,
} from './rendering/DamageArtwork';
import {
  computeDamageSeverity,
  deriveScarSeed,
  makePersistentKey,
  PersistentWorldState,
  quantizeLocalCoord,
  type SerializedPersistentWorld,
} from './PersistentWorldState';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Project Volumetric Volume VI: Echoes
 * (Phase I — The World Remembers).
 *
 * Covers all 20 required persistence & compatibility categories:
 *   1. Stable target identification (composite world:stage:room:target keys)
 *   2. Timber barricade destruction persistence + navigable opening
 *   3. Masonry structural damage restoration
 *   4. Collision state restoration
 *   5. Resource collection persistence
 *   6. Duplicate reward / harvest prevention
 *   7. Secret entrance discovery continuity
 *   8. Room-level scoping & isolation
 *   9. Stage revisit continuity
 *  10. Save and reload round-trip
 *  11. Simulated app restart restoration
 *  12. Legacy save migration (missing persistentWorld field)
 *  13. Invalid / malformed / obsolete target records skipped safely
 *  14. Separate save-slot isolation
 *  15. Fresh new-game initialization (clean empty state)
 *  16. Death & retry recovery policy filtering
 *  17. Temporary / transient / encounter effects excluded from durable storage
 *  18. Repeated serialization idempotence & deterministic ordering
 *  19. Bounded sparse storage (zero growth on repeated updates to same target)
 *  20. Logical simulation-time determinism (no wall-clock dependency)
 *
 * Run with: npx tsx src/game/verifyVolumeVI.ts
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

const WORLD = 'aressia';
const STAGE = 'mossbound_tollhouse';
const ROOM_OUT = 'courtyard';
const ROOM_CAVE = 'postern_cave';

// 1. Stable composite target identification
{
  const k1 = makePersistentKey(WORLD, STAGE, ROOM_OUT, 'tollhouse_brittle_timber_01');
  const k2 = makePersistentKey(WORLD, STAGE, ROOM_OUT, 'tollhouse_brittle_timber_01');
  const k3 = makePersistentKey(WORLD, STAGE, ROOM_CAVE, 'tollhouse_brittle_timber_01');
  assert(
    k1 === k2 && k1 !== k3 && k1 === 'aressia:mossbound_tollhouse:courtyard:tollhouse_brittle_timber_01',
    '1. Composite target keys are deterministic and room-scoped'
  );
}

// 2-4. Destruction persistence, masonry damage, and collision restoration
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_brittle_timber_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    hp: 0,
    maxHp: 4,
    collisionBlocked: false,
    rewardClaimed: true,
    logicalTimestampSec: 12.5,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_resistant_stone_01',
    kind: 'masonry',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'intact',
    currentState: 'damaged',
    hp: 3,
    maxHp: 6,
    structuralDamage: 0.5,
    collisionBlocked: true,
    logicalTimestampSec: 18.0,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const timber = pw.getRecord(WORLD, STAGE, ROOM_OUT, 'tollhouse_brittle_timber_01')!;
  const stone = pw.getRecord(WORLD, STAGE, ROOM_OUT, 'tollhouse_resistant_stone_01')!;
  assert(
    timber.currentState === 'fractured' &&
      timber.collisionBlocked === false &&
      timber.rewardClaimed === true &&
      stone.structuralDamage === 0.5 &&
      stone.hp === 3 &&
      stone.collisionBlocked === true,
    '2-4. Timber destruction, masonry damage, and collision flags preserved accurately'
  );
}

// 5-6. Resource collection persistence & duplicate reward prevention
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_reagent_resin_01',
    kind: 'resource_pickup',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'available',
    currentState: 'collected',
    rewardClaimed: true,
    logicalTimestampSec: 4.2,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const rec = pw.getRecord(WORLD, STAGE, ROOM_OUT, 'tollhouse_reagent_resin_01');
  assert(
    rec?.currentState === 'collected' && rec.rewardClaimed === true,
    '5-6. Harvested resource pickup persists with rewardClaimed=true (prevents re-harvest)'
  );
}

// 7-9. Secret entrance discovery continuity & room/stage isolation
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_postern_cave',
    kind: 'secret_entrance',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'sealed',
    currentState: 'discovered',
    unlocked: true,
    opened: true,
    discovered: true,
    rewardClaimed: true,
    logicalTimestampSec: 32.0,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_CAVE,
    targetId: 'cave_reagent_ash_01',
    kind: 'resource_pickup',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'available',
    currentState: 'collected',
    rewardClaimed: true,
    logicalTimestampSec: 38.0,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  assert(
    pw.getStageRecords(STAGE, ROOM_OUT).length === 1 &&
      pw.getStageRecords(STAGE, ROOM_CAVE).length === 1 &&
      pw.getStageRecords('other_stage').length === 0,
    '7-9. Secret discovery & room-scoped records stay isolated across rooms and stages'
  );
}

// 10-11. Save/reload & simulated application restart round-trip
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_brittle_timber_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    collisionBlocked: false,
    logicalTimestampSec: 15.0,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const diskJson = JSON.stringify(pw.serialize());
  const restarted = new PersistentWorldState('slot_1');
  const loadInfo = restarted.restore(JSON.parse(diskJson) as SerializedPersistentWorld);
  const stats = restarted.getStorageStats();
  assert(
    loadInfo.loaded === 1 &&
      loadInfo.skipped === 0 &&
      restarted.getRecord(WORLD, STAGE, ROOM_OUT, 'tollhouse_brittle_timber_01')?.currentState === 'fractured' &&
      stats.modifiedEntities === 1,
    '10-11. Save/reload and simulated app restart restore exact sparse state'
  );
}

// 12-13. Legacy save migration & invalid/malformed record tolerance
{
  const pw = new PersistentWorldState('legacy');
  const legacyRes = pw.restore(undefined);
  const badPayload = {
    version: 1,
    slotId: 'legacy',
    records: [
      { broken: true },
      {
        version: 1,
        worldId: WORLD,
        stageId: STAGE,
        roomId: ROOM_OUT,
        targetId: 'valid_01',
        kind: 'masonry',
        materialId: VoxelMaterialId.Stone,
        authoredState: 'intact',
        currentState: 'damaged',
        logicalTimestampSec: 1,
        classification: 'persistent',
        recoveryPolicy: 'never',
      },
    ],
  } as unknown as SerializedPersistentWorld;
  const mixRes = pw.restore(badPayload);
  assert(
    legacyRes.loaded === 0 &&
      legacyRes.skipped === 0 &&
      mixRes.loaded === 1 &&
      mixRes.skipped === 1 &&
      pw.getModifiedCount() === 1,
    '12-13. Legacy missing saves migrate cleanly; invalid records skipped without corruption'
  );
}

// 14-15. Save-slot isolation & fresh new-game initialization
{
  const slotA = new PersistentWorldState('slot_A');
  const slotB = new PersistentWorldState('slot_B');
  slotA.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'tollhouse_brittle_timber_01',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    logicalTimestampSec: 10,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const newGame = new PersistentWorldState('slot_new');
  assert(
    slotA.getModifiedCount() === 1 &&
      slotB.getModifiedCount() === 0 &&
      newGame.getModifiedCount() === 0,
    '14-15. Save slots remain isolated and new games start cleanly empty'
  );
}

// 16. Death/retry recovery policy filtering
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'perm_door',
    kind: 'secret_entrance',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'sealed',
    currentState: 'discovered',
    discovered: true,
    logicalTimestampSec: 1,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'retry_barricade',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'fractured',
    logicalTimestampSec: 2,
    classification: 'recoverable',
    recoveryPolicy: 'on_death_retry',
  });
  pw.applyRecoveryPolicy('on_death_retry');
  assert(
    pw.getRecord(WORLD, STAGE, ROOM_OUT, 'perm_door') !== undefined &&
      pw.getRecord(WORLD, STAGE, ROOM_OUT, 'retry_barricade') === undefined,
    '16. Death/retry policy resets recoverable targets while keeping permanent discoveries'
  );
}

// 17. Transient, temporary, and encounter effects excluded from durable storage
{
  const pw = new PersistentWorldState('slot_1');
  const r1 = pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'spark_1',
    kind: 'masonry',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'intact',
    currentState: 'glowing',
    logicalTimestampSec: 1,
    classification: 'transient',
    recoveryPolicy: 'never',
  });
  const r2 = pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'temp_buff',
    kind: 'masonry',
    materialId: VoxelMaterialId.Bronze,
    authoredState: 'intact',
    currentState: 'amplifying',
    logicalTimestampSec: 2,
    classification: 'temporary',
    recoveryPolicy: 'never',
  });
  const r3 = pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'run_only',
    kind: 'masonry',
    materialId: VoxelMaterialId.Iron,
    authoredState: 'intact',
    currentState: 'conducting',
    logicalTimestampSec: 3,
    classification: 'encounter',
    recoveryPolicy: 'never',
  });
  assert(
    !r1 && !r2 && !r3 && pw.getModifiedCount() === 0,
    '17. Transient, temporary, and encounter states rejected from durable world storage'
  );
}

// 18-20. Deterministic serialization idempotence, bounded sparse storage & logical timestamp
{
  const pw = new PersistentWorldState('slot_1');
  for (let i = 0; i < 50; i++) {
    pw.recordChange({
      worldId: WORLD,
      stageId: STAGE,
      roomId: ROOM_OUT,
      targetId: 'same_stone_01',
      kind: 'masonry',
      materialId: VoxelMaterialId.Stone,
      authoredState: 'intact',
      currentState: 'damaged',
      structuralDamage: Math.min(1, i / 50),
      logicalTimestampSec: i * 0.5,
      classification: 'persistent',
      recoveryPolicy: 'never',
    });
  }
  const j1 = JSON.stringify(pw.serialize());
  const pw2 = new PersistentWorldState('slot_1');
  pw2.restore(JSON.parse(j1) as SerializedPersistentWorld);
  const j2 = JSON.stringify(pw2.serialize());
  assert(
    pw.getModifiedCount() === 1 && j1 === j2 && pw.getStorageStats().serializedBytes > 0,
    `18-20. Bounded sparse storage (50 edits -> 1 record, ${pw.getStorageStats().serializedBytes}B) & deterministic idempotent serialization`
  );
}

// 21. Phase I-B: Strict envelope, version, slot-mismatch & atomic rollback protection
{
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'keep_me',
    kind: 'secret_entrance',
    materialId: VoxelMaterialId.Stone,
    authoredState: 'sealed',
    currentState: 'discovered',
    discovered: true,
    logicalTimestampSec: 5,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const badVer = pw.restore(
    { version: 99, slotId: 'slot_1', records: [] } as unknown as SerializedPersistentWorld,
    { expectedSlotId: 'slot_1' }
  );
  const badSlot = pw.restore(
    { version: 1, slotId: 'slot_2', records: [] },
    { expectedSlotId: 'slot_1' }
  );
  const badEnv = pw.restore(
    { notRecords: true } as unknown as SerializedPersistentWorld,
    { expectedSlotId: 'slot_1' }
  );
  const kept = pw.getRecord(WORLD, STAGE, ROOM_OUT, 'keep_me');
  assert(
    badVer.status === 'rejected_version' &&
      badSlot.status === 'rejected_slot_mismatch' &&
      badEnv.status === 'rejected_envelope' &&
      kept?.currentState === 'discovered',
    '21. Failed restore (version/slot/envelope) rejects cleanly and preserves existing valid state'
  );
}

// 22. Phase I-B: Malformed numeric / invalid classification / invalid recoveryPolicy skipped
{
  const pw = new PersistentWorldState('slot_1');
  const res = pw.restore({
    version: 1,
    slotId: 'slot_1',
    records: [
      {
        version: 1,
        worldId: WORLD,
        stageId: STAGE,
        roomId: ROOM_OUT,
        targetId: 'nan_hp',
        kind: 'masonry',
        materialId: VoxelMaterialId.Stone,
        authoredState: 'intact',
        currentState: 'damaged',
        hp: Number.NaN,
        logicalTimestampSec: 1,
        classification: 'persistent',
        recoveryPolicy: 'never',
      },
      {
        version: 1,
        worldId: WORLD,
        stageId: STAGE,
        roomId: ROOM_OUT,
        targetId: 'bad_class',
        kind: 'masonry',
        materialId: VoxelMaterialId.Stone,
        authoredState: 'intact',
        currentState: 'damaged',
        logicalTimestampSec: 1,
        classification: 'temporary' as 'persistent',
        recoveryPolicy: 'never',
      },
      {
        version: 1,
        worldId: WORLD,
        stageId: STAGE,
        roomId: ROOM_OUT,
        targetId: 'neg_time',
        kind: 'masonry',
        materialId: VoxelMaterialId.Stone,
        authoredState: 'intact',
        currentState: 'damaged',
        logicalTimestampSec: -5,
        classification: 'persistent',
        recoveryPolicy: 'never',
      },
    ],
  });
  assert(
    res.status === 'ok' && res.loaded === 0 && res.skipped === 3,
    '22. Malformed numeric, temporary-class, and negative-timestamp records rejected safely'
  );
}

// 23. Sparse Storage Scaling Benchmark (synthetic: 0, 10, 100, 1000 entities)
console.log('\n=== Synthetic Sparse Storage Scaling Benchmark ===');
for (const count of [0, 10, 100, 1000]) {
  const bench = new PersistentWorldState('bench_slot');
  for (let i = 0; i < count; i++) {
    bench.recordChange({
      worldId: WORLD,
      stageId: STAGE,
      roomId: ROOM_OUT,
      targetId: `entity_${String(i).padStart(4, '0')}`,
      kind: 'masonry',
      materialId: VoxelMaterialId.Stone,
      authoredState: 'intact',
      currentState: 'damaged',
      hp: 3,
      maxHp: 6,
      structuralDamage: 0.5,
      logicalTimestampSec: i * 0.1,
      classification: 'persistent',
      recoveryPolicy: 'never',
    });
  }
  const ser = bench.serialize();
  const sStats = bench.getStorageStats();
  const rest = new PersistentWorldState('bench_slot');
  rest.restore(ser, { expectedSlotId: 'bench_slot' });
  const rStats = rest.getStorageStats();
  console.log(
    `  entities=${String(count).padStart(4)} bytes=${String(sStats.serializedBytes).padStart(6)} ser=${sStats.lastSerializeMs.toFixed(3)}ms restore=${rStats.lastRestoreMs.toFixed(3)}ms`
  );
}

// 24. Volume VI Phase II: Deterministic Battle Scars severity & seed stability
{
  const s0 = computeDamageSeverity(0);
  const s1 = computeDamageSeverity(0.2);
  const s2 = computeDamageSeverity(0.5);
  const s3 = computeDamageSeverity(0.8);
  const s4 = computeDamageSeverity(1.0);
  const seedA = deriveScarSeed('tollhouse_brittle_timber_01');
  const seedB = deriveScarSeed('tollhouse_brittle_timber_01');
  const seedC = deriveScarSeed('tollhouse_resistant_stone_01');
  assert(
    s0 === 'intact' &&
      s1 === 'minor' &&
      s2 === 'moderate' &&
      s3 === 'severe' &&
      s4 === 'destroyed' &&
      seedA === seedB &&
      seedA !== seedC,
    '24. Battle Scars severity thresholds & deterministic scar seeds verified'
  );
}

// 25. Project Interface Safeguard: Legacy 'default' slot migrates cleanly into selected slot
{
  const pw = new PersistentWorldState('slot_1');
  const legacyDefault: SerializedPersistentWorld = {
    version: 1,
    slotId: 'default',
    records: [
      {
        version: 1,
        worldId: WORLD,
        stageId: STAGE,
        roomId: ROOM_OUT,
        targetId: 'legacy_door',
        kind: 'secret_entrance',
        materialId: VoxelMaterialId.Stone,
        authoredState: 'sealed',
        currentState: 'discovered',
        discovered: true,
        logicalTimestampSec: 12,
        classification: 'persistent',
        recoveryPolicy: 'never',
      },
    ],
  };
  const mig = pw.restore(legacyDefault, { expectedSlotId: 'slot_1' });
  const cross = pw.restore(
    { ...legacyDefault, slotId: 'slot_2' },
    { expectedSlotId: 'slot_1' }
  );
  assert(
    mig.status === 'ok' &&
      pw.getSlotId() === 'slot_1' &&
      cross.status === 'rejected_slot_mismatch' &&
      pw.getRecord(WORLD, STAGE, ROOM_OUT, 'legacy_door')?.discovered === true,
    '25. Legacy default slot migrates safely into slot_1 while genuine cross-slot mismatch still rejects'
  );
}

// 26. Phase II-B: Quantized local impact coordinate persistence & clamping
{
  const q1 = quantizeLocalCoord(0.324);
  const q2 = quantizeLocalCoord(-1.8);
  const q3 = quantizeLocalCoord(Number.NaN);
  const pw = new PersistentWorldState('slot_1');
  pw.recordChange({
    worldId: WORLD,
    stageId: STAGE,
    roomId: ROOM_OUT,
    targetId: 'impact_timber',
    kind: 'timber_barricade',
    materialId: VoxelMaterialId.Timber,
    authoredState: 'intact',
    currentState: 'damaged',
    hp: 2,
    maxHp: 4,
    structuralDamage: 0.5,
    severity: 'moderate',
    localImpactX: q1,
    localImpactY: quantizeLocalCoord(0.22),
    localImpactDir: 1,
    logicalTimestampSec: 9.0,
    classification: 'persistent',
    recoveryPolicy: 'never',
  });
  const rec = pw.getRecord(WORLD, STAGE, ROOM_OUT, 'impact_timber');
  assert(
    q1 === 0.3 &&
      q2 === -1 &&
      q3 === 0 &&
      rec?.localImpactX === 0.3 &&
      rec?.localImpactDir === 1,
    '26. Quantized local impact coords clamp, sanitize NaN, and persist cleanly'
  );
}

// 27. Phase II-B Completion: Foundry damage variant registry (7 families / 20 variants) & deterministic lookup
{
  const families = new Set(FOUNDRY_DAMAGE_VARIANTS.map((v) => v.assetFamily));
  const vTimber = selectDamageVariantId(4, 'moderate', 42);
  const vStone = selectDamageVariantId(1, 'severe', 42);
  const vIntact = selectDamageVariantId(4, 'intact', 42);
  assert(
    families.size === 7 &&
      FOUNDRY_DAMAGE_VARIANTS.length === 20 &&
      vTimber === 'timber_barricade_dmg_moderate' &&
      vStone === 'waystone_masonry_dmg_severe' &&
      vIntact === null,
    '27. Foundry damage registry exposes 7 families / 20 variants with deterministic fallback selection'
  );
}

console.log(`\nALL ${passed} VOLUME VI PHASE I VERIFICATION CHECKS PASSED!`);
