import { useContext, useEffect, useRef } from 'react';
import { discardWebGLContext, Graphics } from './scene-mode';

export function Silk({ paused }: { paused: boolean }) {
  const { enabled, failed } = useContext(Graphics);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const update = useRef<() => void>(undefined);

  useEffect(() => {
    pausedRef.current = paused;
    update.current?.();
  }, [paused]);

  useEffect(() => {
    const node = canvas.current;
    const host = node?.parentElement;
    if (!node || !host || !enabled) return;
    let disposed = false;
    let context: WebGL2RenderingContext | undefined;
    let reduced: MediaQueryList | undefined;
    let resize: ResizeObserver | undefined;
    let drawing: ReturnType<typeof import('./ribbon').makeSilk> | undefined;
    let frame = 0,
      resizeTimer = 0;
    let last = 0,
      time = 0;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0;
    let loading = false;
    const playing = () =>
      !(disposed || document.hidden || pausedRef.current || reduced?.matches);
    const draw = (now: number) => {
      if (!drawing || !playing()) return;
      const distance = now - last;
      if (!last || distance >= 1000 / 30 - 1) {
        if (last) {
          time += Math.min(0.08, distance / 1000);
          x += (tx - x) * 0.085;
          y += (ty - y) * 0.085;
        }
        last = now;
        try {
          drawing.draw(time, x, y);
        } catch {
          fallback();
          return;
        }
        if (!node.dataset.ready) node.dataset.ready = 'true';
      }
      frame = requestAnimationFrame(draw);
    };
    const queueResize = () => {
      // Keep the GPU buffer stable while the camera zooms.
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!drawing || disposed) return;
        try {
          drawing.resize();
          drawing.draw(time, x, y);
        } catch {
          fallback();
        }
      }, 100);
    };
    const point = (event: PointerEvent) => {
      if (!playing()) return;
      const bounds = host.getBoundingClientRect();
      tx = (2 * (event.clientX - bounds.left)) / bounds.width - 1;
      ty = (2 * (event.clientY - bounds.top)) / bounds.height - 1;
    };
    const reset = () => {
      tx = 0;
      ty = 0;
    };
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      update.current = undefined;
      delete node.dataset.ready;
      cancelAnimationFrame(frame);
      resize?.disconnect();
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', restart);
      reduced?.removeEventListener('change', restart);
      node.removeEventListener('webglcontextlost', fallback);
      host.removeEventListener('pointermove', point);
      host.removeEventListener('pointerleave', reset);
      try {
        drawing?.dispose();
      } catch {
        /* The graphics driver may be unavailable during disposal. */
      } finally {
        discardWebGLContext(context);
      }
    };
    const fallback = () => {
      if (disposed) return;
      cleanup();
      failed();
    };
    const restart = async () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!playing() || loading) return;
      if (!drawing) {
        loading = true;
        try {
          const { makeSilk } = await import('./ribbon');
          if (!playing()) return;
          context =
            node.getContext('webgl2', {
              alpha: true,
              antialias: true,
              powerPreference: 'low-power',
            }) ?? undefined;
          if (!context || context.isContextLost()) {
            fallback();
            return;
          }
          drawing = makeSilk(node, context);
          drawing.resize();
          resize?.observe(node);
        } catch {
          fallback();
          return;
        } finally {
          loading = false;
        }
      }
      frame = requestAnimationFrame(draw);
    };
    try {
      reduced = matchMedia('(prefers-reduced-motion: reduce)');
      resize = new ResizeObserver(queueResize);
      node.addEventListener('webglcontextlost', fallback);
      host.addEventListener('pointermove', point);
      host.addEventListener('pointerleave', reset);
      document.addEventListener('visibilitychange', restart);
      reduced.addEventListener('change', restart);
      update.current = restart;
      void restart();
    } catch {
      fallback();
    }
    return cleanup;
  }, [enabled, failed]);
  return (
    <canvas
      key={String(enabled)}
      className="silk"
      ref={canvas}
      aria-hidden="true"
    />
  );
}
