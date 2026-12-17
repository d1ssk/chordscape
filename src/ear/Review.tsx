import type { AudioStep } from '../audio/engine';
import { Keyboard } from '../components/Keyboard';
import type { EarText } from '../i18n/ear';
import type { Messages } from '../i18n/messages';
import {
  midiName,
  pc,
  pitchName,
  QUALITIES,
  tones,
  voicedSymbol,
} from '../music/harmony';
import { label } from './Controls';
import {
  alternate,
  arpeggio,
  differences,
  resolve,
  single,
  sound,
} from './playback';
import {
  differentNotes,
  interval,
  isCorrect,
  noteNames,
  type Question,
} from './questions';
import { directions } from './settings';

export function context(q: Question, e: EarText, t: Messages) {
  if (q.kind === 'chord') return t.root + ' ' + pitchName(q.root);
  if (q.kind === 'degree') return pitchName(q.root) + ' ' + e[q.scale];
  return e.reference + ' ' + noteNames(q)[0] + ' · ' + e[q.direction];
}
export function keyboardCaption(active: Question, t: Messages) {
  return (
    t.keyboard +
    ' · ' +
    (active.kind === 'chord'
      ? voicedSymbol(active.chord, active.notes) +
        ' · ' +
        active.notes.map((n) => midiName(active.chord, n)).join(' ')
      : noteNames(active).join(
          active.kind === 'interval' && active.direction === 'harmonic'
            ? ' + '
            : ' → ',
        ))
  );
}
export function inversionName(inversion: number, t: Messages) {
  return [
    t.rootPosition,
    t.first,
    t.second,
    t.third,
    t.fourth,
    t.fifth,
    t.sixth,
  ][inversion];
}
function Details({
  q,
  other,
  title,
  e,
  t,
}: {
  q: Question;
  other?: Question;
  title: string;
  e: EarText;
  t: Messages;
}) {
  if (q.kind === 'chord') {
    const { chord, notes, inversion } = q;
    const diff =
      other?.kind === 'chord'
        ? differentNotes(q, other).map((n) => n % 12)
        : [];
    const position = inversionName(inversion, t);
    return (
      <div className="ear-facts">
        <strong>
          {title} · {voicedSymbol(chord, notes)}
        </strong>
        <span>
          {t.root} {pitchName(q.root)} · {t.bass} {midiName(chord, notes[0])} ·{' '}
          {position}
        </span>
        <div className="ear-tones" aria-label={t.intervals}>
          {tones(chord).map((pitch, index) => (
            <span
              key={index}
              className={diff.includes(pc(pitch)) ? 'ear-different' : undefined}
            >
              <b>{pitchName(pitch)}</b>
              <small>{QUALITIES[q.target].intervals[index]}</small>
            </span>
          ))}
        </div>
      </div>
    );
  }
  const [reference, target] = noteNames(q);
  return (
    <div className="ear-facts">
      <strong>
        {title} · {label(q.kind, q.target, e)}
      </strong>
      <span>
        {q.kind === 'interval'
          ? e[q.direction]
          : context(q, e, t) + ' · ' + e.tonic}{' '}
        {reference}{' '}
        {q.kind === 'interval' && q.direction === 'harmonic' ? '+' : '→'}{' '}
        {target}
      </span>
      <span>
        {q.kind === 'degree' && q.notes[0] < q.reference
          ? q.target - 12
          : q.target}{' '}
        {t.semitones}
      </span>
    </div>
  );
}
interface ReviewProps {
  q: Question;
  answer?: Question;
  preview?: Question;
  learn: boolean;
  play: (steps: AudioStep[], preview?: Question) => void;
  e: EarText;
  t: Messages;
}
export function Review({ q, answer, preview, learn, play, e, t }: ReviewProps) {
  const wrong = answer && !isCorrect(q, answer.target);
  const active = preview ?? q;
  const exploring =
    (active.target !== q.target && active.target !== answer?.target) ||
    (active.kind === 'interval' &&
      q.kind === 'interval' &&
      active.direction !== q.direction);
  const caption = keyboardCaption(active, t);
  const button = (name: string, steps: AudioStep[], view = q) => (
    <button key={name} onClick={() => play(steps, view)}>
      {name}
    </button>
  );
  return (
    <section
      className={learn ? 'ear-review ear-study' : 'ear-review'}
      aria-label={e.compare}
    >
      <div className="ear-info">
        <Details
          q={q}
          other={answer}
          title={
            learn
              ? e.preview
              : answer && !wrong
                ? e.answer + ' · ' + e.your
                : e.answer
          }
          e={e}
          t={t}
        />
        {wrong && <Details q={answer} other={q} title={e.your} e={e} t={t} />}
        {exploring && <Details q={active} title={e.preview} e={e} t={t} />}
      </div>
      {wrong && q.kind === 'interval' && answer.kind === 'interval' && (
        <small>
          {e.difference} {answer.target > q.target ? '+' : ''}
          {answer.target - q.target} {t.semitones}
        </small>
      )}
      {wrong && q.kind === 'chord' && <small>{e.different}</small>}
      <div className="ear-compare" role="group" aria-label={e.compare}>
        {!learn && button(e.hear, sound(q))}
        {answer && button(e.your, sound(answer), answer)}
        {answer && button(e.alternating, alternate(sound(q), sound(answer)))}
        {q.kind === 'interval' &&
          directions.map((d) => {
            const variant = interval(q.root, q.reference, q.target, d);
            return button(e[d], sound(variant), variant);
          })}
        {q.kind === 'degree' && (
          <>
            {button(learn ? e.toSelected : e.toAnswer, [
              single(q.reference, 0.52),
              ...sound(q),
            ])}
            {answer &&
              button(
                e.toYour,
                [single(q.reference, 0.52), ...sound(answer)],
                answer,
              )}
            {button(e.resolve, resolve(q))}
          </>
        )}
        {q.kind === 'chord' && (
          <>
            {button(learn ? e.arpeggio : e.arp, arpeggio(q))}
            {answer?.kind === 'chord' &&
              button(e.yourArp, arpeggio(answer), answer)}
            {wrong &&
              answer.kind === 'chord' &&
              button(e.unique, differences(q, answer))}
          </>
        )}
      </div>
      <div className="ear-caption">{caption}</div>
      <Keyboard
        description={caption}
        notes={
          active.kind === 'degree'
            ? [active.reference, ...active.notes]
            : active.notes
        }
        t={t}
      />
    </section>
  );
}
