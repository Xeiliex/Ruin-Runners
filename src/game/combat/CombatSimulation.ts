import { evaluateCover, evaluateLineOfSight, type TacticalTargetInput } from '../TacticalEnvironment';
import type { ResonanceSimulation } from '../ResonanceSimulation';
import type { EnvironmentalRecovery } from '../EnvironmentalRecovery';
import type { EnvironmentalState } from '../rendering/EnvironmentalState';
import { VoxelMaterialId } from '../rendering/voxel/VoxelTypes';

/**
 * Ruin Runners / Tactics Bell — Volume VII: TACTICS (Phase I — One Battlefield)
 *
 * Pure, rendering-independent, deterministic shared combat simulation supporting:
 *  - Real-time action combat (fixed-tick `step(dt)` with catch-up clamp)
 *  - Real-time with tactical pause (`setPaused(true)`, queue & revalidate on resume)
 *  - Discrete turn-based scheduling (`advanceDiscrete(durationSec)`)
 *  - Seeded gameplay RNG (`CombatRandom`), completely isolated from VFX/audio randomness
 *  - Versioned snapshots & deterministic replay (`serialize()`, `restore()`, `replay()`)
 *
 * Zero dependencies on Three.js, React, DOM, or input devices.
 */

export const COMBAT_FIXED_DT = 1 / 60;
export const COMBAT_SNAPSHOT_VERSION = 1;

export type CombatTeam = 'player' | 'enemy';
export type CombatMode = 'realtime' | 'turn_based';
export type CompanionStance = 'follow' | 'hold' | 'assist' | 'defend';

export interface InitiativeEntry {
  actorId: string;
  label: string;
  team: CombatTeam;
  nextReadySec: number;
  actionPhase: ActionLifecyclePhase;
  defeated: boolean;
}

export interface ActionPreview {
  valid: boolean;
  blockedByTargetId: string | null;
  mpCost: number;
  estimatedDamage: number;
  reason?: string;
}

export type CombatCommandKind =
  | 'move'
  | 'stop'
  | 'face'
  | 'attack'
  | 'use_ability'
  | 'use_preparation'
  | 'interact_target'
  | 'attack_structure'
  | 'cancel'
  | 'wait';

export type ActionLifecyclePhase =
  | 'idle'
  | 'windup'
  | 'resolution'
  | 'recovery'
  | 'completed'
  | 'interrupted';

export interface CombatCommand {
  commandId: string;
  kind: CombatCommandKind;
  actorId: string;
  targetId?: string;
  targetX?: number;
  targetZ?: number;
  facing?: 1 | -1;
  abilityId?: string;
  preparationId?: string;
  issuedAtSec: number;
  priority?: number;
}

export interface CombatCommandResult {
  commandId: string;
  status: 'accepted' | 'queued' | 'rejected_invalid' | 'rejected_duplicate' | 'rejected_paused' | 'rejected_resource' | 'rejected_defeated' | 'rejected_queue_full' | 'rejected_not_your_turn';
  reason?: string;
}

export interface CombatActor {
  actorId: string;
  team: CombatTeam;
  label: string;
  x: number;
  z: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  atk: number;
  moveSpeed: number;
  attackRange: number;
  mp: number;
  maxMp: number;
  cooldownSec: number;
  actionPhase: ActionLifecyclePhase;
  activeCommandId: string | null;
  activeCommandKind: CombatCommandKind | null;
  activeTargetId: string | null;
  actionTimerSec: number;
  moveTargetX: number | null;
  moveTargetZ: number | null;
  hitAppliedForAction: boolean;
  defeated: boolean;
  /** Volume VII Phase IV (Company of Heroes): deterministic companion stance. */
  companionStance?: CompanionStance;
}

export interface CombatStructure {
  targetId: string;
  materialId: VoxelMaterialId;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  vegetationStage?: 'healthy' | 'disturbed' | 'flattened' | 'desiccated' | 'recovering' | 'restored';
}

export interface CombatEvent {
  seq: number;
  tick: number;
  logicalTimeSec: number;
  kind:
    | 'command_committed'
    | 'command_rejected'
    | 'movement_completed'
    | 'damage_inflicted'
    | 'projectile_intercepted'
    | 'cover_destroyed'
    | 'resonance_applied'
    | 'action_cancelled'
    | 'actor_interrupted'
    | 'actor_defeated'
    | 'encounter_completed';
  sourceActorId: string;
  targetId?: string;
  amount?: number;
  detail?: string;
}

/** Deterministic seeded Mulberry32 stream strictly for authoritative gameplay randomness. */
export class CombatRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public setState(state: number) {
    this.state = state >>> 0;
  }

  public nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export interface CombatSnapshot {
  version: typeof COMBAT_SNAPSHOT_VERSION;
  encounterId: string;
  mode?: CombatMode;
  logicalTimeSec: number;
  accumulatorSec?: number;
  tickCount: number;
  paused: boolean;
  rngState: number;
  nextEventSeq: number;
  lastPresentedSeq?: number;
  actors: CombatActor[];
  structures: CombatStructure[];
  pendingCommands: CombatCommand[];
  processedCommandIds: string[];
}

