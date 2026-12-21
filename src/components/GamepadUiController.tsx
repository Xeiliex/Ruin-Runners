import { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { sound } from '../game/sound';
import { createTitleSalute, TITLE_PAD_KEYS, TITLE_SALUTE_EVENT } from '../game/titleSalute';

type Dir = 'up' | 'down' | 'left' | 'right';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const STICK_DEADZONE = 0.45;
const INITIAL_REPEAT_MS = 250;
const HOLD_REPEAT_MS = 95;

function isElementVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
  const style = getComputedStyle(el);
  if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

function findActiveUiScope(): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-gamepad-ui="true"]'));
  if (nodes.length === 0) return null;

  let best: HTMLElement | null = null;
  let bestZ = -Infinity;

  for (const node of nodes) {
    if (!isElementVisible(node)) continue;
    const rawZ = getComputedStyle(node).zIndex;
    const z = Number.isFinite(Number(rawZ)) && rawZ !== 'auto' ? Number(rawZ) : 0;
    if (z >= bestZ) {
      bestZ = z;
      best = node;
    }
  }
  return best;
}

function getFocusables(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => isElementVisible(el) && el.dataset.gamepadSkip !== 'true'
  );
}

/**
 * Picks the smartest initial focus target inside a modal/menu:
 * 1. Explicit `[data-gamepad-autofocus="true"]`
 * 2. First focusable inside `[data-gamepad-main="true"]` (shop ledger / main content, skipping header Close buttons!)
 * 3. First non-back, non-tab focusable button in scope
 * 4. First focusable in scope
 */
function pickInitialFocus(scope: HTMLElement): HTMLElement | null {
  const auto = scope.querySelector<HTMLElement>('[data-gamepad-autofocus="true"]');
  if (auto && isElementVisible(auto) && !auto.hasAttribute('disabled')) return auto;

  const mainArea = scope.querySelector<HTMLElement>('[data-gamepad-main="true"]');
  if (mainArea) {
    const mainItems = getFocusables(mainArea);
    if (mainItems.length > 0) return mainItems[0];
  }

  const all = getFocusables(scope);
  const nonChrome = all.find(
    (el) => el.dataset.gamepadBack !== 'true' && el.dataset.gamepadTab !== 'true'
  );
  return nonChrome ?? all[0] ?? null;
}

