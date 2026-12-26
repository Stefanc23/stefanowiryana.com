import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { failure, signedIn } from '@/lib/studio-auth';

export async function GET() {
  if (!(await signedIn())) return failure('Please sign in.', 401);
  const file = join(
    process.cwd(),
    'node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
  );
  return new Response(new Uint8Array(await readFile(file)), {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'private, no-cache',
    },
  });
}