export interface CombatSimOptions {
  encounterId?: string;
  seed?: number;
  fixedDt?: number;
  maxCatchUpSteps?: number;
  maxQueuePerActor?: number;
  /** False when hosted inside GameEngine so environmental clocks are NEVER double-advanced. */
  ownsEnvClock?: boolean;
  resonanceSim?: ResonanceSimulation;
  envRecovery?: EnvironmentalRecovery;
  envState?: EnvironmentalState;
}

const WINDUP_SEC = 0.25;
const RECOVERY_SEC = 0.2;
const ATTACK_COOLDOWN_SEC = 0.55;

export class CombatSimulation {
  public readonly encounterId: string;
  private readonly fixedDt: number;
  private readonly maxCatchUpSteps: number;
  private readonly maxQueuePerActor: number;
  private readonly ownsEnvClock: boolean;
  private readonly rng: CombatRandom;
  private readonly resonanceSim?: ResonanceSimulation;
  private readonly envRecovery?: EnvironmentalRecovery;
  private readonly envState?: EnvironmentalState;

  private logicalTimeSec = 0;
  private accumulatorSec = 0;
  private tickCount = 0;
  private paused = false;
  private mode: CombatMode = 'realtime';
  private nextEventSeq = 1;
  private lastPresentedSeq = 0;
  private nextQueueSeq = 1;
  private readonly queueSeqByCmdId = new Map<string, number>();

  private readonly actors = new Map<string, CombatActor>();
  private readonly structures = new Map<string, CombatStructure>();
  private readonly pendingCommands: CombatCommand[] = [];
  private readonly processedCommandIds = new Set<string>();
  private readonly events: CombatEvent[] = [];

  constructor(opts: CombatSimOptions = {}) {
    this.encounterId = opts.encounterId ?? 'tollhouse_courtyard_enc';
    this.fixedDt = opts.fixedDt ?? COMBAT_FIXED_DT;
    this.maxCatchUpSteps = opts.maxCatchUpSteps ?? 8;
    this.maxQueuePerActor = opts.maxQueuePerActor ?? 3;
    this.ownsEnvClock = opts.ownsEnvClock ?? true;
    this.rng = new CombatRandom(opts.seed ?? 0x51a7be11);
    this.resonanceSim = opts.resonanceSim;
    this.envRecovery = opts.envRecovery;
    this.envState = opts.envState;
  }

  public getLogicalTimeSec(): number {
    return +this.logicalTimeSec.toFixed(6);
  }

  public getTickCount(): number {
    return this.tickCount;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    this.resonanceSim?.setPaused(paused);
    this.envRecovery?.setPaused(paused);
  }

  public getMode(): CombatMode {
    return this.mode;
  }

  public setMode(mode: CombatMode) {
    this.mode = mode;
  }

  /**
   * Timeline-based initiative schedule derived directly from authoritative cooldowns & timers.
   * Tie-break: earliest `nextReadySec`, then lexicographically ascending `actorId`.
   */
  public getInitiativeTimeline(): InitiativeEntry[] {
    const entries: InitiativeEntry[] = [];
    for (const a of this.actors.values()) {
      const remAction =
        a.actionPhase === 'windup'
          ? a.actionTimerSec + RECOVERY_SEC
          : a.actionPhase === 'recovery'
            ? a.actionTimerSec
            : 0;
      const readyIn = Math.max(remAction, a.cooldownSec);
      entries.push({
        actorId: a.actorId,
        label: a.label,
        team: a.team,
        nextReadySec: +(this.logicalTimeSec + readyIn).toFixed(4),
        actionPhase: a.actionPhase,
        defeated: a.defeated,
      });
    }
    entries.sort((a, b) => {
      if (a.defeated !== b.defeated) return a.defeated ? 1 : -1;
      if (Math.abs(a.nextReadySec - b.nextReadySec) > 1e-6) {
        return a.nextReadySec - b.nextReadySec;
      }
      return a.actorId < b.actorId ? -1 : a.actorId > b.actorId ? 1 : 0;
    });
    return entries;
  }

  /** Returns the next alive actor ready at the current decision boundary. */
  public getActiveDecisionActorId(): string | null {
    const first = this.getInitiativeTimeline().find((e) => !e.defeated);
    return first ? first.actorId : null;
  }

  /**
   * Advances shared logical simulation time until the next alive actor is idle & off cooldown
   * (or encounter completes / `maxAdvanceSec` reached). Freezes cleanly at decision boundaries
   * so wall-clock time never consumes a player turn!
   */
  public advanceToNextDecision(maxAdvanceSec = 6): string | null {
    if (this.paused) return null;
    const maxSteps = Math.max(1, Math.round(maxAdvanceSec / this.fixedDt));
    for (let i = 0; i < maxSteps; i++) {
      this.stepFixed(this.fixedDt);
      const alivePlayers = Array.from(this.actors.values()).some((a) => a.team === 'player' && !a.defeated);
      const aliveEnemies = Array.from(this.actors.values()).some((a) => a.team === 'enemy' && !a.defeated);
      if (!alivePlayers || !aliveEnemies) return null;
      const ready = this.getInitiativeTimeline().find(
        (e) => !e.defeated && e.nextReadySec <= this.logicalTimeSec + 1e-4 &&
          (e.actionPhase === 'idle' || e.actionPhase === 'completed' || e.actionPhase === 'interrupted')
      );
      if (ready && this.pendingCommands.length === 0) return ready.actorId;
    }
    return this.getActiveDecisionActorId();
  }

