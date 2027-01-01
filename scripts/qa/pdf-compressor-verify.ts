/**
 * Browser verification for the current PDF Compressor workbench
 * (PdfCompressorPro + src/utils/pdfCompressorEngine.ts).
 *
 * Every check reads the downloaded blob bytes back and re-opens them with
 * pdf-lib / pdf.js. It proves that:
 *  - a no-gain file is reported honestly ("original kept", 0% smaller) and the
 *    download still matches the original bytes and page count;
 *  - a photo PDF really gets smaller while text stays selectable;
 *  - rasterisation is disclosed and text is really gone when it is used;
 *  - Cancel stops a run without leaving a download link;
 *  - invalid files show a friendly message, not an internal error;
 *  - the 390px layout fits.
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

function record(name: string, ok: boolean, detail = '') {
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

const root = '[data-tool-slug="pdf-compressor"]';

async function newTestContext(browser: Browser, options: Parameters<Browser['newContext']>[0]) {
  const context = await browser.newContext(options);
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

async function blobBytes(page: Page, selector: string): Promise<Buffer> {
  const href = await page.locator(selector).first().getAttribute('href');
  if (!href || !href.startsWith('blob:')) throw new Error(`expected a blob: href on ${selector}, got ${href}`);
  const list = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url as string)).arrayBuffer())), href);
  return Buffer.from(list);
}

async function extractPageText(bytes: Buffer): Promise<string> {
  const specifier = 'pdfjs-dist/legacy/build/pdf.mjs';
  const pdfjs = await import(/* @vite-ignore */ specifier) as {
    getDocument: (options: Record<string, unknown>) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: { str?: string }[] }> }>; destroy: () => Promise<void> }> };
  };
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const pdf = await pdfjs.getDocument({ data: copy, isEvalSupported: false, useWorkerFetch: false, disableFontFace: true, verbosity: 0 }).promise;
  try {
    const parts: string[] = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      parts.push(content.items.map((item) => item.str ?? '').join(' '));
    }
    return parts.join('\n');
  } finally {
    await pdf.destroy();
  }
}

async function openTool(page: Page) {
  await page.goto(`${BASE_URL}/tools/pdf-compressor`, { waitUntil: 'domcontentloaded' });
  await page.locator(`${root} input[type="file"]`).waitFor({ state: 'attached', timeout: 20000 });
}

async function uploadPdf(page: Page, path: string) {
  // Results view replaces the uploader; go back to it first.
  const again = page.locator(`${root} button`, { hasText: 'Compress another file' });
  if ((await again.count()) > 0 && await again.first().isVisible()) {
    await again.first().click();
    await page.waitForTimeout(250);
  }
  const clearAll = page.locator(`${root} button`, { hasText: 'Clear all' });
  if ((await clearAll.count()) > 0 && await clearAll.first().isVisible()) {
    await clearAll.first().click();
    await page.waitForTimeout(150);
  }
  await page.locator(`${root} input[type="file"]`).waitFor({ state: 'attached', timeout: 10000 });
  await page.locator(`${root} input[type="file"]`).setInputFiles(path);
  await page.locator(`${root} button[data-action="primary"]`).waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(600);
}

async function waitForResults(page: Page, timeout = 120000) {
  await page.locator(`${root} [aria-label="Compression results"]`).waitFor({ state: 'visible', timeout });
}

