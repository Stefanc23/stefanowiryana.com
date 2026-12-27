import {
  EdgesGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Material,
} from 'three';
import type { Project } from '@/lib/content';
import { Parts, type XYZ } from './model-parts';
import { cabinet, gearTrain, brickBox, identityBadge } from './project-models';
export type Visual = Project['visual'];
const tau = Math.PI * 2;

function workstation(p: Parts, refresh: () => void) {
  const z = -0.38;
  p.box([2.7, 1.61, 0.15], [0, 0.38, z], p.graphite, 0.075);
  p.box([2.66, 1.57, 0.068], [0, 0.38, z + 0.053], p.copper, 0.034);
  p.box([2.62, 1.53, 0.055], [0, 0.38, z + 0.072], p.inset, 0.046);
  const map = new TextureLoader().load('/art/silk.webp', refresh);
  map.colorSpace = SRGBColorSpace;
  const screen = new MeshBasicMaterial({
    map,
    toneMapped: false,
    color: 0xffddbb,
  });
  p.add(new PlaneGeometry(2.51, 1.384), screen, [0, 0.403, z + 0.102]);
  p.box([0.11, 0.017, 0.006], [1.11, -0.343, z + 0.102], p.light, 0.003);
  for (let i = 0; i < 25; i++) {
    const x = (i - 12) * 0.078;
    p.box([0.031, 0.11, 0.012], [x, 0.938, z - 0.075], p.inset, 0.004);
  }
  p.box([0.54, 0.47, 0.12], [0, 0.075, z - 0.1], p.dark, 0.06);
  p.box(
    [0.29, 1.03, 0.14],
    [0, -0.381, z - 0.08],
    p.graphite,
    0.056,
    [-0.12, 0, 0],
  );
  p.box([1.21, 0.076, 0.69], [0, -0.899, z + 0.05], p.copper, 0.042);
  p.box([1.25, 0.063, 0.73], [0, -0.856, z + 0.05], p.graphite, 0.042);
  p.box([1.78, 0.094, 0.67], [-0.177, -0.865, 0.562], p.copper, 0.04);
  p.box([1.82, 0.08, 0.7], [-0.177, -0.84, 0.562], p.dark, 0.038);
  for (let row = 0; row < 5; row++) {
    const count = row === 4 ? 9 : 14;
    let x = -1.022;
    for (let i = 0; i < count; i++) {
      const width = row === 4 && i === 3 ? 0.72 : 0.113;
      const mat =
        (row === 0 && i === 0) || width > 0.3
          ? p.copper
          : i === 0 || row === 4
            ? p.steel
            : p.graphite;
      p.box(
        [width, 0.064, 0.107],
        [x + width / 2, -0.786, 0.318 + row * 0.121],
        mat,
        0.014,
      );
      x += width + 0.008;
    }
  }
  const mouse = p.add(
    new SphereGeometry(1, 24, 16),
    p.graphite,
    [0.994, -0.838, 0.54],
  );
  mouse.scale.set(0.142, 0.113, 0.247);
  p.box([0.025, 0.024, 0.099], [0.994, -0.734, 0.488], p.copper, 0.011);
  const desktop = new Parts();
  const study = new TextureLoader().load('/art/study.webp', refresh);
  study.colorSpace = SRGBColorSpace;
  desktop.add(
    new PlaneGeometry(2.51, 1.384),
    new MeshBasicMaterial({ map: study, toneMapped: false }),
  );
  // Match the small monitor cutout in the study texture.
  desktop.add(
    new PlaneGeometry(1.199, 0.575),
    new MeshBasicMaterial({ map, toneMapped: false }),
    [0, 0.137, 0.004],
  );
  const brand = new TextureLoader().load(
    document.querySelector<HTMLImageElement>('.brand img')?.currentSrc ||
      '/logo.png',
    refresh,
  );
  brand.colorSpace = SRGBColorSpace;
  desktop.add(
    new PlaneGeometry(0.346, 0.346),
    new MeshBasicMaterial({ map: brand, transparent: true, toneMapped: false }),
    [-0.255, 0.137, 0.008],
  );
  const display = p.mount(desktop, [0, 0.403, z + 0.106]);
  return (t: number) => {
    display.visible = t > 0;
    display.scale.y = t;
    screen.color.setHex(0xffddbb).multiplyScalar(1 - 0.86 * t);
  };
}

function network(p: Parts) {
  const sphere = new IcosahedronGeometry(1.095, 1);
  const edges = new EdgesGeometry(sphere, 1);
  const segments = edges.getAttribute('position');
  const points = new Map<string, XYZ>();
  for (let i = 0; i < segments.count; i += 2) {
    const point = (j: number): XYZ => [
      segments.getX(j),
      segments.getY(j),
      segments.getZ(j),
    ];
    const a = point(i),
      b = point(i + 1);
    p.rod(a, b, 0.0085, p.copper);
    points.set(a.join(','), a);
    points.set(b.join(','), b);
  }
  let n = 0;
  for (const at of points.values()) {
    p.pin(at, n % 5 === 0 ? 0.066 : 0.047, n % 5 === 0 ? p.light : p.gold);
    n++;
  }
  sphere.dispose();
  edges.dispose();
  p.add(new IcosahedronGeometry(0.858, 1), p.graphite);
  p.add(new IcosahedronGeometry(0.873, 0), p.dark);
  for (const angle of [0.3, -0.6]) {
    p.ring(1.445, 0.015, [0, 0, 0], p.gold, [1.11, angle, 0.12]);
  }
  p.pin([1.38, 0.31, -0.302], 0.092, p.copper);
}

