/**
 * NOVA PDF Compressor 2.0 — pure planning, estimation, outcome and archive logic.
 * Nothing in this file touches the DOM, so it is covered directly by
 * scripts/test-pdf-compressor-pro.ts.
 */

export type PdfSizeUnit = 'KB' | 'MB';

export type CompressionMode =
  | 'maximum-quality'
  | 'recommended'
  | 'balanced'
  | 'high'
  | 'extreme'
  | 'custom';

export type RasterTone = 'color' | 'grayscale' | 'monochrome';

export interface CompressionSettings {
  mode: CompressionMode;
  /** Keep document title/author/subject/creator metadata in the output. */
  keepMetadata: boolean;
  /** Re-encode embedded JPEG images (image XObjects) at a lower quality. */
  optimizeImages: boolean;
  /** JPEG quality for embedded-image re-encoding, 0.3–0.95. */
  imageQuality: number;
  /** Downscale embedded images whose pixels exceed this density hint. */
  imageMaxDpi: number;
  /** Convert re-encoded images to grayscale. */
  imageGrayscale: boolean;
  /** Allow the page-rasterization fallback (removes selectable text). */
  allowRasterize: boolean;
  /** Starting resolution for rasterization, in DPI (72 DPI = 100%). */
  rasterDpi: number;
  /** Starting JPEG quality for rasterized pages, 0.25–0.9. */
  rasterQuality: number;
  /** Lowest DPI the raster ladder may fall to. */
  rasterMinDpi: number;
  /** Lowest JPEG quality the raster ladder may fall to. */
  rasterMinQuality: number;
  /** Colour treatment for rasterized pages. */
  rasterTone: RasterTone;
}

export const MAX_PDF_BYTES = 150 * 1024 * 1024;
export const MAX_RASTER_PAGES = 80;
export const MAX_BATCH_FILES = 12;
export const MAX_IMAGE_RECOMPRESS = 400;
export const IMAGE_REENCODE_MIN_BYTES = 6 * 1024;

export const TARGET_PRESETS: { label: string; value: number; unit: PdfSizeUnit }[] = [
  { label: '100 KB', value: 100, unit: 'KB' },
  { label: '250 KB', value: 250, unit: 'KB' },
  { label: '500 KB', value: 500, unit: 'KB' },
  { label: '1 MB', value: 1, unit: 'MB' },
  { label: '2 MB', value: 2, unit: 'MB' },
  { label: '5 MB', value: 5, unit: 'MB' },
];

export const COMPRESSION_MODES: { id: CompressionMode; label: string; summary: string }[] = [
  { id: 'maximum-quality', label: 'Maximum quality', summary: 'Restructure the PDF only. Text, images and metadata are untouched.' },
  { id: 'recommended', label: 'Recommended', summary: 'Restructure plus gentle JPEG re-encoding of large embedded photos. Text stays selectable.' },
  { id: 'balanced', label: 'Balanced', summary: 'Stronger JPEG re-encoding and modest downscaling. Text stays selectable.' },
  { id: 'high', label: 'High compression', summary: 'Aggressive image re-encoding, with an optional page-rasterization fallback when a target is set.' },
  { id: 'extreme', label: 'Extreme', summary: 'Rasterizes pages to small grayscale-capable images. Text is no longer selectable.' },
  { id: 'custom', label: 'Custom', summary: 'Set every option yourself.' },
];

const BASE_SETTINGS: CompressionSettings = {
  mode: 'recommended',
  keepMetadata: true,
  optimizeImages: false,
  imageQuality: 0.85,
  imageMaxDpi: 200,
  imageGrayscale: false,
  allowRasterize: false,
  rasterDpi: 150,
  rasterQuality: 0.72,
  rasterMinDpi: 96,
  rasterMinQuality: 0.45,
  rasterTone: 'color',
};

