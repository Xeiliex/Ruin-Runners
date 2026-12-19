/**
 * Music theory helpers and score scripting primitives for the
 * Ruin-Runners of Aressia WebAudio Soundtrack Engine.
 */

export type InstrumentId =
  | 'greatBell'
  | 'warBell'
  | 'carillonBell'
  | 'chimeBell'
  | 'anvilBell'
  | 'harp'
  | 'cello'
  | 'staccatoStrings'
  | 'strings'
  | 'choir'
  | 'brass'
  | 'flute'
  | 'timpani'
  | 'warDrum';

export interface NoteEvent {
  /** Beat offset inside the bar (0-indexed; e.g., 0, 0.5, 1, 1.5, 2, 2.5 in 3/4). */
  beat: number;
  /** Pitch name like "D4", "Bb3", "F#5", or chord array like ["D3", "F3", "A3"]. */
  pitch: string | string[];
  /** Duration in beats. */
  dur: number;
  /** Velocity 0..1 (default 0.7). */
  vel?: number;
  /** Optional stereo pan -1..1 (overrides track default pan). */
  pan?: number;
  /** Optional strum spread in seconds for chord arrays (default 0.028s on harp, 0 otherwise). */
  strum?: number;
}

export interface BarTrack {
  instrument: InstrumentId;
  /** Default stereo pan -1 (left) to +1 (right). */
  pan?: number;
  /** Track-level gain multiplier (default 1.0). */
  gain?: number;
  /** Notes scheduled within this bar. */
  notes: NoteEvent[];
}

export interface ScoreBar {
  /** Optional human-readable label / chord symbol for readability while composing. */
  chord?: string;
  tracks: BarTrack[];
}

export interface ScoreSection {
  id: string;
  label: string;
  bars: ScoreBar[];
}

export interface AmbienceSpec {
  /** Subtle rain ambience level (0 = off, 0.01..0.15 = gentle rain). */
  rain?: number;
  /** Subtle low bronze sympathetic drone note & gain. */
  dronePitch?: string;
  droneGain?: number;
}

export interface MusicScore {
  id: string;
  title: string;
  /** Quarter-note beats per minute. */
  bpm: number;
  /** Beats per bar (e.g., 3 for 3/4, 4 for 4/4). */
  beatsPerBar: number;
  /** Master mix trim for this piece (default 1.0). */
  masterGain?: number;
  /** Wet stone-hall reverb send amount (0..1, default 0.45). */
  reverbSend?: number;
  /** Sympathetic bell echo send amount (0..1, default 0.35). */
  bellEchoSend?: number;
  ambience?: AmbienceSpec;
  /** Ordered section map. */
  sections: Record<string, ScoreSection>;
  /** Initial play-once sequence of section IDs (e.g., ['intro']). */
  introOrder?: string[];
  /** Repeating loop sequence of section IDs (e.g., ['a', 'b', 'c']). */
  loopOrder: string[];
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const freqCache = new Map<string, number>();

/** Convert a scientific pitch string (e.g. "D4", "Bb2", "F#5") to Hz. */
export function noteToFreq(note: string): number {
  const cached = freqCache.get(note);
  if (cached !== undefined) return cached;

  const match = /^([A-G][#b]?)(-?\d)$/.exec(note.trim());
  if (!match) return 0;

  const semitone = NOTE_SEMITONES[match[1]];
  if (semitone === undefined) return 0;

  const octave = parseInt(match[2], 10);
  const midi = (octave + 1) * 12 + semitone;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  freqCache.set(note, freq);
  return freq;
}

/**
 * Compact helper to build a NoteEvent cleanly in score scripts.
 * Example: n(0, 'D5', 1.5, 0.78) or n(0, ['D3', 'F3', 'A3'], 3, 0.5)
 */
export function n(
  beat: number,
  pitch: string | string[],
  dur: number,
  vel = 0.7,
  pan?: number,
  strum?: number
): NoteEvent {
  const ev: NoteEvent = { beat, pitch, dur, vel };
  if (pan !== undefined) ev.pan = pan;
  if (strum !== undefined) ev.strum = strum;
  return ev;
}

/**
 * Helper to create a rolling harp arpeggio across a bar from a list of pitches.
 */
export function arpBar(
  pitches: string[],
  stepBeats = 0.5,
  durBeats = 1.8,
  baseVel = 0.42,
  startBeat = 0
): NoteEvent[] {
  return pitches
    .map((p, idx) => {
      if (!p || p === '-') return null;
      // Gentle musical accent on downbeat (idx 0) and natural human taper
      const accent = idx === 0 ? 1.12 : idx === 3 ? 0.96 : 0.86;
      return n(startBeat + idx * stepBeats, p, durBeats, Math.min(1, baseVel * accent));
    })
    .filter((x): x is NoteEvent => x !== null);
}
