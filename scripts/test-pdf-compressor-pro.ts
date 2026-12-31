/**
 * PDF Compressor 2.0 checks.
 *  - Pure model: target parsing, settings normalisation, strategy ladder, estimation,
 *    target assessment, outcome evaluation, ZIP archive writer, header validation.
 *  - Real pdf-lib passes: lossless restructuring, metadata stripping, page preservation,
 *    output verification.
 * Browser-only passes (embedded JPEG re-encoding, rasterization) are exercised in the
 * preview browser check, not here.
 *
 * Run: npx tsx scripts/test-pdf-compressor-pro.ts
 */
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  DEFAULT_COMPRESSOR_SETTINGS, MODE_SETTINGS, buildStrategyLadder, buildZipStore, crc32, emptyAnalysis,
  estimateOutputSize, evaluateOutcome, formatBytes, inspectPdfHeader, normalizeSettings, outputFileName,
  parsePdfVersion, summarizeAnalysis, targetBytesFromInput, uniqueArchiveName, assessTarget,
  MAX_BATCH_FILES, type PdfAnalysis,
} from '../src/utils/pdfCompressorModel';
import { optimizeLossless, verifyPdfOutput } from '../src/utils/pdfCompressorEngine';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('ok   ' + label);
};
const eq = (label: string, actual: unknown, expected: unknown) => {
  checks += 1;
  assert.deepEqual(actual, expected, `${label} (got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)})`);
  console.log('ok   ' + label);
};

/* ── Target parsing ──────────────────────────────────────────────────────── */
ok('target 0 is rejected', targetBytesFromInput(0, 'KB') === null);
ok('negative target rejected', targetBytesFromInput(-5, 'MB') === null);
ok('NaN target rejected', targetBytesFromInput(Number.NaN, 'KB') === null);
ok('Infinity target rejected', targetBytesFromInput(Infinity, 'MB') === null);
ok('tiny target (1 KB) rejected', targetBytesFromInput(1, 'KB') === null);
eq('500 KB target in bytes', targetBytesFromInput(500, 'KB'), 512000);
eq('1.5 MB target in bytes', targetBytesFromInput(1.5, 'MB'), 1572864);
ok('absurd target (501 MB) rejected', targetBytesFromInput(501, 'MB') === null);
eq('formatBytes 0', formatBytes(0), '0 B');
eq('formatBytes 1024', formatBytes(1024), '1.00 KB');
eq('formatBytes 1.5 MB', formatBytes(1536 * 1024), '1.50 MB');

/* ── Settings normalisation ──────────────────────────────────────────────── */
const norm = normalizeSettings({ mode: 'custom', imageQuality: 5, imageMaxDpi: 9000, rasterDpi: 10, rasterMinDpi: 500, rasterMinQuality: 0.95, rasterQuality: 0.3 });
ok('imageQuality clamped to 0.95', norm.imageQuality === 0.95);
ok('imageMaxDpi clamped to 600', norm.imageMaxDpi === 600);
ok('rasterDpi never below rasterMinDpi', norm.rasterDpi >= norm.rasterMinDpi);
ok('raster quality floors stay ordered', norm.rasterMinQuality <= norm.rasterQuality);
eq('unknown mode falls back to recommended', normalizeSettings({ mode: 'nope' as never }).mode, 'recommended');
eq('default settings use recommended mode', DEFAULT_COMPRESSOR_SETTINGS.mode, 'recommended');
eq('keepMetadata defaults to true', normalizeSettings({}).keepMetadata, true);
eq('keepMetadata false survives', normalizeSettings({ mode: 'custom', keepMetadata: false }).keepMetadata, false);

/* ── Strategy ladder ─────────────────────────────────────────────────────── */
const maxLadder = buildStrategyLadder(MODE_SETTINGS['maximum-quality']);
eq('maximum quality → only lossless pass', maxLadder.map((s) => s.kind), ['lossless']);

const recLadder = buildStrategyLadder(MODE_SETTINGS.recommended);
ok('recommended → lossless + image passes, no raster', recLadder[0].kind === 'lossless' && recLadder.some((s) => s.kind === 'images') && !recLadder.some((s) => s.kind === 'raster'));

const highLadder = buildStrategyLadder(MODE_SETTINGS.high);
ok('high → lossless, images and raster', highLadder[0].kind === 'lossless' && highLadder.some((s) => s.kind === 'images') && highLadder.some((s) => s.kind === 'raster'));

