/**
 * Read-only PDF inspection tools (page counter, metadata viewer) and the PDF
 * watermark tool. All three run through the shared PDF worker engine, so file
 * signatures, encrypted/damaged files, size limits and output verification are
 * handled in one place.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import {
  PdfJobCancelled, PdfJobError, PdfJobProgress, PdfJobReportCard, PdfJobStatus, usePdfJob,
} from '../components/PdfJobUI';
import { ToolField, ToolPanel } from '../components/ToolUI';
import { runPdfJob } from '../utils/pdf/client';
import type { InspectPdfResult, PdfPageSizeInfo, WatermarkResult } from '../utils/pdf/types';

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const MAX_PDF_BYTES = 150 * 1024 * 1024;
const MAX_SIZE_LABEL = '150 MB';

/** 1 KB = 1024 B. */
function displayBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function dim(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

const near = (value: number, target: number, tolerance: number) => Math.abs(value - target) <= tolerance;

const PAPER_SIZES: { name: string; width: number; height: number }[] = [
  { name: 'A4', width: 595.28, height: 841.89 },
  { name: 'US Letter', width: 612, height: 792 },
  { name: 'A3', width: 841.89, height: 1190.55 },
  { name: 'A5', width: 419.53, height: 595.28 },
  { name: 'Legal', width: 612, height: 1008 },
];

function describeSize(size: PdfPageSizeInfo): string {
  const long = Math.max(size.widthPt, size.heightPt);
  const short = Math.min(size.widthPt, size.heightPt);
  const paper = PAPER_SIZES.find((entry) => near(short, Math.min(entry.width, entry.height), 2) && near(long, Math.max(entry.width, entry.height), 2));
  const orientation = near(size.widthPt, size.heightPt, 0.5) ? 'square' : size.widthPt > size.heightPt ? 'landscape' : 'portrait';
  return paper ? `${paper.name} ${orientation}` : orientation;
}

function pageSizeLine(size: PdfPageSizeInfo): string {
  return `${size.count} page${size.count === 1 ? '' : 's'} · ${dim(size.widthPt)} × ${dim(size.heightPt)} pt (${describeSize(size)})`;
}

function pageSizeRow(size: PdfPageSizeInfo): string {
  return `${size.count} × ${dim(size.widthPt)} × ${dim(size.heightPt)} pt (${describeSize(size)})`;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Not set';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Not set' : date.toLocaleString();
}

/* ------------------------------- Page Counter ----------------------------- */

export const PdfPageCountTool: React.FC = () => {
  const job = usePdfJob();
  const [result, setResult] = useState<{ info: InspectPdfResult; name: string; size: number } | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setResult(null);
    job.reset();
    const name = file.name;
    const size = file.size;
    await job.run(async (ctx) => {
      const bytes = await file.arrayBuffer();
      const info = await runPdfJob('inspectPdf', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
      setResult({ info, name, size });
      return info;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint={`PDF only, up to ${MAX_SIZE_LABEL}. The file stays on your device.`}
        accept="application/pdf,.pdf"
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel={MAX_SIZE_LABEL}
        disabled={job.busy}
        onFiles={([file]) => void onFile(file)}
      />
      <PdfJobProgress job={job} label="Page count" />
      <PdfJobError message={job.error} />
      {!job.busy && job.cancelled && (
        <PdfJobCancelled visible> Cancelled. Nothing was read or changed.</PdfJobCancelled>
      )}
      {result && !job.busy && (
        <section aria-label="Page count result" data-page-count={result.info.pages} className="rounded-xl border border-slate-200 p-4 dark:border-white/10 space-y-3">
          <div>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Page count</span>
            <p className="text-4xl font-bold nova-accent-text">{result.info.pages}</p>
            <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">
              {result.name} · {displayBytes(result.size)} · PDF {result.info.pdfVersion}
            </p>
          </div>
          <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
            {result.info.pageSizes.map((size) => (
              <li key={`${size.widthPt}-${size.heightPt}-${size.count}`}>{pageSizeLine(size)}</li>
            ))}
          </ul>
          <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            Counts every page and lists the page sizes from the document itself. The file is not uploaded and is opened read-only.
          </p>
        </section>
      )}
    </div>
  );
};

/* ------------------------------ Metadata Viewer --------------------------- */

export const PdfMetadataTool: React.FC = () => {
  const job = usePdfJob();
  const [result, setResult] = useState<{ info: InspectPdfResult; name: string } | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setResult(null);
    job.reset();
    const name = file.name;
    await job.run(async (ctx) => {
      const bytes = await file.arrayBuffer();
      const info = await runPdfJob('inspectPdf', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
      setResult({ info, name });
      return info;
    });
  };

  const rows: [string, string][] = result
    ? [
        ['File name', result.name],
        ['Page count', String(result.info.pages)],
        ['Title', result.info.title || 'Not set'],
        ['Author', result.info.author || 'Not set'],
        ['Subject', result.info.subject || 'Not set'],
        ['Keywords', result.info.keywords || 'Not set'],
        ['Creator', result.info.creator || 'Not set'],
        ['Producer', result.info.producer || 'Not set'],
        ['Created', formatDate(result.info.createdIso)],
        ['Modified', formatDate(result.info.modifiedIso)],
        ['PDF version', result.info.pdfVersion || 'Unknown'],
        ['Page sizes', result.info.pageSizes.map(pageSizeRow).join('; ')],
      ]
    : [];

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint={`PDF only, up to ${MAX_SIZE_LABEL}. Metadata is read from the file on your device.`}
        accept="application/pdf,.pdf"
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel={MAX_SIZE_LABEL}
        disabled={job.busy}
        onFiles={([file]) => void onFile(file)}
      />
      <PdfJobProgress job={job} label="Metadata read" />
      <PdfJobError message={job.error} />
      {!job.busy && job.cancelled && (
        <PdfJobCancelled visible> Cancelled. Nothing was read or changed.</PdfJobCancelled>
      )}
      {result && !job.busy && rows.length > 0 && (
        <div className="space-y-3">
          <dl className="divide-y divide-slate-100 text-xs dark:divide-white/5">
            {rows.map(([key, value]) => (
              <div key={key} className="flex flex-wrap justify-between gap-2 py-2">
                <dt className="font-semibold text-slate-500 dark:text-slate-400">{key}</dt>
                <dd className="break-words text-right text-slate-800 dark:text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            Values are shown exactly as stored in the document information dictionary. Missing fields are shown as “Not set”, never invented. The file was opened read-only and was not changed.
          </p>
        </div>
      )}
    </div>
  );
};

/* --------------------------------- Watermark ------------------------------ */

function formatPt(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

interface WatermarkOutput {
  url: string;
  name: string;
  result: WatermarkResult;
  text: string;
  fontSize: number;
  opacity: number;
  diagonal: boolean;
}

export const PdfWatermarkTool: React.FC = () => {
  const job = usePdfJob();
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('DRAFT');
  const [fontSize, setFontSize] = useState('42');
  const [opacityPct, setOpacityPct] = useState(25);
  const [diagonal, setDiagonal] = useState(true);
  const [output, setOutput] = useState<WatermarkOutput | null>(null);
  const urlRef = useRef<string | null>(null);

  const revoke = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  };
  useEffect(() => () => revoke(), []);

  const clearOutput = () => {
    revoke();
    setOutput(null);
  };

  const onFile = (next: File | undefined) => {
    if (!next) return;
    clearOutput();
    job.reset();
    setFile(next);
  };

  const triggerDownload = (url: string, name: string) => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const apply = async () => {
    if (!file) {
      job.setError('Choose a PDF file first.');
      return;
    }
    clearOutput();
    const size = Number(fontSize);
    const opacity = Math.min(1, Math.max(0.02, opacityPct / 100));
    const rawName = file.name;
    const trimmedText = text.replace(/\s+/g, ' ').trim();

    await job.run(async (ctx) => {
      if (!Number.isFinite(size) || size < 8 || size > 160) {
        throw new Error('Enter a font size between 8 and 160 points.');
      }
      const bytes = await file.arrayBuffer();
      const result = await runPdfJob(
        'watermarkPdf',
        { bytes, text, fontSize: size, opacity, diagonal },
        { signal: ctx.signal, onProgress: ctx.onProgress },
      );
      const name = `${rawName.replace(/\.pdf$/i, '') || 'document'}-watermarked.pdf`;
      const blob = new Blob([result.bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setOutput({ url, name, result, text: trimmedText, fontSize: size, opacity, diagonal });

      const pct = Math.round(opacity * 100);
      const placement = diagonal ? 'at 45° diagonal' : 'horizontally';
      const stampedNote = result.stampedPages === result.verifiedPages
        ? `Stamped "${trimmedText}" on all ${result.verifiedPages} pages, centred, ${placement} with ${pct}% opacity.`
        : `Stamped ${result.stampedPages} of ${result.verifiedPages} pages, centred, ${placement} with ${pct}% opacity.`;
      const fitNote = result.resizedPages === 0
        ? `The ${formatPt(size)} pt text fits every page without shrinking.`
        : `The font size was reduced on ${result.resizedPages} page${result.resizedPages === 1 ? '' : 's'} so the text fits inside the page (${formatPt(result.firstPageFontSize)} pt on page 1 instead of ${formatPt(size)} pt).`;
      const verifyNote = result.stampedPages === result.verifiedPages
        ? 'The watermark text was found on every page after re-opening the saved file.'
        : `The watermark text was found on ${result.stampedPages} of ${result.verifiedPages} pages after re-opening the saved file.`;

      job.setReport({
        label: 'Watermark report',
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [stampedNote, fitNote, verifyNote],
        footnote: 'The original PDF was not changed.',
      });
      job.setStatus(`Started the download "${name}". The original PDF was not changed.`);
      triggerDownload(url, name);
      return result;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint={`PDF only, up to ${MAX_SIZE_LABEL}. The file stays on your device.`}
        accept="application/pdf,.pdf"
        maxSizeBytes={MAX_PDF_BYTES}
        maxSizeLabel={MAX_SIZE_LABEL}
        disabled={job.busy}
        onFiles={([next]) => onFile(next)}
      />
      {file && (
        <p className="break-all text-xs text-slate-500 dark:text-slate-400">{file.name} · {displayBytes(file.size)}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <ToolField label="Watermark text" hint="Latin letters, digits and common punctuation only.">
          <input
            id="pdf-wm-text"
            className={INPUT}
            value={text}
            maxLength={120}
            onChange={(event) => setText(event.target.value)}
            disabled={job.busy}
          />
        </ToolField>
        <ToolField label="Font size" hint="Points, 8 to 160. Text is shrunk per page only when it would not fit.">
          <input
            id="pdf-wm-size"
            className={INPUT}
            type="number"
            inputMode="numeric"
            min={8}
            max={160}
            step={1}
            value={fontSize}
            onChange={(event) => setFontSize(event.target.value)}
            disabled={job.busy}
          />
        </ToolField>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ToolField label="Opacity" hint={`${opacityPct}% — lower is subtler.`}>
          <input
            id="pdf-wm-opacity"
            className={INPUT}
            type="range"
            min={2}
            max={100}
            step={1}
            value={opacityPct}
            onChange={(event) => setOpacityPct(Number(event.target.value))}
            disabled={job.busy}
          />
        </ToolField>
        <div className="flex items-end pb-2">
          <label htmlFor="pdf-wm-diagonal" className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
            <input
              id="pdf-wm-diagonal"
              type="checkbox"
              checked={diagonal}
              onChange={(event) => setDiagonal(event.target.checked)}
              disabled={job.busy}
            />
            Diagonal placement
          </label>
        </div>
      </div>
      <button type="button" className={BTN} data-action="primary" onClick={() => void apply()} disabled={!file || job.busy}>
        Add watermark and download
      </button>
      <PdfJobProgress job={job} label="Watermark" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>
        Cancelled. No file was downloaded and your original PDF was not changed.
      </PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {output && !job.busy && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <a href={output.url} download={output.name} className="nova-accent-button inline-flex items-center gap-1.5 px-4 py-2.5 text-sm">
            <Download className="h-4 w-4" /> Download {output.name}
          </a>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:border-white/10 dark:text-slate-200" onClick={() => { clearOutput(); job.reset(); }}>
            <RefreshCw className="h-3.5 w-3.5" /> Start again
          </button>
        </div>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Each page receives the same text, centred on the page. Auto-fit keeps long text inside the page without cutting it. The result downloads as a new file; your original PDF is not changed.
      </p>
    </div>
  );
};
