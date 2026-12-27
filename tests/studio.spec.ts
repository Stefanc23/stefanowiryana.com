import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { seed } from '../src/lib/seed';

async function readPdf(buffer: Buffer) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(buffer) });
  const doc = await task.promise;
  const pages = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const text = await page.getTextContent();
      pages.push({
        text: text.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' '),
        width: viewport.width,
        links: (await page.getAnnotations()).map((a) => a.url).filter(Boolean),
      });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

async function signIn(page: Page) {
  await page.goto('/studio');
  await page
    .getByLabel('Editor password')
    .fill(process.env.PORTFOLIO_TEST_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Identity' })).toBeVisible();
}

test('studio endpoints require a session and writes require matching origin', async ({
  request,
  baseURL,
}) => {
  const headers = { origin: baseURL! };
  expect((await request.get('/api/studio/pdf')).status()).toBe(401);
  expect(
    (await request.get('/studio/preview', { maxRedirects: 0 })).status(),
  ).toBe(307);
  for (const route of ['media', 'content', 'pdf']) {
    expect(
      (
        await request.post('/api/studio/' + route, { headers, data: {} })
      ).status(),
    ).toBe(401);
  }
  expect(
    (
      await request.post('/api/studio/session', { data: { password: 'wrong' } })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post('/api/studio/session', {
        headers,
        data: { password: 'wrong' },
      })
    ).status(),
  ).toBe(401);
});

test('public PDF contains selectable text, correct links and only selected projects', async ({
  request,
}) => {
  const pdf = await request.get('/resume');
  expect(pdf.headers()['content-disposition']).toContain(seed.resume.filename);
  const pages = await readPdf(await pdf.body());
  expect(pages).toHaveLength(1);
  expect(pages[0].links).toContain(seed.profile.linkedin);
  expect(pages[0].text).toContain(seed.career[1].company);
  expect(pages[0].text).toContain(seed.projects[0].title);
  expect(pages[0].text).not.toContain(seed.projects[1].title);
});

test('custom template flows to multiple pages with working page numbers', async ({
  page,
  baseURL,
}) => {
  await signIn(page);
  const copy = structuredClone(seed);
  Object.assign(copy.resume, {
    style: 'classic',
    size: 13,
    paper: 'LETTER',
    showContact: false,
    name: 'José Nguyễn',
    headline: 'Résumé – Łódź · Ελληνικά · Україна',
  });
  copy.resume.sections.unshift({
    source: 'custom',
    title: 'Selected writing',
    body:
      'One more paragraph about project delivery. '.repeat(92) + 'Final words.',
    visible: true,
  });
  const res = await page.request.post('/api/studio/pdf', {
    headers: { origin: baseURL! },
    data: copy,
  });
  expect(res.ok()).toBeTruthy();
  const pages = await readPdf(await res.body());
  expect(pages.length).toBeGreaterThan(1);
  expect(pages[0].width).toBeCloseTo(612);
  expect(pages[0].text).toContain(copy.resume.name);
  expect(pages[0].text).toContain(copy.resume.headline);
  expect(pages[0].text).toContain('Selected writing');
  expect(pages.map((p) => p.text).join(' ')).toContain('Final words.');
  pages.forEach(({ text, links }, i) => {
    expect(text.length).toBeGreaterThan(15);
    expect(text).toContain(i + 1 + ' / ' + pages.length);
    expect(links).not.toContain(seed.profile.linkedin);
  });
  expect(
    (
      await page.request.post('/api/studio/content', {
        headers: { origin: 'https://example.invalid' },
        data: {},
      })
    ).status(),
  ).toBe(403);
});

test('an editor can preview, publish and restore a change, without leaking the draft', async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(90000);
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const seen: string[] = [];
  page.on('pageerror', (error) => seen.push(error.message));

  await signIn(page);
  const oldRevision = await page.locator('.studio-tools small').innerText();
  const revision = Number(oldRevision.match(/\d+/)?.[0]);
  const socials = {
    Instagram: 'https://instagram.com/example',
    X: 'https://x.com/example',
    YouTube: 'https://youtube.com/@example',
    Facebook: 'https://www.facebook.com/example',
    TikTok: 'https://www.tiktok.com/@example',
  };
  for (const [name, url] of Object.entries(socials)) {
    const field = page.getByLabel(name + ' URL', { exact: true });
    await expect(field).toHaveValue(
      name === 'Instagram' ? seed.profile.instagram! : '',
    );
    await field.fill(url);
  }
  await page.getByLabel('Display name').fill('New display');
  await page
    .getByLabel('portrait', { exact: true })
    .setInputFiles('public/logo.png');
  await expect(page.locator('.artwork img')).toHaveAttribute(
    'src',
    /^\/media\//,
  );
  const media = (await page.locator('.artwork img').getAttribute('src'))!;
  expect((await request.get(media)).status()).toBe(404);
  await button('Career').click();
  await page.locator('.entry-select').first().click();
  await page.getByLabel('Include this role').uncheck();
  await button('Projects').click();
  await button('Add project').click();
  await page.getByLabel('Project title').fill('New sample');
  await page.getByLabel('Category').fill('Example');
  await page.getByLabel('Year').fill('2026');
  await page.getByLabel('Project summary').fill('New description.');
  await page.getByLabel('Include this project').check();
  await expect(page.getByLabel('Page address')).toHaveValue('new-sample');
  await button('Résumé').click();
  await page.getByRole('button', { name: /Classic/ }).click();
  await page.getByLabel('Download filename').fill('New-resume.pdf');
  await page.getByLabel('Name on résumé').fill('Testing print');
  await button('Add section').click();
  await page.getByLabel('Section title').fill('Education');
  await page.getByLabel('Section text').fill('Private draft text.');
  await button('Move Education up').click();
  await button('Preview PDF').click();
  const modal = page.getByRole('dialog');
  await expect(modal.locator('canvas')).toBeVisible({ timeout: 15000 });
  await expect
    .poll(async () =>
      modal.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).width),
    )
    .toBeGreaterThan(900);
  const download = page.waitForEvent('download');
  await modal.getByText('Download PDF').click();
  expect((await download).suggestedFilename()).toBe('New-resume.pdf');
  await button('Close dialog').click();
  await button('Save draft').click();
  await expect(page.getByRole('status')).toHaveText('Draft saved');
  await expect(
    page.getByRole('link', { name: 'Preview', exact: true }),
  ).toHaveAttribute('href', '/studio/preview');
  const stale = await page.request.post('/api/studio/content', {
    headers: { origin: baseURL! },
    data: { action: 'publish', revision, data: seed },
  });
  expect(stale.status()).toBe(409);
  expect(await (await request.get('/')).text()).not.toContain('New display');
  expect((await request.get('/projects/new-sample')).status()).toBe(404);
  expect(await (await page.request.get('/studio/preview')).text()).toContain(
    'New display',
  );
  expect((await request.get(media)).status()).toBe(404);
  const pdf = await readPdf(
    await (await page.request.get('/api/studio/pdf')).body(),
  );
  const text = pdf.map((p) => p.text).join(' ');
  expect(text).toContain('Testing print');
  expect(text).toContain('Private draft text.');
  expect(text).toContain('New description.');
  expect(text).not.toContain(seed.career[0].role);
  await button('Publish').click();
  await button('Publish now').click();
  await expect(page.getByRole('status')).toHaveText('Published');
  const publishedImage = await request.get(media);
  expect(publishedImage.status()).toBe(200);
  expect(publishedImage.headers()['cache-control']).toBe(
    'private, max-age=86400, immutable',
  );
  expect((await request.get('/projects/new-sample')).status()).toBe(200);
  expect(await (await request.get('/sitemap.xml')).text()).toContain(
    '/projects/new-sample',
  );
  expect(
    (await request.get('/resume')).headers()['content-disposition'],
  ).toContain('New-resume.pdf');
  const html = await (await request.get('/')).text();
  expect(html).toContain('New display');
  const profilePage = await (await request.get('/profile')).text();
  for (const url of Object.values(socials)) {
    expect(html).toContain('href="' + url + '"');
    expect(profilePage).toContain('href="' + url + '"');
  }
  expect(html).not.toContain('Private draft text.');
  await button('Restore previous').click();
  await button('Restore draft').click();
  await expect(page.getByRole('status')).toHaveText(/Previous publication/);
  expect((await request.get('/projects/new-sample')).status()).toBe(200);
  await button('Publish').click();
  await button('Publish now').click();
  await expect(page.getByRole('status')).toHaveText('Published');
  expect((await request.get('/projects/new-sample')).status()).toBe(404);
  expect((await request.get(media)).status()).toBe(404);
  await button('Sign out').click();
  await expect(page.getByLabel('Editor password')).toBeVisible();
  expect((await page.request.get('/api/studio/pdf')).status()).toBe(401);
  expect(seen).toEqual([]);
});

