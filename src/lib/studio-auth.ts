import 'server-only';

import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { cookies } from 'next/headers';
import { canPersist, database } from './store';

const cookieName = 'sw_studio';
const lifetime = 8 * 60 * 60;
const secret = process.env.STUDIO_PASSWORD ?? '';
export const configured = canPersist && secret.length >= 20;

function tokenId(token: string) {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export async function signedIn() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!configured || !token || !/^[\w-]{43}$/.test(token)) return false;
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
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' &&
          (loopback || process.env.NODE_ENV === 'development')))
    );
  } catch {
    return false;
  }
}

export async function signIn(password: string, secure: boolean) {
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
  if (!configured || !timingSafeEqual(hash(password), hash(secret))) return 401;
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
  if (token && configured) {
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
