import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef } from 'pdf-lib';

export type PdfImageFilter = 'DCTDecode' | 'FlateDecode';
export type PdfImageColorSpace = 'DeviceRGB' | 'DeviceGray';

export interface PdfImageStats {
  pageCount: number;
  imageCount: number;
  imageBytes: number;
  totalObjectCount: number;
  encrypted: boolean;
  title: string;
  author: string;
  producer: string;
}

export interface PdfImageCandidate {
  ref: PDFRef;
  width: number;
  height: number;
  filter: PdfImageFilter;
  colorSpace: PdfImageColorSpace;
  byteLength: number;
}

export interface ImageRecompressInput {
  bytes: Uint8Array;
  filter: PdfImageFilter;
  width: number;
  height: number;
  colorSpace: PdfImageColorSpace;
  quality: number;
  maxDimension: number;
}

export interface ImageRecompressResult {
  bytes: Uint8Array;
  width: number;
  height: number;
  colorSpace: PdfImageColorSpace;
}

export interface ImageRecompressor {
  /** False when the environment cannot decode and re-encode images (for example a browser without OffscreenCanvas). */
  canRecompress(): Promise<boolean>;
  recompress(input: ImageRecompressInput): Promise<ImageRecompressResult | null>;
}

export interface OptimizePdfImagesOptions {
  quality: number;
  maxDimension: number;
  recompressor: ImageRecompressor;
  minImageBytes?: number;
  onProgress?: (done: number, total: number) => void;
  isCancelled?: () => boolean;
}

export interface OptimizePdfImagesResult {
  candidateCount: number;
  optimizedCount: number;
  skippedCount: number;
  beforeImageBytes: number;
  afterImageBytes: number;
}

function nameString(value: unknown): string {
  if (value && typeof (value as { asString?: () => string }).asString === 'function') {
    return (value as { asString: () => string }).asString();
  }
  return String(value ?? '');
}

function numberValue(value: unknown): number | null {
  return value instanceof PDFNumber ? value.asNumber() : null;
}

function singleName(dict: PDFDict, key: string): string | null {
  const value = dict.lookup(PDFName.of(key));
  if (value instanceof PDFArray) return null;
  const text = nameString(value);
  return text.startsWith('/') ? text.slice(1) : text;
}

function colorSpaceName(dict: PDFDict): PdfImageColorSpace | null {
  const value = dict.lookup(PDFName.of('ColorSpace'));
  if (value instanceof PDFArray) return null;
  const name = nameString(value).replace(/^\//, '');
  if (name === 'DeviceRGB') return 'DeviceRGB';
  if (name === 'DeviceGray') return 'DeviceGray';
  return null;
}

/** Analyze a loaded PDF document for page and image stream statistics. */
export function collectPdfImageStats(doc: PDFDocument): PdfImageStats {
  let imageCount = 0;
  let imageBytes = 0;
  let totalObjectCount = 0;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    totalObjectCount += 1;
    if (!(obj instanceof PDFRawStream)) continue;
    if (nameString(obj.dict.lookup(PDFName.of('Subtype'))) === '/Image') {
      imageCount += 1;
      imageBytes += obj.contents.length;
    }
  }
  return {
    pageCount: doc.getPageCount(),
    imageCount,
    imageBytes,
    totalObjectCount,
    encrypted: doc.isEncrypted,
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    producer: doc.getProducer() || '',
  };
}

/**
 * Find image XObjects that can be safely re-encoded.
 * Skips masks, soft masks, indexed/CMYK color spaces, multi-filter streams and
 * Flate streams with predictors, because re-encoding those risks corrupting
 * transparency, colours or exact pixel placement.
 */
