import { useEffect, useState } from 'react';

/**
 * Device capability detection — capability, not identity.
 *
 * No user-agent sniffing: we ask what the player can actually do
 * (coarse pointer? touch points? viewport shape? gamepad attached?)
 * and let layout, hints, the rotate prompt, and touch controls key
 * off that. A touchscreen laptop with a mouse stays "desktop" for
 * hints until it is actually used as a touch device (coarse primary
 * pointer), and a phone with a paired gamepad gets gamepad hints.
 *
 * Testing override, same spirit as `?debug=1` (see debugOverlay.ts):
 *   ?device=touch    force touch UI (touch controls, rotate prompt, touch hints)
 *   ?device=desktop  force desktop UI (no touch controls / rotate prompt)
 * The override is per-load only and is not persisted.
 */

export type DeviceOverride = 'touch' | 'desktop' | null;

/**
 * Touch-controls preference: Auto (platform detection), On, or Off.
 * Persisted; ?device=touch|desktop still wins per-load for testing.
 */
export type TouchControlsSetting = 'auto' | 'on' | 'off';

const TOUCH_SETTING_KEY = 'ruin_runners_touch_controls_v1';
const TOUCH_SETTING_EVENT = 'ruin-runners-touch-controls-setting';

export function loadTouchControlsSetting(): TouchControlsSetting {
  try {
    const raw = localStorage.getItem(TOUCH_SETTING_KEY);
    if (raw === 'on' || raw === 'off' || raw === 'auto') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function saveTouchControlsSetting(next: TouchControlsSetting): void {
  try {
    localStorage.setItem(TOUCH_SETTING_KEY, next);
  } catch {
    // Ignore storage errors
  }
  try {
    window.dispatchEvent(new Event(TOUCH_SETTING_EVENT));
  } catch {
    // Non-browser environment
  }
}

export interface DeviceCapabilities {
  /** Primary pointer is coarse (finger/stylus) or touch was forced. */
  touch: boolean;
  /** A fine pointer (mouse/trackpad) is available. */
  finePointer: boolean;
  /** navigator.maxTouchPoints > 0. */
  touchPoints: boolean;
  /** A gamepad is currently connected. */
  gamepad: boolean;
  viewportWidth: number;
  viewportHeight: number;
  orientation: 'portrait' | 'landscape';
  /** Short viewport (landscape phone): compact layouts apply. */
  shortScreen: boolean;
  override: DeviceOverride;
  /** Persisted Auto/On/Off preference for on-screen touch controls. */
  touchControlsSetting: TouchControlsSetting;
  /** Touch controls should render (setting + platform + override resolved). */
  touchControlsActive: boolean;
  /** Slim mobile HUD applies: touch controls active on a small viewport. */
  mobileUi: boolean;
}

function readOverride(): DeviceOverride {
  try {
    const q = new URLSearchParams(window.location.search).get('device');
    if (q === 'touch' || q === 'desktop') return q;
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

function hasGamepad(): boolean {
  try {
    if (!navigator.getGamepads) return false;
    return Array.from(navigator.getGamepads()).some((p) => Boolean(p && p.connected));
  } catch {
    return false;
  }
}

export function detectDevice(): DeviceCapabilities {
  const override = readOverride();
  const coarse =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const fine =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;
  const touchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const height = typeof window !== 'undefined' ? window.innerHeight : 800;

  // Touch UI when the primary pointer is coarse. Touch points alone
  // (touchscreen laptops) do not flip the UI; ?device=touch forces it.
  let touch = coarse;
  if (override === 'touch') touch = true;
  if (override === 'desktop') touch = false;

  const shortScreen = height < 500;
  const touchControlsSetting = loadTouchControlsSetting();
  // Auto = platform detection: coarse primary pointer, or touch points
  // on a small viewport (phones/tablets that report a fine pointer).
  const autoTouch = coarse || (touchPoints && (shortScreen || width <= 960));
  let touchControlsActive = touchControlsSetting === 'on' ? true : touchControlsSetting === 'off' ? false : autoTouch;
  if (override === 'touch') touchControlsActive = true;
  if (override === 'desktop') touchControlsActive = false;

  return {
    touch,
    finePointer: override === 'desktop' ? true : fine,
    touchPoints,
    gamepad: hasGamepad(),
    viewportWidth: width,
    viewportHeight: height,
    orientation: height > width ? 'portrait' : 'landscape',
    shortScreen,
    override,
    touchControlsSetting,
    touchControlsActive,
    // Slim HUD keys off small viewport + touch platform, so turning
    // touch controls Off on a phone still leaves a clean screen.
    mobileUi: (touchControlsActive || touch) && (shortScreen || width <= 960),
  };
}

/** Live capabilities: updates on resize, orientation, pointer and gamepad changes. */
export function useDeviceCapabilities(): DeviceCapabilities {
  const [caps, setCaps] = useState<DeviceCapabilities>(() => detectDevice());

  useEffect(() => {
    const update = () => setCaps(detectDevice());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.addEventListener('gamepadconnected', update);
    window.addEventListener('gamepaddisconnected', update);
    window.addEventListener(TOUCH_SETTING_EVENT, update);
    window.addEventListener('storage', update);
    const queries: MediaQueryList[] = [];
    if (typeof window.matchMedia === 'function') {
      for (const q of ['(pointer: coarse)', '(pointer: fine)', '(orientation: portrait)']) {
        const mql = window.matchMedia(q);
        queries.push(mql);
        mql.addEventListener?.('change', update);
      }
    }
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.removeEventListener('gamepadconnected', update);
      window.removeEventListener('gamepaddisconnected', update);
      window.removeEventListener(TOUCH_SETTING_EVENT, update);
      window.removeEventListener('storage', update);
      for (const mql of queries) mql.removeEventListener?.('change', update);
    };
  }, []);

  return caps;
}
