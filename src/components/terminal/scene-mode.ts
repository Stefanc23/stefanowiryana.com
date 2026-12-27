import { createContext, useCallback, useEffect, useState } from 'react';

const key = 'portfolio.view';
type Mode = 'preview' | 'checking' | 'scene' | 'simple' | 'unsupported';

export function discardWebGLContext(
  context: WebGL2RenderingContext | undefined,
) {
  try {
    if (context && !context.isContextLost())
      context.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    /* The browser can already have revoked access to the context. */
  }
}

function capable() {
  let context: WebGL2RenderingContext | null = null;
  try {
    context = document
      .createElement('canvas')
      .getContext('webgl2', { powerPreference: 'low-power' });
    return Boolean(
      context &&
      !context.isContextLost() &&
      context.getParameter(context.MAX_TEXTURE_SIZE) >= 2048,
    );
  } catch {
    return false;
  } finally {
    discardWebGLContext(context ?? undefined);
  }
}

function setPreference(simple: boolean) {
  try {
    if (simple) localStorage.setItem(key, 'simple');
    else localStorage.removeItem(key);
  } catch {
    /* The choice still works when browser storage is disabled. */
  }
}

export const Graphics = createContext({ enabled: false, failed: () => {} });

export function useSceneMode() {
  const [mode, setMode] = useState<Mode>('checking');
  const [message, setMessage] = useState(false);
  const failed = useCallback(
    () => setMode((current) => (current === 'scene' ? 'unsupported' : current)),
    [],
  );
  useEffect(() => {
    const check = window.requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(key) === 'simple') {
          setMode((current) => (current === 'checking' ? 'simple' : current));
          return;
        }
      } catch {
        /* Use feature detection instead. */
      }
      // Screenshot services can render the server artwork without a GPU.
      const preview =
        /HeadlessChrome|Vercel(?:bot|[- /]?(?:screenshot|preview))|Googlebot|bingbot|PageSpeed Insights|Chrome-Lighthouse|screenshotbot/i.test(
          navigator.userAgent,
        );
      const detected = capable()
        ? 'scene'
        : preview
          ? 'preview'
          : 'unsupported';
      setMode((current) => (current === 'checking' ? detected : current));
    });
    return () => window.cancelAnimationFrame(check);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(false), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const simple = mode === 'simple' || mode === 'unsupported';
  function toggle() {
    setMessage(false);
    if (simple && !capable()) {
      setMessage(true);
      return;
    }
    setPreference(!simple);
    setMode(simple ? 'scene' : 'simple');
  }
  return { mode, simple, toggle, message, failed };
}
