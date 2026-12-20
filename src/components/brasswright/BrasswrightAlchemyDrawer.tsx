import { useEffect, useState } from 'react';
import {
  MAX_PREPARATION_STACK,
  MAX_REAGENT_STACK,
  PREPARATION_RECIPES,
  type PreparationId,
  type ReagentId,
} from '../../game/AlchemyEconomy';
import {
  PreparationGlyph,
  ReagentGlyph,
  ResonanceBellGlyph,
} from './BrasswrightIcons';

const REAGENT_META: Record<ReagentId, { label: string; tint: string }> = {
  heartwood_resin: { label: 'Heartwood Resin', tint: 'text-[#d8a156]' },
  cinder_ash: { label: 'Cinder Ash', tint: 'text-[#b6bec7]' },
  copper_filings: { label: 'Copper Filings', tint: 'text-[#c9845d]' },
};

const PREP_ORDER: readonly PreparationId[] = [
  'fracturing_charge',
  'conductive_oil',
  'stabilizing_salve',
];

const PREP_DETAIL: Record<
  PreparationId,
  {
    eligible: string;
    strength: string;
    duration: string;
  }
> = {
  fracturing_charge: {
    eligible: 'Timber · Vulnerable Stone',
    strength: '+0.5× structural weakening',
    duration: 'Consumed on strike',
  },
  conductive_oil: {
    eligible: 'Iron Conduit Relay',
    strength: 'Range 260 px → 340 px',
    duration: 'Single conduction hop',
  },
  stabilizing_salve: {
    eligible: 'Iron · Bronze · Vegetation · Crystal',
    strength: 'Extends active state',
    duration: '+4.0 s duration',
  },
};

export interface BrasswrightAlchemyDrawerProps {
  borrowedResonance: number;
  reagents: Record<ReagentId, number>;
  preparations: Record<PreparationId, number>;
  armedPreparation: PreparationId | null;
  onCraft: (recipeId: PreparationId, cancelled?: boolean) => void;
  onArm: (recipeId: PreparationId | null) => void;
  onClose: () => void;
}

/**
 * Project Interface — Brasswright Field Satchel & Preparation Ledger.
 * Aged-brass linework, darkened-iron borders, weathered slate surfaces,
 * warm ivory typography, keyboard/controller focus navigation, and zero
 * dependence on hue alone.
 */
