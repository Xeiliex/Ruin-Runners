import type { MusicScore, ScoreBar } from '../theory';
import { arpBar, n } from '../theory';

/**
 * The signature 5-note Stillbell Leitmotif ("Five to Hold Two"):
 *   D5 -> A4 -> Bb4 -> F4 -> E4
 *
 * Five notes for the five scattered counter-bells; framed by the stark
 * fifth (D5-A4) and unresolved half-step sigh (F4-E4) of Light & Darkness.
 * Exported so future event variations (Camp, Ruins, Combat, Boss, Tragedy)
 * can quote and transform this exact motif.
 */
export const STILLBELL_MOTIF = ['D5', 'A4', 'Bb4', 'F4', 'E4'] as const;

// ---------------------------------------------------------------------------
// INTRO — "The Niche in the Rain" (4 bars, plays once on Title Screen entry)
// ---------------------------------------------------------------------------
const INTRO_BARS: ScoreBar[] = [
  {
    chord: 'Dm (Stillbell Toll)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.5, 0.86)] },
    ],
  },
  {
    chord: 'Dm (Sympathetic Answer)',
    tracks: [
      {
        instrument: 'chimeBell',
        pan: 0.55,
        notes: [n(0.5, 'A5', 2.4, 0.48), n(2.0, 'D5', 2.2, 0.42, -0.45)],
      },
      { instrument: 'cello', pan: -0.15, notes: [n(0.5, 'D2', 2.6, 0.48)] },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'cello', pan: -0.15, notes: [n(0, 'Bb1', 3.0, 0.52)] },
      {
        instrument: 'harp',
        pan: -0.32,
        notes: arpBar(['Bb2', 'F3', 'A3', 'D4', 'F4', 'A3'], 0.5, 2.0, 0.38),
      },
      { instrument: 'chimeBell', pan: 0.48, notes: [n(2.0, 'F5', 2.0, 0.34)] },
    ],
  },
  {
    chord: 'Asus4 -> A',
    tracks: [
      { instrument: 'cello', pan: -0.15, notes: [n(0, 'A1', 3.0, 0.54)] },
      {
        instrument: 'harp',
        pan: -0.32,
        notes: arpBar(['A2', 'E3', 'A3', 'D4', 'C#4', 'E4'], 0.5, 1.9, 0.4),
      },
      { instrument: 'carillonBell', pan: 0.08, notes: [n(2.5, 'A4', 1.4, 0.44)] },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION A — "Alderbrook Dusk" (8 bars — intimate statement of the 5-note motif)
// ---------------------------------------------------------------------------
const SECTION_A_BARS: ScoreBar[] = [
  {
    chord: 'Dm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.0, 0.74)] },
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'D5', 2.2, 0.74), n(2.0, 'A4', 1.5, 0.62)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['D3', 'A3', 'F4', 'A3', 'D4', 'F4'], 0.5, 1.9, 0.42),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 3.0, 0.58)] },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'carillonBell', pan: 0.1, notes: [n(0, 'Bb4', 3.0, 0.7)] },
      {
        instrument: 'chimeBell',
        pan: 0.58,
        notes: [n(1.5, 'F5', 2.0, 0.36), n(2.5, 'D5', 1.8, 0.32, -0.5)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['Bb2', 'F3', 'D4', 'F3', 'A3', 'D4'], 0.5, 1.9, 0.42),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 3.0, 0.56)] },
    ],
  },
  {
    chord: 'Gm7',
    tracks: [
      { instrument: 'carillonBell', pan: 0.1, notes: [n(0, 'F4', 2.6, 0.64)] },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['G2', 'D3', 'Bb3', 'D3', 'F3', 'Bb3'], 0.5, 1.9, 0.4),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'G1', 3.0, 0.56)] },
    ],
  },
  {
    chord: 'Asus4 -> A7',
    tracks: [
      { instrument: 'carillonBell', pan: 0.1, notes: [n(0, 'E4', 2.8, 0.62)] },
      {
        instrument: 'chimeBell',
        pan: 0.54,
        notes: [n(1.5, 'C#5', 1.9, 0.35), n(2.5, 'A5', 2.0, 0.32)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['A2', 'E3', 'A3', 'D4', 'C#4', 'E4'], 0.5, 1.8, 0.4),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 3.0, 0.56)] },
    ],
  },
  {
    chord: 'Dm (Answer Phrase)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.0, 0.76)] },
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'D5', 1.6, 0.72), n(1.5, 'E5', 1.2, 0.66), n(2.5, 'F5', 1.2, 0.7)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['D3', 'A3', 'F4', 'A3', 'E4', 'F4'], 0.5, 1.9, 0.44),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 3.0, 0.6)] },
      {
        instrument: 'strings',
        pan: 0.2,
        notes: [n(0, ['D3', 'F3', 'A3'], 3.1, 0.34)],
      },
    ],
  },
  {
    chord: 'C',
    tracks: [
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'E5', 2.2, 0.72), n(2.0, 'C5', 1.4, 0.62)],
      },
      {
        instrument: 'chimeBell',
        pan: -0.52,
        notes: [n(1.5, 'G5', 1.8, 0.3)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['C3', 'G3', 'E4', 'G3', 'C4', 'E4'], 0.5, 1.9, 0.44),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'C2', 3.0, 0.6)] },
      {
        instrument: 'strings',
        pan: 0.2,
        notes: [n(0, ['C3', 'E3', 'G3'], 3.1, 0.36)],
      },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'D5', 1.8, 0.7), n(1.5, 'A4', 1.8, 0.62)],
      },
      { instrument: 'chimeBell', pan: 0.56, notes: [n(2.0, 'F5', 2.0, 0.36)] },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['Bb2', 'F3', 'D4', 'F3', 'A3', 'D4'], 0.5, 1.9, 0.42),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 3.0, 0.58)] },
      {
        instrument: 'strings',
        pan: 0.2,
        notes: [n(0, ['Bb2', 'D3', 'F3'], 3.1, 0.38)],
      },
    ],
  },
  {
    chord: 'Asus4 -> A7',
    tracks: [
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'A4', 2.1, 0.64), n(2.0, 'E4', 1.5, 0.54)],
      },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['A2', 'E3', 'A3', 'D4', 'C#4', 'E4'], 0.5, 1.8, 0.42),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 3.0, 0.6)] },
      {
        instrument: 'strings',
        pan: 0.2,
        notes: [n(0, ['A2', 'C#3', 'E3'], 3.1, 0.42)],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION B — "Five to Hold Two" (8 bars — Strings, Abbey Choir & Woodwind swell)
// ---------------------------------------------------------------------------
const SECTION_B_BARS: ScoreBar[] = [
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'greatBell', pan: -0.08, notes: [n(0, 'Bb2', 3.8, 0.68)] },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'F5', 1.6, 0.72), n(1.5, 'E5', 1.2, 0.66), n(2.5, 'D5', 1.1, 0.66)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'F5', 1.5, 0.48), n(1.5, 'E5', 1.0, 0.44), n(2.5, 'D5', 0.8, 0.44)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['Bb2', 'F3', 'A3', 'D4', 'F4', 'D4'], 0.5, 1.9, 0.45),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 3.0, 0.64)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['Bb2', 'D3', 'F3', 'A3'], 3.1, 0.48)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4'], 3.1, 0.38)] },
    ],
  },
  {
    chord: 'C',
    tracks: [
      { instrument: 'greatBell', pan: 0.08, notes: [n(0, 'C2', 3.8, 0.68)] },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'C5', 2.2, 0.72), n(2.0, 'G4', 1.4, 0.62)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'C5', 2.0, 0.46), n(2.0, 'G4', 1.1, 0.42)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['C3', 'G3', 'C4', 'E4', 'G4', 'E4'], 0.5, 1.9, 0.45),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'C2', 3.0, 0.64)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['C3', 'E3', 'G3'], 3.1, 0.48)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['C4', 'E4'], 3.1, 0.4)] },
    ],
  },
  {
    chord: 'Dm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.0, 0.78)] },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'D5', 1.6, 0.76), n(1.5, 'A4', 1.2, 0.66), n(2.5, 'Bb4', 1.1, 0.68)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'D5', 1.5, 0.5), n(1.5, 'A4', 1.0, 0.44), n(2.5, 'Bb4', 0.8, 0.46)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['D3', 'A3', 'D4', 'F4', 'A4', 'F4'], 0.5, 1.9, 0.46),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 3.0, 0.66)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['D3', 'F3', 'A3'], 3.1, 0.52)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'A4'], 3.1, 0.44)] },
    ],
  },
  {
    chord: 'F',
    tracks: [
      { instrument: 'carillonBell', pan: 0.12, notes: [n(0, 'C5', 2.8, 0.74)] },
      { instrument: 'flute', pan: -0.22, notes: [n(0, 'C5', 2.5, 0.48)] },
      {
        instrument: 'chimeBell',
        pan: 0.56,
        notes: [n(1.5, 'A5', 2.0, 0.4), n(2.5, 'F5', 1.8, 0.36, -0.48)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['F2', 'C3', 'F3', 'A3', 'C4', 'A3'], 0.5, 1.9, 0.45),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'F2', 3.0, 0.64)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['F3', 'A3', 'C4'], 3.1, 0.5)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['C4', 'F4'], 3.1, 0.44)] },
    ],
  },
  {
    chord: 'Gm7 (Distant Drums Enter)',
    tracks: [
      { instrument: 'greatBell', pan: -0.06, notes: [n(0, 'G2', 3.8, 0.72)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'G2', 1.6, 0.46), n(2.0, 'D2', 1.2, 0.34)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'D5', 1.6, 0.76), n(1.5, 'C5', 1.2, 0.68), n(2.5, 'Bb4', 1.1, 0.68)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'D5', 1.5, 0.5), n(1.5, 'C5', 1.0, 0.46), n(2.5, 'Bb4', 0.8, 0.46)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['G2', 'D3', 'G3', 'Bb3', 'D4', 'Bb3'], 0.5, 1.9, 0.46),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'G1', 3.0, 0.68)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['G2', 'Bb2', 'D3', 'F3'], 3.1, 0.54)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'G4'], 3.1, 0.48)] },
    ],
  },
  {
    chord: 'Dm/F',
    tracks: [
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'F2', 1.5, 0.44), n(2.5, 'D2', 1.0, 0.34)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'A4', 2.2, 0.72), n(2.0, 'F4', 1.4, 0.64)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'A4', 2.0, 0.46), n(2.0, 'F4', 1.1, 0.42)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['F2', 'A2', 'D3', 'F3', 'A3', 'F3'], 0.5, 1.9, 0.46),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'F2', 3.0, 0.68)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['F2', 'A2', 'D3'], 3.1, 0.54)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4'], 3.1, 0.46)] },
    ],
  },
  {
    chord: 'Eb (Shadow of The Scar — Neapolitan)',
    tracks: [
      { instrument: 'greatBell', pan: 0.06, notes: [n(0, 'Eb2', 4.0, 0.82)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'Eb2', 1.6, 0.54), n(2.0, 'Bb1', 1.2, 0.4)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.12,
        notes: [n(0, 'Eb5', 1.6, 0.78), n(1.5, 'D5', 1.2, 0.7), n(2.5, 'Bb4', 1.1, 0.68)],
      },
      {
        instrument: 'flute',
        pan: -0.22,
        notes: [n(0, 'Eb5', 1.5, 0.52), n(1.5, 'D5', 1.0, 0.48), n(2.5, 'Bb4', 0.8, 0.44)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['Eb2', 'Bb2', 'Eb3', 'G3', 'Bb3', 'G3'], 0.5, 1.9, 0.48),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Eb2', 3.0, 0.7)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['Eb2', 'G2', 'Bb2', 'Eb3'], 3.1, 0.58)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['Eb4', 'G4'], 3.1, 0.52)] },
    ],
  },
  {
    chord: 'A7 (Harmonic Cliffhanger)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 4.0, 0.84)] },
      {
        instrument: 'timpani',
        pan: -0.1,
        notes: [n(0, 'A1', 1.4, 0.56), n(1.5, 'A1', 1.0, 0.46), n(2.5, 'E2', 0.9, 0.52)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'A4', 2.0, 0.76), n(2.0, 'C#5', 1.4, 0.78)],
      },
      {
        instrument: 'chimeBell',
        pan: 0.55,
        notes: [n(1.0, 'E5', 2.0, 0.42), n(2.0, 'A5', 2.2, 0.46, -0.5)],
      },
      {
        instrument: 'harp',
        pan: -0.38,
        notes: arpBar(['A2', 'E3', 'A3', 'C#4', 'E4', 'A4'], 0.5, 1.9, 0.5),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 3.0, 0.72)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['A2', 'C#3', 'E3', 'G3'], 3.1, 0.62)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['C#4', 'E4', 'A4'], 3.1, 0.58)] },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION C — "The Harmonic Cage" (8 bars — Cathedral Climax & Stillbell Decay)
