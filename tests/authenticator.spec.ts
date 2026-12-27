import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { Secret, TOTP } from 'otpauth';

test('hosted login accepts a code once, refuses passwords, and revokes sessions', async ({
  page,
}) => {
  const secret = new Secret({ size: 20 });
  const password = randomBytes(32).toString('hex');
  const server = spawn(process.execPath, ['tests/serve.mjs', '3275'], {
    env: {
      ...process.env,
      PORTFOLIO_TEST_TOTP: secret.base32,
      PORTFOLIO_TEST_PASSWORD: password,
    },
    stdio: 'ignore',
  });
  const origin = 'http://127.0.0.1:3275';
  const endpoint = origin + '/api/studio/session';
  try {
    await expect
      .poll(
        async () =>
          page.request.get(origin + '/studio').then(
            (r) => r.status(),
            () => 0,
          ),
        { timeout: 15000 },
      )
      .toBe(200);
    await page.goto(origin + '/studio');
    await expect(page.getByLabel('Authenticator code')).toBeVisible();
    await expect(page.getByLabel('Editor password')).toHaveCount(0);
    const post = (data: object) =>
      page.request.post(endpoint, { headers: { origin }, data });
    expect((await post({ password })).status()).toBe(400);
    const generator = new TOTP({ secret });
    expect(
      (
        await post({
          otp: generator.generate({ timestamp: Date.now() - 180000 }),
        })
      ).status(),
    ).toBe(401);
    const otp = generator.generate();
    const results = await Promise.all([post({ otp }), post({ otp })]);
    expect(results.map((r) => r.status()).sort()).toEqual([200, 401]);
    const pdf = origin + '/api/studio/pdf';
    expect((await page.request.get(pdf)).status()).toBe(200);
    await page.request.delete(endpoint, { headers: { origin } });
    expect((await page.request.get(pdf)).status()).toBe(401);
  } finally {
    if (server.exitCode === null) {
      const done = once(server, 'exit');
      server.kill();
      await done;
    }
  }
});
