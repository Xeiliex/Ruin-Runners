import { assetUrl } from './assetUrl';
import type {
  ArtificialBellDefinition,
  ArtificialBellId,
  BestiaryEntry,
  EquipmentItem,
  EquipmentStats,
  ForgeTier,
  GearRarity,
  GearSlot,
  HeroId,
  HeroProfile,
  LoreEntry,
  MaterialId,
  MealRecipe,
  MoveListEntry,
  OutpostCommission,
  ResonanceSocketDef,
  ResonanceSocketId,
  SkillDefinition,
  StageConfig,
} from './types';

export const ASSETS = {
  tacticsBellSheet: assetUrl('/assets/aistudio/Gemini_Generated_Image_bu1azsbu1azsbu1a_6aff062f.jpeg'),
  npcPortraits: {
    smith: assetUrl('/assets/portraits/npc-smith.png'),
    brasswright: assetUrl('/assets/portraits/npc-brasswright.png'),
    cook: assetUrl('/assets/portraits/npc-cook.png'),
    quartermaster: assetUrl('/assets/portraits/npc-quartermaster.png'),
  },
};

export const HERO_ORDER: HeroId[] = ['alina', 'sareth', 'garren', 'vespera'];

export type PartyProgressInput =
  | boolean
  | {
      completedFinale?: boolean;
      unlockedStageIndex?: number;
      clearedStages?: string[];
    };

/**
 * Progressive story party recruitment:
 * - Ruin I (Start): Alina
 * - After Ruin II (Sunken Granary): Sareth joins
 * - After Ruin IV (Drowned Abbey): Ser Garren joins
 * - After Ruin VI (Oakhaven Cellars) or Finale: Vespera joins (full 4-hero squad!)
 */
export function playableHeroes(progress: PartyProgressInput): readonly HeroId[] {
  if (typeof progress === 'boolean') {
    return progress ? HERO_ORDER : ['alina'];
  }
  if (progress.completedFinale) return HERO_ORDER;
  const unlockedIdx = progress.unlockedStageIndex ?? 0;
  const cleared = progress.clearedStages ?? [];
  const roster: HeroId[] = ['alina'];
  if (unlockedIdx >= 2 || cleared.includes('sunken-granary')) roster.push('sareth');
  if (unlockedIdx >= 4 || cleared.includes('drowned-abbey')) roster.push('garren');
  if (unlockedIdx >= 6 || cleared.includes('oakhaven-cellars')) roster.push('vespera');
  return roster;
}

export const ARTIFICIAL_BELL_ORDER: ArtificialBellId[] = [
  'stillchime',
  'sunderToller',
  'tideknell',
  'hollowChime',
  'curfewBell',
];

export const ARTIFICIAL_BELLS: Record<ArtificialBellId, ArtificialBellDefinition> = {
  stillchime: {
    id: 'stillchime',
    name: 'Glass-Bronze Stillchime',
    subtitle: 'Counterfeit Chrono-Casting · Single-Use',
    imitatedLaw: 'Flawed Imitation of Time',
    accentColor: '#38bdf8',
    glowColor: '#e0f2fe',
    craftGold: 55,
    buyGold: 85,
    materials: { silverveinIron: 1, relicScrap: 1 },
    unlockOutpostLevel: 1,
    effectSummary:
      'Freezes enemy momentum across the screen (75% Slow for 5.5s, cancels enemy windups) and grants +25% Party Crit for 6s. Shatters on toll.',
    shatterLore:
      'Quenched in salt-brine to mimic pre-Collapse acoustic stasis. One clear strike stalls every heartbeat nearby before the brittle bronze spiderwebs into dust.',
  },
  sunderToller: {
    id: 'sunderToller',
    name: 'Cracked Sunder-Toller',
    subtitle: 'Foundry Concussion Bell · Single-Use',
    imitatedLaw: 'Flawed Imitation of Cataclysm',
    accentColor: '#f97316',
    glowColor: '#fef08a',
    craftGold: 65,
    buyGold: 98,
    materials: { silverveinIron: 2, ancientBronze: 1 },
    unlockOutpostLevel: 1,
    effectSummary:
      'Detonates a violent 360° acoustic shockwave dealing heavy Resonance AoE damage, shattering tower shields, and igniting all foes. Shatters on toll.',
    shatterLore:
      'Cast too thin by Valen siege-alchemists. Its clapper strikes only once—turning its own casing into white-hot shrapnel.',
  },
  tideknell: {
    id: 'tideknell',
    name: 'Salt-Silver Tideknell',
    subtitle: 'Fen-Mist Reliquary Chime · Single-Use',
    imitatedLaw: 'Flawed Imitation of Flood & Frost',
    accentColor: '#2dd4bf',
    glowColor: '#ccfbf1',
    craftGold: 70,
    buyGold: 105,
    materials: { saltLinen: 2, relicScrap: 1 },
    unlockOutpostLevel: 2,
    effectSummary:
      'Bathes the courtyard in cold silver mist, restoring 38% Max HP & +30 MP to all four companions while chilling nearby foes. Shatters on toll.',
    shatterLore:
      'Soldered with Drowned-March river silver. When rung, condensation freezes across the rim and snaps the bell cleanly in two.',
  },
  hollowChime: {
    id: 'hollowChime',
    name: 'Collegium Hollow-Chime',
    subtitle: 'Black-Vault Echo Casting · Single-Use',
    imitatedLaw: 'Flawed Imitation of Summoning',
    accentColor: '#c084fc',
    glowColor: '#f3e8ff',
    craftGold: 85,
    buyGold: 125,
    materials: { relicScrap: 2, ancientBronze: 1 },
    unlockOutpostLevel: 2,
    effectSummary:
      'Unleashes 5 homing phantom bronze bolts that seek & pierce foes across the ruin and immediately resets Link Swap cooldown. Shatters on toll.',
    shatterLore:
      'Banned by Oakhaven’s inquisitors because the bronze screams like a choir of drowned clerks in the split-second before it ruptures.',
  },
  curfewBell: {
    id: 'curfewBell',
    name: 'Iron-Choir Curfew Bell',
    subtitle: 'Heavy Over-Tempered Handbell · Single-Use',
    imitatedLaw: 'Flawed Imitation of Sovereign Ward',
    accentColor: '#fbbf24',
    glowColor: '#fef9c3',
    craftGold: 110,
    buyGold: 160,
    materials: { silverveinIron: 2, relicScrap: 1, ancientBronze: 2 },
    unlockOutpostLevel: 3,
    effectSummary:
      'Launches nearby enemies skyward for aerial juggles and wraps the crew in an Aegis Ward (3.5s Invulnerability & +35% Attack). Shatters on toll.',
    shatterLore:
      'Stamped with Cassian Vane’s early Foundry proof-mark. Even double-thick iron banding cannot keep mortal bronze from bursting under harmonic load.',
  },
};

export interface OutpostLevelMeta {
  level: number;
  name: string;
  stampsRequired: number;
  perkSummary: string;
  atkBonus: number;
  maxHpBonus: number;
  maxRationsBonus: number;
}

export const OUTPOST_LEVELS: OutpostLevelMeta[] = [
  {
    level: 1,
    name: 'Wayside Salvage Camp',
    stampsRequired: 0,
    perkSummary: 'Basic Forge, Camp Hearth & Brasswright Field Anvil (2 Artificial Bell molds)',
    atkBonus: 0,
    maxHpBonus: 0,
    maxRationsBonus: 0,
  },
  {
    level: 2,
    name: 'Silvervein Outpost',
    stampsRequired: 2,
    perkSummary: 'Unlocks Tideknell & Hollow-Chime molds, Old Fenn’s Exchange, +1 Max Ration, +15 Max HP',
    atkBonus: 3,
    maxHpBonus: 15,
    maxRationsBonus: 1,
  },
  {
    level: 3,
    name: 'Bellmarch Scavenger Guild',
    stampsRequired: 5,
    perkSummary: 'Unlocks Iron-Choir Curfew Bell mold, +6 Party ATK, +30 Max HP, 15% Curio Discount',
    atkBonus: 6,
    maxHpBonus: 30,
    maxRationsBonus: 1,
  },
  {
    level: 4,
    name: 'Free-Charter Brassworks',
    stampsRequired: 8,
    perkSummary: '+2 Max Rations, +10 Party ATK, +50 Max HP, +20% Artificial Bell Resonance',
    atkBonus: 10,
    maxHpBonus: 50,
    maxRationsBonus: 2,
  },
  {
    level: 5,
    name: 'Sovereign Ruin-Runner Hall',
    stampsRequired: 12,
    perkSummary: '+15 Party ATK, +75 Max HP, +3 Max Rations, Master Peddler Stock',
    atkBonus: 15,
    maxHpBonus: 75,
    maxRationsBonus: 3,
  },
  {
    level: 6,
    name: 'Bellmarch Acoustic Guild',
    stampsRequired: 16,
    perkSummary: '+22 Party ATK, +110 Max HP, +4 Max Rations, Act II/III Deep Vault Charter',
    atkBonus: 22,
    maxHpBonus: 110,
    maxRationsBonus: 4,
  },
  {
    level: 7,
    name: 'Grand Brasswright Sanctuary',
    stampsRequired: 22,
    perkSummary: 'Apex Frontier Stronghold · +32 Party ATK, +160 Max HP, +5 Max Rations',
    atkBonus: 32,
    maxHpBonus: 160,
    maxRationsBonus: 5,
  },
];

