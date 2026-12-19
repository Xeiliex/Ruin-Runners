import type { HeroId } from './types';
import { MusicSequencer, type BellPulseEvent, type PlaybackState } from './music/scheduler';
import type { MusicScore } from './music/theory';
import { TITLE_THEME_SCORE } from './music/themes/titleTheme';
import { COMBAT_THEME_SCORE } from './music/themes/battleTheme';
import { BOSS_THEME_SCORE } from './music/themes/bossTheme';
import { CAMP_THEME_SCORE, EXPLORE_THEME_SCORE } from './music/themes/worldThemes';

export type MusicMode = 'silent' | 'title' | 'camp' | 'explore' | 'combat' | 'boss';

const COMPOSED_SCORES: Record<Exclude<MusicMode, 'silent'>, MusicScore> = {
  title: TITLE_THEME_SCORE,
  camp: CAMP_THEME_SCORE,
  explore: EXPLORE_THEME_SCORE,
  combat: COMBAT_THEME_SCORE,
  boss: BOSS_THEME_SCORE,
};

const MUTE_KEY = 'aethelgard_muted_v1';

// Rich 8-bar chord progressions (D Minor / D Dorian / Phrygian Dominant for Boss)
interface ChordSpec {
  bass: number;
  pad: [number, number, number];
  arp: [number, number, number, number];
}

const CHORD_PROGRESSIONS: Record<Exclude<MusicMode, 'silent'>, ChordSpec[]> = {
  // Solemn, rain-soaked bronze nocturne (Dm - Bbmaj7 - Gm7 - Asus4 - Dm - C - Bb - A)
  title: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 349.23, 440.0, 587.33] },
    { bass: 58.27, pad: [116.54, 146.83, 220.0], arp: [233.08, 293.66, 440.0, 523.25] },
    { bass: 98.0, pad: [116.54, 146.83, 174.61], arp: [196.0, 293.66, 349.23, 440.0] },
    { bass: 55.0, pad: [110.0, 146.83, 164.81], arp: [220.0, 293.66, 329.63, 440.0] },
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 440.0, 523.25, 659.25] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0], arp: [261.63, 329.63, 392.0, 523.25] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 293.66, 349.23, 466.16] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81], arp: [220.0, 277.18, 329.63, 440.0] },
  ],
  // Warm acoustic hearthside D Dorian (Dm - F - C - G - Dm - Am - Bb - C)
  camp: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 349.23, 440.0, 523.25] },
    { bass: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 440.0, 523.25, 659.25] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0], arp: [261.63, 329.63, 392.0, 523.25] },
    { bass: 98.0, pad: [146.83, 196.0, 246.94], arp: [293.66, 392.0, 493.88, 587.33] },
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 440.0, 523.25, 587.33] },
    { bass: 55.0, pad: [130.81, 164.81, 220.0], arp: [220.0, 329.63, 392.0, 440.0] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 349.23, 440.0, 523.25] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0], arp: [261.63, 329.63, 440.0, 523.25] },
  ],
  // Foggy Borderland ruin exploration (Dm9 - C - G/B - Am - Bb - Gm - Dm - Asus4)
  explore: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 329.63, 349.23, 440.0] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0], arp: [261.63, 329.63, 392.0, 493.88] },
    { bass: 61.74, pad: [146.83, 196.0, 246.94], arp: [246.94, 293.66, 392.0, 493.88] },
    { bass: 55.0, pad: [110.0, 130.81, 164.81], arp: [220.0, 261.63, 329.63, 440.0] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 293.66, 349.23, 440.0] },
    { bass: 98.0, pad: [116.54, 146.83, 196.0], arp: [196.0, 233.08, 293.66, 392.0] },
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 349.23, 440.0, 523.25] },
    { bass: 55.0, pad: [110.0, 146.83, 164.81], arp: [220.0, 293.66, 329.63, 392.0] },
  ],
  // Driving tactical skirmish (Dm - Bb - C - A - Dm - Gm - Bb - A7)
  combat: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 349.23, 440.0, 587.33] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 293.66, 349.23, 466.16] },
    { bass: 65.41, pad: [130.81, 164.81, 196.0], arp: [261.63, 329.63, 392.0, 523.25] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81], arp: [220.0, 277.18, 329.63, 440.0] },
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 440.0, 523.25, 587.33] },
    { bass: 98.0, pad: [116.54, 146.83, 196.0], arp: [233.08, 293.66, 392.0, 587.33] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 349.23, 466.16, 587.33] },
    { bass: 55.0, pad: [110.0, 138.59, 196.0], arp: [220.0, 277.18, 392.0, 554.37] },
  ],
  // Dark Iron Choir / Cathedral Boss (Dm - Eb - Bb - A - Dm - Gm - Eb - A)
  boss: [
    { bass: 73.42, pad: [146.83, 174.61, 220.0], arp: [293.66, 349.23, 440.0, 587.33] },
    { bass: 77.78, pad: [155.56, 196.0, 233.08], arp: [311.13, 392.0, 466.16, 622.25] },
    { bass: 58.27, pad: [116.54, 146.83, 174.61], arp: [233.08, 293.66, 349.23, 466.16] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81], arp: [220.0, 277.18, 329.63, 440.0] },
    { bass: 73.42, pad: [146.83, 220.0, 293.66], arp: [293.66, 440.0, 523.25, 698.46] },
    { bass: 98.0, pad: [116.54, 146.83, 196.0], arp: [196.0, 293.66, 349.23, 466.16] },
    { bass: 77.78, pad: [155.56, 185.0, 233.08], arp: [311.13, 392.0, 466.16, 622.25] },
    { bass: 55.0, pad: [110.0, 138.59, 164.81], arp: [220.0, 329.63, 440.0, 554.37] },
  ],
};

