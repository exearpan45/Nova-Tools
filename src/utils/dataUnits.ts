/**
 * Digital storage conversions shared by the data converter tool.
 *
 * Sizes are kept in bytes using JavaScript numbers. That is exact for whole
 * byte counts up to 2^53 (9,007,199,254,740,992 bytes, about 8 PiB), which
 * covers every integer input up to 8191 PB in the binary base and 9007 PB in
 * the decimal base. Values beyond that are still converted, but are limited
 * by double precision like any other browser calculator.
 */

export const DATA_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const;
export type DataUnit = (typeof DATA_UNITS)[number];

export const DATA_BASES = [1000, 1024] as const;
export type DataBase = (typeof DATA_BASES)[number];

/** Bytes in one unit at the given base, or null for an unknown unit. */
export function toBytes(amount: number, unit: DataUnit, base: DataBase): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const exponent = DATA_UNITS.indexOf(unit);
  if (exponent < 0) return null;
  return amount * Math.pow(base, exponent);
}

/** Convert a byte count into every supported unit at the given base. */
export function convertBytes(bytes: number, base: DataBase): Array<{ unit: DataUnit; value: number }> {
  return DATA_UNITS.map((unit, exponent) => ({
    unit,
    value: bytes / Math.pow(base, exponent),
  }));
}

/**
 * Format a converted value for display.
 *
 * Whole byte counts are shown in full ("1,073,741,824", not the 8-significant
 * -digit "1,073,741,800" the tool used to show). Fractional values keep up to
 * 8 significant digits, with very small non-zero values written in scientific
 * notation instead of rounding to "0".
 */
export function formatDataValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (Number.isInteger(value) && Math.abs(value) < 1e21) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  const rounded = Number(value.toPrecision(8));
  if (rounded === 0 && value !== 0) return value.toExponential(3);
  return rounded.toLocaleString('en-US', { maximumSignificantDigits: 8 });
}