test('published text alone does not expose images, and republishing preserves the previous version', async ({
  page,
  request,
  baseURL,
}) => {
  await signIn(page);
  const headers = { origin: baseURL! };
  let revision = Number(
    (await page.locator('.studio-tools small').innerText()).match(/\d+/)?.[0],
  );
  const upload = await page.request.post('/api/studio/media', {
    headers,
    data: await readFile('public/logo.png'),
  });
  expect(upload.ok()).toBeTruthy();
  const { url } = await upload.json();
  const publicImage = () => request.get(url);
  const privateImage = await page.request.get(url);
  expect(privateImage.ok()).toBeTruthy();
  expect(privateImage.headers()['cache-control']).toBe('private, no-store');

  const apply = async (action: 'publish' | 'restore', data?: typeof seed) => {
    const response = await page.request.post('/api/studio/content', {
      headers,
      data: { action, revision, data },
    });
    expect(response.status()).toBe(200);
    const state = await response.json();
    revision++;
    expect(state.revision).toBe(revision);
    return state;
  };

  const content = structuredClone(seed);
  content.profile.bio = 'Path mentioned in the biography: ' + url;
  await apply('publish', content);
  expect((await publicImage()).status()).toBe(404);

  const withCover = structuredClone(content);
  withCover.projects[0].image = url;
  const published = await apply('publish', withCover);
  expect((await publicImage()).ok()).toBeTruthy();
  const repeated = await apply('publish', withCover);
  expect(repeated.publishedAt).toBe(published.publishedAt);

  const restored = await apply('restore');
  expect(restored.data.projects[0].image).toBe(seed.projects[0].image);
  expect(restored.data.profile.bio).toBe(content.profile.bio);
  expect((await publicImage()).ok()).toBeTruthy();
  await apply('publish', restored.data);
  expect((await publicImage()).status()).toBe(404);
  await apply('publish', seed);
});

