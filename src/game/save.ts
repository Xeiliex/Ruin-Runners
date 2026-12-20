import { EnvironmentalRecovery } from './EnvironmentalRecovery';
import { PersistentWorldState } from './PersistentWorldState';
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
  // Proper lore-accurate starting character setups for all 4 heroes
  const alinaBlade: EquipmentItem = {
    id: 'starter_road_steel',
    name: 'Road-Steel Longsword',
    slot: 'weapon',
    rarity: 'Common',
    level: 1,
    stats: { atk: 6, agility: 1, critChance: 3 },
    sellValue: 26,
    flavor: 'Alina’s well-oiled salvage blade, nicked along the fuller from cellar locks.',
  };

  const alinaCloak: EquipmentItem = {
    id: 'starter_indigo_cloak',
    name: 'Weathered Indigo Cloak',
    slot: 'armor',
    rarity: 'Common',
    level: 1,
    stats: { maxHp: 18, def: 2, vitality: 1 },
    sellValue: 24,
    flavor: 'Salt-lined road wool stitched for long rains along the Silvervein.',
  };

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

  const sarethBow: EquipmentItem = {
    id: 'starter_ironback_bow',
    name: 'Ironback Yew Longbow',
    slot: 'weapon',
    rarity: 'Rare',
    level: 2,
    stats: { atk: 9, agility: 3, critChance: 5 },
    sellValue: 36,
    flavor: 'Seasoned in Redgap frost; draws clean even in driving mountain rain.',
  };

  const redgapCloak: EquipmentItem = {
    id: 'starter_tracker_cloak',
    name: 'Pine-Dyed Scout Cloak',
    slot: 'armor',
    rarity: 'Rare',
    level: 2,
    stats: { agility: 3, maxHp: 24, def: 2 },
    sellValue: 34,
    flavor: 'Worn by Sareth on cold watches through Redgap Ridge.',
  };

  const vaelorBlade: EquipmentItem = {
    id: 'starter_vaelor_blade',
    name: 'Filed-Crest Vaelor Broadsword',
    slot: 'weapon',
    rarity: 'Rare',
    level: 4,
    stats: { atk: 12, strength: 3, vitality: 2 },
    sellValue: 44,
    flavor: 'Heavy Caelum castle-steel with House Vaelor’s stag emblem ground away.',
  };

  const vaelorPlate: EquipmentItem = {
    id: 'starter_vaelor_plate',
    name: 'Dented Vaelor Cuirass',
    slot: 'armor',
    rarity: 'Rare',
    level: 4,
    stats: { maxHp: 42, def: 5, vitality: 2 },
    sellValue: 42,
    flavor: 'Scarred by siege hammers during Caelum’s highland succession purge.',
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

  const emberSeax: EquipmentItem = {
    id: 'starter_collegium_seax',
    name: 'Scorched Ritual Seax',
    slot: 'weapon',
    rarity: 'Rare',
    level: 5,
    stats: { atk: 11, resonance: 4, critChance: 6 },
    sellValue: 46,
    flavor: 'Vespera’s curved iron knife, warm to the touch with Collegium fire-bindings.',
  };

  const vesperaCoat: EquipmentItem = {
    id: 'starter_ember_coat',
    name: 'Collegium Ember-Coat',
    slot: 'armor',
    rarity: 'Rare',
    level: 5,
    stats: { maxHp: 28, def: 3, resonance: 3 },
    sellValue: 44,
    flavor: 'Plum-violet longcoat with high flared cuffs hiding faded inquisitor scars.',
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
      alina: { weapon: alinaBlade.id, armor: alinaCloak.id, ring: null, charm: salvageCharm.id },
      sareth: { weapon: sarethBow.id, armor: redgapCloak.id, ring: null, charm: null },
      garren: { weapon: vaelorBlade.id, armor: vaelorPlate.id, ring: vaelorRing.id, charm: null },
      vespera: { weapon: emberSeax.id, armor: vesperaCoat.id, ring: null, charm: null },
    },
    inventory: [
      alinaBlade,
      alinaCloak,
      salvageCharm,
      sarethBow,
      redgapCloak,
      vaelorBlade,
      vaelorPlate,
      vaelorRing,
      emberSeax,
      vesperaCoat,
    ],
    mealsCooked: {},
    permanentBonuses: {
      maxHp: 0,
      strength: 0,
      agility: 0,
      vitality: 0,
      resonance: 0,
    },
    relicsFound: [],
    discoveredLoreIds: [],
    unlockedStageIndex: 0,
    bestRanks: {},
    totalEnemiesDefeated: 0,
    highestCombo: 0,
    completedFinale: false,
    metCompanions: [],
  };
}

