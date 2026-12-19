import {
  getMaterialDef,
  getMaterialInteractionRule,
  type ExperimentalMaterialProcess,
} from './rendering/voxel/MaterialRegistry';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';
import type { EnvResidueKind, EnvironmentalState } from './rendering/EnvironmentalState';
import {
  PREPARATION_RECIPES,
  type AlchemyEconomy,
  type PreparationId,
} from './AlchemyEconomy';

/**
 * Project Volumetric — Volume V: Resonance (Phase II — Material Affinity & Environmental Resonance)
 *
 * Shared, rendering-independent simulation foundation for material inspection,
 * deterministic alchemical transmutation, environmental modifiers, bounded
 * single-hop conductivity, atomic resource expenditure, pause-safe command
 * queueing, enriched consequence events, and serialization.
 *
 * Lore continuity note:
 *   Uses "Borrowed Resonance" (finite experimental dev resource — distinct
 *   from ancient Bells and non-renewable modern field bells).
 *   Numeric costs and multipliers remain experimental dev tuning data.
 */

export type TransmutationProcess = ExperimentalMaterialProcess;
export type TransmutationMaterialState =
  | 'intact'
  | 'brittle'
  | 'conducting'
  | 'amplifying'
  | 'desiccated'
  | 'charged'
  | 'fractured';
export type TargetEligibility = 'eligible' | 'resistant' | 'invalid' | 'exhausted';

export const EXPERIMENTAL_EMBRITTLE_COST = 1;
export const EXPERIMENTAL_INITIAL_BORROWED_RESONANCE = 3;
export const EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER = 2;
export const EXPERIMENTAL_WET_TIMBER_MULTIPLIER = 1.5;
export const EXPERIMENTAL_CONDUCT_DURATION_SEC = 6.0;
export const EXPERIMENTAL_AMPLIFY_DURATION_SEC = 8.0;
export const EXPERIMENTAL_DESICCATE_DURATION_SEC = 10.0;
export const EXPERIMENTAL_CRYSTAL_CAPACITY = 2;
export const EXPERIMENTAL_CRYSTAL_DURATION_SEC = 20.0;

export const TOLLHOUSE_TIMBER_TARGET_ID = 'tollhouse_brittle_timber_01';
export const TOLLHOUSE_STONE_TARGET_ID = 'tollhouse_resistant_stone_01';
export const TOLLHOUSE_IRON_TARGET_ID = 'tollhouse_conductive_iron_01';
export const TOLLHOUSE_BRONZE_TARGET_ID = 'tollhouse_bronze_resonator_01';
export const TOLLHOUSE_VEGETATION_TARGET_ID = 'tollhouse_moss_bramble_01';
export const TOLLHOUSE_CRYSTAL_TARGET_ID = 'tollhouse_quartz_prism_01';
export const TOLLHOUSE_INVALID_TARGET_ID = 'tollhouse_invalid_marker_01';

export interface EnvConditions {
  moisture: number;
  temperature: number;
  structuralDamage: number;
  residue: EnvResidueKind;
}

const DEFAULT_ENV_CONDITIONS: EnvConditions = {
  moisture: 0,
  temperature: 0,
  structuralDamage: 0,
  residue: 'none',
};

export interface ResonanceTargetState {
  targetId: string;
  label: string;
  materialId: VoxelMaterialId;
  simX: number;
  simY: number;
  simZ: number;
  /** Whether this target participates in acoustic transmutation rules. */
  transmutable: boolean;
  /** Structural integrity in standard-attack units (Timber=4, Stone=6). */
  hp: number;
  maxHp: number;
  state: TransmutationMaterialState;
  /** Damage multiplier applied to incoming standard attacks while brittle. */
  damageMultiplier: number;
  /** Active conductivity/amplify/desiccate/charge remaining duration in seconds (freezes on pause). */
  conductTimer: number;
  /** Stored Borrowed Resonance charges (Crystal only; strictly bounded by capacity). */
  storedCharges?: number;
  /** Bounded non-recursive amplification factor (Bronze only). */
  amplificationFactor?: number;
  /** Secondary target ID affected by last conduction pulse (for rendering feedback). */
  lastSecondaryTargetId: string | null;
  /** Timestamp (simTimeSec) when last transmuted, if any. */
  transmutedAtSimTime: number | null;
  /** Active visual/audio feedback pulse timer (freezes on pause). */
  pulseTimer: number;
  /** Optional local structural damage override when no EnvironmentalState cell is mutated yet. */
  localStructuralDamage?: number;
}

export interface MaterialInspectionReport {
  targetId: string;
  label: string;
  materialId: VoxelMaterialId;
  materialName: string;
  process: ExperimentalMaterialProcess | 'none';
  hardness: number;
  fractureResistance: number;
  resonanceAffinity: number;
  electricalConductivity: number;
  alchemicalEssence: string;
  envConditions: EnvConditions;
  state: TransmutationMaterialState;
  hp: number;
  maxHp: number;
  eligibility: TargetEligibility;
  resourceCost: number;
  canAfford: boolean;
  expectedOutcome: string;
  secondaryPreview: string | null;
  reason: string;
}

