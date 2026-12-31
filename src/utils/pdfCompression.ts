export type PdfCompressionMode = 'lossless' | 'smart' | 'raster';
export type PdfTargetUnit = 'KB' | 'MB';

export type PdfCompressionStage =
  | 'reading'
  | 'analyzing'
  | 'optimizing-images'
  | 'compressing-pages'
  | 'building'
  | 'verifying'
  | 'ready';

export interface PdfStageProgress {
  stage: PdfCompressionStage;
  /** Real completed fraction inside the stage, or null when it is not measurable. */
  fraction: number | null;
  detail?: string;
  page?: number;
  totalPages?: number;
  attempt?: number;
  totalAttempts?: number;
}

export interface PdfTargetPreset {
  id: string;
  label: string;
  value: string;
  unit: PdfTargetUnit;
}

export const PDF_TARGET_PRESETS: PdfTargetPreset[] = [
  { id: '500kb', label: '500 KB', value: '500', unit: 'KB' },
  { id: '300kb', label: '300 KB', value: '300', unit: 'KB' },
  { id: '200kb', label: '200 KB', value: '200', unit: 'KB' },
  { id: '100kb', label: '100 KB', value: '100', unit: 'KB' },
  { id: 'custom', label: 'Custom', value: '', unit: 'KB' },
];

export const RASTER_MIN_QUALITY = 0.28;

export type RasterPresetId = 'high' | 'balanced' | 'compact' | 'tiny';

export interface RasterPreset {
  id: RasterPresetId;
  label: string;
  dpi: number;
  quality: number;
  description: string;
}

export const RASTER_PRESETS: Record<RasterPresetId, RasterPreset> = {
  high: {
    id: 'high',
    label: 'High detail',
    dpi: 200,
    quality: 0.86,
    description: '200 DPI page images. Best for photos and scans that still need fine detail.',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    dpi: 150,
    quality: 0.78,
    description: '150 DPI page images. A good mix of sharpness and size for most documents.',
  },
  compact: {
    id: 'compact',
    label: 'Small file',
    dpi: 110,
    quality: 0.68,
    description: '110 DPI page images. Noticeably softer, useful for email and upload limits.',
  },
  tiny: {
    id: 'tiny',
    label: 'Smallest file',
    dpi: 80,
    quality: 0.58,
    description: '80 DPI page images. Small text may be hard to read.',
  },
};

export interface CompressionModeInfo {
  id: PdfCompressionMode;
  label: string;
  summary: string;
  tradeoff: string;
  preservesText: boolean;
  rasterizes: boolean;
}

export const COMPRESSION_MODES: CompressionModeInfo[] = [
  {
    id: 'lossless',
    label: 'Lossless only',
    summary: 'Rebuilds the PDF file structure and compresses internal streams. Keeps text, links, vectors and images exactly as they are.',
    tradeoff: 'Safest, but small PDFs often shrink only a little or not at all.',
    preservesText: true,
    rasterizes: false,
  },
  {
    id: 'smart',
    label: 'Smart image optimization',
    summary: 'Applies lossless cleanup, then downsamples and re-encodes oversized embedded photos. Text, links and vector drawing stay intact.',
    tradeoff: 'Embedded photos lose some detail. PDFs without large photos may still not reach a strict target.',
    preservesText: true,
    rasterizes: false,
  },
  {
    id: 'raster',
    label: 'Rasterize pages',
    summary: 'Renders every page as a JPEG image and rebuilds the PDF. Repeated pages and embedded fonts are reduced to page pictures.',
    tradeoff: 'Text, links and search stop working. Good for scans and photo PDFs; poor for documents you need to copy text from.',
    preservesText: false,
    rasterizes: true,
  },
];

export function getCompressionModeInfo(mode: PdfCompressionMode): CompressionModeInfo {
  return COMPRESSION_MODES.find((item) => item.id === mode) || COMPRESSION_MODES[0];
}

/**
 * Parse a user-editable target without turning an empty or partial input into 1.
 * Decimal values are supported. Invalid values return null.
 */
export function parseTargetBytes(value: string, unit: PdfTargetUnit): number | null {
  const trimmed = value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const bytes = Math.round(amount * (unit === 'MB' ? 1024 * 1024 : 1024));
  return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
}

export interface SmartImageLevel {
  quality: number;
  maxDimension: number;
}

/**
 * Ordered from gentle to aggressive. The worker starts at a level chosen from the
 * target ratio, then moves to stronger levels until the target is reached.
 */