  /** Read-only action preview sharing exact simulation validation & LOS/cover rules. */
  public previewAction(cmd: CombatCommand): ActionPreview {
    const check = this.validateCommand(cmd);
    if (check.status !== 'accepted') {
      return { valid: false, blockedByTargetId: null, mpCost: 0, estimatedDamage: 0, reason: check.reason };
    }
    const actor = this.actors.get(cmd.actorId)!;
    const mpCost = cmd.kind === 'use_ability' ? 10 : 0;
    if (cmd.kind === 'attack' || cmd.kind === 'use_ability') {
      const target = this.actors.get(cmd.targetId!)!;
      const los = evaluateLineOfSight(
        { x: actor.x, z: actor.z },
        { x: target.x, z: target.z },
        this.getTacticalTargets(),
        36
      );
      const blocked = cmd.kind === 'attack' && !los.clear ? los.blockedByTargetId : null;
      const mult = cmd.kind === 'use_ability' ? 1.4 : 1.0;
      return {
        valid: blocked === null,
        blockedByTargetId: blocked,
        mpCost,
        estimatedDamage: blocked ? 0 : Math.max(1, Math.round(actor.atk * mult)),
        reason: blocked ? `Blocked by ${blocked}` : undefined,
      };
    }
    if (cmd.kind === 'attack_structure') {
      return { valid: true, blockedByTargetId: null, mpCost: 0, estimatedDamage: 1 };
    }
    return { valid: true, blockedByTargetId: null, mpCost, estimatedDamage: 0 };
  }

  /** Ends an actor's current decision opportunity cleanly (applies configurable wait delay). */
  public endTurn(actorId: string, delaySec = 0.55) {
    const a = this.actors.get(actorId);
    if (!a || a.defeated) return;
    a.cooldownSec = Math.max(a.cooldownSec, delaySec);
    this.emit('command_committed', actorId, undefined, undefined, 'end_turn');
  }

  /**
   * Executes one enemy AI decision strictly through the shared command & LOS/cover path.
   * Attacks the nearest alive player if clear LOS; strikes blocking cover if obstructed; else ends turn.
   */
  public executeEnemyTurn(enemyId: string): { action: string; targetId?: string } {
    const enemy = this.actors.get(enemyId);
    if (!enemy || enemy.defeated || enemy.team !== 'enemy') {
      return { action: 'skip' };
    }
    const target = Array.from(this.actors.values())
      .filter((a) => a.team === 'player' && !a.defeated)
      .sort((a, b) => Math.hypot(a.x - enemy.x, a.z - enemy.z) - Math.hypot(b.x - enemy.x, b.z - enemy.z))[0];
    if (!target) {
      this.endTurn(enemyId);
      return { action: 'end_turn' };
    }
    const cmdId = `ai_${enemyId}_${this.tickCount}_${this.nextEventSeq}`;
    const los = evaluateLineOfSight(
      { x: enemy.x, z: enemy.z },
      { x: target.x, z: target.z },
      this.getTacticalTargets(),
      36
    );
    if (!los.clear && los.blockedByTargetId) {
      const res = this.submitCommand({
        commandId: cmdId,
        kind: 'attack_structure',
        actorId: enemyId,
        targetId: los.blockedByTargetId,
        issuedAtSec: this.logicalTimeSec,
      });
      if (res.status === 'queued') {
        this.advanceDiscrete(WINDUP_SEC + RECOVERY_SEC + 0.05);
        return { action: 'attack_structure', targetId: los.blockedByTargetId };
      }
    } else {
      const res = this.submitCommand({
        commandId: cmdId,
        kind: 'attack',
        actorId: enemyId,
        targetId: target.actorId,
        issuedAtSec: this.logicalTimeSec,
      });
      if (res.status === 'queued') {
        this.advanceDiscrete(WINDUP_SEC + RECOVERY_SEC + 0.05);
        return { action: 'attack', targetId: target.actorId };
      }
    }
    this.endTurn(enemyId);
    return { action: 'end_turn' };
  }

  public registerActor(actor: CombatActor) {
    this.actors.set(actor.actorId, { ...actor });
  }

  public getActor(actorId: string): CombatActor | undefined {
    const a = this.actors.get(actorId);
    return a ? { ...a } : undefined;
  }

  public getAllActors(): CombatActor[] {
    return Array.from(this.actors.values()).map((a) => ({ ...a }));
  }

  /** Returns all player-team party members (sorted deterministically by actorId). */
  public getPlayerParty(): CombatActor[] {
    return Array.from(this.actors.values())
      .filter((a) => a.team === 'player')
      .sort((a, b) => (a.actorId < b.actorId ? -1 : a.actorId > b.actorId ? 1 : 0))
      .map((a) => ({ ...a }));
  }

