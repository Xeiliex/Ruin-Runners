import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { CampNpcKind } from '../game/types';
import { NpcPortrait } from './NpcPortrait';

export interface ShopPurseItem {
  label: string;
  value: string | number;
  color?: string;
}

interface CampShopLayoutProps {
  npcKind: CampNpcKind;
  npcName: string;
  npcRole: string;
  shopTitle: string;
  shopSubtitle?: string;
  accentColor?: string;
  dialogue: string;
  purse?: ShopPurseItem[];
  headerTabs?: ReactNode;
  feedback?: string | null;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function CampShopLayout({
  npcKind,
  npcName,
  npcRole,
  shopTitle,
  shopSubtitle,
  accentColor = '#d9a441',
  dialogue,
  purse = [],
  headerTabs,
  feedback,
  onClose,
  children,
  footer,
}: CampShopLayoutProps) {
  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden bg-[#14100d]">
      {/* Left Shopkeeper Booth: Close-Up Painted Portrait, Nameplate & Reactive Dialogue */}
      <aside className="w-full lg:w-[295px] xl:w-[315px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#3b3026] bg-gradient-to-b from-[#17120e] to-[#110d0a] p-4 flex flex-col gap-3.5">
        <div className="flex lg:flex-col items-center lg:items-stretch gap-3.5">
          <NpcPortrait
            kind={npcKind}
            accentColor={accentColor}
            className="w-24 h-24 sm:w-28 sm:h-28 lg:w-full lg:h-auto lg:aspect-square rounded-lg"
          />

          <div className="min-w-0 flex-1 lg:flex-none space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#faf4ea] leading-tight">
                {npcName}
              </h2>
              <span
                className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border bg-[#1c1611]"
                style={{ color: accentColor, borderColor: `${accentColor}55` }}
              >
                {npcRole}
              </span>
            </div>

            {/* Reactive JRPG Shopkeeper Speech Box */}
            <div className="relative mt-2 rounded-lg bg-[#1c1611] border border-[#4a3b2c] px-3.5 py-2.5 shadow-inner">
              <span
                aria-hidden="true"
                className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <p className="text-xs sm:text-[13px] text-[#ebe0cf] leading-relaxed pl-2 italic">
                &ldquo;{dialogue}&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Purse & Stock Summary */}
        {purse.length > 0 && (
          <div className="mt-auto border-t border-[#2f261e] pt-3 grid grid-cols-2 gap-1.5">
            {purse.map((item) => (
              <div
                key={item.label}
                className="bg-[#18130f] border border-[#32281f] rounded px-2.5 py-1.5 flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums"
              >
                <span className="text-[#9e9180] truncate">{item.label}</span>
                <strong style={{ color: item.color ?? '#fbbf24' }}>{item.value}</strong>
              </div>
            ))}
          </div>
        )}
      </aside>

      {/* Right Counter Ledger & Transaction Footer */}
      <section className="flex-1 min-h-0 flex flex-col bg-[#16120e]">
        <header className="border-b border-[#342a21] bg-[#191410] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#faf4ea] truncate">
              {shopTitle}
            </h1>
            {shopSubtitle && (
              <p className="text-xs text-[#b8aa97] truncate mt-0.5">{shopSubtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerTabs}
            <button
              type="button"
              data-gamepad-back="true"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#292019] hover:bg-[#382b21] text-[#fef3c7] border border-[#6e573b] rounded-md transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Leave (Esc / B)</span>
            </button>
          </div>
        </header>

        {feedback && (
          <div className="mx-4 sm:mx-5 mt-3 px-3.5 py-2 bg-[#241c14] border border-[#d9a441]/60 rounded-md text-xs text-[#fef3c7] shrink-0">
            {feedback}
          </div>
        )}

        <div
          data-gamepad-main="true"
          className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4"
        >
          {children}
        </div>

        {footer && (
          <div className="border-t border-[#342a21] bg-[#130f0c] px-4 sm:px-5 py-3 shrink-0">
            {footer}
          </div>
        )}
      </section>
    </div>
  );
}
