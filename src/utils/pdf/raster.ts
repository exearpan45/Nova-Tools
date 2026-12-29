/**
 * Raster compression: render each page with pdf.js and rebuild the PDF from
 * JPEG images while searching the quality ladder for the best grade that fits
 * the target size.
 *
 * Runs inside the PDF Web Worker (OffscreenCanvas) and falls back to regular
 * canvas elements when executed on the main thread, so the same code path is
 * used everywhere. Every await point checks the abort signal, and the client
 * also terminates the worker on cancel, which releases the canvases and the
 * pdf.js document immediately.
 */
import { PdfError, throwIfCancelled } from './errors';
import type { CompressAttempt, PdfJobContext } from './types';

/** Quality ladder, best quality first. Output size is expected to fall as the index grows. */
export const RASTER_GRADES: ReadonlyArray<{ scale: number; quality: number }> = [
  { scale: 1.0, quality: 0.85 },
  { scale: 0.9, quality: 0.78 },
  { scale: 0.8, quality: 0.7 },
  { scale: 0.7, quality: 0.62 },
  { scale: 0.6, quality: 0.55 },
  { scale: 0.5, quality: 0.48 },
  { scale: 0.42, quality: 0.42 },
  { scale: 0.36, quality: 0.36 },
  { scale: 0.3, quality: 0.3 },
  { scale: 0.25, quality: 0.24 },
  // Extra-small grades for strict targets on large scanned/photo-heavy PDFs.
  // These are available only in the explicitly opt-in raster mode.
  { scale: 0.2, quality: 0.2 },
  { scale: 0.15, quality: 0.15 },
  { scale: 0.1, quality: 0.1 },
];

/** Upper bound on the number of probes a binary search over the ladder performs. */
export const MAX_RASTER_PROBES = Math.ceil(Math.log2(RASTER_GRADES.length)) + 1;

/** Largest canvas (in pixels) rendered for one page; bigger pages are rendered at a lower scale. */
export const MAX_CANVAS_PIXELS = 16_000_000;

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type AnyContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function createCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new PdfError('unsupported', 'This browser cannot rasterize PDF pages.');
}

async function encodeJpeg(canvas: AnyCanvas, quality: number): Promise<Uint8Array> {
  let blob: Blob | null = null;
  try {
    if ('convertToBlob' in canvas) {
      blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    } else {
      blob = await new Promise<Blob | null>((resolve) => {
        (canvas as HTMLCanvasElement).toBlob(resolve, 'image/jpeg', quality);
      });
    }
  } catch {
    throw new PdfError('unsupported', 'This browser could not encode a page as JPEG, so rasterized compression is not available here.');
  }
  if (!blob) throw new PdfError('unsupported', 'This browser could not encode a page as JPEG, so rasterized compression is not available here.');
  return new Uint8Array(await blob.arrayBuffer());
}

function releaseCanvas(canvas: AnyCanvas): void {
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * pdf.js allocates its own scratch canvases (image scaling, soft masks) through
 * a pluggable factory and otherwise defaults to `document.createElement`, which
 * does not exist inside a Web Worker. This factory prefers OffscreenCanvas and
 * falls back to a DOM canvas when the engine runs on the main thread.
 */
class RasterCanvasFactory {
  create(width: number, height: number): { canvas: AnyCanvas; context: AnyContext } {
    if (width <= 0 || height <= 0) throw new Error('Invalid canvas size');
    const canvas = createCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true }) as AnyContext | null;
    if (!context) throw new PdfError('unsupported', 'This browser could not create a canvas for rasterized compression.');
    return { canvas, context };
  }

  reset(entry: { canvas: AnyCanvas | null; context: AnyContext | null }, width: number, height: number): void {
    if (!entry.canvas) throw new Error('Canvas is not specified');
    if (width <= 0 || height <= 0) throw new Error('Invalid canvas size');
    entry.canvas.width = width;
    entry.canvas.height = height;
  }

  destroy(entry: { canvas: AnyCanvas | null; context: AnyContext | null }): void {
    if (!entry.canvas) throw new Error('Canvas is not specified');
    entry.canvas.width = 0;
    entry.canvas.height = 0;
    entry.canvas = null;
    entry.context = null;
  }
}

/** Pick the first ladder index whose output fits the target. */
export function nextRasterProbe(lo: number, hi: number): number {
  return Math.floor((lo + hi) / 2);
}

export interface RasterCompressOptions {
  targetBytes: number;
  maxPages: number;
}

export interface RasterCompressOutput {
  bytes: Uint8Array;
  targetReached: boolean;
  attempts: CompressAttempt[];
  pages: number;
}

/**
 * Binary search over RASTER_GRADES for the highest quality whose saved PDF
 * fits targetBytes. If no grade fits, the smallest output produced is returned
 * with targetReached = false.
 */
