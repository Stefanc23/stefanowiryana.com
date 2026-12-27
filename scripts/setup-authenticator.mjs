import { randomBytes } from 'node:crypto';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { Secret } from 'otpauth';

const filename = '.env.local';
let env = await readFile(filename, 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return '';
  throw error;
});
const values = parseEnv(env);
const additions = [];
if (!values.STUDIO_TOTP_SECRET) {
  additions.push('STUDIO_TOTP_SECRET=' + new Secret({ size: 20 }).base32);
}
if (!values.STUDIO_ENCRYPTION_KEY) {
  additions.push('STUDIO_ENCRYPTION_KEY=' + randomBytes(32).toString('hex'));
}
if (additions.length) {
  const keys = additions.map((line) => line.split('=')[0]);
  env = env.split('\n').filter((line) => !keys.some((key) =>
    new RegExp('^\\s*(?:export\\s+)?' + key + '\\s*=').test(line)
  )).join('\n').trimEnd() + '\n' + additions.join('\n') + '\n';
  await writeFile(filename, env, { mode: 0o600 });
  await chmod(filename, 0o600);
}
console.log('Authenticator settings are in .env.local. Existing keys were preserved. Keep them private.');
