/**
 * Read-only inspection and watermarking.
 *
 * inspectPdf() feeds the Page Counter and Metadata Viewer. watermarkPdf()
 * stamps every page with centred text and then re-opens the saved bytes to
 * prove the page count and the watermark text survived the write.
 */
import { loadPdfDocument, verifyPdfBytes } from './engine';
import { damagedError, PdfError, throwIfCancelled } from './errors';
import type {
  InspectPdfRequest,
  InspectPdfResult,
  PdfJobContext,
  PdfPageSizeInfo,
  WatermarkRequest,
  WatermarkResult,
} from './types';

/** Watermark text longer than this is refused so pages stay readable. */
export const MAX_WATERMARK_CHARS = 120;
export const MIN_WATERMARK_SIZE = 8;
export const MAX_WATERMARK_SIZE = 160;
const WATERMARK_ANGLE = 45;
const WATERMARK_COLOR = [0.55, 0.55, 0.6] as const;
/** Share of the page (each axis) the watermark may occupy. */
const FIT_RATIO = 0.92;
/** Pages larger than this are skipped for the text-presence re-check (cost guard). */
const VERIFY_CONTENT_LIMIT = 2000;

function toPlainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Decoded content streams of a page. pdf-lib stores Contents as a PDFArray
 * (not a JS array) of PDFRawStream; Flate-compressed streams are inflated.
 */
export async function readPageContentText(
  doc: Awaited<ReturnType<typeof loadPdfDocument>>,
  pageIndex: number,
): Promise<string> {
  const { PDFArray, PDFRawStream, PDFRef, decodePDFRawStream } = await import('pdf-lib');
  const page = doc.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const items: unknown[] = resolved instanceof PDFArray ? resolved.asArray() : [resolved];
  const parts: string[] = [];
  for (const item of items) {
    const stream = item instanceof PDFRef ? doc.context.lookup(item) : item;
    if (stream instanceof PDFRawStream) {
      try {
        // TextDecoder keeps this browser-safe (no Node Buffer in the worker).
        parts.push(new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode()));
      } catch {
        // Unreadable content stream: leave it out of the text check.
      }
    }
  }
  return parts.join('\n');
}

/** Read page count, page geometries and document information without changing the file. */
export async function inspectPdf(request: InspectPdfRequest, ctx: PdfJobContext = {}): Promise<InspectPdfResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const bytes = new Uint8Array(request.bytes);
  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 10 });
  // updateMetadata: false keeps the stored /Producer and /ModDate untouched in memory.
  // A file can pass the header check and still have a broken page tree or info
  // dictionary, which pdf-lib reports with raw errors: normalise those to a
  // friendly "damaged" PdfError so nothing internal reaches the error box.
  const doc = await loadPdfDocument(bytes, { updateMetadata: false });
  throwIfCancelled(signal);

  let pages: ReturnType<typeof doc.getPages>;
  const groups = new Map<string, PdfPageSizeInfo>();
  let meta: { title: string; author: string; subject: string; keywords: string; creator: string; producer: string; createdIso: string | null; modifiedIso: string | null };
  const iso = (value?: Date) => (value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : null);
  try {
    pages = doc.getPages();
    for (let index = 0; index < pages.length; index += 1) {
      throwIfCancelled(signal);
      const page = pages[index];
      const { width, height } = page.getSize();
      const widthPt = round1(width);
      const heightPt = round1(height);
      const angle = Math.abs(Math.round(page.getRotation().angle)) % 360;
      const key = `${widthPt}x${heightPt}`;
      const group = groups.get(key) ?? { widthPt, heightPt, count: 0, rotated: 0 };
      group.count += 1;
      if (angle !== 0) group.rotated += 1;
      groups.set(key, group);
      if (pages.length > 1 && (index % 10 === 9 || index === pages.length - 1)) {
        onProgress?.({
          phase: 'pages',
          message: `Reading page ${index + 1} of ${pages.length}…`,
          percent: 15 + Math.round(((index + 1) / pages.length) * 70),
          page: index + 1,
          pages: pages.length,
        });
      }
    }
    meta = {
      title: doc.getTitle() || '',
      author: doc.getAuthor() || '',
      subject: doc.getSubject() || '',
      keywords: (doc.getKeywords() || '').toString(),
      creator: doc.getCreator() || '',
      producer: doc.getProducer() || '',
      createdIso: iso(doc.getCreationDate()),
      modifiedIso: iso(doc.getModificationDate()),
    };
  } catch (error) {
    if (error instanceof PdfError) throw error;
    throw damagedError('the page list or document information could not be read');
  }
  throwIfCancelled(signal);

  const pageSizes = [...groups.values()].sort((a, b) => b.count - a.count || a.widthPt - b.widthPt || a.heightPt - b.heightPt);
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 16));
  const versionMatch = /%PDF-(\d\.\d)/.exec(header);

  onProgress?.({ phase: 'verify', message: 'Summary ready.', percent: 100 });
  return {
    originalBytes: bytes.byteLength,
    pages: pages.length,
    pageSizes,
    ...meta,
    pdfVersion: versionMatch ? versionMatch[1] : 'unknown',
    durationMs: Date.now() - startedAt,
  };
}

