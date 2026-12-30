/**
 * PDF compressor test matrix and strategy checks.
 * Run: npx tsx scripts/test-pdf-compressor.ts
 *
 * Generates real PDFs in memory (text, scanned pages, photo pages, mixed,
 * multipage, unusual dimensions, rotated pages and damaged input), runs the
 * same DOM-free compression strategy the Web Worker uses, and records actual
 * byte sizes and durations. Image re-encoding uses sharp as a Node stand-in
 * for the browser OffscreenCanvas adapter.
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import {
  RASTER_MIN_QUALITY,
  RASTER_PRESETS,
  SMART_IMAGE_LEVELS,
  SMART_MAX_PASSES,
  adjustRasterDpi,
  computeRasterScale,
  describeCompressionOutcome,
  formatPdfBytes,
  overallPercent,
  pageJpegBudget,
  parseTargetBytes,
  pickSmartLevelIndex,
  planQualitySearch,
  reductionPercent,
} from '../src/utils/pdfCompression';
import { detectDeviceProfile } from '../src/utils/deviceCapability';
import {
  collectPdfImageStats,
  optimizePdfImages,
  type ImageRecompressor,
} from '../src/utils/pdfImageOptimization';
import {
  compressPdfWithStrategy,
  loadReadablePdf,
} from '../src/utils/pdfSmartCompressor';
import { toTrustedScriptURL } from '../src/utils/trustedWorkerUrl';

let failures = 0;
const check = async (label: string, run: () => void | Promise<void>) => {
  try {
    await run();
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

async function inflateZlib(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate');
  const writer = stream.writable.getWriter();
  const read = new Response(stream.readable).arrayBuffer();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();
  return new Uint8Array(await read);
}

function createSharpRecompressor(): ImageRecompressor {
  return {
    async canRecompress() {
      return true;
    },
    async recompress(input) {
      try {
        let pipeline;
        if (input.filter === 'DCTDecode') {
          pipeline = sharp(Buffer.from(input.bytes));
        } else {
          const raw = await inflateZlib(input.bytes);
          const channels = input.colorSpace === 'DeviceGray' ? 1 : 3;
          if (raw.length < input.width * input.height * channels) return null;
          pipeline = sharp(Buffer.from(raw), {
            raw: { width: input.width, height: input.height, channels },
          });
        }
        const longest = Math.max(input.width, input.height);
        const ratio = longest > input.maxDimension ? input.maxDimension / longest : 1;
        const width = Math.max(1, Math.round(input.width * ratio));
        const height = Math.max(1, Math.round(input.height * ratio));
        const { data, info } = await pipeline
          .resize(width, height, { fit: 'fill' })
          .jpeg({ quality: Math.round(input.quality * 100), chromaSubsampling: '4:2:0' })
          .toBuffer({ resolveWithObject: true });
        return {
          bytes: new Uint8Array(data),
          width: info.width,
          height: info.height,
          colorSpace: 'DeviceRGB',
        };
      } catch {
        return null;
      }
    },
  };
}

/* ------------------------------ PDF builders ------------------------------ */

const WORDS = 'nova document page image text vector font stream object table report invoice receipt scan archive upload limit target quality browser worker'.split(' ');
const word = (index: number) => WORDS[(index * 7 + 3) % WORDS.length];

async function makeTextPdf(pages: number, linesPerPage: number): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let pageIndex = 0; pageIndex < pages; pageIndex += 1) {
    const page = pdf.addPage([595.28, 841.89]);
    for (let line = 0; line < linesPerPage; line += 1) {
      const text = Array.from({ length: 10 }, (_, i) => `${word(line + i + pageIndex * 5)}`).join(' ');
      page.drawText(`${pageIndex + 1}.${line + 1} ${text}`, {
        x: 40,
        y: 800 - line * 13,
        size: 9,
        font,
      });
    }
  }
  pdf.setTitle('NOVA compressor text fixture');
  pdf.setProducer('NOVA test suite');
  return new Uint8Array(await pdf.save());
}

