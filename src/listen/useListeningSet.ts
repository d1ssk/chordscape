import { useEffect, useRef, useState } from 'react';
import type { TimedPlan } from './plan';
import { ListenPlayer, type ListenPlayback } from './player';

export const time = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`;

type Output<P> = { blob: Blob; plan: P };
type Render<P> = (
  signal: AbortSignal,
  progress: (value: number) => void,
) => Promise<Output<P>>;

// Both listening screens own a single native player and at most one render.
// Changing conditions invalidates the whole file, including pending playback.
export function useListeningSet<P extends TimedPlan>(loop: boolean) {
  const [result, setResult] = useState<Output<P> | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(false);
  const [playback, setPlayback] = useState<ListenPlayback>({
    status: 'empty',
    seconds: 0,
  });
  const audio = useRef<HTMLAudioElement>(null);
  const player = useRef<ListenPlayer | null>(null);
  const job = useRef<AbortController | null>(null);
  const looping = useRef(loop);
  useEffect(() => {
    const instance = new ListenPlayer(audio.current!, setPlayback);
    player.current = instance;
    return () => {
      job.current?.abort();
      job.current = null;
      instance.dispose();
      player.current = null;
    };
  }, []);
  useEffect(() => {
    looping.current = loop;
    player.current?.setLoop(loop);
  }, [loop]);
  function discard() {
    job.current?.abort();
    job.current = null;
    setBusy(false);
    setProgress(0);
    player.current?.clear();
    setResult(null);
    setError(false);
  }
  async function build(title: string, render: Render<P>) {
    discard();
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    try {
      const output = await render(controller.signal, (value) => {
        if (job.current === controller) setProgress(value);
      });
      if (job.current !== controller) return;
      player.current!.load(output.blob, output.plan, title);
      player.current!.setLoop(looping.current);
      setResult(output);
      requestAnimationFrame(() => {
        if (!controller.signal.aborted && player.current)
          document.getElementById('listen-player-heading')?.focus();
      });
    } catch {
      if (job.current === controller) setError(true);
    } finally {
      if (job.current === controller) {
        job.current = null;
        setBusy(false);
      }
    }
  }
  function stop() {
    if (job.current) discard();
    else player.current?.stop();
  }
  async function play() {
    setError(false);
    try {
      await player.current?.play();
    } catch (cause) {
      if (
        player.current &&
        !(cause instanceof DOMException && cause.name === 'AbortError')
      )
        setError(true);
    }
  }
  function download(filename: string) {
    if (!result) return;
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function mediaError() {
    if (audio.current?.hasAttribute('src')) setError(true);
  }
  return {
    result,
    busy,
    progress,
    error,
    playback,
    audio,
    player,
    discard,
    build,
    stop,
    play,
    download,
    mediaError,
  };
}
