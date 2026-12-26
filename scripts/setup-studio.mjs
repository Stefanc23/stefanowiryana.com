import { randomBytes } from 'node:crypto';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

const filename = '.env.local';
const env = await readFile(filename, 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return '';
  throw error;
});

const current = process.env.STUDIO_PASSWORD || parseEnv(env).STUDIO_PASSWORD;
if (current) {
  console.log(
    current.length < 20
      ? 'The existing STUDIO_PASSWORD is too short. Replace it with a private value of at least 20 characters to enable Studio.'
      : 'A studio password already exists. It has been left unchanged.',
  );
} else {
  const password = randomBytes(30).toString('base64url');
  const base = env.replace(
    /^[ \t]*(?:export[ \t]+)?STUDIO_PASSWORD[ \t]*=.*$/gm,
    '',
  );
  await writeFile(
    filename,
    base.trimEnd() + '\nSTUDIO_PASSWORD=' + password + '\n',
    { mode: 0o600 },
  );
  await chmod(filename, 0o600);
  console.log(
    'Created STUDIO_PASSWORD in .env.local. Restart Next.js and use it at /studio.',
  );
}
