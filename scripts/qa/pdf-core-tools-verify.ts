/**
 * Browser byte-level verification for the core PDF tools that run in the
 * shared PDF worker: Merger, Splitter (combine + separate), Extractor,
 * Rotator, Deleter and JPG to PDF.
 *
 * Every check reads the produced PDF bytes back out of the blob: download
 * link and re-opens them with pdf-lib, so page counts, page order, page
 * sizes, rotation angles and image orientation are proven from the real
 * output — not from the preview or the status text.
 *
 * Usage (build + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-core-tools-verify.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import sharp from 'sharp';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-core-verify';

let failures = 0;
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`);
}

async function launchBrowser(): Promise<Browser> {
  const explicit = process.env.QA_CHROMIUM_PATH;
  const systemShell = '/usr/lib/chromium/chromium-headless-shell';
  if (explicit) return chromium.launch({ headless: true, executablePath: explicit });
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    if (!existsSync(systemShell)) throw error;
    return chromium.launch({ headless: true, executablePath: systemShell });
  }
}

/* ------------------------------ test fixtures ------------------------------ */

/** PDF whose page i is (base + 10*i) wide and (base*2 + 10*i) tall: pages are identifiable by size. */
async function makeSizedPdf(path: string, base: number, pageCount: number): Promise<number> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    doc.addPage([base + 10 * i, base * 2 + 10 * i]);
  }
  const bytes = await doc.save();
  writeFileSync(path, bytes);
  return bytes.byteLength;
}

/* -------------------------------- page helpers ------------------------------ */

function root(slug: string): string {
  return `[data-tool-slug="${slug}"]`;
}

async function newTestContext(browser: Browser, options: Parameters<Browser['newContext']>[0]) {
  const context = await browser.newContext(options);
  // Timed feedback prompt after a successful tool run would cover the buttons
  // this script clicks; close it automatically (plain source: tsx's keepNames
  // helper would otherwise break in the page).
  await context.addInitScript({
    content: `
      (() => {
        const closePrompt = () => {
          const close = document.querySelector('[aria-label="Close feedback"]');
          if (close) close.click();
        };
        const start = () => {
          closePrompt();
          new MutationObserver(closePrompt).observe(document.body, { childList: true, subtree: true });
        };
        if (document.body) start();
        else document.addEventListener('DOMContentLoaded', start, { once: true });
      })();
    `,
  });
  return context;
}

function attachErrorLog(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 240)}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message.slice(0, 240)}`));
  return errors;
}

async function openTool(page: Page, slug: string): Promise<string> {
  const r = root(slug);
  await page.goto(`${BASE_URL}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.locator(`${r} input[type="file"]`).waitFor({ state: 'attached', timeout: 20000 });
  return r;
}

async function clearAll(page: Page, slug: string): Promise<void> {
  const r = root(slug);
  const clear = page.locator(`${r} button`, { hasText: /^Clear all$/ });
  if ((await clear.count()) > 0) {
    await clear.first().click();
    await page.locator(`${r} input[type="file"]`).waitFor({ state: 'attached', timeout: 10000 });
  }
}

async function uploadFiles(page: Page, slug: string, paths: string[]): Promise<void> {
  await clearAll(page, slug);
  await page.locator(`${root(slug)} input[type="file"]`).setInputFiles(paths);
  await page.locator(`${root(slug)} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 15000 });
}

async function blobBytes(page: Page, selector: string): Promise<Buffer> {
  const href = await page.locator(selector).first().getAttribute('href');
  if (!href || !href.startsWith('blob:')) throw new Error(`expected a blob: href on ${selector}, got ${href}`);
  const list = await page.evaluate(async (url) => {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    return Array.from(new Uint8Array(buffer));
  }, href);
  return Buffer.from(list);
}

async function runAndWait(page: Page, slug: string, timeout = 60000): Promise<void> {
  const r = root(slug);
  await page.locator(`${r} button[data-action="primary"]`).click();
  await page.locator(`${r} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout });
}

interface ReportMeta {
  output: number;
  original: number;
  verified: number;
  text: string;
}

async function reportMeta(page: Page, slug: string): Promise<ReportMeta> {
  const report = page.locator(`${root(slug)} [aria-label="Result report"]`);
  return {
    output: Number(await report.getAttribute('data-output-bytes')),
    original: Number(await report.getAttribute('data-original-bytes')),
    verified: Number(await report.getAttribute('data-verified-pages')),
    text: (await report.innerText()).replace(/\s+/g, ' '),
  };
}

