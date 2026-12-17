import {
  TRAINING_ROOTS as references,
  MAJOR_KEYS,
  MINOR_KEYS,
  type Quality,
} from '../music/harmony';
import { QUALITY_GROUPS } from '../music/qualityGroups';

export const kinds = ['interval', 'degree', 'chord'] as const;
export const practices = ['learn', 'identify', 'generate'] as const;
export const directions = ['ascending', 'descending', 'harmonic'] as const;
export { references };
export type Kind = (typeof kinds)[number];
export type Practice = (typeof practices)[number];
export type Direction = (typeof directions)[number];
export type Target = number | Quality;
export type Scale = 'major' | 'natural' | 'harmonicMinor';
export function keyNames(scale: Scale) {
  return scale === 'major' ? MAJOR_KEYS : MINOR_KEYS;
}

const degrees = Array.from({ length: 12 }, (_, i) => i);
const [basic, seventh, added, extensions, altered] = QUALITY_GROUPS.map((g) => [
  ...g.qualities,
]);
export const targets = {
  interval: [...degrees, 12],
  degree: degrees,
  chord: QUALITY_GROUPS.flatMap((g) => g.qualities),
};
export const presets = {
  interval: {
    fourthFifthOctave: [5, 7, 12],
    thirds: [3, 4],
    perfectThirds: [0, 3, 4, 5, 7, 12],
    secondsThirds: [1, 2, 3, 4],
    sixthsSevenths: [8, 9, 10, 11],
    allIntervals: targets.interval.slice(1),
  },
  degree: {
    tonicTriad: [0, 4, 7],
    pentatonic: [0, 2, 4, 7, 9],
    major: [0, 2, 4, 5, 7, 9, 11],
    natural: [0, 2, 3, 5, 7, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    chromatic: degrees,
  },
  chord: {
    pair: basic.slice(0, 2),
    four: basic.slice(0, 4),
    basic,
    commonSevenths: seventh.slice(0, 3),
    seventh,
    combined: [...basic, ...seventh],
    added,
    extensions,
    altered,
    all: targets.chord,
  },
} satisfies Record<Kind, Record<string, Target[]>>;

export interface Settings {
  kind: Kind;
  practice: Practice;
  interval: {
    choices: number[];
    reference: string;
    octave: number;
    random: boolean;
    direction: Direction | 'mixed';
  };
  degree: {
    choices: number[];
    reference: string;
    scale: Scale;
    keys: 'fixed' | 'random' | 'group';
    groupSize: number;
    cadence: 'always' | 'change' | 'manual';
    around: boolean;
  };
  chord: {
    choices: Quality[];
    reference: string;
    random: boolean;
    inversions: boolean;
  };
}
export const defaults: Settings = {
  kind: 'interval',
  practice: 'identify',
  interval: {
    choices: presets.interval.fourthFifthOctave,
    reference: 'C',
    octave: 4,
    random: false,
    direction: 'ascending',
  },
  degree: {
    choices: presets.degree.major,
    reference: 'C',
    scale: 'major',
    keys: 'fixed',
    groupSize: 4,
    cadence: 'always',
    around: false,
  },
  chord: {
    choices: presets.chord.pair,
    reference: 'C',
    random: false,
    inversions: false,
  },
};

export const storageKey = 'chordscape.ear.v1';
export const octaves = [3, 4, 5];
export const groupSizes = [2, 3, 4, 5, 8, 10];
export const keyModes = ['fixed', 'random', 'group'] as const;
export const cadences = ['always', 'change', 'manual'] as const;
export const scales = ['major', 'natural', 'harmonicMinor'] as const;

// Reconstruct an allowlist of preferences, even for manually edited storage.
export function readSettings(raw: string | null): Settings {
  if (!raw) return defaults;
  try {
    const {
      kind,
      practice,
      interval: i,
      degree: d,
      chord: c,
    } = JSON.parse(raw);
    if (
      !kinds.includes(kind) ||
      !practices.includes(practice) ||
      !references.includes(i.reference) ||
      !octaves.includes(i.octave) ||
      ![...directions, 'mixed'].includes(i.direction) ||
      !scales.includes(d.scale) ||
      !keyNames(d.scale).includes(d.reference) ||
      !keyModes.includes(d.keys) ||
      !groupSizes.includes(d.groupSize) ||
      !cadences.includes(d.cadence) ||
      !references.includes(c.reference) ||
      ![i.random, d.around, c.random, c.inversions].every(
        (v) => typeof v === 'boolean',
      ) ||
      ![i, d, c].every((v) => Array.isArray(v.choices))
    )
      return defaults;
    return {
      kind,
      practice,
      interval: {
        reference: i.reference,
        octave: i.octave,
        random: i.random,
        direction: i.direction,
        choices: targets.interval.filter((n) => i.choices.includes(n)),
      },
      degree: {
        reference: d.reference,
        scale: d.scale,
        keys: d.keys,
        groupSize: d.groupSize,
        cadence: d.cadence,
        around: d.around,
        choices: targets.degree.filter((n) => d.choices.includes(n)),
      },
      chord: {
        reference: c.reference,
        random: c.random,
        inversions: c.inversions,
        choices: targets.chord.filter((q) => c.choices.includes(q)),
      },
    };
  } catch {
    return defaults;
  }
}
export function loadSettings() {
  try {
    return readSettings(localStorage.getItem(storageKey));
  } catch {
    return defaults;
  }
}
