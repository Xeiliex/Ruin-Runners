import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { HERO_ORDER, playableHeroes, HERO_PROFILES, RARITY_COLORS } from '../game/data';
import { computeHeroStats, xpForNextLevel } from '../game/save';
import { sound } from '../game/sound';
import type { EquipmentItem, EquipmentStats, GearSlot, HeroAttributes, HeroId, SaveData } from '../game/types';
import { drawGearArt } from '../game/gearArt';
import { HeroPortrait } from './HeroPortrait';

const SLOTS: GearSlot[] = ['weapon', 'armor', 'ring', 'charm'];
const ITEM_STATS: Array<[keyof EquipmentStats, string, string?]> = [
  ['strength', 'Strength'], ['agility', 'Agility'], ['vitality', 'Vitality'], ['resonance', 'Resonance'],
  ['atk', 'Attack'], ['maxHp', 'Max HP'], ['def', 'Defense'], ['critChance', 'Critical chance', '%'],
  ['xpBonus', 'Experience bonus', '%'], ['lifesteal', 'Life steal', '%'], ['linkBonus', 'Link bonus', '%'],
];

function GearIcon({ item }: { item: EquipmentItem }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { slot, rarity } = item;
  useEffect(() => {
    if (ref.current) drawGearArt(ref.current, slot, rarity);
  }, [slot, rarity]);
  return <canvas ref={ref} aria-hidden="true" className="size-9 shrink-0 [image-rendering:pixelated]" />;
}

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
  const roster = playableHeroes(save);
  const [selectedHero, setSelectedHero] = useState<HeroId>(roster.includes(initialHero) ? initialHero : 'alina');
  const [selectedItem, setSelectedItem] = useState<string>();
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


  const inspected = filteredInventory.find((item) => item.id === selectedItem) ?? filteredInventory[0];
  const equipped = inspected && save.inventory.find((item) => item.id === save.equipped[selectedHero][inspected.slot]);
  const owner = inspected && HERO_ORDER.find((hero) => save.equipped[hero][inspected.slot] === inspected.id);
  const silverButton = 'rounded border border-[#614b35] bg-[#282018] px-3 py-2 text-xs text-[#f0dfc7] hover:border-[#d9a441]';
  const panel = 'min-w-0 rounded-lg border border-[#4a3a2d] bg-[#1b1612] p-3 sm:p-4';

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(240px,0.75fr)_minmax(0,1.75fr)]">
      <section className={panel} aria-label="Character equipment">
        <div className="flex items-center gap-3">
          <HeroPortrait heroId={selectedHero} className="size-12 shrink-0 rounded border border-[#654d36]" />
          <div>
            <h2 className="font-display text-lg text-[#f7ead7]">{profile.name}</h2>
            <p className="text-xs text-[#d3b88f]">Level {save.level} · {save.xp}/{xpNeeded} XP</p>
          </div>
        </div>
        {roster.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1" aria-label="Party members">
            {roster.map((hero) => (
              <button
                key={hero}
                type="button"
                data-gamepad-tab="true"
                data-gamepad-active={selectedHero === hero ? 'true' : 'false'}
                aria-pressed={selectedHero === hero}
                className={silverButton}
                onClick={() => setSelectedHero(hero)}
              >
                {HERO_PROFILES[hero].name}
              </button>
            ))}
          </div>
        )}

        <h3 className="mb-2 mt-4 font-display text-sm text-[#dbc49f]">Equipped</h3>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {SLOTS.map((slot) => {
            const item = save.inventory.find((entry) => entry.id === save.equipped[selectedHero][slot]);
            return (
              <div key={slot} className="flex min-w-0 items-center gap-1 rounded border border-[#3c3025] bg-[#15110e]">
                <button type="button" aria-label={`Browse ${slot} gear`} aria-pressed={slotFilter === slot}
                  className="flex min-w-0 flex-1 items-center gap-2 p-1.5 text-left hover:bg-[#2c221a]"
                  onClick={() => {
                    setSlotFilter(slot);
                    setSelectedItem(save.inventory.find((entry) => entry.slot === slot && entry.id !== item?.id)?.id);
                  }}>
                  {item && <GearIcon item={item} />}
                  <span className="min-w-0">
                    <span className="block text-xs capitalize text-[#bfa889]">{slot}</span>
                    <span className="block text-xs font-semibold" style={{ color: item && RARITY_COLORS[item.rarity].text }}>
                      {item?.name ?? 'Empty'}
                    </span>
                  </span>
                </button>
                {item && <button type="button" aria-label={`Remove ${item.name}`} title={`Remove ${item.name}`}
                  className="shrink-0 px-2 py-2 text-[#c9b69d] hover:text-red-300"
                  onClick={() => handleUnequipSlot(slot)}>×</button>}
              </div>
            );
          })}
        </div>
        <details className="mt-4 border-t border-[#48382a] pt-2 text-xs">
          <summary className="cursor-pointer text-[#dec6a4]">Attributes and abilities{save.statPoints > 0 && ` · ${save.statPoints} points`}</summary>
          <div className="my-2 grid grid-cols-2 gap-1">
            {ATTR_META.map((attr) => (
              <div key={attr.key} title={attr.desc} className="flex items-center justify-between gap-1 rounded bg-[#14100d] px-2 py-1">
                <span style={{ color: attr.color }}>{attr.short} {activeStats.attributes[attr.key]}</span>
                <button type="button" disabled={save.statPoints <= 0} aria-label={`Increase ${attr.label}`}
                  className="p-1 disabled:opacity-30" onClick={() => handleAllocateAttr(attr.key)}>
                  <Plus className="size-3" />
                </button>
              </div>
            ))}
          </div>
          <p className="leading-relaxed text-[#d4bfa5]">{activeStats.maxHp} HP · {activeStats.atk} ATK · {activeStats.def} DEF · {activeStats.critChance}% Crit · {activeStats.moveSpeed} Speed · +{activeStats.skillPowerBonus}% Skill</p>
          <dl className="mt-2 space-y-1 text-[#c2ac90]">
            <div><dt className="inline text-[#ebd1ac]">{profile.skillName} [K] </dt><dd className="inline">{profile.skillDesc}</dd></div>
            <div><dt className="inline text-[#ebd1ac]">{profile.aoeName} [U] </dt><dd className="inline">{profile.aoeDesc}</dd></div>
            <div><dt className="inline text-[#ebd1ac]">{profile.ultName} [V] </dt><dd className="inline">{profile.ultDesc}</dd></div>
          </dl>
        </details>
      </section>

      <section className={panel} aria-label="Inventory and gear comparison">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg text-[#f7ead7]">Loot Satchel <span className="text-xs text-[#bfa889]">{save.inventory.length}</span></h2>
          <div className="flex flex-wrap gap-1" aria-label="Filter gear">
            {(['all', ...SLOTS] as const).map((slot) => (
              <button key={slot} type="button" aria-pressed={slotFilter === slot}
                className="rounded px-2 py-1 text-xs capitalize text-[#cfb998] hover:bg-[#31251b] aria-pressed:bg-[#493723] aria-pressed:text-[#fff0d8]"
                onClick={() => setSlotFilter(slot)}>{slot}</button>
            ))}
          </div>
        </div>
        {inspected ? (
          <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <ul className={`space-y-1 overflow-y-auto pr-1 ${compact ? 'max-h-40 sm:max-h-80' : 'max-h-48 sm:max-h-96'}`} aria-label="Inventory items">
              {filteredInventory.map((item) => {
                const style = RARITY_COLORS[item.rarity];
                const wearer = HERO_ORDER.find((hero) => save.equipped[hero][item.slot] === item.id);
                return (
                  <li key={item.id}>
                    <button type="button" aria-pressed={inspected.id === item.id} onClick={() => setSelectedItem(item.id)}
                      className="flex w-full min-w-0 items-center gap-2 rounded border border-[#3a2e24] bg-[#15110e] p-1.5 text-left hover:bg-[#30251b] aria-pressed:border-[#be914f] aria-pressed:bg-[#31251b]">
                      <GearIcon item={item} />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold" style={{ color: style.text }}>{item.name}</span>
                        <span className="block text-[11px] text-[#bea98e]">{wearer ? HERO_PROFILES[wearer].name : `${item.rarity} · Lv. ${item.level}`}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="min-w-0 rounded border border-[#54412e] bg-[#15110e] p-3">
              <h3 className="font-display text-sm text-[#dec6a4]">Compare <span className="capitalize">{inspected.slot}</span></h3>
              <table className="mt-2 w-full table-fixed text-xs">
                <thead className="text-[#c0ac90]">
                  <tr><th scope="col" className="w-[34%] text-left font-normal">Bonus</th>
                    {[equipped, inspected].map((item, index) => (
                      <th key={index} scope="col" className="pb-2 align-top font-normal">
                        <span className="block">{index === 0 ? 'Equipped' : 'Inventory'}</span>
                        <span className="block break-words font-semibold" style={{ color: item && RARITY_COLORS[item.rarity].text }}>{item?.name ?? 'Empty'}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {ITEM_STATS.filter(([key]) => equipped?.stats[key] || inspected.stats[key]).map(([key, label, unit = '']) => {
                    const current = equipped?.stats[key] ?? 0;
                    const next = inspected.stats[key] ?? 0;
                    const delta = next - current;
                    return <tr key={key} className="border-t border-[#3a2d22]">
                      <th scope="row" className="py-1.5 text-left font-normal text-[#c4af94]">{label}</th>
                      <td className="text-center">{current}{unit}</td>
                      <td className="text-center">{next}{unit}{delta !== 0 && (
                        <span className={delta > 0 ? 'text-emerald-300' : 'text-red-300'}> ({delta > 0 ? '+' : ''}{delta}{unit})</span>
                      )}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-xs leading-relaxed text-[#bfaa90]">{inspected.flavor}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-gamepad-primary="true"
                  data-gamepad-label="Equip"
                  disabled={owner === selectedHero}
                  className="rounded bg-[#d9a441] px-3 py-2 text-xs font-semibold text-[#140f0b] hover:bg-[#e5b659] disabled:bg-[#2a221c] disabled:text-[#ac9a83]"
                  onClick={() => handleEquipItem(inspected)}
                >
                  {owner === selectedHero ? 'Equipped' : owner ? `Equip from ${HERO_PROFILES[owner].name} (X)` : 'Equip (X)'}
                </button>
                {!owner && (
                  <button
                    type="button"
                    data-gamepad-secondary="true"
                    data-gamepad-label="Salvage"
                    className={silverButton}
                    onClick={() => handleSellItem(inspected)}
                  >
                    Salvage (+{inspected.sellValue}S · Y)
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : <p className="py-4 text-sm text-[#bfaa90]">{save.inventory.length ? 'No items in this slot.' : 'Collect gear from enemies and chests on expeditions.'}</p>}
      </section>
    </div>
  );
}