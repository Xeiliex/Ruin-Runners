import { FORGE_TIERS, HERO_PROFILES, RESONANCE_SOCKETS, STAGES, getOutpostLevel } from './data';
import type {
  ArtificialBellId,
  ComputedHeroStats,
  EquipmentItem,
  GearSlot,
  HeroAttributes,
  HeroId,
  SaveData,
} from './types';

const SAVE_KEY = 'tactics_bell_prologue_save_v3';
const SLOT_KEY = 'tactics_bell_active_slot_v1';

export type SaveSlotIndex = 1 | 2 | 3;

export interface SaveSlotSummary {
  slot: SaveSlotIndex;
  exists: boolean;
  level: number;
  gold: number;
  relics: number;
  stamps: number;
  highestCombo: number;
}

function slotStorageKey(slot: SaveSlotIndex): string {
  return slot === 1 ? SAVE_KEY : `${SAVE_KEY}_slot${slot}`;
}

export function getActiveSlot(): SaveSlotIndex {
  try {
    const raw = Number(localStorage.getItem(SLOT_KEY));
    if (raw === 1 || raw === 2 || raw === 3) return raw;
  } catch {
    // Ignore
  }
  return 1;
}

export function setActiveSlot(slot: SaveSlotIndex): void {
  try {
    localStorage.setItem(SLOT_KEY, String(slot));
  } catch {
    // Ignore
  }
}

export function xpForNextLevel(level: number): number {
  return Math.round(80 + level * level * 30);
}

function emptyAttrs(): HeroAttributes {
  return { strength: 0, agility: 0, vitality: 0, resonance: 0 };
}

export function defaultArtificialBells(): Record<ArtificialBellId, number> {
  return {
    stillchime: 2,
    sunderToller: 1,
    tideknell: 0,
    hollowChime: 0,
    curfewBell: 0,
  };
}

export function createInitialSave(): SaveData {
  const salvageCharm: EquipmentItem = {
    id: 'starter_flint_charm',
    name: 'Alderbrook Flint-Charm',
    slot: 'charm',
    rarity: 'Rare',
    level: 1,
    stats: { resonance: 2, agility: 2, xpBonus: 12 },
    sellValue: 32,
    flavor: 'Alina’s lucky brass striker for lighting damp ruin torches.',
  };

  const vaelorRing: EquipmentItem = {
    id: 'starter_vaelor_ring',
    name: 'Scratched Vaelor Signet',
    slot: 'ring',
    rarity: 'Common',
    level: 1,
    stats: { strength: 2, vitality: 2 },
    sellValue: 24,
    flavor: 'Ser Garren’s filed-down house band from Caelum.',
  };

  const redgapCloak: EquipmentItem = {
    id: 'starter_tracker_cloak',
    name: 'Pine-Dyed Scout Cloak',
    slot: 'armor',
    rarity: 'Rare',
    level: 1,
    stats: { agility: 3, maxHp: 22, def: 2 },
    sellValue: 34,
    flavor: 'Worn by Sareth on cold watches through Redgap Ridge.',
  };

  const emberSeax: EquipmentItem = {
    id: 'starter_collegium_seax',
    name: 'Scorched Ritual Seax',
    slot: 'weapon',
    rarity: 'Rare',
    level: 1,
    stats: { atk: 7, resonance: 2, critChance: 4 },
    sellValue: 38,
    flavor: 'Vespera’s curved iron knife, warm to the touch.',
  };

  return {
    version: 4,
    level: 1,
    xp: 0,
    statPoints: 4,
    skillPoints: 2,
    gold: 135,
    salvageEchoes: 0,
    rations: 3,
    maxRations: 5,
    materials: {
      silverveinIron: 3,
      saltLinen: 2,
      relicScrap: 1,
      ancientBronze: 1,
    },
    artificialBells: defaultArtificialBells(),
    equippedBell: 'stillchime',
    totalBellsShattered: 0,
    outpostStamps: 0,
    completedCommissions: [],
    boardRotation: 0,
    commissionCompletions: {},
    clearedStages: [],
    allocatedAttributes: {
      alina: emptyAttrs(),
      sareth: emptyAttrs(),
      garren: emptyAttrs(),
      vespera: emptyAttrs(),
    },
    weaponTiers: {
      alina: 1,
      sareth: 1,
      garren: 1,
      vespera: 1,
    },
    weaponSockets: {
      alina: null,
      sareth: null,
      garren: null,
      vespera: null,
    },
    skills: {},
    equipped: {
      alina: { weapon: null, armor: null, ring: null, charm: salvageCharm.id },
      sareth: { weapon: null, armor: redgapCloak.id, ring: null, charm: null },
      garren: { weapon: null, armor: null, ring: vaelorRing.id, charm: null },
      vespera: { weapon: emberSeax.id, armor: null, ring: null, charm: null },
    },
    inventory: [salvageCharm, redgapCloak, vaelorRing, emberSeax],
    mealsCooked: {},
    permanentBonuses: {
      maxHp: 0,
      strength: 0,
      agility: 0,
      vitality: 0,
      resonance: 0,
    },
    relicsFound: [],
    unlockedStageIndex: 0,
    bestRanks: {},
    totalEnemiesDefeated: 0,
    highestCombo: 0,
    completedFinale: false,
    metCompanions: [],
  };
}

