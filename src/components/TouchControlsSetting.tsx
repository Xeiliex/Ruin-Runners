import {
  saveTouchControlsSetting,
  useDeviceCapabilities,
  type TouchControlsSetting as Setting,
} from '../game/device';

/**
 * Auto / On / Off segmented control for on-screen touch controls.
 * Used in Controls & Saves and the pause menu so the toggle is always
 * reachable by tap, no keyboard required. Auto follows platform
 * detection; ?device=touch|desktop overrides per-load for testing.
 */
export function TouchControlsSetting() {
  const device = useDeviceCapabilities();
  const options: Array<{ id: Setting; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: 'on', label: 'On' },
    { id: 'off', label: 'Off' },
  ];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#faf4ea]">Touch Controls</div>
        <div className="text-[11px] text-[#a89b88]">
          {device.override
            ? `Testing override active (?device=${device.override})`
            : device.touchControlsSetting === 'auto'
              ? `Auto: ${device.touchControlsActive ? 'on for this device' : 'off for this device'}`
              : device.touchControlsActive
                ? 'On-screen joystick and buttons shown'
                : 'Hidden — menus still work by tap'}
        </div>
      </div>
      <div
        role="group"
        aria-label="Touch controls"
        className="flex items-center gap-0.5 rounded-md border border-[#45382c] bg-[#120e0b] p-0.5"
      >
        {options.map((opt) => {
          const active = device.touchControlsSetting === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-touch-setting={opt.id}
              aria-pressed={active}
              onClick={() => saveTouchControlsSetting(opt.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                active
                  ? 'bg-[#d9a441] text-[#140f0b]'
                  : 'text-[#a89b88] hover:text-[#faf4ea]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Small re-enable affordance shown in camp/combat only when the player
 * is on a touch device but touch controls are off — one tap turns them
 * back on without hunting through menus. Turning them off lives in the
 * pause menu / Controls & Saves, so active play stays uncluttered.
 */
export function TouchSettingChip() {
  const device = useDeviceCapabilities();
  if (!device.touch || device.touchControlsActive || device.orientation === 'portrait') {
    return null;
  }
  return (
    <button
      type="button"
      data-touch-setting-chip="true"
      aria-label="Turn touch controls on"
      onClick={() => saveTouchControlsSetting('on')}
      className="fixed left-1/2 top-2 z-40 -translate-x-1/2 rounded-full border border-[#d9a441]/50 bg-[#14100d]/70 px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-[#fde68a] backdrop-blur-[2px]"
      style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
    >
      TOUCH OFF · TAP TO ENABLE
    </button>
  );
}
