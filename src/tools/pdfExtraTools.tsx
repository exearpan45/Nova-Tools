/**
 * PDF Studio 2.0 extras: PDF to Image and the visual PDF Page Organizer.
 *
 * PDF to Image renders pages one at a time with PDF.js (its own worker parses
 * the document); the Page Organizer rebuilds the PDF from an explicit page plan
 * in the shared PDF worker so text stays selectable.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Copy, Download, FileArchive, GripVertical, RefreshCw, RotateCw, Trash2,
} from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import {
  PdfJobCancelled, PdfJobError, PdfJobProgress, PdfJobReportCard, PdfJobStatus, usePdfJob,
} from '../components/PdfJobUI';
import { ToolField } from '../components/ToolUI';
import { buildZipBlob } from '../utils/zipBuilder';
import { runPdfJob } from '../utils/pdf/client';
import { PdfError, throwIfCancelled } from '../utils/pdf/errors';
import { renderPdfPages, renderPdfThumbnails, type ImageFormat } from '../utils/pdf/render';
import { moveArrayItem } from '../utils/moveArrayItem';
import { parsePdfPageRanges } from '../utils/pdfPageRanges';

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[var(--nova-accent)] disabled:opacity-50 dark:border-white/10 dark:text-slate-200';
const downloadClass = 'nova-accent-button inline-flex items-center gap-1.5 px-4 py-2.5 text-sm';
const MAX_PDF_BYTES = 150 * 1024 * 1024;

function displayBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeBase(name: string): string {
  const base = name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '-').trim();
  return base.slice(0, 60) || 'document';
}

function triggerDownload(url: string, name: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/* ---------------------------- 1. PDF to Image ----------------------------- */

const MAX_EXPORT_PAGES = 150;

interface ImageExport {
  page: number;
  name: string;
  url: string;
  size: number;
  width: number;
  height: number;
}

