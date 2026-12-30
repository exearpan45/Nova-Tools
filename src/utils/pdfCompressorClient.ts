import type { DeviceProfile } from './deviceCapability';
import { toTrustedScriptURL } from './trustedWorkerUrl';
import pdfCompressorWorkerUrl from '../workers/pdfCompressor.worker.ts?worker&url';
import {
  RASTER_MIN_QUALITY,
  RASTER_PRESETS,
  SMART_IMAGE_LEVELS,
  SMART_MAX_PASSES,
  adjustRasterDpi,
  computeRasterScale,
  pageJpegBudget,
  pickSmartLevelIndex,
  type PdfCompressionMode,
  type PdfStageProgress,
  type RasterPresetId,
} from './pdfCompression';
import type {
  PdfAnalysisSummary,
  PdfCompressionMeta,
  PdfCompressorRequest,
  PdfCompressorResponse,
} from './pdfCompressorProtocol';

const ABORT_MESSAGE = 'Compression cancelled.';

export function createAbortError(): DOMException {
  return new DOMException(ABORT_MESSAGE, 'AbortError');
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || /cancelled/i.test(error.message));
}

function asFriendlyError(error: unknown): Error {
  if (isAbortError(error)) return createAbortError();
  const raw = error instanceof Error ? error.message : String(error || '');
  if (/password|PasswordException|encrypted/i.test(raw)) {
    return new Error('This PDF is password-protected. Remove the password, save it again, and retry.');
  }
  if (/InvalidPDF|Invalid PDF|not a valid PDF|Failed to parse|header/i.test(raw)) {
    return new Error('This file is not a valid PDF, or it is damaged. NOVA could not read its structure.');
  }
  if (/out of memory|allocation failed|RangeError/i.test(raw)) {
    return new Error('This PDF needs more memory than the browser can give it. Close other tabs, try a smaller target, or use Lossless only.');
  }
  return error instanceof Error ? error : new Error(raw || 'Could not process this PDF.');
}

function spawnWorker(): Worker {
  // The production CSP requires Trusted Types: a plain worker URL string throws there.
  return new Worker(toTrustedScriptURL(pdfCompressorWorkerUrl) as unknown as string, { type: 'module', name: 'nova-pdf-compressor' });
}

let requestCounter = 0;

async function readFileWithProgress(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: PdfStageProgress) => void,
): Promise<Uint8Array> {
  const total = file.size;
  const stream = typeof file.stream === 'function' ? file.stream() : null;
  if (!stream) {
    onProgress({ stage: 'reading', fraction: null, detail: 'Reading file from disk' });
    const buffer = await file.arrayBuffer();
    onProgress({ stage: 'reading', fraction: 1, detail: `Read ${(buffer.byteLength / 1024).toFixed(0)} KB` });
    return new Uint8Array(buffer);
  }
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      if (signal.aborted) {
        await reader.cancel().catch(() => undefined);
        throw createAbortError();
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onProgress({
          stage: 'reading',
          fraction: total > 0 ? Math.min(1, received / total) : null,
          detail: `Reading file from disk · ${(received / 1024).toFixed(0)} KB`,
        });
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore release errors
    }
  }
  const combined = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress({ stage: 'reading', fraction: 1, detail: 'File read complete' });
  return combined;
}

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** Read page count and image statistics without loading libraries on the main thread. */
export async function analyzePdfFile(file: File, signal?: AbortSignal): Promise<PdfAnalysisSummary> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (signal?.aborted) throw createAbortError();
  const worker = spawnWorker();
  const id = `analyze-${++requestCounter}`;
  try {
    return await new Promise<PdfAnalysisSummary>((resolve, reject) => {
      const abort = () => {
        worker.terminate();
        reject(createAbortError());
      };
      const cleanup = () => {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        signal?.removeEventListener('abort', abort);
      };
      const onMessage = (event: MessageEvent<PdfCompressorResponse>) => {
        const data = event.data;
        if (!data || data.id !== id) return;
        if (data.type === 'analyzed') {
          cleanup();
          resolve(data.stats);
        } else if (data.type === 'error') {
          cleanup();
          reject(new Error(data.message));
        }
      };
      const onError = (event: ErrorEvent) => {
        cleanup();
        reject(new Error(event.message || 'The analysis worker stopped unexpectedly.'));
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      signal?.addEventListener('abort', abort, { once: true });
      const request: PdfCompressorRequest = { type: 'analyze', id, bytes: bufferOf(bytes) };
      worker.postMessage(request, [request.bytes]);
    });
  } catch (error) {
    throw asFriendlyError(error);
  } finally {
    worker.terminate();
  }
}