export function getOutpostLevel(stamps: number): OutpostLevelMeta {
  let current = OUTPOST_LEVELS[0];
  for (const tier of OUTPOST_LEVELS) {
    if (stamps >= tier.stampsRequired) current = tier;
  }
  return current;
}

export const OUTPOST_COMMISSIONS: OutpostCommission[] = [
  {
    id: 'comm_river_rats',
    title: 'Clear the Silvervein Approach',
    clientName: 'Quartermaster Mira',
    clientRole: 'Camp Supply Warden',
    dialogue:
      '“Wagons can’t even reach our campfires with brigands and cellar ghouls prowling the bend. Thin out fifteen of them and I’ll stamp your charter.”',
    requirementText: 'Defeat 15 Enemies across any Ruins',
    kind: 'enemies',
    targetCount: 15,
    stampsGranted: 1,
    rewardGold: 85,
    rewardBell: { id: 'stillchime', count: 1 },
  },
  {
    id: 'comm_fenn_iron',
    title: 'Lock-Plates for Old Fenn',
    clientName: 'Old Fenn',
    clientRole: 'Bellmarch Dockside Fence',
    dialogue:
      '“Every countinghouse in Bellmarch wants pre-war iron bolts on their cellar doors. Bring me four ingots of Salvaged Iron—no questions asked.”',
    requirementText: 'Deliver 4 Salvaged Iron (consumes material)',
    kind: 'material',
    materialId: 'silverveinIron',
    targetCount: 4,
    stampsGranted: 1,
    rewardGold: 120,
    rewardBell: { id: 'sunderToller', count: 1 },
  },
  {
    id: 'comm_orlan_test',
    title: 'Acoustic Fracture Field-Test',
    clientName: 'Master Orlan',
    clientRole: 'Disgraced Collegium Brasswright',
    dialogue:
      '“True Brasswright bells endure forever; our mortal alloys shatter on the first note. Ring and shatter two Artificial Bells in live combat and tell me how the harmonics decay!”',
    requirementText: 'Ring & Shatter 2 Artificial Bells in combat',
    kind: 'bellsShattered',
    targetCount: 2,
    stampsGranted: 2,
    rewardGold: 150,
    rewardMaterial: { id: 'ancientBronze', count: 2 },
  },
  {
    id: 'comm_link_cadence',
    title: 'Vaelor Vanguard Drills',
    clientName: 'Bounty Warden Vance',
    clientRole: 'Borderland Militia Scout',
    dialogue:
      '“Prove you can hold an 18-hit combo chain without dropping rhythm.”',
    requirementText: 'Reach an 18+ Hit Combo in any stage',
    kind: 'combo',
    targetCount: 18,
    stampsGranted: 2,
    rewardGold: 165,
    rewardBell: { id: 'tideknell', count: 2 },
  },
  {
    id: 'comm_relic_filigree',
    title: 'Collegium Smuggler’s Tithe',
    clientName: 'Scribe Elian',
    clientRole: 'Runaway Archive Clerk',
    dialogue:
      '“Oakhaven’s inquisitors burn any bronze ledger bearing Brasswright acoustic marks. Slip me four Engraved Relics so I can copy the inscriptions first.”',
    requirementText: 'Deliver 4 Engraved Relics (consumes material)',
    kind: 'material',
    materialId: 'relicScrap',
    targetCount: 4,
    stampsGranted: 2,
    rewardGold: 210,
    rewardBell: { id: 'hollowChime', count: 2 },
  },
  {
    id: 'comm_redgap_siege',
    title: 'Break the Redgap Outriders',
    clientName: 'Bounty Warden Vance',
    clientRole: 'Borderland Militia Scout',
    dialogue:
      '“Valen arbalests and shield-bulwarks have fortified the crossroad ruin. Drive them off in the Redgap Crossroad Siege skirmish!”',
    requirementText: 'Clear Skirmish I: Redgap Crossroad Siege',
    kind: 'stageClear',
    stageId: 'contract-redgap-siege',
    targetCount: 1,
    stampsGranted: 2,
    rewardGold: 260,
    rewardBell: { id: 'curfewBell', count: 2 },
  },
  {
    id: 'comm_slayer_veteran',
    title: 'Scourge of the Border Vaults',
    clientName: 'Quartermaster Mira',
    clientRole: 'Camp Supply Warden',
    dialogue:
      '“Word’s reached Bellmarch’s south gate—rival crews clear out when Alina’s banner shows up. Put sixty ruin foes in the dirt to cement our charter.”',
    requirementText: 'Defeat 60 Total Enemies across expeditions',
    kind: 'enemies',
    targetCount: 60,
    stampsGranted: 2,
    rewardGold: 320,
    rewardMaterial: { id: 'ancientBronze', count: 3 },
  },
  {
    id: 'comm_choir_hunt',
    title: 'Silence the Counterfeit Choir',
    clientName: 'Master Orlan',
    clientRole: 'Disgraced Collegium Brasswright',
    dialogue:
      '“An Iron Choir zealot is testing unstable black-bronze bells out in the Drowned Fens. Stop Inquisitor Morvain before he brings the marsh down!”',
    requirementText: 'Clear Skirmish III: Drowned Fen Choir Hunt',
    kind: 'stageClear',
    stageId: 'contract-choir-hunt',
    targetCount: 1,
    stampsGranted: 3,
    rewardGold: 420,
    rewardBell: { id: 'curfewBell', count: 3 },
  },
  {
    id: 'comm_kiln_trial',
    title: 'Rank IV Trial · Shattered Kiln',
    clientName: 'Master Bram',
    clientRole: 'Salvage Weaponsmith',
    dialogue:
      '“Those Foundry automatons in the deep kilns carry pre-Collapse bronze cores. Clear the Shattered Kiln Trial and we can socket real Resonance crystals!”',
    requirementText: 'Clear Skirmish IV: Trial of the Shattered Kiln',
    kind: 'stageClear',
    stageId: 'contract-shattered-kiln',
    targetCount: 1,
    stampsGranted: 2,
    rewardGold: 460,
    rewardMaterial: { id: 'ancientBronze', count: 3 },
  },
  {
    id: 'comm_combo_mastery',
    title: 'Rank IV Drill · Harmonized Cadence',
    clientName: 'Bounty Warden Vance',
    clientRole: 'Borderland Militia Scout',
    dialogue:
      '“Deflect enemy bolts, shatter Gold guard windows, and chain thirty clean strikes without breaking rhythm.”',
    requirementText: 'Reach a 30+ Hit Combo in any expedition',
    kind: 'combo',
    targetCount: 30,
    stampsGranted: 2,
    rewardGold: 420,
    rewardBell: { id: 'hollowChime', count: 3 },
  },
  {
    id: 'comm_vanguard_trial',
    title: 'Rank V Trial · Alderbrook Vanguard',
    clientName: 'Old Fenn',
    clientRole: 'Bellmarch Dockside Fence',
    dialogue:
      '“Iron Choir shock-troops set a perimeter outside Alderbrook Ridge. Break their vanguard gauntlet and earn the Sovereign Guild seal.”',
    requirementText: 'Clear Skirmish V: Alderbrook Vanguard Gauntlet',
    kind: 'stageClear',
    stageId: 'contract-alderbrook-gauntlet',
    targetCount: 1,
    stampsGranted: 3,
    rewardGold: 580,
    rewardBell: { id: 'curfewBell', count: 4 },
    unlockStageReq: 4,
    category: 'Trial Bounty',
  },
  {
    id: 'comm_skyspire_ascent',
    title: 'Clear the Sky-Spire Ramparts',
    clientName: 'Sareth',
    clientRole: 'Redgap Outrider',
    dialogue:
      '“Valen lookouts left stamped bronze up on the third parapet of Sky-Spire. Climb the vertical walkways, grab the vault key, and clear the ridge.”',
    requirementText: 'Clear Skirmish VI: Redgap Sky-Spire Ascent',
    kind: 'stageClear',
    stageId: 'contract-skyspire',
    targetCount: 1,
    stampsGranted: 2,
    rewardGold: 480,
    rewardBell: { id: 'hollowChime', count: 3 },
    unlockStageReq: 3,
    category: 'Trial Bounty',
  },
  {
    id: 'comm_boss_rush_triad',
    title: 'Gauntlet of the Four Wardens',
    clientName: 'Master Bram',
    clientRole: 'Salvage Weaponsmith',
    dialogue:
      '“Take down all four ruin champions back-to-back in the Foundry Sanctum. Break that line and I’ll stamp three wax seals myself.”',
    requirementText: 'Clear Skirmish VII: Bell-Tower Boss Gauntlet',
    kind: 'stageClear',
    stageId: 'contract-boss-rush',
    targetCount: 1,
    stampsGranted: 3,
    rewardGold: 650,
    rewardBell: { id: 'curfewBell', count: 4 },
    unlockStageReq: 2,
    category: 'Trial Bounty',
  },
  {
    id: 'comm_underhall_deep',
    title: 'Key to the Under-Hall',
    clientName: 'Old Fenn',
    clientRole: 'Bellmarch Dockside Fence',
    dialogue:
      '“Something older than the Republic hums beneath Alderbrook’s cave. Break into the Under-Hall of the Stillbell and bring word of the First-Age Clapper.”',
    requirementText: 'Clear Ruin VII: Under-Hall of the Stillbell',
    kind: 'stageClear',
    stageId: 'underhall-stillbell',
    targetCount: 1,
    stampsGranted: 3,
    rewardGold: 640,
    rewardMaterial: { id: 'ancientBronze', count: 4 },
    unlockStageReq: 4,
    category: 'Secret Vault',
  },
  {
    id: 'comm_repeat_iron_levy',
    title: 'Repeating · Salvaged Iron Levy',
    clientName: 'Master Bram',
    clientRole: 'Salvage Weaponsmith',
    dialogue:
      '“Always short on rivets and quenching bars. Drop off three bars of Salvaged Iron whenever the notice flips to my mark.”',
    requirementText: 'Deliver 3 Salvaged Iron (repeatable · rotates)',
    kind: 'material',
    materialId: 'silverveinIron',
    targetCount: 3,
    stampsGranted: 1,
    rewardGold: 110,
    rewardBell: { id: 'stillchime', count: 1 },
    repeatable: true,
    rotationGroup: 'A',
    category: 'Supply Run',
  },
  {
    id: 'comm_repeat_salt_rations',
    title: 'Repeating · Hearth Linen & Salt',
    clientName: 'Hearth-Cook Mara',
    clientRole: 'Camp Provisions',
    dialogue:
      '“Rain-soaked scouts go through salt-linen twice as fast! Fetch three bundles and I’ll slip a fresh Tideknell into your pack.”',
    requirementText: 'Deliver 3 Dry Provisions (repeatable · rotates)',
    kind: 'material',
    materialId: 'saltLinen',
    targetCount: 3,
    stampsGranted: 1,
    rewardGold: 120,
    rewardBell: { id: 'tideknell', count: 1 },
    repeatable: true,
    rotationGroup: 'B',
    category: 'Supply Run',
  },
  {
    id: 'comm_repeat_relic_survey',
    title: 'Repeating · Relic Filigree Purchase',
    clientName: 'Old Fenn',
    clientRole: 'Bellmarch Dockside Fence',
    dialogue:
      '“Collectors in Oakhaven pay steep silver for intact filigree—bring two Engraved Relics and I’ll trade you Old-Age Bronze right off the scale.”',
    requirementText: 'Deliver 2 Engraved Relics (repeatable · rotates)',
    kind: 'material',
    materialId: 'relicScrap',
    targetCount: 2,
    stampsGranted: 1,
    rewardGold: 185,
    rewardMaterial: { id: 'ancientBronze', count: 1 },
    unlockStageReq: 1,
    repeatable: true,
    rotationGroup: 'C',
    category: 'Supply Run',
  },
];

