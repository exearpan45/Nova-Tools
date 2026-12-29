/**
 * Browser verification for PDF Page Counter, PDF Metadata Viewer and
 * PDF Watermark (the three tools that run through `inspectPdf` and
 * `watermarkPdf` on the shared PDF worker).
 *
 * Page Counter / Metadata Viewer checks read the rendered table and result
 * panel; the Metadata checks use a hand-built PDF whose stored /Producer and
 * /ModDate differ from "pdf-lib" and "now", proving the tool reports what is
 * in the file. Watermark checks read the real downloaded bytes back and
 * recompute the stamp's size, position and rotation from the saved content
 * stream, so centring, fitting and text encoding are proven, not trusted.
 *
 * Cancellation is exercised with a test-only init script that delays the
 * worker's first postMessage by 1.4 s, giving the Cancel button a reliable
 * window to be clicked (the product code is untouched).
 *
 * Usage (build + prerender + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-inspect-verify.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { PDFArray, PDFDocument, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-inspect-verify';
/** pdf-lib rewrites /Producer with this value whenever it saves a document. */
const PDFLIB_PRODUCER = 'pdf-lib (https://github.com/Hopding/pdf-lib)';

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
  await page.locator(`${root(slug)} input[type="file"]`).waitFor({ state: 'attached', timeout: 20000 });
}

async function upload(page: Page, slug: string, paths: string[]): Promise<void> {
  await page.locator(`${root(slug)} input[type="file"]`).setInputFiles(paths);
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

async function readRows(page: Page, slug: string): Promise<Map<string, string>> {
  const entries = await page.locator(`${root(slug)} dl > div`).evaluateAll((nodes) =>
    nodes.map((node) => [node.querySelector('dt')?.textContent?.trim() ?? '', node.querySelector('dd')?.textContent?.trim() ?? ''] as [string, string]));
  return new Map(entries);
}

/* ------------------------------ PDF byte helpers ----------------------------- */

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Human size in the same format the tools display (1 KB = 1024 B). */
function displayBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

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

/** Decoded content streams of a page (pdf-lib stores Contents as a PDFArray of PDFRawStream). */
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

interface Stamp {
  x: number;
  y: number;
  a: number;
  b: number;
  c: number;
  d: number;
  size: number;
  opacity: boolean;
}

/** First text-drawing operation on a page: Tm matrix, Tf size and whether a gs opacity was set. */
function readStamp(content: string): Stamp | null {
  const tm = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) Tm/.exec(content);
  const tf = /\/[^\s]+ ([-\d.]+) Tf/.exec(content);
  if (!tm || !tf) return null;
  return {
    a: Number(tm[1]), b: Number(tm[2]), c: Number(tm[3]), d: Number(tm[4]), x: Number(tm[5]), y: Number(tm[6]),
    size: Number(tf[1]),
    opacity: /\/GS-\d+ gs/.test(content),
  };
}

/** Visual centre of the drawn text box in page space, recomputed from the saved Tm matrix. */
function stampCentre(stamp: Stamp, textWidth: number, textHeight: number): { x: number; y: number } {
  return {
    x: stamp.x + stamp.a * (textWidth / 2) + stamp.c * (textHeight / 2),
    y: stamp.y + stamp.b * (textWidth / 2) + stamp.d * (textHeight / 2),
  };
}

