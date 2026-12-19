import { useEffect, useState } from 'react';

export interface LoadingScreenProps {
  title: string;
  subtitle?: string;
  progress: number; // 0..1
  statusText?: string;
}

const LORE_WHISPERS = [
  'Once rung loudly, every Bell within a hundred leagues answers with a faint sympathetic hum.',
  'Five lesser Bells forged as a harmonic cage — five to hold two asleep.',
  'Salt-damp linen muffles close-range bronze hum; only lead-lined chests hide resonance from distant Archives.',
  'Artificial Bells cast by frontier Brasswrights crack and shatter on a single toll.',
  'Every ringing scars local reality — cracking masonry, stirring storms, or thinning the dark.',
  'Bell-Step through an incoming strike at the last instant to open a Counter-Riposte window.',
];

export function LoadingScreen({
  title,
  subtitle,
  progress,
  statusText = 'Tuning bronze harmonics...',
}: LoadingScreenProps) {
  const [tip] = useState(
    () => LORE_WHISPERS[Math.floor(Math.random() * LORE_WHISPERS.length)]
  );
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const spin = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setAngle((a) => (a + dt * 26) % 360);
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pct = Math.max(4, Math.min(100, Math.round(progress * 100)));

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-gradient-to-b from-[#07090f] via-[#111420] to-[#0b0907] text-[#f5efe6] p-6 sm:p-10 select-none overflow-hidden"
    >
      {/* Subtle radial Stillbell amber aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(217,164,65,0.16) 0%, rgba(30,24,18,0.08) 38%, rgba(5,6,10,0.88) 100%)',
        }}
      />

      {/* Top Tag */}
      <div className="relative z-10 text-[10px] sm:text-[11px] font-mono tracking-[0.38em] uppercase text-[#c8a156]/85">
        Tactics Bell · Ruin-Runners of Aressia
      </div>

      {/* Center Rotating Brasswright Harmonic Seal & Destination Name */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-lg space-y-5">
        <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="w-full h-full drop-shadow-[0_0_24px_rgba(217,164,65,0.35)]"
          >
            <g transform={`rotate(${angle} 60 60)`}>
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="rgba(217,164,65,0.45)"
                strokeWidth="1.2"
                strokeDasharray="6 4"
              />
              <circle
                cx="60"
                cy="60"
                r="41"
                fill="none"
                stroke="rgba(235,196,110,0.28)"
                strokeWidth="1"
              />
              {/* Five-Point Harmonic Cage ("Five to Hold Two") */}
              <polygon
                points="60,19 84,93 21,47 99,47 36,93"
                fill="none"
                stroke="rgba(217,164,65,0.38)"
                strokeWidth="1"
              />
            </g>
            {/* Central Cast-Bronze Stillbell Silhouette */}
            <path
              d="M50 38 Q60 28 70 38 Q73 56 81 74 Q60 80 39 74 Q47 56 50 38 Z"
              fill="rgba(217,164,65,0.22)"
              stroke="#eab308"
              strokeWidth="1.8"
            />
            <circle cx="60" cy="79" r="3.6" fill="#fbbf24" />
          </svg>
        </div>

        <div className="space-y-1.5">
          {subtitle && (
            <div className="text-xs font-mono tracking-[0.22em] uppercase text-[#d9a441]">
              {subtitle}
            </div>
          )}
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[0.08em] text-[#faf4ea]">
            {title}
          </h2>
        </div>

        {/* Progress Track */}
        <div className="w-64 sm:w-80 space-y-2 pt-1">
          <div className="h-1.5 w-full rounded-full bg-[#1c1814] border border-[#3d3124] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#b47b22] via-[#fbbf24] to-[#fef08a] transition-[width] duration-150 ease-out shadow-[0_0_12px_rgba(251,191,36,0.75)]"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#a89b88]">
            <span>{statusText}</span>
            <span className="text-[#fbbf24] tabular-nums">{pct}%</span>
          </div>
        </div>
      </div>

      {/* Bottom Lore Whisper */}
      <p className="relative z-10 max-w-xl text-center text-xs sm:text-sm italic text-[#b8aa97]/90 leading-relaxed">
        &ldquo;{tip}&rdquo;
      </p>
    </div>
  );
}
