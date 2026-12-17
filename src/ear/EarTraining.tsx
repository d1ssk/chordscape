import { useEffect, useRef, useState } from 'react';
import type { Instrument } from '../audio/instruments';
import { EarListening } from './EarListening';
import type { AudioStep } from '../audio/engine';
import { earMessages } from '../i18n/ear';
import { messages, type Locale } from '../i18n/messages';
import { pitchName } from '../music/harmony';
import { Conditions, label, Switches } from './Controls';
import { cadence, prompt, single, sound } from './playback';
import { alternative, draw, isCorrect, type Question } from './questions';
import { context, Review } from './Review';
import {
  kinds,
  loadSettings,
  practices,
  storageKey,
  type Settings,
  type Target,
} from './settings';

interface Props {
  instrument: Instrument;
  locale: Locale;
  loading: boolean;
  onPlay: (steps: AudioStep[]) => void;
  onStop: () => void;
}
interface Round {
  q: Question;
  shown: boolean;
  answer?: Question;
  preview?: Question;
}
export function EarTraining({
  instrument,
  locale,
  loading,
  onPlay,
  onStop,
}: Props) {
  const [listening, setListening] = useState(false);
  const [s, setSettings] = useState(loadSettings);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState<Round>();
  const panel = useRef<HTMLDivElement>(null);
  const t = messages[locale],
    e = earMessages[locale];
  const { kind, practice } = s;
  const learn = practice === 'learn',
    generate = practice === 'generate';
  const choices: Target[] = s[kind].choices;
  const invalid =
    practice === 'identify' && choices.length < 2
      ? e.chooseTwo
      : !choices.length
        ? e.chooseOne
        : '';
  const { q, shown, answer, preview } = round ?? {};
  const target = q && label(kind, q.target, e);
  const anchor =
    kind === 'degree' ? e.tonic : kind === 'chord' ? t.root : e.reference;

  function update(next: Settings) {
    onStop();
    setRound(undefined);
    save(next);
  }
  function save(next: Settings) {
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function play(steps: AudioStep[], view?: Question) {
    if (round && view) setRound({ ...round, preview: view });
    onPlay(steps);
  }
  function next() {
    if (invalid || learn) return;
    if (panel.current && panel.current.getBoundingClientRect().top < 0)
      panel.current.scrollIntoView({ block: 'start' });
    const question = draw(s, q, Math.random);
    setRound({ q: question, shown: false });
    onPlay(prompt(question, s));
  }
  function study(value: Target, redraw = false) {
    const question = draw(s, q, Math.random, value, redraw);
    // Redrawing a fixed anchor is an explicit setting change. Keep its
    // selector in sync so the user can immediately switch back.
    if (redraw) {
      const reference = pitchName(question.root);
      if (question.kind === 'interval' && !s.interval.random)
        save({
          ...s,
          interval: {
            ...s.interval,
            reference,
            octave: Math.floor(question.reference / 12) - 1,
          },
        });
      if (question.kind === 'degree' && s.degree.keys === 'fixed')
        save({ ...s, degree: { ...s.degree, reference } });
      if (question.kind === 'chord' && !s.chord.random)
        save({ ...s, chord: { ...s.chord, reference } });
    }
    setRound({ q: question, shown: true });
    onPlay(
      question.kind === 'degree' && (!q || redraw)
        ? prompt(question, s)
        : sound(question),
    );
  }
  function choose(value: Target) {
    if (learn) return study(value);
    if (!round) return;
    const selected = alternative(round.q, value);
    if (round.shown) play(sound(selected), selected);
    else setRound({ ...round, shown: true, answer: selected });
  }
  function reveal() {
    if (!round || round.shown) return;
    setRound({ ...round, shown: true });
    if (generate) onPlay(sound(round.q));
  }
  function replay() {
    if (!q) return;
    if (generate && !shown) onPlay([single(q.reference)]);
    else if (!shown && q.kind === 'chord') onPlay(prompt(q, s));
    else play(sound(q), q);
  }

  useEffect(() => {
    if (listening) return;
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.isComposing ||
        (event.target instanceof Element &&
          event.target.closest(
            'button,select,input,textarea,a,summary,[contenteditable]',
          ))
      )
        return;
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (invalid || (learn && (!q || event.key === 'Enter'))) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === ' ' && q) replay();
      else if (!q || shown) next();
      else reveal();
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  const hint = learn ? e.learnHint : generate ? e.generateHint : e.identifyHint;
  const correctAnswer = q && answer && isCorrect(q, answer.target);
  const verdict = answer
    ? correctAnswer
      ? '✓ ' + e.correct + ' · ' + target
      : '✕ ' + e.incorrect + ' · ' + e.answer + ' ' + target
    : e.answer + ' ' + target;
  const review = q && shown && (
    <Review
      q={q}
      answer={answer}
      preview={preview}
      learn={learn}
      e={e}
      t={t}
      play={play}
    />
  );
  return (
    <div className={`ear ear-${kind}`}>
      <section className="ear-options">
        <div className="ear-switches">
          <Switches
            name={e.training}
            values={kinds}
            value={kind}
            e={e}
            change={(kind) => update({ ...s, kind })}
          />
          <Switches
            name={e.practice}
            values={practices}
            value={practice}
            e={e}
            change={(practice) => update({ ...s, practice })}
          />
        </div>
        <button
          className="ear-open-listen"
          aria-pressed={listening}
          onClick={() => {
            onStop();
            setListening(!listening);
          }}
        >
          {listening ? e.backToPractice : e.listen}
        </button>
        <Conditions s={s} update={update} e={e} t={t} />
        {failed && <small role="alert">{e.storageError}</small>}
      </section>
      {listening ? (
        <EarListening
          key={instrument + JSON.stringify(s)}
          s={s}
          t={t}
          e={e}
          instrument={instrument}
          invalid={invalid}
        />
      ) : (
        <div
          ref={panel}
          tabIndex={-1}
          className="ear-work"
          onClick={(event) => {
            // Pointer users can immediately use Space / Enter. Preserve keyboard focus.
            if (
              event.detail > 0 &&
              event.target instanceof Element &&
              event.target.closest('button')
            )
              panel.current?.focus({ preventScroll: true });
          }}
        >
          <div className="ear-desk">
            <div role="status" className="ear-status">
              <strong
                className={answer && !correctAnswer ? 'ear-wrong' : undefined}
              >
                {invalid ||
                  (!q
                    ? hint
                    : learn
                      ? target
                      : shown
                        ? verdict
                        : generate
                          ? target
                          : hint)}
              </strong>
              {loading ? (
                <small>{t.soundLoading}</small>
              ) : (
                q && (
                  <small>
                    {context(q, e, t)}
                    {generate &&
                      !shown &&
                      q.kind === 'interval' &&
                      q.direction === 'harmonic' &&
                      ' · ' + e.above}
                    {!shown &&
                      q.kind === 'chord' &&
                      s.chord.inversions &&
                      !generate &&
                      ' · ' + e.rootHint}
                  </small>
                )
              )}
            </div>
            <div className="ear-actions">
              {learn ? (
                <>
                  <button className="primary" disabled={!q} onClick={replay}>
                    {e.repeat}
                  </button>
                  <button
                    disabled={!!invalid}
                    onClick={() => study(q?.target ?? choices[0], true)}
                  >
                    {anchor} · {e.redraw}
                  </button>
                </>
              ) : (
                <>
                  <button
                    className={q ? '' : 'primary'}
                    disabled={!!invalid}
                    onClick={q ? replay : next}
                  >
                    {!q ? e.start : generate && !shown ? anchor : e.replay}
                  </button>
                  <button
                    className={shown || generate ? 'primary' : ''}
                    disabled={!q}
                    onClick={shown ? next : reveal}
                  >
                    {shown ? e.next : generate ? e.hear : e.reveal}
                  </button>
                </>
              )}
              <button className="ear-stop" onClick={onStop}>
                ■ {t.stop}
              </button>
            </div>
            <div className="ear-cues">
              {(!generate || shown) && (
                <button
                  disabled={!q}
                  onClick={() => q && play([single(q.reference)])}
                >
                  {anchor}
                </button>
              )}
              {kind === 'degree' && (
                <button
                  disabled={!q}
                  onClick={() => q?.kind === 'degree' && play(cadence(q))}
                >
                  {e.cadence}
                </button>
              )}
            </div>
          </div>
          {generate && review}
          {(!generate || shown) && (
            <div
              className="ear-grid ear-answers"
              role="group"
              aria-label={e.answers}
            >
              {choices.map((v) => {
                const correct = shown && !learn && q && isCorrect(q, v);
                const wrong = answer?.target === v && !correct;
                const selected = shown && (preview ?? q)?.target === v;
                return (
                  <button
                    key={v}
                    disabled={!learn && (!q || !!invalid)}
                    aria-pressed={shown ? !!selected : undefined}
                    data-result={
                      correct ? 'correct' : wrong ? 'wrong' : undefined
                    }
                    onClick={() => choose(v)}
                  >
                    {correct ? '✓ ' : wrong ? '✕ ' : selected ? '♪ ' : ''}
                    {label(kind, v, e)}
                  </button>
                );
              })}
            </div>
          )}
          {!generate && review}
        </div>
      )}
    </div>
  );
}
