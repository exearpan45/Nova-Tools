import { PDFDocument, EncryptedPDFError } from 'pdf-lib';
import {
  collectPdfImageStats,
  optimizePdfImages,
  type ImageRecompressor,
} from './pdfImageOptimization';
import {
  SMART_IMAGE_LEVELS,
  pickSmartLevelIndex,
  type PdfCompressionMode,
  type PdfStageProgress,
} from './pdfCompression';

export interface CompressPdfStrategyOptions {
  /** Bytes of the original PDF. The array is not modified. */
  originalBytes: Uint8Array;
  mode: Exclude<PdfCompressionMode, 'raster'>;
  targetBytes: number;
  quality: number;
  maxDimension: number;
  maxPasses: number;
  recompressor: ImageRecompressor;
  onProgress?: (progress: PdfStageProgress) => void;
  isCancelled?: () => boolean;
}

export interface CompressPdfStrategyResult {
  bytes: Uint8Array;
  pageCount: number;
  imageCount: number;
  optimizedImageCount: number;
  imageOptimizationSkipped: boolean;
  imageOptimizationReason?: string;
  attempts: number;
  appliedQuality: number;
  appliedMaxDimension: number;
}

function throwIfCancelled(isCancelled?: () => boolean) {
  if (isCancelled?.()) throw new DOMException('Compression cancelled.', 'AbortError');
}

export async function loadReadablePdf(bytes: Uint8Array): Promise<PDFDocument> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch (error) {
    if (error instanceof EncryptedPDFError) throw error;
    throw error;
  }
  if (doc.isEncrypted) {
    throw new Error('This PDF is password-protected. Remove the password, save it again, and retry.');
  }
  if (doc.getPageCount() === 0) {
    throw new Error('This PDF has no pages.');
  }
  return doc;
}

/** Reopen the output and confirm the page count is unchanged. */
export async function verifyPdfStructure(bytes: Uint8Array, expectedPages: number): Promise<number> {
  const check = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  if (check.getPageCount() !== expectedPages) {
    throw new Error('Output verification failed: the page count changed.');
  }
  return check.getPageCount();
}

/**
 * Run the lossless or smart (lossless + selective image re-encoding) strategy.
 * The whole function is DOM-free so it can run inside a Web Worker and in tests.
 */
