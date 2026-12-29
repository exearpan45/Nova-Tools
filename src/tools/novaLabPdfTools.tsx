import React, { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { ToolPanel } from '../components/ToolUI';
import {
  PdfJobCancelled, PdfJobError, PdfJobProgress, PdfJobReportCard, PdfJobStatus, usePdfJob,
} from '../components/PdfJobUI';
import {
  ToolResultActions, ToolResultContainer, ToolResultCopyButton, ToolResultDownloadButton,
  ToolResultHeader, ToolResultMetadata, ToolResultPreview,
} from '../components/tool-result/ToolResult';
import { runPdfJob } from '../utils/pdf/client';
import { parsePdfPageRanges } from '../utils/pdfPageRanges';
import {
  MAX_AFFIX_CHARS, MAX_BATES_DIGITS, MAX_PATTERN_CHARS, MAX_STAMP_SIZE, MIN_BATES_DIGITS, MIN_STAMP_SIZE,
  buildBatesLabel, buildPageLabel, validateBatesAffix, validateLabelPattern,
} from '../utils/pdf/lab';
import type {
  BatesNumberResult, NumberPagesResult, PageSizeReportResult, StampPosition,
} from '../utils/pdf/types';

/**
 * The three file-based PDF Lab tools: PDF Page Numberer, PDF Bates Numberer
 * and PDF Page Size Report. Each one has its own interface and runs through
 * the shared PDF worker so Cancel stops the job immediately and the original
 * file is never modified.
 */

const PANEL = 'nova-tool-panel rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToolPanel tone="input">
    <div className={`${PANEL} !border-0 !bg-transparent !p-0 !shadow-none`}>{children}</div>
  </ToolPanel>
);
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
const BTN = 'nova-accent-button nova-tool-btn nova-tool-btn--primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const BTN2 = 'nova-tool-btn nova-tool-btn--secondary inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200 disabled:opacity-50';
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const ACCEPT = 'application/pdf,.pdf';
const MARGIN_OPTIONS_MM = ['6', '8', '10', '12', '15', '20', '25', '30'];
const POSITIONS: { value: StampPosition; label: string }[] = [
  { value: 'top-left', label: 'Top left' },
  { value: 'top-center', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-center', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
];
const POSITION_LABELS = Object.fromEntries(POSITIONS.map((item) => [item.value, item.label])) as Record<StampPosition, string>;
const NUMBER_PRESETS = ['1', 'Page {n}', 'Page {n} of {total}', '{n} / {total}'];

/** Live form values, shared with the browser tests so previews use the same defaults. */
export const LAB_PDF_DEFAULTS = {
  'pdf-page-numberer': { pages: '', pattern: 'Page {n} of {total}', start: '1', step: '1', position: 'bottom-center' as StampPosition, margin: '10', size: '11' },
  'pdf-bates-numberer': { pages: '', prefix: 'CASE-', suffix: '', start: '1', digits: '6', step: '1', position: 'bottom-right' as StampPosition, margin: '10', size: '11' },
} as const;

type DownloadFile = { name: string; url: string; size: number };

const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 2 : 1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);
const numberField = (raw: string) => (raw.trim() === '' ? Number.NaN : Number(raw));
const marginPoints = (mm: string) => Math.round(((Number(mm) * 72) / 25.4) * 100) / 100;
const pdfName = (name: string, suffix: string) => `${name.replace(/\.pdf$/i, '')}${suffix}`;

function useDownloadFile() {
  const [download, setDownload] = useState<DownloadFile | null>(null);
  const current = useRef<DownloadFile | null>(null);
  const clear = () => {
    if (current.current) URL.revokeObjectURL(current.current.url);
    current.current = null;
    setDownload(null);
  };
  const create = (name: string, blob: Blob) => {
    if (current.current) URL.revokeObjectURL(current.current.url);
    const next = { name, url: URL.createObjectURL(blob), size: blob.size };
    current.current = next;
    setDownload(next);
    return next;
  };
  useEffect(() => () => {
    if (current.current) URL.revokeObjectURL(current.current.url);
    current.current = null;
  }, []);
  return { download, create, clear };
}

function triggerDownload(url: string, name: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

const OutputBlock: React.FC<{ value: string; label?: string; filename: string }> = ({ value, label = 'Result', filename }) => {
  if (!value) return null;
  return (
    <ToolResultContainer status="success" label={label}>
      <ToolResultHeader title={label} status="success" statusLabel="Ready" headingLevel={3} />
      <ToolResultActions label={`${label} actions`}>
        <ToolResultCopyButton value={value} />
        <ToolResultDownloadButton value={value} filename={filename} />
      </ToolResultActions>
      <ToolResultPreview variant="code" output text={value} label={label} />
      <ToolResultMetadata items={[{ label: 'Characters', value: value.length.toLocaleString() }]} />
    </ToolResultContainer>
  );
};

const PdfDownloadResult: React.FC<{ download: DownloadFile; title: string; meta: { label: string; value: string }[] }> = ({ download, title, meta }) => (
  <ToolResultContainer status="success" label={title}>
    <ToolResultHeader
      title={title}
      description={`${download.name} · ${formatBytes(download.size)}`}
      status="success"
      statusLabel="Ready"
      headingLevel={3}
    />
    <ToolResultActions label={`${title} actions`}>
      <a href={download.url} download={download.name} className="nova-result-action" data-action="download">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Download {download.name}</span>
      </a>
    </ToolResultActions>
    <ToolResultMetadata items={meta} />
  </ToolResultContainer>
);

const FieldHint: React.FC<{ id?: string; children: React.ReactNode }> = ({ id, children }) => (
  <p id={id} className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{children}</p>
);
const FieldProblem: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mt-1 text-[11px] font-medium leading-5 text-rose-600 dark:text-rose-400">{children}</p>
);