export const SMART_IMAGE_LEVELS: SmartImageLevel[] = [
  { quality: 0.84, maxDimension: 2200 },
  { quality: 0.76, maxDimension: 1800 },
  { quality: 0.68, maxDimension: 1400 },
  { quality: 0.58, maxDimension: 1100 },
  { quality: 0.48, maxDimension: 820 },
  { quality: 0.4, maxDimension: 650 },
  { quality: 0.34, maxDimension: 540 },
];

/** Upper bound for Smart mode passes. Each pass uses one strength level at most. */
export const SMART_MAX_PASSES = SMART_IMAGE_LEVELS.length;

/** Pick starting image settings from how much smaller the output must get. */
export function pickSmartLevelIndex(currentBytes: number, targetBytes: number): number {
  if (!Number.isFinite(currentBytes) || currentBytes <= 0 || targetBytes <= 0) return 0;
  const ratio = targetBytes / currentBytes;
  if (ratio >= 0.8) return 0;
  if (ratio >= 0.55) return 1;
  if (ratio >= 0.35) return 2;
  if (ratio >= 0.2) return 3;
  if (ratio >= 0.12) return 4;
  if (ratio >= 0.06) return 5;
  return 6;
}

/**
 * Binary-search plan for a page JPEG byte budget.
 * `fits` returns true when the encoded page at `quality` is within budget.
 * At most `maxSteps` encodes after the initial probe; no quality level is tested blindly.
 */
export function planQualitySearch(
  initialQuality: number,
  minQuality: number,
  fits: (quality: number) => boolean,
  maxSteps = 3,
): { quality: number; encodes: number } {
  const start = Math.min(1, Math.max(minQuality, initialQuality));
  if (fits(start)) return { quality: start, encodes: 1 };
  let low = minQuality;
  let high = start;
  let best = minQuality;
  let encodes = 1;
  for (let step = 0; step < maxSteps; step += 1) {
    const mid = (low + high) / 2;
    encodes += 1;
    if (fits(mid)) {
      best = mid;
      low = mid;
    } else {
      high = mid;
    }
  }
  return { quality: best, encodes };
}

/** Compute page render scale from DPI and the device pixel limit. */
export function computeRasterScale(
  pageWidthPt: number,
  pageHeightPt: number,
  dpi: number,
  dpiCap: number,
  maxMegapixels: number,
): { scale: number; width: number; height: number; dpi: number } {
  const widthPt = Math.max(1, pageWidthPt);
  const heightPt = Math.max(1, pageHeightPt);
  let effectiveDpi = Math.min(Math.max(36, dpi), dpiCap);
  const maxPixels = Math.max(250_000, maxMegapixels * 1_000_000);
  let scale = effectiveDpi / 72;
  let width = widthPt * scale;
  let height = heightPt * scale;
  const pixels = width * height;
  if (pixels > maxPixels) {
    scale *= Math.sqrt(maxPixels / pixels);
    effectiveDpi = scale * 72;
    width = widthPt * scale;
    height = heightPt * scale;
  }
  // Keep one page under a practical canvas dimension for all browsers.
  const maxDimension = 5000;
  if (width > maxDimension || height > maxDimension) {
    scale *= maxDimension / Math.max(width, height);
    effectiveDpi = scale * 72;
    width = widthPt * scale;
    height = heightPt * scale;
  }
  return {
    scale,
    width: Math.max(1, Math.ceil(width)),
    height: Math.max(1, Math.ceil(height)),
    dpi: Math.round(effectiveDpi),
  };
}

/** Lower the DPI to move a predicted total size toward the target. */
export function adjustRasterDpi(dpi: number, predictedTotalBytes: number, targetBytes: number): number {
  if (dpi <= 36 || targetBytes <= 0 || predictedTotalBytes <= 0) return Math.max(36, dpi);
  if (predictedTotalBytes <= targetBytes) return dpi;
  const factor = Math.sqrt(targetBytes / predictedTotalBytes);
  return Math.max(36, Math.min(dpi, Math.floor(dpi * Math.max(0.35, Math.min(1, factor)))));
}

/** Per-page JPEG budget left after a small PDF structure reserve. */
export function pageJpegBudget(targetBytes: number, pageCount: number): number {
  const pages = Math.max(1, pageCount);
  const reserve = Math.max(1536, Math.min(32_768, 1200 + pages * 220));
  const usable = Math.max(1024, targetBytes - reserve);
  return Math.max(1024, Math.floor(usable / pages));
}