const extremeLadder = buildStrategyLadder(MODE_SETTINGS.extreme);
const extremeRaster = extremeLadder.filter((s) => s.kind === 'raster') as Extract<typeof extremeLadder[number], { kind: 'raster' }>[];
ok('extreme raster passes use grayscale tone', extremeRaster.length > 0 && extremeRaster.every((s) => s.raster.tone === 'grayscale'));
ok('extreme raster starts at its starting DPI', extremeRaster[0].raster.dpi === MODE_SETTINGS.extreme.rasterDpi);

const customLadder = buildStrategyLadder({
  ...MODE_SETTINGS.balanced, mode: 'custom', optimizeImages: true, imageQuality: 0.7, imageMaxDpi: 150,
  allowRasterize: true, rasterDpi: 150, rasterQuality: 0.7, rasterMinDpi: 72, rasterMinQuality: 0.3, rasterTone: 'monochrome',
});
const imageSteps = customLadder.filter((s) => s.kind === 'images') as Extract<typeof customLadder[number], { kind: 'images' }>[];
const rasterSteps = customLadder.filter((s) => s.kind === 'raster') as Extract<typeof customLadder[number], { kind: 'raster' }>[];
ok('image steps never exceed starting quality', imageSteps.every((s) => s.image.quality <= 0.7 + 1e-9));
ok('image steps never exceed starting DPI', imageSteps.every((s) => s.image.dpiCap <= 150));
ok('image qualities are non-increasing across the ladder', imageSteps.every((s, i) => i === 0 || s.image.quality <= imageSteps[i - 1].image.quality));
ok('image DPIs are non-increasing across the ladder', imageSteps.every((s, i) => i === 0 || s.image.dpiCap <= imageSteps[i - 1].image.dpiCap));
ok('raster steps respect the DPI floor', rasterSteps.every((s) => s.raster.dpi >= 72));
ok('raster steps respect the quality floor', rasterSteps.every((s) => s.raster.quality >= 0.3 - 1e-9));
ok('raster tone follows settings', rasterSteps.every((s) => s.raster.tone === 'monochrome'));
ok('custom ladder is capped to a sane number of passes', customLadder.length <= 30);
ok('ladder pass ids are unique', new Set(customLadder.map((s) => s.id)).size === customLadder.length);
ok('disabled features produce no passes', buildStrategyLadder({ ...MODE_SETTINGS.balanced, mode: 'custom', optimizeImages: false, allowRasterize: false }).length === 1);

/* ── Analysis summaries ──────────────────────────────────────────────────── */
const scannedBase: PdfAnalysis = {
  ...emptyAnalysis('scan.pdf', 2_000_000), pdfVersion: '1.7', pageCount: 4, imageCount: 4, imageStreamBytes: 1_800_000,
  textCharacters: 0, textSampledPages: 3, hasTextLayer: false,
};
const scanned = summarizeAnalysis(scannedBase);
ok('scanned pattern detected when every page is an image with no text', scanned.looksScanned && scanned.imageHeavy);
ok('scanned note added', scanned.notes.some((n) => /scanned document/i.test(n)));

const textDoc = summarizeAnalysis({ ...emptyAnalysis('text.pdf', 300_000), pageCount: 10, imageCount: 0, imageStreamBytes: 0, fontCount: 3, textCharacters: 900, textSampledPages: 3, hasTextLayer: true });
ok('text document is not flagged as scanned or image-heavy', !textDoc.looksScanned && !textDoc.imageHeavy);
ok('text document note mentions fonts', textDoc.notes.some((n) => /font object/i.test(n)));

const mixed = summarizeAnalysis({ ...emptyAnalysis('mixed.pdf', 1_000_000), pageCount: 6, imageCount: 2, imageStreamBytes: 500_000, textCharacters: 40, textSampledPages: 3, hasTextLayer: true });
ok('image-heavy detected at >=35% image share with >=2 images', mixed.imageHeavy);
ok('mixed document is not scanned', !mixed.looksScanned);

/* ── Estimation & target assessment ──────────────────────────────────────── */
const imageDoc: PdfAnalysis = { ...emptyAnalysis('photos.pdf', 5_000_000), pageCount: 10, imageCount: 12, imageStreamBytes: 4_500_000, jpegImageCount: 12, jpegStreamBytes: 4_500_000, textCharacters: 100, textSampledPages: 3, hasTextLayer: true };

