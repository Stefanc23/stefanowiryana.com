import {
  clientAddress,
  throttled,
  loginMode,
  failure,
  readJson,
  sameOrigin,
  signIn,
  signOut,
} from '@/lib/studio-auth';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure('Invalid origin.', 403);
  const mode = await loginMode();
  if (!mode) return failure('Studio is not configured.', 503);
  const body = await readJson(request, 2048);
  const credential =
    body && typeof body === 'object'
      ? (body as Record<string, unknown>)[mode]
      : null;
  if (typeof credential !== 'string')
    return failure('Enter your sign-in credential.', 400);
  const result = await signIn(
    credential,
    request.headers.get('origin')!.startsWith('https://'),
    clientAddress(request),
  );
  if (result.seconds) return throttled(result.seconds);
  if (result.status !== 200)
    return failure(
      mode === 'otp'
        ? 'Invalid or already used code. Try a new code.'
        : 'The password is incorrect.',
      401,
    );
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return failure('Invalid origin.', 403);
  await signOut();
  return Response.json({ ok: true });
}
