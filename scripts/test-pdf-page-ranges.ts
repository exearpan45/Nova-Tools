import assert from 'node:assert/strict';
import { parsePdfPageRanges } from '../src/utils/pdfPageRanges';

const validCases: Array<[string, number, number[]]> = [
  ['1', 1, [0]],
  ['1, 3, 5-7', 8, [0, 2, 4, 5, 6]],
  [' 2 - 4, 4, 6 ', 6, [1, 2, 3, 5]],
  ['3, 1', 3, [0, 2]],
];

for (const [input, pageCount, expected] of validCases) {
  assert.deepEqual(parsePdfPageRanges(input, pageCount), expected, `valid range: ${input}`);
}

const invalidCases: Array<[string, number]> = [
  ['', 3],
  ['1,,2', 3],
  ['0', 3],
  ['1-0', 3],
  ['3-2', 3],
  ['1-4', 3],
  ['1, 9', 3],
  ['1;2', 3],
  ['abc', 3],
];

for (const [input, pageCount] of invalidCases) {
  assert.throws(() => parsePdfPageRanges(input, pageCount), undefined, `invalid range: ${input}`);
}

assert.throws(() => parsePdfPageRanges('1', 0), /does not contain any pages/);
console.log(`PDF page-range tests passed: ${validCases.length} valid and ${invalidCases.length + 1} invalid cases.`);