function near(a: number, b: number, tolerance = 0.6): boolean {
  return Math.abs(a - b) <= tolerance;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* --------------------------------- fixtures -------------------------------- */

async function makeFixtures() {
  mkdirSync(WORK_DIR, { recursive: true });
  const paths = {
    rich: `${WORK_DIR}/rich.pdf`,
    raw: `${WORK_DIR}/raw-meta.pdf`,
    blank: `${WORK_DIR}/blank.pdf`,
    damaged: `${WORK_DIR}/damaged.pdf`,
    notPdf: `${WORK_DIR}/not-a-pdf.pdf`,
    encrypted: `${WORK_DIR}/encrypted.pdf`,
    small: `${WORK_DIR}/small.pdf`,
  };

  // rich.pdf: 3 pages (2 × A4 portrait, 1 × US Letter landscape) with full metadata.
  const rich = await PDFDocument.create();
  rich.setTitle('Résumé – 2026');
  rich.setAuthor('Ada Lovelace');
  rich.setSubject('Quarterly report');
  rich.setKeywords(['nova', 'pdf', 'test']);
  rich.setCreator('NOVA test suite');
  rich.setCreationDate(new Date('2024-03-05T10:20:30Z'));
  rich.addPage([595.28, 841.89]);
  rich.addPage([595.28, 841.89]);
  rich.addPage([792, 612]);
  const richBytes = Buffer.from(await rich.save());
  writeFileSync(paths.rich, richBytes);
  // Read back what is actually stored (without pdf-lib rewriting it) for the expected display.
  const stored = await PDFDocument.load(richBytes, { updateMetadata: false });
  const richMeta = {
    createdIso: stored.getCreationDate()!.toISOString(),
    modifiedIso: stored.getModificationDate()!.toISOString(),
    producer: stored.getProducer()!,
    rawSize: richBytes.byteLength,
  };

  const blank = await PDFDocument.create();
  blank.addPage([595.28, 841.89]);
  blank.addPage([595.28, 841.89]);
  writeFileSync(paths.blank, await blank.save());

  const small = await PDFDocument.create();
  small.addPage([200, 150]);
  small.addPage([400, 300]);
  writeFileSync(paths.small, await small.save());

  // raw-meta.pdf: hand-built PDF 1.4 with stored Producer and dates that pdf-lib would overwrite.
  writeFileSync(paths.raw, buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    "<< /Title (Raw Title) /Author (Raw Author) /Subject (Raw Subject) /Keywords (one, two) /Creator (Raw Creator) /Producer (Handmade Producer) /CreationDate (D:20240102030405Z) /ModDate (D:20240103040506+02'00') >>",
  ], '/Info 4 0 R'));

  writeFileSync(paths.damaged, richBytes.subarray(0, 40));
  writeFileSync(paths.notPdf, 'this is plain text, not a PDF.');
  writeFileSync(paths.encrypted, buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef) /U (0123456789abcdef) /P -44 >>',
  ], '/Encrypt 4 0 R', '1.7'));

  return {
    ...paths,
    sizes: {
      rich: richBytes.byteLength,
      raw: readFileSync(paths.raw).byteLength,
      small: readFileSync(paths.small).byteLength,
      blank: readFileSync(paths.blank).byteLength,
    },
    richMeta,
    // Expected display strings for raw-meta.pdf (UTC ISO → page-local string).
    rawIso: { created: '2024-01-02T03:04:05.000Z', modified: '2024-01-03T02:05:06.000Z' },
  };
}

/* ----------------------------------- main ---------------------------------- */

