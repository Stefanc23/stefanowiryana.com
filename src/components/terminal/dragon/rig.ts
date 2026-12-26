import { Bone, Quaternion, Vector3, type Group } from 'three';
import { type Motion, unit } from './motion';

const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Solve in the plane of each pair of joints. An elbow bends back, a knee
// bends forward. During the stance phase each paw stays planted on the desk.
function leg(a: Bone, b: Bone, c: Bone, front: boolean, left: boolean) {
  const bindEnd = c.getWorldPosition(new Vector3());
  const upper = b.position.clone();
  const lower = c.position.clone();
  const l1 = upper.length(),
    l2 = lower.length();
  upper.normalize();
  lower.normalize();
  const root = new Vector3(),
    toe = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3();
  const elbow = new Vector3(),
    end = new Vector3();
  const orient = new Quaternion();
  return (m: Motion, sideways: number) => {
    const phase = (m.phase + (front ? 0 : 0.42) + (left ? 0 : 0.5)) % 1;
    const swing = unit((phase - 0.55) / 0.45);
    const dx = phase < 0.55 ? 0.275 - phase : -0.275 * cos(swing * PI);
    const step = 1.428 * dx * m.stride;
    const pawLift = front && left ? m.wave : 0;
    toe.copy(bindEnd);
    toe.x +=
      (left ? -0.08 : 0.08) * m.active +
      step * sideways -
      pawLift * (0.37 + 0.13 * sin(11 * m.time));
    toe.y +=
      (!front && !left ? -0.083 * m.active : 0) +
      0.148 * m.stride * sin(swing * PI) +
      m.air * (front ? 0.337 : 0.193) +
      pawLift * 0.81;
    toe.z +=
      0.534 * step + (front ? 0.138 : -0.12) * m.active + 0.241 * pawLift;
    a.getWorldPosition(root);
    axis.subVectors(toe, root);
    const d = Math.max(
      Math.abs(l1 - l2) + 0.001,
      Math.min(l1 + l2 - 0.001, axis.length()),
    );
    axis.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    bend.set(0.41, 0, 0.91).multiplyScalar(front ? -1 : 1);
    bend.addScaledVector(axis, -axis.dot(bend)).normalize();
    elbow
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    end.subVectors(toe, root).sub(elbow);
    // Parent rotations are removed to produce local bone transforms.
    a.parent!.getWorldQuaternion(orient).invert();
    a.quaternion
      .setFromUnitVectors(upper, elbow.normalize())
      .premultiply(orient);
    a.getWorldQuaternion(orient).invert();
    b.quaternion.setFromUnitVectors(lower, end.normalize()).premultiply(orient);
    b.getWorldQuaternion(orient).invert();
    c.quaternion
      .setFromAxisAngle(
        axis.set(0, 0, 1),
        pawLift * (0.47 + sin(m.time * 11) * 0.38),
      )
      .premultiply(orient);
    // Blend from the artist's sitting pose to the solved pose.
    const blend = Math.max(m.active, pawLift);
    orient.identity();
    a.quaternion.slerp(orient, 1 - blend);
    b.quaternion.slerp(orient, 1 - blend);
    c.quaternion.slerp(orient, 1 - blend);
  };
}

