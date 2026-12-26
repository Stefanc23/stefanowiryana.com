import type { MetadataRoute } from 'next';
import { panels } from '@/lib/routes';
import { pageUrl, siteOrigin } from '@/lib/seo';
import { published } from '@/lib/store';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await published();
  const origin = siteOrigin();
  const paths = [
    '/',
    ...panels.map((panel) => '/' + panel),
    ...content.projects.map(({ slug }) => '/projects/' + slug),
  ];
  return paths.map((path) => ({ url: pageUrl(path, origin) }));
}
