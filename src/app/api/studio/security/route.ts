import { z } from 'zod';
import {
  clientAddress,
  throttled,
  failure,
  guard,
  readJson,
  rotate,
} from '@/lib/studio-auth';

const code = z.string().regex(/^\d{6}$/);
const requestSchema = z.object({
  currentCode: code,
  next: z.string().regex(/^[A-Z2-7]{32}$/),
  newCode: code,
});

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const parsed = requestSchema.safeParse(await readJson(request, 1024));
  if (!parsed.success) return failure('Enter both six-digit codes.', 400);
  const { currentCode, next, newCode } = parsed.data;
  const result = await rotate(
    currentCode,
    next,
    newCode,
    clientAddress(request),
  );
  if (result.seconds) return throttled(result.seconds);
  if (result.status === 400)
    return failure(
      'Check both accounts and try fresh codes. A sign-in code cannot be reused.',
      result.status,
    );
  if (result.status !== 200)
    return failure(
      'Authenticator changes are unavailable. Check your session and server settings.',
      result.status,
    );
  return new Response(null, { status: 204 });
}