export const PdfToImageTool: React.FC = () => {
  const job = usePdfJob();
  const urlsRef = useRef<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [range, setRange] = useState('');
  const [format, setFormat] = useState<ImageFormat>('png');
  const [dpi, setDpi] = useState('150');
  const [quality, setQuality] = useState('0.92');
  const [outputs, setOutputs] = useState<ImageExport[]>([]);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const inspectToken = useRef(0);

  const revokeAll = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
  };
  useEffect(() => () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const clearOutput = () => {
    revokeAll();
    setOutputs([]);
    setZipUrl(null);
  };

  const onFile = (next: File | undefined) => {
    if (!next?.name) {
      // FileDropzone never calls onFiles with an empty list; keep the guard explicit.
      return;
    }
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

  const render = async () => {
    if (!file) {
      job.setError('Choose a PDF file first.');
      return;
    }
    const dpiValue = Number(dpi);
    if (!Number.isFinite(dpiValue) || dpiValue < 36 || dpiValue > 600) {
      job.setError('Choose a resolution between 36 and 600 DPI.');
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
      if (!range.trim()) {
        pages = Array.from({ length: total }, (_, index) => index + 1);
      } else {
        try {
          pages = parsePdfPageRanges(range, total).map((index) => index + 1);
        } catch (error) {
          throw new PdfError('unsupported', error instanceof Error ? error.message : 'Enter page numbers or ranges such as 1, 3, 5-8.');
        }
      }
      if (pages.length > MAX_EXPORT_PAGES) {
        throw new PdfError('too-many-pages', `This tool exports up to ${MAX_EXPORT_PAGES} pages per run. Enter a smaller page range or split the export into batches.`);
      }
      ctx.setProgress(3, 'Opening the PDF renderer…');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const rendered = await renderPdfPages(bytes, pages, {
        format,
        dpi: dpiValue,
        quality: Number(quality),
        signal: ctx.signal,
        onPage: (done, count) => ctx.setProgress(5 + Math.round((done / count) * 90), `Rendering page ${done} of ${count}…`),
      });
      ctx.checkCancelled();
      const exports: ImageExport[] = rendered.map((item) => {
        const url = URL.createObjectURL(item.blob);
        urlsRef.current.push(url);
        return {
          page: item.page,
          name: `page-${item.page}.${format === 'png' ? 'png' : 'jpg'}`,
          url,
          size: item.bytes.byteLength,
          width: item.width,
          height: item.height,
        };
      });
      const outputBytes = exports.reduce((sum, item) => sum + item.size, 0);
      setOutputs(exports);
      const zipBlob = buildZipBlob(rendered.map((item, index) => ({ name: exports[index].name, data: item.bytes })));
      const nextZipUrl = URL.createObjectURL(zipBlob);
      urlsRef.current.push(nextZipUrl);
      setZipUrl(nextZipUrl);
      job.setReport({
        label: 'PDF to image report',
        originalBytes: file.size,
        outputBytes,
        verifiedPages: exports.length,
        notes: [
          `Rendered ${exports.length} page${exports.length === 1 ? '' : 's'} to ${format === 'png' ? 'PNG' : 'JPEG'} at ${dpiValue} DPI (pages ${pages.join(', ')}).`,
          format === 'jpeg' ? `JPEG quality set to ${Math.round(Number(quality) * 100)}%.` : 'PNG output is lossless.',
          'Each rendered image was checked for a real size and dimensions before download was offered.',
        ],
        footnote: 'The original PDF was not changed.',
      });
      job.setStatus(`Rendered ${exports.length} image${exports.length === 1 ? '' : 's'} from "${file.name}". The original PDF was not changed.`);
      return exports;
    });
  };

  const currentBase = file ? sanitizeBase(file.name) : 'document';

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint="PDF only, up to 150 MB. Pages are rendered on your device and never uploaded."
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
          <ToolField label="Pages" hint="Leave blank for every page, or use ranges such as 1, 3, 5-8.">
            <input
              className={`${INPUT} font-mono`}
              aria-label="Pages to export"
              placeholder="All pages or 1, 3, 5-8"
              value={range}
              inputMode="text"
              autoComplete="off"
              onChange={(event) => setRange(event.target.value)}
              disabled={job.busy}
            />
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="Image format" hint="PNG is lossless; JPEG is smaller.">
            <select aria-label="Image format" className={INPUT} value={format} onChange={(event) => setFormat(event.target.value as ImageFormat)} disabled={job.busy}>
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
            </select>
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="Resolution" hint="Higher DPI means larger images.">
            <select aria-label="Resolution" className={INPUT} value={dpi} onChange={(event) => setDpi(event.target.value)} disabled={job.busy}>
              <option value="72">72 DPI — screen</option>
              <option value="150">150 DPI — standard</option>
              <option value="300">300 DPI — print quality</option>
              <option value="600">600 DPI — maximum</option>
            </select>
          </ToolField>
        </div>
        <div className="min-w-0">
          <ToolField label="JPEG quality" hint="Used for JPEG output only.">
            <select aria-label="JPEG quality" className={INPUT} value={quality} onChange={(event) => setQuality(event.target.value)} disabled={job.busy || format !== 'jpeg'}>
              <option value="0.95">Best (95%)</option>
              <option value="0.92">High (92%)</option>
              <option value="0.8">Balanced (80%)</option>
              <option value="0.65">Small (65%)</option>
            </select>
          </ToolField>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void render()} disabled={!file || job.busy}>
          Export pages as {format === 'png' ? 'PNG' : 'JPEG'}
        </button>
        {file && (
          <button type="button" className={BTN2} onClick={() => { inspectToken.current += 1; setFile(null); setPageCount(null); setRange(''); clearOutput(); job.reset(); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label="PDF to image" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. No image was saved and your original PDF was not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputs.length > 0 && !job.busy && (
        <section aria-label="Exported images" className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Exported images</h3>
            {zipUrl && (
              <button type="button" className={BTN2} onClick={() => triggerDownload(zipUrl, `${currentBase}-images.zip`)}>
                <FileArchive className="h-3.5 w-3.5" /> Download all as ZIP
              </button>
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {outputs.map((item) => (
              <li key={item.name} className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-center bg-slate-100 p-2 dark:bg-black/40">
                  <img src={item.url} alt={`Page ${item.page} rendered as ${format === 'png' ? 'PNG' : 'JPEG'}`} className="max-h-48 max-w-full object-contain" loading="lazy" />
                </div>
                <div className="space-y-1.5 p-3 text-xs">
                  <p className="break-all font-semibold text-slate-800 dark:text-slate-100">{item.name}</p>
                  <p className="text-slate-500 dark:text-slate-400">Page {item.page} · {item.width} × {item.height} px · {displayBytes(item.size)}</p>
                  <a href={item.url} download={item.name} className={BTN2}>
                    <Download className="h-3.5 w-3.5" /> Download {item.name}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Pages are rendered one at a time with PDF.js and released before the next page starts, so large documents stay within browser memory limits even on 4 GB devices. Rendering happens on your device; nothing is uploaded.
      </p>
    </div>
  );
};

/* ------------------------- 2. PDF Page Organizer --------------------------- */

interface OrganizerItem {
  id: number;
  /** Zero-based source page index. */
  source: number;
  rotation: 0 | 90 | 180 | 270;
}

const MAX_THUMBNAILS = 100;
let organizerItemId = 0;

export const PdfPageOrganizerTool: React.FC = () => {
  const job = usePdfJob();
  const urlsRef = useRef<string[]>([]);
  const previewAbortRef = useRef<AbortController | null>(null);
  const inspectToken = useRef(0);
  const dragIndexRef = useRef<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<OrganizerItem[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [previewStatus, setPreviewStatus] = useState('');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);

  const revokeOutput = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
  };
  useEffect(() => () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewAbortRef.current?.abort();
  }, []);

  const clearOutput = () => {
    revokeOutput();
    setOutputUrl(null);
  };

  const cancelPreview = () => {
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
  };

  const onFile = (next: File | undefined) => {
    if (!next) return;
    cancelPreview();
    inspectToken.current += 1;
    clearOutput();
    job.reset();
    setFile(next);
    setItems([]);
    setThumbs({});
    setPreviewStatus('Reading pages…');
    const token = inspectToken.current;
    void (async () => {
      try {
        const info = await runPdfJob('inspectPdf', { bytes: await next.arrayBuffer() });
        if (inspectToken.current !== token) return;
        const initial: OrganizerItem[] = Array.from({ length: info.pages }, (_, index) => ({
          id: (organizerItemId += 1),
          source: index,
          rotation: 0,
        }));
        setItems(initial);
        const previewPages = initial.slice(0, MAX_THUMBNAILS).map((item) => item.source + 1);
        const controller = new AbortController();
        previewAbortRef.current = controller;
        setPreviewStatus(`Rendering preview 0 of ${previewPages.length}…`);
        try {
          await renderPdfThumbnails(new Uint8Array(await next.arrayBuffer()), previewPages, {
            maxWidth: 160,
            signal: controller.signal,
            onThumb: (page, dataUrl) => {
              setThumbs((prev) => ({ ...prev, [page - 1]: dataUrl }));
              setPreviewStatus(`Rendering preview ${page} of ${previewPages.length}…`);
            },
          });
          if (inspectToken.current === token && previewAbortRef.current === controller) {
            setPreviewStatus(info.pages > MAX_THUMBNAILS
              ? `Previews shown for the first ${MAX_THUMBNAILS} of ${info.pages} pages. All pages can still be reordered, rotated, duplicated or removed.`
              : '');
          }
        } catch {
          if (inspectToken.current === token) setPreviewStatus('Previews could not be rendered in this browser. Page controls still work.');
        }
      } catch (error) {
        if (inspectToken.current !== token) return;
        setPreviewStatus('');
        job.setError(error instanceof Error ? error.message : 'This PDF could not be opened.');
      }
    })();
  };

  const mutate = (updater: (prev: OrganizerItem[]) => OrganizerItem[]) => {
    clearOutput();
    job.reset();
    setItems(updater);
  };

  const moveTo = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    mutate((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const rotateAt = (index: number, delta: 90 | 180 | 270 = 90) => {
    mutate((prev) => prev.map((item, position) => (
      position === index
        ? { ...item, rotation: (((item.rotation + delta) % 360) as 0 | 90 | 180 | 270) }
        : item
    )));
  };

  const rotateAll = () => {
    mutate((prev) => prev.map((item) => ({ ...item, rotation: (((item.rotation + 90) % 360) as 0 | 90 | 180 | 270) })));
  };

  const duplicateAt = (index: number) => {
    mutate((prev) => {
      const next = [...prev];
      const copy = { ...next[index], id: (organizerItemId += 1) };
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const removeAt = (index: number) => {
    if (items.length <= 1) return;
    mutate((prev) => prev.filter((_, position) => position !== index));
  };

  const resetOrder = () => {
    if (!file) return;
    cancelPreview();
    inspectToken.current += 1;
    clearOutput();
    job.reset();
    setItems([]);
    setThumbs({});
    setPreviewStatus('Reading pages…');
    const token = inspectToken.current;
    void (async () => {
      try {
        const info = await runPdfJob('inspectPdf', { bytes: await file.arrayBuffer() });
        if (inspectToken.current !== token) return;
        const initial: OrganizerItem[] = Array.from({ length: info.pages }, (_, index) => ({
          id: (organizerItemId += 1),
          source: index,
          rotation: 0,
        }));
        setItems(initial);
        const previewPages = initial.slice(0, MAX_THUMBNAILS).map((item) => item.source + 1);
        const controller = new AbortController();
        previewAbortRef.current = controller;
        setPreviewStatus(`Rendering preview 0 of ${previewPages.length}…`);
        try {
          await renderPdfThumbnails(new Uint8Array(await file.arrayBuffer()), previewPages, {
            maxWidth: 160,
            signal: controller.signal,
            onThumb: (page, dataUrl) => {
              setThumbs((prev) => ({ ...prev, [page - 1]: dataUrl }));
              setPreviewStatus(`Rendering preview ${page} of ${previewPages.length}…`);
            },
          });
          if (inspectToken.current === token && previewAbortRef.current === controller) {
            setPreviewStatus(info.pages > MAX_THUMBNAILS
              ? `Previews shown for the first ${MAX_THUMBNAILS} of ${info.pages} pages. All pages can still be reordered, rotated, duplicated or removed.`
              : '');
          }
        } catch {
          if (inspectToken.current === token) setPreviewStatus('');
        }
      } catch (error) {
        if (inspectToken.current !== token) return;
        setPreviewStatus('');
        job.setError(error instanceof Error ? error.message : 'This PDF could not be opened.');
      }
    })();
  };

  const exportPdf = async () => {
    if (!file || items.length === 0) {
      job.setError(items.length === 0 ? 'Keep at least one page before exporting.' : 'Choose a PDF file first.');
      return;
    }
    clearOutput();
    await job.run(async (ctx) => {
      const bytes = await file.arrayBuffer();
      const result = await runPdfJob(
        'organizePdfPages',
        { bytes, pages: items.map((item) => ({ index: item.source, rotation: item.rotation })) },
        { signal: ctx.signal, onProgress: ctx.onProgress },
      );
      const url = URL.createObjectURL(new Blob([result.bytes], { type: 'application/pdf' }));
      urlsRef.current.push(url);
      setOutputUrl(url);
      const rotated = items.filter((item) => item.rotation !== 0).length;
      job.setReport({
        label: 'Organize report',
        originalBytes: result.originalBytes,
        outputBytes: result.outputBytes,
        verifiedPages: result.verifiedPages,
        notes: [
          `Exported ${result.verifiedPages} page${result.verifiedPages === 1 ? '' : 's'} in the order shown (source had ${result.inputPages} page${result.inputPages === 1 ? '' : 's'}).`,
          `${rotated} page${rotated === 1 ? '' : 's'} carry a rotation in this export. Page content was copied without rasterising, so text stays selectable.`,
          'The saved PDF was re-opened and every page count and rotation was checked.',
        ],
        footnote: 'The original PDF was not changed.',
      });
      job.setStatus(`Exported "organized-document.pdf" (${displayBytes(result.outputBytes)}). The original PDF was not changed.`);
      return result;
    });
  };

  return (
    <div className={PANEL}>
      <FileDropzone
        label="Choose a PDF file"
        hint="PDF only, up to 150 MB. Thumbnails are rendered on your device; the file is never uploaded."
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
            {displayBytes(file.size)} · {items.length ? `${items.length} page${items.length === 1 ? '' : 's'} in the plan` : 'reading pages…'}
          </span>
        </div>
      )}
      {previewStatus && <p role="status" className="text-xs text-slate-500 dark:text-slate-400">{previewStatus}</p>}
      {items.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Drag pages to reorder, or use the arrows on each page. Changes apply only to the export.
            </span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" className={BTN2} onClick={rotateAll} disabled={job.busy}><RotateCw className="h-3.5 w-3.5" /> Rotate all 90°</button>
              <button type="button" className={BTN2} onClick={resetOrder} disabled={job.busy}><RefreshCw className="h-3.5 w-3.5" /> Reset order</button>
            </div>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="PDF pages in output order">
            {items.map((item, index) => {
              const thumb = thumbs[item.source];
              return (
                <li
                  key={item.id}
                  draggable={!job.busy}
                  onDragStart={(event) => {
                    dragIndexRef.current = index;
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', String(index));
                  }}
                  onDragOver={(event) => {
                    if (dragIndexRef.current !== null) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = dragIndexRef.current ?? Number(event.dataTransfer.getData('text/plain'));
                    dragIndexRef.current = null;
                    if (Number.isInteger(from)) moveTo(from, index);
                  }}
                  onDragEnd={() => { dragIndexRef.current = null; }}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                      <GripVertical className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Page {index + 1}
                      <span className="font-normal text-slate-400">(source {item.source + 1})</span>
                    </span>
                    {item.rotation !== 0 && (
                      <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">+{item.rotation}°</span>
                    )}
                  </div>
                  <div className="mb-2 flex h-40 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-black/40">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={`Page ${item.source + 1} preview`}
                        className="max-h-full max-w-full object-contain transition-transform"
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                        loading="lazy"
                        draggable={false}
                      />
                    ) : (
                      <span className="px-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        {items.length > MAX_THUMBNAILS && item.source >= MAX_THUMBNAILS ? 'Preview not rendered for this page' : 'Preview not available'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button type="button" className={BTN2} aria-label={`Move page ${index + 1} left`} onClick={() => moveTo(index, index - 1)} disabled={index === 0 || job.busy}><ArrowLeft className="h-3.5 w-3.5" /></button>
                    <button type="button" className={BTN2} aria-label={`Move page ${index + 1} right`} onClick={() => moveTo(index, index + 1)} disabled={index === items.length - 1 || job.busy}><ArrowRight className="h-3.5 w-3.5" /></button>
                    <button type="button" className={BTN2} aria-label={`Rotate page ${index + 1} 90 degrees clockwise`} onClick={() => rotateAt(index, 90)} disabled={job.busy}><RotateCw className="h-3.5 w-3.5" /></button>
                    <button type="button" className={BTN2} aria-label={`Duplicate page ${index + 1}`} onClick={() => duplicateAt(index)} disabled={job.busy}><Copy className="h-3.5 w-3.5" /></button>
                    <button type="button" className={`${BTN2} !px-2 text-rose-600 dark:text-rose-400`} aria-label={`Remove page ${index + 1}`} onClick={() => removeAt(index)} disabled={items.length <= 1 || job.busy}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} data-action="primary" onClick={() => void exportPdf()} disabled={items.length === 0 || job.busy}>
          Export organized PDF
        </button>
        {file && (
          <button type="button" className={BTN2} onClick={() => { cancelPreview(); inspectToken.current += 1; setFile(null); setItems([]); setThumbs({}); setPreviewStatus(''); clearOutput(); job.reset(); }} disabled={job.busy}>
            <RefreshCw className="h-3.5 w-3.5" /> Clear all
          </button>
        )}
      </div>
      <PdfJobProgress job={job} label="Export organized PDF" />
      <PdfJobError message={job.error} />
      <PdfJobCancelled visible={!job.busy && job.cancelled}>Cancelled. Nothing was saved and your original PDF was not changed.</PdfJobCancelled>
      <PdfJobStatus message={job.busy ? '' : job.status} />
      {!job.busy && <PdfJobReportCard report={job.report} />}
      {outputUrl && !job.busy && (
        <a href={outputUrl} download="organized-document.pdf" className={downloadClass}>
          <Download className="h-4 w-4" /> Download organized-document.pdf
        </a>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Pages are copied by reference to their original content, so text, vectors, links inside the page and page sizes stay intact. Duplicating a page adds another copy; the source PDF is never changed.
      </p>
    </div>
  );
};
