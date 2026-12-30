export type HeroId = 'alina' | 'sareth' | 'garren' | 'vespera';

export type GameScreen =
  | 'TITLE'
  | 'TOWN'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'PROLOGUE_FINALE';

export type GearRarity = 'Common' | 'Rare' | 'Epic' | 'Relic';
export type GearSlot = 'weapon' | 'armor' | 'ring' | 'charm';

export type MaterialId = 'silverveinIron' | 'saltLinen' | 'relicScrap' | 'ancientBronze';

// Plot-accurate Counterfeit / Alchemical Bronze Bells that shatter permanently after a single toll
export type ArtificialBellId =
  | 'stillchime'
  | 'sunderToller'
  | 'tideknell'
  | 'hollowChime'
  | 'curfewBell';

export interface ArtificialBellDefinition {
  id: ArtificialBellId;
  name: string;
  subtitle: string;
  imitatedLaw: string;
  accentColor: string;
  glowColor: string;
  craftGold: number;
  buyGold: number;
  materials: Partial<Record<MaterialId, number>>;
  unlockOutpostLevel: number;
  effectSummary: string;
  shatterLore: string;
}

export interface OutpostCommission {
  id: string;
  title: string;
  clientName: string;
  clientRole: string;
  dialogue: string;
  requirementText: string;
  kind: 'enemies' | 'combo' | 'material' | 'stageClear' | 'bellsShattered';
  targetCount: number;
  materialId?: MaterialId;
  stageId?: string;
  stampsGranted: number;
  rewardGold: number;
  rewardBell?: { id: ArtificialBellId; count: number };
  rewardMaterial?: { id: MaterialId; count: number };
  unlockStageReq?: number;
  minOutpostLevel?: number;
  repeatable?: boolean;
  rotationGroup?: 'A' | 'B' | 'C';
  category?: 'Story Errand' | 'Trial Bounty' | 'Supply Run' | 'Secret Vault';
}

export interface HeroAttributes {
  strength: number;
  agility: number;
  vitality: number;
  resonance: number;
}

export interface EquipmentStats {
  strength?: number;
  agility?: number;
  vitality?: number;
  resonance?: number;
  atk?: number;
  maxHp?: number;
  def?: number;
  critChance?: number;
  xpBonus?: number;
  lifesteal?: number;
  linkBonus?: number;
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  level: number;
  stats: EquipmentStats;
  sellValue: number;
  flavor: string;
}

export interface HeroProfile {
  id: HeroId;
  name: string;
  title: string;
  faction: string;
  role: string;
  weaponName: string;
  skillName: string;
  skillDesc: string;
  aoeName: string;
  aoeDesc: string;
  ultName: string;
  ultDesc: string;
  accentColor: string;
  baseAttributes: HeroAttributes;
  autoGrowth: Partial<HeroAttributes>;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  baseCrit: number;
  moveSpeed: number;
}

export interface ComputedHeroStats {
  attributes: HeroAttributes;
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  critChance: number;
  xpBonus: number;
  lifesteal: number;
  linkBonus: number;
  skillPowerBonus: number;
  bellPowerBonus: number;
  moveSpeed: number;
  weaponTier: number;
  weaponAuraColor: string;
}

export interface SkillDefinition {
  id: string;
  name: string;
  branch: 'Vanguard' | 'Salvage' | 'Tactics';
  maxRank: number;
  description: string;
  effectPerRank: string;
}

export interface MealRecipe {
  id: string;
  name: string;
  description: string;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  rationsGranted: number;
  permanentBonus: {
    maxHp?: number;
    strength?: number;
    agility?: number;
    vitality?: number;
    resonance?: number;
  };
}

export interface ForgeTier {
  tier: number;
  titleSuffix: string;
  atkBonus: number;
  critBonus: number;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  auraColor: string;
}

export type ResonanceSocketId =
  | 'cinderEdge'
  | 'stillchimeCore'
  | 'vaelorWard'
  | 'echoSiphon'
  | 'stormFletch'
  | 'sovereignSeal';

