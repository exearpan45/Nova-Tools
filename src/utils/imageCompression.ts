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
