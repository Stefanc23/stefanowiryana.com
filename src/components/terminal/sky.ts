/*
 * The six lancets are in the study plate's original 1586 × 992 space.
 * Keep the art and the animation in the same coordinate system at any zoom.
 */
type Pen = CanvasRenderingContext2D;
type Point = [number, number];
const { cos, sin, PI } = Math;
const turn = PI * 2;

function windows() {
  const panes = new Path2D();
  for (const [left, right] of [
    [268, 393],
    [419, 542],
    [693, 812],
    [836, 956],
    [1120, 1244],
    [1269, 1397],
  ]) {
    const center = (left + right) / 2;
    panes.moveTo(left, 594);
    panes.lineTo(left, 158);
    panes.quadraticCurveTo(left, 141, left + 13, 134);
    panes.bezierCurveTo(left - 10, 118, center - 29, 65, center - 14, 90);
    panes.quadraticCurveTo(center - 30, 69, center, 50);
    panes.quadraticCurveTo(center + 30, 69, center + 14, 90);
    panes.bezierCurveTo(center + 29, 65, right + 10, 118, right - 13, 134);
    panes.quadraticCurveTo(right, 141, right, 158);
    panes.lineTo(right, 594);
    panes.closePath();
  }
  const foreground = new Path2D();
  foreground.rect(0, 0, 1586, 992);
  foreground.roundRect(407, 184, 774, 440, 14);
  foreground.moveTo(93, 387);
  foreground.bezierCurveTo(115, 253, 287, 280, 297, 384);
  foreground.quadraticCurveTo(195, 410, 93, 387);
  foreground.closePath();
  return { panes, foreground };
}

function glow(
  pen: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  opacity: number,
) {
  const gradient = pen.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  pen.globalAlpha = opacity;
  pen.fillStyle = gradient;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
}

type FlightPath = {
  left: number;
  right: number;
  lastPane: number;
  altitude: number;
};

function flock(pen: Pen, phase: number, reverse: boolean, pass?: FlightPath) {
  // Every bird traverses the entire window, including the delayed last pair.
  const crossing = pass ? 8 : 19;
  // Each bird has its own cadence, banking angle and short glide.
  pen.fillStyle = '#382424';
  for (let i = 0; i < 8; i++) {
    const t = phase - i * 0.28;
    const u = t / crossing;
    if (u < 0 || u > 1) continue;
    const x = 220 + u * 1220;
    const y =
      246 -
      94 * sin(u * PI) +
      Math.sin(i * 3.64) * (i * 3.8) +
      sin(t * 1.4 + i * 0.4) * 4;
    const spread = 0.78 + 0.18 * sin(i * 2.4);
    const flight = sin(t * turn * (2.64 + i * 0.096) + i * 9);
    const stroke =
      flight * Math.max(0.08, Math.min(1, cos(t * 3.3 + i) * 1.7 + 0.9));
    const wingY = -2.3 - 3.2 * stroke;
    pen.save();
    pen.globalAlpha = 0.6 + 0.14 * sin(i);
    if (pass) {
      pen.translate(
        pass.left + (reverse ? 1 - u : u) * (pass.right - pass.left),
        pass.altitude + (y - 190) * 0.16,
      );
      pen.scale(0.44, 0.44);
    } else pen.translate(reverse ? 1663 - x : x, reverse ? y - 10 : y);
    pen.scale((reverse ? -1 : 1) * spread, spread);
    pen.rotate(-0.16 + sin(t * 1.8 + i) * 0.24);
    pen.beginPath();
    pen.moveTo(-9, wingY);
    pen.quadraticCurveTo(-3.3, -5 - stroke * 1.5, 0, -1.3);
    pen.quadraticCurveTo(4, -5 + stroke, 9, wingY + 1);
    pen.quadraticCurveTo(3, -3.3 + stroke, 1, 1);
    pen.lineTo(-1, 1);
    pen.quadraticCurveTo(-3, -3 - stroke, -9, wingY);
    pen.fill();
    pen.restore();
  }
}

