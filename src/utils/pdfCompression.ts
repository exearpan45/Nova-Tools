export type PdfTargetUnit = 'KB' | 'MB';

/**
 * Parse a PDF compression target into bytes. Unlike the old handler, invalid
 * or non-positive values return null instead of being coerced to 1 KB.
 */
export function getPdfTargetBytes(value: number, unit: PdfTargetUnit): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const bytes = value * (unit === 'MB' ? 1024 * 1024 : 1024);
  return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
}

export interface PdfCompressionChoice {
  bytes: Uint8Array;
  keptOriginal: boolean;
  targetReached: boolean;
}

/**
 * Pick the smaller of the original PDF and a freshly encoded candidate.
 * A compression attempt that does not reduce file size is discarded, so the
 * tool never hands back a larger file labelled as compressed.
 */
export function chooseCompressedPdf(
  originalBytes: Uint8Array,
  candidateBytes: Uint8Array,
  targetBytes: number,
): PdfCompressionChoice {
  if (candidateBytes.byteLength >= originalBytes.byteLength) {
    return {
      bytes: originalBytes,
      keptOriginal: true,
      targetReached: originalBytes.byteLength <= targetBytes,
    };
  }
  return {
    bytes: candidateBytes,
    keptOriginal: false,
    targetReached: candidateBytes.byteLength <= targetBytes,
  };
}
