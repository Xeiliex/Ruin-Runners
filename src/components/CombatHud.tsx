import { ArrowRight, Bell, Flame, Pause, RefreshCw, Shield, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  ARTIFICIAL_BELLS,
  ARTIFICIAL_BELL_ORDER,
  HERO_ORDER,
  HERO_PROFILES,
} from '../game/data';
import type { HeroId, HudSnapshot } from '../game/types';
import { ArtificialBellSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';

interface CombatHudProps {
  hud: HudSnapshot;
  stageName: string;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenGear: () => void;
  onSwapHero: (heroId: HeroId) => void;
  onAction: (
    action:
      | 'attack'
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
  stageName,
  muted,
  onToggleMute,
  onPause,
  onOpenGear,
  onSwapHero,
  onAction,
}: CombatHudProps) {
  const activeHero = hud.activeHero;
  const activeProfile = HERO_PROFILES[activeHero];
  const reserveHeroes = HERO_ORDER.filter((h) => h !== activeHero);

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

  const equippedBellDef = ARTIFICIAL_BELLS[hud.equippedBell];
  const equippedBellCount = hud.artificialBells[hud.equippedBell] || 0;
  const totalBellsCarried = ARTIFICIAL_BELL_ORDER.reduce(
    (sum, id) => sum + (hud.artificialBells[id] || 0),
    0
  );
  const bellReady = hud.bellCooldown <= 0.01 && totalBellsCarried > 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-5 select-none">
      {/* Top Bar: 4-Hero Party Panel (Left), Artificial Bell Pouch & Stage Info (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-start gap-2.5">
          <div className="pointer-events-auto flex items-start gap-3 bg-[#15110e]/92 border border-[#45382c] rounded-lg p-2.5 shadow-lg">
            {/* Active Hero Portrait */}
            <div className="relative rounded-md overflow-hidden border-2 border-[#d9a441] shrink-0">
              <HeroPortrait heroId={activeHero} className="w-14 h-14" />
              <span className="absolute bottom-0 right-0 bg-[#140f0b]/92 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#fbbf24] tabular-nums">
                Lv.{hud.level}
              </span>
            </div>

            {/* HP / Resonance MP / Ultimate Gauge / EXP Meters */}
            <div className="w-48 sm:w-56 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#faf4ea]">{activeProfile.name}</span>
                <span className="font-mono text-[11px] text-[#d6cab8] tabular-nums">
                  HP {hud.hp[activeHero]}/{hud.maxHp[activeHero]}
                </span>
              </div>
              <div className="h-2.5 w-full bg-[#2a211b] rounded-sm overflow-hidden border border-[#120d0a]">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 30 ? '#10b981' : '#ef4444',
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#c4b7a5]">
                <span>
                  MP {hud.mp[activeHero]}/{hud.maxMp[activeHero]}
                </span>
                <span className={ultReady ? 'text-[#fde047] font-bold animate-pulse' : 'text-[#f59e0b]'}>
                  ULT {ultReady ? 'READY [V]!' : `${hud.ultCharge}%`}
                </span>
                <span>Rations ×{hud.rations}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1.5 w-full bg-[#2a211b] rounded-sm overflow-hidden border border-[#120d0a]">
                  <div
                    className="h-full bg-[#38bdf8] transition-all duration-100"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
                <div className="h-1.5 w-full bg-[#2a211b] rounded-sm overflow-hidden border border-[#120d0a]">
                  <div
                    className={`h-full transition-all duration-100 ${
                      ultReady ? 'bg-[#fde047]' : 'bg-[#f97316]'
                    }`}
                    style={{ width: `${ultPct}%` }}
                  />
                </div>
              </div>

              {/* Live XP Bar */}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex-1 h-1 bg-[#251e18] rounded-sm overflow-hidden">
                  <div className="h-full bg-[#d9a441]" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="text-[10px] font-mono text-[#c8bba8] tabular-nums">
                  XP {hud.xp}/{hud.xpToNext}
                </span>
              </div>
            </div>

            {/* 3 Reserve Companions */}
            <div className="hidden sm:flex items-center gap-1.5 pl-2.5 border-l border-[#3a3027]">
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
                    title={`Link Swap to ${HERO_PROFILES[allyId].name} (Key ${allyIdx})`}
                    className={`flex flex-col items-center transition-opacity ${
                      ko
                        ? 'opacity-35 cursor-not-allowed'
                        : linkReady
                          ? 'opacity-100 hover:brightness-110'
                          : 'opacity-65'
                    }`}
                  >
                    <div className="relative rounded overflow-hidden border border-[#5c4a38]">
                      <HeroPortrait heroId={allyId} className="w-9 h-9" />
                      {!linkReady && !ko && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-[#120e0b]/75"
                          style={{ height: `${hud.linkCooldown * 100}%` }}
                        />
                      )}
                    </div>
                    <div className="w-9 h-1 bg-[#2a211b] mt-1 rounded-sm overflow-hidden">
                      <div className="h-full bg-[#10b981]" style={{ width: `${allyHpPct}%` }} />
                    </div>
                    <span className="text-[10px] font-mono text-[#d9a441] mt-0.5">
                      {ko ? 'KO' : `[${allyIdx}]`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single-Use Artificial Bell Tactical Slot */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#15110e]/92 border border-[#524336] rounded-lg px-3 py-2 shadow-lg">
            <button
              type="button"
              disabled={!bellReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('bell');
              }}
              title={`${equippedBellDef.name} — ${equippedBellDef.effectSummary}`}
              className={`relative flex items-center gap-2 rounded-md px-2 py-1 border transition-all ${
                bellReady
                  ? 'bg-[#231c16] border-[#d9a441]/80 hover:border-[#fbbf24] hover:bg-[#2d241c]'
                  : 'bg-[#181310] border-[#332920] opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="relative shrink-0">
                <ArtificialBellSprite
                  bellId={hud.equippedBell}
                  cracked={equippedBellCount <= 0}
                  size={32}
                />
                {hud.bellCooldown > 0.01 && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-[#0d0a08]/80 rounded"
                    style={{ height: `${hud.bellCooldown * 100}%` }}
                  />
                )}
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#d9a441]">
                  <Bell className="w-3 h-3" />
                  <span>Bell [R]</span>
                </div>
                <div
                  className="text-xs font-display font-bold truncate max-w-[135px]"
                  style={{
                    color: equippedBellCount > 0 ? equippedBellDef.accentColor : '#786c5f',
                  }}
                >
                  {equippedBellDef.name}
                </div>
                <div className="text-[10px] font-mono text-[#c8bba8] tabular-nums">
                  {equippedBellCount > 0
                    ? `×${equippedBellCount} · Shatters`
                    : totalBellsCarried > 0
                      ? `0 (${totalBellsCarried} other)`
                      : 'Empty'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('cycleBell');
              }}
              title="Cycle Carried Artificial Bells (B)"
              className="p-2 text-[#c8bba8] hover:text-[#fbbf24] bg-[#211a14] hover:bg-[#2c231b] border border-[#3d3126] rounded-md transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Top-Right Stage Progress, Live Courtyard Z-Depth Track & Controls */}
        <div className="pointer-events-auto flex items-center gap-3 bg-[#15110e]/92 border border-[#45382c] rounded-lg px-3.5 py-2.5">
          <div className="text-right space-y-1">
            <div className="font-display text-sm font-bold text-[#faf4ea] whitespace-nowrap">
              {stageName}
            </div>
            <div className="flex items-center justify-end gap-2 text-xs font-mono tabular-nums text-[#d6cab8]">
              <span className="text-[#fbbf24]">{hud.stageGold}S</span>
              <span>·</span>
              <span className="text-[#5eead4]">{hud.stageEchoes} Salvage</span>
              <span>·</span>
              <span>{Math.round(hud.stageProgress * 100)}%</span>
            </div>
            {/* Live Background <-> Foreground Courtyard Depth Track */}
            <div
              className="flex items-center justify-end gap-1.5 pt-0.5"
              title="Courtyard Depth (W/S): Rear Balcony Lane (0%) <-> Center Causeway (50%) <-> Front Parapet (100%)"
            >
              <span className="text-[9px] font-mono uppercase tracking-wider text-[#9c8e7b]">
                {hud.playerDepthPct < 34
                  ? 'DEPTH · REAR'
                  : hud.playerDepthPct > 66
                    ? 'DEPTH · FRONT'
                    : 'DEPTH · MID'}
              </span>
              <div className="relative w-24 h-2 bg-[#231c16] border border-[#4a3c2f] rounded-full overflow-hidden">
                {/* Balcony-eligible Z-zone highlight (Rear -> Mid-Back, 0..58%) */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#d9a441]/18 border-r border-[#d9a441]/40"
                  style={{ width: '58%' }}
                />
                {/* Lane divider ticks at 33% & 66% */}
                <div className="absolute inset-y-0 left-1/3 w-px bg-[#4a3c2f]" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-[#4a3c2f]" />
                {/* Live Hero Z-Position Pip */}
                <div
                  className={`absolute top-0 bottom-0 w-2 -ml-1 rounded-full transition-all duration-75 ${
                    hud.inBalconyZone ? 'bg-[#fbbf24]' : 'bg-[#38bdf8]'
                  }`}
                  style={{ left: `${Math.max(6, Math.min(94, hud.playerDepthPct))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pl-2 border-l border-[#3a3027]">
            <button
              type="button"
              onClick={onOpenGear}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                hud.unspentStatPoints > 0
                  ? 'bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659]'
                  : 'bg-[#261f1a] text-[#e5d5bc] border border-[#45382c] hover:border-[#d9a441]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>
                Stats (I)
                {hud.unspentStatPoints > 0 ? ` +${hud.unspentStatPoints}` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2 text-[#d6cab8] hover:text-[#d9a441] rounded hover:bg-[#261f1a] transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="p-2 text-[#d6cab8] hover:text-[#d9a441] rounded hover:bg-[#261f1a] transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Banners, Active Buffs, GO Indicator & Combo Readout */}
      <div className="relative flex-1 flex items-center justify-center">
        {hud.zoneBanner && (
          <div className="absolute top-6 px-6 py-2.5 bg-[#15110e]/92 border border-[#d9a441]/70 rounded-md shadow-xl">
            <div className="font-display text-base sm:text-lg font-bold text-[#fef3c7] tracking-wide">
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
          <div className="absolute right-6 top-1/3 flex items-center gap-2 px-4 py-2 bg-[#16120e]/90 border border-[#d9a441] rounded-md animate-pulse">
            <span className="font-display text-base font-bold text-[#fbbf24]">ADVANCE</span>
            <ArrowRight className="w-5 h-5 text-[#fbbf24]" />
          </div>
        )}

        {hud.comboCount >= 2 && (
          <div className="absolute right-6 top-6 text-right space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-bold text-[#fbbf24] tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {hud.comboCount} <span className="text-base text-[#fef3c7]">HITS</span>
            </div>
            {hud.linkChain >= 1 && (
              <div className="text-xs font-mono font-semibold text-[#6ee7b7] tabular-nums">
                LINK ARTS ×{hud.linkChain}
              </div>
            )}
            <div className="w-28 h-1.5 ml-auto bg-[#221b16] rounded-sm overflow-hidden">
              <div className="h-full bg-[#fbbf24]" style={{ width: `${hud.comboTimer * 100}%` }} />
            </div>
          </div>
        )}

        {hud.recentToast && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#15110e]/92 border border-[#574738] rounded-md text-xs font-medium text-[#fef3c7] whitespace-nowrap">
            {hud.recentToast}
          </div>
        )}
      </div>

      {/* Bottom Area: Boss Bar, Interact Prompt & Full Ability Action Bar */}
      <div className="space-y-2.5">
        {hud.interactPrompt && (
          <div className="text-center text-xs font-medium text-[#fef3c7] drop-shadow">
            {hud.interactPrompt}
          </div>
        )}

        {hud.boss && (
          <div className="max-w-xl mx-auto bg-[#15110e]/92 border border-[#7f1d1d] rounded-lg px-4 py-2.5 shadow-xl">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <div>
                <span className="font-display text-sm font-bold text-[#faf4ea]">
                  {hud.boss.name}
                </span>
                <span className="text-[#c8bba8] ml-2">· {hud.boss.title}</span>
                {hud.boss.phase >= 2 && (
                  <span className="text-[#fb923c] ml-2 font-semibold">· Phase II</span>
                )}
              </div>
              <span className="font-mono text-[#fca5a5] tabular-nums">
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            <div className="h-3 w-full bg-[#2a1715] rounded-sm overflow-hidden border border-[#140a09]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%`,
                  backgroundColor: hud.boss.phase >= 2 ? '#f97316' : '#dc2626',
                }}
              />
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 bg-[#14100d]/92 border border-[#3a3027] rounded-md px-3 py-1.5 text-xs">
          <div className="hidden xl:flex items-center gap-2 text-[#b8aa97] font-mono text-[11px]">
            <span className="text-[#faf4ea]">WASD 2.5D Move</span>
            <span>·</span>
            <span>Space×2 Double-Jump</span>
            <span>·</span>
            <span>Shift 8-Way Dash</span>
            <span>·</span>
            <span className="text-[#c084fc]">U Custom AOE</span>
            <span>·</span>
            <span className="text-[#fde047]">V Ultimate</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('attack');
              }}
              className="px-2.5 py-1.5 bg-[#261f1a] hover:bg-[#352b23] border border-[#4a3d31] rounded text-[#f5efe6] font-medium whitespace-nowrap"
            >
              {activeHero === 'sareth' ? 'Shoot (J)' : 'Attack (J)'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('skill');
              }}
              className="px-2.5 py-1.5 bg-[#261f1a] hover:bg-[#352b23] border border-[#4a3d31] rounded text-[#38bdf8] font-medium whitespace-nowrap"
            >
              {activeProfile.skillName.split(' ')[0]} (K)
            </button>
            <button
              type="button"
              disabled={!aoeReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('aoe');
              }}
              title={`${activeProfile.aoeName} (24 MP) — ${activeProfile.aoeDesc}`}
              className={`flex items-center gap-1 px-2.5 py-1.5 border rounded font-medium whitespace-nowrap transition-colors ${
                aoeReady
                  ? 'bg-[#281b2e] hover:bg-[#382540] border-[#9333ea] text-[#e9d5ff]'
                  : 'bg-[#1a151c] border-[#332938] text-[#7c6f82] cursor-not-allowed'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{activeProfile.aoeName.split(' ')[0]} AOE (U)</span>
            </button>
            <button
              type="button"
              disabled={!ultReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('ult');
              }}
              title={`${activeProfile.ultName} — ${activeProfile.ultDesc}`}
              className={`flex items-center gap-1 px-2.5 py-1.5 border rounded font-bold whitespace-nowrap transition-all ${
                ultReady
                  ? 'bg-[#452b0d] hover:bg-[#5c3911] border-[#fde047] text-[#fef08a] shadow-[0_0_12px_rgba(251,191,36,0.45)] animate-pulse'
                  : 'bg-[#1c1713] border-[#332920] text-[#8a7c6c] cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{ultReady ? `ULT: ${activeProfile.ultName.split(' ')[0]} (V)!` : `ULT ${hud.ultCharge}% (V)`}</span>
            </button>
            <button
              type="button"
              disabled={!bellReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('bell');
              }}
              className={`px-2.5 py-1.5 border rounded font-medium whitespace-nowrap ${
                bellReady
                  ? 'bg-[#2a2115] hover:bg-[#3b2e1d] border-[#b45309] text-[#fde047]'
                  : 'bg-[#1c1713] border-[#332920] text-[#786c5f] cursor-not-allowed'
              }`}
            >
              Bell (R) ×{equippedBellCount}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('dash');
              }}
              className="px-2.5 py-1.5 bg-[#261f1a] hover:bg-[#352b23] border border-[#4a3d31] rounded text-[#e5d5bc] font-medium whitespace-nowrap"
            >
              Dash (Shift)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('link');
              }}
              className="px-2.5 py-1.5 bg-[#2d2317] hover:bg-[#3e2f1e] border border-[#856327] rounded text-[#fbbf24] font-medium whitespace-nowrap"
            >
              Link (Q)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAction('heal');
              }}
              className="px-2.5 py-1.5 bg-[#1b2922] hover:bg-[#23372d] border border-[#2f5e48] rounded text-[#6ee7b7] font-medium whitespace-nowrap"
            >
              Heal (E)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