const PositionPicker: React.FC<{ slug: string; value: StampPosition; onChange: (next: StampPosition) => void; disabled?: boolean }> = ({ slug, value, onChange, disabled }) => (
  <fieldset>
    <legend className={LABEL}>Position on the page</legend>
    <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Position on the page">
      {POSITIONS.map((item) => {
        const id = `lab-${slug}-pos-${item.value}`;
        const selected = value === item.value;
        return (
          <label key={item.value} htmlFor={id} className="cursor-pointer">
            <input
              id={id}
              type="radio"
              name={`lab-${slug}-position`}
              value={item.value}
              className="sr-only"
              checked={selected}
              disabled={disabled}
              onChange={() => onChange(item.value)}
            />
            <span
              className={
                'block rounded-lg border px-2 py-2 text-center text-[11px] font-semibold transition-colors ' +
                (selected
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-400/60 dark:bg-rose-500/10 dark:text-rose-300'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-300')
              }
            >
              {item.label}
            </span>
          </label>
        );
      })}
    </div>
    <FieldHint>Upright in the displayed page orientation, even on rotated pages.</FieldHint>
  </fieldset>
);

const FileSummary: React.FC<{ file: File; detail: string }> = ({ file, detail }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5">
    <span className="min-w-0 break-all font-semibold text-slate-700 dark:text-slate-200">{file.name}</span>
    <span className="text-slate-500 dark:text-slate-400">{formatBytes(file.size)} · {detail}</span>
  </div>
);

function resolveSelection(input: string, pageCount: number): { pages: number[] | undefined; error: string } {
  const trimmed = input.trim();
  if (!trimmed || /^all$/i.test(trimmed)) return { pages: undefined, error: '' };
  try {
    return { pages: parsePdfPageRanges(trimmed, pageCount).map((index) => index + 1), error: '' };
  } catch (error) {
    return { pages: undefined, error: errorText(error, 'Enter page numbers or ranges such as 1, 3, 5-8.') };
  }
}

function skippedNote(selected: number, total: number): string {
  const skipped = total - selected;
  if (skipped <= 0) return 'Every page gets a number.';
  if (skipped === 1) return '1 page is skipped.';
  return `${skipped} pages are skipped.`;
}

function labelReport(
  heading: string,
  result: NumberPagesResult | BatesNumberResult,
  options: { position: StampPosition; marginMm: string; fontSize: string },
): string {
  const lines: string[] = [];
  lines.push(`${heading} — ${result.stampedPages} of ${result.pages} page${result.pages === 1 ? '' : 's'} stamped`);
  lines.push(`Position: ${POSITION_LABELS[options.position]} · margin ${options.marginMm} mm (${marginPoints(options.marginMm)} pt) · requested font ${options.fontSize} pt`);
  if (result.resizedPages > 0) {
    lines.push(`Shrink-to-fit: ${result.resizedPages} label${result.resizedPages === 1 ? '' : 's'} reduced to fit; smallest size ${result.smallestSizePt} pt.`);
  }
  if (result.rotatedPages > 0) {
    lines.push(`Rotated pages: ${result.rotatedPages} label${result.rotatedPages === 1 ? '' : 's'} drawn upright on rotated pages.`);
  }
  lines.push('');
  lines.push('Page → label:');
  for (const item of result.labels.slice(0, 200)) lines.push(`  Page ${item.page}: ${item.label}`);
  if (result.labels.length > 200) lines.push(`  … ${result.labels.length - 200} more labels not shown.`);
  return lines.join('\n');
}

