import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seed } from '../src/lib/seed';

test('local Studio starts from published data and isolates each login', async ({
  request,
  playwright,
}) => {
  const dir = await mkdtemp(join(tmpdir(), 'sw-source-'));
  const path = join(dir, 'source.db');
  const db = new DatabaseSync(path);
  const id = 'a'.repeat(64);
  const data = structuredClone(seed);
  data.profile.displayName = 'Source name';
  data.profile.photo = '/media/' + id;
  db.exec(
    'CREATE TABLE portfolio(id INTEGER PRIMARY KEY,published TEXT,published_at TEXT,draft TEXT); CREATE TABLE media(id TEXT PRIMARY KEY,bytes BLOB)',
  );
  db.prepare('INSERT INTO portfolio VALUES(1,?,NULL,?)').run(
    JSON.stringify(data),
    'PRIVATE DRAFT',
  );
  db.prepare('INSERT INTO media VALUES(?,?)').run(
    id,
    await readFile('public/logo.png'),
  );
  db.close();
  const before = await readFile(path);
  const server = spawn(process.execPath, ['tests/serve.mjs', '3276'], {
    env: { ...process.env, PORTFOLIO_TEST_SOURCE: 'file:' + path },
    stdio: 'ignore',
  });
  const other = await playwright.request.newContext();
  const origin = 'http://127.0.0.1:3276';
  const headers = { origin };
  const login = async (client: typeof request) =>
    expect(
      (
        await client.post(origin + '/api/studio/session', {
          headers,
          data: { password: process.env.PORTFOLIO_TEST_PASSWORD },
        })
      ).status(),
    ).toBe(200);
  try {
    await expect
      .poll(
        () =>
          request.get(origin + '/studio').then(
            (r) => r.status(),
            () => 0,
          ),
        { timeout: 15000 },
      )
      .toBe(200);
    expect(
      (await request.get(origin + data.profile.photo)).headers()[
        'cache-control'
      ],
    ).toContain('immutable');
    await login(request);
    await login(other);
    const read = async (client: typeof request) =>
      (await client.get(origin + '/')).text();
    expect(await read(request)).toContain('Source name');
    expect(await read(request)).not.toContain('PRIVATE DRAFT');
    expect((await request.get(origin + data.profile.photo)).status()).toBe(200);
    data.profile.displayName = 'Local edit';
    const save = await request.post(origin + '/api/studio/content', {
      headers,
      data: { revision: 0, action: 'publish', data },
    });
    expect(save.status()).toBe(200);
    expect(await read(request)).toContain('Local edit');
    expect(await read(other)).not.toContain('Local edit');
    const upload = await request.post(origin + '/api/studio/media', {
      headers,
      data: await readFile('public/logo.png'),
    });
    const { url } = await upload.json();
    const uploaded = await request.get(origin + url);
    expect(uploaded.status()).toBe(200);
    expect(uploaded.headers()['cache-control']).toBe('private, no-store');
    expect(uploaded.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect((await other.get(origin + url)).status()).toBe(404);
    await request.delete(origin + '/api/studio/session', { headers });
    await login(request);
    expect(await read(request)).toContain('Source name');
    expect((await request.get(origin + url)).status()).toBe(404);
    expect((await readFile(path)).equals(before)).toBe(true);
  } finally {
    await other.dispose();
    if (server.exitCode === null) {
      const done = once(server, 'exit');
      server.kill();
      await done;
    }
    await rm(dir, { recursive: true, force: true });
  }
});