// Expressive 32-step (2-bar) repeating lead melodies per mode (0 = rest)
const TITLE_MELODY: number[] = [
  587.33, 0, 0, 523.25, 440.0, 0, 0, 0,
  392.0, 0, 440.0, 0, 523.25, 0, 0, 0,
  587.33, 0, 659.25, 0, 698.46, 0, 659.25, 0,
  587.33, 0, 523.25, 0, 440.0, 0, 0, 0,
];

const CAMP_MELODY: number[] = [
  440.0, 0, 523.25, 587.33, 0, 523.25, 440.0, 392.0,
  349.23, 0, 392.0, 440.0, 0, 392.0, 329.63, 0,
  440.0, 0, 523.25, 659.25, 0, 587.33, 523.25, 440.0,
  392.0, 0, 440.0, 523.25, 440.0, 0, 0, 0,
];

const COMBAT_MELODY: number[] = [
  440.0, 0, 523.25, 587.33, 523.25, 0, 440.0, 0,
  466.16, 0, 587.33, 523.25, 440.0, 0, 392.0, 0,
  523.25, 0, 587.33, 659.25, 698.46, 0, 659.25, 587.33,
  554.37, 0, 440.0, 0, 554.37, 0, 659.25, 0,
];

const BOSS_MELODY: number[] = [
  587.33, 0, 554.37, 587.33, 698.46, 0, 659.25, 0,
  622.25, 0, 587.33, 523.25, 466.16, 0, 440.0, 0,
  587.33, 659.25, 698.46, 0, 880.0, 0, 783.99, 698.46,
  659.25, 0, 554.37, 0, 659.25, 0, 440.0, 0,
];