test('the résumé builder prefills editable content and generates each layout privately', async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Résumé', exact: true }).click();
  await expect(page.getByLabel('Name on résumé')).toHaveValue(
    seed.profile.name,
  );
  await page.getByRole('button', { name: /^Experience Selected/ }).click();
  const entry = page.locator('.resume-item').first();
  await entry.locator('summary').click();
  await expect(entry.getByLabel('Entry description')).toHaveValue(
    seed.career[0].summary,
  );
  await entry
    .getByLabel('Entry description')
    .fill('Tailored for the hiring team.');
  for (const layout of ['Modern', 'Classic', 'Compact', 'Editorial']) {
    await page.getByRole('button', { name: new RegExp(layout) }).click();
    await page.getByRole('button', { name: 'Preview PDF' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('dialog').getByText('Download PDF').click();
    const pdf = await readPdf(await readFile(await (await download).path()));
    expect(pdf.map((p) => p.text).join(' ')).toContain(
      'Tailored for the hiring team.',
    );
    await page.getByRole('button', { name: 'Close dialog' }).click();
  }
  expect(await (await page.request.get('/career')).text()).not.toContain(
    'Tailored for the hiring team.',
  );
  await entry.getByRole('button', { name: 'Use portfolio copy' }).click();
  await expect(entry.getByLabel('Entry description')).toHaveValue(
    seed.career[0].summary,
  );
});

test('live preview updates the draft PDF beside the editor', async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Résumé', exact: true }).click();
  const preview = page.getByLabel('Live résumé preview');
  await expect(preview.locator('canvas')).toBeVisible({ timeout: 15000 });
  const before = await preview.getByText('Download PDF').getAttribute('href');
  await page.getByLabel('Name on résumé').fill('Preview only');
  await expect(preview.getByText('Download PDF')).not.toHaveAttribute(
    'href',
    before!,
  );
  const download = page.waitForEvent('download');
  await preview.getByText('Download PDF').click();
  const pages = await readPdf(await readFile(await (await download).path()));
  expect(pages[0].text).toContain('Preview only');
});