export async function compressPdfWithStrategy(
  options: CompressPdfStrategyOptions,
): Promise<CompressPdfStrategyResult> {
  const {
    originalBytes,
    mode,
    targetBytes,
    quality,
    maxDimension,
    maxPasses,
    recompressor,
    onProgress,
    isCancelled,
  } = options;
  const originalLength = originalBytes.byteLength;
  onProgress?.({ stage: 'analyzing', fraction: null, detail: 'Reading page tree and image resources' });

  const doc = await loadReadablePdf(originalBytes.slice());
  const stats = collectPdfImageStats(doc);
  const pageCount = stats.pageCount;
  onProgress?.({
    stage: 'analyzing',
    fraction: 1,
    detail: `${pageCount} page${pageCount === 1 ? '' : 's'} · ${stats.imageCount} image${stats.imageCount === 1 ? '' : 's'} found`,
  });

  if (mode === 'lossless') {
    onProgress?.({ stage: 'building', fraction: null, detail: 'Rebuilding object streams' });
    const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
    const output = new Uint8Array(bytes);
    onProgress?.({ stage: 'verifying', fraction: null, detail: 'Checking page count' });
    await verifyPdfStructure(output, pageCount);
    return {
      bytes: output,
      pageCount,
      imageCount: stats.imageCount,
      optimizedImageCount: 0,
      imageOptimizationSkipped: false,
      attempts: 1,
      appliedQuality: quality,
      appliedMaxDimension: maxDimension,
    };
  }

  const canRecompress = await recompressor.canRecompress().catch(() => false);
  if (!canRecompress) {
    onProgress?.({
      stage: 'optimizing-images',
      fraction: 1,
      detail: 'Image optimization is not available in this browser; using lossless cleanup',
    });
    onProgress?.({ stage: 'building', fraction: null, detail: 'Rebuilding object streams' });
    const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
    const output = new Uint8Array(bytes);
    onProgress?.({ stage: 'verifying', fraction: null, detail: 'Checking page count' });
    await verifyPdfStructure(output, pageCount);
    return {
      bytes: output,
      pageCount,
      imageCount: stats.imageCount,
      optimizedImageCount: 0,
      imageOptimizationSkipped: true,
      imageOptimizationReason: 'OffscreenCanvas image re-encoding is not available in this browser.',
      attempts: 1,
      appliedQuality: quality,
      appliedMaxDimension: maxDimension,
    };
  }

  const maxLevelIndex = SMART_IMAGE_LEVELS.length - 1;
  const startLevel = Math.max(0, Math.min(maxLevelIndex, pickSmartLevelIndex(originalLength, targetBytes)));
  // Allow one pass per remaining strength level. The loop stops as soon as the
  // target is reached, so strong settings only run when gentler ones were not enough.
  const configuredPasses = Math.max(1, Math.min(Math.floor(maxPasses) || 1, maxLevelIndex - startLevel + 1));
  let levelIndex = startLevel;
  let best: Uint8Array | null = null;
  let bestLevel = { quality, maxDimension };
  let totalOptimized = 0;
  let attempts = 0;
  let skippedAll = false;
  let previousLevel: { quality: number; maxDimension: number } | null = null;

  for (let pass = 0; pass < configuredPasses; pass += 1) {
    throwIfCancelled(isCancelled);
    const level = pass === 0
      ? { quality, maxDimension }
      : SMART_IMAGE_LEVELS[levelIndex];
    // Never repeat the same settings: a second identical pass cannot shrink the file.
    if (previousLevel && previousLevel.quality === level.quality && previousLevel.maxDimension === level.maxDimension) break;
    previousLevel = level;
    const passDoc = pass === 0 ? doc : await loadReadablePdf(originalBytes.slice());

    onProgress?.({
      stage: 'optimizing-images',
      fraction: pass / configuredPasses,
      detail: stats.imageCount > 0
        ? `Pass ${pass + 1} of ${configuredPasses} · scanning ${stats.imageCount} image${stats.imageCount === 1 ? '' : 's'}`
        : 'No embedded images to re-encode',
      attempt: pass + 1,
      totalAttempts: configuredPasses,
    });

    const optimized = await optimizePdfImages(passDoc, {
      quality: level.quality,
      maxDimension: level.maxDimension,
      recompressor,
      onProgress: (done, total) => {
        onProgress?.({
          stage: 'optimizing-images',
          fraction: Math.min(1, (pass + (total > 0 ? done / total : 1)) / configuredPasses),
          detail: `Pass ${pass + 1} of ${configuredPasses} · image ${done} of ${total}`,
          attempt: pass + 1,
          totalAttempts: configuredPasses,
        });
      },
      isCancelled,
    });
    totalOptimized = Math.max(totalOptimized, optimized.optimizedCount);

    throwIfCancelled(isCancelled);
    onProgress?.({ stage: 'building', fraction: null, detail: 'Building the optimized PDF' });
    const bytes = await passDoc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
    const output = new Uint8Array(bytes);
    attempts += 1;
    if (!best || output.byteLength < best.byteLength) {
      best = output;
      bestLevel = level;
    }

    if (optimized.candidateCount === 0 || optimized.optimizedCount === 0) {
      skippedAll = optimized.candidateCount > 0;
    }
    if (best.byteLength <= targetBytes) break;
    if (skippedAll) break;
    if (pass + 1 >= configuredPasses || levelIndex >= maxLevelIndex) break;
    // Jump ahead when the remaining shortfall is large; stay on the next level when it is small.
    const ratio = targetBytes / best.byteLength;
    const step = ratio >= 0.7 ? 1 : ratio >= 0.4 ? 2 : ratio >= 0.2 ? 3 : 4;
    levelIndex = Math.min(maxLevelIndex, levelIndex + step);
  }

  if (!best) throw new Error('Could not build a compressed PDF.');
  throwIfCancelled(isCancelled);
  onProgress?.({ stage: 'verifying', fraction: null, detail: 'Checking page count and structure' });
  await verifyPdfStructure(best, pageCount);

  return {
    bytes: best,
    pageCount,
    imageCount: stats.imageCount,
    optimizedImageCount: totalOptimized,
    imageOptimizationSkipped: skippedAll && totalOptimized === 0,
    imageOptimizationReason: skippedAll && totalOptimized === 0
      ? 'The embedded images could not be safely re-encoded or were already smaller at the tested settings.'
      : undefined,
    attempts,
    appliedQuality: bestLevel.quality,
    appliedMaxDimension: bestLevel.maxDimension,
  };
}
