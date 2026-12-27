'use client';

import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  Eye,
  FileText,
  Folder,
  History,
  LogOut,
  RotateCcw,
  Save,
  Shield,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { SecuritySettings, type SecurityMode } from './SecuritySettings';
import { useEffect, useState } from 'react';
import { portfolioSchema, type Portfolio } from '@/lib/content';
import type { EditorState } from '@/lib/store';
import { CareerEditor, ProfileEditor, ProjectsEditor } from './ContentEditor';
import { Confirm, type Uploader } from './Fields';
import { PdfPreview, type Preview } from './PdfPreview';
import { LiveResume } from './LiveResume';
import { ResumeEditor } from './ResumeEditor';

const sections = {
  profile: {
    label: 'Profile',
    icon: UserRound,
    hint: 'Personal details, contact links and navigation.',
  },
  career: {
    label: 'Career',
    icon: BriefcaseBusiness,
    hint: 'List roles in the order you want them to appear on the site and résumé.',
  },
  projects: {
    label: 'Projects',
    icon: Folder,
    hint: 'Edit project pages and their order in the collection.',
  },
  resume: {
    label: 'Résumé',
    icon: FileText,
    hint: 'Design your PDF and preview changes before publishing.',
  },
};
type Tab = keyof typeof sections;
type Action = 'draft' | 'publish' | 'discard' | 'restore';
const notifications = {
  draft: 'Draft saved',
  publish: 'Published',
  discard: 'Draft discarded',
  restore: 'Previous publication loaded as a draft',
};

async function request(path: string, body?: unknown) {
  const res = await fetch(
    '/api/studio/' + path,
    body instanceof File
      ? { method: 'POST', body }
      : body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        : { method: 'DELETE' },
  );
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(
      error.error || 'Studio could not complete this request. Try again.',
    );
  }
  return res;
}

