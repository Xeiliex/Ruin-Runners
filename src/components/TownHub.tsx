import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CloudRain,
  Compass,
  Flame,
  Hammer,
  Map,
  RefreshCw,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  CampEngine,
  type CampHudSync,
  type CampPromptState,
  type CampTab,
} from '../game/CampEngine';
import { WORLD_LORE_TABLETS } from '../game/lore';
import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  ASSETS,
  BESTIARY_ENTRIES,
  CONTRACT_STAGES,
  FORGE_TIERS,
  HERO_ORDER,
  playableHeroes,
  HERO_PROFILES,
  LORE_CODEX,
  MATERIAL_META,
  MEAL_RECIPES,
  MOVE_LIST_ENTRIES,
  OUTPOST_COMMISSIONS,
  OUTPOST_LEVELS,
  RESONANCE_SOCKETS,
  RESONANCE_SOCKET_ORDER,
  SKILL_TREE,
  STAGES,
  TRAINING_STAGE,
  getOutpostLevel,
} from '../game/data';
import { xpForNextLevel } from '../game/save';
import { TouchControls } from './TouchControls';
import { TouchSettingChip } from './TouchControlsSetting';
import { useDeviceCapabilities } from '../game/device';
import { sound } from '../game/sound';
import type {
  ArtificialBellId,
  HeroId,
  MaterialId,
  OutpostCommission,
  ResonanceSocketId,
  RunDifficulty,
  SaveData,
  StageConfig,
  StageTheme,
  WeatherKind,
} from '../game/types';
import { CampShopLayout } from './CampShopLayout';
import { DialogueModal } from './DialogueModal';
import { TAVERN_MEETINGS, type TavernMeeting } from '../game/dialogue';
import { ArtificialBellSprite, HeroPixelSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';
import { PartyGearPanel } from './PartyGearPanel';

type TownTab = CampTab;

interface TownHubProps {
  save: SaveData;
  muted: boolean;
  difficulty: RunDifficulty;
  onChangeDifficulty: (d: RunDifficulty) => void;
  onToggleMute: () => void;
  onUpdateSave: (next: SaveData) => void;
  onStartStage: (stage: StageConfig, diff?: RunDifficulty) => void;
  onBackToTitle: () => void;
}

const THEME_GRADIENTS: Record<StageTheme, { bg: string; accent: string }> = {
  camp: {
    bg: 'linear-gradient(135deg, #1b2234 0%, #3b2d22 55%, #6e4526 100%)',
    accent: '#fbbf24',
  },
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
  scar: {
    bg: 'linear-gradient(135deg, #171114 0%, #3a2320 55%, #6e3a24 100%)',
    accent: '#f59e0b',
  },
  caveApproach: {
    bg: 'linear-gradient(135deg, #090e1a 0%, #17253d 55%, #1f3338 100%)',
    accent: '#e2e8f0',
  },
};

const EXCHANGE_OFFERS: Array<{ mat: MaterialId; echoes: number; silver: number }> = [
  { mat: 'silverveinIron', echoes: 6, silver: 25 },
  { mat: 'saltLinen', echoes: 5, silver: 20 },
  { mat: 'relicScrap', echoes: 10, silver: 45 },
  { mat: 'ancientBronze', echoes: 14, silver: 70 },
];

export function TownHub({
  save,
  muted,
  difficulty,
  onChangeDifficulty,
  onToggleMute,
  onUpdateSave,
  onStartStage,
  onBackToTitle,
}: TownHubProps) {
  const device = useDeviceCapabilities();
  const mobile = device.mobileUi;
  const [tab, setTab] = useState<TownTab>('chapters');
  const [modalOpen, setModalOpen] = useState(false);
  const [talkingHero, setTalkingHero] = useState<HeroId | null>(null);
  const [activeMeeting, setActiveMeeting] = useState<TavernMeeting | null>(null);
  const [partyInitialHero, setPartyInitialHero] = useState<HeroId>('alina');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shopDialogue, setShopDialogue] = useState<string | null>(null);

  // Selected items inside each JRPG shop counter
  const [forgeSubTab, setForgeSubTab] = useState<'temper' | 'sockets'>('temper');
  const [selectedForgeHero, setSelectedForgeHero] = useState<HeroId>('alina');
  const [selectedSocketId, setSelectedSocketId] = useState<ResonanceSocketId>(
    RESONANCE_SOCKET_ORDER[0]
  );
  const [selectedBellId, setSelectedBellId] = useState<ArtificialBellId>(save.equippedBell);
  const [selectedMealId, setSelectedMealId] = useState<string>(MEAL_RECIPES[0].id);
  const [outpostSubTab, setOutpostSubTab] = useState<'errands' | 'exchange'>('errands');
  const [selectedCommissionId, setSelectedCommissionId] = useState<string>(OUTPOST_COMMISSIONS[0].id);
  const [selectedExchangeMat, setSelectedExchangeMat] = useState<MaterialId>('silverveinIron');
  const [chaptersSubTab, setChaptersSubTab] = useState<'ruins' | 'skirmishes'>('ruins');
  const [codexSubTab, setCodexSubTab] = useState<'skills' | 'moves' | 'bestiary' | 'ledger'>('skills');

  const [prompt, setPrompt] = useState<CampPromptState | null>(null);
  const [hudSync, setHudSync] = useState<CampHudSync>({
    activeHero: 'alina',
    comboCount: 0,
    comboTimer: 0,
    lastMoveName: null,
    weather: 'snow',
  });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const campRef = useRef<CampEngine | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const openStationModal = (target: TownTab) => {
    setDirectoryOpen(false);
    setShopDialogue(null);
    setFeedback(null);
    setTab(target);
    setModalOpen(true);
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const engine = new CampEngine(el, saveRef.current, {
      onOpenStation: (stationTab) => {
        setDirectoryOpen(false);
        setTalkingHero(null);
        setShopDialogue(null);
        setFeedback(null);
        setTab(stationTab);
        setModalOpen(true);
      },
      onTalkCompanion: (heroId) => {
        setDirectoryOpen(false);
        setModalOpen(false);
        setTalkingHero(heroId);
      },
      onToggleDirectory: () => {
        setModalOpen(false);
        setTalkingHero(null);
        setDirectoryOpen((v) => !v);
      },
      onPromptChange: (nextPrompt) => {
        setPrompt(nextPrompt);
      },
      onHudSync: (sync) => {
        setHudSync(sync);
      },
    });
    campRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      campRef.current = null;
    };
  }, []);

  useEffect(() => {
    campRef.current?.updateSave(save);
  }, [save]);

  useEffect(() => {
    campRef.current?.setPaused(modalOpen || talkingHero !== null || directoryOpen);
  }, [modalOpen, talkingHero, directoryOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (talkingHero !== null) setTalkingHero(null);
        else if (modalOpen) setModalOpen(false);
        else if (directoryOpen) setDirectoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, directoryOpen, talkingHero]);

  const outpost = getOutpostLevel(save.outpostStamps || 0);
  const nextOutpost = OUTPOST_LEVELS.find((o) => o.level === outpost.level + 1) || null;
  const curioDiscount = outpost.level >= 3 ? 0.85 : 1.0;

  const notify = (msg: string, dialogueMsg?: string) => {
    setFeedback(msg);
    if (dialogueMsg) setShopDialogue(dialogueMsg);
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
    notify(
      `Equipped ${ARTIFICIAL_BELLS[bellId].name} to your tactical belt [R].`,
      `Slotted your ${ARTIFICIAL_BELLS[bellId].name} cleanly! Tap [R] in the ruins whenever you need a law broken.`
    );
  };

  const handleCraftBell = (bellId: ArtificialBellId) => {
    const def = ARTIFICIAL_BELLS[bellId];
    if (outpost.level < def.unlockOutpostLevel) {
      notify(
        `Requires Outpost Lv.${def.unlockOutpostLevel}.`,
        `My kiln drafts run too cold for a ${def.name} yet. Stamp Outpost Lv.${def.unlockOutpostLevel} first.`
      );
      return;
    }
    if (save.gold < def.craftGold || !hasMaterials(def.materials)) {
      notify(
        'Insufficient Silver or alloys for this casting.',
        'We’re short on Old-Age Bronze or Silver coin. Salvage a few more coffers along the Border Trail.'
      );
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
      `Cast 1× ${def.name}! Remember: mortal bronze shatters on single use.`,
      `Warm out of the brine mold! That ${def.name} rings true—just don’t expect it to survive a second toll.`
    );
  };

  const handleBuyBell = (bellId: ArtificialBellId) => {
    const def = ARTIFICIAL_BELLS[bellId];
    const price = Math.round(def.buyGold * curioDiscount);
    if (outpost.level < def.unlockOutpostLevel) return;
    if (save.gold < price) {
      notify(
        'Not enough Silver for a ready-cast bell.',
        `Even with my foundry margin, I can’t part with a ${def.name} for less than ${price} Silver.`
      );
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
    notify(
      `Purchased 1× ${def.name} (${price}S).`,
      `Sold! Wrapped tight in oiled salt-linen so it won’t hum before battle.`
    );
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
    const isRepeatable = Boolean(comm.repeatable);
    if (!isRepeatable && (save.completedCommissions || []).includes(comm.id)) return;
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
    const prevCount = (save.commissionCompletions || {})[comm.id] || 0;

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
      completedCommissions: isRepeatable
        ? save.completedCommissions || []
        : [...(save.completedCommissions || []), comm.id],
      commissionCompletions: {
        ...(save.commissionCompletions || {}),
        [comm.id]: prevCount + 1,
      },
    });

    if (upgradedOutpost.level > outpost.level) {
      notify(
        `STAMP CARD UPGRADE! Outpost reached Lv.${upgradedOutpost.level}: ${upgradedOutpost.name}!`,
        `Wax seal pressed! Welcome to Lv.${upgradedOutpost.level}, ${upgradedOutpost.name}—every merchant in camp hears the bell!`
      );
    } else if (isRepeatable) {
      notify(
        `Supply Run Delivered (#${prevCount + 1})! +${comm.stampsGranted} Stamp · +${comm.rewardGold}S.`,
        `Marked down in the ledger—drop by again next time the board flips to my seal!`
      );
    } else {
      notify(
        `Commission Stamped! +${comm.stampsGranted} Stamp · +${comm.rewardGold}S.`,
        `Clean work, Ruin-Runner! Here’s your wax stamp and Silver as promised.`
      );
    }
  };

  const handleRotateBoard = () => {
    const nextRot = ((save.boardRotation ?? 0) + 1) % 3;
    sound.playOrb();
    onUpdateSave({
      ...save,
      boardRotation: nextRot,
    });
    const groupLabel = (['A', 'B', 'C'] as const)[nextRot];
    notify(
      `Noticeboard rotated to Supply Group ${groupLabel}!`,
      `Fresh parchment pinned—take a look at the rotating supply contract posted under Group ${groupLabel}.`
    );
  };

  const handleExchangeMaterial = (matId: MaterialId, echoCost: number, silverCost: number) => {
    if (save.salvageEchoes < echoCost || save.gold < silverCost) {
      notify(
        'Not enough Salvage Echoes or Silver for this trade.',
        'Bring back more blue Salvage Echoes from fallen foes and I’ll open the locked crates.'
      );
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
    notify(
      `Traded for +1 ${MATERIAL_META[matId].name}.`,
      `Pleasure doing salvage business! One bundle of ${MATERIAL_META[matId].name}, weighed fair.`
    );
  };

  const handleForgeWeapon = (heroId: HeroId) => {
    const currentTier = save.weaponTiers[heroId] || 1;
    const nextForge = FORGE_TIERS.find((f) => f.tier === currentTier + 1);
    if (!nextForge) return;
    if (save.gold < nextForge.goldCost || !hasMaterials(nextForge.materials)) {
      notify(
        'Insufficient Silver or salvage materials.',
        `I need good iron and coin before I’ll risk warping ${HERO_PROFILES[heroId].name}’s blade on the anvil.`
      );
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
      `${HERO_PROFILES[heroId].name}’s ${HERO_PROFILES[heroId].weaponName} tempered to ${nextForge.titleSuffix} (Tier ${nextForge.tier}).`,
      `Hear that quench-hiss? ${HERO_PROFILES[heroId].name}’s ${HERO_PROFILES[heroId].weaponName} bites deeper at Tier ${nextForge.tier}!`
    );
  };

  const handleSocketWeapon = (heroId: HeroId, socketId: ResonanceSocketId) => {
    const def = RESONANCE_SOCKETS[socketId];
    if (!def) return;
    if ((save.weaponSockets?.[heroId] ?? null) === socketId) {
      notify(
        `${HERO_PROFILES[heroId].name} already has ${def.name} inlaid.`,
        `That crystal’s already seated tight in ${HERO_PROFILES[heroId].name}’s weapon.`
      );
      return;
    }
    if (
      save.salvageEchoes < def.echoCost ||
      save.gold < def.goldCost ||
      !hasMaterials(def.materials)
    ) {
      notify(
        'Insufficient Salvage Echoes, Silver, or materials.',
        'Resonance inlays drink raw Salvage Echoes alongside good iron. Harvest more Echoes in the ruins!'
      );
      return;
    }
    sound.playForge();
    onUpdateSave({
      ...save,
      salvageEchoes: save.salvageEchoes - def.echoCost,
      gold: save.gold - def.goldCost,
      materials: spendMaterials(save.materials, def.materials),
      weaponSockets: {
        ...(save.weaponSockets ?? { alina: null, sareth: null, garren: null, vespera: null }),
        [heroId]: socketId,
      },
    });
    notify(
      `Inlaid ${def.name} into ${HERO_PROFILES[heroId].name}’s ${HERO_PROFILES[heroId].weaponName}!`,
      `Fine crystalline ring! That ${def.name} hums cleanly through ${HERO_PROFILES[heroId].name}’s blade now.`
    );
  };

  const handleCookMeal = (recipeId: string) => {
    const recipe = MEAL_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (save.gold < recipe.goldCost || !hasMaterials(recipe.materials)) {
      notify(
        'Insufficient Silver or provisions for this meal.',
        'Check your satchel—we’ll need Salt-Linen spices and a coin or two before the broth hits a boil.'
      );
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
    notify(
      `Prepared ${recipe.name}! Rations & Stats increased.`,
      `Eat up while it’s steaming! Nothing steadies a sword-arm like ${recipe.name} by a warm fire.`
    );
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
  const activeRotGroup = (['A', 'B', 'C'] as const)[(save.boardRotation ?? 0) % 3];
  const visibleCommissions = OUTPOST_COMMISSIONS.filter((c) => {
    const stageOk = (c.unlockStageReq ?? 0) <= save.unlockedStageIndex;
    const outpostOk = (c.minOutpostLevel ?? 1) <= outpost.level;
    const rotOk = !c.rotationGroup || c.rotationGroup === activeRotGroup;
    return stageOk && outpostOk && rotOk;
  });
  const lockedCommissionsCount = OUTPOST_COMMISSIONS.filter(
    (c) => (c.unlockStageReq ?? 0) > save.unlockedStageIndex || (c.minOutpostLevel ?? 1) > outpost.level
  ).length;

  const claimableCommissions = visibleCommissions.filter(
    (c) =>
      (Boolean(c.repeatable) || !(save.completedCommissions || []).includes(c.id)) &&
      getCommissionProgress(c).ready
  ).length;
  const totalCampBadges = claimableCommissions + save.statPoints + save.skillPoints;

  const availableContracts = CONTRACT_STAGES.filter(stage => save.unlockedStageIndex >= (stage.unlockStageReq ?? 0));
  const boardDay = Math.floor(Date.now() / 86_400_000);
  const boardOffset = availableContracts.length ? boardDay % availableContracts.length : 0;
  const tavernMissions = [...availableContracts.slice(boardOffset), ...availableContracts.slice(0, boardOffset)].slice(0, 2);

  const directoryItems: Array<{
    id: TownTab;
    label: string;
    subtitle: string;
    icon: typeof Map;
    badge?: number;
  }> = [
    { id: 'forge', label: "Bram's Salvage Smithy", subtitle: 'Temper crew weapons', icon: Hammer },
    {
      id: 'bells',
      label: "Tala's Bell Foundry",
      subtitle: `Cast & equip bells (${totalBellsOwned})`,
      icon: Bell,
    },
    { id: 'hearth', label: "Hearth-Kettle Tavern", subtitle: 'Rations and rotating contracts', icon: UtensilsCrossed },
    {
      id: 'outpost',
      label: "Fenn's Charter Hall",
      subtitle: 'Errands & Echo trades',
      icon: Award,
      badge: claimableCommissions,
    },
    {
      id: 'party',
      label: 'Crew Stats & Gear',
      subtitle: 'Attributes & loot',
      icon: Shield,
      badge: save.statPoints,
    },
    {
      id: 'codex',
      label: 'Skills & Codex',
      subtitle: 'Skill tree & salvage notes',
      icon: BookOpen,
      badge: save.skillPoints,
    },
    { id: 'chapters', label: 'Ruin Trail Gate', subtitle: `${STAGES.length} Ruins & 3 Contracts`, icon: Map },
  ];

  const weatherOptions: Array<{ id: WeatherKind; label: string; icon: typeof Wind }> = [
    { id: 'breeze', label: 'Breeze', icon: Wind },
    { id: 'snow', label: 'Snow', icon: Snowflake },
    { id: 'rain', label: 'Rain', icon: CloudRain },
  ];

  // Computed selected records for JRPG shop counters
  const selectedForgeProfile = HERO_PROFILES[selectedForgeHero];
  const selectedForgeTier = save.weaponTiers[selectedForgeHero] || 1;
  const selectedForgeCur = FORGE_TIERS[selectedForgeTier - 1];
  const selectedForgeNext = FORGE_TIERS.find((f) => f.tier === selectedForgeTier + 1);
  const canForgeSelected =
    Boolean(selectedForgeNext) &&
    save.gold >= (selectedForgeNext?.goldCost ?? 0) &&
    hasMaterials(selectedForgeNext?.materials ?? {});
  const selectedSocketDef = RESONANCE_SOCKETS[selectedSocketId];
  const currentHeroSocket = save.weaponSockets?.[selectedForgeHero] ?? null;
  const canSocketSelected =
    currentHeroSocket !== selectedSocketId &&
    save.salvageEchoes >= selectedSocketDef.echoCost &&
    save.gold >= selectedSocketDef.goldCost &&
    hasMaterials(selectedSocketDef.materials);

  const selectedBellDef = ARTIFICIAL_BELLS[selectedBellId];
  const selectedBellOwned = save.artificialBells[selectedBellId] || 0;
  const selectedBellEquipped = save.equippedBell === selectedBellId;
  const selectedBellUnlocked = outpost.level >= selectedBellDef.unlockOutpostLevel;
  const selectedBellCanCraft =
    selectedBellUnlocked &&
    save.gold >= selectedBellDef.craftGold &&
    hasMaterials(selectedBellDef.materials);
  const selectedBellBuyPrice = Math.round(selectedBellDef.buyGold * curioDiscount);
  const selectedBellCanBuy = selectedBellUnlocked && save.gold >= selectedBellBuyPrice;

  const selectedMeal = MEAL_RECIPES.find((r) => r.id === selectedMealId) ?? MEAL_RECIPES[0];
  const canCookSelected =
    save.gold >= selectedMeal.goldCost && hasMaterials(selectedMeal.materials);

  const selectedCommission =
    visibleCommissions.find((c) => c.id === selectedCommissionId) ??
    visibleCommissions[0] ??
    OUTPOST_COMMISSIONS[0];
  const selectedCommDone =
    !selectedCommission.repeatable && (save.completedCommissions || []).includes(selectedCommission.id);
  const selectedCommProg = getCommissionProgress(selectedCommission);

  const selectedExchange =
    EXCHANGE_OFFERS.find((o) => o.mat === selectedExchangeMat) ?? EXCHANGE_OFFERS[0];
  const selectedExchangeMeta = MATERIAL_META[selectedExchange.mat];
  const canExchangeSelected =
    save.salvageEchoes >= selectedExchange.echoes && save.gold >= selectedExchange.silver;

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#0c0907] text-[#f5efe6] select-none">
      {/* Live Playable 2.5D Salvage Camp Stage with 3D Buildings, Trees, Fog & Weather */}
      <div ref={viewportRef} className="absolute inset-0 w-full h-full cursor-crosshair" />
      {!modalOpen && talkingHero === null && !directoryOpen && (
        <>
          <TouchControls variant="camp" interactAvailable={Boolean(prompt)} />
          <TouchSettingChip />
        </>
      )}

      {/* Crisp Uncluttered Top Bar */}
      <header className={`pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 ${mobile ? 'p-1.5' : 'p-2.5 sm:p-3.5'}`}>
        {/* Top-Left Compact Outpost Pill */}
        <div data-hud-panel="camp-outpost" className={`pointer-events-auto flex items-center bg-[#14100d]/85 backdrop-blur-md border border-[#3d3228] rounded-lg shadow-xl ${mobile ? 'gap-1.5 px-2 py-1' : 'gap-2.5 px-3 py-1.5'}`}>
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f5efe6] hover:text-[#d9a441] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#b8aa97]" />
            <span>{outpost.name}</span>
          </button>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#2c2218] text-[#fbbf24] border border-[#5c472c]">
            Lv.{outpost.level}
          </span>
          <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#d6cab8] border-l border-[#342a21] pl-2.5">
            <span className="text-[#fbbf24] font-semibold">{save.gold}S</span>
            <span className="text-[#5c4d3e]">·</span>
            <span className="text-[#6ee7b7]">Rations {save.rations}/{save.maxRations}</span>
          </div>
        </div>

        {/* Top-Right Compact Controls: Weather Switch, Camp Directory Dropdown & Audio */}
        <div className="pointer-events-auto relative flex items-center gap-1.5">
          <div className={`${mobile ? 'hidden' : 'flex'} items-center gap-0.5 bg-[#14100d]/88 backdrop-blur-md border border-[#3d3228] rounded-lg p-1 shadow-xl`}>
            {weatherOptions.map((w) => {
              const WIcon = w.icon;
              const active = hudSync.weather === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  title={`Weather: ${w.label}`}
                  onClick={() => campRef.current?.setWeather(w.id)}
                  className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                    active
                      ? 'bg-[#28221c] text-[#bae6fd] border border-[#38bdf8]/60'
                      : 'text-[#a89b88] hover:text-[#f5efe6]'
                  }`}
                >
                  <WIcon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{w.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setDirectoryOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border shadow-xl backdrop-blur-md transition-colors whitespace-nowrap ${
              directoryOpen
                ? 'bg-[#2e2419] border-[#d9a441] text-[#fef3c7]'
                : 'bg-[#14100d]/88 border-[#3d3228] text-[#f5efe6] hover:border-[#6e573b]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#d9a441]" />
            <span>{mobile ? 'Directory' : 'Camp Directory'}</span>
            {totalCampBadges > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] font-mono font-bold rounded-full bg-[#d9a441] text-[#140f0b]">
                {totalCampBadges}
              </span>
            )}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${directoryOpen ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className={`${mobile ? 'hidden' : ''} p-2 text-[#d6cab8] hover:text-[#d9a441] bg-[#14100d]/88 backdrop-blur-md border border-[#3d3228] rounded-lg shadow-xl transition-colors`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Clean Dropdown Menu Replacing Old Multi-Tab Header Bar */}
          {directoryOpen && (
            <div
              data-gamepad-ui="true"
              role="dialog"
              aria-modal="true"
              aria-label="Camp Directory"
              className="absolute right-0 top-11 w-72 bg-[#16120e]/96 backdrop-blur-md border border-[#4f4032] rounded-xl p-1.5 shadow-2xl z-30 space-y-0.5"
            >
              {directoryItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-gamepad-autofocus={idx === 0 ? 'true' : undefined}
                    onClick={() => {
                      campRef.current?.focusStation(item.id);
                      openStationModal(item.id);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-[#261f18] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#d9a441] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#faf4ea] truncate">
                          {item.label}
                        </div>
                        <div className="text-[10px] text-[#9e9180] truncate">{item.subtitle}</div>
                      </div>
                    </div>
                    {item.badge && item.badge > 0 ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[#d9a441] text-[#140f0b] shrink-0">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}

              {/* Controller-accessible Camp Utilities (Weather, Audio, Title Screen) */}
              <div className="border-t border-[#32281f] mt-1 pt-1.5 px-1 space-y-1">
                <div className="grid grid-cols-3 gap-1">
                  {weatherOptions.map((w) => {
                    const WIcon = w.icon;
                    const active = hudSync.weather === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => campRef.current?.setWeather(w.id)}
                        className={`flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                          active
                            ? 'bg-[#28221c] text-[#bae6fd] border-[#38bdf8]/60'
                            : 'bg-[#120e0b] text-[#a89b88] border-[#2f261e] hover:text-[#f5efe6]'
                        }`}
                      >
                        <WIcon className="w-3 h-3" />
                        <span>{w.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-[#120e0b] border border-[#2f261e] text-[#d6cab8] hover:text-[#fef3c7]"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#d9a441]" />}
                    <span>{muted ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackToTitle}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-[#120e0b] border border-[#2f261e] text-[#d6cab8] hover:text-[#fef3c7]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Title</span>
                  </button>
                </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryOpen(false);
                      onStartStage(TRAINING_STAGE, 'normal');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left bg-[#1d1812] hover:bg-[#2a2118] border border-[#4a3b2a] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Swords className="w-4 h-4 text-[#fbbf24] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#fef3c7] truncate">
                          Training Grounds
                        </div>
                        <div className="text-[10px] text-[#b8aa97] truncate">
                          Interactive Combo &amp; Controller Drills
                        </div>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    data-gamepad-back="true"
                    data-gamepad-start="true"
                    onClick={() => setDirectoryOpen(false)}
                    className="w-full py-1.5 text-[11px] font-mono text-[#a89b88] hover:text-[#faf4ea] rounded-md hover:bg-[#221b15]"
                  >
                    {device.touch ? 'Close Directory' : 'Close Directory (Esc / B)'}
                  </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Bottom Camp Dock: Portrait Party Switcher, Proximity Prompt & Subtle Control Whisper */}
      <footer className={`pointer-events-none absolute bottom-0 left-0 right-0 z-20 flex flex-col items-center gap-2 ${mobile ? 'p-1.5' : 'p-2.5 sm:p-3.5'}`}>
        {hudSync.comboCount > 0 && (
          <div className="bg-[#1b140d]/92 border border-[#d9a441]/70 rounded-full px-3.5 py-1 text-xs font-mono text-[#fef3c7] shadow-lg">
            Dummy Practice:{' '}
            <strong className="text-[#fbbf24] text-sm">{hudSync.comboCount} HIT</strong>
            {hudSync.lastMoveName ? ` · ${hudSync.lastMoveName}` : ''}
          </div>
        )}

        <div className="w-full flex flex-wrap items-end justify-between gap-2">
          {/* Bottom-Left Compact 4-Hero Portrait Switcher */}
          <div data-hud-panel="camp-party" className={`${mobile ? 'hidden' : 'flex'} pointer-events-auto items-center gap-1.5 bg-[#14100d]/88 backdrop-blur-md border border-[#3d3228] rounded-lg p-1.5 shadow-xl`}>
            {playableHeroes(save).map((hId, idx) => {
              const active = hudSync.activeHero === hId;
              return (
                <button
                  key={hId}
                  type="button"
                  title={device.touch ? HERO_PROFILES[hId].name : `${HERO_PROFILES[hId].name} (Press ${idx + 1})`}
                  onClick={() => campRef.current?.setActiveHero(hId)}
                  className={`relative rounded overflow-hidden border-2 transition-all ${
                    active
                      ? 'border-[#fbbf24] scale-105 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                      : 'border-[#3d3228] opacity-75 hover:opacity-100'
                  }`}
                >
                  <HeroPortrait heroId={hId} className="w-8 h-8 sm:w-9 sm:h-9" />
                  <span className="absolute bottom-0 right-0 bg-[#120e0b]/90 px-1 text-[9px] font-mono font-bold text-[#fde68a]">
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom-Center Clean Proximity Station / Companion Dialogue Prompt */}
          {prompt && !modalOpen && talkingHero === null && (
            <button
              type="button"
              onClick={() => {
                if (prompt.kind === 'talk' && prompt.heroId) {
                  setTalkingHero(prompt.heroId);
                } else if (prompt.tab) {
                  openStationModal(prompt.tab);
                }
              }}
              className="pointer-events-auto flex items-center gap-2.5 bg-[#1b140f]/94 hover:bg-[#271d14] border-2 border-[#d9a441] rounded-lg px-4 py-2 shadow-2xl transition-colors"
            >
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#d9a441] text-[#140f0b]">
                {device.touch ? 'USE' : device.gamepad ? 'A' : 'F / A'}
              </span>
              <div className="text-left">
                <div className="font-display text-sm font-bold text-[#faf4ea]">{prompt.title}</div>
                <div className="text-[11px] text-[#c8bba8] hidden sm:block">{prompt.subtitle}</div>
              </div>
            </button>
          )}

          {/* Bottom-Right Subtle Key Whisper (hidden on touch: the buttons are the hint) */}
          {!device.touch && (
            <div className="hidden md:flex items-center gap-2 bg-[#14100d]/82 backdrop-blur-sm border border-[#32281f] rounded-lg px-3 py-1.5 text-[11px] font-mono text-[#a89b88]">
              {device.gamepad ? (
                <>
                  <span>Stick Move</span>
                  <span>·</span>
                  <span>A Jump / Talk</span>
                  <span>·</span>
                  <span>B Dash</span>
                  <span>·</span>
                  <span>X/Y Spar</span>
                  <span>·</span>
                  <span className="text-[#fbbf24]">Start Directory</span>
                </>
              ) : (
                <>
                  <span>WASD Move</span>
                  <span>·</span>
                  <span>Space Jump</span>
                  <span>·</span>
                  <span>Shift Dash</span>
                  <span>·</span>
                  <span>J/G Spar</span>
                  <span>·</span>
                  <span className="text-[#fbbf24]">F Talk / Shop</span>
                </>
              )}
            </div>
          )}
        </div>
      </footer>

      {/* ==================== MODAL OVERLAYS ==================== */}
      {modalOpen && (
        <div
          data-gamepad-ui="true"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0806]/78 backdrop-blur-sm p-2.5 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-5xl max-h-[86dvh] bg-[#14100d]/98 border border-[#524234] rounded-xl shadow-2xl flex flex-col overflow-hidden">
            {/* SHOP 1: BRAM'S SALVAGE SMITHY */}
            {tab === 'forge' && (
              <CampShopLayout
                npcKind="smith"
                npcName="Master Bram"
                npcRole="Weaponsmith"
                shopTitle="Bram's Salvage Smithy"
                shopSubtitle="Temper companion blades & inlay Salvage Echo Resonance Sockets."
                accentColor="#fb923c"
                dialogue={
                  shopDialogue ??
                  (forgeSubTab === 'sockets'
                    ? `Drop ${selectedSocketDef.name} onto ${selectedForgeProfile.name}'s ${selectedForgeProfile.weaponName}—burns ${selectedSocketDef.echoCost} Salvage Echoes to wake the core.`
                    : selectedForgeNext
                      ? `Keep an eye on the bevel—I can draw ${selectedForgeProfile.name}'s ${selectedForgeProfile.weaponName} up to ${selectedForgeNext.titleSuffix} if the iron’s willing.`
                      : `${selectedForgeProfile.name}'s ${selectedForgeProfile.weaponName} rings as pure as royal steel! Ain't a hotter anvil edge left in Aressia.`)
                }
                purse={[
                  { label: 'Silver', value: `${save.gold}S`, color: '#fbbf24' },
                  { label: 'Echoes', value: save.salvageEchoes, color: '#5eead4' },
                  {
                    label: MATERIAL_META.silverveinIron.name,
                    value: save.materials.silverveinIron || 0,
                    color: MATERIAL_META.silverveinIron.color,
                  },
                  {
                    label: MATERIAL_META.relicScrap.name,
                    value: save.materials.relicScrap || 0,
                    color: MATERIAL_META.relicScrap.color,
                  },
                  {
                    label: MATERIAL_META.ancientBronze.name,
                    value: save.materials.ancientBronze || 0,
                    color: MATERIAL_META.ancientBronze.color,
                  },
                ]}
                feedback={feedback}
                onClose={() => setModalOpen(false)}
                footer={
                  forgeSubTab === 'temper' ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-1.5 bg-[#1a1410] border border-[#3a3027] rounded-md shrink-0">
                          <HeroPixelSprite
                            heroId={selectedForgeHero}
                            auraColor={selectedForgeCur.auraColor}
                            scale={1.8}
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-display font-bold text-[#faf4ea]">
                            {selectedForgeCur.titleSuffix} {selectedForgeProfile.weaponName}{' '}
                            <span className="font-mono text-[#d9a441]">
                              (Tier {selectedForgeTier}/{FORGE_TIERS.length})
                            </span>
                          </div>
                          {selectedForgeNext ? (
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                              <span
                                className={
                                  save.gold >= selectedForgeNext.goldCost
                                    ? 'text-[#fbbf24]'
                                    : 'text-[#f87171]'
                                }
                              >
                                {selectedForgeNext.goldCost}S
                              </span>
                              {(Object.keys(selectedForgeNext.materials) as MaterialId[]).map((mat) => {
                                const req = selectedForgeNext.materials[mat] || 0;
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
                          ) : (
                            <div className="text-xs font-mono text-[#fbbf24]">
                              Maximum Masterwork Tier Tempered
                            </div>
                          )}
                        </div>
                      </div>

                      {selectedForgeNext && (
                        <button
                          type="button"
                          data-gamepad-primary="true"
                          data-gamepad-label="Temper"
                          disabled={!canForgeSelected}
                          onClick={() => handleForgeWeapon(selectedForgeHero)}
                          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                            canForgeSelected
                              ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                          }`}
                        >
                          Temper to {selectedForgeNext.titleSuffix} (+
                          {selectedForgeNext.atkBonus - selectedForgeCur.atkBonus} ATK)
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-display font-bold text-[#faf4ea]">
                          {selectedSocketDef.name}{' '}
                          <span className="font-mono text-[#6ee7b7]">
                            ({selectedSocketDef.effectSummary})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                          <span
                            className={
                              save.salvageEchoes >= selectedSocketDef.echoCost
                                ? 'text-[#5eead4]'
                                : 'text-[#f87171]'
                            }
                          >
                            {selectedSocketDef.echoCost} Echoes
                          </span>
                          <span
                            className={
                              save.gold >= selectedSocketDef.goldCost
                                ? 'text-[#fbbf24]'
                                : 'text-[#f87171]'
                            }
                          >
                            {selectedSocketDef.goldCost}S
                          </span>
                          {(Object.keys(selectedSocketDef.materials) as MaterialId[]).map((mat) => {
                            const req = selectedSocketDef.materials[mat] || 0;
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
                      </div>

                      <button
                        type="button"
                        disabled={!canSocketSelected}
                        onClick={() => handleSocketWeapon(selectedForgeHero, selectedSocketId)}
                        className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                          currentHeroSocket === selectedSocketId
                            ? 'bg-[#212b26] text-[#6ee7b7] border border-[#345447] cursor-default'
                            : canSocketSelected
                              ? 'bg-[#2dd4bf] text-[#09201c] hover:bg-[#5eead4]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                        }`}
                      >
                        {currentHeroSocket === selectedSocketId
                          ? 'Inlaid on Weapon'
                          : `Socket onto ${selectedForgeProfile.name}`}
                      </button>
                    </div>
                  )
                }
              >
                <div className="space-y-3">
                  {/* Bram's Forge Service Switcher: Blade Tempering vs. Resonance Sockets */}
                  <div className="flex items-center gap-1.5 bg-[#120e0b] border border-[#3a3027] rounded-lg p-1 w-fit">
                    <button
                      type="button"
                      data-gamepad-tab="true"
                      data-gamepad-active={forgeSubTab === 'temper' ? 'true' : 'false'}
                      onClick={() => {
                        setForgeSubTab('temper');
                        setShopDialogue(null);
                      }}
                      className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                        forgeSubTab === 'temper'
                          ? 'bg-[#2c2218] text-[#fbbf24] border border-[#5c4a38]'
                          : 'text-[#a89b88] hover:text-[#f5efe6]'
                      }`}
                    >
                      Temper Blade Tiers
                    </button>
                    <button
                      type="button"
                      data-gamepad-tab="true"
                      data-gamepad-active={forgeSubTab === 'sockets' ? 'true' : 'false'}
                      onClick={() => {
                        setForgeSubTab('sockets');
                        setShopDialogue(null);
                      }}
                      className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                        forgeSubTab === 'sockets'
                          ? 'bg-[#192826] text-[#5eead4] border border-[#3a5c53]'
                          : 'text-[#a89b88] hover:text-[#f5efe6]'
                      }`}
                    >
                      Resonance Sockets (Echoes)
                    </button>
                  </div>

                  {forgeSubTab === 'temper' ? (
                    <div className="space-y-2">
                      {playableHeroes(save).map((heroId) => {
                        const prof = HERO_PROFILES[heroId];
                        const curTier = save.weaponTiers[heroId] || 1;
                        const curForge = FORGE_TIERS[curTier - 1];
                        const nextForge = FORGE_TIERS.find((f) => f.tier === curTier + 1);
                        const affordable =
                          Boolean(nextForge) &&
                          save.gold >= (nextForge?.goldCost ?? 0) &&
                          hasMaterials(nextForge?.materials ?? {});
                        const selected = selectedForgeHero === heroId;

                        return (
                          <button
                            key={heroId}
                            type="button"
                            onClick={() => {
                              setSelectedForgeHero(heroId);
                              setShopDialogue(null);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg border text-left transition-colors ${
                              selected
                                ? 'bg-[#251d16] border-[#d9a441]'
                                : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <HeroPortrait
                                heroId={heroId}
                                className="w-11 h-11 rounded border border-[#5c4a38]"
                              />
                              <div className="min-w-0">
                                <div className="font-display text-sm font-bold text-[#faf4ea] truncate">
                                  {curForge.titleSuffix} {prof.weaponName}
                                </div>
                                <div className="text-[11px] text-[#b8aa97] truncate">
                                  {prof.name} · +{curForge.atkBonus} ATK · +{curForge.critBonus}% Crit
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0 font-mono text-xs tabular-nums">
                              {nextForge ? (
                                <span
                                  className={`px-2 py-0.5 rounded border ${
                                    affordable
                                      ? 'bg-[#2d2417] border-[#d9a441]/70 text-[#fbbf24]'
                                      : 'bg-[#181310] border-[#342a21] text-[#9e9180]'
                                  }`}
                                >
                                  Tier {curTier} → {nextForge.tier}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded border border-[#d9a441]/60 bg-[#2a2114] text-[#fbbf24]">
                                  MAX
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {/* Target Hero Selector Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {playableHeroes(save).map((heroId) => {
                          const prof = HERO_PROFILES[heroId];
                          const equippedId = save.weaponSockets?.[heroId] ?? null;
                          const eqDef = equippedId ? RESONANCE_SOCKETS[equippedId] : null;
                          const selected = selectedForgeHero === heroId;
                          return (
                            <button
                              key={heroId}
                              type="button"
                              onClick={() => {
                                setSelectedForgeHero(heroId);
                                setShopDialogue(null);
                              }}
                              className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                                selected
                                  ? 'bg-[#231c15] border-[#5eead4]'
                                  : 'bg-[#18130f] border-[#342a21] hover:border-[#5c4a38]'
                              }`}
                            >
                              <HeroPortrait heroId={heroId} className="w-8 h-8 rounded shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#faf4ea] truncate">
                                  {prof.name}
                                </div>
                                <div
                                  className="text-[10px] font-mono truncate"
                                  style={{ color: eqDef ? eqDef.accentColor : '#8c7e6d' }}
                                >
                                  {eqDef ? eqDef.name.split(' ')[0] : 'Empty Socket'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Resonance Socket Crystal Recipes */}
                      <div className="space-y-1.5">
                        {RESONANCE_SOCKET_ORDER.map((sId) => {
                          const def = RESONANCE_SOCKETS[sId];
                          const isEquippedHere = currentHeroSocket === sId;
                          const affordable =
                            save.salvageEchoes >= def.echoCost &&
                            save.gold >= def.goldCost &&
                            hasMaterials(def.materials);
                          const selected = selectedSocketId === sId;
                          return (
                            <button
                              key={sId}
                              type="button"
                              onClick={() => {
                                setSelectedSocketId(sId);
                                setShopDialogue(null);
                              }}
                              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                                selected
                                  ? 'bg-[#1d2321] border-[#5eead4]'
                                  : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: def.accentColor }}
                                  />
                                  <span className="font-display text-sm font-bold text-[#faf4ea] truncate">
                                    {def.name}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#6ee7b7] font-mono mt-0.5 truncate">
                                  {def.effectSummary}
                                </div>
                              </div>
                              <div className="shrink-0 font-mono text-xs tabular-nums flex items-center gap-2">
                                {isEquippedHere ? (
                                  <span className="px-2 py-0.5 rounded bg-[#182c25] border border-[#345c4b] text-[#6ee7b7]">
                                    SOCKETED
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      affordable ? 'text-[#5eead4]' : 'text-[#9e9180]'
                                    }
                                  >
                                    {def.echoCost} Echo · {def.goldCost}S
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </CampShopLayout>
            )}

            {/* SHOP 2: TALA'S BRASSWRIGHT FOUNDRY */}
            {tab === 'bells' && (
              <CampShopLayout
                npcKind="brasswright"
                npcName="Chime-Wright Tala"
                npcRole="Bell-Caster"
                shopTitle="Tala's Brasswright Foundry"
                shopSubtitle="Cast counterfeit single-use Artificial Bells [R] or purchase ready-tuned stock."
                accentColor="#38bdf8"
                dialogue={
                  shopDialogue ??
                  selectedBellDef.shatterLore
                }
                purse={[
                  { label: 'Silver', value: `${save.gold}S`, color: '#fbbf24' },
                  {
                    label: 'Discount',
                    value: outpost.level >= 3 ? '15% Off' : 'Lv.3 Needed',
                    color: outpost.level >= 3 ? '#6ee7b7' : '#9e9180',
                  },
                  {
                    label: MATERIAL_META.relicScrap.name,
                    value: save.materials.relicScrap || 0,
                    color: MATERIAL_META.relicScrap.color,
                  },
                  {
                    label: MATERIAL_META.ancientBronze.name,
                    value: save.materials.ancientBronze || 0,
                    color: MATERIAL_META.ancientBronze.color,
                  },
                ]}
                feedback={feedback}
                onClose={() => setModalOpen(false)}
                footer={
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#e5d5bc]">
                          {selectedBellDef.effectSummary}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums mt-1">
                          <span className="text-[#9e9180]">Cast Recipe:</span>
                          <span
                            className={
                              save.gold >= selectedBellDef.craftGold
                                ? 'text-[#fbbf24]'
                                : 'text-[#f87171]'
                            }
                          >
                            {selectedBellDef.craftGold}S
                          </span>
                          {(Object.keys(selectedBellDef.materials) as MaterialId[]).map((mat) => {
                            const req = selectedBellDef.materials[mat] || 0;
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
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedBellUnlocked ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEquipBell(selectedBellId)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded border transition-colors ${
                              selectedBellEquipped
                                ? 'bg-[#fbbf24] text-[#140f0b] border-[#fbbf24]'
                                : 'bg-[#241d17] text-[#e5d5bc] border-[#4a3d31] hover:border-[#fbbf24]'
                            }`}
                          >
                            {selectedBellEquipped ? 'Equipped [R]' : 'Equip [R]'}
                          </button>
                          <button
                            type="button"
                            data-gamepad-primary="true"
                            data-gamepad-label="Cast Bell"
                            disabled={!selectedBellCanCraft}
                            onClick={() => handleCraftBell(selectedBellId)}
                            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                              selectedBellCanCraft
                                ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                                : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                            }`}
                          >
                            Cast at Crucible ({selectedBellDef.craftGold}S + Alloy)
                          </button>
                          <button
                            type="button"
                            data-gamepad-secondary="true"
                            data-gamepad-label="Buy Bell"
                            disabled={!selectedBellCanBuy}
                            onClick={() => handleBuyBell(selectedBellId)}
                            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                              selectedBellCanBuy
                                ? 'bg-[#241d17] text-[#fef3c7] border-[#6e532b] hover:bg-[#33281e]'
                                : 'bg-[#1c1713] text-[#786c5f] border-[#2e261f] cursor-not-allowed'
                            }`}
                          >
                            Buy Tuned ({selectedBellBuyPrice}S)
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-mono text-[#a89b88]">
                          Locked — Requires Outpost Lv.{selectedBellDef.unlockOutpostLevel}
                        </span>
                      )}
                    </div>
                  </div>
                }
              >
                <div className="space-y-2">
                  {ARTIFICIAL_BELL_ORDER.map((bellId) => {
                    const def = ARTIFICIAL_BELLS[bellId];
                    const owned = save.artificialBells[bellId] || 0;
                    const equipped = save.equippedBell === bellId;
                    const unlocked = outpost.level >= def.unlockOutpostLevel;
                    const selected = selectedBellId === bellId;

                    return (
                      <button
                        key={bellId}
                        type="button"
                        onClick={() => {
                          setSelectedBellId(bellId);
                          setShopDialogue(null);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#1d232b] border-[#38bdf8]'
                            : !unlocked
                              ? 'bg-[#15110e] border-[#2a221b] opacity-65 hover:opacity-85'
                              : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-1.5 bg-[#120e0b] border border-[#3a2f25] rounded shrink-0">
                            <ArtificialBellSprite
                              bellId={bellId}
                              cracked={!unlocked || owned <= 0}
                              size={34}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-bold text-[#faf4ea] truncate">
                                {def.name}
                              </span>
                              {equipped && (
                                <span className="px-1.5 py-0.2 text-[10px] font-mono font-bold rounded bg-[#fbbf24] text-[#140f0b]">
                                  EQUIPPED
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono truncate" style={{ color: unlocked ? def.accentColor : '#8d7f6e' }}>
                              {def.imitatedLaw}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono text-xs shrink-0">
                          {unlocked ? (
                            <span className="text-[#fbbf24] font-semibold">×{owned}</span>
                          ) : (
                            <span className="text-[#8d7f6e]">Lv.{def.unlockOutpostLevel}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CampShopLayout>
            )}

            {/* SHOP 3: MARA'S HEARTH-KETTLE LODGE */}
            {tab === 'hearth' && (
              <CampShopLayout
                npcKind="cook"
                npcName="Hearth-Cook Mara"
                npcRole="Provisions"
                shopTitle="Hearth-Kettle Tavern"
                shopSubtitle="Share a meal with Mara or take a contract from the tavern board."
                accentColor="#f59e0b"
                dialogue={
                  shopDialogue ??
                  "Patrols have been asking about a cave above Alderbrook. If you find out why, tell Fenn before you tell the room."
                }
                purse={[
                  { label: 'Silver', value: `${save.gold}S`, color: '#fbbf24' },
                  { label: 'Rations', value: `${save.rations}/${save.maxRations}`, color: '#6ee7b7' },
                  {
                    label: 'Salt-Linen',
                    value: save.materials.saltLinen || 0,
                    color: MATERIAL_META.saltLinen.color,
                  },
                  {
                    label: 'Meal Buffs',
                    value: `+${save.permanentBonuses.strength} STR · +${save.permanentBonuses.vitality} VIT`,
                    color: '#a7f3d0',
                  },
                ]}
                feedback={feedback}
                onClose={() => setModalOpen(false)}
                footer={
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-display font-bold text-[#faf4ea]">
                        {selectedMeal.name}{' '}
                        <span className="font-mono text-[#6ee7b7]">
                          (+{selectedMeal.rationsGranted} Rations)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums">
                        <span className={save.gold >= selectedMeal.goldCost ? 'text-[#fbbf24]' : 'text-[#f87171]'}>
                          {selectedMeal.goldCost}S
                        </span>
                        {(Object.keys(selectedMeal.materials) as MaterialId[]).map((mat) => {
                          const req = selectedMeal.materials[mat] || 0;
                          const owned = save.materials[mat] || 0;
                          return (
                            <span key={mat} className={owned >= req ? 'text-[#d6cab8]' : 'text-[#f87171]'}>
                              {MATERIAL_META[mat].name} {owned}/{req}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-gamepad-primary="true"
                      data-gamepad-label="Cook Meal"
                      disabled={!canCookSelected}
                      onClick={() => handleCookMeal(selectedMeal.id)}
                      className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                        canCookSelected
                          ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                          : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                      }`}
                    >
                      Prepare Hot Meal
                    </button>
                  </div>
                }
              >
                <div className="space-y-2">
                  {MEAL_RECIPES.map((recipe) => {
                    const cookedCount = save.mealsCooked[recipe.id] || 0;
                    const selected = selectedMeal.id === recipe.id;
                    const canCook =
                      save.gold >= recipe.goldCost && hasMaterials(recipe.materials);
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => {
                          setSelectedMealId(recipe.id);
                          setShopDialogue(null);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#261d14] border-[#f59e0b]'
                            : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#faf4ea] truncate">
                              {recipe.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#a89b88]">
                              ×{cookedCount} Cooked
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#6ee7b7] flex flex-wrap gap-2 mt-0.5">
                            <span>+{recipe.rationsGranted} Rations</span>
                            {recipe.permanentBonus.maxHp ? <span>+{recipe.permanentBonus.maxHp} HP</span> : null}
                            {recipe.permanentBonus.strength ? <span>+{recipe.permanentBonus.strength} STR</span> : null}
                            {recipe.permanentBonus.agility ? <span>+{recipe.permanentBonus.agility} AGI</span> : null}
                            {recipe.permanentBonus.vitality ? <span>+{recipe.permanentBonus.vitality} VIT</span> : null}
                            {recipe.permanentBonus.resonance ? <span>+{recipe.permanentBonus.resonance} RES</span> : null}
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 text-xs font-mono rounded border shrink-0 ${
                            canCook
                              ? 'bg-[#282016] border-[#d9a441]/70 text-[#fbbf24]'
                              : 'bg-[#181310] border-[#342a21] text-[#9e9180]'
                          }`}
                        >
                          {recipe.goldCost}S
                        </span>
                      </button>
                    );
                  })}
                </div>
                <section aria-labelledby="tavern-encounters" className="mt-5 space-y-2 border-t border-[#4f4032] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id="tavern-encounters" className="font-display text-lg text-[#f5efe6]">
                      Tavern Encounters
                    </h3>
                    <span className="text-[11px] font-mono text-[#fbbf24] tabular-nums">
                      {(save.metCompanions || []).length}/{TAVERN_MEETINGS.length} Met
                    </span>
                  </div>
                  <p className="text-xs text-[#c4b7a5]">
                    Meet Alina&apos;s future Tactics Bell companions one at a time between ruins before heading for Alderbrook&apos;s cave.
                  </p>
                  <div className="space-y-2">
                    {TAVERN_MEETINGS.map((meeting) => {
                      const unlocked = save.unlockedStageIndex >= meeting.unlockStageReq;
                      const met = (save.metCompanions || []).includes(meeting.heroId);
                      const prof = HERO_PROFILES[meeting.heroId];
                      return (
                        <div
                          key={meeting.heroId}
                          className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 ${
                            met
                              ? 'bg-[#1a1714] border-[#42382e]'
                              : unlocked
                                ? 'bg-[#211a12] border-[#9c7228]'
                                : 'bg-[#14110f] border-[#2e2620] opacity-70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <HeroPortrait
                              heroId={meeting.heroId}
                              className={`w-10 h-10 rounded border shrink-0 ${
                                unlocked ? 'border-[#d9a441]/70' : 'border-[#3a3028] grayscale'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-display font-bold text-[#faf4ea] truncate">
                                  {prof.name} · {meeting.title}
                                </span>
                                {met && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-[#142921] text-[#6ee7b7] border border-[#2d614e] shrink-0">
                                    Met
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#b8ab98] truncate">
                                {unlocked
                                  ? met
                                    ? 'Encounter logged · Replay anytime'
                                    : `+${meeting.rewardGold}S · +${meeting.rewardEchoes} Echoes`
                                  : meeting.chapterHint}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              setModalOpen(false);
                              setActiveMeeting(meeting);
                            }}
                            className={`px-3 py-1.5 text-[11px] font-semibold rounded-md shrink-0 transition-colors ${
                              !unlocked
                                ? 'bg-[#221c17] text-[#786c5f] cursor-not-allowed'
                                : met
                                  ? 'bg-[#26201b] text-[#e5d5bc] border border-[#524336] hover:border-[#d9a441]'
                                  : 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                            }`}
                          >
                            {!unlocked ? 'Locked' : met ? 'Replay' : 'Meet'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section aria-labelledby="tavern-contracts" className="mt-5 space-y-2 border-t border-[#4f4032] pt-4">
                  <h3 id="tavern-contracts" className="font-display text-lg text-[#f5efe6]">Tavern notice board</h3>
                  {tavernMissions.length === 0 && (
                    <p className="text-sm text-[#c4b7a5]">Clear more story ruins to unlock contracts.</p>
                  )}
                  {tavernMissions.map(stage => (
                    <button key={stage.id} type="button" onClick={() => onStartStage(stage, difficulty)}
                      className="block w-full rounded-md border border-[#735522] px-3 py-2 text-left text-[#f5efe6] hover:bg-[#322519]">
                      <span className="block font-semibold">{stage.name}</span>
                      <span className="text-xs text-[#c4b7a5]">{stage.description}</span>
                    </button>
                  ))}
                </section>
              </CampShopLayout>
            )}

            {/* SHOP 4: OLD FENN'S OUTPOST CHARTER HALL */}
            {tab === 'outpost' && (
              <CampShopLayout
                npcKind="quartermaster"
                npcName="Old Fenn"
                npcRole="Quartermaster"
                shopTitle="Fenn's Charter Hall & Exchange"
                shopSubtitle={`${outpost.name} (Lv.${outpost.level}/5) — ${outpost.perkSummary}`}
                accentColor="#ef4444"
                dialogue={
                  shopDialogue ??
                  (outpostSubTab === 'errands'
                    ? selectedCommission.dialogue
                    : `Fair weights, clean bronze. Trade those Salvage Echoes for ${selectedExchangeMeta.name} whenever your pack runs dry.`)
                }
                purse={[
                  { label: 'Silver', value: `${save.gold}S`, color: '#fbbf24' },
                  { label: 'Echoes', value: save.salvageEchoes, color: '#5eead4' },
                  { label: 'Stamps', value: `${save.outpostStamps}/12`, color: '#f59e0b' },
                  { label: 'Outpost', value: `Lv.${outpost.level}`, color: '#fde68a' },
                ]}
                headerTabs={
                  <div className="flex items-center gap-1 bg-[#120e0b] border border-[#3a3027] rounded-md p-0.5">
                    <button
                      type="button"
                      data-gamepad-tab="true"
                      data-gamepad-active={outpostSubTab === 'errands' ? 'true' : 'false'}
                      onClick={() => {
                        setOutpostSubTab('errands');
                        setShopDialogue(null);
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                        outpostSubTab === 'errands'
                          ? 'bg-[#2c2218] text-[#fef3c7] border border-[#5c4a38]'
                          : 'text-[#a89b88] hover:text-[#f5efe6]'
                      }`}
                    >
                      Guild Errands ({claimableCommissions})
                    </button>
                    <button
                      type="button"
                      data-gamepad-tab="true"
                      data-gamepad-active={outpostSubTab === 'exchange' ? 'true' : 'false'}
                      onClick={() => {
                        setOutpostSubTab('exchange');
                        setShopDialogue(null);
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                        outpostSubTab === 'exchange'
                          ? 'bg-[#2c2218] text-[#5eead4] border border-[#2f5e48]'
                          : 'text-[#a89b88] hover:text-[#f5efe6]'
                      }`}
                    >
                      Echo Exchange
                    </button>
                  </div>
                }
                feedback={feedback}
                onClose={() => setModalOpen(false)}
                footer={
                  outpostSubTab === 'errands' ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-mono text-[#e5d5bc]">
                          Objective: {selectedCommission.requirementText}{' '}
                          {!selectedCommDone && (
                            <span className="text-[#5eead4]">
                              ({Math.min(selectedCommProg.cur, selectedCommission.targetCount)}/
                              {selectedCommission.targetCount})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#6ee7b7] flex flex-wrap gap-2">
                          <span>Reward: +{selectedCommission.stampsGranted} Stamp</span>
                          <span>· +{selectedCommission.rewardGold}S</span>
                          {selectedCommission.rewardBell && (
                            <span>· +1× {ARTIFICIAL_BELLS[selectedCommission.rewardBell.id].name}</span>
                          )}
                          {selectedCommission.rewardMaterial && (
                            <span>
                              · +{selectedCommission.rewardMaterial.count}{' '}
                              {MATERIAL_META[selectedCommission.rewardMaterial.id].name}
                            </span>
                          )}
                        </div>
                      </div>

                      {selectedCommDone ? (
                        <span className="flex items-center gap-1.5 text-xs font-mono text-[#6ee7b7] shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Charter Stamped</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-gamepad-primary="true"
                          data-gamepad-label="Claim"
                          disabled={!selectedCommProg.ready}
                          onClick={() => handleClaimCommission(selectedCommission)}
                          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                            selectedCommProg.ready
                              ? 'bg-[#fbbf24] text-[#140f0b] hover:bg-[#fde047]'
                              : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                          }`}
                        >
                          {selectedCommProg.ready ? 'Claim Charter Stamp' : 'In Progress'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-display font-bold text-[#faf4ea]">
                          +1 {selectedExchangeMeta.name}
                        </div>
                        <div className="text-[11px] text-[#b8aa97]">{selectedExchangeMeta.shortDesc}</div>
                      </div>
                      <button
                        type="button"
                        data-gamepad-primary="true"
                        data-gamepad-label="Trade"
                        disabled={!canExchangeSelected}
                        onClick={() =>
                          handleExchangeMaterial(
                            selectedExchange.mat,
                            selectedExchange.echoes,
                            selectedExchange.silver
                          )
                        }
                        className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors shrink-0 ${
                          canExchangeSelected
                            ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                            : 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                        }`}
                      >
                        Trade {selectedExchange.echoes} Echoes + {selectedExchange.silver}S
                      </button>
                    </div>
                  )
                }
              >
                <div className="space-y-3">
                  {/* Compact 12-Slot Stamp Card Track */}
                  <div className="bg-[#18130f] border border-[#3d3126] rounded-lg p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-[#fbbf24] font-semibold">
                        Stamp Card ({save.outpostStamps}/12)
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#9e9180] hidden sm:inline">
                          {nextOutpost
                            ? `${nextOutpost.stampsRequired - save.outpostStamps} to ${nextOutpost.name}`
                            : 'Max Charter Rank'}
                        </span>
                        <button
                          type="button"
                          onClick={handleRotateBoard}
                          title="Cycle rotating tavern supply contract (Group A/B/C)"
                          className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-semibold rounded bg-[#261f18] hover:bg-[#352a20] border border-[#5c4a38] text-[#fde68a] transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Rotate ({activeRotGroup})</span>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      {Array.from({ length: 12 }).map((_, idx) => {
                        const earned = idx < (save.outpostStamps || 0);
                        return (
                          <div
                            key={idx}
                            className={`h-6 rounded border flex items-center justify-center text-[10px] font-mono ${
                              earned
                                ? 'bg-[#332414] border-[#fbbf24] text-[#fbbf24]'
                                : 'bg-[#120e0b] border-[#2e251d] text-[#5c4d3e]'
                            }`}
                          >
                            {earned ? '★' : idx + 1}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {outpostSubTab === 'errands' ? (
                    <div className="space-y-1.5">
                      {visibleCommissions.map((comm) => {
                        const isRep = Boolean(comm.repeatable);
                        const repCount = (save.commissionCompletions || {})[comm.id] || 0;
                        const done = !isRep && (save.completedCommissions || []).includes(comm.id);
                        const { cur, ready } = getCommissionProgress(comm);
                        const selected = selectedCommission.id === comm.id;
                        return (
                          <button
                            key={comm.id}
                            type="button"
                            onClick={() => {
                              setSelectedCommissionId(comm.id);
                              setShopDialogue(null);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                              selected
                                ? 'bg-[#251d16] border-[#d9a441]'
                                : done
                                  ? 'bg-[#15120f] border-[#2a362a] opacity-70'
                                  : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-display text-sm font-bold text-[#faf4ea] truncate">
                                  {comm.title}
                                </span>
                                {comm.category && (
                                  <span className="hidden sm:inline shrink-0 text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#261f18] border border-[#4a3c2f] text-[#d9a441]">
                                    {isRep && repCount > 0
                                      ? `${comm.category} ×${repCount}`
                                      : comm.category}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#b8aa97] truncate">
                                {comm.clientName} · {comm.clientRole}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-mono rounded shrink-0 ${
                                done
                                  ? 'text-[#6ee7b7] bg-[#16271f]'
                                  : ready
                                    ? 'text-[#140f0b] bg-[#fbbf24] font-bold'
                                    : 'text-[#9e9180] bg-[#120e0b]'
                              }`}
                            >
                              {done
                                ? 'Stamped'
                                : ready
                                  ? isRep
                                    ? 'Turn In!'
                                    : 'Ready!'
                                  : `${Math.min(cur, comm.targetCount)}/${comm.targetCount}`}
                            </span>
                          </button>
                        );
                      })}
                      {lockedCommissionsCount > 0 && (
                        <div className="text-[11px] font-mono text-[#8c7e6d] px-2 pt-1">
                          + {lockedCommissionsCount} higher-tier outpost request
                          {lockedCommissionsCount === 1 ? '' : 's'} unlock as you clear more Ruins.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {EXCHANGE_OFFERS.map((offer) => {
                        const meta = MATERIAL_META[offer.mat];
                        const affordable =
                          save.salvageEchoes >= offer.echoes && save.gold >= offer.silver;
                        const selected = selectedExchange.mat === offer.mat;
                        return (
                          <button
                            key={offer.mat}
                            type="button"
                            onClick={() => {
                              setSelectedExchangeMat(offer.mat);
                              setShopDialogue(null);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                              selected
                                ? 'bg-[#1a2220] border-[#5eead4]'
                                : 'bg-[#1a1511] border-[#342a21] hover:border-[#5c4a38]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold" style={{ color: meta.color }}>
                                +1 {meta.name}
                              </div>
                              <div className="text-[11px] font-mono text-[#a89b88]">
                                In Satchel: {save.materials[offer.mat] || 0}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 text-xs font-mono rounded border shrink-0 ${
                                affordable
                                  ? 'bg-[#1c2823] border-[#5eead4]/50 text-[#5eead4]'
                                  : 'bg-[#181310] border-[#342a21] text-[#8d7f6e]'
                              }`}
                            >
                              {offer.echoes} Echo · {offer.silver}S
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CampShopLayout>
            )}

            {/* CLEAN NON-SHOP MODAL 5: EXPEDITIONS & CONTRACTS */}
            {tab === 'chapters' && (
              <div className="flex flex-col flex-1 min-h-0">
                <header className="border-b border-[#342a21] bg-[#191410] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#faf4ea]">
                      Ruin Trail Departure Gate
                    </h1>
                    <p className="text-xs text-[#b8aa97]">
                      Relics: {save.relicsFound.length}/{STAGES.length} · Highest Combo:{' '}
                      {save.highestCombo} · Active Bell: {ARTIFICIAL_BELLS[save.equippedBell].name} (×
                      {save.artificialBells[save.equippedBell] || 0})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-[#120e0b] border border-[#3a3027] rounded-md p-0.5" title="Replayability Difficulty & Loot Multiplier">
                      {(
                        [
                          { id: 'normal', label: 'Normal', mult: '1×' },
                          { id: 'veteran', label: 'Veteran', mult: '1.5×' },
                          { id: 'ascendant', label: 'Ascendant', mult: '2×' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeDifficulty(opt.id)}
                          className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                            difficulty === opt.id
                              ? opt.id === 'ascendant'
                                ? 'bg-[#451313] text-[#fca5a5] border border-[#dc2626]/70 font-bold'
                                : opt.id === 'veteran'
                                  ? 'bg-[#362412] text-[#fde047] border border-[#d9a441]/70 font-bold'
                                  : 'bg-[#2c2218] text-[#faf4ea] border border-[#5c4a38]'
                              : 'text-[#9e9180] hover:text-[#faf4ea]'
                          }`}
                        >
                          {opt.label} {opt.mult}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 bg-[#120e0b] border border-[#3a3027] rounded-md p-0.5">
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={chaptersSubTab === 'ruins' ? 'true' : 'false'}
                        onClick={() => setChaptersSubTab('ruins')}
                        className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                          chaptersSubTab === 'ruins'
                            ? 'bg-[#2c2218] text-[#fbbf24] border border-[#5c4a38]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        Story Ruins ({STAGES.length})
                      </button>
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={chaptersSubTab === 'skirmishes' ? 'true' : 'false'}
                        onClick={() => setChaptersSubTab('skirmishes')}
                        className={`flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded transition-colors ${
                          chaptersSubTab === 'skirmishes'
                            ? 'bg-[#361d14] text-[#fb923c] border border-[#7c3b23]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        <Swords className="w-3.5 h-3.5" />
                        <span>Skirmishes &amp; Deep Vaults ({CONTRACT_STAGES.length})</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      data-gamepad-back="true"
                      onClick={() => setModalOpen(false)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#292019] hover:bg-[#382b21] text-[#fef3c7] border border-[#6e573b] rounded-md transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{device.touch ? 'Close' : 'Close (Esc / B)'}</span>
                    </button>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto p-5">
                  {chaptersSubTab === 'ruins' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {STAGES.map((stage) => {
                        const locked = stage.index > save.unlockedStageIndex;
                        const bestRank = save.bestRanks[stage.id];
                        const relicFound = save.relicsFound.includes(stage.relicId);
                        const swatch = THEME_GRADIENTS[stage.theme];
                        return (
                          <div
                            key={stage.id}
                            className={`bg-[#1b1612] border rounded-lg overflow-hidden flex flex-col justify-between ${
                              locked
                                ? 'border-[#2f2720] opacity-60'
                                : stage.isFinalApproach
                                  ? 'border-[#8a6a32]'
                                  : 'border-[#45382c]'
                            }`}
                          >
                            <div>
                              <div
                                className="relative h-24 w-full flex flex-col justify-end p-3.5"
                                style={{ background: locked ? '#1e1915' : swatch.bg }}
                              >
                                <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/25 to-transparent" />
                                <div className="relative z-10 flex items-end justify-between gap-2">
                                  <div>
                                    <div
                                      className="text-[11px] font-mono"
                                      style={{ color: locked ? '#8d7f6e' : swatch.accent }}
                                    >
                                      {stage.chapterLabel} · {stage.region}
                                    </div>
                                    <h2 className="font-display text-base font-bold text-[#faf4ea] leading-snug">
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

                              <div className="p-3.5 space-y-2">
                                <div className="text-[11px] text-[#c8bba8] font-mono">
                                  Rec. Lv.{stage.recommendedLevel} · Boss: {stage.bossName}
                                </div>
                                <p className="text-xs text-[#c4b7a5] leading-relaxed">
                                  {stage.description}
                                </p>
                                <div className="text-[11px] font-mono">
                                  Relic:{' '}
                                  <span className={relicFound ? 'text-[#6ee7b7]' : 'text-[#d9a441]'}>
                                    {stage.relicName}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="px-3.5 pb-3.5">
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => onStartStage(stage, difficulty)}
                                className={`w-full py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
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
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {CONTRACT_STAGES.map((stage) => {
                        const reqIdx = stage.unlockStageReq ?? 0;
                        const locked = save.unlockedStageIndex < reqIdx;
                        const bestRank = save.bestRanks[stage.id];
                        const swatch = THEME_GRADIENTS[stage.theme];
                        return (
                          <div
                            key={stage.id}
                            className={`bg-[#1a1311] border rounded-lg overflow-hidden flex flex-col justify-between ${
                              locked ? 'border-[#2f2720] opacity-60' : 'border-[#6e3b28]'
                            }`}
                          >
                            <div>
                              <div
                                className="relative h-24 w-full flex flex-col justify-end p-3.5"
                                style={{ background: locked ? '#1c1714' : swatch.bg }}
                              >
                                <div className="absolute inset-0 bg-gradient-to-t from-[#1a1311] via-transparent to-transparent" />
                                <div className="relative z-10 flex items-end justify-between">
                                  <div>
                                    <div className="text-[11px] font-mono text-[#fb923c]">
                                      {stage.chapterLabel} · Rec. Lv.{stage.recommendedLevel}
                                    </div>
                                    <h3 className="font-display text-base font-bold text-[#faf4ea]">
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
                              <div className="p-3.5 space-y-2">
                                <div className="text-[11px] font-mono text-[#fca5a5]">
                                  Target: {stage.bossName} ({stage.bossTitle})
                                </div>
                                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                                  <span className="px-1.5 py-0.5 rounded bg-[#1d2b25] border border-[#345c4b] text-[#6ee7b7]">
                                    Secret Vault + Brass Key
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#2a2114] border border-[#6e573b] text-[#fcd34d]">
                                    3-Tier Verticality
                                  </span>
                                  {stage.isBossRush && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#3f1616] border border-[#991b1b] text-[#fca5a5]">
                                      Boss Rush ×4
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#c4b7a5] leading-relaxed">
                                  {stage.description}
                                </p>
                              </div>
                            </div>
                            <div className="px-3.5 pb-3.5">
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => onStartStage(stage, difficulty)}
                                className={`w-full py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                                  locked
                                    ? 'bg-[#26201b] text-[#786c5f] cursor-not-allowed'
                                    : 'bg-[#ea580c] text-[#fff7ed] hover:bg-[#f97316]'
                                }`}
                              >
                                {locked
                                  ? `Clear ${STAGES[Math.max(0, reqIdx - 1)]?.chapterLabel || 'Ruin I'} First`
                                  : 'Launch Skirmish Bounty'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* CLEAN NON-SHOP MODAL 6: PARTY ATTRIBUTES & LOOT */}
            {tab === 'party' && (
              <div className="flex flex-col flex-1 min-h-0">
                <header className="border-b border-[#342a21] bg-[#191410] px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#faf4ea]">
                      Crew Attributes &amp; Loot Satchel
                    </h1>
                    <p className="text-xs text-[#b8aa97]">
                      Party Lv.{save.level} (EXP {save.xp}/{xpNeeded}) · Allocate Stat Points &amp; Equip Salvage Gear
                    </p>
                  </div>
                  <button
                    type="button"
                    data-gamepad-back="true"
                    onClick={() => setModalOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#292019] hover:bg-[#382b21] text-[#fef3c7] border border-[#6e573b] rounded-md transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{device.touch ? 'Close' : 'Close (Esc / B)'}</span>
                  </button>
                </header>
                <div className="flex-1 overflow-y-auto p-5">
                  <PartyGearPanel
                    key={partyInitialHero}
                    initialHero={partyInitialHero}
                    save={save}
                    onUpdateSave={onUpdateSave}
                    onNotify={notify}
                  />
                </div>
              </div>
            )}

            {/* CLEAN NON-SHOP MODAL 7: SKILLS & SALVAGE CODEX */}
            {tab === 'codex' && (
              <div className="flex flex-col flex-1 min-h-0">
                <header className="border-b border-[#342a21] bg-[#191410] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#faf4ea]">
                      Tactics Codex &amp; Training Notes
                    </h1>
                    <p className="text-xs text-[#b8aa97]">
                      Available Skill Points:{' '}
                      <strong className="text-[#fbbf24] font-mono">{save.skillPoints}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap items-center gap-1 bg-[#120e0b] border border-[#3a3027] rounded-md p-0.5">
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={codexSubTab === 'skills' ? 'true' : 'false'}
                        onClick={() => setCodexSubTab('skills')}
                        className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                          codexSubTab === 'skills'
                            ? 'bg-[#2c2218] text-[#fbbf24] border border-[#5c4a38]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Skill Tree</span>
                      </button>
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={codexSubTab === 'moves' ? 'true' : 'false'}
                        onClick={() => setCodexSubTab('moves')}
                        className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                          codexSubTab === 'moves'
                            ? 'bg-[#2c2218] text-[#f97316] border border-[#7c2d12]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        <Swords className="w-3.5 h-3.5" />
                        <span>Move-List</span>
                      </button>
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={codexSubTab === 'bestiary' ? 'true' : 'false'}
                        onClick={() => setCodexSubTab('bestiary')}
                        className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                          codexSubTab === 'bestiary'
                            ? 'bg-[#2c2218] text-[#fca5a5] border border-[#7f1d1d]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Bestiary</span>
                      </button>
                      <button
                        type="button"
                        data-gamepad-tab="true"
                        data-gamepad-active={codexSubTab === 'ledger' ? 'true' : 'false'}
                        onClick={() => setCodexSubTab('ledger')}
                        className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                          codexSubTab === 'ledger'
                            ? 'bg-[#2c2218] text-[#5eead4] border border-[#3a5c53]'
                            : 'text-[#a89b88] hover:text-[#f5efe6]'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>Salvage Ledger</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      data-gamepad-back="true"
                      onClick={() => setModalOpen(false)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#292019] hover:bg-[#382b21] text-[#fef3c7] border border-[#6e573b] rounded-md transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{device.touch ? 'Close' : 'Close (Esc / B)'}</span>
                    </button>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto p-5">
                  {codexSubTab === 'skills' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {SKILL_TREE.map((skill) => {
                        const rank = save.skills[skill.id] || 0;
                        const maxed = rank >= skill.maxRank;
                        const canLearn = !maxed && save.skillPoints > 0;
                        return (
                          <div
                            key={skill.id}
                            className="bg-[#1b1612] border border-[#45382c] rounded-lg p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-[#d9a441]">{skill.branch}</span>
                                <span className="text-[#e5d5bc]">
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
                  ) : codexSubTab === 'moves' ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {MOVE_LIST_ENTRIES.map((mv) => (
                          <div
                            key={mv.id}
                            className="bg-[#1b1612] border border-[#45382c] rounded-lg p-3.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="font-display text-sm font-bold text-[#faf4ea]">
                                {mv.name}
                              </h2>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#292019] text-[#d9a441] border border-[#4a3a2b] shrink-0">
                                {mv.category}
                              </span>
                            </div>
                            <div className="text-xs font-mono text-[#fbbf24] bg-[#120e0b] border border-[#2f251d] rounded px-2.5 py-1">
                              {mv.input}
                            </div>
                            <p className="text-xs text-[#c4b7a5] leading-relaxed">{mv.summary}</p>
                          </div>
                        ))}
                      </div>

                      <div className="bg-[#181310] border border-[#3d332a] rounded-lg p-3.5 space-y-2.5">
                        <div className="text-xs font-display font-bold text-[#faf4ea]">
                          Hero Signature Skills, AOEs &amp; Ultimates
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {HERO_ORDER.map((hId) => {
                            const prof = HERO_PROFILES[hId];
                            return (
                              <div
                                key={hId}
                                className="flex items-start gap-2.5 p-2.5 rounded bg-[#130f0c] border border-[#2f261e]"
                              >
                                <HeroPortrait heroId={hId} className="w-10 h-10 rounded shrink-0" />
                                <div className="min-w-0 text-[11px] space-y-0.5">
                                  <div
                                    className="font-display font-bold"
                                    style={{ color: prof.accentColor }}
                                  >
                                    {prof.name} · {prof.role}
                                  </div>
                                  <div className="text-[#e5d5bc]">
                                    <strong className="text-[#fbbf24]">[K]</strong> {prof.skillName} ·{' '}
                                    <strong className="text-[#38bdf8]">[U]</strong> {prof.aoeName}
                                  </div>
                                  <div className="text-[#b8aa97]">
                                    <strong className="text-[#fde047]">[V/O] ULT:</strong> {prof.ultName}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : codexSubTab === 'bestiary' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {BESTIARY_ENTRIES.map((foe) => (
                        <div
                          key={foe.kind}
                          className="bg-[#1b1612] border border-[#45382c] rounded-lg p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h2 className="font-display text-base font-bold text-[#faf4ea]">
                                {foe.name}
                              </h2>
                              <div className="text-[11px] font-mono text-[#a89b88]">{foe.region}</div>
                            </div>
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${
                                foe.category === 'Boss'
                                  ? 'bg-[#3f1616] border-[#991b1b] text-[#fca5a5]'
                                  : foe.category === 'Ranged'
                                    ? 'bg-[#172634] border-[#1d4ed8]/60 text-[#93c5fd]'
                                    : 'bg-[#2a2117] border-[#6e573b] text-[#fcd34d]'
                              }`}
                            >
                              {foe.category}
                            </span>
                          </div>
                          <p className="text-xs text-[#d6cab8] leading-relaxed">{foe.threatNote}</p>
                          <div className="text-xs text-[#6ee7b7] bg-[#111c18] border border-[#244236] rounded px-2.5 py-1.5 leading-relaxed">
                            <strong className="font-mono uppercase text-[10px] tracking-wider text-[#34d399]">
                              Counterplay:{' '}
                            </strong>
                            {foe.counterTip}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* World Lore Chronicle (24 Discoverable Brasswright Inscriptions & Road Ledgers) */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="font-display text-base font-bold text-[#faf4ea]">
                            Aressia World Chronicle · Brasswright Steles &amp; Laws of the Bells
                          </h2>
                          <span className="text-xs font-mono text-[#fbbf24]">
                            {(save.discoveredLoreIds || []).length}/{WORLD_LORE_TABLETS.length} Discovered
                          </span>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          {WORLD_LORE_TABLETS.map((tablet) => {
                            const found = (save.discoveredLoreIds || []).includes(tablet.id);
                            const stg = STAGES.find((s) => s.id === tablet.stageId);
                            return (
                              <div
                                key={tablet.id}
                                className={`p-3.5 rounded-lg border ${
                                  found
                                    ? 'bg-[#1b1612] border-[#5c4832]'
                                    : 'bg-[#14100d] border-[#2b231c] opacity-65'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                                  <span className="text-[#d9a441] uppercase tracking-wider">
                                    {tablet.category}
                                  </span>
                                  <span className="text-[#9e9180]">
                                    {stg ? stg.chapterLabel : 'Ruin'} ·{' '}
                                    {tablet.slot === 'secret' ? 'Secret Room' : 'Main Path'}
                                  </span>
                                </div>
                                <h3 className="font-display text-sm sm:text-base font-bold text-[#faf4ea] mt-0.5">
                                  {found ? tablet.title : 'Undiscovered Inscription'}
                                </h3>
                                <p className="text-xs text-[#c4b7a5] leading-relaxed mt-1">
                                  {found
                                    ? tablet.body
                                    : `Explore ${stg?.name ?? 'the ruins'} (${tablet.slot === 'secret' ? 'inside a Secret Chamber' : 'along the main ruin path'}) to read this stele.`}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="border-t border-[#342a21] pt-4 space-y-2.5">
                        <h2 className="font-display text-base font-bold text-[#faf4ea]">
                          Recovered Ruin Relics
                        </h2>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {LORE_CODEX.map((entry) => {
                            const unlocked =
                              !entry.unlockRequirement ||
                              save.relicsFound.includes(entry.unlockRequirement);
                            return (
                              <div
                                key={entry.id}
                                className={`p-4 rounded-lg border ${
                                  unlocked
                                    ? 'bg-[#1b1612] border-[#45382c]'
                                    : 'bg-[#15110e] border-[#2d251e] opacity-65'
                                }`}
                              >
                                <div className="text-[11px] font-mono text-[#d9a441]">{entry.category}</div>
                                <h3 className="font-display text-base font-bold text-[#faf4ea] mt-0.5">
                                  {unlocked ? entry.title : 'Unclaimed Ruin Note'}
                                </h3>
                                <p className="text-xs sm:text-sm text-[#c4b7a5] leading-relaxed mt-1.5">
                                  {unlocked
                                    ? entry.body
                                    : 'Recover this ruin’s glowing relic during your raid to log the entry.'}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="bg-[#181310] border border-[#3d332a] rounded-lg p-3.5 space-y-2">
                        <div className="text-xs text-[#c8bba8]">
                          Tactics Bell Crew Art Reference Sheet
                        </div>
                        <img
                          src={ASSETS.tacticsBellSheet}
                          alt="Tactics Bell character reference sheet featuring Alina, Sareth, Ser Garren, and Vespera"
                          referrerPolicy="no-referrer"
                          className="w-full rounded border border-[#342a21]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== COMPANION JRPG DIALOGUE OVERLAY ==================== */}
      {activeMeeting && (
        <DialogueModal
          companion={activeMeeting.heroId}
          lead="alina"
          save={save}
          weather={hudSync.weather}
          customIntroLines={activeMeeting.lines}
          onIntroComplete={() => {
            const current = save.metCompanions || [];
            if (!current.includes(activeMeeting.heroId)) {
              sound.playStamp();
              onUpdateSave({
                ...save,
                metCompanions: [...current, activeMeeting.heroId],
                gold: save.gold + activeMeeting.rewardGold,
                salvageEchoes: save.salvageEchoes + activeMeeting.rewardEchoes,
              });
              setFeedback(
                `Met ${HERO_PROFILES[activeMeeting.heroId].name} (+${activeMeeting.rewardGold}S, +${activeMeeting.rewardEchoes} Echoes)`
              );
            }
            setActiveMeeting(null);
          }}
          onOpenGear={() => setActiveMeeting(null)}
          onSwapLead={() => setActiveMeeting(null)}
          onClose={() => setActiveMeeting(null)}
        />
      )}
      {talkingHero && (
        <DialogueModal
          companion={talkingHero}
          lead={hudSync.activeHero}
          save={save}
          weather={hudSync.weather}
          onOpenGear={(heroId) => {
            setTalkingHero(null);
            setPartyInitialHero(heroId);
            openStationModal('party');
          }}
          onSwapLead={(heroId) => {
            campRef.current?.setActiveHero(heroId);
            setTalkingHero(null);
          }}
          onClose={() => setTalkingHero(null)}
        />
      )}
    </div>
  );
}