export const MODE_SETTINGS: Record<Exclude<CompressionMode, 'custom'>, CompressionSettings> = {
  'maximum-quality': { ...BASE_SETTINGS, mode: 'maximum-quality' },
  recommended: { ...BASE_SETTINGS, mode: 'recommended', optimizeImages: true, imageQuality: 0.85, imageMaxDpi: 220 },
  balanced: { ...BASE_SETTINGS, mode: 'balanced', optimizeImages: true, imageQuality: 0.72, imageMaxDpi: 150 },
  high: {
    ...BASE_SETTINGS,
    mode: 'high',
    optimizeImages: true,
    imageQuality: 0.6,
    imageMaxDpi: 120,
    allowRasterize: true,
    rasterDpi: 140,
    rasterQuality: 0.66,
    rasterMinDpi: 90,
    rasterMinQuality: 0.42,
  },
  extreme: {
    ...BASE_SETTINGS,
    mode: 'extreme',
    optimizeImages: true,
    imageQuality: 0.5,
    imageMaxDpi: 96,
    imageGrayscale: true,
    allowRasterize: true,
    rasterDpi: 110,
    rasterQuality: 0.56,
    rasterMinDpi: 60,
    rasterMinQuality: 0.3,
    rasterTone: 'grayscale',
  },
};

export const DEFAULT_COMPRESSOR_SETTINGS: CompressionSettings = { ...MODE_SETTINGS.recommended };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Sanitise untrusted or partially-typed settings back into valid ranges. */
export function normalizeSettings(input: Partial<CompressionSettings> | null | undefined): CompressionSettings {
  const mode = input?.mode && (input.mode === 'custom' || input.mode in MODE_SETTINGS) ? input.mode : 'recommended';
  const source = mode === 'custom' ? input ?? {} : { ...MODE_SETTINGS[mode], ...(input ?? {}), mode };
  const tone: RasterTone = source.rasterTone === 'grayscale' || source.rasterTone === 'monochrome' ? source.rasterTone : 'color';
  const rasterMinDpi = clamp(Math.round(Number(source.rasterMinDpi) || 72), 36, 300);
  const rasterDpi = clamp(Math.round(Number(source.rasterDpi) || 150), rasterMinDpi, 300);
  const rasterMinQuality = clamp(Number(source.rasterMinQuality) || 0.4, 0.2, 0.9);
  return {
    mode,
    keepMetadata: source.keepMetadata !== false,
    optimizeImages: Boolean(source.optimizeImages),
    imageQuality: clamp(Number(source.imageQuality) || 0.8, 0.3, 0.95),
    imageMaxDpi: clamp(Math.round(Number(source.imageMaxDpi) || 150), 72, 600),
    imageGrayscale: Boolean(source.imageGrayscale),
    allowRasterize: Boolean(source.allowRasterize),
    rasterDpi,
    rasterQuality: clamp(Number(source.rasterQuality) || 0.7, 0.25, 0.9),
    rasterMinDpi,
    rasterMinQuality: Math.min(rasterMinQuality, clamp(Number(source.rasterQuality) || 0.7, 0.25, 0.9)),
    rasterTone: tone,
  };
}

/* ── Target size ─────────────────────────────────────────────────────────── */

export const TARGET_MIN_BYTES = 8 * 1024;
export const TARGET_MAX_BYTES = 500 * 1024 * 1024;

export function targetBytesFromInput(value: number, unit: PdfSizeUnit): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const bytes = Math.round(value * (unit === 'MB' ? 1024 * 1024 : 1024));
  if (bytes < TARGET_MIN_BYTES || bytes > TARGET_MAX_BYTES) return null;
  return bytes;
}