function processor(p: Parts) {
  p.box([2.164, 0.178, 2.164], [0, 0, 0], p.graphite, 0.072);
  p.box([2.086, 0.194, 2.086], [0, 0.002, 0], p.copper, 0.054);
  p.box([2.01, 0.209, 2.01], [0, 0.004, 0], p.inset, 0.04);
  for (let side = 0; side < 4; side++) {
    const theta = (side * tau) / 4;
    const layout = (x: number, y: number, z: number): XYZ => [
      x * Math.cos(theta) + z * Math.sin(theta),
      y,
      z * Math.cos(theta) - x * Math.sin(theta),
    ];
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 0.124;
      p.box([0.067, 0.048, 0.385], layout(x, -0.028, 1.174), p.gold, 0.013, [
        0,
        theta,
        0,
      ]);
      p.box([0.054, 0.14, 0.041], layout(x, -0.081, 1.35), p.copper, 0.011, [
        0,
        theta,
        0,
      ]);
      p.rod(
        layout(x * 0.68, 0.115, 0.61),
        layout(x, 0.115, 0.902),
        0.0095,
        i % 4 ? p.copper : p.light,
      );
      p.box(
        [0.071, 0.032, 0.096],
        layout(x, 0.118, 0.938),
        i % 3 ? p.steel : p.gold,
        0.012,
        [0, theta, 0],
      );
    }
  }
  p.box([1.34, 0.137, 1.34], [0, 0.16, 0], p.copper, 0.055);
  p.box([1.26, 0.129, 1.26], [0, 0.183, 0], p.light, 0.038);
  p.box([1.21, 0.152, 1.21], [0, 0.225, 0], p.graphite, 0.067);
  p.box([1.046, 0.054, 1.046], [0, 0.291, 0], p.inset, 0.021);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      p.box(
        [0.18, 0.036, 0.18],
        [i * 0.195, 0.322, j * 0.195],
        Math.abs(i) + Math.abs(j) < 2 ? p.copper : p.graphite,
        0.012,
      );
    }
  }
  p.pin([-0.55, 0.298, -0.547], 0.032, p.gold);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      p.box(
        [0.089, 0.044, 0.089],
        [i * 0.245, -0.119, j * 0.245],
        p.copper,
        0.016,
      );
    }
}
function rack(p: Parts) {
  for (let i = 0; i < 3; i++) {
    const y = (i - 1) * 0.615;
    p.box([2.54, 0.487, 1.858], [0, y, 0], p.graphite, 0.087);
    p.box([2.438, 0.391, 1.908], [0, y, 0], p.copper, 0.054);
    p.box([2.404, 0.362, 1.923], [0, y, 0], p.inset, 0.042);
    for (let j = 0; j < 5; j++) {
      const x = -0.942 + j * 0.343;
      p.box([0.313, 0.27, 1.98], [x, y, 0], p.dark, 0.026);
      p.box([0.246, 0.043, 0.021], [x, y + 0.024, 1], p.steel, 0.012);
      p.box(
        [0.09, 0.019, 0.02],
        [x - 0.071, y - 0.063, 1],
        j === i ? p.light : p.copper,
        0.008,
      );
    }
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 3; k++)
        p.pin(
          [0.722 + j * 0.064, y + (k - 1) * 0.065, 0.954],
          0.02,
          j === 2 ? p.copper : p.graphite,
        );
    }
    for (const s of [-1, 1]) {
      p.box([0.04, 0.022, 1.41], [s * 1.264, y - 0.111, 0], p.copper, 0.01);
      for (let j = 0; j < 17; j++)
        p.box(
          [0.02, 0.181, 0.04],
          [s * 1.267, y + 0.027, -0.667 + 0.083 * j],
          p.inset,
          0.009,
        );
    }
    if (i < 2) {
      p.box([2.23, 0.16, 1.62], [0, y + 0.31, 0], p.dark, 0.05);
      p.box([2.237, 0.029, 1.636], [0, y + 0.31, 0], p.light, 0.012);
    }
  }
  for (let i = 0; i < 13; i++)
    p.box([1.356, 0.01, 0.036], [-0.32, 0.86, (i - 6) * 0.076], p.inset, 0.006);
  for (let i = 0; i < 3; i++)
    p.box(
      [0.052, 0.014, 0.917],
      [0.78 + i * 0.11, 0.86, 0],
      i ? p.copper : p.gold,
      0.007,
    );
}

