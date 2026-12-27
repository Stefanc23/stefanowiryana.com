import { useEffect, useRef, useState } from 'react';
import type { ScreenContent } from '@/lib/content';
import { panels, type Panel } from '@/lib/routes';
import { ReadingPanel } from './ReadingPanel';

type Gesture = { x: number; y: number; horizontal: boolean };

export function SectionPager({
  content,
  panel,
  paused,
}: {
  content: ScreenContent;
  panel: Panel;
  paused: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const settling = useRef(false);
  const [step, setStep] = useState(0);
  const index = panels.indexOf(panel);
  const adjacent = panels[index + step];

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    function move(event: TouchEvent) {
      const start = gesture.current;
      const el = track.current;
      if (!start || !el || event.touches.length !== 1) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!start.horizontal) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.25) {
          gesture.current = null;
          return;
        }
        start.horizontal = true;
      }
      // Claim only horizontal movement. Otherwise a browser fling can consume
      // the next tap even though the section has already changed.
      if (event.cancelable) event.preventDefault();
      const direction = dx < 0 ? 1 : -1;
      const available = !!panels[index + direction];
      setStep(available ? direction : 0);
      const distance = available
        ? Math.min(el.clientWidth, Math.abs(dx))
        : Math.min(26, Math.abs(dx) * 0.16);
      el.style.transform = 'translateX(' + -direction * distance + 'px)';
    }
    element.addEventListener('touchmove', move, { passive: false });
    return () => element.removeEventListener('touchmove', move);
  }, [index]);

  function finish(x?: number) {
    const start = gesture.current;
    gesture.current = null;
    const el = track.current;
    if (!el || !start?.horizontal) return;
    const width = el.clientWidth;
    const direction = x !== undefined && x < start.x ? 1 : -1;
    const commit =
      x !== undefined &&
      !!panels[index + direction] &&
      Math.abs(start.x - x) >= Math.min(64, width * 0.14);
    if (commit) setStep(direction);
    const end = commit ? -direction * width : 0;
    settling.current = true;
    const animation = el.animate(
      [
        { transform: getComputedStyle(el).transform },
        { transform: 'translateX(' + end + 'px)' },
      ],
      {
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 210,
        easing: 'cubic-bezier(.2,.75,.3,1)',
        fill: 'forwards',
      },
    );
    animation.onfinish = () => {
      if (!el.isConnected) return;
      if (commit) {
        el.closest('.screen')
          ?.querySelectorAll<HTMLAnchorElement>('.tabs a')
          [index + direction]?.click();
      } else {
        el.style.transform = '';
        animation.cancel();
        setStep(0);
      }
      settling.current = false;
    };
  }

  return (
    <div
      className="section-pager"
      onTouchStart={(event) => {
        if (event.touches.length !== 1) {
          finish();
          return;
        }
        if (
          settling.current ||
          getComputedStyle(event.currentTarget)
            .getPropertyValue('--device')
            .trim() === 'desktop'
        )
          return;
        const touch = event.touches[0];
        gesture.current = {
          x: touch.clientX,
          y: touch.clientY,
          horizontal: false,
        };
      }}
      onTouchCancel={() => finish()}
      onTouchEnd={(event) => finish(event.changedTouches[0]?.clientX)}
    >
      <div ref={track} className="section-track">
        <ReadingPanel content={content} panel={panel} paused={paused} />
        {step !== 0 && adjacent && (
          <div
            className="section-neighbor"
            inert
            style={{ left: step * 100 + '%' }}
          >
            <ReadingPanel content={content} panel={adjacent} paused={paused} />
          </div>
        )}
      </div>
    </div>
  );
}