function sizeReportText(fileName: string, r: PageSizeReportResult): string {
  const distinct = new Set(r.perPage.map((entry) => `${entry.widthPt}x${entry.heightPt}`)).size;
  const lines: string[] = [];
  lines.push(`Page size report — ${fileName}`);
  lines.push(`Pages: ${r.pages} · Distinct sizes: ${distinct} · Rotated: ${r.rotatedPages} · Standard paper: ${r.standardPages}`);
  lines.push(`Mixed page sizes: ${r.mixedSizes ? 'yes' : 'no'} · Standard papers found: ${r.paperNames.length ? r.paperNames.join(', ') : 'none'}`);
  lines.push('');
  lines.push('Sizes (most common first):');
  r.groups.forEach((group, index) => {
    const name = group.paper || 'Custom';
    const rotated = group.rotation ? ` — rotated ${group.rotation}°` : '';
    lines.push(`  ${index + 1}. ${name} — ${group.widthMm} × ${group.heightMm} mm (${group.widthPt} × ${group.heightPt} pt) — ${group.orientation}${rotated} — ${group.count} page${group.count === 1 ? '' : 's'}: ${group.pages.join(', ')}`);
  });
  lines.push('');
  lines.push('Every page:');
  for (const entry of r.perPage) {
    const name = entry.paper || 'Custom';
    const rotated = entry.rotation ? ` — rotated ${entry.rotation}°` : '';
    lines.push(`  Page ${entry.page}: ${entry.widthMm} × ${entry.heightMm} mm (${entry.widthPt} × ${entry.heightPt} pt) — ${name} — ${entry.orientation}${rotated}`);
  }
  lines.push('');
  lines.push('Notes:');
  lines.push('  Sizes come from each page\'s MediaBox and /Rotate value. Width, height and paper name describe the page as displayed (after rotation); the bracketed points are the unrotated MediaBox.');
  lines.push('  CropBox, TrimBox, BleedBox and ArtBox are not reported. Standard paper names match ISO A/B/C and US Letter, Legal, Tabloid and Executive within 1.5 mm.');
  lines.push('  Nothing was uploaded and the PDF was not changed.');
  return lines.join('\n');
}

/* ------------------------------ PDF Page Numberer ---------------------------- */

