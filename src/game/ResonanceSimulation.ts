import { getMaterialDef } from './rendering/voxel/MaterialRegistry';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Project Volumetric — Volume V: Resonance (Phase I — The Material World)
 *
 * Shared, rendering-independent simulation foundation for material inspection,
 * deterministic alchemical transmutation, atomic resource expenditure,
 * duplicate-command protection, ordered consequence events, and serialization.
 *
 * Lore continuity note:
 *   Uses "Borrowed Resonance" (experimental dev resource, finite per run —
 *   distinct from ancient Bells and non-renewable modern field bells).
 *   Numeric costs and HP multipliers are marked as experimental dev tuning.
 */

export type TransmutationProcess = 'embrittle';
export type TransmutationMaterialState = 'intact' | 'brittle' | 'fractured';
export type TargetEligibility = 'eligible' | 'resistant' | 'invalid';

export const EXPERIMENTAL_EMBRITTLE_COST = 1;
export const EXPERIMENTAL_INITIAL_BORROWED_RESONANCE = 3;
export const EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER = 2;

export const TOLLHOUSE_TIMBER_TARGET_ID = 'tollhouse_brittle_timber_01';
export const TOLLHOUSE_STONE_TARGET_ID = 'tollhouse_resistant_stone_01';
export const TOLLHOUSE_INVALID_TARGET_ID = 'tollhouse_invalid_marker_01';

export interface ResonanceTargetState {
  targetId: string;
  label: string;
  materialId: VoxelMaterialId;
  simX: number;
  simY: number;
  simZ: number;
  /** Whether this target is structurally transmutable (false for non-eligible props). */
  transmutable: boolean;
  /** Structural integrity in standard-attack units (e.g. Timber = 4 hits intact, 2 hits brittle). */
  hp: number;
  maxHp: number;
  state: TransmutationMaterialState;
  /** Timestamp (simTimeSec) when last transmuted, if any. */
  transmutedAtSimTime: number | null;
  /** Active transmutation pulse timer (visual/audio feedback only; freezes on pause). */
  pulseTimer: number;
}

export interface MaterialInspectionReport {
  targetId: string;
  label: string;
  materialId: VoxelMaterialId;
  materialName: string;
  hardness: number;
  fractureResistance: number;
  resonanceAffinity: number;
  alchemicalEssence: string;
  state: TransmutationMaterialState;
  hp: number;
  maxHp: number;
  eligibility: TargetEligibility;
  resourceCost: number;
  canAfford: boolean;
  expectedOutcome: string;
  reason: string;
}

export interface TransmutationCommand {
  commandId: string;
  targetId: string;
  process: TransmutationProcess;
  issuedAtSimTime: number;
}

export type ResonanceEventKind =
  | 'transmutation_applied'
  | 'transmutation_rejected'
  | 'target_damaged'
  | 'target_fractured';

export interface ResonanceEvent {
  seq: number;
  simTimeSec: number;
  kind: ResonanceEventKind;
  commandId?: string;
  targetId: string;
  materialId: VoxelMaterialId;
  resourceSpent: number;
  damageApplied?: number;
  remainingHp?: number;
  reason?: string;
}

export interface TransmutationResult {
  status:
    | 'applied'
    | 'rejected_paused'
    | 'rejected_duplicate'
    | 'rejected_unknown_target'
    | 'rejected_already_transmuted'
    | 'rejected_fractured'
    | 'rejected_resistant'
    | 'rejected_invalid'
    | 'rejected_insufficient_resource';
  resourceSpent: number;
  remainingResource: number;
  target: ResonanceTargetState | null;
  event: ResonanceEvent | null;
  message: string;
}

export interface SerializedResonanceState {
  version: 1;
  simTimeSec: number;
  borrowedResonance: number;
  nextEventSeq: number;
  appliedCommandIds: string[];
  queuedCommands?: TransmutationCommand[];
  targets: ResonanceTargetState[];
  events: ResonanceEvent[];
}

const FIXED_SIM_STEP_CAP_SEC = 0.05;

/**
 * Pure deterministic eligibility rule reading directly from `MATERIAL_REGISTRY`.
 * No duplicate material definitions exist outside `MaterialRegistry.ts`.
 */