  public setCompanionStance(actorId: string, stance: CompanionStance): boolean {
    const a = this.actors.get(actorId);
    if (!a || a.team !== 'player') return false;
    a.companionStance = stance;
    return true;
  }

  /**
   * Minimal deterministic companion AI executing strictly through the shared command & LOS path.
   * Respects `follow`, `hold`, `assist`, and `defend` stances and never bypasses cover or turn ownership.
   */
  public executeCompanionAction(
    companionId: string,
    leaderId: string,
    preferredTargetId?: string
  ): { action: string; targetId?: string } {
    const comp = this.actors.get(companionId);
    if (!comp || comp.defeated || comp.team !== 'player') return { action: 'skip' };
    const stance: CompanionStance = comp.companionStance ?? 'assist';
    const cmdId = `comp_${companionId}_${this.tickCount}_${this.nextEventSeq}`;

    if (stance === 'hold' || stance === 'defend') {
      this.submitCommand({
        commandId: cmdId,
        kind: 'wait',
        actorId: companionId,
        issuedAtSec: this.logicalTimeSec,
      });
      return { action: stance };
    }

    if (stance === 'follow') {
      const leader = this.actors.get(leaderId);
      if (leader && Math.hypot(leader.x - comp.x, leader.z - comp.z) > 72) {
        this.submitCommand({
          commandId: cmdId,
          kind: 'move',
          actorId: companionId,
          targetX: leader.x - leader.facing * 56,
          targetZ: leader.z,
          issuedAtSec: this.logicalTimeSec,
        });
        return { action: 'follow', targetId: leaderId };
      }
      this.submitCommand({ commandId: cmdId, kind: 'wait', actorId: companionId, issuedAtSec: this.logicalTimeSec });
      return { action: 'wait' };
    }

    // `assist`: attack preferred target (or nearest alive enemy), striking blocking cover if obstructed
    const preferred = preferredTargetId ? this.actors.get(preferredTargetId) : undefined;
    const target =
      preferred && preferred.team === 'enemy' && !preferred.defeated
        ? preferred
        : Array.from(this.actors.values())
            .filter((a) => a.team === 'enemy' && !a.defeated)
            .sort((a, b) => Math.hypot(a.x - comp.x, a.z - comp.z) - Math.hypot(b.x - comp.x, b.z - comp.z))[0];
    if (!target) {
      this.submitCommand({ commandId: cmdId, kind: 'wait', actorId: companionId, issuedAtSec: this.logicalTimeSec });
      return { action: 'wait' };
    }
    const los = evaluateLineOfSight(
      { x: comp.x, z: comp.z },
      { x: target.x, z: target.z },
      this.getTacticalTargets(),
      36
    );
    if (!los.clear && los.blockedByTargetId) {
      this.submitCommand({
        commandId: cmdId,
        kind: 'attack_structure',
        actorId: companionId,
        targetId: los.blockedByTargetId,
        issuedAtSec: this.logicalTimeSec,
      });
      return { action: 'attack_structure', targetId: los.blockedByTargetId };
    }
    this.submitCommand({
      commandId: cmdId,
      kind: 'attack',
      actorId: companionId,
      targetId: target.actorId,
      issuedAtSec: this.logicalTimeSec,
    });
    return { action: 'attack', targetId: target.actorId };
  }

  public removeActor(actorId: string) {
    this.actors.delete(actorId);
  }

  public removeStructure(targetId: string) {
    this.structures.delete(targetId);
  }

  public registerStructure(s: CombatStructure) {
    this.structures.set(s.targetId, { ...s });
  }

  public getStructure(targetId: string): CombatStructure | undefined {
    const s = this.structures.get(targetId);
    return s ? { ...s } : undefined;
  }

  public getAllStructures(): CombatStructure[] {
    return Array.from(this.structures.values()).map((s) => ({ ...s }));
  }

  public getEvents(): readonly CombatEvent[] {
    return this.events;
  }

  public getPendingCommandCount(): number {
    return this.pendingCommands.length;
  }

  public getPendingCommands(actorId?: string): CombatCommand[] {
    const src = actorId
      ? this.pendingCommands.filter((c) => c.actorId === actorId)
      : this.pendingCommands;
    return src.map((c) => ({ ...c }));
  }

  public getReservedMpForActor(actorId: string, excludeCommandId?: string): number {
    return (
      this.pendingCommands.filter(
        (c) =>
          c.actorId === actorId &&
          c.kind === 'use_ability' &&
          c.commandId !== excludeCommandId
      ).length * 10
    );
  }

  public removeQueuedCommand(commandId: string): boolean {
    const idx = this.pendingCommands.findIndex((c) => c.commandId === commandId);
    if (idx === -1) return false;
    this.pendingCommands.splice(idx, 1);
    return true;
  }

  public replaceQueuedCommand(oldCommandId: string, next: CombatCommand): CombatCommandResult {
    const idx = this.pendingCommands.findIndex((c) => c.commandId === oldCommandId);
    if (idx === -1) {
      return { commandId: next.commandId, status: 'rejected_invalid', reason: 'Original command not found' };
    }
    const removed = this.pendingCommands.splice(idx, 1)[0];
    const res = this.queueCommand(next);
    if (res.status !== 'queued') {
      // Restore original command on invalid replacement
      this.pendingCommands.splice(idx, 0, removed);
    }
    return res;
  }

