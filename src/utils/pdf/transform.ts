/**
 * Core document operations shared by the PDF Merger, Splitter, Extractor,
 * Rotator, Deleter and JPG-to-PDF tools.
 *
 * Everything here is environment-neutral: it runs in the PDF Web Worker, on
 * the main thread as a fallback, and in Node tests. pdf-lib is loaded lazily.
 */
import { PdfError, throwIfCancelled } from './errors';
import { assertInputSize, MAX_IMAGE_BYTES, MAX_IMAGES, MAX_MERGE_FILES, MAX_TOTAL_INPUT_BYTES, loadPdfDocument, verifyPdfBytes } from './engine';
import type {
  ImageInput,
  ImagesToPdfRequest,
  ImagesToPdfResult,
  MergeResult,
  OrganizePageSpec,
  OrganizePagesResult,
  PageEditMode,
  PageEditResult,
  PdfFileInput,
  PdfJobContext,
  SplitOutput,
  SplitResult,
} from './types';

function toPlainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Short, user-safe name for a file inside an error message. */
function label(name: string, fallback: string): string {
  const trimmed = (name || '').trim();
  return trimmed ? `"${trimmed.slice(0, 80)}"` : fallback;
}

function normaliseAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/* --------------------------------- Merge --------------------------------- */

export async function mergePdfs(files: PdfFileInput[], ctx: PdfJobContext = {}): Promise<MergeResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  if (!Array.isArray(files) || files.length < 2) {
    throw new PdfError('unsupported', 'Select at least two PDF files to merge.');
  }
  if (files.length > MAX_MERGE_FILES) {
    throw new PdfError('too-many-pages', `This tool merges up to ${MAX_MERGE_FILES} PDF files at a time. Merge them in batches instead.`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes.byteLength, 0);
  assertInputSize(totalBytes, MAX_TOTAL_INPUT_BYTES);

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF files…', percent: 4 });
  const { PDFDocument } = await import('pdf-lib');
  const merged = await PDFDocument.create();
  let pages = 0;
  let processedBytes = 0;

  for (let index = 0; index < files.length; index += 1) {
    throwIfCancelled(signal);
    const file = files[index];
    const name = label(file.name, `file ${index + 1}`);
    let doc;
    try {
      doc = await loadPdfDocument(new Uint8Array(file.bytes));
    } catch (error) {
      if (error instanceof PdfError) {
        if (error.code === 'encrypted') throw new PdfError('encrypted', `${name} is password-protected. Remove its password (or export an unlocked copy) and try again.`);
        throw new PdfError(error.code, `${name}: ${error.message}`);
      }
      throw error;
    }
    // A file can load but still have a broken page tree (pdf-lib then throws a
    // raw TypeError). Normalise those failures to a user-safe damaged error.
    try {
      const count = doc.getPageCount();
      if (count < 1) throw new PdfError('damaged', `${name} has no pages, so it cannot be merged.`);

      onProgress?.({
        phase: 'merge',
        message: `Adding file ${index + 1} of ${files.length} (${name}, pages ${pages + 1}–${pages + count})…`,
        percent: 6 + Math.round((processedBytes / totalBytes) * 74),
        page: index + 1,
        pages: files.length,
      });
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      copied.forEach((page) => merged.addPage(page));
      pages += copied.length;
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw new PdfError('damaged', `${name} is damaged or incomplete, so its pages could not be read.`);
    }
    processedBytes += file.bytes.byteLength;
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'write', message: 'Writing the merged PDF…', percent: 82 });
  const saved = await merged.save({ useObjectStreams: true });
  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'Checking the merged PDF opens with every page…', percent: 93 });
  const verified = await verifyPdfBytes(saved, { pages });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: totalBytes,
    outputBytes: saved.byteLength,
    fileCount: files.length,
    pages,
    verifiedPages: verified.pages,
    durationMs: Date.now() - startedAt,
  };
}

/* ------------------------- Extract / delete / rotate ---------------------- */

function assertPageList(pages: number[], pageCount: number, mode: PageEditMode): number[] {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new PdfError('unsupported', mode === 'delete' ? 'Select at least one page to remove.' : 'Select at least one page.');
  }
  for (const index of pages) {
    if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
      throw new PdfError('unsupported', `Page ${Number(index) + 1} is outside the document (1-${pageCount}).`);
    }
  }
  if (new Set(pages).size !== pages.length) {
    throw new PdfError('unsupported', 'The same page was selected more than once.');
  }
  return pages;
}

