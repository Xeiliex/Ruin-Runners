import { useEffect, useState } from 'react';
import {
  DEBUG_OVERLAY_EVENT,
  persistDebugOverlayEnabled,
  resolveDebugOverlayEnabled,
} from '../game/debugOverlay';

/**
 * Playtest telemetry toggle for pause menu / Controls & Saves.
 * Reachable by controller through pause-menu navigation, by tap, and
 * mirrored by F6 / ?debug=1 in-game. Persisted; off by default in
 * production so public players see no clutter.
 */
export function TelemetrySetting() {
  const [enabled, setEnabled] = useState(resolveDebugOverlayEnabled);
  useEffect(() => {
    const onChange = (e: Event) => setEnabled(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(DEBUG_OVERLAY_EVENT, onChange);
    return () => window.removeEventListener(DEBUG_OVERLAY_EVENT, onChange);
  }, []);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#faf4ea]">Playtest Telemetry</div>
        <div className="text-[11px] text-[#a89b88]">
          FPS · frame ms · draw calls · stage % — F6 toggles in-game
        </div>
      </div>
      <button
        type="button"
        data-telemetry-setting="true"
        aria-pressed={enabled}
        onClick={() => persistDebugOverlayEnabled(!enabled)}
        className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
          enabled ? 'bg-[#d9a441] text-[#140f0b]' : 'text-[#a89b88] hover:text-[#faf4ea]'
        }`}
      >
        {enabled ? 'On' : 'Off'}
      </button>
    </div>
  );
}
