/**
 * Shared PDF engine checks: real generated PDF bytes in, real bytes out.
 * Run: npx tsx scripts/test-pdf-engine.ts
 *
 * Covers: header/validation errors, inspection, lossless compression with
 * output verification, never-bigger guarantee, verification failures,
 * cancellation, and the raster probe planner (the raster renderer itself is
 * browser-only and is exercised by the browser QA run).
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  compressPdf,
  hasPdfHeader,
  inspectPdfBytes,
  verifyPdfBytes,
  PdfError,
  isAbortError,
} from '../src/utils/pdf/engine';
import { MAX_RASTER_PROBES, RASTER_GRADES, nextRasterProbe } from '../src/utils/pdf/raster';
import { runPdfOp } from '../src/utils/pdf/ops';

let failures = 0;

async function check(label: string, run: () => Promise<void> | void): Promise<void> {
  try {
    await run();
    console.log('ok   ' + label);
  } catch (error) {
    failures += 1;
    console.error('FAIL ' + label + ': ' + (error as Error).message);
  }
}

function equal(actual: unknown, expected: unknown, what = 'value') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}

async function expectPdfError(run: () => Promise<unknown>, code: string): Promise<void> {
  try {
    await run();
  } catch (error) {
    if (error instanceof PdfError && error.code === code) return;
    throw new Error(`expected PdfError(${code}), got ${error instanceof Error ? error.name + ': ' + error.message : String(error)}`);
  }
  throw new Error(`expected PdfError(${code}), but nothing was thrown`);
}

/** Build a real PDF with text on each page, using content streams pdf-lib cannot trivially re-pack. */
async function makePdf(pageCount: number, label = 'NOVA engine test'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([420 + i * 10, 595]);
    page.drawText(`${label} — page ${i + 1}`, { x: 40, y: 540, size: 18, font, color: rgb(0.1, 0.1, 0.2) });
    page.drawRectangle({ x: 40, y: 100, width: 200 + i * 20, height: 60, color: rgb(0.9, 0.3, 0.3) });
  }
  return doc.save();
}

const rethrow = (error: unknown) => { throw error; };

/* --------------------------------- header --------------------------------- */

await check('plain text bytes are rejected as not a PDF', async () => {
  await expectPdfError(() => inspectPdfBytes(new TextEncoder().encode('hello world, not a pdf')), 'not-pdf');
});

await check('empty bytes are rejected as empty', async () => {
  await expectPdfError(() => inspectPdfBytes(new Uint8Array(0)), 'empty');
});

await check('a truncated PDF is reported as damaged, not as a crash', async () => {
  const pdf = await makePdf(1);
  const truncated = pdf.slice(0, Math.floor(pdf.length / 2));
  await expectPdfError(() => compressPdf(truncated, { targetBytes: 10_000, rasterize: false }), 'damaged');
});

await check('header detection accepts leading junk within 1024 bytes, like real PDF readers', () => {
  const bytes = new Uint8Array(1100);
  bytes.set(new TextEncoder().encode('%PDF-1.7'), 900);
  equal(hasPdfHeader(bytes), true, 'header at offset 900');
  const late = new Uint8Array(2000);
  late.set(new TextEncoder().encode('%PDF-1.7'), 1500);
  equal(hasPdfHeader(late), false, 'header past 1024 bytes');
});

/* ------------------------------- inspection ------------------------------- */

await check('inspection reads page count, page sizes and metadata from real bytes', async () => {
  const pdf = await makePdf(3);
  const info = await inspectPdfBytes(pdf);
  equal(info.pages, 3, 'pages');
  equal(info.maxPageWidthPt, 440, 'widest page');
  equal(info.maxPageHeightPt, 595, 'tallest page');
  equal(info.title, '', 'empty title');
});

/* ------------------------------ lossless path ----------------------------- */

await check('lossless compression returns a valid PDF with the same pages', async () => {
  const pdf = await makePdf(4);
  const result = await compressPdf(pdf, { targetBytes: 10, rasterize: false });
  equal(result.mode, 'lossless', 'mode');
  equal(result.pages, 4, 'input pages');
  equal(result.verifiedPages, 4, 'verified pages');
  equal(result.attempts.length, 0, 'no raster attempts');
  const out = new Uint8Array(result.bytes);
  equal(hasPdfHeader(out), true, 'output header');
  const reopened = await PDFDocument.load(out);
  equal(reopened.getPageCount(), 4, 'output page count');
  equal(result.outputBytes, out.byteLength, 'reported output size');
});

await check('output is never bigger than the input (kept original is byte-identical)', async () => {
  const pdf = await makePdf(2);
  const result = await compressPdf(pdf, { targetBytes: 10, rasterize: false });
  if (result.keptOriginal) {
    equal(result.outputBytes, pdf.byteLength, 'kept original size');
    equal(Array.from(new Uint8Array(result.bytes).slice(0, 8)), Array.from(pdf.slice(0, 8)), 'kept original header');
    equal(new Uint8Array(result.bytes).byteLength, pdf.byteLength, 'kept original length');
  } else {
    if (result.outputBytes >= pdf.byteLength) throw new Error(`output ${result.outputBytes} is not smaller than input ${pdf.byteLength}`);
  }
});

