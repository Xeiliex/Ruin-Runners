import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CombatHud } from './components/CombatHud';
import { BrasswrightTacticalPause } from './components/brasswright/BrasswrightTacticalPause';
import { BrasswrightTurnTimeline } from './components/brasswright/BrasswrightTurnTimeline';
import type { CombatCommandKind, CombatMode } from './game/combat/CombatSimulation';
import { ControlsModal } from './components/ControlsModal';
import { GamepadUiController } from './components/GamepadUiController';
import { LoadingScreen } from './components/LoadingScreen';
import { LoreTabletModal } from './components/LoreTabletModal';
import { PartyGearPanel } from './components/PartyGearPanel';
import {
  PauseModal,
  PrologueFinaleModal,
  StageResultModal,
} from './components/StageResultModal';
import { TitleScreen } from './components/TitleScreen';
import { StageEditor, editorEnabled } from './components/StageEditor';
import { RotatePrompt } from './components/RotatePrompt';
import { TouchControls } from './components/TouchControls';
import { TouchSettingChip } from './components/TouchControlsSetting';
import { useDeviceCapabilities } from './game/device';
import { TownHub } from './components/TownHub';
import { FORGE_TIERS, playableHeroes, STAGES, TRAINING_STAGE } from './game/data';
import { GameEngine } from './game/GameEngine';
import { prewarmHeroSpriteTextures } from './game/Hd2dTextures';
import { WORLD_LORE_TABLETS, type WorldLoreTablet } from './game/lore';
import { clearSave, createInitialSave, grantXp, loadSave, persistSaveWithStatus } from './game/save';
import { sound } from './game/sound';
import type {
  ArtificialBellId,
  EquipmentItem,
  GameScreen,
  HeroId,
  HudSnapshot,
  MaterialId,
  RunDifficulty,
  SaveData,
  StageConfig,
  StageRank,
  StageRunSummary,
} from './game/types';

const RANK_ORDER: Record<StageRank, number> = { S: 4, A: 3, B: 2, C: 1 };

