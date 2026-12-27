import {
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  type Material,
} from 'three';
import { Parts, metal, type XYZ } from './model-parts';

const tau = Math.PI * 2;
const face: XYZ = [Math.PI / 2, 0, 0];
function disc(p: Parts, r: number, d: number, at: XYZ, m: Material) {
  return p.add(new CylinderGeometry(r, r, d, 64), m, at, face);
}
function trace(p: Parts, path: XYZ[], size: number, m: Material) {
  const curve = new CatmullRomCurve3(
    path.map((point) => new Vector3(...point)),
  );
  p.add(
    new TubeGeometry(curve, Math.max(16, path.length * 2), size, 8, false),
    m,
  );
  p.pin(path[0], size, m);
  p.pin(path[path.length - 1], size, m);
}

export function identityBadge(p: Parts) {
  const y = 0.09;
  disc(p, 0.763, 0.07, [0, y, 0.262], p.inset);
  p.ring(0.75, 0.036, [0, y, 0.3], p.copper);
  p.ring(0.671, 0.009, [0, y, 0.306], p.gold);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    p.box(
      [0.014, i % 4 ? 0.025 : 0.062, 0.014],
      [0.706 * Math.sin(a), y + 0.706 * Math.cos(a), 0.308],
      i % 4 ? p.steel : p.light,
      0,
      [0, 0, -a],
    );
  }
  // Broken, concentric ridges flow around an offset fingerprint core.
  const print = new Parts();
  for (let i = 0; i < 6; i++) {
    const r = 0.09 + i * 0.076;
    const path: XYZ[] = [];
    for (let j = 0; j <= 28; j++) {
      const a = (Math.PI * j) / 28;
      path.push([-r * Math.cos(a), r * Math.sin(a), 0]);
    }
    const drop = 0.52 - i * 0.047;
    path.unshift([-r - 0.065, -drop * 0.82, 0], [-r - 0.017, -drop * 0.43, 0]);
    path.push([r - 0.017, -drop * 0.47, 0], [r - 0.102, -drop, 0]);
    if (i % 2 === 0) {
      const gap = [9, 0, 24, 0, 15][i];
      trace(print, path.slice(0, gap), 0.018, print.light);
      trace(print, path.slice(gap + 2), 0.018, print.light);
    } else trace(print, path, 0.018, print.light);
  }
  trace(
    print,
    [
      [0, 0, 0],
      [-0.026, -0.27, 0],
      [-0.11, -0.51, 0],
    ],
    0.019,
    print.light,
  );
  const lines = p.mount(print, [0, y + 0.052, 0.33]);
  const check = new Parts();
  const granted = metal(0x59f3c5, 0.22, 0.28);
  granted.emissive.setHex(0x10c692);
  const points: XYZ[] = [
    [-0.34, 0.01, 0],
    [-0.089, -0.23, 0],
    [0.363, 0.268, 0],
  ];
  for (const v of points) check.pin(v, 0.066, granted);
  check.rod(points[0], points[1], 0.066, granted);
  check.rod(points[1], points[2], 0.066, granted);
  const tick = p.mount(check, [0, y, 0.355]);
  const scan = new Parts();
  scan.box([1.26, 0.032, 0.029], [0, 0, 0], granted, 0.014);
  const bar = p.mount(scan, [0, y, 0.388]);
  // Closed padlock in relief on the reverse face.
  p.ring(0.47, 0.023, [0, 0.06, -0.201], p.gold);
  p.ring(0.172, 0.036, [0, 0.173, -0.217], p.steel);
  p.box([0.54, 0.352, 0.086], [0, -0.048, -0.242], p.copper, 0.035);
  disc(p, 0.053, 0.018, [0, -0.017, -0.286], p.inset);
  p.box([0.044, 0.093, 0.014], [0, -0.084, -0.29], p.inset);
  return (t: number) => {
    const progress = Math.min(1, t / 0.68);
    bar.visible = progress > 0 && progress < 1;
    bar.position.y = y + 0.62 - progress * 1.24;
    lines.visible = t < 0.68;
    tick.visible = !lines.visible;
    tick.scale.setScalar(Math.max(0.001, (t - 0.68) / 0.32));
    p.light.emissive.setHex(tick.visible ? 0x10c692 : 0xff4c08);
  };
}

