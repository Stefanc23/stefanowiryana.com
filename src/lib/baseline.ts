import 'server-only';
import { createClient, type Client, type InStatement } from '@libsql/client';
import { portfolioSchema } from './content';
import { seed } from './seed';
import { database, sandbox } from './database';

const sourceUrl = process.env.PORTFOLIO_SOURCE_URL?.trim();
const sourceToken = process.env.PORTFOLIO_SOURCE_TOKEN?.trim();
let source: Client | undefined;

// Never send the source through database(), which performs schema and auth writes.
function reader() {
  if (!sandbox || (!sourceUrl && !sourceToken)) return database();
  if (!sourceUrl || (!sourceUrl.startsWith('file:') && !sourceToken))
    throw new Error(
      'Configure the portfolio source URL and read-only token together.',
    );
  return (source ??= createClient({
    url: sourceUrl,
    authToken: sourceToken || undefined,
  }));
}

async function initialized(db: Client) {
  const result = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('portfolio','media')",
  );
  return result.rows.length === 2;
}

export async function baseline() {
  const db = await reader();
  if (sandbox && !(await initialized(db)))
    return { data: portfolioSchema.parse(seed), publishedAt: null };
  const {
    rows: [row],
  } = await db.execute(
    'SELECT published,published_at FROM portfolio WHERE id=1',
  );
  return {
    data: portfolioSchema.parse(JSON.parse(String(row.published))),
    publishedAt: row.published_at as string | null,
  };
}

export async function baselineImage(id: string) {
  const db = await reader();
  if (sandbox && !(await initialized(db))) return;
  const path = '/media/' + id;
  const {
    rows: [row],
  } = await db.execute({
    sql: `SELECT media.bytes, (json_extract(portfolio.published,'$.profile.photo')=?
 OR EXISTS(SELECT 1 FROM json_each(portfolio.published,'$.projects') WHERE json_extract(value,'$.image')=?)) AS visible
 FROM media CROSS JOIN portfolio WHERE media.id=? AND portfolio.id=1 ${sandbox ? 'AND visible=1' : ''}`,
    args: [path, path, id],
  });
  if (row)
    return {
      bytes: row.bytes as ArrayBuffer,
      visible: Boolean(row.visible),
      sessionOnly: false,
    };
}

export async function initialContent(session: string): Promise<InStatement[]> {
  const { data, publishedAt } = await baseline();
  const content = JSON.stringify(data);
  const copies: InStatement[] = [
    {
      sql: 'INSERT INTO local_portfolio(id,published,draft,published_at) VALUES(?,?,?,?)',
      args: [session, content, content, publishedAt],
    },
  ];
  const paths = new Set([
    data.profile.photo,
    ...data.projects.map((p) => p.image),
  ]);
  for (const path of paths) {
    if (!path.startsWith('/media/')) continue;
    const id = path.slice(7);
    const image = await baselineImage(id);
    if (!image?.visible)
      throw new Error('Published image unavailable. Retry sign-in.');
    copies.push({
      sql: 'INSERT INTO local_media(session,id,bytes) VALUES(?,?,?)',
      args: [session, id, image.bytes],
    });
  }
  return copies;
}
