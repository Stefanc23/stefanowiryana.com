import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const port = 3274;
const baseURL = 'http://127.0.0.1:' + port;
const password = (process.env.PORTFOLIO_TEST_PASSWORD ??=
  randomBytes(24).toString('base64url'));

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
      args: [
        '--enable-unsafe-swiftshader',
        '--use-angle=swiftshader',
        '--disable-dev-shm-usage',
      ],
    },
    trace: 'off',
  },
  webServer: {
    command: 'node tests/serve.mjs ' + port,
    url: baseURL + '/studio',
    reuseExistingServer: false,
    env: { PORTFOLIO_TEST_PASSWORD: password },
    gracefulShutdown: { signal: 'SIGTERM', timeout: 6000 },
  },
});
