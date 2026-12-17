const MUTE_KEY = 'aethelgard_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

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

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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