async function sizesOf(bytes: Buffer): Promise<number[][]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [Math.round(width), Math.round(height)];
  });
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Decoded text of a page's content streams. pdf-lib stores the contents as a
 * PDFArray of PDFRawStream (Flate-compressed when object streams are on), so
 * both the array wrapper and the raw streams have to be unwrapped by hand.
 */
function contentText(doc: PDFDocument, pageIndex: number): string {
  const page = doc.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const items: unknown[] = resolved instanceof PDFArray ? resolved.asArray() : [resolved];
  const parts: string[] = [];
  for (const item of items) {
    const stream = item instanceof PDFRef ? doc.context.lookup(item) : item;
    if (stream instanceof PDFRawStream) {
      parts.push(Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'));
    }
  }
  return parts.join('\n');
}

/** Raw decoded samples of the embedded image XObject with the given pixel width. */
async function embeddedImagePixels(doc: PDFDocument, width: number): Promise<{ width: number; height: number; channels: number; samples: Buffer } | null> {
  const subtypeKey = PDFName.of('Subtype');
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const dict = object.dict;
    if (dict.get(subtypeKey)?.toString() !== '/Image') continue;
    const w = Number(dict.get(PDFName.of('Width'))?.toString());
    if (w !== width) continue;
    const h = Number(dict.get(PDFName.of('Height'))?.toString());
    const colors = Number(dict.get(PDFName.of('ColorSpace'))?.toString() === '/DeviceRGB' ? 3 : 1);
    let samples: Buffer;
    try {
      samples = Buffer.from(decodePDFRawStream(object).decode());
    } catch {
      return null;
    }
    return { width: w, height: h, channels: colors, samples };
  }
  return null;
}

/* ---------------------------------- setup ---------------------------------- */

async function makeFixtures() {
  mkdirSync(WORK_DIR, { recursive: true });
  const a = `${WORK_DIR}/a-two-pages.pdf`;
  const b = `${WORK_DIR}/b-one-page.pdf`;
  const c = `${WORK_DIR}/c-three-pages.pdf`;
  const six = `${WORK_DIR}/six-pages.pdf`;
  const sizes = {
    a: await makeSizedPdf(a, 200, 2), // [200,400] [210,410]
    b: await makeSizedPdf(b, 300, 1), // [300,600]
    c: await makeSizedPdf(c, 400, 3), // [400,800] [410,810] [420,820]
    six: await makeSizedPdf(six, 100, 6), // [100,200] ... [150,250]
  };
  const png = `${WORK_DIR}/flat.png`;
  const upright = `${WORK_DIR}/upright.jpg`;
  const sideways = `${WORK_DIR}/sideways-exif6.jpg`;
  const webp = `${WORK_DIR}/photo.webp`;
  const gif = `${WORK_DIR}/anim.gif`;
  await sharp({ create: { width: 64, height: 32, channels: 3, background: { r: 200, g: 40, b: 40 } } }).png().toFile(png);
  await sharp({ create: { width: 80, height: 40, channels: 3, background: { r: 20, g: 120, b: 220 } } }).jpeg({ quality: 82 }).toFile(upright);
  await sharp({ create: { width: 96, height: 48, channels: 3, background: { r: 30, g: 180, b: 90 } } }).jpeg({ quality: 82 }).withMetadata({ orientation: 6 }).toFile(sideways);
  await sharp({ create: { width: 70, height: 50, channels: 3, background: { r: 90, g: 90, b: 90 } } }).webp().toFile(webp);
  await sharp({ create: { width: 50, height: 50, channels: 3, background: { r: 10, g: 10, b: 10 } } }).gif().toFile(gif);
  return { a, b, c, six, png, upright, sideways, webp, gif, sizes };
}

