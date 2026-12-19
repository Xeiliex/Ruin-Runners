import type { AmbienceSpec, InstrumentId } from './theory';
import { noteToFreq } from './theory';

export interface PlayNoteParams {
  instrument: InstrumentId;
  freq: number;
  startTime: number;
  durationSec: number;
  velocity: number;
  pan: number;
}

/**
 * Custom WebAudio Bell & Chamber Orchestra Synthesizer.
 *
 * Built around physically inspired European cast-bronze bell acoustics
 * (hum, prime, minor-third tierce, quint, nominal, clapper strike transient,
 * subtle twin-partial beating, and sympathetic hall echo) paired with dark
 * chamber strings, abbey choir formants, harp, flute, timpani, and rain.
 */
export class BellOrchestra {
  private ctx: AudioContext;
  private outputBus: GainNode;
  private dryBus: GainNode;
  private reverbConvolver: ConvolverNode;
  private reverbSend: GainNode;
  private bellEchoSend: GainNode;
  private echoDelayL: DelayNode;
  private echoDelayR: DelayNode;
  private echoFbL: GainNode;
  private echoFbR: GainNode;
  private noiseBuffer: AudioBuffer;
  private rainBuffer: AudioBuffer;

  // Active ambience nodes (rain + sympathetic bronze hum)
  private ambienceGain: GainNode | null = null;
  private ambienceStopFns: Array<() => void> = [];

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;

    // Master piece bus with gentle warmth shelf
    this.outputBus = ctx.createGain();
    this.outputBus.gain.value = 1.0;

    const warmTone = ctx.createBiquadFilter();
    warmTone.type = 'highshelf';
    warmTone.frequency.value = 4600;
    warmTone.gain.value = -2.2;

    this.outputBus.connect(warmTone);
    warmTone.connect(destination);

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 0.88;
    this.dryBus.connect(this.outputBus);

    // Rich stereo stone-hall convolution reverb (darkened tail for misty cathedral warmth)
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = this.createCathedralIR(3.4, 2.35);

    const reverbLP = ctx.createBiquadFilter();
    reverbLP.type = 'lowpass';
    reverbLP.frequency.value = 2800;

    const reverbHP = ctx.createBiquadFilter();
    reverbHP.type = 'highpass';
    reverbHP.frequency.value = 110;

    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.48;
    this.reverbSend.connect(this.reverbConvolver);
    this.reverbConvolver.connect(reverbHP);
    reverbHP.connect(reverbLP);
    reverbLP.connect(this.outputBus);

    // Stereo ping-pong sympathetic bell echo ("every Bell within a hundred leagues answers")
    this.bellEchoSend = ctx.createGain();
    this.bellEchoSend.gain.value = 0.34;

    this.echoDelayL = ctx.createDelay(2.0);
    this.echoDelayR = ctx.createDelay(2.0);
    this.echoDelayL.delayTime.value = 0.44;
    this.echoDelayR.delayTime.value = 0.67;

    const echoFilterL = ctx.createBiquadFilter();
    echoFilterL.type = 'bandpass';
    echoFilterL.frequency.value = 1350;
    echoFilterL.Q.value = 0.7;

    const echoFilterR = ctx.createBiquadFilter();
    echoFilterR.type = 'bandpass';
    echoFilterR.frequency.value = 1180;
    echoFilterR.Q.value = 0.7;

    this.echoFbL = ctx.createGain();
    this.echoFbR = ctx.createGain();
    this.echoFbL.gain.value = 0.36;
    this.echoFbR.gain.value = 0.34;

    const panL = this.createPanner(-0.62);
    const panR = this.createPanner(0.62);

    this.bellEchoSend.connect(this.echoDelayL);
    this.bellEchoSend.connect(this.echoDelayR);

    this.echoDelayL.connect(echoFilterL);
    echoFilterL.connect(panL);
    panL.connect(this.outputBus);
    panL.connect(this.reverbSend);
    echoFilterL.connect(this.echoFbL);
    this.echoFbL.connect(this.echoDelayR);

    this.echoDelayR.connect(echoFilterR);
    echoFilterR.connect(panR);
    panR.connect(this.outputBus);
    panR.connect(this.reverbSend);
    echoFilterR.connect(this.echoFbR);
    this.echoFbR.connect(this.echoDelayL);

