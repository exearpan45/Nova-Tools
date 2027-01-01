import React, { useState, useRef, useEffect } from 'react';
import {
  Upload, Download, FileText, Plus, Trash2, RotateCw, Check, ArrowUp, ArrowDown,
  Scissors, FileArchive, HardDrive, Fingerprint, FileSearch, RefreshCw
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { parsePdfPageRanges } from '../utils/pdfPageRanges';
import { buildSplitGroups } from '../utils/pdfSplitPlan';
import { moveArrayItem } from '../utils/moveArrayItem';
import { chooseCompressedPdf, getPdfTargetBytes } from '../utils/pdfCompression';
import { PdfCompressorPro } from './PdfCompressorPro';
import {
  JpgToPdfTool, PdfDeleterTool, PdfExtractorTool, PdfMergerTool, PdfRotatorTool, PdfSplitterTool,
} from './pdfStudioTools';
import { PdfPageOrganizerTool, PdfToImageTool } from './pdfExtraTools';

interface PdfProps {
  toolSlug: string;
}

const LegacyPdfTools: React.FC<PdfProps> = ({ toolSlug }) => {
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

  // Metadata states
  const [pdfMeta, setPdfMeta] = useState<{ title?: string; author?: string; subject?: string; creator?: string }>({});

  // File hash & size states
  const [fileHashes, setFileHashes] = useState<{ sha256: string; sha1: string; sha384: string } | null>(null);
  const [fileDetails, setFileDetails] = useState<{ size: number; name: string; type: string; lastModified: string } | null>(null);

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

    const first = selected[0];
    setFileDetails({
      size: first.size,
      name: first.name,
      type: first.type || 'application/octet-stream',
      lastModified: new Date(first.lastModified).toLocaleString(),
    });

    if (toolSlug === 'file-hash-checker') {
      calculateHashes(first);
    }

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

  const calculateHashes = async (file: File) => {
    setIsProcessing(true);
    try {
      const buffer = await file.arrayBuffer();
      const sha256Buffer = await crypto.subtle.digest('SHA-256', buffer);
      const sha1Buffer = await crypto.subtle.digest('SHA-1', buffer);
      const sha384Buffer = await crypto.subtle.digest('SHA-384', buffer);

      const toHex = (buf: ArrayBuffer) =>
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');

      setFileHashes({
        sha256: toHex(sha256Buffer),
        sha1: toHex(sha1Buffer),
        sha384: toHex(sha384Buffer),
      });
    } catch (err: any) {
      setErrorMsg('Failed to compute cryptographic hashes.');
    } finally {
      setIsProcessing(false);
    }
  };

  const createRasterizedPdf = async (file: File, targetBytes: number) => {
    // PDF.js touches browser rendering globals during module initialization. Load it only
    // after a user explicitly chooses rasterized compression, never during SSR/prerender.
    const [pdfjsLib, workerAsset] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerAsset.default;
    const sourceBytes = new Uint8Array(await file.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({ data: sourceBytes });
    const sourcePdf = await loadingTask.promise;
    if (sourcePdf.numPages > 80) {
      await sourcePdf.destroy();
      throw new Error('For browser memory safety, rasterized target-size compression currently supports up to 80 pages per PDF. Use preserve-text mode for larger files.');
    }

    const attempts = [
      { scale: 1, quality: 0.82 },
      { scale: 0.85, quality: 0.72 },
      { scale: 0.7, quality: 0.62 },
      { scale: 0.55, quality: 0.52 },
      { scale: 0.4, quality: 0.42 },
      { scale: 0.3, quality: 0.32 },
    ];
    let bestBytes: Uint8Array | null = null;

    try {
      const { PDFDocument } = await import('pdf-lib');
      for (const attempt of attempts) {
        const outputPdf = await PDFDocument.create();
        for (let pageNumber = 1; pageNumber <= sourcePdf.numPages; pageNumber += 1) {
          const sourcePage = await sourcePdf.getPage(pageNumber);
          const viewport = sourcePage.getViewport({ scale: attempt.scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.ceil(viewport.width));
          canvas.height = Math.max(1, Math.ceil(viewport.height));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Your browser could not create a canvas for PDF compression.');
          await sourcePage.render({ canvasContext: context, viewport }).promise;
          const jpegBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not encode a PDF page image.')), 'image/jpeg', attempt.quality);
          });
          const jpegBytes = await jpegBlob.arrayBuffer();
          const embedded = await outputPdf.embedJpg(jpegBytes);
          const page = outputPdf.addPage([viewport.width / attempt.scale, viewport.height / attempt.scale]);
          page.drawImage(embedded, { x: 0, y: 0, width: viewport.width / attempt.scale, height: viewport.height / attempt.scale });
          canvas.width = 0;
          canvas.height = 0;
          sourcePage.cleanup();
        }

        const bytes = await outputPdf.save({ useObjectStreams: true });
        if (!bestBytes || bytes.byteLength < bestBytes.byteLength) bestBytes = bytes;
        if (bytes.byteLength <= targetBytes) {
          bestBytes = bytes;
          break;
        }
      }
    } finally {
      await sourcePdf.destroy();
    }

    if (!bestBytes) throw new Error('Could not compress this PDF. Please try another file.');
    return { bytes: bestBytes, targetReached: bestBytes.byteLength <= targetBytes };
  };

  const executePdfOperation = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const { PDFDocument, RotationTypes } = await import('pdf-lib');
      if (toolSlug === 'pdf-merger') {
        if (files.length < 2) throw new Error('Select at least two PDF files to merge.');
        const mergedDoc = await PDFDocument.create();
        let mergedPages = 0;
        for (const file of files) {
          const buffer = new Uint8Array(await file.arrayBuffer());
          const doc = await PDFDocument.load(buffer);
          if (doc.getPageCount() === 0) throw new Error(`${file.name} has no pages, so it cannot be merged.`);
          setProgressMsg(`Adding ${file.name} (${mergedPages + 1}–${mergedPages + doc.getPageCount()} pages)…`);
          const pageIndices = doc.getPageIndices();
          const copiedPages = await mergedDoc.copyPages(doc, pageIndices);
          copiedPages.forEach((page) => mergedDoc.addPage(page));
          mergedPages += copiedPages.length;
        }
        const pdfBytes = await mergedDoc.save();
        publishResult(pdfBytes, 'merged-document.pdf');
        setStatusMessage(`Merged ${files.length} files into one PDF with ${mergedPages} pages. Check the order in the preview, then download.`);
      } else if (toolSlug === 'jpg-to-pdf') {
        const pdfDoc = await PDFDocument.create();
        for (const file of files) {
          const buffer = await file.arrayBuffer();
          let img;
          // Extensions are case-insensitive; browsers may provide empty MIME types.
          const mime = file.type.toLowerCase().split(';')[0].trim();
          const isPng = mime === 'image/png' || /\.png$/i.test(file.name);
          const isJpeg = mime === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
          if (isPng) {
            img = await pdfDoc.embedPng(buffer);
          } else if (isJpeg) {
            img = await pdfDoc.embedJpg(buffer);
          } else {
            // Decode browser-supported formats (WebP, GIF, BMP, AVIF) with
            // the standard Image element, then embed a lossless PNG snapshot.
            // Animated GIFs use their first frame.
            const objectUrl = URL.createObjectURL(file);
            try {
              const image = new Image();
              image.decoding = 'async';
              const imageLoaded = new Promise<void>((resolve, reject) => {
                image.onload = () => resolve();
                image.onerror = () => reject(new Error(`Browser could not decode image: ${file.name}`));
              });
              image.src = objectUrl;
              await imageLoaded;
              if (!image.naturalWidth || !image.naturalHeight) {
                throw new Error(`Image has invalid dimensions: ${file.name}`);
              }
              const canvas = document.createElement('canvas');
              canvas.width = image.naturalWidth;
              canvas.height = image.naturalHeight;
              const context = canvas.getContext('2d');
              if (!context) throw new Error(`Could not prepare image: ${file.name}`);
              context.drawImage(image, 0, 0);
              const pngDataUrl = canvas.toDataURL('image/png');
              const encodedPng = pngDataUrl.split(',')[1];
              if (!encodedPng) throw new Error(`Could not encode image: ${file.name}`);
              const binaryPng = atob(encodedPng);
              const pngBytes = new Uint8Array(binaryPng.length);
              for (let index = 0; index < binaryPng.length; index += 1) {
                pngBytes[index] = binaryPng.charCodeAt(index);
              }
              img = await pdfDoc.embedPng(pngBytes);
            } finally {
              URL.revokeObjectURL(objectUrl);
            }
          }
          const page = pdfDoc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        const bytes = await pdfDoc.save();
        publishResult(bytes, 'converted-images.pdf');
        setStatusMessage(`Converted ${files.length} images into a ${pdfDoc.getPageCount()}-page PDF. Each page uses the image's own size and quality.`);
      } else if (toolSlug === 'pdf-page-rotator') {
        const buffer = new Uint8Array(await files[0].arrayBuffer());
        const doc = await PDFDocument.load(buffer);
        const pages = doc.getPages();
        const selectedPages = parsePdfPageRanges(pageRange, pages.length);
        for (const pageIndex of selectedPages) {
          const page = pages[pageIndex];
          page.setRotation({ type: RotationTypes.Degrees, angle: (page.getRotation().angle + rotationAngle) % 360 });
        }
        const bytes = await doc.save();
        publishResult(bytes, 'rotated-document.pdf');
        setStatusMessage(`Rotated ${selectedPages.length} of ${pages.length} page(s) by ${rotationAngle}°. Other pages are unchanged.`);
      } else if (toolSlug === 'pdf-splitter' || toolSlug === 'pdf-page-extractor') {
        const buffer = new Uint8Array(await files[0].arrayBuffer());
        const sourceDoc = await PDFDocument.load(buffer);
        const separate = toolSlug === 'pdf-splitter' && splitSeparate;

        // Validate every 1-based page number/range before creating output.
        const selected = parsePdfPageRanges(pageRange, sourceDoc.getPageCount());
        const groups = buildSplitGroups(selected, separate);
        clearSplitResults();

        const produced: { name: string; url: string; pages: number }[] = [];
        for (const group of groups) {
          const targetDoc = await PDFDocument.create();
          const copied = await targetDoc.copyPages(sourceDoc, group.indices);
          copied.forEach((page) => targetDoc.addPage(page));
          const bytes = await targetDoc.save();
          const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
          produced.push({ name: group.name, url: URL.createObjectURL(blob), pages: group.indices.length });
        }

        if (produced.length === 0) throw new Error('No pages were selected.');
        setResultUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return produced[0].url;
        });
        setResultFileName(produced[0].name);
        if (separate) {
          setSplitResults(produced);
          setStatusMessage(`Split ${produced.length} selected page(s) into ${produced.length} separate PDF files. Use the download buttons below.`);
        } else {
          setSplitResults([]);
          setStatusMessage(`${toolSlug === 'pdf-splitter' ? 'Split' : 'Extracted'} ${produced[0].pages} page(s) into one PDF. Check the preview, then download.`);
        }
      } else if (toolSlug === 'pdf-compressor') {
        const targetBytes = getPdfTargetBytes(targetSizeValue, targetSizeUnit);
        if (targetBytes === null) throw new Error('Enter a valid target PDF size greater than zero.');
        const originalBytes = new Uint8Array(await files[0].arrayBuffer());
        let bytes: Uint8Array;
        let targetReached = false;
        let keptOriginal = false;
        if (rasterizeForCompression) {
          const compressed = await createRasterizedPdf(files[0], targetBytes);
          const choice = chooseCompressedPdf(originalBytes, compressed.bytes, targetBytes);
          bytes = choice.bytes;
          targetReached = choice.targetReached;
          keptOriginal = choice.keptOriginal;
        } else {
          const doc = await PDFDocument.load(originalBytes);
          // Preserve selectable text and vector content in the default safe mode.
          const candidate = await doc.save({ useObjectStreams: true });
          // Never hand back a larger file and call it compression.
          const choice = chooseCompressedPdf(originalBytes, candidate, targetBytes);
          bytes = choice.bytes;
          targetReached = choice.targetReached;
          keptOriginal = choice.keptOriginal;
        }
        publishResult(bytes, 'compressed-document.pdf');
        const reduction = files[0].size > 0 ? Math.round((1 - bytes.byteLength / files[0].size) * 100) : 0;
        const sizeNote = `Original ${formatBytes(files[0].size)} → ${formatBytes(bytes.byteLength)} (${reduction >= 0 ? reduction + '% smaller' : Math.abs(reduction) + '% larger'}).`;
        if (keptOriginal) {
          setStatusMessage(`${sizeNote} This PDF is already well optimised, so NOVA kept your original file instead of making it bigger. ${rasterizeForCompression ? '' : 'Turn on rasterized compression to shrink scanned pages, but text will no longer be selectable.'}`);
        } else if (targetReached) {
          setStatusMessage(`Target reached. ${sizeNote} ${rasterizeForCompression ? 'Pages were rasterized, so text is no longer selectable.' : 'Text and vector content were preserved.'}`);
        } else {
          setStatusMessage(`Smallest result found. ${sizeNote} ${rasterizeForCompression ? 'Even the lowest tested page quality did not reach the target.' : 'Try rasterized compression for image-heavy PDFs; this turns each page into an image and removes selectable text.'}`);
        }
      } else if (toolSlug === 'pdf-page-deleter') {
        const buffer = new Uint8Array(await files[0].arrayBuffer());
        const doc = await PDFDocument.load(buffer);
        const pageCount = doc.getPageCount();
        const toDelete = parsePdfPageRanges(pageRange, pageCount);
        if (toDelete.length >= pageCount) {
          throw new Error(`You selected all ${pageCount} pages. Keep at least one page, or use the splitter first.`);
        }
        // Remove from the highest page number down so earlier indexes stay valid.
        [...toDelete].sort((a, b) => b - a).forEach((index) => doc.removePage(index));
        const bytes = await doc.save();
        publishResult(bytes, 'page-removed.pdf');
        const removedLabel = toDelete.length === 1 ? 'page' : 'pages';
        setStatusMessage(`Removed ${toDelete.length} ${removedLabel} (${toDelete.map((index) => index + 1).join(', ')}). ${doc.getPageCount()} page(s) remain.`);
      }
    } catch (err: any) {
      console.error('PDF operation failed:', err?.stack || err);
      setErrorMsg(err.message || 'Error processing document. Ensure file is not password-protected.');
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
                  setFileHashes(null);
                  setFileDetails(null);
                  setFilePageCounts([]);
                  setProgressMsg('');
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
              <p className="text-xs text-slate-500 dark:text-slate-400">Preserve-text mode is safer but may not hit the target. Rasterized mode tries multiple image quality/resolution levels and reports the actual output size.</p>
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
                <span role="status" className="text-xs text-slate-600 dark:text-slate-300">{progressMsg}</span>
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
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Special view for File Hash Checker */}
          {toolSlug === 'file-hash-checker' && fileHashes && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Cryptographic Hashes
              </span>
              <div className="space-y-3 font-mono text-xs">
                <div>
                  <span className="text-slate-400 block font-sans text-[11px] mb-1">SHA-256 (Standard)</span>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-between items-center text-slate-800 dark:text-slate-200 break-all">
                    <span>{fileHashes.sha256}</span>
                    <button
                      onClick={() => copyToClipboard(fileHashes.sha256)}
                      className="ml-2 text-rose-500 hover:underline shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans text-[11px] mb-1">SHA-1 (Legacy)</span>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-between items-center text-slate-800 dark:text-slate-200 break-all">
                    <span>{fileHashes.sha1}</span>
                    <button
                      onClick={() => copyToClipboard(fileHashes.sha1)}
                      className="ml-2 text-rose-500 hover:underline shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* File Size & Type Inspector View */}
          {(toolSlug === 'file-size-checker' || toolSlug === 'file-type-detector') && fileDetails && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                File Breakdown
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">Raw Bytes</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {fileDetails.size.toLocaleString()} bytes
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">Human Readable</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {formatBytes(fileDetails.size)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">MIME Type</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white truncate block">
                    {fileDetails.type}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">Last Modified</span>
                  <span className="font-mono text-slate-900 dark:text-white truncate block">
                    {fileDetails.lastModified}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** PDF Compressor routes to the dedicated 2.0 workbench; every other PDF tool keeps its existing implementation. */
export const PdfTools: React.FC<PdfProps> = ({ toolSlug }) => {
  if (toolSlug === 'pdf-compressor') return <PdfCompressorPro />;
  switch (toolSlug) {
    case 'pdf-merger': return <PdfMergerTool />;
    case 'pdf-splitter': return <PdfSplitterTool />;
    case 'pdf-page-extractor': return <PdfExtractorTool />;
    case 'pdf-page-deleter': return <PdfDeleterTool />;
    case 'pdf-page-rotator': return <PdfRotatorTool />;
    case 'jpg-to-pdf': return <JpgToPdfTool />;
    case 'pdf-to-image': return <PdfToImageTool />;
    case 'pdf-page-organizer': return <PdfPageOrganizerTool />;
    default: return <LegacyPdfTools toolSlug={toolSlug} />;
  }
};
