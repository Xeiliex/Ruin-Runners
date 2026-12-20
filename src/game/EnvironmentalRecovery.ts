import type { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Project Volumetric — Volume VI: Echoes (Phase III — Environmental Recovery & Decay)
 *
 * Sparse, analytical, simulation-owned environmental recovery engine driven
 * strictly by logical simulation time (no wall-clock / offline progression).
 *
 * Key guarantees:
 *  - Analytical exponential evaluation gives IDENTICAL results across
 *    30 FPS, 60 FPS, 120 FPS, fixed turn steps, and large jumps (30s..1h).
 *  - Pausing freezes `logicalTimeSec` and all recovery progression immediately.
 *  - Permanent structural changes (`policy === 'permanent'`) NEVER auto-repair.
 *  - Surface residue (ash/soot/scorch) fades independently of structural integrity.
 *  - Fully recovered non-permanent records are pruned automatically.
 */

export type RecoveryPolicyKind =
  | 'permanent'
  | 'gradual'
  | 'environmental'
  | 'delayed'
  | 'manual'
  | 'encounter_reset';

export type VegetationStage =
  | 'healthy'
  | 'disturbed'
  | 'flattened'
  | 'desiccated'
  | 'recovering'
  | 'restored';

export type DebrisStage = 'full' | 'weathered' | 'sparse' | 'cleared';

export interface RecoveryRecord {
  targetId: string;
  materialId: VoxelMaterialId;
  policy: RecoveryPolicyKind;
  createdAtSec: number;
  lastEvaluatedSec: number;
  /** Optional delay (seconds) before recovery starts (`policy === 'delayed'`). */
  delaySec: number;
  /** Base decay constant per second (analytical `exp(-k * dt)`). */
  decayRatePerSec: number;
  /** 0..1 remaining residue / disturbance / discoloration intensity. */
  residueIntensity: number;
  /** 0..1 remaining light settled debris density. */
  debrisIntensity: number;
  /** 0..1 remaining resonance discoloration seam (fades separately from physical cracks). */
  seamIntensity: number;
  /** Permanent structural damage (0..1) — NEVER reduced by environmental recovery! */
  structuralDamage: number;
  vegetationStage?: VegetationStage;
}

export interface RecoveryEnvInput {
  moisture: number; // 0..1
  temperature: number; // 0..1 (ambient ~0.3)
}

export interface SerializedRecoveryState {
  version: 1;
  logicalTimeSec: number;
  records: RecoveryRecord[];
}

export function deriveDebrisStage(intensity: number): DebrisStage {
  if (intensity <= 0.02) return 'cleared';
  if (intensity < 0.35) return 'sparse';
  if (intensity < 0.72) return 'weathered';
  return 'full';
}

export function deriveVegetationStage(
  residueIntensity: number,
  desiccated: boolean
): VegetationStage {
  if (residueIntensity <= 0.02) return 'restored';
  if (desiccated && residueIntensity > 0.65) return 'desiccated';
  if (residueIntensity > 0.8) return 'flattened';
  if (residueIntensity > 0.45) return 'disturbed';
  return 'recovering';
}

const VALID_POLICIES = new Set<RecoveryPolicyKind>([
  'permanent',
  'gradual',
  'environmental',
  'delayed',
  'manual',
  'encounter_reset',
]);

export class EnvironmentalRecovery {
  private readonly records = new Map<string, RecoveryRecord>();
  /** Sparse active index — excludes `permanent`, `manual`, and `encounter_reset` from tick scans! */
  private readonly activeIds = new Set<string>();
  private logicalTimeSec = 0;
  private paused = false;

  public getActiveCount(): number {
    return this.activeIds.size;
  }

  private isActivelyRecovering(policy: RecoveryPolicyKind): boolean {
    return (
      policy === 'gradual' ||
      policy === 'environmental' ||
      policy === 'delayed'
    );
  }

  public getLogicalTimeSec(): number {
    return this.logicalTimeSec;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getRecordCount(): number {
    return this.records.size;
  }

  public getRecord(targetId: string): RecoveryRecord | undefined {
    const r = this.records.get(targetId);
    return r ? { ...r } : undefined;
  }

  public registerOrUpdate(
    input: Omit<RecoveryRecord, 'createdAtSec' | 'lastEvaluatedSec'>
  ) {
    const existing = this.records.get(input.targetId);
    this.records.set(input.targetId, {
      ...input,
      // Reset start window on repeated disturbance for consistent delayed/environmental timing
      createdAtSec: this.logicalTimeSec,
      lastEvaluatedSec: this.logicalTimeSec,
      // Repeated disturbance preserves any higher permanent structural damage!
      structuralDamage: Math.max(existing?.structuralDamage ?? 0, input.structuralDamage),
    });
    if (this.isActivelyRecovering(input.policy)) {
      this.activeIds.add(input.targetId);
    } else {
      this.activeIds.delete(input.targetId);
    }
  }

  /** Advances logical environmental time and evaluates all active records analytically. */
  public advance(dtSec: number, env: RecoveryEnvInput = { moisture: 0.3, temperature: 0.3 }): {
    pruned: number;
  } {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) {
      return { pruned: 0 };
    }
    this.logicalTimeSec += dtSec;
    return { pruned: this.evaluateAll(env) };
  }

  /** Evaluates elapsed logical time strictly across active recovering records (idempotent!). */
  public evaluateAll(env: RecoveryEnvInput = { moisture: 0.3, temperature: 0.3 }): number {
    let pruned = 0;
    const toDelete: string[] = [];

    for (const id of this.activeIds) {
      const rec = this.records.get(id);
      if (!rec) {
        toDelete.push(id);
        continue;
      }
      const elapsed = Math.max(0, this.logicalTimeSec - rec.lastEvaluatedSec);
      if (elapsed <= 0) continue;

      if (!this.isActivelyRecovering(rec.policy)) {
        rec.lastEvaluatedSec = this.logicalTimeSec;
        continue;
      }

      // Compute effective elapsed time after optional delay window
      const delayEnd = rec.createdAtSec + rec.delaySec;
      const effectiveStart = Math.max(rec.lastEvaluatedSec, delayEnd);
      const effectiveDt = Math.max(0, this.logicalTimeSec - effectiveStart);

      rec.lastEvaluatedSec = this.logicalTimeSec;
      if (effectiveDt <= 0) continue;

      // Moisture modifier: wet rain accelerates ash/soot fading & vegetation recovery; dryness slows vegetation.
      const envMult =
        rec.policy === 'environmental'
          ? 0.35 + env.moisture * 1.45
          : 1.0 + env.moisture * 0.45;

      // Preserve full floating-point precision internally (zero cumulative rounding drift!)
      const decay = Math.exp(-rec.decayRatePerSec * envMult * effectiveDt);
      rec.residueIntensity *= decay;
      rec.debrisIntensity *= decay;
      rec.seamIntensity *= decay;

      if (rec.vegetationStage) {
        rec.vegetationStage = deriveVegetationStage(
          rec.residueIntensity,
          env.moisture < 0.25 && rec.vegetationStage === 'desiccated'
        );
      }

      // Prune fully recovered records ONLY when they carry zero permanent structural damage!
      const fullyRecovered =
        rec.residueIntensity <= 0.02 &&
        rec.debrisIntensity <= 0.02 &&
        rec.seamIntensity <= 0.02;
      if (fullyRecovered) {
        if (rec.structuralDamage <= 0) {
          toDelete.push(id);
        } else {
          // Stop ticking once surface residue finishes fading while keeping permanent structuralDamage!
          this.activeIds.delete(id);
        }
      }
    }

    for (const id of toDelete) {
      this.records.delete(id);
      this.activeIds.delete(id);
      pruned++;
    }
    return pruned;
  }

  public clearEncounterScoped() {
    for (const [id, rec] of this.records.entries()) {
      if (rec.policy === 'encounter_reset') {
        this.records.delete(id);
        this.activeIds.delete(id);
      }
    }
  }

  public serialize(): SerializedRecoveryState {
    const sorted = Array.from(this.records.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, r]) => ({ ...r }));
    return {
      version: 1,
      logicalTimeSec: this.logicalTimeSec,
      records: sorted,
    };
  }

  public restore(data: SerializedRecoveryState | null | undefined): {
    status: 'ok' | 'empty_legacy' | 'rejected';
    loaded: number;
    skipped: number;
  } {
    if (data === null || data === undefined) {
      this.records.clear();
      this.activeIds.clear();
      this.logicalTimeSec = 0;
      return { status: 'empty_legacy', loaded: 0, skipped: 0 };
    }
    if (
      typeof data !== 'object' ||
      data.version !== 1 ||
      typeof data.logicalTimeSec !== 'number' ||
      !Number.isFinite(data.logicalTimeSec) ||
      data.logicalTimeSec < 0 ||
      !Array.isArray(data.records)
    ) {
      return { status: 'rejected', loaded: 0, skipped: 0 };
    }
    const next = new Map<string, RecoveryRecord>();
    let loaded = 0;
    let skipped = 0;
    for (const raw of data.records) {
      if (
        !raw ||
        typeof raw.targetId !== 'string' ||
        !VALID_POLICIES.has(raw.policy) ||
        !Number.isFinite(raw.residueIntensity) ||
        !Number.isFinite(raw.structuralDamage) ||
        !Number.isFinite(raw.decayRatePerSec) ||
        raw.decayRatePerSec < 0
      ) {
        skipped++;
        continue;
      }
      next.set(raw.targetId, { ...raw });
      loaded++;
    }
    this.records.clear();
    this.activeIds.clear();
    for (const [k, v] of next.entries()) {
      this.records.set(k, v);
      if (this.isActivelyRecovering(v.policy)) {
        this.activeIds.add(k);
      }
    }
    this.logicalTimeSec = data.logicalTimeSec;
    return { status: 'ok', loaded, skipped };
  }
}