interface PdfJsModule {
  getDocument: (options: Record<string, unknown>) => {
    promise: Promise<PdfJsDocument>;
    destroy?: () => Promise<void>;
  };
  PDFWorker?: new (options: { port: Worker }) => unknown;
}

interface PdfJsDocument {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy: () => Promise<void>;
}

interface PdfJsRenderTask {
  promise: Promise<void>;
  cancel: () => void;
}

interface PdfJsPage {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: Record<string, unknown>) => PdfJsRenderTask;
  cleanup: () => void;
}

let pdfJsLoader: Promise<{ pdfjs: PdfJsModule; workerUrl: string }> | null = null;

/** PDF.js is loaded only when a PDF is actually rendered or verified. */
function loadPdfJs(): Promise<{ pdfjs: PdfJsModule; workerUrl: string }> {
  if (!pdfJsLoader) {
    pdfJsLoader = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
      .then(([pdfjs, workerAsset]) => {
        const typed = pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } };
        typed.GlobalWorkerOptions.workerSrc = workerAsset.default;
        return { pdfjs: pdfjs as unknown as PdfJsModule, workerUrl: workerAsset.default };
      })
      .catch((error) => {
        pdfJsLoader = null;
        throw error;
      });
  }
  return pdfJsLoader;
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type AnyContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function createCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      return new OffscreenCanvas(width, height);
    } catch {
      // fall through to a DOM canvas
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function releaseCanvas(canvas: AnyCanvas) {
  canvas.width = 0;
  canvas.height = 0;
}

async function encodeCanvasJpeg(canvas: AnyCanvas, quality: number): Promise<Uint8Array> {
  const safeQuality = Math.min(1, Math.max(0.05, quality));
  if (typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: safeQuality });
    return new Uint8Array(await blob.arrayBuffer());
  }
  const domCanvas = canvas as HTMLCanvasElement;
  const blob = await new Promise<Blob>((resolve, reject) => {
    domCanvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('The browser could not encode a PDF page image.'))),
      'image/jpeg',
      safeQuality,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

interface RenderSession {
  signal: AbortSignal;
  activeTask: PdfJsRenderTask | null;
  loadingTask: { promise: Promise<PdfJsDocument>; destroy?: () => Promise<void> } | null;
  pdfWorkers: Set<Worker>;
}

interface OpenedPdfDocument {
  doc: PdfJsDocument;
  worker: Worker | null;
}

function stopPdfWorker(session: RenderSession, worker: Worker | null) {
  if (!worker) return;
  session.pdfWorkers.delete(worker);
  try {
    worker.terminate();
  } catch {
    // ignore termination errors
  }
}

function stopAllPdfWorkers(session: RenderSession) {
  for (const worker of session.pdfWorkers) {
    try {
      worker.terminate();
    } catch {
      // ignore termination errors
    }
  }
  session.pdfWorkers.clear();
}

async function openPdfJsDocument(
  pdfjs: PdfJsModule,
  workerUrl: string,
  bytes: Uint8Array,
  session: RenderSession,
): Promise<OpenedPdfDocument> {
  let worker: Worker | null = null;
  const options: Record<string, unknown> = { data: bytes.slice(), isEvalSupported: false, useSystemFonts: true };
  // PDF.js creates its worker from a plain string, which the production Trusted
  // Types policy blocks. Create the worker here with a trusted URL and hand it over.
  if (typeof Worker !== 'undefined' && typeof pdfjs.PDFWorker === 'function') {
    try {
      worker = new Worker(toTrustedScriptURL(workerUrl) as unknown as string, { type: 'module', name: 'nova-pdfjs' });
      session.pdfWorkers.add(worker);
      options.worker = new pdfjs.PDFWorker({ port: worker });
    } catch {
      stopPdfWorker(session, worker);
      worker = null;
    }
  }
  const loadingTask = pdfjs.getDocument(options);
  session.loadingTask = loadingTask;
  try {
    const doc = await loadingTask.promise;
    if (session.signal.aborted) {
      await doc.destroy().catch(() => undefined);
      stopPdfWorker(session, worker);
      throw createAbortError();
    }
    return { doc, worker };
  } catch (error) {
    stopPdfWorker(session, worker);
    throw asFriendlyError(error);
  }
}

