import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

import { createClient } from '@libsql/client';
import { attemptTables, retryAfter } from '../src/lib/studio-limit';

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('No TCP port was assigned.'));
        return;
      }
      server.close(() => resolve(address.port));
    });
  });
}

async function startServer(port: number) {
  const password = randomBytes(32).toString('hex');
  const server = spawn(process.execPath, ['tests/serve.mjs', String(port)], {
    env: {
      ...process.env,
      PORTFOLIO_TEST_PASSWORD: password,
      PORTFOLIO_TEST_TOTP: '',
    },
    stdio: 'ignore',
  });
  return { server, password };
}

async function stopServer(server: ReturnType<typeof spawn>) {
  if (server.exitCode === null) {
    const done = once(server, 'exit');
    server.kill();
    await done;
  }
}

async function ready(page: Page, origin: string) {
  await expect
    .poll(
      async () =>
        page.request.get(origin + '/studio').then(
          (response) => response.status(),
          () => 0,
        ),
      { timeout: 15000 },
    )
    .toBe(200);
}

function post(
  request: APIRequestContext,
  endpoint: string,
  origin: string,
  ip: string,
  password: string,
) {
  return request.post(endpoint, {
    headers: { origin, 'x-forwarded-for': ip },
    data: { password },
  });
}

test('a lock on one address still permits sign-in from another', async ({
  page,
}) => {
  const port = await freePort();
  const { server, password } = await startServer(port);
  const origin = `http://127.0.0.1:${port}`;
  const endpoint = origin + '/api/studio/session';
  const wrong = 'not-the-studio-password';
  const locked = '203.0.113.10';
  const other = '203.0.113.11';
  try {
    await ready(page, origin);
    const attempt = (ip: string, value: string) =>
      post(page.request, endpoint, origin, ip, value);
    for (let i = 0; i < 5; i++)
      expect((await attempt(locked, wrong)).status()).toBe(401);
    const sixth = await attempt(locked, wrong);
    expect(sixth.status()).toBe(429);
    expect(sixth.headers()['retry-after']).toBe('60');
    expect(await sixth.json()).toEqual({
      error: 'Too many attempts. Try again in a minute.',
    });
    expect((await attempt(locked, wrong)).status()).toBe(429);
    expect((await attempt(other, wrong)).status()).toBe(401);
    expect((await attempt(other, password)).status()).toBe(200);
    expect((await attempt(locked, password)).status()).toBe(429);
  } finally {
    await stopServer(server);
  }
});

test('lock delays escalate, expire and respect the shared ceiling', async () => {
  const db = createClient({ url: 'file::memory:' });
  let now = 600000000;
  try {
    await db.batch([
      ...attemptTables,
      'CREATE TABLE studio_sessions (expires INTEGER)',
    ]);
    for (const delay of [60, 300, 900, 3600, 3600]) {
      for (let i = 0; i < 5; i++)
        expect(await retryAfter(db, 'a', now)).toBe(0);
      expect(await retryAfter(db, 'a', now)).toBe(delay);
      now += delay * 1000;
      expect(await retryAfter(db, 'a', now - 1)).toBe(1);
    }
    now += 86400001;
    for (let i = 0; i < 12; i++)
      expect(await retryAfter(db, String(i), now)).toBe(0);
    expect(await retryAfter(db, 'extra', now)).toBe(60);
    expect(
      (await db.execute("SELECT ip FROM studio_attempt_ip WHERE ip='a'")).rows,
    ).toHaveLength(0);
    expect(await retryAfter(db, 'extra', now + 60000)).toBe(0);
  } finally {
    db.close();
  }
});
