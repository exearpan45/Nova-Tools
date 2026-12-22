import assert from 'node:assert/strict';
import {
  fileMatchesAccept,
  formatAcceptedTypes,
  formatFileSize,
  handoffFilesToTool,
  validateFiles,
} from '../src/utils/fileHandoff';

const pdf = { name: 'Report.PDF', type: 'application/pdf', size: 1200 };
const png = { name: 'photo.png', type: 'image/png', size: 500 };
const unknownType = { name: 'scan.pdf', type: '', size: 100 };
const huge = { name: 'big.pdf', type: 'application/pdf', size: 300 * 1024 * 1024 };
const video = { name: 'clip.mp4', type: 'video/mp4', size: 1024 };

// MIME types and extensions.
assert.equal(fileMatchesAccept(pdf, 'application/pdf,.pdf'), true);
assert.equal(fileMatchesAccept(pdf, 'image/*'), false);
assert.equal(fileMatchesAccept(png, 'image/*'), true);
assert.equal(fileMatchesAccept(png, 'image/png,image/jpeg'), true);
assert.equal(fileMatchesAccept(unknownType, '.pdf'), true);
assert.equal(fileMatchesAccept(unknownType, 'application/pdf'), false);
assert.equal(fileMatchesAccept(huge, '*/*'), true);
assert.equal(fileMatchesAccept(png, ''), true);

// Validation separates bad types and oversize files without dropping good files.
const checked = validateFiles([pdf, png, huge, video], 'application/pdf,image/*', 1024 * 1024);
assert.deepEqual(checked.accepted.map((file) => file.name), ['Report.PDF', 'photo.png']);
assert.deepEqual(checked.rejected.map((item) => [item.file.name, item.reason]), [['big.pdf', 'size'], ['clip.mp4', 'type']]);

const wrongType = validateFiles([png], 'application/pdf');
assert.equal(wrongType.accepted.length, 0);
assert.equal(wrongType.rejected[0].reason, 'type');

// Display helpers.
assert.equal(formatAcceptedTypes('application/pdf,.pdf'), 'application/pdf, PDF');
assert.equal(formatAcceptedTypes('image/*'), 'image files');
assert.equal(formatAcceptedTypes('*/*'), 'any file type');
assert.equal(formatFileSize(0), '0 B');
assert.equal(formatFileSize(1024), '1.0 KB');
assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');

// A page with no file inputs reports the missing target instead of pretending.
const noInputs = { querySelectorAll: () => [] } as unknown as ParentNode;
const missing = handoffFilesToTool(noInputs, [pdf as unknown as File]);
assert.equal(missing.noFileInput, true);
assert.equal(missing.assigned, 0);
assert.deepEqual(missing.skipped, ['Report.PDF']);

console.log('File handoff tests passed: 15 assertions.');
