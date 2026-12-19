import { useEffect } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import type { WorldLoreTablet } from '../game/lore';

interface LoreTabletModalProps {
  tablet: WorldLoreTablet;
  isFirstTime: boolean;
  totalDiscovered: number;
  totalTablets: number;
  onClose: () => void;
}

export function LoreTabletModal({
  tablet,
  isFirstTime,
  totalDiscovered,
  totalTablets,
  onClose,
}: LoreTabletModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      aria-label={tablet.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080706]/84 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-gradient-to-b from-[#1a1510] to-[#120e0b] border-2 border-[#7c5e34] rounded-xl p-6 sm:p-7 space-y-5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#3a2f24] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#d9a441]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{tablet.category}</span>
              <span className="text-[#5e4d3a]">·</span>
              <span className="text-[#9e9180]">
                Chronicle {totalDiscovered}/{totalTablets}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#faf4ea]">
              {tablet.title}
            </h2>
            <div className="text-xs font-mono text-[#a89b88] italic">{tablet.inscriptionTag}</div>
          </div>
          {isFirstTime && (
            <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#241c11] border border-[#d9a441]/70 text-[11px] font-mono font-semibold text-[#fbbf24]">
              <Sparkles className="w-3 h-3" />
              New Lore
            </span>
          )}
        </div>

        <p className="text-sm sm:text-base text-[#eee3d1] leading-relaxed font-serif">
          {tablet.body}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#342a21]">
          <div className="text-xs font-mono text-[#5eead4]">
            {isFirstTime
              ? `Recorded in Chronicle · +${tablet.xpReward} XP · +${tablet.echoReward} Salvage Echoes`
              : 'Already recorded in Salvage Chronicle'}
          </div>
          <button
            type="button"
            data-gamepad-autofocus="true"
            data-gamepad-back="true"
            onClick={onClose}
            className="px-5 py-2 text-xs sm:text-sm font-semibold bg-[#d9a441] hover:bg-[#e5b659] text-[#140f0b] rounded-md transition-colors"
          >
            Continue Raid (A / F / Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
