import { notFound, redirect } from 'next/navigation';
import { Terminal } from '@/components/terminal/Terminal';
import { forScreen } from '@/lib/content';
import { locate } from '@/lib/routes';
import { editorState } from '@/lib/store';
import { signedIn } from '@/lib/studio-auth';

export default async function Preview({
  params,
}: PageProps<'/studio/preview/[[...path]]'>) {
  if (!(await signedIn())) redirect('/studio');
  const { path } = await params;
  const content = forScreen((await editorState()).data);
  if (locate('/' + (path?.join('/') ?? ''), content).invalid) notFound();
  return <Terminal content={content} />;
}
