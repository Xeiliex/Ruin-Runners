import type { HeroId } from './types';

export type MusicMode = 'silent' | 'title' | 'camp' | 'explore' | 'combat' | 'boss';

const MUTE_KEY = 'aethelgard_muted_v1';

// D Dorian / D Minor musical note frequencies for frontier acoustic + orchestral stems
const CHORD_PROGRESSIONS: Record<
  Exclude<MusicMode, 'silent'>,
  Array<{ bass: number; pad: [number, number, number] }>
> = {
  title: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0] }, // Dm
    { bass: 65.41, pad: [130.81, 164.81, 196.0] }, // C
    { bass: 58.27, pad: [116.54, 146.83, 174.61] }, // Bb
    { bass: 55.0, pad: [110.0, 146.83, 164.81] }, // Asus4/A
  ],
  camp: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0] }, // Dm
    { bass: 87.31, pad: [174.61, 220.0, 261.63] }, // F
    { bass: 65.41, pad: [130.81, 164.81, 196.0] }, // C
    { bass: 98.0, pad: [146.83, 196.0, 246.94] }, // G (Dorian IV!)
  ],
  explore: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0] },
    { bass: 98.0, pad: [146.83, 196.0, 246.94] },
    { bass: 55.0, pad: [110.0, 130.81, 164.81] },
  ],
  combat: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81] },
  ],
  boss: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0] },
    { bass: 61.74, pad: [123.47, 155.56, 185.0] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81] },
  ],
};

const LUTE_ARP = [
  293.66, 440.0, 349.23, 523.25, 440.0, 587.33, 440.0, 349.23,
  261.63, 392.0, 329.63, 493.88, 392.0, 523.25, 392.0, 329.63,
];

const BOSS_MOTIF = [
  440.0, 0, 587.33, 659.25, 698.46, 0, 659.25, 523.25,
  587.33, 0, 523.25, 440.0, 392.0, 440.0, 523.25, 0,
];

