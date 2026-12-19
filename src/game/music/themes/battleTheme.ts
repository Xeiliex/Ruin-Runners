import type { MusicScore, NoteEvent, ScoreBar } from '../theory';
import { n } from '../theory';

/** Driving 8th-note spiccato string gallop across 4 beats */
function gallop(root: string, fifth: string, high: string, vel = 0.62): NoteEvent[] {
  return [
    n(0.0, root, 0.35, vel * 1.12),
    n(0.5, root, 0.3, vel * 0.78),
    n(1.0, fifth, 0.35, vel * 0.96),
    n(1.5, root, 0.3, vel * 0.8),
    n(2.0, high, 0.35, vel * 1.08),
    n(2.5, root, 0.3, vel * 0.78),
    n(3.0, fifth, 0.35, vel * 0.96),
    n(3.5, root, 0.3, vel * 0.86),
  ];
}

/** Relentless battle drum groove (low D2 = taiko boom, D4 = snare crack, A4 = rim) */
function battleDrums(intense = false): NoteEvent[] {
  const base: NoteEvent[] = [
    n(0.0, 'D2', 0.45, 0.92),
    n(0.5, 'A4', 0.14, 0.38),
    n(1.0, 'D4', 0.2, 0.76),
    n(1.5, 'D2', 0.35, 0.68),
    n(2.0, 'D2', 0.45, 0.86),
    n(2.5, 'D2', 0.32, 0.62),
    n(3.0, 'D4', 0.2, 0.82),
    n(3.5, 'A4', 0.14, 0.44),
  ];
  if (intense) {
    base.push(n(3.75, 'D4', 0.16, 0.56));
  }
  return base;
}

/** Rhythmic iron anvil-bell offbeat accents */
function anvilPattern(pitchA: string, pitchB: string, vel = 0.58): NoteEvent[] {
  return [
    n(0.5, pitchA, 0.3, vel * 0.78),
    n(1.5, pitchB, 0.3, vel * 0.92),
    n(2.5, pitchA, 0.3, vel * 0.82),
    n(3.5, pitchB, 0.35, vel),
  ];
}

