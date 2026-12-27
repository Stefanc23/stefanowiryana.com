import { portfolioSchema } from '@/lib/content';
import { pdfResponse } from '@/lib/pdf';
import { editorState } from '@/lib/store';
import { failure, guard, readJson, signedIn } from '@/lib/studio-auth';

export async function GET() {
  if (!(await signedIn())) return failure('Please sign in.', 401);
  return pdfResponse((await editorState()).data, true);
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const data = portfolioSchema.safeParse(await readJson(request));
  if (!data.success) {
    const issue = data.error.issues[0];
    return failure(issue.path.join(' / ') + ' — ' + issue.message, 422);
  }
  return pdfResponse(data.data, true);
}
