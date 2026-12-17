import { describe, expect, it } from 'vitest';
import { cueAt, LISTEN_RATE as rate } from '../listen/plan';
import { speechPhrases } from '../listen/speech';
import { parsePitch, QUALITIES } from '../music/harmony';
import { chordQuestion } from './questions';
import {
  defaults,
  kinds,
  practices,
  references,
  targets,
  type Settings,
} from './settings';
import {
  buildEarPlan,
  defaultListening,
  earTokens,
  narration,
  type EarCue,
  type ListeningSettings,
} from './listening';

const options = { ...defaultListening, minutes: 5, replay: false } as const;
const plan = (s: Settings, patch: Partial<ListeningSettings> = {}) =>
  buildEarPlan(s, { ...options, ...patch }, 91, () => rate);
const steps = (c: EarCue) =>
  c.segments.map((seg) => (seg.kind === 'speech' ? seg.token : seg.notes));

describe('hands-free training', () => {
  for (const kind of kinds)
    for (const practice of practices)
      it(
        kind + ' / ' + practice + ' keeps audio, captions and pauses in sync',
        () => {
          const s = { ...defaults, kind, practice };
          const result = plan(s);
          expect(result.frames).toBe(300 * rate);
          expect(result.cues.length).toBeGreaterThan(15);
          expect(plan(s)).toEqual(result);
          const tokens = earTokens(s, options, 91);
          let end = 0;
          for (const c of result.cues) {
            expect(c.start).toBe(end);
            expect(cueAt(result, c.start / rate)).toBe(c);
            end = c.end;
            expect(end).toBeLessThanOrEqual(result.frames);
            let last = c.start;
            for (const seg of c.segments) {
              expect(seg.start).toBeGreaterThanOrEqual(last);
              expect(seg.end).toBeGreaterThan(seg.start);
              last = seg.end;
              if (seg.kind === 'speech') {
                expect(tokens.has(seg.token)).toBe(true);
                expect(speechPhrases[seg.token]).toBeTruthy();
              }
            }
            expect(last).toBeLessThanOrEqual(end);
            expect(c.segments.find((x) => x.kind === 'speech')?.start).toBe(
              c.announce,
            );
            if (practice === 'learn') {
              expect(c.think).toBeUndefined();
              expect(c.segments.at(-1)?.kind).toBe('chord');
              expect(c.reveal).toBe(c.announce);
            } else if (practice === 'identify') {
              expect(c.announce).toBe(c.think! + 3 * rate);
              expect(c.reveal).toBe(c.announce);
              expect(c.segments.at(-1)?.kind).toBe('speech');
            } else {
              expect(c.segments[0].kind).toBe('chord');
              expect(c.reveal).toBe(c.think! + 4 * rate);
              expect(c.segments.at(-1)?.start).toBe(c.reveal);
            }
          }
          expect(cueAt(result, result.frames / rate)).toBeUndefined();
        },
      );

  it('plays just the missing note after the prompt, then optionally repeats the pair', () => {
    const s: Settings = {
      ...defaults,
      practice: 'generate',
      interval: { ...defaults.interval, choices: [5] },
    };
    expect(steps(plan(s).cues[0])).toEqual([[60], 'interval-5', [65]]);
    expect(steps(plan(s, { replay: true }).cues[0])).toEqual([
      [60],
      'interval-5',
      [65],
      [60],
      [65],
    ]);
    s.interval.direction = 'descending';
    expect(steps(plan(s).cues[0])).toEqual([
      [60],
      'descending',
      'interval-5',
      [55],
    ]);
    s.interval.direction = 'harmonic';
    expect(steps(plan(s).cues[0])).toEqual([
      [60],
      'harmonic',
      'interval-5',
      [60, 65],
    ]);
    s.interval.direction = 'mixed';
    const mixed = plan(s, { generateWait: 7, speed: 'fast' }).cues;
    expect(new Set(mixed.map((c) => steps(c)[1]))).toEqual(
      new Set(['ascending', 'descending', 'harmonic']),
    );
    expect(mixed[0].reveal - mixed[0].think!).toBe(7 * rate);
  });
  it('uses a cadence at key changes and at the requested interval, and a tonic for recall', () => {
    const s: Settings = {
      ...defaults,
      kind: 'degree',
      practice: 'generate',
      degree: { ...defaults.degree, choices: [3], keys: 'group', groupSize: 6 },
    };
    const cues = plan(s, { cadence: 'every4', naming: 'bothNames' }).cues;
    expect(cues.slice(0, 7).map((c) => c.segments.length)).toEqual([
      7, 4, 4, 4, 7, 4, 7,
    ]);
    expect(steps(cues[1])).toEqual([
      [cues[1].question.reference],
      'solfege-3',
      'degree-3--1',
      cues[1].question.notes,
    ]);
    s.degree.around = true;
    s.degree.cadence = 'manual';
    s.degree.choices = [0, 3];
    for (const c of plan(s).cues) {
      const q = c.question;
      expect(steps(c)[1]).toBe(
        q.notes[0] < q.reference
          ? 'ear-lower'
          : q.notes[0] === q.reference
            ? 'ear-same'
            : 'ear-upper',
      );
    }
  });
  it('covers all roots, qualities and inversion announcements including 6/9', () => {
    const s: Settings = {
      ...defaults,
      kind: 'chord',
      chord: { ...defaults.chord, inversions: true },
    };
    const cue = plan(s).cues[0];
    expect(steps(cue).slice(0, 2)).toEqual([
      [cue.question.reference],
      cue.question.notes,
    ]);
    for (const root of references)
      for (const target of targets.chord) {
        const q = chordQuestion(
          parsePitch(root),
          target,
          QUALITIES[target].intervals.length - 1,
        );
        for (const includeRoot of [false, true]) {
          const tokens = narration(q, s, { ...options, includeRoot });
          expect(tokens[1]).toBe('inversion' + q.inversion);
          for (const token of tokens) {
            expect(token).not.toContain('/');
            expect(speechPhrases[token], token).toBeTruthy();
          }
        }
      }
  });
  it('rejects invalid candidate sets and missing speech', () => {
    expect(() =>
      plan({ ...defaults, interval: { ...defaults.interval, choices: [5] } }),
    ).toThrow('Insufficient');
    expect(() => buildEarPlan(defaults, options, 0, () => NaN)).toThrow(
      'Missing speech',
    );
  });
});
