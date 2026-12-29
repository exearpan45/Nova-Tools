import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import {
  ToolResultActions, ToolResultContainer, ToolResultCopyButton, ToolResultDownloadButton,
  ToolResultHeader, ToolResultMetadata, ToolResultPreview,
} from '../components/tool-result/ToolResult';
import { FileDropzone } from '../components/FileDropzone';
import { ProcessingProgress, type ProcessingProgressData } from '../components/ProcessingProgress';
import { KitRunner, type KitSpec } from './novaKitTools';
import {
  analyzeHttpHeaders,
  buildOpenGraphPreview,
  classifyPdfPage,
  comparePdfStructure,
  extractTemplateVariables,
  formatMeetingNotes,
  formatToml,
  optimizeSvg,
  parseResponsiveWidths,
  parseSpriteLayout,
  renderTextTemplate,
  type PdfSummary,
} from '../utils/nova3';

const PANEL = 'nova-tool-panel rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
const BTN = 'nova-accent-button nova-tool-btn nova-tool-btn--primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const BTN2 = 'nova-tool-btn nova-tool-btn--secondary inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200';
const MAX_FILE_BYTES = 50 * 1024 * 1024;

const ErrorNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300">{children}</p>
);

const OutputBlock: React.FC<{ value: string; label?: string; filename: string; mono?: boolean }> = ({ value, label = 'Result', filename, mono = true }) => {
  if (!value) return null;
  return (
    <ToolResultContainer status="success" label={label}>
      <ToolResultHeader title={label} status="success" statusLabel="Ready" headingLevel={3} />
      <ToolResultActions label={`${label} actions`}>
        <ToolResultCopyButton value={value} />
        <ToolResultDownloadButton value={value} filename={filename} />
      </ToolResultActions>
      <ToolResultPreview variant={mono ? 'code' : 'text'} output text={value} label={label} />
      <ToolResultMetadata items={[{ label: 'Characters', value: value.length.toLocaleString() }]} />
    </ToolResultContainer>
  );
};

const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

function useObjectUrl() {
  const [url, setUrl] = useState('');
  const set = (next: string) => {
    setUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return next;
    });
  };
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return [url, set] as const;
}

/* ------------------------------ PDF metadata ------------------------------ */

const PdfMetadataEditorTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
  const [current, setCurrent] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const [downloadUrl, setDownloadUrl] = useObjectUrl();
  const [downloadName, setDownloadName] = useState('');

  const pick = async (next: File | undefined) => {
    setError(''); setMessage(''); setDownloadUrl(''); setDownloadName('');
    if (!next) { setFile(null); return; }
    if (next.size > MAX_FILE_BYTES) { setError('Use a PDF smaller than 50 MB.'); setFile(null); return; }
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) { setError('Choose a PDF file.'); setFile(null); return; }
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await next.arrayBuffer(), { ignoreEncryption: true });
      const nextMeta = {
        title: doc.getTitle() || '',
        author: doc.getAuthor() || '',
        subject: doc.getSubject() || '',
        keywords: (doc.getKeywords() || '').toString(),
        creator: doc.getCreator() || '',
        producer: doc.getProducer() || '',
      };
      setFile(next);
      setMeta(nextMeta);
      setCurrent([
        `Pages: ${doc.getPageCount()}`,
        `Title: ${nextMeta.title || '(empty)'}`,
        `Author: ${nextMeta.author || '(empty)'}`,
        `Subject: ${nextMeta.subject || '(empty)'}`,
        `Keywords: ${nextMeta.keywords || '(empty)'}`,
        `Creator: ${nextMeta.creator || '(empty)'}`,
        `Producer: ${nextMeta.producer || '(empty)'}`,
      ].join('\n'));
    } catch (caught) {
      setFile(null);
      setError(caught instanceof Error ? `Could not read this PDF: ${caught.message}` : 'Could not read this PDF.');
    }
  };

  const run = async () => {
    if (!file) { setError('Choose a PDF file first.'); return; }
    setBusy(true); setError(''); setMessage('');
    setOpStatus('running');
    setOpProgress({ stage: 'Loading PDF metadata', percent: null, detail: file.name });
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      setOpProgress({ stage: 'Writing updated metadata', percent: 70, detail: file.name });
      doc.setTitle(meta.title.trim());
      doc.setAuthor(meta.author.trim());
      doc.setSubject(meta.subject.trim());
      doc.setKeywords(meta.keywords.split(',').map((item) => item.trim()).filter(Boolean));
      doc.setCreator(meta.creator.trim());
      doc.setProducer(meta.producer.trim());
      const bytes = await doc.save();
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const name = file.name.replace(/\.pdf$/i, '') + '-metadata.pdf';
      setDownloadUrl(URL.createObjectURL(blob));
      setDownloadName(name);
      setMessage(`Updated metadata and saved a new PDF (${formatBytes(blob.size)}). The original file is unchanged.`);
      setOpStatus('success');
      setOpProgress({ stage: 'Updated PDF ready', percent: 100, detail: file.name });
    } catch (caught) {
      setError(caught instanceof Error ? `Could not update this PDF: ${caught.message}` : 'Could not update this PDF.');
      setOpStatus('error');
      setOpProgress({ stage: 'Could not update PDF', percent: null, detail: caught instanceof Error ? caught.message : 'Could not update this PDF.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null); setMeta({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
    setCurrent(''); setMessage(''); setError(''); setDownloadUrl(''); setDownloadName('');
  };

  return (
    <div className={PANEL}>
      <div>
        <FileDropzone inputId="pdf-meta-file" label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick(next)} />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{file ? `${file.name} · ${formatBytes(file.size)}` : 'The file stays on your device. Nothing is uploaded.'}</p>
      </div>
      {current && <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-white/10 dark:bg-black/40 dark:text-slate-300">{current}</pre>}
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ['title', 'Title'], ['author', 'Author'], ['subject', 'Subject'], ['keywords', 'Keywords (comma separated)'], ['creator', 'Creator'], ['producer', 'Producer'],
        ] as const).map(([key, label]) => (
          <div key={key}>
            <label className={LABEL} htmlFor={`pdf-meta-${key}`}>{label}</label>
            <input id={`pdf-meta-${key}`} className={INPUT} value={meta[key]} onChange={(event) => setMeta((old) => ({ ...old, [key]: event.target.value }))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Run tool'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Updating PDF' : opStatus === 'success' ? 'PDF ready' : 'Update failed'}
          delayMs={200}
        />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {message && !error && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{message}</p>
          {downloadUrl && <a className={BTN2} href={downloadUrl} download={downloadName}><Download className="h-3.5 w-3.5" /> Download {downloadName}</a>}
        </div>
      )}
    </div>
  );
};

/* --------------------------- PDF page comparison -------------------------- */

async function readPdfSummary(file: File): Promise<PdfSummary> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  return {
    pages: doc.getPages().map((page) => {
      const { width, height } = page.getSize();
      return { width, height, rotation: page.getRotation().angle };
    }),
    metadata: {
      title: doc.getTitle() || '',
      author: doc.getAuthor() || '',
      subject: doc.getSubject() || '',
      keywords: (doc.getKeywords() || '').toString(),
      creator: doc.getCreator() || '',
      producer: doc.getProducer() || '',
    },
  };
}