export interface TransmutationCommand {
  commandId: string;
  targetId: string;
  process?: TransmutationProcess;
  sourceActor?: string;
  /** Optional armed experimental preparation to consume atomically on success. */
  preparationId?: PreparationId;
  issuedAtSimTime: number;
}

export type ResonanceEventKind =
  | 'transmutation_applied'
  | 'transmutation_rejected'
  | 'target_damaged'
  | 'target_fractured'
  | 'conduction_pulse'
  | 'crystal_discharged';

export interface ResonanceEvent {
  eventId: string;
  seq: number;
  simTimeSec: number;
  kind: ResonanceEventKind;
  commandId?: string;
  sourceActor: string;
  sourceMaterial: VoxelMaterialId;
  targetId: string;
  materialId: VoxelMaterialId;
  process?: TransmutationProcess;
  previousState: TransmutationMaterialState;
  resultingState: TransmutationMaterialState;
  resourceSpent: number;
  damageApplied?: number;
  remainingHp?: number;
  secondaryTargetId?: string;
  secondaryOutcome?: string;
  modifiers?: string[];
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
    | 'rejected_no_recipient'
    | 'rejected_insufficient_resource';
  resourceSpent: number;
  remainingResource: number;
  target: ResonanceTargetState | null;
  event: ResonanceEvent | null;
  secondaryEvent: ResonanceEvent | null;
  message: string;
}

export interface SerializedResonanceState {
  version: 2;
  simTimeSec: number;
  borrowedResonance: number;
  nextEventSeq: number;
  appliedCommandIds: string[];
  queuedCommands?: TransmutationCommand[];
  targets: ResonanceTargetState[];
  events: ResonanceEvent[];
}

const FIXED_SIM_STEP_CAP_SEC = 0.05;

export function readEnvConditions(
  envState: EnvironmentalState | null | undefined,
  simX: number,
  simZ: number,
  localDamageOverride = 0
): EnvConditions {
  if (!envState) {
    return {
      moisture: 0,
      temperature: 0,
      structuralDamage: localDamageOverride,
      residue: 'none',
    };
  }
  const cell = envState.getCell(simX, simZ);
  return {
    moisture: cell ? Math.max(cell.moisture, envState.getAmbientMoisture()) : envState.getAmbientMoisture(),
    temperature: cell ? cell.temperature : 0,
    structuralDamage: Math.max(localDamageOverride, cell ? cell.structuralDamage : 0),
    residue: cell ? cell.residue : 'none',
  };
}

/**
 * Pure deterministic eligibility rule reading directly from `MATERIAL_REGISTRY`
 * and live `EnvConditions`. No hardcoded prop names anywhere in the rules.
 */
