import { useEffect, useState } from 'react';

/**
 * Fullscreen, two honest paths (2026-12-22, Winter's iPhone test:
 * browser chrome eating ~15% of the height in Firefox iOS).
 *
 * 1. Element Fullscreen API — Android Chrome, desktop browsers.
 *    Toggle button on the title screen and in the pause menu;
 *    entering also tries to lock landscape where the platform
 *    allows it (Android), silently giving up where it doesn't.
 * 2. iOS (Safari and every iOS browser, all WebKit) has no element
 *    fullscreen at all. The iOS route is Add to Home Screen, which
 *    launches the game standalone via the web app manifest +
 *    apple-mobile-web-app-capable (see index.html / manifest).
 *    We surface a one-time, dismissible hint for that instead of a
 *    button that cannot work.
 */

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Launched from the home screen (standalone/fullscreen display mode). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
  } catch {
    // matchMedia unavailable — fall through to the iOS flag.
  }
  // iOS Safari's pre-manifest standalone flag.
  return Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

/**
 * iOS detection. This is the one place identity beats capability:
 * there is no capability signal for "element fullscreen is missing
 * but Add to Home Screen gives standalone" — Android Chrome without
 * fullscreen permission and iOS WebKit look alike from here, and
 * only iOS needs the hint. Kept minimal and used only for the hint.
 * `?ios=1` forces it for testing (same spirit as ?device=touch).
 */
export function isIosLike(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).get('ios') === '1') return true;
  } catch {
    // Ignore malformed URLs
  }
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports as MacIntel; touch points give it away.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export async function toggleFullscreen(): Promise<void> {
  const doc = document as FullscreenDocument;
  try {
    if (isFullscreen()) {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      try {
        screen.orientation?.unlock?.();
      } catch {
        // Unlock is best-effort.
      }
      return;
    }
    const el = document.documentElement as FullscreenElement;
    if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else return;
    // Landscape lock only works inside fullscreen on Android; iOS and
    // desktop reject or ignore it. Never let it break the toggle.
    try {
      await screen.orientation?.lock?.('landscape');
    } catch {
      // Orientation lock unavailable — fullscreen alone still helps.
    }
  } catch {
    // Fullscreen can be refused (iframe permissions, user gesture
    // rules). The button simply stays as-is; nothing to recover.
  }
}

/** Live fullscreen state for the toggle icon. */
export function useFullscreen(): { supported: boolean; active: boolean; standalone: boolean } {
  const [active, setActive] = useState<boolean>(() => isFullscreen());
  useEffect(() => {
    const update = () => setActive(isFullscreen());
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('webkitfullscreenchange', update);
    };
  }, []);
  // Note: element fullscreen also matches (display-mode: fullscreen),
  // so standalone must exclude the fullscreen we toggled ourselves —
  // otherwise the exit button hides itself the moment it works.
  return { supported: fullscreenSupported(), active, standalone: isStandalone() && !active };
}

const IOS_HINT_KEY = 'ruin_runners_ios_fullscreen_hint_v1';

export function iosHintDismissed(): boolean {
  try {
    return localStorage.getItem(IOS_HINT_KEY) === 'dismissed';
  } catch {
    return false;
  }
}

export function dismissIosHint(): void {
  try {
    localStorage.setItem(IOS_HINT_KEY, 'dismissed');
  } catch {
    // Ignore storage errors — hint may reappear next load.
  }
}
