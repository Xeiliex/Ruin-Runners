import { useState } from 'react';
import { Flame, Plus } from 'lucide-react';
import { HERO_ORDER, playableHeroes, HERO_PROFILES, RARITY_COLORS } from '../game/data';
import { computeHeroStats, xpForNextLevel } from '../game/save';
import { sound } from '../game/sound';
import type { EquipmentItem, GearSlot, HeroAttributes, HeroId, SaveData } from '../game/types';
import { HeroPixelSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';

interface PartyGearPanelProps {
  save: SaveData;
  initialHero?: HeroId;
  onUpdateSave: (next: SaveData) => void;
  onNotify?: (msg: string) => void;
  compact?: boolean;
}

const ATTR_META: Array<{
  key: keyof HeroAttributes;
  label: string;
  short: string;
  desc: string;
  color: string;
}> = [
  {
    key: 'strength',
    label: 'Strength',
    short: 'STR',
    desc: 'Increases sword & physical Attack Power',
    color: '#fbbf24',
  },
  {
    key: 'agility',
    label: 'Agility',
    short: 'AGI',
    desc: 'Increases Crit Rate, bow damage, and Speed',
    color: '#4ade80',
  },
  {
    key: 'vitality',
    label: 'Vitality',
    short: 'VIT',
    desc: 'Increases Max HP and armor Defense',
    color: '#93c5fd',
  },
  {
    key: 'resonance',
    label: 'Resonance',
    short: 'RES',
    desc: 'Increases Max MP, Bell/Fire Skills, and Link Bursts',
    color: '#fb923c',
  },
];

export function PartyGearPanel({
  save,
  initialHero = 'alina',
  onUpdateSave,
  onNotify,
  compact = false,
}: PartyGearPanelProps) {
  const [selectedHero, setSelectedHero] = useState<HeroId>(playableHeroes(save.completedFinale).includes(initialHero) ? initialHero : "alina");
  const [slotFilter, setSlotFilter] = useState<GearSlot | 'all'>('all');

  const activeStats = computeHeroStats(save, selectedHero);
  const profile = HERO_PROFILES[selectedHero];
  const xpNeeded = xpForNextLevel(save.level);

  const handleAllocateAttr = (attr: keyof HeroAttributes) => {
    if (save.statPoints <= 0) return;
    sound.playPhozon();
    const cur = save.allocatedAttributes[selectedHero];
    onUpdateSave({
      ...save,
      statPoints: save.statPoints - 1,
      allocatedAttributes: {
        ...save.allocatedAttributes,
        [selectedHero]: {
          ...cur,
          [attr]: cur[attr] + 1,
        },
      },
    });
    onNotify?.(`Increased ${profile.name}'s ${attr} by +1.`);
  };

  const handleEquipItem = (item: EquipmentItem) => {
    const nextEquipped = {
      alina: { ...save.equipped.alina },
      sareth: { ...save.equipped.sareth },
      garren: { ...save.equipped.garren },
      vespera: { ...save.equipped.vespera },
    };

    // Unequip from any other hero currently wearing this item
    for (const h of HERO_ORDER) {
      if (nextEquipped[h][item.slot] === item.id) {
        nextEquipped[h][item.slot] = null;
      }
    }
    nextEquipped[selectedHero][item.slot] = item.id;
    sound.playPhozon();
    onUpdateSave({
      ...save,
      equipped: nextEquipped,
    });
    onNotify?.(`Equipped ${item.name} on ${profile.name}.`);
  };

  const handleUnequipSlot = (slot: GearSlot) => {
    onUpdateSave({
      ...save,
      equipped: {
        ...save.equipped,
        [selectedHero]: {
          ...save.equipped[selectedHero],
          [slot]: null,
        },
      },
    });
  };

  const handleSellItem = (item: EquipmentItem) => {
    const owner = HERO_ORDER.find((h) => Object.values(save.equipped[h]).includes(item.id));
    if (owner) {
      onNotify?.(`Unequip ${item.name} from ${HERO_PROFILES[owner].name} before salvaging.`);
      return;
    }
    sound.playChest();
    onUpdateSave({
      ...save,
      gold: save.gold + item.sellValue,
      inventory: save.inventory.filter((i) => i.id !== item.id),
    });
    onNotify?.(`Salvaged ${item.name} for ${item.sellValue} Silver.`);
  };

  const filteredInventory =
    slotFilter === 'all'
      ? save.inventory
      : save.inventory.filter((i) => i.slot === slotFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Column: Hero Selector, Attribute Allocation & Derived Stats */}
      <div className="lg:col-span-5 bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-5 space-y-4">
        {/* 4-Hero Segmented Switcher */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#130f0c] rounded-md border border-[#342a21]">
          {playableHeroes(save.completedFinale).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setSelectedHero(h)}
              className={`py-2 px-1 text-xs font-semibold rounded transition-colors whitespace-nowrap truncate ${
                selectedHero === h
                  ? 'bg-[#2e251d] text-[#faf4ea]'
                  : 'text-[#9e9180] hover:text-[#e5d5bc]'
              }`}
            >
              {HERO_PROFILES[h].name.replace('Ser ', '')}
            </button>
          ))}
        </div>

        {/* Hero Identity, Live 16-Bit Sprite & Level / XP */}
        <div className="flex items-center gap-3.5">
          <HeroPortrait
            heroId={selectedHero}
            className="w-16 h-16 rounded-md border border-[#5c4a38]"
          />
          <div className="shrink-0 bg-[#120e0b] border border-[#342a21] rounded-md px-1 py-0.5 flex items-center justify-center">
            <HeroPixelSprite
              heroId={selectedHero}
              auraColor={activeStats.weaponAuraColor}
              scale={2}
            />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#faf4ea] truncate">
                {profile.name}
              </h2>
              <span className="font-mono text-xs text-[#fbbf24] font-semibold tabular-nums shrink-0">
                Lv. {save.level}
              </span>
            </div>
            <div className="text-xs text-[#d9a441] truncate">{profile.title}</div>
            <div className="space-y-1 pt-0.5">
              <div className="flex justify-between text-[11px] font-mono text-[#b8aa97] tabular-nums">
                <span>EXP</span>
                <span>
                  {save.xp} / {xpNeeded}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#2a211b] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#d9a441]"
                  style={{ width: `${Math.min(100, (save.xp / Math.max(1, xpNeeded)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Core Attribute Allocator (Strength / Agility / Vitality / Resonance) */}
        <div className="border-t border-[#342a21] pt-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#e5d5bc]">Core Attributes</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                save.statPoints > 0 ? 'text-[#fbbf24]' : 'text-[#8d7f6e]'
              }`}
            >
              {save.statPoints} Stat Point{save.statPoints === 1 ? '' : 's'} Available
            </span>
          </div>

          <div className="space-y-2">
            {ATTR_META.map((a) => {
              const val = activeStats.attributes[a.key];
              return (
                <div
                  key={a.key}
                  className="flex items-center justify-between gap-3 px-3 py-2 bg-[#14100d] border border-[#312820] rounded-md"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold" style={{ color: a.color }}>
                        {a.short}
                      </span>
                      <span className="text-[#f5efe6] font-medium">{a.label}</span>
                    </div>
                    <div className="text-[11px] text-[#9c8e7c] truncate">{a.desc}</div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-sm font-semibold text-[#faf4ea] tabular-nums w-7 text-right">
                      {val}
                    </span>
                    <button
                      type="button"
                      disabled={save.statPoints <= 0}
                      onClick={() => handleAllocateAttr(a.key)}
                      aria-label={`Increase ${a.label}`}
                      className={`p-1.5 rounded transition-colors ${
                        save.statPoints > 0
                          ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                          : 'bg-[#26201b] text-[#5e5348] cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Derived Combat Telemetry */}
        <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-[#342a21] pt-3.5">
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Max HP</div>
            <div className="text-[#faf4ea] font-semibold">{activeStats.maxHp}</div>
          </div>
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Attack</div>
            <div className="text-[#fbbf24] font-semibold">{activeStats.atk}</div>
          </div>
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Defense</div>
            <div className="text-[#faf4ea] font-semibold">{activeStats.def}</div>
          </div>
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Crit Rate</div>
            <div className="text-[#4ade80] font-semibold">{activeStats.critChance}%</div>
          </div>
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Speed</div>
            <div className="text-[#93c5fd] font-semibold">{activeStats.moveSpeed}</div>
          </div>
          <div className="bg-[#14100d] px-2.5 py-2 rounded border border-[#2c231c]">
            <div className="text-[10px] text-[#9c8e7c]">Skill Bonus</div>
            <div className="text-[#fb923c] font-semibold">+{activeStats.skillPowerBonus}%</div>
          </div>
        </div>

        {/* Hero Combat Kit: Skill, Custom AOE & Ultimate */}
        <div className="space-y-1.5 border-t border-[#342a21] pt-3 text-xs">
          <div className="text-[#c8bba8] font-medium">Signature Combat Kit</div>
          <div className="bg-[#14100d] border border-[#2c231c] rounded p-2 space-y-1">
            <div>
              <span className="font-mono text-[#38bdf8]">[K] {profile.skillName}:</span>{' '}
              <span className="text-[#b8aa97]">{profile.skillDesc}</span>
            </div>
            <div>
              <span className="font-mono text-[#c084fc]">[U] AOE — {profile.aoeName}:</span>{' '}
              <span className="text-[#b8aa97]">{profile.aoeDesc}</span>
            </div>
            <div>
              <span className="font-mono text-[#fde047]">[V] ULT — {profile.ultName}:</span>{' '}
              <span className="text-[#b8aa97]">{profile.ultDesc}</span>
            </div>
          </div>
        </div>

        {/* Equipped 4 Gear Slots */}
        <div className="space-y-2 border-t border-[#342a21] pt-3.5">
          <div className="text-xs font-medium text-[#c8bba8]">Equipped Gear ({profile.name})</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(['weapon', 'armor', 'ring', 'charm'] as GearSlot[]).map((slot) => {
              const id = save.equipped[selectedHero][slot];
              const item = save.inventory.find((i) => i.id === id);
              return (
                <div
                  key={slot}
                  className="flex items-center justify-between px-3 py-2 bg-[#14100d] border border-[#342a21] rounded-md text-xs gap-2"
                >
                  <div className="min-w-0">
                    <span className="capitalize text-[#9c8e7c] mr-1.5">{slot}:</span>
                    {item ? (
                      <span
                        className="font-semibold truncate"
                        style={{ color: RARITY_COLORS[item.rarity].text }}
                      >
                        {item.name}
                      </span>
                    ) : (
                      <span className="text-[#6e6256]">Empty</span>
                    )}
                  </div>
                  {item && (
                    <button
                      type="button"
                      onClick={() => handleUnequipSlot(slot)}
                      className="text-[11px] text-[#b8aa97] hover:text-[#f87171] shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Loot Satchel & Equipment Drops */}
      <div className="lg:col-span-7 bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-5 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#faf4ea]">
              Loot Satchel ({save.inventory.length})
            </h2>
            <div className="text-xs text-[#a89b88]">
              Equipping onto <strong className="text-[#f5efe6]">{profile.name}</strong>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#130f0c] rounded-md border border-[#342a21] text-xs">
            {(['all', 'weapon', 'armor', 'ring', 'charm'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlotFilter(s)}
                className={`px-2.5 py-1 capitalize rounded transition-colors whitespace-nowrap ${
                  slotFilter === s
                    ? 'bg-[#2e251d] text-[#faf4ea] font-medium'
                    : 'text-[#9e9180] hover:text-[#e5d5bc]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {filteredInventory.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 text-sm text-[#9c8e7c]">
            <Flame className="w-7 h-7 text-[#6b5a49] mb-2" />
            <p>Defeat enemies and open chests on expeditions to collect loot drops.</p>
          </div>
        ) : (
          <div
            className={`space-y-2.5 overflow-y-auto pr-1 ${
              compact ? 'max-h-[420px]' : 'max-h-[540px]'
            }`}
          >
            {filteredInventory.map((item) => {
              const owner = HERO_ORDER.find((h) => save.equipped[h][item.slot] === item.id);
              const isEquippedHere = owner === selectedHero;
              const rarityStyle = RARITY_COLORS[item.rarity];

              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: rarityStyle.bg,
                    borderColor: rarityStyle.border,
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold" style={{ color: rarityStyle.text }}>
                        {item.name}
                      </span>
                      <span className="text-xs text-[#b8aa97] capitalize">
                        · {item.rarity} {item.slot} · Lv.{item.level}
                      </span>
                      {owner && (
                        <span className="text-xs text-[#6ee7b7] font-medium">
                          · Equipped ({HERO_PROFILES[owner].name})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs font-mono tabular-nums text-[#f0e6d6]">
                      {item.stats.strength ? (
                        <span className="text-[#fbbf24]">+{item.stats.strength} STR</span>
                      ) : null}
                      {item.stats.agility ? (
                        <span className="text-[#4ade80]">+{item.stats.agility} AGI</span>
                      ) : null}
                      {item.stats.vitality ? (
                        <span className="text-[#93c5fd]">+{item.stats.vitality} VIT</span>
                      ) : null}
                      {item.stats.resonance ? (
                        <span className="text-[#fb923c]">+{item.stats.resonance} RES</span>
                      ) : null}
                      {item.stats.atk ? <span>+{item.stats.atk} ATK</span> : null}
                      {item.stats.maxHp ? <span>+{item.stats.maxHp} HP</span> : null}
                      {item.stats.def ? <span>+{item.stats.def} DEF</span> : null}
                      {item.stats.critChance ? <span>+{item.stats.critChance}% Crit</span> : null}
                      {item.stats.xpBonus ? <span>+{item.stats.xpBonus}% XP</span> : null}
                      {item.stats.lifesteal ? (
                        <span>+{item.stats.lifesteal}% Leech</span>
                      ) : null}
                      {item.stats.linkBonus ? <span>+{item.stats.linkBonus}% Link</span> : null}
                    </div>

                    <p className="text-xs text-[#a89b88]">{item.flavor}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isEquippedHere}
                      onClick={() => handleEquipItem(item)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                        isEquippedHere
                          ? 'bg-[#2a221c] text-[#8d7f6e] cursor-default'
                          : 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                      }`}
                    >
                      {isEquippedHere ? 'Equipped' : 'Equip'}
                    </button>
                    {!owner && (
                      <button
                        type="button"
                        onClick={() => handleSellItem(item)}
                        className="px-3 py-2 text-xs font-medium text-[#d6cab8] bg-[#211b17] border border-[#4a3d31] hover:border-[#d9a441] rounded transition-colors whitespace-nowrap"
                      >
                        Salvage (+{item.sellValue}S)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