const PdfPageNumbererTool: React.FC = () => {
  const job = usePdfJob();
  const store = useDownloadFile();
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PageSizeReportResult | null>(null);
  const initial = LAB_PDF_DEFAULTS['pdf-page-numberer'];
  const [pagesInput, setPagesInput] = useState<string>(initial.pages);
  const [pattern, setPattern] = useState<string>(initial.pattern);
  const [start, setStart] = useState<string>(initial.start);
  const [step, setStep] = useState<string>(initial.step);
  const [position, setPosition] = useState<StampPosition>(initial.position);
  const [marginMm, setMarginMm] = useState<string>(initial.margin);
  const [fontSize, setFontSize] = useState<string>(initial.size);
  const [labelText, setLabelText] = useState('');

  const resetAll = () => {
    job.reset();
    store.clear();
    setFile(null); setInfo(null); setPagesInput(initial.pages); setPattern(initial.pattern);
    setStart(initial.start); setStep(initial.step); setPosition(initial.position); setMarginMm(initial.margin); setFontSize(initial.size); setLabelText('');
  };

  const onFile = async (next: File | undefined) => {
    if (!next) return;
    job.reset();
    store.clear();
    setFile(null); setInfo(null); setLabelText('');
    const report = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the pages…');
      const bytes = await next.arrayBuffer();
      return runPdfJob('reportPdfPageSizes', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (report) { setFile(next); setInfo(report); }
  };

  const selection = info ? resolveSelection(pagesInput, info.pages) : { pages: undefined, error: '' };
  let patternError = '';
  let cleanPattern = pattern.trim();
  if (file) {
    try { cleanPattern = validateLabelPattern(pattern); } catch (error) { patternError = errorText(error, 'Check the label pattern.'); }
  }
  const selectedPages = selection.pages ?? (info ? Array.from({ length: info.pages }, (_, index) => index + 1) : []);
  const startNumber = numberField(start);
  const stepNumber = numberField(step);
  const previewReady = Boolean(info) && !patternError && Number.isFinite(startNumber) && Number.isFinite(stepNumber);
  const previewRows: { page: number; label: string }[] = [];
  if (previewReady && info) {
    const count = selectedPages.length;
    const indexes = count <= 4
      ? selectedPages.map((_, index) => index)
      : [...new Set([0, 1, Math.floor((count - 1) / 2), count - 1])].sort((a, b) => a - b);
    for (const index of indexes) {
      previewRows.push({
        page: selectedPages[index],
        label: buildPageLabel(cleanPattern, startNumber + index * stepNumber, info.pages, count),
      });
    }
  }
  const canRun = Boolean(file) && !job.busy && !selection.error && !patternError;

  const run = async () => {
    if (job.busy) return;
    if (!file || !info) { job.setError('Choose a PDF file first.'); return; }
    if (selection.error) { job.setError(selection.error); return; }
    if (patternError) { job.setError(patternError); return; }
    store.clear();
    setLabelText('');
    const source = file;
    const chosenPages = selection.pages;
    const result = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the file…');
      const bytes = await source.arrayBuffer();
      return runPdfJob('numberPdfPages', {
        bytes, pages: chosenPages, pattern, start: numberField(start), step: numberField(step),
        position, marginPt: marginPoints(marginMm), fontSize: numberField(fontSize),
      }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!result) return;
    const name = pdfName(source.name, '-numbered.pdf');
    const saved = store.create(name, new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' }));
    triggerDownload(saved.url, saved.name);
    setLabelText(labelReport('Page number list', result, { position, marginMm, fontSize }));
    job.setReport({
      label: 'Page numbering report',
      originalBytes: result.originalBytes,
      outputBytes: result.outputBytes,
      verifiedPages: result.verifiedPages,
      pagesLabel: 'Pages verified',
      notes: [
        `Stamped ${result.stampedPages} of ${result.pages} page${result.pages === 1 ? '' : 's'}; ${result.verifiedStamps} label${result.verifiedStamps === 1 ? '' : 's'} found in the saved page content.`,
        ...(result.rotatedPages > 0 ? [`${result.rotatedPages} label${result.rotatedPages === 1 ? '' : 's'} drawn upright on rotated page${result.rotatedPages === 1 ? '' : 's'}.`] : []),
        ...(result.resizedPages > 0 ? [`${result.resizedPages} label${result.resizedPages === 1 ? '' : 's'} shrunk to fit the margins; smallest size ${result.smallestSizePt} pt.`] : []),
        'Only labels were added. Existing page content, page sizes, rotation and document metadata were preserved. The original PDF was not changed.',
      ],
    });
    const span = result.stampedPages === 1 ? `"${result.firstLabel}"` : `"${result.firstLabel}" … "${result.lastLabel}"`;
    job.setStatus(`Added ${result.stampedPages} page number${result.stampedPages === 1 ? '' : 's'} (${span}). The original PDF was not changed.`);
  };

  return (
    <Panel>
      <FileDropzone inputId="lab-file-pdf-page-numberer" label="PDF file" accept={ACCEPT} maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy} onFiles={([next]) => onFile(next)} />
      {job.busy && <PdfJobProgress job={job} label="Page numbering" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>

      {file && info && !job.busy && (
        <>
          <FileSummary file={file} detail={`${info.pages} page${info.pages === 1 ? '' : 's'}`} />

          <div className="space-y-1.5">
            <label className={LABEL} htmlFor="lab-pdf-page-numberer-pattern">Label pattern</label>
            <input
              id="lab-pdf-page-numberer-pattern" className={`${INPUT} font-mono`} value={pattern} maxLength={MAX_PATTERN_CHARS}
              onChange={(event) => setPattern(event.target.value)} placeholder="Page {n} of {total}"
              aria-describedby="lab-pdf-page-numberer-pattern-hint"
            />
            <div className="flex flex-wrap gap-1.5">
              {NUMBER_PRESETS.map((preset) => (
                <button
                  key={preset} type="button" onClick={() => setPattern(preset)}
                  aria-pressed={pattern.trim() === preset}
                  className={
                    'rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ' +
                    (pattern.trim() === preset
                      ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-400/60 dark:bg-rose-500/10 dark:text-rose-300'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-300')
                  }
                >
                  {preset}
                </button>
              ))}
            </div>
            <FieldHint id="lab-pdf-page-numberer-pattern-hint">
              <code>{'{n}'}</code> = the number, <code>{'{total}'}</code> = pages in the PDF, <code>{'{pages}'}</code> = pages being numbered. Latin letters, digits and common punctuation only.
            </FieldHint>
            {patternError && <FieldProblem>{patternError}</FieldProblem>}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="lab-pdf-page-numberer-pages">Pages to number</label>
              <input
                id="lab-pdf-page-numberer-pages" className={INPUT} value={pagesInput} onChange={(event) => setPagesInput(event.target.value)}
                placeholder="All pages" aria-describedby="lab-pdf-page-numberer-pages-hint"
              />
              <FieldHint id="lab-pdf-page-numberer-pages-hint">Leave blank for every page, or enter ranges such as 2-5, 8.</FieldHint>
              {selection.error && <FieldProblem>{selection.error}</FieldProblem>}
            </div>
            <PositionPicker slug="pdf-page-numberer" value={position} onChange={setPosition} disabled={job.busy} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className={LABEL} htmlFor="lab-pdf-page-numberer-start">First number</label>
              <input id="lab-pdf-page-numberer-start" className={INPUT} type="number" inputMode="numeric" min={0} max={99999999} step={1} value={start} onChange={(event) => setStart(event.target.value)} />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-page-numberer-step">Step</label>
              <input id="lab-pdf-page-numberer-step" className={INPUT} type="number" inputMode="numeric" min={1} max={1000} step={1} value={step} onChange={(event) => setStep(event.target.value)} />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-page-numberer-margin">Margin</label>
              <select id="lab-pdf-page-numberer-margin" className={INPUT} value={marginMm} onChange={(event) => setMarginMm(event.target.value)}>
                {MARGIN_OPTIONS_MM.map((mm) => <option key={mm} value={mm}>{mm} mm from the edge</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-page-numberer-size">Font size (pt)</label>
              <input id="lab-pdf-page-numberer-size" className={INPUT} type="number" inputMode="numeric" min={MIN_STAMP_SIZE} max={MAX_STAMP_SIZE} step={1} value={fontSize} onChange={(event) => setFontSize(event.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" data-preview="page-numbers">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={LABEL + ' mb-0'}>Live preview</span>
              <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                {selectedPages.length} of {info.pages} page{info.pages === 1 ? '' : 's'}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              {skippedNote(selectedPages.length, info.pages)} Labels shrink to fit inside the margin if needed.
            </p>
            {patternError ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Fix the label pattern to see the labels.</p>
            ) : !previewReady ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Enter numeric first number and step values to see the labels.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {previewRows.map((row) => (
                  <li key={row.page} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="w-14 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Page {row.page}</span>
                    <span className="min-w-0 break-words font-mono text-sm font-semibold text-slate-900 dark:text-white">{row.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={BTN} data-action="primary" onClick={run} disabled={!canRun}>
              <Upload className="h-3.5 w-3.5" /> Add page numbers and download
            </button>
            <button type="button" className={BTN2} data-action="reset" onClick={resetAll}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
          </div>
        </>
      )}

      {!file && !job.busy && !job.error && !job.cancelled && (
        <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          Choose a PDF to preview the labels and page count. Numbering runs in this browser tab, nothing is uploaded, and the original PDF is never changed.
        </p>
      )}

      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && job.report && <PdfJobReportCard report={job.report} />}
      {!job.busy && store.download && (
        <PdfDownloadResult
          download={store.download}
          title="Numbered PDF"
          meta={[
            { label: 'Pages stamped', value: `${job.report?.verifiedPages ?? info?.pages ?? 0}` },
            { label: 'File size', value: formatBytes(store.download.size) },
            { label: 'Format', value: 'PDF' },
          ]}
        />
      )}
      {!job.busy && <OutputBlock value={labelText} label="Page number list" filename="page-numbers.txt" />}
    </Panel>
  );
};

/* ------------------------------ PDF Bates Numberer --------------------------- */

const PdfBatesNumbererTool: React.FC = () => {
  const job = usePdfJob();
  const store = useDownloadFile();
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PageSizeReportResult | null>(null);
  const initial = LAB_PDF_DEFAULTS['pdf-bates-numberer'];
  const [pagesInput, setPagesInput] = useState<string>(initial.pages);
  const [prefix, setPrefix] = useState<string>(initial.prefix);
  const [suffix, setSuffix] = useState<string>(initial.suffix);
  const [start, setStart] = useState<string>(initial.start);
  const [digits, setDigits] = useState<string>(initial.digits);
  const [step, setStep] = useState<string>(initial.step);
  const [position, setPosition] = useState<StampPosition>(initial.position);
  const [marginMm, setMarginMm] = useState<string>(initial.margin);
  const [fontSize, setFontSize] = useState<string>(initial.size);
  const [labelText, setLabelText] = useState('');

  const resetAll = () => {
    job.reset();
    store.clear();
    setFile(null); setInfo(null); setPagesInput(initial.pages); setPrefix(initial.prefix); setSuffix(initial.suffix);
    setStart(initial.start); setDigits(initial.digits); setStep(initial.step); setPosition(initial.position); setMarginMm(initial.margin); setFontSize(initial.size); setLabelText('');
  };

  const onFile = async (next: File | undefined) => {
    if (!next) return;
    job.reset();
    store.clear();
    setFile(null); setInfo(null); setLabelText('');
    const report = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the pages…');
      const bytes = await next.arrayBuffer();
      return runPdfJob('reportPdfPageSizes', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (report) { setFile(next); setInfo(report); }
  };

  const selection = info ? resolveSelection(pagesInput, info.pages) : { pages: undefined, error: '' };
  let affixError = '';
  if (file) {
    try { validateBatesAffix(prefix, 'prefix'); validateBatesAffix(suffix, 'suffix'); } catch (error) { affixError = errorText(error, 'Check the prefix and suffix.'); }
  }
  const selectedPages = selection.pages ?? (info ? Array.from({ length: info.pages }, (_, index) => index + 1) : []);
  const startNumber = numberField(start);
  const stepNumber = numberField(step);
  const digitsNumber = numberField(digits);
  const previewReady = !affixError && Number.isFinite(startNumber) && Number.isFinite(stepNumber) && Number.isFinite(digitsNumber)
    && digitsNumber >= MIN_BATES_DIGITS && digitsNumber <= MAX_BATES_DIGITS && startNumber >= 0;
  const firstStamp = previewReady ? buildBatesLabel(prefix, startNumber, digitsNumber, suffix) : '';
  const nextStamp = previewReady ? buildBatesLabel(prefix, startNumber + stepNumber, digitsNumber, suffix) : '';
  const lastStamp = previewReady ? buildBatesLabel(prefix, startNumber + Math.max(0, selectedPages.length - 1) * stepNumber, digitsNumber, suffix) : '';
  const canRun = Boolean(file) && !job.busy && !selection.error && !affixError;

  const run = async () => {
    if (job.busy) return;
    if (!file || !info) { job.setError('Choose a PDF file first.'); return; }
    if (selection.error) { job.setError(selection.error); return; }
    if (affixError) { job.setError(affixError); return; }
    store.clear();
    setLabelText('');
    const source = file;
    const chosenPages = selection.pages;
    const result = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Reading the file…');
      const bytes = await source.arrayBuffer();
      return runPdfJob('batesNumberPdf', {
        bytes, pages: chosenPages, prefix, suffix, start: numberField(start), digits: numberField(digits),
        step: numberField(step), position, marginPt: marginPoints(marginMm), fontSize: numberField(fontSize),
      }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!result) return;
    const name = pdfName(source.name, '-bates.pdf');
    const saved = store.create(name, new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' }));
    triggerDownload(saved.url, saved.name);
    setLabelText(labelReport('Bates number list', result, { position, marginMm, fontSize }));
    job.setReport({
      label: 'Bates numbering report',
      originalBytes: result.originalBytes,
      outputBytes: result.outputBytes,
      verifiedPages: result.verifiedPages,
      pagesLabel: 'Pages verified',
      notes: [
        `Stamped ${result.stampedPages} of ${result.pages} page${result.pages === 1 ? '' : 's'}; ${result.verifiedStamps} Bates number${result.verifiedStamps === 1 ? '' : 's'} found in the saved page content.`,
        ...(result.rotatedPages > 0 ? [`${result.rotatedPages} label${result.rotatedPages === 1 ? '' : 's'} drawn upright on rotated page${result.rotatedPages === 1 ? '' : 's'}.`] : []),
        ...(result.resizedPages > 0 ? [`${result.resizedPages} label${result.resizedPages === 1 ? '' : 's'} shrunk to fit the margins; smallest size ${result.smallestSizePt} pt.`] : []),
        'Numbers longer than the chosen digit width are never cut. Only labels were added; existing content and metadata were preserved. The original PDF was not changed.',
      ],
    });
    const span = result.stampedPages === 1 ? `"${result.firstLabel}"` : `"${result.firstLabel}" … "${result.lastLabel}"`;
    job.setStatus(`Added ${result.stampedPages} Bates number${result.stampedPages === 1 ? '' : 's'} (${span}). The original PDF was not changed.`);
  };

  return (
    <Panel>
      <FileDropzone inputId="lab-file-pdf-bates-numberer" label="PDF file" accept={ACCEPT} maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy} onFiles={([next]) => onFile(next)} />
      {job.busy && <PdfJobProgress job={job} label="Bates numbering" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>

      {file && info && !job.busy && (
        <>
          <FileSummary file={file} detail={`${info.pages} page${info.pages === 1 ? '' : 's'}`} />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" data-preview="bates-numbers">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={LABEL + ' mb-0'}>Next stamp</span>
              <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                {selectedPages.length} of {info.pages} page{info.pages === 1 ? '' : 's'}
              </span>
            </div>
            {previewReady ? (
              <>
                <p className="mt-1 break-all font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white" data-preview-label>{firstStamp}</p>
                <p className="mt-1 break-all text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                  Next: <span className="font-mono font-semibold">{nextStamp}</span> · Last: <span className="font-mono font-semibold">{lastStamp}</span>
                </p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                  {skippedNote(selectedPages.length, info.pages)} Numbers longer than {digitsNumber} digits are never cut.
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Fix the prefix or suffix, and enter a numeric first number, digit width and step, to see the stamp.</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-prefix">Prefix</label>
              <input id="lab-pdf-bates-numberer-prefix" className={`${INPUT} font-mono`} value={prefix} maxLength={MAX_AFFIX_CHARS} onChange={(event) => setPrefix(event.target.value)} placeholder="e.g. CASE-" aria-describedby="lab-pdf-bates-numberer-affix-hint" />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-suffix">Suffix</label>
              <input id="lab-pdf-bates-numberer-suffix" className={`${INPUT} font-mono`} value={suffix} maxLength={MAX_AFFIX_CHARS} onChange={(event) => setSuffix(event.target.value)} placeholder="e.g. -CONF" aria-describedby="lab-pdf-bates-numberer-affix-hint" />
            </div>
            <div className="sm:col-span-2 -mt-2">
              <FieldHint id="lab-pdf-bates-numberer-affix-hint">Up to {MAX_AFFIX_CHARS} characters each. The stamp is prefix + zero-padded number + suffix. Latin letters, digits and common punctuation only.</FieldHint>
              {affixError && <FieldProblem>{affixError}</FieldProblem>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-pages">Pages to number</label>
              <input id="lab-pdf-bates-numberer-pages" className={INPUT} value={pagesInput} onChange={(event) => setPagesInput(event.target.value)} placeholder="All pages" aria-describedby="lab-pdf-bates-numberer-pages-hint" />
              <FieldHint id="lab-pdf-bates-numberer-pages-hint">Leave blank for every page, or enter ranges such as 2-5, 8.</FieldHint>
              {selection.error && <FieldProblem>{selection.error}</FieldProblem>}
            </div>
            <PositionPicker slug="pdf-bates-numberer" value={position} onChange={setPosition} disabled={job.busy} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-start">First number</label>
              <input id="lab-pdf-bates-numberer-start" className={INPUT} type="number" inputMode="numeric" min={0} max={99999999} step={1} value={start} onChange={(event) => setStart(event.target.value)} />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-digits">Digit width</label>
              <input id="lab-pdf-bates-numberer-digits" className={INPUT} type="number" inputMode="numeric" min={MIN_BATES_DIGITS} max={MAX_BATES_DIGITS} step={1} value={digits} onChange={(event) => setDigits(event.target.value)} />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-step">Step</label>
              <input id="lab-pdf-bates-numberer-step" className={INPUT} type="number" inputMode="numeric" min={1} max={1000} step={1} value={step} onChange={(event) => setStep(event.target.value)} />
            </div>
            <div>
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-margin">Margin</label>
              <select id="lab-pdf-bates-numberer-margin" className={INPUT} value={marginMm} onChange={(event) => setMarginMm(event.target.value)}>
                {MARGIN_OPTIONS_MM.map((mm) => <option key={mm} value={mm}>{mm} mm from the edge</option>)}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={LABEL} htmlFor="lab-pdf-bates-numberer-size">Font size (pt)</label>
              <input id="lab-pdf-bates-numberer-size" className={INPUT} type="number" inputMode="numeric" min={MIN_STAMP_SIZE} max={MAX_STAMP_SIZE} step={1} value={fontSize} onChange={(event) => setFontSize(event.target.value)} />
            </div>
            <p className="col-span-2 self-end text-[11px] leading-5 text-slate-500 sm:col-span-3 dark:text-slate-400">
              Example: prefix <span className="font-mono font-semibold">CASE-</span>, first number 7 and digit width 4 gives <span className="font-mono font-semibold">CASE-0007</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={BTN} data-action="primary" onClick={run} disabled={!canRun}>
              <Upload className="h-3.5 w-3.5" /> Add Bates numbers and download
            </button>
            <button type="button" className={BTN2} data-action="reset" onClick={resetAll}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
          </div>
        </>
      )}

      {!file && !job.busy && !job.error && !job.cancelled && (
        <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          Choose a PDF to preview the Bates stamp and page count. Numbering runs in this browser tab, nothing is uploaded, and the original PDF is never changed.
        </p>
      )}

      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && job.report && <PdfJobReportCard report={job.report} />}
      {!job.busy && store.download && (
        <PdfDownloadResult
          download={store.download}
          title="Bates-numbered PDF"
          meta={[
            { label: 'Pages stamped', value: `${job.report?.verifiedPages ?? info?.pages ?? 0}` },
            { label: 'File size', value: formatBytes(store.download.size) },
            { label: 'Format', value: 'PDF' },
          ]}
        />
      )}
      {!job.busy && <OutputBlock value={labelText} label="Bates number list" filename="bates-numbers.txt" />}
    </Panel>
  );
};

/* ----------------------------- PDF Page Size Report -------------------------- */

const PdfPageSizeReportTool: React.FC = () => {
  const job = usePdfJob();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<PageSizeReportResult | null>(null);
  const [text, setText] = useState('');

  const resetAll = () => {
    job.reset();
    setFile(null); setReport(null); setText('');
  };

  const onFile = async (next: File | undefined) => {
    if (!next) return;
    job.reset();
    setFile(null); setReport(null); setText('');
    const result = await job.run(async (ctx) => {
      ctx.setProgress(3, 'Opening the PDF…');
      const bytes = await next.arrayBuffer();
      return runPdfJob('reportPdfPageSizes', { bytes }, { signal: ctx.signal, onProgress: ctx.onProgress });
    });
    if (!result) return;
    const output = sizeReportText(next.name, result);
    setFile(next); setReport(result); setText(output);
    const distinct = new Set(result.perPage.map((entry) => `${entry.widthPt}x${entry.heightPt}`)).size;
    job.setReport({
      label: 'Page size report',
      originalBytes: result.originalBytes,
      outputBytes: result.originalBytes,
      verifiedPages: result.pages,
      pagesLabel: 'Pages measured',
      originalLabel: 'File size',
      resultLabel: 'File unchanged',
      notes: [
        `Read-only: ${result.pages} page${result.pages === 1 ? '' : 's'} measured, ${distinct} distinct MediaBox size${distinct === 1 ? '' : 's'}${result.mixedSizes ? ' (mixed sizes)' : ''}.`,
        `Sizes come from each page's MediaBox after /Rotate. CropBox, TrimBox, BleedBox and ArtBox are not read.`,
        'Paper names match ISO A/B/C and US Letter, Legal, Tabloid and Executive within 1.5 mm. The original PDF was not changed.',
      ],
    });
    job.setStatus(
      `Measured ${result.pages} page${result.pages === 1 ? '' : 's'}: ${distinct} distinct size${distinct === 1 ? '' : 's'}`
      + `${result.paperNames.length ? ` (${result.paperNames.join(', ')})` : ''}${result.mixedSizes ? ' · mixed page sizes' : ''}. The PDF was not changed.`,
    );
  };

  const distinct = report ? new Set(report.perPage.map((entry) => `${entry.widthPt}x${entry.heightPt}`)).size : 0;

  return (
    <Panel>
      <FileDropzone inputId="lab-file-pdf-page-size-report" label="PDF file" accept={ACCEPT} maxSizeBytes={MAX_FILE_BYTES} compact disabled={job.busy} onFiles={([next]) => onFile(next)} />
      {job.busy && <PdfJobProgress job={job} label="Page size report" />}
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={job.cancelled}>Cancelled. The PDF was not changed.</PdfJobCancelled>

      {file && report && !job.busy && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5">
            <FileSummaryInline file={file} detail={`${report.pages} page${report.pages === 1 ? '' : 's'} · ${formatBytes(report.originalBytes)}`} />
            <button type="button" className={BTN2 + ' !px-3 !py-1.5 !text-xs'} data-action="reset" onClick={resetAll}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
          </div>

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Page size summary">
            <SizeTile label="Pages" value={String(report.pages)} />
            <SizeTile label="Distinct sizes" value={String(distinct)} />
            <SizeTile label="Rotated pages" value={String(report.rotatedPages)} />
            <SizeTile label="Standard paper" value={`${report.standardPages} of ${report.pages}`} />
          </dl>

          {report.paperNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold uppercase tracking-wide">Paper found</span>
              {report.paperNames.map((name) => (
                <span key={name} className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">{name}</span>
              ))}
              {report.mixedSizes && <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">Mixed sizes</span>}
            </div>
          )}

          <section aria-label="Page size groups" className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sizes found</h3>
            {report.groups.map((group) => (
              <div key={`${group.widthPt}-${group.heightPt}-${group.rotation}`} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{group.paper || 'Custom size'}</span>
                  <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:bg-white/10 dark:text-slate-300">{group.orientation}</span>
                  {group.rotation !== 0 && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Rotated {group.rotation}°</span>
                  )}
                  <span className="ml-auto text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">×{group.count}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200" data-size-mm>
                  {group.widthMm} × {group.heightMm} mm <span className="font-normal text-slate-500 dark:text-slate-400">({group.widthPt} × {group.heightPt} pt)</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                  Page{group.pages.length === 1 ? '' : 's'} {group.pages.join(', ')}
                </p>
              </div>
            ))}
          </section>

          <details className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">All pages ({report.pages})</summary>
            <ul className="mt-3 space-y-2">
              {report.perPage.map((entry) => (
                <li key={entry.page} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-slate-100 pb-2 text-xs last:border-0 last:pb-0 dark:border-white/5">
                  <span className="w-14 shrink-0 font-semibold text-slate-500 dark:text-slate-400">Page {entry.page}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{entry.widthMm} × {entry.heightMm} mm</span>
                  <span className="text-slate-500 dark:text-slate-400">({entry.widthPt} × {entry.heightPt} pt)</span>
                  <span className="text-slate-500 dark:text-slate-400">· {entry.paper || 'Custom'} · {entry.orientation}{entry.rotation ? ` · rotated ${entry.rotation}°` : ''}</span>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      {!file && !job.busy && !job.error && !job.cancelled && (
        <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          Choose a PDF to measure every page. Width and height are shown in millimetres as displayed (after rotation), with points, orientation and the nearest standard paper name. The report runs in this browser tab and the PDF is not changed.
        </p>
      )}

      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && job.report && <PdfJobReportCard report={job.report} />}
      {!job.busy && <OutputBlock value={text} label="Page size report" filename="page-sizes.txt" />}

      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Sizes come from each page&apos;s MediaBox and /Rotate value. CropBox, TrimBox, BleedBox and ArtBox are not reported. Paper names match ISO A/B/C and US Letter, Legal, Tabloid and Executive within 1.5 mm. Nothing is uploaded.
      </p>
    </Panel>
  );
};

const FileSummaryInline: React.FC<{ file: File; detail: string }> = ({ file, detail }) => (
  <span className="min-w-0 text-xs">
    <span className="break-all font-semibold text-slate-700 dark:text-slate-200">{file.name}</span>
    <span className="ml-2 text-slate-500 dark:text-slate-400">{detail}</span>
  </span>
);

const SizeTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-white/10 dark:bg-white/5">
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</dt>
    <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{value}</dd>
  </div>
);

export const LabPdfTool: React.FC<{ slug: string }> = ({ slug }) => {
  if (slug === 'pdf-page-numberer') return <PdfPageNumbererTool />;
  if (slug === 'pdf-bates-numberer') return <PdfBatesNumbererTool />;
  if (slug === 'pdf-page-size-report') return <PdfPageSizeReportTool />;
  return (
    <div className={PANEL} role="alert">
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This PDF Lab tool has no handler: <code>{slug}</code>.</p>
    </div>
  );
};

export const LAB_PDF_SLUGS = ['pdf-page-numberer', 'pdf-bates-numberer', 'pdf-page-size-report'] as const;
