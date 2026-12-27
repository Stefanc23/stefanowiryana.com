import { useEffect, useState } from 'react';
import { portfolioSchema, type Portfolio } from '@/lib/content';
import { PdfPages, type Preview } from './PdfPreview';

export function LiveResume({ data }: { data: Portfolio }) {
  const [file, setFile] = useState<Preview>();
  const [status, setStatus] = useState('Preparing…');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      const parsed = portfolioSchema.safeParse(data);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        setStatus(
          'Preview paused · ' + issue.path.join(' / ') + ' — ' + issue.message,
        );
        return;
      }
      try {
        const response = await fetch('/api/studio/pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed.data),
          signal,
        });
        if (!response.ok) throw new Error('Preview unavailable');
        const blob = await response.blob();
        if (signal.aborted) return;
        setFile({
          url: URL.createObjectURL(blob),
          filename: parsed.data.resume.filename,
        });
        setStatus('');
      } catch {
        if (!signal.aborted) setStatus('Preview unavailable. Try Preview PDF.');
      }
    }, 450);
    const updating = setTimeout(() => setStatus('Updating…'), 0);
    return () => {
      clearTimeout(timer);
      clearTimeout(updating);
      controller.abort();
    };
  }, [data]);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url);
    },
    [file],
  );
  return (
    <aside className="live-resume" aria-label="Live résumé preview">
      <div className="live-heading">
        <h2>Live preview</h2>
        <small aria-live="polite">{status || 'Up to date'}</small>
      </div>
      {file && <PdfPages file={file} />}
    </aside>
  );
}