await check('target not reached in lossless mode is reported honestly', async () => {
  const pdf = await makePdf(2);
  const result = await compressPdf(pdf, { targetBytes: 200, rasterize: false });
  equal(result.targetReached, result.outputBytes <= 200, 'targetReached matches actual size');
});

await check('lossless mode makes progress callbacks and completes them in order', async () => {
  const pdf = await makePdf(2);
  const phases: string[] = [];
  const percents: number[] = [];
  await compressPdf(pdf, { targetBytes: 10_000, rasterize: false }, {
    onProgress: (p) => { phases.push(p.phase); if (typeof p.percent === 'number') percents.push(p.percent); },
  });
  equal(phases[0], 'analyze', 'first phase');
  equal(phases.includes('lossless'), true, 'lossless phase emitted');
  equal(phases[phases.length - 1], 'verify', 'last phase');
  for (let i = 1; i < percents.length; i += 1) {
    if (percents[i] < percents[i - 1]) throw new Error(`progress went backwards: ${percents.join(', ')}`);
  }
});

/* ------------------------------- verification ----------------------------- */

await check('verifyPdfBytes rejects a wrong page count', async () => {
  const pdf = await makePdf(2);
  await expectPdfError(() => verifyPdfBytes(pdf, { pages: 3 }), 'verify-failed');
});

await check('verifyPdfBytes rejects non-PDF output', async () => {
  await expectPdfError(() => verifyPdfBytes(new TextEncoder().encode('not a pdf'), { pages: 1 }), 'not-pdf');
});

/* -------------------------------- cancellation ---------------------------- */

await check('an already-aborted signal cancels before any work starts', async () => {
  const pdf = await makePdf(2);
  const controller = new AbortController();
  controller.abort();
  try {
    await compressPdf(pdf, { targetBytes: 10_000, rasterize: false }, { signal: controller.signal });
    throw new Error('compression should have been cancelled');
  } catch (error) {
    if (!isAbortError(error)) throw error;
    equal((error as PdfError).code, 'aborted', 'abort code');
  }
});

await check('aborting during the lossless phase stops the operation', async () => {
  const pdf = await makePdf(3);
  const controller = new AbortController();
  try {
    await compressPdf(pdf, { targetBytes: 10_000, rasterize: false }, {
      signal: controller.signal,
      onProgress: (p) => { if (p.phase === 'lossless') controller.abort(); },
    });
    throw new Error('compression should have been cancelled');
  } catch (error) {
    if (!isAbortError(error)) throw error;
  }
});

/* ------------------------------ raster planner ---------------------------- */

await check('raster quality ladder gets strictly smaller (scale and quality fall)', () => {
  if (RASTER_GRADES.length < 6) throw new Error('ladder too short');
  for (let i = 1; i < RASTER_GRADES.length; i += 1) {
    if (RASTER_GRADES[i].scale >= RASTER_GRADES[i - 1].scale) throw new Error(`scale not falling at ${i}`);
    if (RASTER_GRADES[i].quality >= RASTER_GRADES[i - 1].quality) throw new Error(`quality not falling at ${i}`);
  }
});

await check('binary search finds the best (smallest index) grade that fits within the probe budget', () => {
  // Deterministic size model: grade i produces 100000 * 0.6^i bytes.
  const sizes = RASTER_GRADES.map((_, i) => Math.round(100000 * Math.pow(0.6, i)));
  for (let targetIndex = 0; targetIndex < RASTER_GRADES.length; targetIndex += 1) {
    const target = sizes[targetIndex];
    let lo = 0;
    let hi = RASTER_GRADES.length - 1;
    let best: number | null = null;
    let probes = 0;
    while (lo <= hi) {
      const index = nextRasterProbe(lo, hi);
      probes += 1;
      if (sizes[index] <= target) { best = index; hi = index - 1; } else { lo = index + 1; }
    }
    equal(best, targetIndex, `best grade for target ${target}`);
    if (probes > MAX_RASTER_PROBES) throw new Error(`used ${probes} probes, budget is ${MAX_RASTER_PROBES}`);
  }
  if (MAX_RASTER_PROBES > 5) throw new Error(`probe budget grew to ${MAX_RASTER_PROBES}`);
});

/* -------------------------------- dispatcher ------------------------------ */

await check('runPdfOp("compressPdf") accepts ArrayBuffer payloads and returns transferable bytes', async () => {
  const pdf = await makePdf(2);
  const buffer = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
  const result = await runPdfOp('compressPdf', { bytes: buffer, targetBytes: 10_000, rasterize: false });
  if (!(result.bytes instanceof ArrayBuffer)) throw new Error('result bytes are not an ArrayBuffer');
  const out = new Uint8Array(result.bytes);
  equal(hasPdfHeader(out), true, 'result header');
  equal(result.verifiedPages, 2, 'verified pages');
  equal(result.mode, 'lossless', 'mode');
});

if (failures > 0) {
  console.error(`\n${failures} PDF engine check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: shared PDF engine validates, compresses, verifies and cancels correctly.');