const PdfPageComparisonTool: React.FC = () => {
  const [first, setFirst] = useState<File | null>(null);
  const [second, setSecond] = useState<File | null>(null);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');

  const pick = (which: 'first' | 'second', next: File | undefined) => {
    setError(''); setResult('');
    if (!next) { if (which === 'first') setFirst(null); else setSecond(null); return; }
    if (next.size > MAX_FILE_BYTES) { setError('Use PDFs smaller than 50 MB.'); return; }
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) { setError('Choose PDF files only.'); return; }
    if (which === 'first') setFirst(next); else setSecond(next);
  };

  const run = async () => {
    if (!first || !second) { setError('Choose both PDF files first.'); return; }
    setBusy(true); setError(''); setResult('');
    setOpStatus('running');
    setOpProgress({ stage: 'Reading both PDFs', percent: null, detail: `${first.name} and ${second.name}`, fileIndex: 1, fileTotal: 2, fileName: first.name });
    try {
      const [a, b] = await Promise.all([readPdfSummary(first), readPdfSummary(second)]);
      setOpProgress({ stage: 'Comparing page structure and metadata', percent: 80, detail: `${a.pages.length} pages vs ${b.pages.length} pages` });
      setResult(`First: ${first.name}\nSecond: ${second.name}\n\n${comparePdfStructure(a, b)}`);
      setOpStatus('success');
      setOpProgress({ stage: 'Comparison ready', percent: 100, detail: 'Report is ready to copy or download' });
    } catch (caught) {
      setError(caught instanceof Error ? `Could not compare these PDFs: ${caught.message}` : 'Could not compare these PDFs.');
      setOpStatus('error');
      setOpProgress({ stage: 'Comparison failed', percent: null, detail: caught instanceof Error ? caught.message : 'Could not compare these PDFs.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => { setFirst(null); setSecond(null); setResult(''); setError(''); };

  return (
    <div className={PANEL}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <FileDropzone inputId="pdf-compare-first" label="First PDF" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick('first', next)} />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{first ? `${first.name} · ${formatBytes(first.size)}` : 'Choose a PDF.'}</p>
        </div>
        <div>
          <FileDropzone inputId="pdf-compare-second" label="Second PDF" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick('second', next)} />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{second ? `${second.name} · ${formatBytes(second.size)}` : 'Choose a PDF.'}</p>
        </div>
      </div>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Comparing PDFs' : opStatus === 'success' ? 'Comparison ready' : 'Comparison failed'}
          delayMs={200}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Run tool'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <OutputBlock value={result} label="Comparison" filename="pdf-comparison.txt" />
    </div>
  );
};

/* ------------------------- PDF blank page detector ------------------------ */

const PdfBlankPageDetectorTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');

  const pick = (next: File | undefined) => {
    setError(''); setResult('');
    if (!next) { setFile(null); return; }
    if (next.size > MAX_FILE_BYTES) { setError('Use a PDF smaller than 50 MB.'); setFile(null); return; }
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) { setError('Choose a PDF file.'); setFile(null); return; }
    setFile(next);
  };

  const run = async () => {
    if (!file) { setError('Choose a PDF file first.'); return; }
    setBusy(true); setError(''); setResult('');
    setOpStatus('running');
    setOpProgress({ stage: 'Loading PDF', percent: null, detail: file.name });
    try {
      const [pdfjsLib, workerAsset] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerAsset.default;
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const total = pdf.numPages;
      const limit = Math.min(total, 100);
      const imageOps = new Set([
        pdfjsLib.OPS.paintImageXObject,
        pdfjsLib.OPS.paintInlineImageXObject,
        pdfjsLib.OPS.paintImageMaskXObject,
      ].filter((value) => typeof value === 'number'));
      const blank: number[] = [];
      const imageOnly: number[] = [];
      const textPages: number[] = [];
      setOpProgress({ stage: 'Scanning pages for blank content', percent: 0, page: 1, pageTotal: total, detail: file.name });
      for (let pageNumber = 1; pageNumber <= limit; pageNumber += 1) {
        if (pageNumber === 1 || pageNumber % 5 === 0 || pageNumber === limit) {
          setOpProgress({
            stage: 'Scanning pages for blank content',
            percent: Math.min(95, Math.round(((pageNumber - 1) / Math.max(1, limit)) * 95)),
            page: pageNumber,
            pageTotal: total,
            detail: file.name,
          });
        }
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const textLength = content.items.map((item) => ('str' in item ? item.str : '')).join('').replace(/\s+/g, '').length;
        const operators = await page.getOperatorList();
        const imageCount = operators.fnArray.reduce((count: number, fn: number) => count + (imageOps.has(fn) ? 1 : 0), 0);
        const kind = classifyPdfPage(textLength, imageCount);
        if (kind === 'likely-blank') blank.push(pageNumber);
        else if (kind === 'image-only') imageOnly.push(pageNumber);
        else textPages.push(pageNumber);
      }
      pdf.destroy();
      const lines = [
        `Pages checked: ${limit} of ${total}`,
        `Likely blank: ${blank.length ? blank.join(', ') : 'none'}`,
        `Image-only (not blank): ${imageOnly.length ? imageOnly.join(', ') : 'none'}`,
        `Pages with text: ${textPages.length}`,
        '',
        'A page is marked likely blank when it has no selectable text and no image drawing operation. Scanned pages are not OCRed. Check the PDF visually before deleting pages.',
      ];
      if (total > limit) lines.push(`Only the first ${limit} pages were checked.`);
      setResult(lines.join('\n'));
      setOpStatus('success');
      setOpProgress({ stage: 'Blank page scan complete', percent: 100, page: limit, pageTotal: total, detail: `${blank.length} likely blank page(s) found` });
    } catch (caught) {
      setError(caught instanceof Error ? `Could not scan this PDF: ${caught.message}` : 'Could not scan this PDF.');
      setOpStatus('error');
      setOpProgress({ stage: 'Scan failed', percent: null, detail: caught instanceof Error ? caught.message : 'Could not scan this PDF.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => { setFile(null); setResult(''); setError(''); };

  return (
    <div className={PANEL}>
      <div>
        <FileDropzone inputId="pdf-blank-file" label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick(next)} />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{file ? `${file.name} · ${formatBytes(file.size)}` : 'The file stays on your device. Nothing is uploaded.'}</p>
      </div>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Scanning PDF pages' : opStatus === 'success' ? 'Scan complete' : 'Scan failed'}
          delayMs={200}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Scanning…' : 'Run tool'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <OutputBlock value={result} label="Blank page report" filename="pdf-blank-pages.txt" />
    </div>
  );
};

/* --------------------------- Sprite sheet generator ----------------------- */

const SpriteSheetGeneratorTool: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [columns, setColumns] = useState(4);
  const [cellWidth, setCellWidth] = useState(128);
  const [cellHeight, setCellHeight] = useState(128);
  const [gap, setGap] = useState(8);
  const [background, setBackground] = useState('#00000000');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const [previewUrl, setPreviewUrl] = useObjectUrl();
  const [downloadName, setDownloadName] = useState('sprite-sheet.png');

  const pick = (list: FileList | File[] | null) => {
    setError(''); setResult(''); setPreviewUrl('');
    const next = Array.from(list || []);
    if (next.length > 100) { setError('Choose 100 images or fewer.'); setFiles([]); return; }
    const bad = next.find((file) => !file.type.startsWith('image/'));
    if (bad) { setError(`"${bad.name}" is not an image. Choose PNG, JPEG, WebP or GIF files.`); setFiles([]); return; }
    const tooBig = next.find((file) => file.size > 20 * 1024 * 1024);
    if (tooBig) { setError(`"${tooBig.name}" is larger than 20 MB.`); setFiles([]); return; }
    setFiles(next);
  };

  const run = async () => {
    if (!files.length) { setError('Choose at least one image.'); return; }
    setBusy(true); setError(''); setResult(''); setPreviewUrl('');
    setOpStatus('running');
    setOpProgress({ stage: 'Preparing sprite sheet', percent: 0, fileIndex: 1, fileTotal: files.length, detail: files[0].name });
    try {
      const layout = parseSpriteLayout(files.length, columns, cellWidth, cellHeight, gap);
      const canvas = document.createElement('canvas');
      canvas.width = layout.width;
      canvas.height = layout.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot draw on a canvas.');
      if (background && background !== '#00000000') {
        context.fillStyle = background;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      const css: string[] = [];
      for (let index = 0; index < files.length; index += 1) {
        setOpProgress({
          stage: 'Drawing images into the grid',
          percent: Math.min(95, Math.round((index / files.length) * 95)),
          detail: files[index].name,
          fileIndex: index + 1,
          fileTotal: files.length,
          fileName: files[index].name,
        });
        const bitmap = await createImageBitmap(files[index]);
        const cell = layout.cells[index];
        const scale = Math.min(cell.width / bitmap.width, cell.height / bitmap.height);
        const drawWidth = Math.max(1, Math.round(bitmap.width * scale));
        const drawHeight = Math.max(1, Math.round(bitmap.height * scale));
        const x = cell.x + Math.floor((cell.width - drawWidth) / 2);
        const y = cell.y + Math.floor((cell.height - drawHeight) / 2);
        context.drawImage(bitmap, x, y, drawWidth, drawHeight);
        bitmap.close();
        const name = files[index].name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '-');
        css.push(`.${name} { background-position: -${cell.x}px -${cell.y}px; }`);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('The browser could not create the PNG.');
      setPreviewUrl(URL.createObjectURL(blob));
      setDownloadName('sprite-sheet.png');
      setResult([
        `Sheet: ${layout.width} × ${layout.height} px`,
        `Grid: ${layout.columns} columns × ${layout.rows} rows`,
        `Cell: ${cellWidth} × ${cellHeight} px, gap ${gap} px`,
        `Images: ${files.length}`,
        '',
        'CSS:',
        ...css,
      ].join('\n'));
      setOpStatus('success');
      setOpProgress({ stage: 'Sprite sheet ready', percent: 100, detail: `${layout.width}×${layout.height}px PNG, ${files.length} image(s)` });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not build the sprite sheet.');
      setOpStatus('error');
      setOpProgress({ stage: 'Could not build sprite sheet', percent: null, detail: caught instanceof Error ? caught.message : 'Could not build the sprite sheet.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => { setFiles([]); setResult(''); setError(''); setPreviewUrl(''); };

  return (
    <div className={PANEL}>
      <div>
        <FileDropzone inputId="sprite-files" label="Images (PNG, JPEG, WebP or GIF)" accept="image/png,image/jpeg,image/webp,image/gif" multiple maxSizeBytes={20 * 1024 * 1024} compact onFiles={(list) => pick(list)} />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{files.length ? `${files.length} image${files.length === 1 ? '' : 's'} selected.` : 'Up to 100 images, 20 MB each. Files stay on your device.'}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div><label className={LABEL} htmlFor="sprite-columns">Columns</label><input id="sprite-columns" type="number" min={1} max={20} className={INPUT} value={columns} onChange={(event) => setColumns(Number(event.target.value))} /></div>
        <div><label className={LABEL} htmlFor="sprite-width">Cell width (px)</label><input id="sprite-width" type="number" min={8} max={2048} className={INPUT} value={cellWidth} onChange={(event) => setCellWidth(Number(event.target.value))} /></div>
        <div><label className={LABEL} htmlFor="sprite-height">Cell height (px)</label><input id="sprite-height" type="number" min={8} max={2048} className={INPUT} value={cellHeight} onChange={(event) => setCellHeight(Number(event.target.value))} /></div>
        <div><label className={LABEL} htmlFor="sprite-gap">Gap (px)</label><input id="sprite-gap" type="number" min={0} max={64} className={INPUT} value={gap} onChange={(event) => setGap(Number(event.target.value))} /></div>
        <div><label className={LABEL} htmlFor="sprite-bg">Background</label><input id="sprite-bg" type="color" className={INPUT} value={background === '#00000000' ? '#000000' : background} onChange={(event) => setBackground(event.target.value)} /></div>
      </div>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Building sprite sheet' : opStatus === 'success' ? 'Sprite sheet ready' : 'Build failed'}
          delayMs={200}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Building…' : 'Run tool'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {previewUrl && (
        <div className="space-y-2">
          <img src={previewUrl} alt="Sprite sheet preview" className="max-h-72 w-auto rounded-xl border border-slate-200 object-contain dark:border-white/10" />
          <a className={BTN2} href={previewUrl} download={downloadName}><Download className="h-3.5 w-3.5" /> Download {downloadName}</a>
        </div>
      )}
      <OutputBlock value={result} label="Sheet details and CSS" filename="sprite-sheet.css" />
    </div>
  );
};

/* ------------------------- Responsive image generator --------------------- */

interface ResponsiveOutput { width: number; url: string; size: number; name: string; }

const ResponsiveImageGeneratorTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [widths, setWidths] = useState('320, 640, 960');
  const [format, setFormat] = useState('image/webp');
  const [quality, setQuality] = useState(80);
  const [outputs, setOutputs] = useState<ResponsiveOutput[]>([]);
  const [srcset, setSrcset] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const outputsRef = useRef<ResponsiveOutput[]>([]);

  const clearOutputs = () => {
    outputsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    outputsRef.current = [];
    setOutputs([]);
    setSrcset('');
  };

  useEffect(() => () => { outputsRef.current.forEach((item) => URL.revokeObjectURL(item.url)); }, []);

  const pick = (next: File | undefined) => {
    setError(''); clearOutputs();
    if (!next) { setFile(null); return; }
    if (!next.type.startsWith('image/')) { setError('Choose a PNG, JPEG or WebP image.'); setFile(null); return; }
    if (next.size > MAX_FILE_BYTES) { setError('Use an image smaller than 50 MB.'); setFile(null); return; }
    setFile(next);
  };

  const run = async () => {
    if (!file) { setError('Choose an image first.'); return; }
    setBusy(true); setError(''); clearOutputs();
    setOpStatus('running');
    setOpProgress({ stage: 'Decoding source image', percent: null, detail: file.name });
    try {
      const requested = parseResponsiveWidths(widths);
      if (!Number.isFinite(quality) || quality < 1 || quality > 100) throw new Error('Quality must be between 1 and 100.');
      const bitmap = await createImageBitmap(file);
      const targets = [...new Set(requested.map((width) => Math.min(width, bitmap.width)))].sort((a, b) => a - b);
      const extension = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '-') || 'image';
      const next: ResponsiveOutput[] = [];
      for (let targetIndex = 0; targetIndex < targets.length; targetIndex += 1) {
        const width = targets[targetIndex];
        setOpProgress({
          stage: 'Resizing and encoding variants',
          percent: Math.min(95, Math.round((targetIndex / targets.length) * 95)),
          detail: `${width}px wide`,
          fileIndex: targetIndex + 1,
          fileTotal: targets.length,
        });
        const height = Math.max(1, Math.round((bitmap.height / bitmap.width) * width));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('This browser cannot draw on a canvas.');
        if (format === 'image/jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height); }
        context.imageSmoothingQuality = 'high';
        context.drawImage(bitmap, 0, 0, width, height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality / 100));
        if (!blob) throw new Error('The browser could not write that image format. Try PNG.');
        const name = `${baseName}-${width}.${extension}`;
        next.push({ width, url: URL.createObjectURL(blob), size: blob.size, name });
      }
      bitmap.close();
      outputsRef.current = next;
      setOutputs(next);
      setSrcset(next.map((item) => `${item.name} ${item.width}w`).join(', '));
      if (targets.some((width) => width === bitmap.width && requested.some((requestedWidth) => requestedWidth > bitmap.width))) {
        setError('Some widths were larger than the source image, so the source width was used instead of upscaling.');
      }
      setOpStatus('success');
      setOpProgress({ stage: 'Responsive images ready', percent: 100, detail: `${next.length} variant(s) created` });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the responsive images.');
      setOpStatus('error');
      setOpProgress({ stage: 'Could not create variants', percent: null, detail: caught instanceof Error ? caught.message : 'Could not create the responsive images.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => { setFile(null); clearOutputs(); setError(''); };

  return (
    <div className={PANEL}>
      <div>
        <FileDropzone inputId="responsive-file" label="Source image" accept="image/png,image/jpeg,image/webp" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick(next)} />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{file ? `${file.name} · ${formatBytes(file.size)}` : 'The image stays on your device. Nothing is uploaded.'}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className={LABEL} htmlFor="responsive-widths">Widths (px)</label><input id="responsive-widths" className={INPUT} value={widths} onChange={(event) => setWidths(event.target.value)} placeholder="320, 640, 960" /></div>
        <div><label className={LABEL} htmlFor="responsive-format">Format</label><select id="responsive-format" className={INPUT} value={format} onChange={(event) => setFormat(event.target.value)}><option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></div>
        <div><label className={LABEL} htmlFor="responsive-quality">Quality (1–100)</label><input id="responsive-quality" type="number" min={1} max={100} className={INPUT} value={quality} onChange={(event) => setQuality(Number(event.target.value))} /></div>
      </div>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Generating responsive images' : opStatus === 'success' ? 'Images ready' : 'Generation failed'}
          delayMs={200}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Run tool'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {outputs.length > 0 && (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {outputs.map((item) => (
              <div key={item.width} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{item.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.width} px wide · {formatBytes(item.size)}</p>
                </div>
                <a className={BTN2} href={item.url} download={item.name}><Download className="h-3.5 w-3.5" /> Download</a>
              </div>
            ))}
          </div>
          <OutputBlock value={`srcset="${srcset}"`} label="srcset snippet" filename="responsive-srcset.txt" />
        </div>
      )}
    </div>
  );
};

