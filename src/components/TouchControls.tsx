import { useEffect, useRef, useState } from 'react';
import { touchInput, type ControlAction } from '../game/controls';
import { useDeviceCapabilities } from '../game/device';

/**
 * On-screen touch controls: left virtual joystick + right action cluster.
 *
 * Writes into `touchInput` (game/controls.ts), which GameEngine and
 * CampEngine poll beside the gamepad — same ControlAction layer, same
 * buffers, no parallel gameplay logic. Menus stay tap-native; this layer
 * only exists during camp/combat and only on touch devices
 * (or ?device=touch). Multi-touch via pointer events with per-pointer
 * capture, so move + attack simultaneously works.
 *
 * Mapping (core actions; the CombatHud dock stays tappable for the rest):
 *   Joystick      moveLeft/Right/Up/Down (analog)
 *   ATK           attack        HVY  heavy        SKL  skill
 *   JMP           jump          DASH dash         USE  interact
 *   BELL          bell (combat) SWAP linkSwap     HEAL heal (combat)
 *   ❚❚ / ☰        pause / directory via callback (App/TownHub own screens)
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
}

const COMBAT_BUTTONS: TouchButton[] = [
  { action: 'attack', label: 'ATK', aria: 'Light attack', x: 64, y: 64, size: 68, accent: true },
  { action: 'jump', label: 'JMP', aria: 'Jump', x: 140, y: 92, size: 58 },
  { action: 'dash', label: 'DASH', aria: 'Dash / dodge', x: 8, y: 108, size: 56 },
  { action: 'heavy', label: 'HVY', aria: 'Heavy attack', x: 92, y: 6, size: 56 },
  { action: 'skill', label: 'SKL', aria: 'Signature skill', x: 156, y: 28, size: 52 },
  { action: 'interact', label: 'USE', aria: 'Interact', x: 168, y: 148, size: 52 },
  { action: 'bell', label: 'BELL', aria: 'Toll artificial bell', x: 28, y: 176, size: 48 },
  { action: 'linkSwap', label: 'SWAP', aria: 'Link swap companion', x: 92, y: 172, size: 48 },
  { action: 'heal', label: 'HEAL', aria: 'Use ration', x: -34, y: 52, size: 48 },
];

const CAMP_BUTTONS: TouchButton[] = [
  { action: 'interact', label: 'USE', aria: 'Talk / open station', x: 84, y: 72, size: 68, accent: true },
  { action: 'jump', label: 'JMP', aria: 'Jump', x: 152, y: 104, size: 58 },
  { action: 'dash', label: 'DASH', aria: 'Dash', x: 24, y: 124, size: 56 },
  { action: 'attack', label: 'ATK', aria: 'Sparring attack', x: 104, y: 8, size: 56 },
  { action: 'linkSwap', label: 'SWAP', aria: 'Swap lead hero', x: 172, y: 36, size: 52 },
];

const JOYSTICK_RADIUS = 52;
const DEADZONE = 0.14;

export function TouchControls({
  variant,
  onPause,
}: {
  variant: 'camp' | 'combat';
  onPause?: () => void;
}) {
  const device = useDeviceCapabilities();
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [pressed, setPressed] = useState<ReadonlySet<ControlAction>>(new Set());
  const stickPointer = useRef<number | null>(null);
  const stickBase = useRef<HTMLDivElement | null>(null);
  const buttonPointers = useRef(new Map<number, ControlAction>());

  // Never leave virtual input stuck when unmounting (modal opens, screen change).
  useEffect(() => {
    return () => {
      touchInput.reset();
    };
  }, []);

  if (!device.touch || device.orientation === 'portrait') return null;

  const buttons = variant === 'combat' ? COMBAT_BUTTONS : CAMP_BUTTONS;
  // Combat HUD action dock sits along the bottom edge; lift the cluster clear of it.
  const lift = variant === 'combat' ? 58 : 0;

  const updateStick = (clientX: number, clientY: number) => {
    const base = stickBase.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > JOYSTICK_RADIUS) {
      dx = (dx / len) * JOYSTICK_RADIUS;
      dy = (dy / len) * JOYSTICK_RADIUS;
    }
    setKnob({ x: dx, y: dy });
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
    setKnob({ x: 0, y: 0 });
    touchInput.setMove(0, 0);
  };

  const pressButton = (pointerId: number, action: ControlAction) => {
    buttonPointers.current.set(pointerId, action);
    touchInput.press(action);
    setPressed(new Set(buttonPointers.current.values()));
  };

  const releaseButton = (pointerId: number) => {
    const action = buttonPointers.current.get(pointerId);
    if (!action) return;
    buttonPointers.current.delete(pointerId);
    if (!Array.from(buttonPointers.current.values()).includes(action)) {
      touchInput.release(action);
    }
    setPressed(new Set(buttonPointers.current.values()));
  };

  return (
    <div
      data-touch-controls="true"
      className="pointer-events-none fixed inset-0 z-30 select-none"
      style={{ touchAction: 'none' }}
      aria-label="Touch controls"
    >
      {/* Left virtual joystick */}
      <div
        ref={stickBase}
        data-touch-joystick="true"
        role="slider"
        aria-label="Move"
        aria-valuetext={`x ${touchInput.moveX.toFixed(2)}, z ${touchInput.moveZ.toFixed(2)}`}
        className="pointer-events-auto absolute rounded-full border border-[#d9a441]/45 bg-[#14100d]/45 backdrop-blur-[2px]"
        style={{
          left: 'calc(env(safe-area-inset-left, 0px) + 22px)',
          bottom: `calc(env(safe-area-inset-bottom, 0px) + ${26 + lift}px)`,
          width: 132,
          height: 132,
          touchAction: 'none',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointer.current = e.pointerId;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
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
      >
        <div
          className="absolute rounded-full border border-[#fbbf24]/70 bg-[#2a2118]/80 shadow-[0_0_18px_rgba(217,164,65,0.35)]"
          style={{
            width: 56,
            height: 56,
            left: `calc(50% - 28px + ${knob.x}px)`,
            top: `calc(50% - 28px + ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right action cluster */}
      <div
        className="absolute"
        style={{
          right: 'calc(env(safe-area-inset-right, 0px) + 18px)',
          bottom: `calc(env(safe-area-inset-bottom, 0px) + ${18 + lift}px)`,
          width: 232,
          height: 232,
        }}
      >
        {buttons.map((b) => (
          <button
            key={b.action}
            type="button"
            data-touch-action={b.action}
            aria-label={b.aria}
            className={`pointer-events-auto absolute flex items-center justify-center rounded-full border font-display font-bold tracking-wider backdrop-blur-[2px] transition-colors ${
              pressed.has(b.action)
                ? 'border-[#fbbf24] bg-[#d9a441]/55 text-[#fff7e0]'
                : b.accent
                  ? 'border-[#d9a441]/80 bg-[#2a2118]/65 text-[#fde68a]'
                  : 'border-[#d9a441]/45 bg-[#14100d]/50 text-[#e8ddcb]'
            }`}
            style={{
              right: 232 - b.x - b.size,
              bottom: 232 - b.y - b.size,
              width: b.size,
              height: b.size,
              fontSize: b.size >= 64 ? 14 : 11,
              touchAction: 'none',
              WebkitTapHighlightColor: 'transparent',
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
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

      {/* Pause / directory — screen state is owned by App/TownHub, not the engine */}
      {onPause && (
        <button
          type="button"
          data-touch-action="pause"
          aria-label={variant === 'combat' ? 'Pause' : 'Camp directory'}
          className="pointer-events-auto absolute flex items-center justify-center rounded-full border border-[#d9a441]/55 bg-[#14100d]/60 font-display text-sm font-bold text-[#fde68a] backdrop-blur-[2px]"
          style={{
            right: 'calc(env(safe-area-inset-right, 0px) + 16px)',
            top: 'calc(env(safe-area-inset-top, 0px) + 64px)',
            width: 48,
            height: 48,
            touchAction: 'none',
            WebkitTapHighlightColor: 'transparent',
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            onPause();
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          ❚❚
        </button>
      )}
    </div>
  );
}