// ---------------------------------------------------------------------------
const SECTION_C_BARS: ScoreBar[] = [
  {
    chord: 'Dm (Grand Toll)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.4, 0.92)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'D2', 1.8, 0.62), n(2.0, 'A1', 1.2, 0.46)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.08,
        notes: [n(0, 'D5', 1.8, 0.86), n(1.5, 'A4', 1.6, 0.76)],
      },
      {
        instrument: 'chimeBell',
        pan: 0.58,
        notes: [n(0.5, 'D6', 2.4, 0.46), n(2.0, 'A5', 2.2, 0.42, -0.52)],
      },
      {
        instrument: 'harp',
        pan: -0.36,
        notes: arpBar(['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.5, 2.0, 0.52),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 3.0, 0.74)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['D3', 'F3', 'A3', 'D4'], 3.1, 0.64)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4', 'A4'], 3.1, 0.6)] },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'greatBell', pan: -0.08, notes: [n(0, 'Bb2', 4.0, 0.82)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'Bb1', 1.6, 0.56), n(2.0, 'F2', 1.2, 0.42)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.08,
        notes: [n(0, 'Bb4', 2.2, 0.82), n(2.0, 'D5', 1.4, 0.76)],
      },
      {
        instrument: 'chimeBell',
        pan: -0.52,
        notes: [n(1.0, 'F5', 2.0, 0.42), n(2.5, 'A5', 2.0, 0.4, 0.52)],
      },
      {
        instrument: 'harp',
        pan: -0.36,
        notes: arpBar(['Bb2', 'F3', 'Bb3', 'D4', 'F4', 'A4'], 0.5, 2.0, 0.52),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 3.0, 0.72)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['Bb2', 'D3', 'F3', 'A3'], 3.1, 0.62)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4', 'Bb4'], 3.1, 0.58)] },
    ],
  },
  {
    chord: 'Gm7',
    tracks: [
      { instrument: 'greatBell', pan: 0.08, notes: [n(0, 'G2', 4.0, 0.8)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'G1', 1.6, 0.56), n(2.0, 'D2', 1.2, 0.44)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.08,
        notes: [n(0, 'F5', 1.6, 0.84), n(1.5, 'E5', 1.2, 0.76), n(2.5, 'D5', 1.1, 0.76)],
      },
      { instrument: 'chimeBell', pan: 0.56, notes: [n(1.0, 'Bb5', 2.2, 0.44)] },
      {
        instrument: 'harp',
        pan: -0.36,
        notes: arpBar(['G2', 'D3', 'G3', 'Bb3', 'D4', 'F4'], 0.5, 2.0, 0.52),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'G1', 3.0, 0.72)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['G2', 'Bb2', 'D3', 'F3'], 3.1, 0.64)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'G4', 'Bb4'], 3.1, 0.6)] },
    ],
  },
  {
    chord: 'A7 (Carillon Crest)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 4.4, 0.88)] },
      {
        instrument: 'timpani',
        pan: -0.12,
        notes: [n(0, 'A1', 1.8, 0.6), n(2.0, 'E2', 1.2, 0.46)],
      },
      { instrument: 'carillonBell', pan: 0.08, notes: [n(0, 'E5', 2.9, 0.86)] },
      {
        instrument: 'chimeBell',
        pan: 0.58,
        notes: [
          n(0.5, 'A5', 2.2, 0.48, -0.45),
          n(1.5, 'C#6', 2.2, 0.46, 0.45),
          n(2.5, 'E6', 2.4, 0.42, 0.0),
        ],
      },
      {
        instrument: 'harp',
        pan: -0.36,
        notes: arpBar(['A2', 'E3', 'A3', 'C#4', 'E4', 'A4'], 0.5, 2.0, 0.52),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 3.0, 0.74)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['A2', 'C#3', 'E3', 'A3'], 3.1, 0.66)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['C#4', 'E4', 'A4'], 3.1, 0.62)] },
    ],
  },
  {
    chord: 'Bbmaj7 (Exhale)',
    tracks: [
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'F5', 2.1, 0.68), n(2.0, 'D5', 1.4, 0.6)],
      },
      { instrument: 'flute', pan: -0.2, notes: [n(0, 'D5', 2.8, 0.42)] },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['Bb2', 'F3', 'A3', 'D4', 'A3', 'F3'], 0.5, 1.9, 0.44),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 3.0, 0.58)] },
      { instrument: 'strings', pan: 0.2, notes: [n(0, ['Bb2', 'D3', 'F3'], 3.1, 0.44)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4'], 3.1, 0.34)] },
    ],
  },
  {
    chord: 'Gm7 (Into the Mist)',
    tracks: [
      {
        instrument: 'carillonBell',
        pan: 0.1,
        notes: [n(0, 'Bb4', 1.6, 0.62), n(1.5, 'A4', 1.8, 0.56)],
      },
      { instrument: 'chimeBell', pan: 0.52, notes: [n(2.0, 'F5', 2.2, 0.36)] },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['G2', 'D3', 'Bb3', 'D4', 'Bb3', 'D3'], 0.5, 1.9, 0.4),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'G1', 3.0, 0.54)] },
      { instrument: 'strings', pan: 0.2, notes: [n(0, ['G2', 'Bb2', 'D3'], 3.1, 0.34)] },
    ],
  },
  {
    chord: 'Asus4 -> A',
    tracks: [
      { instrument: 'carillonBell', pan: 0.1, notes: [n(0, 'E4', 2.8, 0.56)] },
      { instrument: 'chimeBell', pan: -0.5, notes: [n(1.5, 'A5', 2.4, 0.34)] },
      {
        instrument: 'harp',
        pan: -0.34,
        notes: arpBar(['A2', 'E3', 'A3', 'D4', 'C#4', 'E3'], 0.5, 1.9, 0.38),
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 3.0, 0.48)] },
    ],
  },
  {
    chord: 'Dm (Lone Stillbell Stillness)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 4.8, 0.84)] },
      {
        instrument: 'chimeBell',
        pan: 0.56,
        notes: [n(1.5, 'A5', 2.4, 0.42), n(2.5, 'D5', 2.2, 0.36, -0.45)],
      },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 3.0, 0.46)] },
    ],
  },
];

