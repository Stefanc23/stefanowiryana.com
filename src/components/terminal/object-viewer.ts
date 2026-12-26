import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Group,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createModel, type Visual } from './objects';

export function createViewer(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  visual: Visual,
  onReady: () => void,
  onFailure: () => void,
) {
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.debug.onShaderError = () => {
    throw new Error('Unable to compile the project illustration shader');
  };
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  const pivot = new Group();
  let dirty = true;
  let rendered = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reflections: WebGLRenderTarget | undefined;
  let size: ResizeObserver | undefined;
  let viewport: IntersectionObserver | undefined;
  let pose: ReturnType<typeof createModel>['pose'];
  let frame = 0;
  let last = 0;
  let time = 0;
  let disposed = false;
  let visible = true;
  let paused = false;
  let yaw = 0,
    tilt = 0,
    destination = 0;
  let drag: { id: number; x: number; y: number; initial: number } | null = null;
  let dragged = false;

  function draw(now: number) {
    frame = 0;
    if (disposed || document.hidden || !visible) return;
    const moving = !paused && !motion.matches;
    const turning = Math.abs(destination - yaw) > 0.0002;
    if (!dirty && !moving && !turning) return;
    if (
      dirty ||
      !last ||
      now - last >= 1000 / (turning || drag ? 60 : 23) - 1
    ) {
      const dt = last ? Math.min(0.12, (now - last) / 1000) : 0.02;
      if (moving) time += dt;
      if (!drag) {
        yaw = moving
          ? destination + (yaw - destination) * Math.exp(-dt * 12)
          : destination;
        tilt = moving ? tilt * Math.exp(-dt * 5) : 0;
      }
      pivot.rotation.set(
        pose[0] + tilt,
        pose[1] + yaw + 0.13 * Math.sin(time * 0.78),
        0,
      );
      pivot.position.y = 0.045 * Math.sin(time * 1.18);
      try {
        if (context.isContextLost()) {
          onFailure();
          return;
        }
        renderer.render(scene, camera);
      } catch {
        onFailure();
        return;
      }
      if (!rendered) {
        onReady();
        rendered = true;
      }
      last = now;
      dirty = false;
    }
    if (moving || turning) wake();
  }

  function wake() {
    if (!disposed && !frame && !document.hidden && visible)
      frame = requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    wake();
  }
  function resize() {
    const size = Math.max(
      1,
      Math.min(
        800,
        Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio, 2)),
      ),
    );
    if (canvas.width !== size) renderer.setSize(size, size, false);
    refresh();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', refresh);
    motion.removeEventListener('change', refresh);
    size?.disconnect();
    viewport?.disconnect();
    try {
      pivot.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        node.material.map?.dispose();
        node.material.dispose();
      });
      reflections?.dispose();
    } finally {
      renderer.dispose();
    }
  }

  try {
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    const studio = new RoomEnvironment();
    const baker = new PMREMGenerator(renderer);
    try {
      reflections = baker.fromScene(studio, 0.02);
    } finally {
      studio.dispose();
      baker.dispose();
    }
    scene.environment = reflections.texture;
    scene.environmentIntensity = 0.87;
    const key = new DirectionalLight(0xffefda, 2.3);
    const rim = new DirectionalLight(0xff8846, 4.5);
    const fill = new DirectionalLight(0xc1dbff, 1.8);
    key.position.set(-3, 7, 4);
    rim.position.set(4, 2, -3);
    fill.position.set(-4, 1, -1);
    scene.add(key, rim, fill);
    camera.position.z = 7;
    const model = createModel(visual, refresh);
    pose = model.pose;
    const scale = {
      terminal: 1.05,
      chip: 1,
      server: 0.98,
      network: 1.08,
      shield: 1.05,
      key: 1.14,
    }[visual];
    model.object.scale.setScalar(scale);
    pivot.add(model.object);
    scene.add(pivot);
    size = new ResizeObserver(() => {
      if (disposed) return;
      try {
        resize();
      } catch {
        onFailure();
      }
    });
    size.observe(canvas);
    viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    viewport.observe(canvas);
    document.addEventListener('visibilitychange', refresh);
    motion.addEventListener('change', refresh);
    resize();
  } catch (error) {
    dispose();
    throw error;
  }

  function step(value: number) {
    destination += value;
    refresh();
  }
  return {
    pause(value: boolean) {
      paused = value;
      refresh();
    },
    step,
    reset() {
      destination = 0;
      refresh();
    },
    start(pointerId: number, x: number, y: number) {
      dragged = false;
      destination = yaw;
      drag = { id: pointerId, x, y, initial: yaw };
    },
    move(pointerId: number, x: number, y: number) {
      if (drag?.id !== pointerId) return;
      if (Math.abs(x - drag.x) > 3) dragged = true;
      yaw = destination =
        drag.initial + ((x - drag.x) * 5.6) / canvas.clientWidth;
      tilt = Math.max(-0.52, Math.min(0.52, (y - drag.y) * 0.008));
      refresh();
    },
    stop() {
      drag = null;
      refresh();
    },
    tap(keyboard: boolean) {
      if (keyboard || !dragged) step(Math.PI / 4);
      dragged = false;
    },
    dispose,
  };
}