// The tail coils over the book. On a walk it unfurls, swings behind his
// hips during the turn, then curls forward again. Express the tangent of
// each link in spherical coordinates so a turn cannot kink the tip.
function tailCurve(chain: Bone[]) {
  const out = [-0.55, -0.22, 0.43, 1.19, 1.87, 2.58, 2.83];
  const midway = [-1.17, -1.52, -1.93, -2.38, -2.55, -2.13, -1.62];
  const back = [-2.62, -2.8, -3.22, -3.95, -4.58, -5.19, -5.81];
  const up = [-0.05, -0.176, -0.212, -0.074, 0.045, 0.15, 0.28];
  const segments = chain.map((bone, i) => {
    const p = chain[i + 1]?.position ?? new Vector3(0.265, -0.2, 0.32);
    return {
      bone,
      azimuth: Math.atan2(p.z, -p.x),
      slope: Math.atan2(p.y, Math.hypot(p.z, p.x)),
    };
  });
  const y = new Vector3(0, 1, 0),
    z = new Vector3(0, 0, 1);
  const local = new Quaternion(),
    previous = new Quaternion(),
    rotation = new Quaternion();
  return (m: Motion, yaw: number) => {
    previous.identity();
    segments.forEach(({ bone, azimuth, slope }, i) => {
      const delay = m.time * 2.76 - 0.58 * i;
      const p = m.returnTrip;
      const angle =
        out[i] * (1 - p) ** 2 +
        2 * p * (1 - p) * midway[i] +
        back[i] * p * p -
        yaw +
        0.133 * m.life * sin(delay);
      const lift =
        up[i] + 0.058 * m.life * cos(delay) + 0.133 * m.air + 0.065 * m.fond;
      rotation
        .setFromAxisAngle(y, azimuth + m.tail * (angle - azimuth))
        .multiply(local.setFromAxisAngle(z, (slope - lift) * m.tail))
        .multiply(local.setFromAxisAngle(y, -azimuth));
      bone.quaternion.copy(previous).multiply(rotation);
      previous.copy(rotation).invert();
    });
  };
}

export function rigDragon(scene: Group) {
  const bone = (name: string) => {
    const item = scene.getObjectByName(name);
    if (!(item instanceof Bone))
      throw new Error('Missing Emberwing joint ' + name);
    return item;
  };
  const head = bone('Head'),
    neck = bone('Neck'),
    jaw = bone('Jaw'),
    chest = bone('Chest'),
    hips = bone('Hips');
  const rest = hips.position.clone();
  const sides = ['L', 'R'].map((side, i) => {
    const eye = bone('Eye' + side);
    return {
      dir: i ? 1 : -1,
      eye,
      baseDepth: eye.position.z,
      wing: bone('Wing' + side),
      fan: bone('Fan' + side),
      front: leg(
        bone('Arm' + side),
        bone('Forearm' + side),
        bone('Paw' + side),
        true,
        !i,
      ),
      rear: leg(
        bone('Thigh' + side),
        bone('Shin' + side),
        bone('Heel' + side),
        false,
        !i,
      ),
    };
  });
  const tail = tailCurve(Array.from({ length: 7 }, (_, i) => bone('Tail' + i)));
  return (m: Motion, yaw: number) => {
    const { time, life, air, stride, phase, fond, active, settle } = m;
    const bob = -cos(phase * tau * 2) * stride;
    const inhale = sin(time * 2.66) * life;
    const pace = sin(phase * tau) * stride;
    hips.position.copy(rest);
    hips.position.y += 0.091 * active + 0.043 * bob - 0.054 * settle;
    hips.rotation.set(0, 0.056 * pace, 0.043 * pace);
    const bow = 0.293 * active + 0.088 * settle - 0.023 * inhale + 0.076 * fond;
    chest.rotation.set(bow, 0.029 * pace, -0.113 * active - 0.029 * pace);
    neck.rotation.set(-bow * 0.17 - 0.08 * m.nod, m.look * 0.34, m.tilt * 0.28);
    head.rotation.set(
      -bow * 0.66 - 0.082 * m.nod - 0.206 * fond,
      m.look * 0.66,
      m.tilt * 0.72,
    );
    jaw.rotation.x = m.smile * 0.093;
    for (const { dir, eye, baseDepth, wing, fan, front, rear } of sides) {
      eye.scale.y = Math.max(0.018, 1 - m.blink);
      eye.position.z = baseDepth - 0.124 * m.blink;
      wing.rotation.set(
        -0.16 * m.spread,
        dir * (0.14 * active - 0.115 * m.spread - 0.055 * inhale) - 0.482 * yaw,
        dir * (0.261 * m.spread + 0.26 * m.flutter - 0.091 * stride),
      );
      fan.rotation.set(
        0.167 * m.flutter,
        dir * (0.26 * active - 0.23 * air) - 0.43 * yaw,
        dir * (0.48 * m.spread + 0.34 * m.flutter + 0.037 * inhale),
      );
      front(m, yaw < -0.47 ? -0.68 : 0.68);
      rear(m, yaw < -0.47 ? -0.68 : 0.68);
    }
    tail(m, yaw);
  };
}
