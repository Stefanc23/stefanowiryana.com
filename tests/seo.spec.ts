import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { siteOrigin, structuredDataId } from '../src/lib/seo';
import { seed } from '../src/lib/seed';

const origin = siteOrigin();
const twitterbot = { 'user-agent': 'Twitterbot/1.0' };
const projectPath = '/projects/' + seed.projects[0].slug;
const mainPages = ['/', '/profile', '/career', '/projects'];
const publicPaths = [
  ...mainPages,
  ...seed.projects.map(({ slug }) => '/projects/' + slug),
];

const canonical = (path: string) =>
  path === '/' ? origin : new URL(path, origin).href;
const cardPath = (path: string) =>
  path === '/' ? '/opengraph-image' : '/social' + path;

test('retired portfolio origins redirect permanently and never appear in canonicals', async ({
  request,
}) => {
  const live = 'https://www.stefanowiryana.com';
  for (const host of ['stfn.vercel.app', 'stefanowiryana.com']) {
    expect(siteOrigin('https://' + host)).toBe(live);
    for (const path of ['/', projectPath + '?ref=profile', '/sitemap.xml']) {
      const response = await request.get(path, {
        headers: { host },
        maxRedirects: 0,
      });
      expect(response.status(), host + path).toBe(308);
      expect(new URL(response.headers().location).href).toBe(live + path);
    }
  }
  for (const host of ['www.stefanowiryana.com', 'stfn-preview.vercel.app']) {
    const response = await request.get('/', {
      headers: { host },
      maxRedirects: 0,
    });
    expect(response.status(), host).toBe(200);
  }
});

test('every published page serves unique metadata, structured data and sharing artwork', async ({
  request,
  page,
}) => {
  test.setTimeout(90_000);
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const cards = new Set<string>();

  for (const path of publicPaths) {
    const response = await request.get(path, { headers: twitterbot });
    expect(response.status(), path).toBe(200);
    const metadata = await page.evaluate(
      ({ html, id }) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const head = doc.head;
        const meta = (value: string, attr = 'name') =>
          Array.from(head.querySelectorAll(`meta[${attr}="${value}"]`), (tag) =>
            tag.getAttribute('content'),
          );
        const og = (key: string) => meta('og:' + key, 'property');
        return {
          titles: Array.from(
            head.querySelectorAll('title'),
            (tag) => tag.textContent,
          ),
          descriptions: meta('description'),
          canonicals: Array.from(
            head.querySelectorAll('link[rel="canonical"]'),
            (tag) => tag.getAttribute('href'),
          ),
          manifest: head
            .querySelector('link[rel="manifest"]')
            ?.getAttribute('href'),
          robots: meta('robots'),
          og: {
            type: og('type'),
            title: og('title'),
            description: og('description'),
            url: og('url'),
            image: og('image'),
            width: og('image:width'),
            height: og('image:height'),
            alt: og('image:alt'),
          },
          twitter: {
            card: meta('twitter:card'),
            title: meta('twitter:title'),
            description: meta('twitter:description'),
            image: meta('twitter:image'),
            alt: meta('twitter:image:alt'),
          },
          headings: Array.from(
            doc.querySelectorAll('h1'),
            (tag) => tag.textContent,
          ),
          structured: Array.from(
            doc.querySelectorAll(`script#${id}[type="application/ld+json"]`),
            (tag) => tag.textContent,
          ),
        };
      },
      { html: await response.text(), id: structuredDataId },
    );

    const project = seed.projects.find(
      ({ slug }) => '/projects/' + slug === path,
    );
    const section = (path.split('/')[1] || '') as keyof typeof seed.labels;
    const name = seed.profile.displayName;
    const heading =
      project?.title ??
      (path === '/profile' ? seed.profile.name : seed.labels[section] || name);
    const title =
      path === '/'
        ? `${name} — ${seed.profile.role}`
        : `${project?.title ?? seed.labels[section]} — ${name}`;
    const canonicalUrl = canonical(path);
    const imageUrl = canonical(cardPath(path));
    expect(metadata.titles, path).toEqual([title]);
    expect(metadata.canonicals, path).toEqual([canonicalUrl]);
    expect(metadata.headings, path).toEqual([heading]);
    expect(metadata.manifest, path).toBe('/manifest.webmanifest');
    expect(metadata.robots, path).toEqual([]);

    expect(metadata.descriptions, path).toHaveLength(1);
    const description = metadata.descriptions[0]!;
    expect(description, path).not.toBe('');
    expect(description.length, path).toBeLessThanOrEqual(165);
    if (project) expect(description, path).toBe(project.summary);
    titles.add(title);
    descriptions.add(description);

    const imageAlt =
      path === '/'
        ? `${name} — ${seed.profile.role}`
        : `${project?.title ?? seed.labels[section]} — ${name}`;
    expect(metadata.og, path).toEqual({
      type: ['website'],
      title: [title],
      description: [description],
      url: [canonicalUrl],
      image: [imageUrl],
      width: ['1200'],
      height: ['630'],
      alt: [imageAlt],
    });
    expect(metadata.twitter, path).toEqual({
      card: ['summary_large_image'],
      title: [title],
      description: [description],
      image: [imageUrl],
      alt: [imageAlt],
    });

    expect(metadata.structured, path).toHaveLength(1);
    const json = JSON.parse(metadata.structured[0]!);
    const pageType =
      path === '/profile'
        ? 'ProfilePage'
        : !project && path !== '/'
          ? 'CollectionPage'
          : 'WebPage';
    expect(json).toMatchObject({ '@context': 'https://schema.org' });
    expect(json['@graph']).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ '@type': 'WebSite', url: canonical('/') }),
        expect.objectContaining({ '@type': 'Person', name: seed.profile.name }),
        expect.objectContaining({
          '@type': pageType,
          url: canonicalUrl,
          name: title,
          description,
        }),
        ...(project
          ? [
              expect.objectContaining({
                '@type': 'CreativeWork',
                name: project.title,
                url: canonicalUrl,
              }),
            ]
          : []),
      ]),
    );
    if (path !== '/') {
      const crumbPaths = ['/', '/' + section, ...(project ? [path] : [])];
      expect(json['@graph']).toContainEqual(
        expect.objectContaining({
          '@type': 'BreadcrumbList',
          itemListElement: crumbPaths.map((crumb, index) =>
            expect.objectContaining({
              position: index + 1,
              item: canonical(crumb),
            }),
          ),
        }),
      );
    }

    const card = await request.get(cardPath(path));
    expect(card.status(), path).toBe(200);
    expect(card.headers()['content-type'], path).toContain('image/png');
    const png = await card.body();
    expect(png.subarray(0, 8).toString('hex'), path).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16), path).toBe(1200);
    expect(png.readUInt32BE(20), path).toBe(630);
    expect((await sharp(png).stats()).isOpaque, path).toBe(true);
    const artwork = await sharp(png)
      .extract({ left: 800, top: 125, width: 350, height: 380 })
      .raw()
      .toBuffer();
    expect(new Set(artwork).size, path).toBeGreaterThan(24);
    cards.add(createHash('sha256').update(png).digest('hex'));
  }
  expect(titles.size).toBe(publicPaths.length);
  expect(descriptions.size).toBe(publicPaths.length);
  expect(cards.size).toBe(publicPaths.length);
});