async function main(): Promise<void> {
  const fx = await makeFixtures();
  const hashesBefore = {
    rich: sha256(readFileSync(fx.rich)),
    raw: sha256(readFileSync(fx.raw)),
    small: sha256(readFileSync(fx.small)),
  };
  console.log(`fixtures ready in ${WORK_DIR}`);

  // Scratch document for font metrics and expected WinAnsi hex strings.
  const scratch = await PDFDocument.create();
  const helvetica = await scratch.embedFont(StandardFonts.HelveticaBold);

  const browser = await launchBrowser();
  try {
    /* ============================== desktop context ============================== */
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);
    const downloads: string[] = [];
    page.on('download', (download) => { downloads.push(download.suggestedFilename()); });

    /* ------------------------------ 1. Page Counter ---------------------------- */
    const counter = 'pdf-page-counter';
    await openTool(page, counter);
    await upload(page, counter, [fx.rich]);
    await page.locator(`${root(counter)} [aria-label="Page count result"]`).waitFor({ state: 'visible', timeout: 20000 });
    {
      const text = compact(await page.locator(root(counter)).innerText());
      const attr = await page.locator(`${root(counter)} [data-page-count]`).getAttribute('data-page-count');
      const ok = attr === '3'
        && /page count/i.test(text) && /\b3\b/.test(text)
        && text.includes('rich.pdf') && text.includes(displayBytes(fx.sizes.rich)) && text.includes('PDF 1.7')
        && text.includes('2 pages · 595.3 × 841.9 pt (A4 portrait)')
        && text.includes('1 page · 792 × 612 pt (US Letter landscape)')
        && /Counts every page and lists the page sizes/.test(text)
        && /not uploaded and is opened read-only/.test(text);
      record('page-counter: rich.pdf → 3 pages, file facts and both page sizes (A4 portrait ×2, US Letter landscape ×1)',
        ok, `count=${attr} text="${text.slice(0, 300)}"`);
    }

    // Errors: plain text, damaged, encrypted. Each must show a clear alert and no result panel.
    await upload(page, counter, [fx.notPdf]);
    const notPdfAlert = await waitForAlert(page, counter, /not a PDF/i);
    record('page-counter: a text file renamed .pdf → "not a PDF" alert, stale result cleared',
      /not a PDF \(it has no %PDF- header\)/i.test(notPdfAlert) && (await page.locator(`${root(counter)} [aria-label="Page count result"]`).count()) === 0,
      `alert="${notPdfAlert}"`);

    await upload(page, counter, [fx.damaged]);
    const damagedAlert = await waitForAlert(page, counter, /could not be read as a PDF/i);
    record('page-counter: a truncated PDF → friendly damaged-file alert (no internal error text)',
      /could not be read as a PDF/i.test(damagedAlert) && /damaged or incomplete/i.test(damagedAlert) && !/PDFDict|undefined|Expected instance/.test(damagedAlert),
      `alert="${damagedAlert}"`);

    await upload(page, counter, [fx.encrypted]);
    const encryptedAlert = await waitForAlert(page, counter, /password-protected/i);
    record('page-counter: an encrypted PDF → "password-protected" alert (not "damaged")',
      /password-protected/i.test(encryptedAlert) && /Remove the password/i.test(encryptedAlert) && !/damaged/i.test(encryptedAlert),
      `alert="${encryptedAlert}"`);

    /* ----------------------------- 2. Metadata Viewer --------------------------- */
    const meta = 'pdf-metadata-viewer';
    await openTool(page, meta);
    await upload(page, meta, [fx.rich]);
    await page.locator(`${root(meta)} dl`).waitFor({ state: 'visible', timeout: 20000 });
    {
      const rows = await readRows(page, meta);
      const text = compact(await page.locator(root(meta)).innerText());
      const created = await page.evaluate((iso: string) => new Date(iso).toLocaleString(), fx.richMeta.createdIso);
      const modified = await page.evaluate((iso: string) => new Date(iso).toLocaleString(), fx.richMeta.modifiedIso);
      const ok = rows.get('File name') === 'rich.pdf'
        && rows.get('Page count') === '3'
        && rows.get('Title') === 'Résumé – 2026'
        && rows.get('Author') === 'Ada Lovelace'
        && rows.get('Subject') === 'Quarterly report'
        && rows.get('Keywords') === 'nova pdf test'
        && rows.get('Creator') === 'NOVA test suite'
        && rows.get('Producer') === PDFLIB_PRODUCER
        && rows.get('Created') === created
        && rows.get('Modified') === modified
        && rows.get('PDF version') === '1.7'
        && rows.get('Page sizes') === '2 × 595.3 × 841.9 pt (A4 portrait); 1 × 792 × 612 pt (US Letter landscape)'
        && /opened read-only and was not changed/.test(text);
      record('metadata-viewer: rich.pdf → title, author, subject, keywords, creator, producer, created + modified dates, version, page sizes',
        ok, `title=${rows.get('Title')} producer=${rows.get('Producer')} created=${rows.get('Created')} expected=${created} sizes=${rows.get('Page sizes')}`);
    }

    await upload(page, meta, [fx.raw]);
    await page.waitForFunction((selector) => /raw-meta\.pdf/.test(document.querySelector(selector)?.textContent || ''), root(meta), { timeout: 15000 }).catch(() => undefined);
    {
      const rows = await readRows(page, meta);
      const created = await page.evaluate((iso: string) => new Date(iso).toLocaleString(), fx.rawIso.created);
      const modified = await page.evaluate((iso: string) => new Date(iso).toLocaleString(), fx.rawIso.modified);
      const now = Date.now();
      const modifiedMs = rows.get('Modified') ? new Date(rows.get('Modified') as string).getTime() : NaN;
      const ok = rows.get('File name') === 'raw-meta.pdf'
        && rows.get('Page count') === '1'
        && rows.get('Title') === 'Raw Title'
        && rows.get('Author') === 'Raw Author'
        && rows.get('Subject') === 'Raw Subject'
        && rows.get('Keywords') === 'one, two'
        && rows.get('Creator') === 'Raw Creator'
        && rows.get('Producer') === 'Handmade Producer'
        && rows.get('Created') === created
        && rows.get('Modified') === modified
        && Math.abs(now - modifiedMs) > 24 * 3600 * 1000
        && rows.get('PDF version') === '1.4'
        && rows.get('Page sizes') === '1 × 200 × 100 pt (landscape)';
      record('metadata-viewer: hand-built PDF 1.4 → stored Producer and past ModDate are reported as stored (not "pdf-lib" / "now")',
        ok, `producer=${rows.get('Producer')} modified=${rows.get('Modified')} expected=${modified} created=${rows.get('Created')} version=${rows.get('PDF version')} sizes=${rows.get('Page sizes')}`);
    }

    await upload(page, meta, [fx.notPdf]);
    const metaNotPdf = await waitForAlert(page, meta, /not a PDF/i);
    record('metadata-viewer: a non-PDF → "not a PDF" alert, previous rows cleared',
      /not a PDF/i.test(metaNotPdf) && (await page.locator(`${root(meta)} dl`).count()) === 0, `alert="${metaNotPdf}"`);

    await upload(page, meta, [fx.damaged]);
    const metaDamaged = await waitForAlert(page, meta, /could not be read as a PDF/i);
    record('metadata-viewer: a truncated PDF → friendly damaged-file alert',
      /damaged or incomplete/i.test(metaDamaged) && !/PDFDict|undefined|Expected instance/.test(metaDamaged), `alert="${metaDamaged}"`);

    await upload(page, meta, [fx.encrypted]);
    const metaEncrypted = await waitForAlert(page, meta, /password-protected/i);
    record('metadata-viewer: an encrypted PDF → "password-protected" alert (not "damaged")',
      /password-protected/i.test(metaEncrypted) && !/damaged/i.test(metaEncrypted), `alert="${metaEncrypted}"`);

    /* -------------------------------- 3. Watermark ------------------------------ */
    const wm = 'pdf-watermark';
    const wmButton = page.locator(`${root(wm)} button[data-action="primary"]`);
    await openTool(page, wm);

    // (a) rich.pdf, "NOVA QA", 60 pt, default 25% opacity, diagonal.
    await upload(page, wm, [fx.rich]);
    await page.getByLabel('Watermark text', { exact: true }).fill('NOVA QA');
    await page.getByLabel('Font size', { exact: true }).fill('60');
    const outRich = `${WORK_DIR}/out-rich.pdf`;
    {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        wmButton.click(),
      ]);
      await download.saveAs(outRich);
      record('watermark: download is named rich-watermarked.pdf', download.suggestedFilename() === 'rich-watermarked.pdf', `name=${download.suggestedFilename()}`);
    }
    await page.locator(`${root(wm)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 });
    {
      const outBytes = readFileSync(outRich);
      const outDoc = await PDFDocument.load(outBytes, { updateMetadata: false });
      const sizes = outDoc.getPages().map((p) => { const { width, height } = p.getSize(); return [Math.round(width), Math.round(height)]; });
      const pagesOk = outDoc.getPageCount() === 3 && same(sizes, [[595, 842], [595, 842], [792, 612]]);
      const metaOk = outDoc.getTitle() === 'Résumé – 2026' && outDoc.getAuthor() === 'Ada Lovelace'
        && outDoc.getSubject() === 'Quarterly report' && outDoc.getKeywords() === 'nova pdf test' && outDoc.getCreator() === 'NOVA test suite';
      const marker = `${helvetica.encodeText('NOVA QA').toString()} Tj`;
      const textWidth = helvetica.widthOfTextAtSize('NOVA QA', 60);
      const textHeight = helvetica.heightAtSize(60);
      const pageDetails: string[] = [];
      let stampsOk = true;
      for (let index = 0; index < outDoc.getPageCount(); index += 1) {
        const { width, height } = outDoc.getPage(index).getSize();
        const content = contentText(outDoc, index);
        const stamp = readStamp(content);
        const centre = stamp ? stampCentre(stamp, textWidth, textHeight) : null;
        const ok = !!stamp && !!centre && content.includes(marker) && stamp.opacity
          && near(stamp.a, Math.SQRT1_2, 0.001) && near(stamp.b, Math.SQRT1_2, 0.001)
          && near(stamp.c, -Math.SQRT1_2, 0.001) && near(stamp.d, Math.SQRT1_2, 0.001)
          && near(stamp.size, 60, 0.01)
          && near(centre.x, width / 2) && near(centre.y, height / 2);
        if (!ok) stampsOk = false;
        pageDetails.push(stamp && centre
          ? `p${index + 1}: size=${stamp.size.toFixed(1)} centre=(${centre.x.toFixed(2)},${centre.y.toFixed(2)}) of ${width.toFixed(1)}×${height.toFixed(1)} marker=${content.includes(marker)}`
          : `p${index + 1}: no stamp`);
      }
      record('watermark: downloaded bytes re-open with 3 pages, original page sizes and metadata preserved', pagesOk && metaOk,
        `pages=${outDoc.getPageCount()} sizes=${JSON.stringify(sizes)} title=${outDoc.getTitle()}`);
      record('watermark: every page has the text at 60 pt, 45°, with opacity, centred on the page (from saved content streams)',
        stampsOk, pageDetails.join(' | '));

      const report = page.locator(`${root(wm)} [aria-label="Result report"]`);
      const reportText = compact(await report.innerText());
      const reportAttrs = {
        output: Number(await report.getAttribute('data-output-bytes')),
        original: Number(await report.getAttribute('data-original-bytes')),
        verified: Number(await report.getAttribute('data-verified-pages')),
      };
      record('watermark report: real byte counts, 3 verified pages, stamp/fit notes',
        reportAttrs.output === outBytes.byteLength && reportAttrs.original === fx.sizes.rich && reportAttrs.verified === 3
          && /watermark report/i.test(reportText)
          && /Stamped "NOVA QA" on all 3 pages, centred, at 45° diagonal with 25% opacity/i.test(reportText)
          && /The 60 pt text fits every page without shrinking/i.test(reportText)
          && /watermark text was found on every page/i.test(reportText),
        `out=${reportAttrs.output}B blob=${outBytes.byteLength}B original=${reportAttrs.original}B verified=${reportAttrs.verified} text="${reportText.slice(0, 240)}"`);
      const status = compact(await page.locator(`${root(wm)} [role="status"]`).first().innerText().catch(() => ''));
      record('watermark: status message names the downloaded file and confirms the original is unchanged',
        /started the download "rich-watermarked\.pdf"/i.test(status) && /original PDF was not changed/i.test(status), `status="${status}"`);
    }

    // (b) WinAnsi punctuation/accents accepted, horizontal, no shrink on small pages.
    const outUni = `${WORK_DIR}/out-small-uni.pdf`;
    await upload(page, wm, [fx.small]);
    await page.getByLabel('Watermark text', { exact: true }).fill('Zürich · €50');
    await page.getByLabel('Font size', { exact: true }).fill('30');
    await page.getByLabel('Diagonal placement').uncheck();
    {
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), wmButton.click()]);
      await download.saveAs(outUni);
    }
    await page.waitForFunction((selector) => /small-watermarked\.pdf/.test(document.querySelector(selector)?.textContent || ''), root(wm), { timeout: 20000 }).catch(() => undefined);
    {
      const outBytes = readFileSync(outUni);
      const outDoc = await PDFDocument.load(outBytes, { updateMetadata: false });
      const marker = `${helvetica.encodeText('Zürich · €50').toString()} Tj`;
      const textWidth = helvetica.widthOfTextAtSize('Zürich · €50', 30);
      const textHeight = helvetica.heightAtSize(30);
      const sizes = outDoc.getPages().map((p) => { const { width, height } = p.getSize(); return [width, height]; });
      const details: string[] = [];
      let ok = outDoc.getPageCount() === 2;
      for (let index = 0; index < outDoc.getPageCount(); index += 1) {
        const [width, height] = sizes[index];
        const content = contentText(outDoc, index);
        const stamp = readStamp(content);
        const centre = stamp ? stampCentre(stamp, textWidth, textHeight) : null;
        const pageOk = !!stamp && !!centre && content.includes(marker) && stamp.opacity
          && near(stamp.a, 1, 0.0001) && near(stamp.b, 0, 0.0001) && near(stamp.c, 0, 0.0001) && near(stamp.d, 1, 0.0001)
          && near(stamp.size, 30, 0.01)
          && near(centre.x, width / 2) && near(centre.y, height / 2)
          && textWidth <= width * 0.92 + 0.5 && textHeight <= height * 0.92 + 0.5;
        if (!pageOk) ok = false;
        details.push(stamp && centre ? `p${index + 1}: ${width}×${height} size=${stamp.size.toFixed(1)} centre=(${centre.x.toFixed(2)},${centre.y.toFixed(2)})` : `p${index + 1}: no stamp`);
      }
      const reportText = compact(await page.locator(`${root(wm)} [aria-label="Result report"]`).innerText());
      ok = ok && /Stamped "Zürich · €50" on all 2 pages, centred, horizontally with 25% opacity/i.test(reportText)
        && /The 30 pt text fits every page without shrinking/i.test(reportText);
      record('watermark: "Zürich · €50" (WinAnsi accents/punctuation) accepted, horizontal, 30 pt fits 200×150 and 400×300 without shrinking',
        ok, `${details.join(' | ')} report="${reportText.slice(0, 200)}"`);
    }

    // (c) Auto-fit: "NOVA QA" at 60 pt diagonal is too big for 200×150 (shrinks there) but fits 400×300.
    const outFit = `${WORK_DIR}/out-small-fit.pdf`;
    await upload(page, wm, [fx.small]);
    await page.getByLabel('Watermark text', { exact: true }).fill('NOVA QA');
    await page.getByLabel('Font size', { exact: true }).fill('60');
    await page.getByLabel('Diagonal placement').check();
    {
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), wmButton.click()]);
      await download.saveAs(outFit);
    }
    await page.waitForFunction((selector) => /small-watermarked\.pdf/.test(document.querySelector(selector)?.textContent || ''), root(wm), { timeout: 20000 }).catch(() => undefined);
    {
      const outDoc = await PDFDocument.load(readFileSync(outFit), { updateMetadata: false });
      const marker = `${helvetica.encodeText('NOVA QA').toString()} Tj`;
      const unitWidth = helvetica.widthOfTextAtSize('NOVA QA', 1);
      const unitHeight = helvetica.heightAtSize(1);
      const details: string[] = [];
      const fits: boolean[] = [];
      let centred = true;
      for (let index = 0; index < outDoc.getPageCount(); index += 1) {
        const { width, height } = outDoc.getPage(index).getSize();
        const content = contentText(outDoc, index);
        const stamp = readStamp(content);
        if (!stamp) { centred = false; fits.push(false); details.push(`p${index + 1}: no stamp`); continue; }
        const tw = unitWidth * stamp.size;
        const th = unitHeight * stamp.size;
        const box = (tw + th) * Math.SQRT1_2;
        const centre = stampCentre(stamp, tw, th);
        const pageFits = box <= width * 0.92 + 0.5 && box <= height * 0.92 + 0.5;
        fits.push(pageFits);
        if (!(near(centre.x, width / 2) && near(centre.y, height / 2) && content.includes(marker) && near(stamp.a, Math.SQRT1_2, 0.001))) centred = false;
        details.push(`p${index + 1}: ${width}×${height} size=${stamp.size.toFixed(1)} box=${box.toFixed(1)} fits=${pageFits} centre=(${centre.x.toFixed(2)},${centre.y.toFixed(2)})`);
      }
      const reportText = compact(await page.locator(`${root(wm)} [aria-label="Result report"]`).innerText());
      const shrunkOnFirstOnly = fits.length === 2 && fits[0] === true && fits[1] === true && /size=(\d+\.\d)/.test(details[0]) && Number(/size=(\d+\.\d)/.exec(details[0])![1]) < 59.5 && Number(/size=(\d+\.\d)/.exec(details[1])![1]) === 60;
      const noteOk = /font size was reduced on 1 page so the text fits inside the page \(\d+(\.\d)? pt on page 1 instead of 60 pt\)/i.test(reportText);
      record('watermark: auto-fit shrinks 60 pt text only on the 200×150 page (reported), keeps it inside 92% of the page, still centred',
        shrunkOnFirstOnly && noteOk && centred, `${details.join(' | ')} report="${reportText.slice(0, 220)}"`);
    }

    // (d) Unsupported characters: refused with a clear message, no download, no console error.
    await upload(page, wm, [fx.small]);
    await page.getByLabel('Watermark text', { exact: true }).fill('ЧЕРНОВИК');
    {
      const downloadsBefore = downloads.length;
      await wmButton.click();
      const cyrillicAlert = await waitForAlert(page, wm, /cannot draw/i);
      await page.waitForTimeout(900);
      record('watermark: Cyrillic text is refused with a clear encoding message, nothing downloaded, no report card',
        /cannot draw/i.test(cyrillicAlert) && /Latin letters/i.test(cyrillicAlert) && downloads.length === downloadsBefore
          && (await page.locator(`${root(wm)} [aria-label="Result report"]`).count()) === 0,
        `alert="${cyrillicAlert}" downloads=${downloads.length - downloadsBefore}`);
    }

    // (e) Blank text: refused before any work.
    await page.getByLabel('Watermark text', { exact: true }).fill('   ');
    {
      const downloadsBefore = downloads.length;
      await wmButton.click();
      const blankAlert = await waitForAlert(page, wm, /Enter the watermark text/i);
      await page.waitForTimeout(500);
      record('watermark: blank text → "Enter the watermark text." alert, nothing downloaded',
        /Enter the watermark text/i.test(blankAlert) && downloads.length === downloadsBefore, `alert="${blankAlert}"`);
    }

    // (f) Non-PDF and encrypted input through the watermark tool.
    await upload(page, wm, [fx.notPdf]);
    await page.getByLabel('Watermark text', { exact: true }).fill('DRAFT');
    {
      const downloadsBefore = downloads.length;
      await wmButton.click();
      const alert = await waitForAlert(page, wm, /not a PDF/i);
      await page.waitForTimeout(400);
      record('watermark: a non-PDF → "not a PDF" alert, nothing downloaded',
        /not a PDF/i.test(alert) && downloads.length === downloadsBefore, `alert="${alert}"`);
    }
    await upload(page, wm, [fx.encrypted]);
    {
      const downloadsBefore = downloads.length;
      await wmButton.click();
      const alert = await waitForAlert(page, wm, /password-protected/i);
      await page.waitForTimeout(400);
      record('watermark: an encrypted PDF → "password-protected" alert, nothing downloaded',
        /password-protected/i.test(alert) && !/damaged/i.test(alert) && downloads.length === downloadsBefore, `alert="${alert}"`);
    }

    record('no console errors during the desktop runs (errors, invalid files and refused text included)', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* ============================ cancel context (slow worker) ==================== */
    const cancelContext = await newTestContext(browser, { viewport: { width: 1280, height: 900 } }, [SLOW_WORKER_SCRIPT]);
    const cpage = await cancelContext.newPage();
    const cancelErrors = attachErrorLog(cpage);
    const cancelDownloads: string[] = [];
    cpage.on('download', (download) => { cancelDownloads.push(download.suggestedFilename()); });

    // Page Counter cancel → notice, no result, then a fresh upload succeeds.
    await openTool(cpage, counter);
    await upload(cpage, counter, [fx.blank]);
    await cpage.locator(`${root(counter)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
    await waitForText(cpage, counter, /Cancelled\. Nothing was read or changed\./i, 5000);
    {
      const text = compact(await cpage.locator(root(counter)).innerText());
      const noResult = (await cpage.locator(`${root(counter)} [aria-label="Page count result"]`).count()) === 0;
      await upload(cpage, counter, [fx.blank]);
      await cpage.locator(`${root(counter)} [aria-label="Page count result"]`).waitFor({ state: 'visible', timeout: 15000 });
      const attr = await cpage.locator(`${root(counter)} [data-page-count]`).getAttribute('data-page-count');
      record('page-counter: Cancel stops the job (neutral notice, no result) and the next file still works',
        /Cancelled\. Nothing was read or changed\./i.test(text) && noResult && attr === '2',
        `after cancel: "${text.slice(0, 130)}" then count=${attr}`);
    }

    // Metadata Viewer cancel → notice, no rows, then a fresh upload succeeds.
    await openTool(cpage, meta);
    await upload(cpage, meta, [fx.rich]);
    await cpage.locator(`${root(meta)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
    await waitForText(cpage, meta, /Cancelled\. Nothing was read or changed\./i, 5000);
    {
      const text = compact(await cpage.locator(root(meta)).innerText());
      const noRows = (await cpage.locator(`${root(meta)} dl`).count()) === 0;
      await upload(cpage, meta, [fx.raw]);
      await cpage.locator(`${root(meta)} dl`).waitFor({ state: 'visible', timeout: 15000 });
      const rows = await readRows(cpage, meta);
      record('metadata-viewer: Cancel stops the job (neutral notice, no rows) and the next file still works',
        /Cancelled\. Nothing was read or changed\./i.test(text) && noRows && rows.get('File name') === 'raw-meta.pdf' && rows.get('Producer') === 'Handmade Producer',
        `after cancel: "${text.slice(0, 130)}" then rows=${rows.size}`);
    }

    // Watermark cancel → no download, neutral notice, button restored, then a fresh run succeeds.
    await openTool(cpage, wm);
    await upload(cpage, wm, [fx.rich]);
    await cpage.getByLabel('Watermark text', { exact: true }).fill('CANCELLED');
    {
      const before = cancelDownloads.length;
      await cpage.locator(`${root(wm)} button[data-action="primary"]`).click();
      await cpage.locator(`${root(wm)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
      await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
      await waitForText(cpage, wm, /No file was downloaded/i, 5000);
      await cpage.waitForTimeout(1500); // longer than the delayed postMessage: a download would have fired by now
      const text = compact(await cpage.locator(root(wm)).innerText());
      const noDownload = cancelDownloads.length === before;
      const noReport = (await cpage.locator(`${root(wm)} [aria-label="Result report"]`).count()) === 0;
      const buttonRestored = await cpage.locator(`${root(wm)} button[data-action="primary"]`).innerText();
      record('watermark: Cancel → "No file was downloaded", no download event, no report card, button restored',
        /Cancelled\. No file was downloaded and your original PDF was not changed\./i.test(text) && noDownload && noReport && /Add watermark and download/.test(buttonRestored),
        `downloads=${cancelDownloads.length - before} report=${!noReport} button="${buttonRestored.trim()}"`);

      // Recovery: the same page can still watermark a file after cancelling.
      await upload(cpage, wm, [fx.small]);
      const [download] = await Promise.all([
        cpage.waitForEvent('download', { timeout: 30000 }),
        cpage.locator(`${root(wm)} button[data-action="primary"]`).click(),
      ]);
      const outAfterCancel = `${WORK_DIR}/out-after-cancel.pdf`;
      await download.saveAs(outAfterCancel);
      const outDoc = await PDFDocument.load(readFileSync(outAfterCancel), { updateMetadata: false });
      record('watermark: a new run after Cancel downloads a valid "small-watermarked.pdf" with both pages stamped',
        download.suggestedFilename() === 'small-watermarked.pdf' && outDoc.getPageCount() === 2
          && contentText(outDoc, 0).includes(`${helvetica.encodeText('CANCELLED').toString()} Tj`)
          && contentText(outDoc, 1).includes(`${helvetica.encodeText('CANCELLED').toString()} Tj`),
        `name=${download.suggestedFilename()} pages=${outDoc.getPageCount()}`);
    }
    record('no console errors during the cancellation runs', cancelErrors.length === 0, cancelErrors.slice(0, 3).join(' | ') || 'none');
    await cancelContext.close();

    /* ================================== mobile 390px ============================== */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);

    await openTool(mpage, counter);
    await upload(mpage, counter, [fx.rich]);
    await mpage.locator(`${root(counter)} [aria-label="Page count result"]`).waitFor({ state: 'visible', timeout: 20000 });
    const mCounter = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    record('390px mobile: page-counter shows the 3-page result without sideways scroll',
      mCounter.scrollWidth <= mCounter.innerWidth + 1 && (await mpage.locator(`${root(counter)} [data-page-count]`).getAttribute('data-page-count')) === '3',
      `scrollWidth=${mCounter.scrollWidth} innerWidth=${mCounter.innerWidth}`);

    await openTool(mpage, meta);
    await upload(mpage, meta, [fx.raw]);
    await mpage.locator(`${root(meta)} dl`).waitFor({ state: 'visible', timeout: 20000 });
    const mRows = await readRows(mpage, meta);
    const mMeta = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    record('390px mobile: metadata-viewer shows all rows without sideways scroll',
      mMeta.scrollWidth <= mMeta.innerWidth + 1 && mRows.get('Title') === 'Raw Title' && mRows.get('Producer') === 'Handmade Producer',
      `scrollWidth=${mMeta.scrollWidth} innerWidth=${mMeta.innerWidth} rows=${mRows.size}`);

    await openTool(mpage, wm);
    await upload(mpage, wm, [fx.rich]);
    await mpage.getByLabel('Watermark text', { exact: true }).fill('MOBILE');
    const mOut = `${WORK_DIR}/out-mobile.pdf`;
    let mobileDownloadName = '';
    {
      const [download] = await Promise.all([
        mpage.waitForEvent('download', { timeout: 30000 }),
        mpage.locator(`${root(wm)} button[data-action="primary"]`).click(),
      ]);
      mobileDownloadName = download.suggestedFilename();
      await download.saveAs(mOut);
    }
    await mpage.locator(`${root(wm)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 });
    const mWm = await mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const mOutDoc = await PDFDocument.load(readFileSync(mOut), { updateMetadata: false });
    const mMarker = `${helvetica.encodeText('MOBILE').toString()} Tj`;
    record('390px mobile: watermark runs end-to-end, downloads 3 valid stamped pages, report card fits without sideways scroll',
      mWm.scrollWidth <= mWm.innerWidth + 1 && mobileDownloadName === 'rich-watermarked.pdf'
        && mOutDoc.getPageCount() === 3 && [0, 1, 2].every((i) => contentText(mOutDoc, i).includes(mMarker)),
      `scrollWidth=${mWm.scrollWidth} innerWidth=${mWm.innerWidth} name=${mobileDownloadName} pages=${mOutDoc.getPageCount()}`);
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-watermark.png`, fullPage: true });
    record('no console errors during the 390px mobile runs', mobileErrors.length === 0, mobileErrors.slice(0, 3).join(' | ') || 'none');
    await mobile.close();

    /* ------------------------ original fixtures are unchanged ------------------------ */
    const hashesAfter = {
      rich: sha256(readFileSync(fx.rich)),
      raw: sha256(readFileSync(fx.raw)),
      small: sha256(readFileSync(fx.small)),
    };
    record('original PDF files are byte-identical after all inspections and watermark runs (SHA-256 unchanged)',
      same(hashesBefore, hashesAfter), `rich=${hashesAfter.rich.slice(0, 12)}… raw=${hashesAfter.raw.slice(0, 12)}…`);
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} page-counter / metadata-viewer / watermark checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
