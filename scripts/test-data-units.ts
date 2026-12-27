/**
 * Regression checks for digital storage conversions and display formatting.
 * Run: npx tsx scripts/test-data-units.ts
 */
import { DATA_UNITS, convertBytes, formatDataValue, toBytes, type DataBase } from '../src/utils/dataUnits';

let failures = 0;
const check = (label: string, run: () => void) => {
  try {
    run();
    console.log('ok   ' + label);
  } catch (error) {
    failures += 1;
    console.error('FAIL ' + label + ': ' + (error as Error).message);
  }
};

const equal = (actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
};

const almost = (actual: number, expected: number, tolerance = 1e-9) => {
  if (!(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)))) {
    throw new Error(`expected about ${expected}, got ${actual}`);
  }
};

check('1 GB is 1,073,741,824 bytes in binary and 1,000,000,000 in decimal', () => {
  equal(toBytes(1, 'GB', 1024), 1073741824);
  equal(toBytes(1, 'GB', 1000), 1000000000);
});

check('converts a binary gigabyte into every unit exactly', () => {
  const values = Object.fromEntries(convertBytes(1073741824, 1024).map((row) => [row.unit, row.value]));
  equal(values, {
    B: 1073741824,
    KB: 1048576,
    MB: 1024,
    GB: 1,
    TB: 1 / 1024,
    PB: 1 / 1048576,
  });
});

check('converts a decimal gigabyte into every unit', () => {
  const values = Object.fromEntries(convertBytes(1000000000, 1000).map((row) => [row.unit, row.value]));
  equal(values, {
    B: 1000000000,
    KB: 1000000,
    MB: 1000,
    GB: 1,
    TB: 0.001,
    PB: 0.000001,
  });
});

check('1024 TB in binary is exactly 1 PB', () => {
  const bytes = toBytes(1024, 'TB', 1024) as number;
  equal(bytes, 1125899906842624);
  const values = Object.fromEntries(convertBytes(bytes, 1024).map((row) => [row.unit, row.value]));
  equal(values.PB, 1);
  equal(values.B, 1125899906842624);
});

check('round-trips every unit through bytes at both bases', () => {
  for (const base of [1000, 1024] as DataBase[]) {
    for (const unit of DATA_UNITS) {
      for (const amount of [0, 1, 7, 250, 1024]) {
        const bytes = toBytes(amount, unit, base) as number;
        const back = convertBytes(bytes, base).find((row) => row.unit === unit)?.value as number;
        almost(back, amount);
      }
    }
  }
});

check('rejects negative, non-numeric and unknown-unit input', () => {
  equal(toBytes(-1, 'KB', 1024), null);
  equal(toBytes(Number.NaN, 'KB', 1024), null);
  equal(toBytes(Number.POSITIVE_INFINITY, 'KB', 1024), null);
  equal(toBytes(1, 'XB' as never, 1024), null);
});

check('small values survive formatting without rounding to zero', () => {
  equal(formatDataValue(1), '1');
  equal(formatDataValue(0), '0');
  equal(formatDataValue(1024 / 1048576), '0.0009765625');
  equal(formatDataValue(1e-9), '0.000000001');
  equal(formatDataValue(1 / 3), '0.33333333');
});

check('large whole byte counts are shown exactly (regression)', () => {
  // The tool used to show "1,073,741,800" because it rounded every value to
  // 8 significant digits before formatting.
  equal(formatDataValue(1073741824), '1,073,741,824');
  equal(formatDataValue(1000000000), '1,000,000,000');
  equal(formatDataValue(1125899906842624), '1,125,899,906,842,624');
  const shown = formatDataValue(toBytes(1, 'GB', 1024) as number);
  if (shown.includes('1,073,741,800')) throw new Error('8-digit rounding came back: ' + shown);
});

check('formats the converted rows of 1 GB (binary) the way the UI shows them', () => {
  const rows = convertBytes(toBytes(1, 'GB', 1024) as number, 1024).map((row) => [row.unit, formatDataValue(row.value)]);
  equal(rows, [
    ['B', '1,073,741,824'],
    ['KB', '1,048,576'],
    ['MB', '1,024'],
    ['GB', '1'],
    ['TB', '0.0009765625'],
    ['PB', '0.00000095367432'],
  ]);
});

check('formats the converted rows of 1 GB (decimal)', () => {
  const rows = convertBytes(toBytes(1, 'GB', 1000) as number, 1000).map((row) => [row.unit, formatDataValue(row.value)]);
  equal(rows, [
    ['B', '1,000,000,000'],
    ['KB', '1,000,000'],
    ['MB', '1,000'],
    ['GB', '1'],
    ['TB', '0.001'],
    ['PB', '0.000001'],
  ]);
});

check('non-finite values format to an empty string', () => {
  equal(formatDataValue(Number.NaN), '');
  equal(formatDataValue(Number.POSITIVE_INFINITY), '');
});

if (failures > 0) {
  console.error(`\n${failures} data unit check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: data unit conversions and formatting behave as expected.');