async function main(): Promise<void> {
  const fx = await makeFixtures();
  console.log(`fixtures ready in ${WORK_DIR}`);
  const browser = await launchBrowser();
  try {
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);

    /* ------------------------------- 1. merger ------------------------------ */
    {
      const slug = 'pdf-merger';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.a, fx.b, fx.c]);
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="merged-document.pdf"]`);
      const sizes = await sizesOf(bytes);
      const expected = [[200, 400], [210, 410], [300, 600], [400, 800], [410, 810], [420, 820]];
      record('merger: 3 files → 6 pages in the listed order, verified from real bytes',
        same(sizes, expected) && meta.verified === 6 && meta.output === bytes.byteLength && meta.original === fx.sizes.a + fx.sizes.b + fx.sizes.c && /merge report/i.test(meta.text) && /3 files merged in the order listed/i.test(meta.text),
        `sizes=${JSON.stringify(sizes)} verified=${meta.verified} out=${meta.output}B blob=${bytes.byteLength}B`);
    }

    /* ------------------------------ 2. jpg-to-pdf --------------------------- */
    {
      const slug = 'jpg-to-pdf';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.upright, fx.png, fx.sideways, fx.webp, fx.gif]);
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="converted-images.pdf"]`);
      const sizes = await sizesOf(bytes);
      // upright 80x40, png 64x32, EXIF-6 96x48 stored → 48x96 upright, webp 70x50, gif 50x50
      const expected = [[80, 40], [64, 32], [48, 96], [70, 50], [50, 50]];
      const uprightJpeg = readFileSync(fx.upright);
      const jpegVerbatim = bytes.includes(uprightJpeg);
      // PNG pixels must survive losslessly: compare the decoded image XObject
      // sample-by-sample against the original PNG's raw pixels.
      const pngDoc = await PDFDocument.load(bytes);
      const pngImage = await embeddedImagePixels(pngDoc, 64);
      const pngRaw: Buffer = await sharp(fx.png).removeAlpha().raw().toBuffer();
      const pngLossless = !!pngImage && pngImage.width === 64 && pngImage.height === 32 && pngImage.channels === 3 && pngImage.samples.equals(pngRaw);
      record('jpg-to-pdf (default): 5 images → 5 pages, EXIF-rotated photo turned upright',
        same(sizes, expected) && meta.verified === 5 && meta.output === bytes.byteLength && /3 images decoded and re-encoded/.test(meta.text),
        `sizes=${JSON.stringify(sizes)} verified=${meta.verified} notes="${meta.text.slice(0, 150)}"`);
      record('jpg-to-pdf: upright JPG bytes kept verbatim in the PDF; PNG stored losslessly (identical pixels)',
        jpegVerbatim && pngLossless,
        `JPEG verbatim=${jpegVerbatim} PNG pixels identical=${pngLossless} (${pngRaw.length}B raw vs ${pngImage?.samples.length ?? 0}B embedded)`);

      // A4 paper layout: force portrait, 0.5 in margin. The wide PNG (64x32) must be
      // centred inside the 595.28 x 841.89 pt box with the 36 pt margin.
      await clearAll(page, slug);
      await page.locator(`${root(slug)} input[type="file"]`).setInputFiles([fx.png]);
      await page.locator(`${r} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 15000 });
      await page.locator(`${r} select[aria-label="Page size"]`).selectOption('a4');
      await page.locator(`${r} select[aria-label="Page orientation"]`).selectOption('portrait');
      await page.locator(`${r} select[aria-label="Page margin"]`).selectOption('36');
      await runAndWait(page, slug);
      const a4Bytes = await blobBytes(page, `${r} a[download="converted-images.pdf"]`);
      const a4Doc = await PDFDocument.load(a4Bytes);
      const a4Page = a4Doc.getPage(0);
      const { width: pw, height: ph } = a4Page.getSize();
      const stream = contentText(a4Doc, 0);
      // pdf-lib emits the placement as a chain of `cm` matrices (translate, identity,
      // scale, identity, then `/Image Do`), so combine them into the final CTM.
      let ctm = [1, 0, 0, 1, 0, 0];
      let matrixCount = 0;
      for (const match of stream.matchAll(/([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm/g)) {
        const [a, b, c, d, e, f] = match.slice(1).map(Number);
        // PDF `cm` concatenates: CTM' = M × CTM (each new matrix applies before the old one).
        ctm = [
          a * ctm[0] + b * ctm[2], a * ctm[1] + b * ctm[3],
          c * ctm[0] + d * ctm[2], c * ctm[1] + d * ctm[3],
          e * ctm[0] + f * ctm[2] + ctm[4], e * ctm[1] + f * ctm[3] + ctm[5],
        ];
        matrixCount += 1;
      }
      const matrix = matrixCount > 0 ? ctm : null;
      const [dw, dh, dx, dy] = matrix ? [matrix[0], matrix[3], matrix[4], matrix[5]] : [NaN, NaN, NaN, NaN];
      // The image draw operator must follow the transform.
      const drawsImage = /\/[^\s/]+ Do/.test(stream);
      const boxW = pw - 72;
      const boxH = ph - 72;
      const scale = Math.min(boxW / 64, boxH / 32);
      const want = { w: 64 * scale, h: 32 * scale, x: 36, y: 36 + (boxH - 32 * scale) / 2 };
      const near = (x: number, y: number) => Math.abs(x - y) < 0.6;
      record('jpg-to-pdf (A4, portrait, 0.5 in margin): image fitted and centred inside the margins',
        near(pw, 595.28) && near(ph, 841.89) && matrix !== null && drawsImage && near(dw, want.w) && near(dh, want.h) && near(dx, want.x) && near(dy, want.y),
        `page=${pw.toFixed(1)}x${ph.toFixed(1)} draw=${dw.toFixed(1)}x${dh.toFixed(1)} at (${dx.toFixed(1)}, ${dy.toFixed(1)}) imageDrawn=${drawsImage}, expected ${want.w.toFixed(1)}x${want.h.toFixed(1)} at (${want.x.toFixed(1)}, ${want.y.toFixed(1)})`);

      // Invalid image: a text file renamed to .jpg must be refused with the file name, no output, no console error.
      const fake = `${WORK_DIR}/not-really.jpg`;
      writeFileSync(fake, 'this is plain text, not a picture');
      await uploadFiles(page, slug, [fake]);
      await page.locator(`${r} button[data-action="primary"]`).click();
      // Wait for the job to settle: the error alert appears, or the button is usable again.
      await page.waitForFunction((sel) => {
        const tool = document.querySelector(sel);
        const alert = tool?.querySelector('[role="alert"]');
        return !!alert && /not-really\.jpg/.test(alert.textContent || '');
      }, root(slug), { timeout: 15000 }).catch(() => undefined);
      const alertText = ((await page.locator(`${r} [role="alert"]`).first().innerText().catch(() => '')) || '').replace(/\s+/g, ' ');
      const links = await page.locator(`${r} a[download="converted-images.pdf"]`).count();
      record('jpg-to-pdf: a fake .jpg is rejected by its content (named in the error), no download offered',
        /not-really\.jpg/.test(alertText) && /not an image this tool recognises/.test(alertText) && links === 0,
        `alert="${alertText}" links=${links}`);
    }

    /* ------------------------- 3. extractor / 4. deleter / 5. rotator -------- */
    const sixExpected = [[100, 200], [110, 210], [120, 220], [130, 230], [140, 240], [150, 250]];
    {
      const slug = 'pdf-page-extractor';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.six]);
      await page.locator(`${r} input[placeholder="1, 2, 4-6"]`).fill('2, 4-5');
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="selected-pages.pdf"]`);
      const sizes = await sizesOf(bytes);
      record('extractor: pages "2, 4-5" → 3 pages in that order (sizes match source pages 2, 4, 5)',
        same(sizes, [[110, 210], [130, 230], [140, 240]]) && meta.verified === 3 && meta.output === bytes.byteLength && /Copied pages 2, 4, 5 from the 6-page original/.test(meta.text),
        `sizes=${JSON.stringify(sizes)} verified=${meta.verified}`);
    }
    {
      const slug = 'pdf-page-deleter';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.six]);
      await page.locator(`${r} input[aria-label="Pages to remove"]`).fill('1, 6');
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="page-removed.pdf"]`);
      const sizes = await sizesOf(bytes);
      record('deleter: removes pages 1 and 6 only, leaving pages 2–5 in order',
        same(sizes, sixExpected.slice(1, 5)) && meta.verified === 4 && meta.output === bytes.byteLength && /Removed pages 1, 6 of 6\. 4 pages remain/.test(meta.text),
        `sizes=${JSON.stringify(sizes)} verified=${meta.verified}`);

      // Guard: selecting every page must fail with a clear message and no download.
      await clearAll(page, slug);
      await page.locator(`${root(slug)} input[type="file"]`).setInputFiles([fx.six]);
      await page.locator(`${r} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 15000 });
      await page.locator(`${r} input[aria-label="Pages to remove"]`).fill('1-6');
      await page.locator(`${r} button[data-action="primary"]`).click();
      await page.waitForFunction((sel) => {
        const alert = document.querySelector(`${sel} [role="alert"]`);
        return !!alert && /You selected all 6 pages/.test(alert.textContent || '');
      }, root(slug), { timeout: 15000 }).catch(() => undefined);
      const alertText = ((await page.locator(`${r} [role="alert"]`).first().innerText().catch(() => '')) || '').replace(/\s+/g, ' ');
      const links = await page.locator(`${r} a[download="page-removed.pdf"]`).count();
      record('deleter: refuses to remove every page with a clear message and no output',
        /You selected all 6 pages/.test(alertText) && /at least one page/.test(alertText) && links === 0,
        `alert="${alertText}" links=${links}`);
    }
    {
      const slug = 'pdf-page-rotator';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.six]);
      await page.locator(`${r} input[aria-label="Pages to rotate"]`).fill('1, 6');
      await page.locator(`${r} button`, { hasText: '180° Clockwise' }).click();
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="rotated-document.pdf"]`);
      const doc = await PDFDocument.load(bytes);
      const rotations = doc.getPages().map((p) => ((p.getRotation().angle % 360) + 360) % 360);
      const sizes = await sizesOf(bytes);
      record('rotator: pages 1 and 6 turned 180°, other pages untouched, dimensions preserved',
        same(rotations, [180, 0, 0, 0, 0, 180]) && same(sizes, sixExpected) && meta.verified === 6 && meta.output === bytes.byteLength,
        `rotations=${JSON.stringify(rotations)} sizes=${JSON.stringify(sizes)}`);
    }

    /* ------------------------------- 6. splitter ----------------------------- */
    {
      const slug = 'pdf-splitter';
      const r = await openTool(page, slug);
      await uploadFiles(page, slug, [fx.six]);
      await page.locator(`${r} input[placeholder="1, 2, 4-6"]`).fill('2, 4-5');
      await runAndWait(page, slug);
      const meta = await reportMeta(page, slug);
      const bytes = await blobBytes(page, `${r} a[download="selected-pages.pdf"]`);
      const sizes = await sizesOf(bytes);
      record('splitter (one PDF): pages "2, 4-5" → one 3-page PDF in that order',
        same(sizes, [[110, 210], [130, 230], [140, 240]]) && meta.verified === 3 && meta.output === bytes.byteLength,
        `sizes=${JSON.stringify(sizes)} verified=${meta.verified}`);

      // Separate files mode: one PDF per selected page.
      await clearAll(page, slug);
      await page.locator(`${root(slug)} input[type="file"]`).setInputFiles([fx.six]);
      await page.locator(`${r} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 15000 });
      await page.locator(`${r} input[placeholder="1, 2, 4-6"]`).fill('2, 5');
      await page.locator(`${r} input[name="split-mode"]`).nth(1).check();
      await runAndWait(page, slug);
      const section = page.locator(`${r} [aria-label="Split PDF downloads"]`);
      const links = section.locator('a[download]');
      const count = await links.count();
      const names: string[] = [];
      const eachSizes: number[][][] = [];
      for (let i = 0; i < count; i += 1) {
        names.push((await links.nth(i).getAttribute('download')) || '');
        const href = await links.nth(i).getAttribute('href');
        const list = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url as string)).arrayBuffer())), href);
        eachSizes.push(await sizesOf(Buffer.from(list)));
      }
      const sepMeta = await reportMeta(page, slug);
      record('splitter (separate): pages "2, 5" → two one-page PDFs, each re-opened and checked',
        count === 2 && same(names, ['page-2.pdf', 'page-5.pdf']) && same(eachSizes, [[[110, 210]], [[140, 240]]]) && sepMeta.verified === 2 && /split report/i.test(sepMeta.text),
        `names=${names.join(', ')} sizes=${JSON.stringify(eachSizes)}`);
    }

    record('no console errors during the core tool runs', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');

    /* --------------------------------- mobile -------------------------------- */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    const mr = await openTool(mpage, 'jpg-to-pdf');
    await uploadFiles(mpage, 'jpg-to-pdf', [fx.upright, fx.png]);
    const overflow = await mpage.evaluate(() => {
      const options = document.querySelector('[data-tool-slug="jpg-to-pdf"] select[aria-label="Page size"]') as HTMLElement | null;
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, hasOptions: !!options };
    });
    await mpage.locator(`${mr} select[aria-label="Page size"]`).selectOption('a4');
    await runAndWait(mpage, 'jpg-to-pdf');
    const mbytes = await blobBytes(mpage, `${mr} a[download="converted-images.pdf"]`);
    const msizes = await sizesOf(mbytes);
    // A4 auto: 80x40 upright → landscape [841.89, 595.28]; 64x32 png → landscape as well.
    const mobileOk = overflow.scrollWidth <= overflow.innerWidth + 1 && overflow.hasOptions && msizes.length === 2
      && msizes.every(([w, h]) => Math.round(w) === 842 && Math.round(h) === 595) && mobileErrors.length === 0;
    record('390px mobile: jpg-to-pdf options render, no sideways scroll, A4 output is valid',
      mobileOk, `scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth} sizes=${JSON.stringify(msizes)} errors=${mobileErrors.length}`);
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-jpg-to-pdf.png` });
    await mobile.close();
    await context.close();
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} core tool verification checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