export interface ResonanceSocketDef {
  id: ResonanceSocketId;
  name: string;
  subtitle: string;
  accentColor: string;
  echoCost: number;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  effectSummary: string;
  bonuses: {
    atk?: number;
    critChance?: number;
    maxHp?: number;
    def?: number;
    skillPowerBonus?: number;
    lifesteal?: number;
    linkBonus?: number;
  };
}

export interface MoveListEntry {
  id: string;
  name: string;
  input: string;
  category: 'Core Combo' | 'Heavy Branch' | 'Aerial & Dodge' | 'Counter & Bell';
  hero?: HeroId;
  summary: string;
}

export interface BestiaryEntry {
  kind: EnemyKind;
  name: string;
  category: 'Ruin Foe' | 'Ranged' | 'Heavy / Shield' | 'Boss';
  region: string;
  threatNote: string;
  counterTip: string;
}

export type StageTheme =
  | 'camp'
  | 'tollhouse'
  | 'granary'
  | 'watchtower'
  | 'abbey'
  | 'kiln'
  | 'scar'
  | 'caveApproach';

export type WeatherKind = 'breeze' | 'rain' | 'snow' | 'mist' | 'embers';

export type CampNpcKind = 'smith' | 'brasswright' | 'cook' | 'quartermaster';

export interface CampNpcEntity {
  id: string;
  name: string;
  role: string;
  kind: CampNpcKind | HeroId;
  isHero?: boolean;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  stationTab?: 'chapters' | 'bells' | 'outpost' | 'party' | 'forge' | 'hearth' | 'codex';
  promptLabel?: string;
}

export type StageRank = 'S' | 'A' | 'B' | 'C';
export type RunDifficulty = 'normal' | 'veteran' | 'ascendant';

export interface StageConfig {
  id: string;
  index: number;
  act?: 1 | 2 | 3;
  chapterLabel: string;
  name: string;
  region: string;
  recommendedLevel: number;
  length: number;
  theme: StageTheme;
  description: string;
  storyExcerpt: string;
  bossName: string;
  bossTitle: string;
  bossKind?: EnemyKind;
  enemyPool?: EnemyKind[];
  materialRewards: MaterialId[];
  relicId: string;
  relicName: string;
  recruitsHero?: HeroId;
  secretRoomCount?: number;
  isFinalApproach?: boolean;
  isContract?: boolean;
  isBossRush?: boolean;
  isTraining?: boolean;
  unlockStageReq?: number;
}

export interface LoreEntry {
  id: string;
  title: string;
  category: string;
  unlockRequirement?: string;
  body: string;
}

export interface SaveData {
  version: number;
  level: number;
  xp: number;
  statPoints: number;
  skillPoints: number;
  gold: number;
  salvageEchoes: number;
  rations: number;
  maxRations: number;
  materials: Record<MaterialId, number>;
  artificialBells: Record<ArtificialBellId, number>;
  equippedBell: ArtificialBellId;
  totalBellsShattered: number;
  outpostStamps: number;
  completedCommissions: string[];
  boardRotation?: number;
  commissionCompletions?: Record<string, number>;
  clearedStages: string[];
  allocatedAttributes: Record<HeroId, HeroAttributes>;
  weaponTiers: Record<HeroId, number>;
  weaponSockets: Record<HeroId, ResonanceSocketId | null>;
  skills: Record<string, number>;
  equipped: Record<HeroId, Record<GearSlot, string | null>>;
  inventory: EquipmentItem[];
  mealsCooked: Record<string, number>;
  permanentBonuses: {
    maxHp: number;
    strength: number;
    agility: number;
    vitality: number;
    resonance: number;
  };
  relicsFound: string[];
  discoveredLoreIds?: string[];
  unlockedStageIndex: number;
  bestRanks: Record<string, StageRank>;
  totalEnemiesDefeated: number;
  highestCombo: number;
  completedFinale: boolean;
  completedTraining?: boolean;
  metCompanions?: HeroId[];
  /** Volume VI — Echoes: optional sparse persistent environmental state (versioned, safe default if absent). */
  persistentWorld?: import('./PersistentWorldState').SerializedPersistentWorld;
  /** Volume VI Phase III-B: optional analytical environmental recovery state (safe default if absent). */
  environmentalRecovery?: import('./EnvironmentalRecovery').SerializedRecoveryState;
}

