/**
 * Browser verification for the three file-based PDF Lab tools: PDF Page
 * Numberer, PDF Bates Numberer and PDF Page Size Report (engine ops
 * `numberPdfPages`, `batesNumberPdf`, `reportPdfPageSizes` in src/utils/pdf/lab.ts).
 *
 * Every stamped check downloads the real output file, re-opens it with pdf-lib
 * and reads the page content streams: the drawn label's WinAnsi hex must be
 * present as `<hex> Tj`, and its text matrix must sit at the position the form
 * asked for (bottom-centre / top-right / bottom-right, including a /Rotate 90
 * page where the label stays upright on the displayed page). Page count, page
 * sizes, rotation, original body text and the document title must survive.
 *
 * The page size report is checked against documents with known truth (A4,
 * Letter, a rotated A4 and a custom 300×200 pt page), including the summary
 * tiles, the ordered size groups and the downloadable text report.
 *
 * Validation and error paths are exercised through the real interface:
 * unknown pattern tokens, a pattern without {n}, a Cyrillic pattern (refused by
 * the engine with a clear alert), out-of-range pages, a tiny page that forces
 * shrink-to-fit, digit overflow for Bates numbers, plus encrypted, damaged and
 * non-PDF files. Cancellation uses a test-only init script that delays the
 * worker's first postMessage by 1.4 s, then a fresh run must succeed.
 *
 * Usage (build + prerender + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-lab-verify.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { PDFArray, PDFDocument, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream, degrees, rgb } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-lab-verify';

let failures = 0;
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`);
}

/* ------------------------------- browser setup ------------------------------ */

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

/** Plain-source init scripts (tsx's keepNames helper would otherwise break in the page). */
const CLOSE_FEEDBACK_SCRIPT = `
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
`;

/** Test-only: delay the first message to every PDF worker by 1.4 s so Cancel can be clicked. */
const SLOW_WORKER_SCRIPT = `
  (() => {
    const Native = window.Worker;
    function SlowTestWorker(url, options) {
      const worker = new Native(url, options);
      const post = worker.postMessage.bind(worker);
      worker.postMessage = (...args) => { setTimeout(() => post(...args), 1400); };
      return worker;
    }
    SlowTestWorker.prototype = Native.prototype;
    window.Worker = SlowTestWorker;
  })();
`;

