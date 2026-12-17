import { LISTEN_RATE } from '../listen/plan';
import { time, type useListeningSet } from '../listen/useListeningSet';
import type { Messages } from '../i18n/messages';

export function ListenControls({
  set,
  t,
  minutes,
  loop,
  setLoop,
  previous = t.listenPrevious,
  next = t.listenNext,
}: {
  set: Omit<ReturnType<typeof useListeningSet>, 'build'>;
  t: Messages;
  minutes: number;
  loop: boolean;
  setLoop: (value: boolean) => void;
  previous?: string;
  next?: string;
}) {
  const { result, busy, playback, audio, player, stop, play, mediaError } = set;
  return (
    <>
      <div className="section-title">
        <h2 id="listen-player-heading" tabIndex={-1}>
          {t.listenPlayer}
        </h2>
        <span>
          {time(playback.seconds)} /{' '}
          {time(result ? result.plan.frames / LISTEN_RATE : minutes * 60)}
        </span>
      </div>
      <div className="controls">
        <button
          className="primary"
          disabled={!result || playback.status === 'playing'}
          onClick={() => void play()}
        >
          {t.play}
        </button>
        <button
          disabled={playback.status !== 'playing'}
          onClick={() => player.current?.pause()}
        >
          {t.pause}
        </button>
        <button disabled={!result && !busy} onClick={stop}>
          ■ {t.stop}
        </button>
        <button disabled={!result} onClick={() => player.current?.step(-1)}>
          {previous}
        </button>
        <button disabled={!result} onClick={() => player.current?.step(1)}>
          {next}
        </button>
      </div>
      <audio
        ref={audio}
        controls
        preload="metadata"
        onError={mediaError}
        aria-label={t.listenPlayer}
        hidden={!result}
      />
      <label className="toggle">
        <input
          type="checkbox"
          checked={loop}
          onChange={(e) => {
            setLoop(e.target.checked);
          }}
        />
        {t.listenRepeat}
      </label>
      <p role="status" className="muted">
        {busy
          ? t.listenPreparing
          : playback.status === 'playing'
            ? t.playing
            : playback.status === 'paused'
              ? t.paused
              : playback.status === 'ended'
                ? t.listenEnded
                : result
                  ? t.listenReady
                  : t.listenNotReady}
      </p>
    </>
  );
}