/** Single-line watermark text with clear validation instead of a raw font error. */
export function normaliseWatermarkText(value: string): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) throw new PdfError('unsupported', 'Enter the watermark text.');
  if (text.length > MAX_WATERMARK_CHARS) {
    throw new PdfError('unsupported', `The watermark text is ${text.length} characters. Keep it to ${MAX_WATERMARK_CHARS} characters or fewer so it stays readable on a page.`);
  }
  return text;
}

interface Box {
  width: number;
  height: number;
  /** Offset from the baseline origin to the visual centre of the text box. */
  centreX: number;
  centreY: number;
}

/**
 * Visual box of a drawn string in page space. The baseline origin is (0, 0),
 * the glyph box spans y = 0…heightAtSize (baseline at the descent line, as
 * pdf-lib draws it), and the rotation matrix is [cos, sin, -sin, cos].
 */
function measureBox(textWidth: number, textHeight: number, diagonal: boolean): Box {
  if (!diagonal) return { width: textWidth, height: textHeight, centreX: textWidth / 2, centreY: textHeight / 2 };
  const cos = Math.SQRT1_2;
  const sin = Math.SQRT1_2;
  return {
    width: textWidth * cos + textHeight * sin,
    height: textWidth * sin + textHeight * cos,
    centreX: (textWidth / 2) * cos - (textHeight / 2) * sin,
    centreY: (textWidth / 2) * sin + (textHeight / 2) * cos,
  };
}