export async function editPdfPages(
  original: Uint8Array,
  options: { mode: PageEditMode; pages: number[]; angle?: number },
  ctx: PdfJobContext = {},
): Promise<PageEditResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  const { mode } = options;
  throwIfCancelled(signal);

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 4 });
  const doc = await loadPdfDocument(original);
  const pageCount = doc.getPageCount();
  if (pageCount < 1) throw new PdfError('damaged', 'This PDF has no pages.');
  const { PDFDocument, RotationTypes } = await import('pdf-lib');
  throwIfCancelled(signal);

  let outBytes: Uint8Array;
  let expectedPages: number;
  let touchedPages: number[];

  if (mode === 'extract') {
    const selected = assertPageList(options.pages, pageCount, mode);
    onProgress?.({ phase: 'pages', message: `Copying ${selected.length} selected page${selected.length === 1 ? '' : 's'}…`, percent: 30 });
    const output = await PDFDocument.create();
    const copied = await output.copyPages(doc, selected);
    copied.forEach((page) => output.addPage(page));
    throwIfCancelled(signal);
    onProgress?.({ phase: 'write', message: 'Writing the new PDF…', percent: 74 });
    outBytes = await output.save({ useObjectStreams: true });
    expectedPages = selected.length;
    touchedPages = [...selected].sort((a, b) => a - b);
  } else if (mode === 'delete') {
    const toDelete = assertPageList(options.pages, pageCount, mode);
    if (toDelete.length >= pageCount) {
      throw new PdfError(
        'unsupported',
        `You selected all ${pageCount} page${pageCount === 1 ? '' : 's'}. Keep at least one page, or use the splitter to pull out the pages you want.`,
      );
    }
    onProgress?.({ phase: 'pages', message: `Removing ${toDelete.length} page${toDelete.length === 1 ? '' : 's'}…`, percent: 30 });
    // Remove from the highest page number down so earlier indexes stay valid.
    [...toDelete].sort((a, b) => b - a).forEach((index) => doc.removePage(index));
    throwIfCancelled(signal);
    onProgress?.({ phase: 'write', message: 'Writing the new PDF…', percent: 74 });
    outBytes = await doc.save({ useObjectStreams: true });
    expectedPages = pageCount - toDelete.length;
    touchedPages = [...toDelete].sort((a, b) => a - b);
  } else {
    const selected = assertPageList(options.pages, pageCount, mode);
    const angle = options.angle;
    if (angle !== 90 && angle !== 180 && angle !== 270) {
      throw new PdfError('unsupported', 'Choose a rotation of 90°, 180° or 270°.');
    }
    onProgress?.({ phase: 'pages', message: `Rotating ${selected.length} page${selected.length === 1 ? '' : 's'} by ${angle}°…`, percent: 30 });
    const allPages = doc.getPages();
    // Remember the expected rotation so the saved file can be checked against it.
    const expected = new Map<number, number>();
    for (const index of selected) {
      const page = allPages[index];
      const next = normaliseAngle(page.getRotation().angle + angle);
      page.setRotation({ type: RotationTypes.Degrees, angle: next });
      expected.set(index, next);
    }
    throwIfCancelled(signal);
    onProgress?.({ phase: 'write', message: 'Writing the new PDF…', percent: 74 });
    outBytes = await doc.save({ useObjectStreams: true });
    throwIfCancelled(signal);
    onProgress?.({ phase: 'verify', message: 'Checking the saved rotation and page count…', percent: 90 });
    const verifiedDoc = await PDFDocument.load(outBytes).catch(() => {
      throw new PdfError('verify-failed', 'The rotated PDF could not be re-opened, so it was not offered for download.');
    });
    const savedPages = verifiedDoc.getPages();
    if (savedPages.length !== pageCount) {
      throw new PdfError('verify-failed', 'The rotated PDF has a different page count than expected. Nothing was saved.');
    }
    for (const [index, want] of expected) {
      if (normaliseAngle(savedPages[index].getRotation().angle) !== want) {
        throw new PdfError('verify-failed', `Page ${index + 1} did not keep its rotation in the saved file. Nothing was saved.`);
      }
    }
    return {
      bytes: toPlainBuffer(outBytes),
      originalBytes: original.byteLength,
      outputBytes: outBytes.byteLength,
      mode,
      inputPages: pageCount,
      pages: pageCount,
      verifiedPages: savedPages.length,
      touchedPages: [...selected].sort((a, b) => a - b),
      durationMs: Date.now() - startedAt,
    };
  }

  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'Checking the new PDF opens with the expected pages…', percent: 90 });
  const verified = await verifyPdfBytes(outBytes, { pages: expectedPages });
  return {
    bytes: toPlainBuffer(outBytes),
    originalBytes: original.byteLength,
    outputBytes: outBytes.byteLength,
    mode,
    inputPages: pageCount,
    pages: expectedPages,
    verifiedPages: verified.pages,
    touchedPages,
    durationMs: Date.now() - startedAt,
  };
}

