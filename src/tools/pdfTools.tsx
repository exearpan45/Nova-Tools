import React, { useState, useRef, useEffect } from 'react';
import {
  Upload, Download, FileText, Plus, Trash2, RotateCw, Check, ArrowUp, ArrowDown,
  Scissors, FileArchive, HardDrive, Fingerprint, FileSearch, RefreshCw
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { parsePdfPageRanges } from '../utils/pdfPageRanges';
import { buildSplitGroups } from '../utils/pdfSplitPlan';
import { moveArrayItem } from '../utils/moveArrayItem';
import { runPdfJob } from '../utils/pdf/client';
import { FileInspectorTool, isFileInspectorSlug } from './fileInspectorTools';
import { isAbortError, PdfError } from '../utils/pdf/errors';
import type { CompressResult, PdfProgress } from '../utils/pdf/types';

/** Page limit for rasterized compression (memory safety in the browser). */
const RASTER_PAGE_LIMIT = 80;

/** Compressor facts shown after a run; the produced bytes live in the blob URL. */
type CompressReport = Omit<CompressResult, 'bytes'>;

/** Result facts shown after a merge / split / page edit / image conversion. */
interface ToolJobReport {
  label: string;
  originalBytes: number;
  outputBytes: number;
  verifiedPages: number;
  notes: string[];
}

/** Tools whose work runs in the shared PDF worker (progress bar + Cancel apply). */
const WORKER_TOOL_SLUGS = ['pdf-merger', 'pdf-splitter', 'jpg-to-pdf', 'pdf-page-rotator', 'pdf-page-extractor', 'pdf-page-deleter', 'pdf-compressor'];

interface PdfProps {
  toolSlug: string;
}

const PdfToolWorkspace: React.FC<PdfProps> = ({ toolSlug }) => {
  // Common states
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [sourcePdfUrl, setSourcePdfUrl] = useState<string | null>(null);
  const [imagePreviewUrls, setImagePreviewUrls] = useState<string[]>([]);
  const [resultFileName, setResultFileName] = useState<string>('output.pdf');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressMsg, setProgressMsg] = useState<string>('');

  // Split results: separate files when the splitter runs in separate mode.
  const [splitResults, setSplitResults] = useState<{ name: string; url: string; pages: number }[]>([]);
  const [splitSeparate, setSplitSeparate] = useState<boolean>(false);

  // Page count for each loaded PDF, shown in the merger list.
  const [filePageCounts, setFilePageCounts] = useState<number[]>([]);

  // Split & Extract states
  const [pageRange, setPageRange] = useState<string>('1');
  const [totalPages, setTotalPages] = useState<number>(1);
  const [rotationAngle, setRotationAngle] = useState<number>(90);
  const [targetSizeValue, setTargetSizeValue] = useState<number>(1);
  const [targetSizeUnit, setTargetSizeUnit] = useState<'KB' | 'MB'>('MB');
  const [rasterizeForCompression, setRasterizeForCompression] = useState<boolean>(false);

  // Worker job state: live progress, cancel controller and per-tool reports.
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [compressReport, setCompressReport] = useState<CompressReport | null>(null);
  const [jobReport, setJobReport] = useState<ToolJobReport | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // JPG to PDF layout options (defaults keep the original behaviour: image-sized pages, no margin).
  const [imagePageSize, setImagePageSize] = useState<'original' | 'a4' | 'letter'>('original');
  const [imageOrientation, setImageOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [imageMargin, setImageMargin] = useState<number>(0);
  const [imageQuality, setImageQuality] = useState<number>(0.88);

  // Metadata states
  const [pdfMeta, setPdfMeta] = useState<{ title?: string; author?: string; subject?: string; creator?: string }>({});

  // File renamer
  const [renamePrefix, setRenamePrefix] = useState<string>('nova_');
  const [renameSuffix, setRenameSuffix] = useState<string>('');
  const [renameCase, setRenameCase] = useState<'none' | 'lower' | 'upper'>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /** Publish one prepared PDF and free the previous preview URL. */
  const publishResult = (bytes: Uint8Array, fileName: string) => {
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
    setResultUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(blob);
    });
    setResultFileName(fileName);
    return blob;
  };

  const clearSplitResults = () => {
    setSplitResults((previous) => {
      previous.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
  };

  const moveSelectedFile = (index: number, direction: -1 | 1) => {
    const nextFiles = moveArrayItem(files, index, direction);
    setFiles(nextFiles);
    if (toolSlug === 'jpg-to-pdf') {
      setImagePreviewUrls(moveArrayItem(imagePreviewUrls, index, direction));
    }
    if (toolSlug === 'pdf-merger') {
      const firstPdf = nextFiles.find((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
      setSourcePdfUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return firstPdf ? URL.createObjectURL(firstPdf) : null;
      });
    }
  };

  useEffect(() => () => { if (sourcePdfUrl) URL.revokeObjectURL(sourcePdfUrl); }, [sourcePdfUrl]);
  useEffect(() => () => { if (resultUrl) URL.revokeObjectURL(resultUrl); }, [resultUrl]);
  useEffect(() => () => { imagePreviewUrls.forEach((url) => URL.revokeObjectURL(url)); }, [imagePreviewUrls]);
  // Leaving the tool cancels a running worker job so nothing keeps rendering in the background.
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    if (toolSlug === 'jpg-to-pdf') {
      const supportedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif']);
      const unsupported = selected.find((file) => {
        const mime = file.type.toLowerCase().split(';')[0].trim();
        const hasSupportedExtension = /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name);
        return file.size <= 0 || !(supportedImageTypes.has(mime) || hasSupportedExtension);
      });
      if (unsupported) {
        setErrorMsg('Please select JPG, PNG, WebP, GIF, BMP, or AVIF images. Animated GIFs are converted using their first frame.');
        e.target.value = '';
        return;
      }
    }
    setErrorMsg(null);
    setStatusMessage('');
    setProgressMsg('');
    setProgressPercent(null);
    setCompressReport(null);
    setJobReport(null);
    clearSplitResults();
    setSourcePdfUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      const pdf = selected.find((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
      return pdf ? URL.createObjectURL(pdf) : null;
    });
    setImagePreviewUrls((previous) => {
      previous.forEach((url) => URL.revokeObjectURL(url));
      return toolSlug === 'jpg-to-pdf' ? selected.map((file) => URL.createObjectURL(file)) : [];
    });
    setResultUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setFiles(selected);

    // Read every PDF so the file list can show page counts before any action.
    const counts: number[] = [];
    const isPdfFile = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (selected.some(isPdfFile)) {
      try {
        const { PDFDocument } = await import('pdf-lib');
        let firstDoc: any = null;
        for (const file of selected) {
          if (!isPdfFile(file)) {
            counts.push(0);
            continue;
          }
          try {
            const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()), { ignoreEncryption: true });
            counts.push(doc.getPageCount());
            if (!firstDoc) firstDoc = doc;
          } catch {
            counts.push(0);
          }
        }
        if (firstDoc) {
          setTotalPages(firstDoc.getPageCount());
          setPdfMeta({
            title: firstDoc.getTitle() || '',
            author: firstDoc.getAuthor() || '',
            subject: firstDoc.getSubject() || '',
            creator: firstDoc.getCreator() || '',
          });
        }
        const unreadable = counts.some((count) => count === 0);
        if (unreadable && ['pdf-merger', 'pdf-splitter', 'pdf-page-rotator', 'pdf-compressor', 'pdf-page-extractor', 'pdf-page-deleter'].includes(toolSlug)) {
          setErrorMsg('One or more files are not readable PDFs, or are password-protected. Remove them and try again.');
        }
      } catch (err: any) {
        console.warn('Could not parse PDF metadata:', err?.stack || err);
      }
    }
    setFilePageCounts(counts);
  };

  /**
   * Compress the loaded PDF in the shared PDF worker: lossless re-packing by
   * default, or an opt-in rasterized search for the highest quality that fits
   * the target. Progress, cancellation and the result verification all come
   * from the engine and can be cancelled at any point.
   */
  const runCompressor = async (file: File) => {
    const targetBytes = Math.max(1, targetSizeValue) * (targetSizeUnit === 'MB' ? 1024 * 1024 : 1024);
    const controller = new AbortController();
    abortRef.current = controller;
    setCompressReport(null);
    setProgressPercent(0);
    setProgressMsg('Starting…');
    try {
      const bytes = await file.arrayBuffer();
      const report = await runPdfJob(
        'compressPdf',
        { bytes, targetBytes, rasterize: rasterizeForCompression, maxRasterPages: RASTER_PAGE_LIMIT },
        {
          signal: controller.signal,
          onProgress: (progress) => {
            setProgressMsg(progress.message);
            if (typeof progress.percent === 'number') setProgressPercent(progress.percent);
          },
        },
      );
      const { bytes: outputBuffer, ...meta } = report;
      publishResult(new Uint8Array(outputBuffer), 'compressed-document.pdf');
      setCompressReport(meta);
      setProgressPercent(100);
      const reduction = file.size > 0 ? Math.round((1 - report.outputBytes / file.size) * 100) : 0;
      const sizeNote = `Original ${formatBytes(file.size)} → ${formatBytes(report.outputBytes)} (${reduction >= 0 ? reduction + '% smaller' : Math.abs(reduction) + '% larger'}).`;
      if (report.keptOriginal) {
        setStatusMessage(`${sizeNote} This PDF could not be made smaller, so NOVA kept your original file unchanged. ${report.mode === 'raster' ? 'Even the lowest tested quality was not smaller.' : 'Turn on rasterized compression to shrink scanned or photo-heavy pages, but text will no longer be selectable.'}`);
      } else if (report.targetReached) {
        setStatusMessage(`Target reached. ${sizeNote} ${report.mode === 'raster' ? 'Pages were rasterized, so text is no longer selectable.' : 'Text and vector content were preserved.'}`);
      } else {
        setStatusMessage(`Smallest result found. ${sizeNote} ${report.mode === 'raster' ? 'Even the lowest tested quality did not reach the target.' : 'Try rasterized compression for image-heavy PDFs; this turns each page into an image and removes selectable text.'}`);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };


  /** Shared worker-job plumbing: fresh controller, cleared reports, live progress. */
  const beginJob = () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setJobReport(null);
    setCompressReport(null);
    setProgressPercent(0);
    setProgressMsg('Starting…');
    return controller;
  };

  const jobOptions = (controller: AbortController) => ({
    signal: controller.signal,
    onProgress: (progress: PdfProgress) => {
      setProgressMsg(progress.message);
      if (typeof progress.percent === 'number') setProgressPercent(progress.percent);
    },
  });

  const endJob = (controller: AbortController) => {
    if (abortRef.current === controller) abortRef.current = null;
  };

  /** Read file bytes one at a time so a large batch does not spike memory. */
  const readAll = async (list: File[]) => {
    const payload: { name: string; bytes: ArrayBuffer }[] = [];
    for (const file of list) payload.push({ name: file.name, bytes: await file.arrayBuffer() });
    return payload;
  };

  /** 1-based page list for status messages, e.g. "2, 5, 6, 7". */
  const pagesLabel = (zeroBased: number[]) => zeroBased.map((index) => index + 1).join(', ');

  const runMerger = async () => {
    if (files.length < 2) throw new Error('Select at least two PDF files to merge.');
    const controller = beginJob();
    try {
      const report = await runPdfJob('mergePdfs', { files: await readAll(files) }, jobOptions(controller));
      publishResult(new Uint8Array(report.bytes), 'merged-document.pdf');
      setJobReport({
        label: 'Merge report',
        originalBytes: report.originalBytes,
        outputBytes: report.outputBytes,
        verifiedPages: report.verifiedPages,
        notes: [
          `${report.fileCount} files merged in the order listed.`,
          `Re-opened the result: ${report.pages} page${report.pages === 1 ? '' : 's'} in total.`,
        ],
      });
      setProgressPercent(100);
      setStatusMessage(`Merged ${report.fileCount} files into one PDF with ${report.pages} page${report.pages === 1 ? '' : 's'}. Check the order in the preview, then download.`);
    } finally {
      endJob(controller);
    }
  };

  const runImageToPdf = async () => {
    const controller = beginJob();
    try {
      const report = await runPdfJob(
        'imagesToPdf',
        { images: await readAll(files), pageSize: imagePageSize, orientation: imageOrientation, marginPt: imageMargin, quality: imageQuality },
        jobOptions(controller),
      );
      publishResult(new Uint8Array(report.bytes), 'converted-images.pdf');
      const marginIn = Math.round((imageMargin / 72) * 100) / 100;
      const layout = imagePageSize === 'original'
        ? `Each page uses the image's own pixel size at 72 dpi${imageMargin > 0 ? ` with a ${marginIn} in margin` : ' with no margin'}.`
        : `${imagePageSize === 'a4' ? 'A4' : 'US Letter'} pages, ${imageOrientation === 'auto' ? 'orientation matched to each image' : imageOrientation}, ${marginIn} in margin, each image fitted without cropping.`;
      setJobReport({
        label: 'Conversion report',
        originalBytes: report.originalBytes,
        outputBytes: report.outputBytes,
        verifiedPages: report.verifiedPages,
        notes: [
          layout,
          report.reencoded > 0
            ? `${report.reencoded} image${report.reencoded === 1 ? '' : 's'} decoded and re-encoded (WebP, GIF, BMP or AVIF, or a JPEG stored with EXIF rotation and rotated upright). Upright JPGs were embedded unchanged and PNGs were stored losslessly.`
            : 'No images needed re-encoding: upright JPGs were embedded unchanged and PNGs were stored losslessly.',
        ],
      });
      setProgressPercent(100);
      setStatusMessage(`Converted ${files.length} image${files.length === 1 ? '' : 's'} into a ${report.pages}-page PDF. ${layout}`);
    } finally {
      endJob(controller);
    }
  };

  const runPageEdit = async (mode: 'extract' | 'delete' | 'rotate') => {
    const controller = beginJob();
    try {
      const bytes = await files[0].arrayBuffer();
      const selected = parsePdfPageRanges(pageRange, totalPages);
      const report = await runPdfJob(
        'editPdfPages',
        mode === 'rotate' ? { bytes, mode, pages: selected, angle: rotationAngle } : { bytes, mode, pages: selected },
        jobOptions(controller),
      );
      if (mode === 'extract') {
        publishResult(new Uint8Array(report.bytes), 'selected-pages.pdf');
        setJobReport({
          label: 'Extraction report',
          originalBytes: report.originalBytes,
          outputBytes: report.outputBytes,
          verifiedPages: report.verifiedPages,
          notes: [`Copied page${selected.length === 1 ? '' : 's'} ${pagesLabel(selected)} from the ${report.inputPages}-page original, in that order.`],
        });
        setStatusMessage(`Extracted ${report.pages} page${report.pages === 1 ? '' : 's'} into one PDF. Check the preview, then download.`);
      } else if (mode === 'delete') {
        publishResult(new Uint8Array(report.bytes), 'page-removed.pdf');
        setJobReport({
          label: 'Removal report',
          originalBytes: report.originalBytes,
          outputBytes: report.outputBytes,
          verifiedPages: report.verifiedPages,
          notes: [`Removed page${report.touchedPages.length === 1 ? '' : 's'} ${pagesLabel(report.touchedPages)} of ${report.inputPages}. ${report.pages} page${report.pages === 1 ? '' : 's'} remain.`],
        });
        setStatusMessage(`Removed ${report.touchedPages.length} page${report.touchedPages.length === 1 ? '' : 's'} (${pagesLabel(report.touchedPages)}). ${report.pages} page(s) remain.`);
      } else {
        publishResult(new Uint8Array(report.bytes), 'rotated-document.pdf');
        setJobReport({
          label: 'Rotation report',
          originalBytes: report.originalBytes,
          outputBytes: report.outputBytes,
          verifiedPages: report.verifiedPages,
          notes: [
            `Rotated page${selected.length === 1 ? '' : 's'} ${pagesLabel(selected)} by ${rotationAngle}° clockwise; the other pages are unchanged.`,
            'The saved file was re-opened and every rotated page kept its new angle.',
          ],
        });
        setStatusMessage(`Rotated ${report.touchedPages.length} of ${report.inputPages} page(s) by ${rotationAngle}°. Other pages are unchanged.`);
      }
      setProgressPercent(100);
    } finally {
      endJob(controller);
    }
  };

  const runSplitter = async () => {
    const separate = splitSeparate;
    const controller = beginJob();
    try {
      const bytes = await files[0].arrayBuffer();
      const selected = parsePdfPageRanges(pageRange, totalPages);
      const groups = buildSplitGroups(selected, separate);
      const report = await runPdfJob(
        'splitPdf',
        { bytes, groups: groups.map((group) => ({ name: group.name, pages: group.indices })) },
        jobOptions(controller),
      );
      clearSplitResults();
      const produced = report.outputs.map((output) => ({ name: output.name, pages: output.pages, url: URL.createObjectURL(new Blob([output.bytes as unknown as BlobPart], { type: 'application/pdf' })) }));
      setResultUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return produced[0].url;
      });
      setResultFileName(produced[0].name);
      setJobReport({
        label: 'Split report',
        originalBytes: report.originalBytes,
        outputBytes: report.outputBytes,
        verifiedPages: report.verifiedPages,
        notes: [separate
          ? `Wrote ${produced.length} separate one-page PDF${produced.length === 1 ? '' : 's'}; every file was re-opened and checked.`
          : `Kept page${selected.length === 1 ? '' : 's'} ${pagesLabel(selected)} together in one PDF.`],
      });
      setProgressPercent(100);
      if (separate) {
        setSplitResults(produced);
        setStatusMessage(`Split ${produced.length} selected page(s) into ${produced.length} separate PDF files. Use the download buttons below.`);
      } else {
        setSplitResults([]);
        setStatusMessage(`Split ${produced[0].pages} page(s) into one PDF. Check the preview, then download.`);
      }
    } finally {
      endJob(controller);
    }
  };

  const executePdfOperation = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setStatusMessage('');

    try {
      // Every core PDF tool runs in the shared PDF worker, which imports its own
      // libraries. If workers are unavailable the engine falls back to this thread.
      if (toolSlug === 'pdf-compressor') await runCompressor(files[0]);
      else if (toolSlug === 'pdf-merger') await runMerger();
      else if (toolSlug === 'jpg-to-pdf') await runImageToPdf();
      else if (toolSlug === 'pdf-page-rotator') await runPageEdit('rotate');
      else if (toolSlug === 'pdf-page-extractor') await runPageEdit('extract');
      else if (toolSlug === 'pdf-page-deleter') await runPageEdit('delete');
      else if (toolSlug === 'pdf-splitter') await runSplitter();
    } catch (err: any) {
      if (isAbortError(err)) {
        // Cancelled by the user: not an error, and the original file is untouched.
        setProgressPercent(null);
        setStatusMessage('Cancelled. Your original file was not changed.');
        return;
      }
      // User-fixable problems (bad selection, encrypted file, limits) arrive as
      // PdfError with a ready-to-show message; only log genuinely unexpected ones.
      if (!(err instanceof PdfError)) console.error('PDF operation failed:', err?.stack || err);
      setProgressPercent(null);
      setErrorMsg(err?.message || 'Error processing document. Ensure file is not password-protected.');
    } finally {
      setIsProcessing(false);
      setProgressMsg('');
    }
  };

  const actionLabel: Record<string, string> = {
    'pdf-merger': 'Merge PDFs',
    'pdf-splitter': splitSeparate ? 'Split into separate PDFs' : 'Split PDF',
    'pdf-page-extractor': 'Extract pages',
    'pdf-page-deleter': 'Remove selected pages',
    'pdf-page-rotator': 'Rotate pages',
    'jpg-to-pdf': 'Convert images to PDF',
    'pdf-compressor': 'Compress PDF',
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  return (
    <div className="space-y-6" aria-busy={isProcessing || undefined} data-pdf-workspace="true">
      {/* Upload Zone */}
      {files.length === 0 ? (
        <div
          role="button"
          tabIndex={0}
          aria-label="Choose a file or drop it here"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className="nova-dropzone group relative flex flex-col items-center justify-center p-10 md:p-14 border-2 border-dashed border-slate-300 dark:border-slate-800 hover:border-rose-500 rounded-2xl bg-slate-50/50 dark:bg-slate-900/20 cursor-pointer transition-all duration-200"
        >
          <input
            ref={fileInputRef}
            type="file"
            aria-label="Choose file"
            multiple={toolSlug === 'pdf-merger' || toolSlug === 'jpg-to-pdf'}
            accept={
              toolSlug.includes('jpg-to-pdf')
                ? 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif'
                : toolSlug.includes('file-')
                ? '*/*'
                : 'application/pdf'
            }
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 dark:bg-rose-500/15 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4 group-hover:scale-110 transition-transform">
            <Upload className="w-8 h-8" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            {toolSlug === 'pdf-merger'
              ? 'Select multiple PDF documents to merge'
              : toolSlug === 'jpg-to-pdf'
              ? 'Select JPG/PNG images to convert to PDF'
              : 'Choose a file to process'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center max-w-sm">
            Zero upload delay. Everything processes locally in your browser memory.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Roster */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Loaded Files ({files.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  // Reset the native picker so the same image can be selected again.
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  setErrorMsg(null);
                  setStatusMessage('');
                  setResultUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return null; });
                  setSourcePdfUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return null; });
                  setImagePreviewUrls((previous) => { previous.forEach((url) => URL.revokeObjectURL(url)); return []; });
                  setFilePageCounts([]);
                  setProgressMsg('');
                  abortRef.current?.abort();
                  setProgressPercent(null);
                  setCompressReport(null);
                  setJobReport(null);
                  clearSplitResults();
                }}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
              >
                Clear all
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {files.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className="font-medium text-slate-900 dark:text-white truncate">{f.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="text-slate-500 font-mono">
                      {formatBytes(f.size)}
                      {filePageCounts[i] > 0 ? ` · ${filePageCounts[i]} page${filePageCounts[i] === 1 ? '' : 's'}` : ''}
                    </span>
                    {(toolSlug === 'pdf-merger' || toolSlug === 'jpg-to-pdf') && files.length > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSelectedFile(i, -1)}
                          disabled={i === 0}
                          aria-label={`Move ${f.name} up`}
                          title="Move up"
                          className="rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSelectedFile(i, 1)}
                          disabled={i === files.length - 1}
                          aria-label={`Move ${f.name} down`}
                          title="Move down"
                          className="rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(sourcePdfUrl || imagePreviewUrls.length > 0) && (
            <section className="space-y-3" aria-label="Original file preview">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Full original preview</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">Preview stays on your device</span>
              </div>
              {sourcePdfUrl && (
                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                  <iframe title="Original PDF full preview" src={sourcePdfUrl} className="h-[min(75vh,760px)] min-h-[420px] w-full bg-white" />
                  <div className="flex justify-end border-t border-slate-200 dark:border-slate-700 p-3">
                    <a href={sourcePdfUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-rose-600 hover:underline">Open PDF in a new tab</a>
                  </div>
                </div>
              )}
              {imagePreviewUrls.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {imagePreviewUrls.map((url, index) => (
                    <div key={index} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                      <div className="border-b border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200">{files[index]?.name || 'Image ' + (index + 1)}</div>
                      <div className="flex min-h-48 items-center justify-center p-3">
                        <img src={url} alt={'Preview of ' + (files[index]?.name || 'image ' + (index + 1))} loading="lazy" className="max-h-[420px] max-w-full object-contain" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Operation Controls */}
          {toolSlug === 'pdf-compressor' && (
            <div className="p-5 rounded-xl border border-rose-500/20 bg-rose-500/5 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Target PDF size</label>
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Target PDF size" type="number" min="1" max={targetSizeUnit === 'MB' ? 500 : 512000} value={targetSizeValue} onChange={(e) => setTargetSizeValue(Math.max(1, Number(e.target.value) || 1))} className="w-28 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <select aria-label="Target PDF size unit" value={targetSizeUnit} onChange={(e) => setTargetSizeUnit(e.target.value as 'KB' | 'MB')} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <option value="KB">KB</option><option value="MB">MB</option>
                </select>
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={rasterizeForCompression} onChange={(e) => setRasterizeForCompression(e.target.checked)} className="mt-0.5 rounded accent-rose-500" />
                <span><strong>Rasterize pages for stronger compression</strong><br /><span className="text-slate-500 dark:text-slate-400">Can reduce scanned/photo PDFs much more. It converts each page into an image, so text will no longer be selectable/searchable. Up to 80 pages per file.</span></span>
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">Preserve-text mode re-packs the PDF without changing its pages; it is safer but may not hit the target. Rasterized mode searches quality levels for the highest quality that fits the target and reports every level tried. Both run in the background and can be cancelled.</p>
            </div>
          )}
          {(toolSlug === 'pdf-splitter' || toolSlug === 'pdf-page-extractor') && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Pages to Extract (Total: {totalPages} pages)
                </label>
                <span className="text-xs text-slate-500">Example: 1, 3, 5-8</span>
              </div>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1, 2, 4-6"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              {toolSlug === 'pdf-splitter' && (
                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-slate-700 dark:text-slate-200">Split mode</legend>
                  <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input type="radio" name="split-mode" checked={!splitSeparate} onChange={() => setSplitSeparate(false)} className="mt-0.5 accent-rose-500" />
                    <span><strong>One PDF with the selected pages</strong><br /><span className="text-slate-500 dark:text-slate-400">Keeps the selected pages together in one file.</span></span>
                  </label>
                  <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input type="radio" name="split-mode" checked={splitSeparate} onChange={() => setSplitSeparate(true)} className="mt-0.5 accent-rose-500" />
                    <span><strong>Separate PDF for each page</strong><br /><span className="text-slate-500 dark:text-slate-400">Gives one small PDF per selected page, each with its own download button.</span></span>
                  </label>
                </fieldset>
              )}
            </div>
          )}

          {toolSlug === 'pdf-page-deleter' && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
                              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Pages to Remove (Total: {totalPages} pages)
                </label>
              <input
                type="text"
                inputMode="numeric"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1, 3, 5-8"
                aria-label="Pages to remove"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <p className="text-[11px] text-slate-500">Enter one page, a list, or ranges. At least one page must remain.</p>
            </div>
          )}

          {toolSlug === 'pdf-page-rotator' && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-2">
                  Pages to Rotate (1-{totalPages})
                </label>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  placeholder="1, 3, 5-8"
                  aria-label="Pages to rotate"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500">Choose individual pages or ranges. Example: 1, 3, 5-8</p>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                Rotation Angle
              </span>
              <div className="flex gap-2">
                {[90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    aria-pressed={rotationAngle === deg}
                    onClick={() => setRotationAngle(deg)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      rotationAngle === deg
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" /> {deg}° Clockwise
                  </button>
                ))}
              </div>
            </div>
          )}

          {toolSlug === 'jpg-to-pdf' && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="jpg-page-size" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">Page size</label>
                  <select
                    id="jpg-page-size"
                    aria-label="Page size"
                    value={imagePageSize}
                    onChange={(e) => setImagePageSize(e.target.value as 'original' | 'a4' | 'letter')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="original">Original image size (default)</option>
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="letter">US Letter (8.5 × 11 in)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="jpg-orientation" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">Orientation</label>
                  <select
                    id="jpg-orientation"
                    aria-label="Page orientation"
                    value={imagePageSize === 'original' ? 'auto' : imageOrientation}
                    disabled={imagePageSize === 'original'}
                    onChange={(e) => setImageOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-50"
                  >
                    <option value="auto">Match each image</option>
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="jpg-margin" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">Margin</label>
                  <select
                    id="jpg-margin"
                    aria-label="Page margin"
                    value={imageMargin}
                    onChange={(e) => setImageMargin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value={0}>No margin (default)</option>
                    <option value={18}>0.25 in (18 pt)</option>
                    <option value={36}>0.5 in (36 pt)</option>
                    <option value={72}>1 in (72 pt)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="jpg-quality" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">Quality when re-encoding</label>
                  <select
                    id="jpg-quality"
                    aria-label="Re-encode quality"
                    value={imageQuality}
                    onChange={(e) => setImageQuality(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value={0.75}>Smaller file (75%)</option>
                    <option value={0.88}>Balanced (88%)</option>
                    <option value={0.95}>Higher quality (95%)</option>
                  </select>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upright JPG images are embedded exactly as they are, without re-encoding, and PNG images are stored losslessly. WebP, GIF (first frame), BMP and AVIF images, and JPEGs that phones stored sideways or upside-down (EXIF rotation), are decoded in your browser, turned upright and re-encoded using the quality above. On paper sizes each image is scaled to fit the page without cropping. Files stay on your device.
              </p>
            </div>
          )}

          {/* Action Button for PDF Operations */}
          {toolSlug.startsWith('pdf-') || toolSlug === 'jpg-to-pdf' ? (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                data-action="primary"
                disabled={isProcessing}
                aria-busy={isProcessing || undefined}
                onClick={executePdfOperation}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-medium text-sm transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Processing in Browser...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" /> {actionLabel[toolSlug] || 'Run Operation'}
                  </>
                )}
              </button>

              {progressMsg && (
                <span role="status" aria-live="polite" className="text-xs text-slate-600 dark:text-slate-300">{progressMsg}</span>
              )}

              {isProcessing && WORKER_TOOL_SLUGS.includes(toolSlug) && (
                <div className="flex min-w-[220px] flex-1 items-center gap-3 sm:max-w-md">
                  <div
                    role="progressbar"
                    aria-label={`${toolSlug === 'pdf-compressor' ? 'Compression' : 'Processing'} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent ?? 0}
                    className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div className="h-full rounded-full bg-rose-500 transition-[width] duration-200" style={{ width: `${progressPercent ?? 0}%` }} />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">{progressPercent ?? 0}%</span>
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {resultUrl && (
                <a
                  href={resultUrl}
                  download={resultFileName}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-colors shadow-sm flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download Result PDF
                </a>
              )}
            </div>
          ) : null}

          {toolSlug === 'pdf-compressor' && compressReport && resultUrl && (
            <section
              aria-label="Compression report"
              data-output-bytes={compressReport.outputBytes}
              data-original-bytes={compressReport.originalBytes}
              data-mode={compressReport.mode}
              data-verified-pages={compressReport.verifiedPages}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Compression report</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" /> Verified: {compressReport.verifiedPages} page{compressReport.verifiedPages === 1 ? '' : 's'} re-opened from the output
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Original</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatBytes(compressReport.originalBytes)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Result</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatBytes(compressReport.outputBytes)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Mode</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{compressReport.mode === 'raster' ? 'Rasterized (opt-in)' : 'Preserve text'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Target ({formatBytes(compressReport.targetBytes)})</dt>
                  <dd className={`font-semibold ${compressReport.targetReached ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {compressReport.keptOriginal ? 'Original kept' : compressReport.targetReached ? 'Reached' : 'Not reached'}
                  </dd>
                </div>
              </dl>
              {compressReport.attempts.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-[11px]">
                    <caption className="sr-only">Raster quality levels tried, highest quality first in the search</caption>
                    <thead className="text-slate-500 dark:text-slate-400">
                      <tr>
                        <th scope="col" className="py-1 pr-3 font-semibold">Quality level</th>
                        <th scope="col" className="py-1 pr-3 font-semibold">Page scale</th>
                        <th scope="col" className="py-1 pr-3 font-semibold">JPEG quality</th>
                        <th scope="col" className="py-1 pr-3 font-semibold">Output size / lower bound</th>
                        <th scope="col" className="py-1 font-semibold">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {[...compressReport.attempts].sort((a, b) => a.index - b.index).map((attempt) => {
                        const chosen = !attempt.exceededTargetEarly && !compressReport.keptOriginal && attempt.bytes === compressReport.outputBytes;
                        return (
                          <tr key={attempt.index}>
                            <td className="py-1.5 pr-3 font-medium text-slate-800 dark:text-slate-200">{attempt.index + 1}</td>
                            <td className="py-1.5 pr-3 tabular-nums text-slate-600 dark:text-slate-300">{Math.round(attempt.scale * 100)}%</td>
                            <td className="py-1.5 pr-3 tabular-nums text-slate-600 dark:text-slate-300">{Math.round(attempt.quality * 100)}</td>
                            <td className="py-1.5 pr-3 tabular-nums text-slate-600 dark:text-slate-300">{attempt.exceededTargetEarly ? '≥ ' : ''}{formatBytes(attempt.bytes)}</td>
                            <td className="py-1.5 text-slate-600 dark:text-slate-300">
                              {chosen ? <span className="font-semibold text-emerald-600 dark:text-emerald-400">Used</span> : attempt.exceededTargetEarly ? 'Over target (early stop)' : attempt.bytes <= compressReport.targetBytes ? 'Fits target' : 'Over target'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {compressReport.keptOriginal
                      ? 'None of the levels was smaller than your original, so the original bytes were kept.'
                      : 'The search stops as soon as no higher quality fits the target, so not every level is tried.'}
                  </p>
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {compressReport.mode === 'raster'
                  ? 'Rasterized mode drew each page as a JPEG image. Text is no longer selectable or searchable in the output.'
                  : 'Preserve-text mode re-packs the file structure (object streams) without touching text, images or vectors.'}
              </p>
            </section>
          )}

          {toolSlug !== 'pdf-compressor' && jobReport && resultUrl && (
            <section
              aria-label="Result report"
              data-output-bytes={jobReport.outputBytes}
              data-original-bytes={jobReport.originalBytes}
              data-verified-pages={jobReport.verifiedPages}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{jobReport.label}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" /> Verified: {jobReport.verifiedPages} page{jobReport.verifiedPages === 1 ? '' : 's'} re-opened from the output
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{toolSlug === 'jpg-to-pdf' || toolSlug === 'pdf-merger' ? 'Original files' : 'Original'}</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatBytes(jobReport.originalBytes)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Result{toolSlug === 'pdf-splitter' ? ' (all files)' : ''}</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatBytes(jobReport.outputBytes)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Pages in result</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{jobReport.verifiedPages}</dd>
                </div>
              </dl>
              <ul className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                {jobReport.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
                <li>The result was re-opened and checked before it was offered for download. Your original file was not changed.</li>
              </ul>
            </section>
          )}

          {resultUrl && (
            <section className="space-y-3" aria-label="Generated PDF preview">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Full result preview</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">{resultFileName}</span>
              </div>
              <div className="overflow-hidden rounded-xl border border-emerald-500/30 bg-slate-100 dark:bg-slate-950">
                <iframe title="Generated PDF full preview" src={resultUrl} className="h-[min(75vh,760px)] min-h-[420px] w-full bg-white" aria-label={`Preview of ${resultFileName}`} />
                <div className="flex justify-end border-t border-slate-200 dark:border-slate-700 p-3">
                  <a href={resultUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-600 hover:underline">Open result in a new tab</a>
                </div>
              </div>
            </section>
          )}

          {splitResults.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-4" aria-label="Split PDF downloads">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Separate files ({splitResults.length})</h3>
              <ul className="mt-2 space-y-2">
                {splitResults.map((item) => (
                  <li key={item.name} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700/60 px-3 py-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{item.name} <span className="text-slate-500">· {item.pages} page</span></span>
                    <a href={item.url} download={item.name} className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1.5 font-semibold text-white hover:bg-rose-500">
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-500">Each file is ready in your browser. Save the ones you need.</p>
            </section>
          )}

          {statusMessage && (
            <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2 font-medium">
              <Check className="w-4 h-4" /> {statusMessage}
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
              {errorMsg}
            </div>
          )}

        </div>
      )}
    </div>
  );
};

/**
 * Suite entry point. The three file utilities have their own purpose-built
 * interfaces; every other slug renders the PDF workspace below.
 */
export const PdfTools: React.FC<PdfProps> = ({ toolSlug }) => {
  if (isFileInspectorSlug(toolSlug)) return <FileInspectorTool toolSlug={toolSlug} />;
  return <PdfToolWorkspace toolSlug={toolSlug} />;
};
