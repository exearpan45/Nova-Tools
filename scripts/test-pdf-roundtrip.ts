/**
 * PDF round-trip checks using the real pdf-lib operations the PDF handlers call:
 * merge order, split/extract page selections, page deletion, page rotation,
 * preserve-text re-save and the no-larger-file compression guarantee.
 *
 * These are algorithm/output checks in Node. They do not replace a browser
 * upload/preview/download check of the React tool pages.
 *
 * Run: npx tsx scripts/test-pdf-roundtrip.ts
 */
import assert from 'node:assert/strict';
import { PDFDocument, RotationTypes } from 'pdf-lib';
import { chooseCompressedPdf, getPdfTargetBytes } from '../src/utils/pdfCompression';
import { parsePdfPageRanges } from '../src/utils/pdfPageRanges';
import { buildSplitGroups } from '../src/utils/pdfSplitPlan';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('ok   ' + label);
};

const sizesOf = (doc: PDFDocument): Array<[number, number]> =>
  doc.getPages().map((page) => [Math.round(page.getWidth()), Math.round(page.getHeight())]);

async function makePdf(sizes: Array<[number, number]>, title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  for (const [width, height] of sizes) {
    const page = doc.addPage([width, height]);
    page.drawText(title, { x: 12, y: 12, size: 8 });
  }
  return doc.save({ useObjectStreams: true });
}

console.log('PDF round-trip tests');

// Merge: replicate the handler's copyPages loop.
const first = await makePdf([[200, 300], [210, 310]], 'first');
const second = await makePdf([[320, 420]], 'second');
{
  const merged = await PDFDocument.create();
  for (const bytes of [first, second]) {
    const doc = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((page) => merged.addPage(page));
  }
  const saved = await merged.save();
  const reopened = await PDFDocument.load(saved);
  ok('merged PDF reopens with all pages', reopened.getPageCount() === 3);
  ok('merged PDF preserves file order and page dimensions', JSON.stringify(sizesOf(reopened)) === JSON.stringify([[200, 300], [210, 310], [320, 420]]));
}

// Split / extract: use the same plan helpers and copyPages flow as the handler.
const fiveSizes: Array<[number, number]> = [[101, 201], [102, 202], [103, 203], [104, 204], [105, 205]];
const five = await makePdf(fiveSizes, 'five');
{
  const source = await PDFDocument.load(five);
  const selected = parsePdfPageRanges('1, 3-4', 5);
  const group = buildSplitGroups(selected, false)[0];
  const target = await PDFDocument.create();
  const copied = await target.copyPages(source, group.indices);
  copied.forEach((page) => target.addPage(page));
  const reopened = await PDFDocument.load(await target.save());
  ok('combined split/extract output has the selected pages', JSON.stringify(sizesOf(reopened)) === JSON.stringify([[101, 201], [103, 203], [104, 204]]));
}
{
  const source = await PDFDocument.load(five);
  const groups = buildSplitGroups(parsePdfPageRanges('2, 5', 5), true);
  const outputs: Array<{ name: string; sizes: Array<[number, number]> }> = [];
  for (const group of groups) {
    const target = await PDFDocument.create();
    const copied = await target.copyPages(source, group.indices);
    copied.forEach((page) => target.addPage(page));
    const reopened = await PDFDocument.load(await target.save());
    outputs.push({ name: group.name, sizes: sizesOf(reopened) });
  }
  ok('separate split mode produces one valid PDF per selected page', outputs.length === 2 && outputs.every((output, index) => output.sizes.length === 1 && output.sizes[0][0] === fiveSizes[[1, 4][index]][0]));
  ok('separate split output keeps the page-based file names', outputs[0].name === 'page-2.pdf' && outputs[1].name === 'page-5.pdf');
}

// Page deletion: replicate highest-index-first removal.
{
  const doc = await PDFDocument.load(five);
  const toDelete = parsePdfPageRanges('2, 4', doc.getPageCount());
  [...toDelete].sort((a, b) => b - a).forEach((index) => doc.removePage(index));
  const reopened = await PDFDocument.load(await doc.save());
  ok('deleting pages 2 and 4 leaves pages 1, 3 and 5 in order', JSON.stringify(sizesOf(reopened)) === JSON.stringify([[101, 201], [103, 203], [105, 205]]));
}

