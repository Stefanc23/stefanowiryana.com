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

type FlightPath = { left: number; right: number; altitude: number };

function flock(pen: Pen, phase: number, reverse: boolean, pass?: FlightPath) {
  if (phase < 0 || phase > 10) return;
  // Each bird has its own cadence, banking angle and short glide.
  pen.fillStyle = '#382424';
  for (let i = 0; i < 8; i++) {
    const t = phase - i * 0.28;
    const x = 213 + t * 34;
    const y =
      269 - t * 9 + Math.sin(i * 3.64) * (i * 3.8) + sin(t * 1.4 + i * 0.4) * 4;
    const spread = 0.78 + 0.18 * sin(i * 2.4);
    const flight = sin(t * turn * (2.64 + i * 0.096) + i * 9);
    const stroke =
      flight * Math.max(0.08, Math.min(1, cos(t * 3.3 + i) * 1.7 + 0.9));
    const wingY = -2.3 - 3.2 * stroke;
    pen.save();
    pen.globalAlpha = 0.6 + 0.14 * sin(i);
    if (pass) {
      const u = t / 8;
      pen.translate(
        pass.left + (reverse ? 1 - u : u) * (pass.right - pass.left),
        pass.altitude + (y - 224) * 0.23,
      );
      pen.scale(0.44, 0.44);
    } else pen.translate(reverse ? 1663 - x : x, reverse ? y - 31 : y);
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
function dragon(pen: Pen, t: number, pass?: FlightPath) {
  if (t < 0 || t > 14) return;
  const u = t / 14;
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
  const altitude =
    229 + 43 * cos(u * PI * 2.2) - 34 * u + 2 * sin(flap - 0.6) * energy;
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
  pen.fillStyle = '#44302d';
  pen.globalAlpha = 0.76;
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
  // A few distant lanterns rising out of the clouds, never over the desk.
  const time = t % 83;
  if (time > 37 && time < 61) {
    for (let i = 0; i < 7; i++) {
      const age = (time - 37 - i * 1.6) / 14;
      if (age <= 0 || age >= 1) continue;
      const x = 311 + sin(i * 5) * 38 + age * 28 + 6 * sin(t * 0.65 + i);
      const y = 570 - age * 134 - i * 2.3;
      const brightness = Math.sin(age * PI) * (0.84 + 0.1 * sin(t * 3 + i));
      glow(pen, x, y, 10, '#ff7a25', brightness * 0.3);
      glow(pen, x, y, 2.3, '#ffb441', brightness);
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
    altitude,
  };
  return (seconds: number) => {
    const loop = seconds % 83;
    pen.clearRect(0, 0, width, Math.max(bottom, 210));
    pen.save();
    pen.globalCompositeOperation = 'lighter';
    for (const [i, [x, y]] of lights.entries()) {
      const pulse = (0.5 + 0.5 * sin(seconds * 0.74 + i * 7.93)) ** 3;
      glow(pen, x, y, 5, '#ff852b', 0.43 * pulse);
      glow(pen, x, y, 1.4, '#ffc076', 0.8 * pulse);
    }
    pen.clip(path);
    for (let i = 0; i < 11; i++) {
      const p = (loop - 42 - i * 1.3) / 7;
      if (p <= 0 || p >= 1) continue;
      const x =
        pass.left +
        42 +
        (pass.right - pass.left - 80) * (0.5 + 0.43 * sin(16 * i)) +
        p * 15;
      const y = bottom + 1 - p * (bottom - top + 15);
      glow(pen, x, y, 4, '#ff7925', sin(p * PI) * 0.78);
      glow(pen, x, y, 1.2, '#fff7cd', sin(p * PI));
    }
    pen.globalCompositeOperation = 'source-over';
    flock(pen, (loop - 0.7) * 0.78, false, pass);
    dragon(pen, loop - 15, pass);
    flock(pen, (loop - 30) * 0.85, true, pass);
    flock(pen, (loop - 64) * 0.62, false, pass);
    pen.restore();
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
  return (seconds: number) => {
    pen.clearRect(0, 0, 1586, 605);
    pen.save();
    pen.clip(panes);
    pen.clip(foreground, 'evenodd');
    valley(pen, seconds);
    const loop = seconds % 83;
    flock(pen, loop - 1, false);
    dragon(pen, loop - 15);
    flock(pen, loop - 30, true);
    flock(pen, loop - 63, false);
    pen.restore();
  };
}