export function Studio({
  initial,
  security,
  localSession,
}: {
  initial: EditorState;
  security: SecurityMode;
  localSession: boolean;
}) {
  const [settings, setSettings] = useState(false);
  const [saved, setSaved] = useState(initial);
  const [data, setData] = useState(initial.data);
  const [tab, setTab] = useState<Tab>('profile');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [file, setFile] = useState<Preview>();
  const [focus, setFocus] = useState<{ index?: number; nonce: number }>({
    nonce: 0,
  });
  const dirty =
    data !== saved.data && JSON.stringify(data) !== JSON.stringify(saved.data);
  const pending = saved.changed || dirty;

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url);
    },
    [file],
  );

  function changeTab(next: Tab) {
    if (busy || tab === next) return;
    setTab(next);
    setFocus({ nonce: 0 });
    window.scrollTo({ top: 0 });
  }
  function update(patch: Partial<Portfolio>) {
    setData((old) => ({ ...old, ...patch }));
    setMessage('');
    setError('');
  }
  async function run(text: string, perform: () => Promise<void>) {
    if (busy) return;
    setBusy(text);
    setError('');
    setMessage('');
    try {
      await perform();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to reach Studio. Try again.',
      );
    } finally {
      setBusy('');
    }
  }
  function validated() {
    const result = portfolioSchema.safeParse(data);
    if (result.success) return result.data;
    const { path, message } = result.error.issues[0];
    const section = path[0] === 'labels' ? 'profile' : (path[0] as Tab);
    const index = path.find((key): key is number => typeof key === 'number');
    setTab(section);
    setFocus((old) => ({ index, nonce: old.nonce + 1 }));
    if (index === undefined) window.scrollTo({ top: 0 });
    const field = String(path.at(-1))
      .replace(/([A-Z])/g, ' $1')
      .toLowerCase();
    throw new Error(
      [
        sections[section]?.label,
        index !== undefined ? 'entry ' + (index + 1) : '',
        field,
        message,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  const upload: Uploader = async (file, onChange) =>
    run('Uploading image…', async () => {
      if (file.size > 4_000_000) throw new Error('Choose an image up to 4 MB.');
      const res = await request('media', file);
      onChange((await res.json()).url);
    });
  const save = (action: Action) =>
    run(action === 'publish' ? 'Publishing…' : 'Saving…', async () => {
      const payload =
        action === 'draft' || action === 'publish' ? validated() : undefined;
      const res = await request('content', {
        action,
        data: payload,
        revision: saved.revision,
      });
      const state: EditorState = await res.json();
      setSaved(state);
      setData(state.data);
      setMessage(notifications[action]);
      setFocus({ nonce: 0 });
    });
  const preview = () =>
    run('Generating PDF…', async () => {
      const content = validated();
      const res = await request('pdf', content);
      setFile({
        url: URL.createObjectURL(await res.blob()),
        filename: content.resume.filename,
      });
    });
  const logout = () =>
    run('Signing out…', async () => {
      await request('session');
      setData(saved.data);
      window.setTimeout(() => window.location.replace('/studio'), 50);
    });
  const editorProps = { data, update, upload, initialIndex: focus.index };
  const status =
    busy ||
    message ||
    (dirty ? 'Unsaved changes' : saved.changed ? 'Draft saved' : 'Up to date');

  return (
    <main className="studio studio-body">
      <header className="studio-bar">
        <div className="studio-brand">
          <Image src="/logo.png" width={52} height={52} alt="SW" />
          {localSession ? 'Local Studio' : 'Studio'}
        </div>
        <span
          className="save-status"
          role="status"
          data-active={pending || !!busy}
        >
          {!pending && !busy && <Check />}
          {status}
        </span>
        <div className="studio-actions">
          {dirty || busy ? (
            <button className="action" disabled title="Save the draft first">
              <Eye />
              Preview
            </button>
          ) : (
            <a
              className="action"
              href="/studio/preview"
              target="_blank"
              rel="noreferrer"
            >
              <Eye />
              Preview
            </a>
          )}
          <button
            className="action"
            onClick={() => save('draft')}
            disabled={!dirty || !!busy}
          >
            <Save />
            Save draft
          </button>
          <Confirm
            title={
              localSession ? 'Publish for this session?' : 'Publish changes?'
            }
            description={
              localSession
                ? 'Only this local session will see your changes. Signing out discards all edits, uploads and résumé changes.'
                : 'The portfolio and downloadable résumé will update together. You can restore the previous publication as a draft.'
            }
            action="Publish now"
            onConfirm={() => save('publish')}
          >
            {(open) => (
              <button
                className="action primary"
                disabled={!!busy || !pending}
                onClick={open}
              >
                <Upload />
                Publish
              </button>
            )}
          </Confirm>
        </div>
      </header>
      {error && (
        <div className="studio-error" role="alert">
          <span>{error}</span>
          <button
            className="icon-action"
            onClick={() => setError('')}
            aria-label="Dismiss"
          >
            <X />
          </button>
        </div>
      )}
      <div className="editor-layout" data-builder={tab === 'resume'}>
        <nav className="editor-nav" aria-label="Content">
          {(Object.keys(sections) as Tab[]).map((key) => {
            const { icon: Icon, label } = sections[key];
            return (
              <button
                key={key}
                onClick={() => changeTab(key)}
                disabled={!!busy}
                aria-current={tab === key ? 'page' : undefined}
              >
                <Icon />
                {label}
              </button>
            );
          })}
        </nav>
        <div className="editor-main">
          <div className="editor-heading">
            <div>
              <h1>{sections[tab].label}</h1>
              <p>{sections[tab].hint}</p>
            </div>
            {tab === 'resume' && (
              <button className="action" onClick={preview} disabled={!!busy}>
                <FileText />
                Preview PDF
              </button>
            )}
          </div>
          <fieldset
            key={saved.revision + '-' + tab + '-' + focus.nonce}
            disabled={!!busy}
            className="editor-form"
            aria-label={sections[tab].label}
          >
            {tab === 'profile' && <ProfileEditor {...editorProps} />}
            {tab === 'career' && <CareerEditor {...editorProps} />}
            {tab === 'projects' && <ProjectsEditor {...editorProps} />}
            {tab === 'resume' && (
              <ResumeEditor {...editorProps} preview={preview} />
            )}
          </fieldset>
        </div>
        {tab === 'resume' && <LiveResume data={data} />}
        <aside className="studio-tools">
          <a href="/" target="_blank" rel="noreferrer">
            <ArrowUpRight />
            {localSession ? 'View local site' : 'View live site'}
          </a>
          <Confirm
            title="Discard draft?"
            description="This replaces the saved draft and unsaved edits with your live content."
            action="Discard draft"
            danger
            onConfirm={() => save('discard')}
          >
            {(open) => (
              <button onClick={open} disabled={!!busy || !pending}>
                <RotateCcw />
                Discard draft
              </button>
            )}
          </Confirm>
          <Confirm
            title="Restore previous version?"
            description="This replaces your current draft with the previous publication. The live portfolio stays as it is until you publish."
            action="Restore draft"
            onConfirm={() => save('restore')}
          >
            {(open) => (
              <button onClick={open} disabled={!!busy || !saved.canRestore}>
                <History />
                Restore previous
              </button>
            )}
          </Confirm>
          <button disabled={!!busy} onClick={() => setSettings(true)}>
            <Shield />
            Security
          </button>
          <Confirm
            title="Leave without saving?"
            description="Unsaved edits in this tab will be lost."
            action="Sign out"
            danger
            onConfirm={logout}
          >
            {(open) => (
              <button onClick={dirty ? open : logout} disabled={!!busy}>
                <LogOut />
                Sign out
              </button>
            )}
          </Confirm>
          <small>
            Revision {saved.revision}
            {saved.publishedAt && (
              <>
                <br />
                Published {saved.publishedAt.slice(0, 10)}
              </>
            )}
          </small>
        </aside>
      </div>
      {settings && (
        <SecuritySettings mode={security} onClose={() => setSettings(false)} />
      )}
      {file && <PdfPreview file={file} onClose={() => setFile(undefined)} />}
    </main>
  );
}
