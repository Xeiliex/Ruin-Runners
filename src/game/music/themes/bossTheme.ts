import type { MusicScore, NoteEvent, ScoreBar } from '../theory';
import { n } from '../theory';

function bossGallop(root: string, fifth: string, flatTwo: string, vel = 0.7): NoteEvent[] {
  return [
    n(0.0, root, 0.3, vel * 1.15),
    n(0.5, root, 0.25, vel * 0.8),
    n(1.0, fifth, 0.3, vel * 0.98),
    n(1.5, root, 0.25, vel * 0.84),
    n(2.0, flatTwo, 0.3, vel * 1.1),
    n(2.5, root, 0.25, vel * 0.82),
    n(3.0, fifth, 0.3, vel * 1.0),
    n(3.5, root, 0.25, vel * 0.92),
  ];
}

function bossDrums(fill = false): NoteEvent[] {
  const base: NoteEvent[] = [
    n(0.0, 'D2', 0.4, 0.96),
    n(0.5, 'D2', 0.3, 0.72),
    n(1.0, 'D4', 0.2, 0.86),
    n(1.5, 'D2', 0.3, 0.78),
    n(2.0, 'D2', 0.4, 0.94),
    n(2.5, 'D2', 0.3, 0.76),
    n(3.0, 'D4', 0.2, 0.9),
    n(3.5, 'D2', 0.3, 0.82),
  ];
  if (fill) {
    base.push(n(3.25, 'D4', 0.14, 0.72), n(3.75, 'D4', 0.16, 0.88));
  }
  return base;
}

