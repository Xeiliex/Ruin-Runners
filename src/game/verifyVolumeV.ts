import {
  AlchemyEconomy,
  MAX_PREPARATION_STACK,
  MAX_REAGENT_STACK,
} from './AlchemyEconomy';
import { EnvironmentalState } from './rendering/EnvironmentalState';
import {
  EXPERIMENTAL_AMPLIFY_DURATION_SEC,
  EXPERIMENTAL_CONDUCT_DURATION_SEC,
  EXPERIMENTAL_CRYSTAL_CAPACITY,
  EXPERIMENTAL_DESICCATE_DURATION_SEC,
  EXPERIMENTAL_INITIAL_BORROWED_RESONANCE,
  ResonanceSimulation,
  TOLLHOUSE_BRONZE_TARGET_ID,
  TOLLHOUSE_CRYSTAL_TARGET_ID,
  TOLLHOUSE_INVALID_TARGET_ID,
  TOLLHOUSE_IRON_TARGET_ID,
  TOLLHOUSE_STONE_TARGET_ID,
  TOLLHOUSE_TIMBER_TARGET_ID,
  TOLLHOUSE_VEGETATION_TARGET_ID,
} from './ResonanceSimulation';
import { getMaterialInteractionRule } from './rendering/voxel/MaterialRegistry';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Automated Regression Suite — Project Volumetric Volume V Phase III
 * (Alchemy & the Resource Economy — Full 22-Category Verification).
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

function seedAllSixMaterials(sim: ResonanceSimulation) {
  sim.seedTollhousePrototypeTargets();
  sim.registerTarget({
    targetId: TOLLHOUSE_BRONZE_TARGET_ID,
    label: 'Bronze Resonator Plate',
    materialId: VoxelMaterialId.Bronze,
    simX: 1120,
    simY: 0,
    simZ: -26,
    transmutable: true,
    hp: 99,
    maxHp: 99,
    state: 'intact',
    damageMultiplier: 1,
    conductTimer: 0,
    amplificationFactor: 1,
    lastSecondaryTargetId: null,
    transmutedAtSimTime: null,
    pulseTimer: 0,
  });
  sim.registerTarget({
    targetId: TOLLHOUSE_VEGETATION_TARGET_ID,
    label: 'Moss Bramble Cluster',
    materialId: VoxelMaterialId.Vegetation,
    simX: 1240,
    simY: 0,
    simZ: -20,
    transmutable: true,
    hp: 3,
    maxHp: 3,
    state: 'intact',
    damageMultiplier: 1,
    conductTimer: 0,
    lastSecondaryTargetId: null,
    transmutedAtSimTime: null,
    pulseTimer: 0,
  });
  sim.registerTarget({
    targetId: TOLLHOUSE_CRYSTAL_TARGET_ID,
    label: 'Aether Quartz Prism',
    materialId: VoxelMaterialId.Crystal,
    simX: 1360,
    simY: 0,
    simZ: -24,
    transmutable: true,
    hp: 99,
    maxHp: 99,
    state: 'intact',
    damageMultiplier: 1,
    conductTimer: 0,
    storedCharges: 0,
    lastSecondaryTargetId: null,
    transmutedAtSimTime: null,
    pulseTimer: 0,
  });
}

// 1. All 6 material processes implemented in MaterialRegistry
{
  const expected: Array<[VoxelMaterialId, string]> = [
    [VoxelMaterialId.Timber, 'embrittle'],
    [VoxelMaterialId.Stone, 'fracture'],
    [VoxelMaterialId.Iron, 'conduct'],
    [VoxelMaterialId.Bronze, 'amplify'],
    [VoxelMaterialId.Vegetation, 'desiccate'],
    [VoxelMaterialId.Crystal, 'store'],
  ];
  assert(
    expected.every(([m, p]) => {
      const r = getMaterialInteractionRule(m);
      return Boolean(r && r.implemented && r.process === p && r.baseResourceCost > 0);
    }),
    '1. All 6 material processes implemented with authoritative process-specific costs'
  );
}

