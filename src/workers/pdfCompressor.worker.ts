/// <reference lib="webworker" />
import { PDFDocument, EncryptedPDFError } from 'pdf-lib';
import type {
  PdfAnalysisSummary,
  PdfCompressionMeta,
  PdfCompressorRequest,
  PdfCompressorResponse,
} from '../utils/pdfCompressorProtocol';
import {
  collectPdfImageStats,
} from '../utils/pdfImageOptimization';
import { createBrowserImageRecompressor } from '../utils/browserImageRecompressor';
import { compressPdfWithStrategy, loadReadablePdf } from '../utils/pdfSmartCompressor';
import type { PdfCompressionMode, PdfStageProgress } from '../utils/pdfCompression';

const workerScope = self as unknown as DedicatedWorkerGlobalScope;

let cancelled = false;

function post(message: PdfCompressorResponse, transfer: Transferable[] = []) {
  workerScope.postMessage(message, transfer);
}

function emitProgress(id: string, progress: PdfStageProgress) {
  post({ type: 'progress', id, progress });
}

type ErrorCode = 'encrypted' | 'invalid' | 'memory' | 'verification' | 'cancelled' | 'unknown';

function classifyError(error: unknown): { message: string; code: ErrorCode } {
  const raw = error instanceof Error ? error.message : String(error || '');
  const name = error instanceof Error ? error.name : '';
  if (name === 'AbortError' || /cancel/i.test(raw)) {
    return { message: 'Compression cancelled.', code: 'cancelled' };
  }
  if (error instanceof EncryptedPDFError || /encrypt|password/i.test(raw)) {
    return { message: 'This PDF is password-protected. Remove the password, save it again, and retry.', code: 'encrypted' };
  }
  if (/out of memory|allocation failed|Array buffer allocation/i.test(raw) || name === 'RangeError') {
    return { message: 'This PDF needs more memory than the browser can give it. Close other tabs, try a smaller file, or use Lossless only.', code: 'memory' };
  }
  if (/No PDF header|Failed to parse|Invalid object|Expected|Unparseable|not a PDF|header/i.test(raw)) {
    return { message: 'This file is not a valid PDF, or it is damaged. NOVA could not read its structure.', code: 'invalid' };
  }
  if (/verification|verified|page count/i.test(raw)) {
    return { message: raw || 'The generated PDF did not pass verification.', code: 'verification' };
  }
  return { message: raw || 'Could not process this PDF. Try another file.', code: 'unknown' };
}

async function analyze(id: string, buffer: ArrayBuffer) {
  try {
    const doc = await loadReadablePdf(new Uint8Array(buffer));
    const stats = collectPdfImageStats(doc);
    const summary: PdfAnalysisSummary = {
      pageCount: stats.pageCount,
      imageCount: stats.imageCount,
      imageBytes: stats.imageBytes,
      totalObjectCount: stats.totalObjectCount,
      title: stats.title,
      author: stats.author,
      producer: stats.producer,
    };
    post({ type: 'analyzed', id, stats: summary });
  } catch (error) {
    const info = classifyError(error);
    post({ type: 'error', id, message: info.message, code: info.code });
  }
}

async function compress(
  id: string,
  buffer: ArrayBuffer,
  mode: Exclude<PdfCompressionMode, 'raster'>,
  targetBytes: number,
  quality: number,
  maxDimension: number,
  maxPasses: number,
) {
  try {
    const originalBytes = new Uint8Array(buffer);
    const result = await compressPdfWithStrategy({
      originalBytes,
      mode,
      targetBytes,
      quality,
      maxDimension,
      maxPasses,
      recompressor: createBrowserImageRecompressor(),
      onProgress: (progress) => emitProgress(id, progress),
      isCancelled: () => cancelled,
    });
    const meta: PdfCompressionMeta = {
      mode,
      originalBytes: originalBytes.byteLength,
      outputBytes: result.bytes.byteLength,
      pageCount: result.pageCount,
      imageCount: result.imageCount,
      optimizedImageCount: result.optimizedImageCount,
      imageOptimizationSkipped: result.imageOptimizationSkipped,
      imageOptimizationReason: result.imageOptimizationReason,
      attempts: result.attempts,
      appliedQuality: result.appliedQuality,
      appliedMaxDimension: result.appliedMaxDimension,
    };
    const outBuffer = result.bytes.buffer.slice(
      result.bytes.byteOffset,
      result.bytes.byteOffset + result.bytes.byteLength,
    ) as ArrayBuffer;
    post({ type: 'result', id, bytes: outBuffer, meta }, [outBuffer]);
  } catch (error) {
    const info = classifyError(error);
    post({ type: 'error', id, message: info.message, code: info.code });
  }
}

