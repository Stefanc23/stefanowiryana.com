import { redirect } from 'next/navigation';
import { forScreen } from '@/lib/content';
import { locateSegments } from '@/lib/routes';
import { shareImagePath } from '@/lib/seo';
import { published } from '@/lib/store';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const route = locateSegments(path, forScreen(await published()));
  if (route.invalid) return new Response(null, { status: 404 });
  redirect(shareImagePath);
}
