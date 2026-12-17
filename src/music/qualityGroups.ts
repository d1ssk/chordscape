import type { Quality } from './harmony';
export const QUALITY_GROUPS = [
  {
    label: 'libraryBasic',
    qualities: ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4'],
  },
  {
    label: 'librarySeventh',
    qualities: ['maj7', '7', 'm7', 'm(maj7)', 'm7♭5', 'dim7'],
  },
  {
    label: 'libraryAdded',
    qualities: ['6', 'm6', 'add9', 'm(add9)', '6/9', '7sus4'],
  },
  {
    label: 'libraryExtensions',
    qualities: [
      'maj9',
      '9',
      'm9',
      '11',
      'm11',
      '13',
      'm13',
      'maj13',
      'maj7(♯11)',
    ],
  },
  {
    label: 'libraryAltered',
    qualities: ['maj7♯5', '7♭5', '7♯5', '7♭9', '7♯9', '7(♭9,♯5)'],
  },
] as const satisfies readonly {
  label: string;
  qualities: readonly Quality[];
}[];
