import 'server-only';

import { createClient, type Client } from '@libsql/client';
import { mkdir } from 'node:fs/promises';

import { portfolioSchema } from './content';
import { seed } from './seed';

const configured = process.env.PORTFOLIO_DATABASE_URL?.trim();
const ephemeral = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
);
export const sandbox =
  !ephemeral &&
  (process.env.NODE_ENV === 'development' ||
    (process.env.STUDIO_LOCAL_TEST === 'true' &&
      (!configured?.startsWith('file:') ||
        !!process.env.PORTFOLIO_SOURCE_URL)));
const url = sandbox
  ? configured?.startsWith('file:')
    ? configured
    : 'file:.portfolio/content.db'
  : configured;
export const canPersist =
  !ephemeral || Boolean(url && !url.startsWith('file:'));

async function connect() {
  if (!canPersist)
    throw new Error('Configure a persistent database for this deployment.');
  if (!url || sandbox)
    await mkdir('.portfolio', { recursive: true, mode: 0o700 });
  const db = createClient({
    url: url || 'file:.portfolio/content.db',
    authToken: sandbox
      ? undefined
      : process.env.PORTFOLIO_DATABASE_TOKEN || undefined,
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
        ...(sandbox
          ? [
              `CREATE TABLE IF NOT EXISTS local_portfolio (
         id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0,
         published TEXT NOT NULL, draft TEXT NOT NULL, previous TEXT,
         saved_at TEXT, published_at TEXT)`,
              `CREATE TABLE IF NOT EXISTS local_media (session TEXT, id TEXT, bytes BLOB NOT NULL, PRIMARY KEY(session,id))`,
              `CREATE TRIGGER IF NOT EXISTS discard_session AFTER DELETE ON studio_sessions BEGIN
          DELETE FROM local_portfolio WHERE id=old.id;
          DELETE FROM local_media WHERE session=old.id;
        END`,
              `CREATE TRIGGER IF NOT EXISTS move_session AFTER UPDATE OF id ON studio_sessions BEGIN
          UPDATE local_portfolio SET id=new.id WHERE id=old.id;
          UPDATE local_media SET session=new.id WHERE session=old.id;
        END`,
            ]
          : []),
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
