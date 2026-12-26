import {
  configured,
  failure,
  readJson,
  sameOrigin,
  signIn,
  signOut,
} from '@/lib/studio-auth';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure('Invalid origin.', 403);
  if (!configured) return failure('Studio is not configured.', 503);
  const body = await readJson(request, 2048);
  if (
    !body ||
    typeof body !== 'object' ||
    !('password' in body) ||
    typeof body.password !== 'string'
  ) {
    return failure('Enter your password.', 400);
  }
  const status = await signIn(
    body.password,
    request.headers.get('origin')!.startsWith('https://'),
  );
  if (status === 429)
    return failure('Too many attempts. Try again in a minute.', 429);
  if (status !== 200) return failure('The password is incorrect.', 401);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return failure('Invalid origin.', 403);
  await signOut();
  return Response.json({ ok: true });
}
