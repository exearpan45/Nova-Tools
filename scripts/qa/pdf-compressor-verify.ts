/**
 * Browser verification for the upgraded PDF Compressor.
 *
 * Unlike the general QA cases (which check the UI reaches a result state),
 * this script reads the produced PDF bytes back out of the blob URL and
 * re-opens them with pdf-lib, so page counts and sizes are proven from the
 * real output. It also exercises the worker progress bar, cancellation and a
 * 390 px mobile viewport.
 *
 * Usage (build + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-compressor-verify.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import sharp from 'sharp';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-compressor-verify';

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

async function noiseJpeg(width: number, height: number, seed: number): Promise<Buffer> {
  const raw = Buffer.alloc(width * height * 3);
  let state = seed >>> 0;
  for (let i = 0; i < raw.length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    raw[i] = state >>> 24;
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 70 }).toBuffer();
}

async function makeTextPdf(path: string, pages: number): Promise<number> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i += 1) {
    const page = doc.addPage([595, 842]);
    page.drawText(`NOVA compressor verification — page ${i + 1}`, { x: 48, y: 780, size: 16, font, color: rgb(0.1, 0.1, 0.2) });
  }
  const bytes = await doc.save();
  writeFileSync(path, bytes);
  return bytes.byteLength;
}

async function makePhotoPdf(path: string, pages: number, width: number, height: number): Promise<number> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) {
    const jpeg = await noiseJpeg(width, height, 1000 + i * 7919);
    const image = await doc.embedJpg(jpeg);
    const page = doc.addPage([595, 842]);
    page.drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
    page.drawText(`Photo page ${i + 1}`, { x: 24, y: 24, size: 10 });
  }
  const bytes = await doc.save();
  writeFileSync(path, bytes);
  return bytes.byteLength;
}

function root(slug: string) {
  return `[data-tool-slug="${slug}"]`;
}

/**
 * The site shows a timed feedback prompt after a tool succeeds, which would
 * cover the buttons this script clicks. Close it automatically in the test
 * browser only; the prompt itself is not what is being verified here.
 */