// ---------------------------------------------------------------------------
// INTRO — "The Iron Choir Tolls" (2 bars — Massive Cathedral Boss Warning)
// ---------------------------------------------------------------------------
const INTRO_BARS: ScoreBar[] = [
  {
    chord: 'Dm -> Eb (Apocalyptic Toll)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 3.0, 0.98), n(2.0, 'Eb2', 3.0, 0.96)] },
      { instrument: 'warBell', pan: -0.22, notes: [n(0, 'D3', 1.8, 0.94), n(2.0, 'Eb3', 1.8, 0.94)] },
      { instrument: 'carillonBell', pan: 0.22, notes: [n(0, 'D5', 1.8, 0.94), n(2.0, 'Eb5', 1.8, 0.94)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'A4'], 2.0, 0.7), n(2.0, ['Eb4', 'Bb4'], 2.0, 0.74)] },
      {
        instrument: 'warDrum',
        pan: 0,
        notes: [n(0, 'D2', 0.5, 1.0), n(1.5, 'D4', 0.2, 0.78), n(2.0, 'D2', 0.5, 1.0), n(3.5, 'D4', 0.2, 0.88)],
      },
    ],
  },
  {
    chord: 'A7 (Shattering Descent)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 3.2, 0.98)] },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'A5', 0.6, 0.94),
          n(0.5, 'G5', 0.5, 0.86),
          n(1.0, 'F5', 0.5, 0.88),
          n(1.5, 'E5', 0.5, 0.9),
          n(2.0, 'C#5', 0.6, 0.92),
          n(2.5, 'E5', 0.5, 0.88),
          n(3.0, 'A4', 0.6, 0.9),
          n(3.5, 'C#5', 0.6, 0.92),
        ],
      },
      { instrument: 'brass', pan: -0.2, notes: [n(0, ['A2', 'E3', 'C#4'], 3.5, 0.78)] },
      {
        instrument: 'warDrum',
        pan: 0,
        notes: [
          n(0, 'D2', 0.4, 0.96),
          n(1.0, 'D4', 0.18, 0.84),
          n(2.0, 'D4', 0.18, 0.86),
          n(2.5, 'D4', 0.18, 0.88),
          n(3.0, 'D4', 0.18, 0.92),
          n(3.5, 'D4', 0.18, 0.98),
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION A — "Iron Choir Fury" (8 bars — Relentless Phrygian Twin-Bell Duel)
// ---------------------------------------------------------------------------
const SECTION_A_BARS: ScoreBar[] = [
  {
    chord: 'Dm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 3.4, 0.9)] },
      {
        instrument: 'warBell',
        pan: -0.22,
        notes: [n(0, 'D3', 1.2, 0.94), n(1.5, 'A3', 0.9, 0.86), n(2.5, 'D3', 1.2, 0.9)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.22,
        notes: [
          n(0.0, 'D5', 0.7, 0.94),
          n(0.5, 'Eb5', 0.6, 0.88),
          n(1.0, 'D5', 0.8, 0.92),
          n(2.0, 'A4', 0.8, 0.86),
          n(3.0, 'Bb4', 0.9, 0.92),
        ],
      },
      { instrument: 'anvilBell', pan: 0.52, notes: [n(0.5, 'D5', 0.3, 0.64), n(1.5, 'A5', 0.3, 0.68), n(2.5, 'D5', 0.3, 0.66), n(3.5, 'A5', 0.3, 0.72)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4', 'A4'], 3.2, 0.56)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('D2', 'A2', 'Eb2', 0.74) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Eb (Dark Phrygian Clash)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Eb2', 3.4, 0.9)] },
      {
        instrument: 'warBell',
        pan: -0.22,
        notes: [n(0, 'Eb3', 1.2, 0.94), n(1.5, 'Bb3', 0.9, 0.86), n(2.5, 'Eb3', 1.2, 0.9)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.22,
        notes: [
          n(0.0, 'Eb5', 1.0, 0.94),
          n(1.0, 'D5', 0.8, 0.88),
          n(2.0, 'Bb4', 0.9, 0.88),
          n(3.0, 'G4', 0.9, 0.84),
        ],
      },
      { instrument: 'anvilBell', pan: 0.52, notes: [n(0.5, 'Eb5', 0.3, 0.66), n(1.5, 'Bb5', 0.3, 0.7), n(2.5, 'Eb5', 0.3, 0.66), n(3.5, 'Bb5', 0.3, 0.72)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['Eb4', 'G4', 'Bb4'], 3.2, 0.6)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('Eb2', 'Bb2', 'Eb3', 0.74) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Bb',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.22,
        notes: [n(0, 'Bb2', 1.4, 0.92), n(2.0, 'F3', 1.0, 0.86), n(3.0, 'Bb3', 1.0, 0.9)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.22,
        notes: [
          n(0.0, 'F5', 0.9, 0.94),
          n(1.0, 'D5', 0.8, 0.88),
          n(2.0, 'F5', 0.9, 0.92),
          n(3.0, 'G5', 0.9, 0.94),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['Bb3', 'F4'], 3.0, 0.68)] },
      { instrument: 'anvilBell', pan: 0.52, notes: [n(0.5, 'Bb5', 0.3, 0.66), n(2.5, 'F5', 0.3, 0.66)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('Bb1', 'F2', 'Bb2', 0.74) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'A7 (Iron Decree)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 3.4, 0.94)] },
      {
        instrument: 'warBell',
        pan: -0.22,
        notes: [n(0, 'A3', 1.0, 0.94), n(1.5, 'E3', 1.0, 0.88), n(3.0, 'C#4', 1.0, 0.92)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.22,
        notes: [
          n(0.0, 'A5', 1.2, 0.96),
          n(1.5, 'G5', 0.7, 0.88),
          n(2.0, 'E5', 0.9, 0.92),
          n(3.0, 'C#5', 0.9, 0.9),
        ],
      },
      { instrument: 'chimeBell', pan: -0.55, notes: [n(0, 'A5', 1.4, 0.52), n(2.0, 'E6', 1.4, 0.5)] },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['A2', 'E3', 'C#4'], 3.2, 0.74)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('A1', 'E2', 'Bb1', 0.76) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums(true) },
    ],
  },
  {
    chord: 'Dm (Double-Bell Duel)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 3.4, 0.92)] },
      {
        instrument: 'warBell',
        pan: -0.24,
        notes: [n(0, 'D3', 1.0, 0.92), n(1.0, 'A3', 1.0, 0.88), n(2.0, 'F3', 1.0, 0.9), n(3.0, 'D3', 1.0, 0.9)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.24,
        notes: [
          n(0.0, 'D5', 0.6, 0.94),
          n(0.5, 'F5', 0.6, 0.9),
          n(1.0, 'A5', 0.8, 0.96),
          n(2.0, 'Bb5', 0.8, 0.96),
          n(3.0, 'A5', 0.9, 0.92),
        ],
      },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'A4', 'D5'], 3.2, 0.64)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('D2', 'A2', 'Eb2', 0.76) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Gm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'G2', 3.4, 0.9)] },
      {
        instrument: 'warBell',
        pan: -0.24,
        notes: [n(0, 'G3', 1.2, 0.92), n(1.5, 'D3', 1.0, 0.86), n(2.5, 'Bb3', 1.2, 0.92)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.24,
        notes: [
          n(0.0, 'G5', 0.9, 0.94),
          n(1.0, 'F5', 0.7, 0.88),
          n(1.5, 'D5', 0.8, 0.88),
          n(2.5, 'Bb4', 0.8, 0.86),
          n(3.5, 'D5', 0.6, 0.88),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['G3', 'Bb3', 'D4'], 3.2, 0.7)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('G1', 'D2', 'Ab2', 0.76) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Eb',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Eb2', 3.4, 0.94)] },
      {
        instrument: 'warBell',
        pan: -0.24,
        notes: [n(0, 'Eb3', 1.0, 0.94), n(1.0, 'Bb3', 1.0, 0.9), n(2.0, 'G3', 1.0, 0.9), n(3.0, 'Eb3', 1.0, 0.92)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.24,
        notes: [
          n(0.0, 'Eb5', 0.8, 0.96),
          n(1.0, 'G5', 0.8, 0.94),
          n(2.0, 'Bb5', 1.0, 0.98),
          n(3.0, 'G5', 0.9, 0.92),
        ],
      },
      { instrument: 'chimeBell', pan: 0.56, notes: [n(0.5, 'Eb6', 1.4, 0.5), n(2.0, 'Bb5', 1.4, 0.5)] },
      { instrument: 'choir', pan: 0, notes: [n(0, ['Eb4', 'G4', 'Bb4'], 3.2, 0.66)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('Eb2', 'Bb2', 'Eb3', 0.78) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'A7 (Belfry Collapse)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 3.6, 0.96)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(0, 'A3', 0.9, 0.94), n(1.0, 'E3', 0.9, 0.9), n(2.0, 'A3', 0.9, 0.94), n(3.0, 'C#4', 1.0, 0.96)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'A5', 0.6, 0.96),
          n(0.5, 'E5', 0.6, 0.9),
          n(1.0, 'C#5', 0.6, 0.92),
          n(1.5, 'A4', 0.6, 0.88),
          n(2.0, 'C#5', 0.6, 0.92),
          n(2.5, 'E5', 0.6, 0.94),
          n(3.0, 'G5', 0.6, 0.94),
          n(3.5, 'A5', 0.7, 0.98),
        ],
      },
      { instrument: 'brass', pan: -0.22, notes: [n(0, ['A2', 'E3', 'C#4', 'A4'], 3.5, 0.78)] },
      { instrument: 'warDrum', pan: 0, notes: bossDrums(true) },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION B — "Cathedral Collapse" (4 bars — Cascading Carillon Peal Bridge)
// ---------------------------------------------------------------------------
const SECTION_B_BARS: ScoreBar[] = [
  {
    chord: 'Dm (Toll of Five)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 2.4, 0.96), n(2.0, 'A2', 2.4, 0.92)] },
      {
        instrument: 'carillonBell',
        pan: 0.14,
        notes: [
          n(0.0, 'D5', 0.9, 0.96),
          n(1.0, 'A4', 0.9, 0.9),
          n(2.0, 'Bb4', 0.9, 0.94),
          n(3.0, 'F4', 0.9, 0.9),
        ],
      },
      {
        instrument: 'chimeBell',
        pan: -0.52,
        notes: [n(0.5, 'D6', 1.2, 0.54), n(1.5, 'A5', 1.2, 0.5), n(2.5, 'Bb5', 1.2, 0.52), n(3.5, 'F5', 1.2, 0.48)],
      },
      { instrument: 'choir', pan: 0, notes: [n(0, ['D4', 'F4', 'A4'], 3.6, 0.68)] },
      { instrument: 'brass', pan: -0.24, notes: [n(0, ['D3', 'A3'], 2.0, 0.74), n(2.0, ['Bb3', 'F4'], 1.8, 0.74)] },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Eb -> Gm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Eb2', 2.4, 0.96), n(2.0, 'G2', 2.4, 0.94)] },
      {
        instrument: 'carillonBell',
        pan: 0.14,
        notes: [
          n(0.0, 'E4', 0.9, 0.9),
          n(1.0, 'Eb5', 0.9, 0.96),
          n(2.0, 'D5', 0.9, 0.94),
          n(3.0, 'Bb4', 0.9, 0.9),
        ],
      },
      {
        instrument: 'chimeBell',
        pan: 0.54,
        notes: [n(0.5, 'Eb6', 1.2, 0.54), n(2.5, 'G5', 1.4, 0.52)],
      },
      { instrument: 'choir', pan: 0, notes: [n(0, ['Eb4', 'G4'], 2.0, 0.68), n(2.0, ['D4', 'G4', 'Bb4'], 1.8, 0.68)] },
      { instrument: 'brass', pan: -0.24, notes: [n(0, ['Eb3', 'Bb3'], 2.0, 0.74), n(2.0, ['G3', 'D4'], 1.8, 0.74)] },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'Bb -> C',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Bb2', 2.4, 0.94), n(2.0, 'C2', 2.4, 0.94)] },
      {
        instrument: 'warBell',
        pan: -0.22,
        notes: [n(0, 'Bb3', 1.2, 0.92), n(1.5, 'F3', 0.9, 0.86), n(2.0, 'C4', 1.2, 0.94), n(3.5, 'G3', 0.8, 0.88)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.22,
        notes: [
          n(0.0, 'F5', 0.9, 0.94),
          n(1.0, 'D5', 0.9, 0.9),
          n(2.0, 'E5', 0.9, 0.94),
          n(3.0, 'G5', 0.9, 0.96),
        ],
      },
      { instrument: 'staccatoStrings', pan: -0.3, notes: bossGallop('Bb1', 'F2', 'C2', 0.76) },
      { instrument: 'warDrum', pan: 0, notes: bossDrums() },
    ],
  },
  {
    chord: 'A7 (Final Warning)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 3.8, 0.98)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(0, 'A3', 0.9, 0.96), n(1.0, 'A3', 0.9, 0.94), n(2.0, 'C#4', 0.9, 0.96), n(3.0, 'E4', 1.0, 0.98)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'A5', 0.9, 0.98),
          n(1.0, 'G5', 0.8, 0.92),
          n(2.0, 'E5', 0.9, 0.94),
          n(3.0, 'C#5', 0.9, 0.96),
        ],
      },
      { instrument: 'choir', pan: 0, notes: [n(0, ['C#4', 'E4', 'A4'], 3.6, 0.72)] },
      { instrument: 'warDrum', pan: 0, notes: bossDrums(true) },
    ],
  },
];

/**
 * Boss Theme: "The Stillbell Shatters"
 *
 * Key: D Phrygian / Harmonic Minor | Meter: 4/4 | Tempo: 144 BPM
 * Apocalyptic twin-bell cathedral fury with rapid War-Bells, Great Bell tolls,
 * Carillon duels, Anvil-Bell percussion, Abbey Choir, Brass, and War Drums.
 */
export const BOSS_THEME_SCORE: MusicScore = {
  id: 'boss_stillbell_shatters',
  title: 'The Stillbell Shatters',
  bpm: 144,
  beatsPerBar: 4,
  masterGain: 1.12,
  reverbSend: 0.42,
  bellEchoSend: 0.28,
  sections: {
    intro: {
      id: 'intro',
      label: 'The Iron Choir Tolls',
      bars: INTRO_BARS,
    },
    a: {
      id: 'a',
      label: 'Iron Choir Fury',
      bars: SECTION_A_BARS,
    },
    b: {
      id: 'b',
      label: 'Cathedral Collapse',
      bars: SECTION_B_BARS,
    },
  },
  introOrder: ['intro'],
  loopOrder: ['a', 'b'],
};
