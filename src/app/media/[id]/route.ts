import { artwork } from '@/lib/store';
import { signedIn } from '@/lib/studio-auth';

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(
  _request: Request,
  { params }: RouteContext<'/media/[id]'>,
) {
  const { id } = await params;
  const image = await artwork(id);
  if (!image || (!image.visible && !(await signedIn()))) {
    return new Response(null, {
      status: 404,
      headers: privateHeaders,
    });
  }
  return new Response(image.bytes, {
    headers: {
      'Content-Type': 'image/webp',
      ...(!image.sessionOnly && image.visible
        ? { 'Cache-Control': 'private, max-age=86400, immutable' }
        : privateHeaders),
    },
  });
}
