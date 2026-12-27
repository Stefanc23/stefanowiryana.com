import { expect, test } from '@playwright/test';
import { heading, pose } from '../src/components/terminal/dragon/motion';

test('Emberwing turns before walking and keeps one size throughout each route', () => {
  for (const scale of [54, 32, 23]) {
    const stage = {
      desk: scale === 54,
      scale,
      home: 212,
      floor: 658,
      landing: 244,
      ground: 859,
      limit: scale === 54 ? 1034 : 396,
    };
    for (const variant of [0, 1]) {
      let previous = stage.landing;
      for (let i = 0; i <= 600; i++) {
        const t = i / 30;
        const { yaw, x, scale: current } = pose(stage, t, t, 0, variant, 0);
        if (current !== scale) throw new Error('Unexpected resizing at ' + t);
        if ((t > 3 && t <= 4.16) || (t > 15.6 && t <= 16.83)) {
          const forward = Math.sin(yaw + heading) * Math.sign(x - previous);
          expect(forward).toBeGreaterThan(0.7);
        }
        if (t > 4.45 && t < 15.32 && Math.abs(x - previous) > 0.001) {
          expect(Math.sin(yaw + heading)).toBeCloseTo(
            Math.sign(x - previous),
            5,
          );
        }
        previous = x;
      }
    }
  }
});
