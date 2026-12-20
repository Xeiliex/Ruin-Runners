import { useEffect } from 'react';
import { BookOpen } from 'lucide-react';
import type { WorldLoreTablet } from '../game/lore';
import { BrasswrightBadge, BrasswrightButton, BrasswrightPanel } from './brasswright/BrasswrightPrimitives';
import { ResonanceBellGlyph } from './brasswright/BrasswrightIcons';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090a0d]/85 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <BrasswrightPanel className="w-full max-w-xl p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[#3a3327] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#c4a15e]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{tablet.category}</span>
              <span className="text-[#5e5548]">·</span>
              <span className="text-[#9b9382]">
                Chronicle {totalDiscovered}/{totalTablets}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#ebe3d0]">
              {tablet.title}
            </h2>
            <div className="text-xs font-mono text-[#9b9382] italic">{tablet.inscriptionTag}</div>
          </div>
          {isFirstTime && (
            <BrasswrightBadge tone="armed">
              <ResonanceBellGlyph size={11} className="mr-1 text-[#6caab8]" />
              New Chronicle
            </BrasswrightBadge>
          )}
        </div>

        <p className="text-sm sm:text-base text-[#dcd3be] leading-relaxed font-serif">
          {tablet.body}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#3a3327]">
          <div className="text-xs font-mono text-[#8ec2cc]">
            {isFirstTime
              ? `Recorded · +${tablet.xpReward} XP · +${tablet.echoReward} Salvage Echoes`
              : 'Already recorded in Salvage Chronicle'}
          </div>
          <BrasswrightButton
            variant="brass"
            data-gamepad-autofocus="true"
            data-gamepad-back="true"
            onClick={onClose}
            className="px-5 py-2 text-xs"
          >
            Continue Raid (A / F / Esc)
          </BrasswrightButton>
        </div>
      </BrasswrightPanel>
    </div>
  );
}
