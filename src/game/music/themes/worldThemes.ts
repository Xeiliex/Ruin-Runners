import type { MusicScore, ScoreBar } from '../theory';
import { arpBar, n } from '../theory';

// ===========================================================================
// EXPLORE THEME — "Echoes of Five Bells" (D Minor · 4/4 · 78 BPM)
// Brooding ruin exploration where distant bronze bells answer across stone vaults.
// ===========================================================================
const EXPLORE_A: ScoreBar[] = [
  {
    chord: 'Dm9',
    tracks: [
      { instrument: 'greatBell', pan: -0.1, notes: [n(0, 'D2', 4.5, 0.72)] },
      { instrument: 'carillonBell', pan: 0.18, notes: [n(0.5, 'D5', 2.2, 0.56), n(2.5, 'A4', 1.8, 0.5)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['D3', 'A3', 'E4', 'F4', 'A3', 'D4', 'F4', 'A3'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'D2', 4.0, 0.54)] },
    ],
  },
  {
    chord: 'C',
    tracks: [
      { instrument: 'chimeBell', pan: 0.58, notes: [n(1.0, 'G5', 2.4, 0.4), n(3.0, 'E5', 2.0, 0.36, -0.52)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['C3', 'G3', 'C4', 'E4', 'G3', 'C4', 'E4', 'G3'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'C2', 4.0, 0.52)] },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'Bb4', 2.4, 0.58), n(2.5, 'F4', 1.8, 0.52)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['Bb2', 'F3', 'A3', 'D4', 'F3', 'A3', 'D4', 'F3'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 4.0, 0.52)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['Bb2', 'D3', 'F3'], 4.0, 0.3)] },
    ],
  },
  {
    chord: 'Asus4 -> A',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'E4', 3.0, 0.54)] },
      { instrument: 'chimeBell', pan: -0.54, notes: [n(1.5, 'A5', 2.2, 0.38), n(3.0, 'C#5', 2.0, 0.34, 0.52)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['A2', 'E3', 'A3', 'D4', 'A2', 'E3', 'C#4', 'E4'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 4.0, 0.52)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['A2', 'C#3', 'E3'], 4.0, 0.32)] },
    ],
  },
  {
    chord: 'Gm7',
    tracks: [
      { instrument: 'greatBell', pan: 0.08, notes: [n(0, 'G2', 4.2, 0.66)] },
      { instrument: 'carillonBell', pan: -0.14, notes: [n(0, 'G4', 2.0, 0.56), n(2.0, 'Bb4', 2.0, 0.58)] },
      { instrument: 'flute', pan: 0.24, notes: [n(0, 'D5', 2.2, 0.4), n(2.0, 'C5', 1.8, 0.36)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['G2', 'D3', 'G3', 'Bb3', 'D3', 'F3', 'Bb3', 'D3'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'G1', 4.0, 0.54)] },
    ],
  },
  {
    chord: 'Dm/F',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'A4', 2.2, 0.56), n(2.5, 'F4', 1.8, 0.5)] },
      { instrument: 'flute', pan: 0.24, notes: [n(0, 'A4', 3.4, 0.38)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['F2', 'A2', 'D3', 'F3', 'A3', 'F3', 'D3', 'A2'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'F2', 4.0, 0.52)] },
    ],
  },
  {
    chord: 'Bbmaj7',
    tracks: [
      { instrument: 'warBell', pan: -0.15, notes: [n(0, 'Bb2', 3.2, 0.52)] },
      { instrument: 'chimeBell', pan: 0.54, notes: [n(0.5, 'F5', 2.2, 0.42), n(2.0, 'D5', 2.2, 0.38, -0.5)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['Bb2', 'F3', 'D4', 'A3', 'Bb2', 'F3', 'D4', 'A3'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'Bb1', 4.0, 0.54)] },
      { instrument: 'strings', pan: 0.22, notes: [n(0, ['Bb2', 'D3', 'F3', 'A3'], 4.0, 0.34)] },
    ],
  },
  {
    chord: 'Asus4 -> A7',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'A2', 4.2, 0.68)] },
      { instrument: 'carillonBell', pan: 0.16, notes: [n(1.0, 'E4', 2.0, 0.54), n(3.0, 'A4', 1.6, 0.52)] },
      { instrument: 'harp', pan: -0.35, notes: arpBar(['A2', 'E3', 'A3', 'D4', 'A2', 'E3', 'C#4', 'E4'], 0.5, 1.8, 0.36) },
      { instrument: 'cello', pan: -0.18, notes: [n(0, 'A1', 4.0, 0.54)] },
    ],
  },
];

export const EXPLORE_THEME_SCORE: MusicScore = {
  id: 'explore_echoes_of_five',
  title: 'Echoes of Five Bells',
  bpm: 78,
  beatsPerBar: 4,
  masterGain: 1.0,
  reverbSend: 0.54,
  bellEchoSend: 0.42,
  ambience: {
    dronePitch: 'D2',
    droneGain: 0.016,
  },
  sections: {
    a: {
      id: 'a',
      label: 'Stone Vault Echoes',
      bars: EXPLORE_A,
    },
  },
  loopOrder: ['a'],
};