    // Pre-bake short white noise buffer (clappers, breath chiff, drums) & 5s pink rain loop
    this.noiseBuffer = this.createNoiseBuffer(0.6);
    this.rainBuffer = this.createPinkNoiseBuffer(5.0);
  }

  public setMix(masterGain = 1.0, reverbSend = 0.48, bellEchoSend = 0.34) {
    const now = this.ctx.currentTime;
    this.outputBus.gain.setTargetAtTime(masterGain, now, 0.15);
    this.reverbSend.gain.setTargetAtTime(reverbSend, now, 0.15);
    this.bellEchoSend.gain.setTargetAtTime(bellEchoSend, now, 0.15);
  }

  public setEchoTempo(bpm: number) {
    // Sync sympathetic valley echoes to dotted-8th & quarter-triplet feel
    const beatSec = 60 / Math.max(40, bpm);
    const now = this.ctx.currentTime;
    this.echoDelayL.delayTime.setTargetAtTime(Math.min(1.6, beatSec * 0.5), now, 0.2);
    this.echoDelayR.delayTime.setTargetAtTime(Math.min(1.8, beatSec * 0.75), now, 0.2);
  }

  public startAmbience(spec?: AmbienceSpec) {
    this.stopAmbience(0.4);
    if (!spec) return;
    if ((!spec.rain || spec.rain <= 0) && (!spec.dronePitch || !spec.droneGain)) return;

    const now = this.ctx.currentTime;
    const ambGain = this.ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);
    ambGain.gain.linearRampToValueAtTime(1.0, now + 2.2);
    ambGain.connect(this.outputBus);
    this.ambienceGain = ambGain;

    const stops: Array<() => void> = [];

    if (spec.rain && spec.rain > 0) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.rainBuffer;
      src.loop = true;

      // Sculpted cold rain: remove harsh hiss & muddy rumble
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 380;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2100;

      // Slow breeze modulation on the rain filter so it breathes naturally
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 520;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      const rainLevel = this.ctx.createGain();
      rainLevel.gain.value = spec.rain;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(rainLevel);
      rainLevel.connect(ambGain);

      src.start(now);
      lfo.start(now);
      stops.push(() => {
        try {
          src.stop();
          lfo.stop();
        } catch {
          // already stopped
        }
      });
    }

    if (spec.dronePitch && spec.droneGain && spec.droneGain > 0) {
      const freq = noteToFreq(spec.dronePitch);
      if (freq > 0) {
        const droneFilter = this.ctx.createBiquadFilter();
        droneFilter.type = 'lowpass';
        droneFilter.frequency.value = 360;

        const droneLevel = this.ctx.createGain();
        droneLevel.gain.value = spec.droneGain;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.value = freq;
        osc2.frequency.value = freq * 1.5; // Subtle sympathetic 5th hum

        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.25;

        osc1.connect(droneFilter);
        osc2.connect(fifthGain);
        fifthGain.connect(droneFilter);
        droneFilter.connect(droneLevel);
        droneLevel.connect(ambGain);

        osc1.start(now);
        osc2.start(now);
        stops.push(() => {
          try {
            osc1.stop();
            osc2.stop();
          } catch {
            // already stopped
          }
        });
      }
    }

    this.ambienceStopFns = stops;
  }

  public stopAmbience(fadeSec = 0.6) {
    const oldGain = this.ambienceGain;
    const oldStops = this.ambienceStopFns;
    this.ambienceGain = null;
    this.ambienceStopFns = [];

    if (oldGain) {
      const now = this.ctx.currentTime;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      window.setTimeout(() => {
        for (const fn of oldStops) fn();
        try {
          oldGain.disconnect();
        } catch {
          // ignore
        }
      }, Math.ceil((fadeSec + 0.1) * 1000));
    } else {
      for (const fn of oldStops) fn();
    }
  }

  public playNote(params: PlayNoteParams) {
    if (params.freq <= 0 || params.velocity <= 0) return;
    switch (params.instrument) {
      case 'greatBell':
        this.playGreatBell(params);
        break;
      case 'warBell':
        this.playWarBell(params);
        break;
      case 'carillonBell':
        this.playCarillonBell(params);
        break;
      case 'chimeBell':
        this.playChimeBell(params);
        break;
      case 'anvilBell':
        this.playAnvilBell(params);
        break;
      case 'harp':
        this.playHarp(params);
        break;
      case 'cello':
        this.playCello(params);
        break;
      case 'staccatoStrings':
        this.playStaccatoStrings(params);
        break;
      case 'strings':
        this.playStrings(params);
        break;
      case 'choir':
        this.playChoir(params);
        break;
      case 'brass':
        this.playBrass(params);
        break;
      case 'flute':
        this.playFlute(params);
        break;
      case 'timpani':
        this.playTimpani(params);
        break;
      case 'warDrum':
        this.playWarDrum(params);
        break;
    }
  }

  /**
   * 1. GREAT BELL (Bourdon / The Stillbell)
   * Authentic cast-bronze cathedral bell with minor-third tierce, twin beating
   * partials, deep lingering hum, and metallic bronze clapper impact.
   */
  private playGreatBell({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const tail = Math.max(4.5, durationSec * 1.45);
    const vol = velocity * 0.24;

    const voiceOut = this.ctx.createGain();
    voiceOut.gain.value = 1.0;
    const panner = this.createPanner(pan);
    voiceOut.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    const echoTap = this.ctx.createGain();
    echoTap.gain.value = 0.55;
    panner.connect(echoTap);
    echoTap.connect(this.bellEchoSend);

    // Classic European minor-third cast bronze partial profile:
    // [ratio, relAmp, decayMult, detuneHz]
    const partials: Array<[number, number, number, number]> = [
      [0.5, 0.72, 1.15, 0.0], // Hum (octave below, rings longest)
      [1.0, 0.95, 0.92, 0.35], // Prime A
      [1.0, 0.52, 0.88, -0.38], // Prime B (slow bronze warble)
      [1.189, 0.42, 0.68, 0.55], // Minor-third Tierce (the soul of a cast bell)
      [1.5, 0.34, 0.56, -0.45], // Quint
      [2.0, 0.62, 0.46, 0.75], // Nominal (pitch-defining bright strike)
      [2.0, 0.3, 0.42, -0.65], // Nominal twin shimmer
      [2.51, 0.16, 0.3, 0.0], // Decime
      [3.0, 0.22, 0.25, 0.0], // Superquint
      [4.02, 0.14, 0.17, 0.0], // Octave nominal metallic sheen
    ];

    for (const [ratio, amp, decayMult, detuneHz] of partials) {
      const f = freq * ratio + detuneHz;
      if (f > 11000) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const d = Math.max(0.45, tail * decayMult);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * amp * 0.28), t0 + d * 0.26);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc.connect(g);
      g.connect(voiceOut);
      osc.start(t0);
      osc.stop(t0 + d + 0.05);
    }

    // Metallic clapper strike transient (short clang on the bronze lip + FM metallic ping)
    this.triggerClapperStrike(t0, Math.min(3400, freq * 5.2), vol * 0.5, 0.048, voiceOut);
    this.triggerBronzePing(t0, freq * 2.0, vol * 0.36, 0.09, voiceOut);
  }

  /**
   * 1b. WAR BELL (Battle Bronze Bell — punchy, rapid-ready cast battle bell)
   * Cuts cleanly through battle drums and strings with unmistakable heavy bronze clang
   * and controlled decay so rhythmic riffs stay tight at 130–150 BPM.
   */
  private playWarBell({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const tail = Math.max(1.15, Math.min(3.2, durationSec * 1.45));
    const vol = velocity * 0.25;

    const voiceOut = this.ctx.createGain();
    const panner = this.createPanner(pan);
    voiceOut.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    const echoTap = this.ctx.createGain();
    echoTap.gain.value = 0.36;
    panner.connect(echoTap);
    echoTap.connect(this.bellEchoSend);

    const partials: Array<[number, number, number, number]> = [
      [0.5, 0.44, 0.92, 0.0], // Focused low hum
      [1.0, 1.0, 0.88, 0.55], // Prime A
      [1.0, 0.48, 0.82, -0.55], // Prime B (bronze beat)
      [1.189, 0.36, 0.54, 0.7], // Minor-third Tierce
      [1.5, 0.34, 0.46, 0.0], // Quint
      [2.0, 0.7, 0.38, 0.85], // Bright striking nominal
      [2.756, 0.26, 0.24, 0.0], // Iron-bronze bite
      [3.98, 0.18, 0.16, 0.0], // Sharp ring glint
    ];

    for (const [ratio, amp, decayMult, detuneHz] of partials) {
      const f = freq * ratio + detuneHz;
      if (f > 12500) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const d = Math.max(0.18, tail * decayMult);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * amp * 0.24), t0 + d * 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc.connect(g);
      g.connect(voiceOut);
      osc.start(t0);
      osc.stop(t0 + d + 0.04);
    }

    // Heavy iron clapper strike + crisp FM bronze attack
    this.triggerClapperStrike(t0, Math.min(4200, freq * 4.4), vol * 0.56, 0.036, voiceOut);
    this.triggerBronzePing(t0, freq * 2.0, vol * 0.46, 0.075, voiceOut);
  }

  /**
   * 3b. ANVIL BELL (Sharp Rhythmic Bronze Bell-Rim / Forge Clapper Accent)
   */
  private playAnvilBell({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.22, Math.min(0.65, durationSec));
    const vol = velocity * 0.17;

    const voiceOut = this.ctx.createGain();
    const panner = this.createPanner(pan);
    voiceOut.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    const ratios: Array<[number, number, number]> = [
      [1.0, 0.85, 0.9],
      [1.414, 0.52, 0.55],
      [2.16, 0.64, 0.45],
      [3.12, 0.42, 0.3],
      [4.58, 0.26, 0.2],
    ];
    for (const [ratio, amp, dm] of ratios) {
      const f = freq * ratio;
      if (f > 13500) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const pd = Math.max(0.08, d * dm);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + pd);
      osc.connect(g);
      g.connect(voiceOut);
      osc.start(t0);
      osc.stop(t0 + pd + 0.03);
    }

    this.triggerClapperStrike(t0, Math.min(5400, freq * 3.8), vol * 0.65, 0.022, voiceOut);
  }

  /**
   * 2. CARILLON BELL (Lead Singing Bronze Bell)
   * Expressive melodic cast bell designed to sing lead motifs clearly while
   * retaining unmistakable bronze tierce warmth and crisp mallet onset.
   */
  private playCarillonBell({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const tail = Math.max(2.6, durationSec * 1.55);
    const vol = velocity * 0.19;

    const voiceOut = this.ctx.createGain();
    voiceOut.gain.value = 1.0;
    const panner = this.createPanner(pan);
    voiceOut.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    const echoTap = this.ctx.createGain();
    echoTap.gain.value = 0.65;
    panner.connect(echoTap);
    echoTap.connect(this.bellEchoSend);

    const partials: Array<[number, number, number, number]> = [
      [0.5, 0.22, 1.0, 0.0], // Gentle hum anchor
      [1.0, 1.0, 0.9, 0.45], // Singing prime A
      [1.0, 0.45, 0.85, -0.45], // Singing prime B (warm shimmer)
      [1.189, 0.24, 0.52, 0.6], // Minor-third bronze tierce (subtle enough for clean melody)
      [1.5, 0.2, 0.44, 0.0], // Quint
      [2.0, 0.44, 0.36, 0.7], // Nominal
      [2.99, 0.16, 0.22, 0.0], // Upper shimmer
      [4.04, 0.09, 0.14, 0.0], // Silvery attack glint
    ];

    for (const [ratio, amp, decayMult, detuneHz] of partials) {
      const f = freq * ratio + detuneHz;
      if (f > 12500) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const d = Math.max(0.28, tail * decayMult);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * amp * 0.32), t0 + d * 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc.connect(g);
      g.connect(voiceOut);
      osc.start(t0);
      osc.stop(t0 + d + 0.04);
    }

    // Crisp bronze/felt mallet strike + shimmering FM bronze glint
    this.triggerClapperStrike(t0, Math.min(4800, freq * 3.4), vol * 0.42, 0.028, voiceOut);
    this.triggerBronzePing(t0, freq * 2.0, vol * 0.34, 0.065, voiceOut);
  }

  /**
   * 3. CHIME BELL (Distant Sympathetic Handbell / Valley Echo)
   * Delicate, glassy high-register bell partials bathed in hall reverb & delay.
   */
  private playChimeBell({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const tail = Math.max(2.2, durationSec * 1.4);
    const vol = velocity * 0.11;

    const voiceOut = this.ctx.createGain();
    const panner = this.createPanner(pan);
    voiceOut.connect(panner);
    // More wet than dry so chimes sound far away in the mist
    const dryTap = this.ctx.createGain();
    dryTap.gain.value = 0.42;
    panner.connect(dryTap);
    dryTap.connect(this.dryBus);
    panner.connect(this.reverbSend);
    panner.connect(this.bellEchoSend);

    const partials: Array<[number, number, number]> = [
      [1.0, 1.0, 0.95],
      [2.0, 0.38, 0.55],
      [2.756, 0.26, 0.35],
      [4.07, 0.14, 0.22],
    ];

    for (const [ratio, amp, decayMult] of partials) {
      const f = freq * ratio;
      if (f > 13500) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const d = Math.max(0.25, tail * decayMult);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc.connect(g);
      g.connect(voiceOut);
      osc.start(t0);
      osc.stop(t0 + d + 0.04);
    }
  }

  /**
   * 4. HARP (Celtic Harp / Plucked Lute)
   */
  private playHarp({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.8, durationSec * 1.25);
    const vol = velocity * 0.14;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 7.5), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.4), t0 + d * 0.78);
    filter.Q.value = 1.1;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.007);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.26), t0 + d * 0.28);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t0);
    const h2 = this.ctx.createGain();
    h2.gain.value = 0.28;

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, t0);
    const h3 = this.ctx.createGain();
    h3.gain.value = 0.1;

    osc1.connect(filter);
    osc2.connect(h2);
    h2.connect(filter);
    osc3.connect(h3);
    h3.connect(filter);

    const panner = this.createPanner(pan);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    osc1.start(t0);
    osc2.start(t0);
    osc3.start(t0);
    osc1.stop(t0 + d + 0.04);
    osc2.stop(t0 + d + 0.04);
    osc3.stop(t0 + d + 0.04);
  }

  /**
   * 5. CELLO (Warm Bowed Low Strings)
   */
  private playCello({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.5, durationSec);
    const vol = velocity * 0.15;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t0);
    lp.frequency.linearRampToValueAtTime(Math.min(1150, freq * 5.2), t0 + Math.min(0.7, d * 0.35));
    lp.frequency.linearRampToValueAtTime(420, t0 + d);
    lp.Q.value = 0.9;

    const env = this.ctx.createGain();
    const atk = Math.min(0.45, d * 0.26);
    const rel = Math.min(0.55, d * 0.3);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + atk);
    env.gain.setValueAtTime(vol * 0.9, t0 + Math.max(atk, d - rel));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);

    // Subtle delayed bow vibrato
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 4.6;
    lfoGain.gain.setValueAtTime(0.0001, t0);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, t0 + Math.min(0.9, d * 0.5));
    lfo.connect(lfoGain);

    for (const [type, detune] of [
      ['sawtooth', -4.5],
      ['triangle', 4.5],
    ] as const) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detune, t0);
      lfoGain.connect(osc.frequency);
      osc.connect(lp);
      osc.start(t0);
      osc.stop(t0 + d + 0.22);
    }

    lfo.start(t0);
    lfo.stop(t0 + d + 0.22);

    const panner = this.createPanner(pan);
    lp.connect(env);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);
  }

  /**
   * 6. STRINGS (Dark Chamber Ensemble Pad)
   */
  private playStrings({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.8, durationSec);
    const vol = velocity * 0.085;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t0);
    filter.frequency.linearRampToValueAtTime(1180, t0 + d * 0.48);
    filter.frequency.linearRampToValueAtTime(580, t0 + d + 0.25);

    const env = this.ctx.createGain();
    const atk = Math.min(0.95, d * 0.34);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + atk);
    env.gain.setValueAtTime(vol * 0.88, t0 + Math.max(atk, d * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.35);

    for (const detune of [-7.5, 0, 7.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detune, t0);
      osc.connect(filter);
      osc.start(t0);
      osc.stop(t0 + d + 0.4);
    }

    const panner = this.createPanner(pan);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);
  }

  /**
   * 7. CHOIR (Distant Abbey Voices — Dual Vowel Formant Pad)
   */
  private playChoir({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(1.0, durationSec);
    const vol = velocity * 0.12;

    // Two parallel bandpass vocal formants ("oo / dark ah" cathedral choir)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 460;
    f1.Q.value = 3.2;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1040;
    f2.Q.value = 4.0;

    const env = this.ctx.createGain();
    const atk = Math.min(1.1, d * 0.38);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + atk);
    env.gain.setValueAtTime(vol * 0.85, t0 + Math.max(atk, d * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);

    for (const detune of [-6, 6]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detune, t0);
      osc.connect(f1);
      osc.connect(f2);
      osc.start(t0);
      osc.stop(t0 + d + 0.5);
    }

    const panner = this.createPanner(pan);
    f1.connect(env);
    f2.connect(env);
    env.connect(panner);

    // Send choir heavily to stone-hall reverb so it floats behind the bells
    const dryTap = this.ctx.createGain();
    dryTap.gain.value = 0.45;
    panner.connect(dryTap);
    dryTap.connect(this.dryBus);
    panner.connect(this.reverbSend);
  }

  /**
   * 8. FLUTE (Misty Frontier Woodwind / Bowed Viola Double)
   */
  private playFlute({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.3, durationSec);
    const vol = velocity * 0.11;

    const env = this.ctx.createGain();
    const atk = Math.min(0.14, d * 0.22);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + atk);
    env.gain.setValueAtTime(vol * 0.86, t0 + Math.max(atk, d * 0.7));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.12);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    const harm = this.ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, t0);
    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.12;

    // Gentle delayed vibrato
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.1;
    lfoGain.gain.setValueAtTime(0.0001, t0);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.007, t0 + Math.min(0.45, d * 0.45));
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    osc.connect(env);
    harm.connect(harmGain);
    harmGain.connect(env);

    // Soft breath chiff at attack
    this.triggerClapperStrike(t0, Math.min(3400, freq * 2.2), vol * 0.16, 0.055, env);

    const panner = this.createPanner(pan);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    osc.start(t0);
    harm.start(t0);
    lfo.start(t0);
    osc.stop(t0 + d + 0.16);
    harm.stop(t0 + d + 0.16);
    lfo.stop(t0 + d + 0.16);
  }

  /**
   * 9. TIMPANI (Distant Felt-Mallet Abbey Kettle Drum)
   */
  private playTimpani({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.7, durationSec);
    const vol = velocity * 0.24;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.18, t0);
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.085);

    const over = this.ctx.createOscillator();
    over.type = 'triangle';
    over.frequency.setValueAtTime(freq * 1.5, t0);
    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.18, t0);
    overGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    osc.connect(lp);
    over.connect(overGain);
    overGain.connect(lp);
    lp.connect(env);

    const panner = this.createPanner(pan);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    osc.start(t0);
    over.start(t0);
    osc.stop(t0 + d + 0.05);
    over.stop(t0 + d + 0.05);
  }

  /**
   * 10. STACCATO STRINGS (Driving Spiccato Battle Cellos & Violas)
   */
  private playStaccatoStrings({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.1, Math.min(0.42, durationSec));
    const vol = velocity * 0.14;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2600, freq * 8.5), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 2.2), t0 + d);
    lp.Q.value = 1.4;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.04);

    for (const detune of [-5, 5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detune, t0);
      osc.connect(lp);
      osc.start(t0);
      osc.stop(t0 + d + 0.06);
    }

    const panner = this.createPanner(pan);
    lp.connect(env);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);
  }

  /**
   * 11. BRASS (Dark Tactical French Horns & War Trombones)
   */
  private playBrass({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const d = Math.max(0.25, durationSec);
    const vol = velocity * 0.14;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t0);
    lp.frequency.linearRampToValueAtTime(Math.min(2400, freq * 6.0), t0 + Math.min(0.11, d * 0.25));
    lp.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 2.6), t0 + d);
    lp.Q.value = 1.6;

    const env = this.ctx.createGain();
    const atk = Math.min(0.085, d * 0.2);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + atk);
    env.gain.setValueAtTime(vol * 0.88, t0 + Math.max(atk, d * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.12);

    for (const detune of [-6, 0, 6]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detune, t0);
      osc.connect(lp);
      osc.start(t0);
      osc.stop(t0 + d + 0.16);
    }

    const panner = this.createPanner(pan);
    lp.connect(env);
    env.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);
  }

  /**
   * 12. WAR DRUM (Heavy Taiko Boom for low notes < 130 Hz; Snare/Rim Crack for higher notes)
   */
  private playWarDrum({ freq, startTime, durationSec, velocity, pan }: PlayNoteParams) {
    const t0 = startTime;
    const panner = this.createPanner(pan);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);

    if (freq < 135) {
      // Heavy taiko / war-drum boom
      const d = Math.max(0.28, Math.min(0.65, durationSec));
      const vol = velocity * 0.34;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.max(95, freq * 1.9), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(36, freq * 0.68), t0 + 0.15);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc.connect(env);
      env.connect(panner);
      osc.start(t0);
      osc.stop(t0 + d + 0.04);

      // Leather beater slap
      this.triggerClapperStrike(t0, 680, vol * 0.38, 0.032, panner);
    } else {
      // Crisp military snare / rim crack
      const d = Math.max(0.09, Math.min(0.22, durationSec));
      const vol = velocity * 0.22;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq > 360 ? 2900 : 1750, t0);
      bp.Q.value = 1.1;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      src.connect(bp);
      bp.connect(env);
      env.connect(panner);
      src.start(t0);
      src.stop(t0 + d + 0.03);

      // Drum shell snap
      const body = this.ctx.createOscillator();
      const bodyG = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, t0);
      body.frequency.exponentialRampToValueAtTime(115, t0 + 0.06);
      bodyG.gain.setValueAtTime(vol * 0.45, t0);
      bodyG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      body.connect(bodyG);
      bodyG.connect(panner);
      body.start(t0);
      body.stop(t0 + 0.09);
    }
  }

  /**
   * Short inharmonic FM metallic strike glint that gives cast bronze bells
   * their unmistakable physical ring on impact.
   */
  private triggerBronzePing(
    t0: number,
    carrierHz: number,
    gainPeak: number,
    durSec: number,
    dest: AudioNode
  ) {
    if (carrierHz > 9000) return;
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const outGain = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierHz, t0);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierHz * 1.414, t0); // Inharmonic bronze ratio

    modGain.gain.setValueAtTime(carrierHz * 1.25, t0);
    modGain.gain.exponentialRampToValueAtTime(1, t0 + durSec);

    outGain.gain.setValueAtTime(0.0001, t0);
    outGain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.003);
    outGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(outGain);
    outGain.connect(dest);

    carrier.start(t0);
    mod.start(t0);
    carrier.stop(t0 + durSec + 0.02);
    mod.stop(t0 + durSec + 0.02);
  }

  private triggerClapperStrike(
    t0: number,
    centerHz: number,
    gainPeak: number,
    durSec: number,
    dest: AudioNode
  ) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.max(220, Math.min(7500, centerHz)), t0);
    bp.Q.value = 3.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + durSec + 0.02);
  }

  private createPanner(pan: number): StereoPannerNode | GainNode {
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return this.ctx.createGain();
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createPinkNoiseBuffer(durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buf = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
      // Smooth loop seam over last 250ms
      const fadeSamples = Math.min(Math.floor(this.ctx.sampleRate * 0.25), Math.floor(length / 4));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        out[length - fadeSamples + i] =
          out[length - fadeSamples + i] * (1 - t) + out[i] * t;
      }
    }
    return buf;
  }

  private createCathedralIR(durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const env = Math.pow(1 - progress, decay);
        // Subtle early-reflection swell + smooth stone-hall tail
        const preFade = i < this.ctx.sampleRate * 0.025 ? i / (this.ctx.sampleRate * 0.025) : 1;
        const white = (Math.random() * 2 - 1) * env * preFade;
        // Progressive high-frequency absorption as sound bounces off damp stone
        const coeff = 0.32 + progress * 0.52;
        lp = lp * coeff + white * (1 - coeff);
        data[i] = lp;
      }
    }
    return impulse;
  }
}