// 2. Dry timber embrittlement (4 -> 2 hits)
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  sim.executeCommand({ commandId: 't_dry', targetId: TOLLHOUSE_TIMBER_TARGET_ID, issuedAtSimTime: 0 });
  let hits = 0;
  while (sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    hits++;
  }
  assert(hits === 2, `2. Dry timber breaks in ${hits} hits (vs 4 untreated)`);
}

// 3. Wet timber dampened modifier (4 -> 3 hits) & damaged stone fracture
{
  const env = new EnvironmentalState('rain');
  env.step(12);
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const wetRes = sim.executeCommand(
    { commandId: 't_wet', targetId: TOLLHOUSE_TIMBER_TARGET_ID, issuedAtSimTime: 0 },
    env
  );
  let wetHits = 0;
  while (sim.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state !== 'fractured') {
    sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
    wetHits++;
  }
  const simS = new ResonanceSimulation();
  simS.seedTollhousePrototypeTargets();
  const stoneIntact = simS.executeCommand({
    commandId: 's_intact',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    issuedAtSimTime: 0,
  });
  simS.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  simS.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  simS.applyStandardAttack(TOLLHOUSE_STONE_TARGET_ID, 1);
  const stoneDamaged = simS.executeCommand({
    commandId: 's_damaged',
    targetId: TOLLHOUSE_STONE_TARGET_ID,
    issuedAtSimTime: 0,
  });
  assert(
    wetRes.target?.damageMultiplier === 1.5 &&
      wetHits === 3 &&
      stoneIntact.status === 'rejected_resistant' &&
      stoneDamaged.status === 'applied',
    '3. Environmental modifiers verified (wet timber 1.5x/3 hits; intact stone resists, damaged fractures)'
  );
}

