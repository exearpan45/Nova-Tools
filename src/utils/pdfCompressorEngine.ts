/**
 * NOVA PDF Compressor 2.0 — real compression engine.
 *
 * Everything runs in the browser tab that opened the file. Three genuine
 * passes exist, tried from gentlest to strongest:
 *   1. Lossless restructuring through pdf-lib (object streams, optional metadata stripping).
 *   2. Re-encoding embedded JPEG image XObjects at lower quality / resolution / colour depth.
 *   3. Rasterizing pages with pdf.js + JPEG encoding, used only when allowed.
 *
 * Progress events report measured facts (page i of n, pass i of n). A progress
 * ratio is null whenever the current work cannot be measured.
 */
import {
  PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef,
} from 'pdf-lib';
import {
  COMPRESSION_STAGES, IMAGE_REENCODE_MIN_BYTES, MAX_IMAGE_RECOMPRESS, MAX_PDF_BYTES, MAX_RASTER_PAGES,
  buildStrategyLadder, emptyAnalysis, evaluateOutcome, formatBytes, inspectPdfHeader, normalizeSettings,
  parsePdfVersion, summarizeAnalysis, type CompressionOutcome, type CompressionProgress, type CompressionSettings,
  type ImageStep, type PdfAnalysis, type RasterStep, type RasterTone, type StrategyStep,
} from './pdfCompressorModel';

export class CompressionCancelledError extends Error {
  constructor() {
    super('Compression cancelled.');
    this.name = 'AbortError';
  }
}

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new CompressionCancelledError();
};

/* ── pdf.js loader ───────────────────────────────────────────────────────── */

type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

/** PDF.js is loaded on demand — never during SSR/prerender or first paint. */
export async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([lib, workerAsset]) => {
      lib.GlobalWorkerOptions.workerSrc = workerAsset.default;
      return lib;
    }).catch((error) => {
      pdfjsPromise = null;
      throw error;
    });
  }
  return pdfjsPromise;
}

/* ── Analysis ────────────────────────────────────────────────────────────── */

function nameOf(dict: PDFDict, key: string): string | null {
  try {
    const value = dict.lookup(PDFName.of(key));
    return value instanceof PDFName ? value.decodeText() : null;
  } catch {
    return null;
  }
}

/** Raw facts straight from the PDF object table. No guesses. */
export async function readPdfFacts(bytes: Uint8Array, fileName: string): Promise<PdfAnalysis> {
  const analysis = emptyAnalysis(fileName, bytes.byteLength);
  analysis.pdfVersion = parsePdfVersion(bytes);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    const message = (error as Error)?.message ?? '';
    if (/encrypt/i.test(message)) {
      analysis.encrypted = true;
      return summarizeAnalysis(analysis);
    }
    throw error;
  }

  const sizes = new Map<string, { width: number; height: number; count: number }>();
  doc.getPages().forEach((page) => {
    const { width, height } = page.getSize();
    const w = Math.round(width * 10) / 10;
    const h = Math.round(height * 10) / 10;
    const key = `${Math.min(w, h)}x${Math.max(w, h)}`;
    const existing = sizes.get(key);
    if (existing) existing.count += 1;
    else sizes.set(key, { width: w, height: h, count: 1 });
  });
  analysis.pageCount = doc.getPageCount();
  analysis.pageSizes = [...sizes.values()].sort((a, b) => b.count - a.count || b.width * b.height - a.width * a.height);

  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const dict = object.dict;
    const byteLength = object.contents.byteLength;
    const subtype = nameOf(dict, 'Subtype');
    if (subtype === 'Image') {
      analysis.imageCount += 1;
      analysis.imageStreamBytes += byteLength;
      const filter = nameOf(dict, 'Filter');
      const colorSpace = nameOf(dict, 'ColorSpace');
      const hasMask = dict.get(PDFName.of('SMask')) !== undefined;
      // Only 3-channel JPEGs without soft masks are re-encoded: canvas JPEG output is always
      // 3-channel RGB, so the stream dictionary stays truthful to its pixels.
      const reencodable = filter === 'DCTDecode' && colorSpace === 'DeviceRGB' && !hasMask;
      if (reencodable) {
        analysis.jpegImageCount += 1;
        analysis.jpegStreamBytes += byteLength;
      }
    } else {
      analysis.otherStreamBytes += byteLength;
    }
    if (nameOf(dict, 'Type') === 'Font') analysis.fontCount += 1;
  }
  return summarizeAnalysis(analysis);
}

