import { sandbox } from '@/lib/database';
import { Studio } from '@/components/studio/Studio';
import { Login } from '@/components/studio/Login';
import { canRotate, loginMode, signedIn } from '@/lib/studio-auth';
import { canPersist, editorState } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function StudioHome() {
  if (!(await signedIn()))
    return <Login mode={await loginMode()} persistent={canPersist} />;
  return (
    <Studio
      localSession={sandbox}
      security={
        (await loginMode()) === 'password'
          ? 'local'
          : canRotate
            ? 'ready'
            : 'unconfigured'
      }
      initial={await editorState()}
    />
  );
}
