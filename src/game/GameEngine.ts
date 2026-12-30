import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  HERO_ORDER,
  playableHeroes,
  HERO_PROFILES,
  RARITY_COLORS,
  generateEquipmentLoot,
} from './data';
import { GamepadPoller, loadBindings, touchInput } from './controls';
import {
  CAMERA_VIEW_W,
  Hd2dSceneRenderer,
  type Hd2dBellShockwave,
} from './Hd2dSceneRenderer';
import {
  EnvironmentalState,
  resolveDefaultWeatherForTheme,
} from './rendering/EnvironmentalState';
import {
  BenchmarkRecorder,
  triggerTextDownload,
} from './rendering/BenchmarkRecorder';
import {
  applyTollBellUnlock,
  getSecretDoorPrompt,
  getTollBellPrompt,
  resolveSecretDoorInteraction,
  TOLLHOUSE_CRYPT_DOOR_ID,
  TOLLHOUSE_POSTERN_DOOR_ID,
  TOLLHOUSE_VAULT_DOOR_ID,
} from './TollBellProgression';
import { ResonanceSimulation } from './ResonanceSimulation';
import { AlchemyEconomy, type PreparationId, type ReagentId } from './AlchemyEconomy';
import {
  computeDamageSeverity,
  deriveScarSeed,
  makePersistentKey,
  PersistentWorldState,
  quantizeLocalCoord,
} from './PersistentWorldState';
import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import { CombatSimulation } from './combat/CombatSimulation';
import {
  evaluateCover,
  evaluateLineOfSight,
  rankEnemyCoverPositions,
  type TacticalTargetInput,
} from './TacticalEnvironment';
import { VoxelMaterialId } from './rendering/voxel/VoxelTypes';
import { resolveEquipmentVisualFromSave } from './rendering/character/ModularCharacter';
import {
  COURTYARD_Z_MAX,
  COURTYARD_Z_MIN,
  GROUND_Y,
  PhysicsWorld,
  resolveSolidMove,
  solidWorldProps,
  type PhysicsBody,
} from './PhysicsWorld';
import { getStageLoreTablets, getLoreTabletById, type WorldLoreTablet } from './lore';
import { computeHeroStats, getActiveSlot, xpForNextLevel } from './save';
import { sound } from './sound';
import { resolveDebugOverlayEnabled } from './debugOverlay';
import { getStageSpec, specPlatforms, specZoneBanner } from './stagespecs/stageSpec';
import type {
  Afterimage,
  ArtificialBellId,
  ComputedHeroStats,
  EnemyEntity,
  EnemyKind,
  EquipmentItem,
  FloatingNumber,
  GroundLootDrop,
  HeroAoeZone,
  HeroId,
  HudSnapshot,
  MaterialId,
  Particle,
  PlatformRect,
  PlayerAction,
  PlayerEntity,
  ProjectileEntity,
  RunDifficulty,
  SalvageOrb,
  SaveData,
  SlashArc,
  StageConfig,
  StageRank,
  StageRunSummary,
  UltimateStrikeVisual,
  WorldProp,
} from './types';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const GRAVITY = 1880;

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLiveXpGained: (xpAmount: number) => { leveledUp: boolean; newLevel: number };
  onLootCollected: (item: EquipmentItem) => void;
  onLoreDiscovered?: (tablet: WorldLoreTablet, isFirstTime: boolean) => void;
  onBellConsumed: (
    bellId: ArtificialBellId,
    nextBells: Record<ArtificialBellId, number>,
    nextEquipped: ArtificialBellId
  ) => void;
  onBellFoundInStage: (bellId: ArtificialBellId) => void;
  onBellEquippedChange: (nextEquipped: ArtificialBellId) => void;
  onStageEnd: (summary: StageRunSummary) => void;
  onPauseToggle: () => void;
  onOpenGearDrawer: () => void;
}

interface EncounterZone {
  triggerX: number;
  banner: string;
  triggered: boolean;
  wave2Spawned?: boolean;
  hasWave2?: boolean;
  cleared: boolean;
  isBossZone?: boolean;
}

export class GameEngine {
  private mountEl: HTMLElement;
  private renderer: Hd2dSceneRenderer;
  private envState = new EnvironmentalState();
  private resonanceSim = new ResonanceSimulation();
  private alchemyEconomy = new AlchemyEconomy();
  private persistentWorld = new PersistentWorldState(`slot_${getActiveSlot()}`);
  private envRecovery = new EnvironmentalRecovery();
  /** Volume VII Phase I: Shared deterministic combat simulation (real-time / tactical pause / discrete turn). */
  private tacticalPaused = false;
  private combatSim = new CombatSimulation({
    encounterId: 'tollhouse_courtyard_enc',
    seed: 0x51a7be11,
    ownsEnvClock: false,
  });
  public getCombatSimulation(): CombatSimulation {
    return this.combatSim;
  }
  public isTacticalPaused(): boolean {
    return this.tacticalPaused;
  }
  public setTacticalPaused(paused: boolean) {
    if (this.tacticalPaused === paused) return;
    this.tacticalPaused = paused;
    this.envRecovery.setPaused(paused || this.paused);
    this.combatSim.setPaused(paused || this.paused);
    if (paused) {
      this.syncActorsIntoCombatSim();
      this.keys.clear();
    }
    this.emitHud();
  }
  /**
   * Mirrors live player, active enemies, and resonance structures into shared CombatSimulation
   * WITHOUT resetting live cooldowns, committed windups, active actions, or pending orders!
   * Also prunes stale defeated/removed actors and structures cleanly.
   */
  /** Development-only party override for isolated Mossbound Tollhouse testing (NEVER mutates SaveData). */
  public setUseAuthoredDamage(enabled: boolean) {
    this.renderer.setUseAuthoredDamage(enabled);
  }
  private devPartyOverride: HeroId[] | null = null;
  private devSavedSnapshot: {
    persistentWorld: ReturnType<PersistentWorldState['serialize']>;
    envRecovery: ReturnType<EnvironmentalRecovery['serialize']>;
    saveJson: string;
    stageGold: number;
    stageXp: number;
    stageEchoes: number;
    enemiesDefeated: number;
    chestsOpened: number;
    materialsFoundJson: string;
    relicRecovered: string | null;
    maxCombo: number;
    damageTaken: number;
    secretsFound: number;
    loreFoundThisRun: number;
    bellsUsedThisRunJson: string;
    bellFoundThisRun: ArtificialBellId | null;
    lootDropsJson: string;
  } | null = null;
  public isDevEncounterActive(): boolean {
    return this.devPartyOverride !== null;
  }
  public setDevPartyOverride(heroes: HeroId[] | null) {
    if (heroes && !this.devPartyOverride) {
      // Capture isolated rollback snapshot (including ALL encounter-local counters!) before entering dev encounter
      this.devSavedSnapshot = {
        persistentWorld: this.persistentWorld.serialize(),
        envRecovery: this.envRecovery.serialize(),
        saveJson: JSON.stringify(this.save),
        stageGold: this.stageGold,
        stageXp: this.stageXp,
        stageEchoes: this.stageEchoes,
        enemiesDefeated: this.enemiesDefeated,
        chestsOpened: this.chestsOpened,
        materialsFoundJson: JSON.stringify(this.materialsFound),
        relicRecovered: this.relicRecovered,
        maxCombo: this.maxCombo,
        damageTaken: this.damageTaken,
        secretsFound: this.secretsFound,
        loreFoundThisRun: this.loreFoundThisRun,
        bellsUsedThisRunJson: JSON.stringify(this.bellsUsedThisRun),
        bellFoundThisRun: this.bellFoundThisRun,
        lootDropsJson: JSON.stringify(this.lootDrops),
      };
      this.devPartyOverride = [...heroes];
    } else if (!heroes && this.devPartyOverride) {
      // Restore original campaign state & ALL encounter-local counters cleanly on exit
      if (this.devSavedSnapshot) {
        this.persistentWorld.restore(this.devSavedSnapshot.persistentWorld, {
          expectedSlotId: `slot_${getActiveSlot()}`,
        });
        this.envRecovery.restore(this.devSavedSnapshot.envRecovery);
        this.save = JSON.parse(this.devSavedSnapshot.saveJson) as SaveData;
        this.stageGold = this.devSavedSnapshot.stageGold;
        this.stageXp = this.devSavedSnapshot.stageXp;
        this.stageEchoes = this.devSavedSnapshot.stageEchoes;
        this.enemiesDefeated = this.devSavedSnapshot.enemiesDefeated;
        this.chestsOpened = this.devSavedSnapshot.chestsOpened;
        this.materialsFound = JSON.parse(this.devSavedSnapshot.materialsFoundJson);
        this.relicRecovered = this.devSavedSnapshot.relicRecovered;
        this.maxCombo = this.devSavedSnapshot.maxCombo;
        this.damageTaken = this.devSavedSnapshot.damageTaken;
        this.secretsFound = this.devSavedSnapshot.secretsFound;
        this.loreFoundThisRun = this.devSavedSnapshot.loreFoundThisRun;
        this.bellsUsedThisRun = JSON.parse(this.devSavedSnapshot.bellsUsedThisRunJson);
        this.bellFoundThisRun = this.devSavedSnapshot.bellFoundThisRun;
        this.lootDrops = JSON.parse(this.devSavedSnapshot.lootDropsJson);
        this.devSavedSnapshot = null;
      }
      this.devPartyOverride = null;
    } else {
      this.devPartyOverride = heroes ? [...heroes] : null;
    }
    this.syncActorsIntoCombatSim();
  }

