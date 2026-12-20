import { makePersistentKey, type DamageSeverity, type PersistentWorldState } from './PersistentWorldState';
import type { EnvironmentalRecovery } from './EnvironmentalRecovery';
import { evaluateCover } from './TacticalEnvironment';
import type { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Project Volumetric — Volume VI: Echoes (Phase V — Continuity)
 *
 * Read-only world-facts query interface for future Chronicle / dialogue / quest
 * integration. Derives every fact directly from authoritative `PersistentWorldState`,
 * `EnvironmentalRecovery`, and `TacticalEnvironment` — ZERO duplicate campaign flags.
 */

export interface StructuralConditionFact {
  targetId: string;
  provenance: 'unknown' | 'authored_intact' | 'modified';
  materialId: VoxelMaterialId | null;
  structuralDamage: number; // 0..1
  severity: DamageSeverity;
  destroyed: boolean;
  collisionBlocked: boolean;
  routeAccessible: boolean;
}

export interface ContinuitySummary {
  saveSlotId: string;
  persistentSchemaVersion: number;
  recoverySchemaVersion: number;
  persistentRecordCount: number;
  activeRecoveryCount: number;
  totalRecoveryCount: number;
  recoveryLogicalTimeSec: number;
  discoveredSecrets: string[];
  destroyedBarriers: string[];
  modifiedStages: string[];
  serializedBytes: number;
}

export function hasEntranceBeenDiscovered(
  world: PersistentWorldState,
  stageId: string,
  roomId: string,
  doorId: string,
  worldId = 'aressia'
): boolean {
  const rec = world.getRecord(worldId, stageId, roomId, doorId);
  return Boolean(rec && rec.kind === 'secret_entrance' && rec.discovered);
}

export function isBarrierDestroyed(
  world: PersistentWorldState,
  stageId: string,
  roomId: string,
  targetId: string,
  worldId = 'aressia'
): boolean {
  const rec = world.getRecord(worldId, stageId, roomId, targetId);
  if (!rec) return false;
  return rec.currentState === 'fractured' || rec.severity === 'destroyed' || (rec.structuralDamage ?? 0) >= 1;
}

export function isRouteAccessible(
  world: PersistentWorldState,
  stageId: string,
  roomId: string,
  targetId: string,
  worldId = 'aressia'
): boolean {
  const rec = world.getRecord(worldId, stageId, roomId, targetId);
  if (!rec) return false;
  if (rec.kind === 'secret_entrance') return Boolean(rec.opened || rec.unlocked);
  return isBarrierDestroyed(world, stageId, roomId, targetId, worldId) || rec.collisionBlocked === false;
}

export function hasUniqueRewardBeenClaimed(
  world: PersistentWorldState,
  stageId: string,
  roomId: string,
  targetId: string,
  worldId = 'aressia'
): boolean {
  const rec = world.getRecord(worldId, stageId, roomId, targetId);
  return Boolean(rec?.rewardClaimed);
}

export function getStructuralCondition(
  world: PersistentWorldState,
  stageId: string,
  roomId: string,
  targetId: string,
  worldId = 'aressia',
  authoredTargetIds?: ReadonlySet<string>
): StructuralConditionFact {
  const rec = world.getRecord(worldId, stageId, roomId, targetId);
  if (!rec) {
    const isKnownAuthored = authoredTargetIds ? authoredTargetIds.has(targetId) : false;
    return {
      targetId,
      provenance: isKnownAuthored ? 'authored_intact' : 'unknown',
      materialId: null,
      structuralDamage: 0,
      severity: 'intact',
      destroyed: false,
      collisionBlocked: isKnownAuthored,
      routeAccessible: false,
    };
  }
  const dmg = Math.max(0, Math.min(1, rec.structuralDamage ?? (rec.currentState === 'fractured' ? 1 : 0)));
  const destroyed = dmg >= 1 || rec.currentState === 'fractured' || rec.severity === 'destroyed';
  return {
    targetId,
    provenance: 'modified',
    materialId: (rec.materialId as VoxelMaterialId) ?? null,
    structuralDamage: +dmg.toFixed(3),
    severity: rec.severity ?? (destroyed ? 'destroyed' : 'intact'),
    destroyed,
    collisionBlocked: !destroyed && rec.collisionBlocked !== false,
    routeAccessible: destroyed || rec.collisionBlocked === false,
  };
}

export function hasRegionRecovered(
  recovery: EnvironmentalRecovery,
  stageId: string,
  roomId: string,
  targetId: string,
  worldId = 'aressia'
): boolean {
  const rec = recovery.getRecord(makePersistentKey(worldId, stageId, roomId, targetId));
  if (!rec) return true; // Pruned once fully recovered
  return rec.residueIntensity <= 0.02 && rec.debrisIntensity <= 0.02 && rec.seamIntensity <= 0.02;
}

export function isCoverPositionUsable(
  world: PersistentWorldState,
  recovery: EnvironmentalRecovery,
  stageId: string,
  roomId: string,
  targetId: string,
  materialId: VoxelMaterialId,
  worldId = 'aressia'
): boolean {
  const key = makePersistentKey(worldId, stageId, roomId, targetId);
  const pRec = world.getRecord(worldId, stageId, roomId, targetId);
  const rRec = recovery.getRecord(key);
  const dmg = pRec?.structuralDamage ?? (pRec?.currentState === 'fractured' ? 1 : 0);
  return evaluateCover({
    targetId,
    materialId,
    x: 0,
    y: 0,
    z: 0,
    structuralDamage: dmg,
    vegetationStage: rRec?.vegetationStage,
    accessible: true,
  }).usableAsCover;
}

export function buildContinuitySummary(
  world: PersistentWorldState,
  recovery: EnvironmentalRecovery,
  saveSlotId: string
): ContinuitySummary {
  const pSer = world.serialize();
  const rSer = recovery.serialize();
  const discoveredSecrets: string[] = [];
  const destroyedBarriers: string[] = [];
  const stages = new Set<string>();

  for (const rec of pSer.records) {
    stages.add(rec.stageId);
    if (rec.kind === 'secret_entrance' && rec.discovered) {
      discoveredSecrets.push(`${rec.stageId}:${rec.targetId}`);
    }
    if (
      (rec.kind === 'timber_barricade' || rec.kind === 'masonry') &&
      (rec.currentState === 'fractured' || rec.severity === 'destroyed' || (rec.structuralDamage ?? 0) >= 1)
    ) {
      destroyedBarriers.push(`${rec.stageId}:${rec.targetId}`);
    }
  }

  const serializedBytes =
    JSON.stringify(pSer).length + JSON.stringify(rSer).length;

  return {
    saveSlotId,
    persistentSchemaVersion: pSer.version,
    recoverySchemaVersion: rSer.version,
    persistentRecordCount: pSer.records.length,
    activeRecoveryCount: recovery.getActiveCount(),
    totalRecoveryCount: rSer.records.length,
    recoveryLogicalTimeSec: +rSer.logicalTimeSec.toFixed(3),
    discoveredSecrets: discoveredSecrets.sort(),
    destroyedBarriers: destroyedBarriers.sort(),
    modifiedStages: Array.from(stages).sort(),
    serializedBytes,
  };
}