  public clearPendingCommands(actorId?: string) {
    if (!actorId) {
      this.pendingCommands.length = 0;
      return;
    }
    for (let i = this.pendingCommands.length - 1; i >= 0; i--) {
      if (this.pendingCommands[i].actorId === actorId) this.pendingCommands.splice(i, 1);
    }
  }

  /** Returns events emitted strictly after the last presented sequence number (prevents duplicate SFX/VFX on restore). */
  public consumeUnpresentedEvents(): CombatEvent[] {
    const fresh = this.events.filter((e) => e.seq > this.lastPresentedSeq);
    if (fresh.length > 0) this.lastPresentedSeq = fresh[fresh.length - 1].seq;
    return fresh;
  }

  private emit(
    kind: CombatEvent['kind'],
    sourceActorId: string,
    targetId?: string,
    amount?: number,
    detail?: string
  ) {
    this.events.push({
      seq: this.nextEventSeq++,
      tick: this.tickCount,
      logicalTimeSec: +this.logicalTimeSec.toFixed(4),
      kind,
      sourceActorId,
      targetId,
      amount,
      detail,
    });
  }

  private getTacticalTargets(): TacticalTargetInput[] {
    return Array.from(this.structures.values()).map((s) => ({
      targetId: s.targetId,
      materialId: s.materialId,
      x: s.x,
      y: 0,
      z: s.z,
      structuralDamage: s.destroyed ? 1 : Math.max(0, Math.min(1, 1 - s.hp / Math.max(1, s.maxHp))),
      vegetationStage: s.vegetationStage,
      accessible: true,
    }));
  }

  /** Read-only command validation (safe during tactical pause!). */
  public validateCommand(
    cmd: CombatCommand,
    opts: { committing?: boolean } = {}
  ): CombatCommandResult {
    if (!cmd.commandId || this.processedCommandIds.has(cmd.commandId)) {
      return { commandId: cmd.commandId, status: 'rejected_duplicate', reason: 'Duplicate command ID' };
    }
    const actor = this.actors.get(cmd.actorId);
    if (!actor) {
      return { commandId: cmd.commandId, status: 'rejected_invalid', reason: 'Unknown actor' };
    }
    if (actor.defeated) {
      return { commandId: cmd.commandId, status: 'rejected_defeated', reason: 'Actor defeated' };
    }
    if (this.mode === 'turn_based' && cmd.kind !== 'cancel') {
      const activeId = this.getActiveDecisionActorId();
      if (activeId && activeId !== actor.actorId && !opts.committing) {
        return {
          commandId: cmd.commandId,
          status: 'rejected_not_your_turn',
          reason: `Not ${actor.label}'s turn (active: ${activeId})`,
        };
      }
    }
    if (cmd.kind === 'cancel' || cmd.kind === 'wait' || cmd.kind === 'stop' || cmd.kind === 'face') {
      return { commandId: cmd.commandId, status: 'accepted' };
    }
    if (cmd.kind === 'move') {
      if (typeof cmd.targetX !== 'number' || typeof cmd.targetZ !== 'number') {
        return { commandId: cmd.commandId, status: 'rejected_invalid', reason: 'Move requires coordinates' };
      }
      return { commandId: cmd.commandId, status: 'accepted' };
    }
    if (cmd.kind === 'attack' || cmd.kind === 'use_ability') {
      if (opts.committing && actor.cooldownSec > 1e-6) {
        return { commandId: cmd.commandId, status: 'rejected_resource', reason: 'Cooldown active' };
      }
      const target = cmd.targetId ? this.actors.get(cmd.targetId) : undefined;
      if (!target || target.defeated) {
        return { commandId: cmd.commandId, status: 'rejected_invalid', reason: 'Invalid or defeated target actor' };
      }
      const reserved = this.getReservedMpForActor(actor.actorId, opts.committing ? cmd.commandId : undefined);
      if (cmd.kind === 'use_ability' && actor.mp - reserved < 10) {
        return { commandId: cmd.commandId, status: 'rejected_resource', reason: 'Insufficient MP (reserved by queued commands)' };
      }
      return { commandId: cmd.commandId, status: 'accepted' };
    }
    if (cmd.kind === 'attack_structure' || cmd.kind === 'interact_target') {
      const s = cmd.targetId ? this.structures.get(cmd.targetId) : undefined;
      if (!s || s.destroyed) {
        return { commandId: cmd.commandId, status: 'rejected_invalid', reason: 'Invalid or destroyed structure target' };
      }
      return { commandId: cmd.commandId, status: 'accepted' };
    }
    return { commandId: cmd.commandId, status: 'accepted' };
  }