export function evaluateEmbrittleEligibility(
  target: Pick<ResonanceTargetState, 'materialId' | 'transmutable'>
): { eligibility: TargetEligibility; reason: string } {
  if (!target.transmutable) {
    return {
      eligibility: 'invalid',
      reason: 'Ineligible target — bound outside acoustic transmutation rules.',
    };
  }
  const def = getMaterialDef(target.materialId);
  // Materials with high hardness or fractureResistance (>= 0.65) resist borrowed-resonance embrittlement.
  if (def.hardness >= 0.65 || def.fractureResistance >= 0.65) {
    return {
      eligibility: 'resistant',
      reason: `${def.name} resists Embrittle (hardness ${def.hardness.toFixed(2)}, fracture ${def.fractureResistance.toFixed(2)}).`,
    };
  }
  if (def.id === VoxelMaterialId.Timber || def.flammability > 0.25) {
    return {
      eligibility: 'eligible',
      reason: `${def.name} accepts Embrittle (fracture resistance halves under borrowed resonance).`,
    };
  }
  return {
    eligibility: 'invalid',
    reason: `${def.name} has no valid Embrittle reaction.`,
  };
}

export class ResonanceSimulation {
  private readonly targets = new Map<string, ResonanceTargetState>();
  private readonly appliedCommandIds = new Set<string>();
  private readonly queuedCommands: TransmutationCommand[] = [];
  private readonly events: ResonanceEvent[] = [];
  private borrowedResonance: number;
  private simTimeSec = 0;
  private nextEventSeq = 1;
  private paused = false;

  constructor(initialBorrowedResonance = EXPERIMENTAL_INITIAL_BORROWED_RESONANCE) {
    this.borrowedResonance = Math.max(0, Math.floor(initialBorrowedResonance));
  }

  public seedTollhousePrototypeTargets(baseX = 640, baseY = 0, baseZ = -26) {
    this.registerTarget({
      targetId: TOLLHOUSE_TIMBER_TARGET_ID,
      label: 'Weathered Timber Barricade',
      materialId: VoxelMaterialId.Timber,
      simX: baseX,
      simY: baseY,
      simZ: baseZ,
      transmutable: true,
      hp: 4,
      maxHp: 4,
      state: 'intact',
      transmutedAtSimTime: null,
      pulseTimer: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_STONE_TARGET_ID,
      label: 'Mossbound Waystone Pylon',
      materialId: VoxelMaterialId.Stone,
      simX: baseX + 128,
      simY: baseY,
      simZ: baseZ - 14,
      transmutable: true,
      hp: 6,
      maxHp: 6,
      state: 'intact',
      transmutedAtSimTime: null,
      pulseTimer: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_INVALID_TARGET_ID,
      label: 'Iron-Bound Survey Marker',
      materialId: VoxelMaterialId.Iron,
      simX: baseX + 244,
      simY: baseY,
      simZ: baseZ - 6,
      transmutable: false,
      hp: 99,
      maxHp: 99,
      state: 'intact',
      transmutedAtSimTime: null,
      pulseTimer: 0,
    });
  }

  public registerTarget(target: ResonanceTargetState) {
    this.targets.set(target.targetId, { ...target });
  }

  public getTarget(targetId: string): ResonanceTargetState | undefined {
    const t = this.targets.get(targetId);
    return t ? { ...t } : undefined;
  }

  public getAllTargets(): ResonanceTargetState[] {
    return Array.from(this.targets.values(), (t) => ({ ...t }));
  }

  public getBorrowedResonance(): number {
    return this.borrowedResonance;
  }

  public getSimTimeSec(): number {
    return this.simTimeSec;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getEvents(): readonly ResonanceEvent[] {
    return this.events;
  }

  /**
   * Advances simulation-owned timers deterministically using bounded substeps.
   * Respects pause immediately while leaving inspection/planning fully available.
   */
  public step(dtSec: number) {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) return;
    let remaining = dtSec;
    while (remaining > 1e-6) {
      const h = Math.min(remaining, FIXED_SIM_STEP_CAP_SEC);
      this.simTimeSec += h;
      for (const target of this.targets.values()) {
        if (target.pulseTimer > 0) {
          target.pulseTimer = Math.max(0, target.pulseTimer - h);
        }
      }
      remaining -= h;
    }
  }

