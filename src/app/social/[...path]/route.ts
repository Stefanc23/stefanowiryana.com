import { portfolioCard } from '@/lib/social-card';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  return portfolioCard(path);
}