export function formatBytes(bytes: number, digits = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : digits)} ${units[index]}`;
}

/* ── Document analysis facts ─────────────────────────────────────────────── */

export interface PdfAnalysis {
  fileName: string;
  originalBytes: number;
  pdfVersion: string | null;
  encrypted: boolean;
  pageCount: number;
  /** Distinct page sizes in points, largest first. */
  pageSizes: { width: number; height: number; count: number }[];
  /** Number of embedded image XObjects. */
  imageCount: number;
  /** Raw byte length of embedded image streams (after any stream filter). */
  imageStreamBytes: number;
  /** Number of of those images that are plain JPEG (DCTDecode) we can re-encode. */
  jpegImageCount: number;
  jpegStreamBytes: number;
  fontCount: number;
  /** Total bytes of all non-image content streams (page content, fonts, etc). */
  otherStreamBytes: number;
  /** Characters of extractable text found on sampled pages. */
  textCharacters: number;
  /** Pages sampled for text detection. */
  textSampledPages: number;
  hasTextLayer: boolean;
  looksScanned: boolean;
  imageHeavy: boolean;
  /** Human-readable notes derived from the facts above. */
  notes: string[];
}

export function emptyAnalysis(fileName: string, originalBytes: number): PdfAnalysis {
  return {
    fileName,
    originalBytes,
    pdfVersion: null,
    encrypted: false,
    pageCount: 0,
    pageSizes: [],
    imageCount: 0,
    imageStreamBytes: 0,
    jpegImageCount: 0,
    jpegStreamBytes: 0,
    fontCount: 0,
    otherStreamBytes: 0,
    textCharacters: 0,
    textSampledPages: 0,
    hasTextLayer: false,
    looksScanned: false,
    imageHeavy: false,
    notes: [],
  };
}

/** Read the `%PDF-x.y` header without loading a PDF library. */
export function parsePdfVersion(bytes: Uint8Array): string | null {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 16));
  const match = /%PDF-(\d\.\d)/.exec(head);
  return match ? match[1] : null;
}

/** Basic structural validation before handing a file to pdf-lib. */
export function inspectPdfHeader(bytes: Uint8Array): { ok: boolean; reason?: string } {
  if (bytes.byteLength === 0) return { ok: false, reason: 'The file is empty.' };
  if (bytes.byteLength > MAX_PDF_BYTES) {
    return { ok: false, reason: `This file is larger than the ${formatBytes(MAX_PDF_BYTES, 0)} browser-processing limit.` };
  }
  if (!parsePdfVersion(bytes)) {
    return { ok: false, reason: 'This file does not start with a PDF header. It may be renamed or damaged.' };
  }
  const tail = new TextDecoder('latin1').decode(bytes.subarray(Math.max(0, bytes.byteLength - 2048)));
  if (!tail.includes('%%EOF')) {
    return { ok: false, reason: 'This PDF is truncated (no end-of-file marker). Re-download or re-export it and try again.' };
  }
  return { ok: true };
}

/** Derive interpretation flags from raw facts — never invents values. */
export function summarizeAnalysis(analysis: PdfAnalysis): PdfAnalysis {
  const imageShare = analysis.originalBytes > 0 ? analysis.imageStreamBytes / analysis.originalBytes : 0;
  const imageHeavy = analysis.imageCount >= 2 && imageShare >= 0.35;
  const looksScanned =
    analysis.pageCount > 0 &&
    analysis.imageCount >= analysis.pageCount &&
    !analysis.hasTextLayer &&
    imageShare >= 0.5;
  const notes: string[] = [];
  if (looksScanned) {
    notes.push('Every sampled page is a full-page image with no extractable text — this looks like a scanned document. Rasterizing or re-encoding its images gives the biggest savings; text will stay non-selectable either way.');
  } else if (imageHeavy) {
    notes.push(`${Math.round(imageShare * 100)}% of the file is embedded images. Image optimization is where the savings are.`);
  } else if (analysis.hasTextLayer) {
    notes.push('The document is mostly text and vector content. Only lossless restructuring applies unless you allow image re-encoding or rasterization.');
  }
  if (analysis.fontCount > 0) {
    notes.push(`${analysis.fontCount} font object${analysis.fontCount === 1 ? '' : 's'} found. Embedded font subsets can be the largest part of text-only PDFs and are kept intact.`);
  }
  if (analysis.encrypted) {
    notes.push('The PDF is encrypted. Only unencrypted documents can be rewritten by this tool.');
  }
  return { ...analysis, imageHeavy, looksScanned, notes };
}

/* ── Strategy ladder ─────────────────────────────────────────────────────── */

export interface ImageStep {
  quality: number;
  dpiCap: number;
  grayscale: boolean;
}

export interface RasterStep {
  dpi: number;
  quality: number;
  tone: RasterTone;
}

export type StrategyStep =
  | { kind: 'lossless'; id: string; label: string }
  | { kind: 'images'; id: string; label: string; image: ImageStep }
  | { kind: 'raster'; id: string; label: string; raster: RasterStep };

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Ordered list of real passes. The engine tries them from gentlest to
 * strongest and stops as soon as the target is met. The ladder never goes
 * below the settings' quality floors, so "impossible" means "not reachable
 * without unacceptable damage".
 */
export function buildStrategyLadder(settings: CompressionSettings): StrategyStep[] {
  const s = normalizeSettings(settings);
  const steps: StrategyStep[] = [{ kind: 'lossless', id: 'lossless', label: 'Lossless structure optimization' }];

  if (s.optimizeImages) {
    const qualities = Array.from(new Set([s.imageQuality, round2(s.imageQuality * 0.82), round2(Math.max(0.35, s.imageQuality * 0.64))]))
      .filter((q) => q >= 0.3)
      .sort((a, b) => b - a);
    const dpis = Array.from(new Set([s.imageMaxDpi, Math.min(s.imageMaxDpi, 150), Math.min(s.imageMaxDpi, 110), Math.min(s.imageMaxDpi, 84)]))
      .sort((a, b) => b - a);
    // Walk diagonally down the quality × DPI grid so both only ever decrease.
    const pairs: ImageStep[] = [];
    const diagonal = Math.max(qualities.length, dpis.length);
    for (let k = 0; k < diagonal; k += 1) {
      pairs.push({
        quality: qualities[Math.min(k, qualities.length - 1)],
        dpiCap: dpis[Math.min(k, dpis.length - 1)],
        grayscale: s.imageGrayscale,
      });
    }
    // Grayscale versions can be dramatically smaller for photos; add only for lower qualities.
    if (!s.imageGrayscale && qualities.length > 1) {
      pairs.push({ quality: qualities[qualities.length - 1], dpiCap: dpis[dpis.length - 1], grayscale: true });
    }
    const seen = new Set<string>();
    pairs.forEach((image) => {
      const id = `img-q${Math.round(image.quality * 100)}-d${image.dpiCap}${image.grayscale ? '-gray' : ''}`;
      if (seen.has(id)) return;
      seen.add(id);
      steps.push({
        kind: 'images',
        id,
        label: `Re-encode embedded images · quality ${Math.round(image.quality * 100)}% · ≤${image.dpiCap} DPI${image.grayscale ? ' · grayscale' : ''}`,
        image,
      });
    });
  }

  if (s.allowRasterize) {
    const dpis: number[] = [];
    for (let dpi = s.rasterDpi; dpi >= s.rasterMinDpi - 0.5 && dpis.length < 6; dpi = Math.round(dpi * 0.82)) {
      dpis.push(Math.max(s.rasterMinDpi, dpi));
      if (dpi <= s.rasterMinDpi) break;
    }
    if (dpis.length === 0) dpis.push(s.rasterMinDpi);
    const qualities: number[] = [];
    for (let q = s.rasterQuality; q >= s.rasterMinQuality - 0.005 && qualities.length < 5; q -= 0.12) {
      qualities.push(round2(Math.max(s.rasterMinQuality, q)));
    }
    if (qualities.length === 0) qualities.push(s.rasterMinQuality);

    let first = true;
    dpis.forEach((dpi, dpiIndex) => {
      qualities.forEach((quality, qualityIndex) => {
        // First row: start DPI through every quality. Later rows: diagonal to limit attempts.
        if (!first && Math.abs(qualityIndex - dpiIndex) > 1) return;
        steps.push({
          kind: 'raster',
          id: `raster-d${dpi}-q${Math.round(quality * 100)}-${s.rasterTone}`,
          label: `Rasterize pages · ${dpi} DPI · JPEG ${Math.round(quality * 100)}% · ${s.rasterTone}`,
          raster: { dpi, quality, tone: s.rasterTone },
        });
      });
      first = false;
    });
  }

  return steps;
}

/* ── Honest size estimation ──────────────────────────────────────────────── */

export interface SizeEstimate {
  /** Rough lower bound the chosen settings could plausibly reach. */
  floorBytes: number;
  /** Rough typical output for the chosen settings. */
  typicalBytes: number;
  /** Whether an estimate can be given at all. */
  available: boolean;
  basis: string;
}

export function estimateOutputSize(analysis: PdfAnalysis, settings: CompressionSettings): SizeEstimate {
  const s = normalizeSettings(settings);
  const original = analysis.originalBytes;
  if (original <= 0 || analysis.pageCount <= 0) {
    return { floorBytes: 0, typicalBytes: 0, available: false, basis: 'Analyze the document first.' };
  }
  const nonImage = Math.max(0, original - analysis.imageStreamBytes);
  const images = Math.min(analysis.imageStreamBytes, original);
  // Perceptual JPEG rules of thumb applied to *measured* image bytes:
  // re-encode scale ≈ quality² (plus grayscale ~0.65×), raster floor ≈ 2% of image bytes per pass.
  let floor = original * 0.92; // lossless restructuring is modest
  let typical = original * 0.95;
  if (s.optimizeImages && images > 0) {
    const q = s.imageQuality;
    const imageFloor = images * Math.max(0.08, q * q * 0.45) * (s.imageGrayscale ? 0.65 : 1);
    floor = Math.min(floor, nonImage * 0.95 + imageFloor);
    typical = Math.min(typical, nonImage * 0.97 + images * Math.min(0.92, q * q * 0.85) * (s.imageGrayscale ? 0.7 : 1));
  }
  if (s.allowRasterize) {
    const minPixels = Math.pow(s.rasterMinDpi / 144, 2); // relative to a 2×-scale render
    const floorRaster = original * Math.max(0.03, minPixels * (s.rasterTone === 'color' ? 0.5 : 0.22) * Math.max(0.2, s.rasterMinQuality));
    floor = Math.min(floor, floorRaster);
    typical = Math.min(typical, original * 0.35);
  }
  const clampedFloor = Math.max(4096, Math.round(Math.min(floor, original)));
  const clampedTypical = Math.max(clampedFloor, Math.round(Math.min(typical, original)));
  return {
    floorBytes: clampedFloor,
    typicalBytes: clampedTypical,
    available: true,
    basis: 'Rough estimate from measured image and non-image byte shares; the real result depends on document content.',
  };
}

export type TargetAssessment = 'already-met' | 'likely' | 'stretch' | 'unlikely';

export function assessTarget(targetBytes: number | null, analysis: PdfAnalysis, settings: CompressionSettings): { level: TargetAssessment; message: string } {
  if (targetBytes === null) {
    return { level: 'likely', message: 'No target set. The compressor will apply the chosen settings and keep whichever valid result is smallest.' };
  }
  if (analysis.originalBytes <= targetBytes) {
    return { level: 'already-met', message: `The original is already ${formatBytes(analysis.originalBytes)} — under your ${formatBytes(targetBytes)} target. It will be optimized further only if that shrinks it without crossing your settings.` };
  }
  const estimate = estimateOutputSize(analysis, settings);
  if (!estimate.available) return { level: 'likely', message: 'Target will be assessed after analysis.' };
  if (targetBytes >= estimate.typicalBytes) {
    return { level: 'likely', message: `Likely achievable with these settings (rough typical result ≈ ${formatBytes(estimate.typicalBytes)}).` };
  }
  if (targetBytes >= estimate.floorBytes) {
    return { level: 'stretch', message: `A stretch target: likely needs the stronger passes (rough floor ≈ ${formatBytes(estimate.floorBytes)}). The engine will retry through the full ladder.` };
  }
  const hint = !normalizeSettings(settings).allowRasterize && analysis.imageCount > 0
    ? ' Enabling page rasterization or a stronger mode gives the engine more room.'
    : ' Consider a higher target or a stronger mode.';
  return { level: 'unlikely', message: `Likely not achievable without heavy quality loss (rough floor ≈ ${formatBytes(estimate.floorBytes)} for these settings).${hint}` };
}

/* ── Outcome evaluation ──────────────────────────────────────────────────── */

export type OutcomeStatus = 'target-met' | 'partial' | 'not-achievable' | 'already-small';

export interface OutcomeInput {
  originalBytes: number;
  outputBytes: number;
  targetBytes: number | null;
  keptOriginal: boolean;
  textPreserved: boolean;
  attempts: number;
  rasterizeAllowed?: boolean;
}

export interface CompressionOutcome {
  originalBytes: number;
  outputBytes: number;
  savedBytes: number;
  savedPercent: number;
  keptOriginal: boolean;
  targetBytes: number | null;
  status: OutcomeStatus;
  targetReached: boolean;
  percentOfTarget: number | null;
  differenceBytes: number | null;
  textPreserved: boolean;
  attempts: number;
  headline: string;
  detail: string;
}

export function evaluateOutcome(input: OutcomeInput): CompressionOutcome {
  const { originalBytes, outputBytes, targetBytes, keptOriginal, textPreserved, attempts, rasterizeAllowed } = input;
  const savedBytes = originalBytes - outputBytes;
  const savedPercent = originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 1000) / 10 : 0;
  const targetReached = targetBytes !== null && outputBytes <= targetBytes;
  const percentOfTarget = targetBytes !== null && targetBytes > 0 ? Math.round((outputBytes / targetBytes) * 1000) / 10 : null;
  const differenceBytes = targetBytes !== null ? outputBytes - targetBytes : null;

  let status: OutcomeStatus;
  if (targetBytes === null) {
    status = keptOriginal || savedBytes <= 0 ? 'already-small' : 'partial';
  } else if (targetReached) {
    status = 'target-met';
  } else if (outputBytes < originalBytes) {
    status = 'partial';
  } else {
    status = 'not-achievable';
  }

  let headline: string;
  let detail: string;
  if (status === 'target-met') {
    headline = 'Target achieved';
    detail = `Output is ${formatBytes(outputBytes)}, ${formatBytes(Math.abs(differenceBytes ?? 0))} ${(differenceBytes ?? 0) <= 0 ? 'under' : 'over'} your ${formatBytes(targetBytes ?? 0)} target (${percentOfTarget}% of target).`;
  } else if (status === 'partial') {
    headline = targetBytes === null ? 'Compressed' : 'Partial success — target not reached';
    detail = targetBytes === null
      ? `Saved ${formatBytes(savedBytes)} (${savedPercent}% smaller).`
      : `The smallest result the engine could reach within your quality settings is ${formatBytes(outputBytes)} — ${formatBytes(Math.abs(differenceBytes ?? 0))} over the ${formatBytes(targetBytes)} target (${percentOfTarget}% of target). ${rasterizeAllowed === false ? 'Raise the target, pick a stronger mode, or enable rasterization to allow more compression.' : 'Raise the target or pick a stronger mode to allow more compression.'}`;
  } else if (status === 'already-small') {
    headline = targetBytes !== null && targetReached ? 'Already under target' : 'Already well optimized';
    detail = targetBytes !== null && targetReached
      ? `The original is ${formatBytes(originalBytes)}, already under your ${formatBytes(targetBytes)} target. The smaller valid candidate is shown.`
      : `Neither lossless restructuring nor the selected passes made this PDF smaller, so the original ${formatBytes(originalBytes)} file was kept unchanged. Try enabling image optimization or rasterization for image-heavy files.`;
  } else {
    headline = 'Target not achievable with these settings';
    detail = `No pass in the ladder reduced the file below its original ${formatBytes(originalBytes)} within the quality floors, so the original is kept unchanged. The ${formatBytes(targetBytes ?? 0)} target is not reachable without stronger settings.`;
  }
  if (!textPreserved) detail += ' Pages were rasterized, so text is no longer selectable or searchable.';

  return {
    originalBytes, outputBytes, savedBytes, savedPercent, keptOriginal, targetBytes, status, targetReached,
    percentOfTarget, differenceBytes, textPreserved, attempts, headline, detail,
  };
}

/* ── Archive (store-only ZIP, no dependencies) ───────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function uniqueArchiveName(name: string, used: Set<string>): string {
  const safe = name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'document.pdf';
  if (!used.has(safe)) {
    used.add(safe);
    return safe;
  }
  const dot = safe.lastIndexOf('.');
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const ext = dot > 0 ? safe.slice(dot) : '';
  for (let n = 2; n < 10000; n += 1) {
    const candidate = `${stem}-${n}${ext}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return `${stem}-${Date.now()}${ext}`;
}

