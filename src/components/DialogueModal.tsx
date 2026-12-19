import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, MessageSquare, Shield, Sparkles, X } from 'lucide-react';
import { HERO_PROFILES } from '../game/data';
import { buildCompanionDialogue, type DialogueChoice, type DialogueLine } from '../game/dialogue';
import type { HeroId, SaveData, WeatherKind } from '../game/types';
import { HeroPortrait } from './HeroPortrait';

interface DialogueModalProps {
  companion: HeroId;
  lead: HeroId;
  save: SaveData;
  weather: WeatherKind;
  customIntroLines?: DialogueLine[];
  onIntroComplete?: () => void;
  onOpenGear: (heroId: HeroId) => void;
  onSwapLead: (heroId: HeroId) => void;
  onClose: () => void;
}

export function DialogueModal({
  companion,
  lead,
  save,
  weather,
  customIntroLines,
  onIntroComplete,
  onOpenGear,
  onSwapLead,
  onClose,
}: DialogueModalProps) {
  const session = useMemo(
    () => buildCompanionDialogue(companion, lead, save, weather),
    [companion, lead, save, weather]
  );

  const initialLines = customIntroLines?.length ? customIntroLines : session.greeting;
  const [lines, setLines] = useState<DialogueLine[]>(initialLines);
  const [lineIdx, setLineIdx] = useState(0);
  const [revealedChars, setRevealedChars] = useState(0);
  const [inChoices, setInChoices] = useState(false);
  const [askedIds, setAskedIds] = useState<string[]>([]);

  useEffect(() => {
    setLines(customIntroLines?.length ? customIntroLines : session.greeting);
    setLineIdx(0);
    setRevealedChars(0);
    setInChoices(false);
    setAskedIds([]);
  }, [session, customIntroLines]);

  const currentLine = lines[Math.min(lineIdx, Math.max(0, lines.length - 1))];
  const fullText = currentLine?.text ?? '';
  const isTyping = !inChoices && revealedChars < fullText.length;

  useEffect(() => {
    if (inChoices || revealedChars >= fullText.length) return;
    const timer = window.setTimeout(() => {
      setRevealedChars((c) => Math.min(fullText.length, c + 2));
    }, 16);
    return () => window.clearTimeout(timer);
  }, [inChoices, revealedChars, fullText]);

  const handleSelectChoice = useCallback(
    (choice: DialogueChoice) => {
      if (choice.action === 'open_gear') {
        onOpenGear(companion);
        return;
      }
      if (choice.action === 'swap_lead') {
        onSwapLead(companion);
        return;
      }
      if (choice.action === 'close' || !choice.lines?.length) {
        onClose();
        return;
      }
      setAskedIds((prev) => (prev.includes(choice.id) ? prev : [...prev, choice.id]));
      setLines(choice.lines);
      setLineIdx(0);
      setRevealedChars(0);
      setInChoices(false);
    },
    [companion, onClose, onOpenGear, onSwapLead]
  );

  const handleAdvance = useCallback(() => {
    if (inChoices) return;
    if (revealedChars < fullText.length) {
      setRevealedChars(fullText.length);
      return;
    }
    if (lineIdx + 1 < lines.length) {
      setLineIdx((i) => i + 1);
      setRevealedChars(0);
    } else if (customIntroLines?.length && onIntroComplete) {
      onIntroComplete();
    } else {
      setInChoices(true);
    }
  }, [inChoices, revealedChars, fullText.length, lineIdx, lines.length, customIntroLines, onIntroComplete]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (!inChoices && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')) {
        e.preventDefault();
        e.stopPropagation();
        handleAdvance();
        return;
      }
      if (inChoices && e.code.startsWith('Digit')) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < session.choices.length) {
          e.preventDefault();
          e.stopPropagation();
          handleSelectChoice(session.choices[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleAdvance, handleSelectChoice, inChoices, onClose, session.choices]);

  const speakerId = currentLine?.speaker ?? companion;
  const speakerProf = HERO_PROFILES[speakerId];
  const compProf = HERO_PROFILES[companion];

  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      aria-label={`Dialogue with ${compProf.name}`}
      className="fixed inset-0 z-40 flex flex-col justify-end bg-gradient-to-t from-[#090705]/78 via-transparent to-transparent p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && inChoices) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-4xl space-y-2.5">
        {/* Topic Choices Tray (rendered cleanly above dialogue frame when prompted) */}
        {inChoices && (
          <div className="bg-[#14100d]/95 backdrop-blur-md border border-[#5c4832] rounded-xl p-3 shadow-2xl">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-[#2e241b] mb-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#d9a441]">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Speaking with {compProf.name} · Choose a topic (1-{session.choices.length})</span>
              </div>
              <button
                type="button"
                data-gamepad-back="true"
                onClick={onClose}
                className="flex items-center gap-1 text-[11px] font-mono text-[#a89b88] hover:text-[#faf4ea]"
              >
                <X className="w-3.5 h-3.5" />
                <span>Esc</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {session.choices.map((ch, idx) => {
                const asked = askedIds.includes(ch.id);
                const isAction = ch.action === 'open_gear' || ch.action === 'swap_lead';
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-gamepad-autofocus={idx === 0 ? 'true' : undefined}
                    onClick={() => handleSelectChoice(ch)}
                    className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                      isAction
                        ? 'bg-[#211912] hover:bg-[#2d2217] border-[#785c37]/80 text-[#fef3c7]'
                        : asked
                          ? 'bg-[#171310] hover:bg-[#231c16] border-[#32281f] text-[#a89b88]'
                          : 'bg-[#1b1510] hover:bg-[#281f17] border-[#453628] text-[#faf4ea]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0 w-5 h-5 rounded bg-[#2a2016] border border-[#5c472c] text-[10px] font-mono font-bold text-[#fbbf24] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-medium truncate">{ch.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ch.action === 'open_gear' && <Shield className="w-3.5 h-3.5 text-[#d9a441]" />}
                      {ch.action === 'swap_lead' && <Sparkles className="w-3.5 h-3.5 text-[#4ade80]" />}
                      {asked && <Check className="w-3.5 h-3.5 text-[#6ee7b7]" />}
                      {ch.tag && !asked && (
                        <span className="hidden md:inline text-[10px] font-mono text-[#b8aa97] px-1.5 py-0.5 rounded bg-[#120e0b] border border-[#2f261e]">
                          {ch.tag}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom-Docked HD-2D JRPG Dialogue Frame */}
        <div
          data-gamepad-advance={!inChoices ? 'true' : undefined}
          onClick={handleAdvance}
          className="cursor-pointer select-none bg-[#120e0b]/95 backdrop-blur-md border-2 border-[#755a36] rounded-xl p-3.5 sm:p-4 shadow-[0_14px_45px_rgba(0,0,0,0.8)] flex items-stretch gap-3.5 sm:gap-4"
        >
          {/* Speaker Bust Portrait Card */}
          <div className="shrink-0 flex flex-col items-center gap-1">
            <div
              className="rounded-lg overflow-hidden border-2 bg-[#1c1612] shadow-lg"
              style={{ borderColor: speakerProf.accentColor }}
            >
              <HeroPortrait heroId={speakerId} className="w-16 h-16 sm:w-20 sm:h-20" />
            </div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#9e9180]">
              {speakerProf.faction}
            </span>
          </div>

          {/* Speaker Name, Dialogue Text & Continue Prompt */}
          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span
                    className="font-display text-base sm:text-lg font-bold truncate"
                    style={{ color: speakerProf.accentColor }}
                  >
                    {speakerProf.name}
                  </span>
                  <span className="text-xs text-[#a89b88] truncate hidden sm:inline">
                    {speakerProf.title}
                  </span>
                </div>
                <button
                  type="button"
                  data-gamepad-back="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  aria-label="Close dialogue"
                  className="p-1 text-[#9e9180] hover:text-[#faf4ea] rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm sm:text-base text-[#f5efe6] leading-relaxed min-h-[3.1rem]">
                {fullText.slice(0, revealedChars)}
                {isTyping && <span className="inline-block w-1.5 h-4 ml-0.5 bg-[#fbbf24] align-middle animate-pulse" />}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 text-[11px] font-mono text-[#a89b88]">
              <span>
                {lines.length > 1 ? `Line ${lineIdx + 1}/${lines.length}` : compProf.role}
              </span>
              {!inChoices && (
                <span className="inline-flex items-center gap-1 text-[#fbbf24]">
                  {isTyping ? 'Click / Space to finish' : lineIdx + 1 < lines.length ? 'Next [Space / F]' : 'Topics [Space / F]'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
