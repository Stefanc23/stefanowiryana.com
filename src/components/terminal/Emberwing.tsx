import { useContext, useEffect, useRef } from 'react';
import { Graphics } from './scene-mode';

type Player = Awaited<ReturnType<typeof import('./dragon/play').play>>;

export function Emberwing({
  paused,
  focused,
}: {
  paused: boolean;
  focused: boolean;
}) {
  const { enabled, failed } = useContext(Graphics);
  const layer = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<Player>(undefined);
  const focus = useRef(focused);
  useEffect(() => {
    focus.current = focused;
    state.current?.focus(focused);
  }, [focused]);
  const freeze = useRef(paused);
  useEffect(() => {
    freeze.current = paused;
    state.current?.pause(paused);
  }, [paused]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    void import('./dragon/play')
      .then(async ({ play }) => {
        if (
          signal.aborted ||
          !layer.current ||
          !canvas.current ||
          !button.current
        )
          return;
        const player = await play(
          layer.current,
          canvas.current,
          button.current,
          freeze.current,
          failed,
          signal,
        );
        if (signal.aborted) {
          player?.dispose();
          return;
        }
        state.current = player;
        player?.pause(freeze.current);
        player?.focus(focus.current);
      })
      .catch((error) => {
        if (process.env.NODE_ENV === 'development')
          console.warn('Emberwing could not start', error);
        if (!signal.aborted) failed();
      });
    return () => {
      controller.abort();
      state.current?.dispose();
      state.current = undefined;
    };
  }, [enabled, failed]);
  return (
    <div ref={layer} className="companion">
      <div className="dragon-shadow" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <canvas ref={canvas} aria-hidden />
      <div className="embers" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <button
        ref={button}
        className="pet"
        aria-label="Wake Emberwing"
        type="button"
      />
    </div>
  );
}