// ---------------------------------------------------------------------------
// INTRO — "Sound the War-Bells!" (2 bars, explosive battle entry)
// ---------------------------------------------------------------------------
const INTRO_BARS: ScoreBar[] = [
  {
    chord: 'Dm (War-Bell Call)',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.1,
        notes: [n(0, 'D3', 1.6, 0.95), n(1.5, 'A2', 1.2, 0.84), n(2.5, 'D3', 1.6, 0.92)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.18,
        notes: [n(0, 'D5', 1.2, 0.88), n(1.5, 'A4', 1.0, 0.78), n(2.5, 'D5', 1.4, 0.9)],
      },
      {
        instrument: 'warDrum',
        pan: 0,
        notes: [
          n(0, 'D2', 0.5, 0.95),
          n(1.5, 'D2', 0.4, 0.85),
          n(2.5, 'D2', 0.45, 0.92),
          n(3.0, 'D4', 0.2, 0.8),
          n(3.5, 'D4', 0.2, 0.86),
        ],
      },
      { instrument: 'anvilBell', pan: 0.45, notes: [n(0, 'D5', 0.4, 0.72), n(2.5, 'A5', 0.4, 0.76)] },
    ],
  },
  {
    chord: 'A7 (Peal Into Battle)',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.1,
        notes: [n(0, 'A2', 1.8, 0.92), n(2.0, 'E3', 1.2, 0.84), n(3.0, 'A3', 1.0, 0.88)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.15,
        notes: [
          n(0, 'A4', 0.6, 0.76),
          n(0.5, 'C#5', 0.6, 0.78),
          n(1.0, 'E5', 0.6, 0.82),
          n(1.5, 'A5', 0.9, 0.9),
          n(2.5, 'G5', 0.6, 0.8),
          n(3.0, 'E5', 0.6, 0.84),
          n(3.5, 'C#5', 0.6, 0.82),
        ],
      },
      {
        instrument: 'warDrum',
        pan: 0,
        notes: [
          n(0, 'D2', 0.4, 0.9),
          n(1.0, 'D4', 0.2, 0.8),
          n(2.0, 'D2', 0.4, 0.9),
          n(2.5, 'D4', 0.18, 0.74),
          n(3.0, 'D4', 0.18, 0.84),
          n(3.5, 'D4', 0.18, 0.92),
        ],
      },
      { instrument: 'staccatoStrings', pan: -0.22, notes: gallop('A2', 'E3', 'A3', 0.66) },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION A — "Clash of Bronze" (8 bars — Bell-driven tactical skirmish)
// ---------------------------------------------------------------------------
const SECTION_A_BARS: ScoreBar[] = [
  {
    chord: 'Dm',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'D3', 1.8, 0.9), n(2.0, 'A2', 1.2, 0.76), n(3.0, 'D3', 1.1, 0.82)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'D5', 0.9, 0.9),
          n(1.0, 'D5', 0.6, 0.76),
          n(1.5, 'A4', 0.9, 0.84),
          n(2.5, 'Bb4', 0.9, 0.88),
          n(3.5, 'A4', 0.7, 0.78),
        ],
      },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('D5', 'A5', 0.56) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('D2', 'A2', 'D3', 0.64) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Bb',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'Bb2', 1.8, 0.86), n(2.5, 'F3', 1.4, 0.8)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'F4', 1.2, 0.84),
          n(1.5, 'G4', 0.6, 0.76),
          n(2.0, 'A4', 0.9, 0.82),
          n(3.0, 'Bb4', 1.0, 0.88),
        ],
      },
      { instrument: 'chimeBell', pan: -0.5, notes: [n(0.5, 'D6', 1.1, 0.44), n(2.5, 'F5', 1.1, 0.42)] },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('Bb4', 'F5', 0.54) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('Bb1', 'F2', 'Bb2', 0.64) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'C',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'C3', 1.8, 0.86), n(2.0, 'G2', 1.2, 0.76), n(3.0, 'C3', 1.1, 0.82)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'C5', 0.9, 0.88),
          n(1.0, 'G4', 0.6, 0.74),
          n(1.5, 'C5', 0.9, 0.84),
          n(2.5, 'D5', 0.9, 0.88),
          n(3.5, 'E5', 0.7, 0.86),
        ],
      },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('C5', 'G5', 0.56) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('C2', 'G2', 'C3', 0.64) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'A7',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'A2', 1.8, 0.9), n(2.0, 'E3', 1.1, 0.82), n(3.0, 'C#3', 1.1, 0.84)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'E5', 1.4, 0.9),
          n(1.5, 'C#5', 0.9, 0.82),
          n(2.5, 'A4', 0.8, 0.78),
          n(3.5, 'C#5', 0.7, 0.84),
        ],
      },
      { instrument: 'chimeBell', pan: 0.54, notes: [n(0.5, 'A5', 1.3, 0.48), n(2.0, 'E6', 1.2, 0.44)] },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('A4', 'E5', 0.6) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('A1', 'E2', 'A2', 0.66) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums(true) },
    ],
  },
  {
    chord: 'Dm (Motif Intensified)',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'D3', 1.8, 0.92), n(1.5, 'F3', 1.0, 0.78), n(2.5, 'A3', 1.4, 0.86)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'D5', 0.7, 0.92),
          n(0.5, 'F5', 0.7, 0.86),
          n(1.0, 'A5', 0.9, 0.94),
          n(2.0, 'G5', 0.7, 0.86),
          n(2.5, 'F5', 0.8, 0.88),
          n(3.5, 'E5', 0.7, 0.84),
        ],
      },
      { instrument: 'brass', pan: -0.25, notes: [n(0, ['D3', 'A3'], 2.2, 0.58)] },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('D5', 'A5', 0.6) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('D2', 'A2', 'D3', 0.68) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Gm',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'G2', 1.8, 0.88), n(2.0, 'D3', 1.2, 0.8), n(3.0, 'G3', 1.1, 0.84)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'D5', 1.0, 0.88),
          n(1.0, 'Bb4', 0.8, 0.82),
          n(2.0, 'D5', 0.9, 0.86),
          n(3.0, 'F5', 1.0, 0.9),
        ],
      },
      { instrument: 'brass', pan: -0.25, notes: [n(0, ['G3', 'Bb3'], 2.2, 0.56)] },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('G5', 'D5', 0.58) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('G1', 'D2', 'G2', 0.68) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Bb',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [n(0, 'Bb2', 1.8, 0.9), n(2.0, 'F3', 1.1, 0.82), n(3.0, 'Bb3', 1.1, 0.86)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'F5', 1.2, 0.92),
          n(1.5, 'E5', 0.7, 0.84),
          n(2.0, 'D5', 1.0, 0.88),
          n(3.0, 'Bb4', 1.0, 0.84),
        ],
      },
      { instrument: 'chimeBell', pan: -0.52, notes: [n(0, 'F6', 1.4, 0.44), n(2.0, 'D6', 1.4, 0.44)] },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('Bb4', 'F5', 0.6) },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('Bb1', 'F2', 'Bb2', 0.68) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'A7 (Bronze Peal Turnaround)',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.12,
        notes: [n(0, 'A2', 1.5, 0.92), n(1.5, 'E3', 1.2, 0.86), n(3.0, 'A3', 1.2, 0.9)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.14,
        notes: [
          n(0.0, 'A4', 0.8, 0.84),
          n(1.0, 'C#5', 0.8, 0.86),
          n(2.0, 'E5', 0.8, 0.9),
          n(3.0, 'G5', 0.6, 0.88),
          n(3.5, 'E5', 0.7, 0.86),
        ],
      },
      { instrument: 'brass', pan: -0.22, notes: [n(0, ['A2', 'E3', 'A3'], 3.2, 0.66)] },
      { instrument: 'anvilBell', pan: 0.52, notes: [n(0, 'A5', 0.35, 0.66), n(1.5, 'E5', 0.35, 0.66), n(3.0, 'A5', 0.4, 0.74)] },
      { instrument: 'staccatoStrings', pan: -0.28, notes: gallop('A1', 'E2', 'A2', 0.7) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums(true) },
    ],
  },
];