// A compact rack with a patch panel, switch, removable compute sled and storage.
export function cabinet(p: Parts) {
  const cyan = metal(0x54bdc3, 0.35, 0.35);
  cyan.emissive.setHex(0x087f8c);
  p.box([1.94, 2.68, 1.6], [0, 0, 0], p.dark, 0.095);
  p.box([1.81, 2.52, 0.09], [0, 0, 0.797], p.inset, 0.04);
  for (const side of [-1, 1]) {
    p.box([0.105, 2.51, 0.12], [0.875 * side, 0, 0.843], p.graphite, 0.032);
    p.box([0.023, 2.37, 0.024], [0.919 * side, 0, 0.894], p.copper, 0.008);
    for (let i = 0; i < 13; i++)
      disc(
        p,
        0.023,
        0.024,
        [side * 0.872, (i - 6) * 0.19, 0.91],
        i % 3 ? p.inset : p.steel,
      );
    p.box([0.03, 2.35, 1.31], [side * 0.967, 0, 0], p.graphite, 0.013);
    for (const y of [-0.78, 0.78]) {
      for (let i = -6; i <= 6; i++)
        p.box(
          [0.023, 0.45, 0.038],
          [side * 0.978, y, i * 0.078],
          p.inset,
          0.008,
        );
    }
    for (const z of [-0.57, 0.57])
      p.box([0.24, 0.11, 0.24], [side * 0.737, -1.367, z], p.inset, 0.035);
  }
  for (let j = -6; j <= 6; j++)
    p.box([1.35, 0.016, 0.051], [0, 1.34, 0.089 * j], p.inset, 0.007);
  for (const y of [1.05, 0.71]) {
    p.box([1.58, 0.265, 0.128], [0, y, 0.873], p.steel, 0.024);
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 0.146;
      p.box([0.116, 0.116, 0.019], [x, y, 0.943], p.inset, 0.009);
      p.box(
        [0.046, 0.016, 0.016],
        [x, y + 0.09, 0.942],
        i % 3 ? p.light : cyan,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 4.5) * 0.146;
    trace(
      p,
      [
        [x, 1.05, 0.94],
        [x, 1.03, 1.095],
        [x + 0.08, 0.87, 1.17],
        [x + 0.146, 0.71, 1.07],
        [x + 0.146, 0.71, 0.94],
      ],
      0.031,
      i % 2 ? cyan : p.copper,
    );
  }
  const tray = new Parts();
  tray.box([1.56, 0.25, 1.23], [0, 0, -0.6], tray.graphite, 0.024);
  tray.box([1.57, 0.256, 0.076], [0, 0, 0], tray.copper, 0.024);
  tray.box([1.29, 0.156, 0.04], [0, 0, 0.038], tray.dark, 0.015);
  for (let i = -6; i <= 6; i++)
    tray.box([0.036, 0.084, 0.016], [0.084 * i, 0, 0.065], tray.inset);
  for (const side of [-1, 1]) {
    disc(tray, 0.043, 0.017, [side * 0.714, 0, 0.044], tray.light);
    tray.box(
      [0.44, 0.055, 0.515],
      [side * 0.36, 0.151, -0.4],
      tray.steel,
      0.01,
    );
    for (let i = -3; i <= 3; i++)
      tray.box(
        [0.032, 0.069, 0.447],
        [side * 0.36 + i * 0.056, 0.198, -0.4],
        tray.graphite,
      );
  }
  const sled = p.mount(tray, [0, 0.345, 0.947]);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.258;
    p.box([0.23, 0.795, 0.128], [x, -0.273, 0.879], p.graphite, 0.032);
    p.box([0.186, 0.62, 0.054], [x, -0.237, 0.959], p.dark, 0.021);
    for (let j = 0; j < 6; j++)
      p.box(
        [0.129, 0.029, 0.018],
        [x, 0.009 - j * 0.063, 0.983],
        p.inset,
        0.006,
      );
    p.box([0.13, 0.093, 0.055], [x, -0.456, 0.99], p.steel, 0.014);
    p.box(
      [0.088, 0.022, 0.024],
      [x, -0.602, 0.941],
      i % 3 ? cyan : p.light,
      0.008,
    );
  }
  p.box([1.58, 0.44, 0.13], [0, -0.96, 0.88], p.graphite, 0.029);
  for (let i = -5; i <= 5; i++)
    p.box([0.036, 0.26, 0.015], [i * 0.079 - 0.25, -0.96, 0.95], p.inset);
  p.box([0.336, 0.197, 0.035], [0.477, -0.96, 0.956], p.inset, 0.015);
  for (let i = 0; i < 6; i++)
    p.box(
      [0.028, 0.046 + 0.015 * i, 0.021],
      [0.36 + i * 0.046, -0.99 + 0.0075 * i, 0.973],
      cyan,
    );
  return (t: number) => {
    sled.position.z = 0.947 + 0.81 * t;
  };
}