export interface StageRunSummary {
  stageId: string;
  stageName: string;
  victory: boolean;
  isFinalApproach: boolean;
  clearTimeSec: number;
  maxCombo: number;
  enemiesDefeated: number;
  chestsOpened: number;
  totalChests: number;
  echoesAbsorbed: number;
  goldEarned: number;
  xpEarned: number;
  levelsGained: number;
  damageTaken: number;
  rank: StageRank;
  materialsFound: Partial<Record<MaterialId, number>>;
  lootDrops: EquipmentItem[];
  relicRecovered: string | null;
  bellsUsed: Partial<Record<ArtificialBellId, number>>;
  bellFound: ArtificialBellId | null;
  newlyRecruitedHero?: HeroId | null;
  loreFound?: number;
  secretsFound?: number;
  totalSecrets?: number;
}

export interface HudSnapshot {
  activeHero: HeroId;
  hp: Record<HeroId, number>;
  maxHp: Record<HeroId, number>;
  mp: Record<HeroId, number>;
  maxMp: Record<HeroId, number>;
  linkCooldown: number;
  linkChain: number;
  aoeCooldown: number;
  ultCharge: number;
  comboCount: number;
  comboTimer: number;
  rations: number;
  equippedBell: ArtificialBellId;
  artificialBells: Record<ArtificialBellId, number>;
  bellCooldown: number;
  bellBuffTimer: number;
  bellBuffLabel: string | null;
  stageGold: number;
  stageEchoes: number;
  stageProgress: number;
  playerDepthPct: number;
  inBalconyZone: boolean;
  styleRank: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | null;
  lastMoveName: string | null;
  counterReady: boolean;
  comboBranchHint: string | null;
  zoneBanner: string | null;
  goIndicator: boolean;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
    posture: number;
    maxPosture: number;
    brokenTimer: number;
    telegraphKind?: 'gold' | 'crimson';
  } | null;
  interactPrompt: string | null;
  alchemyState?: {
    borrowedResonance: number;
    reagents: { heartwood_resin: number; cinder_ash: number; copper_filings: number };
    preparations: { fracturing_charge: number; conductive_oil: number; stabilizing_salve: number };
    armedPreparation: 'fracturing_charge' | 'conductive_oil' | 'stabilizing_salve' | null;
  };
  level: number;
  xp: number;
  xpToNext: number;
  unspentStatPoints: number;
  unspentSkillPoints: number;
  recentToast: string | null;
  keysHeld?: number;
  secretsFound?: number;
  totalSecrets?: number;
  currentRoomName?: string | null;
  loreDiscoveredInStage?: number;
  usingGamepad?: boolean;
  volumetricBenchmark?: {
    available: boolean;
    volumetricAvailable?: boolean;
    enabled: boolean;
    fps: number;
    medianMs: number;
    p95Ms: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    voxelCount: number;
    voxelDrawCalls: number;
    voxelMeshMs: number;
    carvedVoxels?: number;
    activeDebris?: number;
    settledDebris?: number;
    maxDebrisCap?: number;
    pathBendDeg?: number;
    alinaMode?: 'classic' | 'hdSprite' | 'voxel' | 'hybrid' | 'foundry';
    inspectCamera?: boolean;
    inspectDistance?: number;
    inspectRotationDeg?: number;
    inspectAutoRotate?: boolean;
    inspectLighting?: 'gameplay' | 'neutral';
    slowCombat?: boolean;
    inspectPreviewAnim?: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge';
    groundingDebug?: boolean;
    charTris?: number;
    charMeshes?: number;
    charAnimMs?: number;
    charTexRes?: number;
    envActiveCells?: number;
    envScorchedCells?: number;
    sparkBursts?: number;
    performanceSetting?: 'auto' | 'potato' | 'low' | 'balanced' | 'high';
    performanceProfile?: 'potato' | 'low' | 'balanced' | 'high';
    performanceReason?: string;
    pixelRatio?: number;
    shadowMapSize?: number;
    postProcessing?: 'off' | 'bloom' | 'full';
    benchRecording?: boolean;
    benchScenario?: string;
    benchSamples?: number;
    benchSavedCount?: number;
  } | null;
  training?: {
    drills: Array<{ id: string; title: string; kbHint: string; gpHint: string; done: boolean }>;
    allComplete: boolean;
  } | null;
}

