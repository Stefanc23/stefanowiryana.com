import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Terminal } from '@/components/terminal/Terminal';
import { forScreen } from '@/lib/content';
import { locateSegments } from '@/lib/routes';
import {
  pageMetadata,
  pageSeo,
  siteOrigin,
  structuredData,
  structuredDataId,
} from '@/lib/seo';
import { published } from '@/lib/store';
import { NavigationMetadata } from './NavigationMetadata';

type Props = PageProps<'/[[...path]]'>;

async function resolve({ params }: Props) {
  const [data, { path }] = await Promise.all([published(), params]);
  const content = forScreen(data);
  const route = locateSegments(path, content);
  if (route.invalid) notFound();
  return { content, route };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { content, route } = await resolve(props);
  return pageMetadata(content, pageSeo(content, route, siteOrigin()));
}

export default async function Page(props: Props) {
  const { content, route } = await resolve(props);
  const origin = siteOrigin();
  const seo = pageSeo(content, route, origin);
  return (
    <>
      <script
        id={structuredDataId}
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredData(content, route, seo),
        }}
      />
      <NavigationMetadata content={content} origin={origin} />
      <Terminal content={content} />
    </>
  );
}