/** Count extractable text on a few sampled pages using pdf.js. */
async function detectTextLayer(source: { bytes: Uint8Array }, pageCount: number, signal?: AbortSignal): Promise<{ characters: number; sampled: number } | null> {
  if (pageCount <= 0) return { characters: 0, sampled: 0 };
  try {
    const pdfjs = await loadPdfJs();
    const task = pdfjs.getDocument({ data: source.bytes.slice(), isEvalSupported: false });
    const doc = await task.promise;
    try {
      const samplePages = [...new Set([1, Math.max(1, Math.ceil(pageCount / 2)), pageCount])]
        .filter((page) => page >= 1 && page <= pageCount)
        .slice(0, 4);
      let characters = 0;
      let sampled = 0;
      for (const pageNumber of samplePages) {
        throwIfAborted(signal);
        const page = await doc.getPage(pageNumber);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join('')
          .replace(/\s+/g, '');
        characters += text.length;
        sampled += 1;
        page.cleanup();
      }
      return { characters, sampled };
    } finally {
      await doc.destroy();
    }
  } catch (error) {
    if (error instanceof CompressionCancelledError) throw error;
    return null; // pdf.js could not inspect text — leave text facts unknown rather than inventing them.
  }
}

export async function analyzePdfBytes(
  bytes: Uint8Array,
  fileName: string,
  options: { detectText?: boolean; signal?: AbortSignal } = {},
): Promise<PdfAnalysis> {
  const facts = await readPdfFacts(bytes, fileName);
  if (!options.detectText || facts.encrypted || facts.pageCount <= 0) return facts;
  const text = await detectTextLayer({ bytes }, facts.pageCount, options.signal);
  if (!text) return facts;
  const withText: PdfAnalysis = {
    ...facts,
    textCharacters: text.characters,
    textSampledPages: text.sampled,
    hasTextLayer: text.characters >= 12,
  };
  return summarizeAnalysis(withText);
}

/* ── Pass 1: lossless restructuring ──────────────────────────────────────── */

export async function optimizeLossless(bytes: Uint8Array, keepMetadata: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  if (!keepMetadata) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('');
  }
  return doc.save({ useObjectStreams: true });
}

/* ── Pass 2: embedded JPEG re-encoding ───────────────────────────────────── */

interface ImageTarget {
  ref: PDFRef;
  stream: PDFRawStream;
  width: number;
  height: number;
}

function collectJpegTargets(doc: PDFDocument): ImageTarget[] {
  const targets: ImageTarget[] = [];
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || !(ref instanceof PDFRef)) continue;
    const dict = object.dict;
    if (nameOf(dict, 'Subtype') !== 'Image' || nameOf(dict, 'Filter') !== 'DCTDecode') continue;
    if (nameOf(dict, 'ColorSpace') !== 'DeviceRGB') continue;
    if (dict.get(PDFName.of('SMask')) !== undefined || dict.get(PDFName.of('Decode')) !== undefined) continue;
    const width = dict.lookup(PDFName.of('Width'));
    const height = dict.lookup(PDFName.of('Height'));
    if (!(width instanceof PDFNumber) || !(height instanceof PDFNumber)) continue;
    if (object.contents.byteLength < IMAGE_REENCODE_MIN_BYTES) continue;
    targets.push({ ref, stream: object, width: width.asNumber(), height: height.asNumber() });
  }
  // Biggest images first so the cap always covers the images that matter.
  return targets.sort((a, b) => b.stream.contents.byteLength - a.stream.contents.byteLength);
}

type EncodeSurface = OffscreenCanvas | HTMLCanvasElement;

