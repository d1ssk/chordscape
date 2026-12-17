import type { EarText } from '../i18n/ear';
import type { Messages } from '../i18n/messages';
import { QUALITIES, type Quality } from '../music/harmony';
import { degreeLabels } from './questions';
import {
  cadences,
  directions,
  groupSizes,
  keyModes,
  keyNames,
  octaves,
  presets,
  references,
  scales,
  targets,
  type Kind,
  type Settings,
  type Target,
} from './settings';

export function label(kind: Kind, target: Target, e: EarText) {
  if (typeof target === 'string')
    return target === 'major'
      ? e.majorQuality
      : target === 'minor'
        ? e.minorQuality
        : QUALITIES[target].suffix;
  return kind === 'interval'
    ? e.intervals[target]
    : e.solfege[target] + ' · ' + degreeLabels[target];
}

export function Switches<T extends string>({
  name,
  values,
  value,
  change,
  e,
}: {
  name: string;
  values: readonly T[];
  value: T;
  change: (v: T) => void;
  e: Record<T, string>;
}) {
  return (
    <div className="ear-switch" role="group" aria-label={name}>
      {values.map((v) => (
        <button
          key={v}
          aria-pressed={v === value}
          onClick={() => {
            if (v !== value) change(v);
          }}
        >
          {e[v]}
        </button>
      ))}
    </div>
  );
}
export function Select<T extends string | number>({
  name,
  values,
  value,
  change,
  format = String,
}: {
  name: string;
  values: readonly T[];
  value: T;
  change: (v: T) => void;
  format?: (v: T) => string;
}) {
  return (
    <label>
      {name}
      <select
        aria-label={name}
        value={value}
        onChange={(event) => change(values[event.target.selectedIndex])}
      >
        {values.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Conditions({
  s,
  update,
  t,
  e,
}: {
  s: Settings;
  update: (s: Settings) => void;
  t: Messages;
  e: EarText;
}) {
  const { kind, interval, degree, chord } = s;
  const choices: Target[] = s[kind].choices;
  const list: Target[] = targets[kind];
  const options = Object.entries<Target[]>(presets[kind]);
  const current =
    options.find(
      ([name, items]) =>
        items.length === choices.length &&
        items.every((v) => choices.includes(v)) &&
        (kind !== 'degree' ||
          name === 'chromatic' ||
          degree.scale ===
            (name === 'natural' || name === 'harmonicMinor' ? name : 'major')),
    )?.[0] ?? 'custom';

  function apply(items: Target[], preset?: string) {
    if (kind === 'chord')
      update({
        ...s,
        chord: {
          ...chord,
          choices: items.filter((x): x is Quality => typeof x === 'string'),
        },
      });
    else {
      const numbers = items.filter((x): x is number => typeof x === 'number');
      if (kind === 'interval')
        update({ ...s, interval: { ...interval, choices: numbers } });
      else {
        const scale =
          !preset || preset === 'chromatic'
            ? degree.scale
            : preset === 'natural' || preset === 'harmonicMinor'
              ? preset
              : 'major';
        update({
          ...s,
          degree: {
            ...degree,
            scale,
            choices: numbers,
            reference: keyNames(scale).includes(degree.reference)
              ? degree.reference
              : 'C',
          },
        });
      }
    }
  }
  const common = kind === 'interval' ? interval : chord;
  const anchor = kind === 'interval' ? e.reference : t.root;
  return (
    <details className="ear-settings">
      <summary>
        {e.settings}{' '}
        <span>
          {e[current as keyof EarText]} · {choices.length}
        </span>
      </summary>
      <div className="controls">
        <Select
          name={e.preset}
          values={[...options.map(([key]) => key), 'custom']}
          value={current}
          format={(key) => String(e[key as keyof EarText])}
          change={(key) =>
            apply(
              options.find(([name]) => name === key)?.[1] ?? [],
              key === 'custom' ? undefined : key,
            )
          }
        />
        {kind === 'degree' ? (
          <>
            <Select
              name={e.scale}
              values={scales}
              value={degree.scale}
              format={(v) => e[v]}
              change={(v) => apply(presets.degree[v], v)}
            />
            <Select
              name={e.keyMode}
              values={keyModes}
              value={degree.keys}
              format={(v) => e[v]}
              change={(keys) => update({ ...s, degree: { ...degree, keys } })}
            />
            {degree.keys === 'group' && (
              <Select
                name={e.groupSize}
                values={groupSizes}
                value={degree.groupSize}
                change={(groupSize) =>
                  update({ ...s, degree: { ...degree, groupSize } })
                }
              />
            )}
            {degree.keys === 'fixed' && (
              <Select
                name={t.key}
                values={keyNames(degree.scale)}
                value={degree.reference}
                change={(reference) =>
                  update({ ...s, degree: { ...degree, reference } })
                }
              />
            )}
            <Select
              name={e.cadence}
              values={cadences}
              value={degree.cadence}
              format={(v) => e[v]}
              change={(cadence) =>
                update({ ...s, degree: { ...degree, cadence } })
              }
            />
            <Select
              name={e.range}
              values={['upper', 'around'] as const}
              value={degree.around ? 'around' : 'upper'}
              format={(v) => e[v]}
              change={(v) =>
                update({ ...s, degree: { ...degree, around: v === 'around' } })
              }
            />
          </>
        ) : (
          <>
            {kind === 'interval' && (
              <Select
                name={e.direction}
                values={[...directions, 'mixed'] as const}
                value={interval.direction}
                format={(v) => e[v]}
                change={(direction) =>
                  update({ ...s, interval: { ...interval, direction } })
                }
              />
            )}
            <Select
              name={anchor}
              values={['fixed', 'random'] as const}
              value={common.random ? 'random' : 'fixed'}
              format={(v) => e[v]}
              change={(v) =>
                update({ ...s, [kind]: { ...common, random: v === 'random' } })
              }
            />
            {!common.random && (
              <>
                <Select
                  name={e.pitch}
                  values={references}
                  value={common.reference}
                  change={(reference) =>
                    update({ ...s, [kind]: { ...common, reference } })
                  }
                />
                {kind === 'interval' && (
                  <Select
                    name={t.octave}
                    values={octaves}
                    value={interval.octave}
                    change={(octave) =>
                      update({ ...s, interval: { ...interval, octave } })
                    }
                  />
                )}
              </>
            )}
            {kind === 'chord' && (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={chord.inversions}
                  onChange={(ev) =>
                    update({
                      ...s,
                      chord: { ...chord, inversions: ev.target.checked },
                    })
                  }
                />
                {t.listenInversions}
              </label>
            )}
          </>
        )}
      </div>
      <div className="ear-grid ear-range" role="group" aria-label={e.choices}>
        {list.map((v) => (
          <button
            key={v}
            aria-pressed={choices.includes(v)}
            onClick={() =>
              apply(
                list.filter((n) =>
                  n === v ? !choices.includes(n) : choices.includes(n),
                ),
              )
            }
          >
            {choices.includes(v) && <span aria-hidden="true">✓ </span>}
            {label(kind, v, e)}
          </button>
        ))}
      </div>
    </details>
  );
}