const MODE_TEMPO_MS: Record<Exclude<MusicMode, 'silent'>, number> = {
  title: 165,
  camp: 158,
  explore: 148,
  combat: 122,
  boss: 108,
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private muted: boolean = false;
  private musicMode: MusicMode = 'silent';
  private musicStep = 0;
  private musicTimer: number | null = null;
  private stepAccumulatorMs = 0;
  private lastTickMs = 0;
  private duckUntilMs = 0;
  private unlockBound = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getTargetMusicGain(): number {
    if (this.muted || this.musicMode === 'silent') return 0.0001;
    const base =
      this.musicMode === 'boss'
        ? 0.21
        : this.musicMode === 'combat'
          ? 0.19
          : this.musicMode === 'camp'
            ? 0.15
            : 0.16;
    const ducked = performance.now() < this.duckUntilMs ? 0.32 : 1.0;
    return base * ducked;
  }

  private updateMusicBusGain(rampSec = 0.25) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const target = this.getTargetMusicGain();
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(Math.max(0.0001, this.musicBus.gain.value), now);
    this.musicBus.gain.linearRampToValueAtTime(target, now + rampSec);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.ctx && this.musicBus) {
      this.updateMusicBusGain(0.08);
    }
    return this.muted;
  }

  public duckMusic(durationSec = 0.6) {
    this.duckUntilMs = Math.max(this.duckUntilMs, performance.now() + durationSec * 1000);
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const normal = this.muted || this.musicMode === 'silent' ? 0.0001 : 0.19;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(Math.max(0.0001, this.musicBus.gain.value), now);
    this.musicBus.gain.linearRampToValueAtTime(normal * 0.32, now + 0.05);
    this.musicBus.gain.linearRampToValueAtTime(normal, now + durationSec);
  }

  private bindUnlockListener() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.muted || this.musicMode === 'silent') return;
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.updateMusicBusGain(0.25);
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        this.unlockBound = false;
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (mode === 'silent') {
      if (this.musicTimer !== null && typeof window !== 'undefined') {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.updateMusicBusGain(0.2);
      return;
    }

    this.stepAccumulatorMs = 0;
    this.lastTickMs = performance.now();
    this.ensureMusicScheduler();
    this.bindUnlockListener();
    this.updateMusicBusGain(0.35);
  }

  private ensureMusicScheduler() {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    this.lastTickMs = performance.now();
    this.musicTimer = window.setInterval(() => {
      const now = performance.now();
      const dtMs = Math.min(200, Math.max(0, now - this.lastTickMs));
      this.lastTickMs = now;
      if (this.muted || this.musicMode === 'silent') return;
      if (!this.ctx || this.ctx.state !== 'running') return;

      const stepMs = MODE_TEMPO_MS[this.musicMode];
      this.stepAccumulatorMs += dtMs;
      while (this.stepAccumulatorMs >= stepMs) {
        this.stepAccumulatorMs -= stepMs;
        this.scheduleMusicStep(this.musicMode, this.musicStep, stepMs / 1000);
        this.musicStep = (this.musicStep + 1) % 64;
      }
    }, 55);
  }

  private ensureContext(allowResumeMusic = false): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.getTargetMusicGain();
      this.musicBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (allowResumeMusic) this.updateMusicBusGain(0.2);
      }).catch(() => {});
    }
    return this.ctx;
  }

  private playMusicTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    filterHz = 2200
  ) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playMusicPerc(isKick: boolean) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    if (isKick) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(112, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * 0.06));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      src.start(now);
    }
  }

  private scheduleMusicStep(mode: Exclude<MusicMode, 'silent'>, step: number, stepSec: number) {
    const chords = CHORD_PROGRESSIONS[mode];
    const chord = chords[Math.floor(step / 16) % chords.length];
    const barStep = step % 16;

    // Stem 1: Warm Pad Chord on beat 0 of every bar
    if (barStep === 0) {
      const padDur = stepSec * 15.2;
      for (const note of chord.pad) {
        this.playMusicTone(note, padDur, 'triangle', 0.065, mode === 'boss' ? 1400 : 950);
      }
    }

    // Stem 2: Plucked Frontier Lute / Harp Arpeggio (title, camp, explore, and sparse combat)
    if (mode !== 'boss' && (mode !== 'combat' || barStep % 2 === 0)) {
      const arpNote = LUTE_ARP[(step + (mode === 'camp' ? 8 : 0)) % LUTE_ARP.length];
      if (barStep % 2 === 0 || mode === 'camp' || mode === 'title') {
        this.playMusicTone(
          arpNote,
          stepSec * 1.9,
          'triangle',
          mode === 'combat' ? 0.055 : 0.095,
          2400
        );
      }
    }

    // Stem 3: Driving Bass Ostinato & War-Drum Percussion (combat & boss)
    if (mode === 'combat' || mode === 'boss') {
      if (barStep % 2 === 0) {
        const oct = barStep % 4 === 2 && mode === 'boss' ? 2 : 1;
        this.playMusicTone(chord.bass * oct, stepSec * 1.4, 'sawtooth', 0.11, 460);
      }
      if (barStep === 0 || barStep === 8 || (mode === 'boss' && barStep === 10)) {
        this.playMusicPerc(true);
      } else if (barStep === 4 || barStep === 12 || (mode === 'boss' && barStep % 4 === 2)) {
        this.playMusicPerc(false);
      }
    } else if (barStep === 0 || barStep === 8) {
      // Soft acoustic bass pulse outdoors & in camp
      this.playMusicTone(chord.bass, stepSec * 3.5, 'sine', 0.11, 400);
    }

    // Stem 4: Urgent Brass/Bell Counter-Melody (boss encounters only)
    if (mode === 'boss') {
      const leadNote = BOSS_MOTIF[barStep];
      if (leadNote > 0) {
        this.playMusicTone(leadNote, stepSec * 1.75, 'sawtooth', 0.085, 2100);
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.12,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.08, highpassFreq = 1200, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const now = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = highpassFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  public playSwing(heavy = false) {
    this.playNoise(heavy ? 0.14 : 0.09, heavy ? 0.1 : 0.07, heavy ? 800 : 1700);
    this.playTone(heavy ? 240 : 420, heavy ? 110 : 190, heavy ? 0.12 : 0.08, 'sine', 0.06);
  }

  public playHit(crit = false) {
    this.playNoise(0.08, crit ? 0.14 : 0.09, crit ? 2200 : 1100);
    this.playTone(crit ? 520 : 180, crit ? 880 : 75, crit ? 0.14 : 0.09, 'triangle', crit ? 0.14 : 0.11);
    if (crit) {
      this.playTone(1046, 1318, 0.16, 'sine', 0.09, 0.03);
    }
  }

  /** Hero-distinct weapon swing foley (steel ring, bow twang, heavy broadsword, soulfire flare). */
  public playHeroSwing(hero: HeroId, heavy = false) {
    if (hero === 'alina') {
      this.playNoise(heavy ? 0.13 : 0.08, heavy ? 0.11 : 0.08, heavy ? 1900 : 2500);
      this.playTone(heavy ? 1860 : 2240, heavy ? 1180 : 1520, heavy ? 0.14 : 0.09, 'sine', 0.055);
    } else if (hero === 'sareth') {
      this.playTone(heavy ? 210 : 265, heavy ? 118 : 155, 0.12, 'triangle', 0.095);
      this.playTone(heavy ? 148 : 185, heavy ? 190 : 230, 0.08, 'sine', 0.05, 0.025);
      this.playNoise(0.06, 0.075, 2900, 0.01);
    } else if (hero === 'garren') {
      this.playNoise(heavy ? 0.18 : 0.12, heavy ? 0.13 : 0.095, 580);
      this.playTone(heavy ? 145 : 175, heavy ? 56 : 74, heavy ? 0.18 : 0.13, 'sawtooth', 0.085);
    } else {
      this.playNoise(heavy ? 0.15 : 0.1, heavy ? 0.1 : 0.075, 2650);
      this.playTone(heavy ? 480 : 580, heavy ? 980 : 880, heavy ? 0.16 : 0.1, 'triangle', 0.065);
    }
  }

  /** Hero-distinct weapon impact foley (sword ring, arrow thwack, broadsword crunch, soulfire crackle). */
  public playHeroHit(hero: HeroId, crit = false) {
    if (hero === 'alina') {
      this.playNoise(0.08, crit ? 0.14 : 0.1, crit ? 2800 : 2100);
      this.playTone(crit ? 1980 : 1680, crit ? 1420 : 1240, crit ? 0.16 : 0.1, 'sine', crit ? 0.1 : 0.07);
      this.playTone(320, 140, 0.08, 'triangle', 0.09);
    } else if (hero === 'sareth') {
      this.playNoise(0.055, crit ? 0.12 : 0.085, 1650);
      this.playTone(crit ? 580 : 410, 130, 0.075, 'triangle', crit ? 0.12 : 0.095);
      if (crit) {
        this.playTone(1380, 1760, 0.12, 'sine', 0.08, 0.02);
      }
    } else if (hero === 'garren') {
      this.playNoise(0.11, crit ? 0.16 : 0.12, 820);
      this.playTone(138, 46, 0.14, 'sawtooth', crit ? 0.15 : 0.12);
      if (crit) {
        this.playTone(880, 520, 0.15, 'square', 0.06, 0.015);
      }
    } else {
      this.playNoise(0.1, crit ? 0.13 : 0.095, 2400);
      this.playNoise(0.07, 0.08, 3800, 0.035);
      this.playTone(crit ? 420 : 310, crit ? 780 : 540, 0.12, 'triangle', 0.09);
    }
    if (crit) {
      this.playTone(1046, 1396, 0.14, 'sine', 0.075, 0.03);
    }
  }

  // Resonant bronze toll followed immediately by mortal-alloy fracture & shattering shards!
  public playBellTollAndShatter() {
    // 1. Deep resonant bronze bell partials
    this.playTone(392, 386, 0.65, 'sine', 0.15, 0);
    this.playTone(784, 770, 0.55, 'triangle', 0.12, 0.01);
    this.playTone(1188, 1160, 0.45, 'sine', 0.1, 0.015);
    this.playTone(1760, 1710, 0.36, 'sine', 0.08, 0.02);

    // 2. Sharp metallic crack & shattering bronze fragments scattering (0.16s after strike)
    this.playNoise(0.24, 0.16, 3600, 0.15);
    this.playTone(2350, 920, 0.18, 'sawtooth', 0.09, 0.16);
    const shardFreqs = [2637, 2093, 2960, 1760, 2489];
    shardFreqs.forEach((f, idx) => {
      this.playTone(f, f * 0.72, 0.11, 'sine', 0.06, 0.2 + idx * 0.038);
    });
  }

  public playShieldClang() {
    this.playNoise(0.07, 0.1, 2900);
    this.playTone(940, 620, 0.12, 'square', 0.07);
  }

  public playShieldBreak() {
    this.playNoise(0.2, 0.15, 1900);
    this.playTone(480, 130, 0.22, 'sawtooth', 0.12);
    this.playTone(1320, 660, 0.18, 'triangle', 0.1, 0.04);
  }

  public playStamp() {
    this.playNoise(0.08, 0.11, 850);
    this.playTone(180, 90, 0.1, 'triangle', 0.12, 0);
    this.playTone(659.25, 987.77, 0.24, 'sine', 0.1, 0.08);
    this.playTone(987.77, 1318.5, 0.28, 'triangle', 0.09, 0.15);
  }

  public playPhozon() {
    const notes = [659.25, 783.99, 987.77, 1318.5];
    const base = notes[Math.floor(Math.random() * notes.length)];
    this.playTone(base, base * 1.25, 0.18, 'sine', 0.06);
  }

  public playLinkSwap() {
    this.playTone(440, 659.25, 0.14, 'triangle', 0.11, 0);
    this.playTone(659.25, 987.77, 0.22, 'sine', 0.12, 0.06);
    this.playNoise(0.12, 0.08, 2000);
  }

  public playSkill() {
    this.playTone(293.66, 587.33, 0.2, 'sawtooth', 0.08, 0);
    this.playTone(440, 880, 0.28, 'triangle', 0.1, 0.05);
    this.playNoise(0.18, 0.09, 1500);
  }

  public playAoeCast() {
    this.playNoise(0.26, 0.12, 950);
    this.playTone(196, 392, 0.28, 'sawtooth', 0.11, 0);
    this.playTone(392, 784, 0.34, 'triangle', 0.11, 0.06);
    this.playTone(587.33, 1174.66, 0.32, 'sine', 0.08, 0.12);
  }

  public playUltimate() {
    // Dramatic multi-layered Resonance Burst chord + sub-bass impact
    this.playTone(110, 55, 0.65, 'sawtooth', 0.16, 0);
    this.playNoise(0.38, 0.15, 1400, 0.04);
    const chord = [440, 554.37, 659.25, 880, 1318.5];
    chord.forEach((f, idx) => {
      this.playTone(f, f * 1.02, 0.55, 'triangle', 0.11, 0.05 + idx * 0.045);
    });
  }

  public playDash() {
    this.playNoise(0.1, 0.07, 2400);
    this.playTone(320, 560, 0.09, 'sine', 0.05);
  }

  public playJump() {
    this.playTone(210, 420, 0.1, 'sine', 0.06);
  }

  public playHurt() {
    this.playTone(150, 65, 0.18, 'sawtooth', 0.12);
    this.playNoise(0.12, 0.1, 500);
  }

  public playHeal() {
    this.playTone(523.25, 659.25, 0.16, 'sine', 0.09, 0);
    this.playTone(659.25, 783.99, 0.2, 'sine', 0.09, 0.08);
    this.playTone(783.99, 1046.5, 0.26, 'sine', 0.08, 0.16);
  }

  public playChest() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this.playTone(f, f * 1.01, 0.32, 'triangle', 0.09, idx * 0.06);
    });
  }

  public playForge() {
    this.playTone(880, 1760, 0.22, 'triangle', 0.11, 0);
    this.playNoise(0.08, 0.12, 3200);
    this.playTone(659.25, 1318.5, 0.35, 'sine', 0.09, 0.12);
  }

  public playCook() {
    this.playNoise(0.22, 0.06, 2600);
    this.playTone(440, 554.37, 0.18, 'sine', 0.08, 0.08);
    this.playTone(659.25, 880, 0.28, 'triangle', 0.09, 0.18);
  }

  public playLevelUp() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      this.playTone(f, f, 0.35, 'triangle', 0.1, idx * 0.075);
    });
  }

  public playBossRoar() {
    this.playTone(130, 55, 0.55, 'sawtooth', 0.14);
    this.playNoise(0.45, 0.11, 420);
  }

  public playStageClear() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, idx) => {
      this.playTone(f, f * 1.005, 0.42, 'triangle', 0.1, idx * 0.09);
    });
  }

  public playSlash(heavy = false) {
    this.playSwing(heavy);
  }

  public playHeavyBranch() {
    this.playNoise(0.22, 0.14, 720);
    this.playTone(170, 72, 0.24, 'sawtooth', 0.11, 0);
    this.playTone(330, 660, 0.19, 'triangle', 0.09, 0.03);
  }

  public playPerfectDodge() {
    // Crisp Bell-Step harmonic flash chime
    this.playTone(880, 1760, 0.24, 'sine', 0.13, 0);
    this.playTone(1318.5, 2093, 0.26, 'triangle', 0.1, 0.03);
    this.playNoise(0.14, 0.09, 3400, 0.01);
  }

  public playCounterRiposte() {
    // Explosive Bell-Step counter-crit strike chord
    this.playNoise(0.16, 0.15, 2400, 0);
    this.playTone(587.33, 1174.66, 0.22, 'triangle', 0.14, 0);
    this.playTone(880, 1318.5, 0.26, 'sine', 0.12, 0.035);
    this.playTone(146.83, 73.42, 0.2, 'sawtooth', 0.1, 0);
  }

  public playOrb() {
    this.playPhozon();
  }

  public playEnemyDefeat(isBoss = false) {
    if (isBoss) {
      this.playBossRoar();
      this.playStageClear();
    } else {
      this.playTone(220, 85, 0.16, 'square', 0.08);
      this.playNoise(0.12, 0.09, 900);
    }
  }
}

export const sound = new SoundEngine();
