export const unit = (v: number) => Math.max(0, Math.min(1, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const { sin, PI } = Math;

export function place(host: HTMLElement) {
  const css = getComputedStyle(host);
  const value = (s: string) => Number(css.getPropertyValue(s));
  const w = host.clientWidth,
    h = host.clientHeight;
  if (css.getPropertyValue('--device').trim() === 'desktop') {
    const k = w / 1586;
    return {
      desk: true,
      home: 212 * k,
      floor: 658 * k,
      landing: 244 * k,
      ground: 859 * k,
      limit: 1034 * k,
      scale: 70 * k,
    };
  }
  const width = w * value('--w'),
    left = w * value('--x');
  const ledge = h * value('--y') - Math.min(6, w * 0.0068);
  const bounds = host.getBoundingClientRect();
  const top = bounds.top + ledge;
  const scale = Math.max(10, Math.min((top - 9) / 4.06, width / 7.9, 56));
  const button = host.parentElement
    ?.querySelector('.view-preference')
    ?.getBoundingClientRect();
  const clearance = button ? (top - button.bottom - 3) / scale : Infinity;
  const room = clearance < 1.95 ? 2.45 : clearance < 3.6 ? 1.78 : 0;
  const stop =
    button && room ? button.left - bounds.left - room * scale : Infinity;
  const landing = left + 0.317 * width;
  const limit = Math.max(landing, Math.min(stop, left + 0.769 * width));
  return {
    desk: false,
    home: left + 0.245 * width,
    floor: ledge,
    landing,
    ground: ledge,
    limit,
    scale,
  };
}

const ease = (a: number, b: number, t: number) => {
  const p = unit((t - a) / (b - a));
  return p * p * (3 - 2 * p);
};
const arch = (a: number, b: number, t: number) =>
  sin(PI * unit((t - a) / (b - a)));
const windowed = (a: number, b: number, t: number, d = 0.24) =>
  ease(a, a + d, t) * (1 - ease(b - d, b, t));
export const duration = 20;
export const jumping = (t: number) =>
  (t > 3 && t < 4.16) || (t > 15.6 && t < 16.83);

// The hop crosses the front of the books, clear of the display. The phone
// uses a much smaller hop and a path along the physical top of the device.
export function pose(
  stage: ReturnType<typeof place>,
  t: number,
  seconds: number,
  fond: number,
  variant: number,
  attention: number,
) {
  const { desk, scale, home, floor, ground, landing } = stage;
  const limit = mix(landing, stage.limit, 0.74 + variant * 0.26);
  const change = ease(3, 4.16, t) - ease(15.6, 16.83, t);
  const out = ease(4.44, 8.66, t),
    back = ease(11.54, 15.32, t);
  const air = arch(3, 4.16, t) + arch(15.6, 16.83, t);
  const life = windowed(0, duration, t, 0.88);
  const active = windowed(2.02, 18.98, t, 1);
  const walk = windowed(4.4, 8.66, t, 0.65) + windowed(11.54, 15.35, t, 0.68);
  const distance = (limit - landing) * (out + back);
  const tease = arch(9.36, 10.68, t);
  const stride =
    walk * (1 - 0.88 * fond) * unit((limit - landing) / (scale * 2.8));
  const excitement = arch(0.1, 1.4, t) + 0.62 * tease;
  const settle =
    arch(4.16, 4.56, t) + arch(16.83, 17.28, t) + 0.5 * arch(2.61, 3, t);
  const phase = seconds % 4.63;
  const blink = arch(0.32, 0.51, phase) + arch(3.93, 4.11, phase);
  const turn =
    windowed(4.01, 9.27, t, 0.74) * 0.254 -
    windowed(10.63, 16.04, t, 0.96) * 0.673;
  const yaw = turn * (1 - 0.41 * fond) - 0.193 * tease;
  const motion = {
    time: seconds,
    life,
    desk,
    active,
    settle,
    phase: distance / (scale * 1.28),
    stride,
    air,
    spread: air * (desk ? 0.72 : 1) + excitement * 0.438 + 0.124 * fond,
    flutter: sin((t - 3) * PI * 3.58) * air,
    tail: desk ? windowed(1.47, 18.97, t, 1.46) : 1,
    returnTrip: ease(8.55, 11.79, t) - ease(13.24, 14.9, t),
    fond,
    nod:
      life *
      (0.213 * sin(seconds * 3.34) +
        0.8 * excitement -
        0.91 * settle -
        0.63 * tease),
    look:
      life * (0.102 * sin(seconds * 2.3) - excitement * 0.2 - 0.065 * tease) -
      attention * 0.12 -
      fond * (0.223 + yaw * 0.65),
    tilt: life * (0.059 * sin(seconds * 2.54) + tease * 0.179) + fond * 0.16,
    blink: Math.max(blink * life, fond),
    smile: 0.26 * tease + fond * 0.405 + excitement * 0.64,
    wave: windowed(9.09, 10.91, t, 0.344) * (1 - fond),
  };
  return {
    motion,
    yaw,
    x: mix(home, landing, change) + (limit - landing) * (out - back),
    floor: mix(floor, ground, change),
    lift: air * (desk ? 1.06 : 0.489) - 0.035 * settle,
    scale: scale * (1 - 0.104 * change),
  };
}

export type Motion = ReturnType<typeof pose>['motion'];