  /**
   * Queue a command deterministically. Safe while paused (no mutation occurs until unpaused).
   * Ordering key: (issuedAtSec, priority desc, actorId asc, commandId asc).
   */
  public queueCommand(cmd: CombatCommand): CombatCommandResult {
    const check = this.validateCommand(cmd);
    if (check.status !== 'accepted') {
      this.emit('command_rejected', cmd.actorId, cmd.targetId, undefined, check.reason);
      return check;
    }
    if (this.pendingCommands.some((c) => c.commandId === cmd.commandId)) {
      return { commandId: cmd.commandId, status: 'rejected_duplicate', reason: 'Already queued' };
    }
    const actorQueued = this.pendingCommands.filter((c) => c.actorId === cmd.actorId).length;
    if (actorQueued >= this.maxQueuePerActor && cmd.kind !== 'cancel') {
      return {
        commandId: cmd.commandId,
        status: 'rejected_queue_full',
        reason: `Queue limit reached (${this.maxQueuePerActor})`,
      };
    }
    this.queueSeqByCmdId.set(cmd.commandId, this.nextQueueSeq++);
    this.pendingCommands.push({ ...cmd });
    this.pendingCommands.sort((a, b) => {
      if (Math.abs(a.issuedAtSec - b.issuedAtSec) > 1e-6) return a.issuedAtSec - b.issuedAtSec;
      const pa = a.priority ?? 0;
      const pb = b.priority ?? 0;
      if (pb !== pa) return pb - pa;
      if (a.actorId !== b.actorId) return a.actorId < b.actorId ? -1 : 1;
      const sa = this.queueSeqByCmdId.get(a.commandId) ?? 0;
      const sb = this.queueSeqByCmdId.get(b.commandId) ?? 0;
      if (sa !== sb) return sa - sb;
      return a.commandId < b.commandId ? -1 : a.commandId > b.commandId ? 1 : 0;
    });
    return { commandId: cmd.commandId, status: 'queued' };
  }

  /** Submit and immediately execute if unpaused and due; otherwise rejects mutation when paused. */
  public submitCommand(cmd: CombatCommand): CombatCommandResult {
    if (this.paused) {
      this.emit('command_rejected', cmd.actorId, cmd.targetId, undefined, 'Simulation paused');
      return { commandId: cmd.commandId, status: 'rejected_paused', reason: 'Simulation paused' };
    }
    return this.queueCommand(cmd);
  }

  /**
   * True per-actor sequential queue execution:
   *  - Commands submitted at the same paused instant preserve player FIFO order.
   *  - An ordinary action starts ONLY when previous windup/recovery/cooldown/move finishes.
   *  - Explicit `cancel` may preempt an active windup immediately.
   *  - Invalid/stale orders fail cleanly, release reservations, and advance to the next order.
   */
  private commitDueCommands() {
    const remaining: CombatCommand[] = [];
    const committedActorThisTick = new Set<string>();

    for (const cmd of this.pendingCommands) {
      if (cmd.issuedAtSec > this.logicalTimeSec + 1e-6) {
        remaining.push(cmd);
        continue;
      }
      const actor = this.actors.get(cmd.actorId);
      if (!actor || actor.defeated) {
        this.processedCommandIds.add(cmd.commandId);
        this.emit('command_rejected', cmd.actorId, cmd.targetId, undefined, 'Actor missing or defeated');
        continue;
      }
      if (cmd.kind === 'cancel') {
        this.processedCommandIds.add(cmd.commandId);
        actor.actionPhase = 'idle';
        actor.activeCommandId = null;
        actor.activeCommandKind = null;
        actor.activeTargetId = null;
        actor.actionTimerSec = 0;
        actor.moveTargetX = null;
        actor.moveTargetZ = null;
        this.emit('action_cancelled', actor.actorId, undefined, undefined, 'Cancelled before resolution');
        continue;
      }

      // Hold command in FIFO order if this actor already committed this tick or is busy!
      const isIdle =
        actor.actionPhase === 'idle' ||
        actor.actionPhase === 'completed' ||
        actor.actionPhase === 'interrupted';
      const isMoving = actor.moveTargetX !== null && actor.moveTargetZ !== null;
      const needsFreeActor = cmd.kind !== 'stop' && cmd.kind !== 'face';
      if (
        committedActorThisTick.has(actor.actorId) ||
        (needsFreeActor && (!isIdle || actor.cooldownSec > 1e-6 || isMoving))
      ) {
        remaining.push(cmd);
        continue;
      }

      const valid = this.validateCommand(cmd, { committing: true });
      if (valid.status !== 'accepted') {
        this.processedCommandIds.add(cmd.commandId);
        this.emit('command_rejected', cmd.actorId, cmd.targetId, undefined, valid.reason);
        continue;
      }

      this.processedCommandIds.add(cmd.commandId);
      committedActorThisTick.add(actor.actorId);

      if (cmd.kind === 'stop') {
        actor.moveTargetX = null;
        actor.moveTargetZ = null;
        this.emit('command_committed', actor.actorId, undefined, undefined, 'stop');
        continue;
      }
      if (cmd.kind === 'face' && cmd.facing) {
        actor.facing = cmd.facing;
        this.emit('command_committed', actor.actorId, undefined, undefined, 'face');
        continue;
      }
      if (cmd.kind === 'wait') {
        this.emit('command_committed', actor.actorId, undefined, undefined, 'wait');
        continue;
      }
      if (cmd.kind === 'move' && cmd.targetX !== undefined && cmd.targetZ !== undefined) {
        actor.moveTargetX = cmd.targetX;
        actor.moveTargetZ = cmd.targetZ;
        actor.facing = cmd.targetX >= actor.x ? 1 : -1;
        this.emit('command_committed', actor.actorId, undefined, undefined, 'move');
        continue;
      }
      if (cmd.kind === 'use_ability') {
        actor.mp = Math.max(0, actor.mp - 10);
      }
      actor.activeCommandId = cmd.commandId;
      actor.activeCommandKind = cmd.kind;
      actor.activeTargetId = cmd.targetId ?? null;
      actor.actionPhase = 'windup';
      actor.actionTimerSec = WINDUP_SEC;
      actor.hitAppliedForAction = false;
      this.emit('command_committed', actor.actorId, cmd.targetId, undefined, cmd.kind);
    }

    this.pendingCommands.length = 0;
    for (const c of remaining) this.pendingCommands.push(c);
  }

