import { ARTIFICIAL_BELLS, HERO_ORDER, HERO_PROFILES, MATERIAL_META, RARITY_COLORS } from '../game/data';
import type { ArtificialBellId, MaterialId, StageRunSummary } from '../game/types';
import { HeroPixelSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';
import { BrasswrightButton, BrasswrightPanel } from './brasswright/BrasswrightPrimitives';
import { ResonanceBellGlyph } from './brasswright/BrasswrightIcons';
import { TouchControlsSetting } from './TouchControlsSetting';
import { TelemetrySetting } from './TelemetrySetting';
import { PerformanceProfileSetting } from './PerformanceProfileSetting';
import { FullscreenButton } from './FullscreenButton';

interface PauseModalProps {
  stageName: string;
  onResume: () => void;
  onOpenGear: () => void;
  onOpenControls: () => void;
  onRestart: () => void;
  onRetreatToTown: () => void;
}

export function PauseModal({
  stageName,
  onResume,
  onOpenGear,
  onOpenControls,
  onRestart,
  onRetreatToTown,
}: PauseModalProps) {
  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0a08]/82 backdrop-blur-sm p-4"
    >
      <BrasswrightPanel className="w-full max-w-md max-h-[92dvh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#c4a15e]">
              <ResonanceBellGlyph size={12} className="text-[#c4a15e]" />
              Ruin Raid Paused
            </div>
            <h2 className="font-display text-2xl font-bold text-[#ebe3d0] mt-1">{stageName}</h2>
          </div>
        </div>

        <div className="border-y border-[#342a21] py-4 space-y-1.5 text-xs text-[#c4b7a5] font-mono">
          <div className="flex justify-between">
            <span>2.5D Courtyard Move &amp; Double Jump</span>
            <span className="text-[#faf4ea]">WASD / Arrows · Space×2</span>
          </div>
          <div className="flex justify-between">
            <span>Aim Ranged / AOE (Sareth &amp; Vespera)</span>
            <span className="text-[#4ade80]">3D Mouse Cursor</span>
          </div>
          <div className="flex justify-between">
            <span>Light / Heavy Branches (J→M / J→J→M / J→J→J→M)</span>
            <span className="text-[#fbbf24]">Click / J · M / G / Shift+Click</span>
          </div>
          <div className="flex justify-between">
            <span>Dash-Attack / 3-Hit Air Juggle &amp; Plunge</span>
            <span className="text-[#faf4ea]">Shift→J/M · Air J×3 / S+J</span>
          </div>
          <div className="flex justify-between">
            <span>Bell-Step Perfect Dodge → Counter-Riposte</span>
            <span className="text-[#7dd3fc]">Timed Shift → J or M</span>
          </div>
          <div className="flex justify-between">
            <span>Signature Skill / Custom AOE / Ultimate</span>
            <span className="text-[#fde047]">Right-Click/K · U · V</span>
          </div>
          <div className="flex justify-between">
            <span>Ring &amp; Shatter Artificial Bell / Cycle</span>
            <span className="text-[#38bdf8]">R (Single-Use) · B</span>
          </div>
          <div className="flex justify-between">
            <span>Link-Arts Swap (Alina/Sareth/Garren/Vespera)</span>
            <span className="text-[#faf4ea]">Q or 1 / 2 / 3 / 4</span>
          </div>
          <div className="flex justify-between">
            <span>Attributes &amp; Loot Satchel</span>
            <span className="text-[#faf4ea]">I or Tab</span>
          </div>
          <div className="flex justify-between">
            <span>Heal / Open Chests &amp; Campfire</span>
            <span className="text-[#faf4ea]">E · F</span>
          </div>
        </div>

        <TouchControlsSetting />
        <PerformanceProfileSetting />
        <TelemetrySetting />
        <FullscreenButton variant="row" />

        <div className="flex flex-col gap-2">
          <BrasswrightButton
            variant="brass"
            data-gamepad-autofocus="true"
            data-gamepad-back="true"
            data-gamepad-start="true"
            onClick={onResume}
            className="w-full py-2.5 px-4 text-xs"
          >
            Resume Raid
          </BrasswrightButton>
          <BrasswrightButton
            variant="teal"
            onClick={onOpenGear}
            className="w-full py-2.5 px-4 text-xs"
          >
            Allocate Stats &amp; Equip Loot (I)
          </BrasswrightButton>
          <button
            type="button"
            onClick={onOpenControls}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#1d2224] text-[#93c5fd] border border-[#3a4d5c] hover:border-[#60a5fa] rounded-md transition-colors"
          >
            Controls, Gamepad &amp; Saves
          </button>
          <BrasswrightButton
            variant="slate"
            onClick={onRestart}
            className="w-full py-2.5 px-4 text-xs"
          >
            Restart Ruin
          </BrasswrightButton>
          <BrasswrightButton
            variant="slate"
            onClick={onRetreatToTown}
            className="w-full py-2.5 px-4 text-xs border-transparent bg-transparent"
          >
            Return to Salvage Camp
          </BrasswrightButton>
        </div>
      </BrasswrightPanel>
    </div>
  );
}

