import { randomBytes } from 'node:crypto';
import { Secret } from 'otpauth';
import { writeFile } from 'node:fs/promises';

const secret = new Secret({ size: 20 });
await writeFile(
  '.env.authenticator.local',
  'STUDIO_TOTP_SECRET=' + secret.base32 + '\n',
  { mode: 0o600, flag: 'wx' },
).catch((error) => {
  if (error.code !== 'EEXIST') throw error;
  console.log('An existing enrollment file was preserved.');
});
console.log(
  'Use the key in .env.authenticator.local in your authenticator and your hosting secret manager. Never share the file.',
);

await writeFile(
  '.env.studio-key.local',
  'STUDIO_ENCRYPTION_KEY=' + randomBytes(32).toString('hex') + '\n',
  { mode: 0o600, flag: 'wx' },
).catch((error) => {
  if (error.code !== 'EEXIST') throw error;
});
console.log(
  'Keep .env.studio-key.local private. Set its value in the hosting secret manager to enable rotation.',
);
