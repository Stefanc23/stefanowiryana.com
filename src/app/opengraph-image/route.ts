import { redirect } from 'next/navigation';
import { shareImagePath } from '@/lib/seo';

export async function GET() {
  redirect(shareImagePath);
}