export function normalizeSave(
  parsed: Partial<SaveData>,
  expectedSlotId?: string
): SaveData | null {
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

  // Preserve & backfill starter gear on empty hero slots for existing saves
  const existingInv = Array.isArray(parsed.inventory) ? [...parsed.inventory] : [];
  const mergedEquipped: Record<HeroId, Record<GearSlot, string | null>> = {
    alina: { ...base.equipped.alina, ...(parsed.equipped?.alina ?? {}) },
    sareth: { ...base.equipped.sareth, ...(parsed.equipped?.sareth ?? {}) },
    garren: { ...base.equipped.garren, ...(parsed.equipped?.garren ?? {}) },
    vespera: { ...base.equipped.vespera, ...(parsed.equipped?.vespera ?? {}) },
  };
  for (const starter of base.inventory) {
    if (!existingInv.some((i) => i.id === starter.id)) {
      const ownerHero = (['alina', 'sareth', 'garren', 'vespera'] as HeroId[]).find(
        (h) => base.equipped[h][starter.slot] === starter.id
      );
      if (ownerHero && !mergedEquipped[ownerHero][starter.slot]) {
        existingInv.push(starter);
        mergedEquipped[ownerHero][starter.slot] = starter.id;
      }
    }
  }

  const stamps = parsed.outpostStamps ?? 0;
  const outpost = getOutpostLevel(stamps);

  return {
    ...base,
    ...parsed,
    version: 4,
    maxRations: Math.max(parsed.maxRations ?? 5, 5 + outpost.maxRationsBonus),
    discoveredLoreIds: Array.isArray(parsed.discoveredLoreIds) ? parsed.discoveredLoreIds : [],
    inventory: existingInv.slice(0, 80),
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
    equipped: mergedEquipped,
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
    persistentWorld: (() => {
      if (!parsed.persistentWorld) return undefined;
      const targetSlot = expectedSlotId ?? (parsed.persistentWorld.slotId || 'slot_0');
      const pw = new PersistentWorldState(targetSlot);
      const res = pw.restore(parsed.persistentWorld, { expectedSlotId: expectedSlotId });
      return res.status === 'ok' ? pw.serialize() : undefined;
    })(),
    environmentalRecovery: (() => {
      if (!parsed.environmentalRecovery) return undefined;
      const er = new EnvironmentalRecovery();
      const res = er.restore(parsed.environmentalRecovery);
      return res.status === 'ok' ? er.serialize() : undefined;
    })(),
    weaponSockets: {
      ...base.weaponSockets,
      ...(parsed.weaponSockets ?? {}),
    },
  };
}

function slotBackupKey(slot: SaveSlotIndex): string {
  return `${slotStorageKey(slot)}_backup`;
}

export const SUPPORTED_CAMPAIGN_SCHEMA_VERSION = 3;

export type SaveLoadStatus =
  | 'ok'
  | 'missing'
  | 'invalid_json'
  | 'invalid_structure'
  | 'unsupported_version'
  | 'recovered_from_backup'
  | 'storage_error';

export interface SaveLoadResult {
  status: SaveLoadStatus;
  data: SaveData | null;
  fromBackup: boolean;
  warning?: string;
}

export interface SaveWriteResult {
  ok: boolean;
  error?: string;
}

function isStructurallyValidCampaignSave(raw: unknown): raw is Partial<SaveData> & { schemaVersion?: number } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.level !== 'number' || !Number.isFinite(obj.level) || obj.level < 1) return false;
  if (typeof obj.gold !== 'number' || !Number.isFinite(obj.gold) || obj.gold < 0) return false;
  if (obj.schemaVersion !== undefined) {
    if (typeof obj.schemaVersion !== 'number' || !Number.isFinite(obj.schemaVersion)) return false;
  }
  return true;
}

