import { useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Pause, RefreshCw, Shield, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  HERO_ORDER,
  playableHeroes,
  HERO_PROFILES,
} from '../game/data';
import type { HeroId, HudSnapshot } from '../game/types';
import { BENCHMARK_SCENARIOS } from '../game/rendering/BenchmarkRecorder';
import { ArtificialBellSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';

const STYLE_RANK_STYLES: Record<NonNullable<HudSnapshot['styleRank']>, string> = {
  D: 'text-[#cbd5e1] border-[#64748b] bg-[#1e293b]/92',
  C: 'text-[#6ee7b7] border-[#10b981] bg-[#064e3b]/92',
  B: 'text-[#7dd3fc] border-[#38bdf8] bg-[#0c4a6e]/92',
  A: 'text-[#fcd34d] border-[#f59e0b] bg-[#451a03]/92',
  S: 'text-[#fed7aa] border-[#f97316] bg-[#7c2d12]/92',
  SS: 'text-[#fef08a] border-[#fde047] bg-[#713f12]/95 shadow-[0_0_16px_rgba(253,224,71,0.55)]',
};

interface CombatHudProps {
  hud: HudSnapshot;
  partyRoster?: readonly HeroId[];
  completedFinale?: boolean;
  stageName: string;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenGear: () => void;
  onSwapHero: (heroId: HeroId) => void;
  onToggleVolumetric?: () => void;
  onToggleAlinaMode?: () => void;
  onSelectAlinaMode?: (mode: 'classic' | 'hdSprite' | 'voxel' | 'hybrid' | 'foundry') => void;
  onToggleInspectCamera?: () => void;
  onUpdateInspectStudio?: (patch: {
    active?: boolean;
    distance?: number;
    rotationDeg?: number;
    autoRotate?: boolean;
    lighting?: 'gameplay' | 'neutral';
    slowCombat?: boolean; previewAnim?: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge';
  }) => void;
  onToggleGroundingDebug?: () => void;
  onToggleBenchmarkRecord?: (scenario: string) => void;
  onExportBenchmark?: (format: 'json' | 'csv') => void;
  onCraftAlchemy?: (
    recipeId: 'fracturing_charge' | 'conductive_oil' | 'stabilizing_salve',
    cancelled?: boolean
  ) => void;
  onArmAlchemy?: (
    recipeId: 'fracturing_charge' | 'conductive_oil' | 'stabilizing_salve' | null
  ) => void;
  onAction: (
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
  ) => void;
}

export function CombatHud({
  hud,
  partyRoster,
  completedFinale = false,
  stageName,
  muted,
  onToggleMute,
  onPause,
  onOpenGear,
  onSwapHero,
  onToggleVolumetric,
  onToggleAlinaMode,
  onSelectAlinaMode,
  onToggleInspectCamera,
  onUpdateInspectStudio,
  onToggleGroundingDebug,
  onToggleBenchmarkRecord,
  onExportBenchmark,
  onCraftAlchemy,
  onArmAlchemy,
  onAction,
}: CombatHudProps) {
  const [alchemyOpen, setAlchemyOpen] = useState(false);
  const activeHero = hud.activeHero;
  const activeProfile = HERO_PROFILES[activeHero];
  const roster = partyRoster ?? playableHeroes(completedFinale);
  const reserveHeroes = roster.filter((h) => h !== activeHero);

  const hpPct = Math.max(
    0,
    Math.min(100, (hud.hp[activeHero] / Math.max(1, hud.maxHp[activeHero])) * 100)
  );
  const mpPct = Math.max(
    0,
    Math.min(100, (hud.mp[activeHero] / Math.max(1, hud.maxMp[activeHero])) * 100)
  );
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const ultPct = Math.max(0, Math.min(100, hud.ultCharge));
  const ultReady = hud.ultCharge >= 100;
  const aoeReady = hud.aoeCooldown <= 0.01 && hud.mp[activeHero] >= 24;
  const linkReady = hud.linkCooldown <= 0.01;

  const gp = Boolean(hud.usingGamepad);
  const keyAtk = gp ? 'X' : 'J';
  const keyHeavy = gp ? 'Y' : 'M';
  const keySkill = gp ? 'RB' : 'K';
  const keyAoe = gp ? 'LT' : 'U';
  const keyUlt = gp ? 'RT' : 'V';
  const keyBell = gp ? 'R3' : 'R';
  const keyDash = gp ? 'B' : '⇧';
  const keyLink = gp ? 'LB' : 'Q';
  const keyHeal = gp ? 'L3' : 'E';

  const equippedBellDef = ARTIFICIAL_BELLS[hud.equippedBell];
  const equippedBellCount = hud.artificialBells[hud.equippedBell] || 0;
  const totalBellsCarried = ARTIFICIAL_BELL_ORDER.reduce(
    (sum, id) => sum + (hud.artificialBells[id] || 0),
    0
  );
  const bellReady = hud.bellCooldown <= 0.01 && totalBellsCarried > 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4 select-none">
      {/* Clean Two-Corner Top Bar: Party Panel (Left) & Stage Progress Card (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#15110e]/90 backdrop-blur-md border border-[#45382c] rounded-lg px-2.5 py-2 shadow-xl">
          <div className="relative rounded-md overflow-hidden border-2 border-[#d9a441] shrink-0">
            <HeroPortrait heroId={activeHero} className="w-12 h-12 sm:w-13 sm:h-13" />
            <span className="absolute bottom-0 right-0 bg-[#140f0b]/92 px-1 py-0.2 text-[9px] font-mono font-semibold text-[#fbbf24] tabular-nums">
              Lv.{hud.level}
            </span>
          </div>

          {/* Crisp HP / MP / ULT / EXP Meters */}
          <div className="w-40 sm:w-48 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-display font-bold text-[#faf4ea]">{activeProfile.name}</span>
              <span className="font-mono text-[10px] text-[#d6cab8] tabular-nums">
                {hud.hp[activeHero]}/{hud.maxHp[activeHero]} HP
              </span>
            </div>
            <div className="h-2 w-full bg-[#2a211b] rounded-sm overflow-hidden border border-[#120d0a]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: hpPct > 30 ? '#10b981' : '#ef4444',
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#c4b7a5]">
              <span>MP {hud.mp[activeHero]}</span>
              <span className={ultReady ? 'text-[#fde047] font-bold animate-pulse' : 'text-[#f59e0b]'}>
                {ultReady ? 'ULT READY!' : `ULT ${hud.ultCharge}%`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <div className="h-1.5 bg-[#2a211b] rounded-sm overflow-hidden">
                <div className="h-full bg-[#38bdf8] transition-all duration-100" style={{ width: `${mpPct}%` }} />
              </div>
              <div className="h-1.5 bg-[#2a211b] rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${ultReady ? 'bg-[#fde047]' : 'bg-[#f97316]'}`}
                  style={{ width: `${ultPct}%` }}
                />
              </div>
            </div>

            <div className="h-1 w-full bg-[#251e18] rounded-sm overflow-hidden" title={`EXP ${hud.xp}/${hud.xpToNext}`}>
              <div className="h-full bg-[#d9a441]" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          {/* Compact 3 Reserve Hero Badges */}
          <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-[#3a3027]">
            {reserveHeroes.map((allyId) => {
              const allyIdx = HERO_ORDER.indexOf(allyId) + 1;
              const allyHpPct = Math.max(
                0,
                Math.min(100, (hud.hp[allyId] / Math.max(1, hud.maxHp[allyId])) * 100)
              );
              const ko = hud.hp[allyId] <= 0;
              return (
                <button
                  key={allyId}
                  type="button"
                  disabled={ko}
                  onClick={() => onSwapHero(allyId)}
                  title={`Swap to ${HERO_PROFILES[allyId].name} [${allyIdx}]`}
                  className={`flex flex-col items-center transition-opacity ${
                    ko ? 'opacity-30 cursor-not-allowed' : linkReady ? 'opacity-100 hover:brightness-110' : 'opacity-60'
                  }`}
                >
                  <div className="relative rounded overflow-hidden border border-[#5c4a38]">
                    <HeroPortrait heroId={allyId} className="w-8 h-8" />
                    <span className="absolute bottom-0 right-0 bg-[#120e0b]/90 px-1 text-[8px] font-mono text-[#d9a441]">
                      {ko ? 'KO' : allyIdx}
                    </span>
                  </div>
                  <div className="w-8 h-1 bg-[#2a211b] mt-0.5 rounded-sm overflow-hidden">
                    <div className="h-full bg-[#10b981]" style={{ width: `${allyHpPct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right Compact Stage Progress, Depth Track & Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#15110e]/90 backdrop-blur-md border border-[#45382c] rounded-lg px-3 py-2 shadow-xl">
          <div className="text-right space-y-1">
            <div className="font-display text-xs sm:text-sm font-bold text-[#faf4ea] whitespace-nowrap">
              {hud.currentRoomName ? (
                <span>
                  <span className="text-[#5eead4]">{hud.currentRoomName}</span>
                  <span className="text-[#786a59] font-normal"> · {stageName}</span>
                </span>
              ) : (
                stageName
              )}
            </div>
            <div className="flex items-center justify-end gap-2 text-[11px] font-mono tabular-nums text-[#d6cab8]">
              <span className="text-[#fbbf24]">{hud.stageGold}S</span>
              <span>·</span>
              <span className="text-[#5eead4]">{hud.stageEchoes} Echo</span>
              <span>·</span>
              <span>{Math.round(hud.stageProgress * 100)}%</span>
              {((hud.keysHeld ?? 0) > 0 || (hud.secretsFound ?? 0) > 0) && (
                <>
                  <span>·</span>
                  <span className="text-[#fde047] font-semibold">
                    Key:{hud.keysHeld ?? 0}
                  </span>
                </>
              )}
              {(hud.totalSecrets ?? 0) > 0 && (
                <>
                  <span>·</span>
                  <span className="text-[#6ee7b7]">
                    Vault {hud.secretsFound ?? 0}/{hud.totalSecrets}
                  </span>
                </>
              )}
            </div>
            <div
              className="flex items-center justify-end gap-1.5"
              title="Courtyard Depth (W/S): Rear Balcony <-> Center <-> Front Parapet"
            >
              <span className="text-[9px] font-mono uppercase text-[#9c8e7b]">
                {hud.playerDepthPct < 34 ? 'REAR' : hud.playerDepthPct > 66 ? 'FRONT' : 'MID'}
              </span>
              <div className="relative w-20 h-1.5 bg-[#231c16] border border-[#4a3c2f] rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#d9a441]/20 border-r border-[#d9a441]/45"
                  style={{ width: '58%' }}
                />
                <div
                  className={`absolute top-0 bottom-0 w-2 -ml-1 rounded-full ${
                    hud.inBalconyZone ? 'bg-[#fbbf24]' : 'bg-[#38bdf8]'
                  }`}
                  style={{ left: `${Math.max(6, Math.min(94, hud.playerDepthPct))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 pl-2 border-l border-[#3a3027]">
            <button
              type="button"
              onClick={onOpenGear}
              title="Stats & Loot Satchel [I]"
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                hud.unspentStatPoints > 0
                  ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                  : 'bg-[#261f1a] text-[#e5d5bc] border border-[#45382c] hover:border-[#d9a441]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                Gear{hud.unspentStatPoints > 0 ? ` +${hud.unspentStatPoints}` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 text-[#d6cab8] hover:text-[#d9a441] rounded hover:bg-[#261f1a] transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="p-1.5 text-[#d6cab8] hover:text-[#d9a441] rounded hover:bg-[#261f1a] transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Contained Phase C Volumetric Benchmark Toggle & Live GPU Telemetry (Mossbound Tollhouse Only) */}
      {hud.volumetricBenchmark?.available && (
        <div className="flex justify-end mt-1.5">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-[#14100d]/88 backdrop-blur-md border border-[#45382c] rounded-md px-2.5 py-1 text-[10px] font-mono tabular-nums text-[#d6cab8] shadow-lg">
            <button
              type="button"
              onClick={onToggleVolumetric}
              title="Toggle Classic HD-2D vs Project Volumetric Benchmark [F9]"
              className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                hud.volumetricBenchmark.enabled
                  ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e8b85b]'
                  : 'bg-[#2a221c] text-[#e5d5bc] border border-[#5c4a38] hover:border-[#d9a441]'
              }`}
            >
              {hud.volumetricBenchmark.enabled ? 'VOLUMETRIC ON' : 'CLASSIC BASELINE'} [F9]
            </button>
            {(onSelectAlinaMode || onToggleAlinaMode) && hud.activeHero === 'alina' && (
              <div
                className="flex items-center gap-0.5 bg-[#1c1713] border border-[#4a3c2f] rounded p-0.5"
                title="Compare Alina Renderers at Identical Camera, Lighting, Scale & Grounding [F10 to Cycle]"
              >
                {(
                  [
                    { id: 'classic', label: 'A: Classic', active: 'bg-[#e5d5bc] text-[#140f0b]' },
                    { id: 'hdSprite', label: 'B: Hi-Bit', active: 'bg-[#10b981] text-[#052e16]' },
                    { id: 'voxel', label: 'C: Voxel', active: 'bg-[#38bdf8] text-[#0c1524]' },
                    { id: 'hybrid', label: 'D: Hybrid', active: 'bg-[#a855f7] text-[#faf5ff]' },
                    { id: 'foundry', label: 'E: Foundry', active: 'bg-[#c97844] text-[#160e08]' },
                  ] as const
                ).map((opt) => {
                  const isActive = (hud.volumetricBenchmark?.alinaMode ?? 'classic') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onSelectAlinaMode ? onSelectAlinaMode(opt.id) : onToggleAlinaMode?.()
                      }
                      className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                        isActive
                          ? opt.active
                          : 'text-[#b5a795] hover:text-[#f6efe2] hover:bg-[#2a221c]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <span className="px-1 text-[#8c7e6c]">[F10]</span>
              </div>
            )}
            {onToggleInspectCamera && (
              <button
                type="button"
                onClick={onToggleInspectCamera}
                title="Toggle Closer Character Inspection Camera [F8]"
                className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                  hud.volumetricBenchmark.inspectCamera
                    ? 'bg-[#5eead4] text-[#042f2e] hover:bg-[#99f6e4]'
                    : 'bg-[#241e18] text-[#d6cab8] border border-[#4a3c2f] hover:border-[#5eead4]'
                }`}
              >
                {hud.volumetricBenchmark.inspectCamera ? 'CAM: INSPECT' : 'CAM: DIORAMA'} [F8]
              </button>
            )}
            {onToggleGroundingDebug && (
              <button
                type="button"
                onClick={onToggleGroundingDebug}
                title="Toggle Grounding Debug Overlay (Sim, Collision, Origin, Floor, Soles) [F7]"
                className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                  hud.volumetricBenchmark.groundingDebug
                    ? 'bg-[#4ade80] text-[#052e16] hover:bg-[#86efac]'
                    : 'bg-[#241e18] text-[#d6cab8] border border-[#4a3c2f] hover:border-[#4ade80]'
                }`}
              >
                {hud.volumetricBenchmark.groundingDebug ? 'GROUND: ON' : 'GROUND'} [F7]
              </button>
            )}
            <span className="text-[#6ee7b7]">{hud.volumetricBenchmark.fps} FPS</span>
            <span className="text-[#9c8e7b]">
              med {hud.volumetricBenchmark.medianMs}ms / p95 {hud.volumetricBenchmark.p95Ms}ms
            </span>
            <span className="text-[#7dd3fc]">
              {hud.volumetricBenchmark.drawCalls} calls ·{' '}
              {(hud.volumetricBenchmark.triangles / 1000).toFixed(1)}k tris
            </span>
            <span className="hidden md:inline text-[#c4b7a5]">
              geo {hud.volumetricBenchmark.geometries} · tex {hud.volumetricBenchmark.textures}
              {hud.volumetricBenchmark.enabled
                ? ` · ${(hud.volumetricBenchmark.voxelCount / 1000).toFixed(1)}k vox (+${hud.volumetricBenchmark.voxelDrawCalls}c)`
                : ''}
            </span>
            {(hud.volumetricBenchmark.carvedVoxels ?? 0) > 0 && (
              <span className="text-[#fbbf24]">
                carved {hud.volumetricBenchmark.carvedVoxels} · debris{' '}
                {(hud.volumetricBenchmark.activeDebris ?? 0) + (hud.volumetricBenchmark.settledDebris ?? 0)}/
                {hud.volumetricBenchmark.maxDebrisCap ?? 160}
              </span>
            )}
            {hud.volumetricBenchmark.pathBendDeg !== undefined &&
              Math.abs(hud.volumetricBenchmark.pathBendDeg) >= 1 && (
                <span className="hidden lg:inline text-[#a7f3d0]">
                  bend {hud.volumetricBenchmark.pathBendDeg > 0 ? '+' : ''}
                  {hud.volumetricBenchmark.pathBendDeg}°
                </span>
              )}
            {onToggleBenchmarkRecord && (
              <div className="flex items-center gap-1 pl-1 border-l border-[#45382c]">
                <select
                  aria-label="Benchmark scenario"
                  defaultValue={hud.volumetricBenchmark.benchScenario ?? BENCHMARK_SCENARIOS[0]}
                  onChange={(e) => {
                    if (hud.volumetricBenchmark?.benchRecording) {
                      onToggleBenchmarkRecord(e.target.value);
                    }
                    e.currentTarget.dataset.scenario = e.target.value;
                  }}
                  data-scenario={hud.volumetricBenchmark.benchScenario ?? BENCHMARK_SCENARIOS[0]}
                  className="bg-[#1c1713] border border-[#4a3c2f] rounded px-1 py-0.5 text-[9px] text-[#e5d5bc]"
                  id="rr-bench-scenario"
                >
                  {BENCHMARK_SCENARIOS.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('rr-bench-scenario') as HTMLSelectElement | null;
                    onToggleBenchmarkRecord(el?.value ?? BENCHMARK_SCENARIOS[0]);
                  }}
                  className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                    hud.volumetricBenchmark.benchRecording
                      ? 'bg-[#ef4444] text-white hover:bg-[#f87171]'
                      : 'bg-[#241e18] text-[#fca5a5] border border-[#5c3030] hover:border-[#ef4444]'
                  }`}
                >
                  {hud.volumetricBenchmark.benchRecording
                    ? `STOP (${hud.volumetricBenchmark.benchSamples ?? 0})`
                    : 'REC'}
                </button>
                {onExportBenchmark && (hud.volumetricBenchmark.benchSavedCount ?? 0) > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => onExportBenchmark('json')}
                      className="px-1.5 py-0.5 rounded bg-[#1e293b] text-[#7dd3fc] border border-[#334155] hover:border-[#7dd3fc]"
                    >
                      JSON ({hud.volumetricBenchmark.benchSavedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportBenchmark('csv')}
                      className="px-1.5 py-0.5 rounded bg-[#1e293b] text-[#a7f3d0] border border-[#334155] hover:border-[#a7f3d0]"
                    >
                      CSV
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Volume IV-C (Section 4): Dedicated Character Inspection Studio Panel (F8) — Technical Art Only */}
      {hud.volumetricBenchmark?.available &&
        hud.volumetricBenchmark.inspectCamera &&
        onUpdateInspectStudio && (
          <div className="flex justify-end mt-1.5">
            <div className="pointer-events-auto w-[300px] sm:w-[332px] bg-[#120f0d]/92 backdrop-blur-md border border-[#5eead4]/55 rounded-md p-2.5 text-[10px] font-mono text-[#e5d8c5] shadow-2xl space-y-2">
              <div className="flex items-center justify-between border-b border-[#3a3026] pb-1.5">
                <span className="font-semibold text-[#5eead4] tracking-wide">
                  ARTISAN INSPECTION STUDIO [F8]
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateInspectStudio({ active: false })}
                  className="px-1.5 py-0.5 rounded bg-[#2a221c] hover:bg-[#3d3128] text-[#cbd5e1]"
                >
                  Close
                </button>
              </div>

              {/* Camera Distance */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#b5a795]">Camera Distance</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[#7dd3fc] tabular-nums">
                      {(hud.volumetricBenchmark.inspectDistance ?? 6.2).toFixed(1)}m
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateInspectStudio({ distance: 4.8 })}
                      className="px-1.5 py-0.5 rounded bg-[#241e18] hover:bg-[#362c24] border border-[#4a3c2f]"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateInspectStudio({ distance: 19.5 })}
                      className="px-1.5 py-0.5 rounded bg-[#241e18] hover:bg-[#362c24] border border-[#4a3c2f]"
                    >
                      Gameplay
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={3.8}
                  max={19.5}
                  step={0.2}
                  value={hud.volumetricBenchmark.inspectDistance ?? 6.2}
                  onChange={(e) =>
                    onUpdateInspectStudio({ distance: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[#5eead4] h-1.5 cursor-pointer"
                />
              </div>

              {/* Model Rotation & Turntable */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#b5a795]">Model Rotation</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[#fde68a] tabular-nums">
                      {hud.volumetricBenchmark.inspectRotationDeg ?? 22}°
                    </span>
                    {(
                      [
                        { label: 'Front', deg: 0 },
                        { label: '3/4', deg: 26 },
                        { label: 'Side', deg: 90 },
                        { label: 'Back', deg: 180 },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() =>
                          onUpdateInspectStudio({ rotationDeg: p.deg, autoRotate: false })
                        }
                        className="px-1 py-0.5 rounded bg-[#241e18] hover:bg-[#362c24] border border-[#4a3c2f]"
                      >
                        {p.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInspectStudio({
                          autoRotate: !hud.volumetricBenchmark?.inspectAutoRotate,
                        })
                      }
                      className={`px-1.5 py-0.5 rounded font-semibold ${
                        hud.volumetricBenchmark.inspectAutoRotate
                          ? 'bg-[#d9a441] text-[#140f0b]'
                          : 'bg-[#241e18] border border-[#4a3c2f]'
                      }`}
                    >
                      Spin
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={hud.volumetricBenchmark.inspectRotationDeg ?? 22}
                  onChange={(e) =>
                    onUpdateInspectStudio({
                      rotationDeg: parseInt(e.target.value, 10),
                      autoRotate: false,
                    })
                  }
                  className="w-full accent-[#fbbf24] h-1.5 cursor-pointer"
                />
              </div>

              {/* Lighting Mode Toggle */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#b5a795]">Lighting</span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'gameplay', label: 'Gameplay' },
                      { id: 'neutral', label: 'Neutral Studio' },
                    ] as const
                  ).map((opt) => {
                    const active = (hud.volumetricBenchmark?.inspectLighting ?? 'gameplay') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateInspectStudio({ lighting: opt.id })}
                        className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                          active
                            ? 'bg-[#e2e8f0] text-[#0f172a]'
                            : 'bg-[#241e18] text-[#b5a795] border border-[#4a3c2f] hover:text-[#f6efe2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Non-Destructive Animation Preview Selector */}
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#b5a795]">Preview</span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {(
                    [
                      { id: 'live', label: 'Live' },
                      { id: 'idle', label: 'Idle' },
                      { id: 'run', label: 'Run' },
                      { id: 'attack', label: 'Combo' },
                      { id: 'heavy1', label: 'Pommel' },
                      { id: 'heavy2', label: 'Cyclone' },
                      { id: 'heavyFinisher', label: 'Sunburst' },
                      { id: 'dodge', label: 'Dodge' },
                    ] as const
                  ).map((opt) => {
                    const active = (hud.volumetricBenchmark?.inspectPreviewAnim ?? 'live') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateInspectStudio({ previewAnim: opt.id })}
                        className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                          active
                            ? 'bg-[#a855f7] text-[#faf5ff]'
                            : 'bg-[#241e18] text-[#b5a795] border border-[#4a3c2f] hover:text-[#f6efe2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#b5a795]">Combat speed</span>
                <button type="button" className="rounded border border-[#705333] px-2 py-0.5 text-[#ffce85]"
                  onClick={() => onUpdateInspectStudio({slowCombat: !hud.volumetricBenchmark?.slowCombat})}>
                  {hud.volumetricBenchmark?.slowCombat ? '0.3× · Slow' : '1× · Normal'}
                </button>
              </div>
              {/* Live Character Asset Telemetry */}
              <div className="flex items-center justify-between pt-1 border-t border-[#3a3026] text-[9px] text-[#9c8e7b] tabular-nums">
                <span>
                  {hud.volumetricBenchmark.charMeshes ?? 0} meshes ·{' '}
                  {(hud.volumetricBenchmark.charTris ?? 0).toLocaleString()} tris
                </span>
                <span>
                  anim {(hud.volumetricBenchmark.charAnimMs ?? 0).toFixed(3)}ms
                  {hud.volumetricBenchmark.charTexRes
                    ? ` · ${hud.volumetricBenchmark.charTexRes}² PBR`
                    : ''}
                </span>
              </div>
            </div>
          </div>
        )}

      {/* Center Banners, Active Buffs, GO Indicator & Style Readout */}
      <div className="relative flex-1 flex items-center justify-center">
        {hud.zoneBanner && (
          <div className="absolute top-4 px-5 py-2 bg-[#15110e]/92 border border-[#d9a441]/70 rounded-md shadow-xl">
            <div className="font-display text-sm sm:text-base font-bold text-[#fef3c7] tracking-wide">
              {hud.zoneBanner}
            </div>
          </div>
        )}

        {hud.bellBuffLabel && hud.bellBuffTimer > 0 && (
          <div className="absolute top-2 left-2 px-3 py-1 bg-[#141c24]/90 border border-[#38bdf8]/70 rounded text-[11px] font-mono font-semibold text-[#bae6fd] tabular-nums shadow">
            {hud.bellBuffLabel}
          </div>
        )}

        {hud.goIndicator && (
          <div className="absolute right-4 top-1/3 flex items-center gap-2 px-3.5 py-1.5 bg-[#16120e]/90 border border-[#d9a441] rounded-md animate-pulse">
            <span className="font-display text-sm font-bold text-[#fbbf24]">ADVANCE</span>
            <ArrowRight className="w-4 h-4 text-[#fbbf24]" />
          </div>
        )}

        {(hud.comboCount >= 2 || hud.lastMoveName) && (
          <div className="absolute right-4 top-4 text-right space-y-0.5">
            <div className="flex items-center justify-end gap-2">
              {hud.styleRank && (
                <div
                  className={`font-display text-2xl sm:text-3xl font-black px-2 py-0.5 rounded border leading-tight ${
                    STYLE_RANK_STYLES[hud.styleRank]
                  }`}
                >
                  {hud.styleRank}
                </div>
              )}
              {hud.comboCount >= 2 && (
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#fbbf24] tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  {hud.comboCount} <span className="text-sm text-[#fef3c7]">HITS</span>
                </div>
              )}
            </div>
            {hud.lastMoveName && (
              <div className="text-[11px] font-mono font-bold tracking-wider uppercase text-[#fef08a] drop-shadow">
                {hud.lastMoveName}
              </div>
            )}
            {hud.linkChain >= 1 && (
              <div className="text-[11px] font-mono font-semibold text-[#6ee7b7] tabular-nums">
                LINK ARTS ×{hud.linkChain}
              </div>
            )}
            <div className="w-24 h-1 ml-auto bg-[#221b16] rounded-sm overflow-hidden">
              <div className="h-full bg-[#fbbf24]" style={{ width: `${hud.comboTimer * 100}%` }} />
            </div>
          </div>
        )}

        {hud.counterReady && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-4 py-1.5 bg-[#0c2636]/92 border border-[#38bdf8] rounded-full text-xs font-mono font-bold text-[#e0f2fe] shadow-[0_0_16px_rgba(56,189,248,0.45)] animate-pulse whitespace-nowrap">
            <Zap className="w-3.5 h-3.5 text-[#fde047]" />
            <span>BELL-STEP READY · PRESS [J/M] TO RIPOSTE!</span>
          </div>
        )}

        {hud.recentToast && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#15110e]/92 border border-[#574738] rounded-md text-xs font-medium text-[#fef3c7] whitespace-nowrap">
            {hud.recentToast}
          </div>
        )}
      </div>

      {/* Bottom Area: Compact Boss Bar, Interact Prompt & Sleek Centered ARPG Action Dock */}
      <div className="space-y-2">
        {hud.interactPrompt && (
          <div className="text-center text-xs font-medium text-[#fef3c7] drop-shadow">
            {hud.interactPrompt}
          </div>
        )}

        {hud.boss && (
          <div className="max-w-lg mx-auto bg-[#15110e]/92 border border-[#7f1d1d] rounded-lg px-3.5 py-2 shadow-xl space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="min-w-0 truncate">
                <span className="font-display text-sm font-bold text-[#faf4ea]">{hud.boss.name}</span>
                <span className="text-[#c8bba8] ml-1.5">· {hud.boss.title}</span>
                {hud.boss.phase >= 2 && (
                  <span className="text-[#fb923c] ml-1.5 font-semibold">· Phase II</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {hud.boss.telegraphKind && (
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border animate-pulse ${
                      hud.boss.telegraphKind === 'crimson'
                        ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-[#fee2e2]'
                        : 'bg-[#713f12]/90 border-[#fbbf24] text-[#fef3c7]'
                    }`}
                  >
                    {hud.boss.telegraphKind === 'crimson' ? '▲ DODGE!' : '◆ COUNTER [M/K]'}
                  </span>
                )}
                <span className="font-mono text-[#fca5a5] tabular-nums">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full bg-[#2a1715] rounded-sm overflow-hidden border border-[#140a09]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%`,
                  backgroundColor: hud.boss.phase >= 2 ? '#f97316' : '#dc2626',
                }}
              />
            </div>
            {hud.boss.maxPosture > 0 && (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span
                    className={
                      hud.boss.brokenTimer > 0
                        ? 'text-[#fde047] font-bold animate-pulse'
                        : 'text-[#d6cab8]'
                    }
                  >
                    {hud.boss.brokenTimer > 0
                      ? `POSTURE BROKEN (${hud.boss.brokenTimer.toFixed(1)}s) · ALL HITS CRIT 1.45×!`
                      : 'Stagger Posture'}
                  </span>
                  <span className="text-[#fbbf24] tabular-nums">
                    {Math.round(hud.boss.posture)}/{hud.boss.maxPosture}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#211810] rounded-sm overflow-hidden border border-[#140e09]">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.max(0, (hud.boss.posture / Math.max(1, hud.boss.maxPosture)) * 100)}%`,
                      backgroundColor: hud.boss.brokenTimer > 0 ? '#fef08a' : '#f59e0b',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Interactive Combat Training Checklist Overlay (Bellmarch Sparring Yard) */}
        {hud.training && (
          <div className="pointer-events-none fixed left-3 sm:left-4 top-28 z-20 w-64 sm:w-72 bg-[#14100d]/92 backdrop-blur-md border border-[#5c4832] rounded-xl p-3 space-y-2 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#342a21] pb-1.5">
              <span className="font-display text-xs font-bold tracking-wider uppercase text-[#fbbf24]">
                Combat Drills ({hud.training.drills.filter((d) => d.done).length}/
                {hud.training.drills.length})
              </span>
              <span className="text-[10px] font-mono text-[#9e9180]">
                {gp ? 'Controller' : 'Keyboard'}
              </span>
            </div>
            <div className="space-y-1.5">
              {hud.training.drills.map((d) => (
                <div
                  key={d.id}
                  className={`flex items-start gap-2 text-[11px] rounded px-2 py-1 border ${
                    d.done
                      ? 'bg-[#122219]/85 border-[#2f6e49]/70 text-[#86efac]'
                      : 'bg-[#1b1510]/85 border-[#382d22] text-[#ede3d2]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      d.done ? 'text-[#4ade80]' : 'text-[#5c4d3c]'
                    }`}
                  />
                  <div className="min-w-0 leading-tight">
                    <div className={`font-medium ${d.done ? 'line-through opacity-80' : ''}`}>
                      {d.title}
                    </div>
                    <div className="text-[10px] font-mono text-[#fbbf24] mt-0.5">
                      {gp ? d.gpHint : d.kbHint}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {hud.training.allComplete && (
              <div className="text-[10px] font-mono text-[#6ee7b7] pt-1 border-t border-[#342a21]">
                All drills mastered! Walk through the right Exit Archway to claim your reward.
              </div>
            )}
          </div>
        )}

        {/* Centered Tactical Skill Dock with Artificial Bell Slot Integrated */}
        <div className="flex justify-center">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 bg-[#14100d]/90 backdrop-blur-md border border-[#3a3027] rounded-xl px-2.5 py-1.5 shadow-2xl text-xs">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('attack');
              }}
              className="relative px-2.5 py-1.5 bg-[#241d18] hover:bg-[#332922] border border-[#4a3d31] rounded-lg text-[#f5efe6] font-medium whitespace-nowrap"
            >
              <span>{activeHero === 'sareth' ? 'Shoot' : 'Attack'}</span>
              <kbd className="ml-1.5 text-[10px] font-mono text-[#d9a441]">{keyAtk}</kbd>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('heavy');
              }}
              title={hud.comboBranchHint || 'Heavy Branch Combo (M / G / Y)'}
              className={`px-2.5 py-1.5 border rounded-lg font-medium whitespace-nowrap transition-colors ${
                hud.comboBranchHint
                  ? 'bg-[#3b2713] border-[#f59e0b] text-[#fde047]'
                  : 'bg-[#261d16] hover:bg-[#34281e] border-[#6e5235] text-[#fbbf24]'
              }`}
            >
              <span>
                {hud.counterReady ? 'Riposte!' : hud.comboBranchHint || 'Heavy'}
              </span>
              <kbd className="ml-1.5 text-[10px] font-mono opacity-80">{keyHeavy}</kbd>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('skill');
              }}
              className="px-2.5 py-1.5 bg-[#1a222b] hover:bg-[#232f3b] border border-[#365066] rounded-lg text-[#7dd3fc] font-medium whitespace-nowrap"
            >
              <span>{activeProfile.skillName.split(' ')[0]}</span>
              <kbd className="ml-1.5 text-[10px] font-mono opacity-80">{keySkill}</kbd>
            </button>

            <button
              type="button"
              disabled={!aoeReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('aoe');
              }}
              title={`${activeProfile.aoeName} (24 MP)`}
              className={`flex items-center gap-1 px-2.5 py-1.5 border rounded-lg font-medium whitespace-nowrap transition-colors ${
                aoeReady
                  ? 'bg-[#281b2e] hover:bg-[#382540] border-[#9333ea] text-[#e9d5ff]'
                  : 'bg-[#1a151c] border-[#332938] text-[#7c6f82] cursor-not-allowed'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{activeProfile.aoeName.split(' ')[0]}</span>
              <kbd className="ml-0.5 text-[10px] font-mono opacity-80">{keyAoe}</kbd>
            </button>

            <button
              type="button"
              disabled={!ultReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('ult');
              }}
              title={`${activeProfile.ultName} (100% Resonance)`}
              className={`flex items-center gap-1 px-2.5 py-1.5 border rounded-lg font-bold whitespace-nowrap transition-all ${
                ultReady
                  ? 'bg-[#452b0d] border-[#fde047] text-[#fef08a] shadow-[0_0_12px_rgba(251,191,36,0.45)] animate-pulse'
                  : 'bg-[#1c1713] border-[#332920] text-[#8a7c6c] cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{ultReady ? 'ULT!' : `${hud.ultCharge}%`}</span>
              <kbd className="ml-0.5 text-[10px] font-mono opacity-80">{keyUlt}</kbd>
            </button>

            {/* Integrated Artificial Bell Tile + Cycle */}
            <div className="flex items-center border-l border-[#3a3027] pl-1.5 gap-1">
              <button
                type="button"
                disabled={!bellReady}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAction('bell');
                }}
                title={`${equippedBellDef.name} (Shatters on single toll)`}
                className={`flex items-center gap-1.5 px-2 py-1 border rounded-lg font-medium whitespace-nowrap ${
                  bellReady
                    ? 'bg-[#2a2115] hover:bg-[#3b2e1d] border-[#b45309] text-[#fde047]'
                    : 'bg-[#1c1713] border-[#332920] text-[#786c5f] cursor-not-allowed'
                }`}
              >
                <ArtificialBellSprite
                  bellId={hud.equippedBell}
                  cracked={equippedBellCount <= 0}
                  size={20}
                />
                <span>×{equippedBellCount}</span>
                <kbd className="text-[10px] font-mono opacity-80">{keyBell}</kbd>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAction('cycleBell');
                }}
                title="Cycle Artificial Bell (B / Select)"
                className="p-1.5 text-[#c8bba8] hover:text-[#fbbf24] bg-[#211a14] border border-[#3d3126] rounded-lg transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center border-l border-[#3a3027] pl-1.5 gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAction('dash');
                }}
                className="px-2 py-1.5 bg-[#221c17] hover:bg-[#2f2720] border border-[#45382c] rounded-lg text-[#e5d5bc] whitespace-nowrap"
              >
                Dash <kbd className="text-[10px] font-mono text-[#7dd3fc]">{keyDash}</kbd>
              </button>
              {reserveHeroes.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAction('link');
                }}
                className="px-2 py-1.5 bg-[#292015] hover:bg-[#382b1c] border border-[#735522] rounded-lg text-[#fbbf24] whitespace-nowrap"
              >
                Link <kbd className="text-[10px] font-mono">{keyLink}</kbd>
              </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAction('heal');
                }}
                title={`Drink Ration (${hud.rations} left)`}
                className="px-2 py-1.5 bg-[#192620] hover:bg-[#21332b] border border-[#2f5e48] rounded-lg text-[#6ee7b7] whitespace-nowrap"
              >
                ×{hud.rations} <kbd className="text-[10px] font-mono">{keyHeal}</kbd>
              </button>
              {hud.alchemyState && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setAlchemyOpen((v) => !v);
                  }}
                  title="Experimental Alchemy & Preparations"
                  className={`px-2 py-1.5 border rounded-lg whitespace-nowrap ${
                    alchemyOpen || hud.alchemyState.armedPreparation
                      ? 'bg-[#123244] border-[#38bdf8] text-[#7dd3fc]'
                      : 'bg-[#1e1b24] hover:bg-[#2a2434] border-[#4b435c] text-[#cbd5e1]'
                  }`}
                >
                  Alch · {hud.alchemyState.borrowedResonance}R
                </button>
              )}
            </div>
          </div>
          {alchemyOpen && hud.alchemyState && (
            <div className="pointer-events-auto mt-1.5 w-[340px] max-w-[92vw] self-end rounded-xl border border-[#3a4b5c] bg-[#12161d]/95 p-2.5 text-[11px] text-[#e2e8f0] shadow-xl">
              <div className="flex items-center justify-between border-b border-[#293544] pb-1.5 mb-2">
                <span className="font-semibold text-[#7dd3fc]">
                  Alchemy (Resonance: {hud.alchemyState.borrowedResonance})
                </span>
                <button
                  type="button"
                  onClick={() => setAlchemyOpen(false)}
                  className="text-[10px] text-[#94a3b8] hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="flex gap-2 text-[10px] text-[#cbd5e1] mb-2">
                <span>Resin: {hud.alchemyState.reagents.heartwood_resin}</span>
                <span>Ash: {hud.alchemyState.reagents.cinder_ash}</span>
                <span>Copper: {hud.alchemyState.reagents.copper_filings}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {([
                  ['fracturing_charge', 'Fracturing (+0.5×)', '1 Resin + 1 Ash'],
                  ['conductive_oil', 'Conductive (+80px)', '1 Copper + 1 Resin'],
                  ['stabilizing_salve', 'Stabilizing (+4s)', '1 Ash + 1 Copper'],
                ] as const).map(([id, label, cost]) => {
                  const count = hud.alchemyState!.preparations[id];
                  const armed = hud.alchemyState!.armedPreparation === id;
                  return (
                    <div key={id} className="flex items-center justify-between gap-1.5 rounded-lg bg-[#1b222c] px-2 py-1">
                      <div className="min-w-0">
                        <div className="font-medium text-[#f8fafc] truncate">{label} ×{count}</div>
                        <div className="text-[9px] text-[#94a3b8]">{cost}</div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCraftAlchemy?.(id, false)}
                          className="rounded bg-[#1e3a5f] hover:bg-[#254b7a] px-1.5 py-0.5 text-[10px] text-[#bae6fd]"
                        >
                          Craft
                        </button>
                        <button
                          type="button"
                          onClick={() => onCraftAlchemy?.(id, true)}
                          className="rounded bg-[#2b2626] hover:bg-[#3b3333] px-1.5 py-0.5 text-[10px] text-[#cbd5e1]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => onArmAlchemy?.(armed ? null : id)}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            armed
                              ? 'bg-[#0369a1] text-white'
                              : 'bg-[#26323f] hover:bg-[#334155] text-[#cbd5e1]'
                          }`}
                        >
                          {armed ? 'Armed' : 'Arm'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
