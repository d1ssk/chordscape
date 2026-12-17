import { expect, it } from 'vitest';
import {
  parsePitch,
  pc,
  mod,
  QUALITIES,
  tones,
  voicedSymbol,
} from '../music/harmony';
import { earMessages } from '../i18n/ear';
import {
  alternative,
  chordQuestion,
  degreeLabels,
  draw,
  interval,
  noteNames,
} from './questions';
import {
  arpeggio,
  cadence,
  differences,
  prompt,
  resolve,
  sound,
} from './playback';
import {
  defaults,
  directions,
  keyNames,
  presets,
  readSettings,
  references,
  scales,
  targets,
  type Settings,
} from './settings';

const c = parsePitch('C');
const first = () => 0;
it('uses one label per semitone and distinct presentations, including unison and TT', () => {
  expect(earMessages.en.intervals).toEqual([
    'P1',
    'm2',
    'M2',
    'm3',
    'M3',
    'P4',
    'TT',
    'P5',
    'm6',
    'M6',
    'm7',
    'M7',
    'P8',
  ]);
  expect(targets.interval).toHaveLength(13);
  for (const direction of directions)
    for (const n of targets.interval) {
      const q = interval(c, 60, n, direction);
      expect(q.notes).toEqual([60, 60 + (direction === 'descending' ? -n : n)]);
      expect(sound(q).map((s) => s.notes)).toEqual(
        direction === 'harmonic'
          ? [n ? [60, 60 + n] : [60]]
          : [[60], [q.notes[1]]],
      );
      expect(noteNames(q)[0]).toBe('C4');
      expect(
        prompt(q, { ...defaults, practice: 'generate' }).map((x) => x.notes),
      ).toEqual([[60]]);
    }
  expect(noteNames(interval(c, 60, 4, 'descending'))).toEqual(['C4', 'A♭3']);
  expect(noteNames(interval(c, 60, 12, 'descending'))).toEqual(['C4', 'C3']);
});
it('draws the target first and preserves context for replay and learning', () => {
  const s: Settings = {
    ...defaults,
    interval: {
      ...defaults.interval,
      random: true,
      direction: 'mixed',
      choices: [1, 12],
    },
  };
  const qs = [0, 0.49, 0.5, 0.99].map((r) => {
    const values = [r, 0.7, 0, 0.5];
    return draw(s, undefined, () => values.shift()!);
  });
  expect(qs.map((q) => q.target)).toEqual([1, 1, 12, 12]);
  expect(new Set(qs.map((q) => q.reference)).size).toBe(1);
  for (const q of qs) {
    expect(q.notes[1]).toBe(q.reference - Number(q.target));
    const copy = structuredClone(q);
    expect(sound(q)).toEqual(sound(q));
    expect(draw(s, q, first, 1).reference).toBe(q.reference);
    expect(draw(s, q, first, 1, true).reference).not.toBe(q.reference);
    expect(q).toEqual(copy);
  }
});
it('spells all keys, chromatic degrees and octave variants against the same tonic', () => {
  expect(presets.degree.natural.map((n) => degreeLabels[n])).toEqual([
    '1',
    '2',
    '♭3',
    '4',
    '5',
    '♭6',
    '♭7',
  ]);
  expect(presets.degree.harmonicMinor.map((n) => degreeLabels[n])).toEqual([
    '1',
    '2',
    '♭3',
    '4',
    '5',
    '♭6',
    '7',
  ]);
  expect(new Set(degreeLabels).size).toBe(12);
  for (const scale of scales)
    for (const reference of keyNames(scale))
      for (const n of targets.degree) {
        const s: Settings = {
          ...defaults,
          kind: 'degree',
          degree: { ...defaults.degree, scale, reference, choices: [n] },
        };
        const q = draw(s, undefined, first);
        if (q.kind !== 'degree') throw Error();
        const below = draw(
          { ...s, degree: { ...s.degree, around: true } },
          undefined,
          first,
        );
        expect(q.target).toBe(below.target);
        expect(q.notes[0] - below.notes[0]).toBe(12);
        expect(q.notes[0] % 12).toBe(mod(pc(parsePitch(reference)) + n));
        expect(resolve(q)[0].notes).toEqual(q.notes);
        expect(resolve(q).at(-1)!.notes[0] % 12).toBe(pc(q.root));
        const [i, iv, v, last] = cadence(q).map((step) =>
          step.notes.map((note) => mod(note - q.reference)),
        );
        expect(i).toEqual([0, scale === 'major' ? 4 : 3, 7]);
        expect(iv).toEqual([5, scale === 'major' ? 9 : 8, 0]);
        expect(v).toEqual([7, 11, 2, 5]);
        expect(last).toEqual(i);
        if (reference === 'F♯' && n === 11) expect(noteNames(q)[1]).toBe('E♯5');
        if (reference === 'C♭' && n === 0)
          expect(noteNames(q)).toEqual(['C♭4', 'C♭4']);
        if (reference === 'D' && n === 4) expect(noteNames(q)[1]).toBe('F♯4');
      }
});
it('groups keys and separates cadence, replay and generation cues', () => {
  const s: Settings = {
    ...defaults,
    kind: 'degree',
    degree: {
      ...defaults.degree,
      keys: 'group',
      groupSize: 2,
      cadence: 'change',
      choices: [4],
    },
  };
  const a = draw(s, undefined, first),
    b = draw(s, a, first),
    d = draw(s, b, first);
  expect(a.root).toEqual(b.root);
  expect(d.root).not.toEqual(b.root);
  expect([a, b, d].map((q) => prompt(q, s).length)).toEqual([5, 1, 5]);
  expect(sound(a)).toHaveLength(1);
  expect(prompt(a, { ...s, practice: 'generate' })).toHaveLength(4);
  expect(prompt(b, { ...s, practice: 'generate' })[0].notes).toEqual([
    b.reference,
  ]);
  expect(
    prompt(a, { ...s, degree: { ...s.degree, cadence: 'manual' } }),
  ).toEqual(sound(a));
});
it('covers the dictionary once, with bounded voicings and unique pitch sets for a given root', () => {
  expect(targets.chord.slice().sort()).toEqual(Object.keys(QUALITIES).sort());
  for (const name of references) {
    const root = parsePitch(name);
    const sets = new Set<string>();
    for (const quality of targets.chord) {
      const pitches = tones({ root, quality }).map(pc);
      sets.add([...pitches].sort().join());
      for (let i = 0; i < pitches.length; i++) {
        const q = chordQuestion(root, quality, i);
        expect(q.notes[0] % 12).toBe(pitches[i]);
        expect(Math.min(...q.notes)).toBeGreaterThanOrEqual(36);
        expect(Math.max(...q.notes)).toBeLessThanOrEqual(84);
        expect(new Set(q.notes.map((n) => n % 12))).toEqual(new Set(pitches));
        expect(arpeggio(q).flatMap((step) => step.notes)).toEqual(q.notes);
      }
    }
    expect(sets.size).toBe(33);
  }
});
it('presents distinct roots for identical inversions and keeps comparisons at the stated root', () => {
  for (const [a, b] of [
    [chordQuestion(c, '6', 0), chordQuestion(parsePitch('A'), 'm7', 1)],
    [chordQuestion(c, 'sus2', 0), chordQuestion(parsePitch('G'), 'sus4', 1)],
  ]) {
    expect(a.notes).toEqual(b.notes);
    expect(a.reference).not.toBe(b.reference);
    const settings: Settings = {
      ...defaults,
      kind: 'chord',
      chord: { ...defaults.chord, inversions: true },
    };
    expect(prompt(a, settings).map((step) => step.notes)).toEqual([
      [a.reference],
      a.notes,
    ]);
    expect(prompt(b, settings).map((step) => step.notes)).toEqual([
      [b.reference],
      b.notes,
    ]);
    expect(voicedSymbol(a.chord, a.notes)).not.toBe(
      voicedSymbol(b.chord, b.notes),
    );
    expect(alternative(a, b.target).root).toEqual(a.root);
  }
  const a = chordQuestion(c, 'maj7', 0),
    b = chordQuestion(c, '7', 0);
  expect(differences(a, b).map((step) => step.notes)).toEqual([
    [59],
    [58],
    [59],
    [58],
  ]);
  const s: Settings = {
    ...defaults,
    kind: 'chord',
    chord: { ...defaults.chord, inversions: true, choices: ['major', '13'] },
  };
  const questions = Array.from({ length: 100 }, (_, i) =>
    draw(s, undefined, () => i / 100),
  );
  expect(questions.filter((q) => q.target === 'major')).toHaveLength(50);
  expect(questions[99]).toMatchObject({ target: '13', inversion: 6 });
});
it('only restores valid preferences, discarding duplicates and unrelated fields', () => {
  expect(readSettings('{')).toEqual(defaults);
  expect(readSettings(JSON.stringify({ ...defaults, kind: 'x' }))).toEqual(
    defaults,
  );
  expect(
    readSettings(
      JSON.stringify({
        ...defaults,
        answer: 2,
        chord: {
          ...defaults.chord,
          choices: ['major', 'major', 'fake', 'minor'],
          score: 9,
        },
      }),
    ),
  ).toEqual(defaults);
});