interface RasterPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
}

let rasterPages: Array<RasterPage | undefined> = [];
let rasterPageCount = 0;

async function buildRaster(id: string) {
  try {
    if (rasterPageCount === 0 || rasterPages.length !== rasterPageCount || rasterPages.some((page) => !page)) {
      throw new Error('Output verification failed: not every page was rendered.');
    }
    const pdf = await PDFDocument.create();
    for (let index = 0; index < rasterPages.length; index += 1) {
      if (cancelled) throw new DOMException('Compression cancelled.', 'AbortError');
      const page = rasterPages[index] as RasterPage;
      const image = await pdf.embedJpg(page.jpeg);
      const outputPage = pdf.addPage([page.pageWidth, page.pageHeight]);
      outputPage.drawImage(image, { x: 0, y: 0, width: page.pageWidth, height: page.pageHeight });
      emitProgress(id, {
        stage: 'building',
        fraction: (index + 1) / rasterPages.length,
        detail: `Assembling page ${index + 1} of ${rasterPages.length}`,
        page: index + 1,
        totalPages: rasterPages.length,
      });
      // Release the transferred JPEG as soon as it is embedded.
      rasterPages[index] = undefined;
    }
    const bytes = await pdf.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
    const output = new Uint8Array(bytes);
    emitProgress(id, { stage: 'verifying', fraction: null, detail: 'Checking page count and structure' });
    const check = await PDFDocument.load(output, { ignoreEncryption: true, updateMetadata: false });
    if (check.getPageCount() !== rasterPageCount) throw new Error('Output verification failed: the page count changed.');
    const meta: PdfCompressionMeta = {
      mode: 'raster',
      originalBytes: 0,
      outputBytes: output.byteLength,
      pageCount: rasterPageCount,
      imageCount: rasterPageCount,
      optimizedImageCount: rasterPageCount,
      imageOptimizationSkipped: false,
      attempts: 1,
    };
    const outBuffer = output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength) as ArrayBuffer;
    post({ type: 'result', id, bytes: outBuffer, meta }, [outBuffer]);
    rasterPages = [];
    rasterPageCount = 0;
  } catch (error) {
    const info = classifyError(error);
    post({ type: 'error', id, message: info.message, code: info.code });
  }
}

workerScope.onmessage = (event: MessageEvent<PdfCompressorRequest>) => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;
  switch (message.type) {
    case 'analyze':
      cancelled = false;
      void analyze(message.id, message.bytes);
      break;
    case 'compress':
      cancelled = false;
      void compress(message.id, message.bytes, message.mode, message.targetBytes, message.quality, message.maxDimension, message.maxPasses);
      break;
    case 'raster-start':
      cancelled = false;
      rasterPageCount = Math.max(0, message.pageCount);
      rasterPages = new Array(rasterPageCount);
      break;
    case 'raster-add':
      rasterPages[message.index] = {
        jpeg: new Uint8Array(message.jpeg),
        width: message.width,
        height: message.height,
        pageWidth: message.pageWidth,
        pageHeight: message.pageHeight,
      };
      break;
    case 'raster-build':
      void buildRaster(message.id);
      break;
    case 'raster-cancel':
      cancelled = true;
      rasterPages = [];
      rasterPageCount = 0;
      break;
    default:
      break;
  }
};
