import { Studio } from '@/components/studio/Studio';
import { Login } from '@/components/studio/Login';
import { configured, signedIn } from '@/lib/studio-auth';
import { canPersist, editorState } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function StudioHome() {
  if (!(await signedIn()))
    return <Login configured={configured} persistent={canPersist} />;
  return <Studio initial={await editorState()} />;
}