export default function App() {
  const device = useDeviceCapabilities();
  const [savedRecord, setSavedRecord] = useState<SaveData | null>(() => loadSave());
  const [save, setSave] = useState<SaveData>(() => loadSave() ?? createInitialSave());
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [activeStage, setActiveStage] = useState<StageConfig>(STAGES[0]);
  const [difficulty, setDifficulty] = useState<RunDifficulty>('normal');
  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [lastSummary, setLastSummary] = useState<StageRunSummary | null>(null);
  const [gearDrawerOpen, setGearDrawerOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState<'controls' | 'saves' | null>(null);
  const [activeLoreTablet, setActiveLoreTablet] = useState<{
    tablet: WorldLoreTablet;
    isFirstTime: boolean;
  } | null>(null);
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [loadingState, setLoadingState] = useState<{
    title: string;
    subtitle: string;
    progress: number;
    statusText: string;
  } | null>(null);
  const loadSeqRef = useRef(0);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [saveError, setSaveError] = useState<string | null>(null);
  const [tacticalPauseOpen, setTacticalPauseOpen] = useState(false);
  const [combatMode, setCombatMode] = useState<CombatMode>('realtime');
  const [devTwoHero, setDevTwoHero] = useState(false);
  const [devAuthoredDamage, setDevAuthoredDamage] = useState(true);
  const [tacticalActorId, setTacticalActorId] = useState<string>('alina');
  const [tacticalTargetId, setTacticalTargetId] = useState<string | null>(null);
  const [tacticalFeedback, setTacticalFeedback] = useState<string | null>(null);
  const [tacticalRev, setTacticalRev] = useState(0);
  const tacticalCmdSeqRef = useRef(1);

  const commitSave = useCallback((next: SaveData, syncToEngine = true) => {
    saveRef.current = next;
    setSave(next);
    const res = persistSaveWithStatus(next);
    if (res.ok) {
      setSavedRecord(next);
      setSaveError(null);
    } else {
      // Preserve last confirmed savedRecord distinctly from unsaved in-memory state!
      setSaveError(res.error ?? 'Save failed — progress kept in memory until retry');
    }
    if (syncToEngine && engineRef.current) {
      engineRef.current.syncSave(next);
    }
  }, []);

  const handleToggleCombatMode = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const sim = engine.getCombatSimulation();
    const next: CombatMode = combatMode === 'realtime' ? 'turn_based' : 'realtime';
    sim.setMode(next);
    setCombatMode(next);
    if (next === 'turn_based') {
      engine.syncActorsIntoCombatSim();
      engine.setTacticalPaused(true);
      setTacticalPauseOpen(true);
      const firstEnemy = sim.getAllActors().find((a) => a.team === 'enemy' && !a.defeated);
      const firstStruct = sim.getAllStructures().find((s) => !s.destroyed);
      setTacticalTargetId(firstEnemy?.actorId ?? firstStruct?.targetId ?? null);
      setTacticalFeedback('Turn-Based active — select an order or End Turn');
    } else {
      engine.setTacticalPaused(false);
      setTacticalPauseOpen(false);
      setTacticalFeedback(null);
    }
    setTacticalRev((n) => n + 1);
  }, [combatMode]);

  const handleEndPlayerTurn = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const sim = engine.getCombatSimulation();
    if (sim.getMode() !== 'turn_based') return;
    const activeBefore = sim.getActiveDecisionActorId();
    if (!activeBefore || sim.getActor(activeBefore)?.team !== 'player') {
      setTacticalFeedback(
        activeBefore ? `Waiting for ${activeBefore}` : 'No eligible actors remaining'
      );
      setTacticalRev((n) => n + 1);
      return;
    }
    const wasPaused = sim.isPaused();
    sim.setPaused(false);
    if (sim.getPendingCommandCount() > 0) {
      sim.advanceDiscrete(0.9);
      engine.flushCombatSimEvents();
    }
    sim.endTurn(activeBefore, 0.55);
    const enemyActions: string[] = [];
    let guard = 0;
    let nextTurnActor: string | null = null;
    while (guard < 8) {
      guard++;
      const nextActorId = sim.advanceToNextDecision(4.0);
      nextTurnActor = nextActorId;
      if (!nextActorId) break;
      const actor = sim.getActor(nextActorId);
      if (!actor || actor.defeated) break;
      if (actor.team === 'player') break;
      const res = sim.executeEnemyTurn(nextActorId);
      engine.flushCombatSimEvents();
      enemyActions.push(`${actor.label}: ${res.action.replace('_', ' ')}`);
    }
    sim.setPaused(wasPaused);
    if (nextTurnActor && sim.getActor(nextTurnActor)?.team === 'player') {
      setTacticalActorId(nextTurnActor);
    }
    const nextLabel = nextTurnActor
      ? sim.getActor(nextTurnActor)?.team === 'player'
        ? `${sim.getActor(nextTurnActor)?.label ?? nextTurnActor}'s turn`
        : `Pending: ${nextTurnActor}`
      : 'Encounter resolved';
    setTacticalFeedback(
      enemyActions.length > 0
        ? `Enemy turns: ${enemyActions.join(' · ')} — ${nextLabel}`
        : nextLabel
    );
    setTacticalRev((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (screen !== 'PLAYING' || gearDrawerOpen || controlsOpen || activeLoreTablet) return;
      if (e.code === 'KeyG') {
        e.preventDefault();
        handleToggleCombatMode();
        return;
      }
      if (e.code === 'KeyE' && combatMode === 'turn_based') {
        e.preventDefault();
        handleEndPlayerTurn();
        return;
      }
      if (e.code !== 'KeyT') return;
      if (combatMode === 'turn_based') {
        // Prevent Tactical Pause toggle from unintentionally dropping turn-based mode into real-time!
        e.preventDefault();
        setTacticalFeedback('Use End Turn (E) or switch to Real-Time (G)');
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;
      e.preventDefault();
      const next = !engine.isTacticalPaused();
      engine.setTacticalPaused(next);
      setTacticalPauseOpen(next);
      setTacticalFeedback(null);
      if (next) {
        const sim = engine.getCombatSimulation();
        const firstEnemy = sim.getAllActors().find((a) => a.team === 'enemy' && !a.defeated);
        const firstStruct = sim.getAllStructures().find((s) => !s.destroyed);
        setTacticalTargetId(firstEnemy?.actorId ?? firstStruct?.targetId ?? null);
      }
      setTacticalRev((n) => n + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, gearDrawerOpen, controlsOpen, activeLoreTablet, combatMode, handleToggleCombatMode, handleEndPlayerTurn]);

  useEffect(() => {
    if (screen !== 'PLAYING' && tacticalPauseOpen) {
      setTacticalPauseOpen(false);
      engineRef.current?.setTacticalPaused(false);
    }
    if ((screen !== 'PLAYING' || activeStage.id !== 'mossbound-tollhouse') && devTwoHero) {
      setDevTwoHero(false);
      engineRef.current?.setDevPartyOverride(null);
    }
  }, [screen, tacticalPauseOpen, activeStage.id, devTwoHero]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  }, []);

  useEffect(() => {
    if (screen === 'TITLE') sound.setMusicMode('title');
    else if (screen === 'TOWN') sound.setMusicMode('camp');
    else if (
      screen === 'PAUSED' ||
      screen === 'GAME_OVER' ||
      screen === 'STAGE_CLEAR' ||
      screen === 'PROLOGUE_FINALE'
    ) {
      sound.setMusicMode('explore');
    }
  }, [screen]);

  useEffect(() => {
    return () => {
      sound.setMusicMode('silent');
    };
  }, []);

  const transitionWithLoading = useCallback(
    (title: string, subtitle: string, commitDestination: () => void) => {
      const seq = ++loadSeqRef.current;
      const curSave = saveRef.current;
      const heroes = playableHeroes(curSave);
      const entries = heroes.map((h) => {
        const tierIdx = Math.max(0, Math.min(FORGE_TIERS.length - 1, (curSave.weaponTiers[h] || 1) - 1));
        return { hero: h, auraColor: FORGE_TIERS[tierIdx]?.auraColor ?? '#d9a441' };
      });

      setLoadingState({
        title,
        subtitle,
        progress: 0.08,
        statusText: 'Preparing Aressian ruins...',
      });

      void prewarmHeroSpriteTextures(entries, (ratio, statusText) => {
        if (loadSeqRef.current !== seq) return;
        setLoadingState({
          title,
          subtitle,
          progress: 0.1 + ratio * 0.72,
          statusText,
        });
      }).then(() => {
        if (loadSeqRef.current !== seq) return;
        setLoadingState({
          title,
          subtitle,
          progress: 0.9,
          statusText: 'Igniting HD-2D shaders...',
        });
        commitDestination();
        // Keep the loading veil up for 2 brief frames while Three.js mounts & compiles initial shaders
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (loadSeqRef.current !== seq) return;
            setLoadingState({
              title,
              subtitle,
              progress: 1.0,
              statusText: 'Ready',
            });
            window.setTimeout(() => {
              if (loadSeqRef.current === seq) setLoadingState(null);
            }, 140);
          });
        });
      });
    },
    []
  );

  const handleStartOrContinue = useCallback(() => {
    if (!savedRecord) {
      const res = persistSaveWithStatus(save);
      if (res.ok) {
        setSavedRecord(save);
        setSaveError(null);
      } else {
        setSaveError(res.error ?? 'Save failed — progress kept in memory until retry');
      }
    }
    transitionWithLoading('Wayside Salvage Camp', 'Borderland Outpost · Base', () => {
      setScreen('TOWN');
    });
  }, [savedRecord, save, transitionWithLoading]);

  const handleStartStage = useCallback(
    (stage: StageConfig, diff?: RunDifficulty) => {
      if (!savedRecord) {
        const res = persistSaveWithStatus(save);
        if (res.ok) {
          setSavedRecord(save);
          setSaveError(null);
        } else {
          setSaveError(res.error ?? 'Save failed — progress kept in memory until retry');
        }
      }
      if (diff) setDifficulty(diff);
      transitionWithLoading(stage.name, `${stage.chapterLabel} · ${stage.region}`, () => {
        setActiveStage(stage);
        setLastSummary(null);
        setGearDrawerOpen(false);
        setHud(null);
        setRunId((n) => n + 1);
        setScreen('PLAYING');
      });
    },
    [savedRecord, save, transitionWithLoading]
  );

  const handleResetSave = useCallback(() => {
    clearSave();
    const fresh = createInitialSave();
    saveRef.current = fresh;
    setSave(fresh);
    setSavedRecord(null);
  }, []);

  const handleLiveXpGained = useCallback(
    (xpAmount: number): { leveledUp: boolean; newLevel: number } => {
      if (engineRef.current?.isDevEncounterActive()) {
        return { leveledUp: false, newLevel: saveRef.current.level };
      }
      const current = saveRef.current;
      const { nextSave, levelsGained } = grantXp(current, xpAmount);
      commitSave(nextSave);
      return { leveledUp: levelsGained > 0, newLevel: nextSave.level };
    },
    [commitSave]
  );

  const handleLootCollected = useCallback(
    (item: EquipmentItem) => {
      if (engineRef.current?.isDevEncounterActive()) return;
      const current = saveRef.current;
      if (current.inventory.some((i) => i.id === item.id)) return;
      commitSave({
        ...current,
        inventory: [item, ...current.inventory].slice(0, 60),
      });
    },
    [commitSave]
  );

  const handleLoreDiscovered = useCallback(
    (tablet: WorldLoreTablet, isFirstTime: boolean) => {
      if (engineRef.current?.isDevEncounterActive()) {
        setActiveLoreTablet({ tablet, isFirstTime: false });
        return;
      }
      if (isFirstTime) {
        const current = saveRef.current;
        const prevIds = current.discoveredLoreIds || [];
        if (!prevIds.includes(tablet.id)) {
          commitSave({
            ...current,
            discoveredLoreIds: [...prevIds, tablet.id],
            salvageEchoes: current.salvageEchoes + tablet.echoReward,
          });
        }
      }
      setActiveLoreTablet({ tablet, isFirstTime });
    },
    [commitSave]
  );

  // Single-use Artificial Bells shatter permanently the moment they are rung in combat!
  const handleBellConsumed = useCallback(
    (
      _bellId: ArtificialBellId,
      nextBells: Record<ArtificialBellId, number>,
      nextEquipped: ArtificialBellId
    ) => {
      if (engineRef.current?.isDevEncounterActive()) return;
      const current = saveRef.current;
      commitSave(
        {
          ...current,
          artificialBells: nextBells,
          equippedBell: nextEquipped,
          totalBellsShattered: (current.totalBellsShattered || 0) + 1,
        },
        false
      );
    },
    [commitSave]
  );

  const handleBellFoundInStage = useCallback(
    (bellId: ArtificialBellId) => {
      if (engineRef.current?.isDevEncounterActive()) return;
      const current = saveRef.current;
      commitSave(
        {
          ...current,
          artificialBells: {
            ...current.artificialBells,
            [bellId]: (current.artificialBells[bellId] || 0) + 1,
          },
        },
        false
      );
    },
    [commitSave]
  );

  const handleBellEquippedChange = useCallback(
    (nextEquipped: ArtificialBellId) => {
      if (engineRef.current?.isDevEncounterActive()) return;
      const current = saveRef.current;
      commitSave(
        {
          ...current,
          equippedBell: nextEquipped,
        },
        false
      );
    },
    [commitSave]
  );

  const handleStageEnd = useCallback(
    (rawSummary: StageRunSummary) => {
      if (engineRef.current?.isDevEncounterActive()) {
        // Isolated DEV encounter: NEVER write rewards, clears, unlocks, or persistent state to campaign save!
        engineRef.current.setDevPartyOverride(null);
        setDevTwoHero(false);
        setGearDrawerOpen(false);
        setActiveLoreTablet(null);
        setLastSummary({ ...rawSummary, newlyRecruitedHero: null });
        setScreen(rawSummary.victory ? 'STAGE_CLEAR' : 'GAME_OVER');
        return;
      }
      const current = saveRef.current;

      const nextMaterials = { ...current.materials };
      (Object.keys(rawSummary.materialsFound) as MaterialId[]).forEach((mat) => {
        nextMaterials[mat] = (nextMaterials[mat] || 0) + (rawSummary.materialsFound[mat] || 0);
      });

      const nextBestRanks = { ...current.bestRanks };
      if (rawSummary.victory) {
        const existingRank = nextBestRanks[rawSummary.stageId];
        if (!existingRank || RANK_ORDER[rawSummary.rank] > RANK_ORDER[existingRank]) {
          nextBestRanks[rawSummary.stageId] = rawSummary.rank;
        }
      }

      const stageIdx = STAGES.findIndex((s) => s.id === rawSummary.stageId);
      const nextUnlocked =
        rawSummary.victory && stageIdx >= 0
          ? Math.min(STAGES.length - 1, Math.max(current.unlockedStageIndex, stageIdx + 1))
          : current.unlockedStageIndex;

      const nextRelics =
        rawSummary.relicRecovered && !current.relicsFound.includes(rawSummary.relicRecovered)
          ? [...current.relicsFound, rawSummary.relicRecovered]
          : current.relicsFound;

      const nextCleared =
        rawSummary.victory && !(current.clearedStages || []).includes(rawSummary.stageId)
          ? [...(current.clearedStages || []), rawSummary.stageId]
          : current.clearedStages || [];

      const isFirstTrainingClear =
        rawSummary.victory && rawSummary.stageId === TRAINING_STAGE.id && !current.completedTraining;
      const nextBells = isFirstTrainingClear
        ? {
            ...current.artificialBells,
            stillchime: (current.artificialBells.stillchime || 0) + 1,
          }
        : current.artificialBells;

      const prevRoster = playableHeroes(current);
      const updated: SaveData = {
        ...current,
        gold: current.gold + rawSummary.goldEarned,
        salvageEchoes: current.salvageEchoes + rawSummary.echoesAbsorbed,
        outpostStamps: current.outpostStamps + (isFirstTrainingClear ? 1 : 0),
        artificialBells: nextBells,
        completedTraining: current.completedTraining || isFirstTrainingClear,
        materials: nextMaterials,
        relicsFound: nextRelics,
        clearedStages: nextCleared,
        unlockedStageIndex: nextUnlocked,
        bestRanks: nextBestRanks,
        totalEnemiesDefeated: current.totalEnemiesDefeated + rawSummary.enemiesDefeated,
        highestCombo: Math.max(current.highestCombo, rawSummary.maxCombo),
        rations: Math.max(2, Math.min(current.maxRations, current.rations)),
        completedFinale:
          current.completedFinale || (rawSummary.victory && rawSummary.isFinalApproach),
      };
      const nextRoster = playableHeroes(updated);
      const newlyRecruitedHero =
        nextRoster.find((h) => !prevRoster.includes(h)) ?? null;

      commitSave(updated);

      if (rawSummary.victory) {
        sound.playStageClear();
      }

      setGearDrawerOpen(false);
      setActiveLoreTablet(null);
      setLastSummary({ ...rawSummary, newlyRecruitedHero });
      if (rawSummary.victory && rawSummary.isFinalApproach) {
        setScreen('PROLOGUE_FINALE');
      } else {
        setScreen(rawSummary.victory ? 'STAGE_CLEAR' : 'GAME_OVER');
      }
    },
    [commitSave]
  );

  const isExpeditionView =
    screen === 'PLAYING' ||
    screen === 'PAUSED' ||
    screen === 'STAGE_CLEAR' ||
    screen === 'GAME_OVER' ||
    screen === 'PROLOGUE_FINALE';

  useEffect(() => {
    if (!isExpeditionView || !viewportRef.current) return;

    const engine = new GameEngine(viewportRef.current, activeStage, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLiveXpGained: handleLiveXpGained,
      onLootCollected: handleLootCollected,
      onLoreDiscovered: handleLoreDiscovered,
      onBellConsumed: handleBellConsumed,
      onBellFoundInStage: handleBellFoundInStage,
      onBellEquippedChange: handleBellEquippedChange,
      onStageEnd: handleStageEnd,
      onPauseToggle: () => {
        setGearDrawerOpen((open) => {
          if (open) return false;
          setScreen((prev) =>
            prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
          );
          return false;
        });
      },
      onOpenGearDrawer: () => {
        setScreen((prev) => {
          if (prev === 'PLAYING' || prev === 'PAUSED') {
            setGearDrawerOpen((open) => !open);
            return 'PLAYING';
          }
          return prev;
        });
      },
    },
    difficulty);

    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpeditionView, activeStage.id, difficulty, runId]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setPaused(
        screen !== 'PLAYING' || gearDrawerOpen || activeLoreTablet !== null || controlsOpen !== null
      );
    }
  }, [screen, gearDrawerOpen, activeLoreTablet, controlsOpen]);

  const handleHudAction = useCallback(
    (
      action:
        | 'attack'
        | 'heavy'
        | 'skill'
        | 'aoe'
        | 'ult'
        | 'dash'
        | 'link'
        | 'jump'
        | 'heal'
        | 'bell'
        | 'cycleBell'
    ) => {
      engineRef.current?.triggerAction(action);
    },
    []
  );

  const handleSwapHero = useCallback((heroId: HeroId) => {
    engineRef.current?.swapToHero(heroId);
  }, []);

  if (editorEnabled()) return <StageEditor />;
  if (screen === 'TITLE') {
    return (
      <>
        <RotatePrompt />
        <GamepadUiController />
        {loadingState && <LoadingScreen {...loadingState} />}
        <TitleScreen
          existingSave={savedRecord}
          menuBlocked={Boolean(controlsOpen || loadingState)}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenControls={(tab = 'controls') => setControlsOpen(tab)}
          onStartOrContinue={handleStartOrContinue}
          onStartTraining={() => handleStartStage(TRAINING_STAGE)}
          onQuickPlayStage1={() => handleStartStage(STAGES[0])}
          onResetSave={handleResetSave}
        />
        {controlsOpen && (
          <ControlsModal
            currentSave={save}
            initialTab={controlsOpen}
            onSwitchSave={(next, _slot, existed) => {
              commitSave(next);
              if (!existed) setSavedRecord(null);
            }}
            onClose={() => setControlsOpen(null)}
          />
        )}
      </>
    );
  }

  if (screen === 'TOWN') {
    return (
      <>
        <RotatePrompt />
        <GamepadUiController />
        {loadingState && <LoadingScreen {...loadingState} />}
        <TownHub
          save={save}
          muted={muted}
          difficulty={difficulty}
          onChangeDifficulty={setDifficulty}
          onToggleMute={handleToggleMute}
          onUpdateSave={(next) => commitSave(next)}
          onStartStage={handleStartStage}
          onBackToTitle={() => setScreen('TITLE')}
        />
      </>
    );
  }

  if (editorEnabled()) return <StageEditor />;
  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#0c0907] select-none">
      <RotatePrompt />
      <GamepadUiController />
      {loadingState && <LoadingScreen {...loadingState} />}
      <div className="relative w-full h-full bg-[#120e0b] overflow-hidden">
        <div
          ref={viewportRef}
          className="relative w-full h-full cursor-crosshair select-none"
        />

        {hud && (
          <CombatHud
            hud={hud}
            partyRoster={playableHeroes(save)}
            stageName={activeStage.name}
            muted={muted}
            onToggleMute={handleToggleMute}
            onPause={() => setScreen('PAUSED')}
            onOpenGear={() => setGearDrawerOpen(true)}
            onSwapHero={handleSwapHero}
            onToggleVolumetric={() => engineRef.current?.toggleVolumetricBenchmark()}
            onToggleAlinaMode={() => engineRef.current?.toggleAlinaVoxelComparison()}
            onSelectAlinaMode={(mode) => engineRef.current?.setAlinaComparisonMode(mode)}
            onToggleInspectCamera={() => engineRef.current?.toggleInspectCamera()}
            onUpdateInspectStudio={(patch) => engineRef.current?.updateInspectStudio(patch)}
            onToggleGroundingDebug={() => engineRef.current?.toggleGroundingDebug()}
            onToggleBenchmarkRecord={(scenario) => {
              const eng = engineRef.current;
              if (!eng) return;
              if (hud.volumetricBenchmark?.benchRecording) eng.stopBenchmark();
              else eng.startBenchmark(scenario);
            }}
            onExportBenchmark={(fmt) => engineRef.current?.exportBenchmark(fmt)}
            onCraftAlchemy={(recipeId, cancelled) => engineRef.current?.craftAlchemyPreparation(recipeId, cancelled)}
            onArmAlchemy={(recipeId) => engineRef.current?.armAlchemyPreparation(recipeId)}
            onAction={handleHudAction}
          />
        )}

        {screen === 'PLAYING' && !gearDrawerOpen && !controlsOpen && !activeLoreTablet && !tacticalPauseOpen && (
          <>
            <TouchControls variant="combat" interactAvailable={Boolean(hud?.interactPrompt)} />
            <TouchSettingChip />
          </>
        )}

        {activeLoreTablet && (
          <LoreTabletModal
            tablet={activeLoreTablet.tablet}
            isFirstTime={activeLoreTablet.isFirstTime}
            totalDiscovered={(save.discoveredLoreIds || []).length}
            totalTablets={WORLD_LORE_TABLETS.length}
            onClose={() => setActiveLoreTablet(null)}
          />
        )}

        {/* Mid-Stage Character Attributes & Loot Equipment Modal (Press I) */}
        {gearDrawerOpen && (
          <div
            data-gamepad-ui="true"
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0907]/90 p-3 sm:p-4 overflow-hidden"
          >
            <div className="w-full max-w-5xl max-h-[88dvh] overflow-y-auto bg-[#16120f] border border-[#524336] rounded-lg p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#342a21] pb-3.5">
                <div>
                  <div className="text-xs text-[#d9a441]">Field Progression · Live Stat Sync</div>
                  <h2 className="font-display text-2xl font-bold text-[#faf4ea]">
                    Attributes &amp; Loot Satchel
                  </h2>
                </div>
                <button
                  type="button"
                  data-gamepad-back="true"
                  data-gamepad-start="true"
                  onClick={() => setGearDrawerOpen(false)}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659] rounded-md transition-colors"
                >
                  <X className="w-4 h-4" />
                  <span>{device.touch ? 'Resume Raid' : 'Resume Raid (I / B)'}</span>
                </button>
              </div>

              <PartyGearPanel
                save={save}
                initialHero={hud?.activeHero ?? 'alina'}
                onUpdateSave={(next) => commitSave(next)}
                compact
              />
            </div>
          </div>
        )}

        {screen === 'PLAYING' && (
          <div className={`fixed z-40 flex items-center gap-2 pointer-events-auto ${device.mobileUi ? 'top-14 right-2' : 'top-3 right-3'}`}>
            {combatMode === 'turn_based' && engineRef.current && (() => {
              void tacticalRev;
              const sim = engineRef.current.getCombatSimulation();
              return (
                <BrasswrightTurnTimeline
                  entries={sim.getInitiativeTimeline()}
                  activeActorId={sim.getActiveDecisionActorId()}
                />
              );
            })()}
            <button
              type="button"
              onClick={handleToggleCombatMode}
              className="px-2.5 py-1 rounded border border-[#b08d57]/70 bg-[#11161d]/88 text-[10px] font-semibold uppercase tracking-wider text-[#f0e6d2] hover:bg-[#1e2833] transition-colors"
              title={device.touch ? 'Toggle Real-Time / Turn-Based Combat' : 'Toggle Real-Time / Turn-Based Combat (G)'}
            >
              {device.mobileUi
                ? combatMode === 'turn_based'
                  ? 'TB'
                  : 'RT'
                : device.touch
                  ? combatMode === 'turn_based'
                    ? 'Turn-Based'
                    : 'Real-Time'
                  : combatMode === 'turn_based'
                    ? 'Turn-Based (G)'
                    : 'Real-Time (G)'}
            </button>
            {import.meta.env.DEV && activeStage.id === 'mossbound-tollhouse' && (
              <>
              <button
                type="button"
                onClick={() => {
                  const engine = engineRef.current;
                  if (!engine) return;
                  const next = !devTwoHero;
                  setDevTwoHero(next);
                  engine.setDevPartyOverride(next ? ['alina', 'garren'] : null);
                  setTacticalRev((n) => n + 1);
                }}
                className={`px-2 py-1 rounded border text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  devTwoHero
                    ? 'border-[#38bdf8] bg-[#163042] text-[#e0f2fe]'
                    : 'border-[#4b5a68] bg-[#11161d]/85 text-[#9eb4c2] hover:text-[#f0e6d2]'
                }`}
                title="DEV ONLY: Toggle isolated Alina + Garren tactical test (never modifies SaveData)"
              >
                {devTwoHero ? 'DEV: 2H ON' : 'DEV: 2H'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !devAuthoredDamage;
                  setDevAuthoredDamage(next);
                  engineRef.current?.setUseAuthoredDamage(next);
                }}
                className={`px-2 py-1 rounded border text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  devAuthoredDamage
                    ? 'border-[#b08d57] bg-[#2a2319] text-[#f0e6d2]'
                    : 'border-[#4b5a68] bg-[#11161d]/85 text-[#9eb4c2] hover:text-[#f0e6d2]'
                }`}
                title="DEV ONLY: Toggle authored Foundry GLBs vs procedural Battle Scars fallback"
              >
                {devAuthoredDamage ? 'DMG: GLB' : 'DMG: PROC'}
              </button>
              </>
            )}
          </div>
        )}

        {screen === 'PLAYING' && tacticalPauseOpen && engineRef.current && (() => {
          void tacticalRev;
          const sim = engineRef.current.getCombatSimulation();
          const party = sim.getPlayerParty();
          const activeSel = party.some((m) => m.actorId === tacticalActorId)
            ? tacticalActorId
            : (party[0]?.actorId ?? 'alina');
          const selectedHero = sim.getActor(activeSel);
          const enemies = sim
            .getAllActors()
            .filter((a) => a.team === 'enemy' && !a.defeated)
            .map((actor) => ({ kind: 'actor' as const, actor }));
          const structures = sim
            .getAllStructures()
            .map((structure) => ({ kind: 'structure' as const, structure }));
          const allTargets = [...enemies, ...structures];
          const queue = sim.getPendingCommands(activeSel);
          return (
            <BrasswrightTacticalPause
              mode={combatMode}
              activeActorId={sim.getActiveDecisionActorId()}
              party={party}
              selectedActorId={activeSel}
              onSelectActor={(id) => {
                setTacticalActorId(id);
                setTacticalFeedback(`Selected ${id}`);
              }}
              alina={selectedHero}
              reservedMp={sim.getReservedMpForActor(activeSel)}
              targets={allTargets}
              selectedTargetId={tacticalTargetId}
              queue={queue}
              maxQueue={3}
              feedback={tacticalFeedback}
              onSelectTarget={(id) => {
                setTacticalTargetId(id);
                setTacticalFeedback(null);
              }}
              onQueueCommand={(kind: CombatCommandKind) => {
                const res = sim.queueCommand({
                  commandId: `tac_${tacticalCmdSeqRef.current++}`,
                  kind,
                  actorId: activeSel,
                  targetId: kind === 'wait' ? undefined : (tacticalTargetId ?? undefined),
                  issuedAtSec: sim.getLogicalTimeSec(),
                });
                setTacticalFeedback(
                  res.status === 'queued'
                    ? `Queued ${kind.replace('_', ' ')} (${activeSel})`
                    : (res.reason ?? res.status)
                );
                setTacticalRev((n) => n + 1);
              }}
              onRemoveCommand={(id) => {
                sim.removeQueuedCommand(id);
                setTacticalFeedback('Removed order');
                setTacticalRev((n) => n + 1);
              }}
              onClearQueue={() => {
                sim.clearPendingCommands(activeSel);
                setTacticalFeedback('Cleared queue');
                setTacticalRev((n) => n + 1);
              }}
              onResume={() => {
                if (combatMode === 'turn_based') {
                  handleEndPlayerTurn();
                  return;
                }
                engineRef.current?.setTacticalPaused(false);
                setTacticalPauseOpen(false);
                setTacticalFeedback(null);
              }}
              onEndTurn={handleEndPlayerTurn}
            />
          );
        })()}

        {saveError && (
          <div className="fixed bottom-4 left-4 z-50 max-w-sm rounded border border-[#b45309] bg-[#1c1410]/95 px-3.5 py-2.5 text-xs text-[#f6e8d5] shadow-xl flex items-center gap-3">
            <span className="flex-1">Save failed: {saveError}</span>
            <button
              type="button"
              onClick={() => commitSave(saveRef.current, false)}
              className="px-2.5 py-1 rounded bg-[#b08d57] text-[#11161d] font-semibold hover:bg-[#c8a369]"
            >
              Retry
            </button>
          </div>
        )}

        {screen === 'PAUSED' && !gearDrawerOpen && (
          <PauseModal
            stageName={activeStage.name}
            onResume={() => setScreen('PLAYING')}
            onOpenGear={() => {
              setScreen('PLAYING');
              setGearDrawerOpen(true);
            }}
            onOpenControls={() => setControlsOpen('controls')}
            onRestart={() => handleStartStage(activeStage)}
            onRetreatToTown={() =>
              transitionWithLoading('Wayside Salvage Camp', 'Borderland Outpost · Base', () => {
                setScreen('TOWN');
              })
            }
          />
        )}

        {controlsOpen && (
          <ControlsModal
            currentSave={save}
            initialTab={controlsOpen}
            onSwitchSave={(next) => commitSave(next)}
            onClose={() => setControlsOpen(null)}
          />
        )}

        {(screen === 'STAGE_CLEAR' || screen === 'GAME_OVER') && lastSummary && (
          <StageResultModal
            summary={lastSummary}
            onReturnToTown={() =>
              transitionWithLoading('Wayside Salvage Camp', 'Borderland Outpost · Base', () => {
                setScreen('TOWN');
              })
            }
            onReplay={() => handleStartStage(activeStage)}
          />
        )}

        {screen === 'PROLOGUE_FINALE' && lastSummary && (
          <PrologueFinaleModal
            summary={lastSummary}
            onReturnToTown={() =>
              transitionWithLoading('Wayside Salvage Camp', 'Borderland Outpost · Base', () => {
                setScreen('TOWN');
              })
            }
            onReplay={() => handleStartStage(activeStage)}
          />
        )}
      </div>
    </div>
  );
}