export function findRecompressiblePdfImages(doc: PDFDocument, minImageBytes = 8 * 1024): PdfImageCandidate[] {
  const candidates: PdfImageCandidate[] = [];
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(ref instanceof PDFRef) || !(obj instanceof PDFRawStream)) continue;
    const dict = obj.dict;
    if (nameString(dict.lookup(PDFName.of('Subtype'))) !== '/Image') continue;
    if (dict.get(PDFName.of('ImageMask')) || dict.get(PDFName.of('SMask')) || dict.get(PDFName.of('Mask'))) continue;
    if (dict.get(PDFName.of('Decode'))) continue;

    const filterName = singleName(dict, 'Filter');
    if (filterName !== 'DCTDecode' && filterName !== 'FlateDecode') continue;
    const width = numberValue(dict.lookup(PDFName.of('Width')));
    const height = numberValue(dict.lookup(PDFName.of('Height')));
    if (!width || !height || width < 2 || height < 2) continue;
    const colorSpace = colorSpaceName(dict);
    if (!colorSpace) continue;

    if (filterName === 'FlateDecode') {
      if (dict.get(PDFName.of('DecodeParms'))) continue;
      const bits = numberValue(dict.lookup(PDFName.of('BitsPerComponent')));
      if (bits !== 8) continue;
    }

    const byteLength = obj.contents.length;
    if (byteLength < minImageBytes) continue;
    candidates.push({
      ref,
      width: Math.round(width),
      height: Math.round(height),
      filter: filterName,
      colorSpace,
      byteLength,
    });
  }
  candidates.sort((a, b) => b.byteLength - a.byteLength);
  return candidates;
}

/**
 * Re-encode large embedded images in place, inside the PDF object tree.
 * Only smaller results are kept; any image that fails or would get larger is
 * left untouched.
 */
export async function optimizePdfImages(
  doc: PDFDocument,
  options: OptimizePdfImagesOptions,
): Promise<OptimizePdfImagesResult> {
  const { quality, maxDimension, recompressor, minImageBytes = 8 * 1024, onProgress, isCancelled } = options;
  const candidates = findRecompressiblePdfImages(doc, minImageBytes);
  const result: OptimizePdfImagesResult = {
    candidateCount: candidates.length,
    optimizedCount: 0,
    skippedCount: 0,
    beforeImageBytes: 0,
    afterImageBytes: 0,
  };
  if (candidates.length === 0) return result;

  const supported = await recompressor.canRecompress().catch(() => false);
  if (!supported) {
    result.skippedCount = candidates.length;
    return result;
  }

  for (let index = 0; index < candidates.length; index += 1) {
    if (isCancelled?.()) throw new DOMException('Compression cancelled.', 'AbortError');
    const candidate = candidates[index];
    const original = doc.context.lookup(candidate.ref);
    if (!(original instanceof PDFRawStream)) {
      result.skippedCount += 1;
      onProgress?.(index + 1, candidates.length);
      continue;
    }
    result.beforeImageBytes += original.contents.length;

    try {
      const recompressed = await recompressor.recompress({
        bytes: original.contents.slice(),
        filter: candidate.filter,
        width: candidate.width,
        height: candidate.height,
        colorSpace: candidate.colorSpace,
        quality,
        maxDimension,
      });
      const aspectBefore = candidate.width / candidate.height;
      const aspectAfter = recompressed ? recompressed.width / recompressed.height : 0;
      const aspectOk = recompressed ? Math.abs(aspectBefore - aspectAfter) / aspectBefore <= 0.02 : false;
      const smaller = recompressed ? recompressed.bytes.length < original.contents.length * 0.98 : false;
      if (recompressed && aspectOk && smaller && recompressed.width >= 1 && recompressed.height >= 1) {
        const dict = doc.context.obj({
          Type: 'XObject',
          Subtype: 'Image',
          Width: recompressed.width,
          Height: recompressed.height,
          ColorSpace: recompressed.colorSpace,
          BitsPerComponent: 8,
          Filter: 'DCTDecode',
        });
        const stream = PDFRawStream.of(dict as PDFDict, recompressed.bytes);
        doc.context.assign(candidate.ref, stream);
        result.optimizedCount += 1;
        result.afterImageBytes += recompressed.bytes.length;
      } else {
        result.skippedCount += 1;
        result.afterImageBytes += original.contents.length;
      }
    } catch {
      result.skippedCount += 1;
      result.afterImageBytes += original.contents.length;
    }
    onProgress?.(index + 1, candidates.length);
  }

  return result;
}