  private resolveAction(actor: CombatActor) {
    if (actor.hitAppliedForAction || !actor.activeTargetId || !actor.activeCommandKind) return;
    actor.hitAppliedForAction = true;

    if (actor.activeCommandKind === 'attack' || actor.activeCommandKind === 'use_ability') {
      const target = this.actors.get(actor.activeTargetId);
      if (!target || target.defeated) return;
      const targets = this.getTacticalTargets();
      const los = evaluateLineOfSight(
        { x: actor.x, z: actor.z },
        { x: target.x, z: target.z },
        targets,
        36
      );
      if (!los.clear && los.blockedByTargetId && actor.activeCommandKind === 'attack') {
        this.emit('projectile_intercepted', actor.actorId, los.blockedByTargetId, 0, 'Blocked by solid cover');
        actor.cooldownSec = ATTACK_COOLDOWN_SEC;
        return;
      }
      const critRoll = this.rng.nextFloat();
      const isCrit = critRoll < 0.15;
      const mult = actor.activeCommandKind === 'use_ability' ? 1.4 : 1.0;
      const dmg = Math.max(1, Math.round(actor.atk * mult * (isCrit ? 1.5 : 1.0)));
      target.hp = Math.max(0, target.hp - dmg);
      actor.cooldownSec = ATTACK_COOLDOWN_SEC;
      this.emit('damage_inflicted', actor.actorId, target.actorId, dmg, isCrit ? 'crit' : 'hit');
      if (target.hp <= 0) {
        target.defeated = true;
        target.actionPhase = 'interrupted';
        this.emit('actor_defeated', actor.actorId, target.actorId);
        this.checkEncounterEnd();
      }
    } else if (actor.activeCommandKind === 'attack_structure') {
      const s = this.structures.get(actor.activeTargetId);
      if (!s || s.destroyed) return;
      s.hp = Math.max(0, s.hp - 1);
      actor.cooldownSec = ATTACK_COOLDOWN_SEC;
      this.emit('damage_inflicted', actor.actorId, s.targetId, 1, 'structure');
      if (s.hp <= 0) {
        s.destroyed = true;
        this.emit('cover_destroyed', actor.actorId, s.targetId);
      }
    } else if (actor.activeCommandKind === 'interact_target') {
      const s = this.structures.get(actor.activeTargetId);
      if (!s || s.destroyed) return;
      if (this.resonanceSim && this.envState) {
        const res = this.resonanceSim.executeCommand(
          {
            commandId: actor.activeCommandId ?? `res_${this.tickCount}`,
            targetId: s.targetId,
            sourceActor: actor.actorId,
            issuedAtSimTime: this.logicalTimeSec,
          },
          this.envState
        );
        this.emit('resonance_applied', actor.actorId, s.targetId, undefined, res.status);
      } else {
        this.emit('resonance_applied', actor.actorId, s.targetId, undefined, 'no_resonance_sim');
      }
    }
  }

  private checkEncounterEnd() {
    const alivePlayers = Array.from(this.actors.values()).some((a) => a.team === 'player' && !a.defeated);
    const aliveEnemies = Array.from(this.actors.values()).some((a) => a.team === 'enemy' && !a.defeated);
    if (!alivePlayers || !aliveEnemies) {
      this.emit('encounter_completed', alivePlayers ? 'player' : 'enemy');
    }
  }