export function BrasswrightAlchemyDrawer({
  borrowedResonance,
  reagents,
  preparations,
  armedPreparation,
  onCraft,
  onArm,
  onClose,
}: BrasswrightAlchemyDrawerProps) {
  const [selected, setSelected] = useState<PreparationId>('fracturing_charge');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return; // Never duplicate actions on held keys
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelected((cur) => {
          const i = PREP_ORDER.indexOf(cur);
          return PREP_ORDER[(i + 1) % PREP_ORDER.length];
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelected((cur) => {
          const i = PREP_ORDER.indexOf(cur);
          return PREP_ORDER[(i - 1 + PREP_ORDER.length) % PREP_ORDER.length];
        });
      }
      // Enter / Space are intentionally handled natively by the focused control
      // (Prepare, Arm/Disarm, Cancel, or Close) — never triggering blind crafting.
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const recipe = PREPARATION_RECIPES[selected];
  const detail = PREP_DETAIL[selected];
  const heldCount = preparations[selected];
  const isArmed = armedPreparation === selected;
  const missingList = (
    Object.entries(recipe.ingredients) as Array<[ReagentId, number]>
  ).filter(([rid, need]) => reagents[rid] < need);
  const isFull = heldCount >= MAX_PREPARATION_STACK;
  const canCraft = !isFull && missingList.length === 0;

  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      aria-label="Brasswright Alchemy Ledger"
      className="pointer-events-auto relative w-[372px] max-w-[94vw] self-end border border-[#7c6334] bg-[#14171c]/96 text-[#ebe3d0] shadow-[0_14px_38px_rgba(0,0,0,0.68)] backdrop-blur-sm"
      style={{
        boxShadow:
          'inset 0 0 0 1px rgba(168,135,74,0.22), 0 14px 36px rgba(0,0,0,0.68)',
      }}
    >
      {/* Subtle engraved corner pins */}
      <span className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-[#c4a15e]" />
      <span className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-[#c4a15e]" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-[#c4a15e]" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-[#c4a15e]" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#3a3327] bg-[#1a1e24] px-3 py-2">
        <div className="flex items-center gap-2">
          <ResonanceBellGlyph size={16} className="text-[#c4a15e]" />
          <div className="leading-tight">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#ebe3d0]">
              Field Preparations
            </div>
            <div className="text-[9px] uppercase tracking-[0.12em] text-[#9b9382]">
              Brasswright Ledger · Esc to Close
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div
            title={`Borrowed Resonance: ${borrowedResonance}`}
            className="flex items-center gap-1 border border-[#4e5f68] bg-[#121a20] px-2 py-0.5 text-[10px] font-medium text-[#b5d6de]"
          >
            <ResonanceBellGlyph size={12} className="text-[#6caab8]" />
            <span>{borrowedResonance}</span>
          </div>
          <button
            type="button"
            data-gamepad-back="true"
            onClick={onClose}
            aria-label="Close Alchemy Ledger"
            className="border border-[#3d372e] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#b8af9c] hover:border-[#a8874a] hover:text-[#ebe3d0]"
          >
            Esc
          </button>
        </div>
      </div>

      {/* Reagent Satchel Strip */}
      <div className="grid grid-cols-3 divide-x divide-[#2d2922] border-b border-[#3a3327] bg-[#111418]">
        {(Object.keys(REAGENT_META) as ReagentId[]).map((rid) => (
          <div
            key={rid}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 text-[10px]"
            title={`${REAGENT_META[rid].label} (${reagents[rid]}/${MAX_REAGENT_STACK})`}
          >
            <ReagentGlyph id={rid} size={13} className={REAGENT_META[rid].tint} />
            <span className="font-mono text-[#ebe3d0]">
              {reagents[rid]}
              <span className="text-[#787165]">/{MAX_REAGENT_STACK}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Recipe Selector List */}
      <div className="flex flex-col gap-1 p-2">
        {PREP_ORDER.map((pid) => {
          const r = PREPARATION_RECIPES[pid];
          const count = preparations[pid];
          const active = selected === pid;
          const armed = armedPreparation === pid;
          const full = count >= MAX_PREPARATION_STACK;
          const affordable = (
            Object.entries(r.ingredients) as Array<[ReagentId, number]>
          ).every(([rid, need]) => reagents[rid] >= need);
          const statusLabel = armed
            ? 'ARMED'
            : full
              ? 'FULL'
              : affordable
                ? 'READY'
                : 'SHORT';

          return (
            <button
              key={pid}
              type="button"
              data-gamepad-autofocus={pid === 'fracturing_charge' ? 'true' : undefined}
              onClick={() => setSelected(pid)}
              className={`flex items-center justify-between border px-2.5 py-1.5 text-left transition-colors focus:outline-none focus:ring-1 focus:ring-[#c4a15e] ${
                active
                  ? 'border-[#a8874a] bg-[#1f262d]'
                  : 'border-[#2f2b24] bg-[#181b21] hover:border-[#635437]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <PreparationGlyph
                  id={pid}
                  size={17}
                  className={armed ? 'text-[#6caab8]' : active ? 'text-[#d4b06b]' : 'text-[#9b9382]'}
                />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-[#ebe3d0]">
                    {r.name}
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-[#9b9382]">
                    Held {count}/{MAX_PREPARATION_STACK}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.12em] ${
                  armed
                    ? 'border-[#5a96a3] bg-[#142830] text-[#b5dce3]'
                    : full
                      ? 'border-[#6b5a3c] bg-[#241f16] text-[#d6c29a]'
                      : affordable
                        ? 'border-[#4c6b5e] bg-[#16231d] text-[#a9d6bf]'
                        : 'border-[#4a3a37] bg-[#221918] text-[#cfb0aa]'
                }`}
              >
                {statusLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Recipe Progressive Detail Panel */}
      <div className="border-t border-[#3a3327] bg-[#171b21] px-3 py-2.5 text-[10px]">
        <div className="text-[#d7ceb9] leading-snug mb-2">{recipe.effectSummary}</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[9px] text-[#9f9685] mb-2">
          <div>
            <span className="uppercase tracking-wider text-[#7f7769]">Targets:</span>{' '}
            <span className="text-[#dcd3be]">{detail.eligible}</span>
          </div>
          <div>
            <span className="uppercase tracking-wider text-[#7f7769]">Duration:</span>{' '}
            <span className="text-[#dcd3be]">{detail.duration}</span>
          </div>
        </div>

        {/* Ingredient Requirements */}
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {(Object.entries(recipe.ingredients) as Array<[ReagentId, number]>).map(
            ([rid, need]) => {
              const have = reagents[rid];
              const ok = have >= need;
              return (
                <div
                  key={rid}
                  className={`flex items-center gap-1 border px-1.5 py-0.5 text-[9px] ${
                    ok
                      ? 'border-[#3f594f] bg-[#15201c] text-[#b9d8c9]'
                      : 'border-[#5a3b37] bg-[#241716] text-[#deb6b0]'
                  }`}
                >
                  <ReagentGlyph id={rid} size={11} className={REAGENT_META[rid].tint} />
                  <span>
                    {REAGENT_META[rid].label} {have}/{need}
                  </span>
                </div>
              );
            }
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-gamepad-primary="true"
            disabled={!canCraft}
            onClick={() => onCraft(selected, false)}
            className={`flex-1 border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors focus:outline-none focus:ring-1 focus:ring-[#c4a15e] ${
              canCraft
                ? 'border-[#a8874a] bg-[#2a2419] text-[#f2e8cf] hover:bg-[#3a3121]'
                : 'cursor-not-allowed border-[#34302a] bg-[#1a1d22] text-[#6d685f]'
            }`}
          >
            {isFull ? 'Satchel Full' : canCraft ? 'Prepare' : 'Short Reagents'}
          </button>
          <button
            type="button"
            data-gamepad-secondary="true"
            disabled={heldCount <= 0 && !isArmed}
            onClick={() => onArm(isArmed ? null : selected)}
            className={`border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors focus:outline-none focus:ring-1 focus:ring-[#5a96a3] ${
              isArmed
                ? 'border-[#5a96a3] bg-[#173038] text-[#cde8ee]'
                : heldCount > 0
                  ? 'border-[#4b6a73] bg-[#1a252a] text-[#b8d3da] hover:bg-[#223138]'
                  : 'cursor-not-allowed border-[#34302a] bg-[#1a1d22] text-[#6d685f]'
            }`}
          >
            {isArmed ? 'Disarm' : 'Arm'}
          </button>
          <button
            type="button"
            onClick={() => onCraft(selected, true)}
            className="border border-[#3d3830] bg-[#1c1f24] px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-[#b8af9c] hover:border-[#7c6334] hover:text-[#ebe3d0]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
