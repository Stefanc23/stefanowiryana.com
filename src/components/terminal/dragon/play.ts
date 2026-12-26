import { duration, jumping, place, pose, unit } from './motion';
import { makeDragon } from './sculpt';

export async function play(
  layer: HTMLDivElement,
  canvas: HTMLCanvasElement,
  button: HTMLButtonElement,
  paused: boolean,
  onFail: () => void,
  signal: AbortSignal,
) {
  const host = layer.parentElement!;
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('Unable to create the scene context');
  const dragon = await makeDragon(canvas, gl);
  if (signal.aborted) {
    dragon.dispose();
    return;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let stage = place(host);
  let frame = 0,
    wait = 0,
    last = 0;
  let time = 0,
    progress = 0,
    affection = 0;
  let holding = false,
    hovering = false,
    awake = false;
  let attention = 0,
    pet = 0;
  let variant = Math.random();
  let disposed = false;
  const stopped = () => paused || reduced.matches;
  const shadow = layer.querySelector<HTMLElement>('.dragon-shadow')!;
  const contacts = shadow.querySelectorAll('i');
  const motes = layer.querySelector<HTMLElement>('.embers')!;
  const label = () => {
    const title = awake ? 'Pet Emberwing' : 'Wake Emberwing';
    if (button.title !== title) {
      button.setAttribute('aria-label', title);
      button.title = title;
    }
    const state = affection > 0.08 ? 'petted' : awake ? 'awake' : 'resting';
    if (layer.dataset.state !== state) layer.dataset.state = state;
  };
  function paint() {
    const p = pose(stage, progress, time, affection, variant, attention);
    const { scale, x, floor, lift } = p;
    const y = floor - scale * lift;
    const size = Math.round(7.3 * scale * 100) / 100;
    canvas.style.width = canvas.style.height = size + 'px';
    canvas.style.transform =
      'translate3d(' + (x - 3.65 * scale) + 'px,' + (y - 4.3 * scale) + 'px,0)';
    const reach = p.motion.active;
    const height = Math.max(44, scale * (3.4 - 0.145 * reach));
    const width = Math.max(52, scale * (3.8 + 0.42 * reach));
    const center = x + scale * (0.14 + 0.49 * Math.sin(p.yaw));
    button.style.width = width + 'px';
    button.style.height = height + 'px';
    button.style.transform =
      'translate3d(' + (center - width / 2) + 'px,' + (y - height) + 'px,0)';
    shadow.style.fontSize = scale + 'px';
    shadow.style.height = (stage.desk ? 0.44 : 0.155) + 'em';
    shadow.style.opacity = String(1 - p.motion.air * (stage.desk ? 1 : 0.7));
    shadow.style.transform =
      'translate3d(' + x + 'px,' + floor + 'px,0) translate(-50%,-45%)';
    motes.style.transform =
      'translate3d(' +
      (center + scale * 0.67 * Math.cos(p.yaw)) +
      'px,' +
      (y - 0.82 * height) +
      'px,0)';
    motes.style.fontSize = scale + 'px';
    // Keep the buffer size fixed through the perspective change of a hop.
    const pixels = Math.round(
      Math.min(
        850,
        7.3 * stage.scale * Math.min(2, Math.max(1.35, devicePixelRatio)),
      ),
    );
    const along = stage.desk
      ? unit((x - stage.home) / (stage.limit - stage.home))
      : 0;
    const points = dragon.render(p.motion, p.yaw, along, pixels);
    points.forEach(({ point }, i) => {
      const tail = i > 3;
      const y = tail && stage.desk ? Math.max(0, -point.y) : 0;
      const strength = tail
        ? unit(1 - point.y * 2.5)
        : unit(1 - (point.y - 0.12) * 4);
      contacts[i].style.opacity = String(strength * (1 - p.motion.air));
      contacts[i].style.transform =
        'translate(' + point.x + 'em,' + y + 'em) translate(-50%,-50%)';
    });
    label();
  }
  function request() {
    if (disposed || frame || document.hidden) return;
    frame = requestAnimationFrame(draw);
  }
  function schedule() {
    if (wait || disposed || awake || stopped() || document.hidden) return;
    wait = window.setTimeout(
      () => {
        wait = 0;
        if (!disposed && !document.hidden && !stopped()) wake();
      },
      (15 + Math.random() * 23) * 1000,
    );
  }
  function clear() {
    window.clearTimeout(wait);
    wait = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }
  function draw(now: number) {
    frame = 0;
    if (disposed || document.hidden) return;
    const delta = last ? (now - last) / 1000 : 0;
    if (last && delta < 0.031) {
      request();
      return;
    }
    last = now;
    const dt = Math.min(0.18, delta);
    if (!stopped()) {
      time += dt;
      if (awake) {
        // Slow to a stop for a stroke, then ease back into the current step.
        progress += dt * (jumping(progress) ? 1 : 1 - unit(affection * 1.8));
        if (progress >= duration) {
          progress = time = 0;
          awake = false;
          schedule();
        }
      }
      if (!holding && !jumping(progress)) pet = Math.max(0, pet - dt);
      const target = holding ? 1 : unit(pet * 1.75);
      affection += (target - affection) * (1 - Math.exp(-dt * 12));
      attention += ((hovering ? 1 : 0) - attention) * (1 - Math.exp(-dt * 9));
    }
    try {
      paint();
    } catch (error) {
      if (process.env.NODE_ENV === 'development')
        console.warn('Could not render Emberwing', error);
      onFail();
      return;
    }
    if (
      !stopped() &&
      (awake ||
        affection > 0.005 ||
        Math.abs(attention - (hovering ? 1 : 0)) > 0.01)
    )
      request();
    else last = 0;
  }
  function wake() {
    clear();
    time = 0;
    progress = 0.016;
    awake = true;
    variant = Math.random();
    request();
  }
  function spark() {
    if (stopped()) return;
    for (const star of motes.children) {
      star.getAnimations().forEach((a) => a.cancel());
      star.animate(
        [
          { opacity: 0, transform: 'translate(0,0) scale(.25)' },
          { opacity: 1, offset: 0.23 },
          {
            opacity: 0,
            transform:
              'translate(' +
              (Math.random() * 1.28 - 0.64) +
              'em, -' +
              (0.37 + Math.random() * 0.956) +
              'em) scale(.27)',
          },
        ],
        {
          duration: 591 + Math.random() * 450,
          delay: Math.random() * 130,
          easing: 'ease-out',
        },
      );
    }
  }
  function touch() {
    if (stopped()) {
      if (awake && affection > 0.9) {
        progress = affection = pet = 0;
        awake = false;
      } else {
        affection = awake ? 1 : 0;
        awake = true;
        progress = 1.19;
      }
    } else if (!awake) wake();
    else {
      pet = 1.55;
      spark();
    }
    request();
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    holding = awake;
    touch();
  }
  function move(e: PointerEvent) {
    if (
      button.hasPointerCapture(e.pointerId) &&
      awake &&
      e.buttons &&
      !stopped()
    ) {
      holding = true;
      pet = 1.39;
    }
  }
  function release() {
    holding = false;
    request();
  }
  function enter() {
    hovering = true;
    request();
  }
  function leave() {
    hovering = false;
    request();
  }
  function click(event: MouseEvent) {
    if (event.detail === 0) touch();
  }
  function resize() {
    stage = place(host);
    request();
  }
  function restart() {
    clear();
    holding = false;
    request();
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const toggle = host.parentElement?.querySelector('.view-preference');
  if (toggle) observer.observe(toggle);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', restart);
  reduced.addEventListener('change', restart);
  canvas.addEventListener('webglcontextlost', onFail);
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointermove', move);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('pointerenter', enter);
  button.addEventListener('pointerleave', leave);
  button.addEventListener('click', click);
  restart();

  return {
    pause(value: boolean) {
      paused = value;
      restart();
    },
    dispose() {
      disposed = true;
      clear();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', restart);
      reduced.removeEventListener('change', restart);
      canvas.removeEventListener('webglcontextlost', onFail);
      button.removeEventListener('pointerdown', down);
      button.removeEventListener('pointermove', move);
      button.removeEventListener('pointerup', release);
      button.removeEventListener('pointercancel', release);
      button.removeEventListener('lostpointercapture', release);
      button.removeEventListener('pointerenter', enter);
      button.removeEventListener('pointerleave', leave);
      button.removeEventListener('click', click);
      dragon.dispose();
    },
  };
}