function cog(teeth: number, finish: Material) {
  const p = new Parts();
  const r = teeth * 0.04;
  const outline = new Shape();
  for (let i = 0; i < teeth; i++) {
    for (const [offset, dr] of [
      [-0.5, -0.05],
      [-0.29, -0.05],
      [-0.17, 0.042],
      [0.17, 0.042],
      [0.29, -0.05],
    ]) {
      const a = (tau * (i + offset)) / teeth;
      const x = (r + dr) * Math.cos(a),
        y = (r + dr) * Math.sin(a);
      if (!i && offset === -0.5) outline.moveTo(x, y);
      else outline.lineTo(x, y);
    }
  }
  outline.closePath();
  for (let i = 0; i < 6; i++) {
    const hole = new Path();
    const angle = (tau * i) / 6;
    hole.absarc(
      r * 0.56 * Math.cos(angle),
      r * 0.56 * Math.sin(angle),
      r * 0.152,
      0,
      tau,
      true,
    );
    outline.holes.push(hole);
  }
  p.add(
    new ExtrudeGeometry(outline, {
      depth: 0.117,
      bevelSize: 0.008,
      bevelThickness: 0.009,
      bevelSegments: 2,
      curveSegments: 10,
    }),
    finish,
  );
  p.ring(r * 0.79, 0.013, [0, 0, 0.125], p.graphite);
  disc(p, r * 0.33, 0.08, [0, 0, 0.16], p.graphite);
  p.ring(r * 0.3, 0.014, [0, 0, 0.2], p.gold);
  disc(p, r * 0.17, 0.06, [0, 0, 0.206], p.steel);
  p.box([r * 0.24, 0.023, 0.009], [0, 0, 0.239], p.inset);
  p.pin([r * 0.68, 0.14 * r, 0.121], 0.028, p.light);
  return p;
}

