import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Modal } from './Fields';

export type Preview = { url: string; filename: string };

// Render the actual PDF, including on phones without a built-in PDF viewer.
export function PdfPreview({
  file,
  onClose,
}: {
  file: Preview;
  onClose: () => void;
}) {
  return (
    <Modal title="Résumé preview" onClose={onClose} wide>
      <PdfPages file={file} />
    </Modal>
  );
}
export function PdfPages({ file }: { file: Preview }) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    const load = async () => {
      const pdf = await import('pdfjs-dist');
      if (cancelled) return;
      pdf.GlobalWorkerOptions.workerSrc = '/api/studio/pdf/worker';
      const task = pdf.getDocument({ url: file.url });
      stop = () => {
        void task.destroy();
      };
      const doc = await task.promise;
      if (!cancelled) {
        setFailed(false);
        setPage((p) => Math.min(p, doc.numPages));
        setDocument(doc);
      }
    };
    load().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [file.url]);

  useEffect(() => {
    if (!document || !canvas.current) return;
    const target = canvas.current;
    let cancelled = false;
    let stop: (() => void) | undefined;
    document
      .getPage(page)
      .then((pdfPage) => {
        if (cancelled) return;
        const viewport = pdfPage.getViewport({ scale: 2 });
        target.width = viewport.width;
        target.height = viewport.height;
        const task = pdfPage.render({ canvas: target, viewport });
        stop = () => task.cancel();
        return task.promise;
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [document, page]);

  return (
    <>
      <div className="pdf-body">
        {failed ? (
          <p>
            Preview unavailable in this browser. Download the PDF to inspect it.
          </p>
        ) : document ? (
          <canvas
            ref={canvas}
            role="img"
            aria-label={'Page ' + page + ' of ' + document.numPages}
          />
        ) : (
          <p>Rendering PDF…</p>
        )}
      </div>
      <div className="pdf-actions">
        <div>
          <button
            className="icon-action"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {page} / {document?.numPages || '–'}
          </span>
          <button
            className="icon-action"
            aria-label="Next page"
            disabled={!document || page >= document.numPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        <a className="primary action" href={file.url} download={file.filename}>
          <Download />
          Download PDF
        </a>
      </div>
    </>
  );
}
