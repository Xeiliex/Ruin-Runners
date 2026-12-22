export type ControlAction =
  | 'moveLeft'
  | 'moveRight'
  | 'moveUp'
  | 'moveDown'
  | 'jump'
  | 'attack'
  | 'heavy'
  | 'skill'
  | 'aoe'
  | 'ult'
  | 'dash'
  | 'interact'
  | 'heal'
  | 'bell'
  | 'cycleBell'
  | 'linkSwap'
  | 'gear'
  | 'pause';

export type ControlBindings = Record<ControlAction, string>;

export const CONTROL_META: Array<{
  action: ControlAction;
  label: string;
  group: 'Movement' | 'Combat' | 'Party & System';
  gamepadHint: string;
}> = [
  { action: 'moveLeft', label: 'Move Left', group: 'Movement', gamepadHint: 'Left Stick / D-Pad ←' },
  { action: 'moveRight', label: 'Move Right', group: 'Movement', gamepadHint: 'Left Stick / D-Pad →' },
  { action: 'moveUp', label: 'Depth Back (Up Lane)', group: 'Movement', gamepadHint: 'Left Stick / D-Pad ↑' },
  { action: 'moveDown', label: 'Depth Front (Down Lane)', group: 'Movement', gamepadHint: 'Left Stick / D-Pad ↓' },
  { action: 'jump', label: 'Jump / Double Jump', group: 'Movement', gamepadHint: 'A / Cross' },
  { action: 'dash', label: 'Dash / Bell-Step Dodge', group: 'Movement', gamepadHint: 'B / Circle' },
  { action: 'attack', label: 'Light Attack', group: 'Combat', gamepadHint: 'X / Square' },
  { action: 'heavy', label: 'Heavy Branch / Launcher', group: 'Combat', gamepadHint: 'Y / Triangle' },
  { action: 'skill', label: 'Signature Skill', group: 'Combat', gamepadHint: 'RB / R1' },
  { action: 'aoe', label: 'Custom Hero AOE', group: 'Combat', gamepadHint: 'LT / L2' },
  { action: 'ult', label: 'Resonance Ultimate', group: 'Combat', gamepadHint: 'RT / R2' },
  { action: 'bell', label: 'Toll Artificial Bell', group: 'Combat', gamepadHint: 'R3 (Right Stick Press)' },
  { action: 'cycleBell', label: 'Cycle Equipped Bell', group: 'Combat', gamepadHint: 'Back / Select' },
  { action: 'linkSwap', label: 'Link Swap Companion', group: 'Party & System', gamepadHint: 'LB / L1' },
  { action: 'heal', label: 'Use Ration (Heal)', group: 'Party & System', gamepadHint: 'L3 (Left Stick Press)' },
  { action: 'interact', label: 'Interact / Talk / Open Vault', group: 'Party & System', gamepadHint: 'A / Cross near prompt' },
  { action: 'gear', label: 'Stats & Loot Satchel', group: 'Party & System', gamepadHint: 'Back/Select (Camp) · Start → Gear' },
  { action: 'pause', label: 'Pause / Camp Directory', group: 'Party & System', gamepadHint: 'Start / Menu (B = Back, LB/RB = Tabs)' },
];

export const DEFAULT_BINDINGS: ControlBindings = {
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  jump: 'Space',
  attack: 'KeyJ',
  heavy: 'KeyM',
  skill: 'KeyK',
  aoe: 'KeyU',
  ult: 'KeyV',
  dash: 'ShiftLeft',
  interact: 'KeyF',
  heal: 'KeyH',
  bell: 'KeyR',
  cycleBell: 'KeyB',
  linkSwap: 'KeyQ',
  gear: 'KeyI',
  pause: 'Escape',
};

const BINDINGS_KEY = 'aethelgard_bindings_v1';
let cachedBindings: ControlBindings | null = null;

export function loadBindings(): ControlBindings {
  if (cachedBindings) return cachedBindings;
  try {
    const raw = localStorage.getItem(BINDINGS_KEY);
    if (!raw) {
      cachedBindings = { ...DEFAULT_BINDINGS };
      return cachedBindings;
    }
    const parsed = JSON.parse(raw) as Partial<ControlBindings>;
    cachedBindings = { ...DEFAULT_BINDINGS, ...parsed };
    return cachedBindings;
  } catch {
    cachedBindings = { ...DEFAULT_BINDINGS };
    return cachedBindings;
  }
}

export function saveBindings(next: ControlBindings): void {
  cachedBindings = { ...next };
  try {
    localStorage.setItem(BINDINGS_KEY, JSON.stringify(cachedBindings));
  } catch {
    // Ignore storage errors
  }
}

