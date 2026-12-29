/**
 * Node tests for the core PDF operations: merge, extract, delete, rotate,
 * split and images-to-PDF. Every output is re-opened with pdf-lib and checked
 * against what the operation promised.
 *
 * Run: npx tsx scripts/test-pdf-transform.ts
 */
import { PDFDocument, degrees } from 'pdf-lib';
import sharp from 'sharp';
import { mergePdfs, editPdfPages, splitPdf, imagesToPdf, sniffImageKind, readJpegOrientation } from '../src/utils/pdf/transform';
import { isAbortError } from '../src/utils/pdf/errors';
import type { PdfProgress } from '../src/utils/pdf/types';

let failures = 0;
let checks = 0;

function check(name: string, ok: boolean, detail = ''): void {
  checks += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
}

function buf(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

/** A PDF whose page i has size (100 + 10*i) x (200 + 10*i), so pages are identifiable. */
async function sizedPdf(tag: number, pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    doc.addPage([100 + tag * 50 + i * 10, 200 + tag * 50 + i * 10]);
  }
  return doc.save();
}

async function sizesOf(bytes: Uint8Array | ArrayBuffer): Promise<number[][]> {
  const doc = await PDFDocument.load(new Uint8Array(bytes));
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [Math.round(width), Math.round(height)];
  });
}

async function expectReject(promise: Promise<unknown>): Promise<{ code?: string; message?: string } | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as { code?: string; message?: string };
  }
}

