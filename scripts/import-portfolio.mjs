import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@libsql/client';
import { portfolioSchema } from '../src/lib/content.ts';

const url = process.env.PORTFOLIO_IMPORT_URL;
const token = process.env.PORTFOLIO_IMPORT_TOKEN;
if (!url?.startsWith('libsql://') || !token) {
  throw new Error(
    'Set private PORTFOLIO_IMPORT_URL and PORTFOLIO_IMPORT_TOKEN first.',
  );
}
const local = new DatabaseSync('.portfolio/content.db', { readOnly: true });
const row = local
  .prepare('SELECT published, published_at FROM portfolio WHERE id=1')
  .get();
if (!row) throw new Error('No local published portfolio.');
const content = portfolioSchema.parse(JSON.parse(row.published));
const images = new Set(
  [content.profile.photo, ...content.projects.map((p) => p.image)]
    .filter((p) => p.startsWith('/media/'))
    .map((p) => p.slice(7)),
);
const media = [...images].map((id) => {
  const image = local.prepare('SELECT bytes FROM media WHERE id=?').get(id);
  if (!image) throw new Error('A published image is missing locally.');
  return { id, bytes: image.bytes };
});
local.close();

const remote = createClient({ url, authToken: token });
try {
  const tables = await remote.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_litestream%' AND name NOT LIKE 'libsql_%'",
  );
  if (tables.rows.length)
    throw new Error(
      'Destination contains tables. Import stopped; inspect and back up before proceeding.',
    );
  const payload = JSON.stringify(content);
  await remote.batch(
    [
      `CREATE TABLE portfolio (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0,
      published TEXT NOT NULL, draft TEXT NOT NULL, previous TEXT, saved_at TEXT, published_at TEXT)`,
      'CREATE TABLE media (id TEXT PRIMARY KEY, bytes BLOB NOT NULL)',
      {
        sql: 'INSERT INTO portfolio(id,published,draft,published_at) VALUES(1,?,?,?)',
        args: [payload, payload, row.published_at],
      },
      ...media.map(({ id, bytes }) => ({
        sql: 'INSERT INTO media(id,bytes) VALUES(?,?)',
        args: [id, bytes],
      })),
    ],
    'write',
  );
  const check = await remote.execute(
    'SELECT published FROM portfolio WHERE id=1',
  );
  if (check.rows[0]?.published !== payload)
    throw new Error('Import verification failed.');
  console.log(
    `Imported published portfolio and ${media.length} referenced images.`,
  );
} finally {
  remote.close();
}