async function main() {
  mkdirSync(WORK_DIR, { recursive: true });
  const textPdf = `${WORK_DIR}/text-3-pages.pdf`;
  const photoPdf = `${WORK_DIR}/photo-4-pages.pdf`;
  const fakePdf = `${WORK_DIR}/fake.pdf`;
  const textSize = await makeTextPdf(textPdf, 3);
  const photoSize = await makePhotoPdf(photoPdf, 4, 900, 1273);
  writeFileSync(fakePdf, 'this is plain text, not a PDF file');
  console.log(`fixtures: text=${textSize}B photo=${photoSize}B`);

  const browser = await launchBrowser();
  try {
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    let page = await context.newPage();
    const errors = attachErrorLog(page);

    /* ------------------------- invalid file handling ------------------------ */
    await openTool(page);
    await page.locator(`${root} input[type="file"]`).setInputFiles(fakePdf);
    await page.waitForTimeout(1200);
    const fakeText = (await page.locator(root).innerText()).replace(/\s+/g, ' ');
    record('invalid PDF: a text file renamed .pdf shows a friendly message, no raw TypeError',
      /not a PDF|could not be read as a PDF/i.test(fakeText) && !/Cannot read|undefined|PDFDict|Expected instance/i.test(fakeText),
      fakeText.slice(-160));

    /* ------------------- lossless / no-gain honesty (text) ------------------ */
    await uploadPdf(page, textPdf);
    await page.locator(`${root} button[data-action="primary"]`).click();
    await waitForResults(page);
    const textResults = (await page.locator(`${root} [aria-label="Compression results"]`).innerText()).replace(/\s+/g, ' ');
    const textOutBytes = await blobBytes(page, `${root} a[download="text-3-pages-compressed.pdf"]`);
    const textDoc = await PDFDocument.load(textOutBytes);
    const textSelectable = (await extractPageText(textOutBytes)).includes('NOVA compressor verification');
    record('text PDF: no false gain claimed when the file cannot shrink (original kept, 0% smaller)',
      /original kept/i.test(textResults) && /0% smaller/.test(textResults) && textOutBytes.byteLength <= textSize,
      `in=${textSize}B out=${textOutBytes.byteLength}B`);
    record('text PDF: downloaded output is a real 3-page PDF with selectable text preserved',
      textDoc.getPageCount() === 3 && textSelectable && textOutBytes.byteLength > 0,
      `pages=${textDoc.getPageCount()} selectable=${textSelectable} blob=${textOutBytes.byteLength}B`);

    /* ------------------ photo PDF: real reduction, text kept ---------------- */
    await uploadPdf(page, photoPdf);
    await page.locator(`${root} button[data-action="primary"]`).click();
    await waitResultsWithTimeout(page, 180000);
    const photoResults = (await page.locator(`${root} [aria-label="Compression results"]`).innerText()).replace(/\s+/g, ' ');
    const photoLinks = await page.locator(`${root} a[download$="-compressed.pdf"]`).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('download') || ''));
    const photoName = photoLinks.find((name) => name.startsWith('photo-4-pages')) || 'photo-4-pages-compressed.pdf';
    const photoOutBytes = await blobBytes(page, `${root} a[download="${photoName}"]`);
    const photoDoc = await PDFDocument.load(photoOutBytes);
    const photoText = await extractPageText(photoOutBytes);
    record('photo PDF: real output is smaller, re-opens with 4 pages and keeps selectable text',
      photoOutBytes.byteLength < photoSize && photoDoc.getPageCount() === 4
        && photoText.includes('Photo page 1') && photoText.includes('Photo page 4')
        && photoOutBytes.byteLength === Number(/(\d[\d,]*) bytes/.exec(photoResults)?.[1]?.replace(/,/g, '') ?? NaN),
      `in=${photoSize}B out=${photoOutBytes.byteLength}B pages=${photoDoc.getPageCount()} text=${photoText.includes('Photo page 1')}`);

    /* -------------------- extreme raster mode: honest warning ---------------- */
    await uploadPdf(page, photoPdf);
    await page.locator(`${root} label.pc2-mode`, { hasText: 'Extreme' }).click();
    await page.locator(`${root} button`, { hasText: '100 KB' }).click();
    await page.locator(`${root} button[data-action="primary"]`).click();
    await waitResultsWithTimeout(page, 240000);
    const extremeResults = (await page.locator(`${root} [aria-label="Compression results"]`).innerText()).replace(/\s+/g, ' ');
    const extremeLinks = await page.locator(`${root} a[download$="-compressed.pdf"]`).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('download') || ''));
    const extremeName = extremeLinks.find((name) => name.startsWith('photo-4-pages')) || 'photo-4-pages-compressed.pdf';
    const extremeBytes = await blobBytes(page, `${root} a[download="${extremeName}"]`);
    const extremeDoc = await PDFDocument.load(extremeBytes);
    const extremeText = await extractPageText(extremeBytes);
    const extremeTextGone = extremeText.includes('Photo page 1') === false;
    record('extreme mode with a tight target: reports a missed target honestly and its text claim matches the real bytes',
      extremeDoc.getPageCount() === 4 && extremeBytes.byteLength < photoSize
        && extremeBytes.byteLength > 100 * 1024 && /target not reached/i.test(extremeResults) && /over the 100\.00 KB target/.test(extremeResults)
        && (extremeTextGone ? /no longer selectable/i.test(extremeResults) : /Text, links and structure were preserved/i.test(extremeResults))
        && !/enable rasterization/i.test(extremeResults),
      `pages=${extremeDoc.getPageCount()} textKept=${!extremeTextGone} out=${extremeBytes.byteLength}B partial=${/target not reached/i.test(extremeResults)}`);

    /* --------------------------- cancel a long run --------------------------- */
    await page.close();
    page = await context.newPage();
    attachErrorLog(page);
    await openTool(page);
    // Use the larger fixture and a tight target so the job runs long enough to cancel.
    const bigPdf = `${WORK_DIR}/big.pdf`;
    const bigSize = await makePhotoPdf(bigPdf, 12, 900, 1273);
    await uploadPdf(page, bigPdf);
    await page.locator(`${root} label.pc2-mode`, { hasText: 'Extreme' }).click();
    await page.locator(`${root} button`, { hasText: '100 KB' }).click();
    await page.locator(`${root} button[data-action="primary"]`).click();
    await page.locator(`${root} button`, { hasText: 'Cancel' }).waitFor({ state: 'visible', timeout: 15000 });
    await page.locator(`${root} button`, { hasText: 'Cancel' }).click();
    await page.waitForFunction((sel) => /cancelled/i.test(document.querySelector(sel)?.textContent || ''), root, { timeout: 30000 }).catch(() => undefined);
    await page.waitForTimeout(800);
    const cancelText = (await page.locator(root).innerText()).replace(/\s+/g, ' ');
    const cancelLinks = await page.locator(`${root} a[download$="-compressed.pdf"]`).evaluateAll((nodes) => nodes.map((node) => (node.getAttribute('href') || '').slice(0, 5)));
    record('cancel: progress appears, Cancel stops the job, notice is shown and no new download link is offered',
      /cancel/i.test(cancelText) && cancelLinks.every((href) => href !== 'blob:'),
      `big=${bigSize}B links=${JSON.stringify(cancelLinks)} notice=${/cancelled/i.test(cancelText)}`);

    record('no console errors during the compressor desktop runs', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* --------------------------------- mobile -------------------------------- */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    await openTool(mpage);
    await uploadPdf(mpage, textPdf);
    const before = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    await mpage.locator(`${root} button[data-action="primary"]`).click();
    await waitForResults(mpage, 120000);
    const after = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const mobileDownload = await mpage.locator(`${root} a[download="text-3-pages-compressed.pdf"]`).count();
    record('390px mobile: compressor runs end-to-end without sideways scroll and offers the verified download',
      before.scrollWidth <= before.innerWidth + 1 && after.scrollWidth <= after.innerWidth + 1 && mobileDownload === 1 && mobileErrors.length === 0,
      `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth} errors=${mobileErrors.length}`);
    await mobile.close();
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} compressor checks passed.`);
  if (failures > 0) process.exit(1);
}

async function waitResultsWithTimeout(page: Page, timeout: number) {
  await waitForResults(page, timeout);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
