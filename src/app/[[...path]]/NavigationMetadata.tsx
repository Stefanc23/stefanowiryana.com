'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { ScreenContent } from '@/lib/content';
import { locate } from '@/lib/routes';
import { pageSeo, structuredData, structuredDataId } from '@/lib/seo';

export function NavigationMetadata({
  content,
  origin,
}: {
  content: ScreenContent;
  origin: string;
}) {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    // ScreenLink changes the URL without requesting new server-rendered metadata.
    if (pathname === previous.current) return;
    const route = locate(pathname, content);
    if (route.invalid) return;
    previous.current = pathname;

    const seo = pageSeo(content, route, origin);
    document.title = seo.title;
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute('href', seo.url);

    const tags = [
      ['name', 'description', seo.description],
      ['property', 'og:title', seo.title],
      ['property', 'og:description', seo.description],
      ['property', 'og:url', seo.url],
      ['property', 'og:image', seo.image.url],
      ['property', 'og:image:alt', seo.image.alt],
      ['name', 'twitter:title', seo.title],
      ['name', 'twitter:description', seo.description],
      ['name', 'twitter:image', seo.image.url],
      ['name', 'twitter:image:alt', seo.image.alt],
    ];
    for (const [attribute, key, value] of tags) {
      document
        .querySelector(`meta[${attribute}="${key}"]`)
        ?.setAttribute('content', value);
    }

    const script = document.getElementById(structuredDataId);
    if (script) script.textContent = structuredData(content, route, seo);
  }, [content, origin, pathname]);

  return null;
}