export function formatPdfBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function reductionPercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  return Math.round((1 - outputBytes / originalBytes) * 100);
}

export interface CompressionOutcomeInput {
  originalBytes: number;
  outputBytes: number;
  targetBytes: number;
  mode: PdfCompressionMode;
  usedOriginal: boolean;
  alreadyUnderTarget: boolean;
  pageCount: number;
  imageCount?: number;
  imageOptimizationSkipped?: boolean;
  maxRasterPages?: number;
  rasterDpi?: number;
  verified: boolean;
  verificationError?: string;
}

export interface CompressionOutcome {
  targetReached: boolean;
  reductionPercent: number;
  headline: string;
  explanation: string;
  warnings: string[];
  keptOriginal: boolean;
  targetLabel: string;
}

/**
 * Build an honest result summary.
 * The target is only reported as reached when the real output bytes fit it
 * and the generated file passed verification.
 */
export function describeCompressionOutcome(input: CompressionOutcomeInput): CompressionOutcome {
  const {
    originalBytes,
    outputBytes,
    targetBytes,
    mode,
    usedOriginal,
    alreadyUnderTarget,
    pageCount,
    verified,
    verificationError,
  } = input;
  const targetLabel = formatPdfBytes(targetBytes);
  const reduction = reductionPercent(originalBytes, outputBytes);
  const warnings: string[] = [];
  const modeInfo = getCompressionModeInfo(mode);

  if (!verified) {
    return {
      targetReached: false,
      reductionPercent: reduction,
      headline: 'Output could not be verified',
      explanation: verificationError || 'The generated PDF did not pass the page-count and render check, so it is not offered for download.',
      warnings: ['No compressed file was released because verification failed.'],
      keptOriginal: true,
      targetLabel,
    };
  }

  if (alreadyUnderTarget) {
    return {
      targetReached: true,
      reductionPercent: 0,
      headline: 'Original already meets the target',
      explanation: `The original file is ${formatPdfBytes(originalBytes)}, below your ${targetLabel} target. No compression was needed, so the original file is kept unchanged. Choose a smaller target if you want to shrink it further.`,
      warnings: [],
      keptOriginal: true,
      targetLabel,
    };
  }

  const fits = outputBytes <= targetBytes;

  if (usedOriginal) {
    warnings.push('No smaller valid PDF was found with this mode.');
    const hints: Record<PdfCompressionMode, string> = {
      lossless: 'Lossless only removes file structure overhead. If the PDF contains large photos, try Smart image optimization; for scans you can also try Rasterize pages, but text will stop being selectable.',
      smart: input.imageOptimizationSkipped
        ? 'This browser could not run image re-encoding in a background worker, so only lossless cleanup was applied. Try a current Chrome, Edge, Firefox or Safari version, or use Rasterize pages.'
        : 'The embedded images are already small or highly compressed. The rest of the file is text, fonts or vector data that this mode keeps intact. Rasterize pages can cut more, but text will stop being selectable.',
      raster: 'The raster output was not smaller than the original PDF. This usually means the source is a compact text or vector document. Keep the original, or try a different raster quality preset.',
    };
    return {
      targetReached: fits,
      reductionPercent: reduction,
      headline: 'No smaller file found — original kept',
      explanation: `NOVA could not make a smaller valid PDF than ${formatPdfBytes(originalBytes)}. Your original is unchanged and ready to download. ${hints[mode]}`,
      warnings,
      keptOriginal: true,
      targetLabel,
    };
  }

  if (fits) {
    const modeNote = modeInfo.rasterizes
      ? 'Pages were rasterized, so text and links are no longer selectable or searchable.'
      : mode === 'smart'
        ? 'Text, links and vector drawing were preserved. Embedded photos were re-encoded.'
        : 'Text, links, vector drawing and images were preserved.';
    return {
      targetReached: true,
      reductionPercent: reduction,
      headline: 'Target reached',
      explanation: `Original ${formatPdfBytes(originalBytes)} → output ${formatPdfBytes(outputBytes)} (${Math.max(0, reduction)}% smaller). Target ${targetLabel} reached. ${modeNote}`,
      warnings,
      keptOriginal: false,
      targetLabel,
    };
  }

  const shortfall = outputBytes - targetBytes;
  const shortfallText = `The smallest valid result is ${formatPdfBytes(outputBytes)}, ${formatPdfBytes(shortfall)} above the ${targetLabel} target.`;
  let why: string;
  if (mode === 'lossless') {
    why = `${shortfallText} Lossless mode keeps text, vectors and images as they are and only removes structural overhead, so this target is not reachable in Lossless mode. Switch to Smart image optimization for large embedded photos, or Rasterize pages for scans (text will stop being selectable).`;
  } else if (mode === 'smart') {
    why = input.imageOptimizationSkipped
      ? `${shortfallText} Image re-encoding is not available in this browser, so only lossless cleanup ran. Use a current browser or try Rasterize pages; this target is not realistic here without image optimization.`
      : `${shortfallText} The embedded images were optimized to the strongest safe level for this mode. The remaining bytes are text, fonts, vectors or already-compressed images that this mode keeps intact, so this target is not realistic for this document in Smart mode. Rasterize pages can reduce it further, but text will stop being selectable.`;
  } else {
    const pageNote = input.maxRasterPages && pageCount > input.maxRasterPages
      ? ` Raster mode is limited to ${input.maxRasterPages} pages on this device to prevent memory problems.`
      : '';
    why = `${shortfallText} Every page was rendered at the lowest quality allowed for this run${input.rasterDpi ? ` (${input.rasterDpi} DPI)` : ''}.${pageNote} A target this small is not realistic for this document without heavy loss of detail.`;
  }
  warnings.push(`The ${targetLabel} target was not reached. The smallest valid result is ${formatPdfBytes(outputBytes)}.`);
  return {
    targetReached: false,
    reductionPercent: reduction,
    headline: 'Target not reached — smallest valid result',
    explanation: `Original ${formatPdfBytes(originalBytes)} → output ${formatPdfBytes(outputBytes)} (${Math.max(0, reduction)}% smaller). The requested target was ${targetLabel}. ${why}`,
    warnings,
    keptOriginal: false,
    targetLabel,
  };
}