// ---------------------------------------------------------------------------
// SECTION B — "Vanguard Carillon & War-Horns" (8 bars — heroic bell climax)
// ---------------------------------------------------------------------------
const SECTION_B_BARS: ScoreBar[] = [
  {
    chord: 'Bb (Heroic Surge)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Bb2', 3.4, 0.82)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(1.0, 'F3', 1.0, 0.76), n(2.0, 'Bb3', 1.2, 0.84), n(3.5, 'F3', 0.8, 0.78)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'F5', 1.0, 0.92),
          n(1.0, 'D5', 0.8, 0.84),
          n(2.0, 'F5', 0.9, 0.9),
          n(3.0, 'A5', 1.1, 0.94),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['Bb3', 'F4'], 2.4, 0.68), n(2.5, ['D4', 'A4'], 1.4, 0.64)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('Bb1', 'F2', 'Bb2', 0.7) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('F5', 'Bb5', 0.6) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'C',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'C2', 3.4, 0.82)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(1.0, 'G3', 1.0, 0.78), n(2.0, 'C4', 1.2, 0.84), n(3.5, 'G3', 0.8, 0.78)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'G5', 1.4, 0.94),
          n(1.5, 'E5', 0.8, 0.86),
          n(2.5, 'C5', 0.8, 0.84),
          n(3.5, 'E5', 0.7, 0.86),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['C4', 'G4'], 3.2, 0.68)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('C2', 'G2', 'C3', 0.7) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('G5', 'C6', 0.6) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Dm (Stillbell Banner)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 3.8, 0.9)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(0, 'D3', 1.2, 0.86), n(1.5, 'A3', 1.0, 0.82), n(3.0, 'D4', 1.1, 0.88)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'D5', 1.0, 0.94),
          n(1.0, 'A4', 0.9, 0.84),
          n(2.0, 'Bb4', 1.0, 0.9),
          n(3.0, 'D5', 1.0, 0.92),
        ],
      },
      { instrument: 'chimeBell', pan: 0.56, notes: [n(0.5, 'D6', 1.5, 0.48), n(2.5, 'A5', 1.5, 0.46)] },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['D3', 'A3', 'D4'], 3.2, 0.7)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('D2', 'A2', 'D3', 0.72) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('D5', 'A5', 0.62) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums(true) },
    ],
  },
  {
    chord: 'F',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(0, 'F3', 1.6, 0.88), n(2.0, 'C3', 1.2, 0.82), n(3.0, 'F3', 1.1, 0.84)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'F5', 1.4, 0.92),
          n(1.5, 'E5', 0.7, 0.84),
          n(2.0, 'C5', 1.0, 0.86),
          n(3.0, 'A4', 1.0, 0.82),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['F3', 'C4'], 3.0, 0.64)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('F2', 'C3', 'F3', 0.68) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('C5', 'F5', 0.58) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Gm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'G2', 3.4, 0.82)] },
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(1.0, 'D3', 1.0, 0.8), n(2.0, 'G3', 1.2, 0.86), n(3.5, 'D3', 0.8, 0.78)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'G5', 1.0, 0.94),
          n(1.0, 'F5', 0.8, 0.88),
          n(2.0, 'D5', 1.0, 0.88),
          n(3.0, 'Bb4', 1.0, 0.84),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['G3', 'D4'], 3.0, 0.68)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('G1', 'D2', 'G2', 0.72) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('G5', 'D5', 0.62) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Dm/F',
    tracks: [
      {
        instrument: 'warBell',
        pan: -0.2,
        notes: [n(0, 'F3', 1.5, 0.86), n(1.5, 'D3', 1.2, 0.84), n(3.0, 'A3', 1.1, 0.86)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.2,
        notes: [
          n(0.0, 'A4', 0.8, 0.86),
          n(1.0, 'D5', 0.9, 0.9),
          n(2.0, 'F5', 0.9, 0.92),
          n(3.0, 'E5', 1.0, 0.88),
        ],
      },
      { instrument: 'brass', pan: -0.26, notes: [n(0, ['F3', 'A3', 'D4'], 3.0, 0.66)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('F2', 'A2', 'D3', 0.7) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('D5', 'A5', 0.6) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums() },
    ],
  },
  {
    chord: 'Bb (Bell Cascade)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'Bb2', 3.4, 0.84)] },
      {
        instrument: 'warBell',
        pan: -0.18,
        notes: [n(0, 'Bb3', 1.2, 0.86), n(1.5, 'A3', 1.0, 0.82), n(2.5, 'G3', 1.2, 0.86)],
      },
      {
        instrument: 'carillonBell',
        pan: 0.18,
        notes: [
          n(0.0, 'D5', 0.7, 0.9),
          n(0.5, 'F5', 0.7, 0.88),
          n(1.0, 'Bb5', 0.9, 0.94),
          n(2.0, 'A5', 0.8, 0.9),
          n(3.0, 'F5', 0.9, 0.88),
        ],
      },
      { instrument: 'chimeBell', pan: -0.54, notes: [n(1.0, 'D6', 1.5, 0.48), n(2.5, 'F6', 1.5, 0.44)] },
      { instrument: 'staccatoStrings', pan: -0.3, notes: gallop('Bb1', 'F2', 'Bb2', 0.72) },
      { instrument: 'anvilBell', pan: 0.52, notes: anvilPattern('Bb4', 'F5', 0.64) },
      { instrument: 'warDrum', pan: 0, notes: battleDrums(true) },
    ],
  },
  {
    chord: 'A7 (Full Ringing Peal)',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 3.6, 0.92)] },
      {
        instrument: 'warBell',
        pan: -0.16,
        notes: [
          n(0.0, 'A3', 0.9, 0.9),
          n(1.0, 'E3', 0.9, 0.86),
          n(2.0, 'A3', 0.9, 0.92),
          n(3.0, 'C#4', 1.0, 0.94),
        ],
      },
      {
        instrument: 'carillonBell',
        pan: 0.16,
        notes: [
          n(0.0, 'E5', 0.8, 0.92),
          n(0.5, 'C#5', 0.6, 0.84),
          n(1.0, 'A4', 0.8, 0.86),
          n(2.0, 'C#5', 0.7, 0.88),
          n(2.5, 'E5', 0.7, 0.92),
          n(3.0, 'A5', 0.9, 0.96),
        ],
      },
      { instrument: 'brass', pan: -0.22, notes: [n(0, ['A2', 'E3', 'C#4'], 3.4, 0.72)] },
      {
        instrument: 'warDrum',
        pan: 0,
        notes: [
          n(0, 'D2', 0.45, 0.95),
          n(1.0, 'D4', 0.2, 0.84),
          n(2.0, 'D2', 0.45, 0.95),
          n(2.5, 'D4', 0.18, 0.82),
          n(3.0, 'D4', 0.18, 0.88),
          n(3.5, 'D4', 0.18, 0.94),
        ],
      },
    ],
  },
];

/**
 * Combat Theme: "Iron Toll of the Borderland"
 *
 * Key: D Minor | Meter: 4/4 | Tempo: 132 BPM
 * Built around ringing War-Bells, fierce Carillon battle variations of the
 * Stillbell motif, metallic Anvil-Bell offbeats, spiccato strings, brass & war drums.
 */
export const COMBAT_THEME_SCORE: MusicScore = {
  id: 'combat_iron_toll',
  title: 'Iron Toll of the Borderland',
  bpm: 132,
  beatsPerBar: 4,
  masterGain: 1.1,
  reverbSend: 0.36,
  bellEchoSend: 0.26,
  sections: {
    intro: {
      id: 'intro',
      label: 'Sound the War-Bells',
      bars: INTRO_BARS,
    },
    a: {
      id: 'a',
      label: 'Clash of Bronze',
      bars: SECTION_A_BARS,
    },
    b: {
      id: 'b',
      label: 'Vanguard Carillon',
      bars: SECTION_B_BARS,
    },
  },
  introOrder: ['intro'],
  loopOrder: ['a', 'b'],
};
