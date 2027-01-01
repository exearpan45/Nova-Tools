/**
 * PDF page rendering helpers used by PDF to Image and the Page Organizer.
 *
 * PDF.js renders one page at a time on the main thread (its own worker does the
 * parsing), so only one canvas is alive at once. The canvas is released before
 * the next page is drawn, which keeps memory low on 4 GB devices. Every await
 * checks the abort signal so Cancel stops work promptly.
 */
import { loadPdfJs } from '../pdfCompressorEngine';
import { PdfError, throwIfCancelled } from './errors';

export type ImageFormat = 'png' | 'jpeg';

export interface RenderedPage {
  /** 1-based page number in the source PDF. */
  page: number;
  blob: Blob;
  bytes: Uint8Array;
  width: number;
  height: number;
  format: ImageFormat;
  /** Time taken to render this page, in milliseconds. */
  durationMs: number;
}

export interface RenderOptions {
  format: ImageFormat;
  /** Target resolution in dots per inch (72 = 100% PDF scale). */
  dpi: number;
  /** JPEG quality between 0.3 and 1 (ignored for PNG). */
  quality?: number;
  signal?: AbortSignal;
  onPage?: (page: number, total: number) => void;
}

/** Largest canvas we allow, in pixels (about 64 MB of RGBA). */
const MAX_CANVAS_PIXELS = 16_000_000;

function encodeCanvas(canvas: HTMLCanvasElement, format: ImageFormat, quality: number): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new PdfError('unsupported', 'This browser could not encode the rendered page as an image.'));
        },
        format === 'png' ? 'image/png' : 'image/jpeg',
        format === 'jpeg' ? quality : undefined,
      );
    } catch {
      reject(new PdfError('unsupported', 'This browser could not encode the rendered page as an image.'));
    }
  });
}

/**
 * Render the selected 1-based pages to PNG or JPEG files, one page at a time.
 * The returned files are in the order requested. A page that fails to render
 * stops the whole job so no partial set is reported as complete.
 */
export async function renderPdfPages(
  bytes: Uint8Array,
  pages: number[],
  options: RenderOptions,
): Promise<RenderedPage[]> {
  if (typeof document === 'undefined') {
    throw new PdfError('unsupported', 'Rendering PDF pages needs a browser tab.');
  }
  if (pages.length === 0) throw new PdfError('unsupported', 'Select at least one page to render.');
  const { signal, onPage, format } = options;
  const dpi = Math.min(600, Math.max(36, Number.isFinite(options.dpi) ? options.dpi : 150));
  const quality = Math.min(1, Math.max(0.3, Number.isFinite(options.quality) ? Number(options.quality) : 0.92));

  throwIfCancelled(signal);
  let pdfjs: Awaited<ReturnType<typeof loadPdfJs>>;
  try {
    pdfjs = await loadPdfJs();
  } catch {
    throw new PdfError('unsupported', 'The PDF renderer could not be loaded. Check your connection and try again.');
  }
  throwIfCancelled(signal);
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await task.promise;
  const results: RenderedPage[] = [];
  try {
    for (let position = 0; position < pages.length; position += 1) {
      throwIfCancelled(signal);
      const pageNumber = pages[position];
      const startedAt = Date.now();
      let page: Awaited<ReturnType<typeof doc.getPage>>;
      try {
        page = await doc.getPage(pageNumber);
      } catch {
        throw new PdfError('damaged', `Page ${pageNumber} could not be read from this PDF.`);
      }
      const base = page.getViewport({ scale: 1 });
      let scale = dpi / 72;
      const pixels = base.width * scale * base.height * scale;
      if (pixels > MAX_CANVAS_PIXELS) scale = Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height));
      const viewport = page.getViewport({ scale });
      const width = Math.max(1, Math.round(viewport.width));
      const height = Math.max(1, Math.round(viewport.height));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: format === 'png' });
      if (!ctx) {
        canvas.width = 0;
        canvas.height = 0;
        throw new PdfError('unsupported', 'This browser could not create a canvas to render the page.');
      }
      // White paper background: PNG keeps full opacity, JPEG never gets black behind transparent art.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      try {
        await page.render({ canvasContext: ctx, viewport } as unknown as Parameters<typeof page.render>[0]).promise;
      } catch {
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
        throwIfCancelled(signal);
        throw new PdfError('damaged', `Page ${pageNumber} could not be rendered. It may use features this browser cannot draw.`);
      }
      throwIfCancelled(signal);
      const blob = await encodeCanvas(canvas, format, quality);
      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      if (!blob || blob.size === 0) {
        throw new PdfError('verify-failed', `Page ${pageNumber} produced an empty image, so nothing was offered for download.`);
      }
      const buffer = new Uint8Array(await blob.arrayBuffer());
      results.push({ page: pageNumber, blob, bytes: buffer, width, height, format, durationMs: Date.now() - startedAt });
      onPage?.(position + 1, pages.length);
    }
    return results;
  } finally {
    try {
      await doc.destroy();
    } catch {
      /* the document is already gone */
    }
  }
}

/**
 * Render small page thumbnails sequentially and hand each one to `onThumb`.
 * Data URLs are produced from small canvases, so a long document uses little
 * memory. Failures for one page produce no thumbnail instead of stopping the
 * whole preview.
 */
export async function renderPdfThumbnails(
  bytes: Uint8Array,
  pages: number[],
  options: { maxWidth?: number; signal?: AbortSignal; onThumb?: (page: number, dataUrl: string, width: number, height: number) => void },
): Promise<void> {
  if (typeof document === 'undefined' || pages.length === 0) return;
  const maxWidth = options.maxWidth ?? 180;
  const { signal, onThumb } = options;
  throwIfCancelled(signal);
  let pdfjs: Awaited<ReturnType<typeof loadPdfJs>>;
  try {
    pdfjs = await loadPdfJs();
  } catch {
    throw new PdfError('unsupported', 'The PDF preview renderer could not be loaded.');
  }
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await task.promise;
  try {
    for (const pageNumber of pages) {
      throwIfCancelled(signal);
      try {
        const page = await doc.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(1, maxWidth / Math.max(1, base.width));
        const viewport = page.getViewport({ scale });
        const width = Math.max(1, Math.round(viewport.width));
        const height = Math.max(1, Math.round(viewport.height));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        await page.render({ canvasContext: ctx, viewport } as unknown as Parameters<typeof page.render>[0]).promise;
        const url = canvas.toDataURL('image/png');
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
        onThumb?.(pageNumber, url, width, height);
      } catch {
        // One unreadable page must not stop the rest of the preview.
        if (signal?.aborted) throwIfCancelled(signal);
      }
    }
  } finally {
    try {
      await doc.destroy();
    } catch {
      /* the document is already gone */
    }
  }
}
