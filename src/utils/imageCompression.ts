export type ImageTargetUnit = 'KB' | 'MB';

/**
 * Parse a user-editable target size without coercing an empty input to 1.
 * Decimal values are supported; incomplete/invalid values return null.
 */
export function getImageTargetBytes(value: string, unit: ImageTargetUnit): number | null {
  const trimmed = value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const bytes = amount * (unit === 'MB' ? 1024 * 1024 : 1024);
  return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
}

/** Default downscale ladder, tried from full resolution downwards. */
export const COMPRESSION_SCALE_STEPS = [1, 0.8, 0.62, 0.46, 0.32] as const;
export const COMPRESSION_QUALITY_FLOOR = 0.15;
export const COMPRESSION_MAX_QUALITY_PROBES = 4;

export interface EncodedImageCandidate {
  size: number;
}

export interface CompressionSearchOptions<T extends EncodedImageCandidate> {
  targetWidth: number;
  targetHeight: number;
  targetBytes: number;
  /** Encoder quality selected by the user, 0..1. */
  baseQuality: number;
  /** False for lossless formats (PNG) whose encoders ignore quality. */
  canAdjustQuality: boolean;
  qualityFloor?: number;
  maxQualityProbes?: number;
  scales?: readonly number[];
  encode: (width: number, height: number, quality: number) => Promise<T | null>;
}

export interface CompressionSearchResult<T> {
  best: T;
  /** Output dimensions before any 90°/270° rotation swap. */
  width: number;
  height: number;
  quality: number;
  scale: number;
  targetReached: boolean;
  attempts: number;
  scalesTried: number;
}

interface SearchAttempt<T> {
  candidate: T;
  width: number;
  height: number;
  quality: number;
  scale: number;
}

function clampQuality(value: number): number {
  if (!Number.isFinite(value)) return 0.1;
  return Math.min(1, Math.max(0.05, value));
}

function scaledDimension(target: number, scale: number): number {
  return Math.max(1, Math.round(Math.max(1, target) * scale));
}

/**
 * Search for the smallest encoded candidate that meets `targetBytes`.
 *
 * Scale is tried from largest to smallest, and at the first scale that can
 * meet the target the quality is binary-searched between the quality floor
 * and the user's base quality. That keeps the largest resolution that fits
 * and the highest quality that fits it, within a bounded number of encodes:
 * at most two probes to check a scale plus `maxQualityProbes` refinement
 * probes for the scale that succeeds. Formats whose encoders ignore quality
 * are encoded at most once per scale.
 *
 * Returns null only when the encoder produced no usable candidate at all.
 * When the target is unreachable, `best` is the smallest candidate found and
 * `targetReached` is false.
 */
export async function searchImageCompression<T extends EncodedImageCandidate>(
  options: CompressionSearchOptions<T>,
): Promise<CompressionSearchResult<T> | null> {
  const baseQuality = clampQuality(options.baseQuality);
  const qualityFloor = clampQuality(Math.min(options.qualityFloor ?? COMPRESSION_QUALITY_FLOOR, baseQuality));
  const maxProbes = Math.max(0, Math.floor(options.maxQualityProbes ?? COMPRESSION_MAX_QUALITY_PROBES));
  const requestedScales = options.scales && options.scales.length > 0 ? options.scales : COMPRESSION_SCALE_STEPS;
  const scales = requestedScales.filter((scale) => Number.isFinite(scale) && scale > 0);
  if (scales.length === 0) return null;

  const targetBytes = options.targetBytes;
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) return null;

  const holder: { smallest: SearchAttempt<T> | null } = { smallest: null };
  let attempts = 0;
  let scalesTried = 0;

  const result = (attempt: SearchAttempt<T>, targetReached: boolean): CompressionSearchResult<T> => ({
    best: attempt.candidate,
    width: attempt.width,
    height: attempt.height,
    quality: attempt.quality,
    scale: attempt.scale,
    targetReached,
    attempts,
    scalesTried,
  });

  for (const scale of scales) {
    scalesTried += 1;
    const width = scaledDimension(options.targetWidth, scale);
    const height = scaledDimension(options.targetHeight, scale);

    const encodeAt = async (qualityValue: number): Promise<SearchAttempt<T> | null> => {
      attempts += 1;
      const candidate = await options.encode(width, height, qualityValue);
      if (!candidate || !Number.isFinite(candidate.size) || candidate.size <= 0) return null;
      const attempt: SearchAttempt<T> = { candidate, width, height, quality: qualityValue, scale };
      if (!holder.smallest || candidate.size < holder.smallest.candidate.size) holder.smallest = attempt;
      return attempt;
    };

    const top = await encodeAt(baseQuality);
    if (top && top.candidate.size <= targetBytes) return result(top, true);
    if (!options.canAdjustQuality || maxProbes === 0 || baseQuality - qualityFloor <= 0.005) continue;

    // The lowest supported quality is the last chance for this scale.
    const floor = await encodeAt(qualityFloor);
    if (!floor || floor.candidate.size > targetBytes) continue;

    // Quality floor fits, user's base quality does not: find the highest
    // quality in between that still fits.
    let low = qualityFloor;
    let high = baseQuality;
    let bestAtScale = floor;
    let probes = maxProbes;
    while (probes > 0 && high - low > 0.005) {
      probes -= 1;
      const mid = Math.round(((low + high) / 2) * 1000) / 1000;
      if (mid <= low || mid >= high) break;
      const attempt = await encodeAt(mid);
      if (attempt && attempt.candidate.size <= targetBytes) {
        bestAtScale = attempt;
        low = mid;
      } else {
        high = mid;
      }
    }
    return result(bestAtScale, true);
  }

  const smallest = holder.smallest;
  if (!smallest) return null;
  return result(smallest, smallest.candidate.size <= targetBytes);
}