async function renderPageToCanvas(
  page: PdfJsPage,
  scale: number,
  session: RenderSession,
): Promise<AnyCanvas> {
  if (session.signal.aborted) throw createAbortError();
  const viewport = page.getViewport({ scale });
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d') as AnyContext | null;
  if (!context) {
    releaseCanvas(canvas);
    throw new Error('Your browser could not create a canvas for PDF compression.');
  }
  const task = page.render({
    canvasContext: context,
    viewport,
    background: '#ffffff',
    intent: 'display',
  });
  session.activeTask = task;
  try {
    await task.promise;
  } catch (error) {
    if (session.signal.aborted) {
      throw createAbortError();
    }
    releaseCanvas(canvas);
    throw asFriendlyError(error);
  } finally {
    if (session.activeTask === task) session.activeTask = null;
  }
  if (session.signal.aborted) {
    releaseCanvas(canvas);
    throw createAbortError();
  }
  return canvas;
}

/**
 * Reopen the generated PDF with PDF.js and render every page at a tiny size.
 * This checks the real page count and proves every page can be decoded and drawn.
 */
async function verifyPdfRenders(
  bytes: Uint8Array,
  expectedPages: number,
  session: RenderSession,
  onProgress: (progress: PdfStageProgress) => void,
): Promise<number> {
  const { pdfjs, workerUrl } = await loadPdfJs();
  const opened = await openPdfJsDocument(pdfjs, workerUrl, bytes, session);
  const { doc } = opened;
  try {
    if (doc.numPages !== expectedPages) {
      throw new Error(`Output verification failed: expected ${expectedPages} page${expectedPages === 1 ? '' : 's'} but found ${doc.numPages}.`);
    }
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      if (session.signal.aborted) throw createAbortError();
      const page = await doc.getPage(pageNumber);
      try {
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(1, 32 / Math.max(1, base.width), 48 / Math.max(1, base.height));
        const canvas = await renderPageToCanvas(page, scale, session);
        releaseCanvas(canvas);
      } finally {
        page.cleanup();
      }
      onProgress({
        stage: 'verifying',
        fraction: pageNumber / doc.numPages,
        detail: `Checking page ${pageNumber} of ${doc.numPages} renders correctly`,
        page: pageNumber,
        totalPages: doc.numPages,
      });
    }
    return doc.numPages;
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new Error(
      error instanceof Error && /verification failed/i.test(error.message)
        ? error.message
        : 'Output verification failed: a page in the generated PDF could not be rendered. The file was not released.',
    );
  } finally {
    await doc.destroy().catch(() => undefined);
    stopPdfWorker(session, opened.worker);
  }
}

interface WorkerCompressResult {
  bytes: Uint8Array;
  meta: PdfCompressionMeta;
}

async function compressWithWorker(
  bytes: Uint8Array,
  options: {
    mode: Exclude<PdfCompressionMode, 'raster'>;
    targetBytes: number;
    profile: DeviceProfile;
    session: RenderSession;
    onProgress: (progress: PdfStageProgress) => void;
  },
): Promise<WorkerCompressResult> {
  const { mode, targetBytes, profile, session, onProgress } = options;
  const worker = spawnWorker();
  const id = `compress-${++requestCounter}`;
  const level = mode === 'smart'
    ? SMART_IMAGE_LEVELS[Math.min(SMART_IMAGE_LEVELS.length - 1, pickSmartLevelIndex(bytes.byteLength, targetBytes))]
    : { quality: 0.8, maxDimension: 1600 };
  // Smart mode stops early when the target is reached, so it may use every level
  // on any device tier. Low-memory devices are still bounded by the level count.
  const maxPasses = mode === 'smart' ? SMART_MAX_PASSES : 1;

  return new Promise<WorkerCompressResult>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };
    const abort = () => {
      worker.terminate();
      finish(() => reject(createAbortError()));
    };
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      session.signal.removeEventListener('abort', abort);
    };
    const onMessage = (event: MessageEvent<PdfCompressorResponse>) => {
      const data = event.data;
      if (!data || data.id !== id) return;
      if (data.type === 'progress') {
        onProgress(data.progress);
        return;
      }
      if (data.type === 'result') {
        finish(() => resolve({ bytes: new Uint8Array(data.bytes), meta: data.meta }));
        return;
      }
      if (data.type === 'error') {
        finish(() => reject(data.code === 'cancelled' ? createAbortError() : new Error(data.message)));
      }
    };
    const onError = (event: ErrorEvent) => {
      finish(() => reject(new Error(event.message || 'The compression worker stopped unexpectedly.')));
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    session.signal.addEventListener('abort', abort, { once: true });
    if (session.signal.aborted) {
      abort();
      return;
    }
    const transfer = bufferOf(bytes);
    const request: PdfCompressorRequest = {
      type: 'compress',
      id,
      bytes: transfer,
      mode,
      targetBytes,
      quality: level.quality,
      maxDimension: level.maxDimension,
      maxPasses,
    };
    worker.postMessage(request, [transfer]);
  });
}