interface StageResultModalProps {
  summary: StageRunSummary;
  onReturnToTown: () => void;
  onReplay: () => void;
}

export function StageResultModal({
  summary,
  onReturnToTown,
  onReplay,
}: StageResultModalProps) {
  const matEntries = (Object.keys(summary.materialsFound) as MaterialId[]).filter(
    (k) => (summary.materialsFound[k] || 0) > 0
  );

  const minutes = Math.floor(summary.clearTimeSec / 60);
  const seconds = summary.clearTimeSec % 60;
  const formattedTime = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0907]/85 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#14171c] border border-[#7c6334] rounded-lg p-6 sm:p-8 space-y-6 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[#3a3327] pb-5">
          <div>
            <div
              className={`text-xs font-medium ${
                summary.victory ? 'text-[#6ee7b7]' : 'text-[#f87171]'
              }`}
            >
              {summary.victory ? 'Ruin Looted · Haul Secured' : 'Crew Driven Back'}
            </div>
            <h2 className="font-display text-3xl font-bold text-[#faf4ea] mt-1">
              {summary.stageName}
            </h2>
            {summary.levelsGained > 0 && (
              <div className="text-sm font-semibold text-[#fbbf24] mt-1">
                Level Up! +{summary.levelsGained} Level · +{summary.levelsGained * 3} Attribute
                Points · +{summary.levelsGained} Skill Point{summary.levelsGained > 1 ? 's' : ''}
              </div>
            )}
            {summary.relicRecovered && (
              <div className="text-xs text-[#6ee7b7] mt-1">
                Ruin Relic Recovered — New Salvage Ledger Entry Unlocked!
              </div>
            )}
            {summary.bellFound && (
              <div className="text-xs text-[#38bdf8] mt-1">
                Salvaged Intact Artificial Bell: +1 {ARTIFICIAL_BELLS[summary.bellFound].name}!
              </div>
            )}
            {summary.newlyRecruitedHero && (
              <div className="mt-2.5 flex items-center gap-2.5 p-2.5 rounded-lg bg-[#1d170f] border border-[#d9a441]/80">
                <HeroPortrait
                  heroId={summary.newlyRecruitedHero}
                  className="w-10 h-10 rounded border border-[#fbbf24] shrink-0"
                />
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#fbbf24]">
                    New Companion Joined Your Crew!
                  </div>
                  <div className="text-xs sm:text-sm font-display font-bold text-[#faf4ea]">
                    {HERO_PROFILES[summary.newlyRecruitedHero].name} ·{' '}
                    <span className="font-sans font-normal text-[#d6cab8]">
                      {HERO_PROFILES[summary.newlyRecruitedHero].role} — Ready for Link-Arts Swap!
                    </span>
                  </div>
                </div>
              </div>
            )}
            {((summary.secretsFound ?? 0) > 0 || (summary.loreFound ?? 0) > 0) && (
              <div className="text-xs text-[#5eead4] mt-1 font-mono">
                {summary.totalSecrets
                  ? `Secret Chambers: ${summary.secretsFound ?? 0}/${summary.totalSecrets}`
                  : ''}
                {summary.totalSecrets && (summary.loreFound ?? 0) > 0 ? ' · ' : ''}
                {(summary.loreFound ?? 0) > 0
                  ? `New World Lore Recorded: +${summary.loreFound}`
                  : ''}
              </div>
            )}
            {Object.keys(summary.bellsUsed || {}).length > 0 && (
              <div className="text-xs text-[#fb923c] mt-1">
                Artificial Bells Shattered in Battle:{' '}
                {(Object.keys(summary.bellsUsed) as ArtificialBellId[])
                  .map((id) => `${ARTIFICIAL_BELLS[id].name} ×${summary.bellsUsed[id]}`)
                  .join(', ')}
              </div>
            )}
          </div>

          {summary.victory && (
            <div className="text-right">
              <div className="text-xs text-[#a89b88]">Raid Rank</div>
              <div className="font-display text-5xl font-bold text-[#fbbf24] leading-none mt-1">
                {summary.rank}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
          <div className="bg-[#111418] border border-[#3a3327] rounded-md p-3">
            <div className="text-[#9c8e7c]">Clear Time</div>
            <div className="text-base text-[#faf4ea] font-semibold mt-1">{formattedTime}</div>
          </div>
          <div className="bg-[#111418] border border-[#3a3327] rounded-md p-3">
            <div className="text-[#9c8e7c]">Max Combo</div>
            <div className="text-base text-[#fbbf24] font-semibold mt-1">{summary.maxCombo}</div>
          </div>
          <div className="bg-[#111418] border border-[#3a3327] rounded-md p-3">
            <div className="text-[#9c8e7c]">XP / Salvage</div>
            <div className="text-base text-[#5eead4] font-semibold mt-1">
              +{summary.xpEarned} / {summary.echoesAbsorbed}
            </div>
          </div>
          <div className="bg-[#111418] border border-[#3a3327] rounded-md p-3">
            <div className="text-[#9c8e7c]">Silver / Chests</div>
            <div className="text-base text-[#6ee7b7] font-semibold mt-1">
              +{summary.goldEarned}S · {summary.chestsOpened}/{summary.totalChests}
            </div>
          </div>
        </div>

        {matEntries.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#c8bba8]">Materials Salvaged</div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums">
              {matEntries.map((m) => (
                <span key={m} style={{ color: MATERIAL_META[m].color }}>
                  +{summary.materialsFound[m]} {MATERIAL_META[m].name}
                </span>
              ))}
            </div>
          </div>
        )}

        {summary.lootDrops.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#c8bba8]">
              Loot Drops Collected ({summary.lootDrops.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-48 overflow-y-auto pr-1">
              {summary.lootDrops.map((item) => {
                const st = RARITY_COLORS[item.rarity];
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-md border text-xs space-y-1"
                    style={{ backgroundColor: st.bg, borderColor: st.border }}
                  >
                    <div className="font-semibold" style={{ color: st.text }}>
                      {item.name} · {item.rarity}
                    </div>
                    <div className="font-mono tabular-nums text-[#e5d5bc] flex flex-wrap gap-2">
                      {item.stats.strength ? <span>+{item.stats.strength} STR</span> : null}
                      {item.stats.agility ? <span>+{item.stats.agility} AGI</span> : null}
                      {item.stats.vitality ? <span>+{item.stats.vitality} VIT</span> : null}
                      {item.stats.resonance ? <span>+{item.stats.resonance} RES</span> : null}
                      {item.stats.atk ? <span>+{item.stats.atk} ATK</span> : null}
                      {item.stats.maxHp ? <span>+{item.stats.maxHp} HP</span> : null}
                      {item.stats.critChance ? <span>+{item.stats.critChance}% Crit</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#342a21]">
          <button
            type="button"
            onClick={onReplay}
            className="px-5 py-2.5 text-sm font-medium bg-[#1a1e24] text-[#ebe3d0] border border-[#3a3327] hover:border-[#a8874a] rounded-md transition-colors whitespace-nowrap"
          >
            {summary.victory ? 'Raid Again' : 'Retry Ruin'}
          </button>
          <button
            type="button"
            data-gamepad-autofocus="true"
            onClick={onReturnToTown}
            className="px-6 py-2.5 text-sm font-semibold bg-[#a8874a] text-[#111418] hover:bg-[#c4a15e] rounded-md transition-colors whitespace-nowrap"
          >
            Return to Salvage Camp
          </button>
        </div>
      </div>
    </div>
  );
}

function tacticsBellPrologueUrl(): string | null {
  const configured = import.meta.env.VITE_TACTICS_BELL_URL?.trim();
  const destination = configured || (import.meta.env.DEV ? 'http://localhost:8003/' : '');
  if (!destination) return null;
  try {
    const url = new URL(destination);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.searchParams.set('from', 'ruin-runners');
    return url.toString();
  } catch {
    return null;
  }
}

interface PrologueFinaleModalProps {
  summary: StageRunSummary;
  onReturnToTown: () => void;
  onReplay: () => void;
}

export function PrologueFinaleModal({
  summary,
  onReturnToTown,
  onReplay,
}: PrologueFinaleModalProps) {
  const continuation = tacticsBellPrologueUrl();
  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#08090d]/92 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#14171c] border border-[#7c6334] rounded-lg p-6 sm:p-8 space-y-6 shadow-2xl my-auto">
        <div className="space-y-2 border-b border-[#2b2e3a] pb-5">
          <div className="text-xs font-mono tracking-wider text-[#d9a441]">
            PROLOGUE&apos;S PROLOGUE COMPLETE · ALDERBROOK RIDGE
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#faf4ea]">
            At the Threshold of the Cave
          </h2>
          <p className="text-sm text-[#cbd5e1] leading-relaxed pt-1">
            Cold rain lashes the pines above Alderbrook as the Hollow Ridge-Stalker collapses into
            the mud. Bram, Kess, and Dorn are waiting at the mouth of the hillside ruin. Alina
            joins them under the broken stone arch, where an impossible hum answers the thunder.
          </p>
          <p className="text-sm italic text-[#e5d5bc] leading-relaxed">
            &ldquo;One more ruin before we head back to Bellmarch,&rdquo; Alina murmurs, tightening
            the strap on her cloak and gripping her flint-striker. She takes a breath at the dark
            entrance — unaware of the Stillbell waiting inside the stone niche.
          </p>
        </div>

        <h3 className="font-display text-sm text-[#e5d5bc]">Bonus characters unlocked for Ruin Runners</h3>
        <div className="grid grid-cols-3 gap-3">
          {HERO_ORDER.slice(1).map((id) => (
            <div
              key={id}
              className="bg-[#0d0e13] border border-[#2d303d] rounded-md p-2.5 flex flex-col items-center gap-2"
            >
              <HeroPixelSprite heroId={id} scale={2} />
              <div className="flex items-center gap-2">
                <HeroPortrait heroId={id} className="w-6 h-6 rounded border border-[#5c4a38]" />
                <span className="text-xs font-display font-semibold text-[#faf4ea] capitalize">
                  {id === 'garren' ? 'Garren' : id}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Final Haul Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
          <div className="bg-[#0e1016] border border-[#2b2e3a] rounded-md p-3">
            <div className="text-[#94a3b8]">Final Rank</div>
            <div className="text-lg text-[#fbbf24] font-bold mt-0.5">{summary.rank}</div>
          </div>
          <div className="bg-[#0e1016] border border-[#2b2e3a] rounded-md p-3">
            <div className="text-[#94a3b8]">Max Combo</div>
            <div className="text-lg text-[#faf4ea] font-semibold mt-0.5">{summary.maxCombo}</div>
          </div>
          <div className="bg-[#0e1016] border border-[#2b2e3a] rounded-md p-3">
            <div className="text-[#94a3b8]">XP Gained</div>
            <div className="text-lg text-[#5eead4] font-semibold mt-0.5">+{summary.xpEarned}</div>
          </div>
          <div className="bg-[#0e1016] border border-[#2b2e3a] rounded-md p-3">
            <div className="text-[#94a3b8]">Silver / Loot</div>
            <div className="text-lg text-[#6ee7b7] font-semibold mt-0.5">
              +{summary.goldEarned}S · {summary.lootDrops.length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2b2e3a]">
          <span className="text-xs text-[#94a3b8]">
            To be continued in Tactics Bell: The Niche in the Rain
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {continuation && (
              <a
                href={continuation}
                rel="noopener noreferrer"
                className="px-4 py-2.5 text-sm font-semibold bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659] rounded-md transition-colors whitespace-nowrap"
              >
                Continue to Tactics Bell
              </a>
            )}
            <button
              type="button"
              onClick={onReplay}
              className="px-4 py-2.5 text-sm font-medium bg-[#1f212b] text-[#f5efe6] border border-[#3e4254] hover:border-[#d9a441] rounded-md transition-colors whitespace-nowrap"
            >
              Replay Final Ridge
            </button>
            <button
              type="button"
              data-gamepad-autofocus="true"
              onClick={onReturnToTown}
              className={
                continuation
                  ? 'px-5 py-2.5 text-sm font-medium bg-[#1f212b] text-[#f5efe6] border border-[#3e4254] hover:border-[#d9a441] rounded-md transition-colors whitespace-nowrap'
                  : 'px-6 py-2.5 text-sm font-semibold bg-[#d9a441] text-[#140f0b] hover:bg-[#e5b659] rounded-md transition-colors whitespace-nowrap'
              }
            >
              Return to Camp (Keep Looting)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