/** Build a valid uncompressed (store) ZIP archive with UTF-8 file names. */
export function buildZipStore(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const prepared = entries.map((entry) => ({ nameBytes: encoder.encode(entry.name), data: entry.data, crc: crc32(entry.data) }));
  const localSize = prepared.reduce((sum, e) => sum + 30 + e.nameBytes.length + e.data.length, 0);
  const centralSize = prepared.reduce((sum, e) => sum + 46 + e.nameBytes.length, 0);
  const output = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(output.buffer);
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
  const offsets: number[] = [];

  prepared.forEach((entry) => {
    offsets.push(offset);
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 0x0800, true); // UTF-8 names
    view.setUint16(offset + 8, 0, true); // stored
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, entry.crc, true);
    view.setUint32(offset + 18, entry.data.length, true);
    view.setUint32(offset + 22, entry.data.length, true);
    view.setUint16(offset + 26, entry.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true);
    output.set(entry.nameBytes, offset + 30);
    output.set(entry.data, offset + 30 + entry.nameBytes.length);
    offset += 30 + entry.nameBytes.length + entry.data.length;
  });

  const centralStart = offset;
  prepared.forEach((entry, index) => {
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, 0x0800, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, entry.crc, true);
    view.setUint32(offset + 20, entry.data.length, true);
    view.setUint32(offset + 24, entry.data.length, true);
    view.setUint16(offset + 28, entry.nameBytes.length, true);
    view.setUint32(offset + 42, offsets[index], true);
    output.set(entry.nameBytes, offset + 46);
    offset += 46 + entry.nameBytes.length;
  });

  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralSize, true);
  view.setUint32(offset + 16, centralStart, true);
  return output;
}