export const MATERIAL_META: Record<
  MaterialId,
  { name: string; color: string; shortDesc: string }
> = {
  silverveinIron: {
    name: 'Salvaged Iron',
    color: '#cbd5e1',
    shortDesc: 'Rusted ingots and lock-plates pried from borderland ruins.',
  },
  saltLinen: {
    name: 'Dry Provisions',
    color: '#93c5fd',
    shortDesc: 'Road-salted rations and clean bandages packed between ruins.',
  },
  relicScrap: {
    name: 'Engraved Relics',
    color: '#5eead4',
    shortDesc: 'Pre-Collapse silver filigree fetched for good coin in Bellmarch.',
  },
  ancientBronze: {
    name: 'Old-Age Bronze',
    color: '#fbbf24',
    shortDesc: 'Resonant pre-war scrap melted down to cast single-use Artificial Bells.',
  },
};

export const HERO_PROFILES: Record<HeroId, HeroProfile> = {
  alina: {
    id: 'alina',
    name: 'Alina',
    title: 'Borderland Ruin-Salvager',
    faction: 'Independent Crew',
    role: 'Vanguard · Sword & Spark',
    weaponName: 'Road-Steel Longsword',
    skillName: 'Cinder Lunge',
    skillDesc:
      'Channels a flint-ember spark along her blade for a lunging horizontal cleave that staggers ruin foes.',
    aoeName: 'Cinderbreak Crucible',
    aoeDesc:
      'Slams her ignited blade into the courtyard, erupting a searing 3D ember ring that launches foes, breaks shields, and burns inside the zone.',
    ultName: 'Dawn-Spark Overdrive',
    ultDesc:
      'Blitzed 7-strike golden resonance omni-slash across surrounding foes culminating in a towering Solar Pillar detonation.',
    accentColor: '#d9a441',
    baseAttributes: { strength: 10, agility: 11, vitality: 10, resonance: 10 },
    autoGrowth: { strength: 1, agility: 1 },
    baseHp: 118,
    baseMp: 64,
    baseAtk: 14,
    baseDef: 6,
    baseCrit: 11,
    moveSpeed: 315,
  },
  sareth: {
    id: 'sareth',
    name: 'Sareth',
    title: 'Ex-Valen Scout & Tracker',
    faction: 'Redgap Outrider',
    role: 'Ranger · High Agility',
    weaponName: 'Ironback Recurve',
    skillName: 'Volley of Redgap',
    skillDesc:
      'Leaps backward and fires a fanned 5-arrow piercing volley with high Agility critical scaling.',
    aoeName: 'Rain of Thorns',
    aoeDesc:
      'Lofts a whistling flare that rains emerald broadheads and snare brambles over a target 3D zone, slowing foes by 60% and dealing rapid hits.',
    ultName: 'Tempest of Ironback',
    ultDesc:
      'Vaults skyward and unleashes an 18-arrow cyclone barrage across the entire courtyard with guaranteed critical strikes.',
    accentColor: '#4ade80',
    baseAttributes: { strength: 8, agility: 14, vitality: 8, resonance: 8 },
    autoGrowth: { agility: 2 },
    baseHp: 98,
    baseMp: 60,
    baseAtk: 12,
    baseDef: 5,
    baseCrit: 16,
    moveSpeed: 355,
  },
  garren: {
    id: 'garren',
    name: 'Ser Garren',
    title: 'Disgraced Knight of Vaelor',
    faction: 'Ex-Crown of Caelum',
    role: 'Armored Knight · High Strength',
    weaponName: 'Vaelor Broadsword',
    skillName: 'Shield-Breaker Slam',
    skillDesc:
      'Charges forward behind his steel-rimmed kite shield, shattering enemy guard before a heavy cleave.',
    aoeName: 'Bastion of Vaelor',
    aoeDesc:
      'Raises a consecrated steel-gold rampart circle that blasts enemies back, shatters shields, pulses damage, and grants +45% DEF inside.',
    ultName: 'Sovereign Judgment',
    ultDesc:
      'Calls down 5 colossal 3D Caelum Sword-Pillars of Light across the battlefield, stunning all enemies and healing the party for 25% HP.',
    accentColor: '#93c5fd',
    baseAttributes: { strength: 14, agility: 7, vitality: 15, resonance: 6 },
    autoGrowth: { strength: 1, vitality: 1 },
    baseHp: 156,
    baseMp: 54,
    baseAtk: 16,
    baseDef: 11,
    baseCrit: 8,
    moveSpeed: 282,
  },
  vespera: {
    id: 'vespera',
    name: 'Vespera',
    title: 'Runaway Fire-Binder',
    faction: 'Ex-Oakhaven Collegium',
    role: 'Sorcerer · Pyromancy',
    weaponName: 'Curved Ritual Seax',
    skillName: 'Ember Barrage',
    skillDesc:
      'Hurls surging waves of crimson-orange hellfire that pierce enemy ranks and leave targets burning.',
    aoeName: 'Hellfire Vortex',
    aoeDesc:
      'Conjures a swirling crimson-violet firestorm at her target point that gravitationally pulls surrounding foes inward while incinerating them.',
    ultName: 'Eclipse Cataclysm',
    ultDesc:
      'Tears open a forbidden Collegium eclipse, bombarding the courtyard with hellfire meteors and erupting magma-violet pillars.',
    accentColor: '#f97316',
    baseAttributes: { strength: 7, agility: 11, vitality: 7, resonance: 16 },
    autoGrowth: { resonance: 2 },
    baseHp: 88,
    baseMp: 82,
    baseAtk: 13,
    baseDef: 4,
    baseCrit: 14,
    moveSpeed: 328,
  },
};

export const FORGE_TIERS: ForgeTier[] = [
  {
    tier: 1,
    titleSuffix: 'Scavenged',
    atkBonus: 0,
    critBonus: 0,
    goldCost: 0,
    materials: {},
    auraColor: '#d9a441',
  },
  {
    tier: 2,
    titleSuffix: 'Silvervein',
    atkBonus: 11,
    critBonus: 4,
    goldCost: 95,
    materials: { silverveinIron: 3 },
    auraColor: '#93c5fd',
  },
  {
    tier: 3,
    titleSuffix: 'Relic-Honed',
    atkBonus: 25,
    critBonus: 8,
    goldCost: 210,
    materials: { silverveinIron: 4, relicScrap: 3 },
    auraColor: '#5eead4',
  },
  {
    tier: 4,
    titleSuffix: 'Kiln-Tempered',
    atkBonus: 44,
    critBonus: 13,
    goldCost: 380,
    materials: { relicScrap: 5, ancientBronze: 2 },
    auraColor: '#f97316',
  },
  {
    tier: 5,
    titleSuffix: 'Old-Age Masterwork',
    atkBonus: 68,
    critBonus: 18,
    goldCost: 640,
    materials: { relicScrap: 7, ancientBronze: 4 },
    auraColor: '#fbbf24',
  },
  {
    tier: 6,
    titleSuffix: 'Caelum-Tempered',
    atkBonus: 98,
    critBonus: 22,
    goldCost: 980,
    materials: { silverveinIron: 8, relicScrap: 9, ancientBronze: 6 },
    auraColor: '#60a5fa',
  },
  {
    tier: 7,
    titleSuffix: 'Brasswright-Cast',
    atkBonus: 136,
    critBonus: 26,
    goldCost: 1480,
    materials: { saltLinen: 8, relicScrap: 12, ancientBronze: 9 },
    auraColor: '#c084fc',
  },
  {
    tier: 8,
    titleSuffix: 'Stillbell-Resonant',
    atkBonus: 185,
    critBonus: 32,
    goldCost: 2200,
    materials: { silverveinIron: 12, relicScrap: 16, ancientBronze: 14 },
    auraColor: '#fef08a',
  },
];