interface RasterWorkerHandle {
  worker: Worker;
  id: string;
  build: () => Promise<WorkerCompressResult>;
  addPage: (payload: Omit<Extract<PdfCompressorRequest, { type: 'raster-add' }>, 'type' | 'id'>) => void;
  start: (pageCount: number) => void;
}

function createRasterWorker(session: RenderSession, onProgress: (progress: PdfStageProgress) => void): RasterWorkerHandle {
  const worker = spawnWorker();
  const id = `raster-${++requestCounter}`;
  let pendingBuild: { resolve: (result: WorkerCompressResult) => void; reject: (error: Error) => void } | null = null;
  const abort = () => {
    worker.terminate();
    if (pendingBuild) {
      const pending = pendingBuild;
      pendingBuild = null;
      pending.reject(createAbortError());
    }
  };
  session.signal.addEventListener('abort', abort, { once: true });
  worker.addEventListener('error', (event) => {
    if (pendingBuild) {
      const pending = pendingBuild;
      pendingBuild = null;
      pending.reject(new Error(event.message || 'The PDF assembly worker stopped unexpectedly.'));
    }
  });
  worker.addEventListener('message', (event: MessageEvent<PdfCompressorResponse>) => {
    const data = event.data;
    if (!data || data.id !== id) return;
    if (data.type === 'progress') {
      onProgress(data.progress);
    } else if (data.type === 'result' && pendingBuild) {
      const pending = pendingBuild;
      pendingBuild = null;
      pending.resolve({ bytes: new Uint8Array(data.bytes), meta: data.meta });
    } else if (data.type === 'error' && pendingBuild) {
      const pending = pendingBuild;
      pendingBuild = null;
      pending.reject(data.code === 'cancelled' ? createAbortError() : new Error(data.message));
    }
  });
  return {
    worker,
    id,
    start(pageCount: number) {
      const request: PdfCompressorRequest = { type: 'raster-start', id, pageCount };
      worker.postMessage(request);
    },
    addPage(payload) {
      const request: PdfCompressorRequest = { type: 'raster-add', id, ...payload };
      worker.postMessage(request, [payload.jpeg]);
    },
    build() {
      return new Promise<WorkerCompressResult>((resolve, reject) => {
        if (session.signal.aborted) {
          reject(createAbortError());
          return;
        }
        pendingBuild = { resolve, reject };
        const request: PdfCompressorRequest = { type: 'raster-build', id };
        worker.postMessage(request);
      });
    },
  };
}

interface EncodedPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
  dpi: number;
}

async function encoderForPage(
  page: PdfJsPage,
  dpi: number,
  initialQuality: number,
  budgetBytes: number,
  profile: DeviceProfile,
  session: RenderSession,
): Promise<EncodedPage> {
  const base = page.getViewport({ scale: 1 });
  const scaled = computeRasterScale(base.width, base.height, dpi, profile.rasterDpiCap, profile.maxRasterMegapixels);
  const canvas = await renderPageToCanvas(page, scaled.scale, session);
  try {
    let best = await encodeCanvasJpeg(canvas, initialQuality);
    if (best.byteLength > budgetBytes) {
      let low = RASTER_MIN_QUALITY;
      let high = initialQuality;
      let bestFit: Uint8Array | null = null;
      // Two adaptive probes narrow the quality range before a final minimum-quality try.
      for (let step = 0; step < 2; step += 1) {
        const mid = (low + high) / 2;
        const candidate = await encodeCanvasJpeg(canvas, mid);
        if (candidate.byteLength <= budgetBytes) {
          low = mid;
          bestFit = candidate;
        } else {
          high = mid;
        }
      }
      if (bestFit) {
        best = bestFit;
      } else {
        best = await encodeCanvasJpeg(canvas, RASTER_MIN_QUALITY);
      }
    }
    return {
      jpeg: best,
      width: scaled.width,
      height: scaled.height,
      pageWidth: base.width,
      pageHeight: base.height,
      dpi: scaled.dpi,
    };
  } finally {
    releaseCanvas(canvas);
  }
}