function findNextSpatialTarget(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: Dir
): HTMLElement | null {
  if (candidates.length <= 1) return candidates[0] ?? null;

  const cur = current.getBoundingClientRect();
  const cx = cur.left + cur.width * 0.5;
  const cy = cur.top + cur.height * 0.5;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width * 0.5;
    const ty = r.top + r.height * 0.5;

    const dx = tx - cx;
    const dy = ty - cy;

    let primary = 0;
    let secondary = 0;

    if (dir === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  if (best) return best;

  // Clean wrap-around for vertical lists (e.g. Title Screen, Pause Menu, Shop Ledgers)
  const idx = candidates.indexOf(current);
  if (idx >= 0) {
    if (dir === 'down' || dir === 'right') {
      return candidates[(idx + 1) % candidates.length];
    }
    return candidates[(idx - 1 + candidates.length) % candidates.length];
  }
  return candidates[0] ?? null;
}

function findScrollableContainer(scope: HTMLElement, focused: HTMLElement | null): HTMLElement | null {
  let cur: HTMLElement | null = focused;
  while (cur && cur !== scope.parentElement) {
    const style = getComputedStyle(cur);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      cur.scrollHeight > cur.clientHeight + 8
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  const all = Array.from(scope.querySelectorAll<HTMLElement>('*'));
  for (const el of all) {
    const style = getComputedStyle(el);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 8
    ) {
      return el;
    }
  }
  return null;
}

interface HintState {
  visible: boolean;
  primaryLabel: string | null;
  secondaryLabel: string | null;
  hasTabs: boolean;
}

/**
 * Console-Native Spatial Gamepad UI Navigator.
 *
 * - Keeps a crisp golden focus cursor alive at all times inside active menus/modals
 * - Prefers main content lists over header Close buttons on open
 * - Supports X (Quick Primary Action: Buy/Temper/Craft/Equip/Embark) & Y (Secondary Action)
 * - Supports LB/RB tab cycling, Right-Stick smooth scrolling, A confirm/advance, B back
 */
export function GamepadUiController() {
  const [hints, setHints] = useState<HintState>({
    visible: false,
    primaryLabel: null,
    secondaryLabel: null,
    hasTabs: false,
  });

  useEffect(() => {
    let raf = 0;
    let prevButtons: boolean[] = [];
    let heldDir: Dir | null = null;
    let nextRepeatAt = 0;
    let lastScope: HTMLElement | null = null;
    let suppressUntilMs = 0;
    let gamepadMode = false;
    let lastHintSyncMs = 0;
    const rhythm = createTitleSalute();
    let rhythmPad: number | null = null;
    window.addEventListener('blur', rhythm.reset);
    window.addEventListener('pointerdown', rhythm.reset);
    document.addEventListener('visibilitychange', rhythm.reset);

    const setGamepadMode = (active: boolean) => {
      if (gamepadMode === active) return;
      gamepadMode = active;
      document.body.classList.toggle('gamepad-active', active);
    };

    const onMouseMove = () => {
      if (gamepadMode) {
        setGamepadMode(false);
        setHints((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const focusElement = (el: HTMLElement, playSound = true) => {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // Shop ledger rows marked `data-gamepad-select-on-focus` live-update the preview on D-Pad move!
      if (el.dataset.gamepadSelectOnFocus === 'true') {
        el.click();
      }
      if (playSound) sound.playUiMove();
    };

    const syncHintBar = (scope: HTMLElement | null) => {
      if (!scope || !gamepadMode) {
        setHints((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const prim = scope.querySelector<HTMLElement>('[data-gamepad-primary="true"]:not(:disabled)');
      const sec = scope.querySelector<HTMLElement>('[data-gamepad-secondary="true"]:not(:disabled)');
      const tabs = Array.from(scope.querySelectorAll<HTMLElement>('[data-gamepad-tab="true"]')).filter(
        isElementVisible
      );
      const nextPrimary =
        prim && isElementVisible(prim) ? prim.dataset.gamepadLabel || 'Action' : null;
      const nextSecondary =
        sec && isElementVisible(sec) ? sec.dataset.gamepadLabel || 'Alt' : null;
      const nextHasTabs = tabs.length > 1;
      setHints((prev) => {
        if (
          prev.visible === true &&
          prev.primaryLabel === nextPrimary &&
          prev.secondaryLabel === nextSecondary &&
          prev.hasTabs === nextHasTabs
        ) {
          return prev;
        }
        return {
          visible: true,
          primaryLabel: nextPrimary,
          secondaryLabel: nextSecondary,
          hasTabs: nextHasTabs,
        };
      });
    };

    const tick = (now: number) => {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads ? Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) : undefined;

      if (!gp) {
        rhythm.reset();
        rhythmPad = null;
        prevButtons = [];
        heldDir = null;
        raf = requestAnimationFrame(tick);
        return;
      }

      const scope = findActiveUiScope();

      if (scope !== lastScope || gp.index !== rhythmPad) {
        rhythm.reset();
        rhythmPad = gp.index;
        lastScope = scope;
        suppressUntilMs = now + 200;
        heldDir = null;
        prevButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.28)));

        if (scope && gamepadMode) {
          const first = pickInitialFocus(scope);
          if (first) focusElement(first, false);
        }
        syncHintBar(scope);
        raf = requestAnimationFrame(tick);
        return;
      }

      if (!scope) {
        prevButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.28)));
        heldDir = null;
        if (now - lastHintSyncMs > 180) {
          lastHintSyncMs = now;
          syncHintBar(null);
        }
        raf = requestAnimationFrame(tick);
        return;
      }

      const pressed = (idx: number) => {
        const b = gp.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.28));
      };
      const edge = (idx: number) => pressed(idx) && !prevButtons[idx];

      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      let dir: Dir | null = null;
      if (pressed(12) || ly < -STICK_DEADZONE) dir = 'up';
      else if (pressed(13) || ly > STICK_DEADZONE) dir = 'down';
      else if (pressed(14) || lx < -STICK_DEADZONE) dir = 'left';
      else if (pressed(15) || lx > STICK_DEADZONE) dir = 'right';

      const anyButtonPressed = gp.buttons.some((b) => Boolean(b && (b.pressed || b.value > 0.28)));
      const ry = gp.axes[3] ?? 0;
      const anyStickActive = Math.abs(lx) > STICK_DEADZONE || Math.abs(ly) > STICK_DEADZONE || Math.abs(ry) > 0.32;

      if (anyButtonPressed || anyStickActive) {
        setGamepadMode(true);
      }

      // Auto-recover lost focus inside active modal (e.g. after buying an item or switching sub-tabs!)
      if (gamepadMode) {
        const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (!activeEl || !scope.contains(activeEl) || !isElementVisible(activeEl)) {
          const fallback = pickInitialFocus(scope);
          if (fallback) focusElement(fallback, false);
        }
        if (now - lastHintSyncMs > 160) {
          lastHintSyncMs = now;
          syncHintBar(scope);
        }
      }

      // Only title-screen D-pad/button edges participate; never consume gameplay or modal input.
      let consumeTitleButton = false;
      if (scope.dataset.titleRhythm === 'true' && gp.mapping === 'standard' &&
          now >= suppressUntilMs && document.hasFocus() && !document.hidden) {
        const edges = gp.buttons.flatMap((_button, index) => edge(index) ? [index] : []);
        if (edges.length > 1) rhythm.reset();
        else if (edges.length === 1) {
          const code = TITLE_PAD_KEYS[edges[0]] ?? '';
          const result = rhythm.press(code, now);
          consumeTitleButton = result.matched && (code === 'KeyB' || code === 'KeyA' || code === 'Enter');
          if (result.complete) scope.dispatchEvent(new Event(TITLE_SALUTE_EVENT));
        }
      } else {
        rhythm.reset();
      }

      if (now >= suppressUntilMs) {
        // Right stick smooth scrolling
        if (Math.abs(ry) > 0.24) {
          const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const scroller = findScrollableContainer(scope, activeEl);
          if (scroller) {
            scroller.scrollTop += ry * 16;
          }
        }

        // Directional spatial navigation
        if (dir) {
          const shouldMove = dir !== heldDir || now >= nextRepeatAt;
          if (dir !== heldDir) {
            heldDir = dir;
            nextRepeatAt = now + INITIAL_REPEAT_MS;
          } else if (now >= nextRepeatAt) {
            nextRepeatAt = now + HOLD_REPEAT_MS;
          }
          if (shouldMove) {
            const focusables = getFocusables(scope);
            const active =
              document.activeElement instanceof HTMLElement && scope.contains(document.activeElement)
                ? document.activeElement
                : null;
            const target = active ? findNextSpatialTarget(active, focusables, dir) : pickInitialFocus(scope);
            if (target) focusElement(target, true);
          }
        } else {
          heldDir = null;
        }

        // A / Cross (button 0): Advance dialogue OR click focused element
        if (edge(0) && !consumeTitleButton) {
          sound.unlockAudio();
          const advanceBtn = scope.querySelector<HTMLElement>('[data-gamepad-advance="true"]');
          if (advanceBtn && isElementVisible(advanceBtn)) {
            sound.playUiConfirm();
            advanceBtn.click();
          } else {
            let active =
              document.activeElement instanceof HTMLElement && scope.contains(document.activeElement)
                ? document.activeElement
                : null;
            if (!active || !isElementVisible(active)) {
              active = pickInitialFocus(scope);
              if (active) active.focus({ preventScroll: true });
            }
            if (active) {
              sound.playUiConfirm();
              active.click();
            }
          }
        }

        // X / Square (button 2): Quick Primary Footer Action (Buy / Temper / Cast / Claim / Equip / Embark!)
        if (edge(2)) {
          const primaryBtn = scope.querySelector<HTMLElement>('[data-gamepad-primary="true"]:not(:disabled)');
          if (primaryBtn && isElementVisible(primaryBtn)) {
            sound.playUiConfirm();
            primaryBtn.click();
          }
        }

        // Y / Triangle (button 3): Secondary Action (Buy Ready Bell / Salvage / Cycle Difficulty)
        if (edge(3)) {
          const secBtn = scope.querySelector<HTMLElement>('[data-gamepad-secondary="true"]:not(:disabled)');
          if (secBtn && isElementVisible(secBtn)) {
            sound.playUiConfirm();
            secBtn.click();
          }
        }

        // B / Circle (button 1): Back / Close
        if (edge(1) && !consumeTitleButton) {
          const backBtn = scope.querySelector<HTMLElement>('[data-gamepad-back="true"]');
          sound.playUiBack();
          if (backBtn && isElementVisible(backBtn)) {
            backBtn.click();
          } else {
            window.dispatchEvent(
              new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })
            );
          }
        }

        // LB (button 4) / RB (button 5): Cycle tabs cleanly
        if (edge(4) || edge(5)) {
          const tabs = Array.from(scope.querySelectorAll<HTMLElement>('[data-gamepad-tab="true"]')).filter(
            isElementVisible
          );
          if (tabs.length > 1) {
            const activeIdx = Math.max(
              0,
              tabs.findIndex(
                (t) =>
                  t.getAttribute('aria-selected') === 'true' ||
                  t.dataset.gamepadActive === 'true'
              )
            );
            const delta = edge(5) ? 1 : -1;
            const nextTab = tabs[(activeIdx + delta + tabs.length) % tabs.length];
            sound.playUiMove();
            nextTab.click();
            // After switching tabs, focus the new tab's main content cleanly on next frame
            requestAnimationFrame(() => {
              const first = pickInitialFocus(scope);
              if (first) focusElement(first, false);
            });
          }
        }

        // Start (button 9): Resume / Close overlay if tagged
        if (edge(9) && !consumeTitleButton) {
          const startBtn = scope.querySelector<HTMLElement>('[data-gamepad-start="true"]');
          if (startBtn && isElementVisible(startBtn)) {
            sound.playUiConfirm();
            startBtn.click();
          }
        }
      }

      prevButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.28)));
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('blur', rhythm.reset);
      window.removeEventListener('pointerdown', rhythm.reset);
      document.removeEventListener('visibilitychange', rhythm.reset);
      document.body.classList.remove('gamepad-active');
    };
  }, []);

  if (!hints.visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed bottom-3 right-3 z-[60] pointer-events-none flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#110d0a]/94 border border-[#d9a441]/65 text-[10px] font-mono text-[#e8dcc9] shadow-xl backdrop-blur-sm"
    >
      <Gamepad2 className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
      <span>
        <strong className="text-[#fbbf24]">D-Pad</strong> Move
      </span>
      <span className="text-[#5e4f3e]">·</span>
      <span>
        <strong className="text-[#4ade80]">A</strong> Select
      </span>
      {hints.primaryLabel && (
        <>
          <span className="text-[#5e4f3e]">·</span>
          <span>
            <strong className="text-[#38bdf8]">X</strong> {hints.primaryLabel}
          </span>
        </>
      )}
      {hints.secondaryLabel && (
        <>
          <span className="text-[#5e4f3e]">·</span>
          <span>
            <strong className="text-[#fde047]">Y</strong> {hints.secondaryLabel}
          </span>
        </>
      )}
      {hints.hasTabs && (
        <>
          <span className="text-[#5e4f3e] hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            <strong className="text-[#93c5fd]">LB/RB</strong> Tabs
          </span>
        </>
      )}
      <span className="text-[#5e4f3e]">·</span>
      <span>
        <strong className="text-[#f87171]">B</strong> Back
      </span>
    </div>
  );
}
