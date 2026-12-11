import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Hammer,
  Map,
  Shield,
  Swords,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  ASSETS,
  CONTRACT_STAGES,
  FORGE_TIERS,
  HERO_ORDER,
  HERO_PROFILES,
  LORE_CODEX,
  MATERIAL_META,
  MEAL_RECIPES,
  OUTPOST_COMMISSIONS,
  OUTPOST_LEVELS,
  SKILL_TREE,
  STAGES,
  getOutpostLevel,
} from '../game/data';
import { xpForNextLevel } from '../game/save';
import { sound } from '../game/sound';
import type {
  ArtificialBellId,
  HeroId,
  MaterialId,
  OutpostCommission,
  SaveData,
  StageConfig,
  StageTheme,
} from '../game/types';
import { ArtificialBellSprite, HeroPixelSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';
import { PartyGearPanel } from './PartyGearPanel';

type TownTab = 'chapters' | 'bells' | 'outpost' | 'party' | 'forge' | 'hearth' | 'codex';

interface TownHubProps {
  save: SaveData;
  muted: boolean;
  onToggleMute: () => void;
  onUpdateSave: (next: SaveData) => void;
  onStartStage: (stage: StageConfig) => void;
  onBackToTitle: () => void;
}

const THEME_GRADIENTS: Record<StageTheme, { bg: string; accent: string }> = {
  tollhouse: {
    bg: 'linear-gradient(135deg, #2d1e2f 0%, #6b3b3d 55%, #a8643e 100%)',
    accent: '#fbbf24',
  },
  granary: {
    bg: 'linear-gradient(135deg, #17120e 0%, #3b2a1e 58%, #573d29 100%)',
    accent: '#fb923c',
  },
  watchtower: {
    bg: 'linear-gradient(135deg, #12182d 0%, #2d3559 55%, #5c3b52 100%)',
    accent: '#93c5fd',
  },
  abbey: {
    bg: 'linear-gradient(135deg, #0b181f 0%, #153742 55%, #1d4e56 100%)',
    accent: '#5eead4',
  },
  kiln: {
    bg: 'linear-gradient(135deg, #190d0b 0%, #4d1f13 55%, #8a3418 100%)',
    accent: '#f97316',
  },
  caveApproach: {
    bg: 'linear-gradient(135deg, #090e1a 0%, #17253d 55%, #1f3338 100%)',
    accent: '#e2e8f0',
  },
};

export function TownHub({
  save,
  muted,
  onToggleMute,
  onUpdateSave,
  onStartStage,
  onBackToTitle,
}: TownHubProps) {
  const [tab, setTab] = useState<TownTab>('chapters');
  const [feedback, setFeedback] = useState<string | null>(null);

  const outpost = getOutpostLevel(save.outpostStamps || 0);
  const nextOutpost = OUTPOST_LEVELS.find((o) => o.level === outpost.level + 1) || null;
  const curioDiscount = outpost.level >= 3 ? 0.85 : 1.0;

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const hasMaterials = (req: Partial<Record<MaterialId, number>>) =>
    (Object.keys(req) as MaterialId[]).every((k) => (save.materials[k] || 0) >= (req[k] || 0));

  const spendMaterials = (
    current: Record<MaterialId, number>,
    req: Partial<Record<MaterialId, number>>
  ): Record<MaterialId, number> => {
    const next = { ...current };
    (Object.keys(req) as MaterialId[]).forEach((k) => {
      next[k] = Math.max(0, (next[k] || 0) - (req[k] || 0));
    });
    return next;
  };

  const handleEquipBell = (bellId: ArtificialBellId) => {
    onUpdateSave({
      ...save,
      equippedBell: bellId,
    });
    notify(`Equipped ${ARTIFICIAL_BELLS[bellId].name} to your tactical belt [R].`);
  };

  const handleCraftBell = (bellId: ArtificialBellId) => {
    const def = ARTIFICIAL_BELLS[bellId];
    if (outpost.level < def.unlockOutpostLevel) {
      notify(`Requires Outpost Lv.${def.unlockOutpostLevel} (earn Stamps in Guild Errands).`);
      return;
    }
    if (save.gold < def.craftGold || !hasMaterials(def.materials)) {
      notify('Insufficient Silver or bronze/salvage alloys for this casting.');
      return;
    }
    sound.playForge();
    onUpdateSave({
      ...save,
      gold: save.gold - def.craftGold,
      materials: spendMaterials(save.materials, def.materials),
      artificialBells: {
        ...save.artificialBells,
        [bellId]: (save.artificialBells[bellId] || 0) + 1,
      },
      equippedBell: (save.artificialBells[save.equippedBell] || 0) <= 0 ? bellId : save.equippedBell,
    });
    notify(
      `Cast 1× ${def.name}! Remember: mortal bronze shatters permanently after a single toll.`
    );
  };

  const handleBuyBell = (bellId: ArtificialBellId) => {
    const def = ARTIFICIAL_BELLS[bellId];
    const price = Math.round(def.buyGold * curioDiscount);
    if (outpost.level < def.unlockOutpostLevel) return;
    if (save.gold < price) {
      notify('Not enough Silver for Old Fenn’s smuggled casting.');
      return;
    }
    sound.playChest();
    onUpdateSave({
      ...save,
      gold: save.gold - price,
      artificialBells: {
        ...save.artificialBells,
        [bellId]: (save.artificialBells[bellId] || 0) + 1,
      },
      equippedBell: (save.artificialBells[save.equippedBell] || 0) <= 0 ? bellId : save.equippedBell,
    });
    notify(`Purchased 1× ${def.name} from Old Fenn’s Curio Stall.`);
  };

  const getCommissionProgress = (comm: OutpostCommission): { cur: number; ready: boolean } => {
    if (comm.kind === 'enemies') {
      const cur = save.totalEnemiesDefeated || 0;
      return { cur, ready: cur >= comm.targetCount };
    }
    if (comm.kind === 'combo') {
      const cur = save.highestCombo || 0;
      return { cur, ready: cur >= comm.targetCount };
    }
    if (comm.kind === 'bellsShattered') {
      const cur = save.totalBellsShattered || 0;
      return { cur, ready: cur >= comm.targetCount };
    }
    if (comm.kind === 'material' && comm.materialId) {
      const cur = save.materials[comm.materialId] || 0;
      return { cur, ready: cur >= comm.targetCount };
    }
    if (comm.kind === 'stageClear' && comm.stageId) {
      const cleared =
        (save.clearedStages || []).includes(comm.stageId) || Boolean(save.bestRanks[comm.stageId]);
      return { cur: cleared ? 1 : 0, ready: cleared };
    }
    return { cur: 0, ready: false };
  };

  const handleClaimCommission = (comm: OutpostCommission) => {
    if ((save.completedCommissions || []).includes(comm.id)) return;
    const { ready } = getCommissionProgress(comm);
    if (!ready) return;

    let nextMats = { ...save.materials };
    if (comm.kind === 'material' && comm.materialId) {
      nextMats = spendMaterials(nextMats, { [comm.materialId]: comm.targetCount });
    }
    if (comm.rewardMaterial) {
      nextMats[comm.rewardMaterial.id] =
        (nextMats[comm.rewardMaterial.id] || 0) + comm.rewardMaterial.count;
    }

    const nextBells = { ...save.artificialBells };
    if (comm.rewardBell) {
      nextBells[comm.rewardBell.id] = (nextBells[comm.rewardBell.id] || 0) + comm.rewardBell.count;
    }

    const nextStamps = (save.outpostStamps || 0) + comm.stampsGranted;
    const upgradedOutpost = getOutpostLevel(nextStamps);
    const nextMaxRations = Math.max(save.maxRations, 5 + upgradedOutpost.maxRationsBonus);

    sound.playStamp();
    onUpdateSave({
      ...save,
      gold: save.gold + comm.rewardGold,
      materials: nextMats,
      artificialBells: nextBells,
      outpostStamps: nextStamps,
      maxRations: nextMaxRations,
      rations:
        upgradedOutpost.level > outpost.level
          ? nextMaxRations
          : Math.min(nextMaxRations, save.rations),
      completedCommissions: [...(save.completedCommissions || []), comm.id],
    });

    if (upgradedOutpost.level > outpost.level) {
      notify(
        `STAMP CARD UPGRADE! Outpost reached Lv.${upgradedOutpost.level}: ${upgradedOutpost.name}!`
      );
    } else {
      notify(`Commission Stamped! +${comm.stampsGranted} Stamp · +${comm.rewardGold} Silver.`);
    }
  };

  const handleExchangeMaterial = (matId: MaterialId, echoCost: number, silverCost: number) => {
    if (save.salvageEchoes < echoCost || save.gold < silverCost) {
      notify('Not enough Salvage Echoes or Silver for this trade.');
      return;
    }
    sound.playChest();
    onUpdateSave({
      ...save,
      salvageEchoes: save.salvageEchoes - echoCost,
      gold: save.gold - silverCost,
      materials: {
        ...save.materials,
        [matId]: (save.materials[matId] || 0) + 1,
      },
    });
    notify(`Traded for +1 ${MATERIAL_META[matId].name} at Old Fenn’s Exchange.`);
  };

  const handleForgeWeapon = (heroId: HeroId) => {
    const currentTier = save.weaponTiers[heroId] || 1;
    const nextForge = FORGE_TIERS.find((f) => f.tier === currentTier + 1);
    if (!nextForge) return;
    if (save.gold < nextForge.goldCost || !hasMaterials(nextForge.materials)) {
      notify('Insufficient Silver or salvage materials.');
      return;
    }
    sound.playForge();
    onUpdateSave({
      ...save,
      gold: save.gold - nextForge.goldCost,
      materials: spendMaterials(save.materials, nextForge.materials),
      weaponTiers: {
        ...save.weaponTiers,
        [heroId]: nextForge.tier,
      },
    });
    notify(
      `${HERO_PROFILES[heroId].name}'s ${HERO_PROFILES[heroId].weaponName} tempered to ${nextForge.titleSuffix} (Tier ${nextForge.tier}).`
    );
  };

  const handleCookMeal = (recipeId: string) => {
    const recipe = MEAL_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (save.gold < recipe.goldCost || !hasMaterials(recipe.materials)) {
      notify('Insufficient Silver or provisions for this meal.');
      return;
    }
    sound.playCook();
    onUpdateSave({
      ...save,
      gold: save.gold - recipe.goldCost,
      materials: spendMaterials(save.materials, recipe.materials),
      rations: Math.min(save.maxRations, save.rations + recipe.rationsGranted),
      mealsCooked: {
        ...save.mealsCooked,
        [recipe.id]: (save.mealsCooked[recipe.id] || 0) + 1,
      },
      permanentBonuses: {
        maxHp: save.permanentBonuses.maxHp + (recipe.permanentBonus.maxHp || 0),
        strength: save.permanentBonuses.strength + (recipe.permanentBonus.strength || 0),
        agility: save.permanentBonuses.agility + (recipe.permanentBonus.agility || 0),
        vitality: save.permanentBonuses.vitality + (recipe.permanentBonus.vitality || 0),
        resonance: save.permanentBonuses.resonance + (recipe.permanentBonus.resonance || 0),
      },
    });
    notify(`Prepared ${recipe.name}! Permanent attributes boosted & Rations restocked.`);
  };

  const handleUpgradeSkill = (skillId: string) => {
    const def = SKILL_TREE.find((s) => s.id === skillId);
    if (!def) return;
    const rank = save.skills[skillId] || 0;
    if (rank >= def.maxRank || save.skillPoints <= 0) return;
    sound.playLevelUp();
    onUpdateSave({
      ...save,
      skillPoints: save.skillPoints - 1,
      skills: {
        ...save.skills,
        [skillId]: rank + 1,
      },
    });
    notify(`Learned ${def.name} (Rank ${rank + 1}/${def.maxRank}).`);
  };

  const xpNeeded = xpForNextLevel(save.level);
  const totalBellsOwned = ARTIFICIAL_BELL_ORDER.reduce(
    (sum, id) => sum + (save.artificialBells[id] || 0),
    0
  );
  const claimableCommissions = OUTPOST_COMMISSIONS.filter(
    (c) => !(save.completedCommissions || []).includes(c.id) && getCommissionProgress(c).ready
  ).length;

  const navItems: Array<{ id: TownTab; label: string; icon: typeof Map; badge?: number }> = [
    { id: 'chapters', label: 'Expeditions (9)', icon: Map },
    { id: 'bells', label: `Artificial Bells (${totalBellsOwned})`, icon: Bell },
    { id: 'outpost', label: 'Outpost & Stamps', icon: Award, badge: claimableCommissions },
    { id: 'party', label: 'Stats & Loot', icon: Shield, badge: save.statPoints },
    { id: 'forge', label: 'Salvage Forge', icon: Hammer },
    { id: 'hearth', label: 'Camp Hearth', icon: UtensilsCrossed },
    { id: 'codex', label: 'Skills & Ledger', icon: BookOpen, badge: save.skillPoints },
  ];

  return (
    <div className="relative min-h-screen w-full bg-[#110e0c] text-[#f5efe6] flex flex-col">
      <div className="fixed inset-0 z-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_#261d17_0%,_#120f0d_55%,_#0b0907_100%)]" />

      {/* Top Navigation Header */}
      <header className="relative z-10 border-b border-[#3a3027] bg-[#16120f]/92 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-[#f5efe6] hover:text-[#d9a441] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#b8aa97]" />
            <span>{outpost.name}</span>
            <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-[#2c2218] text-[#fbbf24] border border-[#5c472c]">
              Lv.{outpost.level}
            </span>
          </button>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2c241d] text-[#f5efe6] border border-[#5c4a38]'
                      : 'text-[#bfb29f] hover:text-[#f5efe6] hover:bg-[#221c17]'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#d9a441]" />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono text-xs font-semibold text-[#fbbf24] tabular-nums">
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 text-[#d6cab8] hover:text-[#d9a441] border border-[#3a3027] rounded-md transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Party & Outpost Resource Strip */}
      <div className="relative z-10 border-b border-[#2e261f] bg-[#1a1511]/90">
        <div className="max-w-7xl mx-auto px-5 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-3 text-[#e5d5bc]">
            <span>
              Party Lv. <strong className="text-[#fbbf24]">{save.level}</strong>
            </span>
            <span className="text-[#5c4d3e]">·</span>
            <span>
              EXP {save.xp}/{xpNeeded}
            </span>
            <span className="text-[#5c4d3e]">·</span>
            <span>
              Silver <strong className="text-[#fbbf24]">{save.gold}S</strong>
            </span>
            <span className="text-[#5c4d3e]">·</span>
            <span>
              Echoes <strong className="text-[#5eead4]">{save.salvageEchoes}</strong>
            </span>
            <span className="text-[#5c4d3e]">·</span>
            <span>
              Stamps <strong className="text-[#f59e0b]">{save.outpostStamps}</strong>
            </span>
            <span className="text-[#5c4d3e]">·</span>
            <span>
              Rations <strong className="text-[#6ee7b7]">{save.rations}/{save.maxRations}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[#c8bba8]">
            {(Object.keys(MATERIAL_META) as MaterialId[]).map((mat) => (
              <span key={mat}>
                {MATERIAL_META[mat].name}:{' '}
                <strong style={{ color: MATERIAL_META[mat].color }}>
                  {save.materials[mat] || 0}
                </strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 max-w-7xl w-full mx-auto px-5 py-7 flex-1">
        {feedback && (
          <div className="mb-6 px-4 py-3 bg-[#241d16] border border-[#d9a441]/60 rounded-md text-sm text-[#fef3c7]">
            {feedback}
          </div>
        )}

        {/* TAB 1: EXPEDITIONS (6 STORY RUINS + 3 HIGH-COMBAT SKIRMISH CONTRACTS) */}
        {tab === 'chapters' && (
          <div className="space-y-8">
            {/* Active Artificial Bell Belt Loadout Strip */}
            <div className="bg-[#191410] border border-[#4a3b2c] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="p-2 bg-[#110d0a] border border-[#3d3024] rounded-md shrink-0">
                  <ArtificialBellSprite
                    bellId={save.equippedBell}
                    cracked={(save.artificialBells[save.equippedBell] || 0) <= 0}
                    size={42}
                  />
                </div>
                <div>
                  <div className="text-xs font-mono text-[#d9a441]">
                    Equipped Artificial Bell [Press R in Combat — Shatters on Single Use]
                  </div>
                  <div className="font-display text-lg font-bold text-[#faf4ea]">
                    {ARTIFICIAL_BELLS[save.equippedBell].name}{' '}
                    <span className="text-sm font-mono text-[#fbbf24]">
                      (×{save.artificialBells[save.equippedBell] || 0} Carried)
                    </span>
                  </div>
                  <p className="text-xs text-[#c4b7a5] mt-0.5">
                    {ARTIFICIAL_BELLS[save.equippedBell].effectSummary}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {ARTIFICIAL_BELL_ORDER.map((bId) => {
                  const cnt = save.artificialBells[bId] || 0;
                  const active = save.equippedBell === bId;
                  return (
                    <button
                      key={bId}
                      type="button"
                      onClick={() => handleEquipBell(bId)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-mono transition-colors ${
                        active
                          ? 'bg-[#2e2419] border-[#fbbf24] text-[#fef3c7]'
                          : 'bg-[#14100d] border-[#332920] text-[#b8aa97] hover:border-[#6e573b]'
                      }`}
                    >
                      <ArtificialBellSprite bellId={bId} cracked={cnt <= 0} size={20} />
                      <span>×{cnt}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setTab('bells')}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#2c2218] hover:bg-[#3b2e20] text-[#fbbf24] border border-[#6e532b] rounded transition-colors"
                >
                  Cast Bells →
                </button>
              </div>
            </div>

            {/* 6 Main Story Ruins */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-3xl font-bold text-[#faf4ea]">
                    Borderland Ruin Trail · Prologue&apos;s Prologue
                  </h1>
                  <p className="text-sm text-[#c4b7a5] mt-1">
                    Raid six forgotten ruins with Alina, Sareth, Ser Garren, and Vespera — fighting
                    new enemy squads and salvaging bronze all the way to the Alderbrook cave mouth.
                  </p>
                </div>
                <div className="text-xs text-[#b8aa97] font-mono tabular-nums">
                  Relics: {save.relicsFound.length}/{STAGES.length} · Highest Combo:{' '}
                  {save.highestCombo} · Bells Shattered: {save.totalBellsShattered || 0}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {STAGES.map((stage) => {
                  const locked = stage.index > save.unlockedStageIndex;
                  const bestRank = save.bestRanks[stage.id];
                  const relicFound = save.relicsFound.includes(stage.relicId);
                  const swatch = THEME_GRADIENTS[stage.theme];
                  return (
                    <div
                      key={stage.id}
                      className={`bg-[#1b1612]/95 border rounded-lg overflow-hidden flex flex-col justify-between ${
                        locked
                          ? 'border-[#2f2720] opacity-65'
                          : stage.isFinalApproach
                            ? 'border-[#8a6a32]'
                            : 'border-[#45382c]'
                      }`}
                    >
                      <div>
                        <div
                          className="relative h-28 w-full overflow-hidden flex flex-col justify-end p-4"
                          style={{
                            background: locked ? '#1e1915' : swatch.bg,
                          }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/25 to-transparent" />
                          <div className="relative z-10 flex items-end justify-between gap-2">
                            <div>
                              <div
                                className="text-xs font-mono"
                                style={{ color: locked ? '#8d7f6e' : swatch.accent }}
                              >
                                {stage.chapterLabel} · {stage.region}
                              </div>
                              <h2 className="font-display text-lg font-bold text-[#faf4ea] leading-snug">
                                {stage.name}
                              </h2>
                            </div>
                            {bestRank && (
                              <div className="font-display text-2xl font-bold text-[#fbbf24]">
                                {bestRank}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <div className="flex items-center gap-2 text-xs text-[#c8bba8] font-mono tabular-nums">
                            <span>Rec. Lv. {stage.recommendedLevel}</span>
                            <span>·</span>
                            <span>Boss: {stage.bossName}</span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#c4b7a5] leading-relaxed">
                            {stage.description}
                          </p>
                          <p className="text-xs italic text-[#9e9180] leading-relaxed border-t border-[#2e261f] pt-2">
                            {stage.storyExcerpt}
                          </p>
                          <div className="text-xs font-mono text-[#a89b88]">
                            Relic:{' '}
                            <span className={relicFound ? 'text-[#6ee7b7]' : 'text-[#d9a441]'}>
                              {stage.relicName} {relicFound ? '(Recovered)' : '(Unclaimed)'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-4 pb-4">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => onStartStage(stage)}
                          className={`w-full py-2.5 px-4 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                            locked
                              ? 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                              : 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                          }`}
                        >
                          {locked
                            ? `Clear ${STAGES[stage.index - 1].chapterLabel} to Unlock`
                            : stage.isFinalApproach
                              ? 'Approach Alderbrook Cave'
                              : 'Raid Ruin'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3 High-Intensity Frontier Combat Skirmish Contracts */}
            <div className="border-t border-[#342a21] pt-7 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#f97316]">
                    <Swords className="w-4 h-4" />
                    <span>GUILD BOUNTY BOARD · HIGH-DENSITY COMBAT GAUNTLETS</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#faf4ea] mt-0.5">
                    Frontier Skirmish Contracts
                  </h2>
                  <p className="text-sm text-[#c4b7a5]">
                    Repeatable multi-wave battlegrounds packed with Valen shield-walls, Collegium
                    pyromancers, Iron Choir bell-ringers, and Old-Age Bronze drops.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {CONTRACT_STAGES.map((stage) => {
                  const reqIdx = stage.unlockStageReq ?? 0;
                  const locked = save.unlockedStageIndex < reqIdx;
                  const bestRank = save.bestRanks[stage.id];
                  const swatch = THEME_GRADIENTS[stage.theme];
                  return (
                    <div
                      key={stage.id}
                      className={`bg-[#1a1311]/95 border rounded-lg overflow-hidden flex flex-col justify-between ${
                        locked ? 'border-[#2f2720] opacity-65' : 'border-[#6e3b28]'
                      }`}
                    >
                      <div>
                        <div
                          className="relative h-24 w-full overflow-hidden flex flex-col justify-end p-4"
                          style={{ background: locked ? '#1c1714' : swatch.bg }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-t from-[#1a1311] via-transparent to-transparent" />
                          <div className="relative z-10 flex items-end justify-between">
                            <div>
                              <div className="text-xs font-mono text-[#fb923c]">
                                {stage.chapterLabel} · Rec. Lv.{stage.recommendedLevel}
                              </div>
                              <h3 className="font-display text-lg font-bold text-[#faf4ea]">
                                {stage.name}
                              </h3>
                            </div>
                            {bestRank && (
                              <div className="font-display text-2xl font-bold text-[#fbbf24]">
                                {bestRank}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="text-xs font-mono text-[#fca5a5]">
                            Target: {stage.bossName} ({stage.bossTitle})
                          </div>
                          <p className="text-xs text-[#c4b7a5] leading-relaxed">
                            {stage.description}
                          </p>
                          <p className="text-xs italic text-[#9e9180] border-t border-[#2e241f] pt-2">
                            {stage.storyExcerpt}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => onStartStage(stage)}
                          className={`w-full py-2 px-4 text-xs font-semibold rounded-md transition-colors ${
                            locked
                              ? 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                              : 'bg-[#ea580c] text-[#fff7ed] hover:bg-[#f97316]'
                          }`}
                        >
                          {locked
                            ? `Unlock ${STAGES[reqIdx]?.chapterLabel || 'Ruin II'} First`
                            : 'Launch Skirmish Bounty'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BRASSWRIGHT ARTIFICIAL BELL WORKSHOP */}
        {tab === 'bells' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#342a21] pb-5">
              <div>
                <div className="text-xs font-mono text-[#d9a441]">
                  MASTER ORLAN&apos;S ACOUSTIC FOUNDRY &amp; OLD FENN&apos;S SMUGGLED STOCK
                </div>
                <h1 className="font-display text-3xl font-bold text-[#faf4ea] mt-1">
                  Artificial Bells · Single-Use Mortal Castings
                </h1>
                <p className="text-sm text-[#c4b7a5] mt-1 max-w-3xl">
                  Before Alina ever touched a true pre-Collapse Bell, borderland alchemists cast
                  flawed counterfeit chimes from Old-Age Bronze scrap. Each Artificial Bell unleashes
                  one devastating acoustic law in battle (`[R]`) — and{' '}
                  <strong className="text-[#fbbf24]">
                    fractures permanently into shards on its first toll
                  </strong>
                  .
                </p>
              </div>
              <div className="text-xs font-mono text-[#c8bba8] bg-[#1a1511] border border-[#3d3126] rounded-md px-3.5 py-2.5 shrink-0">
                <div>
                  Outpost Tier: <strong className="text-[#fbbf24]">Lv.{outpost.level}</strong>
                </div>
                <div className="text-[#6ee7b7] mt-0.5">
                  {outpost.level >= 3 ? '15% Guild Peddler Discount Active' : 'Reach Outpost Lv.3 for 15% Discount'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {ARTIFICIAL_BELL_ORDER.map((bellId) => {
                const def = ARTIFICIAL_BELLS[bellId];
                const owned = save.artificialBells[bellId] || 0;
                const isEquipped = save.equippedBell === bellId;
                const unlocked = outpost.level >= def.unlockOutpostLevel;
                const canCraft =
                  unlocked && save.gold >= def.craftGold && hasMaterials(def.materials);
                const buyPrice = Math.round(def.buyGold * curioDiscount);
                const canBuy = unlocked && save.gold >= buyPrice;

                return (
                  <div
                    key={bellId}
                    className={`bg-[#1b1612]/95 border rounded-lg p-5 flex flex-col justify-between gap-4 ${
                      !unlocked
                        ? 'border-[#2d251e] opacity-65'
                        : isEquipped
                          ? 'border-[#fbbf24]'
                          : 'border-[#45382c]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <div className="p-2.5 bg-[#120e0b] border border-[#3a2f25] rounded-md shrink-0">
                            <ArtificialBellSprite
                              bellId={bellId}
                              cracked={!unlocked || owned <= 0}
                              size={48}
                            />
                          </div>
                          <div>
                            <div
                              className="text-xs font-mono"
                              style={{ color: unlocked ? def.accentColor : '#8d7f6e' }}
                            >
                              {def.imitatedLaw}
                            </div>
                            <h2 className="font-display text-xl font-bold text-[#faf4ea]">
                              {def.name}
                            </h2>
                            <div className="text-xs font-mono text-[#c8bba8] mt-0.5">
                              In Pouch: <strong className="text-[#fbbf24]">×{owned}</strong> ·{' '}
                              <span className="text-[#f87171]">Breaks Upon Use</span>
                            </div>
                          </div>
                        </div>

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => handleEquipBell(bellId)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded border transition-colors shrink-0 ${
                              isEquipped
                                ? 'bg-[#fbbf24] text-[#140f0b] border-[#fbbf24]'
                                : 'bg-[#241d17] text-[#e5d5bc] border-[#4a3d31] hover:border-[#fbbf24]'
                            }`}
                          >
                            {isEquipped ? 'Equipped [R]' : 'Equip'}
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 text-xs font-mono bg-[#241d17] text-[#a89b88] rounded border border-[#382e24]">
                            Outpost Lv.{def.unlockOutpostLevel}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[#e5d5bc] leading-relaxed">{def.effectSummary}</p>
                      <p className="text-xs italic text-[#9e9180] border-l-2 border-[#4a3b2c] pl-3">
                        {def.shatterLore}
                      </p>
                    </div>

                    <div className="border-t border-[#342a21] pt-3.5 space-y-3">
                      <div className="text-xs font-mono tabular-nums flex flex-wrap items-center gap-3">
                        <span className="text-[#a89b88]">Cast Recipe:</span>
                        <span
                          className={
                            save.gold >= def.craftGold ? 'text-[#fbbf24]' : 'text-[#f87171]'
                          }
                        >
                          {def.craftGold}S
                        </span>
                        {(Object.keys(def.materials) as MaterialId[]).map((mat) => {
                          const req = def.materials[mat] || 0;
                          const have = save.materials[mat] || 0;
                          return (
                            <span
                              key={mat}
                              className={have >= req ? 'text-[#d6cab8]' : 'text-[#f87171]'}
                            >
                              {MATERIAL_META[mat].name} {have}/{req}
                            </span>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => handleCraftBell(bellId)}
                          className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                            canCraft
                              ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                          }`}
                        >
                          Cast at Anvil ({def.craftGold}S + Alloy)
                        </button>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => handleBuyBell(bellId)}
                          className={`py-2 px-3 text-xs font-semibold rounded-md border transition-colors ${
                            canBuy
                              ? 'bg-[#241d17] text-[#fef3c7] border-[#6e532b] hover:bg-[#33281e]'
                              : 'bg-[#1c1713] text-[#786c5f] border-[#2e261f] cursor-not-allowed'
                          }`}
                        >
                          Buy from Fenn ({buyPrice} Silver)
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: EIYUDEN-STYLE OUTPOST DEVELOPMENT, STAMP CARD & MATERIAL EXCHANGE */}
        {tab === 'outpost' && (
          <div className="space-y-8">
            {/* Frontier Stamp Card Banner */}
            <div className="bg-[#1b1612]/95 border border-[#5c4832] rounded-lg p-5 sm:p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#fbbf24]">
                    BELLMARCH FRONTIER CHARTER · EIYUDEN-STYLE OUTPOST EXPANSION
                  </div>
                  <h1 className="font-display text-3xl font-bold text-[#faf4ea] mt-0.5">
                    {outpost.name} (Outpost Lv.{outpost.level} / 5)
                  </h1>
                  <p className="text-sm text-[#c4b7a5] mt-1">{outpost.perkSummary}</p>
                </div>

                <div className="bg-[#120e0b] border border-[#3d3126] rounded-lg px-4 py-3 text-xs font-mono shrink-0">
                  <div className="text-[#fbbf24] text-sm font-bold">
                    Charter Stamps: {save.outpostStamps} / 12
                  </div>
                  <div className="text-[#9e9180] mt-0.5">
                    {nextOutpost
                      ? `${nextOutpost.stampsRequired - save.outpostStamps} more Stamp(s) → ${nextOutpost.name}`
                      : 'Maximum Sovereign Guild Rank Achieved!'}
                  </div>
                </div>
              </div>

              {/* 12 Visual Stamp Slots */}
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
                {Array.from({ length: 12 }).map((_, idx) => {
                  const earned = idx < (save.outpostStamps || 0);
                  return (
                    <div
                      key={idx}
                      className={`h-12 rounded-md border flex flex-col items-center justify-center text-xs font-mono ${
                        earned
                          ? 'bg-[#332414] border-[#fbbf24] text-[#fbbf24]'
                          : 'bg-[#130f0c] border-[#2e251d] text-[#5c4d3e]'
                      }`}
                    >
                      <span className="font-bold">{earned ? '★' : idx + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Town Resident Commissions & Errands */}
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#faf4ea]">
                  Resident Errands &amp; Guild Commissions
                </h2>
                <p className="text-sm text-[#c4b7a5]">
                  Complete tasks for camp specialists and Bellmarch contacts to earn Charter Stamps,
                  Silver, and experimental Artificial Bells.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {OUTPOST_COMMISSIONS.map((comm) => {
                  const done = (save.completedCommissions || []).includes(comm.id);
                  const { cur, ready } = getCommissionProgress(comm);
                  return (
                    <div
                      key={comm.id}
                      className={`p-5 rounded-lg border flex flex-col justify-between gap-4 ${
                        done
                          ? 'bg-[#15120f]/80 border-[#2e3b2e] opacity-80'
                          : ready
                            ? 'bg-[#1f1913] border-[#fbbf24]'
                            : 'bg-[#1b1612]/95 border-[#45382c]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono">
                          <span className="text-[#d9a441]">
                            {comm.clientName} · {comm.clientRole}
                          </span>
                          <span className="text-[#fbbf24]">+{comm.stampsGranted} Stamp</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#faf4ea]">
                          {comm.title}
                        </h3>
                        <p className="text-xs italic text-[#b8aa97] leading-relaxed">
                          {comm.dialogue}
                        </p>
                        <div className="text-xs font-mono text-[#e5d5bc] pt-1">
                          Objective: {comm.requirementText}{' '}
                          {!done && (
                            <span className="text-[#5eead4]">
                              ({Math.min(cur, comm.targetCount)}/{comm.targetCount})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border-t border-[#342a21] pt-3 flex items-center justify-between gap-3">
                        <div className="text-xs font-mono text-[#6ee7b7] flex flex-wrap gap-2">
                          <span>+{comm.rewardGold}S</span>
                          {comm.rewardBell && (
                            <span>
                              · +{comm.rewardBell.count}×{' '}
                              {ARTIFICIAL_BELLS[comm.rewardBell.id].name}
                            </span>
                          )}
                          {comm.rewardMaterial && (
                            <span>
                              · +{comm.rewardMaterial.count}{' '}
                              {MATERIAL_META[comm.rewardMaterial.id].name}
                            </span>
                          )}
                        </div>

                        {done ? (
                          <span className="flex items-center gap-1 text-xs font-mono text-[#6ee7b7] shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Stamped</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={() => handleClaimCommission(comm)}
                            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                              ready
                                ? 'bg-[#fbbf24] text-[#140f0b] hover:bg-[#fde047]'
                                : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                            }`}
                          >
                            {ready ? 'Claim Stamp' : 'In Progress'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Old Fenn's Silvervein Salvage Exchange */}
            <div className="border-t border-[#342a21] pt-7 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#faf4ea]">
                  Old Fenn&apos;s Salvage &amp; Bronze Exchange
                </h2>
                <p className="text-sm text-[#c4b7a5]">
                  Trade absorbed Salvage Echoes ({save.salvageEchoes} owned) and Silver ({save.gold}S)
                  for crafting materials to forge Tier 5 weapons and cast more Artificial Bells.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(
                  [
                    { mat: 'silverveinIron', echoes: 6, silver: 25 },
                    { mat: 'saltLinen', echoes: 5, silver: 20 },
                    { mat: 'relicScrap', echoes: 10, silver: 45 },
                    { mat: 'ancientBronze', echoes: 14, silver: 70 },
                  ] as Array<{ mat: MaterialId; echoes: number; silver: number }>
                ).map((offer) => {
                  const meta = MATERIAL_META[offer.mat];
                  const affordable =
                    save.salvageEchoes >= offer.echoes && save.gold >= offer.silver;
                  return (
                    <div
                      key={offer.mat}
                      className="bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-mono" style={{ color: meta.color }}>
                          Owned: {save.materials[offer.mat] || 0}
                        </div>
                        <h3 className="font-display text-base font-bold text-[#faf4ea] mt-0.5">
                          +1 {meta.name}
                        </h3>
                        <p className="text-xs text-[#b8aa97] mt-1">{meta.shortDesc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() =>
                          handleExchangeMaterial(offer.mat, offer.echoes, offer.silver)
                        }
                        className={`w-full py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                          affordable
                            ? 'bg-[#2c2218] text-[#fbbf24] border border-[#6e532b] hover:bg-[#3b2e20]'
                            : 'bg-[#221c17] text-[#786c5f] cursor-not-allowed'
                        }`}
                      >
                        Trade {offer.echoes} Echoes + {offer.silver}S
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ATTRIBUTES & LOOT */}
        {tab === 'party' && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-[#faf4ea]">
                Party Attributes &amp; Loot Satchel
              </h1>
              <p className="text-sm text-[#c4b7a5] mt-1">
                Allocate level-up Stat Points into Strength, Agility, Vitality, or Resonance (which
                also scales Artificial Bell blast power!) and equip gear across your four companions.
              </p>
            </div>
            <PartyGearPanel save={save} onUpdateSave={onUpdateSave} onNotify={notify} />
          </div>
        )}

        {/* TAB 5: SALVAGE FORGE */}
        {tab === 'forge' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-3xl font-bold text-[#faf4ea]">
                Camp Salvage Forge
              </h1>
              <p className="text-sm text-[#c4b7a5] mt-1">
                Temper gear for Alina, Sareth, Ser Garren, and Vespera using Salvaged Iron,
                Engraved Relics, and Old-Age Bronze pried from border ruins.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {HERO_ORDER.map((heroId) => {
                const profile = HERO_PROFILES[heroId];
                const curTier = save.weaponTiers[heroId] || 1;
                const currentForge = FORGE_TIERS[curTier - 1];
                const nextForge = FORGE_TIERS.find((f) => f.tier === curTier + 1);
                const canAfford =
                  nextForge &&
                  save.gold >= nextForge.goldCost &&
                  hasMaterials(nextForge.materials);

                return (
                  <div
                    key={heroId}
                    className="bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <HeroPortrait
                          heroId={heroId}
                          className="w-16 h-16 rounded-md border border-[#5c4a38]"
                        />
                        <div className="space-y-1">
                          <div className="text-xs text-[#d9a441]">
                            {profile.name} · Tier {curTier} / {FORGE_TIERS.length}
                          </div>
                          <h2 className="font-display text-lg font-bold text-[#faf4ea]">
                            {currentForge.titleSuffix} {profile.weaponName}
                          </h2>
                          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#d6cab8]">
                            <span>+{currentForge.atkBonus} ATK</span>
                            <span>·</span>
                            <span>+{currentForge.critBonus}% Crit</span>
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 bg-[#120e0b] border border-[#342a21] rounded-md px-1 py-0.5">
                        <HeroPixelSprite
                          heroId={heroId}
                          auraColor={currentForge.auraColor}
                          scale={2}
                        />
                      </div>
                    </div>

                    {nextForge ? (
                      <div className="border-t border-[#342a21] pt-3.5 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#c8bba8]">
                            Next:{' '}
                            <strong className="text-[#faf4ea]">{nextForge.titleSuffix}</strong>
                          </span>
                          <span className="font-mono text-[#6ee7b7] tabular-nums">
                            +{nextForge.atkBonus - currentForge.atkBonus} ATK · +
                            {nextForge.critBonus - currentForge.critBonus}% Crit
                          </span>
                        </div>

                        <div className="text-xs font-mono tabular-nums flex flex-wrap gap-3">
                          <span
                            className={
                              save.gold >= nextForge.goldCost ? 'text-[#fbbf24]' : 'text-[#f87171]'
                            }
                          >
                            {nextForge.goldCost} Silver
                          </span>
                          {(Object.keys(nextForge.materials) as MaterialId[]).map((mat) => {
                            const req = nextForge.materials[mat] || 0;
                            const owned = save.materials[mat] || 0;
                            return (
                              <span
                                key={mat}
                                className={owned >= req ? 'text-[#d6cab8]' : 'text-[#f87171]'}
                              >
                                {MATERIAL_META[mat].name} {owned}/{req}
                              </span>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleForgeWeapon(heroId)}
                          className={`w-full py-2 px-4 text-xs font-semibold rounded-md transition-colors ${
                            canAfford
                              ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                          }`}
                        >
                          Forge Tier {nextForge.tier} Weapon
                        </button>
                      </div>
                    ) : (
                      <div className="border-t border-[#342a21] pt-3.5 text-xs text-[#fbbf24] font-medium">
                        Maximum Forge Tier Reached
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 6: CAMP HEARTH */}
        {tab === 'hearth' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#faf4ea]">
                  Salvage Crew Camp Hearth
                </h1>
                <p className="text-sm text-[#c4b7a5] mt-1">
                  Cook warm road meals between ruins to permanently bolster every companion&apos;s
                  attributes and restock Rations.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#6ee7b7]">
                Meal Bonuses: +{save.permanentBonuses.strength} STR · +
                {save.permanentBonuses.agility} AGI · +{save.permanentBonuses.vitality} VIT · +
                {save.permanentBonuses.resonance} RES
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {MEAL_RECIPES.map((recipe) => {
                const canCook =
                  save.gold >= recipe.goldCost && hasMaterials(recipe.materials);
                const cookedCount = save.mealsCooked[recipe.id] || 0;
                return (
                  <div
                    key={recipe.id}
                    className="bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-lg font-bold text-[#faf4ea]">
                          {recipe.name}
                        </h2>
                        <span className="text-xs font-mono text-[#a89b88] tabular-nums">
                          Prepared ×{cookedCount}
                        </span>
                      </div>
                      <p className="text-sm text-[#c4b7a5] leading-relaxed">
                        {recipe.description}
                      </p>
                      <div className="text-xs font-mono tabular-nums text-[#6ee7b7] flex flex-wrap gap-3 pt-1">
                        <span>+{recipe.rationsGranted} Rations</span>
                        {recipe.permanentBonus.maxHp ? (
                          <span>+{recipe.permanentBonus.maxHp} HP</span>
                        ) : null}
                        {recipe.permanentBonus.strength ? (
                          <span>+{recipe.permanentBonus.strength} STR</span>
                        ) : null}
                        {recipe.permanentBonus.agility ? (
                          <span>+{recipe.permanentBonus.agility} AGI</span>
                        ) : null}
                        {recipe.permanentBonus.vitality ? (
                          <span>+{recipe.permanentBonus.vitality} VIT</span>
                        ) : null}
                        {recipe.permanentBonus.resonance ? (
                          <span>+{recipe.permanentBonus.resonance} RES</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="border-t border-[#342a21] pt-4 flex items-center justify-between gap-4">
                      <div className="text-xs font-mono tabular-nums flex flex-wrap gap-3">
                        <span
                          className={
                            save.gold >= recipe.goldCost ? 'text-[#fbbf24]' : 'text-[#f87171]'
                          }
                        >
                          {recipe.goldCost}S
                        </span>
                        {(Object.keys(recipe.materials) as MaterialId[]).map((mat) => {
                          const req = recipe.materials[mat] || 0;
                          const owned = save.materials[mat] || 0;
                          return (
                            <span
                              key={mat}
                              className={owned >= req ? 'text-[#d6cab8]' : 'text-[#f87171]'}
                            >
                              {MATERIAL_META[mat].name} {owned}/{req}
                            </span>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={!canCook}
                        onClick={() => handleCookMeal(recipe.id)}
                        className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          canCook
                            ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                            : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                        }`}
                      >
                        Prepare Meal
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 7: SKILLS & SALVAGE LEDGER */}
        {tab === 'codex' && (
          <div className="space-y-8">
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-bold text-[#faf4ea]">
                    Crew &amp; Tactics Skill Tree
                  </h1>
                  <p className="text-sm text-[#c4b7a5] mt-1">
                    Invest Skill Points earned on level-up across Vanguard, Salvage, and Tactics
                    disciplines — including Counterfeit Bell Resonance!
                  </p>
                </div>
                <div className="text-sm font-mono tabular-nums text-[#fbbf24] font-semibold">
                  Available Skill Points: {save.skillPoints}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {SKILL_TREE.map((skill) => {
                  const rank = save.skills[skill.id] || 0;
                  const maxed = rank >= skill.maxRank;
                  const canLearn = !maxed && save.skillPoints > 0;
                  return (
                    <div
                      key={skill.id}
                      className="bg-[#1b1612]/95 border border-[#45382c] rounded-lg p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-[#d9a441]">{skill.branch}</span>
                          <span className="text-[#e5d5bc] tabular-nums">
                            {rank}/{skill.maxRank}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-bold text-[#faf4ea]">
                          {skill.name}
                        </h2>
                        <p className="text-xs text-[#c4b7a5] leading-relaxed">
                          {skill.description}
                        </p>
                        <div className="text-xs text-[#6ee7b7] pt-0.5">{skill.effectPerRank}</div>
                      </div>

                      <button
                        type="button"
                        disabled={!canLearn}
                        onClick={() => handleUpgradeSkill(skill.id)}
                        className={`w-full py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                          maxed
                            ? 'bg-[#26201b] text-[#d9a441] cursor-default'
                            : canLearn
                              ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                        }`}
                      >
                        {maxed ? 'Mastered' : 'Learn Rank (1 SP)'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#342a21] pt-7 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#faf4ea]">
                  Borderland Salvage Ledger &amp; Character Reference
                </h2>
                <p className="text-sm text-[#c4b7a5] mt-1">
                  Recover relics hidden in each ruin to piece together the trail leading to the
                  hillside cave above Alderbrook.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {LORE_CODEX.map((entry) => {
                  const unlocked =
                    !entry.unlockRequirement ||
                    save.relicsFound.includes(entry.unlockRequirement);
                  return (
                    <div
                      key={entry.id}
                      className={`p-5 rounded-lg border ${
                        unlocked
                          ? 'bg-[#1b1612]/95 border-[#45382c]'
                          : 'bg-[#15110e]/75 border-[#2d251e] opacity-70'
                      }`}
                    >
                      <div className="text-xs text-[#d9a441]">{entry.category}</div>
                      <h3 className="font-display text-lg font-bold text-[#faf4ea] mt-0.5">
                        {unlocked ? entry.title : 'Unclaimed Ruin Note'}
                      </h3>
                      <p className="text-sm text-[#c4b7a5] leading-relaxed mt-2">
                        {unlocked
                          ? entry.body
                          : 'Recover this ruin’s glowing relic during your raid to log the entry.'}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="bg-[#181310] border border-[#3d332a] rounded-lg p-4 space-y-2.5">
                <div className="text-xs text-[#c8bba8]">
                  Tactics Bell Character Reference Sheet (Portrait Basis for High-Detail Sprites)
                </div>
                <img
                  src={ASSETS.tacticsBellSheet}
                  alt="Tactics Bell character reference sheet featuring Alina, Sareth, Ser Garren, and Vespera"
                  referrerPolicy="no-referrer"
                  className="w-full rounded border border-[#342a21]"
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