export function evaluateMaterialProcess(
  target: Pick<ResonanceTargetState, 'materialId' | 'transmutable' | 'state'>,
  env: EnvConditions,
  requestedProcess?: ExperimentalMaterialProcess
): {
  process: ExperimentalMaterialProcess | 'none';
  eligibility: TargetEligibility;
  damageMultiplier: number;
  modifiers: string[];
  reason: string;
} {
  if (!target.transmutable) {
    return {
      process: 'none',
      eligibility: 'invalid',
      damageMultiplier: 1,
      modifiers: [],
      reason: 'Ineligible target — bound outside acoustic transmutation rules.',
    };
  }

  if (target.state === 'fractured') {
    return {
      process: 'none',
      eligibility: 'exhausted',
      damageMultiplier: 1,
      modifiers: [],
      reason: 'Target is already fractured.',
    };
  }

  if (target.state === 'brittle' || target.state === 'conducting' || target.state === 'amplifying' || target.state === 'desiccated') {
    return {
      process: requestedProcess ?? 'none',
      eligibility: 'exhausted',
      damageMultiplier: 1,
      modifiers: [],
      reason: `Target is already ${target.state}.`,
    };
  }

  if (target.state === 'charged' && (requestedProcess === 'store' || !requestedProcess)) {
    const defC = getMaterialDef(target.materialId);
    const ruleC = getMaterialInteractionRule(target.materialId);
    if (ruleC?.process === 'store') {
      return {
        process: 'store',
        eligibility: 'eligible',
        damageMultiplier: 1,
        modifiers: ['crystal_partial_charge'],
        reason: `${defC.name} can store another charge up to capacity ${ruleC.storageCapacity ?? EXPERIMENTAL_CRYSTAL_CAPACITY}.`,
      };
    }
  }

  const def = getMaterialDef(target.materialId);
  const rule = getMaterialInteractionRule(target.materialId);
  if (!rule || !rule.implemented) {
    return {
      process: rule?.process ?? 'none',
      eligibility: 'invalid',
      damageMultiplier: 1,
      modifiers: [],
      reason: rule
        ? `${def.name} (${rule.process}) is reserved as a data extension point.`
        : `${def.name} has no valid resonance interaction.`,
    };
  }

  if (requestedProcess && requestedProcess !== rule.process) {
    return {
      process: requestedProcess,
      eligibility: 'invalid',
      damageMultiplier: 1,
      modifiers: [],
      reason: `${def.name} does not accept '${requestedProcess}' (supports '${rule.process}').`,
    };
  }

  const modifiers: string[] = [];

  if (rule.process === 'embrittle') {
    const wet = env.moisture >= (rule.moistureThreshold ?? 0.6);
    if (wet) {
      modifiers.push('wet_timber_dampened');
      return {
        process: 'embrittle',
        eligibility: 'eligible',
        damageMultiplier: EXPERIMENTAL_WET_TIMBER_MULTIPLIER,
        modifiers,
        reason: `Wet ${def.name} dampens Embrittle (moisture ${env.moisture.toFixed(2)}): 1.5× attack damage instead of 2×.`,
      };
    }
    return {
      process: 'embrittle',
      eligibility: 'eligible',
      damageMultiplier: EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER,
      modifiers,
      reason: `Dry ${def.name} accepts Embrittle: takes 2× attack damage.`,
    };
  }

  if (rule.process === 'fracture') {
    const damaged = env.structuralDamage >= (rule.damagedThreshold ?? 0.35);
    const saturated = env.moisture >= (rule.moistureThreshold ?? 0.6);
    if (damaged) modifiers.push('damaged_masonry_vulnerable');
    if (saturated) modifiers.push('moisture_weakened_masonry');
    if (damaged || saturated) {
      return {
        process: 'fracture',
        eligibility: 'eligible',
        damageMultiplier: EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER,
        modifiers,
        reason: `Vulnerable ${def.name} accepts Fracture (${modifiers.join(', ')}): takes 2× attack damage.`,
      };
    }
    return {
      process: 'fracture',
      eligibility: 'resistant',
      damageMultiplier: 1,
      modifiers: [],
      reason: `Intact ${def.name} resists Fracture (needs structuralDamage >= 0.35 or moisture >= 0.60).`,
    };
  }

  if (rule.process === 'conduct') {
    if (def.electricalConductivity >= 0.5) {
      return {
        process: 'conduct',
        eligibility: 'eligible',
        damageMultiplier: 1,
        modifiers: env.moisture >= 0.5 ? ['damp_surface_conduction'] : [],
        reason: `${def.name} conducts a controlled resonance pulse to 1 compatible nearby target.`,
      };
    }
    return {
      process: 'conduct',
      eligibility: 'resistant',
      damageMultiplier: 1,
      modifiers: [],
      reason: `${def.name} conductivity (${def.electricalConductivity.toFixed(2)}) is too low.`,
    };
  }

  if (rule.process === 'amplify') {
    return {
      process: 'amplify',
      eligibility: 'eligible',
      damageMultiplier: 1,
      modifiers: ['bounded_non_recursive_1.25x'],
      reason: `${def.name} amplifies one compatible resonance event by ${rule.amplificationFactor ?? 1.25}× (non-recursive).`,
    };
  }

  if (rule.process === 'desiccate') {
    return {
      process: 'desiccate',
      eligibility: 'eligible',
      damageMultiplier: 1.5,
      modifiers: env.moisture >= 0.5 ? ['damp_vegetation_drying'] : ['moisture_reduced'],
      reason: `${def.name} dries out (-0.50 moisture) and takes 1.5× attack damage for ${rule.durationSec ?? EXPERIMENTAL_DESICCATE_DURATION_SEC}s.`,
    };
  }

  if (rule.process === 'store') {
    return {
      process: 'store',
      eligibility: 'eligible',
      damageMultiplier: 1,
      modifiers: ['crystal_bounded_storage'],
      reason: `${def.name} stores 1 Borrowed Resonance charge (capacity ${rule.storageCapacity ?? EXPERIMENTAL_CRYSTAL_CAPACITY}) for later discharge.`,
    };
  }

  return {
    process: rule.process,
    eligibility: 'invalid',
    damageMultiplier: 1,
    modifiers: [],
    reason: `${def.name} has no active handler.`,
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

  /**
   * Seeds the Mossbound Tollhouse Phase II prototype targets:
   * - Timber barricade (eligible embrittle)
   * - Stone waystone pylon (resistant intact; eligible fracture when damaged/wet!)
   * - Conductive iron relay (conducts 1 bounded pulse to nearest compatible target!)
   * - Non-transmutable iron marker (invalid target rejection demo)
   */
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
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
      localStructuralDamage: 0,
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
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
      localStructuralDamage: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_IRON_TARGET_ID,
      label: 'Iron Conduit Relay',
      materialId: VoxelMaterialId.Iron,
      simX: baseX + 244,
      simY: baseY,
      simZ: baseZ - 6,
      transmutable: true,
      hp: 99,
      maxHp: 99,
      state: 'intact',
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
      localStructuralDamage: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_INVALID_TARGET_ID,
      label: 'Sealed Survey Marker',
      materialId: VoxelMaterialId.Iron,
      simX: baseX + 356,
      simY: baseY,
      simZ: baseZ - 8,
      transmutable: false,
      hp: 99,
      maxHp: 99,
      state: 'intact',
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
      localStructuralDamage: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_BRONZE_TARGET_ID,
      label: 'Bronze Resonator Plate',
      materialId: VoxelMaterialId.Bronze,
      simX: baseX + 520,
      simY: baseY,
      simZ: baseZ - 12,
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
      localStructuralDamage: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_VEGETATION_TARGET_ID,
      label: 'Moss Bramble Cluster',
      materialId: VoxelMaterialId.Vegetation,
      simX: baseX + 636,
      simY: baseY,
      simZ: baseZ - 6,
      transmutable: true,
      hp: 3,
      maxHp: 3,
      state: 'intact',
      damageMultiplier: 1,
      conductTimer: 0,
      lastSecondaryTargetId: null,
      transmutedAtSimTime: null,
      pulseTimer: 0,
      localStructuralDamage: 0,
    });
    this.registerTarget({
      targetId: TOLLHOUSE_CRYSTAL_TARGET_ID,
      label: 'Aether Quartz Prism',
      materialId: VoxelMaterialId.Crystal,
      simX: baseX + 756,
      simY: baseY,
      simZ: baseZ - 10,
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
      localStructuralDamage: 0,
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

  public getQueuedCommands(): readonly TransmutationCommand[] {
    return this.queuedCommands;
  }

  public queueCommand(cmd: TransmutationCommand) {
    this.queuedCommands.push({ ...cmd });
  }

  public flushQueuedCommands(envState?: EnvironmentalState | null): TransmutationResult[] {
    if (this.paused || this.queuedCommands.length === 0) return [];
    const batch = this.queuedCommands.splice(0, this.queuedCommands.length);
    return batch.map((cmd) => this.executeCommand(cmd, envState));
  }

  /**
   * Advances simulation-owned timers deterministically using bounded substeps.
   * Respects pause immediately while leaving read-only inspection fully available.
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
        if (target.conductTimer > 0) {
          target.conductTimer = Math.max(0, target.conductTimer - h);
          if (target.conductTimer === 0) {
            if (target.state === 'conducting') {
              target.state = 'intact';
              target.lastSecondaryTargetId = null;
            } else if (target.state === 'amplifying') {
              target.state = 'intact';
              target.amplificationFactor = 1;
            } else if (target.state === 'desiccated') {
              target.state = 'intact';
              target.damageMultiplier = 1;
            } else if (target.state === 'charged') {
              // Stored resonance dissipates cleanly when crystal retention expires (never duplicates!)
              target.storedCharges = 0;
              target.state = 'intact';
            }
          }
        }
      }
      remaining -= h;
    }
  }

  /**
   * Deterministic secondary target selection for bounded single-hop Iron conductivity.
   * Tie-breaking: shortest 3D distance, then lexicographically ascending `targetId`.
   * Excludes self, non-transmutable props, fractured props, and other conductors (no chains!).
   */
  public findConductionTarget(
    source: ResonanceTargetState,
    envState?: EnvironmentalState | null,
    bonusRadiusPx = 0
  ): ResonanceTargetState | null {
    const rule = getMaterialInteractionRule(source.materialId);
    const maxR = (rule?.maxConductionRadiusPx ?? 260) + Math.max(0, bonusRadiusPx);

    let best: ResonanceTargetState | null = null;
    let bestDist = Infinity;

    for (const candidate of this.targets.values()) {
      if (candidate.targetId === source.targetId) continue;
      if (!candidate.transmutable || candidate.state === 'fractured') continue;
      const candRule = getMaterialInteractionRule(candidate.materialId);
      if (!candRule || !candRule.implemented || candRule.process === 'conduct') continue;
      const env = readEnvConditions(
        envState,
        candidate.simX,
        candidate.simZ,
        candidate.localStructuralDamage ?? 0
      );
      const evalRes = evaluateMaterialProcess(candidate, env);
      if (evalRes.eligibility !== 'eligible') continue;

      const d = Math.hypot(
        candidate.simX - source.simX,
        candidate.simY - source.simY,
        candidate.simZ - source.simZ
      );
      if (d > maxR) continue;
      if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && (!best || candidate.targetId < best.targetId))) {
        best = candidate;
        bestDist = d;
      }
    }
    return best;
  }

  /** Read-only material inspection (always works, including while paused!). */
  public inspectTarget(
    targetId: string,
    envState?: EnvironmentalState | null
  ): MaterialInspectionReport | null {
    const target = this.targets.get(targetId);
    if (!target) return null;
    const def = getMaterialDef(target.materialId);
    const env = readEnvConditions(
      envState,
      target.simX,
      target.simZ,
      target.localStructuralDamage ?? 0
    );
    const evalRes = evaluateMaterialProcess(target, env);
    const rule = getMaterialInteractionRule(target.materialId);
    const processCost = rule?.baseResourceCost ?? 0;
    const resourceCost = evalRes.eligibility === 'eligible' ? processCost : 0;
    const canAfford = this.borrowedResonance >= resourceCost;

    let expectedOutcome = 'No change (0 resonance spent)';
    let secondaryPreview: string | null = null;

    if (target.state === 'fractured') {
      expectedOutcome = 'Exhausted — fractured';
    } else if (target.state === 'brittle') {
      expectedOutcome = `Brittle (${target.damageMultiplier}× dmg) — ${target.hp} HP remaining`;
    } else if (target.state === 'conducting') {
      expectedOutcome = `Conducting (${target.conductTimer.toFixed(1)}s left)`;
    } else if (evalRes.eligibility === 'eligible') {
      if (evalRes.process === 'embrittle') {
        const hitsAfter = Math.ceil(target.hp / evalRes.damageMultiplier);
        expectedOutcome = `${def.name} → Brittle: ${target.hp} hits → ${hitsAfter} hits`;
      } else if (evalRes.process === 'fracture') {
        const hitsAfter = Math.ceil(target.hp / evalRes.damageMultiplier);
        expectedOutcome = `${def.name} → Fissured: ${target.hp} hits → ${hitsAfter} hits`;
      } else if (evalRes.process === 'conduct') {
        const sec = this.findConductionTarget(target, envState);
        expectedOutcome = sec
          ? `Conducts 1 pulse → ${sec.label}`
          : 'No compatible nearby target in range (260px)';
        secondaryPreview = sec ? sec.targetId : null;
      }
    } else if (evalRes.eligibility === 'resistant') {
      expectedOutcome = 'Resistant — 0 resonance spent';
    } else {
      expectedOutcome = 'Invalid target — 0 resonance spent';
    }

    return {
      targetId: target.targetId,
      label: target.label,
      materialId: target.materialId,
      materialName: def.name,
      process: evalRes.process,
      hardness: def.hardness,
      fractureResistance: def.fractureResistance,
      resonanceAffinity: def.resonanceAffinity,
      electricalConductivity: def.electricalConductivity,
      alchemicalEssence: def.alchemicalEssence ?? 'none',
      envConditions: env,
      state: target.state,
      hp: target.hp,
      maxHp: target.maxHp,
      eligibility: evalRes.eligibility,
      resourceCost,
      canAfford,
      expectedOutcome,
      secondaryPreview,
      reason: evalRes.reason,
    };
  }

  /**
   * Executes a validated, atomic transmutation command with pause & duplicate protection.
   * Consumes optional `preparationId` atomically ONLY on success.
   */
  public executeCommand(
    cmd: TransmutationCommand,
    envState?: EnvironmentalState | null,
    alchemy?: AlchemyEconomy | null
  ): TransmutationResult {
    const actor = cmd.sourceActor ?? 'alina';

    if (this.paused) {
      return {
        status: 'rejected_paused',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: this.getTarget(cmd.targetId) ?? null,
        event: null,
        secondaryEvent: null,
        message: 'Simulation paused — direct mutations rejected (inspection and queueing remain available).',
      };
    }

    if (this.appliedCommandIds.has(cmd.commandId)) {
      return {
        status: 'rejected_duplicate',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: this.getTarget(cmd.targetId) ?? null,
        event: null,
        secondaryEvent: null,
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
        secondaryEvent: null,
        message: `Unknown target '${cmd.targetId}'.`,
      };
    }

    const prevState = target.state;
    const env = readEnvConditions(
      envState,
      target.simX,
      target.simZ,
      target.localStructuralDamage ?? 0
    );
    const evalRes = evaluateMaterialProcess(target, env, cmd.process);

    if (target.state === 'fractured') {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        sourceActor: actor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        process: cmd.process,
        previousState: prevState,
        resultingState: target.state,
        resourceSpent: 0,
        reason: 'already_fractured',
      });
      return {
        status: 'rejected_fractured',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        secondaryEvent: null,
        message: `${target.label} is already fractured.`,
      };
    }

    if (
      target.state === 'brittle' ||
      target.state === 'conducting' ||
      target.state === 'amplifying' ||
      target.state === 'desiccated'
    ) {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        sourceActor: actor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        process: cmd.process,
        previousState: prevState,
        resultingState: target.state,
        resourceSpent: 0,
        reason: `already_${target.state}`,
      });
      return {
        status: 'rejected_already_transmuted',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        secondaryEvent: null,
        message: `${target.label} is already ${target.state}.`,
      };
    }

    if (evalRes.eligibility === 'resistant') {
      target.pulseTimer = 0.45;
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        sourceActor: actor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        process: evalRes.process === 'none' ? undefined : evalRes.process,
        previousState: prevState,
        resultingState: target.state,
        resourceSpent: 0,
        modifiers: evalRes.modifiers,
        reason: 'resistant',
      });
      return {
        status: 'rejected_resistant',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        secondaryEvent: null,
        message: evalRes.reason,
      };
    }

    if (evalRes.eligibility === 'invalid') {
      target.pulseTimer = 0.35;
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        sourceActor: actor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        process: evalRes.process === 'none' ? undefined : evalRes.process,
        previousState: prevState,
        resultingState: target.state,
        resourceSpent: 0,
        reason: 'invalid_target',
      });
      return {
        status: 'rejected_invalid',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        secondaryEvent: null,
        message: evalRes.reason,
      };
    }

    const rule = getMaterialInteractionRule(target.materialId);
    const processCost = rule?.baseResourceCost ?? 0;

    // Resolve optional armed experimental preparation modifiers (consumed ONLY when applicable!).
    const prepRecipe =
      cmd.preparationId && alchemy && alchemy.getPreparationCount(cmd.preparationId) > 0
        ? PREPARATION_RECIPES[cmd.preparationId]
        : null;
    const processHasDuration =
      evalRes.process === 'conduct' ||
      evalRes.process === 'amplify' ||
      evalRes.process === 'desiccate' ||
      evalRes.process === 'store';
    const prepRadiusBonus =
      evalRes.process === 'conduct' ? (prepRecipe?.conductionRadiusBonusPx ?? 0) : 0;
    const prepDurationBonus = processHasDuration ? (prepRecipe?.durationBonusSec ?? 0) : 0;
    const prepDamageBonus =
      evalRes.process === 'embrittle' || evalRes.process === 'fracture'
        ? (prepRecipe?.damageMultiplierBonus ?? 0)
        : 0;

    if (evalRes.process === 'conduct') {
      const recipient = this.findConductionTarget(target, envState, prepRadiusBonus);
      if (!recipient) {
        target.pulseTimer = 0.35;
        const ev = this.pushEvent({
          kind: 'transmutation_rejected',
          commandId: cmd.commandId,
          sourceActor: actor,
          sourceMaterial: target.materialId,
          targetId: target.targetId,
          materialId: target.materialId,
          process: 'conduct',
          previousState: prevState,
          resultingState: target.state,
          resourceSpent: 0,
          reason: 'no_valid_recipient',
        });
        return {
          status: 'rejected_no_recipient',
          resourceSpent: 0,
          remainingResource: this.borrowedResonance,
          target: { ...target },
          event: ev,
          secondaryEvent: null,
          message: `No compatible target in range for ${target.label} (0 resonance spent).`,
        };
      }
    }

    if (this.borrowedResonance < processCost) {
      const ev = this.pushEvent({
        kind: 'transmutation_rejected',
        commandId: cmd.commandId,
        sourceActor: actor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        process: evalRes.process === 'none' ? undefined : evalRes.process,
        previousState: prevState,
        resultingState: target.state,
        resourceSpent: 0,
        reason: 'insufficient_resource',
      });
      return {
        status: 'rejected_insufficient_resource',
        resourceSpent: 0,
        remainingResource: this.borrowedResonance,
        target: { ...target },
        event: ev,
        secondaryEvent: null,
        message: `Insufficient Borrowed Resonance (need ${processCost}, have ${this.borrowedResonance}).`,
      };
    }

    // Atomic expenditure using process-specific authoritative cost
    this.borrowedResonance -= processCost;
    this.appliedCommandIds.add(cmd.commandId);
    target.transmutedAtSimTime = this.simTimeSec;
    target.pulseTimer = 0.85;

    const appliedModifiers: string[] = [...evalRes.modifiers];
    let prepConsumed = false;
    if (prepRecipe && alchemy && (prepRadiusBonus > 0 || prepDurationBonus > 0 || prepDamageBonus > 0)) {
      prepConsumed = alchemy.consumePreparation(prepRecipe.id);
      if (prepConsumed) appliedModifiers.push(`prep:${prepRecipe.id}`);
    }

    // Consume one active Bronze amplification strictly once on a compatible non-amplify/non-store event!
    let bronzeBoost = 1;
    if (evalRes.process !== 'amplify' && evalRes.process !== 'store') {
      for (const other of this.targets.values()) {
        if (other.targetId !== target.targetId && other.state === 'amplifying' && other.conductTimer > 0) {
          bronzeBoost = other.amplificationFactor ?? 1.25;
          other.state = 'intact';
          other.conductTimer = 0;
          other.amplificationFactor = 1;
          appliedModifiers.push(`bronze_amplified_${bronzeBoost}x`);
          break; // Strictly non-recursive: consume at most ONE Bronze amplifier!
        }
      }
    }

    let secondaryEvent: ResonanceEvent | null = null;
    let secondaryTargetId: string | undefined;
    let secondaryOutcome: string | undefined;

    if (evalRes.process === 'conduct') {
      target.state = 'conducting';
      target.conductTimer = (rule?.durationSec ?? EXPERIMENTAL_CONDUCT_DURATION_SEC) + prepDurationBonus;
      // Bounded single-hop conduction to strictly ONE compatible nearby target!
      const sec = this.findConductionTarget(target, envState, prepRadiusBonus);
      if (sec) {
        const secPrev = sec.state;
        const secEnv = readEnvConditions(
          envState,
          sec.simX,
          sec.simZ,
          sec.localStructuralDamage ?? 0
        );
        const secEval = evaluateMaterialProcess(sec, secEnv);
        if (secEval.eligibility === 'eligible' && secEval.process !== 'none') {
          const secRule = getMaterialInteractionRule(sec.materialId);
          // Resolve secondary state strictly through its material-specific process!
          if (secEval.process === 'amplify') {
            sec.state = 'amplifying';
            sec.conductTimer = secRule?.durationSec ?? EXPERIMENTAL_AMPLIFY_DURATION_SEC;
            sec.amplificationFactor = secRule?.amplificationFactor ?? 1.25;
            secondaryOutcome = `amplify:${sec.amplificationFactor}x`;
          } else if (secEval.process === 'desiccate') {
            sec.state = 'desiccated';
            sec.conductTimer = secRule?.durationSec ?? EXPERIMENTAL_DESICCATE_DURATION_SEC;
            sec.damageMultiplier = +(secEval.damageMultiplier * bronzeBoost).toFixed(2);
            if (envState) envState.adjustCellMoisture(sec.simX, sec.simZ, -0.5);
            secondaryOutcome = `desiccate:${sec.damageMultiplier}x`;
          } else if (secEval.process === 'store') {
            const cap = secRule?.storageCapacity ?? EXPERIMENTAL_CRYSTAL_CAPACITY;
            const cur = sec.storedCharges ?? 0;
            if (cur >= cap) {
              // Incompatible/full crystal: skip secondary mutation without resource duplication.
              secondaryOutcome = undefined;
            } else {
              sec.state = 'charged';
              sec.storedCharges = cur + 1;
              sec.conductTimer = secRule?.durationSec ?? EXPERIMENTAL_CRYSTAL_DURATION_SEC;
              secondaryOutcome = `store:${sec.storedCharges}/${cap}`;
            }
          } else {
            // Timber (embrittle) or vulnerable Stone (fracture)
            sec.state = 'brittle';
            sec.damageMultiplier = +(secEval.damageMultiplier * bronzeBoost).toFixed(2);
            secondaryOutcome = `${secEval.process}:${sec.damageMultiplier}x`;
          }
          if (secondaryOutcome) {
            sec.transmutedAtSimTime = this.simTimeSec;
            sec.pulseTimer = 0.85;
            target.lastSecondaryTargetId = sec.targetId;
            secondaryTargetId = sec.targetId;
            secondaryEvent = this.pushEvent({
              kind: 'conduction_pulse',
              commandId: cmd.commandId,
              sourceActor: actor,
              sourceMaterial: target.materialId,
              targetId: sec.targetId,
              materialId: sec.materialId,
              process: secEval.process,
              previousState: secPrev,
              resultingState: sec.state,
              resourceSpent: 0,
              remainingHp: sec.hp,
              modifiers: [...appliedModifiers, ...secEval.modifiers, 'conducted_single_hop'],
              reason: `Conducted from ${target.targetId}`,
            });
          }
        }
      }
    } else if (evalRes.process === 'amplify') {
      target.state = 'amplifying';
      target.conductTimer = (rule?.durationSec ?? EXPERIMENTAL_AMPLIFY_DURATION_SEC) + prepDurationBonus;
      target.amplificationFactor = rule?.amplificationFactor ?? 1.25;
    } else if (evalRes.process === 'desiccate') {
      target.state = 'desiccated';
      target.conductTimer = (rule?.durationSec ?? EXPERIMENTAL_DESICCATE_DURATION_SEC) + prepDurationBonus;
      target.damageMultiplier = +(evalRes.damageMultiplier * bronzeBoost).toFixed(2);
      if (envState) {
        envState.adjustCellMoisture(target.simX, target.simZ, -0.5);
      }
    } else if (evalRes.process === 'store') {
      const cap = rule?.storageCapacity ?? EXPERIMENTAL_CRYSTAL_CAPACITY;
      const current = target.storedCharges ?? 0;
      if (current >= cap) {
        // Refund atomically — never exceed capacity or destroy Borrowed Resonance!
        this.borrowedResonance += processCost;
        this.appliedCommandIds.delete(cmd.commandId);
        return {
          status: 'rejected_already_transmuted',
          resourceSpent: 0,
          remainingResource: this.borrowedResonance,
          target: { ...target },
          event: null,
          secondaryEvent: null,
          message: `${target.label} is at full capacity (${current}/${cap}).`,
        };
      }
      target.storedCharges = current + processCost;
      target.state = 'charged';
      target.conductTimer = (rule?.durationSec ?? EXPERIMENTAL_CRYSTAL_DURATION_SEC) + prepDurationBonus;
    } else {
      target.state = 'brittle';
      target.damageMultiplier = +((evalRes.damageMultiplier + prepDamageBonus) * bronzeBoost).toFixed(2);
    }

    const ev = this.pushEvent({
      kind: 'transmutation_applied',
      commandId: cmd.commandId,
      sourceActor: actor,
      sourceMaterial: target.materialId,
      targetId: target.targetId,
      materialId: target.materialId,
      process: evalRes.process === 'none' ? undefined : evalRes.process,
      previousState: prevState,
      resultingState: target.state,
      resourceSpent: processCost,
      remainingHp: target.hp,
      secondaryTargetId,
      secondaryOutcome,
      modifiers: appliedModifiers,
      reason: evalRes.process,
    });

    const msg =
      evalRes.process === 'conduct'
        ? secondaryTargetId
          ? `${target.label} conducted resonance → ${secondaryTargetId} (${secondaryOutcome})!`
          : `${target.label} is conducting (${rule?.durationSec ?? EXPERIMENTAL_CONDUCT_DURATION_SEC}s); no compatible target in range.`
        : `${target.label} → ${target.state.toUpperCase()} (${target.damageMultiplier}× attack damage)!`;

    return {
      status: 'applied',
      resourceSpent: processCost,
      remainingResource: this.borrowedResonance,
      target: { ...target },
      event: ev,
      secondaryEvent,
      message: msg,
    };
  }

  /**
   * Controlled discharge of stored Borrowed Resonance from a Crystal target.
   * Strict conservation invariant: returns strictly what was stored (0 duplication!).
   */
  public dischargeCrystal(targetId: string, sourceActor = 'alina'): {
    released: number;
    remainingResource: number;
    event: ResonanceEvent | null;
  } {
    if (this.paused) {
      return { released: 0, remainingResource: this.borrowedResonance, event: null };
    }
    const target = this.targets.get(targetId);
    if (!target || target.materialId !== VoxelMaterialId.Crystal) {
      return { released: 0, remainingResource: this.borrowedResonance, event: null };
    }
    const stored = target.storedCharges ?? 0;
    if (stored <= 0) {
      return { released: 0, remainingResource: this.borrowedResonance, event: null };
    }
    const prevState = target.state;
    target.storedCharges = 0;
    target.conductTimer = 0;
    target.state = 'intact';
    this.borrowedResonance += stored;
    const ev = this.pushEvent({
      kind: 'crystal_discharged',
      sourceActor,
      sourceMaterial: target.materialId,
      targetId: target.targetId,
      materialId: target.materialId,
      process: 'store',
      previousState: prevState,
      resultingState: 'intact',
      resourceSpent: -stored,
      reason: `discharged_${stored}`,
    });
    return { released: stored, remainingResource: this.borrowedResonance, event: ev };
  }

  /**
   * Resolves a standard weapon strike against a target.
   * Also tracks `localStructuralDamage` so striking intact Stone eventually makes it vulnerable to Fracture!
   */
  public applyStandardAttack(targetId: string, baseDamage = 1, sourceActor = 'alina'): ResonanceEvent | null {
    if (this.paused) return null;
    const target = this.targets.get(targetId);
    if (!target || target.state === 'fractured' || !target.transmutable) return null;

    const prevState = target.state;
    const dmg =
      target.state === 'brittle' || target.state === 'desiccated'
        ? +(baseDamage * target.damageMultiplier).toFixed(2)
        : +baseDamage.toFixed(2);

    target.hp = Math.max(0, +(target.hp - dmg).toFixed(2));
    target.pulseTimer = 0.35;
    target.localStructuralDamage = Math.min(
      1,
      +(1 - target.hp / Math.max(1, target.maxHp)).toFixed(2)
    );

    if (target.hp <= 0) {
      target.state = 'fractured';
      return this.pushEvent({
        kind: 'target_fractured',
        sourceActor,
        sourceMaterial: target.materialId,
        targetId: target.targetId,
        materialId: target.materialId,
        previousState: prevState,
        resultingState: 'fractured',
        resourceSpent: 0,
        damageApplied: dmg,
        remainingHp: 0,
      });
    }

    return this.pushEvent({
      kind: 'target_damaged',
      sourceActor,
      sourceMaterial: target.materialId,
      targetId: target.targetId,
      materialId: target.materialId,
      previousState: prevState,
      resultingState: target.state,
      resourceSpent: 0,
      damageApplied: dmg,
      remainingHp: target.hp,
    });
  }

  private pushEvent(partial: Omit<ResonanceEvent, 'eventId' | 'seq' | 'simTimeSec'>): ResonanceEvent {
    const seq = this.nextEventSeq++;
    const ev: ResonanceEvent = {
      eventId: `res_ev_${seq}`,
      seq,
      simTimeSec: this.simTimeSec,
      ...partial,
    };
    this.events.push(ev);
    return ev;
  }

  public serialize(): SerializedResonanceState {
    return {
      version: 2,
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

export { DEFAULT_ENV_CONDITIONS };
