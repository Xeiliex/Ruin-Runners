import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import {
  evaluateCover,
  evaluateLineOfSight,
  selectEnemyCoverPosition,
  type TacticalTargetInput,
} from './TacticalEnvironment';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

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

console.log(`\nALL ${passed} VOLUME VI PHASE IV VERIFICATION CHECKS PASSED!`);
