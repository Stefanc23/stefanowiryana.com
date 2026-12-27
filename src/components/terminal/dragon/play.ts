import {
  duration,
  ease,
  flightYaw,
  jumping,
  place,
  pose,
  unit,
} from './motion';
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
  let focused = false;
  let flight = 1;
  let cursor: { x: number; y: number } | undefined;
  let eyesX = 0,
    eyesY = 0,
    headX = 0,
    headY = 0;
  function track(e: PointerEvent) {
    if (e.pointerType === 'touch' || !stage.desk || stopped()) return;
    cursor = { x: e.clientX, y: e.clientY };
    request();
  }
  function relax() {
    cursor = undefined;
    request();
  }
  function follow(dt: number) {
    const seated =
      stage.desk && flight === 1 && (!awake || focused) && lastPoint;
    const target = seated && cursor;
    const x = target ? Math.tanh((target.x - seated.x - 18) / 300) : 0;
    const y = target ? Math.tanh((target.y - seated.y + 118) / 240) : 0;
    const ease = (a: number, b: number, speed: number) =>
      a + (b - a) * (1 - Math.exp(-speed * dt));
    eyesX = ease(eyesX, x, 24);
    eyesY = ease(eyesY, y, 24);
    headX = ease(headX, x, 8);
    headY = ease(headY, y, 8);
    return Math.abs(x - headX) + Math.abs(y - headY) > 0.002;
  }
  type Point = { x: number; y: number; pose: ReturnType<typeof pose> };
  let lastPoint: Point | undefined;
  let start: Point | undefined;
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
    const perched = focused && stage.desk;
    const p = pose(
      stage,
      perched ? 0 : progress,
      time,
      affection,
      variant,
      attention,
    );
    const bounds = host.getBoundingClientRect();
    if (perched) {
      p.x = host.clientWidth * 0.338;
      p.floor = host.clientHeight * 0.19;
      p.motion.tail = 1;
      p.motion.life = affection;
    }
    if (flight < 1 && start && stage.desk) {
      // Work in screen space while the camera moves. Clear the bezel
      // horizontally on descent and brake before placing the paws.
      const t = ease(0.18, 0.83, flight);
      const horizontal = ease(0.24, focused ? 0.83 : 0.77, flight);
      const air = ease(0, 0.19, flight) * (1 - ease(0.67, 0.87, flight));
      const arc = Math.sin(Math.PI * unit((flight - 0.18) / 0.65));
      const dx = bounds.left + p.x - start.x;
      const settle = Math.sin(Math.PI * unit((flight - 0.87) / 0.13));
      p.x -= dx * (1 - horizontal);
      p.floor += (start.y - bounds.top - p.floor) * (1 - t);
      const room = Math.max(0, bounds.top + p.floor - 3.5 * p.scale);
      p.lift = Math.min(room / p.scale, arc * 1.42) - 0.04 * settle;
      // Pivot on the perch, hold the travel heading until touchdown,
      // then turn back toward the visitor. The bind pose faces right.
      const bank = Math.sign(dx);
      const turn = 1 - ease(0.83, 1, flight);
      p.motion.air = air;
      p.motion.tail += (1 - p.motion.tail) * (1 - ease(0.68, 1, flight));
      p.motion.spread = 0.9 * air;
      p.motion.flutter = air * Math.sin((6 * Math.PI * flight) / 0.87);
      p.motion.active += (1 - p.motion.active) * air;
      p.motion.settle = settle;
      p.motion.nod = (focused ? 1 : -0.85) * arc + air * (t - 0.5) - settle;
      p.motion.tilt = -0.12 * bank * arc;
      p.yaw += (flightYaw(bank) - p.yaw) * turn;
      p.motion.look += (bank * 0.15 - p.motion.look) * turn;
      p.motion.stride *= ease(0.87, 1, flight);
      p.motion.profile += (0.42 - p.motion.profile) * air;
      // A focus reversal can start mid-stride or mid-wingbeat.
      const blend = ease(0, 0.24, flight);
      p.yaw += (start.pose.yaw - p.yaw) * (1 - blend);
      for (const key of [
        'air',
        'tail',
        'active',
        'spread',
        'flutter',
        'look',
        'tilt',
        'nod',
        'profile',
        'returnTrip',
        'stride',
        'phase',
      ] as const) {
        p.motion[key] += (start.pose.motion[key] - p.motion[key]) * (1 - blend);
      }
    }
    layer.dataset.perch =
      flight < 1
        ? 'jump'
        : perched
          ? 'monitor'
          : stage.desk
            ? 'desk'
            : 'device';
    lastPoint = {
      pose: p,
      x: bounds.left + p.x,
      y: bounds.top + p.floor - p.scale * p.lift,
    };

    if (!stopped() && stage.desk) {
      const weight =
        (1 - affection) * ease(0.87, 1, flight) * (1 - p.motion.active);
      p.motion.gazeX = eyesX * weight;
      p.motion.gazeY = eyesY * weight;
      p.motion.look += weight * (headX < 0 ? 0.47 : 0.245) * headX;
      p.motion.nod -= weight * 1.32 * headY;
      p.motion.tilt -= weight * 0.047 * headX;
    }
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
    shadow.style.height = (stage.desk && !perched ? 0.44 : 0.155) + 'em';
    shadow.style.opacity = String(
      flight < 1
        ? ease(0.78, 0.89, flight)
        : 1 - p.motion.air * (stage.desk ? 1 : 0.7) - 0.32 * p.motion.pivot,
    );
    shadow.style.transform =
      'translate3d(' + x + 'px,' + floor + 'px,0) translate(-50%,-45%)';
    motes.style.transform =
      'translate3d(' +
      (center + scale * 0.67 * Math.cos(p.yaw)) +
      'px,' +
      (y - 0.82 * height) +
      'px,0)';
    motes.style.fontSize = scale + 'px';
    const pixels = Math.round(
      Math.min(850, size * Math.min(2, Math.max(1.35, devicePixelRatio))),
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
    if (focused || wait || disposed || awake || stopped() || document.hidden)
      return;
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
    flight = stopped() || !stage.desk ? 1 : unit(flight + dt / 1.38);
    if (!stopped()) {
      time += dt;
      if (awake && !focused && flight === 1) {
        // Slow to a stop for a stroke, then ease back into the current step.
        progress += dt * (jumping(progress) ? 1 : 1 - unit(affection * 1.8));
        if (progress >= duration) {
          progress = time = 0;
          awake = false;
          schedule();
        }
      }
      attention += ((hovering ? 1 : 0) - attention) * (1 - Math.exp(-dt * 9));
    }
    // Manual strokes still finish while ambient motion is paused.
    if (!reduced.matches) {
      if (!holding && !jumping(progress)) pet = Math.max(0, pet - dt);
      const target = holding ? 1 : unit(pet * 1.75);
      affection += (target - affection) * (1 - Math.exp(-dt * 12));
    }
    const watching = follow(dt);
    try {
      paint();
    } catch (error) {
      if (process.env.NODE_ENV === 'development')
        console.warn('Could not render Emberwing', error);
      onFail();
      return;
    }
    if (
      (!reduced.matches && (pet > 0 || affection > 0.005)) ||
      (!stopped() &&
        (watching ||
          flight < 1 ||
          (awake && !focused) ||
          Math.abs(attention - (hovering ? 1 : 0)) > 0.01))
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
    if (paused && !reduced.matches) {
      pet = 0.84;
      request();
      return;
    }
    if (focused && !stopped()) {
      pet = 1.55;
      spark();
      request();
      return;
    }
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
    e.preventDefault();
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
  window.addEventListener('pointermove', track, { passive: true });
  document.addEventListener('pointerleave', relax);
  window.addEventListener('blur', relax);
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
    focus(value: boolean) {
      if (value === focused) return;
      focused = value;
      start = lastPoint;

      flight = start && stage.desk && !stopped() ? 0 : 1;
      // Resume a desk excursion after focus. Otherwise return to the books.
      if (!stage.desk || progress < 3.58 || progress > 16.2) progress = 0;
      else progress = Math.max(4.44, Math.min(progress, 15.32));
      pet = affection = 0;
      awake = value || progress > 0;
      restart();
    },
    pause(value: boolean) {
      paused = value;
      if (paused && !reduced.matches) {
        progress = pet = affection = attention = 0;
        awake = focused;
        for (const star of motes.children)
          star.getAnimations().forEach((a) => a.cancel());
      }
      restart();
    },
    dispose() {
      disposed = true;
      clear();
      observer.disconnect();
      window.removeEventListener('pointermove', track);
      document.removeEventListener('pointerleave', relax);
      window.removeEventListener('blur', relax);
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