/* --------------------------- Open Graph preview --------------------------- */

const OpenGraphPreviewTool: React.FC = () => {
  const [title, setTitle] = useState('NOVA Tools');
  const [description, setDescription] = useState('Free browser-based tools for everyday tasks.');
  const [url, setUrl] = useState('https://nova-tools-dun.vercel.app/');
  const [image, setImage] = useState('https://nova-tools-dun.vercel.app/og-image.png');
  const [siteName, setSiteName] = useState('NOVA Tools');
  const [type, setType] = useState('website');
  const [twitterCard, setTwitterCard] = useState('summary_large_image');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const run = () => {
    setError(''); setResult('');
    try {
      const built = buildOpenGraphPreview({ title, description, url, image, siteName, type, twitterCard });
      setResult(built.tags);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not build the tags.');
    }
  };

  const reset = () => {
    setTitle(''); setDescription(''); setUrl(''); setImage(''); setSiteName(''); setType('website'); setTwitterCard('summary_large_image'); setResult(''); setError('');
  };

  return (
    <div className={PANEL}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className={LABEL} htmlFor="og-title">Title</label><input id="og-title" className={INPUT} value={title} onChange={(event) => setTitle(event.target.value)} /></div>
        <div><label className={LABEL} htmlFor="og-url">Page URL</label><input id="og-url" className={INPUT} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/page" /></div>
        <div className="sm:col-span-2"><label className={LABEL} htmlFor="og-description">Description</label><textarea id="og-description" rows={3} className={INPUT} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
        <div><label className={LABEL} htmlFor="og-image">Image URL</label><input id="og-image" className={INPUT} value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://example.com/image.png" /></div>
        <div><label className={LABEL} htmlFor="og-site">Site name</label><input id="og-site" className={INPUT} value={siteName} onChange={(event) => setSiteName(event.target.value)} /></div>
        <div><label className={LABEL} htmlFor="og-type">Type</label><select id="og-type" className={INPUT} value={type} onChange={(event) => setType(event.target.value)}><option value="website">Website</option><option value="article">Article</option><option value="product">Product</option><option value="profile">Profile</option></select></div>
        <div><label className={LABEL} htmlFor="og-card">Twitter card</label><select id="og-card" className={INPUT} value={twitterCard} onChange={(event) => setTwitterCard(event.target.value)}><option value="summary_large_image">Summary large image</option><option value="summary">Summary</option></select></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run}>Run tool</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {result && (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-black/40">
            {image && <div className="flex h-40 items-center justify-center bg-slate-200 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">Image preview loads from the URL when shared</div>}
            <div className="space-y-1 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{siteName || 'Site name'}</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{title || 'Page title'}</p>
              <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{description || 'Page description'}</p>
              <p className="truncate text-[11px] text-slate-400">{url}</p>
            </div>
          </div>
          <OutputBlock value={result} label="Meta tags" filename="open-graph-tags.html" />
        </div>
      )}
    </div>
  );
};

