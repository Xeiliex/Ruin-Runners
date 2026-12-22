import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Settings2, Share, Volume2, VolumeX, X } from 'lucide-react';
import { FullscreenButton } from './FullscreenButton';
import { dismissIosHint, iosHintDismissed, isIosLike, isStandalone } from '../game/fullscreen';
import { STAGES } from '../game/data';
import { sound } from '../game/sound';
import { createTitleSalute, TITLE_SALUTE_EVENT } from '../game/titleSalute';
import type { SaveData } from '../game/types';
import { useDeviceCapabilities } from '../game/device';

interface TitleScreenProps {
  existingSave: SaveData | null;
  muted: boolean;
  menuBlocked?: boolean;
  onToggleMute: () => void;
  onOpenControls: (tab?: 'controls' | 'saves') => void;
  onStartOrContinue: () => void;
  onStartTraining: () => void;
  onQuickPlayStage1: () => void;
  onResetSave: () => void;
}

interface MenuItem {
  id: 'continue' | 'training' | 'raid' | 'controls' | 'reset';
  label: string;
  hint?: string;
}

export function TitleScreen({
  existingSave,
  muted,
  menuBlocked = false,
  onToggleMute,
  onOpenControls,
  onStartOrContinue,
  onStartTraining,
  onQuickPlayStage1,
  onResetSave,
}: TitleScreenProps) {
  const device = useDeviceCapabilities();
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [audioActive, setAudioActive] = useState(() => sound.isAudioActive());
  const [saluteVisible, setSaluteVisible] = useState(false);
  // iOS has no element fullscreen; Add to Home Screen is the route.
  // One dismissible hint, persisted, never nags (see fullscreen.ts).
  const [iosHintVisible, setIosHintVisible] = useState(
    () => isIosLike() && !isStandalone() && !iosHintDismissed(),
  );
  const saluteRef = useRef(createTitleSalute());
  const saluteTimer = useRef<number | undefined>(undefined);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const saluteEnabled = !menuBlocked && !confirmReset;

  useEffect(() => {
    const rhythm = saluteRef.current;
    rhythm.reset();
    if (!saluteEnabled) {
      setSaluteVisible(false);
      return;
    }
    const el = menuRef.current;
    const show = () => {
      window.clearTimeout(saluteTimer.current);
      setSaluteVisible(true);
      saluteTimer.current = window.setTimeout(() => setSaluteVisible(false), 6500);
    };
    el?.addEventListener(TITLE_SALUTE_EVENT, show);
    window.addEventListener('blur', rhythm.reset);
    window.addEventListener('pointerdown', rhythm.reset);
    document.addEventListener('visibilitychange', rhythm.reset);
    return () => {
      rhythm.reset();
      window.clearTimeout(saluteTimer.current);
      el?.removeEventListener(TITLE_SALUTE_EVENT, show);
      window.removeEventListener('blur', rhythm.reset);
      window.removeEventListener('pointerdown', rhythm.reset);
      document.removeEventListener('visibilitychange', rhythm.reset);
    };
  }, [saluteEnabled]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setAudioActive(sound.isAudioActive());
    return sound.onAudioStateChange(() => {
      setAudioActive(sound.isAudioActive());
    });
  }, [muted]);

  const menuItems = useMemo<MenuItem[]>(() => {
    const items: MenuItem[] = [
      {
        id: 'continue',
        label: existingSave ? 'Enter Salvage Camp' : 'Begin Journey',
      },
      {
        id: 'training',
        label: 'Training Grounds',
        hint: 'Learn Combos & Controls',
      },
      {
        id: 'raid',
        label: 'Quick Raid',
        hint: 'Mossbound Tollhouse',
      },
      {
        id: 'controls',
        label: 'Controls & Saves',
      },
    ];
    if (existingSave) {
      items.push({ id: 'reset', label: 'Erase Save' });
    }
    return items;
  }, [existingSave]);

  const executeItem = (id: MenuItem['id']) => {
    if (id === 'continue') onStartOrContinue();
    else if (id === 'training') onStartTraining();
    else if (id === 'raid') onQuickPlayStage1();
    else if (id === 'controls') onOpenControls('saves');
    else if (id === 'reset') setConfirmReset(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (menuBlocked) return;
      if (confirmReset) {
        if (e.code === 'Escape') setConfirmReset(false);
        return;
      }
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
          (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]'))) {
        saluteRef.current.reset();
        return;
      }
      if (!e.repeat && saluteRef.current.press(e.code, performance.now()).complete) {
        e.preventDefault();
        menuRef.current?.dispatchEvent(new Event(TITLE_SALUTE_EVENT));
        return;
      }
      if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        return;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % menuItems.length);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + menuItems.length) % menuItems.length);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        executeItem(menuItems[activeIdx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Atmospheric Tactics Bell live canvas: rain streaks, misty mountains, drifting embers & rotating Brasswright ring
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);

    const rain = Array.from({ length: 115 }, () => ({
      x: Math.random() * 1800,
      y: Math.random() * 1000,
      len: 14 + Math.random() * 22,
      spd: 520 + Math.random() * 280,
      a: 0.08 + Math.random() * 0.14,
    }));

    const embers = Array.from({ length: 34 }, () => ({
      x: Math.random() * 1800,
      y: Math.random() * 1000,
      r: 1 + Math.random() * 2.1,
      vy: 14 + Math.random() * 26,
      vx: -6 + Math.random() * 18,
      ph: Math.random() * Math.PI * 2,
    }));

    // Real-time acoustic bell pulses queued from the WebAudio sequencer
    interface BellRipple {
      bornMs: number;
      intensity: number;
      isGreat: boolean;
    }
    const ripples: BellRipple[] = [];
    let bellGlowBoost = 0;

    const unsubBell = sound.onBellPulse((ev) => {
      if (ev.instrument === 'greatBell' || ev.instrument === 'carillonBell') {
        ripples.push({
          bornMs: ev.atPerfMs,
          intensity: ev.intensity,
          isGreat: ev.instrument === 'greatBell',
        });
        if (ripples.length > 14) ripples.shift();
      }
    });

    let last = performance.now();
    let t = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;

      // Deep slate-indigo rain sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#07090f');
      sky.addColorStop(0.45, '#111524');
      sky.addColorStop(0.78, '#1e1b24');
      sky.addColorStop(1, '#120e0c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm amber glow behind the central Stillbell crest
      const cx = w * 0.5;
      const cy = h * 0.34;
      const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.36);
      halo.addColorStop(0, 'rgba(217, 164, 65, 0.22)');
      halo.addColorStop(0.35, 'rgba(130, 88, 42, 0.09)');
      halo.addColorStop(1, 'rgba(10, 12, 18, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Distant Alderbrook Ridge mountain silhouette
      ctx.fillStyle = '#0d1019';
      ctx.beginPath();
      ctx.moveTo(0, h);
      const ridgePts = [
        [0, 0.72],
        [0.12, 0.62],
        [0.24, 0.68],
        [0.37, 0.56],
        [0.5, 0.63],
        [0.64, 0.53],
        [0.77, 0.66],
        [0.9, 0.58],
        [1, 0.7],
      ];
      for (const [rx, ry] of ridgePts) ctx.lineTo(rx * w, ry * h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Foreground low fog mist
      const mist = ctx.createLinearGradient(0, h * 0.55, 0, h);
      mist.addColorStop(0, 'rgba(30, 34, 48, 0)');
      mist.addColorStop(0.6, 'rgba(38, 40, 52, 0.28)');
      mist.addColorStop(1, 'rgba(12, 10, 9, 0.85)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);

      // Rotating Brasswright Five-Point Harmonic Cage ("FIVE TO HOLD TWO")
      const rad = Math.min(w, h) * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.045);
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.16)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(217, 164, 65, 0.1)';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // Pentagram harmonic lattice
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const ang = (i * 2 * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * rad * 0.78;
        const py = Math.sin(ang) * rad * 0.78;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Outer compass ticks
      for (let k = 0; k < 20; k++) {
        const ang = (k / 20) * Math.PI * 2;
        const inner = k % 5 === 0 ? rad * 0.91 : rad * 0.955;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang) * rad * 1.03, Math.sin(ang) * rad * 1.03);
        ctx.stroke();
      }
      ctx.restore();

      // Expanding acoustic bronze resonance rings synchronized to actual bell strikes
      let peakGlow = 0;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const ageSec = (now - rp.bornMs) / 1000;
        if (ageSec < 0) continue; // Scheduled slightly ahead by lookahead sequencer
        const lifeSec = rp.isGreat ? 3.4 : 1.7;
        if (ageSec >= lifeSec) {
          ripples.splice(i, 1);
          continue;
        }
        const prog = ageSec / lifeSec;
        const fade = Math.pow(1 - prog, 1.8) * rp.intensity;
        if (rp.isGreat) {
          peakGlow = Math.max(peakGlow, fade * 0.48);
        } else {
          peakGlow = Math.max(peakGlow, fade * 0.22);
        }
        const ringRad = rad * (0.28 + prog * (rp.isGreat ? 1.55 : 0.92));
        ctx.save();
        ctx.strokeStyle = rp.isGreat
          ? `rgba(235, 188, 92, ${fade * 0.42})`
          : `rgba(248, 220, 148, ${fade * 0.24})`;
        ctx.lineWidth = rp.isGreat ? 2.1 * (1 - prog * 0.5) : 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, ringRad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      bellGlowBoost += (peakGlow - bellGlowBoost) * Math.min(1, dt * 10);

      // Faint iconic Stillbell silhouette resting inside the harmonic ring
      ctx.save();
      ctx.translate(cx, cy);
      const bellPulse = Math.min(0.85, 0.22 + Math.sin(t * 1.1) * 0.05 + bellGlowBoost);
      ctx.fillStyle = `rgba(217, 164, 65, ${bellPulse * 0.28})`;
      ctx.strokeStyle = `rgba(235, 196, 110, ${bellPulse})`;
      ctx.lineWidth = 1.6 + bellGlowBoost * 1.4;
      const bs = rad * 0.42;
      ctx.beginPath();
      ctx.moveTo(-bs * 0.34, -bs * 0.75);
      ctx.quadraticCurveTo(0, -bs * 1.05, bs * 0.34, -bs * 0.75);
      ctx.quadraticCurveTo(bs * 0.42, -bs * 0.05, bs * 0.72, bs * 0.56);
      ctx.quadraticCurveTo(0, bs * 0.72, -bs * 0.72, bs * 0.56);
      ctx.quadraticCurveTo(-bs * 0.42, -bs * 0.05, -bs * 0.34, -bs * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Clapper
      ctx.beginPath();
      ctx.arc(0, bs * 0.68, bs * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Diagonal drifting rain
      ctx.strokeStyle = 'rgba(186, 208, 240, 0.22)';
      ctx.lineWidth = 1;
      for (const d of rain) {
        d.y += d.spd * dt;
        d.x -= d.spd * 0.18 * dt;
        if (d.y > h + 30) {
          d.y = -30;
          d.x = Math.random() * (w + 260);
        }
        ctx.globalAlpha = d.a;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.2, d.y + d.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Rising warm bronze ember motes
      for (const em of embers) {
        em.y -= em.vy * dt;
        em.x += (em.vx + Math.sin(t * 1.4 + em.ph) * 10) * dt;
        if (em.y < -12) {
          em.y = h + 12;
          em.x = Math.random() * w;
        }
        const a = 0.22 + Math.sin(t * 2.5 + em.ph) * 0.16;
        ctx.fillStyle = `rgba(251, 191, 36, ${Math.max(0.05, a)})`;
        ctx.beginPath();
        ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      unsubBell();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      ref={menuRef}
      data-title-rhythm={saluteEnabled ? "true" : undefined}
      data-gamepad-ui="true"
      className="relative h-dvh w-screen overflow-hidden bg-[#07090f] text-[#f5efe6] flex flex-col justify-between select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Subtle cinematic vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 42%, rgba(5,6,10,0.72) 100%)',
        }}
      />

      {/* Minimal Top-Right Utility Controls */}
      <header className="relative z-10 flex items-center justify-end gap-2 px-5 py-4 sm:px-8 [@media(max-height:500px)]:py-2 pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] [@media(max-height:500px)]:pt-[max(0.5rem,env(safe-area-inset-top))]">
        <FullscreenButton />
        <button
          type="button"
          onClick={() => onOpenControls('saves')}
          title="Controls, Gamepad & Save Slots"
          className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono tracking-wide text-[#d6cab8] hover:text-[#fef3c7] bg-[#0e1018]/75 hover:bg-[#191d2b]/85 border border-[#3a3632]/75 hover:border-[#d9a441]/70 rounded transition-colors backdrop-blur-sm"
        >
          <Settings2 className="w-3.5 h-3.5 text-[#d9a441]" />
          <span className="hidden sm:inline">Controls &amp; Saves</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!muted && !audioActive) {
              sound.unlockAudio();
            } else {
              onToggleMute();
            }
          }}
          aria-label={muted ? 'Unmute audio' : audioActive ? 'Mute audio' : 'Start title theme audio'}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono tracking-wide rounded transition-colors backdrop-blur-sm border ${
            !muted && !audioActive
              ? 'text-[#fef3c7] bg-[#1d1810]/85 border-[#d9a441]/80 hover:bg-[#2a2216]/90 shadow-[0_0_16px_rgba(217,164,65,0.22)]'
              : 'text-[#d6cab8] hover:text-[#fef3c7] bg-[#0e1018]/75 hover:bg-[#191d2b]/85 border-[#3a3632]/75 hover:border-[#d9a441]/70'
          }`}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#d9a441]" />}
          <span className="hidden sm:inline">
            {muted ? 'Muted' : audioActive ? 'Audio' : 'Play Theme'}
          </span>
        </button>
      </header>

      {/* Centered Iconic Tactics Bell Wordmark & Clean Vertical JRPG Menu */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-6 text-center -mt-4 [@media(max-height:500px)]:mt-0 [@media(max-height:500px)]:py-1">
        <div className="space-y-2.5 [@media(max-height:500px)]:space-y-1">
          <div className="text-[10px] sm:text-[11px] font-mono tracking-[0.38em] uppercase text-[#c8a156]/90">
            Aressia · Five to Hold Two
          </div>

          <h1
            className="font-display text-5xl sm:text-7xl lg:text-[5.25rem] [@media(max-height:500px)]:text-4xl font-bold tracking-[0.12em] uppercase text-[#f8f1e4] drop-shadow-[0_6px_30px_rgba(0,0,0,0.85)]"
          >
            Tactics Bell
          </h1>

          {/* Refined Brass Divider Rule with Center Diamond Sigil */}
          <div className="flex items-center justify-center gap-3 pt-1">
            <div className="h-px w-20 sm:w-32 bg-gradient-to-r from-transparent to-[#d9a441]/80" />
            <div className="w-2 h-2 rotate-45 bg-[#d9a441] shadow-[0_0_10px_rgba(217,164,65,0.8)]" />
            <div className="h-px w-20 sm:w-32 bg-gradient-to-l from-transparent to-[#d9a441]/80" />
          </div>

          <p className="font-display text-sm sm:text-lg [@media(max-height:500px)]:text-xs tracking-[0.26em] uppercase text-[#d8cbb5]/90 pt-0.5">
            Ruin-Runners of Aressia
          </p>
        </div>

        {/* Clean Minimal Vertical JRPG Menu */}
        <nav className="mt-10 sm:mt-12 [@media(max-height:500px)]:mt-3 w-full max-w-xs space-y-1.5 [@media(max-height:500px)]:space-y-1" aria-label="Main Menu">
          {!confirmReset ? (
            menuItems.map((item, idx) => {
              const active = idx === activeIdx;
              const isReset = item.id === 'reset';
              return (
                <button
                  key={item.id}
                  type="button"
                  data-gamepad-autofocus={idx === 0 ? 'true' : undefined}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => setActiveIdx(idx)}
                  onClick={() => executeItem(item.id)}
                  className={`w-full group flex items-center justify-center gap-2.5 py-2.5 [@media(max-height:500px)]:py-1.5 px-4 rounded transition-all ${
                    active
                      ? isReset
                        ? 'text-[#fca5a5] bg-[#2a1212]/45 border border-[#7f1d1d]/70'
                        : 'text-[#fef3c7] bg-[#1e1a14]/65 border border-[#d9a441]/60 shadow-[0_0_24px_rgba(217,164,65,0.12)]'
                      : isReset
                        ? 'text-[#9e8d7c] hover:text-[#f87171] border border-transparent'
                        : 'text-[#cfc3ae] hover:text-[#faf4ea] border border-transparent'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rotate-45 transition-all ${
                      active
                        ? isReset
                          ? 'bg-[#ef4444] opacity-100 scale-100'
                          : 'bg-[#fbbf24] opacity-100 scale-100 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                        : 'opacity-0 scale-50'
                    }`}
                  />
                  <span className="font-display text-sm sm:text-base tracking-[0.14em] uppercase">
                    {item.label}
                  </span>
                  {item.hint && (
                    <span className="hidden sm:inline [@media(max-height:500px)]:hidden text-[10px] font-mono text-[#a89b88] tracking-normal normal-case">
                      ({item.hint})
                    </span>
                  )}
                  <span
                    className={`w-1.5 h-1.5 rotate-45 transition-all ${
                      active ? 'opacity-0' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })
          ) : (
            <div className="p-4 rounded-lg bg-[#1d1212]/90 border border-[#7f1d1d] space-y-3 backdrop-blur-sm">
              <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#fca5a5]">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Erase current save slot?</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                    setActiveIdx(0);
                  }}
                  className="px-4 py-1.5 text-xs font-semibold bg-[#dc2626] hover:bg-[#ef4444] text-white rounded transition-colors"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  data-gamepad-back="true"
                  data-gamepad-autofocus="true"
                  onClick={() => setConfirmReset(false)}
                  className="px-4 py-1.5 text-xs text-[#d6cab8] hover:text-white bg-[#241b1a] border border-[#4a3535] rounded transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </nav>
      </main>

      <div role="status" aria-live="polite" className="absolute inset-x-4 bottom-14 z-20 flex justify-center pointer-events-none">
        {saluteVisible && (
          <div className="max-w-sm rounded border border-[#d9a441]/70 bg-[#15120f]/95 px-5 py-3 text-center shadow-[0_0_24px_rgba(217,164,65,0.18)]">
            <div className="font-display text-sm tracking-widest uppercase text-[#e7bf71]">A familiar rhythm</div>
            <p className="mt-1 text-xs text-[#d8cbb5]">Thirty lives? One will do, ruin-runner.</p>
          </div>
        )}
      </div>

      {iosHintVisible && device.touch && (
        <div className="absolute inset-x-0 bottom-12 z-20 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2.5 max-w-md rounded border border-[#d9a441]/60 bg-[#15120f]/95 px-3.5 py-2 text-left shadow-[0_0_24px_rgba(217,164,65,0.15)]">
            <Share className="w-4 h-4 shrink-0 text-[#d9a441]" />
            <p className="text-[11px] leading-snug text-[#d8cbb5]">
              For fullscreen, tap <span className="text-[#fef3c7] font-semibold">Share → Add to Home Screen</span>,
              then launch Ruin Runners from its icon.
            </p>
            <button
              type="button"
              aria-label="Dismiss fullscreen hint"
              onClick={() => {
                dismissIosHint();
                setIosHintVisible(false);
              }}
              className="shrink-0 p-1 text-[#a89b88] hover:text-[#fef3c7] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Quiet Bottom Whisper */}
      <footer className="relative z-10 flex items-center justify-between gap-4 px-5 py-3.5 sm:px-8 [@media(max-height:500px)]:py-2 text-[11px] font-mono text-[#8f8374]">
        <div className="truncate">
          {existingSave ? (
            <span>
              Party Lv.{existingSave.level} · {existingSave.gold.toLocaleString()} Silver ·{' '}
              {existingSave.relicsFound.length}/{STAGES.length} Relics
            </span>
          ) : (
            <span>Before Alderbrook Ridge</span>
          )}
        </div>
        <div className="shrink-0 tracking-wider uppercase text-[#b8aa97]/80">
          {device.touch ? 'Tap to Begin' : device.gamepad ? 'A to Begin' : 'Enter to Begin'}
        </div>
      </footer>
    </div>
  );
}
