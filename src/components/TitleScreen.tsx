import { useState } from 'react';
import { RotateCcw, Settings2, Volume2, VolumeX } from 'lucide-react';
import { HERO_ORDER, HERO_PROFILES } from '../game/data';
import type { SaveData } from '../game/types';
import { HeroPixelSprite } from './HeroPixelSprite';
import { HeroPortrait } from './HeroPortrait';

interface TitleScreenProps {
  existingSave: SaveData | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenControls: (tab?: 'controls' | 'saves') => void;
  onStartOrContinue: () => void;
  onQuickPlayStage1: () => void;
  onResetSave: () => void;
}

export function TitleScreen({
  existingSave,
  muted,
  onToggleMute,
  onOpenControls,
  onStartOrContinue,
  onQuickPlayStage1,
  onResetSave,
}: TitleScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="relative h-dvh w-screen overflow-y-auto bg-[#100d0b] text-[#f5efe6] flex flex-col justify-between">
      {/* 16-bit twilight ruin sky gradient & subtle pixel scan grid */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#2b202f_0%,_#151112_48%,_#0d0a08_100%)]" />
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {/* Top minimal bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-3.5 sm:px-8 sm:py-4 max-w-7xl w-full mx-auto">
        <span className="font-display text-lg tracking-wide text-[#e5d5bc] whitespace-nowrap shrink-0">
          Tactics Bell · Prologue&apos;s Prologue
        </span>
        <div className="flex items-center gap-6">
          {existingSave && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#c8bba8] font-mono tabular-nums">
              <span>Lv. {existingSave.level}</span>
              <span aria-hidden="true">·</span>
              <span>{existingSave.gold} Silver</span>
              <span aria-hidden="true">·</span>
              <span>{existingSave.relicsFound.length}/6 Relics</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => onOpenControls('saves')}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#e5d5bc] bg-[#1e1814]/85 border border-[#45392e] rounded-md hover:border-[#d9a441] transition-colors whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-4 h-4 text-[#d9a441]" />
            <span>Controls &amp; Saves</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#e5d5bc] bg-[#1e1814]/85 border border-[#45392e] rounded-md hover:border-[#d9a441] transition-colors whitespace-nowrap shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? 'Audio Off' : 'Audio On'}</span>
          </button>
        </div>
      </header>

      {/* Center Hero Layout */}
      <main className="relative z-10 max-w-7xl w-full mx-auto px-5 py-3 sm:px-8 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs tracking-wider text-[#d9a441] font-medium">
            <span>HD-2D / 2.5D Action RPG</span>
            <span aria-hidden="true">·</span>
            <span>6 Ruins + 3 Frontier Skirmishes</span>
            <span aria-hidden="true">·</span>
            <span>Single-Use Artificial Bells</span>
          </div>

          <h1
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#faf4ea] leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Ruin-Runners of Aressia
          </h1>

          <p className="text-[#d6cab8] text-base leading-relaxed max-w-xl">
            Before the rainy night Alina ever stepped into the hillside cave and touched the
            Stillbell, she and her crew — Sareth, Ser Garren, and Vespera — worked Aressia&apos;s
            forgotten border ruins. Expand your frontier Outpost with Charter Stamps, cast volatile
            Artificial Bells that shatter on a single toll, chain 4-hero Link Arts, and fight your
            way to Alderbrook Ridge.
          </p>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onStartOrContinue}
              className="px-7 py-3.5 text-sm font-semibold text-[#140f0b] bg-[#d9a441] hover:bg-[#e5b659] rounded-md transition-colors shadow-lg whitespace-nowrap shrink-0"
            >
              {existingSave ? 'Enter Salvage Camp' : 'Start Ruin Run'}
            </button>

            <button
              type="button"
              onClick={onQuickPlayStage1}
              className="px-6 py-3.5 text-sm font-medium text-[#f5efe6] bg-[#211b17]/90 hover:bg-[#2c241e] border border-[#4a3d31] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Raid Ruin I: Mossbound Tollhouse
            </button>

            {existingSave && !confirmReset && (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 px-4 py-3 text-xs font-medium text-[#b5a693] hover:text-[#f87171] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Save</span>
              </button>
            )}

            {existingSave && confirmReset && (
              <div className="flex items-center gap-2 bg-[#231815] border border-[#7f1d1d] px-3 py-2 rounded-md">
                <span className="text-xs text-[#fca5a5]">Erase progress?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold bg-[#dc2626] text-white rounded hover:bg-[#ef4444]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 text-xs text-[#d6cab8] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Controls Summary Strip */}
          <div className="pt-5 border-t border-[#3b3128]/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="font-mono text-[#d9a441] font-medium">WASD · Space×2</div>
              <div className="text-[#bfb29f] mt-0.5">2.5D Move &amp; Double Jump</div>
            </div>
            <div>
              <div className="font-mono text-[#d9a441] font-medium">Click/J · K · Shift</div>
              <div className="text-[#bfb29f] mt-0.5">Combo · Skill · 8-Way Dash</div>
            </div>
            <div>
              <div className="font-mono text-[#d9a441] font-medium">U · V (100%)</div>
              <div className="text-[#bfb29f] mt-0.5">Custom AOE &amp; Ultimate</div>
            </div>
            <div>
              <div className="font-mono text-[#d9a441] font-medium">R · B · Q / 1–4</div>
              <div className="text-[#bfb29f] mt-0.5">Shatter Bell &amp; Link Arts</div>
            </div>
          </div>
        </div>

        {/* Right 4-Hero Roster: Portrait + Live 16-Bit Pixel Sprite Side by Side */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {HERO_ORDER.map((id) => {
            const hero = HERO_PROFILES[id];
            return (
              <div
                key={id}
                className="bg-[#1b1612]/95 border border-[#3d332a] rounded-lg p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <HeroPortrait
                      heroId={id}
                      className="w-14 h-14 rounded-md border border-[#5c4a38]"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-[#f5efe6] truncate">
                        {hero.name}
                      </div>
                      <div className="text-[11px] text-[#d9a441] truncate">{hero.role}</div>
                      <div className="text-[11px] text-[#c084fc] truncate">
                        AOE: {hero.aoeName} · ULT: {hero.ultName}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 bg-[#120e0b] border border-[#342a21] rounded-md px-1 py-0.5 flex items-center justify-center">
                    <HeroPixelSprite heroId={id} auraColor={hero.accentColor} scale={2} />
                  </div>
                </div>
                <p className="text-xs text-[#b8aa97] leading-relaxed line-clamp-2">
                  {hero.skillDesc}
                </p>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="relative z-10 px-5 py-2.5 sm:px-8 sm:py-3 max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#9c8e7c]">
        <span>Set in Aressia · Ends Outside the Hillside Cave Before the Stillbell</span>
        <span>HD-2D Pixel Sprites &amp; 2.5D Lighting · Live XP Leveling · Loot &amp; Gear Progression</span>
      </footer>
    </div>
  );
}
