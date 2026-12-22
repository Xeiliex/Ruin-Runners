import { GamepadPoller, touchInput } from './controls';
import { playableHeroes, HERO_PROFILES } from './data';
import { CAMERA_VIEW_W, Hd2dSceneRenderer, type Hd2dRenderState } from './Hd2dSceneRenderer';
import { EnvironmentalState } from './rendering/EnvironmentalState';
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
import { computeHeroStats } from './save';
import { sound } from './sound';
import type {
  Afterimage,
  CampNpcEntity,
  ComputedHeroStats,
  FloatingNumber,
  HeroAoeZone,
  HeroId,
  Particle,
  PlatformRect,
  PlayerEntity,
  SaveData,
  SlashArc,
  StageConfig,
  WeatherKind,
  WorldProp,
} from './types';

export type CampTab =
  | 'chapters'
  | 'bells'
  | 'outpost'
  | 'party'
  | 'forge'
  | 'hearth'
  | 'codex';

export interface CampPromptState {
  kind: 'station' | 'talk';
  tab?: CampTab;
  heroId?: HeroId;
  title: string;
  subtitle: string;
}

export interface CampHudSync {
  activeHero: HeroId;
  comboCount: number;
  comboTimer: number;
  lastMoveName: string | null;
  weather: WeatherKind;
}

interface CampCallbacks {
  onOpenStation: (tab: CampTab) => void;
  onTalkCompanion: (heroId: HeroId) => void;
  onToggleDirectory?: () => void;
  onPromptChange: (prompt: CampPromptState | null) => void;
  onHudSync?: (sync: CampHudSync) => void;
}

const GRAVITY = 1880;
const CAMP_LENGTH = 2560;

const CAMP_STAGE: StageConfig = {
  id: 'wayside-salvage-camp',
  index: 0,
  chapterLabel: 'Wayside Base',
  name: 'Wayside Salvage Camp',
  region: 'Borderland Outpost',
  recommendedLevel: 1,
  length: CAMP_LENGTH,
  theme: 'camp',
  description:
    'Lantern-lit timber camp housing Master Bram’s Salvage Forge, Tala’s Brasswright Kiln, Mara’s Hearth, and the Borderland Departure Gate.',
  storyExcerpt:
    'Warm brazier embers hiss against the alpine chill while the crew sharpens steel before the next ruin raid.',
  bossName: 'Training Dummy',
  bossTitle: 'Straw Practice Knight',
  materialRewards: [],
  relicId: '',
  relicName: '',
};

const CAMP_PLATFORMS: PlatformRect[] = [];

const CAMP_SHOP_ROOMS = [
  { tab: 'forge' as const, centerX: 340, halfW: 114, doorHalfW: 58, minZ: -310 },
  { tab: 'bells' as const, centerX: 800, halfW: 114, doorHalfW: 58, minZ: -310 },
  { tab: 'hearth' as const, centerX: 1260, halfW: 118, doorHalfW: 58, minZ: -310 },
  { tab: 'outpost' as const, centerX: 1720, halfW: 114, doorHalfW: 58, minZ: -310 },
];

interface StationMeta {
  tab: CampTab;
  x: number;
  z: number;
  title: string;
  subtitle: string;
  radius: number;
}

const STATION_HOTSPOTS: StationMeta[] = [
  {
    tab: 'forge',
    x: 340,
    z: -255,
    title: "Bram's Salvage Smithy",
    subtitle: 'Speak with Master Bram inside the smithy to temper weapons',
    radius: 145,
  },
  {
    tab: 'bells',
    x: 800,
    z: -255,
    title: "Tala's Brasswright Foundry",
    subtitle: 'Speak with Chime-Wright Tala inside to cast Artificial Bells',
    radius: 145,
  },
  {
    tab: 'hearth',
    x: 1260,
    z: -255,
    title: "Hearth-Kettle Tavern",
    subtitle: 'Find Mara’s meals and the rotating contract board',
    radius: 145,
  },
  {
    tab: 'outpost',
    x: 1720,
    z: -255,
    title: "Old Fenn's Charter Hall",
    subtitle: 'Speak with Old Fenn inside to claim Stamps & trade Echoes',
    radius: 145,
  },
  {
    tab: 'codex',
    x: 2080,
    z: -28,
    title: 'Practice Ring · Combat Skills & Ledger',
    subtitle: 'Attack [J/Click] & Heavy [G/M] the Dummy, or press [F] for Skills',
    radius: 145,
  },
  {
    tab: 'chapters',
    x: 2380,
    z: -28,
    title: 'Ruin Trail Gate · Embark',
    subtitle: 'Depart along the Borderland Ruin Trail & Skirmish Contracts',
    radius: 155,
  },
];