// High-Detail 64x64+ HD-2D Simulation Enemy Roster
export type EnemyKind =
  | 'brigand'
  | 'wisp'
  | 'ghoul'
  | 'deserter'
  | 'husk'
  | 'automaton'
  | 'crossbowman'
  | 'collegiumAcolyte'
  | 'shieldbearer'
  | 'fenLeech'
  | 'bellCultist'
  | 'wraith'
  | 'bossBrigand'
  | 'bossHound'
  | 'bossWarden'
  | 'bossBrute'
  | 'bossStalker'
  | 'bossInquisitor';

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
}

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'heavy1'
  | 'heavy2'
  | 'heavyFinisher'
  | 'dashAttack'
  | 'counterStrike'
  | 'launcher'
  | 'airAttack'
  | 'plunge'
  | 'skill'
  | 'aoeCast'
  | 'ultCast'
  | 'bellCast'
  | 'dash'
  | 'hurt'
  | 'linkEntry';

export interface PlayerEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  grounded: boolean;
  jumpsRemaining: number;
  airDashesRemaining: number;
  coyoteTimer: number;
  hero: HeroId;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  comboStep: number;
  airComboStep: number;
  comboWindow: number;
  invulnTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  hitIdsThisSwing: Set<number>;
  animTime: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  isElite?: boolean;
  shielded?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  atk: number;
  xpValue: number;
  goldValue: number;
  echoCount: number;
  grounded: boolean;
  state: 'idle' | 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'dead';
  stateTimer: number;
  attackPattern: number;
  lastAttackAnim?: 'attack' | 'volley' | 'shockwave';
  hitFlash: number;
  slowTimer: number;
  burnTimer: number;
  stunTimer?: number;
  animTime: number;
  phase: number;
  zoneIndex: number;
  hasDealtHit: boolean;
  posture?: number;
  maxPosture?: number;
  brokenTimer?: number;
  telegraphKind?: 'gold' | 'crimson';
  aimLockX?: number;
  aimLockY?: number;
  aimLockZ?: number;
  /** Volume VI Phase IV-B: bounded Scavenger Brigand tactical cover & alert state. */
  alertState?: 'unaware' | 'suspicious' | 'engaged';
  holdingCover?: boolean;
  coverTargetId?: string;
  coverX?: number;
  coverZ?: number;
  coverDecisionTimer?: number;
  coverCommitTimer?: number;
}

export interface HeroAoeZone {
  id: number;
  hero: HeroId;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damagePerTick: number;
  color: string;
  secondaryColor: string;
}

export interface UltimateStrikeVisual {
  id: number;
  hero: HeroId;
  x: number;
  y: number;
  z: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  kind: 'solarPillar' | 'arrowStorm' | 'judgmentSword' | 'eclipseMeteor';
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  radius: number;
  damage: number;
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitIds: Set<number>;
  kind?: 'arrow' | 'flame' | 'spark' | 'orb' | 'bolt' | 'echoBell';
  appliesBurn?: boolean;
  appliesSlow?: boolean;
  homing?: boolean;
  forceCrit?: boolean;
  unblockable?: boolean;
}