// ===========================================================================
// CAMP THEME — "Hearth & Cast Bronze" (D Dorian · 3/4 · 92 BPM)
// Warm Wayside Salvage Camp waltz with bright friendly handbells, harp, and flute.
// ===========================================================================
const CAMP_A: ScoreBar[] = [
  {
    chord: 'Dm (Dorian)',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'D5', 1.6, 0.54), n(2.0, 'A4', 1.2, 0.46)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'D5', 1.5, 0.44), n(1.5, 'E5', 0.8, 0.42), n(2.5, 'F5', 0.8, 0.44)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['D3', 'A3', 'F4', 'A3', 'D4', 'A3'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'D2', 2.8, 0.52)] },
      { instrument: 'timpani', pan: 0.1, notes: [n(0, 'D2', 0.9, 0.28)] },
    ],
  },
  {
    chord: 'G (Dorian Major IV — Warm Sun)',
    tracks: [
      { instrument: 'chimeBell', pan: 0.52, notes: [n(0, 'B5', 1.8, 0.36), n(2.0, 'G5', 1.6, 0.34)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'D5', 2.0, 0.46), n(2.0, 'B4', 1.0, 0.42)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['G2', 'D3', 'B3', 'D4', 'G4', 'D4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'G1', 2.8, 0.5)] },
    ],
  },
  {
    chord: 'F',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'C5', 1.6, 0.52), n(2.0, 'A4', 1.2, 0.46)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'C5', 1.5, 0.46), n(1.5, 'D5', 0.8, 0.42), n(2.5, 'C5', 0.8, 0.4)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['F2', 'C3', 'A3', 'C4', 'F4', 'C4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'F2', 2.8, 0.5)] },
      { instrument: 'timpani', pan: 0.1, notes: [n(0, 'F2', 0.9, 0.26)] },
    ],
  },
  {
    chord: 'C',
    tracks: [
      { instrument: 'chimeBell', pan: -0.48, notes: [n(0.5, 'G5', 1.8, 0.36), n(2.0, 'E5', 1.6, 0.32)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'G4', 2.4, 0.44)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['C3', 'G3', 'E4', 'G3', 'C4', 'E4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'C2', 2.8, 0.5)] },
    ],
  },
  {
    chord: 'Dm',
    tracks: [
      { instrument: 'greatBell', pan: 0, notes: [n(0, 'D2', 3.4, 0.44)] },
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'F5', 1.4, 0.54), n(1.5, 'E5', 1.0, 0.48), n(2.5, 'D5', 1.0, 0.48)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'F5', 1.4, 0.46), n(1.5, 'E5', 0.9, 0.44), n(2.5, 'D5', 0.9, 0.44)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['D3', 'A3', 'F4', 'A3', 'D4', 'F4'], 0.5, 1.7, 0.5) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'D2', 2.8, 0.54)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['D3', 'F3', 'A3'], 3.0, 0.3)] },
    ],
  },
  {
    chord: 'Am',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'C5', 1.8, 0.52), n(2.0, 'A4', 1.2, 0.46)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'C5', 2.0, 0.44), n(2.0, 'A4', 1.0, 0.4)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['A2', 'E3', 'C4', 'E4', 'A4', 'E4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'A1', 2.8, 0.52)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['A2', 'C3', 'E3'], 3.0, 0.3)] },
    ],
  },
  {
    chord: 'Bb',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'D5', 1.6, 0.54), n(2.0, 'Bb4', 1.2, 0.48)] },
      { instrument: 'chimeBell', pan: 0.52, notes: [n(1.0, 'F5', 1.8, 0.36)] },
      { instrument: 'flute', pan: -0.18, notes: [n(0, 'D5', 1.6, 0.44), n(1.5, 'C5', 0.9, 0.42), n(2.5, 'Bb4', 0.8, 0.4)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['Bb2', 'F3', 'D4', 'F3', 'Bb3', 'D4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'Bb1', 2.8, 0.52)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['Bb2', 'D3', 'F3'], 3.0, 0.3)] },
    ],
  },
  {
    chord: 'C -> Dm Turnaround',
    tracks: [
      { instrument: 'carillonBell', pan: 0.16, notes: [n(0, 'A4', 1.6, 0.5), n(2.0, 'C5', 1.2, 0.48)] },
      { instrument: 'chimeBell', pan: -0.5, notes: [n(1.5, 'G5', 1.8, 0.34), n(2.5, 'E5', 1.6, 0.32)] },
      { instrument: 'harp', pan: -0.34, notes: arpBar(['C3', 'G3', 'C4', 'E4', 'G4', 'E4'], 0.5, 1.7, 0.48) },
      { instrument: 'cello', pan: -0.12, notes: [n(0, 'C2', 2.8, 0.52)] },
      { instrument: 'strings', pan: 0.24, notes: [n(0, ['C3', 'E3', 'G3'], 3.0, 0.32)] },
    ],
  },
];

export const CAMP_THEME_SCORE: MusicScore = {
  id: 'camp_hearth_and_bronze',
  title: 'Hearth & Cast Bronze',
  bpm: 92,
  beatsPerBar: 3,
  masterGain: 1.0,
  reverbSend: 0.44,
  bellEchoSend: 0.28,
  sections: {
    a: {
      id: 'a',
      label: 'Wayside Hearth',
      bars: CAMP_A,
    },
  },
  loopOrder: ['a'],
};
