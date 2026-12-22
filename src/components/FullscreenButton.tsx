import { Maximize, Minimize } from 'lucide-react';
import { isIosLike, toggleFullscreen, useFullscreen } from '../game/fullscreen';

/**
 * Fullscreen toggle. Renders nothing where the Fullscreen API does
 * not exist (iOS WebKit) — there the title-screen Add to Home
 * Screen hint is the honest path — and nothing when already
 * running standalone from the home screen.
 *
 * variant "icon": compact header button (title screen).
 * variant "row": labelled row (pause menu); on iOS it explains
 * the home-screen route instead of offering a dead button.
 */
export function FullscreenButton({ variant = 'icon' }: { variant?: 'icon' | 'row' }) {
  const { supported, active, standalone } = useFullscreen();

  if (standalone) return null;

  if (!supported) {
    if (variant === 'row' && isIosLike()) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#faf4ea]">Fullscreen</div>
            <div className="text-[11px] text-[#a89b88]">
              On iPhone/iPad: Share → Add to Home Screen, then launch from the icon.
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  const label = active ? 'Exit Fullscreen' : 'Fullscreen';

  if (variant === 'row') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#faf4ea]">Fullscreen</div>
          <div className="text-[11px] text-[#a89b88]">
            {active ? 'Currently fullscreen — landscape locked where supported' : 'Hide browser chrome and lock landscape where supported'}
          </div>
        </div>
        <button
          type="button"
          data-fullscreen-toggle="true"
          aria-pressed={active}
          onClick={() => void toggleFullscreen()}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#45382c] bg-[#120e0b] text-[#d6cab8] hover:text-[#fef3c7] hover:border-[#d9a441]/70 transition-colors"
        >
          {active ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5 text-[#d9a441]" />}
          {label}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-fullscreen-toggle="true"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={() => void toggleFullscreen()}
      className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono tracking-wide text-[#d6cab8] hover:text-[#fef3c7] bg-[#0e1018]/75 hover:bg-[#191d2b]/85 border border-[#3a3632]/75 hover:border-[#d9a441]/70 rounded transition-colors backdrop-blur-sm"
    >
      {active ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5 text-[#d9a441]" />}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