export const RESONANCE_SOCKET_ORDER: ResonanceSocketId[] = [
  'cinderEdge',
  'stillchimeCore',
  'vaelorWard',
  'echoSiphon',
  'stormFletch',
  'sovereignSeal',
];

export const RESONANCE_SOCKETS: Record<ResonanceSocketId, ResonanceSocketDef> = {
  cinderEdge: {
    id: 'cinderEdge',
    name: 'Ember-Crucible Socket',
    subtitle: 'Salvage Echo Inlay · Offense',
    accentColor: '#f97316',
    echoCost: 14,
    goldCost: 140,
    materials: { silverveinIron: 2, relicScrap: 1 },
    effectSummary: '+12 ATK · +8% Skill & AOE Power',
    bonuses: { atk: 12, skillPowerBonus: 8 },
  },
  stillchimeCore: {
    id: 'stillchimeCore',
    name: 'Stillchime Quartz Core',
    subtitle: 'Salvage Echo Inlay · Precision',
    accentColor: '#38bdf8',
    echoCost: 16,
    goldCost: 160,
    materials: { relicScrap: 2 },
    effectSummary: '+9% Crit Chance · +18% Link Swap Burst',
    bonuses: { critChance: 9, linkBonus: 18 },
  },
  vaelorWard: {
    id: 'vaelorWard',
    name: 'Vaelor Bastion Filigree',
    subtitle: 'Salvage Echo Inlay · Bulwark',
    accentColor: '#93c5fd',
    echoCost: 15,
    goldCost: 150,
    materials: { silverveinIron: 3 },
    effectSummary: '+45 Max HP · +5 DEF · +6 ATK',
    bonuses: { maxHp: 45, def: 5, atk: 6 },
  },
  echoSiphon: {
    id: 'echoSiphon',
    name: 'Blood-Bronze Siphon',
    subtitle: 'Salvage Echo Inlay · Sustain',
    accentColor: '#fb7185',
    echoCost: 22,
    goldCost: 220,
    materials: { relicScrap: 2, ancientBronze: 1 },
    effectSummary: '+4% Lifesteal · +10 ATK · +10% Skill Power',
    bonuses: { lifesteal: 4, atk: 10, skillPowerBonus: 10 },
  },
  stormFletch: {
    id: 'stormFletch',
    name: 'Redgap Gale Tuning-Pin',
    subtitle: 'Salvage Echo Inlay · Combo Tempo',
    accentColor: '#4ade80',
    echoCost: 24,
    goldCost: 240,
    materials: { relicScrap: 2, ancientBronze: 1 },
    effectSummary: '+14 ATK · +10% Crit · +24% Link Swap Burst',
    bonuses: { atk: 14, critChance: 10, linkBonus: 24 },
  },
  sovereignSeal: {
    id: 'sovereignSeal',
    name: 'Sovereign Brasswright Crest',
    subtitle: 'Masterwork Echo Inlay · Hybrid',
    accentColor: '#fbbf24',
    echoCost: 34,
    goldCost: 360,
    materials: { relicScrap: 3, ancientBronze: 2 },
    effectSummary: '+20 ATK · +15% Skill Power · +30 Max HP · +3% Lifesteal',
    bonuses: { atk: 20, skillPowerBonus: 15, maxHp: 30, lifesteal: 3 },
  },
};

export const SKILL_TREE: SkillDefinition[] = [
  {
    id: 'ironDiscipline',
    name: 'Scavenger’s Edge',
    branch: 'Vanguard',
    maxRank: 5,
    description: 'Sharpens raw martial prowess and weapon leverage for the entire crew.',
    effectPerRank: '+3 STR & +2% Crit per rank',
  },
  {
    id: 'footwork',
    name: 'Ruin-Runner Stride',
    branch: 'Vanguard',
    maxRank: 5,
    description: 'Improves agility, upward launchers, and airborne plunge strikes.',
    effectPerRank: '+3 AGI & +12% Aerial / Plunge Damage',
  },
  {
    id: 'vaelorBastion',
    name: 'Vaelor Shield Drill',
    branch: 'Vanguard',
    maxRank: 5,
    description: 'Reinforces vitality and defensive poise inside cramped vault ambushes.',
    effectPerRank: '+3 VIT & +20 Max HP per rank',
  },
  {
    id: 'salvageSense',
    name: 'Sharp Eye for Salvage',
    branch: 'Salvage',
    maxRank: 4,
    description: 'Boosts Experience earned from defeated foes and speeds MP recovery.',
    effectPerRank: '+15% XP Yield & faster MP regen',
  },
  {
    id: 'emberCraft',
    name: 'Ember & Arcana',
    branch: 'Salvage',
    maxRank: 4,
    description: 'Amplifies Alina’s Cinder Lunge, Vespera’s flames, and every hero skill.',
    effectPerRank: '+3 RES & +12% Skill Power',
  },
  {
    id: 'cinderLeech',
    name: 'Vespera’s Siphon',
    branch: 'Salvage',
    maxRank: 3,
    description: 'Draws faint vitality back on every weapon hit and flame burn.',
    effectPerRank: '+2% Lifesteal per rank',
  },
  {
    id: 'linkAssault',
    name: 'Crew Ambush Link',
    branch: 'Tactics',
    maxRank: 4,
    description: 'Increases Link Swap Cross-Strike burst damage when tagging companions mid-combo.',
    effectPerRank: '+24% Link Burst Damage',
  },
  {
    id: 'swiftRelief',
    name: 'Quick Rotation',
    branch: 'Tactics',
    maxRank: 3,
    description: 'Reduces Link Swap cooldown and restores MP whenever a companion tags in.',
    effectPerRank: '-18% Cooldown & +10 MP on Swap',
  },
  {
    id: 'brassAcoustics',
    name: 'Counterfeit Resonance',
    branch: 'Tactics',
    maxRank: 4,
    description:
      'Extracts maximum acoustic shockwave force and duration before an Artificial Bell shatters.',
    effectPerRank: '+22% Artificial Bell Power & +1.2s Effect Duration',
  },
];

export const MEAL_RECIPES: MealRecipe[] = [
  {
    id: 'riverStew',
    name: 'Silvervein Camp Stew',
    description:
      'Salted pork and wild leeks simmered in a tin kettle. Permanently boosts Vitality & HP, packs 2 Rations.',
    goldCost: 45,
    materials: { saltLinen: 2 },
    rationsGranted: 2,
    permanentBonus: { maxHp: 14, vitality: 1 },
  },
  {
    id: 'alderJerky',
    name: 'Smoked Road Venison',
    description:
      'Tough traveling jerky favored by ruin crews. Permanently increases Strength and packs 2 Rations.',
    goldCost: 70,
    materials: { saltLinen: 2, silverveinIron: 1 },
    rationsGranted: 2,
    permanentBonus: { strength: 2 },
  },
  {
    id: 'trackerTea',
    name: 'Pine-Needle Tonic',
    description:
      'Steeped by Sareth over dying embers. Permanently boosts Agility & Resonance and packs 3 Rations.',
    goldCost: 110,
    materials: { saltLinen: 2, relicScrap: 1 },
    rationsGranted: 3,
    permanentBonus: { agility: 2, resonance: 1 },
  },
  {
    id: 'salvagerFeast',
    name: 'Bellmarch Haul Supper',
    description:
      'A full roast celebrating a clean vault raid. Permanently boosts STR, AGI, VIT, RES, and Max HP.',
    goldCost: 200,
    materials: { saltLinen: 3, ancientBronze: 1 },
    rationsGranted: 4,
    permanentBonus: { maxHp: 22, strength: 2, agility: 2, vitality: 2, resonance: 2 },
  },
];