const MODE_TEMPO_MS: Record<Exclude<MusicMode, 'silent'>, number> = {
  title: 210, // Solemn ~71 BPM 8ths
  camp: 168, // Cozy ~89 BPM
  explore: 175, // Brooding ~86 BPM
  combat: 120, // Urgent ~125 BPM
  boss: 106, // Relentless ~141 BPM
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private sequencer: MusicSequencer | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private muted: boolean = false;
  private musicMode: MusicMode = 'silent';
  private musicStep = 0;
  private musicTimer: number | null = null;
  private ambientWindSource: AudioBufferSourceNode | null = null;
  private ambientWindGain: GainNode | null = null;
  private ambientWindLfo: OscillatorNode | null = null;
  private lastFootstepMs = 0;
  private stepAccumulatorMs = 0;
  private lastTickMs = 0;
  private duckUntilMs = 0;
  private unlockBound = false;
  private bellListeners = new Set<(ev: BellPulseEvent) => void>();
  private unlockListeners = new Set<() => void>();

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

  public isAudioActive(): boolean {
    return !this.muted && this.ctx !== null && this.ctx.state === 'running';
  }

  public getMusicMode(): MusicMode {
    return this.musicMode;
  }

  public getMusicState(): PlaybackState | null {
    return this.sequencer ? this.sequencer.getPlaybackState() : null;
  }

  public onBellPulse(listener: (ev: BellPulseEvent) => void): () => void {
    this.bellListeners.add(listener);
    const unsubSeq = this.sequencer ? this.sequencer.onBellPulse(listener) : null;
    return () => {
      this.bellListeners.delete(listener);
      if (unsubSeq) unsubSeq();
    };
  }

  public onAudioStateChange(listener: () => void): () => void {
    this.unlockListeners.add(listener);
    return () => this.unlockListeners.delete(listener);
  }

  private notifyAudioStateChange() {
    for (const fn of this.unlockListeners) fn();
  }

  public unlockAudio(): boolean {
    if (this.muted) return false;
    const ctx = this.ensureContext(true);
    if (!ctx) return false;
    this.syncMusicEngine();
    this.updateMusicBusGain(0.35);
    this.notifyAudioStateChange();
    return true;
  }

  private createStoneReverbIR(ctx: AudioContext, durationSec = 2.1, decay = 2.8): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  private getActiveScore(): MusicScore | null {
    if (this.musicMode === 'silent') return null;
    return COMPOSED_SCORES[this.musicMode] ?? null;
  }

  private getTargetMusicGain(): number {
    if (this.muted || this.musicMode === 'silent') return 0.0001;
    const hasComposedScore = this.getActiveScore() !== null;
    const base = hasComposedScore
      ? 0.58
      : this.musicMode === 'boss'
        ? 0.28
        : this.musicMode === 'combat'
          ? 0.25
          : this.musicMode === 'title'
            ? 0.24
            : this.musicMode === 'camp'
              ? 0.21
              : 0.22;
    const ducked = performance.now() < this.duckUntilMs ? 0.3 : 1.0;
    return base * ducked;
  }

  private updateMusicBusGain(rampSec = 0.4) {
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
    if (this.muted) {
      this.sequencer?.stop();
      if (this.ctx && this.musicBus) {
        this.updateMusicBusGain(0.1);
      }
      if (this.ctx && this.ambientWindGain) {
        this.ambientWindGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
    } else {
      this.ensureContext(true);
      this.syncMusicEngine();
      if (this.ctx && this.musicBus) {
        this.updateMusicBusGain(0.2);
      }
      if (this.ctx && this.ambientWindGain) {
        this.ambientWindGain.gain.setTargetAtTime(0.026, this.ctx.currentTime, 0.35);
      }
    }
    this.notifyAudioStateChange();
    return this.muted;
  }

  public duckMusic(durationSec = 0.65) {
    this.duckUntilMs = Math.max(this.duckUntilMs, performance.now() + durationSec * 1000);
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const normal = this.muted || this.musicMode === 'silent' ? 0.0001 : this.getTargetMusicGain() / 0.3;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(Math.max(0.0001, this.musicBus.gain.value), now);
    this.musicBus.gain.linearRampToValueAtTime(normal * 0.28, now + 0.06);
    this.musicBus.gain.linearRampToValueAtTime(normal, now + durationSec);
  }

  private bindUnlockListener() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.muted || this.musicMode === 'silent') return;
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.syncMusicEngine();
        this.updateMusicBusGain(0.35);
        this.notifyAudioStateChange();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        this.unlockBound = false;
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private stopLegacyScheduler() {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private syncMusicEngine() {
    if (this.muted || this.musicMode === 'silent') {
      this.stopLegacyScheduler();
      this.sequencer?.stop();
      return;
    }

    const composed = this.getActiveScore();
    if (composed) {
      this.stopLegacyScheduler();
      if (this.sequencer) {
        this.sequencer.playScore(composed);
      }
      return;
    }

    // Fallback to legacy step synthesizer for modes not yet scored in BellOrchestra
    this.sequencer?.stop();
    this.ensureMusicScheduler();
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (mode === 'silent') {
      this.stopLegacyScheduler();
      this.sequencer?.stop();
      this.updateMusicBusGain(0.25);
      return;
    }

    this.stepAccumulatorMs = 0;
    this.lastTickMs = performance.now();
    this.syncMusicEngine();
    this.bindUnlockListener();
    this.updateMusicBusGain(0.45);
  }

  private ensureMusicScheduler() {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    this.lastTickMs = performance.now();
    this.musicTimer = window.setInterval(() => {
      const now = performance.now();
      const dtMs = Math.min(200, Math.max(0, now - this.lastTickMs));
      this.lastTickMs = now;
      if (this.muted || this.musicMode === 'silent') return;
      if (this.getActiveScore() !== null) return;
      if (!this.ctx || this.ctx.state !== 'running') return;

      const stepMs = MODE_TEMPO_MS[this.musicMode];
      this.stepAccumulatorMs += dtMs;
      while (this.stepAccumulatorMs >= stepMs) {
        this.stepAccumulatorMs -= stepMs;
        this.scheduleMusicStep(this.musicMode, this.musicStep, stepMs / 1000);
        this.musicStep = (this.musicStep + 1) % 128;
      }
    }, 45);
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

      // Master dynamics compressor so layered strings, bells, drums & SFX stay lush and never clip
      this.masterComp = this.ctx.createDynamicsCompressor();
      this.masterComp.threshold.value = -14;
      this.masterComp.knee.value = 18;
      this.masterComp.ratio.value = 3.2;
      this.masterComp.attack.value = 0.01;
      this.masterComp.release.value = 0.18;
      this.masterComp.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.getTargetMusicGain();
      this.musicBus.connect(this.masterComp);

      this.sequencer = new MusicSequencer(this.ctx, this.musicBus);
      for (const listener of this.bellListeners) {
        this.sequencer.onBellPulse(listener);
      }

      // Shared stone-hall stereo convolution reverb send for music instruments
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createStoneReverbIR(this.ctx, 2.2, 2.7);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.42;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.musicBus);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
        .then(() => {
          if (allowResumeMusic) {
            this.syncMusicEngine();
            this.updateMusicBusGain(0.35);
            this.notifyAudioStateChange();
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  // Lush string/choir pad voice with gentle detune + swell + lowpass warmth
  private playPadVoice(freq: number, duration: number, gainPeak: number, brightHz = 820) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(brightHz * 0.65, now);
    filter.frequency.linearRampToValueAtTime(brightHz, now + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(brightHz * 0.55, now + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.65, duration * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    for (const detune of [-5.5, 5.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detune, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }
    filter.connect(env);
    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);
  }

  // Plucked acoustic lute / harp voice with snappy attack + wooden resonance
  private playPluckVoice(freq: number, duration: number, gainPeak: number, filterHz = 2400) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscHarm = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    oscHarm.type = 'sine';
    oscHarm.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz * 1.45, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, filterHz * 0.35), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    oscHarm.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(now);
    oscHarm.start(now);
    osc.stop(now + duration + 0.03);
    oscHarm.stop(now + duration + 0.03);
  }

  // Distant resonant bronze Stillbell chime voice (inharmonic metallic partials!)
  private playDistantBellVoice(freq: number, duration: number, gainPeak: number) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const partials: Array<[number, number]> = [
      [1.0, gainPeak],
      [2.0, gainPeak * 0.42],
      [2.76, gainPeak * 0.25],
      [4.07, gainPeak * 0.14],
    ];
    for (const [ratio, amp] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration / Math.pow(ratio, 0.35));
      osc.connect(gain);
      gain.connect(this.reverbSend ?? this.musicBus);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }
  }

  // Expressive bowed lead / flute / brass voice with gentle vibrato
  private playLeadVoice(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    filterHz = 1900,
    vibrato = true
  ) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    if (vibrato) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 4.9;
      lfoGain.gain.value = freq * 0.008;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + duration + 0.04);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private playBassVoice(freq: number, duration: number, gainPeak: number, aggressive = false) {
    if (!this.ctx || !this.musicBus || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = aggressive ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(aggressive ? 520 : 320, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playMusicPerc(kind: 'kick' | 'snare' | 'shaker') {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    if (kind === 'kick') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    const dur = kind === 'snare' ? 0.11 : 0.045;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = kind === 'snare' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind === 'snare' ? 1650 : 5200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(kind === 'snare' ? 0.12 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    if (kind === 'snare' && this.reverbSend) gain.connect(this.reverbSend);
    src.start(now);
  }

  private scheduleMusicStep(mode: Exclude<MusicMode, 'silent'>, step: number, stepSec: number) {
    const chords = CHORD_PROGRESSIONS[mode];
    const barIdx = Math.floor(step / 16) % chords.length;
    const chord = chords[barIdx];
    const barStep = step % 16;
    const phraseStep = step % 32;

    // 1. Lush Detuned String / Choir Pad on bar start
    if (barStep === 0) {
      const padDur = stepSec * 16.5;
      const padGain = mode === 'boss' ? 0.055 : mode === 'combat' ? 0.04 : 0.048;
      const bright = mode === 'boss' ? 1200 : mode === 'camp' ? 880 : 760;
      for (const n of chord.pad) {
        this.playPadVoice(n, padDur, padGain, bright);
      }
      // Subtle low cello/organ drone anchor
      this.playBassVoice(chord.bass, padDur * 0.92, mode === 'title' ? 0.13 : 0.1, false);
    }

    // 2. Mode-Specific Arrangements
    if (mode === 'title') {
      // Shimmering slow harp arpeggio
      if (barStep % 2 === 0) {
        const arpIdx = (barStep / 2) % 4;
        this.playPluckVoice(chord.arp[arpIdx], stepSec * 3.8, 0.085, 2200);
      }
      // Haunting distant bronze Stillbell toll every 2 bars
      if (step % 32 === 0) {
        this.playDistantBellVoice(barIdx < 4 ? 293.66 : 220.0, 3.6, 0.095);
      } else if (step % 32 === 24) {
        this.playDistantBellVoice(440.0, 2.4, 0.045);
      }
      // Poignant bowed/flute theme enters smoothly after bar 0
      const mel = TITLE_MELODY[phraseStep];
      if (mel > 0) {
        this.playLeadVoice(mel, stepSec * 3.2, 'triangle', 0.085, 1650, true);
      }
      return;
    }

    if (mode === 'camp') {
      // Cozy fingerpicked lute pattern
      const pat = [0, 2, 1, 3, 2, 1, 3, 2];
      if (barStep % 2 === 0) {
        const n = chord.arp[pat[(barStep / 2) % pat.length]];
        this.playPluckVoice(n, stepSec * 2.5, 0.1, 2500);
      }
      // Warm flute-like melody
      const mel = CAMP_MELODY[phraseStep];
      if (mel > 0) {
        this.playLeadVoice(mel, stepSec * 2.2, 'sine', 0.085, 1900, true);
      }
      // Soft acoustic thumb pulse on beats 1 & 3
      if (barStep === 0 || barStep === 8) {
        this.playBassVoice(chord.bass, stepSec * 3.8, 0.11, false);
      }
      if (barStep === 4 || barStep === 12) {
        this.playMusicPerc('shaker');
      }
      return;
    }

    if (mode === 'explore') {
      // Sparse echoing ruin harp
      if (barStep === 0 || barStep === 4 || barStep === 7 || barStep === 12) {
        this.playPluckVoice(chord.arp[barStep % 4], stepSec * 3.6, 0.085, 1950);
      }
      // Distant resonant bell harmonic echoing in cavern mist
      if (barStep === 2 && barIdx % 2 === 0) {
        this.playDistantBellVoice(chord.arp[3], 2.8, 0.055);
      }
      if (barStep === 0 || barStep === 8) {
        this.playBassVoice(chord.bass, stepSec * 3.2, 0.1, false);
      }
      return;
    }

    if (mode === 'combat') {
      // Staccato driving bass ostinato
      if (barStep % 2 === 0) {
        const oct = barStep % 4 === 2 ? 2 : 1;
        this.playBassVoice(chord.bass * oct, stepSec * 1.35, 0.115, true);
      }
      // Lute/string pulse
      if (barStep % 2 === 1) {
        this.playPluckVoice(chord.arp[Math.floor(barStep / 2) % 4], stepSec * 1.2, 0.065, 2400);
      }
      // Punchy percussion groove
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
        this.playMusicPerc('kick');
      }
      if (barStep === 4 || barStep === 12) {
        this.playMusicPerc('snare');
      } else {
        this.playMusicPerc('shaker');
      }
      const mel = COMBAT_MELODY[phraseStep];
      if (mel > 0) {
        this.playLeadVoice(mel, stepSec * 1.75, 'sawtooth', 0.075, 1950, true);
      }
      return;
    }

    // BOSS — Iron Choir / Cathedral Fury
    if (barStep % 2 === 0) {
      const oct = barStep === 6 || barStep === 14 ? 2 : 1;
      this.playBassVoice(chord.bass * oct, stepSec * 1.2, 0.135, true);
    }
    if (barStep === 0 || barStep === 3 || barStep === 8 || barStep === 10 || barStep === 12) {
      this.playMusicPerc('kick');
    }
    if (barStep === 4 || barStep === 12) {
      this.playMusicPerc('snare');
    } else if (barStep % 2 === 1) {
      this.playMusicPerc('shaker');
    }
    if (barStep === 0 && barIdx % 2 === 0) {
      this.playDistantBellVoice(chord.bass * 4, 2.2, 0.085);
    }
    const mel = BOSS_MELODY[phraseStep];
    if (mel > 0) {
      this.playLeadVoice(mel, stepSec * 1.65, 'sawtooth', 0.095, 2350, true);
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
    gain.connect(this.masterComp ?? ctx.destination);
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
    gain.connect(this.masterComp ?? ctx.destination);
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
    this.playTone(392, 386, 0.65, 'sine', 0.15, 0);
    this.playTone(784, 770, 0.55, 'triangle', 0.12, 0.01);
    this.playTone(1188, 1160, 0.45, 'sine', 0.1, 0.015);
    this.playTone(1760, 1710, 0.36, 'sine', 0.08, 0.02);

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
    this.playTone(880, 1760, 0.24, 'sine', 0.13, 0);
    this.playTone(1318.5, 2093, 0.26, 'triangle', 0.1, 0.03);
    this.playNoise(0.14, 0.09, 3400, 0.01);
  }

  public playCounterRiposte() {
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

  /** Grounded stone/wood/grass footstep & landing foley synchronized with character footfalls. */
  public playFootstep(surface: 'stone' | 'wood' | 'grass' = 'stone', landed = false) {
    if (this.muted) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!landed && nowMs - this.lastFootstepMs < 135) return;
    this.lastFootstepMs = nowMs;

    const jitter = 0.92 + Math.random() * 0.16;
    const freq = surface === 'wood' ? 145 : surface === 'grass' ? 210 : 185;
    const gritFreq = surface === 'grass' ? 950 : surface === 'wood' ? 1150 : 1950;
    this.playTone(
      freq * jitter,
      (landed ? 52 : 76) * jitter,
      landed ? 0.11 : 0.055,
      'triangle',
      landed ? 0.075 : 0.032
    );
    this.playNoise(landed ? 0.09 : 0.04, landed ? 0.058 : 0.024, gritFreq * jitter);
  }

  /** Rich Aressian bronze waystone bell strike with authentic inharmonic partials & long decay. */
  public playWaystoneBellStrike() {
    if (this.muted) return;
    this.duckMusic(0.9);
    this.playNoise(0.07, 0.13, 3100, 0);
    const partials: Array<[number, number, number, number]> = [
      [196.0, 195.2, 2.2, 0.12],
      [392.0, 390.5, 1.85, 0.14],
      [466.16, 464.5, 1.45, 0.09],
      [587.33, 585.8, 1.25, 0.08],
      [783.99, 781.0, 1.05, 0.09],
      [1174.66, 1170.0, 0.72, 0.05],
    ];
    for (const [f0, f1, dur, amp] of partials) {
      this.playTone(f0, f1, dur, 'sine', amp, 0.008);
    }
  }

  /** Ascending harmonic bell-chime swell when uncovering a world-building lore stele. */
  public playLoreDiscovery() {
    if (this.muted) return;
    this.duckMusic(0.75);
    const notes = [587.33, 880.0, 1174.66, 1479.98];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 0.997, 0.85, 'sine', 0.085, idx * 0.095);
      this.playTone(f * 2, f * 1.995, 0.45, 'triangle', 0.032, idx * 0.095 + 0.015);
    });
  }

  /** Subtle filtered mountain breeze bed flowing through mossy ruin arches. */
  public startRuinAmbience() {
    if (this.ambientWindSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const durSec = 4.0;
    const bufLen = Math.floor(ctx.sampleRate * durSec);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.035 * white) / 1.035;
      data[i] = last * 3.2;
    }
    const fadeSamples = Math.floor(ctx.sampleRate * 0.25);
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[bufLen - fadeSamples + i] = data[bufLen - fadeSamples + i] * (1 - t) + data[i] * t;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.6;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0.0001 : 0.026;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterComp ?? ctx.destination);

    src.start();
    lfo.start();
    this.ambientWindSource = src;
    this.ambientWindGain = gain;
    this.ambientWindLfo = lfo;
  }

  public stopRuinAmbience() {
    try {
      this.ambientWindSource?.stop();
      this.ambientWindLfo?.stop();
    } catch {
      // ignore if already stopped
    }
    this.ambientWindSource?.disconnect();
    this.ambientWindGain?.disconnect();
    this.ambientWindLfo?.disconnect();
    this.ambientWindSource = null;
    this.ambientWindGain = null;
    this.ambientWindLfo = null;
  }

  /** Delicate bronze UI cursor tick for controller / keyboard navigation */
  public playUiMove() {
    this.playTone(880, 920, 0.045, 'sine', 0.032);
  }

  /** Crisp miniature bronze chime on UI confirm / select */
  public playUiConfirm() {
    this.playTone(587.33, 587.33, 0.11, 'sine', 0.055, 0);
    this.playTone(1174.66, 1174.66, 0.09, 'sine', 0.032, 0.015);
  }

  /** Soft muted bronze damp on UI back / cancel */
  public playUiBack() {
    this.playTone(440, 349.23, 0.085, 'triangle', 0.045, 0);
  }
}

export const sound = new SoundEngine();