async function main(): Promise<void> {
  /* --------------------------------- merge --------------------------------- */
  const a = await sizedPdf(0, 2); // pages (100,200) (110,210)
  const b = await sizedPdf(1, 1); // page  (150,250)
  const c = await sizedPdf(2, 3); // pages (200,300) (210,310) (220,320)
  const mergeProgress: PdfProgress[] = [];
  const merged = await mergePdfs(
    [{ name: 'a.pdf', bytes: buf(a) }, { name: 'b.pdf', bytes: buf(b) }, { name: 'c.pdf', bytes: buf(c) }],
    { onProgress: (p) => mergeProgress.push(p) },
  );
  const mergedSizes = await sizesOf(merged.bytes);
  check('merge keeps file order and all pages', JSON.stringify(mergedSizes) === JSON.stringify([[100, 200], [110, 210], [150, 250], [200, 300], [210, 310], [220, 320]]), `pages=${merged.pages}, verified=${merged.verifiedPages}`);
  check('merge reports verified pages, counts and sizes', merged.verifiedPages === 6 && merged.pages === 6 && merged.fileCount === 3 && merged.originalBytes === a.byteLength + b.byteLength + c.byteLength && merged.outputBytes === merged.bytes.byteLength);
  check('merge reports rising progress with a final verify step', mergeProgress.length >= 5 && mergeProgress.every((p, i) => i === 0 || (p.percent ?? 0) >= (mergeProgress[i - 1].percent ?? 0)) && mergeProgress[mergeProgress.length - 1].phase === 'verify', mergeProgress.map((p) => p.percent).join(','));

  const oneFile = await expectReject(mergePdfs([{ name: 'a.pdf', bytes: buf(a) }]));
  check('merge rejects a single file', oneFile?.code === 'unsupported', String(oneFile?.message));
  const badSecond = await expectReject(mergePdfs([{ name: 'a.pdf', bytes: buf(a) }, { name: 'notes.txt', bytes: buf(new TextEncoder().encode('hello')) }]));
  check('merge names the bad file and explains it is not a PDF', badSecond?.code === 'not-pdf' && /notes\.txt/.test(String(badSecond?.message)) && /not a PDF/.test(String(badSecond?.message)), String(badSecond?.message));
  // A truncated PDF (header intact, body cut off) must be reported as damaged with the file name.
  const truncated = a.slice(0, Math.floor(a.length / 3));
  const broken = await expectReject(mergePdfs([{ name: 'a.pdf', bytes: buf(a) }, { name: 'cut-off.pdf', bytes: buf(truncated) }]));
  check('merge rejects a damaged PDF and names it', (broken?.code === 'damaged' || broken?.code === 'empty') && /cut-off\.pdf/.test(String(broken?.message)), `${broken?.code}: ${broken?.message}`);
  const mergeAbort = new AbortController();
  mergeAbort.abort();
  const aborted = await expectReject(mergePdfs([{ name: 'a.pdf', bytes: buf(a) }, { name: 'b.pdf', bytes: buf(b) }], { signal: mergeAbort.signal }));
  check('merge honours cancellation', isAbortError(aborted), String(aborted?.code));

  /* -------------------------- extract / delete / rotate --------------------- */
  const four = await sizedPdf(0, 4); // sizes (100,200) (110,210) (120,220) (130,230)
  const extracted = await editPdfPages(four, { mode: 'extract', pages: [3, 0, 3 - 2] });
  check('extract keeps the requested page order', JSON.stringify(await sizesOf(extracted.bytes)) === JSON.stringify([[130, 230], [100, 200], [110, 210]]) && extracted.pages === 3 && extracted.verifiedPages === 3 && extracted.inputPages === 4, JSON.stringify(extracted.touchedPages));
  const extractBad = await expectReject(editPdfPages(four, { mode: 'extract', pages: [0, 9] }));
  check('extract rejects an out-of-range page with a clear message', extractBad?.code === 'unsupported' && /outside the document \(1-4\)/.test(String(extractBad?.message)), String(extractBad?.message));
  const extractDup = await expectReject(editPdfPages(four, { mode: 'extract', pages: [1, 1] }));
  check('extract rejects a duplicated page', extractDup?.code === 'unsupported' && /more than once/.test(String(extractDup?.message)));

  const deleted = await editPdfPages(four, { mode: 'delete', pages: [3, 1] });
  check('delete removes only the selected pages and keeps the rest in order', JSON.stringify(await sizesOf(deleted.bytes)) === JSON.stringify([[100, 200], [120, 220]]) && deleted.pages === 2 && deleted.verifiedPages === 2 && JSON.stringify(deleted.touchedPages) === '[1,3]', `pages=${deleted.pages}`);
  const deleteAll = await expectReject(editPdfPages(four, { mode: 'delete', pages: [0, 1, 2, 3] }));
  check('delete refuses to remove every page', deleteAll?.code === 'unsupported' && /at least one page/.test(String(deleteAll?.message)), String(deleteAll?.message));

  // Give page 2 an existing rotation of 270°: adding 90° should wrap to 0°, page 1 must stay untouched.
  const pre = await PDFDocument.load(four);
  pre.getPage(1).setRotation(degrees(270));
  const rotatedSource = await pre.save();
  const rotated = await editPdfPages(rotatedSource, { mode: 'rotate', pages: [1, 2], angle: 90 });
  const rotatedDoc = await PDFDocument.load(rotated.bytes);
  const rotations = rotatedDoc.getPages().map((page) => ((page.getRotation().angle % 360) + 360) % 360);
  const sizesAfterRotate = await sizesOf(rotated.bytes);
  check('rotate adds the angle with wrap-around and leaves other pages alone', JSON.stringify(rotations) === '[0,0,90,0]' && JSON.stringify(sizesAfterRotate) === JSON.stringify([[100, 200], [110, 210], [120, 220], [130, 230]]) && rotated.verifiedPages === 4 && JSON.stringify(rotated.touchedPages) === '[1,2]', `rotations=${JSON.stringify(rotations)}`);
  const badAngle = await expectReject(editPdfPages(four, { mode: 'rotate', pages: [0], angle: 45 }));
  check('rotate rejects angles other than 90/180/270', badAngle?.code === 'unsupported', String(badAngle?.message));

  const fourAfter = await sizesOf(four);
  check('the source document is not modified by edits', JSON.stringify(fourAfter) === JSON.stringify([[100, 200], [110, 210], [120, 220], [130, 230]]));

  /* --------------------------------- split --------------------------------- */
  const splitProgress: PdfProgress[] = [];
  const split = await splitPdf(four, [{ name: 'first.pdf', pages: [0] }, { name: '../evil/name', pages: [2, 3] }, { name: 'reordered.pdf', pages: [1, 0] }], { onProgress: (p) => splitProgress.push(p) });
  const splitSizes = await Promise.all(split.outputs.map((output) => sizesOf(output.bytes)));
  check('split writes one verified file per group', split.outputs.length === 3 && split.verifiedPages === 5 && split.outputs[0].pages === 1 && split.outputs[1].pages === 2 && JSON.stringify(splitSizes[0]) === JSON.stringify([[100, 200]]) && JSON.stringify(splitSizes[1]) === JSON.stringify([[120, 220], [130, 230]]) && JSON.stringify(splitSizes[2]) === JSON.stringify([[110, 210], [100, 200]]), `verified=${split.verifiedPages}`);
  check('split keeps output names safe and .pdf-suffixed', split.outputs[0].name === 'first.pdf' && !split.outputs[1].name.includes('/') && split.outputs[1].name.endsWith('.pdf') && split.outputs[2].name === 'reordered.pdf', split.outputs.map((o) => o.name).join(' | '));
  check('split reports per-file progress ending in verify', splitProgress.some((p) => /file 2 of 3/.test(p.message)) && splitProgress[splitProgress.length - 1].phase === 'verify');
  const splitEmpty = await expectReject(splitPdf(four, []));
  check('split rejects an empty plan', splitEmpty?.code === 'unsupported');

  /* ------------------------------ images to PDF ----------------------------- */
  const png = await sharp({ create: { width: 64, height: 32, channels: 3, background: { r: 200, g: 40, b: 40 } } }).png().toBuffer();
  const jpgUpright = await sharp({ create: { width: 80, height: 40, channels: 3, background: { r: 20, g: 120, b: 220 } } }).jpeg({ quality: 80 }).toBuffer();
  const jpgSideways = await sharp({ create: { width: 96, height: 48, channels: 3, background: { r: 30, g: 180, b: 90 } } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const webp = await sharp({ create: { width: 70, height: 50, channels: 3, background: { r: 90, g: 90, b: 90 } } }).webp().toBuffer();
  const gif = await sharp({ create: { width: 50, height: 50, channels: 3, background: { r: 10, g: 10, b: 10 } } }).gif().toBuffer();

  check('image sniffing uses magic bytes, not names', sniffImageKind(new Uint8Array(png)) === 'png' && sniffImageKind(new Uint8Array(jpgUpright)) === 'jpeg' && sniffImageKind(new Uint8Array(webp)) === 'webp' && sniffImageKind(new Uint8Array(gif)) === 'gif' && sniffImageKind(new Uint8Array([1, 2, 3, 4])) === 'unknown');
  check('EXIF orientation is read from the JPEG', readJpegOrientation(new Uint8Array(jpgSideways)) === 6 && readJpegOrientation(new Uint8Array(jpgUpright)) === 1, `sideways=${readJpegOrientation(new Uint8Array(jpgSideways))}`);

  const imgProgress: PdfProgress[] = [];
  const original = await imagesToPdf({ images: [{ name: 'one.png', bytes: buf(png) }, { name: 'two.jpg', bytes: buf(jpgUpright) }], pageSize: 'original', orientation: 'auto', marginPt: 0, quality: 0.85 }, { onProgress: (p) => imgProgress.push(p) });
  check('original-size mode keeps 1 px = 1 pt pages (existing behaviour)', JSON.stringify(await sizesOf(original.bytes)) === JSON.stringify([[64, 32], [80, 40]]) && original.pages === 2 && original.verifiedPages === 2 && original.reencoded === 0, JSON.stringify(await sizesOf(original.bytes)));
  check('images job reports per-image progress ending in verify', imgProgress.some((p) => /image 2 of 2/.test(p.message)) && imgProgress[imgProgress.length - 1].phase === 'verify');

  const margined = await imagesToPdf({ images: [{ name: 'one.png', bytes: buf(png) }], pageSize: 'original', orientation: 'auto', marginPt: 18, quality: 0.85 });
  check('original-size mode adds margins around the image page', JSON.stringify(await sizesOf(margined.bytes)) === JSON.stringify([[100, 68]]), JSON.stringify(await sizesOf(margined.bytes)));

  const a4 = await imagesToPdf({ images: [{ name: 'one.png', bytes: buf(png) }, { name: 'tall.jpg', bytes: buf(await sharp({ create: { width: 40, height: 90, channels: 3, background: { r: 1, g: 2, b: 3 } } }).jpeg().toBuffer()) }], pageSize: 'a4', orientation: 'auto', marginPt: 36, quality: 0.85 });
  const a4Sizes = await sizesOf(a4.bytes);
  check('A4 auto orientation: wide image gets landscape, tall image gets portrait', JSON.stringify(a4Sizes.map((s) => s.map((v) => Math.round(v)))) === JSON.stringify([[842, 595], [595, 842]]), JSON.stringify(a4Sizes));

  const letterLandscape = await imagesToPdf({ images: [{ name: 'tall.jpg', bytes: buf(jpgUpright) }], pageSize: 'letter', orientation: 'landscape', marginPt: 18, quality: 0.85 });
  const letterSizes = await sizesOf(letterLandscape.bytes);
  check('Letter landscape forces the orientation', letterSizes.length === 1 && letterSizes[0][0] === 792 && letterSizes[0][1] === 612, JSON.stringify(letterSizes));

  // Decoding (EXIF-rotated JPEG, WebP, GIF, BMP, AVIF) needs the browser's
  // createImageBitmap/OffscreenCanvas. Node has neither, so here we only prove
  // the engine refuses clearly instead of embedding a rotated raw image.
  // scripts/qa/pdf-core-tools-verify.ts checks the real browser behaviour.
  const sideways = await expectReject(imagesToPdf({ images: [{ name: 'IMG_0001.JPG', bytes: buf(jpgSideways) }], pageSize: 'original', orientation: 'auto', marginPt: 0, quality: 0.85 }));
  check('EXIF-rotated JPEG is never embedded raw when the browser cannot decode it', sideways?.code === 'unsupported' && /IMG_0001\.JPG/.test(String(sideways?.message)) && /not a plain JPG or PNG/.test(String(sideways?.message)), String(sideways?.message));
  check('EXIF-rotated JPEG is detected as needing re-encoding', sniffImageKind(new Uint8Array(jpgSideways)) === 'jpeg' && readJpegOrientation(new Uint8Array(jpgSideways)) !== 1);

  const badImage = await expectReject(imagesToPdf({ images: [{ name: 'fake.jpg', bytes: buf(new TextEncoder().encode('not an image at all')) }], pageSize: 'original', orientation: 'auto', marginPt: 0, quality: 0.85 }));
  check('an unrecognised image is rejected by name', badImage?.code === 'not-pdf' && /fake\.jpg/.test(String(badImage?.message)), String(badImage?.message));
  const noImages = await expectReject(imagesToPdf({ images: [], pageSize: 'original', orientation: 'auto', marginPt: 0, quality: 0.85 }));
  check('an empty image list is rejected', noImages?.code === 'unsupported');

  console.log(`\n${checks - failures}/${checks} transform checks passed${failures ? ` — ${failures} FAILED` : ''}.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