const noEstimate = estimateOutputSize(emptyAnalysis('x.pdf', 1000), DEFAULT_COMPRESSOR_SETTINGS);
ok('estimate unavailable before analysis', noEstimate.available === false);

const estMax = estimateOutputSize(imageDoc, MODE_SETTINGS['maximum-quality']);
ok('maximum quality estimate stays near the original', estMax.floorBytes >= 4_000_000 && estMax.typicalBytes <= 5_000_000);
const estRec = estimateOutputSize(imageDoc, MODE_SETTINGS.recommended);
const estHigh = estimateOutputSize(imageDoc, MODE_SETTINGS.high);
ok('stronger settings lower the estimated floor', estHigh.floorBytes <= estRec.floorBytes && estRec.floorBytes <= estMax.floorBytes);
ok('estimate floor never exceeds typical', estHigh.floorBytes <= estHigh.typicalBytes && estRec.floorBytes <= estRec.typicalBytes && estHigh.typicalBytes <= imageDoc.originalBytes);
ok('estimate never returns negative or zero floor for an analyzed doc', estHigh.floorBytes >= 4096);

ok('target above original is "already-met"', assessTarget(9_000_000, imageDoc, MODE_SETTINGS.recommended).level === 'already-met');
ok('comfortable target is "likely"', assessTarget(3_500_000, imageDoc, MODE_SETTINGS.recommended).level === 'likely');
ok('target at the estimated floor is "likely" or "stretch"', ['likely', 'stretch'].includes(assessTarget(estRec.floorBytes, imageDoc, MODE_SETTINGS.recommended).level));
ok('very small target without raster is "unlikely"', assessTarget(150_000, imageDoc, MODE_SETTINGS.recommended).level === 'unlikely');
ok('unlikely message suggests enabling rasterization', /rasterization|stronger mode/i.test(assessTarget(150_000, imageDoc, MODE_SETTINGS.recommended).message));
ok('no target is handled', assessTarget(null, imageDoc, MODE_SETTINGS.recommended).message.includes('No target set'));

/* ── Outcome evaluation ──────────────────────────────────────────────────── */
const met = evaluateOutcome({ originalBytes: 1_000_000, outputBytes: 450_000, targetBytes: 512_000, keptOriginal: false, textPreserved: true, attempts: 3 });
eq('target-met status', met.status, 'target-met');
ok('targetReached true', met.targetReached);
eq('savedBytes', met.savedBytes, 550_000);
eq('savedPercent', met.savedPercent, 55);
eq('percentOfTarget', met.percentOfTarget, Math.round((450_000 / 512_000) * 1000) / 10);
eq('differenceBytes is negative when under target', met.differenceBytes, 450_000 - 512_000);
ok('target-met headline', met.headline === 'Target achieved');
ok('target-met detail says under', /under your/i.test(met.detail));

const partial = evaluateOutcome({ originalBytes: 1_000_000, outputBytes: 700_000, targetBytes: 512_000, keptOriginal: false, textPreserved: true, attempts: 9 });
eq('partial status', partial.status, 'partial');
ok('partial is not marked reached', !partial.targetReached);
ok('partial headline says target not reached', /Partial success/i.test(partial.headline));
ok('partial detail suggests alternatives', /Raise the target|stronger mode|rasterization/i.test(partial.detail));
ok('partial percent over 100', (partial.percentOfTarget ?? 0) > 100);
eq('partial difference positive', partial.differenceBytes, 700_000 - 512_000);

const impossible = evaluateOutcome({ originalBytes: 1_000_000, outputBytes: 1_000_000, targetBytes: 300_000, keptOriginal: true, textPreserved: true, attempts: 1 });
eq('kept-original miss is not-achievable', impossible.status, 'not-achievable');
ok('not-achievable explains original kept', /original is kept unchanged/i.test(impossible.detail));
eq('zero savings for kept original', impossible.savedBytes, 0);

const noTargetKept = evaluateOutcome({ originalBytes: 500_000, outputBytes: 500_000, targetBytes: null, keptOriginal: true, textPreserved: true, attempts: 1 });
eq('no target + kept original → already-small', noTargetKept.status, 'already-small');
ok('percentOfTarget null without target', noTargetKept.percentOfTarget === null && noTargetKept.differenceBytes === null);