export async function compressPdfRaster(
  original: Uint8Array,
  options: RasterCompressOptions,
  ctx: PdfJobContext = {},
): Promise<RasterCompressOutput> {
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF for rasterized compression…', percent: 5 });
  const [{ PDFDocument }, pdfjsLib, workerAsset] = await Promise.all([
    import('pdf-lib'),
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  throwIfCancelled(signal);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerAsset.default;

  // pdf.js transfers (detaches) the buffer it is given, so hand it a copy.
  // The custom canvas factory keeps pdf.js inside OffscreenCanvas in the worker.
  const loadingTask = pdfjsLib.getDocument({ data: original.slice(), CanvasFactory: RasterCanvasFactory });
  let sourcePdf;
  try {
    sourcePdf = await loadingTask.promise;
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'PasswordException') {
      throw new PdfError('encrypted', 'This PDF is password-protected. Remove the password (or export an unlocked copy) and try again.');
    }
    throw new PdfError('damaged', 'This PDF could not be opened for rasterized compression. It may be damaged.');
  }

  const pages = sourcePdf.numPages;
  if (pages < 1) {
    await sourcePdf.destroy();
    throw new PdfError('damaged', 'This PDF has no pages.');
  }
  if (pages > options.maxPages) {
    await sourcePdf.destroy();
    throw new PdfError(
      'too-many-pages',
      `For browser memory safety, rasterized compression supports up to ${options.maxPages} pages per PDF. Turn off rasterized compression to keep the pages as they are, or split the PDF first.`,
    );
  }

  const attempts: CompressAttempt[] = [];
  let bestFit: { index: number; bytes: Uint8Array } | null = null;
  let smallest: { index: number; bytes: Uint8Array } | null = null;

  const renderGrade = async (index: number, probe: number): Promise<{ bytes: Uint8Array | null; lowerBoundBytes: number; exceededTargetEarly: boolean }> => {
    const grade = RASTER_GRADES[index];
    const output = await PDFDocument.create();
    let encodedImageBytes = 0;
    for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
      throwIfCancelled(signal);
      const sourcePage = await sourcePdf.getPage(pageNumber);
      // Viewport at scale 1 gives the page's on-screen size in PDF points
      // (rotation already applied), which is the size the output page keeps.
      const base = sourcePage.getViewport({ scale: 1 });
      const pixelBudgetScale = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, base.width * base.height));
      const scale = Math.min(grade.scale, pixelBudgetScale);
      const viewport = sourcePage.getViewport({ scale });
      const canvas = createCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
      const context = canvas.getContext('2d') as AnyContext | null;
      if (!context) {
        releaseCanvas(canvas);
        throw new PdfError('unsupported', 'This browser could not create a canvas for rasterized compression.');
      }
      try {
        await sourcePage.render({ canvasContext: context as CanvasRenderingContext2D, viewport }).promise;
        throwIfCancelled(signal);
        const jpeg = await encodeJpeg(canvas, grade.quality);
        encodedImageBytes += jpeg.byteLength;
        // JPEG streams alone are a strict lower bound for the final PDF size.
        // Stop failed high-quality probes as soon as that lower bound exceeds
        // the target; only the final (smallest) grade must render every page.
        if (encodedImageBytes > options.targetBytes && index < RASTER_GRADES.length - 1) {
          onProgress?.({
            phase: 'raster',
            message: `Target exceeded at page ${pageNumber} of ${pages}; trying a smaller quality level…`,
            percent: Math.round((((probe - 1) + pageNumber / pages) / MAX_RASTER_PROBES) * 90),
            attempt: probe,
            attempts: MAX_RASTER_PROBES,
            page: pageNumber,
            pages,
          });
          return { bytes: null, lowerBoundBytes: encodedImageBytes, exceededTargetEarly: true };
        }
        const image = await output.embedJpg(jpeg);
        const outputPage = output.addPage([base.width, base.height]);
        outputPage.drawImage(image, { x: 0, y: 0, width: base.width, height: base.height });
      } finally {
        releaseCanvas(canvas);
        sourcePage.cleanup();
      }
      const percent = Math.round((((probe - 1) + pageNumber / pages) / MAX_RASTER_PROBES) * 90);
      onProgress?.({
        phase: 'raster',
        message: `Rasterizing page ${pageNumber} of ${pages} (quality level ${index + 1}/${RASTER_GRADES.length}, probe ${probe} of ${MAX_RASTER_PROBES})…`,
        percent,
        attempt: probe,
        attempts: MAX_RASTER_PROBES,
        page: pageNumber,
        pages,
      });
    }
    throwIfCancelled(signal);
    return { bytes: await output.save({ useObjectStreams: true }), lowerBoundBytes: encodedImageBytes, exceededTargetEarly: false };
  };

  let lo = 0;
  let hi = RASTER_GRADES.length - 1;
  let probe = 0;
  try {
    while (lo <= hi) {
      throwIfCancelled(signal);
      const index = nextRasterProbe(lo, hi);
      probe += 1;
      const rendered = await renderGrade(index, probe);
      if (rendered.exceededTargetEarly) {
        attempts.push({
          index,
          scale: RASTER_GRADES[index].scale,
          quality: RASTER_GRADES[index].quality,
          bytes: rendered.lowerBoundBytes,
          exceededTargetEarly: true,
        });
        lo = index + 1;
        continue;
      }
      const bytes = rendered.bytes!;
      const size = bytes.byteLength;
      attempts.push({ index, scale: RASTER_GRADES[index].scale, quality: RASTER_GRADES[index].quality, bytes: size });
      if (!smallest || size < smallest.bytes.byteLength) smallest = { index, bytes };
      if (size <= options.targetBytes) {
        // Fits the target: look for a higher quality (smaller index).
        if (!bestFit || index < bestFit.index) bestFit = { index, bytes };
        hi = index - 1;
      } else {
        lo = index + 1;
      }
    }
  } finally {
    await sourcePdf.destroy().catch(() => undefined);
  }
  throwIfCancelled(signal);

  const chosen = bestFit ?? smallest;
  if (!chosen) throw new PdfError('damaged', 'Rasterized compression did not produce a PDF. Please try another file.');
  return {
    bytes: chosen.bytes,
    targetReached: Boolean(bestFit),
    attempts,
    pages,
  };
}
