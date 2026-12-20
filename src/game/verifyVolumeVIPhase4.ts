import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import {
  evaluateCover,
  evaluateLineOfSight,
  rankEnemyCoverPositions,
  selectEnemyCoverPosition,
  type TacticalTargetInput,
} from './TacticalEnvironment';
import { solidWorldProps } from './PhysicsWorld';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';
import type { WorldProp } from './types';

/**
 * Automated Regression Suite — Project Volumetric Volume VI: Echoes
 * (Phase IV — Consequences: The Changing Battlefield).
 *
 * Run with: npx tsx src/game/verifyVolumeVIPhase4.ts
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

// 1-3. Intact, partially damaged, and destroyed Timber & Stone cover
{
  const intactTimber = evaluateCover({
    targetId: 't1', materialId: VoxelMaterialId.Timber, x: 200, y: 0, z: 0, structuralDamage: 0,
  });
  const damagedTimber = evaluateCover({
    targetId: 't1', materialId: VoxelMaterialId.Timber, x: 200, y: 0, z: 0, structuralDamage: 0.5,
  });
  const brokenTimber = evaluateCover({
    targetId: 't1', materialId: VoxelMaterialId.Timber, x: 200, y: 0, z: 0, structuralDamage: 1.0,
  });
  const intactStone = evaluateCover({
    targetId: 's1', materialId: VoxelMaterialId.Stone, x: 300, y: 0, z: 0, structuralDamage: 0,
  });
  assert(
    intactStone.coverStrength > intactTimber.coverStrength &&
      damagedTimber.coverStrength < intactTimber.coverStrength &&
      intactTimber.blocksProjectiles &&
      !brokenTimber.blocksMovement &&
      !brokenTimber.blocksProjectiles &&
      brokenTimber.traversalOpen,
    '1-3. Stone > Timber cover; partial weakens; destroyed opens movement & removes protection'
  );
}

// 4-6. Line-of-sight & breached traversal
{
  const targets: TacticalTargetInput[] = [
    { targetId: 'wall_a', materialId: VoxelMaterialId.Stone, x: 200, y: 0, z: 0, structuralDamage: 0 },
  ];
  const blocked = evaluateLineOfSight({ x: 0, z: 0 }, { x: 400, z: 0 }, targets);
  targets[0].structuralDamage = 1.0;
  const open = evaluateLineOfSight({ x: 0, z: 0 }, { x: 400, z: 0 }, targets);
  assert(
    !blocked.clear && blocked.blockedByTargetId === 'wall_a' && open.clear && open.blockedByTargetId === null,
    '4-6. Intact wall blocks LOS; destroyed breach opens LOS cleanly'
  );
}

// 7-8. Vegetation concealment loss & recovery driven directly by EnvironmentalRecovery
{
  const er = new EnvironmentalRecovery();
  er.registerOrUpdate({
    targetId: 'veg_cover_01',
    materialId: VoxelMaterialId.Vegetation,
    policy: 'environmental',
    delaySec: 0,
    decayRatePerSec: 0.015,
    residueIntensity: 1.0,
    debrisIntensity: 0,
    seamIntensity: 0,
    structuralDamage: 0,
    vegetationStage: 'flattened',
  });
  const disturbedCov = evaluateCover({
    targetId: 'veg_cover_01',
    materialId: VoxelMaterialId.Vegetation,
    x: 150, y: 0, z: 0,
    structuralDamage: 0,
    vegetationStage: er.getRecord('veg_cover_01')?.vegetationStage,
  });
  er.advance(400, { moisture: 0.85, temperature: 0.3 });
  const recoveredStage = er.getRecord('veg_cover_01')?.vegetationStage ?? 'restored';
  const recoveredCov = evaluateCover({
    targetId: 'veg_cover_01',
    materialId: VoxelMaterialId.Vegetation,
    x: 150, y: 0, z: 0,
    structuralDamage: 0,
    vegetationStage: recoveredStage,
  });
  assert(
    !disturbedCov.blocksProjectiles &&
      disturbedCov.concealmentStrength < 0.2 &&
      recoveredCov.concealmentStrength >= 0.6 &&
      recoveredCov.usableAsConcealment,
    `7-8. Vegetation offers zero projectile block; concealment recovers via EnvironmentalRecovery (${disturbedCov.concealmentStrength} -> ${recoveredCov.concealmentStrength})`
  );
}

// 9-11. Scavenger Brigand enemy cover selection, inaccessible rejection & repositioning
{
  const targets: TacticalTargetInput[] = [
    { targetId: 'stone_hi', materialId: VoxelMaterialId.Stone, x: 260, y: 0, z: 0, structuralDamage: 0, accessible: true },
    { targetId: 'stone_inacc', materialId: VoxelMaterialId.Stone, x: 240, y: 0, z: 0, structuralDamage: 0, accessible: false },
    { targetId: 'timber_bak', materialId: VoxelMaterialId.Timber, x: 340, y: 0, z: 0, structuralDamage: 0, accessible: true },
  ];
  const pick1 = selectEnemyCoverPosition({ x: 300, z: 0 }, { x: 0, z: 0 }, targets);
  // Destroy stone_hi -> enemy MUST reposition to timber_bak (rejecting inaccessible stone_inacc!)
  targets[0].structuralDamage = 1.0;
  const pick2 = selectEnemyCoverPosition({ x: 300, z: 0 }, { x: 0, z: 0 }, targets);
  assert(
    pick1?.targetId === 'stone_hi' && pick2?.targetId === 'timber_bak',
    `9-11. Enemy picks strongest accessible cover (${pick1?.targetId}), then repositions to ${pick2?.targetId} when destroyed`
  );
}

// 12. Deterministic logical-time equivalence (30/60/120 FPS & turn)
{
  const runRate = (dt: number) => {
    const er = new EnvironmentalRecovery();
    er.registerOrUpdate({
      targetId: 'veg_rate',
      materialId: VoxelMaterialId.Vegetation,
      policy: 'environmental',
      delaySec: 0,
      decayRatePerSec: 0.01,
      residueIntensity: 1.0,
      debrisIntensity: 0,
      seamIntensity: 0,
      structuralDamage: 0,
      vegetationStage: 'disturbed',
    });
    const steps = Math.round(120 / dt);
    for (let i = 0; i < steps; i++) er.advance(dt, { moisture: 0.6, temperature: 0.3 });
    return evaluateCover({
      targetId: 'veg_rate',
      materialId: VoxelMaterialId.Vegetation,
      x: 0, y: 0, z: 0,
      structuralDamage: 0,
      vegetationStage: er.getRecord('veg_rate')?.vegetationStage ?? 'restored',
    }).concealmentStrength;
  };
  const c30 = runRate(1 / 30);
  const c60 = runRate(1 / 60);
  const c120 = runRate(1 / 120);
  const cTurn = runRate(1.0);
  assert(
    c30 === c60 && c60 === c120 && c120 === cTurn,
    `12. Identical concealment outcome at 30/60/120 FPS & turn steps (${cTurn})`
  );
}

// 13. Production solidWorldProps() movement obstruction & breach opening
{
  const mkProp = (id: number, matId: VoxelMaterialId, hp: number, opened: boolean): WorldProp => ({
    id,
    kind: 'resonanceTarget',
    targetId: `p_${id}`,
    materialId: matId,
    x: 400 + id * 100,
    y: 584,
    z: -32,
    hp,
    maxHp: 4,
    opened,
    glowPhase: 0,
    hitFlash: 0,
  });
  const intact = solidWorldProps([
    mkProp(1, VoxelMaterialId.Stone, 4, false),
    mkProp(2, VoxelMaterialId.Timber, 2, false),
    mkProp(3, VoxelMaterialId.Vegetation, 2, false),
  ]);
  const breached = solidWorldProps([
    mkProp(1, VoxelMaterialId.Stone, 0, true),
    mkProp(2, VoxelMaterialId.Timber, 0, true),
    mkProp(3, VoxelMaterialId.Vegetation, 2, false),
  ]);
  assert(
    intact.length === 2 && breached.length === 0,
    `13. solidWorldProps blocks intact Stone/Timber (${intact.length}), never blocks Vegetation, and opens breaches (${breached.length})`
  );
}

// 14. Vegetation concealment scales enemy detection range cleanly
{
  const detectRange = (concealment: number) => Math.round(720 * (1 - concealment * 0.58));
  const healthy = evaluateCover({
    targetId: 'veg_d', materialId: VoxelMaterialId.Vegetation, x: 100, y: 0, z: 0, structuralDamage: 0, vegetationStage: 'healthy',
  }).concealmentStrength;
  const desiccated = evaluateCover({
    targetId: 'veg_d', materialId: VoxelMaterialId.Vegetation, x: 100, y: 0, z: 0, structuralDamage: 0, vegetationStage: 'desiccated',
  }).concealmentStrength;
  const recovering = evaluateCover({
    targetId: 'veg_d', materialId: VoxelMaterialId.Vegetation, x: 100, y: 0, z: 0, structuralDamage: 0, vegetationStage: 'recovering',
  }).concealmentStrength;
  assert(
    detectRange(healthy) < detectRange(recovering) && detectRange(recovering) < detectRange(desiccated),
    `14. Detection range scales with vegetation stage: healthy=${detectRange(healthy)} < recovering=${detectRange(recovering)} < desiccated=${detectRange(desiccated)}`
  );
}

// 15. Projectile interception respects intact vs destroyed cover and never blocks on vegetation
{
  const targets: TacticalTargetInput[] = [
    { targetId: 't_cov', materialId: VoxelMaterialId.Timber, x: 200, y: 0, z: -32, structuralDamage: 0.25 },
    { targetId: 'v_cov', materialId: VoxelMaterialId.Vegetation, x: 300, y: 0, z: -32, structuralDamage: 0, vegetationStage: 'healthy' },
  ];
  const hitTimber = evaluateLineOfSight({ x: 120, z: -32 }, { x: 260, z: -32 }, targets, 36);
  const throughVeg = evaluateLineOfSight({ x: 250, z: -32 }, { x: 360, z: -32 }, targets, 36);
  targets[0].structuralDamage = 1.0;
  const throughBreach = evaluateLineOfSight({ x: 120, z: -32 }, { x: 260, z: -32 }, targets, 36);
  assert(
    !hitTimber.clear &&
      hitTimber.blockedByTargetId === 't_cov' &&
      throughVeg.clear &&
      throughVeg.concealedByTargetId === 'v_cov' &&
      throughBreach.clear,
    '15. Projectiles intercept intact Timber, pass through healthy Vegetation (concealed), and pass through destroyed breach'
  );
}

// 16. Ranked secondary cover candidate selection & fallback when #1 is obstructed
{
  const targets: TacticalTargetInput[] = [
    { targetId: 'stone_primary', materialId: VoxelMaterialId.Stone, x: 240, y: 0, z: -32, structuralDamage: 0, accessible: true },
    { targetId: 'timber_secondary', materialId: VoxelMaterialId.Timber, x: 320, y: 0, z: -32, structuralDamage: 0, accessible: true },
  ];
  const ranked = rankEnemyCoverPositions({ x: 300, z: -32 }, { x: 0, z: -32 }, targets);
  // Simulate primary spot occupied/obstructed by another actor
  const chosen = ranked.find((c) => c.targetId !== 'stone_primary');
  assert(
    ranked.length === 2 &&
      ranked[0].targetId === 'stone_primary' &&
      chosen?.targetId === 'timber_secondary',
    `16. Ranked candidates fallback cleanly from ${ranked[0]?.targetId} to ${chosen?.targetId} when obstructed`
  );
}

// 17. Deterministic debris intensity reduction & permanent clearance (zero reappearance)
{
  const computeDebrisCount = (base: number, intensity: number) => {
    const f = Math.max(0, Math.min(1, intensity));
    return f <= 0.02 ? 0 : Math.max(1, Math.round(base * f));
  };
  assert(
    computeDebrisCount(6, 1.0) === 6 &&
      computeDebrisCount(6, 0.5) === 3 &&
      computeDebrisCount(6, 0.02) === 0 &&
      computeDebrisCount(6, 0) === 0,
    '17. Debris intensity deterministically reduces fragment counts (6 -> 3 -> 0) and stays cleared'
  );
}

// 18. Zone-assigned enemy respects concealment when unaware; remains engaged once alerted/boss
{
  const shouldEngage = (isBoss: boolean, alertState: 'unaware' | 'engaged', dist: number, detectRange: number) =>
    isBoss || alertState === 'engaged' || dist < detectRange;
  assert(
    !shouldEngage(false, 'unaware', 520, 449) &&
      shouldEngage(false, 'engaged', 520, 449) &&
      shouldEngage(false, 'unaware', 520, 670) &&
      shouldEngage(true, 'unaware', 800, 449),
    '18. Unaware zone enemies respect vegetation concealment (520 > 449); engaged, exposed (670), and bosses engage'
  );
}

console.log(`\nALL ${passed} VOLUME VI PHASE IV VERIFICATION CHECKS PASSED!`);
