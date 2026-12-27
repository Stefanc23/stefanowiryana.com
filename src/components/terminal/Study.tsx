import { useContext, useEffect, useRef, useState } from 'react';
import { Graphics } from './scene-mode';

function Engraving() {
  const [year, setYear] = useState('');
  useEffect(() => {
    const calendar = new Intl.DateTimeFormat('en', {
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });
    const refresh = () => setYear(calendar.format());
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    year && (
      <svg
        className="engraving"
        viewBox="0 0 1586 992"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="engraved-walnut" x2="0%" y2="100%">
            <stop stopColor="#100502" />
            <stop offset="0.55" stopColor="#2b0e06" />
            <stop offset="0.9" stopColor="#6e3116" />
            <stop offset="1" stopColor="#a65b30" />
          </linearGradient>
        </defs>
        <text x="793" y="891" textAnchor="middle">
          © {year} | Built with ♥ by Stefano assisted by 6.3 Astra
        </text>
      </svg>
    )
  );
}

export function Study({ paused }: { paused: boolean }) {
  const { enabled, failed } = useContext(Graphics);
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);

  useEffect(() => {
    const target = canvas.current;
    if (!target || !enabled) return;
    let motion: MediaQueryList | undefined;
    let bounds: ResizeObserver | undefined;
    let frame = 0;
    let disposed = false;
    let paint: ((seconds: number) => void) | undefined;
    let last = 0;
    let device = '';
    let revision = 0;
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      bounds?.disconnect();
      motion?.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      target.removeEventListener('contextlost', fallback);
      cancelAnimationFrame(frame);
    };
    const fallback = () => {
      if (disposed) return;
      cleanup();
      failed();
    };
    const draw = (now: number) => {
      if (disposed) return;
      if (!last) last = now;
      const dt = now - last;
      if (dt >= 1000 / 26 && paint) {
        elapsed.current += Math.min(0.16, dt / 1000);
        last = now;
        try {
          paint(elapsed.current);
        } catch {
          fallback();
          return;
        }
      }
      frame = requestAnimationFrame(draw);
    };
    const refresh = async () => {
      const currentRevision = ++revision;
      cancelAnimationFrame(frame);
      if (disposed || document.hidden || motion?.matches) return;
      try {
        const current = getComputedStyle(target)
          .getPropertyValue('--device')
          .trim();
        if (current !== device || !paint) {
          const { createSky } = await import('./sky');
          if (
            disposed ||
            document.hidden ||
            motion?.matches ||
            currentRevision !== revision
          )
            return;
          const pen = target.getContext('2d');
          if (!pen) {
            fallback();
            return;
          }
          paint = createSky(pen, current);
          device = current;
          paint(elapsed.current);
        }
        last = 0;
        if (!paused) frame = requestAnimationFrame(draw);
      } catch {
        if (currentRevision === revision) fallback();
      }
    };
    try {
      motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      target.addEventListener('contextlost', fallback);
      bounds = new ResizeObserver(refresh);
      bounds.observe(target);
      motion.addEventListener('change', refresh);
      document.addEventListener('visibilitychange', refresh);
    } catch {
      fallback();
    }
    return cleanup;
  }, [enabled, failed, paused]);

  return (
    <div className="environment" aria-hidden="true">
      <Engraving />
      <canvas ref={canvas} width={1586} height={992} />
    </div>
  );
}