/**
 * Title Screen Theme: "Five to Hold Two (The Stillbell Nocturne)"
 *
 * Key: D Minor | Meter: 3/4 | Tempo: 66 BPM
 * Structure: Intro (4) -> [ A (8) -> B (8) -> C (8) ] looping seamlessly
 */
export const TITLE_THEME_SCORE: MusicScore = {
  id: 'title_five_to_hold_two',
  title: 'Five to Hold Two (The Stillbell Nocturne)',
  bpm: 66,
  beatsPerBar: 3,
  masterGain: 1.15,
  reverbSend: 0.52,
  bellEchoSend: 0.38,
  ambience: {
    rain: 0.055,
    dronePitch: 'D2',
    droneGain: 0.022,
  },
  sections: {
    intro: {
      id: 'intro',
      label: 'The Niche in the Rain',
      bars: INTRO_BARS,
    },
    a: {
      id: 'a',
      label: 'Alderbrook Dusk',
      bars: SECTION_A_BARS,
    },
    b: {
      id: 'b',
      label: 'Five to Hold Two',
      bars: SECTION_B_BARS,
    },
    c: {
      id: 'c',
      label: 'The Harmonic Cage',
      bars: SECTION_C_BARS,
    },
  },
  introOrder: ['intro'],
  loopOrder: ['a', 'b', 'c'],
};