const alreadyUnder = evaluateOutcome({ originalBytes: 200_000, outputBytes: 190_000, targetBytes: 512_000, keptOriginal: false, textPreserved: true, attempts: 2 });
eq('output under target from an already-small original → target-met', alreadyUnder.status, 'target-met');

const rasterNote = evaluateOutcome({ originalBytes: 1_000_000, outputBytes: 300_000, targetBytes: 512_000, keptOriginal: false, textPreserved: false, attempts: 5 });
ok('rasterized outcome warns text is no longer selectable', /rasterized/i.test(rasterNote.detail) && /selectable/i.test(rasterNote.detail));
ok('rasterized outcome still reports success', rasterNote.status === 'target-met' && rasterNote.textPreserved === false);

eq('zero original bytes does not divide by zero', evaluateOutcome({ originalBytes: 0, outputBytes: 0, targetBytes: 1024, keptOriginal: true, textPreserved: true, attempts: 0 }).savedPercent, 0);

/* ── Header validation ───────────────────────────────────────────────────── */
eq('pdf version parsed', parsePdfVersion(new TextEncoder().encode('%PDF-1.7\n...')), '1.7');
ok('missing header returns null', parsePdfVersion(new TextEncoder().encode('hello world')) === null);
ok('non-PDF rejected', !inspectPdfHeader(new TextEncoder().encode('not a pdf at all')).ok);
ok('empty file rejected', !inspectPdfHeader(new Uint8Array(0)).ok);
ok('truncated PDF (header, no EOF) rejected', !inspectPdfHeader(new TextEncoder().encode('%PDF-1.4\n1 0 obj')).ok);
ok('header + EOF passes structural check', inspectPdfHeader(new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n')).ok);
eq('MAX_BATCH_FILES exposed', MAX_BATCH_FILES, 12);

/* ── File naming & archive ───────────────────────────────────────────────── */
eq('output file name', outputFileName('Report Final.PDF'), 'Report Final-compressed.pdf');
eq('output file name without extension', outputFileName('notes'), 'notes-compressed.pdf');
const used = new Set<string>();
eq('unique name first', uniqueArchiveName('a.pdf', used), 'a.pdf');
eq('unique name second', uniqueArchiveName('a.pdf', used), 'a-2.pdf');
eq('unique name third', uniqueArchiveName('a.pdf', used), 'a-3.pdf');
eq('unsafe characters replaced', uniqueArchiveName('x/y:z.pdf', new Set()), 'x_y_z.pdf');

eq('crc32 known vector', crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
const zip = buildZipStore([
  { name: 'one.pdf', data: new TextEncoder().encode('%PDF-1.4 one %%EOF') },
  { name: 'twö.pdf', data: new Uint8Array([1, 2, 3, 4, 5, 250, 251, 252]) },
]);
const zv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
eq('zip local header signature', zv.getUint32(0, true), 0x04034b50);
eq('zip stored compression method', zv.getUint16(8, true), 0);
const nameLen1 = zv.getUint16(26, true);
const size1 = zv.getUint32(18, true);
eq('zip first entry size', size1, new TextEncoder().encode('%PDF-1.4 one %%EOF').length);
eq('zip first entry name', new TextDecoder().decode(zip.subarray(30, 30 + nameLen1)), 'one.pdf');
eq('zip first entry payload', new TextDecoder().decode(zip.subarray(30 + nameLen1, 30 + nameLen1 + size1)), '%PDF-1.4 one %%EOF');
eq('zip first entry crc', zv.getUint32(14, true), crc32(new TextEncoder().encode('%PDF-1.4 one %%EOF')));
const eocd = zip.length - 22;
eq('zip EOCD signature at end', zv.getUint32(eocd, true), 0x06054b50);
eq('zip entry count', zv.getUint16(eocd + 10, true), 2);
const centralStart = zv.getUint32(eocd + 16, true);
const secondCentral = centralStart + 46 + zv.getUint16(centralStart + 28, true);
const secondLocal = zv.getUint32(secondCentral + 42, true);
const secondNameLen = zv.getUint16(secondCentral + 28, true);
eq('zip second entry local header signature', zv.getUint32(secondLocal, true), 0x04034b50);
eq('zip second entry name is UTF-8', new TextDecoder().decode(zip.subarray(secondLocal + 30, secondLocal + 30 + secondNameLen)), 'twö.pdf');
const secondOffset = secondLocal + 30 + secondNameLen;
eq('zip second entry data intact', [...zip.subarray(secondOffset, secondOffset + 8)], [1, 2, 3, 4, 5, 250, 251, 252]);
ok('zip archive non-trivial size', zip.length > 100);

/* ── Real pdf-lib passes ─────────────────────────────────────────────────── */
async function makeSamplePdf(pages: number, title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle(title);
  doc.setAuthor('NOVA Tests');
  doc.setSubject('Compressor 2.0 sample');
  for (let i = 0; i < pages; i += 1) {
    const page = doc.addPage([i === 1 ? 595 : 612, i === 1 ? 842 : 792]); // one A4, rest Letter
    page.drawText(`Page ${i + 1} of ${pages} — ${title}`, { x: 48, y: 740, size: 18, font, color: rgb(0.1, 0.1, 0.15) });
    for (let line = 0; line < 24; line += 1) {
      page.drawText(`Line ${line + 1}: The quick brown fox jumps over the lazy dog 0123456789.`, { x: 48, y: 700 - line * 22, size: 11, font, color: rgb(0.2, 0.2, 0.25) });
    }
  }
  return doc.save({ useObjectStreams: false }); // classic xref, like most real-world exporters
}

const sample = await makeSamplePdf(4, 'Quarterly Report');
const parsedSample = await PDFDocument.load(sample);
eq('sample has 4 pages', parsedSample.getPageCount(), 4);

const lossless = await optimizeLossless(sample, true);
ok('lossless output is smaller than classic-xref sample', lossless.byteLength < sample.byteLength);
const losslessDoc = await PDFDocument.load(lossless);
eq('lossless keeps page count', losslessDoc.getPageCount(), 4);
eq('lossless keeps title when metadata preserved', losslessDoc.getTitle(), 'Quarterly Report');
eq('lossless keeps author when metadata preserved', losslessDoc.getAuthor(), 'NOVA Tests');
const sizesIn = parsedSample.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())]);
const sizesOut = losslessDoc.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())]);
eq('lossless keeps each page size in order (mixed Letter/A4)', sizesOut, sizesIn);
ok('mixed page sizes are detected as two sizes', sizesIn.some((s) => s[0] === 612) && sizesIn.some((s) => s[0] === 595));