function normalizeSave(parsed: Partial<SaveData>): SaveData | null {
  if (
    !parsed ||
    (parsed.version !== 3 && parsed.version !== 4) ||
    !parsed.equipped?.alina ||
    !parsed.allocatedAttributes?.alina
  ) {
    return null;
  }

  const base = createInitialSave();
  const rawBells: Partial<Record<ArtificialBellId, number>> =
    parsed.artificialBells ?? defaultArtificialBells();
  const mergedBells: Record<ArtificialBellId, number> = {
    stillchime: rawBells.stillchime ?? 0,
    sunderToller: rawBells.sunderToller ?? 0,
    tideknell: rawBells.tideknell ?? 0,
    hollowChime: rawBells.hollowChime ?? 0,
    curfewBell: rawBells.curfewBell ?? 0,
  };

  const bestRanks = parsed.bestRanks ?? {};
  const clearedStages = Array.from(
    new Set([...(parsed.clearedStages ?? []), ...Object.keys(bestRanks)])
  );

  let highestClearedIdx = -1;
  for (const stage of STAGES) {
    if (clearedStages.includes(stage.id)) {
      highestClearedIdx = Math.max(highestClearedIdx, stage.index);
    }
  }
  const unlockedStageIndex = Math.min(
    STAGES.length - 1,
    Math.max(0, parsed.unlockedStageIndex ?? 0, highestClearedIdx + 1)
  );

  const completedFinale = Boolean(
    parsed.completedFinale ||
      clearedStages.includes('alderbrook-ridge') ||
      bestRanks['alderbrook-ridge']
  );

  const stamps = parsed.outpostStamps ?? 0;
  const outpost = getOutpostLevel(stamps);

  return {
    ...base,
    ...parsed,
    version: 4,
    maxRations: Math.max(parsed.maxRations ?? 5, 5 + outpost.maxRationsBonus),
    materials: {
      ...base.materials,
      ...(parsed.materials ?? {}),
    },
    permanentBonuses: {
      ...base.permanentBonuses,
      ...(parsed.permanentBonuses ?? {}),
    },
    allocatedAttributes: {
      ...base.allocatedAttributes,
      ...(parsed.allocatedAttributes ?? {}),
    },
    weaponTiers: {
      ...base.weaponTiers,
      ...(parsed.weaponTiers ?? {}),
    },
    equipped: {
      ...base.equipped,
      ...(parsed.equipped ?? {}),
    },
    artificialBells: mergedBells,
    equippedBell: parsed.equippedBell ?? 'stillchime',
    totalBellsShattered: parsed.totalBellsShattered ?? 0,
    outpostStamps: stamps,
    completedCommissions: parsed.completedCommissions ?? [],
    boardRotation: parsed.boardRotation ?? 0,
    commissionCompletions: parsed.commissionCompletions ?? {},
    clearedStages,
    bestRanks,
    unlockedStageIndex,
    completedFinale,
    metCompanions: Array.isArray(parsed.metCompanions) ? parsed.metCompanions : [],
    weaponSockets: {
      ...base.weaponSockets,
      ...(parsed.weaponSockets ?? {}),
    },
  };
}