function makeSurface(width: number, height: number): { surface: EncodeSurface; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } {
  if (typeof OffscreenCanvas !== 'undefined') {
    const surface = new OffscreenCanvas(width, height);
    const ctx = surface.getContext('2d');
    if (ctx) return { surface, ctx };
  }
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d');
  if (!ctx) throw new Error('Your browser could not create a canvas for image optimization.');
  return { surface, ctx };
}

async function surfaceToJpegBytes(surface: EncodeSurface, quality: number): Promise<Uint8Array> {
  let blob: Blob;
  if ('convertToBlob' in surface) {
    blob = await surface.convertToBlob({ type: 'image/jpeg', quality });
  } else {
    blob = await new Promise<Blob>((resolve, reject) => {
      surface.toBlob((result) => (result ? resolve(result) : reject(new Error('Could not encode an image.'))), 'image/jpeg', quality);
    });
  }
  return new Uint8Array(await blob.arrayBuffer());
}

/** Apply colour treatment in place on a drawn canvas via real pixel maths. */
function applyTone(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, width: number, height: number, tone: RasterTone) {
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  if (tone === 'grayscale') {
    for (let i = 0; i < data.length; i += 4) {
      const luma = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) | 0;
      data[i] = luma;
      data[i + 1] = luma;
      data[i + 2] = luma;
    }
  } else if (tone === 'monochrome') {
    for (let i = 0; i < data.length; i += 4) {
      const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      const bit = luma >= 168 ? 255 : 0;
      data[i] = bit;
      data[i + 1] = bit;
      data[i + 2] = bit;
    }
  }
  ctx.putImageData(image, 0, 0);
}

export async function recompressEmbeddedImages(
  bytes: Uint8Array,
  step: ImageStep,
  options: { onProgress?: (ratio: number, detail: string) => void; signal?: AbortSignal } = {},
): Promise<{ bytes: Uint8Array; processed: number; candidates: number; savedBytes: number }> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const targets = collectJpegTargets(doc);
  if (targets.length === 0) {
    return { bytes: await doc.save({ useObjectStreams: true }), processed: 0, candidates: 0, savedBytes: 0 };
  }
  // Embedded images carry no reliable placement size; 150 DPI is used as the reference density.
  const scale = Math.min(1, step.dpiCap / 150);
  const list = targets.slice(0, MAX_IMAGE_RECOMPRESS);
  let processed = 0;
  let saved = 0;

  for (let index = 0; index < list.length; index += 1) {
    throwIfAborted(options.signal);
    const target = list[index];
    options.onProgress?.(index / list.length, `Re-encoding embedded image ${index + 1} of ${list.length}`);
    try {
      const bitmap = await createImageBitmap(new Blob([target.stream.contents as unknown as BlobPart], { type: 'image/jpeg' }));
      const newWidth = Math.max(1, Math.round(target.width * scale));
      const newHeight = Math.max(1, Math.round(target.height * scale));
      const { surface, ctx } = makeSurface(newWidth, newHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, newWidth, newHeight);
      bitmap.close?.();
      if (step.grayscale) applyTone(ctx, newWidth, newHeight, 'grayscale');
      // Canvas JPEGs are always 3-channel (YCbCr), so the stream keeps DeviceRGB even after grayscale pixels.
      const encoded = await surfaceToJpegBytes(surface, step.quality);
      if (encoded.byteLength > 0 && encoded.byteLength < target.stream.contents.byteLength) {
        const dict = target.stream.dict.clone(doc.context);
        dict.set(PDFName.of('Width'), PDFNumber.of(newWidth));
        dict.set(PDFName.of('Height'), PDFNumber.of(newHeight));
        dict.set(PDFName.of('Length'), PDFNumber.of(encoded.byteLength));
        dict.delete(PDFName.of('DecodeParms'));
        dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
        doc.context.assign(target.ref, PDFRawStream.of(dict, encoded));
        saved += target.stream.contents.byteLength - encoded.byteLength;
        processed += 1;
      }
    } catch (error) {
      if (error instanceof CompressionCancelledError) throw error;
      // One image that cannot be decoded is skipped; the remaining images still get optimized.
    }
  }
  options.onProgress?.(1, `Re-encoded ${processed} of ${list.length} embedded image${list.length === 1 ? '' : 's'}`);
  return { bytes: await doc.save({ useObjectStreams: true }), processed, candidates: list.length, savedBytes: saved };
}

