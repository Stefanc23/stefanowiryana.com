import { z } from 'zod';
import { portfolioSchema } from '@/lib/content';
import { saveRevision, database } from '@/lib/store';
import { failure, guard, readJson } from '@/lib/studio-auth';

const operation = z.object({
  action: z.enum(['draft', 'publish', 'discard', 'restore']),
  revision: z.number().int().nonnegative(),
  data: z.unknown().optional(),
});

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  const parsed = operation.safeParse(await readJson(request));
  if (!parsed.success) return failure('Invalid or oversized edit.', 400);
  const { action, revision } = parsed.data;
  let content;
  if (action === 'draft' || action === 'publish') {
    const result = portfolioSchema.safeParse(parsed.data.data);
    if (!result.success) {
      const issue = result.error.issues[0];
      const path = issue.path
        .map((key) => (typeof key === 'number' ? String(key + 1) : String(key)))
        .join(' / ');
      return failure(path + ' — ' + issue.message, 422);
    }
    content = result.data;
    const ids = Array.from(
      new Set(
        [content.profile.photo, ...content.projects.map((p) => p.image)]
          .filter((url) => url.startsWith('/media/'))
          .map((url) => url.slice(7)),
      ),
    );
    if (ids.length) {
      const db = await database();
      const media = await db.execute({
        sql:
          'SELECT id FROM media WHERE id IN (' +
          ids.map(() => '?').join(',') +
          ')',
        args: ids,
      });
      if (media.rows.length !== ids.length)
        return failure('A selected image is missing. Upload it again.', 422);
    }
  }
  const updated = await saveRevision(revision, action, content);
  if (!updated) {
    return failure(
      'Another editor saved a newer revision. Reload before publishing. Your edits are still in this tab.',
      409,
    );
  }
  return Response.json(updated, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
