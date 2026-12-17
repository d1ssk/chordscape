import { useState } from 'react';
import type { Instrument } from '../audio/instruments';
import { Keyboard } from '../components/Keyboard';
import { ListenControls } from '../components/ListenControls';
import type { EarText } from '../i18n/ear';
import type { Messages } from '../i18n/messages';
import { cueAt, LISTEN_RATE } from '../listen/plan';
import { renderSet } from '../listen/render';
import { useListeningSet } from '../listen/useListeningSet';
import { label, Select } from './Controls';
import { context, keyboardCaption, inversionName } from './Review';
import {
  buildEarPlan,
  earTokens,
  listeningKey,
  listeningOptions as choices,
  loadListening,
  type EarPlan,
  type ListeningSettings,
} from './listening';
import type { Settings } from './settings';

interface Props {
  s: Settings;
  e: EarText;
  t: Messages;
  instrument: Instrument;
  invalid: string;
}
export function EarListening({ s, e, t, instrument, invalid }: Props) {
  const [o, setOptions] = useState(loadListening);
  const [failed, setFailed] = useState(false);
  const set = useListeningSet<EarPlan>(o.loop);
  const { result, busy, error, progress, playback } = set;
  const { kind, practice } = s;
  const title = e[kind] + ' · ' + e[practice];
  const wait = practice === 'generate' ? 'generateWait' : 'identifyWait';
  const order =
    practice === 'learn'
      ? e.learnOrder
      : practice === 'identify'
        ? e.identifyOrder
        : kind === 'degree'
          ? e.degreeOrder
          : e.generateOrder;
  const warning = invalid || (!o.musicGain && !o.voiceGain ? e.quiet : '');
  const seconds = (v: number) => v + ' ' + t.listenSeconds;

  function update(patch: Partial<ListeningSettings>) {
    if (patch.loop === undefined) set.discard();
    const next = { ...o, ...patch };
    setOptions(next);
    try {
      localStorage.setItem(listeningKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function prepare() {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    return set.build(title, (signal, progress) =>
      renderSet(
        earTokens(s, o, seed),
        (durations) => buildEarPlan(s, o, seed, (token) => durations[token]),
        signal,
        progress,
        { instrument, musicGain: o.musicGain, voiceGain: o.voiceGain },
      ),
    );
  }
  const cue = result ? cueAt(result.plan, playback.seconds) : undefined;
  const frame = Math.round(playback.seconds * LISTEN_RATE);
  const q = cue?.question;
  const named = cue && frame >= cue.announce;
  const revealed = cue && frame >= cue.reveal;
  const thinking = cue?.think !== undefined && frame >= cue.think && !revealed;
  const register =
    q?.kind === 'degree' && s.degree.around && practice === 'generate'
      ? q.below
        ? e.belowTonic
        : q.target === 0
          ? e.sameTonic
          : e.aboveTonic
      : '';

  return (
    <div className={'listen-scene ear-listening' + (result ? ' has-set' : '')}>
      <section>
        <div className="section-title">
          <h2>{title}</h2>
          <small>
            {e.trainingVoice} · {t[instrument]}
          </small>
        </div>
        <p>
          {order}
          {o.replay && practice !== 'learn' && ' → ' + e.replayOrder}
        </p>
        <div className="listen-form">
          <Select
            name={t.listenLength}
            values={choices.minutes}
            value={o.minutes}
            format={(v) => v + ' ' + t.listenMinutes}
            change={(minutes) => update({ minutes })}
          />
          {practice !== 'learn' && (
            <Select
              name={e.wait}
              values={choices[wait]}
              value={o[wait]}
              format={seconds}
              change={(v) => update({ [wait]: v })}
            />
          )}
        </div>
        <details>
          <summary>{e.setOptions}</summary>
          <div className="listen-form">
            <Select
              name={e.rest}
              values={choices.rest}
              value={o.rest}
              format={seconds}
              change={(rest) => update({ rest })}
            />
            <Select
              name={e.speed}
              values={choices.speed}
              value={o.speed}
              format={(v) => e[v]}
              change={(speed) => update({ speed })}
            />
            {kind === 'degree' && (
              <>
                <Select
                  name={e.naming}
                  values={choices.naming}
                  value={o.naming}
                  format={(v) => e[v]}
                  change={(naming) => update({ naming })}
                />
                <Select
                  name={e.cadenceFrequency}
                  values={choices.cadence}
                  value={o.cadence}
                  format={(v) => e[v]}
                  change={(cadence) => update({ cadence })}
                />
              </>
            )}
            {(['voiceGain', 'musicGain'] as const).map((key) => (
              <label key={key}>
                {e[key]} · {Math.round(o[key] * 100)}%
                <input
                  aria-label={e[key]}
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={Math.round(o[key] * 100)}
                  onChange={(event) =>
                    update({ [key]: Number(event.target.value) / 100 })
                  }
                />
              </label>
            ))}
          </div>
          {kind === 'degree' &&
            o.cadence === 'inherit' &&
            s.degree.cadence === 'manual' && (
              <p className="muted">{e.manualHint}</p>
            )}
          {kind === 'chord' && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={o.includeRoot}
                onChange={(event) =>
                  update({ includeRoot: event.target.checked })
                }
              />
              {e.includeRoot}
            </label>
          )}
          {practice !== 'learn' && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={o.replay}
                onChange={(event) => update({ replay: event.target.checked })}
              />
              {e.replayAnswer}
            </label>
          )}
        </details>
        <p className="muted">{e.prepareHelp}</p>
        {warning && <p role="alert">{warning}</p>}
        <div className="controls listen-actions">
          <button
            className="primary"
            disabled={busy || !!warning}
            onClick={() => void prepare()}
          >
            {result ? t.listenRebuild : t.listenPrepare}
          </button>
          {busy && <button onClick={set.stop}>{t.listenCancel}</button>}
        </div>
        {busy && (
          <div role="status">
            <label>
              {t.listenPreparing} {Math.round(progress * 100)}%{' '}
              <progress max="1" value={progress} />
            </label>
          </div>
        )}
        {!result && error && <p role="alert">{t.listenError}</p>}
        {failed && <small role="alert">{e.storageError}</small>}
      </section>
      <section
        className="listen-player"
        hidden={!result}
        aria-label={t.listenPlayer}
      >
        <ListenControls
          set={set}
          t={t}
          minutes={o.minutes}
          loop={o.loop}
          setLoop={(loop) => update({ loop })}
          previous={e.previous}
          next={e.next}
        />
        {error && <p role="alert">{t.listenError}</p>}
        {result && cue && q && (
          <div className="listen-now">
            <small>
              {e.number} {result.plan.cues.indexOf(cue) + 1} /{' '}
              {result.plan.cues.length} · {title} · {context(q, e, t)}
            </small>
            <div className="ear-stage">
              <strong>
                {named
                  ? label(q.kind, q.target, e)
                  : thinking
                    ? e.thinking
                    : e.listenNow}
              </strong>
              {named && q.kind === 'chord' && s.chord.inversions && (
                <span>{inversionName(q.inversion, t)}</span>
              )}
              {named && register && <span>{register}</span>}
              {named && thinking && <span>{e.thinking}</span>}
              {practice === 'generate' && revealed && <span>{e.confirm}</span>}
            </div>
            <div className="ear-caption">
              {revealed ? keyboardCaption(q, t) : ''}
            </div>
            <Keyboard
              notes={
                revealed
                  ? q.kind === 'degree'
                    ? [q.reference, ...q.notes]
                    : q.notes
                  : []
              }
              t={t}
            />
          </div>
        )}
        <p className="muted">{t.listenBackgroundHint}</p>
        {result && (
          <button
            onClick={() =>
              set.download(
                `chordscape-${kind}-${practice}-${result.plan.seed}.wav`,
              )
            }
          >
            {t.listenDownload}
          </button>
        )}
      </section>
      <p className="muted">
        {e.trainingVoice} ·{' '}
        <a href={`${import.meta.env.BASE_URL}speech/ja/ATTRIBUTION.md`}>
          VOICEVOX Nemo
        </a>
        {instrument === 'piano' && (
          <>
            {' '}
            ·{' '}
            <a
              href={`${import.meta.env.BASE_URL}samples/salamander/ATTRIBUTION.md`}
            >
              Salamander Grand Piano · CC BY 3.0
            </a>
          </>
        )}
      </p>
    </div>
  );
}
