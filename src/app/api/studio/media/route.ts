import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { failure, guard, readBytes } from '@/lib/studio-auth';
import { database } from '@/lib/store';

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const bytes = await readBytes(request, 4_000_000);
  if (!bytes) return failure('Choose an image smaller than 4 MB.', 413);
  let webp;
  try {
    const source = sharp(bytes, { limitInputPixels: 25_000_000 });
    const metadata = await source.metadata();
    if (
      !['jpeg', 'webp', 'png'].includes(metadata.format) ||
      (metadata.pages ?? 1) > 1
    ) {
      return failure('Choose a still JPEG, PNG or WebP image.', 415);
    }
    webp = await source
      .rotate()
      .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 87 })
      .toBuffer();
  } catch {
    return failure(
      'Choose a valid JPEG, PNG or WebP up to 25 megapixels.',
      415,
    );
  }
  const id = createHash('sha256').update(webp).digest('hex');
  const db = await database();
  await db.execute({
    sql: 'INSERT OR IGNORE INTO media (id,bytes) VALUES (?,?)',
    args: [id, webp],
  });
  return Response.json({ url: '/media/' + id });
}