export function resetBindings(): ControlBindings {
  cachedBindings = { ...DEFAULT_BINDINGS };
  try {
    localStorage.removeItem(BINDINGS_KEY);
  } catch {
    // Ignore
  }
  return { ...cachedBindings };
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'AltLeft') return 'L-Alt';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'Space') return 'Space';
  if (code === 'Escape') return 'Esc';
  return code;
}

export interface GamepadSnapshot {
  connected: boolean;
  id: string;
  moveX: number;
  moveZ: number;
  aimX: number;
  aimY: number;
  jumpHeld: boolean;
  justPressed: Set<ControlAction>;
}

const DEADZONE = 0.22;

function applyDeadzone(v: number): number {
  if (Math.abs(v) < DEADZONE) return 0;
  return (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE);
}

/**
 * Lightweight zero-allocation-friendly Gamepad API poller with edge-triggered action presses.
 */
export class GamepadPoller {
  private prevButtons: boolean[] = [];

  public poll(): GamepadSnapshot {
    const justPressed = new Set<ControlAction>();
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { connected: false, id: '', moveX: 0, moveZ: 0, aimX: 0, aimY: 0, jumpHeld: false, justPressed };
    }
    const pads = navigator.getGamepads();
    const gp = pads ? Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) : undefined;
    if (!gp) {
      this.prevButtons = [];
      return { connected: false, id: '', moveX: 0, moveZ: 0, aimX: 0, aimY: 0, jumpHeld: false, justPressed };
    }

    const pressed = (idx: number) => {
      const b = gp.buttons[idx];
      return Boolean(b && (b.pressed || b.value > 0.28));
    };
    const edge = (idx: number) => pressed(idx) && !this.prevButtons[idx];

    let moveX = applyDeadzone(gp.axes[0] ?? 0);
    let moveZ = applyDeadzone(gp.axes[1] ?? 0);
    if (pressed(14)) moveX = -1;
    if (pressed(15)) moveX = 1;
    if (pressed(12)) moveZ = -1;
    if (pressed(13)) moveZ = 1;

    const aimX = applyDeadzone(gp.axes[2] ?? 0);
    const aimY = applyDeadzone(gp.axes[3] ?? 0);

    if (edge(0)) justPressed.add('jump');
    if (edge(1)) justPressed.add('dash');
    if (edge(2)) justPressed.add('attack');
    if (edge(3)) justPressed.add('heavy');
    if (edge(4)) justPressed.add('linkSwap');
    if (edge(5)) justPressed.add('skill');
    if (edge(6)) justPressed.add('aoe');
    if (edge(7)) justPressed.add('ult');
    if (edge(8)) justPressed.add('cycleBell');
    if (edge(9)) justPressed.add('pause');
    if (edge(10)) justPressed.add('heal');
    if (edge(11)) justPressed.add('bell');
    if (edge(0)) justPressed.add('interact');

    this.prevButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.28)));
    return {
      connected: true,
      id: gp.id,
      moveX,
      moveZ,
      aimX,
      aimY,
      jumpHeld: pressed(0),
      justPressed,
    };
  }
}

/**
 * Virtual (touch) input — the third producer into the same action layer
 * keyboard and gamepad feed. TouchControls writes here; GameEngine and
 * CampEngine poll it next to GamepadPoller and route the actions through
 * exactly the same buffers/handlers. No parallel gameplay logic.
 *
 * Movement is analog (joystick vector, -1..1, deadzoned by the writer).
 * Buttons queue edge-triggered presses that the next engine poll consumes,
 * plus a held set for jump-hold / drop-through checks.
 */
export class VirtualInput {
  /** True once any touch input has been used (for hint labels). */
  public active = false;
  public moveX = 0;
  public moveZ = 0;
  private held = new Set<ControlAction>();
  private queued = new Set<ControlAction>();

  public setMove(x: number, z: number): void {
    if (x !== 0 || z !== 0) this.active = true;
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveZ = Math.max(-1, Math.min(1, z));
  }

  public press(action: ControlAction): void {
    this.active = true;
    if (!this.held.has(action)) this.queued.add(action);
    this.held.add(action);
  }

  public release(action: ControlAction): void {
    this.held.delete(action);
  }

  public isHeld(action: ControlAction): boolean {
    return this.held.has(action);
  }

  /** Edge-triggered presses since last poll; consumed by the caller. */
  public consumeJustPressed(): Set<ControlAction> {
    const out = this.queued;
    this.queued = new Set<ControlAction>();
    return out;
  }

  public reset(): void {
    this.moveX = 0;
    this.moveZ = 0;
    this.held.clear();
    this.queued.clear();
  }
}

/** Singleton written by TouchControls, polled by both engines. */
export const touchInput = new VirtualInput();
