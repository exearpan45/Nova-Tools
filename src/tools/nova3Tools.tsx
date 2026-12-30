import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Images, RefreshCw, Upload } from 'lucide-react';
import {
  ToolResultActions, ToolResultContainer, ToolResultCopyButton, ToolResultDownloadButton,
  ToolResultHeader, ToolResultMetadata, ToolResultPreview,
} from '../components/tool-result/ToolResult';
import { FileDropzone } from '../components/FileDropzone';
import { ProcessingProgress, type ProcessingProgressData } from '../components/ProcessingProgress';
import { ToolPanel } from '../components/ToolUI';
import { PdfJobCancelled, PdfJobError, PdfJobProgress, PdfJobReportCard, PdfJobStatus, usePdfJob } from '../components/PdfJobUI';
import { runPdfJob } from '../utils/pdf/client';
import { validateImageFile, withImageBitmap } from '../utils/imageFile';
import type { BlankPagesResult, CompareResult } from '../utils/pdf/types';
import { KitRunner, type KitSpec } from './novaKitTools';
import {
  analyzeHttpHeaders,
  buildOpenGraphPreview,
  extractTemplateVariables,
  formatMeetingNotes,
  formatToml,
  optimizeSvg,
  parseResponsiveWidths,
  parseSpriteLayout,
  renderTextTemplate,
} from '../utils/nova3';

const PANEL = 'nova-tool-panel rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';

/** Same shell and field helpers as the other PDF tools, so inputs look identical everywhere. */
const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToolPanel tone="input">
    <div className={`${PANEL} !border-0 !bg-transparent !p-0 !shadow-none`}>{children}</div>
  </ToolPanel>
);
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

