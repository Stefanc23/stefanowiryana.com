import 'server-only';

import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { TOTP } from 'otpauth';
import { cookies, headers } from 'next/headers';
import { canPersist, database } from './store';

const cookieName = 'sw_studio';
const lifetime = 8 * 60 * 60;
const seed = process.env.STUDIO_TOTP_SECRET?.trim().toUpperCase() ?? '';
const otp = /^[A-Z2-7]{32}$/.test(seed)
  ? new TOTP({ secret: seed, period: 30, digits: 6 })
  : null;
const password = process.env.STUDIO_PASSWORD ?? '';
const secret = otp ? seed : password;
const localTest =
  !seed &&
  process.env.STUDIO_LOCAL_TEST === 'true' &&
  password.length >= 20 &&
  !process.env.VERCEL &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME &&
  (!process.env.PORTFOLIO_DATABASE_URL ||
    process.env.PORTFOLIO_DATABASE_URL.startsWith('file:'));
export async function loginMode() {
  if (!canPersist) return null;
  if (otp) return 'otp';
  const host = (await headers()).get('host') ?? '';
  return localTest && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)
    ? 'password'
    : null;
}

function tokenId(token: string) {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export async function signedIn() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !(await loginMode()) || !/^[\w-]{43}$/.test(token))
    return false;
  const db = await database();
  const session = await db.execute({
    sql: 'SELECT id FROM studio_sessions WHERE id=? AND expires>?',
    args: [tokenId(token), Date.now()],
  });
  return session.rows.length === 1;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const url = new URL(origin);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    return (
      url.host === request.headers.get('host') &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && loopback))
    );
  } catch {
    return false;
  }
}

export async function signIn(value: string, secure: boolean) {
  const db = await database();
  const minute = Math.floor(Date.now() / 60000);
  const operations = await db.batch(
    [
      { sql: 'DELETE FROM studio_attempts WHERE minute<?', args: [minute] },
      {
        sql: 'DELETE FROM studio_sessions WHERE expires<=?',
        args: [Date.now()],
      },
      {
        sql: `INSERT INTO studio_attempts VALUES(?,1)
      ON CONFLICT(minute) DO UPDATE SET attempts=attempts+1 RETURNING attempts`,
        args: [minute],
      },
    ],
    'write',
  );
  if (Number(operations[2].rows[0].attempts) > 12) return 429;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  const mode = await loginMode();
  if (!mode) return 401;
  if (otp) {
    const now = Date.now();
    if (!/^\d{6}$/.test(value)) return 401;
    const delta = otp.validate({ token: value, timestamp: now, window: 1 });
    if (delta === null) return 401;
    // A single conditional write consumes this time step across all instances.
    const used = await db.execute({
      sql: 'INSERT INTO studio_codes (key_id,counter) VALUES (?,?) ON CONFLICT(key_id) DO UPDATE SET counter=excluded.counter WHERE studio_codes.counter<excluded.counter',
      args: [tokenId('otp-counter'), Math.floor(now / 30000) + delta],
    });
    if (used.rowsAffected !== 1) return 401;
  } else if (!timingSafeEqual(hash(value), hash(password))) return 401;
  const token = randomBytes(32).toString('base64url');
  await db.execute({
    sql: 'INSERT INTO studio_sessions(id,expires) VALUES(?,?)',
    args: [tokenId(token), Date.now() + lifetime * 1000],
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    maxAge: lifetime,
    path: '/',
  });
  return 200;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token && (await loginMode())) {
    const db = await database();
    await db.execute({
      sql: 'DELETE FROM studio_sessions WHERE id=?',
      args: [tokenId(token)],
    });
  }
  jar.delete(cookieName);
}

export function failure(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function guard(request: Request) {
  if (!sameOrigin(request))
    return failure('This request must come from Studio.', 403);
  if (!(await signedIn()))
    return failure('Sign in again in another tab, then retry.', 401);
}

export async function readBytes(request: Request, limit: number) {
  if (Number(request.headers.get('content-length')) > limit || !request.body)
    return null;
  const reader = request.body.getReader();
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readJson(
  request: Request,
  limit = 750_000,
): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return null;
  const bytes = await readBytes(request, limit);
  if (!bytes) return null;
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    return null;
  }
}
