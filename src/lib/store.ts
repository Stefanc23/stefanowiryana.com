import 'server-only';
import type { Row } from '@libsql/client';
import { connection } from 'next/server';
import { cache } from 'react';
import { portfolioSchema, type Portfolio } from './content';
import { seed } from './seed';
import { database, canPersist, sandbox } from './database';
import { sessionId } from './studio-auth';
import { baseline, baselineImage } from './baseline';
export { canPersist } from './database';

async function scope() {
  if (!sandbox) return { table: 'portfolio', id: 1 };
  const id = await sessionId();
  if (!id) throw new Error('Local Studio session expired');
  return { table: 'local_portfolio', id };
}

function parse(input: unknown) {
  return portfolioSchema.parse(JSON.parse(String(input)));
}

export const publishedSnapshot = cache(async () => {
  await connection();
  if (!canPersist)
    return { data: portfolioSchema.parse(seed), publishedAt: null };
  const id = sandbox ? await sessionId() : null;
  if (!id) return baseline();
  const db = await database();
  const {
    rows: [row],
  } = await db.execute({
    sql: 'SELECT published,published_at FROM local_portfolio WHERE id=?',
    args: [id],
  });
  return {
    data: parse(row.published),
    publishedAt: row.published_at as string | null,
  };
});

export async function published() {
  return (await publishedSnapshot()).data;
}

export async function artwork(id: string) {
  if (!canPersist || !/^[a-f0-9]{64}$/.test(id)) return;
  const session = sandbox ? await sessionId() : null;
  if (!session) return baselineImage(id);
  const db = await database();
  const {
    rows: [row],
  } = await db.execute({
    sql: 'SELECT bytes FROM local_media WHERE session=? AND id=?',
    args: [session, id],
  });
  if (!row) return;
  const { data } = await publishedSnapshot();
  const path = '/media/' + id;
  return {
    sessionOnly: true,
    bytes: row.bytes as ArrayBuffer,
    visible:
      data.profile.photo === path ||
      data.projects.some((p) => p.image === path),
  };
}

export async function saveMedia(id: string, bytes: Uint8Array) {
  const scopeId = (await scope()).id;
  const db = await database();
  await db.execute(
    sandbox
      ? {
          sql: 'INSERT OR IGNORE INTO local_media(session,id,bytes) SELECT id,?,? FROM studio_sessions WHERE id=?',
          args: [id, bytes, scopeId],
        }
      : {
          sql: 'INSERT OR IGNORE INTO media(id,bytes) VALUES(?,?)',
          args: [id, bytes],
        },
  );
}

export async function hasMedia(ids: string[]) {
  const scopeId = (await scope()).id;
  const db = await database();
  const { rows } = await db.execute({
    sql:
      'SELECT id FROM ' +
      (sandbox ? 'local_media WHERE session=? AND ' : 'media WHERE ') +
      'id IN (' +
      ids.map(() => '?').join(',') +
      ')',
    args: sandbox ? [scopeId, ...ids] : ids,
  });
  return rows.length === ids.length;
}

export async function publishedArtwork(
  id: string,
): Promise<ArrayBuffer | undefined> {
  const image = await artwork(id);
  if (image?.visible) return image.bytes;
}

const editorColumns = `revision, draft, draft <> published AS changed, previous IS NOT NULL AS can_restore,
                       saved_at, published_at`;

function readEditorRow(row: Row) {
  return {
    revision: Number(row.revision),
    data: parse(row.draft),
    changed: Boolean(row.changed),
    canRestore: Boolean(row.can_restore),
    savedAt: row.saved_at as string | null,
    publishedAt: row.published_at as string | null,
  };
}

export async function editorState() {
  const { table, id } = await scope();
  const db = await database();
  const {
    rows: [row],
  } = await db.execute({
    sql: 'SELECT ' + editorColumns + ' FROM ' + table + ' WHERE id=?',
    args: [id],
  });
  return readEditorRow(row);
}

export type EditorState = ReturnType<typeof readEditorRow>;

export async function saveRevision(
  revision: number,
  action: 'draft' | 'publish' | 'discard' | 'restore',
  data?: Portfolio,
) {
  const db = await database();
  const { table, id } = await scope();
  const now = new Date().toISOString();
  // Publish the exact version being reviewed. Restore never alters the live copy.
  const operation = {
    draft: 'draft=?',
    publish: `draft=?, published=?,
              previous=CASE WHEN published<>? THEN published ELSE previous END,
              published_at=CASE WHEN published<>? THEN ? ELSE published_at END`,
    discard: 'draft=published',
    restore: 'draft=COALESCE(previous, published)',
  }[action];
  const value = JSON.stringify(data);
  const args =
    action === 'publish'
      ? [value, value, value, value, now]
      : action === 'draft'
        ? [value]
        : [];
  const {
    rows: [row],
  } = await db.execute({
    sql:
      'UPDATE ' +
      table +
      ' SET ' +
      operation +
      ', saved_at=?, revision=revision+1 WHERE id=? AND revision=? RETURNING ' +
      editorColumns,
    args: [...args, now, id, revision],
  });
  if (row) return readEditorRow(row);
}