export function outputFileName(originalName: string): string {
  const stem = originalName.replace(/\.pdf$/i, '') || 'document';
  return `${stem}-compressed.pdf`;
}

/* ── Progress stages ─────────────────────────────────────────────────────── */

export type CompressionStageId =
  | 'loading'
  | 'validating'
  | 'analyzing'
  | 'preparing'
  | 'optimizing'
  | 'generating'
  | 'verifying'
  | 'complete';

export const COMPRESSION_STAGES: { id: CompressionStageId; label: string }[] = [
  { id: 'loading', label: 'Loading file' },
  { id: 'validating', label: 'Validating PDF' },
  { id: 'analyzing', label: 'Analyzing document' },
  { id: 'preparing', label: 'Preparing compression' },
  { id: 'optimizing', label: 'Optimizing images and resources' },
  { id: 'generating', label: 'Generating compressed PDF' },
  { id: 'verifying', label: 'Verifying output' },
  { id: 'complete', label: 'Compression complete' },
];

export interface CompressionProgress {
  stage: CompressionStageId;
  /** 0–1 within the stage, or null when the work cannot be measured. */
  ratio: number | null;
  /** Human readable fact about what is happening right now. */
  detail: string;
  /** Current pass description, e.g. "Pass 3 of 9". */
  pass?: string;
}

export function stageIndex(stage: CompressionStageId): number {
  const index = COMPRESSION_STAGES.findIndex((item) => item.id === stage);
  return index < 0 ? 0 : index;
}