test('crawler routes expose published URLs and legacy targets, while private and invalid paths stay out', async ({
  request,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  expect((await robots.text()).split('\n')).toEqual(
    expect.arrayContaining([
      'User-Agent: *',
      'Allow: /',
      'Disallow: /studio',
      'Disallow: /api/studio',
      `Sitemap: ${canonical('/sitemap.xml')}`,
    ]),
  );

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const sitemapUrls = Array.from(
    (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    ([, url]) => url,
  );
  expect(sitemapUrls).toEqual(publicPaths.map(canonical));

  for (const [path, expected] of [
    ['/dev', '/projects'],
    ['/site.webmanifest', '/manifest.webmanifest'],
    ['/twitter-image', '/opengraph-image'],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(308);
    expect(response.headers().location, path).toBe(expected);
  }

  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBeTruthy();
  expect(await manifest.json()).toMatchObject({
    short_name: seed.profile.displayName,
    start_url: '/',
  });

  for (const [path, status] of [
    ['/studio', 200],
    ['/studio/preview', 307],
    ['/api/studio/pdf', 401],
  ] as const) {
    const response = await request.get(path, {
      headers: twitterbot,
      maxRedirects: 0,
    });
    expect(response.status(), path).toBe(status);
    expect(response.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
    if (path === '/studio')
      expect(await response.text()).toContain(
        '<meta name="robots" content="noindex, nofollow"',
      );
  }

  for (const path of [
    '/missing-page',
    '/projects/missing-project',
    projectPath + '/extra',
  ]) {
    const response = await request.get(path, { headers: twitterbot });
    expect(response.status(), path).toBe(404);
    const html = await response.text();
    expect(html, path).toContain('<meta name="robots" content="noindex"');
    expect(html, path).not.toContain('<link rel="canonical"');
    expect(html, path).not.toContain('<meta property="og:image"');
    expect((await request.get(cardPath(path))).status(), path).toBe(404);
  }
});

test('metadata follows in-page navigation and browser history', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('portfolio.view', 'simple'),
  );
  const name = seed.profile.displayName;
  const menu = page.getByRole('navigation', { name: 'Main menu' });
  async function expectRoute(path: string, title: string) {
    await expect(page).toHaveURL(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      canonical(path),
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      canonical(path),
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      title,
    );
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
      'content',
      title,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      canonical(cardPath(path)),
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      canonical(cardPath(path)),
    );
    await expect
      .poll(async () => {
        const json = JSON.parse(
          (await page.locator(`#${structuredDataId}`).textContent())!,
        );
        return json['@graph'].some(
          (entry: { url?: string; name?: string }) =>
            entry.url === canonical(path) && entry.name === title,
        );
      })
      .toBe(true);
  }

  await page.goto('/');
  await expectRoute('/', `${name} — ${seed.profile.role}`);
  await menu.getByRole('link', { name: seed.labels.projects }).click();
  await expectRoute('/projects', `${seed.labels.projects} — ${name}`);
  await page
    .getByRole('link', { name: new RegExp(seed.projects[0].title) })
    .click();
  await expectRoute(projectPath, `${seed.projects[0].title} — ${name}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    seed.projects[0].summary,
  );
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    'content',
    seed.projects[0].summary,
  );
  await expect(
    page.locator('meta[name="twitter:description"]'),
  ).toHaveAttribute('content', seed.projects[0].summary);
  await page.goBack();
  await expectRoute('/projects', `${seed.labels.projects} — ${name}`);
  await page.goBack();
  await expectRoute('/', `${name} — ${seed.profile.role}`);
  await page.goForward();
  await expectRoute('/projects', `${seed.labels.projects} — ${name}`);
});

test('Studio search overrides reach public metadata only after publication', async ({
  page,
  request,
}) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await page.goto('/studio');
  await page
    .getByLabel('Editor password')
    .fill(process.env.PORTFOLIO_TEST_PASSWORD!);
  await button('Sign in').click();
  await expect(
    page.getByRole('heading', { name: 'Search and sharing' }),
  ).toBeVisible();

  async function fillSearchFields(
    entry: ReturnType<Page['locator']>,
    title: string,
    description: string,
  ) {
    await entry.locator('summary').click();
    await entry.getByLabel('Page title').fill(title);
    await entry.getByLabel('Search description').fill(description);
  }

  const edits = [
    ['/', 'Home page'],
    ['/profile', 'Profile page'],
    ['/career', 'Career page'],
    ['/projects', 'Project index'],
    [projectPath, 'Project detail'],
  ];
  for (const [, label] of edits.slice(0, -1)) {
    await fillSearchFields(
      page.locator('details').filter({ hasText: label }),
      `Search title for ${label}`,
      `Search description for ${label}.`,
    );
  }
  await button('Projects').click();
  await page
    .getByRole('button', { expanded: false, name: seed.projects[0].title })
    .click();
  await fillSearchFields(
    page.locator('details').filter({ hasText: 'Search and sharing' }),
    'Search title for Project detail',
    'Search description for Project detail.',
  );

  await button('Save draft').click();
  await expect(page.getByRole('status')).toHaveText('Draft saved');
  for (const [path, label] of edits) {
    expect(
      await (await request.get(path, { headers: twitterbot })).text(),
    ).not.toContain(`Search title for ${label}`);
    const preview = await page.request.get(
      '/studio/preview' + (path === '/' ? '' : path),
      { headers: twitterbot },
    );
    expect(preview.status()).toBe(200);
    expect(preview.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect(await preview.text()).not.toContain('<link rel="canonical"');
  }

  await button('Publish').click();
  await button('Publish now').click();
  await expect(page.getByRole('status')).toHaveText('Published');
  for (const [path, label] of edits) {
    const html = await (
      await request.get(path, { headers: twitterbot })
    ).text();
    expect(html).toContain(`<title>Search title for ${label}</title>`);
    expect(html).toContain(
      `<meta name="description" content="Search description for ${label}."`,
    );
    expect(html).toContain(
      `<meta property="og:title" content="Search title for ${label}"`,
    );
    expect(html).toContain(
      `<meta name="twitter:title" content="Search title for ${label}"`,
    );
  }

  await button('Restore previous').click();
  await button('Restore draft').click();
  await button('Publish').click();
  await button('Publish now').click();
  await expect(page.getByRole('status')).toHaveText('Published');
  expect(
    await (await request.get('/', { headers: twitterbot })).text(),
  ).not.toContain('Search title for Home page');
});
