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

export type StageTheme =
  | 'tollhouse'
  | 'granary'
  | 'watchtower'
  | 'abbey'
  | 'kiln'
  | 'caveApproach';

export type StageRank = 'S' | 'A' | 'B' | 'C';

export interface StageConfig {
  id: string;
  index: number;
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
  isFinalApproach?: boolean;
  isContract?: boolean;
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
  clearedStages: string[];
  allocatedAttributes: Record<HeroId, HeroAttributes>;
  weaponTiers: Record<HeroId, number>;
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
  unlockedStageIndex: number;
  bestRanks: Record<string, StageRank>;
  totalEnemiesDefeated: number;
  highestCombo: number;
  completedFinale: boolean;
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
  zoneBanner: string | null;
  goIndicator: boolean;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  interactPrompt: string | null;
  level: number;
  xp: number;
  xpToNext: number;
  unspentStatPoints: number;
  unspentSkillPoints: number;
  recentToast: string | null;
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
  hitFlash: number;
  slowTimer: number;
  burnTimer: number;
  stunTimer?: number;
  animTime: number;
  phase: number;
  zoneIndex: number;
  hasDealtHit: boolean;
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
  kind: 'chest' | 'ore' | 'crate' | 'herb' | 'campfire' | 'portal' | 'relic' | 'caveMouth' | 'bellCache';
  x: number;
  y: number;
  z?: number;
  hp: number;
  maxHp: number;
  opened: boolean;
  glowPhase: number;
  hitFlash: number;
  label?: string;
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
  style?: 'crescent' | 'heavy' | 'launcher' | 'plunge' | 'cross';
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
