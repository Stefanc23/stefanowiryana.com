import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createClient } from '@libsql/client';
import sharp from 'sharp';
import { portfolioSchema } from '../src/lib/content.ts';

const url = process.env.PORTFOLIO_SOURCE_URL;
const token = process.env.PORTFOLIO_IMPORT_TOKEN;
if (!url?.startsWith('libsql://') || !token)
  throw new Error('Temporary import configuration is missing.');
const bytes = await readFile('public/art/stefano.webp');
if ((await sharp(bytes).metadata()).format !== 'webp')
  throw new Error('Invalid profile image.');
const id = createHash('sha256').update(bytes).digest('hex');
const db = createClient({ url, authToken: token });
const tx = await db.transaction('write');
try {
  const {
    rows: [row],
  } = await tx.execute('SELECT published,draft FROM portfolio WHERE id=1');
  if (!row)
    throw new Error(
      'Portfolio must be initialized before migrating its image.',
    );
  const published = portfolioSchema.parse(JSON.parse(row.published));
  if (published.profile.photo !== '/art/stefano.webp') {
    await tx.commit();
  } else {
    const draft = portfolioSchema.parse(JSON.parse(row.draft));
    published.profile.photo = '/media/' + id;
    if (draft.profile.photo === '/art/stefano.webp')
      draft.profile.photo = published.profile.photo;
    await tx.execute({
      sql: 'INSERT OR IGNORE INTO media(id,bytes) VALUES(?,?)',
      args: [id, bytes],
    });
    await tx.execute({
      sql: 'UPDATE portfolio SET published=?,draft=?,revision=revision+1 WHERE id=1',
      args: [JSON.stringify(published), JSON.stringify(draft)],
    });
    await tx.commit();
    console.log('Published profile image stored in Studio media.');
  }
} finally {
  tx.close();
  db.close();
}
