/**
 * Browser verification for the two PDF Studio 2.0 additions that had no
 * browser test yet: PDF to Image and the PDF Page Organizer.
 *
 * PDF to Image checks read the exported PNG/JPEG blobs back and ask sharp for
 * their real format and pixel dimensions at the selected DPI. The Organizer
 * checks read the exported PDF bytes back with pdf-lib and confirm page order,
 * page sizes, rotations and that the original file is unchanged.
 *
 * Usage (build + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-studio2-verify.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-studio2-verify';

let failures = 0;
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail: string) {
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

const root = (slug: string) => `[data-tool-slug="${slug}"]`;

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

async function openTool(page: Page, slug: string) {
  await page.goto(`${BASE_URL}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.locator(`${root(slug)} input[type="file"]`).waitFor({ state: 'attached', timeout: 20000 });
}

async function upload(page: Page, slug: string, paths: string[]) {
  await page.locator(`${root(slug)} input[type="file"]`).setInputFiles(paths);
}

async function makeFixtures() {
  mkdirSync(WORK_DIR, { recursive: true });
  const doc = await PDFDocument.create();
  for (let index = 0; index < 4; index += 1) {
    doc.addPage([200 + 10 * index, 400 + 10 * index]);
  }
  // Page 2 is landscape 300×200 so DPI math is easy to check for JPEG.
  doc.insertPage(1, [300, 200]);
  const pdf = `${WORK_DIR}/studio.pdf`;
  const bytes = await doc.save();
  writeFileSync(pdf, bytes);
  const fake = `${WORK_DIR}/fake.pdf`;
  writeFileSync(fake, 'plain text that is not a PDF');
  return { pdf, fake, sizes: { pdf: bytes.byteLength } };
}

async function blobBytes(page: Page, selector: string): Promise<Buffer> {
  const href = await page.locator(selector).first().getAttribute('href');
  if (!href || !href.startsWith('blob:')) throw new Error(`expected blob href on ${selector}, got ${href}`);
  const list = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url as string)).arrayBuffer())), href);
  return Buffer.from(list);
}

async function main() {
  const fx = await makeFixtures();
  console.log(`fixtures ready in ${WORK_DIR}`);
  const originalHash = readFileSync(fx.pdf);
  const browser = await launchBrowser();
  try {
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);

    /* ----------------------------- PDF to Image ----------------------------- */
    {
      const slug = 'pdf-to-image';
      await openTool(page, slug);
      await upload(page, slug, [fx.pdf]);
      await page.locator(`${root(slug)} input[placeholder="All pages or 1, 3, 5-8"]`).fill('1, 3');
      await page.locator(`${root(slug)} select[aria-label="Resolution"]`).selectOption('72');
      await page.locator(`${root(slug)} button[data-action="primary"]`).click();
      await page.locator(`${root(slug)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 60000 });
      const report = await page.locator(`${root(slug)} [aria-label="Result report"]`).innerText();
      const firstPng = await blobBytes(page, `${root(slug)} a[download="page-1.png"]`);
      const thirdPng = await blobBytes(page, `${root(slug)} a[download="page-3.png"]`);
      const meta1 = await sharp(firstPng).metadata();
      const meta3 = await sharp(thirdPng).metadata();
      record('pdf-to-image: pages "1, 3" at 72 DPI → two PNGs with exact pixel dimensions (200×400 and 210×410)',
        meta1.format === 'png' && meta1.width === 200 && meta1.height === 400
          && meta3.format === 'png' && meta3.width === 210 && meta3.height === 410
          && /PDF to image report/i.test(report) && (await page.locator(`${root(slug)} a[download="page-1.png"]`).count()) === 1,
        `p1=${meta1.format} ${meta1.width}x${meta1.height} p3=${meta3.format} ${meta3.width}x${meta3.height}`);
      record('pdf-to-image: ZIP download is offered', (await page.locator(`${root(slug)} button`, { hasText: 'Download all as ZIP' }).count()) === 1, 'zip button');

      // JPEG export of the landscape page 2: 300×200 pt at 72 DPI → 300×200 px JPEG.
      await upload(page, slug, [fx.pdf]);
      await page.locator(`${root(slug)} input[placeholder="All pages or 1, 3, 5-8"]`).fill('2');
      await page.locator(`${root(slug)} select[aria-label="Image format"]`).selectOption('jpeg');
      await page.locator(`${root(slug)} select[aria-label="Resolution"]`).selectOption('72');
      await page.locator(`${root(slug)} select[aria-label="JPEG quality"]`).selectOption('0.92');
      await page.locator(`${root(slug)} button[data-action="primary"]`).click();
      await page.locator(`${root(slug)} a[download="page-2.jpg"]`).waitFor({ state: 'visible', timeout: 60000 });
      const jpg = await blobBytes(page, `${root(slug)} a[download="page-2.jpg"]`);
      const metaJpg = await sharp(jpg).metadata();
      record('pdf-to-image: page 2 as JPEG at 72 DPI → real JPEG 300×200',
        metaJpg.format === 'jpeg' && metaJpg.width === 300 && metaJpg.height === 200,
        `${metaJpg.format} ${metaJpg.width}x${metaJpg.height}`);

      // Invalid page range → clear alert, no new output.
      await upload(page, slug, [fx.pdf]);
      await page.locator(`${root(slug)} input[placeholder="All pages or 1, 3, 5-8"]`).fill('9');
      await page.locator(`${root(slug)} button[data-action="primary"]`).click();
      await page.waitForFunction((sel) => /outside the document/i.test(document.querySelector(`${sel} [role="alert"]`)?.textContent || ''), root(slug), { timeout: 15000 }).catch(() => undefined);
      const alertText = (await page.locator(`${root(slug)} [role="alert"]`).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      record('pdf-to-image: out-of-range page is refused with a clear alert and no images',
        /outside the document/i.test(alertText) && (await page.locator(`${root(slug)} a[download^="page-"]`).count()) === 0,
        `alert="${alertText}"`);

      // Fake PDF → not a PDF alert.
      await upload(page, slug, [fx.fake]);
      await page.locator(`${root(slug)} input[placeholder="All pages or 1, 3, 5-8"]`).fill('');
      await page.locator(`${root(slug)} button[data-action="primary"]`).click();
      await page.waitForFunction((sel) => /not a PDF/i.test(document.querySelector(`${sel} [role="alert"]`)?.textContent || ''), root(slug), { timeout: 15000 }).catch(() => undefined);
      const fakeAlert = (await page.locator(`${root(slug)} [role="alert"]`).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      record('pdf-to-image: a text file renamed .pdf is refused by content', /not a PDF/i.test(fakeAlert), `alert="${fakeAlert}"`);
    }

    /* --------------------------- PDF Page Organizer --------------------------- */
    {
      const slug = 'pdf-page-organizer';
      await openTool(page, slug);
      await upload(page, slug, [fx.pdf]);
      await page.locator(`${root(slug)} img[alt="Page 1 preview"]`).waitFor({ state: 'visible', timeout: 30000 });
      // Source pages: 1=[200,400] 2=[300,200] 3=[210,410] 4=[220,420] 5=[230,430].
      const itemCount = await page.locator(`${root(slug)} ol[aria-label="PDF pages in output order"] > li`).count();
      record('organizer: 5-page PDF shows 5 page cards and renders thumbnails', itemCount === 5, `cards=${itemCount}`);

      // Move page 2 (source 2, landscape) left → it becomes first.
      await page.locator(`${root(slug)} button[aria-label="Move page 2 left"]`).click();
      // Rotate the first page 90° clockwise.
      await page.locator(`${root(slug)} button[aria-label="Rotate page 1 90 degrees clockwise"]`).click();
      // Duplicate the third card (source 3).
      await page.locator(`${root(slug)} button[aria-label="Duplicate page 3"]`).click();
      // Remove the second card (original source 1).
      await page.locator(`${root(slug)} button[aria-label="Remove page 2"]`).click();
      await page.locator(`${root(slug)} button[data-action="primary"]`).click();
      await page.locator(`${root(slug)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 60000 });
      const report = await page.locator(`${root(slug)} [aria-label="Result report"]`).innerText();
      const reportPages = Number(await page.locator(`${root(slug)} [aria-label="Result report"]`).getAttribute('data-verified-pages'));
      const bytes = await blobBytes(page, `${root(slug)} a[download="organized-document.pdf"]`);
      const outDoc = await PDFDocument.load(bytes, { updateMetadata: false });
      const sizes = outDoc.getPages().map((p) => { const { width, height } = p.getSize(); return [Math.round(width), Math.round(height)]; });
      const rotations = outDoc.getPages().map((p) => ((p.getRotation().angle % 360) + 360) % 360);
      const expectedSizes = [[300, 200], [210, 410], [210, 410], [220, 420], [230, 430]];
      const expectedRotations = [90, 0, 0, 0, 0];
      record('organizer: move + duplicate + remove + rotate exports 5 pages in the planned order, sizes and rotations',
        JSON.stringify(sizes) === JSON.stringify(expectedSizes)
          && JSON.stringify(rotations) === JSON.stringify(expectedRotations)
          && reportPages === 5 && /Organize report/i.test(report),
        `sizes=${JSON.stringify(sizes)} rotations=${JSON.stringify(rotations)} verified=${reportPages}`);
      record('organizer: source PDF is unchanged after export', Buffer.compare(readFileSync(fx.pdf), originalHash) === 0, 'sha unchanged');

      // Try to remove every page: the last card's remove button is disabled.
      await upload(page, slug, [fx.pdf]);
      await page.locator(`${root(slug)} ol[aria-label="PDF pages in output order"] > li`).first().waitFor({ state: 'visible', timeout: 30000 });
      const removeButtons = page.locator(`${root(slug)} button[aria-label^="Remove page"]`);
      const total = await removeButtons.count();
      for (let index = 0; index < total - 1; index += 1) {
        await page.locator(`${root(slug)} button[aria-label="Remove page 1"]`).click();
      }
      const lastDisabled = await page.locator(`${root(slug)} button[aria-label^="Remove page"]`).first().isDisabled();
      record('organizer: removing pages stops at the last page (remove disabled, never an empty PDF)', lastDisabled, `lastDisabled=${lastDisabled}`);
    }

    record('no console errors during the studio 2 runs', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* --------------------------------- mobile -------------------------------- */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    await openTool(mpage, 'pdf-to-image');
    await upload(mpage, 'pdf-to-image', [fx.pdf]);
    const overflow = await mpage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      hasOptions: !!document.querySelector('[data-tool-slug="pdf-to-image"] select[aria-label="Resolution"]'),
    }));
    await mpage.locator(`${root('pdf-to-image')} input[placeholder="All pages or 1, 3, 5-8"]`).fill('1');
    await mpage.locator(`${root('pdf-to-image')} button[data-action="primary"]`).click();
    await mpage.locator(`${root('pdf-to-image')} a[download="page-1.png"]`).waitFor({ state: 'visible', timeout: 60000 });
    const mOverflowAfter = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    record('390px mobile: pdf-to-image controls and result fit without sideways scroll',
      overflow.scrollWidth <= overflow.innerWidth + 1 && mOverflowAfter.scrollWidth <= mOverflowAfter.innerWidth + 1 && overflow.hasOptions && mobileErrors.length === 0,
      `before=${overflow.scrollWidth}/${overflow.innerWidth} after=${mOverflowAfter.scrollWidth}/${mOverflowAfter.innerWidth} errors=${mobileErrors.length}`);

    await openTool(mpage, 'pdf-page-organizer');
    await upload(mpage, 'pdf-page-organizer', [fx.pdf]);
    await mpage.locator(`${root('pdf-page-organizer')} ol[aria-label="PDF pages in output order"] > li`).first().waitFor({ state: 'visible', timeout: 30000 });
    const mOrganizer = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    record('390px mobile: organizer page cards fit without sideways scroll',
      mOrganizer.scrollWidth <= mOrganizer.innerWidth + 1 && mobileErrors.length === 0,
      `scrollWidth=${mOrganizer.scrollWidth} innerWidth=${mOrganizer.innerWidth} errors=${mobileErrors.length}`);
    await mobile.close();
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} PDF Studio 2.0 checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
