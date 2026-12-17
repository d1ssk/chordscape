import {
  mod,
  parsePitch,
  pc,
  pitchWithOctave,
  QUALITIES,
  spell,
  type Harmony,
  type Pitch,
  type Quality,
} from '../music/harmony';
import { rootVoicing } from '../music/voicing';
import {
  directions,
  keyNames,
  references,
  type Direction,
  type Scale,
  type Settings,
  type Target,
} from './settings';

export const degreeLabels = [
  '1',
  '♭2',
  '2',
  '♭3',
  '3',
  '4',
  '♯4/♭5',
  '5',
  '♭6',
  '6',
  '♭7',
  '7',
];
const letterSteps = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7];
interface Base {
  root: Pitch;
  reference: number;
  notes: number[];
}
export type Interval = Base & {
  kind: 'interval';
  target: number;
  direction: Direction;
};
export type Degree = Base & {
  kind: 'degree';
  target: number;
  scale: Scale;
  below: boolean;
  count: number;
  changed: boolean;
};
export type Chord = Base & {
  kind: 'chord';
  target: Quality;
  chord: Harmony;
  inversion: number;
};
export type Question = Interval | Degree | Chord;

export function interval(
  root: Pitch,
  reference: number,
  target: number,
  direction: Direction,
): Interval {
  return {
    kind: 'interval',
    root,
    reference,
    target,
    direction,
    notes: [
      reference,
      reference + (direction === 'descending' ? -target : target),
    ],
  };
}
export function noteNames(q: Interval | Degree) {
  const sign = q.kind === 'interval' && q.direction === 'descending' ? -1 : 1;
  const pitch = spell(q.root, sign * letterSteps[q.target], sign * q.target);
  return [
    pitchWithOctave(q.root, q.reference),
    pitchWithOctave(pitch, q.notes.at(-1)!),
  ];
}
function degree(
  root: Pitch,
  target: number,
  scale: Scale,
  below: boolean,
  count: number,
  changed: boolean,
): Degree {
  const reference = 55 + mod(pc(root) - 55);
  return {
    kind: 'degree',
    root,
    reference,
    target,
    scale,
    below,
    count,
    changed,
    notes: [reference + target - (below ? 12 : 0)],
  };
}
export function chordQuestion(
  root: Pitch,
  target: Quality,
  inversion: number,
): Chord {
  const chord = { root, quality: target };
  let notes = rootVoicing(chord, inversion);
  if (notes.at(-1)! > 84) notes = notes.map((n) => n - 12);
  // Keep the audible cue independent of the inversion and chord size.
  return {
    kind: 'chord',
    root,
    reference: 48 + pc(root),
    target,
    chord,
    inversion,
    notes,
  };
}

type Random = () => number;
function pick<T>(items: readonly T[], random: Random) {
  if (!items.length) throw new Error('No training targets');
  return items[Math.floor(random() * items.length)];
}
function randomRoot(
  names: string[],
  previous: Question | undefined,
  random: Random,
) {
  // Choose a pitch class first so enharmonic spellings carry no extra weight.
  const pitch = pick(
    references
      .map(parsePitch)
      .map(pc)
      .filter((n) => !previous || n !== pc(previous.root)),
    random,
  );
  return pick(
    names.map(parsePitch).filter((p) => pc(p) === pitch),
    random,
  );
}

// A Learn button supplies a target. Only an explicit redraw changes its anchor.
export function draw(
  s: Settings,
  previous: Question | undefined,
  random: Random,
  learn?: Target,
  redraw = false,
): Question {
  const retain = learn !== undefined && !redraw;
  if (s.kind === 'interval') {
    const i = s.interval;
    const target = typeof learn === 'number' ? learn : pick(i.choices, random);
    const prior = previous?.kind === 'interval' ? previous : undefined;
    if (retain && prior)
      return interval(prior.root, prior.reference, target, prior.direction);
    const root =
      i.random || redraw
        ? randomRoot(references, prior, random)
        : parsePitch(i.reference);
    const reference =
      i.random || redraw
        ? 55 + mod(pc(root) - 55)
        : 12 * (i.octave + 1) + pc(root);
    return interval(
      root,
      reference,
      target,
      i.direction === 'mixed' ? pick(directions, random) : i.direction,
    );
  }
  if (s.kind === 'degree') {
    const d = s.degree;
    const target = typeof learn === 'number' ? learn : pick(d.choices, random);
    const prior = previous?.kind === 'degree' ? previous : undefined;
    const keep =
      prior &&
      !redraw &&
      (retain ||
        d.keys === 'fixed' ||
        (d.keys === 'group' && prior.count < d.groupSize));
    const root = keep
      ? prior.root
      : d.keys === 'fixed' && !redraw
        ? parsePitch(d.reference)
        : randomRoot(keyNames(d.scale), prior, random);
    const below = d.around && (retain && prior ? prior.below : random() < 0.5);
    return degree(
      root,
      target,
      d.scale,
      below,
      keep ? prior.count + 1 : 1,
      !keep,
    );
  }
  const c = s.chord;
  const target = typeof learn === 'string' ? learn : pick(c.choices, random);
  const prior = previous?.kind === 'chord' ? previous : undefined;
  const root =
    retain && prior
      ? prior.root
      : c.random || redraw
        ? randomRoot(references, prior, random)
        : parsePitch(c.reference);
  const inversion = c.inversions
    ? retain && prior && prior.target === target
      ? prior.inversion
      : Math.floor(random() * QUALITIES[target].intervals.length)
    : 0;
  return chordQuestion(root, target, inversion);
}

// The given root disambiguates chord qualities. Degrees ignore register.
export function isCorrect(q: Question, target: Target) {
  return q.target === target;
}
export function alternative(q: Question, target: Target): Question {
  if (isCorrect(q, target)) return q;
  if (q.kind === 'interval' && typeof target === 'number')
    return interval(q.root, q.reference, target, q.direction);
  if (q.kind === 'degree' && typeof target === 'number')
    return degree(q.root, target, q.scale, q.below, q.count, q.changed);
  if (q.kind === 'chord' && typeof target === 'string') {
    const other = chordQuestion(
      q.root,
      target,
      Math.min(q.inversion, QUALITIES[target].intervals.length - 1),
    );
    const shift = 12 * Math.round((q.notes[0] - other.notes[0]) / 12);
    const aligned = other.notes.map((n) => n + shift);
    return aligned[0] >= 36 && aligned.at(-1)! <= 84
      ? { ...other, notes: aligned }
      : other;
  }
  throw new Error('Mismatched training target');
}
export function differentNotes(a: Chord, b: Chord) {
  return a.notes.filter((n) => !b.notes.some((m) => mod(n) === mod(m)));
}
