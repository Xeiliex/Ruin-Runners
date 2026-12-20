import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';
import type { VegetationStage } from './EnvironmentalRecovery';

/**
 * Project Volumetric — Volume VI: Echoes (Phase IV — Consequences: The Changing Battlefield)
 *
 * Shared, simulation-owned tactical query interface consuming authoritative
 * environmental damage & recovery state (zero duplicate flags or timers!).
 *
 * Designed for seamless reuse by both real-time action gameplay and future
 * Volume VII shared real-time-with-pause / turn-based combat.
 */

export interface TacticalTargetInput {
  targetId: string;
  materialId: VoxelMaterialId;
  x: number;
  y: number;
  z: number;
  /** 0 = intact, 1 = completely destroyed. */
  structuralDamage: number;
  /** Authoritative vegetation recovery stage from `EnvironmentalRecovery`. */
  vegetationStage?: VegetationStage;
  /** Whether cover is reachable on the active floor/lane. */
  accessible?: boolean;
}

export interface CoverEvaluation {
  targetId: string;
  materialId: VoxelMaterialId;
  coverStrength: number; // 0..1 physical projectile/damage reduction
  concealmentStrength: number; // 0..1 visual detection reduction
  blocksMovement: boolean;
  blocksProjectiles: boolean;
  blocksLineOfSight: boolean;
  traversalOpen: boolean;
  usableAsCover: boolean;
  usableAsConcealment: boolean;
}

export interface LosEvaluation {
  clear: boolean;
  blockedByTargetId: string | null;
  concealedByTargetId: string | null;
}

export interface EnemyCoverChoice {
  targetId: string;
  coverX: number;
  coverZ: number;
  coverStrength: number;
  distance: number;
}

const DEFAULT_COVER_RADIUS_PX = 52;

/** Authoritative physical cover & visual concealment evaluation. */
export function evaluateCover(t: TacticalTargetInput): CoverEvaluation {
  const dmg = Math.max(0, Math.min(1, Number.isFinite(t.structuralDamage) ? t.structuralDamage : 0));
  const destroyed = dmg >= 1;

  if (t.materialId === VoxelMaterialId.Vegetation) {
    const stage = t.vegetationStage ?? 'healthy';
    const concealed =
      stage === 'healthy' || stage === 'restored'
        ? 0.65
        : stage === 'recovering'
          ? 0.4
          : 0.12; // disturbed / flattened / desiccated
    return {
      targetId: t.targetId,
      materialId: t.materialId,
      coverStrength: 0, // Vegetation provides concealment ONLY, never physical projectile cover!
      concealmentStrength: concealed,
      blocksMovement: false,
      blocksProjectiles: false,
      blocksLineOfSight: false,
      traversalOpen: true,
      usableAsCover: false,
      usableAsConcealment: concealed >= 0.35,
    };
  }

  if (t.materialId === VoxelMaterialId.Timber) {
    const base = 0.45;
    const strength = destroyed ? 0 : +(base * (1 - dmg)).toFixed(3);
    return {
      targetId: t.targetId,
      materialId: t.materialId,
      coverStrength: strength,
      concealmentStrength: destroyed ? 0 : 0.35,
      blocksMovement: !destroyed,
      blocksProjectiles: !destroyed && strength > 0.1,
      blocksLineOfSight: !destroyed,
      traversalOpen: destroyed,
      usableAsCover: !destroyed && strength >= 0.15 && t.accessible !== false,
      usableAsConcealment: !destroyed,
    };
  }

  if (t.materialId === VoxelMaterialId.Stone) {
    const base = 0.85;
    const strength = destroyed ? 0 : +(base * (1 - dmg * 0.85)).toFixed(3);
    return {
      targetId: t.targetId,
      materialId: t.materialId,
      coverStrength: strength,
      concealmentStrength: destroyed ? 0 : 0.85,
      blocksMovement: !destroyed,
      blocksProjectiles: !destroyed,
      blocksLineOfSight: !destroyed,
      traversalOpen: destroyed,
      usableAsCover: !destroyed && strength >= 0.2 && t.accessible !== false,
      usableAsConcealment: !destroyed,
    };
  }

  // Iron, Bronze, Crystal, etc.
  return {
    targetId: t.targetId,
    materialId: t.materialId,
    coverStrength: 0,
    concealmentStrength: 0,
    blocksMovement: false,
    blocksProjectiles: false,
    blocksLineOfSight: false,
    traversalOpen: true,
    usableAsCover: false,
    usableAsConcealment: false,
  };
}

/** Distance from point P to segment AB in XZ plane. */
function pointToSegmentDistXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Authoritative line-of-sight query across active tactical targets. */
export function evaluateLineOfSight(
  from: { x: number; z: number },
  to: { x: number; z: number },
  targets: readonly TacticalTargetInput[],
  radiusPx = DEFAULT_COVER_RADIUS_PX
): LosEvaluation {
  let blockedByTargetId: string | null = null;
  let concealedByTargetId: string | null = null;

  for (const t of targets) {
    const d = pointToSegmentDistXZ(t.x, t.z, from.x, from.z, to.x, to.z);
    if (d > radiusPx) continue;
    const cov = evaluateCover(t);
    if (cov.blocksLineOfSight && blockedByTargetId === null) {
      blockedByTargetId = t.targetId;
    } else if (cov.usableAsConcealment && concealedByTargetId === null) {
      concealedByTargetId = t.targetId;
    }
  }

  return {
    clear: blockedByTargetId === null,
    blockedByTargetId,
    concealedByTargetId,
  };
}

/**
 * Deterministic bounded cover selection for Scavenger Brigand AI.
 * Places enemy on the side of the cover opposite `threatPos`.
 * Tie-break: higher `coverStrength`, shorter distance, lexicographically ascending `targetId`.
 */
export function selectEnemyCoverPosition(
  enemyPos: { x: number; z: number },
  threatPos: { x: number; z: number },
  targets: readonly TacticalTargetInput[],
  maxRangePx = 380,
  standoffPx = 56
): EnemyCoverChoice | null {
  let best: EnemyCoverChoice | null = null;

  for (const t of targets) {
    const cov = evaluateCover(t);
    if (!cov.usableAsCover) continue;

    // Position opposite the threat vector relative to cover center
    const tx = t.x - threatPos.x;
    const tz = t.z - threatPos.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const coverX = Math.round(t.x + (tx / tLen) * standoffPx);
    const coverZ = Math.round(t.z + (tz / tLen) * standoffPx);
    const dist = Math.hypot(coverX - enemyPos.x, coverZ - enemyPos.z);
    if (dist > maxRangePx) continue;

    if (
      !best ||
      cov.coverStrength > best.coverStrength + 1e-6 ||
      (Math.abs(cov.coverStrength - best.coverStrength) <= 1e-6 &&
        (dist < best.distance - 1e-6 ||
          (Math.abs(dist - best.distance) <= 1e-6 && t.targetId < best.targetId)))
    ) {
      best = {
        targetId: t.targetId,
        coverX,
        coverZ,
        coverStrength: cov.coverStrength,
        distance: +dist.toFixed(2),
      };
    }
  }

  return best;
}