/** Stage ranges used to turn real stage fractions into one overall percentage. */
export const STAGE_RANGES: Record<PdfCompressionStage, [number, number]> = {
  reading: [0, 6],
  analyzing: [6, 14],
  'optimizing-images': [14, 56],
  'compressing-pages': [16, 82],
  building: [82, 90],
  verifying: [90, 100],
  ready: [100, 100],
};

export const STAGE_LABELS: Record<PdfCompressionStage, string> = {
  reading: 'Reading document',
  analyzing: 'Analyzing PDF',
  'optimizing-images': 'Optimizing images',
  'compressing-pages': 'Compressing pages',
  building: 'Building output',
  verifying: 'Verifying PDF',
  ready: 'Ready to download',
};

/**
 * Overall percent for a stage event. Returns null when the stage fraction is
 * unknown so the UI shows an honest indeterminate indicator.
 */
export function overallPercent(progress: PdfStageProgress, mode: PdfCompressionMode): number | null {
  if (progress.stage === 'ready') return 100;
  const [start, end] = mode === 'raster' && (progress.stage === 'analyzing' || progress.stage === 'compressing-pages' || progress.stage === 'building' || progress.stage === 'verifying')
    ? {
        analyzing: [6, 14] as [number, number],
        'compressing-pages': [16, 82] as [number, number],
        building: [82, 90] as [number, number],
        verifying: [90, 100] as [number, number],
      }[progress.stage] || STAGE_RANGES[progress.stage]
    : STAGE_RANGES[progress.stage];
  if (progress.fraction === null || !Number.isFinite(progress.fraction)) return null;
  const clamped = Math.min(1, Math.max(0, progress.fraction));
  const value = start + (end - start) * clamped;
  // Never show 100% before the ready event (which only fires after verification).
  if (progress.stage === 'verifying') return Math.min(99, Math.round(value));
  return Math.round(Math.min(99, value));
}

/** Backwards-compatible target parser used by the legacy PDF tools. */
export function getPdfTargetBytes(value: number, unit: PdfTargetUnit): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const bytes = Math.round(value * (unit === 'MB' ? 1024 * 1024 : 1024));
  return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
}

export interface CompressedPdfChoice {
  bytes: Uint8Array;
  targetReached: boolean;
  keptOriginal: boolean;
}

/** Keep the original whenever a candidate is larger; never misreport a target. */
export function chooseCompressedPdf(
  original: Uint8Array,
  candidate: Uint8Array,
  targetBytes: number,
): CompressedPdfChoice {
  const keptOriginal = candidate.byteLength >= original.byteLength;
  const bytes = keptOriginal ? original : candidate;
  return { bytes, keptOriginal, targetReached: bytes.byteLength <= targetBytes };
}