/* --------------------------------- Split ---------------------------------- */

/** Maximum number of separate files one split job may produce. */
export const MAX_SPLIT_OUTPUTS = 300;

export async function splitPdf(
  original: Uint8Array,
  groups: { name: string; pages: number[] }[],
  ctx: PdfJobContext = {},
): Promise<SplitResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  if (!Array.isArray(groups) || groups.length === 0) {
    throw new PdfError('unsupported', 'Select at least one page to split.');
  }
  if (groups.length > MAX_SPLIT_OUTPUTS) {
    throw new PdfError(
      'too-many-pages',
      `Splitting into ${groups.length} separate files is too much for one browser job (limit ${MAX_SPLIT_OUTPUTS}). Select fewer pages or export them as one PDF.`,
    );
  }

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 4 });
  const source = await loadPdfDocument(original);
  const pageCount = source.getPageCount();
  if (pageCount < 1) throw new PdfError('damaged', 'This PDF has no pages.');
  const { PDFDocument } = await import('pdf-lib');

  const outputs: SplitOutput[] = [];
  let verifiedPages = 0;
  let outputBytes = 0;
  let total = 0;
  groups.forEach((group) => { total += group.pages.length; });
  let done = 0;

  for (let index = 0; index < groups.length; index += 1) {
    throwIfCancelled(signal);
    const group = groups[index];
    const selected = assertPageList(group.pages, pageCount, 'extract');
    const target = await PDFDocument.create();
    const copied = await target.copyPages(source, selected);
    copied.forEach((page) => target.addPage(page));
    const saved = await target.save({ useObjectStreams: true });
    const verified = await verifyPdfBytes(saved, { pages: selected.length });
    const safeName = (group.name || `part-${index + 1}.pdf`).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);
    outputs.push({ name: safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`, bytes: toPlainBuffer(saved), pages: selected.length });
    verifiedPages += verified.pages;
    outputBytes += saved.byteLength;
    done += selected.length;
    onProgress?.({
      phase: 'write',
      message: groups.length === 1
        ? `Writing the new PDF with ${selected.length} page${selected.length === 1 ? '' : 's'}…`
        : `Writing file ${index + 1} of ${groups.length}…`,
      percent: 8 + Math.round((done / Math.max(1, total)) * 82),
      page: index + 1,
      pages: groups.length,
    });
  }
  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'All outputs re-opened and checked.', percent: 96 });
  return {
    outputs,
    originalBytes: original.byteLength,
    outputBytes,
    verifiedPages,
    durationMs: Date.now() - startedAt,
  };
}

/* ------------------------------ Images to PDF ----------------------------- */

export type ImageKind = 'jpeg' | 'png' | 'gif' | 'bmp' | 'webp' | 'avif' | 'unknown';

/** Identify the image format from its bytes rather than trusting the file name. */
export function sniffImageKind(bytes: Uint8Array): ImageKind {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return 'bmp';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    const compatible = b.length >= 16 ? String.fromCharCode(b[12], b[13], b[14], b[15]) : '';
    if (brand === 'avif' || brand === 'avis' || compatible === 'avif' || compatible === 'avis') return 'avif';
  }
  return 'unknown';
}

/**
 * EXIF orientation (1–8) of a JPEG. Returns 1 when there is no EXIF block or
 * the tag is missing/invalid. Orientations 2–8 mean the stored pixels are not
 * upright, so a raw embed would show the photo rotated.
 */
export function readJpegOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return 1;
    const marker = bytes[offset + 1];
    if (marker === 0xff) { offset += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
    if (marker === 0xda || marker === 0xd9) return 1; // start of scan / end of image: no EXIF before pixels
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2) return 1;
    if (marker === 0xe1 && length >= 16) {
      const start = offset + 4;
      const isExif = bytes[start] === 0x45 && bytes[start + 1] === 0x78 && bytes[start + 2] === 0x69 && bytes[start + 3] === 0x66
        && bytes[start + 4] === 0x00 && bytes[start + 5] === 0x00;
      if (isExif) {
        const tiff = start + 6;
        const little = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
        const big = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d;
        if (!little && !big) return 1;
        const u16 = (at: number) => (little ? bytes[at] | (bytes[at + 1] << 8) : (bytes[at] << 8) | bytes[at + 1]);
        const u32 = (at: number) => (little
          ? (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0
          : ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0);
        const ifd = tiff + u32(tiff + 4);
        if (ifd + 2 > bytes.length) return 1;
        const entries = u16(ifd);
        for (let entry = 0; entry < entries; entry += 1) {
          const at = ifd + 2 + entry * 12;
          if (at + 12 > bytes.length) return 1;
          if (u16(at) === 0x0112) {
            const value = u16(at + 8);
            return value >= 1 && value <= 8 ? value : 1;
          }
        }
        return 1;
      }
    }
    offset += 2 + length;
  }
  return 1;
}

const PAPER_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
} as const;

/** Largest page side PDF viewers reliably accept (200 inches in points). */
const MAX_PAGE_POINTS = 14_400;
/** Largest decoded bitmap drawn onto a canvas (memory safety). */
const MAX_DECODE_PIXELS = 16_000_000;
/** Total size of the images in one convert-to-PDF batch. */
const MAX_IMAGES_TOTAL_BYTES = 200 * 1024 * 1024;

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new PdfError('unsupported', 'This browser cannot decode non-JPG/PNG images here. Convert them to JPG or PNG first.');
}

async function canvasToBytes(canvas: AnyCanvas, type: string, quality: number): Promise<Uint8Array> {
  let blob: Blob | null = null;
  try {
    if ('convertToBlob' in canvas) {
      blob = await canvas.convertToBlob({ type, quality });
    } else {
      blob = await new Promise<Blob | null>((resolve) => (canvas as HTMLCanvasElement).toBlob(resolve, type, quality));
    }
  } catch {
    blob = null;
  }
  if (!blob) throw new PdfError('unsupported', `This browser could not re-encode an image as ${type === 'image/png' ? 'PNG' : 'JPEG'}. Convert the images to JPG or PNG first.`);
  return new Uint8Array(await blob.arrayBuffer());
}

async function decodeOriented(bytes: ArrayBuffer, name: string): Promise<{ bitmap: ImageBitmap; width: number; height: number; scaled: number }> {
  if (typeof createImageBitmap === 'undefined') {
    throw new PdfError('unsupported', `${label(name, 'An image')} is not a plain JPG or PNG, and this browser cannot decode it here. Convert it to JPG or PNG first.`);
  }
  let bitmap: ImageBitmap;
  try {
    // 'from-image' applies EXIF orientation, so rotated phone photos come out upright.
    bitmap = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' });
  } catch {
    throw new PdfError('damaged', `${label(name, 'An image')} could not be decoded. It may be damaged or not an image this browser can read.`);
  }
  const pixels = bitmap.width * bitmap.height;
  const scale = pixels > MAX_DECODE_PIXELS ? Math.sqrt(MAX_DECODE_PIXELS / pixels) : 1;
  return { bitmap, width: bitmap.width, height: bitmap.height, scaled: scale };
}

export async function imagesToPdf(request: ImagesToPdfRequest, ctx: PdfJobContext = {}): Promise<ImagesToPdfResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const images: ImageInput[] = request.images;
  if (!Array.isArray(images) || images.length === 0) {
    throw new PdfError('unsupported', 'Select at least one image.');
  }
  if (images.length > MAX_IMAGES) {
    throw new PdfError('too-many-pages', `This tool converts up to ${MAX_IMAGES} images at a time. Split your selection into smaller batches.`);
  }
  const totalBytes = images.reduce((sum, image) => sum + image.bytes.byteLength, 0);
  if (totalBytes > MAX_IMAGES_TOTAL_BYTES) {
    throw new PdfError('too-large', `The selected images total ${megabytes(totalBytes)}. To keep browser memory stable, convert up to ${megabytes(MAX_IMAGES_TOTAL_BYTES)} of images per batch.`);
  }
  const quality = Math.min(1, Math.max(0.3, Number.isFinite(request.quality) ? request.quality : 0.9));
  const marginPt = Number.isFinite(request.marginPt) ? Math.min(144, Math.max(0, request.marginPt)) : 0;

  onProgress?.({ phase: 'analyze', message: 'Preparing the PDF…', percent: 3 });
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  let reencoded = 0;

  for (let index = 0; index < images.length; index += 1) {
    throwIfCancelled(signal);
    const image = images[index];
    const name = label(image.name, `image ${index + 1}`);
    const bytes = new Uint8Array(image.bytes);
    if (bytes.length === 0) throw new PdfError('empty', `${name} is empty.`);
    assertInputSize(bytes.length, MAX_IMAGE_BYTES);
    const kind = sniffImageKind(bytes);
    onProgress?.({
      phase: 'image',
      message: `Adding image ${index + 1} of ${images.length} (${name})…`,
      percent: 5 + Math.round((index / images.length) * 80),
      page: index + 1,
      pages: images.length,
    });

    let embedded;
    let pxWidth: number;
    let pxHeight: number;

    const orientation = kind === 'jpeg' ? readJpegOrientation(bytes) : 1;
    if (kind === 'jpeg' && orientation === 1) {
      // Plain upright JPEG: embed the original compressed bytes, no re-encoding.
      try {
        embedded = await doc.embedJpg(bytes);
      } catch {
        throw new PdfError('damaged', `${name} could not be read as a JPEG. It may be damaged or incomplete.`);
      }
      pxWidth = embedded.width;
      pxHeight = embedded.height;
    } else if (kind === 'png') {
      try {
        embedded = await doc.embedPng(bytes);
      } catch {
        throw new PdfError('damaged', `${name} could not be read as a PNG (interlaced or unusual PNGs may fail). It may be damaged.`);
      }
      pxWidth = embedded.width;
      pxHeight = embedded.height;
    } else if (kind === 'unknown') {
      throw new PdfError('not-pdf', `${name} is not an image this tool recognises. Use JPG, PNG, WebP, GIF, BMP or AVIF.`);
    } else {
      // WebP / GIF / BMP / AVIF, or a JPEG stored sideways/upside-down (EXIF 2–8):
      // decode with the browser (which applies EXIF orientation), then re-encode.
      const decoded = await decodeOriented(image.bytes, image.name);
      try {
        const width = Math.max(1, Math.round(decoded.width * decoded.scaled));
        const height = Math.max(1, Math.round(decoded.height * decoded.scaled));
        const canvas = makeCanvas(width, height);
        const context = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
        if (!context) throw new PdfError('unsupported', 'This browser could not prepare a canvas to decode the image.');
        context.drawImage(decoded.bitmap as unknown as CanvasImageSource, 0, 0, width, height);
        // Photos (WebP/AVIF and rotated JPEG) become JPEG; flat graphics (GIF/BMP) stay lossless PNG.
        const asPng = kind === 'gif' || kind === 'bmp';
        const encoded = await canvasToBytes(canvas, asPng ? 'image/png' : 'image/jpeg', quality);
        canvas.width = 0;
        canvas.height = 0;
        embedded = asPng ? await doc.embedPng(encoded) : await doc.embedJpg(encoded);
        pxWidth = embedded.width;
        pxHeight = embedded.height;
        reencoded += 1;
      } finally {
        decoded.bitmap.close();
      }
    }

    // Lay the image out on the page.
    let pageWidth: number;
    let pageHeight: number;
    let drawWidth: number;
    let drawHeight: number;

    if (request.pageSize === 'a4' || request.pageSize === 'letter') {
      const [shortSide, longSide] = PAPER_SIZES[request.pageSize];
      const imageIsLandscape = pxWidth > pxHeight;
      const landscape = request.orientation === 'landscape' || (request.orientation === 'auto' && imageIsLandscape);
      pageWidth = landscape ? longSide : shortSide;
      pageHeight = landscape ? shortSide : longSide;
      const margin = Math.min(marginPt, Math.min(pageWidth, pageHeight) / 2 - 18);
      const boxWidth = pageWidth - margin * 2;
      const boxHeight = pageHeight - margin * 2;
      const scale = Math.min(boxWidth / pxWidth, boxHeight / pxHeight);
      drawWidth = pxWidth * scale;
      drawHeight = pxHeight * scale;
    } else {
      // Original size: keep the existing 1 px = 1 pt behaviour, with margins
      // added around the image, and shrink only if the page would pass the
      // viewer limit of 200 inches.
      drawWidth = pxWidth;
      drawHeight = pxHeight;
      const needed = Math.max(pxWidth, pxHeight) + marginPt * 2;
      if (needed > MAX_PAGE_POINTS) {
        const fit = (MAX_PAGE_POINTS - marginPt * 2) / Math.max(pxWidth, pxHeight);
        drawWidth = pxWidth * fit;
        drawHeight = pxHeight * fit;
      }
      pageWidth = drawWidth + marginPt * 2;
      pageHeight = drawHeight + marginPt * 2;
    }

    const page = doc.addPage([pageWidth, pageHeight]);
    page.drawImage(embedded, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'write', message: 'Writing the PDF…', percent: 88 });
  const saved = await doc.save({ useObjectStreams: true });
  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'Checking the PDF opens with every image…', percent: 95 });
  const verified = await verifyPdfBytes(saved, { pages: images.length });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: totalBytes,
    outputBytes: saved.byteLength,
    pages: images.length,
    verifiedPages: verified.pages,
    reencoded,
    durationMs: Date.now() - startedAt,
  };
}


/* ----------------------------- Organise pages ----------------------------- */

export const MAX_ORGANIZE_PAGES = 600;

/**
 * Rebuild a PDF from an explicit page plan: each output page points at a source
 * page and can add a clockwise rotation. Pages may be reordered, repeated or
 * left out. Nothing is rasterised, so text and vectors stay intact.
 */
export async function organizePdfPages(
  original: Uint8Array,
  specs: OrganizePageSpec[],
  ctx: PdfJobContext = {},
): Promise<OrganizePagesResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  if (!Array.isArray(specs) || specs.length === 0) {
    throw new PdfError('unsupported', 'Keep at least one page before exporting.');
  }
  if (specs.length > MAX_ORGANIZE_PAGES) {
    throw new PdfError('too-many-pages', `This tool exports up to ${MAX_ORGANIZE_PAGES} pages at a time.`);
  }
  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 4 });
  const source = await loadPdfDocument(original);
  const pageCount = source.getPageCount();
  if (pageCount < 1) throw new PdfError('damaged', 'This PDF has no pages.');
  const { PDFDocument } = await import('pdf-lib');
  const output = await PDFDocument.create();
  const expectedRotations: number[] = [];
  let rotatedOutputs = 0;

  for (let position = 0; position < specs.length; position += 1) {
    throwIfCancelled(signal);
    const spec = specs[position];
    if (!Number.isInteger(spec.index) || spec.index < 0 || spec.index >= pageCount) {
      throw new PdfError('unsupported', `Page ${Number(spec.index) + 1} is outside the document (1-${pageCount}).`);
    }
    const extra = normaliseAngle(Number(spec.rotation ?? 0));
    if (![0, 90, 180, 270].includes(extra)) {
      throw new PdfError('unsupported', 'Choose a rotation of 0°, 90°, 180° or 270°.');
    }
    const [copied] = await output.copyPages(source, [spec.index]);
    const base = normaliseAngle(copied.getRotation().angle);
    const finalAngle = normaliseAngle(base + extra);
    copied.setRotation((await import('pdf-lib')).degrees(finalAngle));
    output.addPage(copied);
    expectedRotations.push(finalAngle);
    if (extra !== 0) rotatedOutputs += 1;
    if (position % 10 === 0 || position === specs.length - 1) {
      onProgress?.({
        phase: 'pages',
        message: `Copying page ${position + 1} of ${specs.length}…`,
        percent: 8 + Math.round(((position + 1) / specs.length) * 60),
        page: position + 1,
        pages: specs.length,
      });
    }
  }

  throwIfCancelled(signal);
  onProgress?.({ phase: 'write', message: 'Writing the new PDF…', percent: 76 });
  const saved = await output.save({ useObjectStreams: true });
  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'Re-opening the result and checking every page…', percent: 90 });
  const verified = await verifyPdfBytes(saved, { pages: specs.length });
  // Rotation check: re-open once and confirm every page carries the planned angle.
  const { PDFDocument: Reopen } = await import('pdf-lib');
  const check = await Reopen.load(saved, { ignoreEncryption: false, updateMetadata: false });
  const checkPages = check.getPages();
  for (let index = 0; index < expectedRotations.length; index += 1) {
    const angle = normaliseAngle(checkPages[index]?.getRotation().angle ?? 0);
    if (angle !== expectedRotations[index]) {
      throw new PdfError('verify-failed', `Page ${index + 1} did not keep its rotation in the saved file. Nothing was saved.`);
    }
  }
  throwIfCancelled(signal);
  onProgress?.({ phase: 'verify', message: 'All pages checked.', percent: 100 });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: original.byteLength,
    outputBytes: saved.byteLength,
    inputPages: pageCount,
    pages: specs.length,
    verifiedPages: verified.pages,
    rotatedOutputs,
    durationMs: Date.now() - startedAt,
  };
}