// Rotation: only the selected pages change rotation, dimensions stay intact.
{
  const two = await makePdf([[200, 300], [210, 310]], 'rotate');
  const doc = await PDFDocument.load(two);
  const pages = doc.getPages();
  for (const pageIndex of parsePdfPageRanges('2', pages.length)) {
    const page = pages[pageIndex];
    page.setRotation({ type: RotationTypes.Degrees, angle: (page.getRotation().angle + 90) % 360 });
  }
  const reopened = await PDFDocument.load(await doc.save());
  const rotations = reopened.getPages().map((page) => page.getRotation().angle);
  ok('rotation changes only the selected page', rotations[0] === 0 && rotations[1] === 90);
  ok('rotation leaves page dimensions unchanged', JSON.stringify(sizesOf(reopened)) === JSON.stringify([[200, 300], [210, 310]]));
}

// Preserve-text compression path: load -> save({ useObjectStreams: true }) -> choose smaller.
{
  const original = await makePdf([[200, 300], [300, 400], [400, 500]], 'keep-text');
  const doc = await PDFDocument.load(original);
  const candidate = await doc.save({ useObjectStreams: true });
  const target = Math.floor(original.byteLength * 0.9);
  const choice = chooseCompressedPdf(original, candidate, target);
  const expectedLarger = candidate.byteLength >= original.byteLength;
  ok('preserve-text compressor keeps the original when re-saving does not shrink it', choice.keptOriginal === expectedLarger);
  ok('compressor never returns bytes larger than the original', choice.bytes.byteLength <= original.byteLength);
  ok('targetReached matches the bytes actually returned', choice.targetReached === (choice.bytes.byteLength <= target));
  const reopened = await PDFDocument.load(choice.bytes);
  ok('returned PDF reopens with every page intact', JSON.stringify(sizesOf(reopened)) === JSON.stringify([[200, 300], [300, 400], [400, 500]]));
  ok('preserve-text path keeps the document title', reopened.getTitle() === 'keep-text');
}

// Pure compression-choice boundary cases.
{
  const original = new Uint8Array(1000).fill(1);
  const candidate = new Uint8Array(700).fill(2);
  const smallerFit = chooseCompressedPdf(original, candidate, 800);
  ok('smaller candidate under the target is returned and marked reached', !smallerFit.keptOriginal && smallerFit.targetReached && smallerFit.bytes === candidate);
  const smallerMiss = chooseCompressedPdf(original, candidate, 600);
  ok('smaller candidate above the target is returned but not marked reached', !smallerMiss.keptOriginal && !smallerMiss.targetReached && smallerMiss.bytes === candidate);
  const larger = new Uint8Array(1200).fill(3);
  const largerChoice = chooseCompressedPdf(original, larger, 900);
  ok('larger candidate is discarded in favour of the original', largerChoice.keptOriginal && !largerChoice.targetReached && largerChoice.bytes === original);
  const equal = new Uint8Array(1000).fill(4);
  const equalChoice = chooseCompressedPdf(original, equal, 1000);
  ok('equal-size candidate is discarded in favour of the original', equalChoice.keptOriginal && equalChoice.targetReached && equalChoice.bytes === original);
}

// Target parsing: invalid targets are rejected rather than coerced to 1 KB.
ok('100 KB parses to 102400 bytes', getPdfTargetBytes(100, 'KB') === 102400);
ok('0.5 MB parses to 524288 bytes', getPdfTargetBytes(0.5, 'MB') === 524288);
ok('zero, negative, NaN and infinite targets return null', getPdfTargetBytes(0, 'KB') === null && getPdfTargetBytes(-5, 'KB') === null && getPdfTargetBytes(Number.NaN, 'MB') === null && getPdfTargetBytes(Number.POSITIVE_INFINITY, 'KB') === null);

console.log(`\nPASS: ${checks} PDF round-trip checks passed.`);
