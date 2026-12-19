import { BellOrchestra } from './instruments';
import type { InstrumentId, MusicScore, ScoreBar, ScoreSection } from './theory';
import { noteToFreq } from './theory';

export interface BellPulseEvent {
  instrument: 'greatBell' | 'warBell' | 'carillonBell' | 'chimeBell' | 'anvilBell';
  intensity: number;
  pitch: string;
  /** Wall-clock `performance.now()` ms when the strike is audible. */
  atPerfMs: number;
}

export interface PlaybackState {
  scoreId: string | null;
  sectionId: string;
  sectionLabel: string;
  barIndex: number;
  chord: string;
  isPlaying: boolean;
}

const LOOKAHEAD_MS = 35;
const SCHEDULE_AHEAD_SEC = 0.18;

/**
 * Sample-accurate WebAudio Lookahead Music Sequencer.
 *
 * Plays structured multi-section `MusicScore` compositions through `BellOrchestra`
 * with zero setInterval timing jitter, supporting intro -> looping section chains,
 * chord strums, subtle humanization, and visual bell-pulse hooks.
 */
export class MusicSequencer {
  private ctx: AudioContext;
  private orchestra: BellOrchestra;
  private score: MusicScore | null = null;

  private timerId: number | null = null;
  private isRunning = false;
  private hasStartedPlayback = false;

  // Position state in the score
  private inIntro = false;
  private orderIndex = 0;
  private barIndex = 0;
  private nextBarTime = 0;

  private currentSectionId = '';
  private currentSectionLabel = '';
  private currentChord = '';

  private bellListeners = new Set<(ev: BellPulseEvent) => void>();

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.orchestra = new BellOrchestra(ctx, destination);
  }

  public onBellPulse(listener: (ev: BellPulseEvent) => void): () => void {
    this.bellListeners.add(listener);
    return () => this.bellListeners.delete(listener);
  }

  public getScoreId(): string | null {
    return this.score?.id ?? null;
  }

  public getPlaybackState(): PlaybackState {
    return {
      scoreId: this.score?.id ?? null,
      sectionId: this.currentSectionId,
      sectionLabel: this.currentSectionLabel,
      barIndex: this.barIndex,
      chord: this.currentChord,
      isPlaying: this.isRunning && this.hasStartedPlayback && this.ctx.state === 'running',
    };
  }

  public playScore(score: MusicScore) {
    if (this.score?.id === score.id && this.isRunning) {
      return;
    }

    this.stop();
    this.score = score;
    this.isRunning = true;
    this.hasStartedPlayback = false;

    this.inIntro = Boolean(score.introOrder && score.introOrder.length > 0);
    this.orderIndex = 0;
    this.barIndex = 0;

    this.orchestra.setMix(
      score.masterGain ?? 1.0,
      score.reverbSend ?? 0.48,
      score.bellEchoSend ?? 0.34
    );
    this.orchestra.setEchoTempo(score.bpm);

    this.startLoop();
  }

  public stop() {
    this.isRunning = false;
    this.hasStartedPlayback = false;
    this.score = null;
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.orchestra.stopAmbience(0.5);
  }

  private startLoop() {
    if (typeof window === 'undefined') return;
    if (this.timerId !== null) window.clearInterval(this.timerId);

    this.tick();
    this.timerId = window.setInterval(() => this.tick(), LOOKAHEAD_MS);
  }

  private tick() {
    if (!this.isRunning || !this.score) return;
    if (this.ctx.state !== 'running') return;

    // First moment AudioContext is actually running: start cleanly at Bar 0 + fade ambience in
    if (!this.hasStartedPlayback) {
      this.hasStartedPlayback = true;
      this.nextBarTime = this.ctx.currentTime + 0.08;
      this.orchestra.startAmbience(this.score.ambience);
    }

    // If the tab slept in the background, resync cleanly without dumping a burst of missed bars
    if (this.nextBarTime < this.ctx.currentTime - 0.5) {
      this.nextBarTime = this.ctx.currentTime + 0.08;
    }

    const secPerBeat = 60 / this.score.bpm;
    const barDurSec = secPerBeat * this.score.beatsPerBar;

    while (this.nextBarTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const section = this.getCurrentSection();
      if (!section || section.bars.length === 0) break;

      const bar = section.bars[this.barIndex];
      this.currentSectionId = section.id;
      this.currentSectionLabel = section.label;
      this.currentChord = bar.chord ?? '';

      this.scheduleBar(bar, this.nextBarTime, secPerBeat);

      this.nextBarTime += barDurSec;
      this.advanceBar(section);
    }
  }

  private getCurrentSection(): ScoreSection | null {
    if (!this.score) return null;
    const list = this.inIntro ? this.score.introOrder ?? [] : this.score.loopOrder;
    if (list.length === 0) return null;
    const id = list[this.orderIndex % list.length];
    return this.score.sections[id] ?? null;
  }

  private advanceBar(section: ScoreSection) {
    if (!this.score) return;
    this.barIndex++;
    if (this.barIndex >= section.bars.length) {
      this.barIndex = 0;
      this.orderIndex++;

      if (this.inIntro) {
        const introLen = this.score.introOrder?.length ?? 0;
        if (this.orderIndex >= introLen) {
          this.inIntro = false;
          this.orderIndex = 0;
        }
      } else {
        const loopLen = Math.max(1, this.score.loopOrder.length);
        this.orderIndex = this.orderIndex % loopLen;
      }
    }
  }

  private scheduleBar(bar: ScoreBar, barStartTime: number, secPerBeat: number) {
    const perfNow = performance.now();
    const ctxNow = this.ctx.currentTime;

    for (const track of bar.tracks) {
      const trackPan = track.pan ?? 0;
      const trackGain = track.gain ?? 1.0;

      for (const note of track.notes) {
        const pitches = Array.isArray(note.pitch) ? note.pitch : [note.pitch];
        const baseStart = barStartTime + note.beat * secPerBeat;
        const durSec = Math.max(0.08, note.dur * secPerBeat);
        const vel = Math.max(0, Math.min(1, (note.vel ?? 0.7) * trackGain));
        const pan = note.pan ?? trackPan;
        const defaultStrum = track.instrument === 'harp' ? 0.026 : 0.012;
        const strum = note.strum ?? (pitches.length > 1 ? defaultStrum : 0);

        pitches.forEach((p, idx) => {
          const freq = noteToFreq(p);
          if (freq <= 0) return;
          const noteStart = baseStart + idx * strum;

          this.orchestra.playNote({
            instrument: track.instrument,
            freq,
            startTime: noteStart,
            durationSec: durSec,
            velocity: vel,
            pan,
          });

          if (idx === 0 && this.isBellInstrument(track.instrument) && this.bellListeners.size > 0) {
            const delayMs = Math.max(0, (noteStart - ctxNow) * 1000);
            const ev: BellPulseEvent = {
              instrument: track.instrument,
              intensity: vel,
              pitch: p,
              atPerfMs: perfNow + delayMs,
            };
            for (const listener of this.bellListeners) {
              listener(ev);
            }
          }
        });
      }
    }
  }

  private isBellInstrument(
    inst: InstrumentId
  ): inst is 'greatBell' | 'warBell' | 'carillonBell' | 'chimeBell' | 'anvilBell' {
    return (
      inst === 'greatBell' ||
      inst === 'warBell' ||
      inst === 'carillonBell' ||
      inst === 'chimeBell' ||
      inst === 'anvilBell'
    );
  }
}