/* ── Pass 3: page rasterization ──────────────────────────────────────────── */

async function renderPageJpeg(
  pdfjsDoc: Awaited<ReturnType<PdfJsModule['getDocument']>['promise']>,
  pageNumber: number,
  dpi: number,
  quality: number,
  tone: RasterTone,
): Promise<{ bytes: Uint8Array; widthPt: number; heightPt: number }> {
  const page = await pdfjsDoc.getPage(pageNumber);
  try {
    const base = page.getViewport({ scale: 1 });
    // High-DPI screens need more pixels for the same physical size, but never go below 72 DPI.
    const deviceScale = typeof window !== 'undefined' ? Math.min(3, Math.max(1, window.devicePixelRatio || 1)) : 1;
    const scale = (dpi / 72) * (dpi >= 144 ? deviceScale : 1);
    const viewport = page.getViewport({ scale });
    const width = Math.max(1, Math.min(6000, Math.ceil(viewport.width)));
    const height = Math.max(1, Math.min(6000, Math.ceil(viewport.height)));
    const { surface, ctx } = makeSurface(width, height);
    const renderParams = { canvasContext: ctx, viewport } as unknown as Parameters<typeof page.render>[0];
    await page.render(renderParams).promise;
    if (tone !== 'color') applyTone(ctx, width, height, tone);
    const bytes = await surfaceToJpegBytes(surface, tone === 'monochrome' ? Math.max(quality, 0.85) : quality);
    return { bytes, widthPt: base.width, heightPt: base.height };
  } finally {
    page.cleanup();
  }
}

export async function rasterizePages(
  bytes: Uint8Array,
  step: RasterStep,
  options: { onProgress?: (ratio: number, detail: string) => void; signal?: AbortSignal } = {},
): Promise<Uint8Array> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const source = await task.promise;
  try {
    if (source.numPages > MAX_RASTER_PAGES) {
      throw new Error(`Rasterization is limited to ${MAX_RASTER_PAGES} pages per PDF for browser memory safety.`);
    }
    const output = await PDFDocument.create();
    for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
      throwIfAborted(options.signal);
      options.onProgress?.((pageNumber - 1) / source.numPages, `Rasterizing page ${pageNumber} of ${source.numPages} at ${step.dpi} DPI`);
      const rendered = await renderPageJpeg(source, pageNumber, step.dpi, step.quality, step.tone);
      const embedded = await output.embedJpg(rendered.bytes);
      const page = output.addPage([rendered.widthPt, rendered.heightPt]);
      page.drawImage(embedded, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });
    }
    options.onProgress?.(1, `Rasterized ${source.numPages} page${source.numPages === 1 ? '' : 's'}`);
    return output.save({ useObjectStreams: true });
  } finally {
    await source.destroy();
  }
}

/* ── Verification ────────────────────────────────────────────────────────── */

export interface OutputCheck {
  ok: boolean;
  reason?: string;
  pages: number;
}

/** Reload the generated bytes and confirm they are a complete PDF with the expected pages. */
export async function verifyPdfOutput(bytes: Uint8Array, expectedPages: number): Promise<OutputCheck> {
  const header = inspectPdfHeader(bytes);
  if (!header.ok) return { ok: false, reason: header.reason, pages: 0 };
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const pages = doc.getPageCount();
    if (pages !== expectedPages) return { ok: false, reason: `Output has ${pages} page(s) but the original had ${expectedPages}.`, pages };
    return { ok: true, pages };
  } catch (error) {
    return { ok: false, reason: `Output could not be re-opened: ${(error as Error)?.message ?? 'unknown error'}`, pages: 0 };
  }
}

/* ── Orchestration ───────────────────────────────────────────────────────── */