// Articulated wings. Shoulder, wrist, and finger angles follow one another,
// with a longer gliding phase after the downstroke.
function silhouette(pen: Pen, t: number, u: number) {
  const heading = 0.36 + sin(u * PI) * 0.33;
  const bank = -0.34 + sin(4.5 * u) * 0.6;
  const flap = t * turn * 0.87;
  const energy = Math.max(0.09, Math.min(1, cos(t * 1.1) * 1.8 + 0.75));
  const projection = (x: number, y: number, z: number): Point => {
    const h = y * cos(bank) - z * sin(bank);
    const side = z * cos(bank) + y * sin(bank);
    const depth = x * sin(heading) + side * cos(heading);
    const scale = 270 / (270 - depth);
    return [scale * (x * cos(heading) - side * sin(heading)), scale * h];
  };
  function wing(side: number) {
    const a = -0.28 + sin(flap) * 0.92 * energy;
    const b = -0.19 + sin(flap - 0.68) * 1.06 * energy;
    const bend = (x: number, p: number, q: number): Point =>
      projection(x, p * sin(a) + q * sin(b), side * (p * cos(a) + q * cos(b)));
    const wrist = bend(-15, 26, 0);
    const tip = bend(20, 26, 39);
    pen.beginPath();
    pen.moveTo(-7, 0);
    pen.quadraticCurveTo(...bend(4, 8, 0), ...wrist);
    pen.bezierCurveTo(...bend(-11, 26, 17), ...bend(1, 26, 28), ...tip);
    for (const [cx, cy, x, y] of [
      [13, 26, 23, 19],
      [14, 14, 22, 7],
      [11, 5, 17, -3],
    ]) {
      pen.quadraticCurveTo(...bend(cx, 26, cy), ...bend(x, 26, y));
    }
    pen.quadraticCurveTo(...bend(8, 8, 0), 11, 1);
    pen.fill();
  }
  pen.save();
  pen.fillStyle = '#372022';
  wing(-1);
  pen.beginPath();
  pen.moveTo(-35, 0);
  pen.lineTo(-32, -3);
  pen.lineTo(-26, -5);
  pen.lineTo(-20, -10);
  pen.lineTo(-22, -5);
  pen.quadraticCurveTo(-13, -1, -7, -4);
  pen.quadraticCurveTo(7, -8, 14, -2);
  const wave = sin(t * 2.4) * 7;
  pen.bezierCurveTo(28, 5 + wave, 39, -8, 61, 3 - wave);
  pen.bezierCurveTo(39, -5, 27, 11 + wave, 11, 3);
  pen.lineTo(20, 9);
  pen.lineTo(12, 8);
  pen.lineTo(6, 4);
  pen.lineTo(-5, 4);
  pen.lineTo(-2, 9);
  pen.lineTo(-11, 4);
  pen.quadraticCurveTo(-23, -2, -27, 0);
  pen.closePath();
  pen.fill();
  wing(1);
  pen.restore();
}

function dragon(pen: Pen, t: number, pass?: FlightPath) {
  const u = t / 14;
  pen.save();
  const altitude = 229 + 43 * cos(u * PI * 2.2) - 34 * u;
  if (pass) {
    pen.translate(
      pass.right - u * (pass.right - pass.left),
      pass.altitude + (altitude - 202) * 0.23,
    );
    pen.scale(0.52, 0.52);
  } else pen.translate(1490 - u * 456, altitude);
  pen.rotate(0.14 * cos(u * turn) + 0.03);
  const scale = 0.38 + 0.28 * sin(u * PI);
  pen.scale(scale, scale);
  pen.globalAlpha = 0.76;
  silhouette(pen, t, u);
  pen.restore();
}

