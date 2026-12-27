import 'server-only';

import { createClient, type Client, type Row } from '@libsql/client';
import { mkdir } from 'node:fs/promises';
import { connection } from 'next/server';
import { cache } from 'react';

import { portfolioSchema, type Portfolio } from './content';
import { seed } from './seed';

const url = process.env.PORTFOLIO_DATABASE_URL?.trim();
const ephemeral = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
);
export const canPersist =
  !ephemeral || Boolean(url && !url.startsWith('file:'));

async function connect() {
  if (!canPersist)
    throw new Error('Configure a persistent database for this deployment.');
  if (!url) await mkdir('.portfolio', { recursive: true, mode: 0o700 });
  const db = createClient({
    url: url || 'file:.portfolio/content.db',
    authToken: process.env.PORTFOLIO_DATABASE_TOKEN || undefined,
  });
  try {
    const content = JSON.stringify(portfolioSchema.parse(seed));
    await db.batch(
      [
        `CREATE TABLE IF NOT EXISTS portfolio (
        id INTEGER PRIMARY KEY CHECK(id = 1), revision INTEGER NOT NULL DEFAULT 0,
        published TEXT NOT NULL, draft TEXT NOT NULL, previous TEXT,
        saved_at TEXT, published_at TEXT
      )`,
        `CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, bytes BLOB NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS studio_sessions (id TEXT PRIMARY KEY, expires INTEGER NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS studio_authenticator (id INTEGER PRIMARY KEY CHECK(id=1), encrypted TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS studio_codes (key_id TEXT PRIMARY KEY, counter INTEGER NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS studio_attempts (minute INTEGER PRIMARY KEY, attempts INTEGER NOT NULL)`,
        {
          sql: 'INSERT OR IGNORE INTO portfolio(id,published,draft) VALUES(1,?,?)',
          args: [content, content],
        },
      ],
      'write',
    );
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

let pending: Promise<Client> | undefined;
export function database() {
  return (pending ??= connect().catch((error) => {
    pending = undefined;
    throw error;
  }));
}

function parse(input: unknown) {
  return portfolioSchema.parse(JSON.parse(String(input)));
}

export const publishedSnapshot = cache(async () => {
  await connection();
  if (!canPersist)
    return { data: portfolioSchema.parse(seed), publishedAt: null };
  const db = await database();
  const {
    rows: [row],
  } = await db.execute(
    'SELECT published, published_at FROM portfolio WHERE id=1',
  );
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
  const path = '/media/' + id;
  const db = await database();
  const {
    rows: [row],
  } = await db.execute({
    sql: `SELECT media.bytes,
      json_extract(portfolio.published, '$.profile.photo') = ?
      OR EXISTS (
        SELECT 1 FROM json_each(portfolio.published, '$.projects')
        WHERE json_extract(value, '$.image') = ?
      ) AS visible
      FROM media CROSS JOIN portfolio WHERE media.id=? AND portfolio.id=1`,
    args: [path, path, id],
  });
  if (row)
    return { bytes: row.bytes as ArrayBuffer, visible: Boolean(row.visible) };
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
  const db = await database();
  const {
    rows: [row],
  } = await db.execute(
    'SELECT ' + editorColumns + ' FROM portfolio WHERE id=1',
  );
  return readEditorRow(row);
}

export type EditorState = ReturnType<typeof readEditorRow>;

export async function saveRevision(
  revision: number,
  action: 'draft' | 'publish' | 'discard' | 'restore',
  data?: Portfolio,
) {
  const db = await database();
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
      'UPDATE portfolio SET ' +
      operation +
      ', saved_at=?, revision=revision+1 WHERE id=1 AND revision=? RETURNING ' +
      editorColumns,
    args: [...args, now, revision],
  });
  if (row) return readEditorRow(row);
}