export interface SalvageOrb {
  id: number;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  age: number;
  value: number;
  hue: 'amber' | 'silver' | 'crimson';
}

export interface GroundLootDrop {
  id: number;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  item: EquipmentItem;
  age: number;
  collected: boolean;
}

export interface WorldProp {
  id: number;
  kind:
    | 'chest'
    | 'ore'
    | 'crate'
    | 'herb'
    | 'campfire'
    | 'portal'
    | 'relic'
    | 'caveMouth'
    | 'bellCache'
    | 'tollBell'
    | 'forgeStation'
    | 'bellKiln'
    | 'campHearth'
    | 'outpostBoard'
    | 'trainingDummy'
    | 'trailGate'
    | 'sideQuestKey'
    | 'secretDoor'
    | 'loreTablet'
    | 'resonanceTarget'
    | 'reagentPickup';
  x: number;
  y: number;
  z?: number;
  hp: number;
  maxHp: number;
  opened: boolean;
  glowPhase: number;
  hitFlash: number;
  wobbleTimer?: number;
  label?: string;
  loreId?: string;
  /** Stable identifier linking a mechanism (e.g. Toll-Bell) to a specific entrance. */
  doorId?: string;
  /** Stable target door identifier unlocked by this mechanism prop. */
  targetDoorId?: string;
  /** Volume V: stable target ID in ResonanceSimulation. */
  targetId?: string;
  /** Volume V: canonical VoxelMaterialId backing this target. */
  materialId?: number;
  /** Volume V: live transmutation state mirrored from ResonanceSimulation. */
  materialState?: 'intact' | 'brittle' | 'conducting' | 'amplifying' | 'desiccated' | 'charged' | 'fractured';
  /** Volume V Phase II: marks conductive iron vs non-transmutable marker visually. */
  transmutable?: boolean;
  /** Volume VI Phase II (Battle Scars): deterministic damage severity & subtle seam mark. */
  damageSeverity?: 'intact' | 'minor' | 'moderate' | 'severe' | 'destroyed';
  scarSeed?: number;
  resonanceSeam?: boolean;
  localImpactX?: number;
  localImpactY?: number;
  localImpactDir?: -1 | 1;
  /** Volume VI Phase IV-B: mirrored authoritative recovery presentation fields. */
  residueIntensity?: number;
  debrisIntensity?: number;
  seamIntensity?: number;
  vegetationStage?: 'healthy' | 'disturbed' | 'flattened' | 'desiccated' | 'recovering' | 'restored';
  /** Volume V Phase III-B: reagent pickup identifier & kind. */
  pickupId?: string;
  reagentId?: 'heartwood_resin' | 'cinder_ash' | 'copper_filings';
  requiresKey?: boolean;
  /** Entrance stays sealed by Brasswright resonance until its linked Toll-Bell is rung. */
  requiresBell?: boolean;
  /** Seal lifted (distinct from `opened` visual state and `discovered` progression credit). */
  unlocked?: boolean;
  /** Secret discovery credit awarded (guaranteed at most once per entrance). */
  discovered?: boolean;
  roomKind?: 'alcove' | 'vault' | 'crypt';
  roomLabel?: string;
}

export interface Particle {
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'dust' | 'ring' | 'ember' | 'shard' | 'bellWave';
  rot?: number;
  vRot?: number;
}

export interface SlashArc {
  x: number;
  y: number;
  z?: number;
  radiusX: number;
  radiusY: number;
  startAngle: number;
  endAngle: number;
  facing: 1 | -1;
  color: string;
  coreColor: string;
  glowColor?: string;
  life: number;
  maxLife: number;
  thickness: number;
  style?: 'crescent' | 'heavy' | 'launcher' | 'plunge' | 'cross' | 'spin' | 'counter';
}

export interface FloatingNumber {
  x: number;
  y: number;
  z?: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  z?: number;
  facing: 1 | -1;
  hero: HeroId;
  action: PlayerAction;
  alpha: number;
  tint: string;
}