export function gearTrain(p: Parts) {
  // A cut-corner controller board and a geared drive with a common tooth pitch.
  for (const [inset, z, depth, material] of [
    [0, -0.22, 0.25, p.graphite],
    [0.04, 0.035, 0.04, p.copper],
    [0.09, 0.085, 0.07, p.dark],
  ] as const) {
    const path = new Shape();
    const x = 1.42 - inset,
      y = 1.2 - inset,
      c = 0.26;
    path.moveTo(-x + c, y);
    for (const [a, b] of [
      [x - c, y],
      [x, y - c],
      [x, -y + c],
      [x - c, -y],
      [-x + c, -y],
      [-x, -y + c],
      [-x, y - c],
    ])
      path.lineTo(a, b);
    path.closePath();
    p.add(
      new ExtrudeGeometry(path, {
        depth,
        bevelSize: 0.023,
        bevelThickness: 0.022,
        bevelSegments: 3,
      }),
      material,
      [0, 0, z],
    );
  }
  for (const s of [-1, 1])
    for (const v of [-1, 1]) {
      disc(p, 0.063, 0.028, [s * 1.145, v * 0.914, 0.18], p.steel);
      p.box(
        [0.072, 0.018, 0.008],
        [s * 1.145, v * 0.914, 0.197],
        p.dark,
        0,
        [0, 0, 0.8],
      );
    }
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      p.box(
        [0.16, 0.082, 0.21],
        [1.431 * s, (j - 2.5) * 0.202, -0.094],
        p.copper,
        0.021,
      );
    }
  const routes: XYZ[][] = [
    [
      [-1.25, -0.3, 0.181],
      [-1, -0.3, 0.181],
      [-0.8, -0.53, 0.181],
      [-0.29, -0.53, 0.181],
      [-0.13, -0.36, 0.181],
    ],
    [
      [-1.25, -0.49, 0.181],
      [-1.06, -0.49, 0.181],
      [-0.86, -0.69, 0.181],
      [0.51, -0.69, 0.181],
    ],
    [
      [-0.8, 0.975, 0.181],
      [0.084, 0.975, 0.181],
      [0.25, 0.81, 0.181],
      [0.25, 0.54, 0.181],
    ],
    [
      [0.648, 0.016, 0.181],
      [1.05, 0.016, 0.181],
      [1.22, 0.2, 0.181],
    ],
  ];
  for (const path of routes) {
    for (let i = 1; i < path.length; i++)
      p.rod(path[i - 1], path[i], 0.012, p.copper);
    p.pin(path[0], 0.034, p.light);
  }
  const lamps = Array.from({ length: 5 }, (_, i) => {
    const lamp = metal(0x342622, 0.32, 0.31);
    lamp.emissiveIntensity = 2.6;
    p.box(
      [0.136, 0.055, 0.035],
      [-0.816 + i * 0.19, -0.898, 0.193],
      lamp,
      0.012,
    );
    return lamp;
  });
  const drive = p.mount(cog(18, p.copper), [-0.42, 0.148, 0.231]);
  const gears = [
    { n: 10, angle: 0.387 },
    { n: 12, angle: -0.652 },
  ].map(({ n, angle }) => {
    const d = (18 + n) * 0.04;
    const group = p.mount(cog(n, n === 10 ? p.gold : p.steel), [
      -0.42 + d * Math.cos(angle),
      0.148 + d * Math.sin(angle),
      0.231,
    ]);
    return { group, n, phase: angle + Math.PI + (18 * angle + Math.PI) / n };
  });
  return (t: number) => {
    drive.rotation.z = -t * tau * 0.825;
    for (const { group, n, phase } of gears)
      group.rotation.z = phase - (drive.rotation.z * 18) / n;
    lamps.forEach((lamp, i) =>
      lamp.emissive.setHex(t * 5 > i ? 0xff6015 : 0x180901),
    );
  };
}

const pitch = 0.278;
function brick(columns: number, color: number) {
  const part = new Parts();
  const enamel = metal(color, 0.08, 0.29);
  part.box(
    [columns * pitch - 0.008, 0.306, 2 * pitch - 0.008],
    [0, 0, 0],
    enamel,
    0.023,
  );
  for (let i = 0; i < columns; i++)
    for (const side of [-1, 1]) {
      const x = (i - (columns - 1) / 2) * pitch,
        z = side * pitch * 0.5;
      part.add(new CylinderGeometry(0.082, 0.083, 0.062, 24), enamel, [
        x,
        0.18,
        z,
      ]);
      part.ring(0.077, 0.005, [x, 0.211, z], enamel, face);
    }
  return part;
}

