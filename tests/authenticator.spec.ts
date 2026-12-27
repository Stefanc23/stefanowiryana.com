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
      STUDIO_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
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
    await page.reload();
    await page.getByRole('button', { name: 'Security', exact: true }).click();
    await page.getByText('Generate enrollment key').click();
    const next = await page.getByRole('dialog').locator('code').innerText();
    const replacement = new TOTP({ secret: next });
    const future = (totp: TOTP) =>
      totp.generate({ timestamp: Date.now() + 30000 });
    await page.getByLabel('Current authenticator code').fill(otp);
    await page
      .getByLabel('New authenticator code')
      .fill(replacement.generate());
    await page.getByText('Activate new key').click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
      'fresh codes',
    );
    await page.getByLabel('Current authenticator code').fill(future(generator));
    const confirmation = replacement.generate();
    await page.getByLabel('New authenticator code').fill(confirmation);
    await page.getByText('Activate new key').click();
    await expect(page.getByText(/new authenticator is active/)).toBeVisible();
    expect((await page.request.get(pdf)).status()).toBe(200);
    expect((await post({ otp: confirmation })).status()).toBe(401);
    expect((await post({ otp: future(generator) })).status()).toBe(401);
    expect((await post({ otp: future(replacement) })).status()).toBe(200);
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
