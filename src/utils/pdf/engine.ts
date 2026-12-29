/**
 * Shared PDF engine: validation, inspection and the compression operations.
 *
 * Everything here is environment-neutral: it runs in a Web Worker (the normal
 * path), on the main thread as a fallback (older browsers / prerender), and in
 * Node unit tests. pdf-lib and pdf.js are loaded lazily so importing this
 * module costs nothing until an operation actually runs.
 */
import { abortError, damagedError, encryptedError, isAbortError, PdfError, throwIfCancelled } from './errors';
import type { CompressAttempt, CompressResult, PdfInspection, PdfJobContext } from './types';
import { compressPdfRaster } from './raster';

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Size limits that keep browser memory in check. Shown to users in errors and tool copy. */
export const MAX_INPUT_BYTES = 150 * 1024 * 1024;
export const MAX_TOTAL_INPUT_BYTES = 250 * 1024 * 1024;
export const MAX_MERGE_FILES = 50;
export const MAX_IMAGES = 100;
export const MAX_IMAGE_BYTES = 60 * 1024 * 1024;

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) === 0 ? 0 : 1)} MB`;
}

/** Reject inputs above the documented size limit with a clear message. */
export function assertInputSize(size: number, limit = MAX_INPUT_BYTES): void {
  if (size > limit) {
    throw new PdfError(
      'too-large',
      `This file is ${megabytes(size)}. To keep browser memory stable, NOVA accepts files up to ${megabytes(limit)} here.`,
    );
  }
}

/** PDF readers accept the header anywhere in the first 1024 bytes. */
export function hasPdfHeader(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < PDF_MAGIC.length) return false;
  const last = Math.min(bytes.length, 1024) - PDF_MAGIC.length;
  for (let start = 0; start <= last; start += 1) {
    let match = true;
    for (let offset = 0; offset < PDF_MAGIC.length; offset += 1) {
      if (bytes[start + offset] !== PDF_MAGIC[offset]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

export function assertPdfHeader(bytes: Uint8Array): void {
  if (!bytes || bytes.length === 0) throw new PdfError('empty', 'The file is empty.');
  if (!hasPdfHeader(bytes)) throw new PdfError('not-pdf', 'This file is not a PDF (it has no %PDF- header).');
  assertInputSize(bytes.length);
}

function isEncryptedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: string; message?: string };
  if (candidate.name === 'EncryptedPDFError') return true;
  // pdf-lib's EncryptedPDFError never sets `name` (it stays "Error"); only its
  // message ("Input document to `PDFDocument.load` is encrypted…") is distinctive.
  return typeof candidate.message === 'string' && candidate.message.includes('is encrypted');
}

/**
 * Load a PDF with friendly errors. Encrypted files are rejected: pdf-lib
 * cannot remove a password, and rewriting an owner-protected file would strip
 * its protection without telling the user.
 */
export async function loadPdfDocument(bytes: Uint8Array, options: { updateMetadata?: boolean } = {}) {
  assertPdfHeader(bytes);
  const { PDFDocument } = await import('pdf-lib');
  try {
    // pdf-lib rewrites /Producer and /ModDate while loading unless updateMetadata
    // is false. Read-only tools (Page Counter, Metadata Viewer) pass false so
    // they report the values stored in the file, not "pdf-lib" and "now".
    return await PDFDocument.load(bytes, { updateMetadata: options.updateMetadata ?? true });
  } catch (error) {
    if (isEncryptedError(error)) throw encryptedError();
    throw damagedError();
  }
}

export async function inspectPdfDocument(doc: Awaited<ReturnType<typeof loadPdfDocument>>): Promise<PdfInspection> {
  const pages = doc.getPages();
  let maxPageWidthPt = 0;
  let maxPageHeightPt = 0;
  for (const page of pages) {
    const { width, height } = page.getSize();
    if (width > maxPageWidthPt) maxPageWidthPt = width;
    if (height > maxPageHeightPt) maxPageHeightPt = height;
  }
  return {
    pages: pages.length,
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: (doc.getKeywords() || '').toString(),
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    maxPageWidthPt,
    maxPageHeightPt,
  };
}

/** Read facts about PDF bytes. With allowEncrypted, owner-locked files can be inspected. */
export async function inspectPdfBytes(bytes: Uint8Array, options: { allowEncrypted?: boolean } = {}): Promise<PdfInspection> {
  assertPdfHeader(bytes);
  const { PDFDocument } = await import('pdf-lib');
  let doc;
  try {
    doc = await PDFDocument.load(bytes);
  } catch (error) {
    if (isEncryptedError(error)) {
      if (!options.allowEncrypted) throw encryptedError();
      doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    } else {
      throw damagedError();
    }
  }
  return inspectPdfDocument(doc);
}

/**
 * Re-open produced bytes and prove they are a readable PDF with the expected
 * page count. Throws a verify-failed PdfError when the output is broken.
 */
export async function verifyPdfBytes(bytes: Uint8Array, expected: { pages?: number } = {}): Promise<{ pages: number; bytes: number }> {
  assertPdfHeader(bytes);
  const { PDFDocument } = await import('pdf-lib');
  let doc;
  try {
    doc = await PDFDocument.load(bytes);
  } catch (error) {
    if (isEncryptedError(error)) throw encryptedError();
    throw new PdfError('verify-failed', 'The generated PDF could not be re-opened, so it was not offered for download.');
  }
  const pages = doc.getPageCount();
  if (expected.pages !== undefined && pages !== expected.pages) {
    throw new PdfError('verify-failed', `The generated PDF has ${pages} page(s) but ${expected.pages} were expected. Nothing was saved.`);
  }
  return { pages, bytes: bytes.byteLength };
}

function toPlainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

export interface CompressOptions {
  targetBytes: number;
  rasterize: boolean;
  maxRasterPages?: number;
}

/**
 * Compress a PDF toward a target size.
 *
 * - Lossless mode (default): re-pack the document with object streams. Text
 *   and vectors are untouched. If that does not make the file smaller, the
 *   original bytes are returned and keptOriginal is set — never a bigger file.
 * - Raster mode (explicit opt-in): render pages to JPEG inside the browser
 *   and search the quality ladder for the best quality that meets the target.
 *   Text is no longer selectable, which the caller must disclose in the UI.
 *
 * The returned bytes are always re-opened and checked before returning.
 */
export async function compressPdf(
  original: Uint8Array,
  options: CompressOptions,
  ctx: PdfJobContext = {},
): Promise<CompressResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);

  onProgress?.({ phase: 'analyze', message: 'Reading PDF…', percent: 2 });
  const doc = await loadPdfDocument(original);
  const inspection = await inspectPdfDocument(doc);
  const pages = inspection.pages;
  if (pages < 1) throw new PdfError('damaged', 'This PDF has no pages.');
  throwIfCancelled(signal);

  const base = {
    originalBytes: original.byteLength,
    pages,
    targetBytes: options.targetBytes,
  };

  if (!options.rasterize) {
    onProgress?.({ phase: 'lossless', message: 'Re-packing the PDF without changing its content…', percent: 35 });
    let saved: Uint8Array;
    try {
      saved = await doc.save({ useObjectStreams: true });
    } catch {
      throw damagedError();
    }
    throwIfCancelled(signal);
    onProgress?.({ phase: 'verify', message: 'Checking the result opens as a valid PDF…', percent: 80 });
    const keptOriginal = saved.byteLength >= original.byteLength;
    const bytes = keptOriginal ? original : saved;
    const verified = await verifyPdfBytes(bytes, { pages });
    return {
      ...base,
      bytes: toPlainBuffer(bytes),
      outputBytes: bytes.byteLength,
      mode: 'lossless',
      keptOriginal,
      targetReached: bytes.byteLength <= options.targetBytes,
      attempts: [],
      verifiedPages: verified.pages,
      durationMs: Date.now() - startedAt,
    };
  }

  const maxRasterPages = options.maxRasterPages ?? 80;
  const raster = await compressPdfRaster(original, { targetBytes: options.targetBytes, maxPages: maxRasterPages }, ctx);
  throwIfCancelled(signal);

  onProgress?.({ phase: 'verify', message: 'Checking the result opens as a valid PDF…', percent: 96 });
  const keptOriginal = raster.bytes.byteLength >= original.byteLength;
  const bytes = keptOriginal ? original : raster.bytes;
  const verified = await verifyPdfBytes(bytes, { pages });
  return {
    ...base,
    bytes: toPlainBuffer(bytes),
    outputBytes: bytes.byteLength,
    mode: 'raster',
    keptOriginal,
    targetReached: bytes.byteLength <= options.targetBytes,
    attempts: raster.attempts,
    verifiedPages: verified.pages,
    durationMs: Date.now() - startedAt,
  };
}

export { isAbortError, abortError, PdfError };
export type { CompressAttempt };