async function runRasterCompression(
  bytes: Uint8Array,
  options: {
    targetBytes: number;
    presetId: RasterPresetId;
    profile: DeviceProfile;
    session: RenderSession;
    onProgress: (progress: PdfStageProgress) => void;
  },
): Promise<{ result: WorkerCompressResult; appliedRasterDpi: number }> {
  const { targetBytes, presetId, profile, session, onProgress } = options;
  const preset = RASTER_PRESETS[presetId] || RASTER_PRESETS.balanced;
  const { pdfjs, workerUrl } = await loadPdfJs();
  onProgress({ stage: 'analyzing', fraction: null, detail: 'Reading page sizes for raster mode' });

  const openedSource = await openPdfJsDocument(pdfjs, workerUrl, bytes, session);
  const sourceDoc = openedSource.doc;
  try {
    const pageCount = sourceDoc.numPages;
    if (pageCount === 0) throw new Error('This PDF has no pages.');
    if (pageCount > profile.maxRasterPages) {
      throw new Error(
        `Rasterize pages is limited to ${profile.maxRasterPages} pages on this device to prevent memory problems. This PDF has ${pageCount} pages. Use Smart image optimization or Lossless only, or run it on a device with more memory.`,
      );
    }
    onProgress({
      stage: 'analyzing',
      fraction: 1,
      detail: `${pageCount} page${pageCount === 1 ? '' : 's'} · raster limit ${profile.maxRasterPages} on this device`,
    });

    let dpi = Math.min(preset.dpi, profile.rasterDpiCap);
    const maxPasses = profile.tier === 'low' ? 1 : 2;
    const budget = pageJpegBudget(targetBytes, pageCount);
    let best: { bytes: Uint8Array; meta: PdfCompressionMeta; dpi: number } | null = null;

    for (let pass = 0; pass < maxPasses; pass += 1) {
      if (session.signal.aborted) throw createAbortError();
      const attempt = pass + 1;
      const rasterWorker = createRasterWorker(session, onProgress);
      rasterWorker.start(pageCount);
      const pages: EncodedPage[] = [];

      try {
        // Probe page 1 first. If its encoded size predicts a large overshoot, lower DPI before rendering the rest.
        const pageOne = await sourceDoc.getPage(1);
        let probe: EncodedPage;
        try {
          probe = await encoderForPage(pageOne, dpi, preset.quality, budget, profile, session);
        } finally {
          pageOne.cleanup();
        }
        if (pageCount > 1) {
          const predicted = probe.jpeg.byteLength * pageCount * 1.06 + Math.max(1536, pageCount * 220);
          if (predicted > targetBytes * 1.06) {
            const adjusted = adjustRasterDpi(dpi, predicted, targetBytes);
            if (adjusted < dpi - 3) {
              dpi = adjusted;
              const retryPage = await sourceDoc.getPage(1);
              try {
                probe = await encoderForPage(retryPage, dpi, preset.quality, budget, profile, session);
              } finally {
                retryPage.cleanup();
              }
            }
          }
        }
        pages.push(probe);
        const reportPage = (done: number) => {
          const withinPass = done / pageCount;
          onProgress({
            stage: 'compressing-pages',
            fraction: Math.min(1, (pass + withinPass) / maxPasses),
            detail: `Pass ${attempt} of ${maxPasses} · page ${done} of ${pageCount} · ${dpi} DPI`,
            page: done,
            totalPages: pageCount,
            attempt,
            totalAttempts: maxPasses,
          });
        };
        reportPage(1);

        for (let pageNumber = 2; pageNumber <= pageCount; pageNumber += 1) {
          if (session.signal.aborted) throw createAbortError();
          const page = await sourceDoc.getPage(pageNumber);
          try {
            pages.push(await encoderForPage(page, dpi, preset.quality, budget, profile, session));
          } finally {
            page.cleanup();
          }
          reportPage(pageNumber);
        }

        // Transfer each page JPEG into the worker, then assemble and verify there.
        pages.forEach((page, index) => {
          const transfer = bufferOf(page.jpeg);
          page.jpeg = new Uint8Array(0);
          rasterWorker.addPage({
            index,
            jpeg: transfer,
            width: page.width,
            height: page.height,
            pageWidth: page.pageWidth,
            pageHeight: page.pageHeight,
          });
        });
        pages.length = 0;
        const built = await rasterWorker.build();
        const result = {
          bytes: built.bytes,
          meta: { ...built.meta, attempts: attempt, appliedQuality: preset.quality, appliedMaxDimension: dpi },
        };
        if (!best || result.bytes.byteLength < best.bytes.byteLength) {
          best = { ...result, dpi };
        }
        if (result.bytes.byteLength <= targetBytes) break;
        if (pass + 1 >= maxPasses) break;
        const nextDpi = Math.max(36, Math.floor(dpi * Math.max(0.4, Math.min(0.92, Math.sqrt(targetBytes / result.bytes.byteLength) * 0.95))));
        if (nextDpi >= dpi - 3) break;
        dpi = nextDpi;
      } finally {
        rasterWorker.worker.terminate();
      }
    }

    if (!best) throw new Error('Could not build a compressed PDF.');
    return { result: { bytes: best.bytes, meta: best.meta }, appliedRasterDpi: best.dpi };
  } finally {
    await sourceDoc.destroy().catch(() => undefined);
    stopPdfWorker(session, openedSource.worker);
  }
}

