import type { AudioStep } from '../audio/engine';
import { spell, type Harmony } from '../music/harmony';
import { rootVoicing } from '../music/voicing';
import type { Degree, Question, Chord } from './questions';
import { differentNotes } from './questions';
import type { Settings } from './settings';

export const single = (note: number, duration = 0.85): AudioStep => ({
  notes: [note],
  duration,
});
export function sound(q: Question): AudioStep[] {
  if (q.kind === 'chord') return [{ notes: q.notes, duration: 1.3 }];
  if (q.kind === 'degree') return [single(q.notes[0])];
  return q.direction === 'harmonic'
    ? [{ notes: [...new Set(q.notes)], duration: 1.15 }]
    : q.notes.map((n) => single(n, 0.62));
}
export function cadence(q: Degree): AudioStep[] {
  const quality = q.scale === 'major' ? 'major' : 'minor';
  const tonic: Harmony = { root: q.root, quality };
  const chords: Harmony[] = [
    tonic,
    { root: spell(q.root, 3, 5), quality },
    { root: spell(q.root, 4, 7), quality: '7' },
    tonic,
  ];
  return chords.map((chord, i) => {
    // Place IV below I (a fifth down), V7 a fourth below I.
    const base = rootVoicing(chord);
    const shift = q.reference + [0, -7, -5, 0][i] - base[0];
    return {
      notes: base.map((n) => n + shift),
      duration: i === 3 ? 0.68 : 0.46,
      gap: i === 3 ? 0.3 : 0.04,
    };
  });
}
export function prompt(q: Question, s: Settings): AudioStep[] {
  const generate = s.practice === 'generate';
  if (q.kind === 'degree') {
    const mode = s.degree.cadence;
    const cue =
      mode === 'always' || (mode === 'change' && q.changed) ? cadence(q) : [];
    if (generate) return cue.length ? cue : [single(q.reference)];
    return [...cue, ...sound(q)];
  }
  if (generate) return [single(q.reference)];
  if (q.kind === 'chord' && s.chord.inversions && s.practice === 'identify')
    return [{ ...single(q.reference, 0.65), gap: 0.18 }, ...sound(q)];
  return sound(q);
}
export function resolve(q: Degree): AudioStep[] {
  const third = q.scale === 'major' ? 4 : 3;
  const paths = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 2, 0],
    [4, 2, 0],
    [5, third, 2, 0],
    [6, 7, 12],
    [7, 12],
    [8, 7, 12],
    [9, 7, 12],
    [10, 12],
    [11, 12],
  ];
  return paths[q.target].map((n) => single(q.notes[0] - q.target + n, 0.44));
}
export function alternate(a: AudioStep[], b: AudioStep[]) {
  return [a, b, a, b].flatMap((steps) =>
    steps.map((step, i) =>
      i === steps.length - 1 ? { ...step, gap: 0.32 } : step,
    ),
  );
}
export function arpeggio(q: Chord) {
  return q.notes.map((n) => single(n, 0.34));
}
export function differences(a: Chord, b: Chord) {
  const unique = (x: Chord, y: Chord) =>
    differentNotes(x, y).map((n) => single(n, 0.56));
  return alternate(unique(a, b), unique(b, a));
}
