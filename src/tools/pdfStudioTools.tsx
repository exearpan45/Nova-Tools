/**
 * NOVA PDF Studio — core PDF tools that run through the shared PDF worker:
 * Merger, Splitter, Page Extractor, Page Deleter, Page Rotator and Image to PDF.
 *
 * Every tool validates files in the engine (signature, size, encryption), shows
 * real progress with Cancel, re-opens the saved PDF before offering it, and
 * reports real byte counts and verified page counts.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FilePlus2, GripVertical, RefreshCw, RotateCw, Trash2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import {
  PdfJobCancelled, PdfJobError, PdfJobProgress, PdfJobReportCard, PdfJobStatus, usePdfJob,
} from '../components/PdfJobUI';
import { ToolField, ToolPanel } from '../components/ToolUI';
import { moveArrayItem } from '../utils/moveArrayItem';
import { parsePdfPageRanges } from '../utils/pdfPageRanges';
import { buildSplitGroups } from '../utils/pdfSplitPlan';
import { runPdfJob } from '../utils/pdf/client';
import { PdfError } from '../utils/pdf/errors';

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[var(--nova-accent)] disabled:opacity-50 dark:border-white/10 dark:text-slate-200';
const DOWNLOAD = 'nova-accent-button inline-flex items-center gap-1.5 px-4 py-2.5 text-sm';
const MAX_PDF_BYTES = 150 * 1024 * 1024;
const MAX_IMAGE_BYTES = 60 * 1024 * 1024;
const MAX_PDF_LABEL = '150 MB per file, 250 MB total';

function displayBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Object URL ownership: every URL created here is revoked on clear or unmount. */
function useOutputUrls() {
  const urlsRef = useRef<string[]>([]);
  const clear = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
  };
  useEffect(() => () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
  }, []);
  const makePdf = (bytes: ArrayBuffer) => {
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    urlsRef.current.push(url);
    return url;
  };
  return { clear, makePdf };
}

let nextItemId = 0;

/* -------------------------------- 1. Merger ------------------------------- */

interface MergeItem {
  id: number;
  file: File;
  pages: number | null;
}