/* --------------------------- Text template generator ---------------------- */

const TextTemplateGeneratorTool: React.FC = () => {
  const [template, setTemplate] = useState('Hello {{name}},\n\nYour order {{order}} is ready. Thank you for choosing {{company}}.');
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState('');
  const variables = useMemo(() => extractTemplateVariables(template), [template]);

  const run = () => {
    setError(''); setResult(''); setMissing([]);
    try {
      const rendered = renderTextTemplate(template, values);
      setResult(rendered.output);
      setMissing(rendered.missing);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not fill this template.');
    }
  };

  const reset = () => { setTemplate(''); setValues({}); setResult(''); setMissing([]); setError(''); };

  return (
    <div className={PANEL}>
      <div>
        <label className={LABEL} htmlFor="template-source">Template</label>
        <textarea id="template-source" rows={6} className={INPUT} value={template} onChange={(event) => setTemplate(event.target.value)} data-action="input" />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Use {'{{name}}'} placeholders. {variables.length ? `${variables.length} variable${variables.length === 1 ? '' : 's'} found.` : 'No placeholders found yet.'}</p>
      </div>
      {variables.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {variables.map((key) => (
            <div key={key}>
              <label className={LABEL} htmlFor={`template-${key}`}>{key}</label>
              <input id={`template-${key}`} className={INPUT} value={values[key] || ''} onChange={(event) => setValues((old) => ({ ...old, [key]: event.target.value }))} />
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={run}>Run tool</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {missing.length > 0 && <ErrorNote>Missing values: {missing.join(', ')}. The placeholders stay visible in the output.</ErrorNote>}
      <OutputBlock value={result} label="Filled text" filename="nova-template.txt" mono={false} />
    </div>
  );
};

/* --------------------------------- specs ---------------------------------- */

export const NOVA3_SPECS: Record<string, KitSpec> = {
  'toml-formatter': {
    fields: [{ key: 'text', label: 'TOML input', kind: 'textarea', rows: 12, value: '[server]\nport=8080\nname = "NOVA"\n\n[features]\nenabled = true\nports = [8080, 8443]' }],
    compute: (values) => formatToml(values.text || ''),
  },
  'svg-optimizer': {
    fields: [{ key: 'text', label: 'SVG source', kind: 'textarea', rows: 12, value: '<svg xmlns="http://www.w3.org/2000/svg" width="120.00000" height="60.00000">\n  <!-- remove this comment -->\n  <rect width="120" height="60" fill="#7657FF" />\n</svg>' }],
    compute: (values) => {
      const result = optimizeSvg(values.text || '');
      return `Saved ${result.savedPercent}% (${result.originalBytes} → ${result.outputBytes} bytes)\n\n${result.output}`;
    },
  },
  'http-header-analyzer': {
    fields: [{ key: 'text', label: 'HTTP response headers', kind: 'textarea', rows: 12, value: 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nX-Content-Type-Options: nosniff\nX-Frame-Options: DENY\nReferrer-Policy: strict-origin-when-cross-origin\nSet-Cookie: session=abc; Secure; HttpOnly; SameSite=Lax' }],
    compute: (values) => analyzeHttpHeaders(values.text || '').report,
  },
  'meeting-notes-formatter': {
    fields: [{ key: 'text', label: 'Rough meeting notes', kind: 'textarea', rows: 12, value: 'Website launch meeting\nDate: 2026-12-18\nAttendees: Asha, Ravi, Meera\nDecision: Launch the new page on Friday.\nAction: @Ravi update the pricing page due: Thursday\nAction: Asha check mobile layout\nNote: Keep the old page archived for one week.' }],
    compute: (values) => formatMeetingNotes(values.text || ''),
  },
};

/* -------------------------------- component ------------------------------- */

const CUSTOM_TOOLS: Record<string, React.FC> = {
  'pdf-metadata-editor': PdfMetadataEditorTool,
  'pdf-page-comparison': PdfPageComparisonTool,
  'pdf-blank-page-detector': PdfBlankPageDetectorTool,
  'image-sprite-sheet-generator': SpriteSheetGeneratorTool,
  'responsive-image-generator': ResponsiveImageGeneratorTool,
  'open-graph-preview': OpenGraphPreviewTool,
  'text-template-generator': TextTemplateGeneratorTool,
};

export const Nova3Tools: React.FC<{ toolSlug: string }> = ({ toolSlug }) => {
  const Custom = CUSTOM_TOOLS[toolSlug];
  if (Custom) return <Custom />;
  const spec = NOVA3_SPECS[toolSlug];
  if (spec) return <KitRunner spec={spec} toolSlug={toolSlug} />;
  return (
    <div className={PANEL} role="alert">
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This NOVA 3.0 tool has no handler yet: <code>{toolSlug}</code>.</p>
    </div>
  );
};