const COMPANION_SPOTS = [
  { x: 570, z: 42, facing: 1 as const },
  { x: 1030, z: 62, facing: -1 as const },
  { x: 1490, z: 42, facing: -1 as const },
];

export class CampEngine {
  private mountEl: HTMLElement;
  private renderer: Hd2dSceneRenderer;
  private envState = new EnvironmentalState();
  private physics = new PhysicsWorld();
  private save: SaveData;
  private callbacks: CampCallbacks;
  private heroStats: Record<HeroId, ComputedHeroStats>;

  private frameHandle: { cancel: () => void } | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private paused = false;
  private disposed = false;

  private keys = new Set<string>();
  private jumpBuffer = 0;
  private attackBuffer = 0;
  private heavyBuffer = 0;
  private stepSnowTimer = 0;
  private shakeTimer = 0;
  private shakeMag = 0;
  private syncTimer = 0;

  private cameraX = 480;
  private camPunch = 0;
  private camPunchTimer = 0;
  private indoorBlend = 0;
  private activeIndoorShopIdx = -1;
  private roomInstanceIndex = -1;
  private indoorFocusX = 800;
  private player: PlayerEntity;
  private props: WorldProp[];
  private afterimages: Afterimage[] = [];
  private particles: Particle[] = [];
  private slashArcs: SlashArc[] = [];
  private floatingNumbers: FloatingNumber[] = [];
  private aoeZones: HeroAoeZone[] = [];

  private nextAoeId = 1;
  private practiceCombo = 0;
  private practiceComboTimer = 0;
  private lastMoveName: string | null = null;
  private lastMoveTimer = 0;
  private activePromptKey = '';
  private gamepad = new GamepadPoller();
  private gpMoveX = 0;
  private gpMoveZ = 0;
  private gpSuppressTimer = 0;

  constructor(mountEl: HTMLElement, save: SaveData, callbacks: CampCallbacks) {
    this.mountEl = mountEl;
    this.save = save;
    this.callbacks = callbacks;
    this.heroStats = this.buildHeroStats(save);
    this.renderer = new Hd2dSceneRenderer(mountEl, CAMP_STAGE, CAMP_LENGTH, CAMP_PLATFORMS);

    this.player = {
      x: 800,
      y: GROUND_Y,
      z: 24,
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
      actionDuration: 0.2,
      comboStep: 0,
      airComboStep: 0,
      comboWindow: 0,
      invulnTimer: 0,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirZ: 0,
      hitIdsThisSwing: new Set<number>(),
      animTime: 0,
    };

    // Only outdoor town square landmarks remain as WorldProps (all shop tools now live inside their buildings!)
    this.props = [
      {
        id: 5,
        kind: 'trainingDummy',
        x: 2080,
        y: GROUND_Y,
        z: -28,
        hp: 9999,
        maxHp: 9999,
        opened: false,
        glowPhase: 0,
        hitFlash: 0,
        wobbleTimer: 0,
        label: 'Training Dummy',
      },
      {
        id: 6,
        kind: 'trailGate',
        x: 2380,
        y: GROUND_Y,
        z: -28,
        hp: 100,
        maxHp: 100,
        opened: false,
        glowPhase: 1.5,
        hitFlash: 0,
        label: 'Ruin Trail Gate',
      },
    ];

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    mountEl.addEventListener('mousedown', this.handleMouseDown);
  }

  private buildHeroStats(save: SaveData): Record<HeroId, ComputedHeroStats> {
    return {
      alina: computeHeroStats(save, 'alina'),
      sareth: computeHeroStats(save, 'sareth'),
      garren: computeHeroStats(save, 'garren'),
      vespera: computeHeroStats(save, 'vespera'),
    };
  }