export function loadSaveWithStatus(slot: SaveSlotIndex = getActiveSlot()): SaveLoadResult {
  let primaryRaw: string | null = null;
  try {
    primaryRaw = localStorage.getItem(slotStorageKey(slot));
  } catch (err) {
    return {
      status: 'storage_error',
      data: null,
      fromBackup: false,
      warning: err instanceof Error ? err.message : 'Unable to read storage',
    };
  }

  let primaryFailure: SaveLoadStatus = 'missing';
  if (primaryRaw !== null) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(primaryRaw);
    } catch {
      primaryFailure = 'invalid_json';
      parsed = undefined;
    }
    if (primaryFailure !== 'invalid_json') {
      if (!isStructurallyValidCampaignSave(parsed)) {
        primaryFailure = 'invalid_structure';
      } else if (
        typeof parsed.schemaVersion === 'number' &&
        parsed.schemaVersion > SUPPORTED_CAMPAIGN_SCHEMA_VERSION
      ) {
        // NEVER silently replace a newer unsupported campaign save with an older backup!
        return {
          status: 'unsupported_version',
          data: null,
          fromBackup: false,
          warning: `Unsupported save schema version ${parsed.schemaVersion} (max ${SUPPORTED_CAMPAIGN_SCHEMA_VERSION})`,
        };
      } else {
        return {
          status: 'ok',
          data: normalizeSave(parsed, `slot_${slot}`),
          fromBackup: false,
        };
      }
    }
  }

  // Attempt reversible backup recovery ONLY for missing/corrupt/invalid-structure primary saves.
  try {
    const backupRaw = localStorage.getItem(slotBackupKey(slot));
    if (!backupRaw) {
      return { status: primaryFailure, data: null, fromBackup: false };
    }
    const parsedBackup = JSON.parse(backupRaw) as unknown;
    if (!isStructurallyValidCampaignSave(parsedBackup)) {
      return { status: primaryFailure, data: null, fromBackup: false };
    }
    if (
      typeof parsedBackup.schemaVersion === 'number' &&
      parsedBackup.schemaVersion > SUPPORTED_CAMPAIGN_SCHEMA_VERSION
    ) {
      return { status: 'unsupported_version', data: null, fromBackup: false };
    }
    return {
      status: 'recovered_from_backup',
      data: normalizeSave(parsedBackup, `slot_${slot}`),
      fromBackup: true,
      warning: `Recovered slot_${slot} from valid backup after ${primaryFailure}`,
    };
  } catch {
    return { status: primaryFailure, data: null, fromBackup: false };
  }
}

export function loadSave(slot: SaveSlotIndex = getActiveSlot()): SaveData | null {
  return loadSaveWithStatus(slot).data;
}

export function persistSaveWithStatus(
  data: SaveData,
  slot: SaveSlotIndex = getActiveSlot()
): SaveWriteResult {
  try {
    const key = slotStorageKey(slot);
    if (!isStructurallyValidCampaignSave(data)) {
      return { ok: false, error: 'Refusing to persist structurally invalid campaign data' };
    }
    const encoded = JSON.stringify(data);
    // Validate previous payload as structurally valid AND compatible before promoting to backup!
    const prev = localStorage.getItem(key);
    if (prev) {
      try {
        const parsedPrev = JSON.parse(prev) as unknown;
        if (
          isStructurallyValidCampaignSave(parsedPrev) &&
          (parsedPrev.schemaVersion === undefined ||
            parsedPrev.schemaVersion <= SUPPORTED_CAMPAIGN_SCHEMA_VERSION)
        ) {
          localStorage.setItem(slotBackupKey(slot), prev);
        }
      } catch {
        // Do not overwrite good backup with corrupted previous payload.
      }
    }
    localStorage.setItem(key, encoded);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Storage write failed',
    };
  }
}

export function persistSave(data: SaveData, slot: SaveSlotIndex = getActiveSlot()): boolean {
  return persistSaveWithStatus(data, slot).ok;
}

export function clearSave(slot: SaveSlotIndex = getActiveSlot()): void {
  try {
    localStorage.removeItem(slotStorageKey(slot));
    localStorage.removeItem(slotBackupKey(slot));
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

export function importSaveJson(raw: string, expectedSlotId?: string): SaveData | null {
  try {
    return normalizeSave(JSON.parse(raw) as Partial<SaveData>, expectedSlotId);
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