  /**
   * Mirrors the EXPLICITLY DEPLOYED hero(es) — `[this.player.hero]` during normal campaign play
   * (eligibility checked via `playableHeroes(this.save)`), OR `this.devPartyOverride` during an
   * isolated development encounter (NEVER mutates `SaveData`, NEVER auto-deploys every unlocked hero!).
   * Clears orphaned pending commands whenever an actor leaves deployment.
   */
  public syncActorsIntoCombatSim() {
    const p = this.player;
    const eligibleSet = new Set<HeroId>(playableHeroes(this.save));
    const activeHeroId: HeroId = eligibleSet.has(p.hero) ? p.hero : 'alina';
    const deployed: HeroId[] = this.devPartyOverride
      ? [...this.devPartyOverride]
      : [activeHeroId];
    const deployedIds = new Set<string>(deployed);
    deployed.forEach((heroId, idx) => {
      const isLeader = heroId === activeHeroId;
      const prev = this.combatSim.getActor(heroId);
      const hp = this.heroHp[heroId];
      const stats = this.heroStats[heroId];
      const label = heroId.charAt(0).toUpperCase() + heroId.slice(1);
      const offsetX = isLeader ? p.x : (prev?.x ?? p.x - p.facing * (64 + idx * 24));
      const offsetZ = isLeader ? p.z : (prev?.z ?? p.z + idx * 18);
      this.combatSim.registerActor({
        actorId: heroId,
        team: 'player',
        label,
        x: offsetX,
        z: offsetZ,
        facing: p.facing,
        hp,
        maxHp: stats.maxHp,
        atk: stats.atk,
        moveSpeed: heroId === 'garren' ? 185 : 240,
        attackRange: 96,
        mp: this.heroMp[heroId],
        maxMp: stats.maxMp,
        cooldownSec: prev?.cooldownSec ?? 0,
        actionPhase: prev?.actionPhase ?? 'idle',
        activeCommandId: prev?.activeCommandId ?? null,
        activeCommandKind: prev?.activeCommandKind ?? null,
        activeTargetId: prev?.activeTargetId ?? null,
        actionTimerSec: prev?.actionTimerSec ?? 0,
        moveTargetX: prev?.moveTargetX ?? null,
        moveTargetZ: prev?.moveTargetZ ?? null,
        hitAppliedForAction: prev?.hitAppliedForAction ?? false,
        defeated: hp <= 0,
        companionStance: prev?.companionStance ?? (isLeader ? undefined : 'assist'),
      });
    });
    // Prune any non-deployed player actors AND clear their orphaned pending commands / MP reservations.
    for (const a of this.combatSim.getAllActors()) {
      if (a.team === 'player' && !deployedIds.has(a.actorId)) {
        this.combatSim.clearPendingCommands(a.actorId);
        this.combatSim.removeActor(a.actorId);
      }
    }
    const liveEnemyIds = new Set<string>();
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const aid = `${e.kind}_${e.id}`;
      liveEnemyIds.add(aid);
      const prevE = this.combatSim.getActor(aid);
      this.combatSim.registerActor({
        actorId: aid,
        team: 'enemy',
        label: e.name,
        x: e.x,
        z: e.z,
        facing: e.facing,
        hp: e.hp,
        maxHp: e.maxHp,
        atk: e.atk,
        moveSpeed: 132,
        attackRange: 96,
        mp: 0,
        maxMp: 0,
        cooldownSec: prevE?.cooldownSec ?? 0,
        actionPhase:
          prevE && prevE.actionPhase !== 'idle'
            ? prevE.actionPhase
            : e.state === 'windup'
              ? 'windup'
              : 'idle',
        activeCommandId: prevE?.activeCommandId ?? null,
        activeCommandKind: prevE?.activeCommandKind ?? null,
        activeTargetId: prevE?.activeTargetId ?? null,
        actionTimerSec:
          prevE && prevE.actionTimerSec > 0
            ? prevE.actionTimerSec
            : e.state === 'windup'
              ? Math.max(0, e.stateTimer)
              : 0,
        moveTargetX: prevE?.moveTargetX ?? null,
        moveTargetZ: prevE?.moveTargetZ ?? null,
        hitAppliedForAction: prevE?.hitAppliedForAction ?? false,
        defeated: false,
      });
    }
    for (const a of this.combatSim.getAllActors()) {
      if (a.team === 'enemy' && !liveEnemyIds.has(a.actorId)) {
        this.combatSim.removeActor(a.actorId);
      }
    }
    const liveStructIds = new Set<string>();
    for (const prop of this.props) {
      if (prop.kind !== 'resonanceTarget' || !prop.targetId) continue;
      liveStructIds.add(prop.targetId);
      this.combatSim.registerStructure({
        targetId: prop.targetId,
        materialId: (prop.materialId ?? VoxelMaterialId.Timber) as VoxelMaterialId,
        x: prop.x,
        z: prop.z ?? -32,
        hp: prop.hp,
        maxHp: prop.maxHp,
        destroyed: prop.opened || prop.materialState === 'fractured',
        vegetationStage: prop.vegetationStage,
      });
    }
    for (const s of this.combatSim.getAllStructures()) {
      if (!liveStructIds.has(s.targetId)) {
        this.combatSim.removeStructure(s.targetId);
      }
    }
  }

  /** Applies authoritative resolved CombatSimulation events directly to live GameEngine state once. */
  public flushCombatSimEvents() {
    this.applyCombatSimEvents();
    this.syncResonanceProps();
  }

  private applyCombatSimEvents() {
    const events = this.combatSim.consumeUnpresentedEvents();
    if (events.length === 0) return;
    const p = this.player;
    for (const ev of events) {
      if (ev.kind === 'damage_inflicted' && ev.targetId && typeof ev.amount === 'number') {
        // Generalized player-party HP sync (supports Alina and all future companions!)
        if ((HERO_ORDER as readonly string[]).includes(ev.targetId)) {
          const heroId = ev.targetId as HeroId;
          const prevHp = this.heroHp[heroId];
          if (prevHp > 0) {
            const nextHp = Math.max(0, prevHp - ev.amount);
            this.heroHp[heroId] = nextHp;
            this.damageTaken += ev.amount;
            sound.playHit(false);
            this.spawnFloatingNumber(p.x, p.y - 68, `-${ev.amount}`, '#f87171', false, p.z);
            this.spawnParticles(p.x, p.y - 40, '#f87171', 10, 'spark', p.z);
            if (nextHp <= 0 && heroId === p.hero) {
              this.finishStage(false);
            }
          }
          continue;
        }
        const enemy = this.enemies.find((e) => `${e.kind}_${e.id}` === ev.targetId);
        if (enemy && enemy.state !== 'dead') {
          this.damageEnemy(enemy, ev.amount, p.facing, false, ev.detail === 'crit', ev.detail === 'crit');
          continue;
        }
        const prop = this.props.find((o) => o.kind === 'resonanceTarget' && o.targetId === ev.targetId);
        if (prop && !prop.opened && prop.targetId) {
          const hitEv = this.resonanceSim.applyStandardAttack(prop.targetId, ev.amount);
          const updated = this.resonanceSim.getTarget(prop.targetId);
          if (updated) {
            prop.hp = updated.hp;
            prop.materialState = updated.state;
            prop.hitFlash = 0.16;
            const isDestroyed = hitEv?.kind === 'target_fractured' || updated.hp <= 0;
            if (prop.materialId === 1 || prop.materialId === 4) {
              const fracDmg = Math.max(0, Math.min(1, 1 - updated.hp / Math.max(1, updated.maxHp)));
              const severity = isDestroyed ? 'destroyed' : computeDamageSeverity(fracDmg);
              const scarSeed = prop.scarSeed ?? deriveScarSeed(prop.targetId);
              prop.damageSeverity = severity;
              prop.scarSeed = scarSeed;
              this.persistentWorld.recordChange({
                worldId: 'aressia',
                stageId: this.stage.id,
                roomId: 'courtyard',
                targetId: prop.targetId,
                kind: prop.materialId === 1 ? 'masonry' : 'timber_barricade',
                materialId: prop.materialId,
                authoredState: 'intact',
                currentState: isDestroyed ? 'fractured' : 'damaged',
                hp: updated.hp,
                maxHp: updated.maxHp,
                structuralDamage: +fracDmg.toFixed(2),
                severity,
                variationSeed: scarSeed,
                collisionBlocked: !isDestroyed,
                rewardClaimed: isDestroyed,
                logicalTimestampSec: this.worldTime,
                classification: 'persistent',
                recoveryPolicy: 'never',
              });
              this.save.persistentWorld = this.persistentWorld.serialize();
              this.envRecovery.registerOrUpdate({
                targetId: makePersistentKey('aressia', this.stage.id, 'courtyard', prop.targetId),
                materialId: prop.materialId,
                policy: 'gradual',
                delaySec: 0,
                decayRatePerSec: 0.008,
                residueIntensity: 1,
                debrisIntensity: 1,
                seamIntensity: updated.state === 'brittle' ? 1 : 0,
                structuralDamage: +fracDmg.toFixed(2),
              });
              this.save.environmentalRecovery = this.envRecovery.serialize();
            }
          }
          sound.playHit(false);
          this.spawnFloatingNumber(prop.x, prop.y - 52, `-${ev.amount}`, '#fde047', false, prop.z);
        }
      } else if (ev.kind === 'cover_destroyed' && ev.targetId) {
        const prop = this.props.find((o) => o.kind === 'resonanceTarget' && o.targetId === ev.targetId);
        if (prop && prop.targetId) {
          const rt = this.resonanceSim.getTarget(prop.targetId);
          if (rt && rt.state !== 'fractured') {
            this.resonanceSim.registerTarget({ ...rt, hp: 0, state: 'fractured', localStructuralDamage: 1 });
          }
          prop.hp = 0;
          prop.opened = true;
          prop.materialState = 'fractured';
          prop.damageSeverity = 'destroyed';
          if (prop.materialId === 1 || prop.materialId === 4) {
            const scarSeed = prop.scarSeed ?? deriveScarSeed(prop.targetId);
            prop.scarSeed = scarSeed;
            this.persistentWorld.recordChange({
              worldId: 'aressia',
              stageId: this.stage.id,
              roomId: 'courtyard',
              targetId: prop.targetId,
              kind: prop.materialId === 1 ? 'masonry' : 'timber_barricade',
              materialId: prop.materialId,
              authoredState: 'intact',
              currentState: 'fractured',
              hp: 0,
              maxHp: prop.maxHp,
              structuralDamage: 1,
              severity: 'destroyed',
              variationSeed: scarSeed,
              collisionBlocked: false,
              rewardClaimed: true,
              logicalTimestampSec: this.worldTime,
              classification: 'persistent',
              recoveryPolicy: 'never',
            });
            this.save.persistentWorld = this.persistentWorld.serialize();
            this.save.environmentalRecovery = this.envRecovery.serialize();
          }
          sound.playHit(true);
          this.spawnParticles(prop.x, prop.y - 28, '#7dd3fc', 18, 'spark', prop.z);
          this.spawnFloatingNumber(prop.x, prop.y - 56, 'BREACHED!', '#38bdf8', true, prop.z);
        }
      } else if (ev.kind === 'projectile_intercepted' && ev.targetId) {
        const prop = this.props.find((o) => o.kind === 'resonanceTarget' && o.targetId === ev.targetId);
        sound.playShieldClang();
        if (prop) {
          this.spawnFloatingNumber(prop.x, prop.y - 50, 'BLOCKED', '#cbd5e1', false, prop.z);
        }
      }
    }
    // Sync MP expenditure for ANY deployed party hero (not hardcoded to Alina!)
    for (const ev of events) {
      if (
        ev.kind === 'command_committed' &&
        ev.detail === 'use_ability' &&
        (HERO_ORDER as readonly string[]).includes(ev.sourceActorId)
      ) {
        const hid = ev.sourceActorId as HeroId;
        const simHero = this.combatSim.getActor(hid);
        if (simHero) this.heroMp[hid] = Math.min(this.heroMp[hid], simHero.mp);
      }
    }
  }
  private armedPreparation: PreparationId | null = null;
  private nextAlchemyCraftSeq = 1;
  private nextResonanceCmdSeq = 1;
  private benchmarkRecorder = new BenchmarkRecorder();
  private physics = new PhysicsWorld();
  private stage: StageConfig;
  private worldLength: number;
  private save: SaveData;
  private callbacks: EngineCallbacks;

  private frameHandle: { cancel: () => void } | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private paused = false;
  private ended = false;
  private hitstop = 0;
  private shakeTimer = 0;
  private shakeMag = 0;
  private hudEmitTimer = 0;
  private stepSnowTimer = 0;
  private enemySnowTimer = 0;

  private keys = new Set<string>();
  private gamepad = new GamepadPoller();
  private gpMoveX = 0;
  private gpMoveZ = 0;
  private gpJumpHeld = false;
  private gpSuppressUntilMs = 0;
  private usingGamepad = false;
  private trainingDrills: Array<{
    id: string;
    title: string;
    kbHint: string;
    gpHint: string;
    done: boolean;
  }> = [];
  private trainingMoved = false;
  private trainingDoubleJumped = false;
  private trainingSkillUsed = false;
  private trainingAoeUsed = false;
  private trainingBellUsed = false;
  private trainingRewardGiven = false;
  private jumpBuffer = 0;
  private attackBuffer = 0;
  private heavyBuffer = 0;
  private heavyIsAerialSpike = false;

  // Bell-Step Perfect Dodge, Counter-Riposte & Style Rank System
  private perfectDodgeWindow = 0;
  private counterReadyTimer = 0;
  private perfectDodgeFlash: { timer: number; duration: number } | null = null;
  private styleScore = 0;
  private recentMoveKeys: string[] = [];
  private lastMoveName: string | null = null;
  private lastMoveTimer = 0;

  // 3D Raycast Mouse Aiming State (gameplay plane + courtyard floor X/Z)
  private lastClientX = 640;
  private lastClientY = 360;
  private mouseWorldX = 480;
  private mouseWorldY = GROUND_Y - 72;
  private mouseFloorX = 480;
  private mouseFloorZ = 0;
  private mouseAimActive = false;

  // Dynamic Camera Zoom-Punch & Adaptive Audio Mode
  private camPunch = 0;
  private camPunchTarget = 0;
  private camPunchTimer = 0;
  private camPunchFocusX = 480;
  private camPunchFocusZ = 0;
  private currentMusicMode: 'explore' | 'combat' | 'boss' = 'explore';

  private heroStats: Record<HeroId, ComputedHeroStats>;
  private heroHp: Record<HeroId, number>;
  private heroMp: Record<HeroId, number>;
  private rations: number;

  // Custom Hero AOE & Resonance Ultimate Gauge (0..100)
  private aoeCooldown = 0;
  private aoeCooldownMax = 4.5;
  private ultCharge = 35; // Start expedition at 35% charge so players reach their first Ult briskly!
  private ultFlash: { color: string; timer: number; duration: number } | null = null;
  private aoeZones: HeroAoeZone[] = [];
  private ultimateStrikes: UltimateStrikeVisual[] = [];

  // Artificial Bell live combat inventory & active resonance buffs
  private artificialBells: Record<ArtificialBellId, number>;
  private equippedBell: ArtificialBellId;
  private bellCooldown = 0;
  private bellCooldownMax = 3.2;
  private bellCritBuffTimer = 0;
  private bellAegisTimer = 0;
  private activeBellWave: {
    x: number;
    y: number;
    z: number;
    color: string;
    glowColor: string;
    bellId: ArtificialBellId;
    timer: number;
    duration: number;
  } | null = null;
  private bellsUsedThisRun: Partial<Record<ArtificialBellId, number>> = {};
  private bellFoundThisRun: ArtificialBellId | null = null;

  private player: PlayerEntity;
  private cameraX = 0;

  private platforms: PlatformRect[] = [];
  private zones: EncounterZone[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private orbs: SalvageOrb[] = [];
  private groundLoot: GroundLootDrop[] = [];
  private props: WorldProp[] = [];
  private particles: Particle[] = [];
  private slashArcs: SlashArc[] = [];
  private floatingNumbers: FloatingNumber[] = [];
  private afterimages: Afterimage[] = [];

  private parentWorld: ReturnType<GameEngine['captureWorld']> | null = null;
  private secretRooms = new Map<number, ReturnType<GameEngine['captureWorld']>>();
  private activeSecretDoorId: number | null = null;
  private currentRoomName: string | null = null;
  private vaultChestIds = new Set<number>();
  private loreFoundThisRun = 0;

  private nextEntityId = 1;
  private linkCooldown = 0;
  private linkCooldownMax = 2.4;
  private linkChain = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;

  private stageGold = 0;
  private stageEchoes = 0;
  private stageXp = 0;
  private levelsGainedThisRun = 0;
  private enemiesDefeated = 0;
  private damageTaken = 0;
  private chestsOpened = 0;
  private totalChests = 0;
  private materialsFound: Partial<Record<MaterialId, number>> = {};
  private lootDrops: EquipmentItem[] = [];
  private relicRecovered: string | null = null;
  private difficulty: RunDifficulty = 'normal';
  private keysHeld = 0;
  private secretsFound = 0;
  private totalSecrets = 1;

  private zoneBanner: string | null = null;
  private zoneBannerTimer = 0;
  private recentToast: string | null = null;
  private recentToastTimer = 0;
  private goIndicatorTimer = 0;
  private interactPrompt: string | null = null;

  constructor(
    mountEl: HTMLElement,
    stage: StageConfig,
    save: SaveData,
    callbacks: EngineCallbacks,
    difficulty: RunDifficulty = 'normal'
  ) {
    this.mountEl = mountEl;
    this.stage = stage;
    this.difficulty = difficulty;
    this.worldLength = Math.round(stage.length * 1.24);
    this.save = save;
    this.callbacks = callbacks;

    this.heroStats = {
      alina: computeHeroStats(save, 'alina'),
      sareth: computeHeroStats(save, 'sareth'),
      garren: computeHeroStats(save, 'garren'),
      vespera: computeHeroStats(save, 'vespera'),
    };
    this.heroHp = {
      alina: this.heroStats.alina.maxHp,
      sareth: this.heroStats.sareth.maxHp,
      garren: this.heroStats.garren.maxHp,
      vespera: this.heroStats.vespera.maxHp,
    };
    this.heroMp = {
      alina: this.heroStats.alina.maxMp,
      sareth: this.heroStats.sareth.maxMp,
      garren: this.heroStats.garren.maxMp,
      vespera: this.heroStats.vespera.maxMp,
    };
    this.rations = save.rations;
    this.artificialBells = { ...save.artificialBells };
    this.equippedBell = save.equippedBell || 'stillchime';
    if ((this.artificialBells[this.equippedBell] || 0) <= 0) {
      const available = ARTIFICIAL_BELL_ORDER.find((id) => (this.artificialBells[id] || 0) > 0);
      if (available) this.equippedBell = available;
    }

    const swiftRank = save.skills.swiftRelief || 0;
    this.linkCooldownMax = Math.max(0.8, 2.4 * (1 - swiftRank * 0.18));

    this.player = {
      x: 240,
      y: GROUND_Y,
      z: 10,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: 1,
      grounded: true,
      jumpsRemaining: 2,
      airDashesRemaining: 1,
      coyoteTimer: 0.12,
      hero: 'alina',
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      airComboStep: 0,
      comboWindow: 0,
      invulnTimer: 0.4,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirZ: 0,
      hitIdsThisSwing: new Set(),
      animTime: 0,
    };
    this.cameraX = 0;

    this.buildStageLayout();
    const initT0 = performance.now();
    this.renderer = new Hd2dSceneRenderer(
      this.mountEl,
      this.stage,
      this.worldLength,
      this.platforms
    );
    this.envState.setWeather(resolveDefaultWeatherForTheme(this.stage.theme));
    this.renderer.setWeather(this.envState.getWeather());
    if (this.save.persistentWorld) {
      this.persistentWorld.restore(this.save.persistentWorld, {
        expectedSlotId: `slot_${getActiveSlot()}`,
      });
      this.applyPersistentRecordsToWorld();
    }
    if (this.save.environmentalRecovery) {
      this.envRecovery.restore(this.save.environmentalRecovery);
    }
    this.renderer.attachBenchmarkRecorder(this.benchmarkRecorder);
    this.benchmarkRecorder.recordInitialLoadMs(performance.now() - initT0);
    this.showBanner(`${stage.chapterLabel} · ${stage.name}`, 2.6);
    this.bindEvents();
    this.emitHud();
  }

  public syncSave(nextSave: SaveData) {
    this.save = nextSave;
    this.artificialBells = { ...nextSave.artificialBells };
    this.equippedBell = nextSave.equippedBell;

    const swiftRank = nextSave.skills.swiftRelief || 0;
    this.linkCooldownMax = Math.max(0.8, 2.4 * (1 - swiftRank * 0.18));

    for (const heroId of HERO_ORDER) {
      const oldMaxHp = this.heroStats[heroId].maxHp;
      const newStats = computeHeroStats(nextSave, heroId);
      this.heroStats[heroId] = newStats;
      if (newStats.maxHp > oldMaxHp && this.heroHp[heroId] > 0) {
        this.heroHp[heroId] = Math.min(
          newStats.maxHp,
          this.heroHp[heroId] + (newStats.maxHp - oldMaxHp)
        );
      } else {
        this.heroHp[heroId] = Math.min(newStats.maxHp, this.heroHp[heroId]);
      }
      this.heroMp[heroId] = Math.min(newStats.maxMp, this.heroMp[heroId]);
    }
    this.emitHud();
  }

  private studioTime = 0;
  private studioActive = false;

  public start() {
    if (new URLSearchParams(window.location.search).get('alina') === 'studio') {
      this.studioActive = true;
      this.renderer.setAlinaComparisonMode('foundry');
      this.updateInspectStudio({active:true, previewAnim:'attack', slowCombat:true, distance:8.2, rotationDeg:52});
    }
    this.currentMusicMode = 'explore';
    sound.setMusicMode('explore');
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.paused && !this.tacticalPaused && !this.ended) {
        if (this.studioActive) {
          const previous = this.studioTime;
          this.studioTime += dt;
          if (Math.floor(previous * 5) !== Math.floor(this.studioTime * 5)) this.emitHud();
        } else {
          this.update(dt);
        }
      }
      this.render();
      this.frameHandle = this.renderer.scheduleNextFrame(tick);
    };
    sound.startRuinAmbience();
    this.frameHandle = this.renderer.scheduleNextFrame(tick);
  }

  public destroy() {
    sound.stopRuinAmbience();
    this.frameHandle?.cancel();
    this.frameHandle = null;
    this.unbindEvents();
    this.renderer.dispose();
  }

  public setPaused(p: boolean) {
    const wasPaused = this.paused;
    this.paused = p;
    this.resonanceSim.setPaused(p);
    this.envRecovery.setPaused(p || this.tacticalPaused);
    this.combatSim.setPaused(p || this.tacticalPaused);
    if (!p && wasPaused) {
      const results = this.resonanceSim.flushQueuedCommands(this.envState);
      if (results.length > 0) this.syncResonanceProps();
    }
    if (p) {
      this.keys.clear();
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpJumpHeld = false;
    } else if (wasPaused) {
      this.gpSuppressUntilMs = performance.now() + 240;
      this.gamepad.poll();
    }
  }

  public triggerAction(
    action:
      | 'attack'
      | 'heavy'
      | 'skill'
      | 'aoe'
      | 'ult'
      | 'dash'
      | 'link'
      | 'jump'
      | 'heal'
      | 'bell'
      | 'cycleBell'
  ) {
    if (this.paused || this.tacticalPaused || this.ended) return;
    if (action === 'attack') this.attackBuffer = 0.18;
    else if (action === 'heavy') this.heavyBuffer = 0.2;
    else if (action === 'skill') this.trySkill();
    else if (action === 'aoe') this.tryCustomAoe();
    else if (action === 'ult') this.tryUltimate();
    else if (action === 'dash') this.tryDash();
    else if (action === 'link') this.tryCycleLinkSwap();
    else if (action === 'jump') this.jumpBuffer = 0.16;
    else if (action === 'heal') this.tryUseRation();
    else if (action === 'bell') this.tryRingArtificialBell();
    else if (action === 'cycleBell') this.cycleEquippedBell();
  }

  public swapToHero(targetHero: HeroId) {
    if (this.paused || this.tacticalPaused || this.ended) return;
    this.tryLinkSwap(targetHero);
  }

  public selectBell(bellId: ArtificialBellId) {
    this.equippedBell = bellId;
    this.callbacks.onBellEquippedChange(bellId);
    this.showToast(`Equipped ${ARTIFICIAL_BELLS[bellId].name}`, 1.4);
    this.emitHud();
  }

  // ==================== INPUT & 3D COURTYARD RAYCAST MOUSE AIMING ====================
  private refreshMouseProjection() {
    if (!this.mouseAimActive) return;
    const hit = this.renderer.screenToSim(this.lastClientX, this.lastClientY, this.player.z);
    if (hit) {
      this.mouseWorldX = hit.x;
      this.mouseWorldY = hit.y;
    }
    const floorHit = this.renderer.screenToCourtyardFloor(this.lastClientX, this.lastClientY);
    if (floorHit) {
      this.mouseFloorX = floorHit.x;
      this.mouseFloorZ = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, floorHit.z));
    }
  }

  private handleMouseMove = (e: MouseEvent) => {
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
    this.mouseAimActive = true;
    this.refreshMouseProjection();
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.paused || this.tacticalPaused || this.ended) return;
    this.handleMouseMove(e);
    if (e.button === 0) {
      if (
        this.mouseAimActive &&
        (this.player.hero === 'alina' || this.player.hero === 'garren') &&
        Math.abs(this.mouseWorldX - this.player.x) > 18
      ) {
        this.player.facing = this.mouseWorldX >= this.player.x ? 1 : -1;
      }
      if (e.shiftKey) {
        this.heavyBuffer = 0.2;
      } else {
        this.attackBuffer = 0.18;
      }
    } else if (e.button === 1) {
      e.preventDefault();
      this.tryCustomAoe();
    } else if (e.button === 2) {
      e.preventDefault();
      this.trySkill();
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) this.callbacks.onPauseToggle();
      return;
    }

    if (code === 'KeyI' || code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.callbacks.onOpenGearDrawer();
      return;
    }

    if (code === 'F7' && resolveDebugOverlayEnabled()) {
      e.preventDefault();
      if (!e.repeat) this.toggleGroundingDebug();
      return;
    }

    if (code === 'F8' && resolveDebugOverlayEnabled()) {
      e.preventDefault();
      if (!e.repeat) this.toggleInspectCamera();
      return;
    }

    if (code === 'F9' && resolveDebugOverlayEnabled()) {
      e.preventDefault();
      if (!e.repeat) this.toggleVolumetricBenchmark();
      return;
    }

    if (code === 'F10' && resolveDebugOverlayEnabled()) {
      e.preventDefault();
      if (!e.repeat) this.toggleAlinaVoxelComparison();
      return;
    }

    if (this.paused || this.tacticalPaused || this.ended) return;
    this.usingGamepad = false;

    const bind = loadBindings();
    if (!this.keys.has(code)) {
      if (code === bind.jump || code === 'Space') {
        this.jumpBuffer = 0.16;
      }
      if (code === bind.attack || code === 'KeyJ' || code === 'KeyZ') {
        this.attackBuffer = 0.22;
      }
      if (code === bind.heavy || code === 'KeyM' || code === 'KeyG') {
        this.heavyBuffer = 0.24;
      }
      if (code === bind.skill || code === 'KeyK' || code === 'KeyX') this.trySkill();
      if (code === bind.aoe || code === 'KeyU') this.tryCustomAoe();
      if (code === bind.ult || code === 'KeyV' || code === 'KeyO') this.tryUltimate();
      if (code === bind.bell || code === 'KeyR') this.tryRingArtificialBell();
      if (code === bind.cycleBell || code === 'KeyB') this.cycleEquippedBell();
      if (
        code === bind.dash ||
        code === 'KeyL' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'KeyC'
      ) {
        this.tryDash();
      }
      if (code === bind.linkSwap || code === 'KeyQ') this.tryCycleLinkSwap();
      if (code === 'Digit1') this.tryLinkSwap('alina');
      if (code === 'Digit2') this.tryLinkSwap('sareth');
      if (code === 'Digit3') this.tryLinkSwap('garren');
      if (code === 'Digit4') this.tryLinkSwap('vespera');
      if (code === bind.heal || code === 'KeyE' || code === 'KeyH') this.tryUseRation();
      if (code === bind.interact || code === 'KeyF' || code === 'Enter') {
        e.preventDefault();
        this.tryInteract();
      }
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.mountEl.addEventListener('mousemove', this.handleMouseMove);
    this.mountEl.addEventListener('mousedown', this.handleMouseDown);
    this.mountEl.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.mountEl.removeEventListener('mousemove', this.handleMouseMove);
    this.mountEl.removeEventListener('mousedown', this.handleMouseDown);
    this.mountEl.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private getMoveWish(): { wishX: number; wishZ: number } {
    const bind = loadBindings();
    const moveLeft = this.keys.has(bind.moveLeft) || this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const moveRight = this.keys.has(bind.moveRight) || this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const moveIn = this.keys.has(bind.moveUp) || this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const moveOut = this.keys.has(bind.moveDown) || this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const kx = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    const kz = (moveOut ? 1 : 0) - (moveIn ? 1 : 0);
    return {
      wishX: Math.abs(this.gpMoveX) > Math.abs(kx) ? this.gpMoveX : kx,
      wishZ: Math.abs(this.gpMoveZ) > Math.abs(kz) ? this.gpMoveZ : kz,
    };
  }

  private pollGamepadInputs() {
    const gp = this.gamepad.poll();
    // Touch feeds the same action layer: merge virtual presses into the
    // gamepad snapshot so every handler below serves both unchanged.
    for (const action of touchInput.consumeJustPressed()) gp.justPressed.add(action);
    if (performance.now() < this.gpSuppressUntilMs) {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpJumpHeld = false;
      return;
    }
    this.gpMoveX = Math.abs(touchInput.moveX) > Math.abs(gp.moveX) ? touchInput.moveX : gp.moveX;
    this.gpMoveZ = Math.abs(touchInput.moveZ) > Math.abs(gp.moveZ) ? touchInput.moveZ : gp.moveZ;
    this.gpJumpHeld = gp.jumpHeld || touchInput.isHeld('jump');

    if (gp.justPressed.has('pause')) {
      if (gp.connected) this.usingGamepad = true;
      this.callbacks.onPauseToggle();
      return;
    }
    if (this.paused || this.tacticalPaused || this.ended) return;

    if (
      Math.abs(gp.moveX) > 0.12 ||
      Math.abs(gp.moveZ) > 0.12 ||
      Math.abs(gp.aimX) > 0.2 ||
      Math.abs(gp.aimY) > 0.2 ||
      gp.justPressed.size > 0 ||
      gp.jumpHeld
    ) {
      if (gp.connected) this.usingGamepad = true;
    }

    // Right-stick twin-stick aiming for ranged heroes & AOEs
    if (Math.hypot(gp.aimX, gp.aimY) > 0.25) {
      this.mouseWorldX = this.player.x + gp.aimX * 260;
      this.mouseWorldY = this.player.y - 48 + gp.aimY * 220;
      this.mouseFloorX = this.player.x + gp.aimX * 240;
      this.mouseFloorZ = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, this.player.z + gp.aimY * 140));
      this.mouseAimActive = true;
    }

    // Check interact BEFORE jump so pressing A next to a chest/door/lore stele never jumps!
    let interacted = false;
    if (gp.justPressed.has('interact')) {
      interacted = this.tryInteract();
    }
    if (gp.justPressed.has('jump') && !interacted) this.jumpBuffer = 0.18;
    if (gp.justPressed.has('attack')) this.attackBuffer = 0.24;
    if (gp.justPressed.has('heavy')) this.heavyBuffer = 0.26;
    if (gp.justPressed.has('skill')) this.trySkill();
    if (gp.justPressed.has('aoe')) this.tryCustomAoe();
    if (gp.justPressed.has('ult')) this.tryUltimate();
    if (gp.justPressed.has('dash')) this.tryDash();
    if (gp.justPressed.has('bell')) this.tryRingArtificialBell();
    if (gp.justPressed.has('cycleBell')) this.cycleEquippedBell();
    if (gp.justPressed.has('linkSwap')) this.tryCycleLinkSwap();
    if (gp.justPressed.has('heal')) this.tryUseRation();
  }

  private getRangedAim(): {
    originX: number;
    originY: number;
    originZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    angle: number;
    vzRatio: number;
    aimFacing: 1 | -1;
  } {
    const p = this.player;
    const originX = p.x + p.facing * 24;
    const originY = p.y - 54;
    const originZ = p.z;

    // Smart lock/assist toward closest enemy in sight or mouse cursor in 3D!
    if (this.mouseAimActive) {
      this.refreshMouseProjection();
      const dx = this.mouseWorldX - p.x;
      const aimFacing: 1 | -1 = dx >= 0 ? 1 : -1;
      const ox = p.x + aimFacing * 24;
      const angle = Math.atan2(this.mouseWorldY - originY, this.mouseWorldX - ox);
      const horizDist = Math.max(80, Math.abs(this.mouseFloorX - ox));
      const vzRatio = Math.max(-0.55, Math.min(0.55, (this.mouseFloorZ - originZ) / horizDist));
      return {
        originX: ox,
        originY,
        originZ,
        targetX: this.mouseWorldX,
        targetY: this.mouseWorldY,
        targetZ: this.mouseFloorZ,
        angle,
        vzRatio,
        aimFacing,
      };
    }

    let bestEnemy: EnemyEntity | null = null;
    let bestDist = 600;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - p.x;
      if (dx * p.facing < -20) continue;
      const d = Math.hypot(dx, e.y - 46 - originY, (e.z - p.z) * 1.2);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = e;
      }
    }

    if (bestEnemy) {
      const tx = bestEnemy.x;
      const ty = bestEnemy.y - 46;
      const tz = bestEnemy.z;
      const angle = Math.atan2(ty - originY, tx - originX);
      const horizDist = Math.max(60, Math.abs(tx - originX));
      const vzRatio = Math.max(-0.55, Math.min(0.55, (tz - originZ) / horizDist));
      return {
        originX,
        originY,
        originZ,
        targetX: tx,
        targetY: ty,
        targetZ: tz,
        angle,
        vzRatio,
        aimFacing: p.facing,
      };
    }

    const angle = p.facing === 1 ? 0 : Math.PI;
    return {
      originX,
      originY,
      originZ,
      targetX: originX + p.facing * 260,
      targetY: originY,
      targetZ: originZ,
      angle,
      vzRatio: 0,
      aimFacing: p.facing,
    };
  }

  private getStyleRank(): HudSnapshot['styleRank'] {
    if (this.styleScore >= 175) return 'SS';
    if (this.styleScore >= 120) return 'S';
    if (this.styleScore >= 80) return 'A';
    if (this.styleScore >= 50) return 'B';
    if (this.styleScore >= 28) return 'C';
    if (this.styleScore >= 12 || this.comboCount >= 2) return 'D';
    return null;
  }

  private recordMoveStyle(moveKey: string, label: string, basePoints: number) {
    const lastIdx = this.recentMoveKeys.lastIndexOf(moveKey);
    const freshMult =
      lastIdx === -1
        ? 1.35
        : lastIdx === this.recentMoveKeys.length - 1
          ? 0.6
          : 0.9;
    this.styleScore = Math.min(260, this.styleScore + basePoints * freshMult);
    this.recentMoveKeys.push(moveKey);
    if (this.recentMoveKeys.length > 4) this.recentMoveKeys.shift();
    this.lastMoveName = label;
    this.lastMoveTimer = 1.65;
    this.comboTimer = Math.max(this.comboTimer, 3.4);
  }

  private getComboBranchHint(): string | null {
    const p = this.player;
    const gp = this.usingGamepad;
    const L = touchInput.active && !gp ? 'ATK' : gp ? 'X' : 'J';
    const H = touchInput.active && !gp ? 'HVY' : gp ? 'Y' : 'M';
    if (this.counterReadyTimer > 0) return `BELL-STEP READY [${L}/${H}]`;
    if (!p.grounded) {
      return p.airComboStep > 0 && p.airComboStep < 3
        ? `Air Juggle -> [${H}] Spike · [↓+${L}] Plunge`
        : `Air [${H}] Spike · [↓+${L}] Plunge`;
    }
    if (p.comboWindow <= 0) return null;
    if (p.comboStep === 1) return `${L}→${H} Guard Break`;
    if (p.comboStep === 2) return `${L}→${L}→${H} Crowd Branch`;
    if (p.comboStep === 3) return `${L}→${L}→${L}→${H} Execution · ${L} Launcher`;
    return null;
  }

  private markTrainingDrill(id: string) {
    if (!this.stage.isTraining) return;
    const drill = this.trainingDrills.find((d) => d.id === id);
    if (!drill || drill.done) return;
    drill.done = true;
    sound.playStamp();
    this.showToast(`Drill Complete: ${drill.title}!`, 2.2);
    if (!this.trainingRewardGiven && this.trainingDrills.every((d) => d.done)) {
      this.trainingRewardGiven = true;
      sound.playStageClear();
      this.stageGold += 150;
      this.stageEchoes += 10;
      this.showBanner('ALL COMBAT DRILLS MASTERED!', 3.2);
      this.showToast('Walk into the Exit Archway to claim your haul — or keep sparring freely!', 4.0);
    }
    this.emitHud();
  }

  private addUltCharge(amount: number) {
    const rank = this.getStyleRank();
    const styleMult = rank === 'SS' ? 1.3 : rank === 'S' ? 1.2 : rank === 'A' ? 1.1 : 1.0;
    const diffMult = this.difficulty === 'ascendant' ? 1.25 : this.difficulty === 'veteran' ? 1.1 : 1.0;
    this.ultCharge = Math.min(100, this.ultCharge + amount * styleMult * diffMult);
  }

  private getDifficultyMult(): { hp: number; atk: number; reward: number } {
    if (this.difficulty === 'ascendant') return { hp: 1.65, atk: 1.45, reward: 2.0 };
    if (this.difficulty === 'veteran') return { hp: 1.35, atk: 1.28, reward: 1.5 };
    return { hp: 1.0, atk: 1.0, reward: 1.0 };
  }

  // ==================== EXPANDED 2.5D MULTI-TIER VERTICAL RUIN, SECRETS & BOSS RUSH BUILDER ====================
  private buildStageLayout() {
    const len = this.worldLength;
    const lvl = this.stage.recommendedLevel;
    const theme = this.stage.theme;
    const isLargeRuin = len >= 4200;
    const secretRoomCount = this.stage.secretRoomCount ?? (isLargeRuin ? 2 : 1);
    const stageLore = getStageLoreTablets(this.stage.id);

    // Interactive Combat Training Grounds ("Bellmarch Sparring Yard")
    if (this.stage.isTraining) {
      this.trainingDrills = [
        { id: 'moveJump', title: '2.5D Move & Double Jump', kbHint: 'WASD + Space×2', gpHint: 'Left Stick + A×2', done: false },
        { id: 'lightCombo', title: '3-Hit Light Combo', kbHint: 'J → J → J', gpHint: 'X → X → X', done: false },
        { id: 'heavyBranch', title: 'Heavy Branch Finisher', kbHint: 'J → M (or J→J→M)', gpHint: 'X → Y (or X→X→Y)', done: false },
        { id: 'dashAttack', title: 'Dash & Dash-Attack', kbHint: 'Shift → J / M', gpHint: 'B → X / Y', done: false },
        { id: 'airPlunge', title: 'Air Juggle / Plunge / Launcher', kbHint: 'Air J / S+J / W+M', gpHint: 'Air X / ↓+X / ↑+Y', done: false },
        { id: 'skillsAndBell', title: 'Skill, AOE & Artificial Bell', kbHint: 'K · U · R', gpHint: 'RB · LT · R3', done: false },
        { id: 'dodgeOrUlt', title: 'Bell-Step Dodge or Ultimate', kbHint: 'Dodge (Shift) or Ult (V)', gpHint: 'Bell-Step (B) or Ult (RT)', done: false },
      ];
      this.platforms = [
        { x: 520, y: 462, w: 260 },
        { x: 1120, y: 462, w: 280 },
        { x: 820, y: 342, w: 260 },
      ];
      this.zones = [];
      this.totalChests = 0;
      this.totalSecrets = 0;
      this.props.push(
        { id: this.nextEntityId++, kind: 'campfire', x: 360, y: GROUND_Y, z: -55, hp: 2, maxHp: 2, opened: false, glowPhase: 0, hitFlash: 0, label: 'Sparring Hearth' },
        { id: this.nextEntityId++, kind: 'portal', x: len - 170, y: GROUND_Y, z: 0, hp: 1, maxHp: 1, opened: false, glowPhase: 0, hitFlash: 0, label: 'Finish Training & Exit' }
      );
      // Two resilient sparring partners: an agile brigand & a shieldbearer to test guard breaks + Bell-Step!
      this.spawnEnemy('brigand', 920, GROUND_Y, 0, 1, -1, false, false);
      this.spawnEnemy('shieldbearer', 1320, GROUND_Y, -35, 1, -1, false, false);
      this.artificialBells.stillchime = Math.max(3, this.artificialBells.stillchime || 0);
      this.ultCharge = 100;
      this.showBanner('BELLMARCH SPARRING YARD · COMBAT TRAINING', 2.6);
      return;
    }

    // 3-Tier Vertical Architecture: Ground (584) -> Tier 1 (462) -> Tier 2 (342) -> Tier 3 Sky-Balcony (228)
    const xTier1A = 440;
    const xTier2A = 690;
    const xTier3A = Math.round(len * 0.2);
    const xMidT1 = Math.round(len * 0.34);
    const xMidT2 = Math.round(len * 0.41);
    const xAlcoveSky = Math.round(len * 0.47);
    const xKeyT1 = Math.round(len * 0.56);
    const xKeySky = Math.round(len * 0.62);
    const xSanctumT1 = Math.round(len * 0.7);
    const xVaultT2 = Math.round(len * 0.76);
    const xVaultSky = Math.round(len * 0.82);
    const xCryptSky = Math.round(len * 0.89);

    this.platforms = [
      // Opening Vertical Ascent (leads to hidden high-road ore & bell cache)
      { x: xTier1A, y: 462, w: 220 },
      { x: xTier2A, y: 342, w: 215 },
      { x: xTier3A, y: 228, w: 235 },

      // Mid-Stage Stacked Catwalks -> Secret Brasswright Alcove
      { x: xMidT1, y: 462, w: 230 },
      { x: xMidT2, y: 342, w: 225 },
      { x: xAlcoveSky, y: 228, w: 235 },

      // Upper Key-Keeper Sky Balcony
      { x: xKeyT1, y: 342, w: 215 },
      { x: xKeySky, y: 228, w: 225 },

      // Sanctum Vertical Climb -> Sealed Reliquary Vault (& Deep Under-Crypt in Act II/III)
      { x: xSanctumT1, y: 462, w: 225 },
      { x: xVaultT2, y: 342, w: 220 },
      { x: xVaultSky, y: 228, w: 240 },
    ];
    if (secretRoomCount >= 3) {
      this.platforms.push({ x: xCryptSky, y: 342, w: 230 });
    }
    // StageSpec (editor-authored) overrides platform rects; absent spec
    // keeps the hardcoded layout above byte-identical. Encounter triggers,
    // waves, props, and quest IDs remain engine-owned; a spec may author the
    // zone place-names shown on banners without moving any encounter.
    const spec = getStageSpec(this.stage.id);
    if (spec) this.platforms = specPlatforms(spec, len);

    const z0 = Math.round(len * 0.14);
    const z1 = Math.round(len * 0.3);
    const z2 = Math.round(len * 0.46);
    const z3 = Math.round(len * 0.62);
    const z4 = Math.round(len * 0.77);
    const zBoss = Math.round(len - CAMERA_VIEW_W * 0.85);

    this.zones = this.stage.isBossRush
      ? [
          { triggerX: Math.round(len * 0.19), banner: 'BOSS RUSH I · VANGUARD CAPTAIN', triggered: false, cleared: false, isBossZone: true },
          { triggerX: Math.round(len * 0.41), banner: 'BOSS RUSH II · RELIQUARY WARDEN', triggered: false, cleared: false, isBossZone: true },
          { triggerX: Math.round(len * 0.63), banner: 'BOSS RUSH III · CHOIR INQUISITOR', triggered: false, cleared: false, isBossZone: true },
          { triggerX: zBoss, banner: 'BOSS RUSH IV · GAUNTLET SANCTUM', triggered: false, cleared: false, isBossZone: true },
        ]
      : isLargeRuin
        ? [
            { triggerX: z0, banner: specZoneBanner(spec, 0, 'OUTER RUIN VANGUARD'), triggered: false, cleared: false },
            {
              triggerX: z1,
              banner: specZoneBanner(spec, 1, 'LOWER CLOISTER AMBUSH'),
              triggered: false,
              hasWave2: true,
              wave2Spawned: false,
              cleared: false,
            },
            { triggerX: z2, banner: specZoneBanner(spec, 2, 'BELFRY CROSS-BRIDGE'), triggered: false, cleared: false },
            {
              triggerX: z3,
              banner: specZoneBanner(spec, 3, 'MID-SANCTUM GAUNTLET'),
              triggered: false,
              hasWave2: lvl >= 3,
              wave2Spawned: false,
              cleared: false,
            },
            {
              triggerX: z4,
              banner: specZoneBanner(spec, 4, 'INNER RELIQUARY ELITE GUARD'),
              triggered: false,
              hasWave2: lvl >= 6,
              wave2Spawned: false,
              cleared: false,
            },
            {
              triggerX: zBoss,
              banner: `${this.stage.bossName.toUpperCase()}`,
              triggered: false,
              cleared: false,
              isBossZone: true,
            },
          ]
        : [
            { triggerX: Math.round(len * 0.19), banner: 'OUTER RUIN VANGUARD', triggered: false, cleared: false },
            {
              triggerX: Math.round(len * 0.41),
              banner: 'COURTYARD AMBUSH',
              triggered: false,
              hasWave2: true,
              wave2Spawned: false,
              cleared: false,
            },
            {
              triggerX: Math.round(len * 0.63),
              banner: 'SANCTUM ELITE GUARD',
              triggered: false,
              hasWave2: Boolean(this.stage.isContract || lvl >= 2),
              wave2Spawned: false,
              cleared: false,
            },
            {
              triggerX: zBoss,
              banner: `${this.stage.bossName.toUpperCase()}`,
              triggered: false,
              cleared: false,
              isBossZone: true,
            },
          ];

    const propSpecs: Array<{
      kind: WorldProp['kind'];
      x: number;
      y: number;
      z: number;
      label?: string;
      loreId?: string;
      doorId?: string;
      targetDoorId?: string;
      targetId?: string;
      materialId?: number;
      materialState?: 'intact' | 'brittle' | 'conducting' | 'amplifying' | 'desiccated' | 'charged' | 'fractured';
      transmutable?: boolean;
      pickupId?: string;
      reagentId?: ReagentId;
      requiresKey?: boolean;
      requiresBell?: boolean;
      roomKind?: 'alcove' | 'vault' | 'crypt';
      roomLabel?: string;
    }> = [
      { kind: 'crate', x: 370, y: GROUND_Y, z: 75 },
      { kind: 'chest', x: xTier1A + 110, y: 462, z: -58 },
      { kind: 'ore', x: xTier2A + 100, y: 342, z: -58 },
      { kind: 'bellCache', x: xTier3A + 115, y: 228, z: -58, label: 'Sky-Ledge Bell Cache' },
      { kind: 'crate', x: Math.round(len * 0.27), y: GROUND_Y, z: 85 },
      { kind: 'herb', x: xMidT1 + 115, y: 462, z: -58 },
      { kind: 'campfire', x: Math.round(len * 0.37), y: GROUND_Y, z: -45 },
      // Side-Quest Key hidden on the high Sky-Balcony guarded by an Elite!
      { kind: 'sideQuestKey', x: xKeySky + 110, y: 228, z: -58, label: 'Brass Vault Key' },
      {
        kind: this.stage.isContract ? 'chest' : 'relic',
        x: xSanctumT1 + 112,
        y: 462,
        z: -58,
        label: this.stage.relicName,
      },
      { kind: 'ore', x: Math.round(len * 0.72), y: GROUND_Y, z: 90 },
      // Key-Gated Reliquary Vault Door on Tier-3 Sky-Balcony
      {
        kind: 'secretDoor',
        x: xVaultSky + 120,
        y: 228,
        z: -64,
        label: 'Sealed Reliquary Vault',
        doorId: TOLLHOUSE_VAULT_DOOR_ID,
        requiresKey: true,
        roomKind: 'vault',
        roomLabel: 'Sealed Reliquary Vault',
      },
      { kind: 'crate', x: Math.round(len * 0.85), y: GROUND_Y, z: -80 },
    ];

    // Second Rest Campfire & Extra Chests for long multi-room ruins
    if (isLargeRuin) {
      propSpecs.push(
        { kind: 'campfire', x: Math.round(len * 0.68), y: GROUND_Y, z: -45 },
        { kind: 'chest', x: xMidT2 + 110, y: 342, z: -58 },
        { kind: 'ore', x: Math.round(len * 0.52), y: GROUND_Y, z: 88 }
      );
    }

    // Secret Room 1: Hidden Brasswright Alcove nestled naturally into the rear stone wall at ground level!
    // In Mossbound Tollhouse, sealed by Brasswright resonance until its linked Toll-Bell is rung.
    if (secretRoomCount >= 2) {
      propSpecs.push({
        kind: 'secretDoor',
        x: Math.round(len * 0.45),
        y: GROUND_Y,
        z: -128,
        label: 'Concealed Postern Alcove',
        doorId: TOLLHOUSE_POSTERN_DOOR_ID,
        requiresKey: false,
        requiresBell: this.stage.theme === 'tollhouse',
        roomKind: 'alcove',
        roomLabel: 'Hidden Brasswright Alcove',
      });
    }

    // Secret Room 3 (Act II & III): Deep Under-Crypt side-dungeon off the inner sanctum balcony!
    if (secretRoomCount >= 3) {
      propSpecs.push({
        kind: 'secretDoor',
        x: xCryptSky + 115,
        y: 342,
        z: -64,
        label: 'Deep Under-Crypt Passage',
        doorId: TOLLHOUSE_CRYPT_DOOR_ID,
        requiresKey: false,
        roomKind: 'crypt',
        roomLabel: 'Deep Under-Crypt',
      });
    }

    // Discoverable World-Building Lore Stele along the main ruin path
    if (stageLore.main) {
      propSpecs.push({
        kind: 'loreTablet',
        x: Math.round(len * 0.25),
        y: GROUND_Y,
        z: -74,
        label: stageLore.main.title,
        loreId: stageLore.main.id,
      });
    }

    // Vertical Slice Environmental Interaction: Interactive Mossbound Toll-Bell beside the concealed postern cave!
    if (this.stage.theme === 'tollhouse') {
      propSpecs.push({
        kind: 'tollBell',
        x: Math.round(len * 0.425),
        y: GROUND_Y,
        z: -86,
        label: 'Mossbound Toll-Bell',
        targetDoorId: TOLLHOUSE_POSTERN_DOOR_ID,
      });

      // Volume V — Resonance Phase I: Three controlled material targets (Eligible Timber, Resistant Stone, Invalid Iron).
      this.resonanceSim = new ResonanceSimulation();
      this.alchemyEconomy = new AlchemyEconomy();
      this.armedPreparation = null;
      this.nextAlchemyCraftSeq = 1;
      this.nextResonanceCmdSeq = 1;
      const baseResX = Math.round(len * 0.16);
      this.resonanceSim.seedTollhousePrototypeTargets(baseResX, GROUND_Y, -34);
      for (const rt of this.resonanceSim.getAllTargets()) {
        propSpecs.push({
          kind: 'resonanceTarget',
          x: rt.simX,
          y: rt.simY,
          z: rt.simZ,
          label: rt.label,
          targetId: rt.targetId,
          materialId: rt.materialId,
          materialState: rt.state,
          transmutable: rt.transmutable,
        });
      }

      // Volume V Phase III-B: Three recoverable reagent pickups (each claimed strictly once).
      const reagentSpots: Array<{ pickupId: string; reagentId: ReagentId; label: string; dx: number; dz: number }> = [
        { pickupId: 'tollhouse_reagent_resin_01', reagentId: 'heartwood_resin', label: 'Heartwood Resin', dx: -165, dz: 14 },
        { pickupId: 'tollhouse_reagent_ash_01', reagentId: 'cinder_ash', label: 'Cinder Ash', dx: -95, dz: 24 },
        { pickupId: 'tollhouse_reagent_copper_01', reagentId: 'copper_filings', label: 'Copper Filings', dx: -25, dz: 18 },
      ];
      for (const rs of reagentSpots) {
        propSpecs.push({
          kind: 'reagentPickup',
          x: baseResX + rs.dx,
          y: GROUND_Y,
          z: rs.dz,
          label: rs.label,
          pickupId: rs.pickupId,
          reagentId: rs.reagentId,
        });
      }
    }

    this.totalChests = 0;
    this.totalSecrets = propSpecs.filter((p) => p.kind === 'secretDoor').length;
    this.keysHeld = 0;
    this.secretsFound = 0;
    this.loreFoundThisRun = 0;
    this.secretRooms.clear();
    this.vaultChestIds.clear();
    for (const p of propSpecs) {
      if (p.kind === 'chest') this.totalChests += 1;
      this.props.push({
        id: this.nextEntityId++,
        kind: p.kind,
        x: p.x,
        y: p.y,
        z: p.z,
        hp:
          p.kind === 'resonanceTarget' && p.targetId
            ? (this.resonanceSim.getTarget(p.targetId)?.hp ?? 4)
            : p.kind === 'ore' || p.kind === 'bellCache'
              ? 3
              : 2,
        maxHp:
          p.kind === 'resonanceTarget' && p.targetId
            ? (this.resonanceSim.getTarget(p.targetId)?.maxHp ?? 4)
            : p.kind === 'ore' || p.kind === 'bellCache'
              ? 3
              : 2,
        opened: false,
        glowPhase: Math.random() * 6,
        hitFlash: 0,
        label: p.label,
        loreId: p.loreId,
        doorId: p.doorId,
        targetDoorId: p.targetDoorId,
        targetId: p.targetId,
        materialId: p.materialId,
        materialState: p.materialState,
        transmutable: p.transmutable,
        pickupId: p.pickupId,
        reagentId: p.reagentId,
        requiresKey: p.requiresKey,
        requiresBell: p.requiresBell,
        unlocked: p.kind === 'secretDoor' ? !p.requiresKey && !p.requiresBell : undefined,
        discovered: p.kind === 'secretDoor' ? false : undefined,
        roomKind: p.roomKind,
        roomLabel: p.roomLabel,
      });
    }

    const defaultPool: EnemyKind[] =
      theme === 'tollhouse'
        ? ['brigand', 'fenLeech', 'wisp', 'crossbowman']
        : theme === 'granary'
          ? ['ghoul', 'fenLeech', 'brigand', 'collegiumAcolyte']
          : theme === 'watchtower'
            ? ['deserter', 'crossbowman', 'shieldbearer', 'wisp']
            : theme === 'abbey'
              ? ['husk', 'wraith', 'bellCultist', 'wisp']
              : theme === 'kiln'
                ? ['automaton', 'collegiumAcolyte', 'bellCultist', 'shieldbearer']
                : ['deserter', 'wraith', 'bellCultist', 'crossbowman'];

    const pool =
      this.stage.enemyPool && this.stage.enemyPool.length >= 3 ? this.stage.enemyPool : defaultPool;
    const bossKind: EnemyKind =
      this.stage.bossKind ||
      (theme === 'granary'
        ? 'bossHound'
        : theme === 'abbey'
          ? 'bossWarden'
          : theme === 'kiln'
            ? 'bossBrute'
            : theme === 'caveApproach'
              ? 'bossStalker'
              : 'bossBrigand');

    const pick = (idx: number) => pool[idx % pool.length];
    const zLanes = [-85, 55, -20, 95, -55];
    let spawnCounter = 0;
    const spawnAt = (
      kind: EnemyKind,
      x: number,
      zoneIdx: number,
      opts?: { onLedgeY?: number; isElite?: boolean; z?: number }
    ) => {
      const isFlyer = kind === 'wisp' || kind === 'wraith';
      const y = opts?.onLedgeY ?? (isFlyer ? 415 : GROUND_Y);
      const z = opts?.onLedgeY
        ? -55
        : opts?.z ?? zLanes[spawnCounter++ % zLanes.length];
      this.spawnEnemy(kind, x, y, z, lvl, zoneIdx, false, Boolean(opts?.isElite));
    };

    if (this.stage.isBossRush) {
      // Boss Rush Mode: 4 consecutive Chapter Bosses + Elite Key-Keeper on the sky-balcony!
      this.spawnEnemy('bossBrigand', this.zones[0].triggerX + 360, GROUND_Y, 0, lvl, 0, true, false);
      spawnAt(pick(2), xKeySky + 80, -1, { onLedgeY: 228, isElite: true });

      this.spawnEnemy('bossWarden', this.zones[1].triggerX + 360, GROUND_Y, 0, lvl + 1, 1, true, false);
      spawnAt(pick(0), this.zones[1].triggerX + 210, 1, { z: -70 });

      this.spawnEnemy('bossInquisitor', this.zones[2].triggerX + 360, GROUND_Y, 0, lvl + 1, 2, true, false);
      spawnAt(pick(1), this.zones[2].triggerX + 210, 2, { z: 75 });

      this.spawnEnemy('bossBrute', len - 280, GROUND_Y, 0, lvl + 1, 3, true, false);
      spawnAt(pick(3), len - 520, 3, { z: -70 });
      return;
    }

    // Roaming scouts & Balcony Guardians
    spawnAt(pick(0), 620, -1, { z: 25 });
    spawnAt(pick(1), xTier2A + 95, -1, { onLedgeY: 342 });
    // Sky-balcony Key-Keeper Elite guarding the Brass Vault Key!
    spawnAt(pick(2), xKeySky + 60, -1, { onLedgeY: 228, isElite: true });

    const bossZoneIdx = this.zones.length - 1;
    for (let zi = 0; zi < bossZoneIdx; zi++) {
      const zStart = this.zones[zi].triggerX;
      spawnAt(pick(zi), zStart + 210, zi);
      spawnAt(pick(zi + 1), zStart + 380, zi, { isElite: zi === bossZoneIdx - 1 || (isLargeRuin && zi === 2), z: 0 });
      spawnAt(pick(zi + 2), zStart + 530, zi);
      if (zi >= 1 || this.stage.isContract) {
        spawnAt(pick(zi + 3), zStart + 670, zi);
      }
    }

    // Grand Boss Sanctum
    this.spawnEnemy(bossKind, len - 255, GROUND_Y, 0, lvl, bossZoneIdx, true, false);
    spawnAt(pick(3), len - 470, bossZoneIdx, { z: -75 });
    if (lvl >= 3 || this.stage.isContract) {
      spawnAt(pick(2), len - 610, bossZoneIdx, { z: 75 });
    }
  }

  private spawnWaveReinforcements(zoneIdx: number) {
    const z = this.zones[zoneIdx];
    if (!z) return;
    const pool = this.stage.enemyPool || ['brigand', 'crossbowman', 'shieldbearer'];
    const lvl = this.stage.recommendedLevel;
    const base = Math.min(this.worldLength - 520, Math.max(260, this.player.x));

    this.showBanner('REINFORCEMENTS INBOUND!', 1.8);
    sound.playBossRoar();
    this.addShake(6, 0.14);

    const offsets = [
      { dx: -310, z: -70 },
      { dx: 300, z: 75 },
      { dx: 420, z: -10 },
    ];
    offsets.forEach((off, idx) => {
      const kind = pool[(zoneIdx + idx + 1) % pool.length];
      const sx = Math.max(120, Math.min(this.worldLength - 320, base + off.dx));
      const sy = kind === 'wisp' || kind === 'wraith' ? 405 : GROUND_Y;
      this.spawnEnemy(kind, sx, sy, off.z, lvl, zoneIdx, false, idx === 2 && zoneIdx === 2);
      this.spawnParticles(sx, sy - 36, '#f97316', 14, 'ember', off.z);
    });
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    z: number,
    stageLvl: number,
    zoneIndex: number,
    isBoss = false,
    isElite = false
  ) {
    const scale = (1 + (stageLvl - 1) * 0.32) * (isElite ? 1.55 : 1);
    let baseHp = 44;
    let baseAtk = 11;
    let xpValue = 28;
    let goldValue = 16;
    let w = 64;
    let h = 88;
    let name = 'Ruin Brigand';
    let shielded = false;

    if (kind === 'wisp') {
      baseHp = 34;
      baseAtk = 12;
      xpValue = 30;
      goldValue = 18;
      name = 'Fen Wisp';
    } else if (kind === 'wraith') {
      baseHp = 52;
      baseAtk = 16;
      xpValue = 44;
      goldValue = 25;
      name = 'Hollow Shade';
    } else if (kind === 'fenLeech') {
      baseHp = 36;
      baseAtk = 12;
      xpValue = 28;
      goldValue = 15;
      w = 58;
      h = 56;
      name = 'Salt-Fen Skitterer';
    } else if (kind === 'ghoul') {
      baseHp = 46;
      baseAtk = 13;
      xpValue = 32;
      goldValue = 17;
      name = 'Cellar Ghoul';
    } else if (kind === 'crossbowman') {
      baseHp = 42;
      baseAtk = 15;
      xpValue = 36;
      goldValue = 21;
      name = 'Valen Arbalest';
    } else if (kind === 'collegiumAcolyte') {
      baseHp = 48;
      baseAtk = 16;
      xpValue = 42;
      goldValue = 24;
      name = 'Rogue Pyromancer';
    } else if (kind === 'bellCultist') {
      baseHp = 56;
      baseAtk = 17;
      xpValue = 46;
      goldValue = 27;
      name = 'Choir Bell-Ringer';
    } else if (kind === 'shieldbearer') {
      baseHp = 68;
      baseAtk = 15;
      xpValue = 45;
      goldValue = 26;
      w = 72;
      name = 'Ironback Bulwark';
      shielded = true;
    } else if (kind === 'deserter') {
      baseHp = 58;
      baseAtk = 15;
      xpValue = 38;
      goldValue = 22;
      name = 'Valen Deserter';
    } else if (kind === 'husk') {
      baseHp = 66;
      baseAtk = 16;
      xpValue = 42;
      goldValue = 24;
      name = 'Abbey Husk';
    } else if (kind === 'automaton') {
      baseHp = 80;
      baseAtk = 18;
      xpValue = 50;
      goldValue = 29;
      w = 72;
      name = 'Bronze Automaton';
    } else if (isBoss) {
      baseHp = 275 + stageLvl * 54;
      baseAtk = 19 + stageLvl * 2.2;
      xpValue = 165 + stageLvl * 38;
      goldValue = 98 + stageLvl * 26;
      w = 110;
      h = 136;
      name = this.stage.bossName;
    }

    if (isElite && !isBoss) {
      name = `Veteran ${name}`;
      xpValue = Math.round(xpValue * 1.65);
      goldValue = Math.round(goldValue * 1.7);
    }

    const diffMult = this.getDifficultyMult();
    const maxHp = Math.round(baseHp * (isBoss ? 1 : scale) * diffMult.hp);
    const maxPosture = isBoss ? 95 + stageLvl * 18 : isElite ? 52 + stageLvl * 10 : 0;
    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      name,
      isBoss,
      isElite,
      shielded,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      w,
      h,
      facing: -1,
      hp: maxHp,
      maxHp,
      atk: Math.round(
        baseAtk * (isBoss ? 1 : (1 + (stageLvl - 1) * 0.22) * (isElite ? 1.2 : 1)) * diffMult.atk
      ),
      xpValue: Math.round(xpValue * (isBoss ? 1 : 1 + (stageLvl - 1) * 0.22) * diffMult.reward),
      goldValue: Math.round(goldValue * (isBoss ? 1 : 1 + (stageLvl - 1) * 0.18) * diffMult.reward),
      echoCount: Math.round((isBoss ? 9 : isElite ? 5 : 3) * diffMult.reward),
      grounded: kind !== 'wisp' && kind !== 'wraith',
      state: 'idle',
      stateTimer: 0.35 + Math.random() * 0.45,
      attackPattern: 0,
      hitFlash: 0,
      slowTimer: 0,
      burnTimer: 0,
      stunTimer: 0,
      animTime: Math.random() * 5,
      phase: 1,
      zoneIndex,
      hasDealtHit: false,
      posture: maxPosture > 0 ? maxPosture : undefined,
      maxPosture: maxPosture > 0 ? maxPosture : undefined,
      brokenTimer: 0,
    });
  }

  // ==================== CUSTOM HERO AOEs (KEY U / MIDDLE-CLICK) ====================
  private tryCustomAoe() {
    const p = this.player;
    const profile = HERO_PROFILES[p.hero];
    const stats = this.heroStats[p.hero];
    if (this.aoeCooldown > 0) {
      this.showToast(`${profile.aoeName} recharging (${this.aoeCooldown.toFixed(1)}s)`, 1.1);
      return;
    }
    const mpCost = 24;
    if (this.heroMp[p.hero] < mpCost) {
      this.showToast('Need 24 Resonance MP for Custom AOE', 1.2);
      return;
    }

    this.heroMp[p.hero] -= mpCost;
    this.aoeCooldown = this.aoeCooldownMax;
    this.trainingAoeUsed = true;
    if (this.trainingSkillUsed && this.trainingAoeUsed && this.trainingBellUsed) {
      this.markTrainingDrill('skillsAndBell');
    }
    p.action = 'aoeCast';
    p.actionTimer = 0;
    p.actionDuration = 0.34;
    p.invulnTimer = Math.max(p.invulnTimer, 0.32);

    const skillMult = (1 + stats.skillPowerBonus / 100) * this.getActiveAtkMultiplier();
    sound.playAoeCast();
    this.addShake(9, 0.18);
    this.recordMoveStyle(`aoe_${p.hero}`, profile.aoeName.toUpperCase(), 20);

    // Determine 3D courtyard center (ranged heroes place AOE at their aimed floor spot!)
    let zoneX = p.x + p.facing * 52;
    let zoneZ = p.z;
    if (p.hero === 'sareth' || p.hero === 'vespera') {
      const floorSpot = this.getAimedFloorPoint();
      zoneX = floorSpot.x;
      zoneZ = floorSpot.z;
    } else if (p.hero === 'garren') {
      zoneX = p.x;
      zoneZ = p.z;
    }

    if (p.hero === 'alina') {
      // CINDERBREAK CRUCIBLE: Immediate shield-shattering flame slam + burning ground crucible
      this.aoeZones.push({
        id: this.nextEntityId++,
        hero: 'alina',
        x: zoneX,
        y: GROUND_Y,
        z: zoneZ,
        radius: 205,
        life: 4.6,
        maxLife: 4.6,
        tickTimer: 0.35,
        damagePerTick: Math.round(stats.atk * 0.55 * skillMult),
        color: '#f97316',
        secondaryColor: '#fbbf24',
      });
      this.spawnParticles(zoneX, GROUND_Y - 18, '#f97316', 26, 'ember', zoneZ);
      this.envState.recordImpact({
        simX: zoneX,
        simY: GROUND_Y,
        simZ: zoneZ,
        radiusPx: 205,
        impulseX: 0,
        impulseY: 3.4,
        impulseZ: 1.2,
        kind: 'fire',
      });
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - zoneX, (e.z - zoneZ) * 1.25) <= 215) {
          this.damageEnemy(e, stats.atk * 1.65 * skillMult, e.x >= zoneX ? 1 : -1, true, true);
          if (!e.isBoss && e.hp > 0) {
            e.vy = -470;
            e.grounded = false;
          }
        }
      }
      this.showToast('Cinderbreak Crucible!', 1.5);
    } else if (p.hero === 'sareth') {
      // RAIN OF THORNS: Emerald arrow-storm & snare bramble field slowing foes by 65%
      this.aoeZones.push({
        id: this.nextEntityId++,
        hero: 'sareth',
        x: zoneX,
        y: GROUND_Y,
        z: zoneZ,
        radius: 215,
        life: 5.0,
        maxLife: 5.0,
        tickTimer: 0.12,
        damagePerTick: Math.round(stats.atk * 0.48 * skillMult),
        color: '#4ade80',
        secondaryColor: '#2dd4bf',
      });
      this.spawnParticles(zoneX, GROUND_Y - 24, '#4ade80', 22, 'spark', zoneZ);
      this.showToast('Redgap Rain of Thorns!', 1.5);
    } else if (p.hero === 'garren') {
      // BASTION OF HOUSE VAELOR: Consecrated golden-steel rampart (+45% DEF & HP regen inside + blasts foes!)
      this.aoeZones.push({
        id: this.nextEntityId++,
        hero: 'garren',
        x: zoneX,
        y: GROUND_Y,
        z: zoneZ,
        radius: 220,
        life: 5.5,
        maxLife: 5.5,
        tickTimer: 0.45,
        damagePerTick: Math.round(stats.atk * 0.52 * skillMult),
        color: '#93c5fd',
        secondaryColor: '#fbbf24',
      });
      this.spawnParticles(zoneX, GROUND_Y - 20, '#93c5fd', 26, 'spark', zoneZ);
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(e.x - zoneX, (e.z - zoneZ) * 1.25);
        if (d <= 225) {
          const dir: 1 | -1 = e.x >= zoneX ? 1 : -1;
          this.damageEnemy(e, stats.atk * 1.55 * skillMult, dir, false, true);
          e.vx = dir * 360;
        }
      }
      this.showToast('Bastion of House Vaelor! (+45% DEF Inside)', 1.8);
    } else {
      // COLLEGIUM HELLFIRE VORTEX: Swirling gravity-pull firestorm maelstrom!
      this.aoeZones.push({
        id: this.nextEntityId++,
        hero: 'vespera',
        x: zoneX,
        y: GROUND_Y,
        z: zoneZ,
        radius: 225,
        life: 4.8,
        maxLife: 4.8,
        tickTimer: 0.15,
        damagePerTick: Math.round(stats.atk * 0.54 * skillMult),
        color: '#e11d48',
        secondaryColor: '#c084fc',
      });
      this.spawnParticles(zoneX, GROUND_Y - 28, '#f97316', 28, 'ember', zoneZ);
      this.showToast('Collegium Hellfire Vortex!', 1.5);
    }

    this.emitHud();
  }

  private updateAoeZones(dt: number) {
    const p = this.player;
    for (let i = this.aoeZones.length - 1; i >= 0; i--) {
      const z = this.aoeZones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.aoeZones.splice(i, 1);
        continue;
      }

      // Garren's Bastion heals active hero gently while standing inside
      if (
        z.hero === 'garren' &&
        Math.hypot(p.x - z.x, (p.z - z.z) * 1.25) <= z.radius &&
        this.heroHp[p.hero] > 0
      ) {
        this.heroHp[p.hero] = Math.min(
          this.heroStats[p.hero].maxHp,
          this.heroHp[p.hero] + 9 * dt
        );
      }

      // Vespera's Hellfire Vortex continuously pulls surrounding enemies inward in 3D (X, Z)!
      if (z.hero === 'vespera') {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          const dx = z.x - e.x;
          const dz = z.z - e.z;
          const d = Math.hypot(dx, dz * 1.2);
          if (d > 18 && d <= z.radius * 1.22) {
            const pull = (e.isBoss ? 120 : 285) * dt;
            e.x += (dx / d) * pull;
            e.z += (dz / d) * pull;
          }
        }
      }

      z.tickTimer -= dt;
      if (
        z.y >= GROUND_Y - 40 &&
        Math.floor(z.life * 6) !== Math.floor((z.life + dt) * 6)
      ) {
        this.renderer.carveSnow(
          z.x,
          z.z,
          z.radius * 0.85,
          0.42,
          z.hero === 'alina' || z.hero === 'vespera'
        );
      }
      if (z.tickTimer <= 0) {
        z.tickTimer =
          z.hero === 'sareth' ? 0.36 : z.hero === 'vespera' ? 0.38 : 0.46;
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - z.x, (e.z - z.z) * 1.25) <= z.radius) {
            if (z.hero === 'sareth') {
              e.slowTimer = Math.max(e.slowTimer, 1.4);
            }
            this.damageEnemy(
              e,
              z.damagePerTick,
              e.x >= z.x ? 1 : -1,
              z.hero === 'alina' || z.hero === 'vespera',
              z.hero === 'garren'
            );
          }
        }
      }
    }
  }

  private isInsideGarrenBastion(): boolean {
    const p = this.player;
    return this.aoeZones.some(
      (z) => z.hero === 'garren' && Math.hypot(p.x - z.x, (p.z - z.z) * 1.25) <= z.radius
    );
  }

  // ==================== SIGNATURE CHARACTER ULTIMATES (KEY V / O — 100% GAUGE) ====================
  private tryUltimate() {
    const p = this.player;
    const profile = HERO_PROFILES[p.hero];
    if (this.ultCharge < 100) {
      this.showToast(
        `Resonance Ultimate at ${Math.floor(this.ultCharge)}% — land hits & combos to charge!`,
        1.4
      );
      return;
    }

    const stats = this.heroStats[p.hero];
    const ultMult = (1 + stats.skillPowerBonus / 100) * this.getActiveAtkMultiplier();

    this.ultCharge = 0;
    this.markTrainingDrill('dodgeOrUlt');
    p.action = 'ultCast';
    p.actionTimer = 0;
    p.actionDuration = 0.58;
    p.invulnTimer = Math.max(p.invulnTimer, 1.4);
    this.hitstop = 0.08;
    this.addShake(15, 0.36);
    this.triggerCameraPunch(0.92, 0.58);
    sound.duckMusic(0.75);
    sound.playUltimate();

    this.ultFlash = {
      color: profile.accentColor,
      timer: 0,
      duration: 0.45,
    };
    this.recordMoveStyle(`ult_${p.hero}`, profile.ultName.toUpperCase(), 34);
    this.showBanner(`${profile.name.toUpperCase()} · ${profile.ultName.toUpperCase()}!`, 2.4);
    this.renderer.carveSnow(
      p.x,
      p.z,
      p.hero === 'alina' || p.hero === 'vespera' ? 210 : 185,
      1.0,
      p.hero === 'alina' || p.hero === 'vespera'
    );

    if (p.hero === 'alina') {
      // DAWN-SPARK OVERDRIVE: 7-strike golden omni-slash across all foes + Solar Pillar detonation!
      const targets = this.enemies.filter(
        (e) => e.state !== 'dead' && Math.abs(e.x - p.x) <= 580
      );
      targets.slice(0, 7).forEach((e, idx) => {
        this.afterimages.push({
          x: e.x - p.facing * 32,
          y: e.y,
          z: e.z,
          facing: idx % 2 === 0 ? 1 : -1,
          hero: 'alina',
          action: 'attack3',
          alpha: 0.95,
          tint: '#fbbf24',
        });
        this.slashArcs.push({
          x: e.x,
          y: e.y - 48,
          z: e.z,
          radiusX: 112,
          radiusY: 74,
          startAngle: -1.3,
          endAngle: 1.3,
          facing: idx % 2 === 0 ? 1 : -1,
          color: '#fbbf24',
          glowColor: '#f97316',
          coreColor: '#ffffff',
          life: 0.38,
          maxLife: 0.38,
          thickness: 20,
          style: 'cross',
        });
      });

      const pillarX = targets[0]?.x ?? p.x + p.facing * 120;
      const pillarZ = targets[0]?.z ?? p.z;
      this.ultimateStrikes.push({
        id: this.nextEntityId++,
        hero: 'alina',
        x: pillarX,
        y: GROUND_Y,
        z: pillarZ,
        color: '#f97316',
        secondaryColor: '#fef08a',
        life: 0.95,
        maxLife: 0.95,
        kind: 'solarPillar',
      });

      for (const e of targets) {
        this.damageEnemy(e, stats.atk * 4.4 * ultMult, e.x >= p.x ? 1 : -1, true, true, true);
      }
    } else if (p.hero === 'sareth') {
      // TEMPEST OF IRONBACK: Vaults skyward & sweeps 5 cyclone pillars + 18 guaranteed-crit wind arrows!
      p.vy = -580;
      p.grounded = false;
      for (let k = -2; k <= 2; k++) {
        this.ultimateStrikes.push({
          id: this.nextEntityId++,
          hero: 'sareth',
          x: Math.max(80, Math.min(this.worldLength - 80, p.x + k * 145)),
          y: GROUND_Y,
          z: (k % 2) * 55,
          color: '#4ade80',
          secondaryColor: '#ccfbf1',
          life: 0.9,
          maxLife: 0.9,
          kind: 'arrowStorm',
        });
      }
      for (let a = 0; a < 16; a++) {
        const ang = -0.35 + (a / 15) * 0.7;
        const dirAng = p.facing === 1 ? ang : Math.PI - ang;
        this.spawnProjectile({
          fromPlayer: true,
          x: p.x,
          y: p.y - 70,
          z: -90 + (a % 5) * 45,
          vx: Math.cos(dirAng) * 960,
          vy: Math.sin(dirAng) * 460,
          radius: 11,
          damage: Math.round(stats.atk * 1.35 * ultMult),
          color: '#4ade80',
          glowColor: '#15803d',
          life: 1.1,
          maxLife: 1.1,
          pierce: true,
          kind: 'arrow',
          homing: true,
        });
      }
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 650) continue;
        e.slowTimer = Math.max(e.slowTimer, 4.5);
        this.damageEnemy(e, stats.atk * 3.6 * ultMult, e.x >= p.x ? 1 : -1, false, true, true);
      }
    } else if (p.hero === 'garren') {
      // SOVEREIGN JUDGMENT OF CAELUM: 5 Colossal 3D Light Sword-Pillars + Party 28% Heal & 4s Aegis!
      this.bellAegisTimer = Math.max(this.bellAegisTimer, 4.2);
      for (const h of HERO_ORDER) {
        if (this.heroHp[h] > 0) {
          const heal = Math.round(this.heroStats[h].maxHp * 0.28);
          this.heroHp[h] = Math.min(this.heroStats[h].maxHp, this.heroHp[h] + heal);
        }
      }
      for (let k = -2; k <= 2; k++) {
        const sx = Math.max(80, Math.min(this.worldLength - 80, p.x + k * 140));
        const sz = k === 0 ? p.z : (k % 2 === 0 ? -65 : 65);
        this.ultimateStrikes.push({
          id: this.nextEntityId++,
          hero: 'garren',
          x: sx,
          y: GROUND_Y,
          z: sz,
          color: '#60a5fa',
          secondaryColor: '#fef08a',
          life: 1.15,
          maxLife: 1.15,
          kind: 'judgmentSword',
        });
      }
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 620) continue;
        e.stunTimer = 3.5;
        e.slowTimer = Math.max(e.slowTimer, 4.0);
        this.damageEnemy(e, stats.atk * 4.2 * ultMult, e.x >= p.x ? 1 : -1, false, true, true);
      }
      this.spawnFloatingNumber(p.x, p.y - 116, 'SOVEREIGN AEGIS · +28% HP!', '#93c5fd', true, p.z);
    } else {
      // ECLIPSE CATACLYSM: 6 Hellfire Meteor & Magma-Violet Pillars across the courtyard!
      const targets = this.enemies.filter(
        (e) => e.state !== 'dead' && Math.abs(e.x - p.x) <= 650
      );
      for (let k = 0; k < 6; k++) {
        const tEnemy = targets[k % Math.max(1, targets.length)];
        const mx = tEnemy
          ? tEnemy.x + (k >= targets.length ? (k - 2) * 85 : 0)
          : p.x + p.facing * (90 + k * 85);
        const mz = tEnemy ? tEnemy.z : -80 + (k % 4) * 52;
        this.ultimateStrikes.push({
          id: this.nextEntityId++,
          hero: 'vespera',
          x: Math.max(80, Math.min(this.worldLength - 80, mx)),
          y: GROUND_Y,
          z: mz,
          color: '#e11d48',
          secondaryColor: '#f0abfc',
          life: 1.05,
          maxLife: 1.05,
          kind: 'eclipseMeteor',
        });
        this.spawnParticles(mx, GROUND_Y - 32, '#f97316', 18, 'ember', mz);
      }
      for (const e of targets) {
        this.damageEnemy(e, stats.atk * 4.8 * ultMult, e.x >= p.x ? 1 : -1, true, true, true);
        e.burnTimer = 6.0;
        if (!e.isBoss && e.hp > 0) {
          e.vy = -520;
          e.grounded = false;
        }
      }
    }

    this.emitHud();
  }

  // ==================== ARTIFICIAL BELLS (SINGLE-USE SHATTER ON TOLL!) ====================
  private cycleEquippedBell() {
    const curIdx = ARTIFICIAL_BELL_ORDER.indexOf(this.equippedBell);
    for (let step = 1; step <= ARTIFICIAL_BELL_ORDER.length; step++) {
      const cand = ARTIFICIAL_BELL_ORDER[(curIdx + step) % ARTIFICIAL_BELL_ORDER.length];
      if ((this.artificialBells[cand] || 0) > 0) {
        this.selectBell(cand);
        return;
      }
    }
    const next = ARTIFICIAL_BELL_ORDER[(curIdx + 1) % ARTIFICIAL_BELL_ORDER.length];
    this.selectBell(next);
  }

  private tryRingArtificialBell() {
    if (this.bellCooldown > 0) {
      this.showToast(`Acoustic ringing settling (${this.bellCooldown.toFixed(1)}s)`, 1.1);
      return;
    }

    let bellId = this.equippedBell;
    if ((this.artificialBells[bellId] || 0) <= 0) {
      const fallback = ARTIFICIAL_BELL_ORDER.find((id) => (this.artificialBells[id] || 0) > 0);
      if (!fallback) {
        this.showToast('No Artificial Bells left! Cast or buy new ones at Camp.', 2.0);
        return;
      }
      bellId = fallback;
      this.equippedBell = fallback;
    }

    const def = ARTIFICIAL_BELLS[bellId];
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const acousticsRank = this.save.skills.brassAcoustics || 0;
    const bellMult = 1 + stats.bellPowerBonus / 100;
    const extraDur = acousticsRank * 1.2;

    if (this.stage.isTraining) {
      // Practice Stillchime bells never deplete real camp stock during training!
      this.artificialBells[bellId] = Math.max(2, this.artificialBells[bellId] || 2);
      this.trainingBellUsed = true;
      if (this.trainingSkillUsed && this.trainingAoeUsed && this.trainingBellUsed) {
        this.markTrainingDrill('skillsAndBell');
      }
    } else {
      this.artificialBells[bellId] = Math.max(0, (this.artificialBells[bellId] || 0) - 1);
      this.bellsUsedThisRun[bellId] = (this.bellsUsedThisRun[bellId] || 0) + 1;

      let nextEquipped = this.equippedBell;
      if (this.artificialBells[nextEquipped] <= 0) {
        const nextAvail = ARTIFICIAL_BELL_ORDER.find((id) => (this.artificialBells[id] || 0) > 0);
        if (nextAvail) nextEquipped = nextAvail;
        this.equippedBell = nextEquipped;
      }

      this.callbacks.onBellConsumed(bellId, { ...this.artificialBells }, nextEquipped);
    }

    p.action = 'bellCast';
    p.actionTimer = 0;
    p.actionDuration = 0.42;
    p.invulnTimer = Math.max(p.invulnTimer, 0.55);
    this.bellCooldown = this.bellCooldownMax;
    this.hitstop = 0.06;
    this.addShake(13, 0.28);
    this.triggerCameraPunch(0.62, 0.4);
    sound.duckMusic(0.65);
    sound.playBellTollAndShatter();
    this.renderer.carveSnow(p.x, p.z, 195, 0.9, false);
    this.envState.recordImpact({
      simX: p.x,
      simY: p.y,
      simZ: p.z,
      radiusPx: 220,
      impulseX: 0,
      impulseY: 3.6,
      impulseZ: 1.4,
      kind: 'bell',
    });

    this.activeBellWave = {
      x: p.x,
      y: p.y,
      z: p.z,
      color: def.accentColor,
      glowColor: def.glowColor,
      bellId,
      timer: 0,
      duration: 0.78,
    };

    this.particles.push({
      x: p.x,
      y: p.y - 54,
      z: p.z,
      vx: 0,
      vy: 0,
      size: 145,
      color: def.accentColor,
      alpha: 1,
      life: 0.46,
      maxLife: 0.46,
      gravity: 0,
      kind: 'bellWave',
    });

    for (let s = 0; s < 28; s++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const spd = 140 + Math.random() * 340;
      this.particles.push({
        x: p.x + p.facing * 12,
        y: p.y - 78,
        z: p.z + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        vz: (Math.random() - 0.5) * 160,
        size: 5 + Math.floor(Math.random() * 5),
        color: s % 3 === 0 ? def.glowColor : s % 2 === 0 ? def.accentColor : '#d9a441',
        alpha: 1,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
        gravity: 680,
        kind: 'shard',
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 16,
      });
    }

    if (bellId === 'stillchime') {
      this.bellCritBuffTimer = 6.0 + extraDur;
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 760) continue;
        e.slowTimer = 5.5 + extraDur;
        if (e.state === 'windup') {
          e.state = 'hurt';
          e.stateTimer = 0.45;
        }
        this.damageEnemy(e, stats.atk * 0.75 * bellMult, e.x >= p.x ? 1 : -1, false, true);
      }
      this.showBanner('STILLCHIME SHATTERED · TIME STALLED!', 2.0);
    } else if (bellId === 'sunderToller') {
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 540) continue;
        const dir: 1 | -1 = e.x >= p.x ? 1 : -1;
        this.damageEnemy(e, stats.atk * 2.55 * bellMult, dir, true, true);
      }
      this.showBanner('SUNDER-TOLLER SHATTERED · CATACLYSM BLAST!', 2.0);
    } else if (bellId === 'tideknell') {
      for (const h of HERO_ORDER) {
        if (this.heroHp[h] > 0) {
          const heal = Math.round(this.heroStats[h].maxHp * 0.38 * (1 + acousticsRank * 0.08));
          this.heroHp[h] = Math.min(this.heroStats[h].maxHp, this.heroHp[h] + heal);
          this.heroMp[h] = Math.min(this.heroStats[h].maxMp, this.heroMp[h] + 30);
        }
      }
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 560) continue;
        e.slowTimer = 4.5 + extraDur;
        this.damageEnemy(e, stats.atk * 1.15 * bellMult, e.x >= p.x ? 1 : -1, false, true);
      }
      this.spawnFloatingNumber(p.x, p.y - 108, 'PARTY RESTORED!', '#2dd4bf', true, p.z);
      this.showBanner('TIDEKNELL SHATTERED · FROST MIST!', 2.0);
    } else if (bellId === 'hollowChime') {
      this.linkCooldown = 0;
      const count = 5 + Math.floor(acousticsRank * 0.5);
      for (let k = 0; k < count; k++) {
        const ang = -0.9 + (k / Math.max(1, count - 1)) * 1.8;
        const dirAngle = p.facing === 1 ? ang * 0.5 : Math.PI - ang * 0.5;
        this.spawnProjectile({
          fromPlayer: true,
          x: p.x,
          y: p.y - 68,
          z: p.z,
          vx: Math.cos(dirAngle) * 560,
          vy: Math.sin(dirAngle) * 420 - 110,
          radius: 13,
          damage: Math.round(stats.atk * 1.48 * bellMult),
          color: '#c084fc',
          glowColor: '#7e22ce',
          life: 1.8,
          maxLife: 1.8,
          pierce: true,
          kind: 'echoBell',
          homing: true,
        });
      }
      this.showBanner('HOLLOW-CHIME SHATTERED · PHANTOM CHOIR!', 2.0);
    } else if (bellId === 'curfewBell') {
      this.bellAegisTimer = 3.6 + extraDur * 0.8;
      p.invulnTimer = Math.max(p.invulnTimer, this.bellAegisTimer);
      for (const e of this.enemies) {
        if (e.state === 'dead' || Math.abs(e.x - p.x) > 500) continue;
        this.damageEnemy(e, stats.atk * 1.65 * bellMult, e.x >= p.x ? 1 : -1, false, true);
        if (!e.isBoss && e.hp > 0) {
          e.vy = -660;
          e.grounded = false;
        }
      }
      this.showBanner('CURFEW BELL SHATTERED · AEGIS WARD!', 2.0);
    }

    this.spawnFloatingNumber(p.x, p.y - 122, `${def.name} Shattered!`, def.glowColor, true, p.z);
    this.showToast(
      `${def.name} broke into shards! (${this.artificialBells[bellId]} left)`,
      2.4
    );
    this.emitHud();
  }

  private triggerCameraPunch(
    intensity: number,
    duration: number,
    focusX = this.player.x,
    focusZ = this.player.z
  ) {
    if (intensity >= this.camPunchTarget || this.camPunchTimer <= 0) {
      this.camPunchTarget = Math.max(0, Math.min(1, intensity));
      this.camPunchTimer = duration;
      this.camPunchFocusX = focusX;
      this.camPunchFocusZ = focusZ;
    }
  }

  private updateCameraPunch(dt: number) {
    if (this.camPunchTimer > 0) {
      this.camPunchTimer = Math.max(0, this.camPunchTimer - dt);
      this.camPunch += (this.camPunchTarget - this.camPunch) * Math.min(1, dt * 18);
    } else {
      this.camPunchTarget = 0;
      this.camPunch += (0 - this.camPunch) * Math.min(1, dt * 6.5);
      if (this.camPunch < 0.005) this.camPunch = 0;
    }
  }

  private updateAdaptiveMusic() {
    let desired: 'explore' | 'combat' | 'boss' = 'explore';
    const px = this.player.x;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (e.isBoss && this.zones[e.zoneIndex]?.triggered) {
        desired = 'boss';
        break;
      }
      if ((e.zoneIndex < 0 || this.zones[e.zoneIndex]?.triggered) && Math.abs(e.x - px) < 760) {
        desired = 'combat';
      }
    }
    if (desired !== this.currentMusicMode) {
      this.currentMusicMode = desired;
      sound.setMusicMode(desired);
    }
  }

  // ==================== MAIN UPDATE LOOP ====================
  private update(dt: number) {
    this.worldTime += dt;
    this.pollGamepadInputs();
    this.updateCameraPunch(dt);

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.updateShake(dt);
      return;
    }

    this.updateAdaptiveMusic();
    this.updateShake(dt);
    // Pass III & Volume V: Step authoritative world-owned environmental & resonance simulations ONLY while unpaused!
    this.envState.step(dt);
    this.envRecovery.advance(dt, {
      moisture: this.envState.getAmbientMoisture(),
      temperature: 0.3,
    });
    this.resonanceSim.step(dt);
    this.combatSim.step(dt);
    this.applyCombatSimEvents();
    this.syncResonanceProps();

    // Training Grounds: keep sparring partners alive, MP/Ult charged, and Hero healthy!
    if (this.stage.isTraining) {
      const activeH = this.player.hero;
      this.heroMp[activeH] = Math.min(this.heroStats[activeH].maxMp, this.heroMp[activeH] + dt * 28);
      if (this.heroHp[activeH] < this.heroStats[activeH].maxHp * 0.45) {
        this.heroHp[activeH] = this.heroStats[activeH].maxHp;
      }
      this.ultCharge = Math.min(100, this.ultCharge + dt * 22);
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.hp < e.maxHp * 0.25) {
          e.state = 'idle';
          e.hp = e.maxHp;
          e.shielded = e.kind === 'shieldbearer';
        }
      }
    }
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) this.zoneBanner = null;
    }
    if (this.recentToastTimer > 0) {
      this.recentToastTimer -= dt;
      if (this.recentToastTimer <= 0) this.recentToast = null;
    }
    if (this.goIndicatorTimer > 0) this.goIndicatorTimer -= dt;
    if (this.linkCooldown > 0) this.linkCooldown = Math.max(0, this.linkCooldown - dt);
    if (this.aoeCooldown > 0) this.aoeCooldown = Math.max(0, this.aoeCooldown - dt);
    if (this.bellCooldown > 0) this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    if (this.bellCritBuffTimer > 0) this.bellCritBuffTimer = Math.max(0, this.bellCritBuffTimer - dt);
    if (this.perfectDodgeWindow > 0) {
      this.perfectDodgeWindow = Math.max(0, this.perfectDodgeWindow - dt);
    }
    if (this.counterReadyTimer > 0) {
      this.counterReadyTimer = Math.max(0, this.counterReadyTimer - dt);
    }
    if (this.lastMoveTimer > 0) {
      this.lastMoveTimer = Math.max(0, this.lastMoveTimer - dt);
      if (this.lastMoveTimer <= 0) this.lastMoveName = null;
    }
    if (this.perfectDodgeFlash) {
      this.perfectDodgeFlash.timer += dt;
      if (this.perfectDodgeFlash.timer >= this.perfectDodgeFlash.duration) {
        this.perfectDodgeFlash = null;
      }
    }
    if (this.bellAegisTimer > 0) {
      this.bellAegisTimer = Math.max(0, this.bellAegisTimer - dt);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.1);
    }
    if (this.activeBellWave) {
      this.activeBellWave.timer += dt;
      if (this.activeBellWave.timer >= this.activeBellWave.duration) {
        this.activeBellWave = null;
      }
    }
    if (this.ultFlash) {
      this.ultFlash.timer += dt;
      if (this.ultFlash.timer >= this.ultFlash.duration) {
        this.ultFlash = null;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.linkChain = 0;
        this.styleScore = 0;
        this.recentMoveKeys = [];
        this.lastMoveName = null;
        this.lastMoveTimer = 0;
      }
    }

    const salvageRank = this.save.skills.salvageSense || 0;
    for (const h of HERO_ORDER) {
      const stats = this.heroStats[h];
      const mpRegen = (h === this.player.hero ? 5.2 : 7.0) * (1 + salvageRank * 0.15);
      this.heroMp[h] = Math.min(stats.maxMp, this.heroMp[h] + mpRegen * dt);
      if (h !== this.player.hero && this.heroHp[h] > 0) {
        this.heroHp[h] = Math.min(stats.maxHp, this.heroHp[h] + 2.8 * dt);
      }
    }

    this.updatePlayer(dt);
    this.updateZones();
    this.updateAoeZones(dt);
    const enemyPositions = new Map(this.enemies.map(enemy => [enemy, { x: enemy.x, z: enemy.z }]));
    this.updateEnemies(dt);
    this.resolve3dCrowdBodies(dt);
    const solids = solidWorldProps(this.props);
    solids.push({ x: this.player.x, y: this.player.y, z: this.player.z, radius: 22, height: 68 });
    for (const enemy of this.enemies) {
      const from = enemyPositions.get(enemy);
      if (from && enemy.state !== 'dead') resolveSolidMove(enemy, from, enemy.isBoss ? 34 : 22, solids);
    }
    this.updateProjectiles(dt);
    this.updateOrbs(dt);
    this.updateGroundLoot(dt);
    this.updateProps(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.06) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private resolve3dCrowdBodies(dt: number) {
    const bodies: PhysicsBody[] = [];
    for (const e of this.enemies) {
      if (e.state === 'dead' || !e.grounded) continue;
      bodies.push({
        x: e.x,
        y: e.y,
        z: e.z,
        vx: e.vx,
        vy: e.vy,
        vz: e.vz,
        grounded: e.grounded,
        radius: e.isBoss ? 48 : 28,
        mass: e.isBoss ? 5 : 1,
      });
    }
    if (bodies.length >= 2) {
      this.physics.resolveCrowdSeparation(bodies, dt, 48, this.worldLength - 48);
      let idx = 0;
      for (const e of this.enemies) {
        if (e.state === 'dead' || !e.grounded) continue;
        e.x = bodies[idx].x;
        e.z = bodies[idx].z;
        idx++;
      }
    }
  }

  private updateShake(dt: number) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeMag = 0;
    }
  }

  private addShake(mag: number, duration: number) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private showBanner(text: string, duration = 2.1) {
    this.zoneBanner = text;
    this.zoneBannerTimer = duration;
  }

  private showToast(text: string, duration = 2.4) {
    this.recentToast = text;
    this.recentToastTimer = duration;
  }

  // ==================== FLUID 2.5D PHYSICS MOVEMENT, DOUBLE-JUMP & CANCELING ====================
  private updatePlayer(dt: number) {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.attackBuffer > 0) this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    if (this.heavyBuffer > 0) this.heavyBuffer = Math.max(0, this.heavyBuffer - dt);

    if (p.grounded) {
      p.coyoteTimer = 0.12;
      p.jumpsRemaining = 2;
      p.airDashesRemaining = 1;
      p.airComboStep = 0;
      if (p.action !== 'heavyFinisher') this.heavyIsAerialSpike = false;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    const { wishX, wishZ } = this.getMoveWish();
    const speedX = stats.moveSpeed * 1.18;
    const speedZ = stats.moveSpeed * 0.88;

    const isNormalSwing =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'airAttack';

    const isHeavyAction =
      p.action === 'heavy1' ||
      p.action === 'heavy2' ||
      p.action === 'heavyFinisher' ||
      p.action === 'dashAttack' ||
      p.action === 'counterStrike';

    const inBusyAction =
      isNormalSwing ||
      isHeavyAction ||
      p.action === 'launcher' ||
      p.action === 'plunge' ||
      p.action === 'skill' ||
      p.action === 'aoeCast' ||
      p.action === 'ultCast' ||
      p.action === 'bellCast' ||
      p.action === 'dash' ||
      p.action === 'hurt' ||
      p.action === 'linkEntry';

    // Jump-cancel out of normal ground/air swings OR execute Ground Jump / Double Jump!
    const bind = loadBindings();
    const holdingDownAny =
      this.keys.has(bind.moveDown) ||
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.gpMoveZ > 0.45;
    const dropThrough =
      holdingDownAny &&
      (this.keys.has(bind.jump) || this.keys.has('Space') || this.gpJumpHeld) &&
      p.y < GROUND_Y - 10;

    if (
      this.jumpBuffer > 0 &&
      !dropThrough &&
      (!inBusyAction || isNormalSwing) &&
      (p.grounded || p.coyoteTimer > 0 || p.jumpsRemaining > 0)
    ) {
      const isDoubleJump = !p.grounded && p.coyoteTimer <= 0;
      if (isDoubleJump) {
        this.trainingDoubleJumped = true;
        if (this.trainingMoved) this.markTrainingDrill('moveJump');
      }
      p.vy = isDoubleJump ? -780 : -850;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpsRemaining = isDoubleJump ? 0 : 1;
      p.action = 'jump';
      p.actionTimer = 0;
      this.jumpBuffer = 0;
      sound.playJump();
      if (!isDoubleJump) {
        this.renderer.carveSnow(p.x, p.z, 38, 0.72, false);
      }
      this.spawnParticles(
        p.x,
        p.y - 6,
        isDoubleJump ? HERO_PROFILES[p.hero].accentColor : '#c8bba8',
        isDoubleJump ? 14 : 8,
        isDoubleJump ? 'spark' : 'dust',
        p.z
      );
    }

    let overridePhysicsVel = false;
    let steerMult = 1.0;

    if (inBusyAction && p.action !== 'jump') {
      p.actionTimer += dt;
      if (p.action === 'dash') {
        if (this.attackBuffer > 0 || this.heavyBuffer > 0) {
          this.attackBuffer = 0;
          this.heavyBuffer = 0;
          if (this.counterReadyTimer > 0) {
            this.startCounterStrike();
          } else {
            this.startDashAttack();
          }
          overridePhysicsVel = true;
        } else {
          overridePhysicsVel = true;
          p.vx = p.dashDirX * 790;
          p.vz = p.dashDirZ * 560;
          p.vy = 0;
          if (p.y >= GROUND_Y - 18) {
            this.renderer.carveSnow(p.x, p.z, 34, 0.65, false);
          }
          if (Math.floor(p.actionTimer * 42) % 2 === 0) {
            this.afterimages.push({
              x: p.x,
              y: p.y,
              z: p.z,
              facing: p.facing,
              hero: p.hero,
              action: p.action,
              alpha: 0.72,
              tint: stats.weaponAuraColor,
            });
          }
        }
      } else if (p.action === 'dashAttack') {
        overridePhysicsVel = true;
        p.vx *= 0.92;
        p.vz *= 0.9;
        if (Math.floor(p.actionTimer * 36) % 2 === 0) {
          this.afterimages.push({
            x: p.x,
            y: p.y,
            z: p.z,
            facing: p.facing,
            hero: p.hero,
            action: 'dashAttack',
            alpha: 0.45,
            tint: stats.weaponAuraColor,
          });
        }
      } else if (p.action === 'counterStrike') {
        overridePhysicsVel = true;
        p.vx *= 0.88;
        p.vz *= 0.88;
      } else if (p.hero === 'sareth' && p.action === 'heavy1' && p.actionTimer < 0.16) {
        overridePhysicsVel = true;
        p.vx *= 0.94;
        p.vz = wishZ * speedZ * 0.55;
      } else if (isHeavyAction) {
        steerMult = 0.45;
      } else if (p.action === 'plunge') {
        overridePhysicsVel = true;
        p.vx = p.facing * 190;
        p.vz = wishZ * speedZ * 0.5;
        p.vy = Math.max(p.vy, 990);
      } else if (p.action === 'skill') {
        overridePhysicsVel = true;
        if (p.hero === 'alina' || p.hero === 'garren') {
          p.vx = p.facing * (p.actionTimer < 0.2 ? 560 : 110);
        } else if (p.hero === 'sareth' && p.actionTimer < 0.14) {
          p.vx = -p.facing * 340;
        } else {
          p.vx *= 0.86;
        }
        p.vz = wishZ * speedZ * 0.65;
      } else if (p.action === 'hurt') {
        overridePhysicsVel = true;
        p.vx *= 0.91;
        p.vz *= 0.91;
      } else if (isNormalSwing) {
        // Freedom during attacks: allow 60% live directional steering in X & Z!
        steerMult = 0.62;
      } else {
        steerMult = 0.35;
      }

      if (
        (isNormalSwing ||
          isHeavyAction ||
          p.action === 'launcher' ||
          p.action === 'plunge' ||
          p.action === 'linkEntry') &&
        p.actionTimer >= 0.03 &&
        p.actionTimer <= p.actionDuration * 0.84
      ) {
        // Grounded Sareth handles Heavy Branches through high-impact bow shots; aerial Spike/Riposte & melee props still check melee
        const skipSarethGroundBranch =
          p.hero === 'sareth' &&
          (p.action === 'heavy1' ||
            p.action === 'heavy2' ||
            (p.action === 'heavyFinisher' && !this.heavyIsAerialSpike) ||
            p.action === 'dashAttack');
        if (!skipSarethGroundBranch) {
          const heavyBreak =
            p.action === 'attack3' ||
            p.action === 'launcher' ||
            p.action === 'plunge' ||
            p.action === 'linkEntry' ||
            p.action === 'heavy1' ||
            p.action === 'heavyFinisher' ||
            p.action === 'counterStrike' ||
            (p.action === 'dashAttack' && p.hero === 'garren');
          const heavyLaunch =
            p.action === 'launcher' ||
            p.action === 'counterStrike' ||
            (p.action === 'heavy2' && p.hero === 'garren') ||
            (p.action === 'heavyFinisher' && p.hero === 'garren' && !this.heavyIsAerialSpike);
          const extraMult =
            p.action === 'counterStrike'
              ? 2.05
              : p.action === 'heavyFinisher'
                ? this.heavyIsAerialSpike
                  ? 1.65
                  : p.hero === 'garren'
                    ? 2.15
                    : 2.1
                : p.action === 'heavy2'
                  ? p.hero === 'garren'
                    ? 1.7
                    : 1.55
                  : p.action === 'heavy1'
                    ? p.hero === 'garren'
                      ? 1.5
                      : p.hero === 'alina'
                        ? 1.45
                        : 1.25
                    : p.action === 'dashAttack'
                      ? p.hero === 'garren'
                        ? 1.45
                        : p.hero === 'alina'
                          ? 1.38
                          : 1.22
                      : 1.0;
          const forceCrit =
            p.action === 'counterStrike' ||
            p.action === 'heavyFinisher';
          const stunDur = p.action === 'heavy1' && p.hero === 'garren' ? 1.25 : 0;
          this.checkPlayerMeleeHit(extraMult, heavyBreak, heavyLaunch, forceCrit, stunDur);
        }
      }
      if (
        p.action === 'skill' &&
        (p.hero === 'alina' || p.hero === 'garren') &&
        p.actionTimer >= 0.05 &&
        p.actionTimer <= 0.3
      ) {
        this.checkPlayerMeleeHit(1.6, true, false);
      }

      if (
        (p.action === 'attack1' || p.action === 'attack2' || p.action === 'attack3') &&
        p.actionTimer >= p.actionDuration * 0.55 &&
        this.heavyBuffer > 0
      ) {
        this.heavyBuffer = 0;
        this.startHeavyAttack();
      } else if (
        (p.action === 'attack1' || p.action === 'attack2' || p.action === 'attack3') &&
        p.actionTimer >= p.actionDuration * 0.68 &&
        this.attackBuffer > 0
      ) {
        this.attackBuffer = 0;
        this.startAttack();
      } else if (p.action === 'airAttack' && !p.grounded && p.actionTimer >= p.actionDuration * 0.55 && this.heavyBuffer > 0) {
        this.heavyBuffer = 0;
        this.startHeavyAttack();
      } else if (
        p.action === 'airAttack' &&
        !p.grounded &&
        p.actionTimer >= p.actionDuration * 0.62 &&
        this.attackBuffer > 0 &&
        p.airComboStep < 3
      ) {
        this.attackBuffer = 0;
        this.startAttack();
      } else if (p.actionTimer >= p.actionDuration) {
        if (p.action === 'heavyFinisher') this.heavyIsAerialSpike = false;
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
      }
    } else {
      if (wishX !== 0) {
        p.facing = wishX > 0 ? 1 : -1;
      }
      if (p.grounded) {
        const moving = Math.abs(wishX) > 0.01 || Math.abs(wishZ) > 0.01;
        if (moving) {
          this.trainingMoved = true;
          if (this.trainingDoubleJumped) this.markTrainingDrill('moveJump');
        }
        p.action = moving ? 'run' : 'idle';
      }

      if (this.counterReadyTimer > 0 && (this.attackBuffer > 0 || this.heavyBuffer > 0)) {
        this.attackBuffer = 0;
        this.heavyBuffer = 0;
        this.startCounterStrike();
      } else if (this.heavyBuffer > 0) {
        this.heavyBuffer = 0;
        this.startHeavyAttack();
      } else if (this.attackBuffer > 0) {
        this.attackBuffer = 0;
        this.startAttack();
      }
    }

    const wasGrounded = p.grounded;
    const wasPlunging = p.action === 'plunge' && !p.grounded;

    // Step 3D Impulse-Momentum Physics Engine!
    const playerBody: PhysicsBody = {
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      vy: p.vy,
      vz: p.vz,
      grounded: p.grounded,
      radius: 26,
      mass: 1,
    };

    this.physics.stepCharacter(
      playerBody,
      {
        wishX: wishX * steerMult,
        wishZ: wishZ * steerMult,
        maxSpeedX: speedX * steerMult,
        maxSpeedZ: speedZ * steerMult,
        groundAccel: 3400,
        airAccel: 2600,
        groundFriction: 2900,
        airDrag: 900,
        gravity: p.action === 'dash' ? 0 : GRAVITY,
        fallGravityMult: 1.24,
        jumpHeld: this.keys.has('Space') || this.gpJumpHeld,
        dropThrough,
        worldMinX: 48,
        worldMaxX: this.worldLength - 48,
      },
      this.platforms,
      dt,
      overridePhysicsVel
    );

    const solids = solidWorldProps(this.props);
    for (const enemy of this.enemies) {
      if (enemy.state !== 'dead') {
        solids.push({ x: enemy.x, y: enemy.y, z: enemy.z, radius: enemy.isBoss ? 34 : 22, height: 70 });
      }
    }
    resolveSolidMove(playerBody, p, 22, solids);
    p.x = playerBody.x;
    p.y = playerBody.y;
    p.z = playerBody.z;
    p.vx = playerBody.vx;
    p.vy = playerBody.vy;
    p.vz = playerBody.vz;
    p.grounded = playerBody.grounded;

    if (!wasGrounded && p.grounded && p.y >= GROUND_Y - 8 && !wasPlunging) {
      this.renderer.carveSnow(p.x, p.z, 42, 0.7, false);
    }

    if (p.grounded && p.y >= GROUND_Y - 6 && Math.hypot(p.vx, p.vz) > 45 && p.action !== 'dash') {
      this.stepSnowTimer -= dt;
      if (this.stepSnowTimer <= 0) {
        this.stepSnowTimer = 0.095;
        this.renderer.carveSnow(
          p.x - p.facing * 6,
          p.z + (Math.random() - 0.5) * 8,
          22,
          0.42,
          false
        );
      }
    }

    if (wasPlunging && p.grounded) {
      this.renderer.carveSnow(p.x, p.z, 96, 0.95, p.hero === 'alina' || p.hero === 'vespera');
      p.action = 'idle';
      p.actionTimer = 0;
      this.addShake(9, 0.16);
      sound.playHit(true);
      const col = HERO_PROFILES[p.hero].accentColor;
      this.particles.push({
        x: p.x,
        y: p.y - 12,
        z: p.z,
        vx: 0,
        vy: 0,
        size: 88,
        color: col,
        alpha: 0.9,
        life: 0.25,
        maxLife: 0.25,
        gravity: 0,
        kind: 'ring',
      });
      this.spawnParticles(p.x, p.y - 8, col, 16, 'spark', p.z);
      const footRank = this.save.skills.footwork || 0;
      const plungeDmg = stats.atk * (1.5 + footRank * 0.12) * this.getActiveAtkMultiplier();
      for (const e of this.enemies) {
        if (
          e.state !== 'dead' &&
          Math.hypot(e.x - p.x, (e.z - p.z) * 1.25) <= 145 &&
          Math.abs(e.y - p.y) <= 84
        ) {
          this.damageEnemy(e, plungeDmg, e.x >= p.x ? 1 : -1, p.hero === 'vespera', true);
        }
      }
    }

    if (!p.grounded && !inBusyAction) {
      p.action = p.vy < 0 ? 'jump' : 'fall';
    }
  }

  private getAimedFloorPoint(): { x: number; z: number; aim: ReturnType<GameEngine['getRangedAim']> } {
    const p = this.player;
    const aim = this.getRangedAim();
    p.facing = aim.aimFacing;
    if (this.mouseAimActive) {
      const clampedDx = Math.max(-420, Math.min(420, this.mouseFloorX - p.x));
      return {
        x: Math.max(80, Math.min(this.worldLength - 80, p.x + clampedDx)),
        z: this.mouseFloorZ,
        aim,
      };
    }
    return {
      x: Math.max(80, Math.min(this.worldLength - 80, aim.targetX)),
      z: aim.targetZ,
      aim,
    };
  }

  private getActiveAtkMultiplier(): number {
    return this.bellAegisTimer > 0 ? 1.35 : 1.0;
  }

  private startAttack() {
    if (this.counterReadyTimer > 0) {
      this.startCounterStrike();
      return;
    }

    const p = this.player;
    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    p.hitIdsThisSwing.clear();

    let aimInfo: ReturnType<GameEngine['getRangedAim']> | null = null;
    if (p.hero === 'sareth' || p.hero === 'vespera') {
      aimInfo = this.getRangedAim();
      p.facing = aimInfo.aimFacing;
    }

    const bind = loadBindings();
    const holdingDown =
      this.keys.has(bind.moveDown) ||
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.gpMoveZ > 0.45;
    let style: SlashArc['style'] = 'crescent';

    if (!p.grounded) {
      if (holdingDown) {
        p.action = 'plunge';
        p.actionTimer = 0;
        p.actionDuration = 0.45;
        p.vy = 990;
        style = 'plunge';
        this.recordMoveStyle('plunge', 'DIVING PLUNGE', 12);
        this.markTrainingDrill('airPlunge');
      } else if (p.airComboStep >= 2) {
        this.startAerialSpike();
        return;
      } else {
        p.airComboStep += 1;
        p.action = 'airAttack';
        p.actionTimer = 0;
        p.actionDuration = 0.21;
        p.vy = Math.min(p.vy, -230);
        this.recordMoveStyle(
          `airJuggle${p.airComboStep}`,
          `AERIAL JUGGLE ${p.airComboStep}`,
          10
        );
      }
    } else if (p.comboWindow > 0 && p.comboStep === 3) {
      // 4th Light Finisher: Sky-Splitting Launcher!
      p.comboStep = 0;
      p.action = 'launcher';
      p.actionTimer = 0;
      p.actionDuration = 0.27;
      p.comboWindow = 0.42;
      p.vy = -510;
      p.grounded = false;
      p.vx = p.facing * 165;
      style = 'launcher';
      this.recordMoveStyle('launcher', 'SKY LAUNCHER', 14);
      this.markTrainingDrill('airPlunge');
    } else {
      if (p.comboWindow > 0 && p.comboStep === 1) {
        p.comboStep = 2;
        p.action = 'attack2';
        p.actionDuration = p.hero === 'garren' ? 0.25 : 0.19;
      } else if (p.comboWindow > 0 && p.comboStep === 2) {
        p.comboStep = 3;
        p.action = 'attack3';
        p.actionDuration = p.hero === 'garren' ? 0.3 : 0.24;
        style = 'heavy';
        this.markTrainingDrill('lightCombo');
      } else {
        p.comboStep = 1;
        p.action = 'attack1';
        p.actionDuration = p.hero === 'garren' ? 0.24 : 0.18;
      }
      p.actionTimer = 0;
      p.comboWindow = 0.58;
      p.vx += p.facing * (p.hero === 'sareth' ? 35 : p.comboStep === 3 ? 185 : 120);
      this.recordMoveStyle(
        `light${p.comboStep}`,
        p.comboStep === 3 ? 'TRIPLE CLEAVE' : `STRIKE ${p.comboStep}`,
        p.comboStep === 3 ? 12 : 7
      );
    }

    sound.playHeroSwing(p.hero, p.comboStep === 3 || p.action === 'launcher' || p.action === 'plunge');
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 42,
        p.z,
        p.comboStep === 3 ? 64 : 46,
        p.comboStep === 3 ? 0.75 : 0.5,
        p.hero === 'vespera'
      );
    }

    if (p.hero === 'sareth' && aimInfo) {
      const mult = (p.comboStep === 3 ? 1.42 : 1.06) * atkBuff;
      const arrowSpeed = 890;
      this.spawnProjectile({
        fromPlayer: true,
        x: aimInfo.originX,
        y: aimInfo.originY,
        z: aimInfo.originZ,
        vx: Math.cos(aimInfo.angle) * arrowSpeed,
        vy: Math.sin(aimInfo.angle) * arrowSpeed,
        vz: aimInfo.vzRatio * arrowSpeed,
        radius: 8,
        damage: Math.round(stats.atk * mult),
        color: '#86efac',
        glowColor: '#16a34a',
        life: 1.0,
        maxLife: 1.0,
        pierce: p.comboStep === 3,
        kind: 'arrow',
      });
    } else if (p.hero === 'vespera' && aimInfo) {
      const mult = (p.comboStep === 3 ? 1.35 : 1.04) * atkBuff;
      const boltSpeed = 700;
      this.spawnProjectile({
        fromPlayer: true,
        x: aimInfo.originX,
        y: aimInfo.originY,
        z: aimInfo.originZ,
        vx: Math.cos(aimInfo.angle) * boltSpeed,
        vy: Math.sin(aimInfo.angle) * boltSpeed,
        vz: aimInfo.vzRatio * boltSpeed,
        radius: 11,
        damage: Math.round(stats.atk * mult),
        color: '#fbbf24',
        glowColor: '#ea580c',
        life: 0.95,
        maxLife: 0.95,
        pierce: p.comboStep === 3,
        kind: 'flame',
        appliesBurn: true,
      });
    }

    if (p.hero !== 'sareth') {
      const arcCol = HERO_PROFILES[p.hero].accentColor;
      const weaponAura = stats.weaponAuraColor;
      const flipArc = p.comboStep === 2 || (p.action === 'airAttack' && p.airComboStep === 2);
      this.slashArcs.push({
        x: p.x + p.facing * (p.comboStep === 3 ? 34 : 28),
        y: p.y - 52,
        z: p.z,
        radiusX: p.hero === 'garren' ? 88 : p.comboStep === 3 ? 80 : 68,
        radiusY: p.comboStep === 3 || p.action === 'launcher' ? 60 : 44,
        startAngle: flipArc ? -1.15 : -1.25,
        endAngle: flipArc ? 1.05 : 1.25,
        facing: p.facing,
        color: arcCol,
        glowColor: weaponAura,
        coreColor: '#ffffff',
        life: p.comboStep === 3 ? 0.22 : 0.18,
        maxLife: p.comboStep === 3 ? 0.22 : 0.18,
        thickness: p.comboStep === 3 ? 17 : 11,
        style,
      });
    }
  }

  private startAerialSpike() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    p.hitIdsThisSwing.clear();
    p.airComboStep = 3;
    this.heavyIsAerialSpike = true;
    p.action = 'heavyFinisher';
    p.actionTimer = 0;
    p.actionDuration = 0.27;
    p.vy = -130;

    sound.playHeavyBranch();
    sound.playHeroSwing(p.hero, true);
    this.addShake(7, 0.14);
    this.triggerCameraPunch(0.38, 0.22);
    this.recordMoveStyle('airSpike', 'AERIAL SPIKE FINISHER', 18);

    const col = HERO_PROFILES[p.hero].accentColor;
    this.slashArcs.push({
      x: p.x + p.facing * 32,
      y: p.y - 44,
      z: p.z,
      radiusX: 92,
      radiusY: 64,
      startAngle: -1.1,
      endAngle: 1.4,
      facing: p.facing,
      color: col,
      glowColor: stats.weaponAuraColor,
      coreColor: '#ffffff',
      life: 0.24,
      maxLife: 0.24,
      thickness: 16,
      style: 'plunge',
    });

    if (p.hero === 'sareth' || p.hero === 'vespera') {
      const aim = this.getRangedAim();
      p.facing = aim.aimFacing;
      const spd = p.hero === 'sareth' ? 960 : 760;
      const ang = p.facing === 1 ? 0.42 : Math.PI - 0.42;
      this.spawnProjectile({
        fromPlayer: true,
        x: aim.originX,
        y: aim.originY,
        z: aim.originZ,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: aim.vzRatio * spd,
        radius: 12,
        damage: Math.round(stats.atk * 1.55 * atkBuff),
        color: p.hero === 'sareth' ? '#4ade80' : '#f97316',
        glowColor: p.hero === 'sareth' ? '#15803d' : '#dc2626',
        life: 0.95,
        maxLife: 0.95,
        pierce: true,
        kind: p.hero === 'sareth' ? 'arrow' : 'flame',
        appliesBurn: p.hero === 'vespera',
        appliesSlow: p.hero === 'sareth',
      });
    }
  }

  // Hero-Unique Heavy Branch Combos: M / G / Y on Controller (X->Y, X->X->Y, X->X->X->Y, Up+Y Sky Launcher!)
  private startHeavyAttack() {
    if (this.counterReadyTimer > 0) {
      this.startCounterStrike();
      return;
    }

    const p = this.player;
    const bind = loadBindings();
    const holdingDown =
      this.keys.has(bind.moveDown) ||
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.gpMoveZ > 0.45;
    const holdingUp =
      this.keys.has(bind.moveUp) ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.gpMoveZ < -0.55;

    if (!p.grounded) {
      if (holdingDown) {
        p.action = 'plunge';
        p.actionTimer = 0;
        p.actionDuration = 0.45;
        p.vy = 990;
        this.recordMoveStyle('plunge', 'DIVING PLUNGE', 12);
        this.markTrainingDrill('airPlunge');
        return;
      }
      this.startAerialSpike();
      this.markTrainingDrill('airPlunge');
      return;
    }

    // Dedicated Controller / Keyboard Sky Launcher shortcut: Up + Heavy (W+M / Up+Y)
    if (holdingUp && p.comboWindow <= 0) {
      p.comboStep = 0;
      p.action = 'launcher';
      p.actionTimer = 0;
      p.actionDuration = 0.27;
      p.comboWindow = 0.42;
      p.vy = -510;
      p.grounded = false;
      p.vx = p.facing * 165;
      sound.playHeavyBranch();
      sound.playHeroSwing(p.hero, true);
      this.recordMoveStyle('launcher', 'SKY LAUNCHER', 14);
      this.markTrainingDrill('airPlunge');
      return;
    }

    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    const branchStep = p.comboWindow > 0 ? p.comboStep : 0;
    if (branchStep >= 1) {
      this.markTrainingDrill('heavyBranch');
    }
    p.comboStep = 0;
    p.comboWindow = 0;
    p.hitIdsThisSwing.clear();
    this.heavyIsAerialSpike = false;

    const action: PlayerAction =
      branchStep >= 3 ? 'heavyFinisher' : branchStep === 2 ? 'heavy2' : 'heavy1';
    p.action = action;
    p.actionTimer = 0;
    p.actionDuration =
      action === 'heavyFinisher' ? 0.34 : action === 'heavy2' ? 0.3 : 0.25;

    sound.playHeavyBranch();
    sound.playHeroSwing(p.hero, true);
    this.addShake(action === 'heavyFinisher' ? 11 : 7, 0.16);
    this.triggerCameraPunch(action === 'heavyFinisher' ? 0.48 : 0.24, 0.24);
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 48,
        p.z,
        action === 'heavyFinisher' ? 86 : 64,
        0.85,
        p.hero === 'alina' || p.hero === 'vespera'
      );
    }
    const accent = HERO_PROFILES[p.hero].accentColor;
    const aura = stats.weaponAuraColor;

    if (p.hero === 'alina') {
      if (action === 'heavy1') {
        p.vx += p.facing * 240;
        this.recordMoveStyle('alinaH1', 'EMBER POMMEL REND', 16);
        this.slashArcs.push({
          x: p.x + p.facing * 38,
          y: p.y - 48,
          z: p.z,
          radiusX: 94,
          radiusY: 56,
          startAngle: -1.25,
          endAngle: 1.25,
          facing: p.facing,
          color: '#f97316',
          glowColor: '#fbbf24',
          coreColor: '#ffffff',
          life: 0.24,
          maxLife: 0.24,
          thickness: 17,
          style: 'cross',
        });
      } else if (action === 'heavy2') {
        p.vx += p.facing * 120;
        this.recordMoveStyle('alinaH2', 'CINDER CYCLONE', 20);
        this.slashArcs.push({
          x: p.x,
          y: p.y - 46,
          z: p.z,
          radiusX: 128,
          radiusY: 58,
          startAngle: -Math.PI,
          endAngle: Math.PI,
          facing: p.facing,
          color: '#fbbf24',
          glowColor: '#ea580c',
          coreColor: '#ffffff',
          life: 0.28,
          maxLife: 0.28,
          thickness: 18,
          style: 'spin',
        });
        this.spawnParticles(p.x, p.y - 42, '#f97316', 18, 'ember', p.z);
      } else {
        p.vx += p.facing * 260;
        p.invulnTimer = Math.max(p.invulnTimer, 0.24);
        this.recordMoveStyle('alinaH3', 'SUNBURST EXECUTION', 26);
        this.slashArcs.push({
          x: p.x + p.facing * 44,
          y: p.y - 50,
          z: p.z,
          radiusX: 118,
          radiusY: 74,
          startAngle: -1.35,
          endAngle: 1.35,
          facing: p.facing,
          color: '#fde047',
          glowColor: '#f97316',
          coreColor: '#ffffff',
          life: 0.3,
          maxLife: 0.3,
          thickness: 22,
          style: 'cross',
        });
        this.spawnProjectile({
          fromPlayer: true,
          x: p.x + p.facing * 36,
          y: p.y - 48,
          z: p.z,
          vx: p.facing * 720,
          vy: 0,
          radius: 15,
          damage: Math.round(stats.atk * 1.15 * atkBuff),
          color: '#fde047',
          glowColor: '#ea580c',
          life: 0.65,
          maxLife: 0.65,
          pierce: true,
          kind: 'flame',
          appliesBurn: true,
        });
      }
    } else if (p.hero === 'sareth') {
      const aim = this.getRangedAim();
      p.facing = aim.aimFacing;
      if (action === 'heavy1') {
        p.vx = -p.facing * 260;
        p.vy = -190;
        p.grounded = false;
        this.recordMoveStyle('sarethH1', 'SNAP-VOLLEY FLIP', 16);
        const spd = 920;
        for (const off of [-0.14, 0, 0.14]) {
          const ang = aim.angle + off;
          this.spawnProjectile({
            fromPlayer: true,
            x: aim.originX,
            y: aim.originY,
            z: aim.originZ,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            vz: aim.vzRatio * spd,
            radius: 9,
            damage: Math.round(stats.atk * 0.96 * atkBuff),
            color: '#4ade80',
            glowColor: '#15803d',
            life: 0.9,
            maxLife: 0.9,
            pierce: false,
            kind: 'arrow',
            appliesSlow: true,
          });
        }
      } else if (action === 'heavy2') {
        this.recordMoveStyle('sarethH2', 'PINNING GALE SHOT', 20);
        const spd = 1040;
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(aim.angle) * spd,
          vy: Math.sin(aim.angle) * spd,
          vz: aim.vzRatio * spd,
          radius: 14,
          damage: Math.round(stats.atk * 1.75 * atkBuff),
          color: '#2dd4bf',
          glowColor: '#10b981',
          life: 1.05,
          maxLife: 1.05,
          pierce: true,
          kind: 'arrow',
          appliesSlow: true,
        });
        this.spawnParticles(aim.originX, aim.originY, '#4ade80', 14, 'spark', aim.originZ);
      } else {
        this.recordMoveStyle('sarethH3', 'IRONBACK THORN-SPLIT', 26);
        const spd = 980;
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(aim.angle) * spd,
          vy: Math.sin(aim.angle) * spd,
          vz: aim.vzRatio * spd,
          radius: 13,
          damage: Math.round(stats.atk * 1.7 * atkBuff),
          color: '#bef264',
          glowColor: '#16a34a',
          life: 1.05,
          maxLife: 1.05,
          pierce: true,
          kind: 'arrow',
          appliesSlow: true,
        });
        for (const off of [-0.36, -0.18, 0.18, 0.36]) {
          const ang = aim.angle + off;
          this.spawnProjectile({
            fromPlayer: true,
            x: aim.originX,
            y: aim.originY,
            z: aim.originZ,
            vx: Math.cos(ang) * 760,
            vy: Math.sin(ang) * 760,
            vz: aim.vzRatio * 760,
            radius: 8,
            damage: Math.round(stats.atk * 0.62 * atkBuff),
            color: '#4ade80',
            glowColor: '#0f766e',
            life: 1.2,
            maxLife: 1.2,
            pierce: false,
            kind: 'arrow',
            appliesSlow: true,
            homing: true,
          });
        }
      }
    } else if (p.hero === 'garren') {
      if (action === 'heavy1') {
        p.vx += p.facing * 260;
        this.recordMoveStyle('garrenH1', 'SHIELD-BASH SLAM', 16);
        this.slashArcs.push({
          x: p.x + p.facing * 42,
          y: p.y - 46,
          z: p.z,
          radiusX: 98,
          radiusY: 54,
          startAngle: -1.1,
          endAngle: 1.15,
          facing: p.facing,
          color: '#93c5fd',
          glowColor: '#3b82f6',
          coreColor: '#ffffff',
          life: 0.24,
          maxLife: 0.24,
          thickness: 18,
          style: 'heavy',
        });
        this.particles.push({
          x: p.x + p.facing * 44,
          y: p.y - 36,
          z: p.z,
          vx: 0,
          vy: 0,
          size: 86,
          color: '#93c5fd',
          alpha: 0.9,
          life: 0.24,
          maxLife: 0.24,
          gravity: 0,
          kind: 'ring',
        });
      } else if (action === 'heavy2') {
        p.vx += p.facing * 140;
        p.invulnTimer = Math.max(p.invulnTimer, 0.3);
        this.recordMoveStyle('garrenH2', 'VAELOR CLEAVE ARC', 20);
        this.slashArcs.push({
          x: p.x + p.facing * 28,
          y: p.y - 48,
          z: p.z,
          radiusX: 132,
          radiusY: 64,
          startAngle: -Math.PI,
          endAngle: Math.PI,
          facing: p.facing,
          color: '#bfdbfe',
          glowColor: '#d9a441',
          coreColor: '#ffffff',
          life: 0.28,
          maxLife: 0.28,
          thickness: 20,
          style: 'spin',
        });
      } else {
        p.invulnTimer = Math.max(p.invulnTimer, 0.34);
        this.recordMoveStyle('garrenH3', 'EARTHSHAKER SLAM', 26);
        this.slashArcs.push({
          x: p.x,
          y: p.y - 34,
          z: p.z,
          radiusX: 150,
          radiusY: 68,
          startAngle: -Math.PI,
          endAngle: Math.PI,
          facing: p.facing,
          color: '#fbbf24',
          glowColor: '#60a5fa',
          coreColor: '#ffffff',
          life: 0.32,
          maxLife: 0.32,
          thickness: 22,
          style: 'spin',
        });
        this.particles.push({
          x: p.x,
          y: p.y - 12,
          z: p.z,
          vx: 0,
          vy: 0,
          size: 165,
          color: '#fbbf24',
          alpha: 0.95,
          life: 0.34,
          maxLife: 0.34,
          gravity: 0,
          kind: 'ring',
        });
        this.spawnParticles(p.x, p.y - 14, '#93c5fd', 24, 'spark', p.z);
      }
    } else {
      // Vespera Heavy Branches
      const { x: spotX, z: spotZ, aim } = this.getAimedFloorPoint();
      if (action === 'heavy1') {
        p.vx += p.facing * 200;
        this.recordMoveStyle('vesperaH1', 'SEAX BLINK-CUT', 16);
        this.slashArcs.push({
          x: p.x + p.facing * 36,
          y: p.y - 48,
          z: p.z,
          radiusX: 88,
          radiusY: 52,
          startAngle: -1.25,
          endAngle: 1.25,
          facing: p.facing,
          color: accent,
          glowColor: aura,
          coreColor: '#ffffff',
          life: 0.22,
          maxLife: 0.22,
          thickness: 16,
          style: 'cross',
        });
        for (const off of [-0.12, 0.12]) {
          const ang = aim.angle + off;
          this.spawnProjectile({
            fromPlayer: true,
            x: aim.originX,
            y: aim.originY,
            z: aim.originZ,
            vx: Math.cos(ang) * 760,
            vy: Math.sin(ang) * 760,
            vz: aim.vzRatio * 760,
            radius: 10,
            damage: Math.round(stats.atk * 0.85 * atkBuff),
            color: '#f43f5e',
            glowColor: '#9333ea',
            life: 0.9,
            maxLife: 0.9,
            pierce: false,
            kind: 'flame',
            appliesBurn: true,
            homing: true,
          });
        }
      } else if (action === 'heavy2') {
        this.recordMoveStyle('vesperaH2', 'BRIMSTONE NOVA', 20);
        this.particles.push({
          x: spotX,
          y: GROUND_Y - 16,
          z: spotZ,
          vx: 0,
          vy: 0,
          size: 145,
          color: '#e11d48',
          alpha: 0.95,
          life: 0.34,
          maxLife: 0.34,
          gravity: 0,
          kind: 'ring',
        });
        this.spawnParticles(spotX, GROUND_Y - 24, '#f97316', 26, 'ember', spotZ);
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - spotX, (e.z - spotZ) * 1.2) <= 145) {
            this.damageEnemy(e, stats.atk * 1.65 * atkBuff, e.x >= spotX ? 1 : -1, true, false);
            if (!e.isBoss && e.hp > 0) {
              e.vy = -480;
              e.grounded = false;
            }
          }
        }
      } else {
        this.recordMoveStyle('vesperaH3', 'SOULFIRE RUPTURE', 26);
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(aim.angle) * 820,
          vy: Math.sin(aim.angle) * 820,
          vz: aim.vzRatio * 820,
          radius: 14,
          damage: Math.round(stats.atk * 1.5 * atkBuff),
          color: '#f0abfc',
          glowColor: '#e11d48',
          life: 0.95,
          maxLife: 0.95,
          pierce: true,
          kind: 'flame',
          appliesBurn: true,
        });
        // Detonate every burning foe nearby!
        for (const e of this.enemies) {
          if (e.state === 'dead' || e.burnTimer <= 0) continue;
          if (
            Math.hypot(e.x - p.x, (e.z - p.z) * 1.2) <= 290 ||
            Math.hypot(e.x - spotX, (e.z - spotZ) * 1.2) <= 210
          ) {
            this.damageEnemy(e, stats.atk * 1.65 * atkBuff, e.x >= p.x ? 1 : -1, true, true, true);
            this.spawnParticles(e.x, e.y - 46, '#f43f5e', 18, 'ember', e.z);
            this.particles.push({
              x: e.x,
              y: e.y - 42,
              z: e.z,
              vx: 0,
              vy: 0,
              size: 92,
              color: '#f0abfc',
              alpha: 0.9,
              life: 0.25,
              maxLife: 0.25,
              gravity: 0,
              kind: 'ring',
            });
            this.spawnFloatingNumber(e.x, e.y - e.h - 24, 'SOUL RUPTURE!', '#f0abfc', true, e.z);
          }
        }
      }
    }
  }

  private startDashAttack() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    p.hitIdsThisSwing.clear();
    p.action = 'dashAttack';
    this.markTrainingDrill('dashAttack');
    p.actionTimer = 0;
    p.actionDuration = 0.24;
    p.invulnTimer = Math.max(p.invulnTimer, 0.2);
    p.vx = p.dashDirX * 520;
    p.vz = p.dashDirZ * 340;
    sound.playSlash(true);

    const accent = HERO_PROFILES[p.hero].accentColor;
    if (p.hero === 'sareth') {
      const aim = this.getRangedAim();
      p.facing = aim.aimFacing;
      this.recordMoveStyle('dashSareth', 'SLIDE-SHOT TWIN VOLLEY', 14);
      for (const off of [-0.08, 0.08]) {
        const ang = aim.angle + off;
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(ang) * 920,
          vy: Math.sin(ang) * 920,
          vz: aim.vzRatio * 920,
          radius: 9,
          damage: Math.round(stats.atk * 0.95 * atkBuff),
          color: '#86efac',
          glowColor: '#16a34a',
          life: 0.9,
          maxLife: 0.9,
          pierce: true,
          kind: 'arrow',
        });
      }
    } else if (p.hero === 'vespera') {
      const aim = this.getRangedAim();
      this.recordMoveStyle('dashVespera', 'SHADOW-FLICKER CUT', 14);
      this.slashArcs.push({
        x: p.x + p.facing * 32,
        y: p.y - 48,
        z: p.z,
        radiusX: 78,
        radiusY: 48,
        startAngle: -1.1,
        endAngle: 1.1,
        facing: p.facing,
        color: accent,
        glowColor: '#ea580c',
        coreColor: '#ffffff',
        life: 0.2,
        maxLife: 0.2,
        thickness: 14,
        style: 'crescent',
      });
      for (const off of [-0.09, 0.09]) {
        const ang = aim.angle + off;
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(ang) * 740,
          vy: Math.sin(ang) * 740,
          vz: aim.vzRatio * 740,
          radius: 10,
          damage: Math.round(stats.atk * 0.8 * atkBuff),
          color: '#fbbf24',
          glowColor: '#dc2626',
          life: 0.85,
          maxLife: 0.85,
          pierce: false,
          kind: 'flame',
          appliesBurn: true,
        });
      }
    } else {
      this.recordMoveStyle(
        `dash_${p.hero}`,
        p.hero === 'garren' ? 'VANGUARD RAM' : 'FLASH LUNGE',
        14
      );
      this.slashArcs.push({
        x: p.x + p.facing * 36,
        y: p.y - 48,
        z: p.z,
        radiusX: 96,
        radiusY: 50,
        startAngle: -1.1,
        endAngle: 1.1,
        facing: p.facing,
        color: accent,
        glowColor: stats.weaponAuraColor,
        coreColor: '#ffffff',
        life: 0.22,
        maxLife: 0.22,
        thickness: 16,
        style: p.hero === 'garren' ? 'heavy' : 'crescent',
      });
    }
  }

  private startCounterStrike() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    this.counterReadyTimer = 0;
    p.hitIdsThisSwing.clear();
    p.action = 'counterStrike';
    this.markTrainingDrill('dodgeOrUlt');
    p.actionTimer = 0;
    p.actionDuration = 0.28;
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);
    this.heavyIsAerialSpike = false;

    // Snap & lunge toward nearest live foe in courtyard
    let target: EnemyEntity | null = null;
    let bestD = 320;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - p.x, (e.z - p.z) * 1.2);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }
    if (target) {
      p.facing = target.x >= p.x ? 1 : -1;
      p.vx = p.facing * 520;
      p.vz = Math.max(-280, Math.min(280, (target.z - p.z) * 5));
    } else {
      p.vx = p.facing * 440;
    }

    sound.playCounterRiposte();
    this.addShake(11, 0.2);
    this.hitstop = 0.04;
    this.triggerCameraPunch(0.55, 0.28);
    this.recordMoveStyle('counterRiposte', 'BELL-STEP RIPOSTE!', 30);
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 44,
        p.z,
        82,
        0.82,
        p.hero === 'alina' || p.hero === 'vespera'
      );
    }

    this.slashArcs.push({
      x: p.x + p.facing * 42,
      y: p.y - 50,
      z: p.z,
      radiusX: 118,
      radiusY: 70,
      startAngle: -1.35,
      endAngle: 1.35,
      facing: p.facing,
      color: '#38bdf8',
      glowColor: '#fde047',
      coreColor: '#ffffff',
      life: 0.3,
      maxLife: 0.3,
      thickness: 20,
      style: 'counter',
    });
    this.particles.push({
      x: p.x + p.facing * 32,
      y: p.y - 46,
      z: p.z,
      vx: 0,
      vy: 0,
      size: 115,
      color: '#38bdf8',
      alpha: 0.95,
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      kind: 'ring',
    });

    if (p.hero === 'sareth' || p.hero === 'vespera') {
      const aim = this.getRangedAim();
      for (const off of [-0.14, 0, 0.14]) {
        const ang = aim.angle + off;
        const spd = p.hero === 'sareth' ? 980 : 800;
        this.spawnProjectile({
          fromPlayer: true,
          x: aim.originX,
          y: aim.originY,
          z: aim.originZ,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: aim.vzRatio * spd,
          radius: 11,
          damage: Math.round(stats.atk * 1.45 * atkBuff),
          color: '#38bdf8',
          glowColor: '#fbbf24',
          life: 0.95,
          maxLife: 0.95,
          pierce: true,
          kind: p.hero === 'sareth' ? 'arrow' : 'flame',
          appliesBurn: p.hero === 'vespera',
          appliesSlow: true,
          forceCrit: true,
        });
      }
    }
  }

  private triggerBellStepSuccess() {
    const p = this.player;
    this.perfectDodgeWindow = 0;
    this.counterReadyTimer = 1.65;
    this.perfectDodgeFlash = { timer: 0, duration: 0.34 };
    this.hitstop = 0.075;
    p.invulnTimer = Math.max(p.invulnTimer, 0.55);

    const stats = this.heroStats[p.hero];
    this.heroMp[p.hero] = Math.min(stats.maxMp, this.heroMp[p.hero] + 18);
    this.recordMoveStyle('bellStep', 'BELL-STEP DODGE!', 26);
    this.markTrainingDrill('dodgeOrUlt');
    this.addUltCharge(14);

    // Chrono-slow nearest threatening foe
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.x - p.x, (e.z - p.z) * 1.2) <= 260) {
        e.slowTimer = Math.max(e.slowTimer, 2.4);
      }
    }

    sound.playPerfectDodge();
    this.addShake(6, 0.14);
    this.particles.push({
      x: p.x,
      y: p.y - 46,
      z: p.z,
      vx: 0,
      vy: 0,
      size: 110,
      color: '#38bdf8',
      alpha: 0.95,
      life: 0.3,
      maxLife: 0.3,
      gravity: 0,
      kind: 'ring',
    });
    this.spawnParticles(p.x, p.y - 44, '#fde047', 16, 'spark', p.z);
    this.spawnFloatingNumber(p.x, p.y - 108, 'BELL-STEP!', '#38bdf8', true, p.z);
    this.afterimages.push({
      x: p.x,
      y: p.y,
      z: p.z,
      facing: p.facing,
      hero: p.hero,
      action: 'dash',
      alpha: 0.95,
      tint: '#38bdf8',
    });
    this.emitHud();
  }

  private trySkill() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const mpCost = 16;
    if (this.heroMp[p.hero] < mpCost) {
      this.showToast('Not enough Resonance MP', 1.2);
      return;
    }

    let aimInfo: ReturnType<GameEngine['getRangedAim']> | null = null;
    if (p.hero === 'sareth' || p.hero === 'vespera') {
      aimInfo = this.getRangedAim();
      p.facing = aimInfo.aimFacing;
    }

    this.heroMp[p.hero] -= mpCost;
    this.trainingSkillUsed = true;
    if (this.trainingSkillUsed && this.trainingAoeUsed && this.trainingBellUsed) {
      this.markTrainingDrill('skillsAndBell');
    }
    p.hitIdsThisSwing.clear();
    p.action = 'skill';
    p.actionTimer = 0;
    p.actionDuration = 0.34;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);

    const skillMult = (1 + stats.skillPowerBonus / 100) * this.getActiveAtkMultiplier();
    sound.playSkill();
    this.addShake(8, 0.15);
    this.recordMoveStyle(`skill_${p.hero}`, HERO_PROFILES[p.hero].skillName.toUpperCase(), 14);

    if (p.hero === 'alina') {
      this.spawnParticles(p.x + p.facing * 36, p.y - 46, '#f97316', 20, 'ember', p.z);
      this.slashArcs.push({
        x: p.x + p.facing * 46,
        y: p.y - 48,
        z: p.z,
        radiusX: 102,
        radiusY: 54,
        startAngle: -1.25,
        endAngle: 1.25,
        facing: p.facing,
        color: '#f97316',
        glowColor: '#dc2626',
        coreColor: '#fef08a',
        life: 0.26,
        maxLife: 0.26,
        thickness: 19,
        style: 'heavy',
      });
      this.spawnProjectile({
        fromPlayer: true,
        x: p.x + p.facing * 38,
        y: p.y - 46,
        z: p.z,
        vx: p.facing * 660,
        vy: 0,
        radius: 14,
        damage: Math.round(stats.atk * 1.5 * skillMult),
        color: '#fbbf24',
        glowColor: '#ea580c',
        life: 0.62,
        maxLife: 0.62,
        pierce: true,
        kind: 'flame',
        appliesBurn: true,
      });
    } else if (p.hero === 'sareth' && aimInfo) {
      const spreads = [-0.26, -0.13, 0, 0.13, 0.26];
      const arrowSpeed = 900;
      for (const offset of spreads) {
        const ang = aimInfo.angle + offset;
        this.spawnProjectile({
          fromPlayer: true,
          x: aimInfo.originX,
          y: aimInfo.originY,
          z: aimInfo.originZ,
          vx: Math.cos(ang) * arrowSpeed,
          vy: Math.sin(ang) * arrowSpeed,
          vz: aimInfo.vzRatio * arrowSpeed,
          radius: 8,
          damage: Math.round(stats.atk * 1.2 * skillMult),
          color: '#4ade80',
          glowColor: '#15803d',
          life: 0.9,
          maxLife: 0.9,
          pierce: true,
          kind: 'arrow',
        });
      }
    } else if (p.hero === 'garren') {
      this.spawnParticles(p.x + p.facing * 50, p.y - 26, '#93c5fd', 22, 'spark', p.z);
      this.slashArcs.push({
        x: p.x + p.facing * 48,
        y: p.y - 48,
        z: p.z,
        radiusX: 106,
        radiusY: 58,
        startAngle: -1.2,
        endAngle: 1.25,
        facing: p.facing,
        color: '#93c5fd',
        glowColor: '#3b82f6',
        coreColor: '#ffffff',
        life: 0.26,
        maxLife: 0.26,
        thickness: 20,
        style: 'heavy',
      });
      this.particles.push({
        x: p.x + p.facing * 48,
        y: p.y - 18,
        z: p.z,
        vx: 0,
        vy: 0,
        size: 92,
        color: '#93c5fd',
        alpha: 0.9,
        life: 0.28,
        maxLife: 0.28,
        gravity: 0,
        kind: 'ring',
      });
    } else if (aimInfo) {
      const spreads = [-0.18, -0.06, 0.06, 0.18];
      for (let i = 0; i < spreads.length; i++) {
        const ang = aimInfo.angle + spreads[i];
        const spd = 620 + i * 55;
        this.spawnProjectile({
          fromPlayer: true,
          x: aimInfo.originX,
          y: aimInfo.originY,
          z: aimInfo.originZ,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: aimInfo.vzRatio * spd,
          radius: 13,
          damage: Math.round(stats.atk * 1.35 * skillMult),
          color: '#fbbf24',
          glowColor: '#dc2626',
          life: 1.0,
          maxLife: 1.0,
          pierce: true,
          kind: 'flame',
          appliesBurn: true,
        });
      }
    }
  }

  // 8-Directional Impulse Dash & Air-Dash (instant-cancels out of attacks!)
  private tryDash() {
    const p = this.player;
    if (p.dashCooldown > 0) return;
    if (!p.grounded && p.airDashesRemaining <= 0) return;
    if (!p.grounded) p.airDashesRemaining -= 1;

    const { wishX, wishZ } = this.getMoveWish();
    let dx: number = wishX;
    let dz: number = wishZ;
    if (Math.abs(dx) < 0.01 && Math.abs(dz) < 0.01) {
      dx = p.facing;
      dz = 0;
    } else {
      const len = Math.hypot(dx, dz);
      dx /= len;
      dz /= len;
      if (Math.abs(dx) > 0.1) p.facing = dx > 0 ? 1 : -1;
    }

    p.dashDirX = dx;
    p.dashDirZ = dz;
    p.action = 'dash';
    p.actionTimer = 0;
    p.actionDuration = 0.17;
    p.dashCooldown = 0.36;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);
    this.perfectDodgeWindow = 0.19;
    sound.playDash();
    if (p.grounded && p.y >= GROUND_Y - 12) {
      this.renderer.carveSnow(p.x, p.z, 40, 0.75, false);
    }
    this.spawnParticles(p.x, p.y - 16, '#e5d5bc', 10, 'dust', p.z);

    // Proactive Bell-Step if dodging right inside an enemy's imminent windup telegraph!
    const threatened = this.enemies.some(
      (e) =>
        e.state === 'windup' &&
        e.stateTimer <= 0.22 &&
        Math.abs(e.x - p.x) <= 165 &&
        Math.abs(e.z - p.z) <= 72
    );
    if (threatened) {
      this.triggerBellStepSuccess();
    }
  }

  private tryCycleLinkSwap() {
    const roster = playableHeroes(this.save);
    const idx = roster.indexOf(this.player.hero);
    for (let step = 1; step < roster.length; step++) {
      const next = roster[(idx + step) % roster.length];
      if (this.heroHp[next] > 0) {
        this.tryLinkSwap(next);
        return;
      }
    }
  }

  private tryLinkSwap(targetHero: HeroId) {
    if (targetHero === this.player.hero || !playableHeroes(this.save).includes(targetHero)) return;
    if (this.heroHp[targetHero] <= 0) {
      this.showToast(`${HERO_PROFILES[targetHero].name} is downed!`, 1.4);
      return;
    }
    if (this.linkCooldown > 0) return;

    const p = this.player;
    const prevHero = p.hero;
    const isLinkArtsChain = this.comboCount >= 2 || p.comboWindow > 0;

    this.afterimages.push({
      x: p.x,
      y: p.y,
      z: p.z,
      facing: p.facing,
      hero: prevHero,
      action: p.action,
      alpha: 0.88,
      tint: HERO_PROFILES[prevHero].accentColor,
    });

    p.hero = targetHero;
    p.action = 'linkEntry';
    p.actionTimer = 0;
    p.actionDuration = 0.24;
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);
    p.hitIdsThisSwing.clear();
    p.vx += p.facing * 180;

    this.linkCooldown = this.linkCooldownMax;
    this.linkChain += 1;
    this.addUltCharge(6);

    const swiftRank = this.save.skills.swiftRelief || 0;
    if (swiftRank > 0) {
      const stats = this.heroStats[targetHero];
      this.heroMp[targetHero] = Math.min(stats.maxMp, this.heroMp[targetHero] + swiftRank * 10);
    }

    sound.playLinkSwap();
    this.addShake(isLinkArtsChain ? 9 : 6, 0.14);
    this.recordMoveStyle(
      'linkSwap',
      isLinkArtsChain ? `LINK ARTS ×${this.linkChain}` : `LINK: ${HERO_PROFILES[targetHero].name.toUpperCase()}`,
      16
    );
    const col = HERO_PROFILES[targetHero].accentColor;

    this.slashArcs.push({
      x: p.x + p.facing * 32,
      y: p.y - 50,
      z: p.z,
      radiusX: isLinkArtsChain ? 96 : 74,
      radiusY: isLinkArtsChain ? 62 : 46,
      startAngle: -1.15,
      endAngle: 1.15,
      facing: p.facing,
      color: col,
      glowColor: HERO_PROFILES[prevHero].accentColor,
      coreColor: '#ffffff',
      life: 0.24,
      maxLife: 0.24,
      thickness: isLinkArtsChain ? 16 : 12,
      style: isLinkArtsChain ? 'cross' : 'crescent',
    });

    this.particles.push({
      x: p.x,
      y: p.y - 44,
      z: p.z,
      vx: 0,
      vy: 0,
      size: 74,
      color: col,
      alpha: 0.9,
      life: 0.24,
      maxLife: 0.24,
      gravity: 0,
      kind: 'ring',
    });
    this.spawnParticles(p.x, p.y - 44, col, 16, 'spark', p.z);

    if (isLinkArtsChain) {
      this.spawnFloatingNumber(p.x, p.y - 104, `LINK ARTS ×${this.linkChain}!`, col, true, p.z);
    } else {
      this.showToast(`Link Swap → ${HERO_PROFILES[targetHero].name}`, 1.2);
    }
    this.emitHud();
  }

  private tryUseRation() {
    if (this.rations <= 0) {
      this.showToast('No camp rations left!', 1.3);
      return;
    }
    const h = this.player.hero;
    const maxHp = this.heroStats[h].maxHp;
    if (this.heroHp[h] >= maxHp) {
      this.showToast('HP is already full', 1.1);
      return;
    }
    this.rations -= 1;
    const heal = Math.round(maxHp * 0.45);
    this.heroHp[h] = Math.min(maxHp, this.heroHp[h] + heal);
    sound.playHeal();
    this.spawnFloatingNumber(this.player.x, this.player.y - 96, `+${heal} HP`, '#4ade80', true, this.player.z);
    this.spawnParticles(this.player.x, this.player.y - 46, '#4ade80', 14, 'spark', this.player.z);
    this.emitHud();
  }

  private tryInteract(): boolean {
    const p = this.player;
    for (const prop of this.props) {
      const dz = Math.abs((prop.z ?? -32) - p.z);
      if (Math.abs(prop.x - p.x) > 100 || Math.abs(prop.y - p.y) > 92 || dz > 110) continue;
      if (prop.kind === 'portal' || prop.kind === 'caveMouth') {
        if (this.parentWorld) this.leaveVault();
        else this.finishStage(true);
        return true;
      }
      if (
        !prop.opened &&
        (prop.kind === 'chest' ||
          prop.kind === 'relic' ||
          prop.kind === 'herb' ||
          prop.kind === 'bellCache' ||
          prop.kind === 'sideQuestKey')
      ) {
        this.openProp(prop);
        return true;
      }
      if (prop.kind === 'tollBell') {
        this.triggerTollBell(prop);
        return true;
      }
      if (prop.kind === 'reagentPickup' && prop.pickupId && prop.reagentId && !prop.opened) {
        const sr = this.alchemyEconomy.recoverSalvage(prop.pickupId, prop.reagentId, 1);
        if (sr.status === 'recovered') {
          // Experimental reagents remain encounter-scoped (tracked via alchemyEconomy.claimedPickupIds),
          // NOT written as permanent persistentWorld records, so fresh runs restore supplies cleanly.
          prop.opened = true;
          sound.playPhozon();
          this.spawnParticles(prop.x, prop.y - 24, '#fde047', 12, 'spark', prop.z);
          this.spawnFloatingNumber(prop.x, prop.y - 46, `+1 ${prop.label ?? prop.reagentId}`, '#fde047', false, prop.z);
          this.showToast(sr.message, 2.4);
        } else {
          this.showToast(sr.message, 2.2);
        }
        return true;
      }
      if (prop.kind === 'resonanceTarget' && prop.targetId) {
        const currentTarget = this.resonanceSim.getTarget(prop.targetId);
        // Controlled Crystal discharge supports ANY stored quantity (>= 1), including partial discharge when pool is 0!
        if (
          currentTarget &&
          currentTarget.materialId === 13 &&
          (currentTarget.storedCharges ?? 0) >= 1 &&
          ((currentTarget.storedCharges ?? 0) >= 2 || this.resonanceSim.getBorrowedResonance() === 0)
        ) {
          const dis = this.resonanceSim.dischargeCrystal(prop.targetId, this.player.hero);
          this.syncResonanceProps();
          sound.playLoreDiscovery();
          this.spawnParticles(prop.x, prop.y - 36, '#22d3ee', 20, 'spark', prop.z);
          this.spawnFloatingNumber(prop.x, prop.y - 58, `+${dis.released} RESONANCE`, '#22d3ee', true, prop.z);
          this.showToast(`Crystal discharged +${dis.released} Borrowed Resonance! [${dis.remainingResource} available]`, 2.8);
          return true;
        }
        const res = this.resonanceSim.executeCommand(
          {
            commandId: `cmd_${this.nextResonanceCmdSeq++}_${prop.targetId}`,
            targetId: prop.targetId,
            sourceActor: this.player.hero,
            preparationId: this.armedPreparation ?? undefined,
            issuedAtSimTime: this.resonanceSim.getSimTimeSec(),
          },
          this.envState,
          this.alchemyEconomy
        );
        if (res.status === 'applied' && this.armedPreparation && this.alchemyEconomy.getPreparationCount(this.armedPreparation) === 0) {
          this.armedPreparation = null;
        }
        prop.hitFlash = 0.22;
        this.syncResonanceProps();
        if (res.status === 'applied') {
          if (prop.materialId === VoxelMaterialId.Vegetation) {
            this.envRecovery.registerOrUpdate({
              targetId: makePersistentKey('aressia', this.stage.id, 'courtyard', prop.targetId),
              materialId: VoxelMaterialId.Vegetation,
              policy: 'environmental',
              delaySec: 0,
              decayRatePerSec: 0.015,
              residueIntensity: 1,
              debrisIntensity: 0,
              seamIntensity: 0.4,
              structuralDamage: 0,
              vegetationStage: 'desiccated',
            });
            this.save.environmentalRecovery = this.envRecovery.serialize();
            this.syncResonanceProps();
          }
          const isConduct = res.target?.state === 'conducting';
          if (isConduct) sound.playShieldClang();
          else sound.playLoreDiscovery();
          this.envState.recordImpact({
            simX: prop.x,
            simY: prop.y,
            simZ: prop.z ?? -32,
            radiusPx: isConduct ? 220 : 140,
            impulseX: 0,
            impulseY: 0,
            impulseZ: 0,
            kind: 'bell',
          });
          this.spawnParticles(
            prop.x,
            prop.y - 34,
            isConduct ? '#60a5fa' : prop.materialId === 1 ? '#e2e8f0' : '#38bdf8',
            22,
            'spark',
            prop.z
          );
          if (res.secondaryEvent) {
            const secProp = this.props.find((o) => o.targetId === res.secondaryEvent?.targetId);
            if (secProp) {
              secProp.hitFlash = 0.3;
              this.spawnParticles(secProp.x, secProp.y - 34, '#38bdf8', 22, 'spark', secProp.z);
              this.spawnFloatingNumber(secProp.x, secProp.y - 62, 'CONDUCTED!', '#60a5fa', true, secProp.z);
            }
          }
          this.spawnFloatingNumber(
            prop.x,
            prop.y - 58,
            isConduct ? 'CONDUCTING!' : prop.materialId === 1 ? 'FISSURED!' : 'BRITTLE!',
            isConduct ? '#60a5fa' : '#38bdf8',
            true,
            prop.z
          );
        } else {
          sound.playShieldClang();
          this.spawnParticles(prop.x, prop.y - 30, '#cbd5e1', 8, 'spark', prop.z);
        }
        this.showToast(
          `${res.message} [${this.resonanceSim.getBorrowedResonance()} Borrowed Resonance left]`,
          3.2
        );
        return true;
      }
      if (prop.kind === 'loreTablet' && prop.loreId) {
        const tablet = getLoreTabletById(prop.loreId);
        if (tablet) {
          const alreadyFound = (this.save.discoveredLoreIds || []).includes(tablet.id);
          const isFirst = !prop.opened && !alreadyFound;
          prop.opened = true;
          sound.playLoreDiscovery();
          if (isFirst) {
            this.loreFoundThisRun += 1;
            this.stageXp += tablet.xpReward;
            this.stageEchoes += tablet.echoReward;
            const xpRes = this.callbacks.onLiveXpGained(tablet.xpReward);
            if (xpRes.leveledUp) {
              this.levelsGainedThisRun += 1;
              sound.playLevelUp();
            }
            this.spawnFloatingNumber(prop.x, prop.y - 54, `+${tablet.xpReward} XP · +${tablet.echoReward} Echo`, '#fbbf24', true, prop.z);
            this.spawnParticles(prop.x, prop.y - 38, '#fde047', 22, 'spark', prop.z);
          }
          this.callbacks.onLoreDiscovered?.(tablet, isFirst);
          this.emitHud();
        }
        return true;
      }
      if (prop.kind === 'secretDoor') {
        const result = resolveSecretDoorInteraction(prop, this.keysHeld);
        if (result.action === 'blocked_bell' || result.action === 'blocked_key') {
          sound.playShieldClang();
          if (result.feedbackToast) this.showToast(result.feedbackToast, 2.8);
          return true;
        }
        if (result.consumeKey) this.keysHeld -= 1;
        if (result.awardDiscovery) this.secretsFound += 1;
        if (prop.doorId) {
          this.persistentWorld.recordChange({
            worldId: 'aressia',
            stageId: this.stage.id,
            roomId: 'courtyard',
            targetId: prop.doorId,
            kind: 'secret_entrance',
            materialId: 1,
            authoredState: 'sealed',
            currentState: 'discovered',
            unlocked: true,
            opened: true,
            discovered: true,
            rewardClaimed: true,
            logicalTimestampSec: this.worldTime,
            classification: 'persistent',
            recoveryPolicy: 'never',
          });
          this.save.persistentWorld = this.persistentWorld.serialize();
        }
        this.enterSecretRoom(prop);
        return true;
      }
      if (prop.kind === 'campfire' && !prop.opened) {
        prop.opened = true;
        for (const h of HERO_ORDER) {
          if (this.heroHp[h] > 0) {
            this.heroHp[h] = Math.min(
              this.heroStats[h].maxHp,
              this.heroHp[h] + Math.round(this.heroStats[h].maxHp * 0.4)
            );
            this.heroMp[h] = this.heroStats[h].maxMp;
          }
        }
        sound.playHeal();
        this.showToast('Rested at Ruin Campfire · Party Restored!', 2.2);
        this.spawnParticles(prop.x, prop.y - 26, '#fbbf24', 18, 'ember', prop.z);
        return true;
      }
    }
    return false;
  }

  private applyPersistentRecordsToWorld() {
    for (const rec of this.persistentWorld.getStageRecords(this.stage.id, 'courtyard')) {
      if (rec.kind === 'resource_pickup') {
        // Safe migration: experimental encounter reagents are not restored as permanently depleted.
        continue;
      } else if (rec.kind === 'secret_entrance') {
        const p = this.props.find((o) => o.kind === 'secretDoor' && o.doorId === rec.targetId);
        if (p) {
          p.unlocked = Boolean(rec.unlocked);
          p.opened = Boolean(rec.opened);
          p.discovered = Boolean(rec.discovered);
        }
      } else if (rec.kind === 'timber_barricade' || rec.kind === 'masonry') {
        const p = this.props.find((o) => o.kind === 'resonanceTarget' && o.targetId === rec.targetId);
        if (p) {
          if (typeof rec.hp === 'number') p.hp = rec.hp;
          p.opened = rec.currentState === 'fractured';
          if (rec.currentState === 'fractured') p.materialState = 'fractured';
          p.damageSeverity = rec.severity ?? computeDamageSeverity(rec.structuralDamage ?? 0);
          p.scarSeed = rec.variationSeed ?? deriveScarSeed(rec.targetId);
          p.resonanceSeam = Boolean(rec.resonanceSeam);
          p.localImpactX = rec.localImpactX;
          p.localImpactY = rec.localImpactY;
          p.localImpactDir = rec.localImpactDir;
          const rt = this.resonanceSim.getTarget(rec.targetId);
          if (rt) {
            this.resonanceSim.registerTarget({
              ...rt,
              hp: typeof rec.hp === 'number' ? rec.hp : rt.hp,
              state: rec.currentState === 'fractured' ? 'fractured' : rt.state,
              localStructuralDamage:
                typeof rec.structuralDamage === 'number'
                  ? rec.structuralDamage
                  : rt.localStructuralDamage,
            });
          }
        }
      }
    }
  }

  private getTacticalTargets(): TacticalTargetInput[] {
    const out: TacticalTargetInput[] = [];
    for (const prop of this.props) {
      if (prop.kind !== 'resonanceTarget' || !prop.targetId) continue;
      const matId = (prop.materialId ?? VoxelMaterialId.Timber) as VoxelMaterialId;
      const rec = this.envRecovery.getRecord(
        makePersistentKey('aressia', this.stage.id, 'courtyard', prop.targetId)
      );
      const dmg = prop.opened || prop.materialState === 'fractured'
        ? 1
        : Math.max(0, Math.min(1, 1 - prop.hp / Math.max(1, prop.maxHp)));
      const vegStage =
        matId === VoxelMaterialId.Vegetation
          ? (rec?.vegetationStage ??
            (prop.materialState === 'desiccated' ? 'desiccated' : 'healthy'))
          : undefined;
      out.push({
        targetId: prop.targetId,
        materialId: matId,
        x: prop.x,
        y: prop.y,
        z: prop.z ?? -32,
        structuralDamage: dmg,
        vegetationStage: vegStage,
        accessible: true,
      });
    }
    return out;
  }

  private getPlayerConcealment(targets: readonly TacticalTargetInput[]): number {
    let best = 0;
    for (const t of targets) {
      if (t.materialId !== VoxelMaterialId.Vegetation) continue;
      const d = Math.hypot(this.player.x - t.x, this.player.z - t.z);
      if (d > 86) continue;
      const cov = evaluateCover(t);
      if (cov.concealmentStrength > best) best = cov.concealmentStrength;
    }
    return best;
  }

  private isPositionNavigableForEnemy(
    e: EnemyEntity,
    x: number,
    z: number,
    targets: readonly TacticalTargetInput[]
  ): boolean {
    if (x < 72 || x > this.worldLength - 72) return false;
    if (z < COURTYARD_Z_MIN + 12 || z > COURTYARD_Z_MAX - 12) return false;
    for (const t of targets) {
      const cov = evaluateCover(t);
      if (cov.blocksMovement && Math.hypot(x - t.x, z - t.z) < 42) return false;
    }
    for (const other of this.enemies) {
      if (other.id === e.id || other.state === 'dead') continue;
      if (Math.hypot(x - other.x, z - other.z) < 34) return false;
    }
    return true;
  }

  private syncResonanceProps() {
    for (const prop of this.props) {
      if (prop.kind !== 'resonanceTarget' || !prop.targetId) continue;
      const rt = this.resonanceSim.getTarget(prop.targetId);
      if (rt) {
        prop.materialState = rt.state;
        prop.hp = rt.hp;
        prop.opened = rt.state === 'fractured';
      }
      const rec = this.envRecovery.getRecord(
        makePersistentKey('aressia', this.stage.id, 'courtyard', prop.targetId)
      );
      if (rec) {
        prop.residueIntensity = rec.residueIntensity;
        prop.debrisIntensity = rec.debrisIntensity;
        prop.seamIntensity = rec.seamIntensity;
        prop.vegetationStage = rec.vegetationStage;
      } else if (prop.materialId === VoxelMaterialId.Vegetation) {
        prop.vegetationStage =
          prop.materialState === 'desiccated' ? 'desiccated' : 'healthy';
      }
    }
  }

  private captureWorld() {
    return {
      length: this.worldLength, platforms: this.platforms, zones: this.zones, enemies: this.enemies,
      props: this.props, projectiles: this.projectiles, orbs: this.orbs, loot: this.groundLoot,
      position: { x: this.player.x, y: this.player.y, z: this.player.z, grounded: this.player.grounded },
      envSnapshot: this.envState.serialize(),
      resonanceSnapshot: this.resonanceSim.serialize(),
      alchemySnapshot: this.alchemyEconomy.serialize(),
    };
  }

  private loadWorld(
    world: ReturnType<GameEngine['captureWorld']>,
    roomInfo?: { name: string; theme: StageConfig['theme'] } | null
  ) {
    this.worldLength = world.length;
    this.platforms = world.platforms;
    this.zones = world.zones;
    this.enemies = world.enemies;
    this.props = world.props;
    this.projectiles = world.projectiles;
    this.orbs = world.orbs;
    this.groundLoot = world.loot;
    this.envState.deserialize(world.envSnapshot);
    // Encounter-level inventory (`alchemyEconomy` and `resonanceSim`) stays authoritatively owned by the
    // running encounter across secret-chamber visits so leaving a chamber never rolls back spent items
    // or duplicates collected reagents/preparations!
    this.syncResonanceProps();
    Object.assign(this.player, world.position, {
      vx: 0, vy: 0, vz: 0, action: 'idle', actionTimer: 0, comboWindow: 0,
    });
    this.player.hitIdsThisSwing.clear();
    this.particles = [];
    this.slashArcs = [];
    this.floatingNumbers = [];
    this.afterimages = [];
    this.aoeZones = [];
    this.ultimateStrikes = [];
    this.activeBellWave = null;
    this.ultFlash = null;
    this.interactPrompt = null;
    this.currentRoomName = roomInfo ? roomInfo.name : null;
    this.cameraX = Math.max(0, Math.min(this.worldLength - CAMERA_VIEW_W, this.player.x - CAMERA_VIEW_W * 0.45));
    const transT0 = performance.now();
    this.renderer.dispose();
    const disposeMs = performance.now() - transT0;
    const constructT0 = performance.now();
    const roomStage: StageConfig = roomInfo
      ? { ...this.stage, name: roomInfo.name, theme: roomInfo.theme }
      : this.stage;
    this.renderer = new Hd2dSceneRenderer(this.mountEl, roomStage, this.worldLength, this.platforms);
    this.renderer.setWeather(this.envState.getWeather());
    this.renderer.attachBenchmarkRecorder(this.benchmarkRecorder);
    const constructMs = performance.now() - constructT0;
    const totalMs = disposeMs + constructMs;
    this.benchmarkRecorder.recordChamberTransitionMs(totalMs);
    if (typeof console !== 'undefined') {
      console.info(
        `[TransitionProfile] total=${totalMs.toFixed(1)}ms dispose=${disposeMs.toFixed(1)}ms construct=${constructMs.toFixed(1)}ms`
      );
    }
    this.showBanner(roomInfo ? roomInfo.name.toUpperCase() : this.stage.name.toUpperCase(), 2.2);
  }

  private enterSecretRoom(doorProp: WorldProp) {
    if (this.parentWorld) return;
    if (!this.parentWorld) {
      this.save.persistentWorld = this.persistentWorld.serialize();
      this.save.environmentalRecovery = this.envRecovery.serialize();
    }
    this.parentWorld = this.captureWorld();
    this.activeSecretDoorId = doorProp.id;

    const kind = doorProp.roomKind ?? 'vault';
    const roomLabel = doorProp.roomLabel ?? (kind === 'alcove' ? 'Hidden Brasswright Alcove' : kind === 'crypt' ? 'Deep Under-Crypt' : 'Sealed Reliquary Vault');
    const roomTheme: StageConfig['theme'] =
      kind === 'crypt' ? 'kiln' : kind === 'alcove' ? 'granary' : 'abbey';

    let savedRoom = this.secretRooms.get(doorProp.id);
    if (!savedRoom) {
      const stageLore = getStageLoreTablets(this.stage.id);
      const lvl = this.stage.recommendedLevel;
      const pool = this.stage.enemyPool || ['shieldbearer', 'bellCultist', 'wraith', 'automaton'];
      const roomLen = kind === 'alcove' ? 1450 : kind === 'crypt' ? 1700 : 1600;
      const roomPlatforms: PlatformRect[] =
        kind === 'alcove'
          ? [{ x: 560, y: 462, w: 260 }]
          : [
              { x: 480, y: 462, w: 240 },
              { x: 860, y: 342, w: 280 },
            ];

      const chestIdA = this.nextEntityId++;
      this.vaultChestIds.add(chestIdA);
      const roomProps: WorldProp[] = [
        { id: this.nextEntityId++, kind: 'portal', x: 120, y: GROUND_Y, z: 0, hp: 1, maxHp: 1, opened: false, glowPhase: 0, hitFlash: 0, label: 'Return to Ruin' },
        { id: chestIdA, kind: 'chest', x: roomLen - 320, y: GROUND_Y, z: -34, hp: 45, maxHp: 45, opened: false, glowPhase: 0, hitFlash: 0 },
        { id: this.nextEntityId++, kind: 'ore', x: roomLen - 520, y: GROUND_Y, z: 72, hp: 3, maxHp: 3, opened: false, glowPhase: 0, hitFlash: 0 },
      ];

      if (kind === 'vault' || kind === 'crypt') {
        const chestIdB = this.nextEntityId++;
        this.vaultChestIds.add(chestIdB);
        roomProps.push(
          { id: chestIdB, kind: 'chest', x: 990, y: 342, z: -58, hp: 45, maxHp: 45, opened: false, glowPhase: 0, hitFlash: 0 },
          { id: this.nextEntityId++, kind: 'bellCache', x: 590, y: 462, z: -58, hp: 3, maxHp: 3, opened: false, glowPhase: 0, hitFlash: 0, label: 'Hidden Bell Coffer' }
        );
      } else {
        roomProps.push({
          id: this.nextEntityId++,
          kind: 'bellCache',
          x: 690,
          y: 462,
          z: -58,
          hp: 3,
          maxHp: 3,
          opened: false,
          glowPhase: 0,
          hitFlash: 0,
          label: 'Alcove Bell Cache',
        });
      }

      // Place the stage's hidden Secret Lore Tablet inside the Sealed Vault (or Alcove if no vault)
      if (stageLore.secret && (kind === 'vault' || (kind === 'alcove' && this.totalSecrets === 1))) {
        roomProps.push({
          id: this.nextEntityId++,
          kind: 'loreTablet',
          x: roomLen - 180,
          y: GROUND_Y,
          z: -62,
          hp: 2,
          maxHp: 2,
          opened: false,
          glowPhase: 1.4,
          hitFlash: 0,
          label: stageLore.secret.title,
          loreId: stageLore.secret.id,
        });
      }

      // Populate side-chamber guardians cleanly via temporary swap
      const savedEnemies = this.enemies;
      this.enemies = [];
      if (kind === 'alcove') {
        this.spawnEnemy(pool[0], 760, GROUND_Y, 0, lvl, -1, false, true);
        this.spawnEnemy(pool[1 % pool.length], 980, GROUND_Y, -45, lvl, -1, false, false);
      } else if (kind === 'vault') {
        this.spawnEnemy(pool[0], 720, GROUND_Y, -25, lvl + 1, -1, false, true);
        this.spawnEnemy(pool[2 % pool.length], 980, GROUND_Y, 45, lvl + 1, -1, false, true);
      } else {
        // Deep Under-Crypt Mini-Boss Guardian + flankers!
        this.spawnEnemy(pool[0], 760, GROUND_Y, -55, lvl + 1, -1, false, true);
        this.spawnEnemy('bossWarden', 1080, GROUND_Y, 0, lvl + 1, -1, false, true);
        this.spawnEnemy(pool[1 % pool.length], 960, 342, -55, lvl + 1, -1, false, false);
      }
      const roomEnemies = this.enemies;
      this.enemies = savedEnemies;

      savedRoom = {
        length: roomLen,
        platforms: roomPlatforms,
        zones: [],
        enemies: roomEnemies,
        projectiles: [],
        orbs: [],
        loot: [],
        props: roomProps,
        position: { x: 245, y: GROUND_Y, z: 0, grounded: true },
        envSnapshot: {
          version: 1 as const,
          weather: resolveDefaultWeatherForTheme(roomTheme),
          ambientMoisture: 0.25,
          ambientSnow: 0,
          cells: [],
        },
        resonanceSnapshot: this.resonanceSim.serialize(),
        alchemySnapshot: this.alchemyEconomy.serialize(),
      };
      this.secretRooms.set(doorProp.id, savedRoom);
    }
    this.loadWorld(savedRoom, { name: roomLabel, theme: roomTheme });
  }

  private leaveVault() {
    const parent = this.parentWorld;
    if (!parent) return;
    if (this.activeSecretDoorId !== null) {
      const snap = this.captureWorld();
      snap.position = { x: 245, y: GROUND_Y, z: 0, grounded: true };
      this.secretRooms.set(this.activeSecretDoorId, snap);
    }
    this.activeSecretDoorId = null;
    this.parentWorld = null;
    this.loadWorld(parent, null);
  }

  private checkPlayerMeleeHit(
    extraMult = 1.0,
    breaksShield = false,
    launches = false,
    forceCrit = false,
    stunDuration = 0
  ) {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const centered360 =
      (p.action === 'heavy2' && p.hero === 'alina') ||
      (p.action === 'heavyFinisher' && p.hero === 'garren' && !this.heavyIsAerialSpike);
    const reach = centered360
      ? p.hero === 'garren'
        ? 175
        : 145
      : p.hero === 'garren' && p.action === 'heavy2'
        ? 155
        : p.action === 'counterStrike'
          ? 148
          : p.hero === 'garren'
            ? 126
            : p.action === 'skill' || p.action === 'linkEntry' || p.action === 'heavyFinisher'
              ? 138
              : 108;
    const depthReach =
      centered360 || p.action === 'heavy2' || p.action === 'skill' || p.action === 'linkEntry'
        ? 98
        : 72;
    const hitX = centered360 ? p.x : p.x + p.facing * (reach * 0.52);
    const hitY = p.y - 48;

    const footRank = this.save.skills.footwork || 0;
    const aerialMult = !p.grounded ? 1 + footRank * 0.12 : 1;
    const comboMult =
      p.action === 'attack3'
        ? 1.45
        : p.action === 'launcher'
          ? 1.28
          : p.action === 'linkEntry'
            ? 1.38 * (1 + stats.linkBonus / 100)
            : 1.0;

    for (const e of this.enemies) {
      if (e.state === 'dead' || p.hitIdsThisSwing.has(e.id)) continue;
      if (
        Math.abs(e.x - hitX) <= reach * (centered360 ? 0.96 : 0.62) + e.w * 0.45 &&
        Math.abs(e.y - 44 - hitY) <= 84 &&
        Math.abs(e.z - p.z) <= depthReach
      ) {
        p.hitIdsThisSwing.add(e.id);
        const raw = stats.atk * extraMult * comboMult * aerialMult * this.getActiveAtkMultiplier();
        const shouldBurn =
          (p.action === 'skill' && p.hero === 'alina') ||
          (p.hero === 'alina' &&
            (p.action === 'heavy1' || p.action === 'heavy2' || p.action === 'heavyFinisher')) ||
          p.hero === 'vespera';
        this.damageEnemy(
          e,
          raw,
          centered360 ? (e.x >= p.x ? 1 : -1) : p.facing,
          shouldBurn,
          breaksShield,
          forceCrit
        );
        if (stunDuration > 0 && !e.isBoss && e.hp > 0) {
          e.stunTimer = Math.max(e.stunTimer || 0, stunDuration);
        }
        if (this.heavyIsAerialSpike && p.action === 'heavyFinisher' && !e.isBoss && e.hp > 0) {
          e.vy = 760;
          e.grounded = false;
          this.particles.push({
            x: e.x,
            y: e.y - 24,
            z: e.z,
            vx: 0,
            vy: 0,
            size: 76,
            color: '#fbbf24',
            alpha: 0.9,
            life: 0.22,
            maxLife: 0.22,
            gravity: 0,
            kind: 'ring',
          });
        } else if (launches && !e.isBoss && e.hp > 0 && !e.shielded) {
          e.vy = -610;
          e.grounded = false;
        } else if (!p.grounded && p.action === 'airAttack' && !e.isBoss && e.hp > 0 && !e.shielded) {
          // Sustain 3-hit aerial juggle height on both enemy & hero!
          e.vy = Math.min(e.vy, -320);
          e.grounded = false;
          p.vy = Math.min(p.vy, -195);
        }
      }
    }

    for (const prop of this.props) {
      if (prop.kind === 'tollBell' && !p.hitIdsThisSwing.has(prop.id + 10000)) {
        if (
          Math.abs(prop.x - hitX) <= reach * 0.85 &&
          Math.abs(prop.y - 46 - hitY) <= 95 &&
          Math.abs((prop.z ?? -86) - p.z) <= 98
        ) {
          p.hitIdsThisSwing.add(prop.id + 10000);
          this.triggerTollBell(prop);
          continue;
        }
      }
      if (prop.kind === 'resonanceTarget' && prop.targetId && !prop.opened && !p.hitIdsThisSwing.has(prop.id + 10000)) {
        if (
          Math.abs(prop.x - hitX) <= reach * 0.78 &&
          Math.abs(prop.y - 32 - hitY) <= 84 &&
          Math.abs((prop.z ?? -32) - p.z) <= 88
        ) {
          p.hitIdsThisSwing.add(prop.id + 10000);
          const ev = this.resonanceSim.applyStandardAttack(prop.targetId, 1);
          const updated = this.resonanceSim.getTarget(prop.targetId);
          prop.hitFlash = 0.16;
          if (!ev || !updated) {
            sound.playShieldClang();
            this.spawnParticles(prop.x, prop.y - 26, '#94a3b8', 7, 'spark', prop.z);
            this.spawnFloatingNumber(prop.x, prop.y - 48, 'INVALID', '#94a3b8', false, prop.z);
            continue;
          }
          prop.hp = updated.hp;
          prop.materialState = updated.state;
          const isBrittle = updated.state === 'brittle' || (ev.damageApplied ?? 1) >= 2;
          sound.playHit(isBrittle);
          this.spawnParticles(
            prop.x,
            prop.y - 28,
            isBrittle ? '#7dd3fc' : '#d9a441',
            isBrittle ? 16 : 9,
            'spark',
            prop.z
          );
          this.spawnFloatingNumber(
            prop.x,
            prop.y - 52,
            ev.kind === 'target_fractured'
              ? 'SHATTERED!'
              : `-${ev.damageApplied ?? 1}${isBrittle ? ' BRITTLE' : ''} (${updated.hp} HP)`,
            isBrittle ? '#38bdf8' : '#fde047',
            isBrittle,
            prop.z
          );
          // Separate VISUAL damage severity (applies to Crystal, Iron, Bronze too!) from
          // DURABLE structural persistence (strictly Stone=1 and Timber=4).
          const visualFracDmg = Math.max(0, Math.min(1, 1 - updated.hp / Math.max(1, updated.maxHp)));
          const visualDestroyed = ev.kind === 'target_fractured' || updated.hp <= 0;
          prop.damageSeverity = visualDestroyed ? 'destroyed' : computeDamageSeverity(visualFracDmg);
          if (prop.materialId === 1 || prop.materialId === 4) {
            const fracDmg = visualFracDmg;
            const isDestroyed = visualDestroyed;
            const severity = prop.damageSeverity;
            const scarSeed = prop.scarSeed ?? deriveScarSeed(prop.targetId);
            const hasSeam = Boolean(prop.resonanceSeam || updated.state === 'brittle');
            const impactX = quantizeLocalCoord((hitX - prop.x) / 60);
            const impactY = quantizeLocalCoord((prop.y - hitY) / 90);
            prop.damageSeverity = severity;
            prop.scarSeed = scarSeed;
            prop.resonanceSeam = hasSeam;
            prop.localImpactX = impactX;
            prop.localImpactY = impactY;
            prop.localImpactDir = p.facing;
            this.persistentWorld.recordChange({
              worldId: 'aressia',
              stageId: this.stage.id,
              roomId: 'courtyard',
              targetId: prop.targetId,
              kind: prop.materialId === 1 ? 'masonry' : 'timber_barricade',
              materialId: prop.materialId,
              authoredState: 'intact',
              currentState: isDestroyed ? 'fractured' : 'damaged',
              hp: updated.hp,
              maxHp: updated.maxHp,
              structuralDamage: +fracDmg.toFixed(2),
              severity,
              scarCategory: hasSeam
                ? 'resonance_seam'
                : prop.materialId === 1
                  ? 'masonry_fissure'
                  : 'timber_crack',
              variationSeed: scarSeed,
              resonanceSeam: hasSeam,
              localImpactX: impactX,
              localImpactY: impactY,
              localImpactDir: p.facing,
              collisionBlocked: !isDestroyed,
              rewardClaimed: isDestroyed,
              logicalTimestampSec: this.worldTime,
              classification: 'persistent',
              recoveryPolicy: 'never',
            });
            this.save.persistentWorld = this.persistentWorld.serialize();
            this.envRecovery.registerOrUpdate({
              targetId: makePersistentKey('aressia', this.stage.id, 'courtyard', prop.targetId),
              materialId: prop.materialId,
              policy: 'gradual',
              delaySec: 0,
              decayRatePerSec: 0.008,
              residueIntensity: 1,
              debrisIntensity: 1,
              seamIntensity: hasSeam ? 1 : 0,
              structuralDamage: +fracDmg.toFixed(2),
            });
            this.save.environmentalRecovery = this.envRecovery.serialize();
          }
          if (ev.kind === 'target_fractured') {
            prop.opened = true;
            this.envState.recordImpact({
              simX: prop.x,
              simY: prop.y,
              simZ: prop.z ?? -32,
              radiusPx: 110,
              impulseX: p.facing * 200,
              impulseY: 160,
              impulseZ: 0,
              kind: 'heavy',
            });
            this.showToast(`${prop.label ?? 'Target'} fractured!`, 2.2);
          }
          continue;
        }
      }
      if (prop.opened || p.hitIdsThisSwing.has(prop.id + 10000)) continue;
      if (
        prop.kind === 'crate' ||
        prop.kind === 'ore' ||
        prop.kind === 'chest' ||
        prop.kind === 'herb' ||
        prop.kind === 'bellCache'
      ) {
        if (
          Math.abs(prop.x - hitX) <= reach * 0.7 &&
          Math.abs(prop.y - 24 - hitY) <= 78 &&
          Math.abs((prop.z ?? -32) - p.z) <= 84
        ) {
          p.hitIdsThisSwing.add(prop.id + 10000);
          prop.hp -= 1;
          prop.hitFlash = 0.14;
          sound.playHit(false);
          this.spawnParticles(prop.x, prop.y - 22, '#d9a441', 9, 'spark', prop.z);
          if (
            prop.hp <= 0 ||
            prop.kind === 'chest' ||
            prop.kind === 'herb' ||
            prop.kind === 'bellCache'
          ) {
            this.openProp(prop);
          }
        }
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDmg: number,
    dir: 1 | -1,
    applyBurn = false,
    breaksShield = false,
    forceCrit = false
  ) {
    if (e.shielded) {
      const frontalHit = dir !== e.facing;
      if (breaksShield) {
        e.shielded = false;
        sound.playShieldBreak();
        this.addShake(8, 0.14);
        this.spawnFloatingNumber(e.x, e.y - e.h - 24, 'GUARD SHATTERED!', '#93c5fd', true, e.z);
        this.spawnParticles(e.x, e.y - 44, '#93c5fd', 18, 'shard', e.z);
      } else if (frontalHit) {
        sound.playShieldClang();
        e.hitFlash = 0.08;
        e.vx = dir * 90;
        const chip = Math.max(1, Math.round(baseDmg * 0.16));
        e.hp = Math.max(1, e.hp - chip);
        this.spawnParticles(e.x + e.facing * 18, e.y - 44, '#93c5fd', 7, 'spark', e.z);
        this.spawnFloatingNumber(e.x, e.y - e.h - 10, `${chip} GUARD`, '#94a3b8', false, e.z);
        return;
      }
    }

    const isStaggered = Boolean(e.brokenTimer && e.brokenTimer > 0);
    const stats = this.heroStats[this.player.hero];
    const effectiveCrit = stats.critChance + (this.bellCritBuffTimer > 0 ? 25 : 0);
    const isCrit = isStaggered || forceCrit || Math.random() * 100 < effectiveCrit;
    const variance = 0.9 + Math.random() * 0.2;
    const dmg = Math.max(
      1,
      Math.round(baseDmg * variance * (isCrit ? 1.65 : 1) * (isStaggered ? 1.45 : 1))
    );

    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlash = 0.12;
    if (applyBurn) e.burnTimer = Math.max(e.burnTimer, 3.4);

    // Posture / Stagger Break & Gold Counter Windup Interrupt Mechanics
    if (e.maxPosture && e.maxPosture > 0 && !isStaggered && e.hp > 0) {
      let postureDmg = Math.max(6, Math.round(dmg * (breaksShield ? 0.55 : 0.24)));
      if (e.state === 'windup' && e.telegraphKind === 'gold' && breaksShield) {
        e.state = 'hurt';
        e.stateTimer = 0.45;
        e.telegraphKind = undefined;
        postureDmg += 42;
        sound.playShieldBreak();
        this.hitstop = Math.max(this.hitstop, 0.06);
        this.triggerCameraPunch(0.52, 0.26, e.x, e.z);
        this.recordMoveStyle('goldInterrupt', 'COUNTER INTERRUPT!', 38);
        this.spawnFloatingNumber(e.x, e.y - e.h - 26, 'COUNTER INTERRUPT!', '#fde047', true, e.z);
        this.spawnParticles(e.x, e.y - 46, '#fde047', 16, 'spark', e.z);
      }
      e.posture = Math.max(0, (e.posture ?? e.maxPosture) - postureDmg);
      if (e.posture <= 0) {
        e.posture = 0;
        e.brokenTimer = e.isBoss ? 3.4 : 2.6;
        e.state = 'hurt';
        e.stateTimer = e.brokenTimer;
        e.telegraphKind = undefined;
        sound.playShieldBreak();
        this.addShake(11, 0.22);
        this.triggerCameraPunch(e.isBoss ? 0.78 : 0.48, 0.36, e.x, e.z);
        this.spawnParticles(e.x, e.y - 44, '#fbbf24', 22, 'ring', e.z);
        this.spawnFloatingNumber(e.x, e.y - e.h - 32, 'STAGGER BREAK!', '#fbbf24', true, e.z);
        if (e.isBoss) {
          this.showBanner(`${e.name} · POSTURE BROKEN!`, 1.7);
        }
      }
    }

    if (!e.isBoss && e.hp > 0) {
      e.state = 'hurt';
      e.stateTimer = e.brokenTimer && e.brokenTimer > 0 ? e.brokenTimer : e.isElite ? 0.14 : 0.22;
      e.vx = dir * (e.isElite ? 160 : 230);
      if (e.grounded) {
        e.vy = -135;
        e.grounded = false;
      }
    }

    if (stats.lifesteal > 0) {
      const leech = Math.max(1, Math.round((dmg * stats.lifesteal) / 100));
      this.heroHp[this.player.hero] = Math.min(stats.maxHp, this.heroHp[this.player.hero] + leech);
    }

    this.addUltCharge(isCrit ? 5.5 : 3.5);
    this.comboCount += 1;
    this.comboTimer = 3.4;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.hitstop = isCrit ? 0.035 : 0.018;
    this.addShake(isCrit ? 7 : 3.5, 0.1);

    sound.playHeroHit(this.player.hero, isCrit);
    this.spawnParticles(e.x, e.y - 44, isCrit ? '#fbbf24' : '#f8fafc', isCrit ? 14 : 8, 'spark', e.z);
    this.spawnFloatingNumber(
      e.x + (Math.random() - 0.5) * 26,
      e.y - e.h - 12,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fbbf24' : '#faf4ea',
      isCrit,
      e.z
    );

    if (e.isBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.52) {
      e.phase = 2;
      this.showBanner(`${e.name} · PHASE II`, 2.0);
      this.addShake(11, 0.22);
      const pool = this.stage.enemyPool || ['wisp', 'deserter'];
      const escort = pool[0];
      this.spawnEnemy(
        escort,
        Math.max(200, e.x - 280),
        escort === 'wisp' || escort === 'wraith' ? 410 : GROUND_Y,
        45,
        this.stage.recommendedLevel,
        e.zoneIndex
      );
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity) {
    e.state = 'dead';
    this.enemiesDefeated += 1;
    this.addUltCharge(e.isBoss ? 30 : e.isElite ? 16 : 8);
    sound.playEnemyDefeat(e.isBoss);
    this.spawnParticles(
      e.x,
      e.y - 44,
      e.isBoss ? '#fbbf24' : e.isElite ? '#c084fc' : '#f97316',
      e.isBoss ? 32 : e.isElite ? 22 : 14,
      'ember',
      e.z
    );

    const stats = this.heroStats[this.player.hero];
    const earnedXp = Math.round(e.xpValue * (1 + stats.xpBonus / 100));
    this.stageXp += earnedXp;
    this.stageGold += e.goldValue;

    const { leveledUp, newLevel } = this.callbacks.onLiveXpGained(earnedXp);
    this.spawnFloatingNumber(e.x, e.y - 68, `+${earnedXp} XP`, '#5eead4', false, e.z);
    if (leveledUp) {
      this.levelsGainedThisRun += 1;
      sound.playLevelUp();
      this.showBanner(`LEVEL UP! · PARTY LV.${newLevel}`, 2.6);
      this.showToast('+3 Attribute Points · Press (I) to spend!', 3.2);
      for (const h of HERO_ORDER) {
        this.heroHp[h] = this.heroStats[h].maxHp;
        this.heroMp[h] = this.heroStats[h].maxMp;
      }
      this.spawnParticles(this.player.x, this.player.y - 48, '#fbbf24', 24, 'spark', this.player.z);
    }

    for (let i = 0; i < e.echoCount; i++) {
      this.orbs.push({
        id: this.nextEntityId++,
        x: e.x,
        y: e.y - 36,
        z: e.z,
        vx: (Math.random() - 0.5) * 280,
        vy: -240 - Math.random() * 190,
        vz: (Math.random() - 0.5) * 140,
        age: 0,
        value: 1,
        hue: i % 2 === 0 ? 'amber' : 'silver',
      });
    }

    const dropChance = e.isBoss ? 1.0 : e.isElite ? 0.85 : 0.34;
    if (Math.random() < dropChance) {
      const minRarity = e.isBoss
        ? this.stage.recommendedLevel >= 4
          ? 'Epic'
          : 'Rare'
        : e.isElite
          ? 'Rare'
          : undefined;
      const item = generateEquipmentLoot(this.stage.recommendedLevel, minRarity);
      this.spawnGroundLoot(e.x, e.y - 30, e.z, item);
      if (e.isBoss) {
        const bonusItem = generateEquipmentLoot(this.stage.recommendedLevel, 'Rare');
        this.spawnGroundLoot(e.x + 40, e.y - 36, e.z + 30, bonusItem);
      }
    }

    const matPool = this.stage.materialRewards;
    if (e.isBoss || e.isElite || Math.random() < 0.48) {
      const mat = matPool[Math.floor(Math.random() * matPool.length)];
      const qty = e.isBoss ? 3 : e.isElite ? 2 : 1;
      this.materialsFound[mat] = (this.materialsFound[mat] || 0) + qty;
    }
  }

  private spawnGroundLoot(x: number, y: number, z: number, item: EquipmentItem) {
    this.groundLoot.push({
      id: this.nextEntityId++,
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * 160,
      vy: -420 - Math.random() * 110,
      vz: (Math.random() - 0.5) * 110,
      item,
      age: 0,
      collected: false,
    });
  }

  /**
   * Vertical Slice Environmental Interaction: Striking or ringing the Mossbound Toll-Bell
   * unleashes a resonant harmonic wave that staggers & breaks shields on nearby foes,
   * disturbs loose debris, and resonantly unseals the Concealed Postern Cave Alcove!
   */
  private triggerTollBell(prop: WorldProp) {
    if (prop.hitFlash > 0.25) return; // Brief resonance ring cooldown
    prop.hitFlash = 2.6;
    const pz = prop.z ?? -86;
    sound.playWaystoneBellStrike();
    this.shakeTimer = Math.max(this.shakeTimer, 0.24);
    this.shakeMag = Math.max(this.shakeMag, 6.5);

    this.activeBellWave = {
      x: prop.x,
      y: prop.y - 42,
      z: pz,
      color: '#f59e0b',
      glowColor: '#fef08a',
      bellId: 'sunderToller',
      timer: 0,
      duration: 0.72,
    };
    this.spawnParticles(prop.x, prop.y - 54, '#fde047', 22, 'spark', pz);
    this.spawnFloatingNumber(prop.x, prop.y - 84, 'HARMONIC TOLL!', '#fef08a', true, pz);

    // Resonant combat payoff: shatter shields & stagger nearby scavengers!
    let staggeredCount = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - prop.x, (e.z ?? 0) - pz) <= 460) {
        if (e.shielded) {
          e.shielded = false;
          sound.playShieldBreak();
          this.spawnFloatingNumber(e.x, e.y - 78, 'SHIELD SHATTERED!', '#38bdf8', true, e.z);
        }
        e.hp = Math.max(1, e.hp - 18);
        e.brokenTimer = Math.max(e.brokenTimer ?? 0, 2.2);
        e.stunTimer = Math.max(e.stunTimer ?? 0, 1.4);
        e.posture = 0;
        e.hitFlash = 0.22;
        e.state = 'hurt';
        e.stateTimer = 0.55;
        staggeredCount++;
      }
    }

    // Exploration payoff: unlock ONLY the linked Concealed Postern Cave (never marks discovered=true!)
    const { linkedDoor, newlyUnlocked } = applyTollBellUnlock(prop, this.props);
    if (newlyUnlocked && linkedDoor) {
      this.spawnParticles(linkedDoor.x, linkedDoor.y - 42, '#fbbf24', 24, 'spark', linkedDoor.z ?? -128);
      this.zoneBanner = 'THE MOSSBOUND BELL TOLLS — POSTERN CAVE UNSEALED!';
      this.zoneBannerTimer = 3.6;
      this.recentToast = 'Resonant Toll unsealed the Hidden Postern Cave! Enter with [F / A].';
      this.recentToastTimer = 3.4;
    } else if (staggeredCount > 0) {
      this.recentToast = `Toll-Bell Resonance staggered ${staggeredCount} foe${staggeredCount > 1 ? 's' : ''}!`;
      this.recentToastTimer = 2.4;
    }
    this.emitHud();
  }

  private openProp(prop: WorldProp) {
    if (prop.opened) return;
    prop.opened = true;
    sound.playChest();
    const pz = prop.z ?? -32;

    if (prop.kind === 'chest' && !this.vaultChestIds.has(prop.id)) {
      this.chestsOpened += 1;
      const gold = 30 + this.stage.recommendedLevel * 13;
      this.stageGold += gold;
      this.spawnFloatingNumber(prop.x, prop.y - 48, `+${gold} Silver`, '#fbbf24', true, pz);
      const item = generateEquipmentLoot(
        this.stage.recommendedLevel,
        Math.random() > 0.42 ? 'Rare' : undefined
      );
      this.spawnGroundLoot(prop.x, prop.y - 26, pz, item);
    } else if (prop.kind === 'bellCache') {
      const tierPool: ArtificialBellId[] =
        this.stage.recommendedLevel >= 4
          ? ['sunderToller', 'hollowChime', 'curfewBell']
          : ['stillchime', 'sunderToller', 'tideknell'];
      const foundId = tierPool[Math.floor(Math.random() * tierPool.length)];
      this.artificialBells[foundId] = (this.artificialBells[foundId] || 0) + 1;
      this.bellFoundThisRun = foundId;
      this.callbacks.onBellFoundInStage(foundId);
      const bDef = ARTIFICIAL_BELLS[foundId];
      this.spawnFloatingNumber(prop.x, prop.y - 54, `+1 ${bDef.name}`, bDef.accentColor, true, pz);
      this.showToast(`Salvaged [${bDef.name}]! Press [R] to ring & shatter.`, 2.8);
      this.spawnParticles(prop.x, prop.y - 34, bDef.accentColor, 22, 'spark', pz);
    } else if (prop.kind === 'sideQuestKey') {
      this.keysHeld += 1;
      sound.playStamp();
      this.showBanner('KEY FOUND · BRASS VAULT KEY', 2.4);
      this.showToast('Carry this key to the Sealed Vault Gate on the upper right balcony!', 3.2);
      this.spawnFloatingNumber(prop.x, prop.y - 46, '+1 VAULT KEY', '#fbbf24', true, pz);
      this.spawnParticles(prop.x, prop.y - 30, '#fde047', 22, 'spark', pz);
    } else if (this.vaultChestIds.has(prop.id)) {
      sound.playStageClear();
      const gold = Math.round((130 + this.stage.recommendedLevel * 30) * this.getDifficultyMult().reward);
      this.stageGold += gold;
      this.showBanner('SECRET CHAMBER TREASURE', 2.6);
      this.spawnParticles(prop.x, prop.y - 38, '#5eead4', 30, 'spark', pz);
      this.spawnFloatingNumber(prop.x, prop.y - 54, `+${gold} Silver!`, '#fbbf24', true, pz);
      const rarity = this.stage.recommendedLevel >= 12 ? 'Relic' : 'Epic';
      const relicLoot = generateEquipmentLoot(this.stage.recommendedLevel + 2, rarity);
      this.spawnGroundLoot(prop.x - 24, prop.y - 24, pz, relicLoot);
      const mat = 'ancientBronze' as MaterialId;
      this.materialsFound[mat] = (this.materialsFound[mat] || 0) + 2;
      for (let i = 0; i < 8; i++) {
        this.orbs.push({
          id: this.nextEntityId++,
          x: prop.x,
          y: prop.y - 36,
          z: pz,
          vx: (Math.random() - 0.5) * 320,
          vy: -260 - Math.random() * 180,
          vz: (Math.random() - 0.5) * 140,
          age: 0,
          value: 2,
          hue: 'silver',
        });
      }
    } else if (prop.kind === 'relic') {
      this.relicRecovered = this.stage.relicId;
      this.stageGold += 65;
      this.showBanner(`RELIC FOUND: ${this.stage.relicName.toUpperCase()}`, 2.6);
      this.spawnParticles(prop.x, prop.y - 36, '#fbbf24', 24, 'spark', pz);
    } else if (prop.kind === 'ore') {
      const mat = this.stage.materialRewards[0] || 'silverveinIron';
      this.materialsFound[mat] = (this.materialsFound[mat] || 0) + 2;
      this.spawnFloatingNumber(prop.x, prop.y - 42, '+2 Salvage', '#5eead4', false, pz);
    } else if (prop.kind === 'herb') {
      this.materialsFound.saltLinen = (this.materialsFound.saltLinen || 0) + 2;
      this.rations = Math.min(this.save.maxRations, this.rations + 1);
      this.spawnFloatingNumber(prop.x, prop.y - 42, '+1 Ration', '#6ee7b7', false, pz);
    } else if (prop.kind === 'crate') {
      const gold = 15 + this.stage.recommendedLevel * 5;
      this.stageGold += gold;
      this.spawnFloatingNumber(prop.x, prop.y - 42, `+${gold}S`, '#fbbf24', false, pz);
    }
  }

  // ==================== ZONES & 2.5D 12-ARCHETYPE ENEMY AI ====================
  private updateZones() {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (!z.triggered && this.player.x >= z.triggerX) {
        z.triggered = true;
        this.showBanner(z.banner, 2.0);
        if (z.isBossZone) sound.playBossRoar();
      }
      if (z.triggered && !z.cleared) {
        const remaining = this.enemies.some((e) => e.zoneIndex === i && e.state !== 'dead');
        if (!remaining) {
          if (z.hasWave2 && !z.wave2Spawned) {
            z.wave2Spawned = true;
            this.spawnWaveReinforcements(i);
            continue;
          }
          z.cleared = true;
          const isFinalZone = i === this.zones.length - 1;
          if (z.isBossZone && (!this.stage.isBossRush || isFinalZone)) {
            const exitKind = this.stage.isFinalApproach ? 'caveMouth' : 'portal';
            this.props.push({
              id: this.nextEntityId++,
              kind: exitKind,
              x: this.worldLength - 150,
              y: GROUND_Y,
              z: 0,
              hp: 99,
              maxHp: 99,
              opened: false,
              glowPhase: 0,
              hitFlash: 0,
            });
            this.showBanner(
              this.stage.isFinalApproach
                ? 'THE HILLSIDE CAVE AWAITS'
                : 'RUIN CLEARED · HEAD TO THE EXIT',
              3.0
            );
          } else {
            this.goIndicatorTimer = 2.6;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const tacticalTargets = this.getTacticalTargets();
    const playerConcealment = this.getPlayerConcealment(tacticalTargets);
    const enemyDetectRange = Math.round(720 * (1 - playerConcealment * 0.58));
    this.enemySnowTimer -= dt;
    const carveEnemyFoot = this.enemySnowTimer <= 0;
    if (carveEnemyFoot) this.enemySnowTimer = 0.14;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.stunTimer && e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.vx *= 0.85;
        e.vz *= 0.85;
        continue;
      }

      const timeScale = e.slowTimer > 0 ? 0.32 : 1.0;
      const effDt = dt * timeScale;
      e.animTime += effDt;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        if (Math.floor((e.burnTimer + dt) * 2) !== Math.floor(e.burnTimer * 2)) {
          const burnDmg = Math.max(4, Math.round(this.heroStats.vespera.atk * 0.28));
          e.hp = Math.max(0, e.hp - burnDmg);
          this.spawnFloatingNumber(e.x, e.y - e.h, `${burnDmg}`, '#fb923c', false, e.z);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      if (e.zoneIndex >= 0 && !this.zones[e.zoneIndex]?.triggered) {
        continue;
      }

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.abs(dx);
      const depthDist = Math.abs(dz);
      const baseSpeed = e.isBoss
        ? e.phase >= 2
          ? 205
          : 158
        : e.kind === 'fenLeech'
          ? 215
          : e.kind === 'ghoul'
            ? 176
            : e.kind === 'shieldbearer'
              ? 98
              : e.kind === 'crossbowman' || e.kind === 'collegiumAcolyte'
                ? 112
                : 132;
      const speed = baseSpeed * timeScale;

      if (e.brokenTimer && e.brokenTimer > 0) {
        e.brokenTimer = Math.max(0, e.brokenTimer - dt);
        e.state = 'hurt';
        e.stateTimer = e.brokenTimer;
        e.telegraphKind = undefined;
        e.vx *= 0.82;
        e.vz *= 0.82;
        if (e.brokenTimer <= 0 && e.maxPosture) {
          e.posture = e.maxPosture;
          e.state = 'recover';
          e.stateTimer = 0.35;
        }
      } else {
        e.stateTimer -= effDt;

        if (e.state === 'hurt') {
          e.vx *= 0.88;
          e.vz *= 0.88;
          if (e.stateTimer <= 0) e.state = 'chase';
        } else if (e.state === 'windup') {
          e.vx *= 0.8;
          e.vz *= 0.8;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.26;
            e.hasDealtHit = false;
            this.executeEnemyAttack(e);
            e.attackPattern += 1;
          }
        } else if (e.state === 'attack') {
          e.vx *= 0.9;
          e.vz *= 0.9;
          const isRangedOnly =
            e.kind === 'wisp' ||
            e.kind === 'wraith' ||
            e.kind === 'crossbowman' ||
            e.kind === 'collegiumAcolyte';
          const reach = e.isBoss ? 102 : e.kind === 'fenLeech' ? 80 : 72;
          if (
            !e.hasDealtHit &&
            !isRangedOnly &&
            Math.abs(p.x - e.x) <= reach &&
            Math.abs(p.y - e.y) <= 80 &&
            Math.abs(p.z - e.z) <= 64
          ) {
            e.hasDealtHit = true;
            this.damagePlayer(e.atk, e.facing, e.telegraphKind === 'crimson');
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.telegraphKind = undefined;
            e.stateTimer = e.isBoss ? (e.phase >= 2 ? 0.52 : 0.74) : 0.62;
          }
        } else if (e.state === 'recover') {
          e.vx *= 0.85;
          e.vz *= 0.85;
          if (e.stateTimer <= 0) e.state = 'chase';
        } else {
          // Explicit engagement states: zone membership alone never bypasses vegetation concealment.
          // Bosses and already-engaged enemies remain aware.
          const isAwareOrMandatory =
            e.isBoss || e.alertState === 'engaged' || dist < enemyDetectRange;
          if (isAwareOrMandatory) {
            e.alertState = 'engaged';
            e.facing = dx >= 0 ? 1 : -1;
            const isLongRanged =
              e.kind === 'crossbowman' ||
              e.kind === 'collegiumAcolyte' ||
              e.kind === 'wisp' ||
              e.kind === 'wraith';
            const attackDist =
              e.kind === 'crossbowman'
                ? 460
                : e.kind === 'collegiumAcolyte' || e.kind === 'wisp' || e.kind === 'wraith'
                  ? 390
                  : e.kind === 'bellCultist'
                    ? 230
                    : e.kind === 'fenLeech'
                      ? 155
                      : e.isBoss
                        ? 148
                        : 96;

            // Volume VI Phase IV-B: Bounded Scavenger Brigand defensive behavior
            // (search ranked candidates -> move -> hold -> abandon on destruction -> fallback)
            if (e.kind === 'brigand' && !e.isBoss && dist > attackDist * 1.15 && dist < 560) {
              e.coverDecisionTimer = Math.max(0, (e.coverDecisionTimer ?? 0) - effDt);
              e.coverCommitTimer = Math.max(0, (e.coverCommitTimer ?? 0) - effDt);
              if (e.coverTargetId) {
                const activeTarget = tacticalTargets.find((t) => t.targetId === e.coverTargetId);
                const activeCov = activeTarget ? evaluateCover(activeTarget) : null;
                if (!activeCov || !activeCov.usableAsCover) {
                  e.coverTargetId = undefined;
                  e.coverX = undefined;
                  e.coverZ = undefined;
                  e.holdingCover = false;
                  e.coverDecisionTimer = 0;
                  e.coverCommitTimer = 0;
                }
              }
              if (!e.coverTargetId && (e.coverDecisionTimer ?? 0) <= 0 && tacticalTargets.length > 0) {
                e.coverDecisionTimer = 0.8;
                const ranked = rankEnemyCoverPositions(
                  { x: e.x, z: e.z },
                  { x: p.x, z: p.z },
                  tacticalTargets,
                  380,
                  58
                );
                const chosen = ranked.find((c) =>
                  this.isPositionNavigableForEnemy(e, c.coverX, c.coverZ, tacticalTargets)
                );
                if (chosen) {
                  e.coverTargetId = chosen.targetId;
                  e.coverX = chosen.coverX;
                  e.coverZ = chosen.coverZ;
                  e.holdingCover = false;
                  e.coverCommitTimer = 2.6;
                }
              }
              if (e.coverTargetId && e.coverX !== undefined && e.coverZ !== undefined) {
                const cdx = e.coverX - e.x;
                const cdz = e.coverZ - e.z;
                const cdist = Math.hypot(cdx, cdz);
                if (cdist <= 18 && (e.coverCommitTimer ?? 0) > 0) {
                  // Hold defensive cover steadily instead of immediately abandoning on arrival
                  e.holdingCover = true;
                  e.state = 'idle';
                  e.vx = 0;
                  e.vz = 0;
                  e.facing = dx >= 0 ? 1 : -1;
                } else if (cdist > 18 && (e.coverCommitTimer ?? 0) > 0) {
                  e.holdingCover = false;
                  e.state = 'chase';
                  e.vx = (cdx / cdist) * speed * 0.92;
                  e.vz = (cdz / cdist) * speed * 0.72;
                  e.facing = dx >= 0 ? 1 : -1;
                } else {
                  e.holdingCover = false;
                  e.coverTargetId = undefined;
                }
              }
            } else if (e.holdingCover && dist <= attackDist * 1.15) {
              e.holdingCover = false;
              e.coverTargetId = undefined;
            }

            if (!(e.kind === 'brigand' && e.coverTargetId)) {
            // Fair 2.5D plane alignment: ALL non-boss enemies (including ranged!) steer onto the player's Z-lane before firing!
            const desiredZ = p.z;
            const zDiff = desiredZ - e.z;
            e.vz =
              Math.abs(zDiff) > 16
                ? Math.sign(zDiff) * speed * (isLongRanged ? 0.78 : 0.68)
                : 0;

            const startWindup = (baseWindup: number) => {
              const isCrimson =
                e.kind === 'bellCultist' ||
                (e.kind === 'bossInquisitor' && e.attackPattern % 3 === 2) ||
                (e.isBoss && e.phase >= 2 && e.attackPattern % 2 === 1) ||
                (Boolean(e.isElite) &&
                  (e.kind === 'automaton' || e.kind === 'shieldbearer') &&
                  e.attackPattern % 2 === 1);
              e.telegraphKind = isCrimson ? 'crimson' : 'gold';
              e.aimLockX = p.x;
              e.aimLockY = p.y - 48;
              e.aimLockZ = isLongRanged ? e.z : p.z;
              e.state = 'windup';
              e.stateTimer = isCrimson
                ? e.isBoss && e.phase >= 2
                  ? 0.58
                  : 0.74
                : baseWindup;
              e.vx = 0;
              e.vz = 0;
            };

            if (isLongRanged && dist < 135 && e.grounded) {
              e.vx = -e.facing * speed * 0.75;
              if (e.stateTimer <= -0.35 && depthDist <= 54) {
                startWindup(0.62);
              }
            } else if (dist <= attackDist && (e.isBoss ? depthDist <= 78 : depthDist <= 54)) {
              startWindup(
                e.kind === 'crossbowman'
                  ? 0.72
                  : e.isBoss
                    ? e.phase >= 2
                      ? 0.44
                      : 0.58
                    : 0.5
              );
            } else {
              e.state = 'chase';
              e.vx = dist > attackDist * 0.8 ? e.facing * speed : 0;
            }
            }
          } else {
            e.vx = 0;
            e.vz = 0;
          }
        }
      }

      if (e.kind === 'wisp' || e.kind === 'wraith') {
        e.x += e.vx * dt;
        e.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, e.z + e.vz * dt));
        const baseAlt = e.kind === 'wraith' ? 435 : 420;
        e.y = baseAlt + Math.sin(this.worldTime * 3.1 + e.id) * 38;
      } else {
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, e.z + e.vz * dt));

        if (e.vy >= 0 && e.z <= 24) {
          for (const plat of this.platforms) {
            if (
              e.x >= plat.x + 8 &&
              e.x <= plat.x + plat.w - 8 &&
              e.y >= plat.y &&
              e.y <= plat.y + 26
            ) {
              e.y = plat.y;
              e.vy = 0;
              e.grounded = true;
              break;
            }
          }
        }

        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vy = 0;
          e.grounded = true;
        }
      }

      e.x = Math.max(48, Math.min(this.worldLength - 48, e.x));
      if (carveEnemyFoot && e.grounded && e.y >= GROUND_Y - 10 && Math.hypot(e.vx, e.vz) > 35) {
        this.renderer.carveSnow(e.x, e.z, e.isBoss ? 44 : 24, e.isBoss ? 0.65 : 0.4, false);
      }
    }
  }

  private executeEnemyAttack(e: EnemyEntity) {
    const p = this.player;
    const targetX = e.aimLockX ?? p.x;
    const targetY = e.aimLockY ?? p.y - 48;
    const targetZ = e.aimLockZ ?? p.z;
    const horiz = Math.max(60, Math.abs(targetX - e.x));
    const vzAim = Math.max(-0.34, Math.min(0.34, (targetZ - e.z) / horiz));
    const unblockable = e.telegraphKind === 'crimson';

    if (e.kind === 'wisp') {
      const ang = Math.atan2(targetY - (e.y - 42), targetX - e.x);
      this.spawnProjectile({
        fromPlayer: false,
        x: e.x,
        y: e.y - 42,
        z: e.z,
        vx: Math.cos(ang) * 395,
        vy: Math.sin(ang) * 395,
        vz: 0,
        radius: 10,
        damage: e.atk,
        color: '#5eead4',
        glowColor: '#0f766e',
        life: 2.2,
        maxLife: 2.2,
        pierce: false,
        kind: 'orb',
        unblockable,
      });
    } else if (e.kind === 'wraith') {
      const baseAng = Math.atan2(targetY - (e.y - 46), targetX - e.x);
      for (const off of [-0.14, 0.14]) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x,
          y: e.y - 46,
          z: e.z,
          vx: Math.cos(baseAng + off) * 420,
          vy: Math.sin(baseAng + off) * 420,
          vz: 0,
          radius: 10,
          damage: e.atk,
          color: '#c084fc',
          glowColor: '#581c87',
          life: 2.1,
          maxLife: 2.1,
          pierce: false,
          kind: 'orb',
          unblockable,
        });
      }
    } else if (e.kind === 'crossbowman') {
      sound.playSwing(false);
      const ang = Math.atan2(targetY - (e.y - 46), targetX - e.x);
      this.spawnProjectile({
        fromPlayer: false,
        x: e.x + e.facing * 24,
        y: e.y - 46,
        z: e.z,
        vx: Math.cos(ang) * 610,
        vy: Math.sin(ang) * 610,
        vz: 0,
        radius: 7,
        damage: e.atk,
        color: '#fca5a5',
        glowColor: '#dc2626',
        life: 1.8,
        maxLife: 1.8,
        pierce: false,
        kind: 'bolt',
        unblockable,
      });
    } else if (e.kind === 'collegiumAcolyte') {
      for (const pitch of [-0.18, 0.06]) {
        const ang = (e.facing === 1 ? 0 : Math.PI) + pitch * e.facing;
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + e.facing * 20,
          y: e.y - 52,
          z: e.z,
          vx: Math.cos(ang) * 430,
          vy: Math.sin(ang) * 430,
          vz: 0,
          radius: 11,
          damage: e.atk,
          color: '#fb923c',
          glowColor: '#9a3412',
          life: 2.0,
          maxLife: 2.0,
          pierce: false,
          kind: 'flame',
          unblockable,
        });
      }
    } else if (e.kind === 'bellCultist') {
      sound.playSkill();
      this.particles.push({
        x: e.x + e.facing * 18,
        y: e.y - 46,
        z: e.z,
        vx: 0,
        vy: 0,
        size: 98,
        color: unblockable ? '#ef4444' : '#38bdf8',
        alpha: 0.9,
        life: 0.32,
        maxLife: 0.32,
        gravity: 0,
        kind: 'bellWave',
      });
      if (Math.hypot(p.x - e.x, (p.z - e.z) * 1.2) <= 185 && Math.abs(p.y - e.y) <= 96) {
        this.damagePlayer(e.atk, e.facing, unblockable);
        e.hasDealtHit = true;
      }
      for (const dir of [-1, 1]) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + dir * 20,
          y: e.y - 42,
          z: e.z,
          vx: dir * 370,
          vy: 0,
          vz: 0,
          radius: 10,
          damage: Math.round(e.atk * 0.85),
          color: '#38bdf8',
          glowColor: '#0284c7',
          life: 1.5,
          maxLife: 1.5,
          pierce: false,
          kind: 'orb',
          unblockable: false,
        });
      }
    } else if (e.kind === 'fenLeech') {
      e.vx = e.facing * 480;
      e.vy = -340;
      e.vz = vzAim * 240;
      e.grounded = false;
    } else if (e.kind === 'bossInquisitor') {
      const pat = e.attackPattern % 3;
      if (pat === 0) {
        e.lastAttackAnim = 'attack';
        e.vx = e.facing * 490;
        e.vz = vzAim * 260;
      } else if (pat === 1) {
        e.lastAttackAnim = 'volley';
        const spreads = e.phase >= 2 ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.18, 0, 0.18];
        for (const s of spreads) {
          const ang = (e.facing === 1 ? 0 : Math.PI) + s;
          this.spawnProjectile({
            fromPlayer: false,
            x: e.x + e.facing * 32,
            y: e.y - 62,
            z: e.z,
            vx: Math.cos(ang) * 460,
            vy: Math.sin(ang) * 460,
            vz: vzAim * 280,
            radius: 11,
            damage: e.atk,
            color: '#e879f9',
            glowColor: '#701a75',
            life: 2.0,
            maxLife: 2.0,
            pierce: false,
            kind: 'orb',
            unblockable,
          });
        }
      } else {
        e.lastAttackAnim = 'shockwave';
        this.particles.push({
          x: e.x,
          y: e.y - 54,
          z: e.z,
          vx: 0,
          vy: 0,
          size: 130,
          color: unblockable ? '#ef4444' : '#e879f9',
          alpha: 0.95,
          life: 0.36,
          maxLife: 0.36,
          gravity: 0,
          kind: 'bellWave',
        });
        if (Math.hypot(p.x - e.x, (p.z - e.z) * 1.2) <= 215 && Math.abs(p.y - e.y) <= 105) {
          this.damagePlayer(Math.round(e.atk * 1.15), e.facing, unblockable);
          e.hasDealtHit = true;
        }
      }
    } else if (e.isBoss && e.attackPattern % 2 === 1) {
      e.lastAttackAnim = 'volley';
      const count = e.phase >= 2 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + e.facing * 32,
          y: e.y - 46 - k * 22,
          z: e.z,
          vx: e.facing * (410 + k * 55),
          vy: (k - 0.5) * 45,
          vz: vzAim * 220,
          radius: 11,
          damage: e.atk,
          color: unblockable ? '#ef4444' : '#f97316',
          glowColor: '#991b1b',
          life: 1.9,
          maxLife: 1.9,
          pierce: false,
          kind: 'flame',
          unblockable,
        });
      }
    } else {
      e.lastAttackAnim = 'attack';
      e.vx = e.facing * (e.isBoss ? 475 : 320);
      e.vz = vzAim * 210;
    }
  }

  private damagePlayer(rawAtk: number, knockDir: 1 | -1, unblockable = false) {
    const p = this.player;
    if (this.perfectDodgeWindow > 0) {
      this.triggerBellStepSuccess();
      return;
    }
    if (p.invulnTimer > 0 || this.bellAegisTimer > 0) return;

    const inBastion = !unblockable && this.isInsideGarrenBastion();
    const stats = this.heroStats[p.hero];
    const effDef = unblockable ? stats.def * 0.5 : stats.def * (inBastion ? 1.45 : 1.0);
    const dmg = Math.max(
      3,
      Math.round(
        (rawAtk - effDef * 0.45) * (unblockable ? 1.12 : inBastion ? 0.72 : 1)
      )
    );
    this.heroHp[p.hero] = Math.max(0, this.heroHp[p.hero] - dmg);
    this.damageTaken += dmg;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.styleScore = 0;
    this.recentMoveKeys = [];
    this.lastMoveName = null;
    this.lastMoveTimer = 0;
    p.invulnTimer = 0.75;

    // Garren's Bastion grants Super-Armor poise (no hurt stun/knockback while inside!)
    if (!inBastion) {
      p.action = 'hurt';
      p.actionTimer = 0;
      p.actionDuration = 0.22;
      p.vx = knockDir * 310;
      p.vy = -220;
      p.grounded = false;
    }

    sound.playHurt();
    this.addShake(9, 0.16);
    this.spawnFloatingNumber(p.x, p.y - 96, `-${dmg}`, '#ef4444', true, p.z);
    this.spawnParticles(p.x, p.y - 46, '#ef4444', 12, 'spark', p.z);

    if (this.heroHp[p.hero] <= 0) {
      const survivor = playableHeroes(this.save).find((h) => this.heroHp[h] > 0);
      if (survivor) {
        this.showToast(
          `${HERO_PROFILES[p.hero].name} fell! ${HERO_PROFILES[survivor].name} steps in!`,
          2.2
        );
        p.hero = survivor;
        p.invulnTimer = 1.1;
      } else {
        this.finishStage(false);
      }
    }
  }

  // ==================== PROJECTILES, ORBS, LOOT & PROPS ====================
  private spawnProjectile(spec: Omit<ProjectileEntity, 'id' | 'hitIds'>) {
    this.projectiles.push({
      ...spec,
      id: this.nextEntityId++,
      hitIds: new Set(),
    });
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    const tacticalTargets = this.getTacticalTargets();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const prevX = proj.x;
      const prevZ = proj.z ?? 0;
      proj.life -= dt;

      if (proj.homing && proj.fromPlayer) {
        let nearest: EnemyEntity | null = null;
        let bestD = 760;
        for (const e of this.enemies) {
          if (e.state === 'dead' || proj.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - proj.x, e.y - 48 - proj.y, e.z - (proj.z ?? 0));
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          const desired = Math.atan2(nearest.y - 48 - proj.y, nearest.x - proj.x);
          const spd = Math.max(520, Math.hypot(proj.vx, proj.vy));
          proj.vx += (Math.cos(desired) * spd - proj.vx) * Math.min(1, dt * 10);
          proj.vy += (Math.sin(desired) * spd - proj.vy) * Math.min(1, dt * 10);
          proj.vz = (nearest.z - (proj.z ?? 0)) * 6;
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z = (proj.z ?? 0) + (proj.vz ?? 0) * dt;

      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Volume VI Phase IV-B: Solid intact physical cover (Stone/Timber) intercepts projectiles cleanly.
      // Vegetation & destroyed breaches NEVER intercept projectiles.
      if (!proj.pierce && tacticalTargets.length > 0 && proj.y >= GROUND_Y - 110) {
        const los = evaluateLineOfSight(
          { x: prevX, z: prevZ },
          { x: proj.x, z: proj.z ?? 0 },
          tacticalTargets,
          36
        );
        if (!los.clear && los.blockedByTargetId) {
          const hitTarget = tacticalTargets.find((t) => t.targetId === los.blockedByTargetId);
          const hitProp = this.props.find((o) => o.targetId === los.blockedByTargetId);
          if (hitTarget && evaluateCover(hitTarget).blocksProjectiles) {
            sound.playShieldClang();
            this.spawnParticles(
              proj.x,
              proj.y,
              hitTarget.materialId === VoxelMaterialId.Stone ? '#cbd5e1' : '#d9a441',
              7,
              'spark',
              proj.z
            );
            this.spawnFloatingNumber(proj.x, proj.y - 22, 'BLOCKED', '#cbd5e1', false, proj.z);
            if (hitProp) hitProp.hitFlash = 0.1;
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      }

      if (proj.fromPlayer) {
        for (const prop of this.props) {
          if (prop.opened || proj.hitIds.has(prop.id + 10000)) continue;
          if (
            (prop.kind === 'crate' ||
              prop.kind === 'ore' ||
              prop.kind === 'chest' ||
              prop.kind === 'bellCache') &&
            Math.abs(proj.x - prop.x) <= 28 + proj.radius &&
            Math.abs(proj.y - (prop.y - 20)) <= 34 + proj.radius &&
            Math.abs((proj.z ?? 0) - (prop.z ?? -32)) <= 72
          ) {
            proj.hitIds.add(prop.id + 10000);
            prop.hp -= 1;
            prop.hitFlash = 0.14;
            sound.playHit(false);
            this.spawnParticles(prop.x, prop.y - 20, '#d9a441', 7, 'spark', prop.z);
            if (prop.hp <= 0 || prop.kind === 'chest' || prop.kind === 'bellCache') {
              this.openProp(prop);
            }
            if (!proj.pierce) {
              proj.life = 0;
              break;
            }
          }
        }
        if (proj.life <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }

        for (const e of this.enemies) {
          if (e.state === 'dead' || proj.hitIds.has(e.id)) continue;
          if (
            Math.abs(proj.x - e.x) <= e.w * 0.55 + proj.radius &&
            Math.abs(proj.y - (e.y - e.h * 0.52)) <= e.h * 0.55 + proj.radius &&
            Math.abs((proj.z ?? 0) - e.z) <= 68
          ) {
            proj.hitIds.add(e.id);
            if (proj.appliesSlow && e.hp > 0) {
              e.slowTimer = Math.max(e.slowTimer, 2.6);
            }
            this.damageEnemy(
              e,
              proj.damage,
              proj.vx >= 0 ? 1 : -1,
              Boolean(proj.appliesBurn),
              proj.kind === 'echoBell' || (proj.pierce && proj.kind === 'flame'),
              Boolean(proj.forceCrit)
            );
            if (!proj.pierce) {
              proj.life = 0;
              break;
            }
          }
        }
      } else {
        // Bell-Deflect: Active melee swings reflect incoming enemy projectiles back as blue crits!
        const swingingMelee =
          (p.action === 'attack1' ||
            p.action === 'attack2' ||
            p.action === 'attack3' ||
            p.action === 'heavy1' ||
            p.action === 'airAttack' ||
            p.action === 'dashAttack' ||
            p.action === 'counterStrike' ||
            p.action === 'skill') &&
          p.actionTimer <= p.actionDuration * 0.85 &&
          (p.hero === 'alina' ||
            p.hero === 'garren' ||
            p.action === 'dashAttack' ||
            p.action === 'counterStrike');

        if (
          swingingMelee &&
          Math.abs(proj.x - (p.x + p.facing * 40)) <= 64 + proj.radius &&
          Math.abs(proj.y - (p.y - 48)) <= 56 + proj.radius &&
          Math.abs((proj.z ?? 0) - p.z) <= 64
        ) {
          proj.fromPlayer = true;
          proj.vx = (proj.vx >= 0 ? -1 : 1) * Math.max(640, Math.abs(proj.vx) * 1.35);
          proj.vy *= -0.4;
          proj.vz = 0;
          proj.life = 1.4;
          proj.damage = Math.max(
            proj.damage * 2,
            Math.round(this.heroStats[p.hero].atk * 1.55)
          );
          proj.color = '#38bdf8';
          proj.glowColor = '#fbbf24';
          proj.forceCrit = true;
          proj.unblockable = false;
          proj.hitIds.clear();
          sound.playLinkSwap();
          this.hitstop = Math.max(this.hitstop, 0.045);
          this.addUltCharge(8);
          this.recordMoveStyle('bellDeflect', 'BELL-DEFLECT!', 32);
          this.spawnParticles(proj.x, proj.y, '#38bdf8', 12, 'spark', proj.z);
          this.spawnFloatingNumber(proj.x, proj.y - 26, 'DEFLECT!', '#7dd3fc', true, proj.z);
          continue;
        }

        if (
          Math.abs(proj.x - p.x) <= 30 + proj.radius &&
          Math.abs(proj.y - (p.y - 46)) <= 46 &&
          Math.abs((proj.z ?? 0) - p.z) <= 46
        ) {
          this.damagePlayer(proj.damage, proj.vx >= 0 ? 1 : -1, Boolean(proj.unblockable));
          proj.life = 0;
        }
      }
    }
  }

  private updateOrbs(dt: number) {
    const p = this.player;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.age += dt;
      const dx = p.x - orb.x;
      const dy = p.y - 46 - orb.y;
      const dz = p.z - (orb.z ?? 0);
      const dist = Math.hypot(dx, dy, dz);

      if (orb.age > 0.22 && dist < 320) {
        orb.vx += (dx / Math.max(1, dist)) * 1850 * dt;
        orb.vy += (dy / Math.max(1, dist)) * 1850 * dt;
        orb.vz = (orb.vz ?? 0) + (dz / Math.max(1, dist)) * 1850 * dt;
        orb.vx *= 0.92;
        orb.vy *= 0.92;
        orb.vz *= 0.92;
      } else {
        orb.vy += 850 * dt;
      }

      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, (orb.z ?? 0) + (orb.vz ?? 0) * dt));
      if (orb.y > GROUND_Y - 8) {
        orb.y = GROUND_Y - 8;
        orb.vy *= -0.45;
        orb.vx *= 0.8;
      }

      if (dist < 46) {
        this.stageEchoes += orb.value;
        this.addUltCharge(2.2);
        this.heroMp[p.hero] = Math.min(this.heroStats[p.hero].maxMp, this.heroMp[p.hero] + 3);
        sound.playOrb();
        this.orbs.splice(i, 1);
      }
    }
  }

  private updateGroundLoot(dt: number) {
    const p = this.player;
    for (let i = this.groundLoot.length - 1; i >= 0; i--) {
      const drop = this.groundLoot[i];
      drop.age += dt;
      drop.vy += GRAVITY * 0.72 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.z = Math.max(
        COURTYARD_Z_MIN,
        Math.min(COURTYARD_Z_MAX, (drop.z ?? 0) + (drop.vz ?? 0) * dt)
      );

      if (drop.y >= GROUND_Y) {
        drop.y = GROUND_Y;
        drop.vy = 0;
        drop.vx *= 0.7;
        drop.vz = (drop.vz ?? 0) * 0.7;
      }

      if (
        drop.age > 0.28 &&
        Math.abs(drop.x - p.x) < 62 &&
        Math.abs(drop.y - p.y) < 70 &&
        Math.abs((drop.z ?? 0) - p.z) < 74
      ) {
        drop.collected = true;
        this.lootDrops.push(drop.item);
        this.callbacks.onLootCollected(drop.item);
        sound.playChest();
        const col = RARITY_COLORS[drop.item.rarity].text;
        this.spawnFloatingNumber(drop.x, drop.y - 48, drop.item.name, col, true, drop.z);
        this.showToast(`Looted [${drop.item.rarity}] ${drop.item.name} · Press (I) to equip`, 2.6);
        this.groundLoot.splice(i, 1);
      }
    }
  }

  private updateProps(dt: number) {
    const p = this.player;
    this.interactPrompt = null;

    for (const prop of this.props) {
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
      const near =
        Math.abs(prop.x - p.x) <= 88 &&
        Math.abs(prop.y - p.y) <= 84 &&
        Math.abs((prop.z ?? -32) - p.z) <= 95;
      if (!near) continue;

      if (prop.kind === 'portal') {
        this.interactPrompt = this.parentWorld ? 'Press [F] to return to the ruin' : 'Press [F] or Walk Into Archway to Leave Ruin with Your Haul';
        if (!this.parentWorld && Math.abs(prop.x - p.x) <= 42 && Math.abs((prop.z ?? 0) - p.z) <= 68) {
          this.finishStage(true);
        }
      } else if (prop.kind === 'caveMouth') {
        this.interactPrompt = 'Press [F] or Step Up to the Hillside Cave Mouth';
        if (Math.abs(prop.x - p.x) <= 48) {
          this.finishStage(true);
        }
      } else if (!prop.opened && prop.kind === 'relic') {
        this.openProp(prop);
      } else if (!prop.opened && prop.kind === 'sideQuestKey') {
        this.openProp(prop);
      } else if (prop.kind === 'loreTablet') {
        this.interactPrompt = `Press [F / A] to Read Inscription · ${prop.label ?? 'Ancient Brasswright Stele'}`;
      } else if (prop.kind === 'tollBell') {
        this.interactPrompt = getTollBellPrompt(prop, this.props);
      } else if (prop.kind === 'reagentPickup' && !prop.opened) {
        this.interactPrompt = `Press [F / A] to Recover ${prop.label ?? 'Reagent'} (+1)`;
      } else if (prop.kind === 'resonanceTarget' && prop.targetId) {
        const report = this.resonanceSim.inspectTarget(prop.targetId, this.envState);
        if (report) {
          const stateLabel =
            report.state === 'intact'
              ? 'Intact'
              : report.state === 'brittle'
                ? 'Embrittled'
                : report.state === 'conducting'
                  ? 'Conducting'
                  : report.state === 'amplifying'
                    ? 'Amplifying'
                    : report.state === 'desiccated'
                      ? 'Dried'
                      : report.state === 'charged'
                        ? 'Charged'
                        : 'Destroyed';
          const processName =
            report.process === 'embrittle'
              ? 'Embrittlement'
              : report.process === 'fracture'
                ? 'Fracture'
                : report.process === 'conduct'
                  ? 'Conduction'
                  : report.process === 'amplify'
                    ? 'Amplification'
                    : report.process === 'desiccate'
                      ? 'Desiccation'
                      : report.process === 'store'
                        ? 'Storage'
                        : 'None';
          const stored = this.resonanceSim.getTarget(prop.targetId)?.storedCharges ?? 0;
          const dampNote =
            report.materialName === 'Timber' && report.envConditions.moisture >= 0.6
              ? ' · Damp'
              : '';
          const tacCov = evaluateCover({
            targetId: prop.targetId,
            materialId: (prop.materialId ?? VoxelMaterialId.Timber) as VoxelMaterialId,
            x: prop.x,
            y: prop.y,
            z: prop.z ?? -32,
            structuralDamage:
              prop.opened || report.state === 'fractured'
                ? 1
                : Math.max(0, Math.min(1, 1 - prop.hp / Math.max(1, prop.maxHp))),
            vegetationStage: prop.vegetationStage,
          });
          const tacBadge =
            report.state === 'fractured'
              ? 'Open Passage'
              : prop.materialId === VoxelMaterialId.Vegetation
                ? prop.vegetationStage === 'recovering'
                  ? 'Recovering'
                  : tacCov.usableAsConcealment
                    ? 'Concealment'
                    : 'Exposed'
                : tacCov.coverStrength >= 0.55
                  ? 'Strong Cover'
                  : tacCov.coverStrength >= 0.15
                    ? 'Light Cover'
                    : 'Damaged';
          const actionHint =
            report.state === 'fractured'
              ? 'Cleared'
              : report.state === 'brittle'
                ? 'Strike to break'
                : report.state === 'conducting'
                  ? 'Pulse active'
                  : report.state === 'amplifying'
                    ? 'Next echo amplified'
                    : report.state === 'desiccated'
                      ? 'Vulnerable to strikes'
                      : report.state === 'charged'
                        ? stored >= 2 || this.resonanceSim.getBorrowedResonance() === 0
                          ? `[F / A] Reclaim ${stored} Resonance`
                          : `[F / A] Store Resonance (${stored}/2)`
                        : report.eligibility === 'eligible'
                          ? `[F / A] ${processName} (${report.resourceCost} Resonance)`
                          : report.eligibility === 'resistant'
                            ? 'Resists Resonance — damage first'
                            : 'Unaffected by Resonance';
          this.interactPrompt = `${report.label} · ${report.materialName}${dampNote} · ${stateLabel} · ${tacBadge} — ${actionHint}`;
        }
      } else if (prop.kind === 'secretDoor') {
        this.interactPrompt = getSecretDoorPrompt(prop, this.keysHeld);
      } else if (!prop.opened && prop.kind === 'bellCache') {
        this.interactPrompt = 'Attack or Press [F] to Crack Lead-Lined Artificial Bell Coffer';
      } else if (!prop.opened && prop.kind === 'chest') {
        this.interactPrompt = 'Attack or Press [F] to Pry Open Salvage Chest';
      } else if (!prop.opened && prop.kind === 'campfire') {
        this.interactPrompt = 'Press [F] to Rest at Ruin Campfire (+40% HP & Full MP)';
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = (pt.z ?? 0) + (pt.vz ?? 0) * dt;
      if (pt.vRot) {
        pt.rot = (pt.rot || 0) + pt.vRot * dt;
      }
      if (pt.kind === 'shard' && pt.y > GROUND_Y) {
        pt.y = GROUND_Y;
        pt.vy *= -0.38;
        pt.vx *= 0.72;
      }
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.ultimateStrikes.length - 1; i >= 0; i--) {
      this.ultimateStrikes[i].life -= dt;
      if (this.ultimateStrikes[i].life <= 0) this.ultimateStrikes.splice(i, 1);
    }
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life -= dt;
      fn.y += fn.vy * dt;
      if (fn.life <= 0) this.floatingNumbers.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
  }

  private updateCamera(dt: number) {
    const lookOffset = this.player.facing > 0 ? CAMERA_VIEW_W * 0.38 : CAMERA_VIEW_W * 0.62;
    const maxCamX = Math.max(0, this.worldLength - CAMERA_VIEW_W);
    const targetX = Math.max(0, Math.min(maxCamX, this.player.x - lookOffset));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 6.8);
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: Particle['kind'],
    z = 0
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 220;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        vz: (Math.random() - 0.5) * 110,
        size: kind === 'dust' ? 4 : 4 + Math.floor(Math.random() * 4),
        color,
        alpha: 1,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        gravity: kind === 'ember' ? -70 : 480,
        kind,
        rot: kind === 'shard' ? Math.random() * Math.PI : 0,
        vRot: kind === 'shard' ? (Math.random() - 0.5) * 14 : 0,
      });
    }
  }

  private spawnFloatingNumber(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit: boolean,
    z = 0
  ) {
    this.floatingNumbers.push({
      x,
      y,
      z,
      vy: -68,
      text,
      color,
      life: 0.92,
      maxLife: 0.92,
      isCrit,
    });
  }

  private finishStage(victory: boolean) {
    if (this.ended) return;
    this.ended = true;
    if (!this.isDevEncounterActive()) {
      this.save.persistentWorld = this.persistentWorld.serialize();
      this.save.environmentalRecovery = this.envRecovery.serialize();
    }

    let rank: StageRank = 'C';
    if (victory) {
      const score =
        (this.damageTaken < 95 ? 2 : this.damageTaken < 195 ? 1 : 0) +
        (this.maxCombo >= 18 ? 2 : this.maxCombo >= 8 ? 1 : 0) +
        (this.chestsOpened >= this.totalChests ? 1 : 0);
      rank = score >= 4 ? 'S' : score >= 3 ? 'A' : score >= 1 ? 'B' : 'C';
    }

    this.callbacks.onStageEnd({
      stageId: this.stage.id,
      stageName: this.stage.name,
      victory,
      isFinalApproach: Boolean(this.stage.isFinalApproach),
      clearTimeSec: Math.round(this.worldTime),
      maxCombo: this.maxCombo,
      enemiesDefeated: this.enemiesDefeated,
      chestsOpened: this.chestsOpened,
      totalChests: this.totalChests,
      echoesAbsorbed: this.stageEchoes,
      goldEarned: this.stageGold,
      xpEarned: this.stageXp,
      levelsGained: this.levelsGainedThisRun,
      damageTaken: this.damageTaken,
      rank,
      materialsFound: this.materialsFound,
      lootDrops: this.lootDrops,
      relicRecovered: this.relicRecovered,
      bellsUsed: this.bellsUsedThisRun,
      bellFound: this.bellFoundThisRun,
      loreFound: this.loreFoundThisRun,
      secretsFound: this.secretsFound,
      totalSecrets: this.totalSecrets,
    });
  }

  private emitHud() {
    const activeBoss = this.enemies.find(
      (e) => e.isBoss && e.state !== 'dead' && this.zones[e.zoneIndex]?.triggered
    );

    const inBastion = this.isInsideGarrenBastion();
    const bellBuffTimer = Math.max(this.bellAegisTimer, this.bellCritBuffTimer);
    const bellBuffLabel =
      this.bellAegisTimer > 0
        ? 'AEGIS WARD · +35% ATK'
        : this.bellCritBuffTimer > 0
          ? 'STILLCHIME ECHO · +25% CRIT'
          : inBastion
            ? 'VAELOR BASTION · +45% DEF & POISE'
            : null;

    this.callbacks.onHudUpdate({
      activeHero: this.player.hero,
      hp: { ...this.heroHp },
      maxHp: {
        alina: this.heroStats.alina.maxHp,
        sareth: this.heroStats.sareth.maxHp,
        garren: this.heroStats.garren.maxHp,
        vespera: this.heroStats.vespera.maxHp,
      },
      mp: {
        alina: Math.round(this.heroMp.alina),
        sareth: Math.round(this.heroMp.sareth),
        garren: Math.round(this.heroMp.garren),
        vespera: Math.round(this.heroMp.vespera),
      },
      maxMp: {
        alina: this.heroStats.alina.maxMp,
        sareth: this.heroStats.sareth.maxMp,
        garren: this.heroStats.garren.maxMp,
        vespera: this.heroStats.vespera.maxMp,
      },
      linkCooldown: this.linkCooldown / this.linkCooldownMax,
      linkChain: this.linkChain,
      aoeCooldown: this.aoeCooldown / this.aoeCooldownMax,
      ultCharge: Math.round(this.ultCharge),
      comboCount: this.comboCount,
      comboTimer: Math.max(0, Math.min(1, this.comboTimer / 3.4)),
      rations: this.rations,
      equippedBell: this.equippedBell,
      artificialBells: { ...this.artificialBells },
      bellCooldown: this.bellCooldown / this.bellCooldownMax,
      bellBuffTimer: inBastion && bellBuffTimer <= 0 ? 1 : bellBuffTimer,
      bellBuffLabel,
      stageGold: this.stageGold,
      stageEchoes: this.stageEchoes,
      stageProgress: Math.max(0, Math.min(1, this.player.x / Math.max(1, this.worldLength - 150))),
      playerDepthPct: Math.round(
        Math.max(0, Math.min(100, (((this.player.z || 0) + 142) / 284) * 100))
      ),
      inBalconyZone: (this.player.z || 0) <= 24,
      styleRank: this.getStyleRank(),
      lastMoveName: this.lastMoveTimer > 0 ? this.lastMoveName : null,
      counterReady: this.counterReadyTimer > 0,
      comboBranchHint: this.getComboBranchHint(),
      zoneBanner: this.studioActive ? null : this.zoneBanner,
      goIndicator: this.goIndicatorTimer > 0,
      boss: activeBoss
        ? {
            name: activeBoss.name,
            title: this.stage.bossTitle,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            phase: activeBoss.phase,
            posture: activeBoss.posture ?? 0,
            maxPosture: activeBoss.maxPosture ?? 0,
            brokenTimer: activeBoss.brokenTimer ?? 0,
            telegraphKind: activeBoss.state === 'windup' ? activeBoss.telegraphKind : undefined,
          }
        : null,
      interactPrompt: this.interactPrompt,
      alchemyState: {
        borrowedResonance: this.resonanceSim.getBorrowedResonance(),
        reagents: {
          heartwood_resin: this.alchemyEconomy.getReagentCount('heartwood_resin'),
          cinder_ash: this.alchemyEconomy.getReagentCount('cinder_ash'),
          copper_filings: this.alchemyEconomy.getReagentCount('copper_filings'),
        },
        preparations: {
          fracturing_charge: this.alchemyEconomy.getPreparationCount('fracturing_charge'),
          conductive_oil: this.alchemyEconomy.getPreparationCount('conductive_oil'),
          stabilizing_salve: this.alchemyEconomy.getPreparationCount('stabilizing_salve'),
        },
        armedPreparation: this.armedPreparation,
      },
      level: this.save.level,
      xp: this.save.xp,
      xpToNext: xpForNextLevel(this.save.level),
      unspentStatPoints: this.save.statPoints,
      unspentSkillPoints: this.save.skillPoints,
      recentToast: this.recentToast,
      keysHeld: this.keysHeld,
      secretsFound: this.secretsFound,
      totalSecrets: this.totalSecrets,
      currentRoomName: this.currentRoomName,
      loreDiscoveredInStage: this.loreFoundThisRun,
      usingGamepad: this.usingGamepad,
      volumetricBenchmark: this.renderer.getBenchmarkTelemetry(),
      training: this.stage.isTraining
        ? {
            drills: this.trainingDrills.map((d) => ({ ...d })),
            allComplete: this.trainingDrills.every((d) => d.done),
          }
        : null,
    });
  }

  public toggleVolumetricBenchmark(): boolean {
    if (!this.renderer.isVolumetricBenchmarkAvailable()) return false;
    const next = !this.renderer.isVolumetricBenchmarkEnabled();
    this.renderer.setVolumetricBenchmark(next, true);
    this.recentToast = next
      ? 'Project Volumetric ON · Art Pass II Tollhouse (F9)'
      : 'Classic HD-2D Baseline · Comparison Mode (F9)';
    this.recentToastTimer = 2.6;
    this.emitHud();
    return next;
  }

  public setAlinaComparisonMode(
    mode: 'classic' | 'hdSprite' | 'voxel' | 'hybrid' | 'foundry'
  ): string {
    const next = this.renderer.setAlinaComparisonMode(mode);
    this.recentToast =
      next === 'foundry' ? 'Alina Lab: E · Project Foundry [F10]' : next === 'hybrid'
        ? 'Alina Lab: Approach D · Handcrafted Hybrid Miniature [F10]'
        : next === 'voxel'
          ? 'Alina Lab: Approach C · Refined High-Density Voxel Miniature [F10]'
          : next === 'hdSprite'
            ? 'Alina Lab: Approach B · Hi-Detail Reference Sprite [F10]'
            : 'Alina Lab: Approach A · Classic Pixel Sprite [F10]';
    this.recentToastTimer = 2.6;
    this.emitHud();
    return next;
  }

  public craftAlchemyPreparation(recipeId: PreparationId, cancelled = false) {
    const res = this.alchemyEconomy.craftPreparation(
      `craft_${this.nextAlchemyCraftSeq++}_${recipeId}`,
      recipeId,
      cancelled
    );
    if (res.status === 'crafted') {
      sound.playForge();
    } else if (res.status !== 'cancelled') {
      sound.playShieldClang();
    }
    this.showToast(res.message, 2.5);
    this.emitHud();
    return res;
  }

  public armAlchemyPreparation(recipeId: PreparationId | null) {
    if (recipeId && this.alchemyEconomy.getPreparationCount(recipeId) <= 0) {
      this.showToast(`No ${recipeId} available to arm.`, 2.0);
      return;
    }
    this.armedPreparation = recipeId;
    this.showToast(recipeId ? `Armed ${recipeId} for next compatible transmutation.` : 'Disarmed preparation.', 2.0);
    this.emitHud();
  }

  public toggleAlinaVoxelComparison(): string {
    const next = this.renderer.cycleAlinaComparisonMode();
    return this.setAlinaComparisonMode(next);
  }

  public toggleGroundingDebug(): boolean {
    const next = this.renderer.toggleGroundingDebug();
    this.recentToast = next
      ? 'Grounding Debug ON · Cyan=Sim · Green=Floor · Magenta=Origin · Yellow=Soles [F7]'
      : 'Grounding Debug OFF [F7]';
    this.recentToastTimer = 2.4;
    this.emitHud();
    return next;
  }

  public startBenchmark(scenario?: string) {
    this.renderer.startBenchmarkRecording(scenario);
    this.emitHud();
  }

  public stopBenchmark() {
    const res = this.benchmarkRecorder.stop();
    if (res) {
      this.recentToast = `Saved "${res.scenario}": ${res.avgFps} avg FPS · 1% low ${res.low1Fps} · med ${res.medianMs}ms`;
      this.recentToastTimer = 3.2;
    }
    this.emitHud();
  }

  public exportBenchmark(format: 'json' | 'csv') {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    if (format === 'json') {
      triggerTextDownload(
        `ruin-runners-benchmark-${stamp}.json`,
        this.benchmarkRecorder.exportJson(),
        'application/json'
      );
    } else {
      triggerTextDownload(
        `ruin-runners-benchmark-${stamp}.csv`,
        this.benchmarkRecorder.exportCsv(),
        'text/csv'
      );
    }
    this.recentToast = `Exported ${this.benchmarkRecorder.getResults().length} scenario(s) as ${format.toUpperCase()}`;
    this.recentToastTimer = 2.4;
    this.emitHud();
  }

  public toggleInspectCamera(): boolean {
    const next = this.renderer.toggleInspectCamera();
    if (!next) this.studioActive = false;
    this.recentToast = next
      ? 'Character Inspection Studio OPEN [F8] · Distance, Rotation, Lighting & Anim Preview'
      : 'Character Inspection Studio CLOSED · Standard HD-2D Camera [F8]';
    this.recentToastTimer = 2.4;
    this.emitHud();
    return next;
  }

  public updateInspectStudio(patch: {
    active?: boolean;
    distance?: number;
    rotationDeg?: number;
    autoRotate?: boolean;
    lighting?: 'gameplay' | 'neutral';
    slowCombat?: boolean; previewAnim?: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge';
  }) {
    if (patch.active === false || patch.previewAnim === 'live') this.studioActive = false;
    this.renderer.updateInspectStudio(patch);
    this.emitHud();
  }

  // ==================== THREE.JS HD-2D DIORAMA RENDER ====================
  private render() {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    let aimOverlay = null;
    if (this.player.hero === 'sareth' || this.player.hero === 'vespera') {
      const aim = this.getRangedAim();
      aimOverlay = {
        originX: aim.originX,
        originY: aim.originY,
        originZ: aim.originZ,
        targetX: aim.targetX,
        targetY: aim.targetY,
        targetZ: aim.targetZ,
        color: this.player.hero === 'sareth' ? '#4ade80' : '#fb923c',
      };
    }

    let bellShockwave: Hd2dBellShockwave | null = null;
    if (this.activeBellWave) {
      bellShockwave = {
        x: this.activeBellWave.x,
        y: this.activeBellWave.y,
        z: this.activeBellWave.z,
        color: this.activeBellWave.color,
        glowColor: this.activeBellWave.glowColor,
        bellId: this.activeBellWave.bellId,
        progress: Math.min(1, this.activeBellWave.timer / this.activeBellWave.duration),
      };
    }

    const ultFlash = this.ultFlash
      ? {
          color: this.ultFlash.color,
          alpha: Math.max(0, 1 - this.ultFlash.timer / this.ultFlash.duration) * 0.28,
        }
      : null;

    const perfectDodgeFlash = this.perfectDodgeFlash
      ? {
          alpha:
            Math.max(0, 1 - this.perfectDodgeFlash.timer / this.perfectDodgeFlash.duration) * 0.42,
        }
      : null;

    const auraColor =
      this.bellAegisTimer > 0
        ? '#fbbf24'
        : this.bellCritBuffTimer > 0
          ? '#38bdf8'
          : this.heroStats[this.player.hero].weaponAuraColor;

    this.renderer.renderFrame({
      cameraX: this.cameraX,
      shakeX,
      shakeY,
      worldTime: this.worldTime + this.studioTime,
      player: this.studioActive ? { ...this.player, invulnTimer: 0 } : this.player,
      heroAuraColor: auraColor,
      enemies: this.enemies,
      props: this.props,
      projectiles: this.projectiles,
      orbs: this.orbs,
      groundLoot: this.groundLoot,
      particles: this.particles,
      slashArcs: this.slashArcs,
      aoeZones: this.aoeZones,
      ultimateStrikes: this.ultimateStrikes,
      ultFlash,
      perfectDodgeFlash,
      floatingNumbers: this.floatingNumbers,
      afterimages: this.afterimages,
      aimOverlay,
      bellShockwave,
      cameraZoomPunch: this.camPunch,
      cameraFocusX: this.camPunchFocusX,
      cameraFocusZ: this.camPunchFocusZ,
      envState: this.envState,
      heroEquipment: resolveEquipmentVisualFromSave(this.save, this.player.hero, auraColor),
      simulationFrozen: this.paused || this.tacticalPaused || this.combatSim.isPaused(),
      counterReady: this.counterReadyTimer > 0,
    });
  }
}
