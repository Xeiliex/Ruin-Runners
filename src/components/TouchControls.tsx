import { useEffect, useRef, useState } from 'react';
import { touchInput, type ControlAction } from '../game/controls';
import { useDeviceCapabilities } from '../game/device';

/**
 * On-screen touch controls, slim edition.
 *
 * Winter's real-phone verdict on the first version: "Way too much on
 * screen. Makes enjoying the action difficult." So the always-visible
 * layer is now only what thumbs need mid-action:
 *
 *   Combat: floating joystick (left half, fades when idle) +
 *           ATK (large; hold = HVY) · DASH · SKL · USE (contextual,
 *           only when an interact prompt is live)
 *   Camp:   floating joystick + USE (contextual) 
 *   ⋯       expandable row for the rest: HVY JMP BELL SWAP HEAL
 *           (combat) / JMP DASH ATK SWAP (camp). AOE/ULT/cycleBell
 *           stay on the slim CombatHud dock.
 *
 * Visibility is the Auto/On/Off setting (game/device.ts): Auto follows
 * platform detection, ?device=touch|desktop overrides for testing.
 * Writes into `touchInput`, the same ControlAction layer keyboard and
 * gamepad feed. Multi-touch via pointer events with per-pointer
 * capture, so move + attack simultaneously works.
 */

interface TouchButton {
  action: ControlAction;
  label: string;
  aria: string;
  /** Position within the right cluster (px offsets from cluster origin). */
  x: number;
  y: number;
  size: number;
  accent?: boolean;
  /** Only render when an interact prompt is live. */
  contextual?: boolean;
}

// Cluster box is 176x176, anchored bottom-right above the slim dock.
const COMBAT_CORE: TouchButton[] = [
  { action: 'attack', label: 'ATK', aria: 'Light attack (hold for heavy)', x: 96, y: 96, size: 72, accent: true },
  { action: 'dash', label: 'DASH', aria: 'Dash / dodge', x: 28, y: 116, size: 54 },
  { action: 'skill', label: 'SKL', aria: 'Signature skill', x: 118, y: 34, size: 52 },
  { action: 'interact', label: 'USE', aria: 'Interact', x: 44, y: 52, size: 48, contextual: true },
];

const CAMP_CORE: TouchButton[] = [
  { action: 'interact', label: 'USE', aria: 'Talk / open station', x: 96, y: 96, size: 68, accent: true, contextual: true },
];

const COMBAT_MORE: Array<{ action: ControlAction; label: string; aria: string }> = [
  { action: 'heavy', label: 'HVY', aria: 'Heavy attack' },
  { action: 'jump', label: 'JMP', aria: 'Jump' },
  { action: 'bell', label: 'BELL', aria: 'Toll artificial bell' },
  { action: 'linkSwap', label: 'SWAP', aria: 'Link swap companion' },
  { action: 'heal', label: 'HEAL', aria: 'Use ration' },
];

const CAMP_MORE: Array<{ action: ControlAction; label: string; aria: string }> = [
  { action: 'jump', label: 'JMP', aria: 'Jump' },
  { action: 'dash', label: 'DASH', aria: 'Dash' },
  { action: 'attack', label: 'ATK', aria: 'Sparring attack' },
  { action: 'linkSwap', label: 'SWAP', aria: 'Swap lead hero' },
];

const JOYSTICK_RADIUS = 46;
const DEADZONE = 0.14;
/** Hold ATK this long to fire HVY (combo-branch friendly, still tappable in ⋯). */
const HEAVY_HOLD_MS = 280;

