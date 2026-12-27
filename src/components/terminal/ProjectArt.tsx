import { Rotate3D, MousePointerClick } from 'lucide-react';
import { useContext, useEffect, useId, useRef, useState } from 'react';
import { discardWebGLContext, Graphics } from './scene-mode';
import type { Visual } from './objects';

type Viewer = ReturnType<typeof import('./object-viewer').createViewer>;

const actions: Partial<Record<Visual, [string, string]>> = {
  terminal: ['Show study', 'Show wallpaper'],
  'zero-trust': ['Scan print', 'Reset scan'],
  rack: ['Extend tray', 'Retract tray'],
  automation: ['Run workflow', 'Rewind gears'],
  bricks: ['Build heart', 'Pack bricks'],
};

export function ProjectArt({
  visual,
  paused,
}: {
  visual: Visual;
  paused: boolean;
}) {
  const { enabled, failed } = useContext(Graphics);
  const still = '/art/models/' + visual + '.webp';
  return (
    <figure className="case-art">
      {enabled ? (
        <InteractiveArt
          key={visual}
          visual={visual}
          still={still}
          paused={paused}
          failed={failed}
        />
      ) : (
        // The text alongside the illustration already identifies and describes the project.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={still} alt="" width={360} height={360} />
      )}
    </figure>
  );
}

function InteractiveArt({
  visual,
  still,
  paused,
  failed,
}: {
  visual: Visual;
  still: string;
  paused: boolean;
  failed: () => void;
}) {
  const hint = useId();
  const [active, setActive] = useState(false);
  const action = actions[visual]?.[active ? 1 : 0];
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<Viewer>(undefined);
  const pause = useRef(paused);
  function activate(keyboard: boolean) {
    const value = control.current?.tap(keyboard);
    if (value !== undefined) setActive(value);
  }
  useEffect(() => {
    pause.current = paused;
    control.current?.pause(paused);
  }, [paused]);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let disposed = false;
    let context: WebGL2RenderingContext | undefined;
    function cleanup() {
      if (disposed) return;
      disposed = true;
      target?.removeEventListener('webglcontextlost', fallback);
      try {
        control.current?.dispose();
      } catch {
        /* The graphics driver may be unavailable during disposal. */
      } finally {
        control.current = undefined;
        discardWebGLContext(context);
      }
    }
    function fallback() {
      if (disposed) return;
      cleanup();
      failed();
    }
    target.addEventListener('webglcontextlost', fallback);
    void import('./object-viewer')
      .then(({ createViewer }) => {
        if (disposed) return;
        context =
          target.getContext('webgl2', {
            alpha: true,
            antialias: true,
            powerPreference: 'low-power',
          }) ?? undefined;
        if (!context || context.isContextLost()) {
          fallback();
          return;
        }
        const viewer = createViewer(
          target,
          context,
          visual,
          () => {
            if (!disposed) setReady(true);
          },
          fallback,
        );
        control.current = viewer;
        viewer.pause(pause.current);
      })
      .catch(fallback);
    return cleanup;
  }, [visual, failed]);
  return (
    <>
      <button
        type="button"
        className="model"
        disabled={!ready}
        data-model={visual}
        aria-label="Rotate 3D illustration"
        title={
          action
            ? action + ' · Drag or use arrow keys to rotate'
            : 'Drag, click or use the arrow keys to rotate'
        }
        aria-describedby={ready ? hint : undefined}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          control.current?.start(e.pointerId, e.clientX, e.clientY);
        }}
        onPointerMove={(e) =>
          control.current?.move(e.pointerId, e.clientX, e.clientY)
        }
        onLostPointerCapture={() => control.current?.stop()}
        onClick={(e) => activate(e.detail === 0)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            control.current?.step(
              e.key === 'ArrowRight' ? Math.PI / 8 : -Math.PI / 8,
            );
          }
          if (e.key === 'Home') {
            e.preventDefault();
            control.current?.reset();
            setActive(false);
          }
        }}
      >
        <canvas
          aria-hidden
          ref={canvas}
          width={360}
          height={360}
          style={
            ready
              ? undefined
              : { background: 'url(' + still + ') center/contain no-repeat' }
          }
        />
      </button>
      {ready && (
        <figcaption id={hint}>
          {action && (
            <button
              type="button"
              className="model-action"
              onClick={() => activate(true)}
            >
              <MousePointerClick aria-hidden />
              {action}
            </button>
          )}
          <span>
            <Rotate3D aria-hidden /> Drag to rotate
          </span>
        </figcaption>
      )}
    </>
  );
}