  public start() {
    this.lastTime = performance.now();
    this.emitPromptAndHud(true);
    const loop = (now: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.paused) {
        this.tick(dt);
      }
      this.render();
      this.frameHandle = this.renderer.scheduleNextFrame(loop);
    };
    this.frameHandle = this.renderer.scheduleNextFrame(loop);
  }

  public destroy() {
    if (this.disposed) return;
    this.disposed = true;
    this.frameHandle?.cancel();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.mountEl.removeEventListener('mousedown', this.handleMouseDown);
    this.renderer.dispose();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
    } else {
      this.gpSuppressTimer = 0.22;
      this.gamepad.poll();
    }
  }

  public updateSave(nextSave: SaveData) {
    this.save = nextSave;
    this.heroStats = this.buildHeroStats(nextSave);
  }

  public setWeather(weather: WeatherKind) {
    this.envState.setWeather(weather);
    this.renderer.setWeather(weather);
    this.emitPromptAndHud(true);
  }

  public getWeather(): WeatherKind {
    return this.envState.getWeather();
  }

  public setActiveHero(hero: HeroId) {
    if (this.player.hero === hero || !playableHeroes(this.save).includes(hero)) return;
    this.afterimages.push({
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      facing: this.player.facing,
      hero: this.player.hero,
      action: this.player.action,
      alpha: 0.85,
      tint: HERO_PROFILES[this.player.hero].accentColor,
    });
    this.player.hero = hero;
    sound.playLinkSwap();
    this.spawnParticles(this.player.x, this.player.y - 36, HERO_PROFILES[hero].accentColor, 14, 'spark', this.player.z);
    this.emitPromptAndHud(true);
  }

  private loadRoomInstance(index: number) {
    if (index === this.roomInstanceIndex) return;
    this.roomInstanceIndex = index;
    // Seamless interior transition: keep the live 3D scene & WebGL context intact (zero doorway stutter!)
    this.afterimages = [];
    this.particles = [];
    this.slashArcs = [];
    this.floatingNumbers = [];
    this.aoeZones = [];
  }

  private visibleProps() {
    return this.roomInstanceIndex < 0 ? this.props : [];
  }

  public focusStation(tab: CampTab) {
    const shopIdx = CAMP_SHOP_ROOMS.findIndex((r) => r.tab === tab);
    if (shopIdx >= 0) {
      const shop = CAMP_SHOP_ROOMS[shopIdx];
      this.player.x = shop.centerX;
      this.player.z = -238;
      this.player.y = GROUND_Y;
      this.player.vy = 0;
      this.player.grounded = true;
      this.player.facing = 1;
      this.loadRoomInstance(shopIdx);
      this.activeIndoorShopIdx = shopIdx;
      this.indoorFocusX = shop.centerX;
      this.indoorBlend = 1;
      this.emitPromptAndHud(true);
      return;
    }
    this.loadRoomInstance(-1);
    this.activeIndoorShopIdx = -1;
    this.indoorBlend = 0;
    const hotspot = STATION_HOTSPOTS.find((s) => s.tab === tab);
    if (!hotspot) return;
    this.player.x = Math.max(80, Math.min(CAMP_LENGTH - 80, hotspot.x - 42));
    this.player.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, hotspot.z + 24));
    this.player.y = GROUND_Y;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.facing = 1;
    this.emitPromptAndHud(true);
  }

  private handleMouseDown = (e: MouseEvent) => {
    if (this.paused || e.button !== 0) return;
    this.attackBuffer = 0.16;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.paused) return;
    this.keys.add(e.code);

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
    }
    if (e.code === 'Space') this.jumpBuffer = 0.15;
    if (e.code === 'KeyJ') this.attackBuffer = 0.16;
    if (e.code === 'KeyG' || e.code === 'KeyM') this.heavyBuffer = 0.18;
    if (e.code === 'KeyK') this.performSkill();
    if (e.code === 'KeyU') this.performAoe();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyL') {
      this.tryDash();
    }
    if (e.code === 'Digit1') this.setActiveHero('alina');
    if (e.code === 'Digit2') this.setActiveHero('sareth');
    if (e.code === 'Digit3') this.setActiveHero('garren');
    if (e.code === 'Digit4') this.setActiveHero('vespera');
    if (e.code === 'KeyQ' || e.code === 'KeyE') {
      const roster = playableHeroes(this.save);
      const idx = roster.indexOf(this.player.hero);
      const step = e.code === 'KeyQ' ? -1 : 1;
      const next = roster[(idx + step + roster.length) % roster.length];
      this.setActiveHero(next);
    }
    if (e.code === 'KeyF' || e.code === 'Enter') {
      const near = this.findNearestInteractable();
      if (near?.kind === 'talk' && near.heroId) {
        this.callbacks.onTalkCompanion(near.heroId);
      } else if (near?.kind === 'station' && near.tab) {
        this.callbacks.onOpenStation(near.tab);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private findNearestInteractable(): CampPromptState | null {
    let best: CampPromptState | null = null;
    let bestDist = Infinity;

    const roomTab = CAMP_SHOP_ROOMS[this.roomInstanceIndex]?.tab;
    for (const s of STATION_HOTSPOTS) {
      if (roomTab && s.tab !== roomTab) continue;
      if (!roomTab && CAMP_SHOP_ROOMS.some(room => room.tab === s.tab)) continue;
      const d = Math.hypot(this.player.x - s.x, (this.player.z - s.z) * 1.15);
      if (d <= s.radius && d < bestDist) {
        bestDist = d;
        best = {
          kind: 'station',
          tab: s.tab,
          title: s.title,
          subtitle: s.subtitle,
        };
      }
    }

    const resting = roomTab ? [] : playableHeroes(this.save).filter((h) => h !== this.player.hero);
    resting.forEach((heroId, idx) => {
      const spot = COMPANION_SPOTS[idx % COMPANION_SPOTS.length];
      const d = Math.hypot(this.player.x - spot.x, (this.player.z - spot.z) * 1.15);
      if (d <= 105 && d < bestDist) {
        bestDist = d;
        const prof = HERO_PROFILES[heroId];
        best = {
          kind: 'talk',
          heroId,
          title: `Speak with ${prof.name}`,
          subtitle: `${prof.role} · Talk, check gear, or swap lead`,
        };
      }
    });

    return best;
  }

  private buildCampNpcs(): CampNpcEntity[] {
    const npcs: CampNpcEntity[] = [
      {
        id: 'npc-smith',
        name: 'Master Bram',
        role: 'Weaponsmith',
        kind: 'smith',
        x: 384,
        y: GROUND_Y,
        z: -282,
        facing: -1,
        stationTab: 'forge',
      },
      {
        id: 'npc-brasswright',
        name: 'Chime-Wright Tala',
        role: 'Bell-Caster',
        kind: 'brasswright',
        x: 844,
        y: GROUND_Y,
        z: -282,
        facing: -1,
        stationTab: 'bells',
      },
      {
        id: 'npc-cook',
        name: 'Hearth-Cook Mara',
        role: 'Camp Provisions',
        kind: 'cook',
        x: 1306,
        y: GROUND_Y,
        z: -282,
        facing: -1,
        stationTab: 'hearth',
      },
      {
        id: 'npc-quartermaster',
        name: 'Old Fenn',
        role: 'Outpost & Echoes',
        kind: 'quartermaster',
        x: 1764,
        y: GROUND_Y,
        z: -282,
        facing: -1,
        stationTab: 'outpost',
      },
    ];

    const roomTab = CAMP_SHOP_ROOMS[this.roomInstanceIndex]?.tab;
    if (roomTab) return npcs.filter(npc => npc.stationTab === roomTab);
    npcs.length = 0;
    const resting = playableHeroes(this.save).filter((h) => h !== this.player.hero);
    resting.forEach((heroId, idx) => {
      const spot = COMPANION_SPOTS[idx % COMPANION_SPOTS.length];
      npcs.push({
        id: `hero-${heroId}`,
        name: HERO_PROFILES[heroId].name,
        role: HERO_PROFILES[heroId].role,
        kind: heroId,
        isHero: true,
        x: spot.x,
        y: GROUND_Y,
        z: spot.z,
        facing: spot.facing,
        stationTab: 'party',
      });
    });

    return npcs;
  }

  private pollGamepadInputs(dt: number) {
    const gp = this.gamepad.poll();
    // Touch feeds the same action layer as the gamepad (see controls.ts).
    for (const action of touchInput.consumeJustPressed()) gp.justPressed.add(action);
    if (!gp.connected && gp.justPressed.size === 0 && touchInput.moveX === 0 && touchInput.moveZ === 0) {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      return;
    }

    if (this.gpSuppressTimer > 0) {
      this.gpSuppressTimer = Math.max(0, this.gpSuppressTimer - dt);
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      return;
    }

    this.gpMoveX = Math.abs(touchInput.moveX) > Math.abs(gp.moveX) ? touchInput.moveX : gp.moveX;
    this.gpMoveZ = Math.abs(touchInput.moveZ) > Math.abs(gp.moveZ) ? touchInput.moveZ : gp.moveZ;

    // Touch USE: interact only, never jump.
    if (gp.justPressed.has('interact')) {
      const near = this.findNearestInteractable();
      if (near?.kind === 'talk' && near.heroId) this.callbacks.onTalkCompanion(near.heroId);
      else if (near?.kind === 'station' && near.tab) this.callbacks.onOpenStation(near.tab);
    }

    // A / Cross: Interact if near a station/companion, otherwise jump!
    if (gp.justPressed.has('jump')) {
      const near = this.findNearestInteractable();
      if (near?.kind === 'talk' && near.heroId) {
        this.callbacks.onTalkCompanion(near.heroId);
        return;
      }
      if (near?.kind === 'station' && near.tab) {
        this.callbacks.onOpenStation(near.tab);
        return;
      }
      this.jumpBuffer = 0.15;
    }

    if (gp.justPressed.has('dash')) this.tryDash();
    if (gp.justPressed.has('attack')) this.attackBuffer = 0.16;
    if (gp.justPressed.has('heavy')) this.heavyBuffer = 0.18;
    if (gp.justPressed.has('skill')) this.performSkill();
    if (gp.justPressed.has('aoe')) this.performAoe();

    if (gp.justPressed.has('linkSwap')) {
      const roster = playableHeroes(this.save);
      const idx = roster.indexOf(this.player.hero);
      const next = roster[(idx + 1) % roster.length];
      this.setActiveHero(next);
    }

    if (gp.justPressed.has('pause')) {
      this.callbacks.onToggleDirectory?.();
    }

    if (gp.justPressed.has('cycleBell')) {
      this.callbacks.onOpenStation('party');
    }
  }

  private tick(dt: number) {
    this.worldTime += dt;
    this.pollGamepadInputs(dt);
    if (this.paused) return;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.camPunchTimer > 0) {
      this.camPunchTimer = Math.max(0, this.camPunchTimer - dt);
      this.camPunch += (0.34 - this.camPunch) * Math.min(1, dt * 18);
    } else if (this.camPunch > 0) {
      this.camPunch += (0 - this.camPunch) * Math.min(1, dt * 7.5);
      if (this.camPunch < 0.005) this.camPunch = 0;
    }
    if (this.practiceComboTimer > 0) {
      this.practiceComboTimer -= dt;
      if (this.practiceComboTimer <= 0) this.practiceCombo = 0;
    }
    if (this.lastMoveTimer > 0) {
      this.lastMoveTimer -= dt;
      if (this.lastMoveTimer <= 0) this.lastMoveName = null;
    }

    for (const prop of this.props) {
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
      if (prop.wobbleTimer && prop.wobbleTimer > 0) {
        prop.wobbleTimer = Math.max(0, prop.wobbleTimer - dt);
      }
    }

    this.updatePlayer(dt);
    if (this.roomInstanceIndex < 0 && this.player.z < -208) {
      const index = CAMP_SHOP_ROOMS.findIndex(room => Math.abs(this.player.x - room.centerX) <= room.halfW);
      if (index >= 0) this.loadRoomInstance(index);
    } else if (this.roomInstanceIndex >= 0 && this.player.z > -165) {
      this.loadRoomInstance(-1);
    }
    this.updateAoeZones(dt);
    this.updateEffects(dt);

    const targetCamX = Math.max(
      0,
      Math.min(CAMP_LENGTH - CAMERA_VIEW_W, this.player.x - CAMERA_VIEW_W * 0.45)
    );
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 8.5);

    const shopIdx =
      this.player.z < -176
        ? CAMP_SHOP_ROOMS.findIndex((r) => Math.abs(this.player.x - r.centerX) <= r.halfW + 24)
        : -1;
    if (shopIdx >= 0) {
      this.activeIndoorShopIdx = shopIdx;
      const room = CAMP_SHOP_ROOMS[shopIdx];
      const desiredFocusX = room.centerX * 0.45 + this.player.x * 0.55;
      this.indoorFocusX += (desiredFocusX - this.indoorFocusX) * Math.min(1, dt * 7.5);
      this.indoorBlend += (1 - this.indoorBlend) * Math.min(1, dt * 6.0);
    } else {
      this.indoorBlend += (0 - this.indoorBlend) * Math.min(1, dt * 6.0);
      if (this.indoorBlend <= 0.01) {
        this.indoorBlend = 0;
        this.activeIndoorShopIdx = -1;
      }
    }

    this.syncTimer += dt;
    if (this.syncTimer >= 0.08) {
      this.syncTimer = 0;
      this.emitPromptAndHud(false);
    }
  }

  private emitPromptAndHud(force: boolean) {
    const near = this.findNearestInteractable();
    const key = near ? `${near.kind}:${near.heroId ?? near.tab ?? ''}` : '';
    if (force || key !== this.activePromptKey) {
      this.activePromptKey = key;
      this.callbacks.onPromptChange(near);
    }

    this.callbacks.onHudSync?.({
      activeHero: this.player.hero,
      comboCount: this.practiceCombo,
      comboTimer: this.practiceComboTimer,
      lastMoveName: this.lastMoveName,
      weather: this.envState.getWeather(),
    });
  }

  private getMoveWish(): { wishX: number; wishZ: number } {
    let wishX = 0;
    let wishZ = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) wishX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) wishX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) wishZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) wishZ += 1;
    if (wishX === 0 && Math.abs(this.gpMoveX) > 0.05) wishX = this.gpMoveX;
    if (wishZ === 0 && Math.abs(this.gpMoveZ) > 0.05) wishZ = this.gpMoveZ;
    return { wishX, wishZ };
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    p.animTime += dt;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.attackBuffer > 0) this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    if (this.heavyBuffer > 0) this.heavyBuffer = Math.max(0, this.heavyBuffer - dt);

    if (p.grounded) {
      p.coyoteTimer = 0.12;
      p.jumpsRemaining = 2;
      p.airDashesRemaining = 1;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    const { wishX, wishZ } = this.getMoveWish();
    const speedX = stats.moveSpeed * 1.18;
    const speedZ = stats.moveSpeed * 0.88;
    const inBusy =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'airAttack' ||
      p.action === 'heavy1' ||
      p.action === 'skill' ||
      p.action === 'aoeCast' ||
      p.action === 'dash';

    const dropThrough =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') || touchInput.moveZ > 0.45) &&
      (this.keys.has('Space') || touchInput.isHeld('jump')) &&
      p.y < GROUND_Y - 10;

    if (
      this.jumpBuffer > 0 &&
      !dropThrough &&
      (!inBusy || p.action === 'attack1' || p.action === 'attack2') &&
      (p.grounded || p.coyoteTimer > 0 || p.jumpsRemaining > 0)
    ) {
      const isDoubleJump = !p.grounded && p.coyoteTimer <= 0;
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
      this.spawnParticles(p.x, p.y - 6, '#c8bba8', isDoubleJump ? 12 : 7, 'dust', p.z);
    }

    let overrideVel = false;
    if (inBusy && p.action !== 'jump') {
      p.actionTimer += dt;
      if (p.action === 'dash') {
        overrideVel = true;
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
            action: 'dash',
            alpha: 0.65,
            tint: stats.weaponAuraColor,
          });
        }
      }
      if (p.actionTimer >= p.actionDuration) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
      }
    } else {
      if (Math.abs(wishX) > 0.05) p.facing = wishX > 0 ? 1 : -1;
      if (p.grounded) {
        p.action = Math.hypot(wishX, wishZ) > 0.05 ? 'run' : 'idle';
      }
    }

    if (!inBusy || p.actionTimer >= p.actionDuration * 0.55) {
      if (this.heavyBuffer > 0) {
        this.heavyBuffer = 0;
        this.performHeavy();
      } else if (this.attackBuffer > 0) {
        this.attackBuffer = 0;
        this.performLight();
      }
    }

    const wasGrounded = p.grounded;
    const body: PhysicsBody = {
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
    // Compute dynamic walk-in doorway & interior room X/Z constraints so players can walk straight into every shop
    // without clipping through the windowed cheek walls when inside!
    let worldMinX = 60;
    let worldMaxX = CAMP_LENGTH - 60;
    let minZ = COURTYARD_Z_MIN;
    let maxZ = COURTYARD_Z_MAX;

    if (p.z < -194) {
      const insideRoom = CAMP_SHOP_ROOMS.find((r) => Math.abs(p.x - r.centerX) <= r.halfW + 24);
      if (insideRoom) {
        minZ = insideRoom.minZ;
        worldMinX = insideRoom.centerX - insideRoom.halfW;
        worldMaxX = insideRoom.centerX + insideRoom.halfW;
        if (Math.abs(p.x - insideRoom.centerX) > insideRoom.doorHalfW) {
          maxZ = -196;
        }
      }
    } else if (p.z < COURTYARD_Z_MIN - 2) {
      const corridorRoom = CAMP_SHOP_ROOMS.find(
        (r) => Math.abs(p.x - r.centerX) <= r.doorHalfW
      );
      if (corridorRoom) {
        minZ = corridorRoom.minZ;
        worldMinX = corridorRoom.centerX - corridorRoom.doorHalfW;
        worldMaxX = corridorRoom.centerX + corridorRoom.doorHalfW;
      }
    } else {
      const doorwayRoom = CAMP_SHOP_ROOMS.find((r) => Math.abs(p.x - r.centerX) <= r.doorHalfW);
      if (doorwayRoom) {
        minZ = doorwayRoom.minZ;
      }
    }

    this.physics.stepCharacter(
      body,
      {
        wishX,
        wishZ,
        maxSpeedX: speedX,
        maxSpeedZ: speedZ,
        groundAccel: 3400,
        airAccel: 2600,
        groundFriction: 2900,
        airDrag: 900,
        gravity: p.action === 'dash' ? 0 : GRAVITY,
        fallGravityMult: 1.24,
        jumpHeld: this.keys.has('Space') || touchInput.isHeld('jump'),
        dropThrough,
        worldMinX,
        worldMaxX,
        minZ,
        maxZ,
      },
      CAMP_PLATFORMS,
      dt,
      overrideVel
    );

    const solids = solidWorldProps(this.visibleProps());
    for (const npc of this.buildCampNpcs()) {
      solids.push({ x: npc.x, y: npc.y, z: npc.z, radius: 22, height: 68 });
    }
    resolveSolidMove(body, p, 22, solids);
    p.x = body.x;
    p.y = body.y;
    p.z = body.z;
    p.vx = body.vx;
    p.vy = body.vy;
    p.vz = body.vz;
    p.grounded = body.grounded;

    if (!wasGrounded && p.grounded && p.y >= GROUND_Y - 8) {
      this.renderer.carveSnow(p.x, p.z, 40, 0.7, false);
    }
    if (p.grounded && p.y >= GROUND_Y - 6 && Math.hypot(p.vx, p.vz) > 45 && p.action !== 'dash') {
      this.stepSnowTimer -= dt;
      if (this.stepSnowTimer <= 0) {
        this.stepSnowTimer = 0.095;
        this.renderer.carveSnow(p.x - p.facing * 6, p.z, 22, 0.42, false);
      }
    }
    if (!p.grounded && !inBusy) {
      p.action = p.vy < 0 ? 'jump' : 'fall';
    }
  }

  private tryDash() {
    const p = this.player;
    if (p.dashCooldown > 0) return;
    if (!p.grounded && p.airDashesRemaining <= 0) return;
    if (!p.grounded) p.airDashesRemaining -= 1;

    const { wishX, wishZ } = this.getMoveWish();
    let dx = wishX;
    let dz = wishZ;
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
    p.dashCooldown = 0.34;
    sound.playDash();
    if (p.grounded && p.y >= GROUND_Y - 12) {
      this.renderer.carveSnow(p.x, p.z, 40, 0.75, false);
    }
    this.spawnParticles(p.x, p.y - 14, '#e5d5bc', 8, 'dust', p.z);
  }

  private performLight() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    if (!p.grounded) {
      p.action = 'airAttack';
      p.actionTimer = 0;
      p.actionDuration = 0.2;
      p.vy = Math.min(p.vy, -135);
      this.setMoveLabel('AIR STRIKE');
    } else {
      p.comboStep = p.comboWindow > 0 ? (p.comboStep % 3) + 1 : 1;
      p.action = p.comboStep === 1 ? 'attack1' : p.comboStep === 2 ? 'attack2' : 'attack3';
      p.actionTimer = 0;
      p.actionDuration = p.comboStep === 3 ? 0.26 : 0.19;
      p.comboWindow = 0.56;
      p.vx += p.facing * (p.comboStep === 3 ? 165 : 105);
      this.setMoveLabel(p.comboStep === 3 ? 'TRIPLE CLEAVE' : `STRIKE ${p.comboStep}`);
    }

    sound.playHeroSwing(p.hero, p.comboStep === 3);
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 42,
        p.z,
        p.comboStep === 3 ? 62 : 44,
        0.55,
        p.hero === 'vespera'
      );
    }
    this.slashArcs.push({
      x: p.x + p.facing * 30,
      y: p.y - 46,
      z: p.z,
      radiusX: p.comboStep === 3 ? 96 : 74,
      radiusY: p.comboStep === 3 ? 52 : 42,
      startAngle: -1.15,
      endAngle: 1.15,
      facing: p.facing,
      color: HERO_PROFILES[p.hero].accentColor,
      glowColor: stats.weaponAuraColor,
      coreColor: '#ffffff',
      life: 0.22,
      maxLife: 0.22,
      thickness: p.comboStep === 3 ? 14 : 10,
      style: 'crescent',
    });

    this.checkDummyHit(Math.round(stats.atk * (p.comboStep === 3 ? 1.35 : 1.0)), 145);
  }

  private performHeavy() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    p.action = 'heavy1';
    p.actionTimer = 0;
    p.actionDuration = 0.3;
    p.vx += p.facing * 195;
    this.setMoveLabel(`${HERO_PROFILES[p.hero].weaponName.toUpperCase()} HEAVY`);
    sound.playHeavyBranch();
    sound.playHeroSwing(p.hero, true);
    this.camPunchTimer = 0.2;
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 48,
        p.z,
        74,
        0.82,
        p.hero === 'alina' || p.hero === 'vespera'
      );
    }
    this.slashArcs.push({
      x: p.x + p.facing * 38,
      y: p.y - 48,
      z: p.z,
      radiusX: 112,
      radiusY: 60,
      startAngle: -1.35,
      endAngle: 1.35,
      facing: p.facing,
      color: stats.weaponAuraColor,
      glowColor: HERO_PROFILES[p.hero].accentColor,
      coreColor: '#ffffff',
      life: 0.26,
      maxLife: 0.26,
      thickness: 17,
      style: 'heavy',
    });
    this.checkDummyHit(Math.round(stats.atk * 1.8), 165);
  }

  private performSkill() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    p.action = 'skill';
    p.actionTimer = 0;
    p.actionDuration = 0.28;
    sound.playSkill();
    this.setMoveLabel(HERO_PROFILES[p.hero].skillName.toUpperCase());
    this.spawnParticles(p.x + p.facing * 48, p.y - 42, HERO_PROFILES[p.hero].accentColor, 18, 'spark', p.z);
    if (p.y >= GROUND_Y - 32) {
      this.renderer.carveSnow(
        p.x + p.facing * 56,
        p.z,
        84,
        0.85,
        p.hero === 'alina' || p.hero === 'vespera'
      );
    }
    this.checkDummyHit(Math.round(stats.atk * 2.15), 185);
  }

  private performAoe() {
    const p = this.player;
    const stats = this.heroStats[p.hero];
    const profile = HERO_PROFILES[p.hero];
    p.action = 'aoeCast';
    p.actionTimer = 0;
    p.actionDuration = 0.28;
    sound.playAoeCast();
    this.setMoveLabel(profile.aoeName.toUpperCase());
    this.aoeZones.push({
      id: this.nextAoeId++,
      hero: p.hero,
      x: p.x + p.facing * 85,
      y: p.y,
      z: p.z,
      radius: 135,
      life: 3.4,
      maxLife: 3.4,
      tickTimer: 0.08,
      damagePerTick: Math.round(stats.atk * 0.72),
      color: profile.accentColor,
      secondaryColor: stats.weaponAuraColor,
    });
  }

  private checkDummyHit(damage: number, range: number) {
    const p = this.player;
    const dummy = this.visibleProps().find((pr) => pr.kind === 'trainingDummy');
    if (!dummy) return;
    const dist = Math.hypot(dummy.x - p.x, ((dummy.z ?? 0) - p.z) * 1.2);
    if (dist <= range && Math.abs(dummy.y - p.y) <= 105) {
      this.hitDummy(dummy, damage);
    }
  }

  private hitDummy(dummy: WorldProp, damage: number) {
    dummy.hitFlash = 0.14;
    dummy.wobbleTimer = 0.85;
    this.practiceCombo += 1;
    this.practiceComboTimer = 3.2;
    const crit = this.practiceCombo % 4 === 0;
    const finalDmg = crit ? Math.round(damage * 1.5) : damage;
    sound.playHeroHit(this.player.hero, crit);
    if (crit) this.camPunchTimer = Math.max(this.camPunchTimer, 0.16);
    this.shakeTimer = 0.1;
    this.shakeMag = crit ? 6 : 3;
    this.floatingNumbers.push({
      x: dummy.x + (Math.random() - 0.5) * 26,
      y: dummy.y - 78,
      z: dummy.z ?? 0,
      text: `${finalDmg}${crit ? '!' : ''}`,
      color: crit ? '#fbbf24' : '#fef3c7',
      isCrit: crit,
      vy: -88,
      life: 0.85,
      maxLife: 0.85,
    });
    this.spawnParticles(dummy.x, dummy.y - 46, '#fde68a', crit ? 14 : 8, 'spark', dummy.z ?? 0);
  }

  private updateAoeZones(dt: number) {
    for (let i = this.aoeZones.length - 1; i >= 0; i--) {
      const z = this.aoeZones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.aoeZones.splice(i, 1);
        continue;
      }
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
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.42;
        const dummy = this.visibleProps().find((pr) => pr.kind === 'trainingDummy');
        if (dummy && Math.hypot(dummy.x - z.x, ((dummy.z ?? 0) - z.z) * 1.2) <= z.radius) {
          this.hitDummy(dummy, z.damagePerTick);
        }
      }
    }
  }

  private setMoveLabel(name: string) {
    this.lastMoveName = name;
    this.lastMoveTimer = 1.6;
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
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        vz: (Math.random() - 0.5) * 120,
        size: kind === 'spark' ? 4 : 5,
        color,
        alpha: 1,
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
        gravity: 620,
        kind,
      });
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.6;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.vz) pt.z = (pt.z ?? 0) + pt.vz * dt;
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life -= dt;
      fn.y += fn.vy * dt;
      fn.vy *= 0.94;
      if (fn.life <= 0) this.floatingNumbers.splice(i, 1);
    }
  }

  private render() {
    const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const stats = this.heroStats[this.player.hero];

    const state: Hd2dRenderState = {
      worldTime: this.worldTime,
      cameraX: this.cameraX,
      shakeX: sx,
      shakeY: sy,
      player: this.player,
      heroAuraColor: stats.weaponAuraColor,
      enemies: [],
      campNpcs: this.buildCampNpcs(),
      afterimages: this.afterimages,
      props: this.visibleProps(),
      projectiles: [],
      orbs: [],
      groundLoot: [],
      particles: this.particles,
      slashArcs: this.slashArcs,
      floatingNumbers: this.floatingNumbers,
      aoeZones: this.aoeZones,
      ultimateStrikes: [],
      ultFlash: null,
      aimOverlay: null,
      bellShockwave: null,
      indoorBlend: this.indoorBlend,
      indoorFocusX: this.indoorFocusX,
      indoorShopIndex: this.activeIndoorShopIdx,
      cameraZoomPunch: this.camPunch,
      cameraFocusX: this.player.x,
      cameraFocusZ: this.player.z,
      envState: this.envState,
      heroEquipment: resolveEquipmentVisualFromSave(this.save, 'alina', stats.weaponAuraColor),
    };
    this.envState.step(0.016);
    this.renderer.renderFrame(state);
  }
}