type MetaKey = 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer';
type MetaValues = Record<MetaKey, string>;
const EMPTY_META: MetaValues = { title: '', author: '', subject: '', keywords: '', creator: '', producer: '' };
const META_INPUTS: { key: MetaKey; label: string; id: string; placeholder: string; hint?: string }[] = [
  { key: 'title', label: 'Title', id: 'pdf-meta-title', placeholder: 'e.g. Annual Report 2027' },
  { key: 'author', label: 'Author', id: 'pdf-meta-author', placeholder: 'Person or organisation' },
  { key: 'subject', label: 'Subject', id: 'pdf-meta-subject', placeholder: 'What the document is about' },
  { key: 'keywords', label: 'Keywords', id: 'pdf-meta-keywords', placeholder: 'report, finance, 2027', hint: 'Separate keywords with commas.' },
  { key: 'creator', label: 'Creator', id: 'pdf-meta-creator', placeholder: 'App that created the document' },
  { key: 'producer', label: 'Producer', id: 'pdf-meta-producer', placeholder: 'App that produced the PDF' },
];
function saveBlob(filename: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const pageList = (pages: number[]) => (pages.length ? pages.map((page) => `Page ${page}`).join(', ') : 'None');

const PdfMetadataEditorTool: React.FC = () => {
  const job = usePdfJob();
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [meta, setMeta] = useState<MetaValues>(EMPTY_META);
  const [original, setOriginal] = useState<MetaValues | null>(null);
  const [updateDate, setUpdateDate] = useState(true);

  const dirtyFields = original ? META_INPUTS.filter(({ key }) => meta[key] !== original[key]).map(({ key }) => key) : [];

  const onFile = async (next: File | undefined) => {
    if (!next) return;
    job.reset();
    setFile(null); setOriginal(null); setPages(0); setMeta(EMPTY_META);
    const info = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the document information…');
      const bytes = await next.arrayBuffer();
      return runPdfJob('inspectPdf', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!info) return;
    const stored: MetaValues = { title: info.title, author: info.author, subject: info.subject, keywords: info.keywords, creator: info.creator, producer: info.producer };
    setFile(next); setPages(info.pages); setOriginal(stored); setMeta(stored);
  };

  const save = async () => {
    if (job.busy) return;
    if (!file) { job.setError('Choose a PDF file first.'); return; }
    if (!dirtyFields.length && !updateDate) {
      job.setError('Nothing has changed yet. Edit at least one field (or tick "Update the Modified date to now") and save again.');
      return;    }
    const source = file;
    const fields = { ...meta };
    const result = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the file…');
      const bytes = await source.arrayBuffer();
      return runPdfJob('editPdfMetadata', { bytes, fields, updateModifiedDate: updateDate }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!result) return;
    const downloadName = source.name.replace(/\.pdf$/i, '') + '-metadata.pdf';
    saveBlob(downloadName, new Uint8Array(result.bytes), 'application/pdf');
    // Show exactly what was stored (whitespace collapsed, keywords de-duplicated).
    const stored: MetaValues = { title: result.stored.title, author: result.stored.author, subject: result.stored.subject, keywords: result.stored.keywords, creator: result.stored.creator, producer: result.stored.producer };
    setMeta(stored); setOriginal(stored);
    const count = result.changedFields.length;
    job.setReport({
      label: 'Metadata report',
      originalBytes: result.originalBytes,
      outputBytes: result.outputBytes,
      verifiedPages: result.verifiedPages,
      pagesLabel: 'Pages verified',
      notes: [
        `Updated: ${result.changedFields.join(', ')}.`,
        'The saved file was re-opened and all six fields (title, author, subject, keywords, creator, producer) read back as requested, with the page count unchanged.',
        ...(result.hasXmp ? ['This PDF also contains an XMP metadata stream. XMP is not changed by this tool, and some viewers show XMP in preference to the document information edited here.'] : []),
        'Only the document information (Info dictionary) was written. Page content, bookmarks, form fields and attachments were not touched. The original PDF was not changed.',
      ],
    });
    job.setStatus(`Saved "${downloadName}" with ${count} change${count === 1 ? '' : 's'}. The original PDF was not changed.`);
  };

  const reset = () => {
    job.reset();
    setFile(null); setOriginal(null); setPages(0); setMeta(EMPTY_META); setUpdateDate(true);
  };

  return (
    <Panel>
      <FileDropzone inputId="pdf-meta-file" label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy} onFiles={([next]) => onFile(next)} />
      {job.busy && <PdfJobProgress job={job} label="Metadata editor" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. No file was saved and your original PDF was not changed.</PdfJobCancelled>
      {file && !job.busy && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5">
            <span className="min-w-0 break-all font-semibold text-slate-700 dark:text-slate-200">{file.name}</span>
            <span className="text-slate-500 dark:text-slate-400">{formatBytes(file.size)} · {pages} page{pages === 1 ? '' : 's'}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {META_INPUTS.map(({ key, label, id, placeholder, hint }) => {
              const changed = dirtyFields.includes(key);
              return (
                <div key={key}>
                  <label className={`${LABEL} flex items-center gap-2`} htmlFor={id}>
                    <span>{label}</span>
                    {changed && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">Changed</span>}
                  </label>
                  <input
                    id={id}
                    className={INPUT}
                    value={meta[key]}
                    placeholder={placeholder}
                    maxLength={key === 'keywords' || key === 'subject' ? 500 : 300}
                    onChange={(event) => setMeta((old) => ({ ...old, [key]: event.target.value }))}
                  />
                  {hint && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
                </div>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="pdf-meta-update-date">
            <input id="pdf-meta-update-date" type="checkbox" checked={updateDate} onChange={(event) => setUpdateDate(event.target.checked)} /> Update the Modified date to now
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN} onClick={save} disabled={job.busy} data-action="primary">
              <Upload className="h-3.5 w-3.5" /> Save metadata and download
            </button>
            <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
          </div>
        </>      )}
      <PdfJobStatus message={job.busy ? '' : job.status} />
      <PdfJobReportCard report={job.report} />
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Edits the document information stored in the PDF (Info dictionary): title, author, subject, keywords, creator and producer. XMP metadata streams, bookmarks, form fields and page content are not changed. The result downloads as a new file (&lt;name&gt;-metadata.pdf) and the original PDF is not changed. Processing happens locally in your browser; the file is never uploaded.
      </p>
    </Panel>
  );
};

/* --------------------------- PDF page comparison -------------------------- */

function comparisonReport(r: CompareResult, firstLabel: string, secondLabel: string): string {
  const lines: string[] = [];
  lines.push(`First: ${firstLabel} (${r.firstPages} page${r.firstPages === 1 ? '' : 's'}, ${formatBytes(r.firstBytes)}, PDF ${r.firstVersion})`);
  lines.push(`Second: ${secondLabel} (${r.secondPages} page${r.secondPages === 1 ? '' : 's'}, ${formatBytes(r.secondBytes)}, PDF ${r.secondVersion})`);
  lines.push('');
  lines.push(`Pages compared: ${r.pages.length} — fully identical: ${r.identicalPages}`);
  lines.push(`Page differences (size or rotation, or page only in one file): ${r.geometryDifferingPages}`);
  lines.push(`Text differences (normalised whitespace): ${r.textCompared ? r.textDifferingPages : 'not compared'}`);
  lines.push(`Metadata differences: ${r.metadataDiffs.length} of ${r.metadataFieldsCompared} fields`);
  lines.push('');
  lines.push('Pages:');
  const differing = r.pages.filter((page) => page.status !== 'same');
  if (!differing.length) lines.push('  Every page matches in size, rotation and text.');
  for (const page of differing) {
    const parts: string[] = [];
    if (page.status === 'only-first') parts.push('only in the first PDF');
    else if (page.status === 'only-second') parts.push('only in the second PDF');
    if (page.geometryDiffs.length) parts.push(page.geometryDiffs.join('; '));
    if (page.text === 'different') parts.push(`text differs (${page.firstTextChars} → ${page.secondTextChars} characters)`);
    lines.push(`  Page ${page.page}: ${parts.join(' · ')}`);
  }
  lines.push('');
  lines.push('Document information:');
  if (!r.metadataDiffs.length) lines.push(`  All ${r.metadataFieldsCompared} fields match.`);
  for (const diff of r.metadataDiffs) lines.push(`  ${diff.field}: "${diff.first || '(not set)'}" → "${diff.second || '(not set)'}"`);
  lines.push('');
  lines.push(`Compared: page count, each page's width, height and rotation, ${r.metadataFieldsCompared} document-information fields (Title, Author, Subject, Keywords, Creator, Producer, Created, Modified) and each page's text.`);
  lines.push(r.textNote);
  lines.push('Nothing was uploaded and neither PDF was changed.');
  return lines.join('\n');
}

const PdfPageComparisonTool: React.FC = () => {
  const job = usePdfJob();
  const [first, setFirst] = useState<File | null>(null);
  const [second, setSecond] = useState<File | null>(null);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [names, setNames] = useState({ first: '', second: '' });
  const pick = (which: 'first' | 'second', next: File | undefined) => {
    job.reset(); setResult(null);
    if (!next) { if (which === 'first') setFirst(null); else setSecond(null); return; }
    if (next.size > MAX_FILE_BYTES) { job.setError(`"${next.name}" is larger than 50 MB. Use PDFs smaller than 50 MB.`); return; }
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) { job.setError(`"${next.name}" is not a PDF. Choose PDF files only.`); return; }
    if (which === 'first') setFirst(next); else setSecond(next);
  };

  const compare = async () => {
    if (job.busy) return;
    if (!first || !second) { job.setError('Choose both PDF files first.'); return; }
    const a = first; const b = second;
    setResult(null);
    const res = await job.run(async (ctx) => {
      ctx.setProgress(2, 'Reading both files…');
      const [firstBytes, secondBytes] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
      return runPdfJob('comparePdfDocuments', { first: firstBytes, second: secondBytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!res) return;
    setResult(res); setNames({ first: a.name, second: b.name });
    job.setStatus(`Compared ${res.pages.length} page position${res.pages.length === 1 ? '' : 's'}: ${res.identicalPages} identical, ${res.pages.length - res.identicalPages} with differences. Neither PDF was changed.`);  };

  const swap = () => { job.reset(); setResult(null); setFirst(second); setSecond(first); };
  const reset = () => { job.reset(); setFirst(null); setSecond(null); setResult(null); };

  const card = (which: 'first' | 'second', file: File | null) => (
    <div>
      <FileDropzone
        inputId={which === 'first' ? 'pdf-compare-first' : 'pdf-compare-second'}
        label={which === 'first' ? 'First PDF (original)' : 'Second PDF (changed)'}
        accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy}
        onFiles={([next]) => pick(which, next)}
      />
      <p className="mt-1 break-all text-[11px] text-slate-500 dark:text-slate-400">{file ? `${file.name} · ${formatBytes(file.size)}` : 'No file chosen yet.'}</p>
    </div>
  );

  const report = useMemo(() => (result ? comparisonReport(result, names.first, names.second) : ''), [result, names]);

  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {card('first', first)}
        {card('second', second)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={compare} disabled={job.busy} data-action="primary">
          <Upload className="h-3.5 w-3.5" /> {job.busy ? 'Comparing…' : 'Compare PDFs'}
        </button>
        <button type="button" className={BTN2} onClick={swap} disabled={job.busy || (!first && !second)}><RefreshCw className="h-3.5 w-3.5" /> Swap</button>
        <button type="button" className={BTN2} onClick={reset} disabled={job.busy}>Reset</button>
      </div>
      {job.busy && <PdfJobProgress job={job} label="PDF comparison" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. Nothing was compared or changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {result && !job.busy && (
        <section
          aria-label="Comparison result"
          data-identical-pages={result.identicalPages}
          data-differing-pages={result.pages.length - result.identicalPages}
          data-text-compared={String(result.textCompared)}
          className="space-y-3 rounded-xl border border-slate-200 p-4 text-xs dark:border-white/10"
        >
          <div>
            <span className={LABEL}>Result</span>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {result.pages.length - result.identicalPages === 0 && result.metadataDiffs.length === 0
                ? 'No differences found'
                : `${result.pages.length - result.identicalPages} page position${result.pages.length - result.identicalPages === 1 ? '' : 's'} differ · ${result.metadataDiffs.length} metadata field${result.metadataDiffs.length === 1 ? '' : 's'} differ`}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([
              ['Pages (first vs second)', `${result.firstPages} vs ${result.secondPages}`],
              ['Identical pages', String(result.identicalPages)],
              ['Page size/rotation differences', String(result.geometryDifferingPages)],
              ['Text differences', result.textCompared ? String(result.textDifferingPages) : 'Not compared'],
              ['Metadata differences', `${result.metadataDiffs.length} of ${result.metadataFieldsCompared}`],
              ['PDF version', `${result.firstVersion} vs ${result.secondVersion}`],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <span className={LABEL}>Pages</span>
            {result.pages.every((page) => page.status === 'same') ? (
              <p className="text-slate-600 dark:text-slate-300">Every page matches in size, rotation and text.</p>
            ) : (
              <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                {result.pages.filter((page) => page.status !== 'same').map((page) => (
                  <li key={page.page} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">Page {page.page}</span>
                    {page.status === 'only-first' && <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-600 dark:text-rose-400">only in the first PDF</span>}
                    {page.status === 'only-second' && <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-600 dark:text-sky-400">only in the second PDF</span>}
                    {page.geometryDiffs.map((diff) => (
                      <span key={diff} className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-400">{diff}</span>
                    ))}
                    {page.text === 'different' && (
                      <span className="rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] text-violet-700 dark:text-violet-300">text differs ({page.firstTextChars} → {page.secondTextChars} characters)</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <span className={LABEL}>Document information</span>
            {result.metadataDiffs.length === 0 ? (
              <p className="text-slate-600 dark:text-slate-300">All {result.metadataFieldsCompared} fields match (Title, Author, Subject, Keywords, Creator, Producer, Created, Modified).</p>
            ) : (
              <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                {result.metadataDiffs.map((diff) => (
                  <li key={diff.field} className="break-words [overflow-wrap:anywhere]">
                    <span className="font-semibold">{diff.field}:</span> “{diff.first || 'not set'}” → “{diff.second || 'not set'}”
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="leading-5 text-slate-500 dark:text-slate-400">
            Compared: page count, each page’s width, height and rotation, {result.metadataFieldsCompared} document-information fields, and each page’s text. {result.textNote}
          </p>
        </section>
      )}
      <OutputBlock value={result && !job.busy ? report : ''} label="Text report" filename="pdf-comparison.txt" />
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Compares two PDFs page by page for structure, metadata and text. It does not compare images, fonts, vector graphics, layout positions or rendered appearance, and neither file is uploaded or changed.
      </p>
    </Panel>
  );
};

/* ------------------------- PDF blank page detector ------------------------ */

const PdfBlankPageDetectorTool: React.FC = () => {
  const job = usePdfJob();
  const [result, setResult] = useState<{ name: string; size: number; scan: BlankPagesResult } | null>(null);
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    job.reset();
    setResult(null);
    // Runs in the shared PDF worker with pdf.js; the file never leaves this device.
    const scan = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the PDF…');
      const bytes = await file.arrayBuffer();
      return runPdfJob('detectBlankPages', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (scan) setResult({ name: file.name, size: file.size, scan });
  };

  const scan = result?.scan;
  return (
    <Panel>
      <FileDropzone inputId="pdf-blank-file" label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy} onFiles={([file]) => onFile(file)} />
      {job.busy && <PdfJobProgress job={job} label="Blank page scan" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>
      {scan && result && !job.busy && (
        <section
          aria-label="Blank page scan result"
          data-blank-pages={JSON.stringify(scan.blankPages)}
          data-pages-checked={scan.pagesChecked}
          className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10"
        >
          <div>
            <span className={LABEL}>Likely blank pages</span>
            {scan.blankPages.length ? (
              <>
                <p className="text-4xl font-bold nova-accent-text" data-blank-count={scan.blankPages.length}>{scan.blankPages.length}</p>
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">Likely blank: {scan.blankPages.map((page) => `Page ${page}`).join(', ')}</p>
              </>
            ) : (
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">No pages look blank.</p>
            )}
            <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">{result.name} · {formatBytes(result.size)}</p>
          </div>
          <dl className="divide-y divide-slate-100 text-xs dark:divide-white/5">
            {([
              ['Pages checked', `${scan.pagesChecked} of ${scan.totalPages}${scan.truncated ? ` (only the first ${scan.pagesChecked} pages were scanned)` : ''}`],
              ['Likely blank', pageList(scan.blankPages)],
              ['Image-only pages (not blank)', pageList(scan.imageOnlyPages)],
              ['Drawing-only pages (not blank)', pageList(scan.drawingOnlyPages)],
              ['Pages with selectable text', String(scan.textPageCount)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
                <dt className="font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="break-words text-right text-slate-800 dark:text-slate-100 [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            A page is marked likely blank when it has no selectable text, no images and no vector drawing commands. Scanned pages count as image pages, and a page that only draws a background shape is listed as drawing-only, not blank. Pages are never removed or changed — preview any page before removing it, for example with PDF Page Deleter.
          </p>
        </section>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Scans every page for text, images and vector drawings and reports pages where nothing is drawn. This is a heuristic check: scanned pages are not OCRed and nothing is deleted. Read locally in your browser; the file is not uploaded and is never changed.
      </p>
    </Panel>  );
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

  const pick = async (list: FileList | File[] | null) => {
    setError(''); setResult(''); setPreviewUrl('');
    const next = Array.from(list || []);
    if (next.length > 100) { setError('Choose 100 images or fewer.'); setFiles([]); return; }
    // Each file must contain a real image header, not just an image MIME type.
    for (const file of next) {
      const checked = await validateImageFile(file, ['png', 'jpeg', 'webp', 'gif'], 20 * 1024 * 1024);
      if (!checked.ok) { setError(checked.error); setFiles([]); return; }
    }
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
        const cell = layout.cells[index];
        await withImageBitmap(files[index], async (bitmap) => {
          const scale = Math.min(cell.width / bitmap.width, cell.height / bitmap.height);
          const drawWidth = Math.max(1, Math.round(bitmap.width * scale));
          const drawHeight = Math.max(1, Math.round(bitmap.height * scale));
          const x = cell.x + Math.floor((cell.width - drawWidth) / 2);
          const y = cell.y + Math.floor((cell.height - drawHeight) / 2);
          context.drawImage(bitmap, x, y, drawWidth, drawHeight);
        });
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
    <div className="nova-image-tool" data-image-tool="image-sprite-sheet-generator">
      <section className="nova-image-card nova-image-card--flush">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><Images /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Step 1</p>
              <h3 className="nova-image-card-title">Source images</h3>
              <p className="nova-image-card-sub">{files.length ? `${files.length} image${files.length === 1 ? '' : 's'} selected.` : 'Up to 100 images, 20 MB each. Files stay on your device.'}</p>
            </div>
          </div>
        </header>
        <FileDropzone inputId="sprite-files" label="Images (PNG, JPEG, WebP or GIF)" accept="image/png,image/jpeg,image/webp,image/gif" multiple maxSizeBytes={20 * 1024 * 1024} compact onFiles={(list) => pick(list)} />
      </section>
      <section className="nova-image-card">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Step 2</p>
              <h3 className="nova-image-card-title">Sheet layout</h3>
              <p className="nova-image-card-sub">Choose the grid, cell size, gap and background colour.</p>
            </div>
          </div>
        </header>
        <div className="nova-image-fields nova-image-fields--3">
          <div><label className={LABEL} htmlFor="sprite-columns">Columns</label><input id="sprite-columns" type="number" min={1} max={20} className={INPUT} value={columns} onChange={(event) => setColumns(Number(event.target.value))} /></div>
          <div><label className={LABEL} htmlFor="sprite-width">Cell width (px)</label><input id="sprite-width" type="number" min={8} max={2048} className={INPUT} value={cellWidth} onChange={(event) => setCellWidth(Number(event.target.value))} /></div>
          <div><label className={LABEL} htmlFor="sprite-height">Cell height (px)</label><input id="sprite-height" type="number" min={8} max={2048} className={INPUT} value={cellHeight} onChange={(event) => setCellHeight(Number(event.target.value))} /></div>
          <div><label className={LABEL} htmlFor="sprite-gap">Gap (px)</label><input id="sprite-gap" type="number" min={0} max={64} className={INPUT} value={gap} onChange={(event) => setGap(Number(event.target.value))} /></div>
          <div><label className={LABEL} htmlFor="sprite-bg">Background</label><input id="sprite-bg" type="color" className={INPUT} value={background === '#00000000' ? '#000000' : background} onChange={(event) => setBackground(event.target.value)} /></div>
        </div>
      </section>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Building sprite sheet' : opStatus === 'success' ? 'Sprite sheet ready' : 'Build failed'}
          delayMs={200}
        />
      )}
      <div className="nova-image-actions">
        <button type="button" data-action="primary" className="nova-image-btn nova-image-btn--primary" onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Building…' : 'Run tool'}</button>
        <button type="button" data-action="reset" className="nova-image-btn nova-image-btn--secondary" onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {previewUrl && (
        <section className="nova-image-card nova-image-card--output">
          <header className="nova-image-card-head">
            <div className="nova-image-card-heading">
              <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
              <div className="min-w-0">
                <p className="nova-image-kicker">Output</p>
                <h3 className="nova-image-card-title">Sprite sheet preview</h3>
                <p className="nova-image-card-sub">Download the PNG, or copy the CSS positions below.</p>
              </div>
            </div>
            <a className="nova-image-btn nova-image-btn--primary" href={previewUrl} download={downloadName}><Download className="h-3.5 w-3.5" /> Download {downloadName}</a>
          </header>
          <div className="nova-image-preview-body nova-image-preview-body--plain">
            <img src={previewUrl} alt="Sprite sheet preview" />
          </div>
        </section>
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

  const pick = async (next: File | undefined) => {
    setError(''); clearOutputs();
    if (!next) { setFile(null); return; }
    const checked = await validateImageFile(next, ['png', 'jpeg', 'webp'], MAX_FILE_BYTES);
    if (!checked.ok) { setError(checked.error); setFile(null); return; }
    setFile(next);
  };

  const run = async () => {
    if (!file) { setError('Choose an image first.'); return; }
    setBusy(true); setError(''); clearOutputs();
    setOpStatus('running');
    setOpProgress({ stage: 'Decoding source image', percent: null, detail: file.name });
    let pending: ResponsiveOutput[] = [];
    try {
      const requested = parseResponsiveWidths(widths);
      if (!Number.isFinite(quality) || quality < 1 || quality > 100) throw new Error('Quality must be between 1 and 100.');
      await withImageBitmap(file, async (bitmap) => {
      pending = [];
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
        const item: ResponsiveOutput = { width, url: URL.createObjectURL(blob), size: blob.size, name };
        next.push(item);
        pending.push(item);
      }
      outputsRef.current = next;
      pending = [];
      setOutputs(next);
      setSrcset(next.map((item) => `${item.name} ${item.width}w`).join(', '));
      if (targets.some((width) => width === bitmap.width && requested.some((requestedWidth) => requestedWidth > bitmap.width))) {
        setError('Some widths were larger than the source image, so the source width was used instead of upscaling.');
      }
      setOpStatus('success');
      setOpProgress({ stage: 'Responsive images ready', percent: 100, detail: `${next.length} variant(s) created` });
      });
    } catch (caught) {
      pending.forEach((item) => URL.revokeObjectURL(item.url));
      pending = [];
      setError(caught instanceof Error ? caught.message : 'Could not create the responsive images.');
      setOpStatus('error');
      setOpProgress({ stage: 'Could not create variants', percent: null, detail: caught instanceof Error ? caught.message : 'Could not create the responsive images.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => { setFile(null); clearOutputs(); setError(''); };

  return (
    <div className="nova-image-tool" data-image-tool="responsive-image-generator">
      <section className="nova-image-card nova-image-card--flush">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Step 1</p>
              <h3 className="nova-image-card-title">Source image</h3>
              <p className="nova-image-card-sub">{file ? `${file.name} · ${formatBytes(file.size)}` : 'The image stays on your device. Nothing is uploaded.'}</p>
            </div>
          </div>
        </header>
        <FileDropzone inputId="responsive-file" label="Source image" accept="image/png,image/jpeg,image/webp" maxSizeBytes={MAX_FILE_BYTES} compact onFiles={([next]) => pick(next)} />
      </section>
      <section className="nova-image-card">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><Images /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Step 2</p>
              <h3 className="nova-image-card-title">Output widths and format</h3>
              <p className="nova-image-card-sub">Each width becomes its own download and one srcset line. Widths larger than the source are capped at the source width.</p>
            </div>
          </div>
        </header>
        <div className="nova-image-fields nova-image-fields--3">
          <div><label className={LABEL} htmlFor="responsive-widths">Widths (px)</label><input id="responsive-widths" className={INPUT} value={widths} onChange={(event) => setWidths(event.target.value)} placeholder="320, 640, 960" /></div>
          <div><label className={LABEL} htmlFor="responsive-format">Format</label><select id="responsive-format" className={INPUT} value={format} onChange={(event) => setFormat(event.target.value)}><option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></div>
          <div><label className={LABEL} htmlFor="responsive-quality">Quality (1–100)</label><input id="responsive-quality" type="number" min={1} max={100} className={INPUT} value={quality} onChange={(event) => setQuality(Number(event.target.value))} /></div>
        </div>
      </section>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Generating responsive images' : opStatus === 'success' ? 'Images ready' : 'Generation failed'}
          delayMs={200}
        />
      )}
      <div className="nova-image-actions">
        <button type="button" data-action="primary" className="nova-image-btn nova-image-btn--primary" onClick={run} disabled={busy}><Upload className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Run tool'}</button>
        <button type="button" data-action="reset" className="nova-image-btn nova-image-btn--secondary" onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {outputs.length > 0 && (
        <section className="nova-image-card nova-image-card--output">
          <header className="nova-image-card-head">
            <div className="nova-image-card-heading">
              <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
              <div className="min-w-0">
                <p className="nova-image-kicker">Output</p>
                <h3 className="nova-image-card-title">Responsive images</h3>
                <p className="nova-image-card-sub">{outputs.length} file{outputs.length === 1 ? '' : 's'} ready. Download each size, or copy the srcset snippet below.</p>
              </div>
            </div>
          </header>
          <div className="grid gap-2 sm:grid-cols-2">
            {outputs.map((item) => (
              <div key={item.width} className="nova-image-output-row">
                <div className="min-w-0">
                  <p className="nova-image-output-name">{item.name}</p>
                  <p className="nova-image-output-meta">{item.width} px wide · {formatBytes(item.size)}</p>
                </div>
                <a className="nova-image-btn nova-image-btn--secondary" href={item.url} download={item.name}><Download className="h-3.5 w-3.5" /> Download</a>
              </div>
            ))}
          </div>
          <OutputBlock value={`srcset="${srcset}"`} label="srcset snippet" filename="responsive-srcset.txt" />
        </section>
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
  if (spec) {
    if (toolSlug === 'svg-optimizer') {
      return (
        <div className="nova-image-tool nova-image-kit" data-image-tool={toolSlug}>
          <KitRunner spec={spec} toolSlug={toolSlug} />
        </div>
      );
    }
    return <KitRunner spec={spec} toolSlug={toolSlug} />;
  }
  return (
    <div className={PANEL} role="alert">
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This NOVA 3.0 tool has no handler yet: <code>{toolSlug}</code>.</p>
    </div>
  );
};