  /** Read-only material inspection (always works, including while paused!). */
  public inspectTarget(targetId: string): MaterialInspectionReport | null {
    const target = this.targets.get(targetId);
    if (!target) return null;
    const def = getMaterialDef(target.materialId);
    const { eligibility, reason } = evaluateEmbrittleEligibility(target);
    const resourceCost = eligibility === 'eligible' ? EXPERIMENTAL_EMBRITTLE_COST : 0;
    const canAfford = this.borrowedResonance >= EXPERIMENTAL_EMBRITTLE_COST;

    let expectedOutcome = 'No change (0 resonance spent)';
    if (target.state === 'fractured') {
      expectedOutcome = 'Already fractured';
    } else if (target.state === 'brittle') {
      expectedOutcome = `Brittle active — ${target.hp} HP remaining (2× attack damage)`;
    } else if (eligibility === 'eligible') {
      const hitsAfter = Math.ceil(target.hp / EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER);
      expectedOutcome = `Timber → Brittle: ${target.hp} hits → ${hitsAfter} hits`;
    } else if (eligibility === 'resistant') {
      expectedOutcome = 'Resistant — 0 resonance spent';
    } else {
      expectedOutcome = 'Invalid target — 0 resonance spent';
    }

    return {
      targetId: target.targetId,
      label: target.label,
      materialId: target.materialId,
      materialName: def.name,
      hardness: def.hardness,
      fractureResistance: def.fractureResistance,
      resonanceAffinity: def.resonanceAffinity,
      alchemicalEssence: def.alchemicalEssence ?? 'none',
      state: target.state,
      hp: target.hp,
      maxHp: target.maxHp,
      eligibility,
      resourceCost,
      canAfford,
      expectedOutcome,
      reason,
    };
  }

  public getQueuedCommands(): readonly TransmutationCommand[] {
    return this.queuedCommands;
  }

  /** Queues a command during tactical pause (or live play) for strict revalidation on execution. */
  public queueCommand(cmd: TransmutationCommand) {
    this.queuedCommands.push({ ...cmd });
  }

  /** Revalidates and executes queued commands in FIFO order when unpaused. */
  public flushQueuedCommands(): TransmutationResult[] {
    if (this.paused || this.queuedCommands.length === 0) return [];
    const batch = this.queuedCommands.splice(0, this.queuedCommands.length);
    return batch.map((cmd) => this.executeCommand(cmd));
  }