// Two dragons converge, breathe fire across the gap, then peel apart.
function duel(pen: Pen, t: number) {
  const u = t / 12;
  const distance =
    t < 6 ? 46 + 285 * (1 - t / 6) ** 2 : 46 - 377 * ((t - 6) / 6) ** 1.5;
  for (const dir of [-1, 1]) {
    const height =
      dir * (17 + 62 * Math.tanh((t - 6) * 1.2)) + 5 * sin(t * 2 + dir);
    pen.save();
    pen.translate(dir * distance, height);
    pen.scale(dir, 1);
    pen.rotate(
      Math.atan2(height, Math.max(40, distance)) *
        0.74 *
        Math.min(1, Math.max(0, 7 - t)),
    );
    pen.scale(1.05, 1.05);
    pen.globalAlpha = 0.87 * Math.min(1, t, 12 - t);
    silhouette(pen, t + dir * 0.27, u);
    const burst = Math.max(0, 1 - ((t - 5.68 - dir * 0.28) / 1.04) ** 2);
    if (burst > 0) {
      pen.translate(-34, -1);
      pen.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 20; i++) {
        const f = i / 20;
        glow(
          pen,
          -f * 45 * burst,
          f * 4 * sin(f * 11 - t * 19),
          (4 + 9 * f) * burst,
          i < 8 ? '#ffb237' : '#ff581a',
          0.34 * burst * (1 - f * f),
        );
      }
    }
    pen.restore();
  }
}

function meteorShower(pen: Pen, t: number, side: boolean, pass?: FlightPath) {
  pen.save();
  pen.globalCompositeOperation = 'lighter';
  const left = pass?.left ?? 212,
    right = pass?.right ?? 1460;
  const scale = pass ? 0.32 : 1;
  const lead = pass ? (side ? pass.lastPane : left + 56) : side ? 1332 : 330;
  for (let i = 0; i < 26; i++) {
    const age = (t - (i ? 1.8 + i * 0.21 : 0)) / (i ? 2.45 : 4.8);
    if (age <= 0 || age >= 1) continue;
    const energy = sin(PI * age);
    const center = i ? left + (right - left) * ((0.618 * i) % 1) : lead;
    const x = center + scale * (120 - 240 * age);
    const y = (pass?.altitude ?? 160) + scale * (-105 + age * (i ? 192 : 294));
    const size = scale * (i ? 0.18 + 0.25 * sin(i) ** 2 : 1);
    const length = 170 * size;
    const trail = pen.createLinearGradient(x, y, x + length, y - length);
    trail.addColorStop(0, '#fff9cf');
    trail.addColorStop(0.22, '#ff872ba8');
    trail.addColorStop(1, 'transparent');
    pen.globalAlpha = energy;
    pen.fillStyle = trail;
    pen.beginPath();
    pen.moveTo(x - 3 * size, y - 3 * size);
    pen.lineTo(x + length, y - length * (i ? 0.8 : 1.225));
    pen.lineTo(x + 3 * size, y + 3 * size);
    pen.fill();
    glow(pen, x, y, 30 * size, '#ff5916', energy * 0.72);
    glow(pen, x, y, 8 * size, '#ffeeb3', energy);
  }
  pen.restore();
}

const castleLights = [
  [1381, 247],
  [1341, 288],
  [1329, 322],
  [1349, 331],
  [1365, 327],
  [1371, 329],
  [1395, 328],
];
function valley(pen: Pen, t: number) {
  pen.save();
  pen.globalCompositeOperation = 'lighter';
  for (const [i, [x, y]] of castleLights.entries()) {
    const lamp = (0.5 + 0.5 * sin(t * 0.74 + i * 7.93)) ** 3;
    glow(pen, x, y, 7, '#ff9327', 0.23 * lamp);
    glow(pen, x, y, 2.4, '#ffc076', 0.6 * lamp);
  }
  pen.restore();
}

