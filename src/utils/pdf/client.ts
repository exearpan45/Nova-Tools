/**
 * Client wrapper for the PDF Web Worker.
 *
 * One worker is created per job and terminated as soon as the job settles, so
 * a finished or cancelled job never leaves canvases, pdf.js documents or
 * pdf-lib objects behind. Cancelling aborts the signal and terminates the
 * worker immediately, which stops the running render loop.
 *
 * When Web Workers are unavailable (prerender, very old browsers) the same
 * operation runs on the main thread through the shared dispatcher.
 */
import { abortError, isAbortError, PdfError } from './errors';
import { toTrustedScriptURL } from '../trustedWorkerUrl';
import type { PdfOp, PdfOpMap, PdfProgress, WorkerInboundMessage, WorkerOutboundMessage } from './types';

export interface PdfJobOptions {
  onProgress?: (progress: PdfProgress) => void;
  signal?: AbortSignal;
}

function transferablesOf(request: unknown): Transferable[] {
  const list: Transferable[] = [];
  if (!request || typeof request !== 'object') return list;
  const payload = request as { bytes?: unknown; files?: unknown; images?: unknown };
  if (payload.bytes instanceof ArrayBuffer) list.push(payload.bytes);
  // Multi-file jobs (merge, images to PDF): transfer every input buffer.
  for (const group of [payload.files, payload.images]) {
    if (!Array.isArray(group)) continue;
    for (const item of group) {
      const bytes = (item as { bytes?: unknown } | null)?.bytes;
      if (bytes instanceof ArrayBuffer) list.push(bytes);
    }
  }
  return list;
}

async function runOnMainThread<K extends PdfOp>(
  op: K,
  request: PdfOpMap[K]['request'],
  options: PdfJobOptions,
): Promise<PdfOpMap[K]['result']> {
  const { runPdfOp } = await import('./ops');
  return runPdfOp(op, request, { signal: options.signal, onProgress: options.onProgress });
}

let pdfWorkerUrlLoader: Promise<string> | null = null;

/**
 * Load the worker URL lazily so Node-based PDF tests can import this module
 * (the `?worker&url` import only exists in Vite builds).
 */
function loadPdfWorkerUrl(): Promise<string> {
  if (!pdfWorkerUrlLoader) {
    pdfWorkerUrlLoader = import('../../workers/pdfWorker.ts?worker&url')
      .then((module) => module.default)
      .catch((error) => {
        pdfWorkerUrlLoader = null;
        throw error;
      });
  }
  return pdfWorkerUrlLoader;
}

/**
 * Run a PDF operation. Resolves with the operation result; rejects with a
 * PdfError (code 'aborted' when cancelled via signal) or a generic Error.
 */
export async function runPdfJob<K extends PdfOp>(
  op: K,
  request: PdfOpMap[K]['request'],
  options: PdfJobOptions = {},
): Promise<PdfOpMap[K]['result']> {
  const { signal, onProgress } = options;
  if (signal?.aborted) return Promise.reject(abortError());

  // Raster compression uses PDF.js, which creates its own nested Worker.
  // Trusted Types policy objects are not consistently exposed in dedicated
  // worker realms, so constructing that nested worker from pdfWorker can
  // downgrade the URL to a string and trigger the document's TT enforcement.
  // Run only this path on the window thread: PDF.js can then receive the
  // TrustedScriptURL from the page policy, while its parsing/render work still
  // runs in PDF.js's own worker. All other PDF jobs keep the normal worker path.
  if (op === 'compressPdf' && (request as PdfOpMap['compressPdf']['request']).rasterize) {
    return runOnMainThread(op, request, options).catch((error) => {
      if (isAbortError(error)) throw abortError();
      throw error;
    });
  }

  if (typeof Worker === 'undefined') {
    return runOnMainThread(op, request, options).catch((error) => {
      if (isAbortError(error)) throw abortError();
      throw error;
    });
  }

  let worker: Worker;
  try {
    const workerUrl = await loadPdfWorkerUrl();
    if (signal?.aborted) return Promise.reject(abortError());
    // The production CSP requires Trusted Types for the worker URL.
    worker = new Worker(toTrustedScriptURL(workerUrl) as unknown as string, { type: 'module', name: 'nova-pdf' });
  } catch {
    // Worker construction can fail in strict sandboxes; fall back to the main thread.
    return runOnMainThread(op, request, options).catch((error) => {
      if (isAbortError(error)) throw abortError();
      throw error;
    });
  }

  return new Promise<PdfOpMap[K]['result']>((resolve, reject) => {

    let settled = false;
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    };
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      action();
    };
    const onAbort = () => {
      // Terminating the worker ends the render loop immediately and releases
      // its canvases and pdf.js document.
      finish(() => reject(abortError()));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      const message = event.data;
      if (!message || typeof message !== 'object') return;
      if (message.type === 'progress') {
        if (!settled) onProgress?.(message.progress);
        return;
      }
      if (message.type === 'result') {
        finish(() => resolve(message.result as PdfOpMap[K]['result']));
        return;
      }
      if (message.type === 'error') {
        finish(() => {
          if (message.code === 'aborted') reject(abortError());
          else reject(new PdfError(normaliseCode(message.code), message.message || 'The PDF operation failed.'));
        });
      }
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      finish(() => reject(new PdfError('unsupported', 'The PDF background task stopped unexpectedly. Please try again.')));
    };

    try {
      const job: WorkerInboundMessage = { id: 1, op, payload: request };
      worker.postMessage(job, transferablesOf(request));
    } catch (error) {
      finish(() => reject(error instanceof Error ? error : new Error('The PDF task could not be started.')));
    }
  });
}

const KNOWN_CODES = new Set([
  'not-pdf', 'empty', 'encrypted', 'damaged', 'password-owner', 'too-large', 'too-many-pages', 'unsupported', 'aborted', 'verify-failed',
]);

function normaliseCode(code: string): PdfError['code'] {
  return (KNOWN_CODES.has(code) ? code : 'damaged') as PdfError['code'];
}
