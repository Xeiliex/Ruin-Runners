/**
 * Dev telemetry overlay gate.
 *
 * The Volumetric benchmark / GPU telemetry HUD (and its F7–F10 dev keys) is
 * hidden by default in production so public players never see it, but stays
 * one step away during active development:
 *   - Dev builds (`npm run dev`): on by default.
 *   - Production: append `?debug=1` once — the choice persists in
 *     localStorage, so later loads keep it without the param.
 *   - `?debug=0` turns it back off and clears the persisted choice.
 *   - F6 toggles it in-game (and persists the new state).
 *
 * Follows the existing `?volumetric=0|1` + `ruin_runners_*_v1` convention
 * from rendering/RenderQuality.ts.
 */

const STORAGE_KEY_DEBUG_OVERLAY = 'ruin_runners_debug_overlay_v1';
export const DEBUG_OVERLAY_EVENT = 'rr-debug-overlay-changed';

/**
 * Resolves whether the dev telemetry overlay is enabled.
 * Priority: URL query param (`?debug=0` / `?debug=1`, persisted) ->
 * localStorage -> dev-build default (on in dev, off in production).
 */
export function resolveDebugOverlayEnabled(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('debug');
      if (q === '0' || q === 'false') {
        window.localStorage.removeItem(STORAGE_KEY_DEBUG_OVERLAY);
        return false;
      }
      if (q === '1' || q === 'true') {
        window.localStorage.setItem(STORAGE_KEY_DEBUG_OVERLAY, '1');
        return true;
      }
      const saved = window.localStorage.getItem(STORAGE_KEY_DEBUG_OVERLAY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // Ignore storage access restrictions
    }
  }
  return import.meta.env.DEV;
}

export function persistDebugOverlayEnabled(enabled: boolean) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<boolean>(DEBUG_OVERLAY_EVENT, { detail: enabled }));
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_KEY_DEBUG_OVERLAY, '1');
    } else {
      window.localStorage.removeItem(STORAGE_KEY_DEBUG_OVERLAY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}
