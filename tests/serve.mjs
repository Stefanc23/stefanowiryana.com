import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const directory = await mkdtemp(join(tmpdir(), 'sw-portfolio-test-'));
const child = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'start',
    '--hostname',
    '127.0.0.1',
    '--port',
    process.argv[2],
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      VERCEL: '',
      AWS_LAMBDA_FUNCTION_NAME: '',
      STUDIO_LOCAL_TEST: 'true',
      STUDIO_TOTP_SECRET: process.env.PORTFOLIO_TEST_TOTP || '',
      STUDIO_PASSWORD: process.env.PORTFOLIO_TEST_PASSWORD,
      PORTFOLIO_DATABASE_URL: 'file:' + join(directory, 'test.db'),
      PORTFOLIO_DATABASE_TOKEN: '',
      PORTFOLIO_SOURCE_URL: process.env.PORTFOLIO_TEST_SOURCE || '',
      PORTFOLIO_SOURCE_TOKEN: '',
    },
  },
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => child.kill(signal));
child.once('exit', async (code) => {
  await rm(directory, { recursive: true, force: true });
  process.exitCode = code ?? 0;
});