// Schedule against scene time so pausing never skips a pass or queues a burst.
function weather(pen: Pen, pass?: FlightPath) {
  const lengths = [pass ? 10 : 21, 14, 24, 8, 1.6];
  // Major events run on their own clock, so a long flock or lantern
  // pass can't postpone them. Keep the clash inside a clear lancet.
  let majorStart = -1;
  let duelNext = Math.random() < 0.5;
  let majorSide = Math.random() < 0.5;
  let majorSpeed = 1;
  const major = (now: number) => {
    if (majorStart < 0) majorStart = now + 7 + Math.random() * 10;
    if (now < majorStart) return;
    const age = (now - majorStart) * majorSpeed;
    if (age >= (duelNext ? 12 : 10)) {
      majorStart = now + 26 + Math.random() * 36;
      duelNext = !duelNext;
      majorSpeed = 0.86 + Math.random() * 0.28;
      majorSide = Math.random() < 0.5;
      return;
    }
    if (!duelNext) return meteorShower(pen, age, majorSide, pass);
    pen.save();
    if (pass) {
      pen.translate(majorSide ? pass.lastPane : pass.left + 56, pass.altitude);
      pen.scale(0.42, 0.42);
    } else {
      pen.translate(majorSide ? 330 : 1332, 207);
      pen.scale(0.94, 0.94);
    }
    duel(pen, age);
    pen.restore();
  };
  let event = -1,
    start = 0,
    next = 0,
    speed = 1,
    side = false;
  return (now: number) => {
    major(now);
    if (now >= next) {
      const choices = [0, 1, 2, 3, 4].filter((value) => value !== event);
      event = choices[Math.floor(Math.random() * choices.length)];
      start = now + 1 + Math.random() * 4;
      speed = 0.78 + Math.random() * 0.43;
      side = Math.random() < 0.5;
      next = start + lengths[event] / speed;
    }
    const t = (now - start) * speed;
    if (t < 0) return;
    if (event === 0) return flock(pen, t, side, pass);
    if (event === 1) return dragon(pen, t, pass);

    pen.save();
    // Use one pane for close windblown leaves and distant streaks of light.
    if (pass) {
      pen.translate(side ? pass.right - 60 : pass.left + 60, pass.altitude);
      pen.scale(0.43, 0.43);
    } else pen.translate(side ? 1330 : 330, 205);
    if (event === 2) {
      pen.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const age = (t - i * 1.6) / 14;
        if (age <= 0 || age >= 1) continue;
        const x = sin(i * 5) * 38 + age * 28 + 6 * sin(t * 0.65 + i);
        const y = (pass ? 54 : 365) - age * 134 - i * 2.3;
        const brightness = sin(age * PI) * (0.84 + 0.1 * sin(t * 3 + i));
        glow(pen, x, y, 10, '#ff7a25', brightness * 0.3);
        glow(pen, x, y, 2.3, '#ffb441', brightness);
      }
    } else if (event === 3) {
      for (let i = 0; i < 6; i++) {
        const age = (t - i * 0.58) / 5;
        if (age <= 0 || age >= 1) continue;
        const angle = age * 14 + i * 4;
        pen.fillStyle = i % 2 ? '#692c15' : '#bd5821';
        pen.globalAlpha = 0.76 * sin(age * PI);
        pen.beginPath();
        pen.ellipse(
          194 * age - 97 + 18 * sin(angle),
          175 * age - 62 + 11 * cos(angle),
          4,
          0.3 + 1.5 * Math.abs(sin(angle)),
          angle,
          0,
          turn,
        );
        pen.fill();
      }
    } else {
      const u = t / lengths[event];
      pen.translate(110 - u * 210, -60 + u * 86);
      const tail = pen.createLinearGradient(0, 0, 64, -26);
      tail.addColorStop(0, '#fff2ce');
      tail.addColorStop(1, 'transparent');
      pen.globalAlpha = sin(u * PI);
      pen.strokeStyle = tail;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(64, -26);
      pen.stroke();
      glow(pen, 0, 0, 4, '#fff2ce', sin(u * PI));
    }
    pen.restore();
  };
}

function steam(pen: Pen, t: number, x: number, y: number, height: number) {
  pen.save();
  pen.translate(x, y);
  pen.scale(height, height);
  pen.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const phase = t * (1.3 + i * 0.12) + i * 4;
    const path = new Path2D();
    for (let j = 0; j <= 40; j++) {
      const u = j / 40;
      const dx =
        (i - 1.5) * 0.051 +
        u * (0.13 * sin(phase - u * 8) + 0.15 * sin(t * 0.67 - u * 3)) +
        0.025 * sin(phase * 2 - u * 14);
      path.lineTo(dx, -u);
    }
    const haze = pen.createLinearGradient(0, 0, 0, -1);
    haze.addColorStop(0, 'transparent');
    haze.addColorStop(0.19 + 0.12 * sin(phase), '#ffe7cc');
    haze.addColorStop(1, 'transparent');
    pen.strokeStyle = haze;
    pen.globalAlpha = 0.024 + 0.009 * sin(phase);
    for (let j = 1; j <= 7; j++) {
      pen.lineWidth = 0.018 * j;
      pen.stroke(path);
    }
  }
  pen.restore();
}