  private stepFixed(dt: number) {
    this.tickCount += 1;
    this.logicalTimeSec += dt;

    this.commitDueCommands();

    // Advance environmental & resonance simulations on exact same logical clock ONLY when owned.
    if (this.ownsEnvClock) {
      if (this.envRecovery && this.envState) {
        this.envRecovery.advance(dt, {
          moisture: this.envState.getAmbientMoisture(),
          temperature: 0.3,
        });
      }
      this.resonanceSim?.step(dt);
    }

    // Advance actors deterministically in sorted actorId order
    const sortedIds = Array.from(this.actors.keys()).sort();
    for (const id of sortedIds) {
      const a = this.actors.get(id)!;
      if (a.defeated) continue;
      if (a.cooldownSec > 0) a.cooldownSec = Math.max(0, a.cooldownSec - dt);

      if (a.moveTargetX !== null && a.moveTargetZ !== null) {
        const dx = a.moveTargetX - a.x;
        const dz = a.moveTargetZ - a.z;
        const dist = Math.hypot(dx, dz);
        const stepLen = a.moveSpeed * dt;
        if (dist <= stepLen) {
          a.x = a.moveTargetX;
          a.z = a.moveTargetZ;
          a.moveTargetX = null;
          a.moveTargetZ = null;
          this.emit('movement_completed', a.actorId);
        } else {
          a.x += (dx / dist) * stepLen;
          a.z += (dz / dist) * stepLen;
        }
      }

      if (a.actionPhase === 'windup') {
        a.actionTimerSec -= dt;
        if (a.actionTimerSec <= 1e-6) {
          a.actionPhase = 'resolution';
          this.resolveAction(a);
          a.actionPhase = 'recovery';
          a.actionTimerSec = RECOVERY_SEC;
        }
      } else if (a.actionPhase === 'recovery') {
        a.actionTimerSec -= dt;
        if (a.actionTimerSec <= 1e-6) {
          a.actionPhase = 'completed';
          a.activeCommandId = null;
          a.activeCommandKind = null;
          a.activeTargetId = null;
          a.actionTimerSec = 0;
        }
      }
    }
  }

  /** Real-time frame update (30/60/120 FPS invariant via fixed-step accumulator + catch-up clamp). */
  public step(frameDt: number) {
    if (this.paused || !Number.isFinite(frameDt) || frameDt <= 0) return;
    this.accumulatorSec += frameDt;
    let steps = 0;
    while (this.accumulatorSec + 1e-9 >= this.fixedDt && steps < this.maxCatchUpSteps) {
      this.accumulatorSec = Math.max(0, this.accumulatorSec - this.fixedDt);
      this.stepFixed(this.fixedDt);
      steps++;
    }
  }

  /** Discrete turn-based advancement using the EXACT SAME command queue, validation & resolver. */
  public advanceDiscrete(durationSec: number) {
    if (this.paused || !Number.isFinite(durationSec) || durationSec <= 0) return;
    const steps = Math.round(durationSec / this.fixedDt);
    for (let i = 0; i < steps; i++) {
      this.stepFixed(this.fixedDt);
    }
  }

  /** Read-only query helper sharing TacticalEnvironment evaluation. */
  public evaluateStructureCover(targetId: string) {
    const s = this.structures.get(targetId);
    if (!s) return null;
    return evaluateCover({
      targetId: s.targetId,
      materialId: s.materialId,
      x: s.x,
      y: 0,
      z: s.z,
      structuralDamage: s.destroyed ? 1 : Math.max(0, Math.min(1, 1 - s.hp / Math.max(1, s.maxHp))),
      vegetationStage: s.vegetationStage,
    });
  }

  public serialize(): CombatSnapshot {
    return {
      version: COMBAT_SNAPSHOT_VERSION,
      encounterId: this.encounterId,
      mode: this.mode,
      logicalTimeSec: this.logicalTimeSec,
      accumulatorSec: this.accumulatorSec,
      tickCount: this.tickCount,
      paused: this.paused,
      rngState: this.rng.getState(),
      nextEventSeq: this.nextEventSeq,
      lastPresentedSeq: this.lastPresentedSeq,
      actors: Array.from(this.actors.values())
        .sort((a, b) => (a.actorId < b.actorId ? -1 : a.actorId > b.actorId ? 1 : 0))
        .map((a) => ({ ...a })),
      structures: Array.from(this.structures.values())
        .sort((a, b) => (a.targetId < b.targetId ? -1 : a.targetId > b.targetId ? 1 : 0))
        .map((s) => ({ ...s })),
      pendingCommands: this.pendingCommands.map((c) => ({ ...c })),
      processedCommandIds: Array.from(this.processedCommandIds).sort(),
    };
  }

  public restore(snapshot: CombatSnapshot): { ok: boolean; error?: string } {
    if (!snapshot || snapshot.version !== COMBAT_SNAPSHOT_VERSION) {
      return { ok: false, error: 'Unsupported combat snapshot version' };
    }
    if (snapshot.encounterId !== this.encounterId) {
      return { ok: false, error: `Encounter ID mismatch (${snapshot.encounterId} !== ${this.encounterId})` };
    }
    this.logicalTimeSec = snapshot.logicalTimeSec;
    this.mode = snapshot.mode ?? 'realtime';
    this.accumulatorSec = snapshot.accumulatorSec ?? 0;
    this.tickCount = snapshot.tickCount;
    this.paused = snapshot.paused;
    this.rng.setState(snapshot.rngState);
    this.nextEventSeq = snapshot.nextEventSeq;
    this.lastPresentedSeq = snapshot.lastPresentedSeq ?? Math.max(0, snapshot.nextEventSeq - 1);
    this.actors.clear();
    for (const a of snapshot.actors) this.actors.set(a.actorId, { ...a });
    this.structures.clear();
    for (const s of snapshot.structures) this.structures.set(s.targetId, { ...s });
    this.pendingCommands.length = 0;
    for (const c of snapshot.pendingCommands) this.pendingCommands.push({ ...c });
    this.processedCommandIds.clear();
    for (const id of snapshot.processedCommandIds) this.processedCommandIds.add(id);
    return { ok: true };
  }
}