export function TouchControls({
  variant,
  interactAvailable = false,
}: {
  variant: 'camp' | 'combat';
  /** Live interact prompt (combat hud.interactPrompt / camp proximity prompt). */
  interactAvailable?: boolean;
}) {
  const device = useDeviceCapabilities();
  const [expanded, setExpanded] = useState(false);
  const [stick, setStick] = useState<{ cx: number; cy: number; kx: number; ky: number } | null>(null);
  const [pressed, setPressed] = useState<ReadonlySet<ControlAction>>(new Set());
  const stickPointer = useRef<number | null>(null);
  const stickOrigin = useRef({ x: 0, y: 0 });
  const buttonPointers = useRef(new Map<number, ControlAction>());
  const heavyTimer = useRef<number | undefined>(undefined);

  // Never leave virtual input stuck when unmounting (modal opens, screen change).
  useEffect(() => {
    return () => {
      window.clearTimeout(heavyTimer.current);
      touchInput.reset();
    };
  }, []);

  if (!device.touchControlsActive || device.orientation === 'portrait') return null;

  const core = (variant === 'combat' ? COMBAT_CORE : CAMP_CORE).filter(
    (b) => !b.contextual || interactAvailable
  );
  const more = variant === 'combat' ? COMBAT_MORE : CAMP_MORE;
  // Combat slim dock sits along the bottom edge; lift the cluster clear of it.
  const lift = variant === 'combat' ? 44 : 10;

  const updateStick = (clientX: number, clientY: number) => {
    let dx = clientX - stickOrigin.current.x;
    let dy = clientY - stickOrigin.current.y;
    const len = Math.hypot(dx, dy);
    if (len > JOYSTICK_RADIUS) {
      dx = (dx / len) * JOYSTICK_RADIUS;
      dy = (dy / len) * JOYSTICK_RADIUS;
    }
    setStick({ cx: stickOrigin.current.x, cy: stickOrigin.current.y, kx: dx, ky: dy });
    let mx = dx / JOYSTICK_RADIUS;
    let mz = dy / JOYSTICK_RADIUS;
    if (Math.hypot(mx, mz) < DEADZONE) {
      mx = 0;
      mz = 0;
    }
    touchInput.setMove(mx, mz);
  };

  const endStick = () => {
    stickPointer.current = null;
    setStick(null);
    touchInput.setMove(0, 0);
  };

  const pressButton = (pointerId: number, action: ControlAction) => {
    buttonPointers.current.set(pointerId, action);
    touchInput.press(action);
    setPressed(new Set(buttonPointers.current.values()));
    if (action === 'attack' && variant === 'combat') {
      window.clearTimeout(heavyTimer.current);
      heavyTimer.current = window.setTimeout(() => {
        if (Array.from(buttonPointers.current.values()).includes('attack')) {
          touchInput.press('heavy');
          touchInput.release('heavy');
        }
      }, HEAVY_HOLD_MS);
    }
  };

  const releaseButton = (pointerId: number) => {
    const action = buttonPointers.current.get(pointerId);
    if (!action) return;
    buttonPointers.current.delete(pointerId);
    if (action === 'attack') window.clearTimeout(heavyTimer.current);
    if (!Array.from(buttonPointers.current.values()).includes(action)) {
      touchInput.release(action);
    }
    setPressed(new Set(buttonPointers.current.values()));
  };

  const buttonClass = (action: ControlAction, accent?: boolean) =>
    `pointer-events-auto absolute flex items-center justify-center rounded-full border font-display font-bold tracking-wider backdrop-blur-[2px] transition-colors ${
      pressed.has(action)
        ? 'border-[#fbbf24] bg-[#d9a441]/55 text-[#fff7e0]'
        : accent
          ? 'border-[#d9a441]/70 bg-[#2a2118]/45 text-[#fde68a]'
          : 'border-[#d9a441]/40 bg-[#14100d]/35 text-[#e8ddcb]'
    }`;

  return (
    <div
      data-touch-controls="true"
      className="pointer-events-none fixed inset-0 z-30 select-none"
      style={{ touchAction: 'none' }}
      aria-label="Touch controls"
    >
      {/* Floating joystick zone: left half, lower two-thirds. The base
          materializes where the thumb lands; idle it is a faint ghost. */}
      <div
        data-touch-joystick-zone="true"
        role="slider"
        aria-label="Move"
        aria-valuetext={`x ${touchInput.moveX.toFixed(2)}, z ${touchInput.moveZ.toFixed(2)}`}
        className="pointer-events-auto absolute left-0"
        style={{
          width: '44%',
          bottom: 0,
          height: '68%',
          touchAction: 'none',
          WebkitTapHighlightColor: 'transparent',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointer.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          stickOrigin.current = { x: e.clientX, y: e.clientY };
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointer.current === e.pointerId) updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPointer.current === e.pointerId) endStick();
        }}
        onPointerCancel={(e) => {
          if (stickPointer.current === e.pointerId) endStick();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div
        data-touch-joystick="true"
        aria-hidden="true"
        className="pointer-events-none absolute rounded-full border border-[#d9a441]/50 bg-[#14100d]/35 backdrop-blur-[2px] transition-opacity duration-200"
        style={
          stick
            ? {
                left: stick.cx - 58,
                top: stick.cy - 58,
                width: 116,
                height: 116,
                opacity: 0.9,
              }
            : {
                left: 'calc(env(safe-area-inset-left, 0px) + 26px)',
                bottom: `calc(env(safe-area-inset-bottom, 0px) + ${22 + lift}px)`,
                width: 104,
                height: 104,
                opacity: 0.28,
              }
        }
      >
        <div
          className="absolute rounded-full border border-[#fbbf24]/70 bg-[#2a2118]/70"
          style={{
            width: 48,
            height: 48,
            left: `calc(50% - 24px + ${stick?.kx ?? 0}px)`,
            top: `calc(50% - 24px + ${stick?.ky ?? 0}px)`,
          }}
        />
      </div>

      {/* Right core cluster */}
      <div
        className="absolute"
        style={{
          right: 'calc(env(safe-area-inset-right, 0px) + 14px)',
          bottom: `calc(env(safe-area-inset-bottom, 0px) + ${12 + lift}px)`,
          width: 176,
          height: 176,
        }}
      >
        {core.map((b) => (
          <button
            key={b.action}
            type="button"
            data-touch-action={b.action}
            aria-label={b.aria}
            className={buttonClass(b.action, b.accent)}
            style={{
              right: 176 - b.x - b.size,
              bottom: 176 - b.y - b.size,
              width: b.size,
              height: b.size,
              fontSize: b.size >= 64 ? 14 : 11,
              touchAction: 'none',
              WebkitTapHighlightColor: 'transparent',
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              pressButton(e.pointerId, b.action);
            }}
            onPointerUp={(e) => releaseButton(e.pointerId)}
            onPointerCancel={(e) => releaseButton(e.pointerId)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {b.label}
          </button>
        ))}

        {/* Expandable row toggle */}
        <button
          type="button"
          data-touch-expand="true"
          aria-label={expanded ? 'Hide extra actions' : 'Show extra actions'}
          aria-expanded={expanded}
          className="pointer-events-auto absolute flex items-center justify-center rounded-full border border-[#d9a441]/40 bg-[#14100d]/35 font-display text-base font-bold text-[#e8ddcb] backdrop-blur-[2px]"
          style={{
            right: 176 - 30 - 40,
            bottom: 176 - 8 - 40,
            width: 40,
            height: 40,
            touchAction: 'none',
            WebkitTapHighlightColor: 'transparent',
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            setExpanded((v) => !v);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          ⋯
        </button>
      </div>

      {/* Expandable extra actions, one compact row above the cluster */}
      {expanded && (
        <div
          className="pointer-events-auto absolute flex items-center gap-1.5"
          style={{
            right: 'calc(env(safe-area-inset-right, 0px) + 14px)',
            bottom: `calc(env(safe-area-inset-bottom, 0px) + ${196 + lift}px)`,
          }}
        >
          {more.map((b) => (
            <button
              key={b.action}
              type="button"
              data-touch-action={b.action}
              aria-label={b.aria}
              className={`flex items-center justify-center rounded-full border font-display text-[10px] font-bold tracking-wider backdrop-blur-[2px] ${
                pressed.has(b.action)
                  ? 'border-[#fbbf24] bg-[#d9a441]/55 text-[#fff7e0]'
                  : 'border-[#d9a441]/40 bg-[#14100d]/45 text-[#e8ddcb]'
              }`}
              style={{
                width: 46,
                height: 46,
                touchAction: 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                pressButton(e.pointerId, b.action);
              }}
              onPointerUp={(e) => releaseButton(e.pointerId)}
              onPointerCancel={(e) => releaseButton(e.pointerId)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