// Each handheld composition has its own view through the arches. These
// coordinates are half the source resolution. Leave room for the stone tracery,
// the device bezel and the foreground hands at the edges of the opening.
const handhelds = {
  phone: {
    width: 426,
    height: 923,
    top: 90,
    bottom: 190,
    altitude: 126,
    panes: [
      [90, 158],
      [174, 239],
      [325, 394],
      [409, 427],
    ],
    lights: [
      [371, 173],
      [354, 194],
      [380, 196],
      [390, 196],
    ],
  },
  slate: {
    width: 543,
    height: 724,
    top: 77,
    bottom: 95,
    altitude: 73,
    panes: [
      [92, 162],
      [176, 232],
      [383, 447],
      [462, 531],
    ],
    lights: [
      [522, 124],
      [502, 176],
      [514, 174],
      [528, 174],
    ],
  },
  horizontal: {
    width: 724,
    height: 543,
    top: 57,
    bottom: 104,
    altitude: 73,
    panes: [
      [121, 177],
      [190, 245],
      [307, 360],
      [372, 423],
      [489, 542],
      [556, 614],
    ],
    lights: [
      [598, 82],
      [586, 111],
      [593, 111],
      [606, 110],
    ],
  },
  sideways: {
    width: 912,
    height: 432,
    top: 58,
    bottom: 122,
    altitude: 79,
    panes: [
      [184, 247],
      [261, 321],
      [390, 448],
      [463, 520],
      [590, 650],
      [666, 730],
    ],
    lights: [
      [713, 67],
      [699, 99],
      [709, 100],
      [721, 100],
    ],
  },
};

function handheldSky(
  pen: Pen,
  layout: (typeof handhelds)[keyof typeof handhelds],
) {
  const { width, top, bottom, altitude, panes, lights } = layout;
  const path = new Path2D();
  for (const [x, right] of panes) {
    path.moveTo(x, bottom);
    path.lineTo(x, top);
    path.bezierCurveTo(x, top - 26, right, top - 26, right, top);
    path.lineTo(right, bottom);
    path.closePath();
  }
  const pass = {
    left: panes[0][0] - 24,
    right: panes.at(-1)![1] + 24,
    lastPane: panes
      .filter(([a, b]) => b - a > 40)
      .map(([a, b]) => (a + b) / 2)
      .at(-1)!,
    altitude,
  };
  const events = weather(pen, pass);
  return (seconds: number) => {
    pen.clearRect(0, 0, width, 350);
    pen.save();
    pen.globalCompositeOperation = 'lighter';
    for (const [i, [x, y]] of lights.entries()) {
      const pulse = (0.5 + 0.5 * sin(seconds * 0.74 + i * 7.93)) ** 3;
      glow(pen, x, y, 5, '#ff852b', 0.43 * pulse);
      glow(pen, x, y, 1.4, '#ffc076', 0.8 * pulse);
    }
    pen.clip(path);
    pen.globalCompositeOperation = 'source-over';
    events(seconds);
    pen.restore();
    if (layout === handhelds.horizontal) steam(pen, seconds, 669, 248, 61);
    if (layout === handhelds.slate) steam(pen, seconds, 492, 342, 66);
    if (layout === handhelds.sideways) steam(pen, seconds, 821, 219, 61);
  };
}

export function createSky(pen: Pen, device: string) {
  const layout = handhelds[device as keyof typeof handhelds];
  pen.canvas.width = layout ? layout.width * 2 : 1586;
  pen.canvas.height = layout ? layout.height * 2 : 992;
  if (layout) {
    pen.scale(2, 2);
    return handheldSky(pen, layout);
  }
  const { panes, foreground } = windows();
  const events = weather(pen);
  return (seconds: number) => {
    pen.clearRect(0, 0, 1586, 640);
    pen.save();
    pen.clip(panes);
    pen.clip(foreground, 'evenodd');
    valley(pen, seconds);
    events(seconds);
    pen.restore();
    steam(pen, seconds, 1276, 628, 141);
  };
}