export const PdfMergerTool: React.FC = () => {
  const job = usePdfJob();
  const urls = useOutputUrls();
  const [items, setItems] = useState<MergeItem[]>([]);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [showInputError, setShowInputError] = useState(false);
  const dragIndexRef = useRef<number | null>(null);

  const clearOutput = () => {
    urls.clear();
    setOutputUrl(null);
  };

  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    clearOutput();
    job.reset();
    setShowInputError(false);
    const added: MergeItem[] = files.map((file) => ({ id: (nextItemId += 1), file, pages: null }));
    setItems((prev) => [...prev, ...added]);
    // Read page counts for the file list only; a failure here is reported when merging.
    void (async () => {
      for (const item of added) {
        try {
          const info = await runPdfJob('inspectPdf', { bytes: await item.file.arrayBuffer() });
          setItems((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, pages: info.pages } : entry)));
        } catch {
          setItems((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, pages: -1 } : entry)));
        }
      }
    })();
  };

  const move = (index: number, delta: -1 | 1) => {
    clearOutput();
    job.reset();
    setItems((prev) => moveArrayItem(prev, index, delta));
  };

  const remove = (id: number) => {
    clearOutput();
    job.reset();
    setItems((prev) => prev.filter((entry) => entry.id !== id));
  };

  const moveTo = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    clearOutput();
    job.reset();
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const merge = async () => {
    if (items.length < 2) {
      setShowInputError(true);
      return;
    }
    setShowInputError(false);
    clearOutput();
    await job.run(async (ctx) => {
      const inputs = [];
      for (const item of items) {
        inputs.push({ name: item.file.name, bytes: await item.file.arrayBuffer() });
      }
      const result = await runPdfJob('mergePdfs', { files: inputs }, { signal: ctx.signal, onProgress: ctx.onProgress });
      const url = urls.makePdf(result.bytes);
      setOutputUrl(url);
      job.setReport({
        label: 'Merge report',
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [
          `${result.fileCount} files merged in the order listed. The saved PDF was re-opened and all ${result.verifiedPages} pages were counted.`,
          `Page order: ${items.map((item) => item.file.name).join(' → ')}`,
        ],
        footnote: 'The original PDF files were not changed.',
      });
      job.setStatus(`Created "merged-document.pdf" (${displayBytes(result.outputBytes)}). The original files were not changed.`);
      return result;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose PDF files"
        hint={`PDF only, up to ${MAX_PDF_LABEL}. Files stay on your device. Add two or more files, then set the order below.`}
        accept="application/pdf,.pdf"
        multiple
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel="150 MB per file"
        disabled={job.busy}
        onFiles={addFiles}
      />
      {items.length > 0 && (
        <ol className="space-y-2" aria-label="Files to merge">
          {items.map((item, index) => (
            <li
              key={item.id}
              draggable={!job.busy}
              onDragStart={(event) => {
                dragIndexRef.current = index;
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(index));
              }}
              onDragOver={(event) => { if (dragIndexRef.current !== null) event.preventDefault(); }}
              onDrop={(event) => {
                event.preventDefault();
                const from = dragIndexRef.current ?? Number(event.dataTransfer.getData('text/plain'));
                dragIndexRef.current = null;
                if (Number.isInteger(from)) moveTo(from, index);
              }}
              onDragEnd={() => { dragIndexRef.current = null; }}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-white/10"
            >
              <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold dark:bg-white/10">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white" title={item.file.name}>{item.file.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {displayBytes(item.file.size)} · {item.pages === null ? 'reading pages…' : item.pages < 0 ? 'pages unreadable' : `${item.pages} page${item.pages === 1 ? '' : 's'}`}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className={BTN2} aria-label={`Move ${item.file.name} up`} onClick={() => move(index, -1)} disabled={index === 0 || job.busy}><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" className={BTN2} aria-label={`Move ${item.file.name} down`} onClick={() => move(index, 1)} disabled={index === items.length - 1 || job.busy}><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" className={BTN2} aria-label={`Remove ${item.file.name}`} onClick={() => remove(item.id)} disabled={job.busy}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {showInputError && (
        <PdfJobError message="Select at least two PDF files to merge." />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void merge()} disabled={items.length < 2 || job.busy}>
          Merge {items.length > 0 ? `${items.length} PDF${items.length === 1 ? '' : 's'}` : 'PDFs'}
        </button>
        {items.length > 0 && (
          <button type="button" className={BTN2} onClick={() => { setItems([]); clearOutput(); job.reset(); setShowInputError(false); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label="Merge" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. Nothing was saved and your original files were not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputUrl && !job.busy && (
        <div className="flex flex-wrap items-center gap-3">
          <a href={outputUrl} download="merged-document.pdf" className={DOWNLOAD}>
            <Download className="h-4 w-4" /> Download merged-document.pdf
          </a>
        </div>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Drag files or use the arrows to set the order. Files are merged in the exact order shown. Pages are copied as they are, so text, forms and links stay intact. Merging happens in your browser; nothing is uploaded.
      </p>
    </div>
  );
};

/* ---------------------------- 2. Page selection --------------------------- */

type PageMode = 'extract' | 'delete' | 'rotate';

const MODE_COPY: Record<PageMode, { title: string; label: string; button: string; output: string; report: string }> = {
  extract: { title: 'Pages to extract', label: 'pages-extract', button: 'Extract pages', output: 'selected-pages.pdf', report: 'Extract report' },
  delete: { title: 'Pages to remove', label: 'pages-remove', button: 'Remove pages', output: 'page-removed.pdf', report: 'Delete pages report' },
  rotate: { title: 'Pages to rotate', label: 'pages-rotate', button: 'Rotate pages', output: 'rotated-document.pdf', report: 'Rotate report' },
};

const PageEditTool: React.FC<{ mode: PageMode }> = ({ mode }) => {
  const copy = MODE_COPY[mode];
  const job = usePdfJob();
  const urls = useOutputUrls();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [range, setRange] = useState('');
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const inspectToken = useRef(0);

  const clearOutput = () => {
    urls.clear();
    setOutputUrl(null);
  };

  const onFile = (next: File | undefined) => {
    if (!next) return;
    clearOutput();
    job.reset();
    setFile(next);
    setPageCount(null);
    setRange('');
    const token = (inspectToken.current += 1);
    void (async () => {
      try {
        const info = await runPdfJob('inspectPdf', { bytes: await next.arrayBuffer() });
        if (inspectToken.current === token) setPageCount(info.pages);
      } catch {
        if (inspectToken.current === token) setPageCount(null);
      }
    })();
  };

  const run = async () => {
    if (!file) {
      job.setError('Choose a PDF file first.');
      return;
    }
    clearOutput();
    await job.run(async (ctx) => {
      let total = pageCount;
      if (!total) {
        const info = await runPdfJob('inspectPdf', { bytes: await file.arrayBuffer() }, { signal: ctx.signal, onProgress: ctx.onProgress });
        total = info.pages;
        setPageCount(total);
      }
      let pages: number[];
      try {
        pages = parsePdfPageRanges(range, total);
      } catch (error) {
        throw new PdfError('unsupported', error instanceof Error ? error.message : 'Enter page numbers or ranges such as 1, 3, 5-8.');
      }
      const bytes = await file.arrayBuffer();
      const result = await runPdfJob(
        'editPdfPages',
        { bytes, mode, pages, angle: mode === 'rotate' ? angle : undefined },
        { signal: ctx.signal, onProgress: ctx.onProgress },
      );
      const list = result.touchedPages.map((index) => index + 1).join(', ');
      const url = urls.makePdf(result.bytes);
      setOutputUrl(url);

      let summary: string;
      if (mode === 'extract') {
        summary = `Copied pages ${list} from the ${result.inputPages}-page original.`;
      } else if (mode === 'delete') {
        summary = `Removed pages ${list} of ${result.inputPages}. ${result.pages} page${result.pages === 1 ? '' : 's'} remain${result.pages === 1 ? 's' : ''}.`;
      } else {
        summary = `Rotated pages ${list} by ${angle}° clockwise. All ${result.inputPages} pages keep their original size.`;
      }
      job.setReport({
        label: copy.report,
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [summary, 'The saved PDF was re-opened to check the page count and page order.'],
        footnote: 'The original PDF was not changed.',
      });
      job.setStatus(`Created "${copy.output}" (${displayBytes(result.outputBytes)}). The original PDF was not changed.`);
      return result;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint={`PDF only, up to ${MAX_PDF_LABEL}. The file stays on your device.`}
        accept="application/pdf,.pdf"
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel="150 MB per file"
        disabled={job.busy}
        onFiles={([next]) => onFile(next)}
      />
      {file && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-white/10">
          <span className="break-all font-semibold text-slate-800 dark:text-slate-100">{file.name}</span>
          <span className="text-slate-500 dark:text-slate-400">
            {displayBytes(file.size)} · {pageCount === null ? 'reading page count…' : `${pageCount} page${pageCount === 1 ? '' : 's'}`}
          </span>
        </div>
      )}
      <ToolField
        label={copy.title}
        hint={pageCount ? `Use page numbers or ranges, for example 1, 3, 5-8 (1-${pageCount}).` : 'Use page numbers or ranges, for example 1, 3, 5-8.'}
      >
        <input
          className={`${INPUT} font-mono`}
          aria-label={copy.title}
          placeholder="1, 2, 4-6"
          value={range}
          inputMode="text"
          autoComplete="off"
          onChange={(event) => setRange(event.target.value)}
          disabled={job.busy}
        />
      </ToolField>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN2} onClick={() => file && pageCount ? setRange(`1-${pageCount}`) : setRange('1')} disabled={job.busy || !file}>
          Select all pages
        </button>
        <button type="button" className={BTN2} onClick={() => setRange('')} disabled={job.busy || !range}>
          Clear selection
        </button>
      </div>
      {mode === 'rotate' && (
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">Rotation (clockwise)</span>
          <div className="flex flex-wrap gap-2">
            {([90, 180, 270] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAngle(value)}
                aria-pressed={angle === value}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${angle === value ? 'border-rose-400 bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'border-slate-200 text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200'}`}
                disabled={job.busy}
              >
                <RotateCw className="h-3.5 w-3.5" /> {value}° Clockwise
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void run()} disabled={!file || job.busy}>
          {copy.button}
        </button>
        {file && (
          <button type="button" className={BTN2} onClick={() => { setFile(null); setPageCount(null); setRange(''); clearOutput(); job.reset(); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label={copy.button} />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputUrl && !job.busy && (
        <a href={outputUrl} download={copy.output} className={DOWNLOAD}>
          <Download className="h-4 w-4" /> Download {copy.output}
        </a>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Page numbers start at 1. Every range is checked before work starts, so a typo or an out-of-range page never produces a partial file. The original PDF is not changed.
      </p>
    </div>
  );
};

export const PdfExtractorTool: React.FC = () => <PageEditTool mode="extract" />;
export const PdfDeleterTool: React.FC = () => <PageEditTool mode="delete" />;
export const PdfRotatorTool: React.FC = () => <PageEditTool mode="rotate" />;

/* -------------------------------- 3. Splitter ----------------------------- */

type SplitMode = 'one' | 'separate' | 'groups';

interface SplitOutputFile {
  name: string;
  url: string;
  pages: number;
}

export const PdfSplitterTool: React.FC = () => {
  const job = usePdfJob();
  const urls = useOutputUrls();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [range, setRange] = useState('');
  const [mode, setMode] = useState<SplitMode>('one');
  const [groupSize, setGroupSize] = useState('2');
  const [outputs, setOutputs] = useState<SplitOutputFile[]>([]);
  const inspectToken = useRef(0);

  const clearOutput = () => {
    urls.clear();
    setOutputs([]);
  };

  const onFile = (next: File | undefined) => {
    if (!next) return;
    clearOutput();
    job.reset();
    setFile(next);
    setPageCount(null);
    setRange('');
    const token = (inspectToken.current += 1);
    void (async () => {
      try {
        const info = await runPdfJob('inspectPdf', { bytes: await next.arrayBuffer() });
        if (inspectToken.current === token) setPageCount(info.pages);
      } catch {
        if (inspectToken.current === token) setPageCount(null);
      }
    })();
  };

  const split = async () => {
    if (!file) {
      job.setError('Choose a PDF file first.');
      return;
    }
    clearOutput();
    await job.run(async (ctx) => {
      let total = pageCount;
      if (!total) {
        const info = await runPdfJob('inspectPdf', { bytes: await file.arrayBuffer() }, { signal: ctx.signal, onProgress: ctx.onProgress });
        total = info.pages;
        setPageCount(total);
      }
      let selected: number[];
      try {
        selected = parsePdfPageRanges(range, total);
      } catch (error) {
        throw new PdfError('unsupported', error instanceof Error ? error.message : 'Enter page numbers or ranges such as 1, 3, 5-8.');
      }
      let groups: { name: string; indices: number[] }[];
      if (mode === 'groups') {
        const perFile = Number(groupSize);
        if (!Number.isInteger(perFile) || perFile < 1 || perFile > 100) {
          throw new PdfError('unsupported', 'Enter how many pages each output file should contain (1 to 100).');
        }
        const partitions: { name: string; indices: number[] }[] = [];
        for (let start = 0, part = 1; start < selected.length; start += perFile, part += 1) {
          partitions.push({ name: `part-${part}.pdf`, indices: selected.slice(start, start + perFile) });
        }
        groups = partitions;
      } else {
        try {
          groups = buildSplitGroups(selected, mode === 'separate');
        } catch (error) {
          throw new PdfError('unsupported', error instanceof Error ? error.message : 'Select at least one page to split.');
        }
      }
      const bytes = await file.arrayBuffer();
      const result = await runPdfJob(
        'splitPdf',
        { bytes, groups: groups.map((group) => ({ name: group.name, pages: group.indices })) },
        { signal: ctx.signal, onProgress: ctx.onProgress },
      );
      const files: SplitOutputFile[] = result.outputs.map((item) => ({
        name: item.name,
        url: urls.makePdf(item.bytes),
        pages: item.pages,
      }));
      setOutputs(files);
      job.setReport({
        label: 'Split report',
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [
          `Selected pages ${selected.map((index) => index + 1).join(', ')} from the ${total}-page original. Each output file was re-opened and its pages counted.`,
          `Produced ${files.length} file${files.length === 1 ? '' : 's'}: ${files.map((entry) => entry.name).join(', ')}`,
        ],
        footnote: 'The original PDF was not changed.',
      });
      job.setStatus(`Created ${files.length} file${files.length === 1 ? '' : 's'} from "${file.name}". The original PDF was not changed.`);
      return result;
    });
  };

  const modeOption = (value: SplitMode, label: string, hint: string) => (
    <label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-xs transition-colors ${mode === value ? 'border-rose-400 bg-rose-500/5' : 'border-slate-200 dark:border-white/10'}`}>
      <input type="radio" name="split-mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="mt-0.5" disabled={job.busy} />
      <span>
        <span className="block font-semibold text-slate-800 dark:text-slate-100">{label}</span>
        <span className="text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint={`PDF only, up to ${MAX_PDF_LABEL}. The file stays on your device.`}
        accept="application/pdf,.pdf"
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel="150 MB per file"
        disabled={job.busy}
        onFiles={([next]) => onFile(next)}
      />
      {file && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-white/10">
          <span className="break-all font-semibold text-slate-800 dark:text-slate-100">{file.name}</span>
          <span className="text-slate-500 dark:text-slate-400">
            {displayBytes(file.size)} · {pageCount === null ? 'reading page count…' : `${pageCount} page${pageCount === 1 ? '' : 's'}`}
          </span>
        </div>
      )}
      <ToolField
        label="Pages to split"
        hint={pageCount ? `Use page numbers or ranges, for example 1, 3, 5-8 (1-${pageCount}).` : 'Use page numbers or ranges, for example 1, 3, 5-8.'}
      >
        <input
          className={`${INPUT} font-mono`}
          aria-label="Pages to split"
          placeholder="1, 2, 4-6"
          value={range}
          inputMode="text"
          autoComplete="off"
          onChange={(event) => setRange(event.target.value)}
          disabled={job.busy}
        />
      </ToolField>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN2} onClick={() => file && pageCount ? setRange(`1-${pageCount}`) : setRange('1')} disabled={job.busy || !file}>
          Select all pages
        </button>
        <button type="button" className={BTN2} onClick={() => setRange('')} disabled={job.busy || !range}>
          Clear selection
        </button>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">Output mode</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {modeOption('one', 'One PDF', 'All selected pages in one file.')}
          {modeOption('separate', 'One file per page', 'Each selected page becomes its own PDF.')}
          {modeOption('groups', 'Equal page groups', 'Split the selection into equal parts.')}
        </div>
      </fieldset>
      {mode === 'groups' && (
        <ToolField label="Pages per file" hint="Each output file gets this many selected pages; the last file may be shorter.">
          <input
            className={INPUT}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            value={groupSize}
            onChange={(event) => setGroupSize(event.target.value)}
            disabled={job.busy}
          />
        </ToolField>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void split()} disabled={!file || job.busy}>
          Split PDF
        </button>
        {file && (
          <button type="button" className={BTN2} onClick={() => { setFile(null); setPageCount(null); setRange(''); clearOutput(); job.reset(); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label="Split" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputs.length > 0 && !job.busy && (
        <section aria-label="Split PDF downloads" className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Split files</h3>
          <ul className="space-y-2">
            {outputs.map((entry) => (
              <li key={entry.name} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="break-all font-semibold text-slate-800 dark:text-slate-100">{entry.name} · {entry.pages} page{entry.pages === 1 ? '' : 's'}</span>
                <a href={entry.url} download={entry.name} className={BTN2}>
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Pages stay in the order you select them. Every output file is re-opened and checked before download. Splitting runs in your browser; nothing is uploaded.
      </p>
    </div>
  );
};

/* ----------------------------- 4. Image to PDF ---------------------------- */

interface ImageItem {
  id: number;
  file: File;
  previewUrl: string;
}

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';

export const JpgToPdfTool: React.FC = () => {
  const job = usePdfJob();
  const urls = useOutputUrls();
  const previewUrlsRef = useRef<string[]>([]);
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<'original' | 'a4' | 'letter'>('original');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [marginPt, setMarginPt] = useState('0');
  const [quality, setQuality] = useState('0.92');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);

  const revokePreviews = () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
  };
  useEffect(() => () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const clearOutput = () => {
    urls.clear();
    setOutputUrl(null);
  };

  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    clearOutput();
    job.reset();
    const added: ImageItem[] = files.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.push(previewUrl);
      return { id: (nextItemId += 1), file, previewUrl };
    });
    setItems((prev) => [...prev, ...added]);
  };

  const remove = (id: number) => {
    clearOutput();
    job.reset();
    setItems((prev) => {
      const target = prev.find((entry) => entry.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current = previewUrlsRef.current.filter((url) => url !== target.previewUrl);
      }
      return prev.filter((entry) => entry.id !== id);
    });
  };

  const move = (index: number, delta: -1 | 1) => {
    clearOutput();
    job.reset();
    setItems((prev) => moveArrayItem(prev, index, delta));
  };

  const convert = async () => {
    if (items.length === 0) {
      job.setError('Select at least one image.');
      return;
    }
    clearOutput();
    await job.run(async (ctx) => {
      const images = [];
      for (const item of items) {
        images.push({ name: item.file.name, bytes: await item.file.arrayBuffer() });
      }
      const result = await runPdfJob(
        'imagesToPdf',
        { images, pageSize, orientation, marginPt: Number(marginPt), quality: Number(quality) },
        { signal: ctx.signal, onProgress: ctx.onProgress },
      );
      const url = urls.makePdf(result.bytes);
      setOutputUrl(url);
      const reencodedNote = result.reencoded > 0
        ? `${result.reencoded} images decoded and re-encoded (WebP, GIF, BMP, AVIF or EXIF-rotated photos).`
        : 'All images were embedded directly without re-encoding.';
      job.setReport({
        label: 'Image to PDF report',
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [
          `${result.pages} image${result.pages === 1 ? '' : 's'} converted to ${result.verifiedPages} page${result.verifiedPages === 1 ? '' : 's'} in the listed order. The saved PDF was re-opened and its pages counted.`,
          reencodedNote,
        ],
        footnote: 'JPG and PNG bytes are kept as they are when no rotation or re-encoding is needed.',
      });
      job.setStatus(`Created "converted-images.pdf" (${displayBytes(result.outputBytes)}). The original images were not changed.`);
      return result;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose images"
        hint="JPG, JPEG, PNG, WebP, GIF, BMP or AVIF, up to 60 MB per image. Files stay on your device."
        accept={IMAGE_ACCEPT}
        multiple
        maxSizeBytes={MAX_IMAGE_BYTES}
        maxSizeLabel="60 MB per image"
        disabled={job.busy}
        onFiles={addFiles}
      />
      {items.length > 0 && (
        <ul className="space-y-2" aria-label="Images in order">
          {items.map((item, index) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-white/10">
              <img src={item.previewUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-white/10" loading="lazy" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white" title={item.file.name}>{item.file.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Page {index + 1} · {displayBytes(item.file.size)}</p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className={BTN2} aria-label={`Move ${item.file.name} up`} onClick={() => move(index, -1)} disabled={index === 0 || job.busy}><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" className={BTN2} aria-label={`Move ${item.file.name} down`} onClick={() => move(index, 1)} disabled={index === items.length - 1 || job.busy}><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" className={BTN2} aria-label={`Remove ${item.file.name}`} onClick={() => remove(item.id)} disabled={job.busy}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0">
          <ToolField label="Page size" hint="Original keeps each image at 1 px = 1 pt.">
            <select aria-label="Page size" className={INPUT} value={pageSize} onChange={(event) => setPageSize(event.target.value as 'original' | 'a4' | 'letter')} disabled={job.busy}>
              <option value="original">Original image size</option>
              <option value="a4">A4 paper</option>
              <option value="letter">US Letter paper</option>
            </select>
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="Page orientation" hint="Auto follows each image.">
            <select aria-label="Page orientation" className={INPUT} value={orientation} onChange={(event) => setOrientation(event.target.value as 'auto' | 'portrait' | 'landscape')} disabled={job.busy}>
              <option value="auto">Auto</option>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="Page margin" hint="Paper sizes only. Images are fitted and centred.">
            <select aria-label="Page margin" className={INPUT} value={marginPt} onChange={(event) => setMarginPt(event.target.value)} disabled={job.busy}>
              <option value="0">No margin</option>
              <option value="18">0.25 in (18 pt)</option>
              <option value="36">0.5 in (36 pt)</option>
              <option value="54">0.75 in (54 pt)</option>
              <option value="72">1 in (72 pt)</option>
            </select>
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="Re-encode quality" hint="Used only for WebP, GIF, BMP, AVIF or rotated photos.">
            <select aria-label="Image quality" className={INPUT} value={quality} onChange={(event) => setQuality(event.target.value)} disabled={job.busy}>
              <option value="0.92">High (92%)</option>
              <option value="0.8">Balanced (80%)</option>
              <option value="0.65">Small (65%)</option>
            </select>
          </ToolField>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void convert()} disabled={items.length === 0 || job.busy}>
          <FilePlus2 className="h-4 w-4" /> Convert {items.length > 0 ? `${items.length} image${items.length === 1 ? '' : 's'}` : 'images'} to PDF
        </button>
        {items.length > 0 && (
          <button type="button" className={BTN2} onClick={() => { setItems([]); revokePreviews(); clearOutput(); job.reset(); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label="Image to PDF" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. Nothing was saved and your original images were not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputUrl && !job.busy && (
        <a href={outputUrl} download="converted-images.pdf" className={DOWNLOAD}>
          <Download className="h-4 w-4" /> Download converted-images.pdf
        </a>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Each image becomes one page, in the order shown. JPEG and PNG files are embedded without re-encoding unless a camera rotation tag has to be applied. Conversion happens in your browser; nothing is uploaded.
      </p>
    </div>
  );
};