export function brickBox(p: Parts) {
  const red = 0xd93622,
    yellow = 0xffb017,
    blue = 0x147aba,
    teal = 0x058977,
    white = 0xffeed0,
    orange = 0xf66014;
  const shell = metal(0x293342, 0.44, 0.36);
  p.box([2.54, 0.142, 1.63], [0, -0.94, 0], p.dark, 0.064);
  for (const s of [-1, 1]) {
    p.box([2.52, 0.81, 0.112], [0, -0.547, s * 0.77], shell, 0.049);
    p.box([0.11, 0.82, 1.56], [s * 1.205, -0.547, 0], shell, 0.043);
    p.box([2.6, 0.084, 0.145], [0, -0.142, s * 0.774], p.copper, 0.029);
    p.box([0.145, 0.084, 1.54], [s * 1.227, -0.142, 0], p.copper, 0.028);
    for (const x of [-1.125, 1.125]) {
      p.box([0.123, 0.72, 0.05], [x, -0.563, s * 0.835], p.graphite, 0.017);
      for (const y of [-0.3, -0.828]) p.pin([x, y, 0.857 * s], 0.027, p.gold);
    }
    p.box([0.08, 0.185, 0.736], [1.269 * s, -0.428, 0], p.inset, 0.04);
    p.box([0.094, 0.064, 0.682], [1.305 * s, -0.404, 0], p.steel, 0.029);
  }
  // An enamel brick emblem on the front of the storage case.
  p.box([0.95, 0.46, 0.045], [0, -0.55, 0.842], p.inset, 0.051);
  for (const [x, y, c] of [
    [-0.193, -0.636, orange],
    [0.193, -0.636, blue],
    [0, -0.472, yellow],
  ]) {
    const mat = metal(c, 0.18, 0.29);
    p.box([0.364, 0.131, 0.038], [x, y, 0.879], mat, 0.014);
    for (const s of [-1, 1])
      p.box([0.081, 0.045, 0.04], [x + 0.09 * s, y + 0.073, 0.877], mat, 0.005);
  }
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 3; j++) {
      p.mount(brick(2, [red, teal, yellow, blue, white, orange][3 * i + j]), [
        (j - 1) * 0.72,
        -0.54,
        (i - 0.5) * 0.64,
      ]).rotation.y = j * 0.127;
    }
  }
  // The pile snaps into a small stepped heart, one row at a time.
  const layout = [
    [1, red, 0, 0],
    [3, orange, 0, 1],
    [2, blue, -1.5, 2],
    [3, yellow, 1, 2],
    [3, teal, -2, 3],
    [4, red, 1.5, 3],
    [2, orange, -2, 4],
    [2, white, 2, 4],
  ];
  const pile = [
    [-0.91, -0.18, -0.41, 0.18],
    [0.51, -0.135, 0.37, -0.14],
    [-0.62, -0.09, 0.35, -0.27],
    [-0.2, -0.103, -0.343, 0.1],
    [0.65, 0.076, -0.305, -0.31],
    [-0.556, 0.22, -0.26, 0.08],
    [-0.243, 0.176, 0.34, 0.24],
    [0.65, 0.302, 0.336, -0.2],
  ];
  const pieces = layout.map(([n, c, x, row], i) => {
    const [a, b, d, turn] = pile[i];
    const group = p.mount(brick(n, c), [a, b, d]);
    return (t: number) => {
      const u = Math.min(1, Math.max(0, (t - 0.077 * row) / 0.692));
      const ease = u * u * (3 - 2 * u);
      group.position.set(
        a + (x * pitch - a) * ease,
        b + (row * 0.313 - 0.046 - b) * ease + Math.sin(Math.PI * u) * 0.36,
        d * (1 - ease),
      );
      group.rotation.set(
        turn * (1 - ease),
        turn * 1.52 * (1 - ease),
        turn * 1.44 * (1 - ease),
      );
    };
  });
  return (t: number) => {
    for (const move of pieces) move(t);
  };
}