export function loadSave(slot: SaveSlotIndex = getActiveSlot()): SaveData | null {
  try {
    const raw = localStorage.getItem(slotStorageKey(slot));
    if (!raw) return null;
    return normalizeSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    return null;
  }
}

export function persistSave(data: SaveData, slot: SaveSlotIndex = getActiveSlot()): void {
  try {
    localStorage.setItem(slotStorageKey(slot), JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export function clearSave(slot: SaveSlotIndex = getActiveSlot()): void {
  try {
    localStorage.removeItem(slotStorageKey(slot));
  } catch {
    // Ignore
  }
}

export function listSaveSlots(): SaveSlotSummary[] {
  return ([1, 2, 3] as SaveSlotIndex[]).map((slot) => {
    const data = loadSave(slot);
    if (!data) {
      return { slot, exists: false, level: 0, gold: 0, relics: 0, stamps: 0, highestCombo: 0 };
    }
    return {
      slot,
      exists: true,
      level: data.level,
      gold: data.gold,
      relics: data.relicsFound.length,
      stamps: data.outpostStamps || 0,
      highestCombo: data.highestCombo || 0,
    };
  });
}

export function exportSaveJson(data: SaveData): string {
  return JSON.stringify(data, null, 2);
}

export function importSaveJson(raw: string): SaveData | null {
  try {
    return normalizeSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    return null;
  }
}

export function computeHeroStats(save: SaveData, heroId: HeroId): ComputedHeroStats {
  const base = HERO_PROFILES[heroId];
  const tierIdx = Math.min(
    FORGE_TIERS.length - 1,
    Math.max(0, (save.weaponTiers[heroId] || 1) - 1)
  );
  const forge = FORGE_TIERS[tierIdx];
  const outpost = getOutpostLevel(save.outpostStamps || 0);
  const lvlBonus = Math.max(0, save.level - 1);
  const alloc = save.allocatedAttributes[heroId] || emptyAttrs();

  const discRank = save.skills.ironDiscipline || 0;
  const footRank = save.skills.footwork || 0;
  const bastionRank = save.skills.vaelorBastion || 0;
  const salvageRank = save.skills.salvageSense || 0;
  const emberRank = save.skills.emberCraft || 0;
  const leechRank = save.skills.cinderLeech || 0;
  const linkRank = save.skills.linkAssault || 0;
  const bellRank = save.skills.brassAcoustics || 0;

  const attributes: HeroAttributes = {
    strength:
      base.baseAttributes.strength +
      lvlBonus * (base.autoGrowth.strength || 0) +
      alloc.strength +
      discRank * 3 +
      save.permanentBonuses.strength,
    agility:
      base.baseAttributes.agility +
      lvlBonus * (base.autoGrowth.agility || 0) +
      alloc.agility +
      footRank * 3 +
      save.permanentBonuses.agility,
    vitality:
      base.baseAttributes.vitality +
      lvlBonus * (base.autoGrowth.vitality || 0) +
      alloc.vitality +
      bastionRank * 3 +
      save.permanentBonuses.vitality,
    resonance:
      base.baseAttributes.resonance +
      lvlBonus * (base.autoGrowth.resonance || 0) +
      alloc.resonance +
      emberRank * 3 +
      save.permanentBonuses.resonance,
  };

  let gearAtk = 0;
  let gearHp = 0;
  let gearDef = 0;
  let gearCrit = 0;
  let gearXp = 0;
  let gearLifesteal = 0;
  let gearLink = 0;

  const slots: GearSlot[] = ['weapon', 'armor', 'ring', 'charm'];
  for (const slot of slots) {
    const itemId = save.equipped[heroId]?.[slot];
    if (!itemId) continue;
    const item = save.inventory.find((i) => i.id === itemId);
    if (!item) continue;
    attributes.strength += item.stats.strength ?? 0;
    attributes.agility += item.stats.agility ?? 0;
    attributes.vitality += item.stats.vitality ?? 0;
    attributes.resonance += item.stats.resonance ?? 0;
    gearAtk += item.stats.atk ?? 0;
    gearHp += item.stats.maxHp ?? 0;
    gearDef += item.stats.def ?? 0;
    gearCrit += item.stats.critChance ?? 0;
    gearXp += item.stats.xpBonus ?? 0;
    gearLifesteal += item.stats.lifesteal ?? 0;
    gearLink += item.stats.linkBonus ?? 0;
  }

  const socketId = save.weaponSockets?.[heroId] ?? null;
  const socketBon = socketId ? RESONANCE_SOCKETS[socketId]?.bonuses : undefined;

  const maxHp = Math.round(
    base.baseHp +
      attributes.vitality * 10 +
      lvlBonus * 12 +
      bastionRank * 20 +
      outpost.maxHpBonus +
      save.permanentBonuses.maxHp +
      gearHp +
      (socketBon?.maxHp ?? 0)
  );

  const maxMp = Math.round(base.baseMp + attributes.resonance * 3.5 + lvlBonus * 4);

  const primaryAttrAtk =
    heroId === 'sareth'
      ? attributes.agility * 1.45 + attributes.strength * 0.9
      : heroId === 'vespera'
        ? attributes.resonance * 1.45 + attributes.strength * 0.75
        : attributes.strength * 1.75 + attributes.agility * 0.45;

  const atk = Math.round(
    base.baseAtk +
      primaryAttrAtk +
      forge.atkBonus +
      outpost.atkBonus +
      gearAtk +
      (socketBon?.atk ?? 0)
  );
  const def = Math.round(base.baseDef + attributes.vitality * 0.75 + gearDef + (socketBon?.def ?? 0));
  const critChance = Math.min(
    80,
    Math.round(
      base.baseCrit +
        attributes.agility * 0.9 +
        forge.critBonus +
        discRank * 2 +
        gearCrit +
        (socketBon?.critChance ?? 0)
    )
  );
  const moveSpeed = Math.min(
    460,
    Math.round(base.moveSpeed + (attributes.agility - base.baseAttributes.agility) * 3.2)
  );
  const xpBonus = salvageRank * 15 + gearXp;
  const lifesteal = Math.min(28, leechRank * 2 + gearLifesteal + (socketBon?.lifesteal ?? 0));
  const linkBonus =
    linkRank * 24 + Math.round(attributes.resonance * 1.5) + gearLink + (socketBon?.linkBonus ?? 0);
  const skillPowerBonus =
    emberRank * 12 + Math.round(attributes.resonance * 2.2) + (socketBon?.skillPowerBonus ?? 0);
  const bellPowerBonus =
    bellRank * 22 +
    Math.round(attributes.resonance * 2.5) +
    (outpost.level >= 4 ? 20 : 0);

  return {
    attributes,
    maxHp,
    maxMp,
    atk,
    def,
    critChance,
    xpBonus,
    lifesteal,
    linkBonus,
    skillPowerBonus,
    bellPowerBonus,
    moveSpeed,
    weaponTier: forge.tier,
    weaponAuraColor: forge.auraColor,
  };
}

export function grantXp(
  save: SaveData,
  amount: number
): { nextSave: SaveData; levelsGained: number } {
  let level = save.level;
  let xp = save.xp + amount;
  let statPoints = save.statPoints;
  let skillPoints = save.skillPoints;
  let levelsGained = 0;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    statPoints += 3;
    skillPoints += 1;
    levelsGained += 1;
  }

  return {
    nextSave: {
      ...save,
      level,
      xp,
      statPoints,
      skillPoints,
    },
    levelsGained,
  };
}
