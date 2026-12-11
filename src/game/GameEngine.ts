import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  HERO_ORDER,
  HERO_PROFILES,
  RARITY_COLORS,
  generateEquipmentLoot,
} from './data';
import {
  CAMERA_VIEW_W,
  Hd2dSceneRenderer,
  type Hd2dBellShockwave,
} from './Hd2dSceneRenderer';
import { computeHeroStats, xpForNextLevel } from './save';
import { sound } from './sound';
import type {
  Afterimage,
  ArtificialBellId,
  ComputedHeroStats,
  EnemyEntity,
  EnemyKind,
  EquipmentItem,
  FloatingNumber,
  GroundLootDrop,
  HeroId,
  HudSnapshot,
  MaterialId,
  Particle,
  PlatformRect,
  PlayerEntity,
  ProjectileEntity,
  SalvageOrb,
  SaveData,
  SlashArc,
  StageConfig,
  StageRank,
  StageRunSummary,
  WorldProp,
} from './types';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const GROUND_Y = 584; // Center of the 2.5D walkable stone courtyard
const GRAVITY = 1950;

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLiveXpGained: (xpAmount: number) => { leveledUp: boolean; newLevel: number };
  onLootCollected: (item: EquipmentItem) => void;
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

  private keys = new Set<string>();
  private jumpBuffer = 0;
  private attackBuffer = 0;

  // Mouse aiming state (world-space sim coordinates raycast onto the 3D z=0 plane)
  private mouseWorldX = 480;
  private mouseWorldY = GROUND_Y - 72;
  private mouseAimActive = false;

  private heroStats: Record<HeroId, ComputedHeroStats>;
  private heroHp: Record<HeroId, number>;
  private heroMp: Record<HeroId, number>;
  private rations: number;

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

  private nextEntityId = 1;
  private linkCooldown = 0;
  private linkCooldownMax = 2.6;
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
    callbacks: EngineCallbacks
  ) {
    this.mountEl = mountEl;
    this.stage = stage;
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
    this.linkCooldownMax = Math.max(0.85, 2.6 * (1 - swiftRank * 0.18));

    this.player = {
      x: 240,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      hero: 'alina',
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboWindow: 0,
      invulnTimer: 0.4,
      dashCooldown: 0,
      hitIdsThisSwing: new Set(),
      animTime: 0,
    };
    this.cameraX = 0;

    this.buildStageLayout();
    this.renderer = new Hd2dSceneRenderer(
      this.mountEl,
      this.stage,
      this.worldLength,
      this.platforms
    );
    this.showBanner(`${stage.chapterLabel} · ${stage.name}`, 2.6);
    this.bindEvents();
    this.emitHud();
  }

  public syncSave(nextSave: SaveData) {
    this.save = nextSave;
    this.artificialBells = { ...nextSave.artificialBells };
    this.equippedBell = nextSave.equippedBell;

    const swiftRank = nextSave.skills.swiftRelief || 0;
    this.linkCooldownMax = Math.max(0.85, 2.6 * (1 - swiftRank * 0.18));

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

  public start() {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.paused && !this.ended) {
        this.update(dt);
      }
      this.render();
      this.frameHandle = this.renderer.scheduleNextFrame(tick);
    };
    this.frameHandle = this.renderer.scheduleNextFrame(tick);
  }

  public destroy() {
    this.frameHandle?.cancel();
    this.frameHandle = null;
    this.unbindEvents();
    this.renderer.dispose();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.keys.clear();
    }
  }

  public triggerAction(
    action: 'attack' | 'skill' | 'dash' | 'link' | 'jump' | 'heal' | 'bell' | 'cycleBell'
  ) {
    if (this.paused || this.ended) return;
    if (action === 'attack') this.attackBuffer = 0.16;
    else if (action === 'skill') this.trySkill();
    else if (action === 'dash') this.tryDash();
    else if (action === 'link') this.tryCycleLinkSwap();
    else if (action === 'jump') this.jumpBuffer = 0.14;
    else if (action === 'heal') this.tryUseRation();
    else if (action === 'bell') this.tryRingArtificialBell();
    else if (action === 'cycleBell') this.cycleEquippedBell();
  }

  public swapToHero(targetHero: HeroId) {
    if (this.paused || this.ended) return;
    this.tryLinkSwap(targetHero);
  }

  public selectBell(bellId: ArtificialBellId) {
    this.equippedBell = bellId;
    this.callbacks.onBellEquippedChange(bellId);
    this.showToast(`Equipped ${ARTIFICIAL_BELLS[bellId].name}`, 1.4);
    this.emitHud();
  }

  // ==================== INPUT & 3D RAYCAST MOUSE AIMING ====================
  private handleMouseMove = (e: MouseEvent) => {
    const hit = this.renderer.screenToSim(e.clientX, e.clientY);
    if (!hit) return;
    this.mouseWorldX = hit.x;
    this.mouseWorldY = hit.y;
    this.mouseAimActive = true;
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.paused || this.ended) return;
    this.handleMouseMove(e);
    if (e.button === 0) {
      if (
        this.mouseAimActive &&
        (this.player.hero === 'alina' || this.player.hero === 'garren') &&
        Math.abs(this.mouseWorldX - this.player.x) > 18
      ) {
        this.player.facing = this.mouseWorldX >= this.player.x ? 1 : -1;
      }
      this.attackBuffer = 0.16;
    } else if (e.button === 1) {
      e.preventDefault();
      this.tryRingArtificialBell();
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

    if (this.paused || this.ended) return;

    if (!this.keys.has(code)) {
      if (code === 'Space') {
        this.jumpBuffer = 0.14;
      }
      if (code === 'KeyW' && !this.keys.has('KeyJ') && !this.keys.has('KeyZ')) {
        this.jumpBuffer = 0.14;
      }
      if (code === 'ArrowUp' && this.player.hero !== 'sareth' && this.player.hero !== 'vespera') {
        this.jumpBuffer = 0.14;
      }
      if (code === 'KeyJ' || code === 'KeyZ') {
        this.attackBuffer = 0.16;
      }
      if (code === 'KeyK' || code === 'KeyX') this.trySkill();
      if (code === 'KeyR') this.tryRingArtificialBell();
      if (code === 'KeyB') this.cycleEquippedBell();
      if (code === 'KeyL' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC') {
        this.tryDash();
      }
      if (code === 'KeyQ') this.tryCycleLinkSwap();
      if (code === 'Digit1') this.tryLinkSwap('alina');
      if (code === 'Digit2') this.tryLinkSwap('sareth');
      if (code === 'Digit3') this.tryLinkSwap('garren');
      if (code === 'Digit4') this.tryLinkSwap('vespera');
      if (code === 'KeyE' || code === 'KeyH') this.tryUseRation();
      if (code === 'KeyF' || code === 'Enter') {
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

  private getRangedAim(): {
    originX: number;
    originY: number;
    targetX: number;
    targetY: number;
    angle: number;
    aimFacing: 1 | -1;
  } {
    const p = this.player;
    const originX = p.x + p.facing * 24;
    const originY = p.y - 56;

    const aimUp = this.keys.has('ArrowUp');
    const aimDown = this.keys.has('ArrowDown') || this.keys.has('KeyS');

    if (aimUp || aimDown) {
      const pitch = aimUp ? -0.52 : 0.48;
      const angle = p.facing === 1 ? pitch : Math.PI - pitch;
      return {
        originX,
        originY,
        targetX: originX + Math.cos(angle) * 260,
        targetY: originY + Math.sin(angle) * 260,
        angle,
        aimFacing: p.facing,
      };
    }

    if (this.mouseAimActive) {
      const worldMouseX = this.mouseWorldX;
      const worldMouseY = this.mouseWorldY;
      const dx = worldMouseX - p.x;
      const aimFacing: 1 | -1 = dx >= 0 ? 1 : -1;
      const ox = p.x + aimFacing * 24;
      const angle = Math.atan2(worldMouseY - originY, worldMouseX - ox);
      return {
        originX: ox,
        originY,
        targetX: worldMouseX,
        targetY: worldMouseY,
        angle,
        aimFacing,
      };
    }

    let bestEnemy: EnemyEntity | null = null;
    let bestDist = 580;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - p.x;
      if (dx * p.facing < -20) continue;
      const d = Math.hypot(dx, e.y - 46 - originY);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = e;
      }
    }

    if (bestEnemy) {
      const tx = bestEnemy.x;
      const ty = bestEnemy.y - 46;
      const angle = Math.atan2(ty - originY, tx - originX);
      return {
        originX,
        originY,
        targetX: tx,
        targetY: ty,
        angle,
        aimFacing: p.facing,
      };
    }

    const angle = p.facing === 1 ? 0 : Math.PI;
    return {
      originX,
      originY,
      targetX: originX + p.facing * 260,
      targetY: originY,
      angle,
      aimFacing: p.facing,
    };
  }

  // ==================== EXPANDED MULTI-WAVE RUIN & SKIRMISH BUILDER ====================
  private buildStageLayout() {
    const len = this.worldLength;
    const lvl = this.stage.recommendedLevel;
    const theme = this.stage.theme;

    // 6 elevated 2.5D stone balconies for sniper perches, aerial platforming, and hidden caches
    this.platforms = [
      { x: 450, y: 452, w: 230 },
      { x: 850, y: 414, w: 230 },
      { x: Math.round(len * 0.34), y: 448, w: 245 },
      { x: Math.round(len * 0.49), y: 408, w: 235 },
      { x: Math.round(len * 0.64), y: 446, w: 240 },
      { x: Math.round(len * 0.78), y: 418, w: 220 },
    ];

    // 4 Combat Encounter Zones (including multi-wave reinforcements!)
    const z0 = Math.round(len * 0.19);
    const z1 = Math.round(len * 0.41);
    const z2 = Math.round(len * 0.63);
    const z3 = Math.round(len - CAMERA_VIEW_W * 0.85);

    this.zones = [
      {
        triggerX: z0,
        banner: 'OUTER RUIN VANGUARD',
        triggered: false,
        cleared: false,
      },
      {
        triggerX: z1,
        banner: 'COURTYARD AMBUSH',
        triggered: false,
        hasWave2: true,
        wave2Spawned: false,
        cleared: false,
      },
      {
        triggerX: z2,
        banner: 'SANCTUM ELITE GUARD',
        triggered: false,
        hasWave2: Boolean(this.stage.isContract || lvl >= 2),
        wave2Spawned: false,
        cleared: false,
      },
      {
        triggerX: z3,
        banner: `${this.stage.bossName.toUpperCase()}`,
        triggered: false,
        cleared: false,
        isBossZone: true,
      },
    ];

    const propSpecs: Array<{ kind: WorldProp['kind']; x: number; y: number; label?: string }> = [
      { kind: 'crate', x: 370, y: GROUND_Y },
      { kind: 'chest', x: 565, y: 452 },
      { kind: 'ore', x: 760, y: GROUND_Y },
      { kind: 'herb', x: 965, y: 414 },
      { kind: 'crate', x: Math.round(len * 0.31), y: GROUND_Y },
      { kind: 'chest', x: Math.round(len * 0.37), y: 448 },
      { kind: 'campfire', x: Math.round(len * 0.46), y: GROUND_Y },
      { kind: 'bellCache', x: Math.round(len * 0.52), y: 408 },
      {
        kind: this.stage.isContract ? 'chest' : 'relic',
        x: Math.round(len * 0.67),
        y: 446,
        label: this.stage.relicName,
      },
      { kind: 'ore', x: Math.round(len * 0.72), y: GROUND_Y },
      { kind: 'chest', x: Math.round(len * 0.81), y: 418 },
      { kind: 'crate', x: Math.round(len * 0.84), y: GROUND_Y },
    ];

    this.totalChests = 0;
    for (const p of propSpecs) {
      if (p.kind === 'chest') this.totalChests += 1;
      this.props.push({
        id: this.nextEntityId++,
        kind: p.kind,
        x: p.x,
        y: p.y,
        hp: p.kind === 'ore' || p.kind === 'bellCache' ? 3 : 2,
        maxHp: p.kind === 'ore' || p.kind === 'bellCache' ? 3 : 2,
        opened: false,
        glowPhase: Math.random() * 6,
        hitFlash: 0,
        label: p.label,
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

    const pool = this.stage.enemyPool && this.stage.enemyPool.length >= 3 ? this.stage.enemyPool : defaultPool;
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
    const spawnAt = (
      kind: EnemyKind,
      x: number,
      zoneIdx: number,
      opts?: { onLedgeY?: number; isElite?: boolean }
    ) => {
      const isFlyer = kind === 'wisp' || kind === 'wraith';
      const y = isFlyer ? 415 : opts?.onLedgeY ?? GROUND_Y;
      this.spawnEnemy(kind, x, y, lvl, zoneIdx, false, Boolean(opts?.isElite));
    };

    // Roaming opening scouts
    spawnAt(pick(0), 620, -1);
    spawnAt(pick(1), 890, -1, { onLedgeY: 414 });

    // Zone 0: Outer Vanguard (3-4 foes)
    spawnAt(pick(0), z0 + 230, 0);
    spawnAt(pick(2), z0 + 390, 0);
    spawnAt(pick(3), z0 + 530, 0);
    if (this.stage.isContract) {
      spawnAt(pick(1), z0 + 650, 0);
    }

    // Zone 1: Courtyard Ambush (4 foes + Wave II reinforcements)
    spawnAt(pick(1), z1 + 210, 1);
    spawnAt(pick(2), z1 + 370, 1);
    spawnAt(pick(3), z1 + 520, 1);
    spawnAt(pick(0), z1 + 660, 1);

    // Zone 2: Inner Sanctum Elite Guard (Elite champion + 3 escorts + Wave II)
    spawnAt(pick(2), z2 + 220, 2);
    spawnAt(pick(0), z2 + 390, 2, { isElite: true });
    spawnAt(pick(3), z2 + 540, 2);
    spawnAt(pick(1), z2 + 690, 2);

    // Zone 3: Boss Arena
    this.spawnEnemy(bossKind, len - 255, GROUND_Y, lvl, 3, true, false);
    spawnAt(pick(3), len - 470, 3);
    if (lvl >= 3 || this.stage.isContract) {
      spawnAt(pick(2), len - 610, 3);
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

    const offsets = [-320, 310, 430];
    offsets.forEach((off, idx) => {
      const kind = pool[(zoneIdx + idx + 1) % pool.length];
      const sx = Math.max(120, Math.min(this.worldLength - 320, base + off));
      const sy = kind === 'wisp' || kind === 'wraith' ? 405 : GROUND_Y;
      this.spawnEnemy(kind, sx, sy, lvl, zoneIdx, false, idx === 2 && zoneIdx === 2);
      this.spawnParticles(sx, sy - 36, '#f97316', 14, 'ember');
    });
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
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
      baseHp = 265 + stageLvl * 52;
      baseAtk = 19 + stageLvl * 2.2;
      xpValue = 160 + stageLvl * 38;
      goldValue = 95 + stageLvl * 26;
      w = 110;
      h = 136;
      name = this.stage.bossName;
    }

    if (isElite && !isBoss) {
      name = `Veteran ${name}`;
      xpValue = Math.round(xpValue * 1.65);
      goldValue = Math.round(goldValue * 1.7);
    }

    const maxHp = Math.round(baseHp * (isBoss ? 1 : scale));
    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      name,
      isBoss,
      isElite,
      shielded,
      x,
      y,
      vx: 0,
      vy: 0,
      w,
      h,
      facing: -1,
      hp: maxHp,
      maxHp,
      atk: Math.round(baseAtk * (isBoss ? 1 : (1 + (stageLvl - 1) * 0.22) * (isElite ? 1.2 : 1))),
      xpValue: Math.round(xpValue * (isBoss ? 1 : 1 + (stageLvl - 1) * 0.22)),
      goldValue: Math.round(goldValue * (isBoss ? 1 : 1 + (stageLvl - 1) * 0.18)),
      echoCount: isBoss ? 9 : isElite ? 5 : 3,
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
    });
  }

  // ==================== ARTIFICIAL BELLS (SINGLE-USE SHATTER ON TOLL!) ====================
  private cycleEquippedBell() {
    const curIdx = ARTIFICIAL_BELL_ORDER.indexOf(this.equippedBell);
    // Prefer cycling among bells the player actually carries; otherwise cycle all 5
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

    // 1. Permanently consume & shatter this single-use Artificial Bell!
    this.artificialBells[bellId] = Math.max(0, (this.artificialBells[bellId] || 0) - 1);
    this.bellsUsedThisRun[bellId] = (this.bellsUsedThisRun[bellId] || 0) + 1;

    let nextEquipped = this.equippedBell;
    if (this.artificialBells[nextEquipped] <= 0) {
      const nextAvail = ARTIFICIAL_BELL_ORDER.find((id) => (this.artificialBells[id] || 0) > 0);
      if (nextAvail) nextEquipped = nextAvail;
      this.equippedBell = nextEquipped;
    }

    this.callbacks.onBellConsumed(bellId, { ...this.artificialBells }, nextEquipped);

    // 2. Hero animation, hitstop, camera tremor & resonant toll + shatter audio!
    p.action = 'bellCast';
    p.actionTimer = 0;
    p.actionDuration = 0.42;
    p.invulnTimer = Math.max(p.invulnTimer, 0.55);
    this.bellCooldown = this.bellCooldownMax;
    this.hitstop = 0.06;
    this.addShake(13, 0.28);
    sound.playBellTollAndShatter();

    // 3. 3D + 2D Harmonic Shockwave & 28 Flying Fractured Bronze Shards!
    this.activeBellWave = {
      x: p.x,
      y: p.y,
      color: def.accentColor,
      glowColor: def.glowColor,
      bellId,
      timer: 0,
      duration: 0.78,
    };

    this.particles.push({
      x: p.x,
      y: p.y - 54,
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
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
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

    // 4. Execute Plot-Accurate Artificial Bell Harmonic Effect!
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
      this.spawnFloatingNumber(p.x, p.y - 108, 'PARTY RESTORED!', '#2dd4bf', true);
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

    this.spawnFloatingNumber(p.x, p.y - 122, `${def.name} Shattered!`, def.glowColor, true);
    this.showToast(
      `${def.name} broke into shards! (${this.artificialBells[bellId]} left)`,
      2.4
    );
    this.emitHud();
  }

  // ==================== MAIN UPDATE LOOP ====================
  private update(dt: number) {
    this.worldTime += dt;

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.updateShake(dt);
      return;
    }

    this.updateShake(dt);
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
    if (this.bellCooldown > 0) this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    if (this.bellCritBuffTimer > 0) this.bellCritBuffTimer = Math.max(0, this.bellCritBuffTimer - dt);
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

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.linkChain = 0;
      }
    }

    const salvageRank = this.save.skills.salvageSense || 0;
    for (const h of HERO_ORDER) {
      const stats = this.heroStats[h];
      const mpRegen = (h === this.player.hero ? 4.8 : 6.6) * (1 + salvageRank * 0.15);
      this.heroMp[h] = Math.min(stats.maxMp, this.heroMp[h] + mpRegen * dt);
      if (h !== this.player.hero && this.heroHp[h] > 0) {
        this.heroHp[h] = Math.min(stats.maxHp, this.heroHp[h] + 2.8 * dt);
      }
    }

    this.updatePlayer(dt);
    this.updateZones();
    this.updateEnemies(dt);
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

  // ==================== PLAYER MOVEMENT, LAUNCHERS, PLUNGES & LINK COMBAT ====================
  private updatePlayer(dt: number) {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.attackBuffer > 0) this.attackBuffer = Math.max(0, this.attackBuffer - dt);

    const moveLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const moveRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const moveDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    const speedPx = stats.moveSpeed * 1.12;

    const inBusyAction =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'launcher' ||
      p.action === 'airAttack' ||
      p.action === 'plunge' ||
      p.action === 'skill' ||
      p.action === 'bellCast' ||
      p.action === 'dash' ||
      p.action === 'hurt' ||
      p.action === 'linkEntry';

    if (inBusyAction) {
      p.actionTimer += dt;
      if (p.action === 'dash') {
        p.vx = p.facing * 740;
        p.vy = 0;
        if (Math.floor(p.actionTimer * 42) % 2 === 0) {
          this.afterimages.push({
            x: p.x,
            y: p.y,
            facing: p.facing,
            hero: p.hero,
            action: p.action,
            alpha: 0.72,
            tint: stats.weaponAuraColor,
          });
        }
      } else if (p.action === 'plunge') {
        p.vx = p.facing * 180;
        p.vy = Math.max(p.vy, 980);
      } else if (p.action === 'skill') {
        if (p.hero === 'alina' || p.hero === 'garren') {
          p.vx = p.facing * (p.actionTimer < 0.2 ? 540 : 85);
        } else if (p.hero === 'sareth' && p.actionTimer < 0.14) {
          p.vx = -p.facing * 320;
        } else {
          p.vx *= 0.85;
        }
      } else if (p.action === 'bellCast') {
        p.vx *= 0.75;
      } else if (p.action === 'hurt') {
        p.vx *= 0.9;
      } else {
        p.vx *= 0.82;
      }

      if (
        (p.action === 'attack1' ||
          p.action === 'attack2' ||
          p.action === 'attack3' ||
          p.action === 'launcher' ||
          p.action === 'airAttack' ||
          p.action === 'plunge' ||
          p.action === 'linkEntry') &&
        p.actionTimer >= 0.04 &&
        p.actionTimer <= p.actionDuration * 0.8
      ) {
        const heavyBreak =
          p.action === 'attack3' ||
          p.action === 'launcher' ||
          p.action === 'plunge' ||
          p.action === 'linkEntry';
        this.checkPlayerMeleeHit(1.0, heavyBreak, p.action === 'launcher');
      }
      if (
        p.action === 'skill' &&
        (p.hero === 'alina' || p.hero === 'garren') &&
        p.actionTimer >= 0.05 &&
        p.actionTimer <= 0.3
      ) {
        this.checkPlayerMeleeHit(1.6, true, false);
      }

      // Allow snappy combo-chaining right near the end of an attack swing
      if (
        (p.action === 'attack1' || p.action === 'attack2' || p.action === 'attack3') &&
        p.actionTimer >= p.actionDuration * 0.72 &&
        this.attackBuffer > 0
      ) {
        this.attackBuffer = 0;
        this.startAttack();
      } else if (p.actionTimer >= p.actionDuration) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
      }
    } else {
      if (moveDir !== 0) {
        p.facing = moveDir > 0 ? 1 : -1;
        p.vx = moveDir * speedPx;
        if (p.grounded) p.action = 'run';
      } else {
        p.vx *= 0.72;
        if (Math.abs(p.vx) < 8) p.vx = 0;
        if (p.grounded) p.action = 'idle';
      }

      if (this.jumpBuffer > 0 && p.grounded) {
        p.vy = -835;
        p.grounded = false;
        p.action = 'jump';
        this.jumpBuffer = 0;
        sound.playJump();
        this.spawnParticles(p.x, p.y, '#c8bba8', 8, 'dust');
      }

      if (this.attackBuffer > 0) {
        this.attackBuffer = 0;
        this.startAttack();
      }
    }

    const wasPlunging = p.action === 'plunge' && !p.grounded;
    const prevY = p.y;
    if (p.action !== 'dash') {
      p.vy += GRAVITY * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.grounded = false;
    const dropThrough =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown')) && this.keys.has('Space');
    if (p.vy >= 0 && !dropThrough) {
      for (const plat of this.platforms) {
        if (
          p.x >= plat.x - 10 &&
          p.x <= plat.x + plat.w + 10 &&
          prevY <= plat.y + 12 &&
          p.y >= plat.y
        ) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          break;
        }
      }
    }

    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      p.vy = 0;
      p.grounded = true;
    }

    // Plunge impact shockwave on touchdown!
    if (wasPlunging && p.grounded) {
      p.action = 'idle';
      p.actionTimer = 0;
      this.addShake(9, 0.16);
      sound.playHit(true);
      const col = HERO_PROFILES[p.hero].accentColor;
      this.particles.push({
        x: p.x,
        y: p.y - 12,
        vx: 0,
        vy: 0,
        size: 86,
        color: col,
        alpha: 0.9,
        life: 0.25,
        maxLife: 0.25,
        gravity: 0,
        kind: 'ring',
      });
      this.spawnParticles(p.x, p.y - 8, col, 16, 'spark');
      const footRank = this.save.skills.footwork || 0;
      const plungeDmg = stats.atk * (1.45 + footRank * 0.12) * this.getActiveAtkMultiplier();
      for (const e of this.enemies) {
        if (e.state !== 'dead' && Math.abs(e.x - p.x) <= 135 && Math.abs(e.y - p.y) <= 84) {
          this.damageEnemy(e, plungeDmg, e.x >= p.x ? 1 : -1, p.hero === 'vespera', true);
        }
      }
    }

    if (!p.grounded && !inBusyAction) {
      p.action = p.vy < 0 ? 'jump' : 'fall';
    }

    p.x = Math.max(48, Math.min(this.worldLength - 48, p.x));
  }

  private getActiveAtkMultiplier(): number {
    return this.bellAegisTimer > 0 ? 1.35 : 1.0;
  }

  private startAttack() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const atkBuff = this.getActiveAtkMultiplier();
    p.hitIdsThisSwing.clear();

    let aimInfo: ReturnType<GameEngine['getRangedAim']> | null = null;
    if (p.hero === 'sareth' || p.hero === 'vespera') {
      aimInfo = this.getRangedAim();
      p.facing = aimInfo.aimFacing;
    }

    const holdingDown = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const holdingUp =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp')) &&
      p.hero !== 'sareth' &&
      p.hero !== 'vespera';

    let style: SlashArc['style'] = 'crescent';

    if (!p.grounded) {
      if (holdingDown) {
        p.action = 'plunge';
        p.actionTimer = 0;
        p.actionDuration = 0.45;
        p.vy = 980;
        style = 'plunge';
      } else {
        p.action = 'airAttack';
        p.actionTimer = 0;
        p.actionDuration = 0.22;
        p.vy = Math.min(p.vy, -210);
      }
    } else if (holdingUp || (p.comboWindow > 0 && p.comboStep === 3)) {
      // Upward Sky-Splitting Launcher!
      p.comboStep = 0;
      p.action = 'launcher';
      p.actionTimer = 0;
      p.actionDuration = 0.28;
      p.comboWindow = 0.4;
      p.vy = -520;
      p.grounded = false;
      p.vx = p.facing * 140;
      style = 'launcher';
    } else {
      if (p.comboWindow > 0 && p.comboStep === 1) {
        p.comboStep = 2;
        p.action = 'attack2';
        p.actionDuration = p.hero === 'garren' ? 0.26 : 0.2;
      } else if (p.comboWindow > 0 && p.comboStep === 2) {
        p.comboStep = 3;
        p.action = 'attack3';
        p.actionDuration = p.hero === 'garren' ? 0.32 : 0.25;
        style = 'heavy';
      } else {
        p.comboStep = 1;
        p.action = 'attack1';
        p.actionDuration = p.hero === 'garren' ? 0.25 : 0.19;
      }
      p.actionTimer = 0;
      p.comboWindow = 0.54;
      p.vx = p.facing * (p.hero === 'sareth' ? 50 : p.comboStep === 3 ? 235 : 175);
    }

    sound.playSlash(p.comboStep === 3 || p.action === 'launcher' || p.action === 'plunge');

    if (p.hero === 'sareth' && aimInfo) {
      const mult = (p.comboStep === 3 ? 1.42 : 1.06) * atkBuff;
      const arrowSpeed = 890;
      this.spawnProjectile({
        fromPlayer: true,
        x: aimInfo.originX,
        y: aimInfo.originY,
        vx: Math.cos(aimInfo.angle) * arrowSpeed,
        vy: Math.sin(aimInfo.angle) * arrowSpeed,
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
        vx: Math.cos(aimInfo.angle) * boltSpeed,
        vy: Math.sin(aimInfo.angle) * boltSpeed,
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
      this.slashArcs.push({
        x: p.x + p.facing * (p.comboStep === 3 ? 34 : 28),
        y: p.y - 52,
        radiusX: p.hero === 'garren' ? 88 : p.comboStep === 3 ? 80 : 68,
        radiusY: p.comboStep === 3 || p.action === 'launcher' ? 60 : 44,
        startAngle: p.comboStep === 2 ? -1.15 : -1.25,
        endAngle: p.comboStep === 2 ? 1.05 : 1.25,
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

  private trySkill() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const mpCost = 18;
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
    p.hitIdsThisSwing.clear();
    p.action = 'skill';
    p.actionTimer = 0;
    p.actionDuration = 0.36;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);

    const skillMult = (1 + stats.skillPowerBonus / 100) * this.getActiveAtkMultiplier();
    sound.playSkill();
    this.addShake(8, 0.15);

    if (p.hero === 'alina') {
      this.spawnParticles(p.x + p.facing * 36, p.y - 46, '#f97316', 20, 'ember');
      this.slashArcs.push({
        x: p.x + p.facing * 46,
        y: p.y - 48,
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
          vx: Math.cos(ang) * arrowSpeed,
          vy: Math.sin(ang) * arrowSpeed,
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
      this.spawnParticles(p.x + p.facing * 50, p.y - 26, '#93c5fd', 22, 'spark');
      this.slashArcs.push({
        x: p.x + p.facing * 48,
        y: p.y - 48,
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
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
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

  private tryDash() {
    const p = this.player;
    if (p.dashCooldown > 0) return;
    p.action = 'dash';
    p.actionTimer = 0;
    p.actionDuration = 0.17;
    p.dashCooldown = 0.44;
    p.invulnTimer = Math.max(p.invulnTimer, 0.25);
    sound.playDash();
    this.spawnParticles(p.x, p.y - 16, '#e5d5bc', 10, 'dust');
  }

  private tryCycleLinkSwap() {
    const idx = HERO_ORDER.indexOf(this.player.hero);
    for (let step = 1; step < HERO_ORDER.length; step++) {
      const next = HERO_ORDER[(idx + step) % HERO_ORDER.length];
      if (this.heroHp[next] > 0) {
        this.tryLinkSwap(next);
        return;
      }
    }
  }

  private tryLinkSwap(targetHero: HeroId) {
    if (targetHero === this.player.hero) return;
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
      facing: p.facing,
      hero: prevHero,
      action: p.action,
      alpha: 0.88,
      tint: HERO_PROFILES[prevHero].accentColor,
    });

    p.hero = targetHero;
    p.action = 'linkEntry';
    p.actionTimer = 0;
    p.actionDuration = 0.25;
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);
    p.hitIdsThisSwing.clear();
    p.vx = p.facing * 240;

    this.linkCooldown = this.linkCooldownMax;
    this.linkChain += 1;

    const swiftRank = this.save.skills.swiftRelief || 0;
    if (swiftRank > 0) {
      const stats = this.heroStats[targetHero];
      this.heroMp[targetHero] = Math.min(stats.maxMp, this.heroMp[targetHero] + swiftRank * 10);
    }

    sound.playLinkSwap();
    this.addShake(isLinkArtsChain ? 9 : 6, 0.14);
    const col = HERO_PROFILES[targetHero].accentColor;

    // Eiyuden-style twin X-Slash weapon trail on Link-Arts swap!
    this.slashArcs.push({
      x: p.x + p.facing * 32,
      y: p.y - 50,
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
    this.spawnParticles(p.x, p.y - 44, col, 16, 'spark');

    if (isLinkArtsChain) {
      this.spawnFloatingNumber(p.x, p.y - 104, `LINK ARTS ×${this.linkChain}!`, col, true);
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
    this.spawnFloatingNumber(this.player.x, this.player.y - 96, `+${heal} HP`, '#4ade80', true);
    this.spawnParticles(this.player.x, this.player.y - 46, '#4ade80', 14, 'spark');
    this.emitHud();
  }

  private tryInteract() {
    const p = this.player;
    for (const prop of this.props) {
      if (Math.abs(prop.x - p.x) > 96 || Math.abs(prop.y - p.y) > 90) continue;
      if (prop.kind === 'portal' || prop.kind === 'caveMouth') {
        this.finishStage(true);
        return;
      }
      if (
        !prop.opened &&
        (prop.kind === 'chest' ||
          prop.kind === 'relic' ||
          prop.kind === 'herb' ||
          prop.kind === 'bellCache')
      ) {
        this.openProp(prop);
        return;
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
        this.spawnParticles(prop.x, prop.y - 26, '#fbbf24', 18, 'ember');
        return;
      }
    }
  }

  private checkPlayerMeleeHit(extraMult = 1.0, breaksShield = false, launches = false) {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const reach =
      p.hero === 'garren' ? 124 : p.action === 'skill' || p.action === 'linkEntry' ? 132 : 102;
    const hitX = p.x + p.facing * (reach * 0.52);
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
      if (Math.abs(e.x - hitX) <= reach * 0.62 + e.w * 0.45 && Math.abs(e.y - 44 - hitY) <= 78) {
        p.hitIdsThisSwing.add(e.id);
        const raw = stats.atk * extraMult * comboMult * aerialMult * this.getActiveAtkMultiplier();
        this.damageEnemy(
          e,
          raw,
          p.facing,
          p.action === 'skill' && p.hero === 'alina',
          breaksShield
        );
        if (launches && !e.isBoss && e.hp > 0 && !e.shielded) {
          e.vy = -610;
          e.grounded = false;
        }
      }
    }

    for (const prop of this.props) {
      if (prop.opened || p.hitIdsThisSwing.has(prop.id + 10000)) continue;
      if (
        prop.kind === 'crate' ||
        prop.kind === 'ore' ||
        prop.kind === 'chest' ||
        prop.kind === 'herb' ||
        prop.kind === 'bellCache'
      ) {
        if (Math.abs(prop.x - hitX) <= reach * 0.68 && Math.abs(prop.y - 24 - hitY) <= 78) {
          p.hitIdsThisSwing.add(prop.id + 10000);
          prop.hp -= 1;
          prop.hitFlash = 0.14;
          sound.playHit(false);
          this.spawnParticles(prop.x, prop.y - 22, '#d9a441', 9, 'spark');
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
    breaksShield = false
  ) {
    // Tower-Shield Guard Mechanic on Ironback Bulwarks!
    if (e.shielded) {
      const frontalHit = dir !== e.facing;
      if (breaksShield) {
        e.shielded = false;
        sound.playShieldBreak();
        this.addShake(8, 0.14);
        this.spawnFloatingNumber(e.x, e.y - e.h - 24, 'GUARD SHATTERED!', '#93c5fd', true);
        this.spawnParticles(e.x, e.y - 44, '#93c5fd', 18, 'shard');
      } else if (frontalHit) {
        sound.playShieldClang();
        e.hitFlash = 0.08;
        e.vx = dir * 90;
        const chip = Math.max(1, Math.round(baseDmg * 0.16));
        e.hp = Math.max(1, e.hp - chip);
        this.spawnParticles(e.x + e.facing * 18, e.y - 44, '#93c5fd', 7, 'spark');
        this.spawnFloatingNumber(e.x, e.y - e.h - 10, `${chip} GUARD`, '#94a3b8', false);
        return;
      }
    }

    const stats = this.heroStats[this.player.hero];
    const effectiveCrit = stats.critChance + (this.bellCritBuffTimer > 0 ? 25 : 0);
    const isCrit = Math.random() * 100 < effectiveCrit;
    const variance = 0.9 + Math.random() * 0.2;
    const dmg = Math.max(1, Math.round(baseDmg * variance * (isCrit ? 1.65 : 1)));

    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlash = 0.12;
    if (applyBurn) e.burnTimer = 3.4;

    if (!e.isBoss && e.hp > 0) {
      e.state = 'hurt';
      e.stateTimer = e.isElite ? 0.14 : 0.22;
      e.vx = dir * (e.isElite ? 160 : 240);
      if (e.grounded) {
        e.vy = -140;
        e.grounded = false;
      }
    }

    if (stats.lifesteal > 0) {
      const leech = Math.max(1, Math.round((dmg * stats.lifesteal) / 100));
      this.heroHp[this.player.hero] = Math.min(stats.maxHp, this.heroHp[this.player.hero] + leech);
    }

    this.comboCount += 1;
    this.comboTimer = 3.4;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.hitstop = isCrit ? 0.04 : 0.02;
    this.addShake(isCrit ? 8 : 4, 0.1);

    sound.playHit(isCrit);
    this.spawnParticles(e.x, e.y - 44, isCrit ? '#fbbf24' : '#f8fafc', isCrit ? 14 : 8, 'spark');
    this.spawnFloatingNumber(
      e.x + (Math.random() - 0.5) * 26,
      e.y - e.h - 12,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fbbf24' : '#faf4ea',
      isCrit
    );

    if (e.isBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.52) {
      e.phase = 2;
      this.showBanner(`${e.name} · PHASE II`, 2.0);
      this.addShake(11, 0.22);
      // Spawn Phase II boss reinforcement!
      const pool = this.stage.enemyPool || ['wisp', 'deserter'];
      const escort = pool[0];
      this.spawnEnemy(
        escort,
        Math.max(200, e.x - 280),
        escort === 'wisp' || escort === 'wraith' ? 410 : GROUND_Y,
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
    sound.playEnemyDefeat(e.isBoss);
    this.spawnParticles(
      e.x,
      e.y - 44,
      e.isBoss ? '#fbbf24' : e.isElite ? '#c084fc' : '#f97316',
      e.isBoss ? 32 : e.isElite ? 22 : 14,
      'ember'
    );

    const stats = this.heroStats[this.player.hero];
    const earnedXp = Math.round(e.xpValue * (1 + stats.xpBonus / 100));
    this.stageXp += earnedXp;
    this.stageGold += e.goldValue;

    const { leveledUp, newLevel } = this.callbacks.onLiveXpGained(earnedXp);
    this.spawnFloatingNumber(e.x, e.y - 68, `+${earnedXp} XP`, '#5eead4', false);
    if (leveledUp) {
      this.levelsGainedThisRun += 1;
      sound.playLevelUp();
      this.showBanner(`LEVEL UP! · PARTY LV.${newLevel}`, 2.6);
      this.showToast('+3 Attribute Points · Press (I) to spend!', 3.2);
      for (const h of HERO_ORDER) {
        this.heroHp[h] = this.heroStats[h].maxHp;
        this.heroMp[h] = this.heroStats[h].maxMp;
      }
      this.spawnParticles(this.player.x, this.player.y - 48, '#fbbf24', 24, 'spark');
    }

    for (let i = 0; i < e.echoCount; i++) {
      this.orbs.push({
        id: this.nextEntityId++,
        x: e.x,
        y: e.y - 36,
        vx: (Math.random() - 0.5) * 280,
        vy: -240 - Math.random() * 190,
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
      this.spawnGroundLoot(e.x, e.y - 30, item);
      if (e.isBoss) {
        const bonusItem = generateEquipmentLoot(this.stage.recommendedLevel, 'Rare');
        this.spawnGroundLoot(e.x + 40, e.y - 36, bonusItem);
      }
    }

    const matPool = this.stage.materialRewards;
    if (e.isBoss || e.isElite || Math.random() < 0.48) {
      const mat = matPool[Math.floor(Math.random() * matPool.length)];
      const qty = e.isBoss ? 3 : e.isElite ? 2 : 1;
      this.materialsFound[mat] = (this.materialsFound[mat] || 0) + qty;
    }
  }

  private spawnGroundLoot(x: number, y: number, item: EquipmentItem) {
    this.groundLoot.push({
      id: this.nextEntityId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 160,
      vy: -420 - Math.random() * 110,
      item,
      age: 0,
      collected: false,
    });
  }

  private openProp(prop: WorldProp) {
    if (prop.opened) return;
    prop.opened = true;
    sound.playChest();

    if (prop.kind === 'chest') {
      this.chestsOpened += 1;
      const gold = 30 + this.stage.recommendedLevel * 13;
      this.stageGold += gold;
      this.spawnFloatingNumber(prop.x, prop.y - 48, `+${gold} Silver`, '#fbbf24', true);
      const item = generateEquipmentLoot(
        this.stage.recommendedLevel,
        Math.random() > 0.42 ? 'Rare' : undefined
      );
      this.spawnGroundLoot(prop.x, prop.y - 26, item);
    } else if (prop.kind === 'bellCache') {
      // Salvage an intact Counterfeit Artificial Bell from a lead-lined smuggler coffer!
      const tierPool: ArtificialBellId[] =
        this.stage.recommendedLevel >= 4
          ? ['sunderToller', 'hollowChime', 'curfewBell']
          : ['stillchime', 'sunderToller', 'tideknell'];
      const foundId = tierPool[Math.floor(Math.random() * tierPool.length)];
      this.artificialBells[foundId] = (this.artificialBells[foundId] || 0) + 1;
      this.bellFoundThisRun = foundId;
      this.callbacks.onBellFoundInStage(foundId);
      const bDef = ARTIFICIAL_BELLS[foundId];
      this.spawnFloatingNumber(prop.x, prop.y - 54, `+1 ${bDef.name}`, bDef.accentColor, true);
      this.showToast(`Salvaged [${bDef.name}]! Press [R] to ring & shatter.`, 2.8);
      this.spawnParticles(prop.x, prop.y - 34, bDef.accentColor, 22, 'spark');
    } else if (prop.kind === 'relic') {
      this.relicRecovered = this.stage.relicId;
      this.stageGold += 65;
      this.showBanner(`RELIC FOUND: ${this.stage.relicName.toUpperCase()}`, 2.6);
      this.spawnParticles(prop.x, prop.y - 36, '#fbbf24', 24, 'spark');
    } else if (prop.kind === 'ore') {
      const mat = this.stage.materialRewards[0] || 'silverveinIron';
      this.materialsFound[mat] = (this.materialsFound[mat] || 0) + 2;
      this.spawnFloatingNumber(prop.x, prop.y - 42, '+2 Salvage', '#5eead4', false);
    } else if (prop.kind === 'herb') {
      this.materialsFound.saltLinen = (this.materialsFound.saltLinen || 0) + 2;
      this.rations = Math.min(this.save.maxRations, this.rations + 1);
      this.spawnFloatingNumber(prop.x, prop.y - 42, '+1 Ration', '#6ee7b7', false);
    } else if (prop.kind === 'crate') {
      const gold = 15 + this.stage.recommendedLevel * 5;
      this.stageGold += gold;
      this.spawnFloatingNumber(prop.x, prop.y - 42, `+${gold}S`, '#fbbf24', false);
    }
  }

  // ==================== ZONES & 12-ARCHETYPE ENEMY AI ====================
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
          if (z.isBossZone) {
            const exitKind = this.stage.isFinalApproach ? 'caveMouth' : 'portal';
            this.props.push({
              id: this.nextEntityId++,
              kind: exitKind,
              x: this.worldLength - 150,
              y: GROUND_Y,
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
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      const timeScale = e.slowTimer > 0 ? 0.28 : 1.0;
      const effDt = dt * timeScale;
      e.animTime += effDt;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        if (Math.floor((e.burnTimer + dt) * 2) !== Math.floor(e.burnTimer * 2)) {
          const burnDmg = Math.max(4, Math.round(this.heroStats.vespera.atk * 0.28));
          e.hp = Math.max(0, e.hp - burnDmg);
          this.spawnFloatingNumber(e.x, e.y - e.h, `${burnDmg}`, '#fb923c', false);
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
      const dist = Math.abs(dx);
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

      e.stateTimer -= effDt;

      if (e.state === 'hurt') {
        e.vx *= 0.88;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'windup') {
        e.vx *= 0.8;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.26;
          e.hasDealtHit = false;
          this.executeEnemyAttack(e);
          e.attackPattern += 1;
        }
      } else if (e.state === 'attack') {
        e.vx *= 0.9;
        const isRangedOnly =
          e.kind === 'wisp' ||
          e.kind === 'wraith' ||
          e.kind === 'crossbowman' ||
          e.kind === 'collegiumAcolyte';
        const reach = e.isBoss ? 98 : e.kind === 'fenLeech' ? 78 : 70;
        if (
          !e.hasDealtHit &&
          !isRangedOnly &&
          Math.abs(p.x - e.x) <= reach &&
          Math.abs(p.y - e.y) <= 80
        ) {
          e.hasDealtHit = true;
          this.damagePlayer(e.atk, e.facing);
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.isBoss ? (e.phase >= 2 ? 0.52 : 0.74) : 0.62;
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.85;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else {
        if (dist < 720 || e.zoneIndex >= 0) {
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

          if (isLongRanged && dist < 135 && e.grounded) {
            // Archers & Collegium mages step back slightly before firing
            e.vx = -e.facing * speed * 0.75;
            if (e.stateTimer <= -0.35) {
              e.state = 'windup';
              e.stateTimer = 0.52;
              e.vx = 0;
            }
          } else if (dist <= attackDist) {
            e.state = 'windup';
            e.stateTimer =
              e.kind === 'crossbowman' || e.kind === 'bellCultist'
                ? 0.62
                : e.isBoss
                  ? e.phase >= 2
                    ? 0.4
                    : 0.54
                  : 0.46;
            e.vx = 0;
          } else {
            e.state = 'chase';
            e.vx = e.facing * speed;
          }
        } else {
          e.vx = 0;
        }
      }

      if (e.kind === 'wisp' || e.kind === 'wraith') {
        e.x += e.vx * dt;
        const baseAlt = e.kind === 'wraith' ? 435 : 420;
        e.y = baseAlt + Math.sin(this.worldTime * 3.1 + e.id) * 38;
      } else {
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        // Allow ledge-spawned enemies (like Arbalests) to stand on stone platforms
        if (e.vy >= 0) {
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
    }
  }

  private executeEnemyAttack(e: EnemyEntity) {
    const p = this.player;

    if (e.kind === 'wisp') {
      const ang = Math.atan2(p.y - 48 - (e.y - 42), p.x - e.x);
      this.spawnProjectile({
        fromPlayer: false,
        x: e.x,
        y: e.y - 42,
        vx: Math.cos(ang) * 395,
        vy: Math.sin(ang) * 395,
        radius: 10,
        damage: e.atk,
        color: '#5eead4',
        glowColor: '#0f766e',
        life: 2.2,
        maxLife: 2.2,
        pierce: false,
        kind: 'orb',
      });
    } else if (e.kind === 'wraith') {
      const baseAng = Math.atan2(p.y - 48 - (e.y - 46), p.x - e.x);
      for (const off of [-0.14, 0.14]) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x,
          y: e.y - 46,
          vx: Math.cos(baseAng + off) * 420,
          vy: Math.sin(baseAng + off) * 420,
          radius: 10,
          damage: e.atk,
          color: '#c084fc',
          glowColor: '#581c87',
          life: 2.1,
          maxLife: 2.1,
          pierce: false,
          kind: 'orb',
        });
      }
    } else if (e.kind === 'crossbowman') {
      sound.playSwing(false);
      const ang = Math.atan2(p.y - 50 - (e.y - 46), p.x - e.x);
      this.spawnProjectile({
        fromPlayer: false,
        x: e.x + e.facing * 24,
        y: e.y - 46,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 620,
        radius: 7,
        damage: e.atk,
        color: '#fca5a5',
        glowColor: '#dc2626',
        life: 1.8,
        maxLife: 1.8,
        pierce: false,
        kind: 'bolt',
      });
    } else if (e.kind === 'collegiumAcolyte') {
      for (const pitch of [-0.18, 0.06]) {
        const ang = (e.facing === 1 ? 0 : Math.PI) + pitch * e.facing;
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + e.facing * 20,
          y: e.y - 52,
          vx: Math.cos(ang) * 430,
          vy: Math.sin(ang) * 430,
          radius: 11,
          damage: e.atk,
          color: '#fb923c',
          glowColor: '#9a3412',
          life: 2.0,
          maxLife: 2.0,
          pierce: false,
          kind: 'flame',
        });
      }
    } else if (e.kind === 'bellCultist') {
      // Rings an unstable Choir hand-chime sonic shockwave!
      sound.playSkill();
      this.particles.push({
        x: e.x + e.facing * 18,
        y: e.y - 46,
        vx: 0,
        vy: 0,
        size: 98,
        color: '#38bdf8',
        alpha: 0.9,
        life: 0.32,
        maxLife: 0.32,
        gravity: 0,
        kind: 'bellWave',
      });
      if (Math.abs(p.x - e.x) <= 185 && Math.abs(p.y - e.y) <= 96) {
        this.damagePlayer(e.atk, e.facing);
        e.hasDealtHit = true;
      }
      for (const dir of [-1, 1]) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + dir * 20,
          y: e.y - 42,
          vx: dir * 370,
          vy: 0,
          radius: 10,
          damage: Math.round(e.atk * 0.85),
          color: '#38bdf8',
          glowColor: '#0284c7',
          life: 1.5,
          maxLife: 1.5,
          pierce: false,
          kind: 'orb',
        });
      }
    } else if (e.kind === 'fenLeech') {
      // Rapid pouncing leap!
      e.vx = e.facing * 480;
      e.vy = -340;
      e.grounded = false;
    } else if (e.kind === 'bossInquisitor') {
      // Inquisitor Morvain: alternates bell-censer shockwaves, fanned Choir bolts, and lunging slam
      const pat = e.attackPattern % 3;
      if (pat === 0) {
        e.vx = e.facing * 490;
      } else if (pat === 1) {
        const spreads = e.phase >= 2 ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.18, 0, 0.18];
        for (const s of spreads) {
          const ang = (e.facing === 1 ? 0 : Math.PI) + s;
          this.spawnProjectile({
            fromPlayer: false,
            x: e.x + e.facing * 32,
            y: e.y - 62,
            vx: Math.cos(ang) * 460,
            vy: Math.sin(ang) * 460,
            radius: 11,
            damage: e.atk,
            color: '#e879f9',
            glowColor: '#701a75',
            life: 2.0,
            maxLife: 2.0,
            pierce: false,
            kind: 'orb',
          });
        }
      } else {
        this.particles.push({
          x: e.x,
          y: e.y - 54,
          vx: 0,
          vy: 0,
          size: 130,
          color: '#e879f9',
          alpha: 0.95,
          life: 0.36,
          maxLife: 0.36,
          gravity: 0,
          kind: 'bellWave',
        });
        if (Math.abs(p.x - e.x) <= 210 && Math.abs(p.y - e.y) <= 105) {
          this.damagePlayer(Math.round(e.atk * 1.15), e.facing);
          e.hasDealtHit = true;
        }
      }
    } else if (e.isBoss && e.attackPattern % 2 === 1) {
      const count = e.phase >= 2 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x + e.facing * 32,
          y: e.y - 46 - k * 22,
          vx: e.facing * (410 + k * 55),
          vy: (k - 0.5) * 45,
          radius: 11,
          damage: e.atk,
          color: '#f97316',
          glowColor: '#991b1b',
          life: 1.9,
          maxLife: 1.9,
          pierce: false,
          kind: 'flame',
        });
      }
    } else {
      e.vx = e.facing * (e.isBoss ? 475 : 320);
    }
  }

  private damagePlayer(rawAtk: number, knockDir: 1 | -1) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.bellAegisTimer > 0) return;

    const stats = this.heroStats[p.hero];
    const dmg = Math.max(4, Math.round(rawAtk - stats.def * 0.45));
    this.heroHp[p.hero] = Math.max(0, this.heroHp[p.hero] - dmg);
    this.damageTaken += dmg;
    this.comboCount = 0;
    this.comboTimer = 0;
    p.invulnTimer = 0.75;
    p.action = 'hurt';
    p.actionTimer = 0;
    p.actionDuration = 0.22;
    p.vx = knockDir * 310;
    p.vy = -220;
    p.grounded = false;

    sound.playHurt();
    this.addShake(9, 0.16);
    this.spawnFloatingNumber(p.x, p.y - 96, `-${dmg}`, '#ef4444', true);
    this.spawnParticles(p.x, p.y - 46, '#ef4444', 12, 'spark');

    if (this.heroHp[p.hero] <= 0) {
      const survivor = HERO_ORDER.find((h) => this.heroHp[h] > 0);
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
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;

      // Homing steering for Hollow-Chime phantom bolts!
      if (proj.homing && proj.fromPlayer) {
        let nearest: EnemyEntity | null = null;
        let bestD = 720;
        for (const e of this.enemies) {
          if (e.state === 'dead' || proj.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - proj.x, e.y - 48 - proj.y);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          const desired = Math.atan2(nearest.y - 48 - proj.y, nearest.x - proj.x);
          const spd = Math.max(480, Math.hypot(proj.vx, proj.vy));
          proj.vx += (Math.cos(desired) * spd - proj.vx) * Math.min(1, dt * 9);
          proj.vy += (Math.sin(desired) * spd - proj.vy) * Math.min(1, dt * 9);
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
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
            Math.abs(proj.y - (prop.y - 20)) <= 32 + proj.radius
          ) {
            proj.hitIds.add(prop.id + 10000);
            prop.hp -= 1;
            prop.hitFlash = 0.14;
            sound.playHit(false);
            this.spawnParticles(prop.x, prop.y - 20, '#d9a441', 7, 'spark');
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
            Math.abs(proj.y - (e.y - e.h * 0.52)) <= e.h * 0.55 + proj.radius
          ) {
            proj.hitIds.add(e.id);
            this.damageEnemy(
              e,
              proj.damage,
              proj.vx >= 0 ? 1 : -1,
              Boolean(proj.appliesBurn),
              proj.kind === 'echoBell' || (proj.pierce && proj.kind === 'flame')
            );
            if (!proj.pierce) {
              proj.life = 0;
              break;
            }
          }
        }
      } else {
        if (Math.abs(proj.x - p.x) <= 30 + proj.radius && Math.abs(proj.y - (p.y - 46)) <= 46) {
          this.damagePlayer(proj.damage, proj.vx >= 0 ? 1 : -1);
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
      const dist = Math.hypot(dx, dy);

      if (orb.age > 0.22 && dist < 300) {
        orb.vx += (dx / Math.max(1, dist)) * 1850 * dt;
        orb.vy += (dy / Math.max(1, dist)) * 1850 * dt;
        orb.vx *= 0.92;
        orb.vy *= 0.92;
      } else {
        orb.vy += 850 * dt;
      }

      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.y > GROUND_Y - 8) {
        orb.y = GROUND_Y - 8;
        orb.vy *= -0.45;
        orb.vx *= 0.8;
      }

      if (dist < 42) {
        this.stageEchoes += orb.value;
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

      if (drop.y >= GROUND_Y) {
        drop.y = GROUND_Y;
        drop.vy = 0;
        drop.vx *= 0.7;
      }

      if (drop.age > 0.28 && Math.abs(drop.x - p.x) < 58 && Math.abs(drop.y - p.y) < 70) {
        drop.collected = true;
        this.lootDrops.push(drop.item);
        this.callbacks.onLootCollected(drop.item);
        sound.playChest();
        const col = RARITY_COLORS[drop.item.rarity].text;
        this.spawnFloatingNumber(drop.x, drop.y - 48, drop.item.name, col, true);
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
      const near = Math.abs(prop.x - p.x) <= 84 && Math.abs(prop.y - p.y) <= 84;
      if (!near) continue;

      if (prop.kind === 'portal') {
        this.interactPrompt = 'Press [F] or Walk Into Archway to Leave Ruin with Your Haul';
        if (Math.abs(prop.x - p.x) <= 36) {
          this.finishStage(true);
        }
      } else if (prop.kind === 'caveMouth') {
        this.interactPrompt = 'Press [F] or Step Up to the Hillside Cave Mouth';
        if (Math.abs(prop.x - p.x) <= 46) {
          this.finishStage(true);
        }
      } else if (!prop.opened && prop.kind === 'relic') {
        this.openProp(prop);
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
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 6.5);
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: Particle['kind']
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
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

  private spawnFloatingNumber(x: number, y: number, text: string, color: string, isCrit: boolean) {
    this.floatingNumbers.push({
      x,
      y,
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
    });
  }

  private emitHud() {
    const activeBoss = this.enemies.find(
      (e) => e.isBoss && e.state !== 'dead' && this.zones[e.zoneIndex]?.triggered
    );

    const bellBuffTimer = Math.max(this.bellAegisTimer, this.bellCritBuffTimer);
    const bellBuffLabel =
      this.bellAegisTimer > 0
        ? 'AEGIS WARD · +35% ATK'
        : this.bellCritBuffTimer > 0
          ? 'STILLCHIME ECHO · +25% CRIT'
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
      comboCount: this.comboCount,
      comboTimer: Math.max(0, Math.min(1, this.comboTimer / 3.4)),
      rations: this.rations,
      equippedBell: this.equippedBell,
      artificialBells: { ...this.artificialBells },
      bellCooldown: this.bellCooldown / this.bellCooldownMax,
      bellBuffTimer,
      bellBuffLabel,
      stageGold: this.stageGold,
      stageEchoes: this.stageEchoes,
      stageProgress: Math.max(0, Math.min(1, this.player.x / Math.max(1, this.worldLength - 150))),
      zoneBanner: this.zoneBanner,
      goIndicator: this.goIndicatorTimer > 0,
      boss: activeBoss
        ? {
            name: activeBoss.name,
            title: this.stage.bossTitle,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            phase: activeBoss.phase,
          }
        : null,
      interactPrompt: this.interactPrompt,
      level: this.save.level,
      xp: this.save.xp,
      xpToNext: xpForNextLevel(this.save.level),
      unspentStatPoints: this.save.statPoints,
      unspentSkillPoints: this.save.skillPoints,
      recentToast: this.recentToast,
    });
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
        targetX: aim.targetX,
        targetY: aim.targetY,
        color: this.player.hero === 'sareth' ? '#4ade80' : '#fb923c',
      };
    }

    let bellShockwave: Hd2dBellShockwave | null = null;
    if (this.activeBellWave) {
      bellShockwave = {
        x: this.activeBellWave.x,
        y: this.activeBellWave.y,
        color: this.activeBellWave.color,
        glowColor: this.activeBellWave.glowColor,
        bellId: this.activeBellWave.bellId,
        progress: Math.min(1, this.activeBellWave.timer / this.activeBellWave.duration),
      };
    }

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
      worldTime: this.worldTime,
      player: this.player,
      heroAuraColor: auraColor,
      enemies: this.enemies,
      props: this.props,
      projectiles: this.projectiles,
      orbs: this.orbs,
      groundLoot: this.groundLoot,
      particles: this.particles,
      slashArcs: this.slashArcs,
      floatingNumbers: this.floatingNumbers,
      afterimages: this.afterimages,
      aimOverlay,
      bellShockwave,
    });
  }
}