export const STAGES: StageConfig[] = [
  // ==================== ACT I — THE SILVERVEIN BORDERLANDS ====================
  {
    id: 'mossbound-tollhouse',
    index: 0,
    act: 1,
    chapterLabel: 'Act I · Ruin I',
    name: 'Mossbound Tollhouse',
    region: 'Silvervein River Bend',
    recommendedLevel: 1,
    length: 4800,
    theme: 'tollhouse',
    description:
      'A sprawling overgrown river tollhouse abandoned after border skirmishes. Rival scavengers, fen skitterers, and crossbow lookouts guard its upper belfry, hidden alcove, and sealed coin vault.',
    storyExcerpt:
      'From the broken archway, Alina sizes up the river rats. Two hidden chambers lie off the upper balconies — easy silver if she reads the old Brasswright stones before dusk.',
    bossName: 'Cutthroat Vey',
    bossTitle: 'River-Bend Scavenger Boss',
    bossKind: 'bossBrigand',
    enemyPool: ['brigand', 'fenLeech', 'wisp', 'crossbowman'],
    materialRewards: ['silverveinIron', 'saltLinen'],
    relicId: 'silvervein_tollbox',
    relicName: 'Silvervein Brass Tollbox',
    secretRoomCount: 2,
  },
  {
    id: 'sunken-granary',
    index: 1,
    act: 1,
    chapterLabel: 'Act I · Ruin II',
    name: 'Sunken Granary Vaults',
    region: 'Old Bellmarch Outskirts',
    recommendedLevel: 3,
    length: 5100,
    theme: 'granary',
    description:
      'Deep merchant cellars half-buried in river silt. Cellar ghouls, fen leeches, and rogue Collegium pyromancers lurk around bricked-up smuggler alcoves and iron coffers.',
    storyExcerpt:
      'Alina taps a rusted lintel with her pommel. “Old Republic brickwork. A tracker from Redgap Pass was spotted scouting these cellars — keep your eyes open.”',
    bossName: 'Mire-Hound Garm',
    bossTitle: 'Cellar Alpha Stalker',
    bossKind: 'bossHound',
    enemyPool: ['ghoul', 'fenLeech', 'brigand', 'collegiumAcolyte'],
    materialRewards: ['silverveinIron', 'saltLinen'],
    relicId: 'grain_seal',
    relicName: 'Stamped Merchant Grain Seal',
    recruitsHero: 'sareth',
    secretRoomCount: 2,
  },
  {
    id: 'ironback-watchtower',
    index: 2,
    act: 1,
    chapterLabel: 'Act I · Ruin III',
    name: 'Ironback Watchtower',
    region: 'Redgap Ridge',
    recommendedLevel: 5,
    length: 5350,
    theme: 'watchtower',
    description:
      'A wind-scoured mountain garrison cracked by siege fire. Valen deserters, tower-shield bulwarks, and arbalests hold the multi-tier stone battlements and signal vault.',
    storyExcerpt:
      'Sareth crouches beside boot-prints in the frost. “Valen iron nails — and heavy pavilion shields. Crack their stance with heavy finishers or a Sunder-Toller.”',
    bossName: 'Sergeant Harsk',
    bossTitle: 'Ironback Deserter Captain',
    bossKind: 'bossBrigand',
    enemyPool: ['deserter', 'crossbowman', 'shieldbearer', 'wisp'],
    materialRewards: ['silverveinIron', 'relicScrap'],
    relicId: 'signal_horn',
    relicName: 'Caelum Silver Signal Horn',
    secretRoomCount: 2,
  },
  {
    id: 'drowned-abbey',
    index: 3,
    act: 1,
    chapterLabel: 'Act I · Ruin IV',
    name: 'Drowned Abbey of St. Orin',
    region: 'Misty Peat Fens',
    recommendedLevel: 7,
    length: 5600,
    theme: 'abbey',
    description:
      'Half-submerged cloisters glowing with pale fen-lights. Hollow husks, Choir bell-cultists, and drifting shades guard the reliquary balconies and flooded side-chapels.',
    storyExcerpt:
      'A pale spark skitters across Alina’s glove. “Someone down here is ringing cheap counterfeit bronze. Interrupt those Choir zealots before the arches crack.”',
    bossName: 'Abbey Warden Vael',
    bossTitle: 'Rusted Reliquary Guardian',
    bossKind: 'bossWarden',
    enemyPool: ['husk', 'wraith', 'bellCultist', 'wisp'],
    materialRewards: ['saltLinen', 'relicScrap'],
    relicId: 'reliquary_key',
    relicName: 'Tarnished Reliquary Key',
    recruitsHero: 'garren',
    secretRoomCount: 2,
  },

  // ==================== ACT II — ECHOES OF THE BRASSWRIGHTS ====================
  {
    id: 'ashen-kiln',
    index: 4,
    act: 2,
    chapterLabel: 'Act II · Ruin V',
    name: 'Ashen Kiln Catacombs',
    region: 'Borderland Foothills',
    recommendedLevel: 9,
    length: 5850,
    theme: 'kiln',
    description:
      'Ancient soot-blackened bronze foundries humming with residual magma heat. Heavy automatons, Collegium pyromancers, and shield bulwarks block three hidden crucible rooms.',
    storyExcerpt:
      'Garren lifts a cracked bell shell from the slag heap. “Dozens of burst molds... someone spent years trying to copy pre-Collapse acoustics in these kilns.”',
    bossName: 'Kiln-Keeper Brakk',
    bossTitle: 'Forged Foundry Automaton',
    bossKind: 'bossBrute',
    enemyPool: ['automaton', 'collegiumAcolyte', 'bellCultist', 'shieldbearer'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'bronze_fork',
    relicName: 'Cracked Acoustic Tuning Fork',
    secretRoomCount: 3,
  },
  {
    id: 'oakhaven-cellars',
    index: 5,
    act: 2,
    chapterLabel: 'Act II · Ruin VI',
    name: 'Oakhaven Countinghouse Cellars',
    region: 'West River Inquisitor Vaults',
    recommendedLevel: 11,
    length: 6000,
    theme: 'granary',
    description:
      'Follow Old Fenn’s torn ledger beneath a shuttered Bellmarch-Oakhaven countinghouse. Rogue inquisitors, Collegium fire-binders, and clockwork wardens guard banned bell folios.',
    storyExcerpt:
      'Torchlight catches faded manacle marks along the archive stairs. “This ledger paid for a survey of Alderbrook’s hillside ruin — and a watcher on the road until dawn.”',
    bossName: 'Auditor-Inquisitor Mael',
    bossTitle: 'Collegium Black-Vault Warden',
    bossKind: 'bossInquisitor',
    enemyPool: ['collegiumAcolyte', 'shieldbearer', 'crossbowman', 'wraith', 'automaton'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'countinghouse_cipher',
    relicName: 'Indented Countinghouse Ledger',
    recruitsHero: 'vespera',
    secretRoomCount: 3,
  },
  {
    id: 'vaelor-highlands',
    index: 6,
    act: 2,
    chapterLabel: 'Act II · Ruin VII',
    name: 'Highland Watch of House Vaelor',
    region: 'Caelum Border Terraces',
    recommendedLevel: 13,
    length: 6150,
    theme: 'watchtower',
    description:
      'The shattered ancestral keep of Ser Garren’s purged house, swept by highland snow. Royal purge-enforcers, arbalests, and Choir bell-zealots comb the terraces for Caelum relics.',
    storyExcerpt:
      'Vespera traces the scorched crest above the gate. “Caelum’s kings fear what sleeps beneath their own throne — the Dawnstrike burns memory as easily as shadow.”',
    bossName: 'Envoy-Captain Dorel',
    bossTitle: 'Crown Purge Executioner',
    bossKind: 'bossBrigand',
    enemyPool: ['shieldbearer', 'deserter', 'crossbowman', 'bellCultist'],
    materialRewards: ['silverveinIron', 'ancientBronze'],
    relicId: 'vaelor_signet_plate',
    relicName: 'Shattered Vaelor Crest-Plate',
    secretRoomCount: 3,
  },
  {
    id: 'salt-causeway',
    index: 7,
    act: 2,
    chapterLabel: 'Act II · Ruin VIII',
    name: 'Submerged Salt-Tribe Causeway',
    region: 'Northern Drowned Marches',
    recommendedLevel: 15,
    length: 6300,
    theme: 'abbey',
    description:
      'Freezing river piers and sunken watch-arches stretching into the Salt-Tribe fens. Iron Choir hunters clash with drowned spirits over an ancient Tidebell shrine.',
    storyExcerpt:
      'Sareth draws an arrow into the mist. “Cassian Vane’s Iron Choir is pushing north with Ash-Compasses. If they wake a true Bell in these fens, the whole march floods.”',
    bossName: 'Fen-Reaver Skald',
    bossTitle: 'Drowned Causeway Guardian',
    bossKind: 'bossWarden',
    enemyPool: ['husk', 'wraith', 'fenLeech', 'bellCultist', 'shieldbearer'],
    materialRewards: ['saltLinen', 'ancientBronze'],
    relicId: 'salt_tribe_compass',
    relicName: 'Salt-Silver Tide Astrolabe',
    secretRoomCount: 3,
  },

  // ==================== ACT III — FIVE TO HOLD TWO ====================
  {
    id: 'scar-outer-rim',
    index: 8,
    act: 3,
    chapterLabel: 'Act III · Ruin IX',
    name: 'Outer Rim of The Scar',
    region: 'Vitrified Ashen Crater',
    recommendedLevel: 18,
    length: 6450,
    theme: 'kiln',
    description:
      'Glassed basalt arches overlooking the crater carved by the ancient Bell war. Siege automatons, fire-binders, and Choir zealots defend Cassian Vane’s outer foundry line.',
    storyExcerpt:
      'Heat shimmers off vitrified stone. “This entire valley melted the night Light and Darkness broke loose. Whatever Vane is building down in The Scar, it’s answering the bells.”',
    bossName: 'Foundry-Colossus Orin',
    bossTitle: 'Scar-Rim Siege Engine',
    bossKind: 'bossBrute',
    enemyPool: ['automaton', 'collegiumAcolyte', 'bellCultist', 'shieldbearer', 'deserter'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'vitrified_shard',
    relicName: 'Vitrified Crater Resonator',
    secretRoomCount: 3,
  },
  {
    id: 'bellmarch-archives',
    index: 9,
    act: 3,
    chapterLabel: 'Act III · Ruin X',
    name: 'Bellmarch Deep Archive Shafts',
    region: 'Beneath the Silvervein Tower',
    recommendedLevel: 20,
    length: 6550,
    theme: 'granary',
    description:
      'Acoustic pre-Collapse chambers buried beneath Bellmarch’s crossing, where rooms fold subtly around the Deepbell’s seal and the Brasswrights’ confession still survives.',
    storyExcerpt:
      'Alina presses her palm against a bronze column humming in five-note cadence. “Five to hold two... the Brasswrights didn’t scatter the Bells by accident — they built a cage.”',
    bossName: 'Archive Sentinel Vex-Echo',
    bossTitle: 'Warden of Folded Halls',
    bossKind: 'bossInquisitor',
    enemyPool: ['wraith', 'automaton', 'bellCultist', 'collegiumAcolyte', 'shieldbearer'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'brasswright_blueprint',
    relicName: 'Five-Point Harmonic Diagram',
    secretRoomCount: 3,
  },
  {
    id: 'iron-choir-bastion',
    index: 10,
    act: 3,
    chapterLabel: 'Act III · Ruin XI',
    name: 'Iron Choir Staging Bastion',
    region: 'Redgap High Fortress',
    recommendedLevel: 22,
    length: 6650,
    theme: 'watchtower',
    description:
      'The Pallid Rider’s forward war-belfry overlooking the road to Alderbrook. Elite Choir inquisitors, shield walls, and siege arbalests guard the pass before nightfall.',
    storyExcerpt:
      'Every compass needle on the bastion table trembles toward Alderbrook Ridge. “Break their staging line now, or Vane’s riders beat us to the hillside ruin.”',
    bossName: 'Prelate-Marshal Cael',
    bossTitle: 'Vanguard of the Iron Choir',
    bossKind: 'bossInquisitor',
    enemyPool: ['shieldbearer', 'bellCultist', 'crossbowman', 'deserter', 'wraith'],
    materialRewards: ['silverveinIron', 'ancientBronze'],
    relicId: 'choir_war_seal',
    relicName: 'Pallid Rider’s Dispatch Seal',
    secretRoomCount: 3,
  },
  {
    id: 'alderbrook-ridge',
    index: 11,
    act: 3,
    chapterLabel: 'Act III · Ruin XII (Finale)',
    name: 'Approach to Alderbrook Ridge',
    region: 'Outside the Hillside Cave',
    recommendedLevel: 25,
    length: 6800,
    theme: 'caveApproach',
    description:
      'Cold night rain sweeps the pine ridge above Alderbrook. Bram, Kess, and Dorn went ahead to survey the hillside ruin. Fight through the Choir’s final blockade, uncover the last secrets, and reach the cave mouth.',
    storyExcerpt:
      'Rain drums on Alina’s hood as the dark hillside arch looms ahead. Every bronze chime in her pack hums in sympathetic dread — answering the Stillbell waiting inside the stone niche.',
    bossName: 'Hollow Ridge-Stalker',
    bossTitle: 'Prologue’s Threshold Terror',
    bossKind: 'bossStalker',
    enemyPool: ['deserter', 'wraith', 'bellCultist', 'crossbowman', 'ghoul', 'shieldbearer'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'survey_sketch',
    relicName: 'Charcoal Cave Survey Sketch',
    secretRoomCount: 3,
    isFinalApproach: true,
  },
];

// Dedicated Interactive Combat Training Arena (accessible from Title Screen & Salvage Camp)
export const TRAINING_STAGE: StageConfig = {
  id: 'training-grounds',
  index: -1,
  chapterLabel: 'Training Grounds',
  name: 'Bellmarch Sparring Yard',
  region: 'Combat & Combo Tutorial',
  recommendedLevel: 1,
  length: 2200,
  theme: 'camp',
  description:
    'Interactive sparring yard teaching 2.5D movement, Light & Heavy Branch combos, Dash-Attacks, Air Juggles & Plunges, Skills, AOEs, Artificial Bells, and Bell-Step Dodges on both Controller and Keyboard.',
  storyExcerpt:
    'Master Bram’s yard outside camp: practice every combo chain freely with resilient sparring automata, rapid MP/Ult recharge, and practice Stillchime bells.',
  bossName: 'Sparring Automaton',
  bossTitle: 'Resilient Training Partner',
  enemyPool: ['brigand', 'shieldbearer'],
  materialRewards: [],
  relicId: '',
  relicName: '',
  isTraining: true,
};

// Repeatable Eiyuden-style High-Intensity Frontier Combat Contracts (unlocked as you progress!)
export const CONTRACT_STAGES: StageConfig[] = [
  {
    id: 'contract-redgap-siege',
    index: 100,
    chapterLabel: 'Skirmish I',
    name: 'Redgap Crossroad Siege',
    region: 'Eastern Border Barricade',
    recommendedLevel: 3,
    length: 2600,
    theme: 'watchtower',
    description:
      'High-density combat bounty! Break through fortified Valen shield-walls, arbalest volleys, and elite outriders for heavy Iron & Bronze salvage.',
    storyExcerpt:
      '“Shields in front, crossbows on the ledges!” Garren draws his Vaelor broadsword. “Show them how a four-blade crew clears a barricade!”',
    bossName: 'Vanguard CaptainKrell',
    bossTitle: 'Valen Ironclad Enforcer',
    bossKind: 'bossBrigand',
    enemyPool: ['shieldbearer', 'crossbowman', 'deserter', 'brigand'],
    materialRewards: ['silverveinIron', 'ancientBronze'],
    relicId: 'contract_seal_1',
    relicName: 'Valen Barricade Dispatch',
    isContract: true,
    unlockStageReq: 1,
  },
  {
    id: 'contract-smuggler-vaults',
    index: 101,
    chapterLabel: 'Skirmish II',
    name: 'Smuggler’s Collegium Vaults',
    region: 'Sunken Countinghouse Cellars',
    recommendedLevel: 4,
    length: 2750,
    theme: 'granary',
    description:
      'Raid an illegal underground bell-foundry packed with rogue Collegium pyromancers, bronze automatons, and unstable counterfeit bell caches.',
    storyExcerpt:
      'Vespera grins at the scorched Collegium seals. “My old tutors hated smugglers copying their bell notes. Let’s confiscate the bronze AND the silver.”',
    bossName: 'Crucible-MasterVenn',
    bossTitle: 'Rogue Acoustic Alchemist',
    bossKind: 'bossBrute',
    enemyPool: ['collegiumAcolyte', 'automaton', 'bellCultist', 'ghoul'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_2',
    relicName: 'Counterfeit Mold Ledger',
    isContract: true,
    unlockStageReq: 2,
  },
  {
    id: 'contract-choir-hunt',
    index: 102,
    chapterLabel: 'Skirmish III',
    name: 'Drowned Fen Choir Hunt',
    region: 'Northern Salt-Tribe Fords',
    recommendedLevel: 6,
    length: 2950,
    theme: 'abbey',
    description:
      'Elite gauntlet across flooded arches! Battle Choir bell-fanatics, hollow shades, and fen packs led by an Iron Choir inquisitor wielding unstable chimes.',
    storyExcerpt:
      'Sareth lowers his bow into the mist. “Iron Choir scouts this far west... Cassian Vane is hunting every scrap of resonant bronze in Aressia.”',
    bossName: 'Inquisitor Morvain',
    bossTitle: 'Iron Choir Bell-Hunter',
    bossKind: 'bossInquisitor',
    enemyPool: ['bellCultist', 'wraith', 'shieldbearer', 'fenLeech', 'husk'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_3',
    relicName: 'Iron Choir Ash-Compass',
    isContract: true,
    unlockStageReq: 4,
  },
  {
    id: 'contract-shattered-kiln',
    index: 103,
    chapterLabel: 'Skirmish IV · Frontier Trial',
    name: 'Trial of the Shattered Kiln',
    region: 'Deep Sub-Foundry Vaults',
    recommendedLevel: 7,
    length: 3050,
    theme: 'kiln',
    description:
      'Rank IV Frontier Trial! Battle molten-core automatons, shield bulwarks, and Collegium fire-binders in claustrophobic foundry halls for heavy Ancient Bronze yields.',
    storyExcerpt:
      'Garren hefts his shield against the kiln heat. “Hold the center stone! Break their posture fast when the gold bell sparks!”',
    bossName: 'Foundry Warden Kragg',
    bossTitle: 'Grand Kiln Juggernaut',
    bossKind: 'bossBrute',
    enemyPool: ['automaton', 'shieldbearer', 'collegiumAcolyte', 'bellCultist'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_4',
    relicName: 'Tempered Resonance Ingot',
    isContract: true,
    unlockStageReq: 4,
  },
  {
    id: 'contract-alderbrook-gauntlet',
    index: 104,
    chapterLabel: 'Skirmish V · Frontier Trial',
    name: 'Alderbrook Vanguard Gauntlet',
    region: 'Highlands Perimeter Ridge',
    recommendedLevel: 8,
    length: 3150,
    theme: 'caveApproach',
    description:
      'Rank V Apex Trial! Face elite Iron Choir inquisitors, Valen arbalest squads, and spectral wraiths guarding the frostbound approach.',
    storyExcerpt:
      'Alina draws her cinderblade in the biting wind. “One more gauntlet, crew—deflect their bolts and break every bell-hunter in our path!”',
    bossName: 'Prelate Cassian’s Vanguard',
    bossTitle: 'Sovereign Choir Justicar',
    bossKind: 'bossInquisitor',
    enemyPool: ['wraith', 'crossbowman', 'bellCultist', 'shieldbearer', 'automaton'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_5',
    relicName: 'Sovereign Frontier Writ',
    isContract: true,
    unlockStageReq: 5,
  },
  {
    id: 'underhall-stillbell',
    index: 105,
    chapterLabel: 'Ruin VII · Deep Vault',
    name: 'Under-Hall of the Stillbell',
    region: 'Beneath Alderbrook Ridge',
    recommendedLevel: 8,
    length: 3250,
    theme: 'abbey',
    description:
      'Descending shafts beneath the hillside cave! Ascend 3-tier catacombs, claim the Brass Vault Key from high sky-ledges, and break into the sealed First-Age reliquary.',
    storyExcerpt:
      'Alina lowers her lantern into the echoing stairwell. “These chambers predate Valen and Caelum both... find the key-keeper above before we ring the exit.”',
    bossName: 'Echo-Warden Solen',
    bossTitle: 'Keeper of the Deep Chime',
    bossKind: 'bossInquisitor',
    enemyPool: ['wraith', 'bellCultist', 'shieldbearer', 'automaton', 'crossbowman'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'first_age_clapper',
    relicName: 'Cracked First-Age Clapper',
    isContract: true,
    unlockStageReq: 5,
  },
  {
    id: 'contract-skyspire',
    index: 106,
    chapterLabel: 'Skirmish VI · Vertical Ruin',
    name: 'Redgap Sky-Spire Ascent',
    region: 'High Borderland Buttresses',
    recommendedLevel: 7,
    length: 3150,
    theme: 'watchtower',
    description:
      'Towering 3-tier stone ramparts built for double-jump aerial combat! Track the hidden Spire Key along the upper walkways to breach the locked Treasury Balcony.',
    storyExcerpt:
      'Sareth eyes the dizzying arches overhead. “Up there on the third ledge—someone locked a whole crate of bronze behind an old Valen grate.”',
    bossName: 'Warden Kael of the Spire',
    bossTitle: 'High-Ridge Sentinel',
    bossKind: 'bossWarden',
    enemyPool: ['crossbowman', 'wisp', 'deserter', 'shieldbearer', 'wraith'],
    materialRewards: ['silverveinIron', 'relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_6',
    relicName: 'Redgap Spire Signet',
    isContract: true,
    unlockStageReq: 4,
  },
  {
    id: 'contract-boss-rush',
    index: 107,
    chapterLabel: 'Skirmish VII · Boss Rush',
    name: 'Bell-Tower Boss Gauntlet',
    region: 'Foundry Sanctum Arena',
    recommendedLevel: 8,
    length: 2800,
    theme: 'kiln',
    description:
      'Replayable Boss Rush! Fight a relentless gauntlet of Borderland Chapter Bosses back-to-back with elevated secret caches, bonus Salvage Echoes, and Epic+ Relic drops.',
    storyExcerpt:
      'Master Bram grins from the foundry gate. “Three champions, one courtyard, no excuses. Clear the whole triad and the guild pays double Echoes.”',
    bossName: 'Choir Gauntlet Triad',
    bossTitle: 'Boss Rush Finale',
    bossKind: 'bossInquisitor',
    enemyPool: ['bellCultist', 'shieldbearer', 'automaton', 'wraith'],
    materialRewards: ['relicScrap', 'ancientBronze'],
    relicId: 'contract_seal_7',
    relicName: 'Gauntlet Champion Medallion',
    isContract: true,
    isBossRush: true,
    unlockStageReq: 3,
  },
];

export const ALL_STAGES: StageConfig[] = [...STAGES, ...CONTRACT_STAGES];

export const MOVE_LIST_ENTRIES: MoveListEntry[] = [
  {
    id: 'light_combo',
    name: '3-Hit Signature Chain',
    input: 'J → J → J  (or Left Click)',
    category: 'Core Combo',
    summary: 'Rapid 3-step basic combo with 2.5D forward momentum & full directional steering.',
  },
  {
    id: 'branch_guard_break',
    name: 'Heavy Branch I · Guard Breaker',
    input: 'J → M  (or G)',
    category: 'Heavy Branch',
    summary: 'Shatters frontal tower shields, interrupts GOLD windups, and inflicts heavy Posture damage.',
  },
  {
    id: 'branch_crowd',
    name: 'Heavy Branch II · Courtyard Sweep',
    input: 'J → J → M  (or G)',
    category: 'Heavy Branch',
    summary: 'Wide 360° crowd-clearing cleave/volley that scoops enemies across nearby Z-lanes.',
  },
  {
    id: 'branch_exec',
    name: 'Heavy Branch III · Execution Finisher',
    input: 'J → J → J → M  (or G)',
    category: 'Heavy Branch',
    summary: 'High-multiplier combo finisher that burns enemies and spikes Style Rank.',
  },
  {
    id: 'aerial_juggle',
    name: 'Upward Launcher & 3-Hit Air Juggle',
    input: 'M / G (standing)  →  Space  →  J → J → M',
    category: 'Aerial & Dodge',
    summary: 'Launches grounded foes into the air, sustains 3-hit aerial combos, and slams down with an Air Spike.',
  },
  {
    id: 'dash_cancel',
    name: '8-Way Dash Cancel & Dash Attack',
    input: 'WASD + Shift / L  →  J / M',
    category: 'Aerial & Dodge',
    summary: 'Cancels attack recovery on ground or mid-air; pressing J/M mid-dash unleashes a lunging Dash Strike.',
  },
  {
    id: 'bell_step',
    name: 'Bell-Step Perfect Dodge & Riposte',
    input: 'Shift (right as foe attacks)  →  J / M',
    category: 'Counter & Bell',
    summary: 'Dashing through an incoming hit triggers Time-Slow, +18 MP, +14% ULT, and unlocks a glowing Riposte Counter.',
  },
  {
    id: 'bell_deflect',
    name: 'Bell-Deflect (Melee Projectile Parry)',
    input: 'Swing J / M into incoming bolts or orbs',
    category: 'Counter & Bell',
    summary: 'Clean melee swings (or Dash Strikes) reflect enemy arrows, bolts, and fireballs back as guaranteed blue crits!',
  },
  {
    id: 'telegraph_rules',
    name: 'Gold Interrupt vs. Crimson Dodge',
    input: '◆ GOLD -> [M / K / U]   |   ▲ CRIMSON -> [Shift / W / S]',
    category: 'Counter & Bell',
    summary: 'Gold windups shatter on Heavy/Skill hits (+Posture Damage). Crimson attacks are UNBLOCKABLE—dodge cleanly!',
  },
  {
    id: 'custom_aoe_ult',
    name: 'Custom Hero AOE · Signature Ultimate · Artificial Bell',
    input: 'U (AOE) · V / O (ULT) · R (Toll Bell) · Q / E (Link Swap)',
    category: 'Core Combo',
    summary: 'Burn 24 MP for hero AOE zones, unleash 100% ULT strikes, shatter single-use Bells, and extend combos via Link Swaps.',
  },
];

export const BESTIARY_ENTRIES: BestiaryEntry[] = [
  {
    kind: 'crossbowman',
    name: 'Valen Arbalest',
    category: 'Ranged',
    region: 'Silvervein · Redgap Ridge',
    threatNote: 'Lines up high-speed iron bolts along its horizontal lane.',
    counterTip: 'Must align onto your Z-lane before firing and locks aim at windup start—sidestep Up/Down [W/S] or Bell-Deflect bolts back!',
  },
  {
    kind: 'collegiumAcolyte',
    name: 'Rogue Pyromancer',
    category: 'Ranged',
    region: 'Sunken Granary · Ashen Kiln',
    threatNote: 'Casts dual pitched cinder-bolts after stepping into your courtyard depth.',
    counterTip: 'Close distance horizontally or step toward the foreground/background during the visible flare.',
  },
  {
    kind: 'wisp',
    name: 'Fen Wisp & Hollow Wraith',
    category: 'Ranged',
    region: 'Marsh Ruins & Flooded Abbey',
    threatNote: 'Hover above floor level firing resonant spirit orbs along their plane.',
    counterTip: 'Use Aerial Juggles [Space → J] or Sareth’s aimed bowshots; orbs vanish cleanly if you shift Z-lanes.',
  },
  {
    kind: 'shieldbearer',
    name: 'Pavilion Shieldbearer',
    category: 'Heavy / Shield',
    region: 'Redgap Watchtower · Kiln',
    threatNote: 'Blocks frontal light slashes with heavy iron-rimmed pavilions.',
    counterTip: 'Use Heavy Guard-Breaker [J→M], Skills [K], AOEs [U], or flank around in Z depth to shatter their guard!',
  },
  {
    kind: 'bellCultist',
    name: 'Iron Choir Bell-Cultist',
    category: 'Ranged',
    region: 'Drowned Abbey · Alderbrook',
    threatNote: 'Tolls unstable counterfeit bronze for a ▲ CRIMSON shockwave + twin lane orbs.',
    counterTip: 'Shockwave is unblockable! Interrupt during Gold openings or Bell-Step [Shift] out before the chime.',
  },
  {
    kind: 'automaton',
    name: 'Foundry Bronze Automaton',
    category: 'Heavy / Shield',
    region: 'Ashen Kiln Catacombs',
    threatNote: 'High armor chassis with crushing piston sweeps (alternates Gold & Crimson hits).',
    counterTip: 'Punish Gold windups with Heavy blows to drain Posture; dodge Crimson slams with Shift.',
  },
  {
    kind: 'bossBrigand',
    name: 'Ruin Bosses (Vey · Garm · Harsk · Vael)',
    category: 'Boss',
    region: 'Borderland Ruin Trail I–IV',
    threatNote: 'Multi-phase chapter bosses protected by a Posture Bar.',
    counterTip: 'Watch the boss Posture gauge! Breaking Gold ◆ attacks triggers a 3.4s Stagger Break where all hits crit for 1.45× DMG.',
  },
  {
    kind: 'bossInquisitor',
    name: 'Kiln-Keeper & Choir Inquisitors',
    category: 'Boss',
    region: 'Ruin V–VI · Frontier Trials',
    threatNote: 'Enters aggressive Phase II under 52% HP with Crimson Unblockable waves and escort spawns.',
    counterTip: 'Save Sunder-Toller / Curfew Bell [R] and Custom AOEs [U] for Phase II to melt Posture and clear escorts fast.',
  },
];

export const LORE_CODEX: LoreEntry[] = [
  {
    id: 'crew_ledger',
    title: 'The Salvage Crew Before Alderbrook',
    category: 'Prologue’s Prologue',
    body: 'Before the night of the Stillbell, Alina made her living combing Aressia’s forgotten border ruins as a freelance salvage runner. No prophecies, no noble banners—just lockpicks, iron pry-bars, and whatever silver could be hauled back to Bellmarch before rival scavengers or border patrols noticed.',
  },
  {
    id: 'artificial_bells_note',
    title: 'Why Artificial Bells Shatter',
    category: 'Brasswright Treatise · Master Orlan',
    body: 'For two centuries, Oakhaven’s Collegium and Valen’s siege foundries have melted Old-Age Bronze scrap into counterfeit “Artificial Bells.” Though an impure casting can mimic a fraction of a true Bell’s acoustic law—stalling time, unleashing concussive fire, or calling cold fen-mist—mortal metallurgy cannot survive the harmonic feedback. Every Artificial Bell cracks and shatters into worthless shards on its very first toll.',
  },
  {
    id: 'tollhouse_note',
    title: 'Silvervein River Toll Ledgers',
    category: 'Ruin I · Recover Brass Tollbox',
    unlockRequirement: 'silvervein_tollbox',
    body: 'Every bridge along the Silvervein changed hands three times in ten years. Inside the old brass tollbox sits a sketch map marking five forgotten border ruins—and a sixth X scratched in fresh charcoal high on the ridge above Alderbrook.',
  },
  {
    id: 'granary_note',
    title: 'Bellmarch’s Buried Cellars',
    category: 'Ruin II · Recover Grain Seal',
    unlockRequirement: 'grain_seal',
    body: 'Merchants of Bellmarch bribed Valen, Caelum, and Oakhaven alike, burying spare silver under granary floors whenever armies marched near Redgap Pass. Half the owners never returned to dig it up.',
  },
  {
    id: 'watchtower_note',
    title: 'Valen Boot-Irons at Redgap',
    category: 'Ruin III · Recover Signal Horn',
    unlockRequirement: 'signal_horn',
    body: 'Sareth silently pockets a stamped Valen garrison token found in the watchtower. Deserters aren’t the only ones moving west through Redgap—something has stirred the eastern border patrols.',
  },
  {
    id: 'abbey_note',
    title: 'St. Orin’s Flooded Reliquary',
    category: 'Ruin IV · Recover Reliquary Key',
    unlockRequirement: 'reliquary_key',
    body: 'Inscribed along the abbey’s damp archways are warnings about old-age acoustic bronze that never fully goes quiet once struck. Most clerics dismissed it as superstition.',
  },
  {
    id: 'kiln_note',
    title: 'The Old Kiln’s Acoustic Bronze',
    category: 'Ruin V · Recover Tuning Fork',
    unlockRequirement: 'bronze_fork',
    body: 'The cracked tuning fork vibrates gently when held near the eastern ridge. Whoever built these foothills kilns wasn’t forging swords—they were casting hollow resonant bronze.',
  },
  {
    id: 'ridge_note',
    title: 'At the Mouth of the Hillside Cave',
    category: 'Ruin VI · Recover Survey Sketch',
    unlockRequirement: 'survey_sketch',
    body: 'The charcoal sketch points straight to a narrow stone niche tucked deep inside the hillside ruin above Alderbrook. Rain pours down the pine ridge as Alina pauses at the dark entrance—unaware that inside waits a true Bell that will NOT shatter when it rings.',
  },
];

export const RARITY_COLORS: Record<
  GearRarity,
  { text: string; border: string; bg: string; beam: string }
> = {
  Common: { text: '#dfd7c8', border: '#5c5044', bg: '#25201b', beam: '#d6cfc2' },
  Rare: { text: '#60a5fa', border: '#2e5d96', bg: '#182436', beam: '#60a5fa' },
  Epic: { text: '#c084fc', border: '#6c3fa0', bg: '#261a36', beam: '#c084fc' },
  Relic: { text: '#fbbf24', border: '#a36e18', bg: '#332411', beam: '#fbbf24' },
};

const SLOT_NOUNS: Record<GearSlot, string[]> = {
  weapon: ['Arming Blade', 'Recurve', 'Broadsword', 'Seax', 'Steel'],
  armor: ['Cloak', 'Brigandine', 'Surcoat', 'Mantle', 'Leather'],
  ring: ['Signet', 'Band', 'Seal', 'Loop'],
  charm: ['Talisman', 'Lantern-Charm', 'Brooch', 'Locket'],
};

const PREFIXES: Record<GearRarity, string[]> = {
  Common: ['Salvaged', 'Road-Crew', 'Tollhouse', 'Weathered'],
  Rare: ['Silvervein', 'Vaelor', 'Redgap', 'Abbey'],
  Epic: ['Kiln-Forged', 'Caelum', 'Oakhaven', 'Fen-Walker'],
  Relic: ['Old-Age', 'Brasswright', 'Sovereign', 'Aressian'],
};

const FLAVORS: string[] = [
  'Pried from a moss-choked coffer along the Silvervein river road.',
  'Stamped with the worn mint-mark of Bellmarch’s merchant guild.',
  'Smells faintly of pine smoke and kiln soot.',
  'A lucky find from an untouched borderland ruin vault.',
  'Heavy in the palm and finely balanced for close ruin fighting.',
];

export function generateEquipmentLoot(
  stageLevel: number,
  guaranteedMinRarity?: GearRarity
): EquipmentItem {
  const slots: GearSlot[] = ['weapon', 'armor', 'ring', 'charm'];
  const slot = slots[Math.floor(Math.random() * slots.length)];

  const roll = Math.random();
  let rarity: GearRarity = 'Common';
  if (roll > 0.91 - stageLevel * 0.022) rarity = 'Relic';
  else if (roll > 0.68 - stageLevel * 0.03) rarity = 'Epic';
  else if (roll > 0.35 - stageLevel * 0.03) rarity = 'Rare';

  const order: GearRarity[] = ['Common', 'Rare', 'Epic', 'Relic'];
  if (guaranteedMinRarity && order.indexOf(rarity) < order.indexOf(guaranteedMinRarity)) {
    rarity = guaranteedMinRarity;
  }

  const mult =
    rarity === 'Relic' ? 2.15 : rarity === 'Epic' ? 1.6 : rarity === 'Rare' ? 1.25 : 1.0;
  const lvl = Math.max(1, stageLevel + (Math.random() > 0.6 ? 1 : 0));

  const stats: EquipmentStats = {};
  if (slot === 'weapon') {
    stats.atk = Math.round((5 + lvl * 2.6) * mult);
    stats.strength = Math.max(1, Math.round((1.5 + lvl * 0.75) * mult));
    if (Math.random() > 0.4) {
      stats.agility = Math.max(1, Math.round((1 + lvl * 0.5) * mult));
    }
  } else if (slot === 'armor') {
    stats.maxHp = Math.round((18 + lvl * 10) * mult);
    stats.def = Math.round((2 + lvl * 1.1) * mult);
    stats.vitality = Math.max(1, Math.round((1.5 + lvl * 0.7) * mult));
  } else if (slot === 'ring') {
    stats.agility = Math.max(1, Math.round((1.6 + lvl * 0.75) * mult));
    stats.critChance = Math.round((2 + lvl * 0.85) * mult);
    if (Math.random() > 0.45) {
      stats.strength = Math.max(1, Math.round((1 + lvl * 0.5) * mult));
    }
  } else {
    stats.resonance = Math.max(1, Math.round((1.8 + lvl * 0.8) * mult));
    stats.xpBonus = Math.round((8 + lvl * 2.4) * mult);
  }

  if (rarity !== 'Common') {
    const pick = Math.random();
    if (pick < 0.33) stats.linkBonus = Math.round(10 * mult);
    else if (pick < 0.66) stats.lifesteal = Math.max(2, Math.round(2 * mult));
    else stats.critChance = (stats.critChance ?? 0) + Math.round(3 * mult);
  }

  if (rarity === 'Relic') {
    stats.strength = (stats.strength ?? 0) + 2;
    stats.agility = (stats.agility ?? 0) + 2;
    stats.resonance = (stats.resonance ?? 0) + 2;
  }

  const prefixList = PREFIXES[rarity];
  const nounList = SLOT_NOUNS[slot];
  const name = `${prefixList[Math.floor(Math.random() * prefixList.length)]} ${
    nounList[Math.floor(Math.random() * nounList.length)]
  }`;

  return {
    id: `tb_loot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    slot,
    rarity,
    level: lvl,
    stats,
    sellValue: Math.round((26 + lvl * 14) * mult),
    flavor: FLAVORS[Math.floor(Math.random() * FLAVORS.length)],
  };
}
