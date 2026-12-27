import type { Metadata } from 'next';
import type { ScreenContent } from './content';
import type { PublicRoute } from './routes';

const defaultOrigin = 'https://www.stefanowiryana.com';
const redirectedHosts = ['stefanowiryana.com', 'stfn.vercel.app'];
const localHosts = ['localhost', '127.0.0.1', '[::1]'];

export function siteOrigin(configured = process.env.NEXT_PUBLIC_SITE_URL) {
  const url = URL.parse(configured?.trim() || defaultOrigin);

  if (
    url &&
    (url.protocol === 'https:' ||
      (url.protocol === 'http:' && localHosts.includes(url.hostname))) &&
    !url.username &&
    !url.password &&
    url.pathname === '/' &&
    !url.search &&
    !url.hash
  ) {
    // Older deployments have the apex configured as NEXT_PUBLIC_SITE_URL.
    // Canonicals, social cards and sitemaps must all use the final host.
    return redirectedHosts.includes(url.hostname) ? defaultOrigin : url.origin;
  }
  return defaultOrigin;
}

export const cardSize = { width: 1200, height: 630 };
export const structuredDataId = 'portfolio-structured-data';

export function pageUrl(path: string, origin: string) {
  // Next normalizes an absolute homepage URL to the origin in metadata.
  return path === '/' ? origin : new URL(path, origin).href;
}

function fitDescription(raw: string) {
  const plain = raw.replace(/\s+/g, ' ').trim();
  const limit = 165;
  const characters = Array.from(plain);
  if (characters.length <= limit) return plain;

  const excerpt = characters.slice(0, limit - 1).join('');
  const lastSpace = excerpt.lastIndexOf(' ');
  return (
    (lastSpace > excerpt.length * 0.8 ? excerpt.slice(0, lastSpace) : excerpt) +
    '…'
  );
}

function defaultDescription(content: ScreenContent, route: PublicRoute) {
  const { profile, labels, career, projects } = content;
  if (route.project) return fitDescription(route.project.summary);
  if (route.panel === 'profile')
    return fitDescription(profile.bio.split(/\n\s*\n/)[0]);
  if (route.panel === 'career') {
    const roles = career
      .slice(0, 2)
      .map((job) => `${job.role} at ${job.company}`);
    return fitDescription(
      [labels.career + ' — ' + profile.displayName, ...roles].join('. ') + '.',
    );
  }
  if (route.panel === 'projects') {
    const titles = projects.slice(0, 3).map(({ title }) => title);
    return fitDescription(
      [labels.projects + ' by ' + profile.displayName, ...titles].join('. ') +
        '.',
    );
  }
  return fitDescription(
    `${profile.displayName}, ${profile.role} in ${profile.location}. Browse career experience and selected projects.`,
  );
}

export function pageSeo(
  content: ScreenContent,
  route: PublicRoute,
  origin: string,
) {
  const { profile } = content;
  const override = route.project
    ? route.project.seo
    : profile.seo?.[route.panel ?? 'home'];
  const heading =
    route.project?.title ??
    (route.panel ? content.labels[route.panel] : profile.displayName);
  const title = override?.title?.replace(/\s+/g, ' ').trim() || route.title;
  const description =
    override?.description?.replace(/\s+/g, ' ').trim() ||
    defaultDescription(content, route);
  const url = pageUrl(route.path, origin);
  const image = {
    url: new URL(
      route.path === '/' ? '/opengraph-image' : '/social' + route.path,
      origin,
    ).href,
    alt:
      route.path === '/'
        ? profile.displayName + ' — ' + profile.role
        : heading + ' — ' + profile.displayName,
    type: 'image/png',
    ...cardSize,
  };

  return { title, description, url, image, heading };
}

type PageSeo = ReturnType<typeof pageSeo>;

export function pageMetadata(content: ScreenContent, seo: PageSeo): Metadata {
  const { title, description, url, image } = seo;
  return {
    title,
    description,
    authors: [
      { name: content.profile.name, url: new URL('/profile', url).href },
    ],
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: content.profile.displayName,
      title,
      description,
      url,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export function structuredData(
  content: ScreenContent,
  route: PublicRoute,
  seo: PageSeo,
) {
  const { profile, labels, projects } = content;
  const { panel, project } = route;
  const origin = new URL(seo.url).origin;
  const url = (path: string) => pageUrl(path, origin);
  const siteId = url('/#website');
  const personId = url('/profile#person');
  const pageId = seo.url + '#webpage';
  const workId = seo.url + '#project';
  const breadcrumbId = seo.url + '#breadcrumb';
  const profiles = [
    profile.linkedin,
    profile.github,
    profile.instagram,
    profile.x,
    profile.youtube,
    profile.facebook,
    profile.tiktok,
  ].filter(Boolean);
  const pageType =
    panel === 'profile'
      ? 'ProfilePage'
      : panel && !project
        ? 'CollectionPage'
        : 'WebPage';
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebSite',
      '@id': siteId,
      url: url('/'),
      name: profile.displayName,
      inLanguage: 'en',
      publisher: { '@id': personId },
    },
    {
      '@type': 'Person',
      '@id': personId,
      url: url('/profile'),
      name: profile.name,
      alternateName:
        profile.displayName === profile.name ? undefined : profile.displayName,
      jobTitle: profile.role,
      description: profile.bio,
      image: profile.photo ? url(profile.photo) : undefined,
      sameAs: profiles.length ? profiles : undefined,
      knowsAbout: profile.skills.length ? profile.skills : undefined,
    },
    {
      '@type': pageType,
      '@id': pageId,
      url: seo.url,
      name: seo.title,
      description: seo.description,
      inLanguage: 'en',
      isPartOf: { '@id': siteId },
      about: { '@id': project ? workId : personId },
      breadcrumb: panel ? { '@id': breadcrumbId } : undefined,
      mainEntity: project
        ? { '@id': workId }
        : !panel || panel === 'profile'
          ? { '@id': personId }
          : undefined,
    },
  ];

  if (panel) {
    const crumbs = [
      { name: 'Home', item: url('/') },
      { name: labels[panel], item: url('/' + panel) },
      ...(project ? [{ name: project.title, item: seo.url }] : []),
    ];
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': breadcrumbId,
      itemListElement: crumbs.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        ...item,
      })),
    });
  }

  if (project) {
    graph.push({
      '@type': 'CreativeWork',
      '@id': workId,
      url: seo.url,
      name: project.title,
      description: project.summary,
      genre: project.category,
      keywords: project.stack.length ? project.stack : undefined,
      image: url(project.image || '/art/models/' + project.visual + '.webp'),
      mainEntityOfPage: { '@id': pageId },
    });
  } else if (panel === 'projects' && projects.length) {
    graph.push({
      '@type': 'ItemList',
      '@id': seo.url + '#project-list',
      mainEntityOfPage: { '@id': pageId },
      itemListElement: projects.map(({ title, slug }, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: title,
        url: url('/projects/' + slug),
      })),
    });
  }

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');
}
