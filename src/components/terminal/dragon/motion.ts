export const unit = (v: number) => Math.max(0, Math.min(1, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const { sin, PI } = Math;

export function place(host: HTMLElement) {
  const css = getComputedStyle(host);
  const value = (s: string) => Number(css.getPropertyValue(s));
  const scale = value('--dragon-scale');
  const w = host.clientWidth,
    h = host.clientHeight;
  if (css.getPropertyValue('--device').trim() === 'desktop') {
    const k = w / 1586;
    return {
      desk: true,
      home: 212 * k,
      floor: 658 * k,
      landing: 373 * k,
      ground: 868 * k,
      limit: 1034 * k,
      scale,
    };
  }
  const width = w * value('--w'),
    left = w * value('--x');
  const ledge = h * value('--y') - Math.min(6, w * 0.0068);
  const bounds = host.getBoundingClientRect();
  const top = bounds.top + ledge;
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

export const ease = (a: number, b: number, t: number) => {
  const p = unit((t - a) / (b - a));
  return p * p * (3 - 2 * p);
};
const arch = (a: number, b: number, t: number) =>
  sin(PI * unit((t - a) / (b - a)));
const windowed = (a: number, b: number, t: number, d = 0.24) =>
  ease(a, a + d, t) * (1 - ease(b - d, b, t));

// Accelerate briefly at each end, keeping a steady cadence in the middle.
function travel(a: number, b: number, time: number) {
  const t = unit((time - a) / (b - a));
  const ramp = 0.15;
  const u = Math.min(t, 1 - t);
  const d = (u < ramp ? (u * u) / (2 * ramp) : u - ramp / 2) / (1 - ramp);
  return t < 0.5 ? d : 1 - d;
}

// The shoulders and hips already face slightly right in the bind pose.
export const heading = 0.56;
// Bank in three-quarter view so the far wing stays visible through the downstroke.
export const flightYaw = (direction: number) => direction * 0.31 - 0.26;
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
  const out = travel(4.44, 8.55, t),
    back = travel(11.73, 15.32, t);
  const hop = unit((t - 3) / 1.16) + unit((t - 15.6) / 1.23);
  const arc = Math.abs(sin(PI * hop));
  const air = windowed(3, 4.16, t, 0.25) + windowed(15.6, 16.83, t, 0.25);
  const life = windowed(0, duration, t, 0.88);
  const active = windowed(2.02, 18.98, t, 1);
  const walk = windowed(4.44, 8.55, t, 0.35) + windowed(11.73, 15.32, t, 0.35);
  const distance = (limit - landing) / scale;
  const cycles = Math.max(1, Math.round(distance / (desk ? 1.17 : 0.89)));
  const tease = arch(9.36, 10.68, t);
  const stride = walk * (1 - fond) * unit(distance);
  const excitement = arch(0.1, 1.4, t) + 0.62 * tease;
  const settle =
    arch(4.16, 4.56, t) +
    arch(16.83, 17.28, t) +
    0.65 * (arch(2.61, 3, t) + arch(15.32, 15.6, t));
  const phase = seconds % 4.63;
  const blink = arch(0.32, 0.51, phase) + arch(3.93, 4.11, phase);
  // Face along the ledge before planting the first paw. Only look out at
  // the visitor while stationary, with the return turn finished before travel.
  const right = ease(2.65, 3.97, t) - ease(8.55, 9.27, t);
  const left = ease(10.79, 11.73, t) - ease(16.08, 17.08, t);
  const profile = right + left;
  const yaw =
    (PI / 2 - heading) * right - (PI / 2 + heading) * left - 0.193 * tease;
  const direction = t < 10 ? 1 : -1;
  const glance = (0.595 * right - 1.12 * left) * (1 - 0.72 * fond);
  const pivot = arch(8.55, 9.27, t) + arch(10.79, 11.73, t);
  const motion = {
    gazeX: 0,
    gazeY: 0,
    time: seconds,
    life,
    desk,
    active,
    settle,
    phase: (t < 10 ? out : back) * cycles,
    cycles,
    strideLength: distance / cycles,
    profile: mix(profile, 0.42, air),
    pivot,
    stride,
    air,
    spread: air * (desk ? 0.72 : 1) + excitement * 0.438 + 0.124 * fond,
    flutter: sin(hop * PI * 4) * air,
    tail: desk ? windowed(1.47, 18.97, t, 1.46) : 1,
    returnTrip: ease(8.72, 11.73, t) - ease(16.08, 17.08, t),
    fond,
    nod:
      life *
      (0.213 * sin(seconds * 3.34) +
        0.8 * excitement -
        0.91 * settle +
        0.85 * air * Math.cos(PI * hop) -
        0.63 * tease),
    look:
      mix(glance - yaw, direction * 0.15, air) -
      0.193 * tease +
      life *
        ((0.102 - 0.06 * profile) * sin(seconds * 2.3) -
          excitement * 0.2 -
          0.065 * tease) -
      attention * 0.08 -
      fond * 0.223,
    tilt: life * (0.059 * sin(seconds * 2.54) + tease * 0.179) + fond * 0.16,
    blink: Math.max(blink * life, fond),
    smile: 0.26 * tease + fond * 0.405 + excitement * 0.64,
    wave: windowed(9.09, 10.91, t, 0.344) * (1 - fond),
  };
  return {
    motion,
    yaw: mix(yaw, flightYaw(direction), air),
    x: mix(home, landing, change) + (limit - landing) * (out - back),
    floor: mix(floor, ground, change),
    lift:
      arc * (desk ? Math.min(1.65, ((ground - floor) * 0.48) / scale) : 0.435) +
      0.09 * pivot -
      0.035 * settle,
    scale,
  };
}

export type Motion = ReturnType<typeof pose>['motion'];
