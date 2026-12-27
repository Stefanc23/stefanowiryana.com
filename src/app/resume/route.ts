import { pdfResponse } from '@/lib/pdf';
import { published } from '@/lib/store';

export async function GET() {
  return pdfResponse(await published(), true);
}
