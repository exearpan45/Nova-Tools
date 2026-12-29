/**
 * Shared PDF error model.
 *
 * Every failure inside the PDF engine is normalised to a PdfError with a
 * stable code and a message that can be shown to the user as-is. That keeps
 * raw pdf-lib / pdf.js errors (which mention internal class names) out of the
 * tools' error boxes.
 */

export type PdfErrorCode =
  | 'not-pdf'
  | 'empty'
  | 'encrypted'
  | 'damaged'
  | 'password-owner'
  | 'too-large'
  | 'too-many-pages'
  | 'unsupported'
  | 'aborted'
  | 'verify-failed';

export class PdfError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = 'PdfError';
    this.code = code;
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof PdfError) return error.code === 'aborted';
  return Boolean(error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError');
}

export function abortError(message = 'The operation was cancelled.'): PdfError {
  return new PdfError('aborted', message);
}

/**
 * Single cancellation checkpoint used by every engine loop. Always throws a
 * PdfError('aborted'), never the raw DOMException from signal.throwIfAborted().
 */
export function throwIfCancelled(signal?: AbortSignal, message = 'The operation was cancelled.'): void {
  if (signal?.aborted) throw abortError(message);
}

/**
 * The PDF is encrypted. pdf-lib cannot remove a user password, and when only
 * an owner password is set it can be ignored for reading, but the saved file
 * would be written without the original protection — so both cases are
 * reported clearly rather than silently rewritten.
 */
export function encryptedError(): PdfError {
  return new PdfError(
    'encrypted',
    'This PDF is password-protected. Remove the password (or export an unlocked copy) and try again.',
  );
}

export function damagedError(detail?: string): PdfError {
  const suffix = detail ? ` (${detail})` : '';
  return new PdfError('damaged', `This file could not be read as a PDF. It may be damaged or incomplete${suffix}.`);
}

/** Turn any thrown value into a message that is safe to display. */
export function pdfErrorMessage(error: unknown, fallback = 'The PDF operation failed. Please try another file.'): string {
  if (error instanceof PdfError) return error.message;
  return fallback;
}