const stripped = await optimizeLossless(sample, false);
const strippedDoc = await PDFDocument.load(stripped);
ok('metadata removal clears title', !strippedDoc.getTitle());
ok('metadata removal clears author', !strippedDoc.getAuthor());
ok('metadata removal clears subject', !strippedDoc.getSubject());
ok('metadata removal keeps page count', strippedDoc.getPageCount() === 4);

const check = await verifyPdfOutput(lossless, 4);
ok('verify accepts a valid 4-page output', check.ok && check.pages === 4);
const wrongPages = await verifyPdfOutput(lossless, 5);
ok('verify rejects a page-count mismatch', !wrongPages.ok && /page/i.test(wrongPages.reason ?? ''));
ok('verify rejects garbage bytes', !(await verifyPdfOutput(new TextEncoder().encode('garbage'), 1)).ok);
const truncated = lossless.subarray(0, Math.floor(lossless.byteLength / 2));
ok('verify rejects a truncated PDF', !(await verifyPdfOutput(truncated, 4)).ok);

// The compressor never returns something larger than the original: evaluateOutcome reflects that contract.
const kept = evaluateOutcome({ originalBytes: sample.byteLength, outputBytes: sample.byteLength, targetBytes: Math.max(1, Math.floor(sample.byteLength / 4)), keptOriginal: true, textPreserved: true, attempts: 1 });
ok('kept-original problem never claims compression', kept.savedBytes === 0 && kept.status === 'not-achievable');
const good = evaluateOutcome({ originalBytes: sample.byteLength, outputBytes: lossless.byteLength, targetBytes: sample.byteLength, keptOriginal: false, textPreserved: true, attempts: 1 });
ok('real lossless result is reported as target-met', good.status === 'target-met' && good.savedBytes > 0);

console.log(`\nPDF Compressor 2.0 checks passed: ${checks}`);