  /**
   * Executes a validated, atomic transmutation command with pause & duplicate protection.
   * Guarantees resources are expended strictly once on success and never on rejection.
   */
  public executeCommand(cmd: TransmutationCommand): TransmutationResult {
    if (this.paused) {
      return {
        status: 'rejected_paused',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: this.getTarget(cmd.targetId) ?? null,
        event: null,
        message: 'Simulation is paused — direct mutations rejected (inspection and queueing remain available).',
      };
    }

    if (this.appliedCommandIds.has(cmd.commandId)) {
      return {
        status: 'rejected_duplicate',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: this.getTarget(cmd.targetId) ?? null,
        event: null,
        message: `Command '${cmd.commandId}' already processed.`,
      };
    }

    const target = this.targets.get(cmd.targetId);
    if (!target) {
      return {
        status: 'rejected_unknown_target',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: null,
        event: null,
        message: `Unknown target '${cmd.targetId}'.`,
      };
    }

    if (target.state === 'fractured') {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        reason: 'already_fractured',
      });
      return {
        status: 'rejected_fractured',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        message: `${target.label} is already fractured.`,
      };
    }

    if (target.state === 'brittle') {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        reason: 'already_brittle',
      });
      return {
        status: 'rejected_already_transmuted',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        message: `${target.label} is already Brittle.`,
      };
    }

    const { eligibility, reason } = evaluateEmbrittleEligibility(target);
    if (eligibility === 'resistant') {
      target.pulseTimer = 0.45;
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        reason: 'resistant',
      });
      return {
        status: 'rejected_resistant',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        message: reason,
      };
    }

    if (eligibility === 'invalid') {
      target.pulseTimer = 0.35;
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        reason: 'invalid_target',
      });
      return {
        status: 'rejected_invalid',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        message: reason,
      };
    }

    if (this.borrowedResonance < EXPERIMENTAL_EMBRITTLE_COST) {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        reason: 'insufficient_resource',
      });
      return {
        status: 'rejected_insufficient_resource',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        message: `Insufficient Borrowed Resonance (need ${EXPERIMENTAL_EMBRITTLE_COST}, have ${this.borrowedResonance}).`,
      };
    }

    // Atomic expenditure + state transition
    this.borrowedResonance -= EXPERIMENTAL_EMBRITTLE_COST;
    target.state = 'brittle';
    target.transmutedAtSimTime = this.simTimeSec;
    target.pulseTimer = 0.85;
    this.appliedCommandIds.add(cmd.commandId);

    const ev = this.pushEvent({
      kind: 'transmutation_applied',
      commandId: cmd.commandId,
      targetId: target.targetId,
      materialId: target.materialId,
      resourceSpent: EXPERIMENTAL_EMBRITTLE_COST,
      remainingHp: target.hp,
      reason: 'embrittle',
    });

    return {
      status: 'applied',
      resourceSpent: EXPERIMENTAL_EMBRITTLE_COST,
      remainingResource: this.borrowedResonance,
      target: { ...target },
      event: ev,
      message: `${target.label} transmuted to Brittle! (-${EXPERIMENTAL_EMBRITTLE_COST} Borrowed Resonance; takes 2× attack damage.)`,
    };
  }

  /**
   * Resolves a standard weapon strike against a target.
   * Brittle targets take 2× damage (Timber breaks in 2 hits instead of 4!).
   */
  public applyStandardAttack(targetId: string, baseDamage = 1): ResonanceEvent | null {
    if (this.paused) return null;
    const target = this.targets.get(targetId);
    if (!target || target.state === 'fractured') return null;
    if (!target.transmutable) return null;

    const dmg =
      target.state === 'brittle'
        ? Math.round(baseDamage * EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER)
        : Math.round(baseDamage);

    target.hp = Math.max(0, target.hp - dmg);
    target.pulseTimer = 0.35;

    if (target.hp === 0) {
      target.state = 'fractured';
      return this.pushEvent({
        kind: 'target_fractured',
        targetId: target.targetId,
        materialId: target.materialId,
        resourceSpent: 0,
        damageApplied: dmg,
        remainingHp: 0,
      });
    }

    return this.pushEvent({
      kind: 'target_damaged',
      targetId: target.targetId,
      materialId: target.materialId,
      resourceSpent: 0,
      damageApplied: dmg,
      remainingHp: target.hp,
    });
  }

  private pushEvent(partial: Omit<ResonanceEvent, 'seq' | 'simTimeSec'>): ResonanceEvent {
    const ev: ResonanceEvent = {
      seq: this.nextEventSeq++,
      simTimeSec: this.simTimeSec,
      ...partial,
    };
    this.events.push(ev);
    return ev;
  }

  public serialize(): SerializedResonanceState {
    return {
      version: 1,
      simTimeSec: this.simTimeSec,
      borrowedResonance: this.borrowedResonance,
      nextEventSeq: this.nextEventSeq,
      appliedCommandIds: Array.from(this.appliedCommandIds),
      queuedCommands: this.queuedCommands.map((c) => ({ ...c })),
      targets: this.getAllTargets(),
      events: this.events.map((e) => ({ ...e })),
    };
  }

  public restore(data: SerializedResonanceState) {
    this.simTimeSec = data.simTimeSec;
    this.borrowedResonance = Math.max(0, Math.floor(data.borrowedResonance));
    this.nextEventSeq = data.nextEventSeq;
    this.appliedCommandIds.clear();
    for (const id of data.appliedCommandIds) this.appliedCommandIds.add(id);
    this.queuedCommands.length = 0;
    for (const q of data.queuedCommands ?? []) this.queuedCommands.push({ ...q });
    this.targets.clear();
    for (const t of data.targets) this.targets.set(t.targetId, { ...t });
    this.events.length = 0;
    for (const e of data.events) this.events.push({ ...e });
  }
}