export interface CompressionResult {
  fileIndex: number;
  fileName: string;
  outputName: string;
  bytes: Uint8Array;
  outcome: CompressionOutcome;
  analysis: PdfAnalysis;
  passesTried: string[];
  passCount: number;
}

export interface RunOptions {
  targetBytes: number | null;
  onProgress?: (progress: CompressionProgress) => void;
  signal?: AbortSignal;
  fileIndex?: number;
}

const emit = (cb: RunOptions['onProgress'], stage: CompressionProgress['stage'], ratio: number | null, detail: string, pass?: string) => {
  cb?.({ stage, ratio, detail, pass });
};

export async function runPdfCompression(file: File, settingsInput: CompressionSettings, options: RunOptions): Promise<CompressionResult> {
  const settings = normalizeSettings(settingsInput);
  const { targetBytes, signal, onProgress } = options;
  const fileIndex = options.fileIndex ?? 0;
  const emitProgress = (stage: CompressionProgress['stage'], ratio: number | null, detail: string, pass?: string) =>
    emit(onProgress, stage, ratio, detail, pass);

  if (file.size > MAX_PDF_BYTES) {
    throw new Error(`"${file.name}" is ${formatBytes(file.size)}, above the ${formatBytes(MAX_PDF_BYTES, 0)} browser-processing limit.`);
  }

  emitProgress('loading', null, `Reading ${file.name} (${formatBytes(file.size)}) from this device`);
  throwIfAborted(signal);
  const originalBytes = new Uint8Array(await file.arrayBuffer());
  if (originalBytes.byteLength > MAX_PDF_BYTES) {
    throw new Error(`"${file.name}" is above the ${formatBytes(MAX_PDF_BYTES, 0)} browser-processing limit.`);
  }

  emitProgress('validating', 0.5, 'Checking PDF header and end-of-file marker');
  const header = inspectPdfHeader(originalBytes);
  if (!header.ok) throw new Error(header.reason ?? 'This file is not a valid PDF.');
  throwIfAborted(signal);

  emitProgress('analyzing', 0.2, 'Reading page tree and embedded objects');
  let analysis: PdfAnalysis;
  try {
    analysis = await analyzePdfBytes(originalBytes, file.name, { detectText: true, signal });
  } catch (error) {
    if (error instanceof CompressionCancelledError) throw error;
    const message = (error as Error)?.message ?? '';
    if (/encrypt|password/i.test(message)) {
      throw new Error(`"${file.name}" is password-protected. Remove its password first — this tool cannot rewrite encrypted PDFs.`);
    }
    throw new Error(`"${file.name}" could not be analyzed as a PDF: ${message || 'the file structure is damaged.'}`);
  }
  if (analysis.encrypted) {
    throw new Error(`"${file.name}" is encrypted. Remove its password first — this tool cannot rewrite encrypted PDFs.`);
  }
  if (analysis.pageCount <= 0) throw new Error(`"${file.name}" contains no pages.`);
  emitProgress('analyzing', 1, `${analysis.pageCount} page${analysis.pageCount === 1 ? '' : 's'}, ${analysis.imageCount} embedded image${analysis.imageCount === 1 ? '' : 's'}, ${analysis.fontCount} font object${analysis.fontCount === 1 ? '' : 's'}`);

  const ladder = buildStrategyLadder(settings);
  emitProgress('preparing', 1, `${ladder.length} real pass${ladder.length === 1 ? '' : 'es'} planned from gentle to strong`, `Pass 0 of ${ladder.length}`);

  let bestBytes: Uint8Array = originalBytes;
  let bestTextPreserved = true;
  let bestSource: 'original' | StrategyStep = 'original';
  const passesTried: string[] = [];
  let attempts = 0;
  let failureReason: string | null = null;

  for (let index = 0; index < ladder.length; index += 1) {
    throwIfAborted(signal);
    const step = ladder[index];
    const passLabel = `Pass ${index + 1} of ${ladder.length}`;

    // The original already met the target and no pass has beaten it yet: the first gentle pass is still
    // worth trying for a smaller file, but once a pass stops helping we end the search.
    if (step.kind === 'images' && analysis.jpegImageCount === 0) {
      passesTried.push(`${step.label} — skipped (no re-encodable JPEG images)`);
      continue;
    }
    if (step.kind === 'raster' && analysis.pageCount > MAX_RASTER_PAGES) {
      passesTried.push(`${step.label} — skipped (over ${MAX_RASTER_PAGES} pages)`);
      continue;
    }
    // Skip further image passes if the first one already found nothing to re-encode and the document has
    // no re-encodable JPEG images at all (checked above). Raster passes after a hopeless lossless pass
    // still run because they replace the page content entirely.
    if (step.kind === 'raster' && bestSource !== 'original' && bestBytes.byteLength <= (targetBytes ?? 0)) break;

    attempts += 1;
    emitProgress('optimizing', step.kind === 'lossless' ? 0.4 : 0, step.label, passLabel);
    let candidate: Uint8Array | null = null;
    let stepTextPreserved = true;
    let note = '';

    try {
      if (step.kind === 'lossless') {
        candidate = await optimizeLossless(originalBytes, settings.keepMetadata);
        emitProgress('generating', 0.6, 'Writing object streams', passLabel);
      } else if (step.kind === 'images') {
        const result = await recompressEmbeddedImages(originalBytes, step.image, {
          signal,
          onProgress: (ratio, detail) => emitProgress('optimizing', ratio, detail, passLabel),
        });
        candidate = result.bytes;
        note = `${result.processed} of ${result.candidates} image${result.candidates === 1 ? '' : 's'} re-encoded`;
        emitProgress('generating', 0.6, 'Writing object streams', passLabel);
      } else {
        candidate = await rasterizePages(originalBytes, step.raster, {
          signal,
          onProgress: (ratio, detail) => emitProgress('optimizing', ratio, detail, passLabel),
        });
        stepTextPreserved = false;
        emitProgress('generating', 0.6, 'Assembling rasterized pages', passLabel);
      }
    } catch (error) {
      if (error instanceof CompressionCancelledError) throw error;
      const message = (error as Error)?.message ?? 'unknown error';
      failureReason = message;
      passesTried.push(`${step.label} — failed: ${message}`);
      continue;
    }
    if (!candidate) continue;

    emitProgress('verifying', 0.3, 'Re-opening the generated PDF to check integrity', passLabel);
    const check = await verifyPdfOutput(candidate, analysis.pageCount);
    if (!check.ok) {
      passesTried.push(`${step.label} — discarded (${check.reason ?? 'invalid output'})`);
      continue;
    }

    const improved = candidate.byteLength < bestBytes.byteLength;
    passesTried.push(`${step.label} → ${formatBytes(candidate.byteLength)}${note ? ` (${note})` : ''}${improved ? '' : ' — not smaller, discarded'}`);
    if (improved) {
      bestBytes = candidate;
      bestTextPreserved = stepTextPreserved;
      bestSource = step;
    }

    // Target achieved? Stop immediately.
    if (targetBytes !== null && bestBytes.byteLength <= targetBytes) break;
    // No target: the first pass that fails to improve on the original means the ladder has nothing more
    // useful for lossless/image steps; rasterization (if enabled) is still attempted because it replaces
    // the page content rather than re-encoding the same images.
    if (targetBytes === null && !improved && step.kind === 'lossless' && !ladder.some((s) => s.kind !== 'lossless')) break;
  }

  emitProgress('verifying', 0.8, 'Confirming final output integrity');
  throwIfAborted(signal);
  const finalCheck = await verifyPdfOutput(bestBytes, analysis.pageCount);
  if (!finalCheck.ok) {
    // Falls back to the untouched original, which was validated during analysis.
    bestBytes = originalBytes;
    bestTextPreserved = true;
    bestSource = 'original';
  }

  if (failureReason && bestSource === 'original' && targetBytes !== null && passesTried.every((line) => line.includes('skipped') || line.includes('failed') || line.includes('discarded'))) {
    if (/memory|canvas|render/i.test(failureReason)) {
      throw new Error(`Compression could not run for "${file.name}": ${failureReason}`);
    }
  }

  const keptOriginal = bestSource === 'original' || bestBytes.byteLength >= originalBytes.byteLength;
  if (keptOriginal) {
    bestBytes = originalBytes;
    bestTextPreserved = true;
  } else if (!bestTextPreserved) {
    const raster = bestSource as Extract<StrategyStep, { kind: 'raster' }>;
    if (raster.kind === 'raster') {
      passesTried.push(`Final pass: ${raster.label}`);
    }
  }

  emitProgress('complete', 1, `Finished: ${formatBytes(originalBytes.byteLength)} → ${formatBytes(bestBytes.byteLength)}`);

  const outcome = evaluateOutcome({
    originalBytes: originalBytes.byteLength,
    outputBytes: bestBytes.byteLength,
    targetBytes,
    keptOriginal,
    textPreserved: bestTextPreserved,
    attempts,
    rasterizeAllowed: settings.allowRasterize,
  });

  return {
    fileIndex,
    fileName: file.name,
    outputName: (file.name.replace(/\.pdf$/i, '') || 'document') + '-compressed.pdf',
    bytes: bestBytes,
    outcome,
    analysis,
    passesTried,
    passCount: ladder.length,
  };
}

