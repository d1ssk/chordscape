import type { AudioStep } from '../audio/engine';
import { LISTEN_RATE, type ListenSegment } from '../listen/plan';
import { chordToken, qualityToken } from '../listen/speech';
import { seededRandom } from '../music/generation';
import { cadence, single, sound } from './playback';
import { draw, type Question } from './questions';
import type { Settings } from './settings';

export const listeningOptions = {
  minutes: [5, 10, 20],
  identifyWait: [1, 2, 3, 4, 5, 7, 10],
  generateWait: [1, 2, 3, 4, 5, 7, 10],
  rest: [1, 2, 3, 5],
  speed: ['slow', 'standard', 'fast'],
  naming: ['solfegeOnly', 'degreeOnly', 'bothNames'],
  cadence: ['inherit', 'always', 'change', 'every4', 'every8'],
} as const;
export type ListeningSettings = {
  [K in keyof typeof listeningOptions]: (typeof listeningOptions)[K][number];
} & {
  replay: boolean;
  includeRoot: boolean;
  voiceGain: number;
  musicGain: number;
  loop: boolean;
};
export const defaultListening: ListeningSettings = {
  minutes: 10,
  identifyWait: 3,
  generateWait: 4,
  rest: 2,
  speed: 'standard',
  naming: 'solfegeOnly',
  cadence: 'inherit',
  replay: true,
  includeRoot: false,
  voiceGain: 0.75,
  musicGain: 1,
  loop: false,
};
export const listeningKey = 'chordscape.ear.listen.v1';
export function loadListening(): ListeningSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(listeningKey) ?? '{}');
    const result = { ...defaultListening };
    for (const key of Object.keys(result) as (keyof ListeningSettings)[]) {
      const value = saved[key];
      if (key === 'voiceGain' || key === 'musicGain') {
        if (typeof value === 'number' && value >= 0 && value <= 1)
          result[key] = value;
      } else if (key === 'replay' || key === 'includeRoot' || key === 'loop') {
        if (typeof value === 'boolean') result[key] = value;
      } else if (
        (listeningOptions[key] as readonly unknown[]).includes(value)
      ) {
        Object.assign(result, { [key]: value });
      }
    }
    return result;
  } catch {
    return defaultListening;
  }
}

export interface EarCue {
  question: Question;
  start: number;
  end: number;
  announce: number;
  think?: number;
  reveal: number;
  segments: ListenSegment[];
}
export interface EarPlan {
  frames: number;
  cues: EarCue[];
  seed: number;
}

const degreeTokens = [
  '1-0',
  '2--1',
  '2-0',
  '3--1',
  '3-0',
  '4-0',
  '4-1',
  '5-0',
  '6--1',
  '6-0',
  '7--1',
  '7-0',
];
export function narration(q: Question, s: Settings, o: ListeningSettings) {
  if (q.kind === 'interval') {
    const direction =
      s.interval.direction === 'mixed' || q.direction !== 'ascending'
        ? [q.direction]
        : [];
    return [...direction, 'interval-' + q.target];
  }
  if (q.kind === 'degree') {
    const tokens: string[] = [];
    if (s.practice === 'generate' && s.degree.around)
      tokens.push(
        q.below ? 'ear-lower' : q.target === 0 ? 'ear-same' : 'ear-upper',
      );
    if (o.naming !== 'degreeOnly') tokens.push('solfege-' + q.target);
    if (o.naming !== 'solfegeOnly')
      tokens.push('degree-' + degreeTokens[q.target]);
    return tokens;
  }
  const name = o.includeRoot
    ? chordToken(q.chord)
    : 'quality-' + qualityToken(q.target);
  return s.chord.inversions ? [name, 'inversion' + q.inversion] : [name];
}
function leadIn(q: Question, s: Settings, o: ListeningSettings): AudioStep[] {
  if (q.kind === 'degree') {
    const mode = o.cadence === 'inherit' ? s.degree.cadence : o.cadence;
    // A manual cadence cannot be requested hands-free. Cue the tonic at
    // the beginning of each new key instead.
    if (mode === 'manual')
      return q.changed || s.practice === 'generate'
        ? [single(q.reference)]
        : [];
    if (
      q.changed ||
      mode === 'always' ||
      (mode === 'every4' && (q.count - 1) % 4 === 0) ||
      (mode === 'every8' && (q.count - 1) % 8 === 0)
    )
      return cadence(q);
    return s.practice === 'generate' ? [single(q.reference)] : [];
  }
  if (
    s.practice === 'generate' ||
    (q.kind === 'chord' && s.chord.inversions && s.practice === 'identify')
  )
    return [single(q.reference)];
  return [];
}

const frames = (seconds: number) => Math.round(seconds * LISTEN_RATE);
export function buildEarPlan(
  s: Settings,
  o: ListeningSettings,
  seed: number,
  clipLength: (token: string) => number,
): EarPlan {
  if (s[s.kind].choices.length < (s.practice === 'identify' ? 2 : 1))
    throw Error('Insufficient choices');
  const random = seededRandom(seed);
  const total = frames(o.minutes * 60);
  const rate = { slow: 1.35, standard: 1, fast: 0.75 }[o.speed];
  const cues: EarCue[] = [];
  let cursor = 0;
  let previous: Question | undefined;
  while (cursor < total) {
    const question = draw(s, previous, random);
    const segments: ListenSegment[] = [];
    const start = cursor;
    let think: number | undefined;
    const music = (steps: AudioStep[]) => {
      steps.forEach(({ notes, duration, gap }, i) => {
        const end = cursor + frames(duration * rate);
        segments.push({ kind: 'chord', notes, start: cursor, end });
        cursor =
          end + (i < steps.length - 1 ? frames((gap ?? 0.05) * rate) : 0);
      });
    };
    const intro = leadIn(question, s, o);
    if (intro.length) {
      music(intro);
      cursor += frames(0.32);
    }
    if (s.practice === 'identify') {
      music(sound(question));
      think = cursor;
      cursor += frames(o.identifyWait);
    }
    const announce = cursor;
    narration(question, s, o).forEach((token, i) => {
      if (i) cursor += frames(0.08);
      const length = clipLength(token);
      if (!Number.isInteger(length) || length < 1 || length > frames(15))
        throw Error('Missing speech: ' + token);
      segments.push({
        kind: 'speech',
        token,
        start: cursor,
        end: cursor + length,
      });
      cursor += length;
    });
    let reveal = announce;
    if (s.practice === 'generate') {
      think = cursor;
      cursor += frames(o.generateWait);
      reveal = cursor;
      if (question.kind === 'interval' && question.direction !== 'harmonic')
        music([single(question.notes[1])]);
      else music(sound(question));
    }
    if (s.practice === 'learn' || o.replay) {
      cursor += frames(s.practice === 'generate' ? 0.9 : 0.32);
      music(sound(question));
    }
    // The file can end in a shortened rest, never in the middle of an answer.
    if (cursor > total) break;
    cursor = Math.min(total, cursor + frames(o.rest));
    cues.push({
      question,
      start,
      end: cursor,
      announce,
      think,
      reveal,
      segments,
    });
    previous = question;
  }
  return { frames: total, cues, seed };
}

// A seeded pass with minimal speech durations covers every question that
// can fit, without loading all 396 possible root/quality combinations.
export function earTokens(s: Settings, o: ListeningSettings, seed: number) {
  const tokens = new Set<string>();
  buildEarPlan(s, o, seed, (token) => {
    tokens.add(token);
    return 1;
  });
  return tokens;
}
