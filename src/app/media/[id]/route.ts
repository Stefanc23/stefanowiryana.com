import { sandbox } from '@/lib/database';
import { artwork } from '@/lib/store';
import { signedIn } from '@/lib/studio-auth';

export async function GET(
  _request: Request,
  { params }: RouteContext<'/media/[id]'>,
) {
  const { id } = await params;
  const image = await artwork(id);
  if (!image || (!image.visible && !(await signedIn()))) {
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
  return new Response(image.bytes, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control':
        !sandbox && image.visible
          ? 'public, max-age=0, must-revalidate'
          : 'private, no-store',
    },
  });
}
