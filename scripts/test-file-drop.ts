import assert from 'node:assert/strict';
import { filterFilesForAccept } from '../src/utils/fileDrop';

const files = [
  { name: 'portrait.png', type: 'image/png' },
  { name: 'scan.PDF', type: 'application/pdf' },
  { name: 'report.csv', type: 'text/csv' },
  { name: 'unknown.bin', type: '' },
];

assert.deepEqual(
  filterFilesForAccept(files, 'image/*'),
  [files[0]],
  'wildcard MIME types should match',
);
assert.deepEqual(
  filterFilesForAccept(files, '.pdf,application/pdf'),
  [files[1]],
  'extensions should be case-insensitive and MIME alternatives should work',
);
assert.deepEqual(
  filterFilesForAccept(files, 'text/csv'),
  [files[2]],
  'exact MIME types should match',
);
assert.deepEqual(
  filterFilesForAccept(files, ''),
  files,
  'an empty accept attribute should allow every file',
);
assert.deepEqual(
  filterFilesForAccept(files, 'image/png,.csv'),
  [files[0], files[2]],
  'multiple accept rules should be treated as alternatives',
);

console.log('File drop accept-filter tests passed (5 cases).');
