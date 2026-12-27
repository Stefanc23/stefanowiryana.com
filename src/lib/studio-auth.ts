import 'server-only';
import { retryAfter } from './studio-limit';

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { isIP } from 'node:net';
import { TOTP } from 'otpauth';
import { cookies, headers } from 'next/headers';
import { canPersist, database, sandbox } from './database';
import { initialContent } from './baseline';

const cookieName = 'sw_studio';
const lifetime = 8 * 60 * 60;
const seed = process.env.STUDIO_TOTP_SECRET?.trim().toUpperCase() ?? '';
const validSeed = /^[A-Z2-7]{32}$/;
const hex = process.env.STUDIO_ENCRYPTION_KEY?.trim() ?? '';
const wrappingKey = /^[a-f0-9]{64}$/i.test(hex)
  ? Buffer.from(hex, 'hex')
  : null;
export const canRotate = !!wrappingKey;

function seal(value: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, 'ascii'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

async function activeSeed() {
  const db = await database();
  const { rows } = await db.execute(
    'SELECT encrypted FROM studio_authenticator WHERE id=1',
  );
  if (!rows.length) return seed;
  // A missing or changed wrapping key must never reactivate the bootstrap login.
  if (!wrappingKey) return null;
  try {
    const data = Buffer.from(String(rows[0].encrypted), 'base64');
    const cipher = createDecipheriv(
      'aes-256-gcm',
      wrappingKey,
      data.subarray(0, 12),
    );
    cipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([
      cipher.update(data.subarray(28)),
      cipher.final(),
    ]).toString('ascii');
  } catch {
    return null;
  }
}
const password = process.env.STUDIO_PASSWORD ?? '';

const localTest =
  !seed &&
  process.env.STUDIO_LOCAL_TEST === 'true' &&
  password.length >= 20 &&
  !process.env.VERCEL &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME &&
  (!process.env.PORTFOLIO_DATABASE_URL ||
    process.env.PORTFOLIO_DATABASE_URL.startsWith('file:'));
async function credential() {
  if (!canPersist) return null;
  const current = await activeSeed();
  if (current === null) return null;
  if (current)
    return validSeed.test(current)
      ? { mode: 'otp' as const, secret: current }
      : null;
  const host = (await headers()).get('host') ?? '';
  return localTest && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)
    ? { mode: 'password' as const, secret: password }
    : null;
}
export async function loginMode() {
  return (await credential())?.mode ?? null;
}

function tokenId(token: string, secret: string) {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export async function signedIn() {
  return Boolean(await sessionId());
}
export async function sessionId() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[\w-]{43}$/.test(token)) return false;
  const auth = await credential();
  if (!auth) return false;
  const db = await database();
  const session = await db.execute({
    sql: sandbox
      ? 'SELECT id FROM studio_sessions JOIN local_portfolio USING(id) WHERE id=? AND expires>?'
      : 'SELECT id FROM studio_sessions WHERE id=? AND expires>?',
    args: [tokenId(token, auth.secret), Date.now()],
  });
  return session.rows[0]?.id as string | undefined;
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

// Only trust the platform's address header in hosted Studio. The loopback
// test server simulates distinct addresses without a proxy.
export function clientAddress(request: Request) {
  const raw = process.env.VERCEL
    ? request.headers.get('x-vercel-forwarded-for')
    : localTest
      ? request.headers.get('x-forwarded-for')
      : null;
  const address = raw?.trim() ?? '';
  const family = isIP(address);
  const key =
    family === 6 && !address.includes('%')
      ? new URL('http://[' + address + ']').hostname
      : family === 4
        ? address
        : 'unknown';
  return createHmac('sha256', wrappingKey ?? (seed || password))
    .update('studio-attempt:' + key)
    .digest('hex');
}

