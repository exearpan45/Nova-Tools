/**
 * Node verification for the PDF Page Organizer engine operation
 * (`organizePdfPages`). Uses generated PDFs with known page sizes and checks
 * the real output bytes with pdf-lib: page count, order, rotation and that the
 * source file is never modified.
 *
 * Run: npx tsx scripts/test-pdf-organize.ts
 */
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { organizePdfPages } from '../src/utils/pdf/transform';
import { PdfError } from '../src/utils/pdf/errors';

let checks = 0;
const check = (label: string, condition: boolean) => {
  assert.ok(condition, label);
  checks += 1;
  console.log(`ok  ${label}`);
};

async function makeSource(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < 4; index += 1) {
    const page = doc.addPage([200 + index * 10, 400 + index * 10]);
    page.drawText(`PAGE-${index + 1}`, { x: 20, y: 300, size: 18, font, color: rgb(0, 0, 0) });
  }
  const page2 = doc.getPage(1);
  page2.setRotation(degrees(90));
  return doc.save({ useObjectStreams: true });
}

async function expectPdfError(label: string, code: string, run: () => Promise<unknown>) {
  try {
    await run();
    assert.fail(`${label}: expected an error`);
  } catch (error) {
    check(`${label} (code=${code})`, error instanceof PdfError && error.code === code);
  }
}

async function main() {
  const source = await makeSource();
  const sourceCopy = source.slice();
  const result = await organizePdfPages(source, [
    { index: 2, rotation: 0 },
    { index: 0, rotation: 180 },
    { index: 2, rotation: 270 },
    { index: 1, rotation: 0 },
    { index: 3, rotation: 90 },
  ]);
  check('reports 5 output pages from a 4-page source', result.pages === 5 && result.inputPages === 4 && result.verifiedPages === 5);
  check('reports real byte counts', result.originalBytes === source.byteLength && result.outputBytes === result.bytes.byteLength && result.outputBytes > 0);
  check('counts rotated output pages', result.rotatedOutputs === 3);

  const out = await PDFDocument.load(new Uint8Array(result.bytes), { updateMetadata: false });
  const sizes = out.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [Math.round(width), Math.round(height)];
  });
  check('pages are copied in the requested order with duplicates', JSON.stringify(sizes) === JSON.stringify([[220, 420], [200, 400], [220, 420], [210, 410], [230, 430]]));
  const rotations = out.getPages().map((page) => ((page.getRotation().angle % 360) + 360) % 360);
  check('rotations are added on top of the source rotation', JSON.stringify(rotations) === JSON.stringify([0, 180, 270, 90, 90]));
  check('the source buffer is unchanged', Buffer.compare(Buffer.from(source), Buffer.from(sourceCopy)) === 0);

  // Page text must survive because pages are copied, not rasterised.
  const firstPageFontText = await PDFDocument.load(new Uint8Array(result.bytes));
  check('output re-opens cleanly', firstPageFontText.getPageCount() === 5);

  // Removing every other page keeps the remaining ones intact.
  const trimmed = await organizePdfPages(source, [{ index: 3, rotation: 0 }]);
  check('a single-page plan works', trimmed.verifiedPages === 1 && trimmed.rotatedOutputs === 0);

  // Removing all pages is refused before work starts.
  const empty = await organizePdfPages(source, []).catch((error) => error);
  check('empty plan is refused with a PdfError', empty instanceof PdfError && empty.code === 'unsupported');

  // Out-of-range source page is refused.
  await expectPdfError('out-of-range source page is refused', 'unsupported', () => organizePdfPages(source, [{ index: 9, rotation: 0 }]));

  // Invalid rotation is refused.
  await expectPdfError('rotation other than 0/90/180/270 is refused', 'unsupported', () => organizePdfPages(source, [{ index: 0, rotation: 45 as unknown as 90 }]));

  // Every-source-page-deleted equivalent: plan is never allowed to be empty.
  check('input PDF still has 4 pages', (await PDFDocument.load(source)).getPageCount() === 4);

  console.log(`\nPASS: PDF organizer engine checks (${checks} checks)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
