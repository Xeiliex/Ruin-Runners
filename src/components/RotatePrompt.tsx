import { useDeviceCapabilities } from '../game/device';

/**
 * Portrait gate for touch devices. Ruin-Runners is landscape-first:
 * portrait camp truncates the HUD and pushes Alina off-frame, so touch
 * players in portrait get this themed prompt instead of a broken layout.
 * Dismisses itself the moment the device turns landscape. Desktop narrow
 * windows are unaffected (touch capability required, or ?device=touch).
 */
export function RotatePrompt() {
  const device = useDeviceCapabilities();
  if (!device.touch || device.orientation !== 'portrait') return null;

  return (
    <div
      data-rotate-prompt="true"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate your device"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#120f0d] px-6 text-[#f5efe6]"
      style={{ touchAction: 'none' }}
    >
      <div className="w-full max-w-sm rounded-lg border border-[#d9a441]/40 bg-[#1b1611] px-8 py-10 text-center shadow-[0_0_60px_rgba(217,164,65,0.12)]">
        <div
          aria-hidden="true"
          className="mx-auto mb-6 flex h-20 w-20 items-center justify-center"
        >
          <div className="flex h-16 w-9 animate-[rotateHint_2.4s_ease-in-out_infinite] items-center justify-center rounded-md border-2 border-[#d9a441]">
            <div className="h-1.5 w-1.5 rotate-45 bg-[#fbbf24] shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
          </div>
        </div>
        <style>{`@keyframes rotateHint { 0%, 25% { transform: rotate(0deg); } 55%, 85% { transform: rotate(90deg); } 100% { transform: rotate(90deg); } }`}</style>
        <p className="font-[Cinzel,serif] text-sm tracking-[0.35em] text-[#d9a441] uppercase">
          Tactics Bell
        </p>
        <h1 className="mt-2 font-[Cinzel,serif] text-3xl font-bold">Turn the Bell Sideways</h1>
        <p className="mt-5 text-base leading-relaxed text-[#e8ddcb]">
          The ruins of Aressia run wide, not tall. Rotate your device to landscape
          and the way in will open.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#b8a98f]">
          Your save is safe — nothing is lost by turning.
        </p>
      </div>
    </div>
  );
}