async function newTestContext(browser: Browser, options: Parameters<Browser['newContext']>[0]) {
  const context = await browser.newContext(options);
  // Plain source string: tsx/esbuild's keepNames helper would otherwise be
  // injected into the function and fail in the page ("__name is not defined").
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

async function uploadPdf(page: Page, path: string): Promise<void> {
  const r = root('pdf-compressor');
  // Once a file is loaded the dropzone is replaced by the roster; reset first.
  const clearAll = page.locator(`${r} button`, { hasText: /^Clear all$/ });
  if ((await clearAll.count()) > 0) {
    await clearAll.first().click();
    await page.locator(`${r} input[type="file"]`).waitFor({ state: 'attached', timeout: 10000 });
  }
  await page.locator(`${r} input[type="file"]`).setInputFiles(path);
  await page.locator(`${r} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 15000 });
}

async function waitForReport(page: Page, timeout = 120000): Promise<void> {
  await page.locator(`${root('pdf-compressor')} [aria-label="Compression report"]`).waitFor({ state: 'visible', timeout });
}

/** Extract selectable text from page 1 with pdf.js (runs in Node via the legacy build). */
async function extractPageText(bytes: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), disableFontFace: true, verbosity: 0 }).promise;
  try {
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((item) => ('str' in item ? item.str : '')).join(' ').trim();
  } finally {
    await doc.destroy();
  }
}

function attachErrorLog(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

async function main(): Promise<void> {
  mkdirSync(WORK_DIR, { recursive: true });
  const textPdf = `${WORK_DIR}/text-3-pages.pdf`;
  const photoPdf = `${WORK_DIR}/photo-4-pages.pdf`;
  const bigPdf = `${WORK_DIR}/photo-12-pages.pdf`;
  const textSize = await makeTextPdf(textPdf, 3);
  const photoSize = await makePhotoPdf(photoPdf, 4, 900, 1273);
  const bigSize = await makePhotoPdf(bigPdf, 12, 900, 1273);
  console.log(`fixtures: text=${textSize}B photo=${photoSize}B big=${bigSize}B`);

  const browser = await launchBrowser();
  try {
    /* --------------------------- desktop: lossless --------------------------- */
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);
    await page.goto(`${BASE_URL}/tools/pdf-compressor`, { waitUntil: 'domcontentloaded' });
    await uploadPdf(page, textPdf);
    await page.locator(`${root('pdf-compressor')} button[data-action="primary"]`).click();
    await waitForReport(page);
    const report = page.locator(`${root('pdf-compressor')} [aria-label="Compression report"]`);
    const losslessText = (await report.innerText()).replace(/\s+/g, ' ');
    const losslessOut = Number(await report.getAttribute('data-output-bytes'));
    const losslessMeta = {
      mode: await report.getAttribute('data-mode'),
      verified: Number(await report.getAttribute('data-verified-pages')),
      original: Number(await report.getAttribute('data-original-bytes')),
    };
    const losslessBytes = await blobBytes(page, `${root('pdf-compressor')} a[download="compressed-document.pdf"]`);
    const losslessDoc = await PDFDocument.load(losslessBytes);
    const losslessOk = losslessBytes.subarray(0, 5).toString('latin1') === '%PDF-'
      && losslessDoc.getPageCount() === 3
      && losslessMeta.mode === 'lossless'
      && losslessMeta.verified === 3
      && losslessMeta.original === textSize
      && losslessOut === losslessBytes.byteLength
      && losslessOut <= textSize
      && /Verified: 3 pages re-opened from the output/.test(losslessText)
      && /Preserve text/.test(losslessText);
    record('lossless compression produces verified PDF bytes', losslessOk,
      `in=${textSize}B out=${losslessOut}B blob=${losslessBytes.byteLength}B pages=${losslessDoc.getPageCount()} mode=${losslessMeta.mode} verified=${losslessMeta.verified}`);

    /* ---------------------------- desktop: raster ---------------------------- */
    await uploadPdf(page, photoPdf);
    const r = root('pdf-compressor');
    await page.locator(`${r} input[type="checkbox"]`).check();
    await page.locator(`${r} input[aria-label="Target PDF size"]`).fill('300');
    await page.locator(`${r} select[aria-label="Target PDF size unit"]`).selectOption('KB');
    await page.locator(`${r} button[data-action="primary"]`).click();
    const percentSamples = new Set<number>();
    let sawRasterText = false;
    const poll = setInterval(async () => {
      try {
        const bar = page.locator(`${r} [role="progressbar"]`);
        if (await bar.count()) {
          const now = Number(await bar.first().getAttribute('aria-valuenow'));
          if (Number.isFinite(now)) percentSamples.add(now);
        }
        const body = await page.locator(r).innerText();
        if (/Rasterizing page \d+ of 4/.test(body)) sawRasterText = true;
      } catch { /* page busy or navigated */ }
    }, 60);
    await waitForReport(page, 180000);
    clearInterval(poll);
    const rasterText = (await report.innerText()).replace(/\s+/g, ' ');
    const rasterMeta = {
      mode: await report.getAttribute('data-mode'),
      verified: Number(await report.getAttribute('data-verified-pages')),
      original: Number(await report.getAttribute('data-original-bytes')),
      output: Number(await report.getAttribute('data-output-bytes')),
    };
    const rasterBytes = await blobBytes(page, `${r} a[download="compressed-document.pdf"]`);
    const rasterDoc = await PDFDocument.load(rasterBytes);
    const rasterOk = rasterBytes.subarray(0, 5).toString('latin1') === '%PDF-'
      && rasterDoc.getPageCount() === 4
      && rasterMeta.mode === 'raster'
      && rasterMeta.verified === 4
      && rasterMeta.original === photoSize
      && rasterMeta.output === rasterBytes.byteLength
      && rasterMeta.output <= 300 * 1024
      && rasterMeta.output < photoSize
      && /Rasterized \(opt-in\)/.test(rasterText)
      && /Reached/.test(rasterText)
      && /Used/.test(rasterText)
      && /text is no longer selectable/i.test(rasterText);
    record('raster compression hits the target with verified PDF bytes', rasterOk,
      `in=${photoSize}B out=${rasterMeta.output}B blob=${rasterBytes.byteLength}B pages=${rasterDoc.getPageCount()} target=${300 * 1024}B mode=${rasterMeta.mode}`);
    record('progress bar and raster status were shown while running', sawRasterText && percentSamples.size >= 2,
      `rasterTextSeen=${sawRasterText} percentSamples=${[...percentSamples].sort((a, b) => a - b).join(',')}`);
    const rows = await report.locator('tbody tr').count();
    record('report lists each raster level tried', rows >= 1 && rows <= 5, `${rows} probe row(s) listed`);

    // Verify with a real text extractor that rasterising removed selectable text
    // (and that the same probe does find text in the original).
    const rasterExtracted = await extractPageText(rasterBytes);
    const originalExtracted = await extractPageText(readFileSync(photoPdf));
    record('rasterised output has no selectable text (original did)', rasterExtracted === '' && /Photo page 1/.test(originalExtracted),
      `original text="${originalExtracted}" raster text="${rasterExtracted}"`);

    /* -------------------------- desktop: cancellation ------------------------ */
    await uploadPdf(page, bigPdf);
    await page.locator(`${r} input[type="checkbox"]`).check();
    await page.locator(`${r} input[aria-label="Target PDF size"]`).fill('100');
    await page.locator(`${r} select[aria-label="Target PDF size unit"]`).selectOption('KB');
    await page.locator(`${r} button[data-action="primary"]`).click();
    await page.waitForFunction((sel) => /Rasterizing page/.test(document.querySelector(sel)?.textContent || ''), r, { timeout: 30000 });
    const cancelButton = page.locator(`${r} button`, { hasText: /^Cancel$/ });
    await cancelButton.waitFor({ state: 'visible', timeout: 5000 });
    const before = Date.now();
    await cancelButton.click();
    await page.waitForFunction((sel) => /Cancelled\. Your original file was not changed\./.test(document.querySelector(sel)?.textContent || ''), r, { timeout: 10000 });
    const cancelMs = Date.now() - before;
    await page.waitForFunction((sel) => {
      const button = document.querySelector(`${sel} button[data-action="primary"]`) as HTMLButtonElement | null;
      return !!button && !button.disabled;
    }, r, { timeout: 10000 });
    const linksAfterCancel = await page.locator(`${r} a[download="compressed-document.pdf"]`).count();
    // Give a terminated-worker race a moment, then confirm nothing arrives later.
    await page.waitForTimeout(1200);
    const stillCancelled = /Cancelled\. Your original file was not changed\./.test((await page.locator(r).innerText()).replace(/\s+/g, ' '));
    record('cancelling stops the raster job promptly and offers no output', cancelMs < 3000 && linksAfterCancel === 0 && stillCancelled,
      `cancel acknowledged in ${cancelMs}ms, download links=${linksAfterCancel}, status stayed cancelled=${stillCancelled}`);

    record('no console errors during desktop runs', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');

    /* ------------------------------ mobile 390px ----------------------------- */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    await mpage.goto(`${BASE_URL}/tools/pdf-compressor`, { waitUntil: 'domcontentloaded' });
    await uploadPdf(mpage, photoPdf);
    const mr = root('pdf-compressor');
    await mpage.locator(`${mr} input[type="checkbox"]`).check();
    await mpage.locator(`${mr} input[aria-label="Target PDF size"]`).fill('400');
    await mpage.locator(`${mr} select[aria-label="Target PDF size unit"]`).selectOption('KB');
    await mpage.locator(`${mr} button[data-action="primary"]`).click();
    await mpage.locator(`${mr} [aria-label="Compression report"]`).waitFor({ state: 'visible', timeout: 180000 });
    const overflow = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const reportVisible = await mpage.locator(`${mr} [aria-label="Compression report"]`).isVisible();
    const tableScrollsInside = await mpage.evaluate((sel) => {
      const wrap = document.querySelector(`${sel} section[aria-label="Compression report"] .overflow-x-auto`) as HTMLElement | null;
      if (!wrap) return true;
      return wrap.scrollWidth > wrap.clientWidth ? getComputedStyle(wrap).overflowX === 'auto' : true;
    }, mr);
    const mbytes = await blobBytes(mpage, `${mr} a[download="compressed-document.pdf"]`);
    const mdoc = await PDFDocument.load(mbytes);
    const mobileOk = overflow.scrollWidth <= overflow.innerWidth + 1 && reportVisible && tableScrollsInside && mdoc.getPageCount() === 4 && mobileErrors.length === 0;
    record('390px mobile: report renders, page does not scroll sideways, output is valid', mobileOk,
      `scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth} reportVisible=${reportVisible} tableScrollsInside=${tableScrollsInside} pages=${mdoc.getPageCount()} errors=${mobileErrors.length}`);
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-report.png`, fullPage: false });
    await context.close();
    await mobile.close();
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} compressor verification checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