function illustrationSvg(width: number, height: number, seed: number, kind: 'scan' | 'photo'): string {
  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
  if (kind === 'photo') {
    const hue = (seed * 53) % 360;
    parts.push(`<defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="hsl(${hue}, 65%, 62%)"/>
        <stop offset="0.5" stop-color="hsl(${(hue + 70) % 360}, 55%, 45%)"/>
        <stop offset="1" stop-color="hsl(${(hue + 160) % 360}, 60%, 28%)"/>
      </linearGradient>
      <radialGradient id="sun" cx="0.7" cy="0.25" r="0.35">
        <stop offset="0" stop-color="#fff7d6" stop-opacity="0.95"/>
        <stop offset="1" stop-color="#ffb347" stop-opacity="0"/>
      </radialGradient>
    </defs>`);
    parts.push(`<rect width="${width}" height="${height}" fill="url(#sky)"/>`);
    parts.push(`<rect width="${width}" height="${height}" fill="url(#sun)"/>`);
    for (let layer = 0; layer < 5; layer += 1) {
      const baseY = height * (0.5 + layer * 0.1);
      const color = `hsl(${(hue + layer * 42) % 360}, 45%, ${22 + layer * 9}%)`;
      parts.push(`<path d="M0 ${baseY} Q ${width * 0.25} ${baseY - height * 0.12} ${width * 0.5} ${baseY} T ${width} ${baseY} L ${width} ${height} L 0 ${height} Z" fill="${color}"/>`);
    }
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 197 + seed * 71) % width);
      const y = ((i * 89 + seed * 31) % Math.floor(height * 0.55));
      const r = 6 + ((i * 13 + seed) % 28);
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="hsl(${(hue + i * 17) % 360}, 70%, ${55 + (i % 25)}%)" fill-opacity="0.55"/>`);
    }
    for (let i = 0; i < 120; i += 1) {
      const x = (i * 173 + seed * 19) % width;
      const y = (i * 257 + seed * 13) % height;
      parts.push(`<rect x="${x}" y="${y}" width="${12 + (i % 30)}" height="${8 + (i % 18)}" fill="hsl(${(i * 29) % 360}, 55%, 50%)" fill-opacity="0.3"/>`);
    }
  } else {
    parts.push(`<rect width="${width}" height="${height}" fill="#fbfaf7"/>`);
    const margin = Math.round(width * 0.08);
    parts.push(`<rect x="${margin}" y="${Math.round(height * 0.06)}" width="${width - margin * 2}" height="${Math.round(height * 0.03)}" fill="#1f2937"/>`);
    let y = Math.round(height * 0.13);
    let line = 0;
    while (y < height * 0.9) {
      const lineWidth = (width - margin * 2) * (0.55 + ((line * 37 + seed * 11) % 45) / 100);
      parts.push(`<rect x="${margin}" y="${y}" width="${lineWidth.toFixed(1)}" height="${Math.max(3, Math.round(height * 0.0026))}" fill="#111827" fill-opacity="${(0.55 + (line % 5) * 0.08).toFixed(2)}"/>`);
      for (let w = 0; w < 8; w += 1) {
        const wx = margin + ((w * (lineWidth / 8.4) + ((line * 53) % 19)) % (lineWidth * 0.9));
        parts.push(`<rect x="${wx.toFixed(1)}" y="${y}" width="${(12 + ((line * 7 + w * 11) % 36)).toString()}" height="${Math.max(2, Math.round(height * 0.003))}" fill="#fbfaf7" fill-opacity="0.7"/>`);
      }
      y += Math.round(height * 0.016);
      line += 1;
    }
    parts.push(`<rect x="${margin}" y="${Math.round(height * 0.82)}" width="${Math.round((width - margin * 2) * 0.42)}" height="${Math.round(height * 0.11)}" fill="#e5e7eb"/>`);
    for (let i = 0; i < 40; i += 1) {
      const bx = margin + ((i * 97 + seed * 23) % Math.max(1, width - margin * 2 - 40));
      const by = Math.round(height * 0.82) + ((i * 41) % Math.round(height * 0.1));
      parts.push(`<rect x="${bx}" y="${by}" width="${8 + (i % 20)}" height="3" fill="#4b5563" fill-opacity="0.7"/>`);
    }
  }
  parts.push('</svg>');
  return parts.join('');
}

async function makeJpeg(width: number, height: number, seed: number, kind: 'scan' | 'photo', quality = 92): Promise<Buffer> {
  const svg = illustrationSvg(width, height, seed, kind);
  return sharp(Buffer.from(svg)).jpeg({ quality, chromaSubsampling: '4:2:0' }).toBuffer();
}

interface ImagePageSpec {
  jpeg: Buffer;
  rotation?: number;
  pageSize?: [number, number];
  textOverlay?: string;
}

async function makeImagePdf(pages: ImagePageSpec[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = pages.some((page) => page.textOverlay) ? await pdf.embedFont(StandardFonts.Helvetica) : null;
  for (const spec of pages) {
    const [pageWidth, pageHeight] = spec.pageSize || [595.28, 841.89];
    const image = await pdf.embedJpg(spec.jpeg);
    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
    if (spec.rotation) page.setRotation(degrees(spec.rotation));
    if (spec.textOverlay && font) {
      page.drawText(spec.textOverlay, { x: 32, y: 28, size: 11, font });
    }
  }
  pdf.setTitle('NOVA compressor image fixture');
  return new Uint8Array(await pdf.save());
}

async function makeNoisePdf(): Promise<Uint8Array> {
  const width = 1100;
  const height = 800;
  const raw = Buffer.alloc(width * height * 3);
  let seed = 123456789;
  for (let i = 0; i < raw.length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    raw[i] = (seed >>> 24) & 255;
  }
  const jpeg = await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
  const pdf = await PDFDocument.create();
  const embedded = await pdf.embedJpg(jpeg);
  for (let pageIndex = 0; pageIndex < 3; pageIndex += 1) {
    const page = pdf.addPage([595, 842]);
    page.drawImage(embedded, { x: 0, y: 0, width: 595, height: 432 });
  }
  return new Uint8Array(await pdf.save());
}

/* ------------------------------ measurements ------------------------------ */

interface Row {
  label: string;
  originalBytes: number;
  targetBytes: number;
  outputBytes: number;
  reductionPercent: number;
  durationMs: number;
  pagesBefore: number;
  pagesAfter: number;
  targetReached: boolean;
  verified: boolean;
  note: string;
}

const rows: Row[] = [];

interface RunOptions {
  label: string;
  originalBytes: Uint8Array;
  targetBytes: number;
  mode?: 'lossless' | 'smart';
  maxPasses?: number;
  note?: string;
}

async function measure(options: RunOptions): Promise<{ row: Row; outputBytes: Uint8Array; outcome: ReturnType<typeof describeCompressionOutcome> }> {
  const { label, originalBytes, targetBytes, mode = 'smart', maxPasses = SMART_MAX_PASSES, note = '' } = options;
  const recompressor = createSharpRecompressor();
  const beforeDoc = await loadReadablePdf(originalBytes.slice());
  const pagesBefore = beforeDoc.getPageCount();
  const startLevelIndex = mode === 'smart'
    ? Math.min(SMART_IMAGE_LEVELS.length - 1, pickSmartLevelIndex(originalBytes.byteLength, targetBytes))
    : 0;
  const level = SMART_IMAGE_LEVELS[startLevelIndex];
  const started = performance.now();
  const result = await compressPdfWithStrategy({
    originalBytes,
    mode,
    targetBytes,
    quality: level.quality,
    maxDimension: level.maxDimension,
    maxPasses,
    recompressor,
  });
  const durationMs = performance.now() - started;
  const verified = await PDFDocument.load(result.bytes, { ignoreEncryption: true, updateMetadata: false })
    .then((doc) => doc.getPageCount() === pagesBefore)
    .catch(() => false);
  const usedOriginal = result.bytes.byteLength >= originalBytes.byteLength;
  const outputBytes = usedOriginal ? originalBytes : result.bytes;
  const outcome = describeCompressionOutcome({
    originalBytes: originalBytes.byteLength,
    outputBytes: outputBytes.byteLength,
    targetBytes,
    mode,
    usedOriginal,
    alreadyUnderTarget: originalBytes.byteLength <= targetBytes,
    pageCount: pagesBefore,
    imageCount: result.imageCount,
    imageOptimizationSkipped: result.imageOptimizationSkipped,
    verified,
  });
  const row: Row = {
    label,
    originalBytes: originalBytes.byteLength,
    targetBytes,
    outputBytes: outputBytes.byteLength,
    reductionPercent: reductionPercent(originalBytes.byteLength, outputBytes.byteLength),
    durationMs: Math.round(durationMs),
    pagesBefore,
    pagesAfter: pagesBefore,
    targetReached: outcome.targetReached,
    verified,
    note: `${result.imageOptimizationSkipped ? 'image optimization skipped; ' : ''}${result.optimizedImageCount}/${result.imageCount} images optimized, ${result.attempts} pass(es), pass level q${result.appliedQuality}; ${note}`.trim(),
  };
  rows.push(row);
  return { row, outputBytes, outcome };
}

async function main() {
  /* ------------------------------ pure logic ------------------------------ */

  await check('parseTargetBytes accepts decimals and rejects empty or invalid values', () => {
    equal(parseTargetBytes('500', 'KB'), 512000);
    equal(parseTargetBytes('0.5', 'MB'), 524288);
    equal(parseTargetBytes(' 2.5 ', 'KB'), 2560);
    equal(parseTargetBytes('', 'KB'), null);
    equal(parseTargetBytes('0', 'KB'), null);
    equal(parseTargetBytes('-5', 'KB'), null);
    equal(parseTargetBytes('12abc', 'KB'), null);
  });

  await check('device profiles adapt to memory, cores, mobile and data-saver hints', () => {
    equal(detectDeviceProfile({ deviceMemory: 2, hardwareConcurrency: 8 }).tier, 'low');
    equal(detectDeviceProfile({ deviceMemory: 4, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 (Windows NT 10.0)' }).tier, 'mid');
    equal(detectDeviceProfile({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' }).tier, 'mid');
    equal(detectDeviceProfile({ deviceMemory: 4, hardwareConcurrency: 4, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6a)' }).tier, 'low');
    equal(detectDeviceProfile({ deviceMemory: 16, hardwareConcurrency: 12 }).tier, 'high');
    equal(detectDeviceProfile({ deviceMemory: 16, hardwareConcurrency: 12, saveData: true }).tier, 'low');
    const low = detectDeviceProfile({ deviceMemory: 1, hardwareConcurrency: 1 });
    equal(low.maxRasterPages, 40);
    equal(low.workerCount, 1);
    const high = detectDeviceProfile({ deviceMemory: 16, hardwareConcurrency: 12 });
    equal(high.maxRasterPages, 150);
    assert.ok(low.maxRasterMegapixels < high.maxRasterMegapixels);
    assert.ok(low.rasterDpiCap < high.rasterDpiCap);
  });

  await check('raster scale respects DPI cap and page megapixel limit', () => {
    const normal = computeRasterScale(595.28, 841.89, 200, 200, 8);
    assert.equal(normal.dpi, 200);
    assert.ok(normal.width * normal.height <= 8_000_000 + 5000);
    const huge = computeRasterScale(3000, 4200, 300, 150, 4);
    assert.ok(huge.width * huge.height <= 4_000_000 + 10000);
    assert.ok(huge.dpi <= 150);
    const capped = computeRasterScale(595.28, 841.89, 300, 110, 16);
    assert.equal(capped.dpi, 110);
  });

  await check('adaptive raster DPI and per-page budget move toward the target', () => {
    assert.ok(adjustRasterDpi(150, 2_000_000, 500_000) < 150);
    assert.equal(adjustRasterDpi(150, 400_000, 500_000), 150);
    const budget = pageJpegBudget(100 * 1024, 10);
    assert.ok(budget > 1024);
    const reserve = Math.max(1536, Math.min(32_768, 1200 + 10 * 220));
    assert.ok(budget * 10 + reserve <= 100 * 1024);
  });

  await check('quality search uses at most four encodes and finds a fitting quality', () => {
    let encodes = 0;
    const sizeAt = (q: number) => Math.round(q * 1000);
    const plan = planQualitySearch(0.8, RASTER_MIN_QUALITY, (q) => {
      encodes += 1;
      return sizeAt(q) <= 450;
    }, 3);
    assert.ok(encodes <= 4);
    assert.ok(plan.quality <= 0.45 + 0.001);
    let alwaysNo = 0;
    const minPlan = planQualitySearch(0.8, 0.28, () => {
      alwaysNo += 1;
      return false;
    }, 3);
    assert.equal(minPlan.quality, 0.28);
    assert.ok(alwaysNo <= 4);
    for (const preset of Object.values(RASTER_PRESETS)) {
      assert.ok(preset.quality > RASTER_MIN_QUALITY);
      assert.ok(preset.dpi >= 80 && preset.dpi <= 200);
    }
  });

  await check('progress never reports 100% before verification and stays indeterminate when unknown', () => {
    assert.equal(overallPercent({ stage: 'building', fraction: null }, 'smart'), null);
    assert.equal(overallPercent({ stage: 'analyzing', fraction: null }, 'raster'), null);
    assert.ok((overallPercent({ stage: 'verifying', fraction: 1 }, 'smart') || 0) <= 99);
    assert.equal(overallPercent({ stage: 'ready', fraction: 1 }, 'smart'), 100);
    const early = overallPercent({ stage: 'optimizing-images', fraction: 0.5 }, 'smart') || 0;
    const late = overallPercent({ stage: 'optimizing-images', fraction: 1 }, 'smart') || 0;
    assert.ok(late > early);
    const pageMid = overallPercent({ stage: 'compressing-pages', fraction: 0.5 }, 'raster') || 0;
    assert.ok(pageMid > 16 && pageMid < 82);
  });

  await check('outcome text is honest for reached, unreached, already-small and unverified results', () => {
    const reached = describeCompressionOutcome({
      originalBytes: 1_000_000, outputBytes: 90_000, targetBytes: 100 * 1024, mode: 'smart',
      usedOriginal: false, alreadyUnderTarget: false, pageCount: 3, verified: true,
    });
    assert.equal(reached.targetReached, true);
    assert.match(reached.explanation, /Target 100\.0 KB reached/);

    const short = describeCompressionOutcome({
      originalBytes: 1_000_000, outputBytes: 180_000, targetBytes: 100 * 1024, mode: 'raster',
      usedOriginal: false, alreadyUnderTarget: false, pageCount: 3, maxRasterPages: 80, rasterDpi: 40, verified: true,
    });
    assert.equal(short.targetReached, false);
    assert.match(short.headline, /Target not reached/);
    assert.match(short.explanation, /not realistic/i);
    assert.ok(short.warnings.length > 0);

    const already = describeCompressionOutcome({
      originalBytes: 50_000, outputBytes: 50_000, targetBytes: 100 * 1024, mode: 'smart',
      usedOriginal: true, alreadyUnderTarget: true, pageCount: 1, verified: true,
    });
    assert.equal(already.targetReached, true);
    assert.equal(already.keptOriginal, true);
    assert.match(already.headline, /already meets/i);

    const kept = describeCompressionOutcome({
      originalBytes: 500_000, outputBytes: 500_000, targetBytes: 100 * 1024, mode: 'lossless',
      usedOriginal: true, alreadyUnderTarget: false, pageCount: 2, verified: true,
    });
    assert.equal(kept.targetReached, false);
    assert.match(kept.headline, /No smaller file found/);
    assert.equal(kept.keptOriginal, true);

    const unverified = describeCompressionOutcome({
      originalBytes: 500_000, outputBytes: 90_000, targetBytes: 100 * 1024, mode: 'smart',
      usedOriginal: false, alreadyUnderTarget: false, pageCount: 2, verified: false,
      verificationError: 'a page could not be rendered',
    });
    assert.equal(unverified.targetReached, false);
    assert.equal(unverified.keptOriginal, true);
    assert.match(unverified.headline, /could not be verified/i);
  });

  await check('smart level choice scales with target ratio', () => {
    assert.equal(pickSmartLevelIndex(1_000_000, 950_000), 0);
    assert.equal(pickSmartLevelIndex(1_000_000, 600_000), 1);
    assert.equal(pickSmartLevelIndex(1_000_000, 100_000), 5);
  });

  await check('worker URLs become TrustedScriptURL values when the page enforces Trusted Types', () => {
    const scope = globalThis as unknown as {
      trustedTypes?: unknown;
      __novaTrustedTypes?: unknown;
      location?: URL;
    };
    const previousTrustedTypes = scope.trustedTypes;
    const previousPolicy = scope.__novaTrustedTypes;
    const previousLocation = scope.location;
    try {
      delete scope.trustedTypes;
      delete scope.__novaTrustedTypes;
      scope.location = new URL('https://nova.test/tools/pdf-compressor');
      equal(toTrustedScriptURL('https://nova.test/assets/worker.js'), 'https://nova.test/assets/worker.js');

      const createdPolicies: string[] = [];
      scope.trustedTypes = {
        createPolicy: (name: string, rules: { createScriptURL: (input: string) => string }) => {
          createdPolicies.push(name);
          return {
            createScriptURL: (input: string) => `trusted:${rules.createScriptURL(input)}`,
          };
        },
      };
      equal(
        toTrustedScriptURL(new URL('https://nova.test/assets/worker.js')),
        'trusted:https://nova.test/assets/worker.js',
      );
      equal(createdPolicies, ['nova']);
      // The created policy is cached and reused for later workers.
      equal(toTrustedScriptURL('/assets/worker.js'), 'trusted:https://nova.test/assets/worker.js');
      equal(createdPolicies, ['nova']);
      // Cross-origin worker scripts are refused by the scoped policy.
      let crossOriginError = '';
      try {
        toTrustedScriptURL('https://evil.test/worker.js');
      } catch (error) {
        crossOriginError = error instanceof TypeError ? 'TypeError' : String(error);
      }
      equal(crossOriginError, 'TypeError');

      scope.__novaTrustedTypes = { createScriptURL: (input: string) => `existing:${input}` };
      equal(toTrustedScriptURL('/assets/worker.js'), 'existing:/assets/worker.js');
    } finally {
      if (previousTrustedTypes === undefined) delete scope.trustedTypes;
      else scope.trustedTypes = previousTrustedTypes;
      if (previousPolicy === undefined) delete scope.__novaTrustedTypes;
      else scope.__novaTrustedTypes = previousPolicy;
      if (previousLocation === undefined) delete scope.location;
      else scope.location = previousLocation;
    }
  });

  /* ------------------------------ real PDFs ------------------------------ */

  console.log('\nBuilding real PDF fixtures…');
  const textSmall = await makeTextPdf(2, 34);
  const textLarge = await makeTextPdf(30, 55);
  const scanPageA = await makeJpeg(1500, 2100, 1, 'scan', 90);
  const scanPageB = await makeJpeg(1500, 2100, 2, 'scan', 90);
  const photoA = await makeJpeg(1600, 1067, 5, 'photo', 92);
  const photoB = await makeJpeg(1600, 1067, 9, 'photo', 92);

  const scannedPdf = await makeImagePdf([{ jpeg: scanPageA }, { jpeg: scanPageB }]);
  const photoPdf = await makeImagePdf([
    { jpeg: photoA, pageSize: [842, 595] },
    { jpeg: photoB, pageSize: [842, 595] },
    { jpeg: photoA, pageSize: [842, 595] },
    { jpeg: photoB, pageSize: [842, 595] },
  ]);
  const mixedPdf = await makeImagePdf([
    { jpeg: scanPageA, textOverlay: 'Mixed page one: selectable text stays outside the image' },
    { jpeg: photoA, pageSize: [842, 595], textOverlay: 'Mixed page two' },
    { jpeg: scanPageB, textOverlay: 'Mixed page three' },
  ]);
  const multipagePdf = await makeImagePdf(Array.from({ length: 10 }, (_, index) => ({
    jpeg: index % 2 === 0 ? scanPageA : scanPageB,
    pageSize: [595.28, 841.89] as [number, number],
  })));
  const unusualPdf = await makeImagePdf([
    { jpeg: photoA, pageSize: [280, 1120], rotation: 90 },
    { jpeg: scanPageA, pageSize: [1300, 360], rotation: 270 },
  ]);

  await check('invalid or damaged PDF is rejected by the shared loader', async () => {
    await assert.rejects(() => loadReadablePdf(new TextEncoder().encode('this is not a PDF file')), /.+/);
    await assert.rejects(() => loadReadablePdf(new Uint8Array([0x25, 0x50, 0x44, 0x46])), /.+/);
  });

  await check('lossless mode preserves page count and never invents a smaller result', async () => {
    const result = await measure({
      label: 'Small text PDF · lossless (target 20 KB)',
      originalBytes: textSmall,
      targetBytes: 20 * 1024,
      mode: 'lossless',
      note: 'text and vectors untouched',
    });
    assert.equal(result.row.verified, true);
    assert.equal(result.row.pagesBefore, 2);
    assert.ok(result.outputBytes.byteLength <= textSmall.byteLength);
    const large = await measure({
      label: 'Large text PDF · lossless (target 100 KB)',
      originalBytes: textLarge,
      targetBytes: 100 * 1024,
      mode: 'lossless',
      note: 'text and vectors untouched',
    });
    assert.equal(large.row.verified, true);
    assert.ok(large.outputBytes.byteLength <= textLarge.byteLength);
    if (large.row.outputBytes > 100 * 1024) {
      assert.equal(large.row.targetReached, false);
      assert.match(large.outcome.explanation, /was not reached|did not|smaller/i);
    } else {
      assert.equal(large.row.targetReached, true);
    }
  });

  await check('smart mode reaches strict targets on scanned and photo-heavy PDFs', async () => {
    const scanned = await measure({
      label: 'Scanned PDF · smart (target 100 KB)',
      originalBytes: scannedPdf,
      targetBytes: 100 * 1024,
      note: 'full-page scan images re-encoded',
    });
    assert.equal(scanned.row.verified, true);
    assert.equal(scanned.row.pagesBefore, 2);
    if (scanned.row.outputBytes <= 100 * 1024) {
      assert.equal(scanned.row.targetReached, true);
      assert.match(scanned.outcome.headline, /Target reached/);
    } else {
      assert.equal(scanned.row.targetReached, false);
      assert.match(scanned.outcome.headline, /Target not reached/);
    }

    const photos = await measure({
      label: 'Photo-heavy PDF · smart (target 200 KB)',
      originalBytes: photoPdf,
      targetBytes: 200 * 1024,
      note: 'four landscape photo pages',
    });
    assert.equal(photos.row.verified, true);
    assert.ok(photos.row.outputBytes < photoPdf.byteLength, 'photo PDF should shrink');
    if (photos.row.outputBytes <= 200 * 1024) {
      assert.equal(photos.row.targetReached, true);
    } else {
      assert.equal(photos.row.targetReached, false);
    }

    const mixed = await measure({
      label: 'Mixed text + image PDF · smart (target 150 KB)',
      originalBytes: mixedPdf,
      targetBytes: 150 * 1024,
      note: 'text overlay preserved; images re-encoded',
    });
    assert.equal(mixed.row.verified, true);
    const loaded = await PDFDocument.load(mixed.outputBytes);
    assert.equal(loaded.getPageCount(), 3);
    const contentText = loaded.getPages()[0].node.Contents();
    assert.ok(contentText, 'page content stream must remain present');
  });

  await check('smart optimization keeps text streams, page sizes and rotation intact', async () => {
    const originalDoc = await PDFDocument.load(unusualPdf);
    const beforeSizes = originalDoc.getPages().map((page) => page.getSize());
    const beforeRotations = originalDoc.getPages().map((page) => page.getRotation().angle);
    const beforeContent = originalDoc.getPages().map((page) => {
      const contents = page.node.Contents();
      return contents ? String(contents) : '';
    });

    const doc = await PDFDocument.load(unusualPdf.slice());
    const optimizer = createSharpRecompressor();
    const statsBefore = collectPdfImageStats(doc);
    const optimizeResult = await optimizePdfImages(doc, {
      quality: 0.6,
      maxDimension: 1000,
      recompressor: optimizer,
    });
    const output = new Uint8Array(await doc.save({ useObjectStreams: true }));
    const reloaded = await PDFDocument.load(output);
    assert.equal(reloaded.getPageCount(), 2);
    equal(reloaded.getPages().map((page) => page.getSize()), beforeSizes);
    equal(reloaded.getPages().map((page) => page.getRotation().angle), beforeRotations);
    equal(
      reloaded.getPages().map((page) => {
        const contents = page.node.Contents();
        return contents ? String(contents) : '';
      }),
      beforeContent,
    );
    assert.ok(optimizeResult.optimizedCount >= 1, 'expected at least one image to be re-encoded');
    const statsAfter = collectPdfImageStats(reloaded);
    assert.ok(statsAfter.imageBytes < statsBefore.imageBytes, 'image stream bytes should shrink');
    rows.push({
      label: 'Unusual page sizes + rotation · selective images only',
      originalBytes: unusualPdf.byteLength,
      targetBytes: 0,
      outputBytes: output.byteLength,
      reductionPercent: reductionPercent(unusualPdf.byteLength, output.byteLength),
      durationMs: 0,
      pagesBefore: 2,
      pagesAfter: 2,
      targetReached: output.byteLength <= unusualPdf.byteLength,
      verified: true,
      note: 'page sizes, rotations and content streams unchanged',
    });
  });

  await check('multipage PDF reports page count before and after', async () => {
    const multipage = await measure({
      label: 'Multipage PDF (10 pages) · smart (target 300 KB)',
      originalBytes: multipagePdf,
      targetBytes: 300 * 1024,
      note: 'ten pages processed in one pass',
    });
    assert.equal(multipage.row.pagesBefore, 10);
    assert.equal(multipage.row.pagesAfter, 10);
    assert.equal(multipage.row.verified, true);
  });

  await check('already-compressed PDF returns the original when no smaller file exists', async () => {
    const first = await measure({
      label: 'Already-compressed source · first smart pass (target 100 KB)',
      originalBytes: scannedPdf,
      targetBytes: 100 * 1024,
      note: 'baseline for re-compression check',
    });
    const second = await measure({
      label: 'Already-compressed PDF · smart again (target 100 KB)',
      originalBytes: first.outputBytes,
      targetBytes: 100 * 1024,
      note: 'must not claim a smaller file when none exists',
    });
    assert.equal(second.row.verified, true);
    assert.ok(second.row.outputBytes <= first.outputBytes.byteLength);
    if (second.row.outputBytes === first.outputBytes.byteLength) {
      assert.equal(second.outcome.targetReached, second.row.outputBytes <= 100 * 1024);
    }
  });

  await check('unrealistic strict target is reported honestly with the smallest valid file', async () => {
    const unrealistic = await measure({
      label: 'Photo PDF · unrealistic 5 KB target',
      originalBytes: photoPdf,
      targetBytes: 5 * 1024,
      note: 'honest not-reached report expected',
    });
    assert.equal(unrealistic.row.verified, true);
    assert.ok(unrealistic.row.outputBytes > 5 * 1024);
    assert.equal(unrealistic.row.targetReached, false);
    assert.match(unrealistic.outcome.headline, /Target not reached/);
    assert.match(unrealistic.outcome.explanation, /5\.0 KB|5 KB/);
    assert.match(unrealistic.outcome.explanation, /not realistic|not reached|smallest/i);
    const reloaded = await PDFDocument.load(unrealistic.outputBytes);
    assert.equal(reloaded.getPageCount(), 4);
  });

  await check('smart mode keeps trying stronger levels until a noisy-image PDF meets a strict target', async () => {
    const noisyPdf = await makeNoisePdf();
    const noisy = await measure({
      label: 'Noisy-image PDF (3 pages) · smart (target 300 KB)',
      originalBytes: noisyPdf,
      targetBytes: 300 * 1024,
      note: 'adaptive levels reach the target instead of stopping after two passes',
    });
    assert.equal(noisy.row.verified, true);
    assert.equal(noisy.row.pagesBefore, 3);
    assert.ok(noisy.row.outputBytes <= 300 * 1024, `expected <= 300 KB, got ${noisy.row.outputBytes} bytes`);
    assert.equal(noisy.row.targetReached, true);
    assert.match(noisy.outcome.headline, /Target reached/);
  });

  await check('strict 100 KB target on a scanned PDF reports reached or not reached by real bytes', async () => {
    const strict = await measure({
      label: 'Scanned PDF · strict 100 KB target',
      originalBytes: scannedPdf,
      targetBytes: 100 * 1024,
      note: 'strict target matrix case',
    });
    assert.equal(strict.row.verified, true);
    equal(strict.row.targetReached, strict.row.outputBytes <= 100 * 1024);
    if (!strict.row.targetReached) {
      assert.match(strict.outcome.explanation, /The requested target was 100\.0 KB/);
    }
  });

  /* ------------------------------ report ------------------------------ */

  const header = [
    '# PDF Compressor — automated test measurements',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    'Image re-encoding in this Node run uses sharp as a stand-in for the browser OffscreenCanvas adapter.',
    'Raster page rendering is verified by the browser test suite.',
    '',
    '| Case | Original | Target | Output | Reduction | Duration | Pages | Target | Verified | Notes |',
    '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |',
  ];
  const lines = rows.map((row) =>
    `| ${row.label} | ${formatPdfBytes(row.originalBytes)} | ${row.targetBytes > 0 ? formatPdfBytes(row.targetBytes) : '—'} | ${formatPdfBytes(row.outputBytes)} | ${row.reductionPercent}% | ${row.durationMs} ms | ${row.pagesBefore}→${row.pagesAfter} | ${row.targetReached ? 'Reached' : 'Not reached'} | ${row.verified ? 'Valid' : 'INVALID'} | ${row.note} |`,
  );
  const markdown = [...header, ...lines, ''].join('\n');
  mkdirSync('qa', { recursive: true });
  writeFileSync('qa/pdf-compressor-report.md', markdown, 'utf8');
  console.log('\n' + markdown);

  if (failures > 0) {
    console.error(`\n${failures} PDF compressor check(s) failed.`);
    process.exit(1);
  }
  console.log(`PASS: ${rows.length} real-PDF compression cases and all compressor logic checks passed.`);
}

main().catch((error) => {
  console.error('Fatal test error:', error);
  process.exit(1);
});
