/**
 * PDF Web Worker entry point.
 *
 * Receives one job, forwards progress messages, and posts back the result
 * (with its output buffer transferred, not copied) or a structured error.
 * Cancellation is handled by the client terminating the worker.
 */
import { runPdfOp } from '../utils/pdf/ops';
import { PdfError } from '../utils/pdf/errors';
import type { PdfOp, WorkerInboundMessage, WorkerJobMessage, WorkerOutboundMessage } from '../utils/pdf/types';

// Typed locally so this file compiles under the app's DOM lib without
// pulling in the WebWorker lib (which conflicts with DOM globals).
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerInboundMessage>) => void) | null;
  postMessage: (message: WorkerOutboundMessage, transfer?: Transferable[]) => void;
};

function isJob(message: WorkerInboundMessage | undefined | null): message is WorkerJobMessage {
  return Boolean(message && typeof message === 'object' && 'op' in message);
}

scope.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const message = event.data;
  if (!isJob(message)) return;
  const { id, op, payload } = message;
  try {
    const result = await runPdfOp(op as PdfOp, payload as never, {
      onProgress: (progress) => scope.postMessage({ id, type: 'progress', progress }),
    });
    // Hand output buffers back without copying: a single `bytes` and/or the
    // buffers of a multi-file `outputs` list (splitter in separate-files mode).
    const transfers: Transferable[] = [];
    const payloadResult = result as { bytes?: unknown; outputs?: unknown } | null;
    if (payloadResult?.bytes instanceof ArrayBuffer) transfers.push(payloadResult.bytes);
    if (Array.isArray(payloadResult?.outputs)) {
      for (const output of payloadResult.outputs) {
        const bytes = (output as { bytes?: unknown } | null)?.bytes;
        if (bytes instanceof ArrayBuffer) transfers.push(bytes);
      }
    }
    scope.postMessage({ id, type: 'result', result }, transfers);
  } catch (error) {
    const code = error instanceof PdfError ? error.code : 'unknown';
    const text = error instanceof PdfError
      ? error.message
      : 'The PDF operation failed unexpectedly. Please try another file.';
    // Keep the underlying cause diagnosable in the console without showing it to users.
    if (!(error instanceof PdfError)) console.error('[pdfWorker] unexpected failure:', error);
    scope.postMessage({ id, type: 'error', code, message: text });
  }
};