// 4. Iron conduction rejects cleanly when NO compatible recipient exists (0 cost!)
{
  const sim = new ResonanceSimulation();
  sim.registerTarget({
    targetId: 'lone_iron',
    label: 'Isolated Iron',
    materialId: VoxelMaterialId.Iron,
    simX: 500,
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
  const before = sim.getBorrowedResonance();
  const res = sim.executeCommand({ commandId: 'i_lone', targetId: 'lone_iron', issuedAtSimTime: 0 });
  assert(
    res.status === 'rejected_no_recipient' &&
      res.resourceSpent === 0 &&
      sim.getBorrowedResonance() === before,
    '4. Iron conduction with no valid recipient rejects cleanly at 0 cost'
  );
}

// 5. Iron conduction bounded single-hop to compatible target
{
  const sim = new ResonanceSimulation();
  sim.seedTollhousePrototypeTargets();
  const r = sim.executeCommand({ commandId: 'i_hop', targetId: TOLLHOUSE_IRON_TARGET_ID, issuedAtSimTime: 0 });
  assert(
    r.status === 'applied' &&
      r.secondaryEvent?.targetId === TOLLHOUSE_TIMBER_TARGET_ID &&
      sim.getTarget(TOLLHOUSE_STONE_TARGET_ID)?.state === 'intact' &&
      r.resourceSpent === 1,
    '5. Iron conducts bounded single-hop pulse strictly to 1 compatible target'
  );
}

// 6. Bronze bounded non-recursive amplification
{
  const sim = new ResonanceSimulation();
  seedAllSixMaterials(sim);
  const r1 = sim.executeCommand({ commandId: 'b_1', targetId: TOLLHOUSE_BRONZE_TARGET_ID, issuedAtSimTime: 0 });
  const r2 = sim.executeCommand({ commandId: 'b_2', targetId: TOLLHOUSE_BRONZE_TARGET_ID, issuedAtSimTime: 0 });
  sim.step(EXPERIMENTAL_AMPLIFY_DURATION_SEC + 0.1);
  assert(
    r1.status === 'applied' &&
      r1.target?.state === 'amplifying' &&
      r1.target?.amplificationFactor === 1.25 &&
      r2.status === 'rejected_already_transmuted' &&
      sim.getTarget(TOLLHOUSE_BRONZE_TARGET_ID)?.state === 'intact',
    '6. Bronze amplifies bounded 1.25x, rejects recursion, and expires cleanly'
  );
}

// 7. Vegetation desiccation (1.5x vulnerability + natural expiry recovery)
{
  const sim = new ResonanceSimulation();
  seedAllSixMaterials(sim);
  const r = sim.executeCommand({ commandId: 'v_1', targetId: TOLLHOUSE_VEGETATION_TARGET_ID, issuedAtSimTime: 0 });
  const hit = sim.applyStandardAttack(TOLLHOUSE_VEGETATION_TARGET_ID, 1);
  sim.step(EXPERIMENTAL_DESICCATE_DURATION_SEC + 0.1);
  assert(
    r.status === 'applied' &&
      r.target?.state === 'desiccated' &&
      hit?.damageApplied === 1.5 &&
      sim.getTarget(TOLLHOUSE_VEGETATION_TARGET_ID)?.state === 'intact',
    '7. Vegetation desiccates (1.5x vulnerability) and recovers naturally on expiration'
  );
}

// 8. Crystal capacity & strict resource conservation (0 duplication!)
{
  const sim = new ResonanceSimulation(3);
  seedAllSixMaterials(sim);
  const c1 = sim.executeCommand({ commandId: 'c_1', targetId: TOLLHOUSE_CRYSTAL_TARGET_ID, issuedAtSimTime: 0 });
  const c2 = sim.executeCommand({ commandId: 'c_2', targetId: TOLLHOUSE_CRYSTAL_TARGET_ID, issuedAtSimTime: 0 });
  const c3 = sim.executeCommand({ commandId: 'c_3', targetId: TOLLHOUSE_CRYSTAL_TARGET_ID, issuedAtSimTime: 0 });
  const beforeDischarge = sim.getBorrowedResonance();
  const stored = sim.getTarget(TOLLHOUSE_CRYSTAL_TARGET_ID)?.storedCharges ?? 0;
  const dis = sim.dischargeCrystal(TOLLHOUSE_CRYSTAL_TARGET_ID);
  assert(
    c1.status === 'applied' &&
      c2.status === 'applied' &&
      c3.status === 'rejected_already_transmuted' &&
      stored === EXPERIMENTAL_CRYSTAL_CAPACITY &&
      beforeDischarge === 1 &&
      dis.released === 2 &&
      dis.remainingResource === 3,
    '8. Crystal enforces capacity=2 and conserves Borrowed Resonance strictly (3->1+2->3)'
  );
}

// 9. Alchemy economy: salvage dedup, missing ingredients, cancellation, capacity, duplicate craft
{
  const econ = new AlchemyEconomy();
  const s1 = econ.recoverSalvage('pick_1', 'heartwood_resin', 1);
  const sDup = econ.recoverSalvage('pick_1', 'heartwood_resin', 1);
  const missing = econ.craftPreparation('craft_miss', 'fracturing_charge');
  econ.recoverSalvage('pick_2', 'cinder_ash', 1);
  const cancelled = econ.craftPreparation('craft_cancel', 'fracturing_charge', true);
  const resinAfterCancel = econ.getReagentCount('heartwood_resin');
  const crafted = econ.craftPreparation('craft_ok', 'fracturing_charge');
  const craftDup = econ.craftPreparation('craft_ok', 'fracturing_charge');
  assert(
    s1.status === 'recovered' &&
      sDup.status === 'rejected_duplicate' &&
      missing.status === 'rejected_missing_ingredients' &&
      cancelled.status === 'cancelled' &&
      resinAfterCancel === 1 &&
      crafted.status === 'crafted' &&
      craftDup.status === 'rejected_duplicate' &&
      econ.getReagentCount('heartwood_resin') === 0 &&
      econ.getReagentCount('cinder_ash') === 0 &&
      econ.getPreparationCount('fracturing_charge') === 1,
    '9. Alchemy economy enforces salvage dedup, missing ingredients, cancel=0 cost, and atomic crafting'
  );
}

// 10. Alchemy capacity limits strictly enforced
{
  const econ = new AlchemyEconomy();
  for (let i = 0; i < MAX_REAGENT_STACK; i++) {
    econ.recoverSalvage(`r_${i}`, 'copper_filings', 1);
  }
  const overReagent = econ.recoverSalvage('r_over', 'copper_filings', 1);
  for (let i = 0; i < MAX_PREPARATION_STACK; i++) {
    econ.recoverSalvage(`h_${i}`, 'heartwood_resin', 1);
    econ.craftPreparation(`co_${i}`, 'conductive_oil');
  }
  econ.recoverSalvage('h_extra', 'heartwood_resin', 1);
  const overPrep = econ.craftPreparation('co_over', 'conductive_oil');
  assert(
    overReagent.status === 'rejected_capacity_full' &&
      econ.getReagentCount('copper_filings') === 3 &&
      overPrep.status === 'rejected_capacity_full' &&
      econ.getPreparationCount('conductive_oil') === MAX_PREPARATION_STACK,
    '10. Reagent and preparation capacity caps strictly enforced'
  );
}

// 11. Invalid target, insufficient resonance, pause/queue, snapshot, and 30/60/120/turn equivalence
{
  const sim = new ResonanceSimulation(EXPERIMENTAL_INITIAL_BORROWED_RESONANCE);
  seedAllSixMaterials(sim);
  const inv = sim.executeCommand({ commandId: 'inv', targetId: TOLLHOUSE_INVALID_TARGET_ID, issuedAtSimTime: 0 });
  sim.setPaused(true);
  const pCmd = sim.executeCommand({ commandId: 'pc', targetId: TOLLHOUSE_TIMBER_TARGET_ID, issuedAtSimTime: 0 });
  const pAtk = sim.applyStandardAttack(TOLLHOUSE_TIMBER_TARGET_ID, 1);
  const pInsp = sim.inspectTarget(TOLLHOUSE_IRON_TARGET_ID);
  sim.queueCommand({ commandId: 'q_ok', targetId: TOLLHOUSE_TIMBER_TARGET_ID, issuedAtSimTime: 0 });
  sim.queueCommand({ commandId: 'q_stale', targetId: 'gone_id', issuedAtSimTime: 0 });
  sim.setPaused(false);
  const flushed = sim.flushQueuedCommands();

  const snap = JSON.parse(JSON.stringify(sim.serialize()));
  const restored = new ResonanceSimulation();
  restored.restore(snap);

  const runRate = (dt: number) => {
    const s = new ResonanceSimulation();
    s.seedTollhousePrototypeTargets();
    s.executeCommand({ commandId: 'rt', targetId: TOLLHOUSE_IRON_TARGET_ID, issuedAtSimTime: 0 });
    const n = Math.round(5 / dt);
    for (let i = 0; i < n; i++) s.step(dt);
    return s.getTarget(TOLLHOUSE_IRON_TARGET_ID)!.conductTimer;
  };
  const t30 = runRate(1 / 30);
  const t60 = runRate(1 / 60);
  const t120 = runRate(1 / 120);
  const tTurn = runRate(1.0);

  assert(
    inv.status === 'rejected_invalid' &&
      pCmd.status === 'rejected_paused' &&
      pAtk === null &&
      pInsp?.eligibility === 'eligible' &&
      flushed[0].status === 'applied' &&
      flushed[1].status === 'rejected_unknown_target' &&
      restored.getTarget(TOLLHOUSE_TIMBER_TARGET_ID)?.state === 'brittle' &&
      approx(t30, t60, 1e-3) &&
      approx(t60, t120, 1e-3) &&
      approx(t120, tTurn, 1e-3) &&
      approx(tTurn, EXPERIMENTAL_CONDUCT_DURATION_SEC - 5, 1e-3),
    '11. Pause/queue/snapshot/invalid/rate-equivalence (30/60/120 FPS & turn) all verified'
  );
}

console.log(`\nALL ${passed} VOLUME V PHASE III VERIFICATION CHECKS PASSED!`);