export function throttled(seconds: number) {
  const response = failure(
    seconds > 60
      ? 'Too many attempts. Try again later.'
      : 'Too many attempts. Try again in a minute.',
    429,
  );
  response.headers.set('Retry-After', String(seconds));
  return response;
}

function consume(secret: string, value: string) {
  const now = Date.now();
  if (!/^\d{6}$/.test(value)) return null;
  const delta = new TOTP({ secret }).validate({
    token: value,
    timestamp: now,
    window: 1,
  });
  if (delta === null) return null;
  return {
    sql: 'INSERT INTO studio_codes (key_id,counter) VALUES (?,?) ON CONFLICT(key_id) DO UPDATE SET counter=excluded.counter WHERE studio_codes.counter<excluded.counter',
    args: [tokenId('otp-counter', secret), Math.floor(now / 30000) + delta],
  };
}

export async function rotate(
  currentCode: string,
  next: string,
  newCode: string,
  ip: string,
) {
  const token = (await cookies()).get(cookieName)?.value;
  const auth = await credential();
  if (!token || auth?.mode !== 'otp' || !wrappingKey) return { status: 403 };
  const seconds = await retryAfter(await database(), ip);
  if (seconds) return { status: 429 as const, seconds };
  if (!validSeed.test(next) || next === auth.secret || next === seed)
    return { status: 400 };
  const oldStep = consume(auth.secret, currentCode);
  const newStep = consume(next, newCode);
  if (!oldStep || !newStep) return { status: 400 };
  const db = await database();
  const tx = await db.transaction('write');
  try {
    // Recheck and migrate this session under the same lock as both replay counters.
    const id = tokenId(token, next);
    const moved = await tx.execute({
      sql: 'UPDATE studio_sessions SET id=? WHERE id=? AND expires>?',
      args: [id, tokenId(token, auth.secret), Date.now()],
    });
    if (!moved.rowsAffected) return { status: 401 };
    if (
      !(await tx.execute(oldStep)).rowsAffected ||
      !(await tx.execute(newStep)).rowsAffected
    )
      return { status: 400 };
    await tx.execute({
      sql: 'INSERT OR REPLACE INTO studio_authenticator(id,encrypted) VALUES(1,?)',
      args: [seal(next, wrappingKey)],
    });
    await tx.execute({
      sql: 'DELETE FROM studio_sessions WHERE id<>?',
      args: [id],
    });
    await tx.execute({
      sql: 'DELETE FROM studio_attempt_ip WHERE ip=?',
      args: [ip],
    });
    await tx.commit();
    return { status: 200 };
  } finally {
    tx.close();
  }
}

export async function signIn(value: string, secure: boolean, ip: string) {
  const seconds = await retryAfter(await database(), ip);
  if (seconds) return { status: 429 as const, seconds };
  const auth = await credential();
  if (!auth) return { status: 401 };
  const db = await database();
  const hash = (value: string) => createHash('sha256').update(value).digest();
  if (auth.mode === 'otp') {
    const step = consume(auth.secret, value);
    if (!step || !(await db.execute(step)).rowsAffected) return { status: 401 };
  } else if (!timingSafeEqual(hash(value), hash(password)))
    return { status: 401 };
  const token = randomBytes(32).toString('base64url');
  const id = tokenId(token, auth.secret);
  const snapshot = sandbox ? await initialContent(id) : [];
  await db.batch(
    [
      {
        sql: 'INSERT INTO studio_sessions(id,expires) VALUES(?,?)',
        args: [id, Date.now() + lifetime * 1000],
      },
      { sql: 'DELETE FROM studio_attempt_ip WHERE ip=?', args: [ip] },
      ...snapshot,
    ],
    'write',
  );
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    maxAge: sandbox ? undefined : lifetime,
    path: '/',
  });
  return { status: 200 };
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  const auth = await credential();
  if (token && auth) {
    const db = await database();
    await db.execute({
      sql: 'DELETE FROM studio_sessions WHERE id=?',
      args: [tokenId(token, auth.secret)],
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