export interface CompressPdfOptions {
  mode: PdfCompressionMode;
  targetBytes: number;
  rasterPreset: RasterPresetId;
  profile: DeviceProfile;
  onProgress: (progress: PdfStageProgress) => void;
  signal: AbortSignal;
}

export interface CompressPdfResult {
  bytes: Uint8Array;
  meta: PdfCompressionMeta;
  originalBytes: number;
  verificationPages: number;
  appliedRasterDpi?: number;
}

/**
 * Run the full compression pipeline for one PDF:
 * read with real byte progress, compress in a Web Worker (or render raster pages),
 * verify structure in the worker, then verify every output page renders with PDF.js.
 */
export async function compressPdfFile(file: File, options: CompressPdfOptions): Promise<CompressPdfResult> {
  const { mode, targetBytes, rasterPreset, profile, onProgress, signal } = options;
  if (signal.aborted) throw createAbortError();
  const session: RenderSession = { signal, activeTask: null, loadingTask: null, pdfWorkers: new Set() };

  const abort = () => {
    try {
      session.activeTask?.cancel();
    } catch {
      // ignore cancel failures
    }
    session.loadingTask?.destroy?.().catch(() => undefined);
    stopAllPdfWorkers(session);
  };
  signal.addEventListener('abort', abort, { once: true });

  try {
    if (mode === 'raster') {
      await loadPdfJs();
    }
    const sourceBytes = await readFileWithProgress(file, signal, onProgress);
    if (signal.aborted) throw createAbortError();

    let outputBytes: Uint8Array;
    let meta: PdfCompressionMeta;
    let appliedRasterDpi: number | undefined;

    if (mode === 'raster') {
      const raster = await runRasterCompression(sourceBytes, {
        targetBytes,
        presetId: rasterPreset,
        profile,
        session,
        onProgress,
      });
      outputBytes = raster.result.bytes;
      meta = { ...raster.result.meta, originalBytes: sourceBytes.byteLength };
      appliedRasterDpi = raster.appliedRasterDpi;
    } else {
      const compressed = await compressWithWorker(sourceBytes, {
        mode,
        targetBytes,
        profile,
        session,
        onProgress,
      });
      outputBytes = compressed.bytes;
      meta = compressed.meta;
      if (signal.aborted) throw createAbortError();
    }

    onProgress({ stage: 'verifying', fraction: 0, detail: 'Opening the generated PDF for page-by-page checks' });
    const verificationPages = await verifyPdfRenders(outputBytes, meta.pageCount, session, onProgress);
    if (signal.aborted) throw createAbortError();
    onProgress({ stage: 'ready', fraction: 1, detail: 'Output verified and ready to download' });

    return {
      bytes: outputBytes,
      meta: { ...meta, originalBytes: file.size, outputBytes: outputBytes.byteLength },
      originalBytes: file.size,
      verificationPages,
      appliedRasterDpi,
    };
  } catch (error) {
    if (signal.aborted) throw createAbortError();
    throw asFriendlyError(error);
  } finally {
    signal.removeEventListener('abort', abort);
    try {
      session.activeTask?.cancel();
    } catch {
      // ignore
    }
    if (session.loadingTask?.destroy) {
      await session.loadingTask.destroy().catch(() => undefined);
    }
    stopAllPdfWorkers(session);
  }
}