async function newTestContext(browser: Browser, options: Parameters<Browser['newContext']>[0], extraScripts: string[] = []) {
  const context = await browser.newContext(options);
  for (const content of [CLOSE_FEEDBACK_SCRIPT, ...extraScripts]) await context.addInitScript({ content });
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

const root = (slug: string) => `[data-tool-slug="${slug}"]`;
const compact = (text: string) => text.replace(/\s+/g, ' ').trim();

async function openTool(page: Page, slug: string): Promise<void> {
  await page.goto(`${BASE_URL}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.locator(`${root(slug)} input[type="file"]`).first().waitFor({ state: 'attached', timeout: 20000 });
}

async function upload(page: Page, slug: string, paths: string[], inputIndex = 0): Promise<void> {
  await page.locator(`${root(slug)} input[type="file"]`).nth(inputIndex).setInputFiles(paths);
}

async function waitForAlert(page: Page, slug: string, pattern: RegExp, timeout = 15000): Promise<string> {
  await page.waitForFunction(
    ({ selector, source, flags }) => {
      const alert = document.querySelector(`${selector} [role="alert"]`);
      return !!alert && new RegExp(source, flags).test(alert.textContent || '');
    },
    { selector: root(slug), source: pattern.source, flags: pattern.flags },
    { timeout },
  ).catch(() => undefined);
  return (await page.locator(`${root(slug)} [role="alert"]`).first().innerText().catch(() => '')).trim();
}

async function waitForText(page: Page, slug: string, pattern: RegExp, timeout = 20000): Promise<void> {
  await page.waitForFunction(
    ({ selector, source, flags }) => new RegExp(source, flags).test(document.querySelector(selector)?.textContent || ''),
    { selector: root(slug), source: pattern.source, flags: pattern.flags },
    { timeout },
  ).catch(() => undefined);
}

async function waitForField(page: Page, selector: string, timeout = 20000): Promise<void> {
  await page.waitForFunction(
    (source) => {
      const element = document.querySelector(source);
      return !!element && !(element as HTMLInputElement).disabled && getComputedStyle(element).visibility !== 'hidden';
    },
    selector,
    { timeout },
  ).catch(() => undefined);
}

/** Visible status banner text: the longest non-empty [role="status"] text inside the tool. */
async function statusText(page: Page, slug: string): Promise<string> {
  const texts = await page.locator(`${root(slug)} [role="status"]`).allInnerTexts().catch(() => []);
  const visible = texts.map(compact).filter(Boolean).sort((a, b) => b.length - a.length);
  return visible[0] || '';
}

async function toolText(page: Page, slug: string): Promise<string> {
  return compact(await page.locator(root(slug)).innerText().catch(() => ''));
}

async function resetTool(page: Page, slug: string): Promise<void> {
  await page.locator(`${root(slug)} button[data-action="reset"]`).first().click();
  await page.waitForTimeout(120);
}

/** Clicks the tool's primary button and returns the suggested name plus the saved bytes. */
async function runAndDownload(page: Page, slug: string, outPath: string): Promise<{ name: string; bytes: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.locator(`${root(slug)} button[data-action="primary"]`).click(),
  ]);
  await download.saveAs(outPath);
  return { name: download.suggestedFilename(), bytes: readFileSync(outPath) };
}

/* ------------------------------ PDF byte helpers ----------------------------- */

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

const near = (a: number, b: number, tol = 0.08) => Math.abs(a - b) <= tol;
const fixed = (value: number) => value.toFixed(2);

/** Build a small PDF with a correct xref table from raw object strings. */
function buildRawPdf(objects: string[], extraTrailer = '', version = '1.4'): Buffer {
  let body = `%PDF-${version}\n`;
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${extraTrailer} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

/** Decoded content streams of a page joined together. */
function contentText(doc: PDFDocument, pageIndex: number): string {
  const contents = doc.getPage(pageIndex).node.Contents();
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const items: unknown[] = resolved instanceof PDFArray ? resolved.asArray() : [resolved];
  const parts: string[] = [];
  for (const item of items) {
    const stream = item instanceof PDFRef ? doc.context.lookup(item) : item;
    if (stream instanceof PDFRawStream) parts.push(Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'));
  }
  return parts.join('\n');
}

interface DrawnText {
  text: string;
  hex: string;
  size: number;
  matrix: [number, number, number, number, number, number];
}

/** Every `<hex> Tj` run in a page's content stream with its font size and text matrix. */
function drawnTexts(doc: PDFDocument, pageIndex: number): DrawnText[] {
  const content = contentText(doc, pageIndex);
  const drawn: DrawnText[] = [];
  let size = 0;
  let matrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  const pattern = /\/([A-Za-z0-9+_.-]+)\s+([\d.]+)\s+Tf|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|<([0-9A-Fa-f]+)>\s*Tj/g;
  for (const match of content.matchAll(pattern)) {
    if (match[1] !== undefined) {
      size = Number(match[2]);
    } else if (match[3] !== undefined) {
      matrix = [Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]), Number(match[7]), Number(match[8])];
    } else if (match[9] !== undefined) {
      // WinAnsi bytes: windows-1252 decodes 0x80–0x9F (em dash, quotes, …) correctly.
      drawn.push({
        text: new TextDecoder('windows-1252').decode(Buffer.from(match[9], 'hex')),
        hex: match[9].toUpperCase(),
        size,
        matrix,
      });
    }
  }
  return drawn;
}

const labelsOn = (doc: PDFDocument, pageIndex: number): string[] => drawnTexts(doc, pageIndex).map((item) => item.text);

/* --------------------------------- fixtures --------------------------------- */

async function makeFixtures() {
  mkdirSync(WORK_DIR, { recursive: true });
  const paths = {
    mixed: `${WORK_DIR}/mixed.pdf`,
    small: `${WORK_DIR}/small.pdf`,
    notPdf: `${WORK_DIR}/not-a-pdf.pdf`,
    damaged: `${WORK_DIR}/damaged.pdf`,
    encrypted: `${WORK_DIR}/encrypted.pdf`,
  };

  // mixed.pdf — A4, US Letter, A4 with /Rotate 90 and a 300×200 pt custom page, each with body text.
  const mixed = await PDFDocument.create();
  const font = await mixed.embedFont(StandardFonts.Helvetica);
  mixed.setTitle('Lab fixture');
  const specs: { size: [number, number]; body: string; rotate?: number }[] = [
    { size: [595.28, 841.89], body: 'First page body' },
    { size: [612, 792], body: 'Second page body' },
    { size: [595.28, 841.89], body: 'Third page rotated', rotate: 90 },
    { size: [300, 200], body: 'Fourth page small' },
  ];
  for (const spec of specs) {
    const page = mixed.addPage(spec.size);
    page.drawText(spec.body, { x: 24, y: spec.size[1] - 44, size: 10, font, color: rgb(0, 0, 0) });
    if (spec.rotate) page.setRotation(degrees(spec.rotate));
  }
  const mixedBytes = Buffer.from(await mixed.save());
  writeFileSync(paths.mixed, mixedBytes);

  // small.pdf — one 160×120 pt page: a 48 pt label must shrink to fit inside a 10 mm margin.
  const small = await PDFDocument.create();
  const smallFont = await small.embedFont(StandardFonts.Helvetica);
  small.addPage([160, 120]).drawText('Tiny page', { x: 12, y: 96, size: 9, font: smallFont, color: rgb(0, 0, 0) });
  writeFileSync(paths.small, await small.save());

  writeFileSync(paths.notPdf, 'this is plain text, not a PDF.');
  writeFileSync(paths.damaged, mixedBytes.subarray(0, 40));
  writeFileSync(paths.encrypted, buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef) /U (0123456789abcdef) /P -44 >>',
  ], '/Encrypt 4 0 R', '1.7'));

  return paths;
}

/* ----------------------------------- main ---------------------------------- */

async function main(): Promise<void> {
  const fx = await makeFixtures();
  const hashOf = (path: string) => sha256(readFileSync(path));
  const hashesBefore = { mixed: hashOf(fx.mixed), small: hashOf(fx.small) };

  const metricsDoc = await PDFDocument.create();
  const helvetica = await metricsDoc.embedFont(StandardFonts.Helvetica);
  const widthOf = (text: string, size: number) => helvetica.widthOfTextAtSize(text, size);
  const ascent11 = helvetica.heightAtSize(11, { descender: false });
  const hexFor = (text: string) => helvetica.encodeText(text).toString().replace(/^<|>$/g, '').toUpperCase();
  const BOTTOM = 28.35; // 10 mm in points, rounded to 2 decimals (same as the tool)
  console.log(`fixtures ready in ${WORK_DIR}`);

  /**
   * Looks for the label drawn on a page and checks its text matrix against the
   * expected one. Returns the found stamp (or undefined) plus a readable detail.
   */
  const locateStamp = (doc: PDFDocument, pageIndex: number, label: string, expected: number[], expectedSize?: number) => {
    const stamp = drawnTexts(doc, pageIndex).find((item) => item.text === label);
    if (!stamp) return { ok: false, stamp: undefined as DrawnText | undefined, detail: `"${label}" not drawn on page ${pageIndex + 1}` };
    const matrixOk = expected.every((value, index) => near(stamp.matrix[index], value));
    const sizeOk = expectedSize === undefined || near(stamp.size, expectedSize, 0.02);
    return {
      ok: matrixOk && sizeOk,
      stamp,
      detail: `"${label}" size ${stamp.size} pt, matrix [${stamp.matrix.map(fixed).join(', ')}] vs [${expected.map(fixed).join(', ')}]`,
    };
  };

  const browser = await launchBrowser();
  try {
    /* ================================ desktop ================================== */
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);
    const downloads: string[] = [];
    page.on('download', (download) => { downloads.push(download.suggestedFilename()); });

    const num = 'pdf-page-numberer';
    const bates = 'pdf-bates-numberer';
    const reportTool = 'pdf-page-size-report';

    /* ---------------------- 1. Page numberer: every page ---------------------- */
    await openTool(page, num);
    await upload(page, num, [fx.mixed]);
    await waitForField(page, '#lab-pdf-page-numberer-pages');
    {
      const preview = compact(await page.locator(`${root(num)} [data-preview="page-numbers"]`).innerText());
      const ok = /4 of 4 pages/i.test(preview) && /Every page gets a number/i.test(preview)
        && ['Page 1 of 4', 'Page 2 of 4', 'Page 3 of 4', 'Page 4 of 4'].every((label) => preview.includes(label));
      record('page-numberer: opening mixed.pdf reads 4 pages and previews "Page 1 of 4" … "Page 4 of 4"',
        ok, preview.slice(0, 160));
    }

    const outAll = `${WORK_DIR}/out-numbered-all.pdf`;
    const allRun = await runAndDownload(page, num, outAll);
    const allStatus = await statusText(page, num);
    const allReportPages = await page.locator(`${root(num)} [aria-label="Result report"]`).getAttribute('data-verified-pages').catch(() => null);
    const allAnchor = page.locator(`${root(num)} a[data-action="download"]`);
    const allHref = await allAnchor.getAttribute('href').catch(() => null);
    const allAnchorLabel = compact(await allAnchor.innerText().catch(() => ''));
    record('page-numberer: downloads "mixed-numbered.pdf", shows the verified report and a blob download link',
      allRun.name === 'mixed-numbered.pdf' && allReportPages === '4' && !!allHref && allHref.startsWith('blob:')
        && allAnchorLabel.includes('Download mixed-numbered.pdf')
        && allStatus.includes('Added 4 page numbers ("Page 1 of 4" … "Page 4 of 4"). The original PDF was not changed.'),
      `name=${allRun.name} reportPages=${allReportPages} href=${String(allHref).slice(0, 12)}… status="${allStatus}"`);

    {
      const doc = await PDFDocument.load(allRun.bytes, { updateMetadata: false });
      const expectedSizes: [number, number][] = [[595.28, 841.89], [612, 792], [595.28, 841.89], [300, 200]];
      const sizes = doc.getPages().map((item) => item.getSize());
      const rotations = doc.getPages().map((item) => item.getRotation().angle);
      const sizesKept = sizes.length === 4 && sizes.every((size, index) => near(size.width, expectedSizes[index][0], 0.02) && near(size.height, expectedSizes[index][1], 0.02));
      const rotationsKept = JSON.stringify(rotations) === JSON.stringify([0, 0, 90, 0]);
      const bodies = ['First page body', 'Second page body', 'Third page rotated', 'Fourth page small'];
      const bodiesKept = bodies.every((text, index) => labelsOn(doc, index).includes(text));
      record('page-numberer: reopened PDF keeps 4 pages, every page size, the /Rotate 90 page, original body text and title',
        doc.getPageCount() === 4 && sizesKept && rotationsKept && bodiesKept && doc.getTitle() === 'Lab fixture',
        `pages=${doc.getPageCount()} rotations=[${rotations.join(', ')}] sizes=${sizesKept} bodies=${bodiesKept} title=${doc.getTitle()}`);
    }

    {
      const doc = await PDFDocument.load(allRun.bytes, { updateMetadata: false });
      const labels = ['Page 1 of 4', 'Page 2 of 4', 'Page 3 of 4', 'Page 4 of 4'];
      const checks = labels.map((label, index) => {
        const stamp = drawnTexts(doc, index).find((item) => item.text === label);
        const stream = contentText(doc, index).toUpperCase();
        const hex = hexFor(label);
        return { label, index, found: !!stamp, hexOk: !!stamp && stamp.hex === hex && stream.includes(`<${hex}> TJ`) };
      });
      const perPage = labels.every((label, index) => labelsOn(doc, index).filter((text) => /^Page \d+ of 4$/.test(text)).join() === label);
      record('page-numberer: each page carries exactly its own label, written as the expected WinAnsi hex with Tj',
        checks.every((item) => item.found && item.hexOk) && perPage,
        checks.map((item) => `p${item.index + 1}:${item.found ? (item.hexOk ? 'hex ok' : 'hex BAD') : 'missing'}`).join(' '));
    }

    {
      const doc = await PDFDocument.load(allRun.bytes, { updateMetadata: false });
      const uprights: [number, string, number][] = [[0, 'Page 1 of 4', 595.28], [1, 'Page 2 of 4', 612], [3, 'Page 4 of 4', 300]];
      const uprightChecks = uprights.map(([index, label, pageW]) => {
        const width = widthOf(label, 11);
        return locateStamp(doc, index, label, [1, 0, 0, 1, (pageW - width) / 2, BOTTOM], 11);
      });
      record('page-numberer: upright pages put the label bottom-centre, 10 mm (28.35 pt) above the bottom edge',
        uprightChecks.every((item) => item.ok), uprightChecks.map((item) => item.detail).join(' | '));
    }

    {
      const doc = await PDFDocument.load(allRun.bytes, { updateMetadata: false });
      const width = widthOf('Page 3 of 4', 11);
      // /Rotate 90: displayed bottom-centre maps to x = pageW − margin, y = (pageH − w) / 2, text rotated 0 1 −1 0.
      const rotated = locateStamp(doc, 2, 'Page 3 of 4', [0, 1, -1, 0, 595.28 - BOTTOM, (841.89 - width) / 2], 11);
      record('page-numberer: the /Rotate 90 page gets an upright label (matrix 0 1 -1 0) centred on the displayed page',
        rotated.ok, rotated.detail);
    }

    {
      // The download link reuses the stored blob: clicking it again returns the identical bytes.
      const href = await page.locator(`${root(num)} a[data-action="download"]`).getAttribute('href');
      const outCopy = `${WORK_DIR}/out-numbered-all-again.pdf`;
      const [again] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        page.locator(`${root(num)} a[data-action="download"]`).click(),
      ]);
      await again.saveAs(outCopy);
      record('page-numberer: clicking the result download link again returns the same "mixed-numbered.pdf" bytes',
        again.suggestedFilename() === 'mixed-numbered.pdf' && !!href && sha256(readFileSync(outCopy)) === sha256(allRun.bytes),
        `name=${again.suggestedFilename()} sameBytes=${sha256(readFileSync(outCopy)) === sha256(allRun.bytes)}`);
    }

    /* ------------------ 2. Page numberer: subset, start, step, {pages} ------------------ */
    await resetTool(page, num);
    await page.waitForFunction(() => !document.querySelector('#lab-pdf-page-numberer-pages'), null, { timeout: 3000 }).catch(() => undefined);
    await upload(page, num, [fx.mixed]);
    await waitForField(page, '#lab-pdf-page-numberer-pages');
    await page.locator('#lab-pdf-page-numberer-pages').fill('2-3');
    await page.locator('#lab-pdf-page-numberer-pattern').fill('Page {n} of {pages}');
    await page.locator('#lab-pdf-page-numberer-start').fill('10');
    await page.locator('#lab-pdf-page-numberer-step').fill('5');
    await page.locator('label[for="lab-pdf-page-numberer-pos-top-right"]').click();
    {
      const preview = compact(await page.locator(`${root(num)} [data-preview="page-numbers"]`).innerText());
      const ok = /2 of 4 pages/i.test(preview) && /2 pages are skipped/i.test(preview)
        && preview.includes('Page 10 of 2') && preview.includes('Page 15 of 2');
      record('page-numberer: subset "2-3" with start 10, step 5 and {pages} previews "Page 10 of 2" and "Page 15 of 2" (2 pages skipped)',
        ok, preview.slice(0, 170));
    }
    const outSubset = `${WORK_DIR}/out-numbered-subset.pdf`;
    const subsetRun = await runAndDownload(page, num, outSubset);
    {
      const doc = await PDFDocument.load(subsetRun.bytes, { updateMetadata: false });
      const page1 = labelsOn(doc, 0);
      const page2 = labelsOn(doc, 1);
      const page3 = labelsOn(doc, 2);
      const page4 = labelsOn(doc, 3);
      const skipped = page1.includes('First page body') && !page1.some((text) => /^Page \d/.test(text)) && !page4.some((text) => /^Page \d/.test(text)) && page4.includes('Fourth page small');
      const stamped = page2.filter((text) => /^Page \d+ of \d+$/.test(text)).join() === 'Page 10 of 2' && page3.filter((text) => /^Page \d+ of \d+$/.test(text)).join() === 'Page 15 of 2';
      const status = await statusText(page, num);
      record('page-numberer: subset stamps only pages 2 and 3 with "Page 10 of 2" / "Page 15 of 2"; pages 1 and 4 keep only their original text',
        subsetRun.name === 'mixed-numbered.pdf' && skipped && stamped && status.includes('Added 2 page numbers ("Page 10 of 2" … "Page 15 of 2")'),
        `p1=[${page1.join(' | ')}] p2=[${page2.join(' | ')}] p3=[${page3.join(' | ')}] p4=[${page4.join(' | ')}] status="${status.slice(0, 90)}"`);
    }
    {
      const doc = await PDFDocument.load(subsetRun.bytes, { updateMetadata: false });
      const width2 = widthOf('Page 10 of 2', 11);
      const topRight2 = locateStamp(doc, 1, 'Page 10 of 2', [1, 0, 0, 1, 612 - BOTTOM - width2, 792 - BOTTOM - ascent11], 11);
      const width3 = widthOf('Page 15 of 2', 11);
      // Rotated 90, top-right of the displayed page: visual width 841.89, visual height 595.28.
      const topRight3 = locateStamp(doc, 2, 'Page 15 of 2', [0, 1, -1, 0, BOTTOM + ascent11, 841.89 - BOTTOM - width3], 11);
      record('page-numberer: "Top right" sits in the top-right corner on an upright page and on the /Rotate 90 page',
        topRight2.ok && topRight3.ok, `${topRight2.detail} | ${topRight3.detail}`);
    }

    /* ------------------ 3. Page numberer: shrink-to-fit and validation ------------------ */
    await resetTool(page, num);
    await page.waitForFunction(() => !document.querySelector('#lab-pdf-page-numberer-pages'), null, { timeout: 3000 }).catch(() => undefined);
    await upload(page, num, [fx.small]);
    await waitForField(page, '#lab-pdf-page-numberer-pages');
    await page.locator('#lab-pdf-page-numberer-size').fill('48');
    await page.locator('#lab-pdf-page-numberer-pattern').fill('Page {n} of {total}');
    const outSmall = `${WORK_DIR}/out-numbered-small.pdf`;
    const smallRun = await runAndDownload(page, num, outSmall);
    {
      const doc = await PDFDocument.load(smallRun.bytes, { updateMetadata: false });
      const stamp = drawnTexts(doc, 0).find((item) => item.text === 'Page 1 of 1');
      const report = compact(await page.locator(`${root(num)} [aria-label="Result report"]`).innerText().catch(() => ''));
      const output = await page.locator(`${root(num)} [data-action="output"] pre`).innerText().catch(() => '');
      record('page-numberer: a 48 pt label on a 160×120 pt page shrinks to fit (report and list say so) and stays inside the margin',
        smallRun.name === 'small-numbered.pdf' && !!stamp && stamp.size < 48 && stamp.size >= 4
          && widthOf('Page 1 of 1', stamp.size) <= 160 - BOTTOM * 2 + 0.01 && near(stamp.matrix[5], BOTTOM)
          && /shrunk to fit/i.test(report) && /Shrink-to-fit: 1 label reduced to fit/i.test(output),
        stamp ? `size=${stamp.size.toFixed(2)} pt width=${widthOf('Page 1 of 1', stamp.size).toFixed(2)} of ${(160 - BOTTOM * 2).toFixed(2)} pt` : 'label not found');
    }
    {
      // Pattern without {n}: inline validation blocks the run.
      await page.locator('#lab-pdf-page-numberer-pattern').fill('Page {total}');
      const text = await toolText(page, num);
      const disabled = await page.locator(`${root(num)} button[data-action="primary"]`).isDisabled();
      record('page-numberer: a pattern without {n} shows "must include {n}" and disables the run button',
        disabled && text.includes('The label pattern must include {n} so every page gets its own number.'),
        `disabled=${disabled} message=${text.includes('must include {n}')}`);
      await page.locator('#lab-pdf-page-numberer-pattern').fill('Page {x} of {n}');
      const unknownText = await toolText(page, num);
      record('page-numberer: an unknown token {x} is named in the inline message and blocks the run',
        await page.locator(`${root(num)} button[data-action="primary"]`).isDisabled()
          && unknownText.includes('Unknown token {x} in the label pattern. Use {n}, {total} or {pages}.'),
        unknownText.includes('Unknown token {x}') ? 'message shown' : 'message missing');
    }
    {
      // Cyrillic in the pattern passes the syntax check, then the engine refuses with a clear alert.
      await page.locator('#lab-pdf-page-numberer-pattern').fill('Страница {n}');
      const before = downloads.length;
      await page.locator(`${root(num)} button[data-action="primary"]`).click();
      const alert = await waitForAlert(page, num, /characters the built-in font cannot draw/i);
      await page.waitForTimeout(700);
      const reportCards = await page.locator(`${root(num)} [aria-label="Result report"]`).count();
      record('page-numberer: a Cyrillic pattern → "cannot draw" alert, no download and no report card',
        /built-in font cannot draw/i.test(alert) && downloads.length === before && reportCards === 0,
        `alert="${alert.slice(0, 120)}" downloads=${downloads.length - before} report=${reportCards}`);
    }
    {
      // Pages outside the document: inline message + disabled button.
      await page.locator('#lab-pdf-page-numberer-pattern').fill('Page {n} of {total}');
      await page.locator('#lab-pdf-page-numberer-pages').fill('9');
      const text = await toolText(page, num);
      const disabled = await page.locator(`${root(num)} button[data-action="primary"]`).isDisabled();
      record('page-numberer: page 9 of a 1-page PDF shows an out-of-range message and disables the run button',
        disabled && /Page range "9" is outside the document \(1-1\)\./.test(text), `disabled=${disabled} message=${/outside the document \(1-1\)/.test(text)}`);
      await page.locator('#lab-pdf-page-numberer-pages').fill('1, 4');
      const mixedText = await toolText(page, num);
      record('page-numberer: a selection mixing valid page 1 with page 4 is rejected as a whole (nothing silently dropped)',
        /Page range "4" is outside the document \(1-1\)\./.test(mixedText), mixedText.includes('outside the document (1-1)') ? 'message shown' : 'message missing');
      await page.locator('#lab-pdf-page-numberer-pages').fill('');
    }
    {
      // Non-PDF, damaged and encrypted uploads on the numberer, then recovery with a real PDF.
      await resetTool(page, num);
      await upload(page, num, [fx.notPdf]);
      const notPdfAlert = await waitForAlert(page, num, /not a PDF/i);
      await upload(page, num, [fx.damaged]);
      const damagedAlert = await waitForAlert(page, num, /could not be read as a PDF/i);
      await upload(page, num, [fx.encrypted]);
      const encryptedAlert = await waitForAlert(page, num, /password-protected/i);
      const ok = /not a PDF \(it has no %PDF- header\)/i.test(notPdfAlert) && /damaged or incomplete/i.test(damagedAlert)
        && !/PDFDict|undefined|Expected instance/.test(damagedAlert)
        && /password-protected/i.test(encryptedAlert) && !/damaged/i.test(encryptedAlert);
      record('page-numberer: non-PDF, damaged and encrypted uploads each show their own alert',
        ok, `notPdf="${notPdfAlert.slice(0, 60)}" damaged="${damagedAlert.slice(0, 70)}" encrypted="${encryptedAlert.slice(0, 60)}"`);
      await upload(page, num, [fx.mixed]);
      await waitForField(page, '#lab-pdf-page-numberer-pages');
      const preview = compact(await page.locator(`${root(num)} [data-preview="page-numbers"]`).innerText());
      const alertGone = (await page.locator(`${root(num)} [role="alert"]`).count()) === 0;
      record('page-numberer: uploading a valid PDF after those errors clears the alert and shows the 4-page preview again',
        alertGone && preview.includes('Page 1 of 4') && preview.includes('4 of 4 pages'), `alertGone=${alertGone}`);
    }

    /* --------------------------- 4. Bates numberer ---------------------------- */
    await openTool(page, bates);
    await upload(page, bates, [fx.mixed]);
    await waitForField(page, '#lab-pdf-bates-numberer-start');
    {
      const preview = compact(await page.locator(`${root(bates)} [data-preview="bates-numbers"]`).innerText());
      const ok = preview.includes('CASE-000001') && preview.includes('Next: CASE-000002') && preview.includes('Last: CASE-000004') && /4 of 4 pages/i.test(preview);
      record('bates-numberer: defaults preview CASE-000001 with Next CASE-000002 and Last CASE-000004 for 4 pages',
        ok, preview.slice(0, 170));
    }
    await page.locator('#lab-pdf-bates-numberer-prefix').fill('NOVA-');
    await page.locator('#lab-pdf-bates-numberer-start').fill('7');
    await page.locator('#lab-pdf-bates-numberer-digits').fill('4');
    const outBates = `${WORK_DIR}/out-bates-all.pdf`;
    const batesRun = await runAndDownload(page, bates, outBates);
    const batesStatus = await statusText(page, bates);
    const batesReportPages = await page.locator(`${root(bates)} [aria-label="Result report"]`).getAttribute('data-verified-pages').catch(() => null);
    {
      const doc = await PDFDocument.load(batesRun.bytes, { updateMetadata: false });
      const labels = ['NOVA-0007', 'NOVA-0008', 'NOVA-0009', 'NOVA-0010'];
      const each = labels.map((label, index) => labelsOn(doc, index).filter((text) => text.startsWith('NOVA-')).join() === label && hexFor(label) === (drawnTexts(doc, index).find((item) => item.text === label)?.hex || ''));
      const bodyKept = labelsOn(doc, 0).includes('First page body') && doc.getTitle() === 'Lab fixture';
      record('bates-numberer: "mixed-bates.pdf" stamps NOVA-0007 … NOVA-0010 on pages 1–4 as expected hex and keeps the content',
        batesRun.name === 'mixed-bates.pdf' && doc.getPageCount() === 4 && each.every(Boolean) && bodyKept && batesReportPages === '4'
          && batesStatus.includes('Added 4 Bates numbers ("NOVA-0007" … "NOVA-0010"). The original PDF was not changed.'),
        `name=${batesRun.name} labels=${labels.map((label, index) => `${index + 1}:${each[index] ? label : 'BAD'}`).join(' ')} status="${batesStatus.slice(0, 80)}"`);
    }
    {
      const doc = await PDFDocument.load(batesRun.bytes, { updateMetadata: false });
      const width1 = widthOf('NOVA-0007', 11);
      const width2 = widthOf('NOVA-0008', 11);
      const width3 = widthOf('NOVA-0009', 11);
      const width4 = widthOf('NOVA-0010', 11);
      const p1 = locateStamp(doc, 0, 'NOVA-0007', [1, 0, 0, 1, 595.28 - BOTTOM - width1, BOTTOM], 11);
      const p2 = locateStamp(doc, 1, 'NOVA-0008', [1, 0, 0, 1, 612 - BOTTOM - width2, BOTTOM], 11);
      // /Rotate 90, bottom-right of the displayed page: vx = 841.89 − margin − w, vy = margin.
      const p3 = locateStamp(doc, 2, 'NOVA-0009', [0, 1, -1, 0, 595.28 - BOTTOM, 841.89 - BOTTOM - width3], 11);
      const p4 = locateStamp(doc, 3, 'NOVA-0010', [1, 0, 0, 1, 300 - BOTTOM - width4, BOTTOM], 11);
      record('bates-numberer: numbers sit bottom-right at 10 mm on upright pages and stay upright on the /Rotate 90 page',
        p1.ok && p2.ok && p3.ok && p4.ok, [p1, p2, p3, p4].map((item) => item.detail).join(' | '));
    }
    {
      // Digit overflow: numbers longer than the chosen width are never cut.
      await resetTool(page, bates);
      await page.waitForFunction(() => !document.querySelector('#lab-pdf-bates-numberer-start'), null, { timeout: 3000 }).catch(() => undefined);
      await upload(page, bates, [fx.mixed]);
      await waitForField(page, '#lab-pdf-bates-numberer-start');
      await page.locator('#lab-pdf-bates-numberer-prefix').fill('ABC-');
      await page.locator('#lab-pdf-bates-numberer-suffix').fill('-Z');
      await page.locator('#lab-pdf-bates-numberer-start').fill('98');
      await page.locator('#lab-pdf-bates-numberer-digits').fill('2');
      await page.locator('#lab-pdf-bates-numberer-pages').fill('1-3');
      const preview = compact(await page.locator(`${root(bates)} [data-preview="bates-numbers"]`).innerText());
      const outOverflow = `${WORK_DIR}/out-bates-overflow.pdf`;
      const overflowRun = await runAndDownload(page, bates, outOverflow);
      const doc = await PDFDocument.load(overflowRun.bytes, { updateMetadata: false });
      const page1 = labelsOn(doc, 0).filter((text) => text.startsWith('ABC-')).join();
      const page2 = labelsOn(doc, 1).filter((text) => text.startsWith('ABC-')).join();
      const page3 = labelsOn(doc, 2).filter((text) => text.startsWith('ABC-')).join();
      const page4 = labelsOn(doc, 3).filter((text) => text.startsWith('ABC-')).join();
      const status = await statusText(page, bates);
      record('bates-numberer: 2 digits starting at 98 with pages "1-3" writes ABC-98-Z, ABC-99-Z, ABC-100-Z (never cut) and leaves page 4 alone',
        preview.includes('ABC-98-Z') && preview.includes('Next: ABC-99-Z') && preview.includes('Last: ABC-100-Z')
          && overflowRun.name === 'mixed-bates.pdf' && page1 === 'ABC-98-Z' && page2 === 'ABC-99-Z' && page3 === 'ABC-100-Z' && page4 === ''
          && status.includes('Added 3 Bates numbers ("ABC-98-Z" … "ABC-100-Z")'),
        `p1=${page1} p2=${page2} p3=${page3} p4=${page4 || '(none)'} status="${status.slice(0, 70)}"`);
    }
    {
      // Invalid input: a Cyrillic prefix and a negative first number are refused by the engine with clear alerts.
      await page.locator('#lab-pdf-bates-numberer-prefix').fill('ДЕЛО-');
      await page.locator('#lab-pdf-bates-numberer-start').fill('98');
      const before = downloads.length;
      await page.locator(`${root(bates)} button[data-action="primary"]`).click();
      const cyrillicAlert = await waitForAlert(page, bates, /characters the built-in font cannot draw/i);
      await page.waitForTimeout(600);
      const noDownload = downloads.length === before;
      await page.locator('#lab-pdf-bates-numberer-prefix').fill('CASE-');
      await page.locator('#lab-pdf-bates-numberer-start').fill('-1');
      await page.locator(`${root(bates)} button[data-action="primary"]`).click();
      const rangeAlert = await waitForAlert(page, bates, /first number must be between/i);
      await page.waitForTimeout(600);
      record('bates-numberer: a Cyrillic prefix and a negative first number each show their own alert and download nothing',
        /built-in font cannot draw/i.test(cyrillicAlert) && /The first number must be between 0 and 99999999\./.test(rangeAlert) && noDownload && downloads.length === before,
        `cyrillic="${cyrillicAlert.slice(0, 60)}" range="${rangeAlert.slice(0, 70)}" downloads=${downloads.length - before}`);
    }
    {
      // Errors + recovery on the Bates tool.
      await resetTool(page, bates);
      await upload(page, bates, [fx.encrypted]);
      const encryptedAlert = await waitForAlert(page, bates, /password-protected/i);
      await upload(page, bates, [fx.damaged]);
      const damagedAlert = await waitForAlert(page, bates, /could not be read as a PDF/i);
      await upload(page, bates, [fx.notPdf]);
      const notPdfAlert = await waitForAlert(page, bates, /not a PDF/i);
      await upload(page, bates, [fx.mixed]);
      await waitForField(page, '#lab-pdf-bates-numberer-start');
      const preview = compact(await page.locator(`${root(bates)} [data-preview="bates-numbers"]`).innerText());
      record('bates-numberer: encrypted, damaged and non-PDF uploads show the right alerts, then a valid PDF recovers the preview',
        /password-protected/i.test(encryptedAlert) && /damaged or incomplete/i.test(damagedAlert) && /not a PDF/i.test(notPdfAlert)
          && preview.includes('CASE-000001') && (await page.locator(`${root(bates)} [role="alert"]`).count()) === 0,
        `previewOk=${preview.includes('CASE-000001')}`);
    }

    /* --------------------------- 5. Page size report --------------------------- */
    await openTool(page, reportTool);
    await upload(page, reportTool, [fx.mixed]);
    await page.locator(`${root(reportTool)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const status = await statusText(page, reportTool);
      const reportPages = await page.locator(`${root(reportTool)} [aria-label="Result report"]`).getAttribute('data-verified-pages').catch(() => null);
      const summary = compact(await page.locator(`${root(reportTool)} [aria-label="Page size summary"]`).innerText().catch(() => ''));
      const tilesOk = /Pages\s+4\s+Distinct sizes\s+3\s+Rotated pages\s+1\s+Standard paper\s+3 of 4/i.test(summary);
      record('size-report: mixed.pdf reports 4 pages, 3 distinct sizes (A4, Letter), 1 rotated page and 3 of 4 standard pages',
        reportPages === '4' && tilesOk && status === 'Measured 4 pages: 3 distinct sizes (Letter, A4) · mixed page sizes. The PDF was not changed.',
        `reportPages=${reportPages} summary="${summary}" status="${status}"`);
    }
    {
      const groups = compact(await page.locator(`${root(reportTool)} [aria-label="Page size groups"]`).innerText().catch(() => '')).toLowerCase();
      // Every group holds one page here, so ties fall back to the larger page width: Letter (612 pt) before A4 (595.28 pt).
      const idx = {
        letter: groups.indexOf('letter portrait'),
        a4: groups.indexOf('a4 portrait'),
        rotated: groups.indexOf('a4 landscape rotated 90°'),
        custom: groups.indexOf('custom size landscape'),
      };
      const ordered = idx.letter >= 0 && idx.letter < idx.a4 && idx.a4 < idx.rotated && idx.rotated < idx.custom;
      const details = groups.includes('215.9 × 279.4 mm (612 × 792 pt)') && groups.includes('letter portrait ×1') && groups.includes('page 2')
        && groups.includes('210 × 297 mm (595.28 × 841.89 pt)') && groups.includes('a4 portrait ×1') && groups.includes('page 1')
        && groups.includes('297 × 210 mm (595.28 × 841.89 pt)') && groups.includes('a4 landscape rotated 90° ×1') && groups.includes('page 3')
        && groups.includes('105.8 × 70.6 mm (300 × 200 pt)') && groups.includes('custom size landscape ×1') && groups.includes('page 4');
      const paperChips = compact(await page.locator(root(reportTool)).innerText()).toLowerCase().includes('mixed sizes');
      record('size-report: size groups are ordered by count then page width and show mm, pt, orientation, rotation and page lists',
        ordered && details && paperChips, `order=${ordered} details=${details} chips=${paperChips} groups="${groups.slice(0, 200)}"`);
    }
    {
      const output = await page.locator(`${root(reportTool)} [data-action="output"] pre`).innerText().catch(() => '');
      const ok = output.includes('Page size report — mixed.pdf')
        && output.includes('Pages: 4 · Distinct sizes: 3 · Rotated: 1 · Standard paper: 3')
        && output.includes('Mixed page sizes: yes · Standard papers found: Letter, A4')
        && output.includes('1. Letter — 215.9 × 279.4 mm (612 × 792 pt) — portrait — 1 page: 2')
        && output.includes('2. A4 — 210 × 297 mm (595.28 × 841.89 pt) — portrait — 1 page: 1')
        && output.includes('3. A4 — 297 × 210 mm (595.28 × 841.89 pt) — landscape — rotated 90° — 1 page: 3')
        && output.includes('4. Custom — 105.8 × 70.6 mm (300 × 200 pt) — landscape — 1 page: 4')
        && output.includes('Page 1: 210 × 297 mm (595.28 × 841.89 pt) — A4 — portrait')
        && output.includes('Page 2: 215.9 × 279.4 mm (612 × 792 pt) — Letter — portrait')
        && output.includes('Page 3: 297 × 210 mm (595.28 × 841.89 pt) — A4 — landscape — rotated 90°')
        && output.includes('Nothing was uploaded and the PDF was not changed.');
      record('size-report: the text report lists the header, ordered groups, every page and the read-only notes',
        ok, ok ? `${output.length} chars` : output.slice(0, 220).replace(/\n/g, ' / '));
    }
    {
      // Download the text report itself and compare it with the on-screen output.
      const outText = `${WORK_DIR}/out-page-sizes.txt`;
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        page.locator(`${root(reportTool)} [aria-label="Page size report actions"] button`, { hasText: 'Download' }).click(),
      ]);
      await download.saveAs(outText);
      const saved = readFileSync(outText, 'utf8');
      const output = await page.locator(`${root(reportTool)} [data-action="output"] pre`).innerText().catch(() => '');
      record('size-report: the "page-sizes.txt" download contains the same full report as the preview',
        download.suggestedFilename() === 'page-sizes.txt' && saved === output && saved.includes('Every page:') && saved.split('\n').length > 15,
        `name=${download.suggestedFilename()} bytes=${saved.length} sameAsPreview=${saved === output}`);
    }
    {
      // Errors + recovery + reset on the size report.
      await upload(page, reportTool, [fx.notPdf]);
      const notPdfAlert = await waitForAlert(page, reportTool, /not a PDF/i);
      await upload(page, reportTool, [fx.damaged]);
      const damagedAlert = await waitForAlert(page, reportTool, /could not be read as a PDF/i);
      await upload(page, reportTool, [fx.encrypted]);
      const encryptedAlert = await waitForAlert(page, reportTool, /password-protected/i);
      const cleared = (await page.locator(`${root(reportTool)} [aria-label="Result report"]`).count()) === 0
        && (await page.locator(`${root(reportTool)} [aria-label="Page size summary"]`).count()) === 0;
      record('size-report: non-PDF, damaged and encrypted uploads show their own alerts and clear the previous report',
        /not a PDF/i.test(notPdfAlert) && /damaged or incomplete/i.test(damagedAlert) && /password-protected/i.test(encryptedAlert) && cleared,
        `cleared=${cleared}`);
      await upload(page, reportTool, [fx.small]);
      await page.locator(`${root(reportTool)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
      const status = await statusText(page, reportTool);
      const summary = compact(await page.locator(`${root(reportTool)} [aria-label="Page size summary"]`).innerText().catch(() => ''));
      record('size-report: after those errors small.pdf reports 1 page, 1 distinct custom size and 0 standard pages',
        status === 'Measured 1 page: 1 distinct size. The PDF was not changed.'
          && /Pages\s+1\s+Distinct sizes\s+1\s+Rotated pages\s+0\s+Standard paper\s+0 of 1/i.test(summary),
        `status="${status}" summary="${summary}"`);
      await resetTool(page, reportTool);
      const afterReset = await toolText(page, reportTool);
      record('size-report: Reset clears the report, summary, output and download link',
        (await page.locator(`${root(reportTool)} [aria-label="Result report"]`).count()) === 0
          && (await page.locator(`${root(reportTool)} [data-action="output"]`).count()) === 0
          && !/small\.pdf/.test(afterReset),
        `reportCards=${await page.locator(`${root(reportTool)} [aria-label="Result report"]`).count()}`);
    }

    record('no console errors during the desktop runs (invalid files, refused input and successful runs included)',
      errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* ============================ cancel context (slow worker) ==================== */
    const cancelContext = await newTestContext(browser, { viewport: { width: 1280, height: 900 } }, [SLOW_WORKER_SCRIPT]);
    const cpage = await cancelContext.newPage();
    const cancelErrors = attachErrorLog(cpage);
    const cancelDownloads: string[] = [];
    cpage.on('download', (download) => { cancelDownloads.push(download.suggestedFilename()); });
    const cancelButton = cpage.getByRole('button', { name: 'Cancel', exact: true });

    // Page numberer: cancel while reading the page count, then cancel a stamp run, then run for real.
    await openTool(cpage, num);
    await upload(cpage, num, [fx.mixed]);
    await cpage.locator(`${root(num)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cancelButton.click();
    await waitForText(cpage, num, /Cancelled\. Nothing was saved and your original PDF was not changed\./i, 5000);
    {
      await cpage.waitForTimeout(1600);
      const text = await toolText(cpage, num);
      const noForm = (await cpage.locator('#lab-pdf-page-numberer-pages').count()) === 0;
      record('page-numberer: Cancel while reading → "Cancelled. Nothing was saved…", no form and no download',
        text.includes('Cancelled. Nothing was saved and your original PDF was not changed.') && noForm && cancelDownloads.length === 0,
        `form=${!noForm} downloads=${cancelDownloads.length}`);
    }
    await upload(cpage, num, [fx.mixed]);
    await waitForField(cpage, '#lab-pdf-page-numberer-pages');
    {
      const before = cancelDownloads.length;
      await cpage.locator(`${root(num)} button[data-action="primary"]`).click();
      await cpage.locator(`${root(num)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
      await cancelButton.click();
      await waitForText(cpage, num, /Cancelled\. Nothing was saved/i, 5000);
      await cpage.waitForTimeout(1600);
      const noDownload = cancelDownloads.length === before;
      const noReport = (await cpage.locator(`${root(num)} [aria-label="Result report"]`).count()) === 0;
      const noAnchor = (await cpage.locator(`${root(num)} a[data-action="download"]`).count()) === 0;
      record('page-numberer: Cancel while stamping → neutral notice, no download, no report card or download link',
        /Cancelled\. Nothing was saved and your original PDF was not changed\./i.test(await toolText(cpage, num)) && noDownload && noReport && noAnchor,
        `downloads=${cancelDownloads.length - before} report=${!noReport} link=${!noAnchor}`);
      const out = `${WORK_DIR}/out-numbered-after-cancel.pdf`;
      const recovered = await runAndDownload(cpage, num, out);
      const doc = await PDFDocument.load(recovered.bytes, { updateMetadata: false });
      record('page-numberer: running again after Cancel downloads a valid "mixed-numbered.pdf" with all 4 labels',
        recovered.name === 'mixed-numbered.pdf' && doc.getPageCount() === 4
          && ['Page 1 of 4', 'Page 2 of 4', 'Page 3 of 4', 'Page 4 of 4'].every((label, index) => labelsOn(doc, index).includes(label)),
        `name=${recovered.name} pages=${doc.getPageCount()}`);
    }

    // Bates numberer: cancel while reading, cancel a stamp run, then run for real.
    await openTool(cpage, bates);
    const batesReadBefore = cancelDownloads.length;
    await upload(cpage, bates, [fx.mixed]);
    await cpage.locator(`${root(bates)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cancelButton.click();
    await waitForText(cpage, bates, /Cancelled\. Nothing was saved/i, 5000);
    {
      await cpage.waitForTimeout(1600);
      const noForm = (await cpage.locator('#lab-pdf-bates-numberer-start').count()) === 0;
      const noDownload = cancelDownloads.length === batesReadBefore;
      record('bates-numberer: Cancel while reading → neutral notice, no form and no download',
        /Cancelled\. Nothing was saved and your original PDF was not changed\./i.test(await toolText(cpage, bates)) && noForm && noDownload,
        `form=${!noForm} downloads=${cancelDownloads.length - batesReadBefore}`);
    }
    await upload(cpage, bates, [fx.mixed]);
    await waitForField(cpage, '#lab-pdf-bates-numberer-start');
    {
      const before = cancelDownloads.length;
      await cpage.locator(`${root(bates)} button[data-action="primary"]`).click();
      await cpage.locator(`${root(bates)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
      await cancelButton.click();
      await waitForText(cpage, bates, /Cancelled\. Nothing was saved/i, 5000);
      await cpage.waitForTimeout(1600);
      const noDownload = cancelDownloads.length === before;
      const noReport = (await cpage.locator(`${root(bates)} [aria-label="Result report"]`).count()) === 0;
      record('bates-numberer: Cancel while stamping → neutral notice, no download and no report card',
        /Cancelled\. Nothing was saved and your original PDF was not changed\./i.test(await toolText(cpage, bates)) && noDownload && noReport,
        `downloads=${cancelDownloads.length - before} report=${!noReport}`);
      const out = `${WORK_DIR}/out-bates-after-cancel.pdf`;
      const recovered = await runAndDownload(cpage, bates, out);
      const doc = await PDFDocument.load(recovered.bytes, { updateMetadata: false });
      record('bates-numberer: running again after Cancel downloads "mixed-bates.pdf" with CASE-000001 … CASE-000004',
        recovered.name === 'mixed-bates.pdf' && doc.getPageCount() === 4
          && ['CASE-000001', 'CASE-000002', 'CASE-000003', 'CASE-000004'].every((label, index) => labelsOn(doc, index).includes(label)),
        `name=${recovered.name} p1=${labelsOn(doc, 0).filter((text) => text.startsWith('CASE-')).join()}`);
    }

    // Page size report: cancel while measuring, then run for real.
    await openTool(cpage, reportTool);
    const reportReadBefore = cancelDownloads.length;
    await upload(cpage, reportTool, [fx.mixed]);
    await cpage.locator(`${root(reportTool)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cancelButton.click();
    await waitForText(cpage, reportTool, /Cancelled\. The PDF was not changed\./i, 5000);
    {
      await cpage.waitForTimeout(1600);
      const text = await toolText(cpage, reportTool);
      const noSummary = (await cpage.locator(`${root(reportTool)} [aria-label="Page size summary"]`).count()) === 0;
      const noDownload = cancelDownloads.length === reportReadBefore;
      record('size-report: Cancel while measuring → "Cancelled. The PDF was not changed.", no summary and no download',
        text.includes('Cancelled. The PDF was not changed.') && noSummary && noDownload,
        `summary=${!noSummary} downloads=${cancelDownloads.length - reportReadBefore}`);
      await upload(cpage, reportTool, [fx.mixed]);
      await cpage.locator(`${root(reportTool)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
      const status = await statusText(cpage, reportTool);
      record('size-report: uploading again after Cancel produces the real 4-page report',
        status === 'Measured 4 pages: 3 distinct sizes (Letter, A4) · mixed page sizes. The PDF was not changed.',
        `status="${status}"`);
    }
    record('no console errors during the cancellation runs', cancelErrors.length === 0, cancelErrors.slice(0, 3).join(' | ') || 'none');
    await cancelContext.close();

    /* ================================== mobile 390px ============================== */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    const overflow = async () => mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const fits = (width: { scrollWidth: number; innerWidth: number }) => width.scrollWidth <= width.innerWidth + 1;

    await openTool(mpage, num);
    await upload(mpage, num, [fx.mixed]);
    await waitForField(mpage, '#lab-pdf-page-numberer-pages');
    {
      const before = await overflow();
      const out = `${WORK_DIR}/out-mobile-numbered.pdf`;
      const run = await runAndDownload(mpage, num, out);
      const doc = await PDFDocument.load(run.bytes, { updateMetadata: false });
      await mpage.locator(`${root(num)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 }).catch(() => undefined);
      const after = await overflow();
      record('390px mobile: page numberer fits without sideways scroll and downloads a valid "mixed-numbered.pdf" (4 labels)',
        fits(before) && fits(after) && run.name === 'mixed-numbered.pdf' && doc.getPageCount() === 4
          && labelsOn(doc, 0).includes('Page 1 of 4') && labelsOn(doc, 3).includes('Page 4 of 4'),
        `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth} name=${run.name}`);
    }
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-numberer.png`, fullPage: true });

    await openTool(mpage, bates);
    await upload(mpage, bates, [fx.mixed]);
    await waitForField(mpage, '#lab-pdf-bates-numberer-start');
    await mpage.locator('#lab-pdf-bates-numberer-prefix').fill('MOB-');
    await mpage.locator('#lab-pdf-bates-numberer-digits').fill('3');
    {
      const before = await overflow();
      const out = `${WORK_DIR}/out-mobile-bates.pdf`;
      const run = await runAndDownload(mpage, bates, out);
      const doc = await PDFDocument.load(run.bytes, { updateMetadata: false });
      await mpage.locator(`${root(bates)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 }).catch(() => undefined);
      const after = await overflow();
      record('390px mobile: Bates numberer fits without sideways scroll and stamps MOB-001 … MOB-004',
        fits(before) && fits(after) && run.name === 'mixed-bates.pdf'
          && ['MOB-001', 'MOB-002', 'MOB-003', 'MOB-004'].every((label, index) => labelsOn(doc, index).includes(label)),
        `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth} name=${run.name}`);
    }
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-bates.png`, fullPage: true });

    await openTool(mpage, reportTool);
    await upload(mpage, reportTool, [fx.mixed]);
    await mpage.locator(`${root(reportTool)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const width = await overflow();
      const text = (await toolText(mpage, reportTool)).toLowerCase();
      record('390px mobile: page size report shows the summary, groups and read-only note without sideways scroll',
        fits(width) && text.includes('105.8 × 70.6 mm') && text.includes('rotated 90°') && text.includes('measured 4 pages: 3 distinct sizes (letter, a4)'),
        `scrollWidth=${width.scrollWidth} innerWidth=${width.innerWidth}`);
      await mpage.screenshot({ path: `${WORK_DIR}/mobile-size-report.png`, fullPage: true });
    }
    record('no console errors during the 390px mobile runs', mobileErrors.length === 0, mobileErrors.slice(0, 3).join(' | ') || 'none');
    await mobile.close();

    /* --------------------------- 6. source files untouched --------------------------- */
    const hashesAfter = { mixed: hashOf(fx.mixed), small: hashOf(fx.small) };
    record('source PDFs: mixed.pdf and small.pdf are byte-for-byte unchanged after every run',
      hashesAfter.mixed === hashesBefore.mixed && hashesAfter.small === hashesBefore.small,
      `mixed ${hashesAfter.mixed.slice(0, 12)}… small ${hashesAfter.small.slice(0, 12)}…`);
  } finally {
    await browser.close();
  }

  const passed = results.filter((item) => item.ok).length;
  console.log(`\nPDF Lab browser QA: ${passed} of ${results.length} checks passed${failures ? `, ${failures} FAILED` : ''}`);
  process.exitCode = failures ? 1 : 0;
}

main().catch((error) => {
  console.error('pdf-lab-verify crashed:', error);
  process.exitCode = 1;
});