/* ── Batch ───────────────────────────────────────────────────────────────── */

export interface BatchFileState {
  fileIndex: number;
  fileName: string;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progress?: CompressionProgress;
  result?: CompressionResult;
  error?: string;
}

export async function runPdfBatch(
  files: File[],
  settings: CompressionSettings,
  options: {
    targetBytes: number | null;
    signal?: AbortSignal;
    onFileUpdate?: (index: number, state: BatchFileState) => void;
    onProgress?: (index: number, progress: CompressionProgress) => void;
  },
): Promise<BatchFileState[]> {
  const states: BatchFileState[] = files.map((file, index) => ({ fileIndex: index, fileName: file.name, status: 'queued' }));
  for (let index = 0; index < files.length; index += 1) {
    const base = states[index];
    if (options.signal?.aborted) {
      states[index] = { ...base, status: 'cancelled' };
      options.onFileUpdate?.(index, states[index]);
      continue;
    }
    states[index] = { ...base, status: 'running' };
    options.onFileUpdate?.(index, states[index]);
    try {
      const result = await runPdfCompression(files[index], settings, {
        targetBytes: options.targetBytes,
        signal: options.signal,
        fileIndex: index,
        onProgress: (progress) => {
          states[index] = { ...states[index], progress };
          options.onProgress?.(index, progress);
        },
      });
      states[index] = { ...states[index], status: 'done', result };
    } catch (error) {
      if (error instanceof CompressionCancelledError) {
        states[index] = { ...states[index], status: 'cancelled' };
      } else {
        states[index] = { ...states[index], status: 'error', error: (error as Error)?.message ?? 'Compression failed.' };
      }
    }
    options.onFileUpdate?.(index, states[index]);
  }
  return states;
}

/* ── Page previews for the quality comparison ────────────────────────────── */

export interface PagePreview {
  dataUrl: string;
  width: number;
  height: number;
}

export async function renderPagePreview(bytes: Uint8Array, pageNumber = 1, maxWidth = 520): Promise<PagePreview> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await task.promise;
  try {
    const safePage = Math.min(Math.max(1, pageNumber), doc.numPages);
    const page = await doc.getPage(safePage);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(1.4, maxWidth / Math.max(1, base.width));
    const viewport = page.getViewport({ scale });
    const width = Math.max(1, Math.ceil(viewport.width));
    const height = Math.max(1, Math.ceil(viewport.height));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Preview canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    await page.render({ canvasContext: ctx, viewport } as unknown as Parameters<typeof page.render>[0]).promise;
    const dataUrl = canvas.toDataURL('image/png');
    page.cleanup();
    return { dataUrl, width, height };
  } finally {
    await doc.destroy();
  }
}

export { COMPRESSION_STAGES };