function shield(p: Parts, biometric = false) {
  const path = new Shape();
  path.moveTo(0, 1.39);
  path.bezierCurveTo(0.438, 1.18, 0.741, 1.088, 1.119, 1.03);
  path.lineTo(1.066, 0.05);
  path.bezierCurveTo(1.008, -0.712, 0.521, -1.13, 0, -1.435);
  path.bezierCurveTo(-0.521, -1.13, -1.008, -0.712, -1.066, 0.05);
  path.lineTo(-1.119, 1.03);
  path.bezierCurveTo(-0.741, 1.088, -0.438, 1.18, 0, 1.39);
  const layer = (
    scale: number,
    depth: number,
    z: number,
    material: Material,
  ) => {
    const shape = new ExtrudeGeometry(path, {
      depth,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.052,
      bevelThickness: 0.048,
      curveSegments: 14,
    });
    shape.scale(scale, scale, 1);
    p.add(shape, material, [0, 0, z]);
  };
  layer(1, 0.21, -0.14, p.graphite);
  layer(0.966, 0.09, 0.056, p.copper);
  layer(0.853, 0.033, 0.137, p.dark);
  layer(0.805, 0.017, 0.165, p.gold);
  layer(0.791, 0.02, 0.186, p.graphite);
  for (const [x, y] of [
    [0, 1.212],
    [0.935, 0.87],
    [-0.935, 0.87],
    [0, -1.244],
  ]) {
    p.pin([x, y, 0.191], 0.036, p.gold);
  }
  if (biometric) return identityBadge(p);
  for (const side of [-1, 1]) {
    const z = side > 0 ? 0.25 : -0.19;
    p.ring(0.55, 0.028, [0, 0.058, z], p.copper);
    p.ring(0.498, 0.012, [0, 0.058, z], p.gold);
    const at: XYZ = [-0.081, -0.135, z + 0.065 * side];
    const begin: XYZ = [-0.352, 0.124, z + 0.065 * side];
    const end: XYZ = [0.342, 0.348, z + 0.065 * side];
    p.rod(begin, at, 0.065, p.light);
    p.rod(at, end, 0.065, p.light);
    for (const point of [begin, at, end]) p.pin(point, 0.065, p.light);
  }
}

function key(p: Parts) {
  p.ring(0.551, 0.158, [0, 0.894, 0], p.copper);
  for (const side of [-1, 1]) {
    p.ring(0.562, 0.065, [0, 0.894, side * 0.119], p.graphite);
    p.ring(0.562, 0.015, [0, 0.894, side * 0.184], p.gold);
    p.ring(0.423, 0.012, [0, 0.894, side * 0.092], p.light);
  }
  for (let i = 0; i < 24; i++) {
    const theta = (i * tau) / 24;
    p.box(
      [0.046, 0.096, 0.082],
      [Math.sin(theta) * 0.681, 0.894 + Math.cos(theta) * 0.681, 0],
      p.gold,
      0.015,
      [0, 0, -theta],
    );
  }
  p.rod([0, 0.342, 0], [0, -1.598, 0], 0.128, p.copper);
  for (const at of [0.183, 0.108, -0.099, -1.083, -1.453, -1.575]) {
    p.ring(0.142, 0.039, [0, at, 0], p.gold, [tau / 4, 0, 0]);
  }
  p.rod([0, 0.098, 0], [0, -0.07, 0], 0.163, p.graphite);
  p.rod([0, -0.02, 0], [0, -0.056, 0], 0.166, p.light);
  p.box([0.497, 0.412, 0.17], [0.243, -1.278, 0], p.copper, 0.027);
  for (let i = 0; i < 3; i++) {
    const y = -1.436 + i * 0.157;
    p.box([i === 1 ? 0.18 : 0.274, 0.084, 0.173], [0.493, y, 0], p.gold, 0.02);
  }
  p.box([0.045, 0.913, 0.268], [0, -0.596, 0], p.graphite, 0.014);
}

const designs = {
  terminal: workstation,
  network,
  server: rack,
  chip: processor,
  key,
  shield: (p: Parts) => shield(p),
  'zero-trust': (p: Parts) => shield(p, true),
  rack: cabinet,
  automation: gearTrain,
  bricks: brickBox,
};
const poses: Record<Visual, XYZ> = {
  'zero-trust': [0.12, -0.32, -0.04],
  rack: [0.28, -0.48, 0],
  automation: [0.29, -0.4, -0.08],
  bricks: [0.52, -0.47, 0],
  terminal: [0.31, -0.43, 0],
  network: [0.27, 0.26, 0],
  server: [0.37, -0.52, 0],
  chip: [0.81, -0.68, 0],
  key: [0.27, -0.47, -0.75],
  shield: [0.16, -0.425, -0.045],
};

export function createModel(visual: Visual, refresh: () => void) {
  const parts = new Parts();
  const activate = designs[visual](parts, refresh);
  const object = parts.batch();
  const pose = poses[visual];
  object.rotation.z = pose[2];
  return { object, pose, activate: activate || undefined };
}