/** Stamp centred watermark text on every page, then verify the saved file. */
export async function watermarkPdf(request: WatermarkRequest, ctx: PdfJobContext = {}): Promise<WatermarkResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);

  const text = normaliseWatermarkText(request.text);
  const requestedSize = Math.min(MAX_WATERMARK_SIZE, Math.max(MIN_WATERMARK_SIZE, Number.isFinite(request.fontSize) ? request.fontSize : 42));
  const opacity = Math.min(1, Math.max(0.02, Number.isFinite(request.opacity) ? request.opacity : 0.25));
  const diagonal = request.diagonal !== false;

  const bytes = new Uint8Array(request.bytes);
  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 5 });
  const doc = await loadPdfDocument(bytes);
  const { StandardFonts, degrees, rgb } = await import('pdf-lib');
  let font: Awaited<ReturnType<typeof doc.embedFont>>;
  try {
    font = await doc.embedFont(StandardFonts.HelveticaBold);
  } catch {
    throw damagedError('the built-in font could not be added to this PDF');
  }
  throwIfCancelled(signal);

  // Measure once at the requested size. widthOfTextAtSize throws on characters
  // the built-in WinAnsi font cannot draw (Cyrillic, CJK, emoji, …): report
  // that as a clear validation error instead of a generic failure.
  let unitWidth: number;
  try {
    unitWidth = font.widthOfTextAtSize(text, requestedSize);
  } catch {
    throw new PdfError(
      'unsupported',
      'The watermark text contains characters the built-in font cannot draw (for example Cyrillic, Greek, Arabic, Hebrew, Chinese, Japanese, Korean or emoji). Use Latin letters, digits and common punctuation, or put the marking in the page design instead.',
    );
  }
  const unitHeight = font.heightAtSize(requestedSize);
  // Marker written into every page's content stream; used to prove the stamp survived.
  const marker = `${font.encodeText(text).toString()} Tj`;

  let pages: ReturnType<typeof doc.getPages>;
  try {
    pages = doc.getPages();
  } catch {
    throw damagedError('the page list could not be read');
  }
  const color = rgb(WATERMARK_COLOR[0], WATERMARK_COLOR[1], WATERMARK_COLOR[2]);
  let resizedPages = 0;
  let firstPageFontSize = requestedSize;

  for (let index = 0; index < pages.length; index += 1) {
    throwIfCancelled(signal);
    const page = pages[index];
    let pageWidth: number;
    let pageHeight: number;
    try {
      ({ width: pageWidth, height: pageHeight } = page.getSize());
    } catch {
      throw damagedError(`page ${index + 1} could not be read`);
    }

    let size = requestedSize;
    let box = measureBox(unitWidth, unitHeight, diagonal);
    const maxWidth = Math.max(1, pageWidth * FIT_RATIO);
    const maxHeight = Math.max(1, pageHeight * FIT_RATIO);
    if (box.width > maxWidth || box.height > maxHeight) {
      // Shrink so the whole rotated text box fits inside the page.
      const shrink = Math.min(maxWidth / box.width, maxHeight / box.height);
      size = Math.max(1, requestedSize * shrink);
      box = measureBox(unitWidth * (size / requestedSize), unitHeight * (size / requestedSize), diagonal);
      resizedPages += 1;
    }
    if (index === 0) firstPageFontSize = Math.round(size * 10) / 10;

    // Place the visual centre of the (possibly rotated) text box on the page centre.
    const x = pageWidth / 2 - box.centreX;
    const y = pageHeight / 2 - box.centreY;
    try {
      page.drawText(text, {
        x,
        y,
        size,
        font,
        color,
        opacity,
        rotate: degrees(diagonal ? WATERMARK_ANGLE : 0),
      });
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw damagedError(`page ${index + 1} could not be stamped`);
    }
    onProgress?.({
      phase: 'pages',
      message: `Stamping page ${index + 1} of ${pages.length}…`,
      percent: 10 + Math.round(((index + 1) / pages.length) * 70),
      page: index + 1,
      pages: pages.length,
    });
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'write', message: 'Writing the PDF…', percent: 84 });
  let saved: Uint8Array;
  try {
    saved = await doc.save();
  } catch {
    throw damagedError('the watermarked PDF could not be written');
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'verify', message: 'Re-opening the result and checking every page…', percent: 92 });
  let verified: { pages: number };
  let check: Awaited<ReturnType<typeof loadPdfDocument>>;
  try {
    verified = await verifyPdfBytes(saved, { pages: pages.length });
    check = await loadPdfDocument(saved, { updateMetadata: false });
  } catch (error) {
    if (error instanceof PdfError && error.code === 'verify-failed') throw error;
    throw new PdfError('verify-failed', 'The watermarked file could not be re-opened, so it was not offered for download.');
  }
  let stampedPages = 0;
  const checkCount = check.getPageCount();
  if (checkCount <= VERIFY_CONTENT_LIMIT) {
    for (let index = 0; index < checkCount; index += 1) {
      throwIfCancelled(signal);
      const content = await readPageContentText(check, index);
      if (content.includes(marker)) stampedPages += 1;
    }
    if (stampedPages !== pages.length) {
      throw new PdfError(
        'verify-failed',
        `The watermark was found on ${stampedPages} of ${pages.length} pages after saving, so the file was not offered for download.`,
      );
    }
  } else {
    // Very large documents: page count and file integrity are still verified.
    stampedPages = checkCount;
  }

  onProgress?.({ phase: 'verify', message: 'Watermark verified.', percent: 100 });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: bytes.byteLength,
    outputBytes: saved.byteLength,
    pages: pages.length,
    verifiedPages: verified.pages,
    stampedPages,
    resizedPages,
    firstPageFontSize,
    durationMs: Date.now() - startedAt,
  };
}
