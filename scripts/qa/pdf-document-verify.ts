/**
 * Browser verification for the three document-level PDF tools: PDF Metadata
 * Editor, PDF Page Comparison and PDF Blank Page Detector (engine ops
 * `editPdfMetadata`, `comparePdfDocuments`, `detectBlankPages`).
 *
 * The metadata editor check downloads the real output and re-opens it with
 * pdf-lib: every edited field, the page count, page sizes, page content
 * streams and the CreationDate must survive, while ModDate moves to now. The
 * comparison and blank-page checks use documents whose differences are known
 * exactly (text change, resized page, rotated page, extra page, empty pages,
 * an image page and a vector-drawing page), so each reported result can be
 * compared with the truth.
 *
 * Cancellation is exercised with a test-only init script that delays the
 * worker's first postMessage by 1.4 s, giving Cancel a reliable window.
 *
 * Usage (build + prerender + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/pdf-document-verify.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { PDFArray, PDFDocument, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream, degrees, rgb } from 'pdf-lib';
import sharp from 'sharp';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-pdf-document-verify';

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

/** Visible status banner text: the longest non-empty [role="status"] text inside the tool. */
async function statusText(page: Page, slug: string): Promise<string> {
  const texts = await page.locator(`${root(slug)} [role="status"]`).allInnerTexts().catch(() => []);
  const visible = texts.map(compact).filter(Boolean).sort((a, b) => b.length - a.length);
  return visible[0] || '';
}

/* ------------------------------ PDF byte helpers ----------------------------- */

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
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

/** Hex marker of a drawn text run inside a page's content stream. */
async function textMarker(text: string): Promise<string> {
  const scratch = await PDFDocument.create();
  return `${(await scratch.embedFont(StandardFonts.Helvetica)).encodeText(text).toString()} Tj`;
}

/* --------------------------------- fixtures -------------------------------- */

async function makeFixtures() {
  mkdirSync(WORK_DIR, { recursive: true });
  const paths = {
    rich: `${WORK_DIR}/rich.pdf`,
    changed: `${WORK_DIR}/changed.pdf`,
    scan: `${WORK_DIR}/scan.pdf`,
    raw: `${WORK_DIR}/raw-meta.pdf`,
    notPdf: `${WORK_DIR}/not-a-pdf.pdf`,
    damaged: `${WORK_DIR}/damaged.pdf`,
    encrypted: `${WORK_DIR}/encrypted.pdf`,
  };

  // rich.pdf — 3 pages with text and full metadata.
  const rich = await PDFDocument.create();
  const font = await rich.embedFont(StandardFonts.Helvetica);
  rich.setTitle('Résumé – 2026');
  rich.setAuthor('Ada Lovelace');
  rich.setSubject('Quarterly report');
  rich.setKeywords(['nova, pdf, test']);
  rich.setCreator('NOVA test suite');
  rich.setProducer('Original Producer');
  rich.setCreationDate(new Date('2024-03-05T10:20:30Z'));
  rich.setModificationDate(new Date('2024-03-06T11:22:33Z'));
  for (const [size, label] of [[[595.28, 841.89], 'Page one text'], [[595.28, 841.89], 'Page two text'], [[792, 612], 'Page three text']] as [[number, number], string][]) {
    const page = rich.addPage(size);
    page.drawText(label, { x: 48, y: size[1] - 80, size: 16, font, color: rgb(0, 0, 0) });
  }
  const richBytes = Buffer.from(await rich.save());
  writeFileSync(paths.rich, richBytes);

  // changed.pdf — page 1 text changed, page 2 resized, page 3 rotated, page 4 added, title changed.
  const changed = await PDFDocument.create();
  const font2 = await changed.embedFont(StandardFonts.Helvetica);
  changed.setTitle('Different title');
  changed.setAuthor('Ada Lovelace');
  changed.setSubject('Quarterly report');
  changed.setKeywords(['nova, pdf, test']);
  changed.setCreator('NOVA test suite');
  changed.setProducer('Original Producer');
  changed.setCreationDate(new Date('2024-03-05T10:20:30Z'));
  changed.setModificationDate(new Date('2024-03-06T11:22:33Z'));
  changed.addPage([595.28, 841.89]).drawText('Page one text changed', { x: 48, y: 841.89 - 80, size: 16, font: font2 });
  changed.addPage([400, 300]).drawText('Page two text', { x: 48, y: 300 - 40, size: 16, font: font2 });
  const rotated = changed.addPage([792, 612]);
  rotated.setRotation(degrees(90));
  rotated.drawText('Page three text', { x: 48, y: 612 - 80, size: 16, font: font2 });
  changed.addPage([200, 200]).drawText('Page four only in second', { x: 20, y: 150, size: 12, font: font2 });
  writeFileSync(paths.changed, await changed.save());

  // scan.pdf — text, empty, image only, vector drawing only, empty, text.
  const scan = await PDFDocument.create();
  const font3 = await scan.embedFont(StandardFonts.Helvetica);
  scan.addPage([300, 400]).drawText('Text page one', { x: 20, y: 350, size: 14, font: font3 });
  scan.addPage([300, 400]);
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#3366ff' } }).png().toBuffer();
  scan.addPage([300, 400]).drawImage(await scan.embedPng(png), { x: 50, y: 100, width: 100, height: 100 });
  scan.addPage([300, 400]).drawRectangle({ x: 30, y: 30, width: 200, height: 120, borderWidth: 2 });
  scan.addPage([300, 400]);
  scan.addPage([300, 400]).drawText('Text page six', { x: 20, y: 350, size: 14, font: font3 });
  writeFileSync(paths.scan, await scan.save());

  // raw-meta.pdf — hand-built PDF 1.4 with stored Info fields and dates that pdf-lib would overwrite.
  writeFileSync(paths.raw, buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    "<< /Title (Raw Title) /Author (Raw Author) /Subject (Raw Subject) /Keywords (one, two) /Creator (Raw Creator) /Producer (Handmade Producer) /CreationDate (D:20240102030405Z) /ModDate (D:20240103040506+02'00') >>",
  ], '/Info 4 0 R'));

  writeFileSync(paths.notPdf, 'this is plain text, not a PDF.');
  writeFileSync(`${WORK_DIR}/notes.txt`, 'plain text file with a .txt extension');
  writeFileSync(paths.damaged, richBytes.subarray(0, 40));
  writeFileSync(paths.encrypted, buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef) /U (0123456789abcdef) /P -44 >>',
  ], '/Encrypt 4 0 R', '1.7'));

  return { ...paths, sizes: { rich: richBytes.byteLength, changed: readFileSync(paths.changed).byteLength, scan: readFileSync(paths.scan).byteLength, raw: readFileSync(paths.raw).byteLength } };
}

/* ----------------------------------- main ---------------------------------- */

async function main(): Promise<void> {
  const fx = await makeFixtures();
  const hash = (path: string) => sha256(readFileSync(path));
  const hashesBefore = { rich: hash(fx.rich), changed: hash(fx.changed), scan: hash(fx.scan), raw: hash(fx.raw) };
  console.log(`fixtures ready in ${WORK_DIR}`);

  const marker = {
    pageOne: await textMarker('Page one text'),
    pageTwo: await textMarker('Page two text'),
    title: 'Résumé – 2026',
  };

  const browser = await launchBrowser();
  try {
    /* ============================== desktop context ============================== */
    const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorLog(page);
    const downloads: string[] = [];
    page.on('download', (download) => { downloads.push(download.suggestedFilename()); });

    /* ------------------------------ 1. Metadata Editor ------------------------- */
    const meta = 'pdf-metadata-editor';
    await openTool(page, meta);
    await upload(page, meta, [fx.rich]);
    await page.waitForFunction(() => {
      const input = document.querySelector('#pdf-meta-title') as HTMLInputElement | null;
      return !!input && !input.disabled && input.value === 'Résumé – 2026';
    }, null, { timeout: 20000 }).catch(() => undefined);
    {
      // Plain object literal only: tsx would inject a helper for any named inner function
      // that does not exist inside the browser page.
      const values = await page.evaluate(() => ({
        title: (document.getElementById('pdf-meta-title') as HTMLInputElement | null)?.value ?? null,
        author: (document.getElementById('pdf-meta-author') as HTMLInputElement | null)?.value ?? null,
        subject: (document.getElementById('pdf-meta-subject') as HTMLInputElement | null)?.value ?? null,
        keywords: (document.getElementById('pdf-meta-keywords') as HTMLInputElement | null)?.value ?? null,
        creator: (document.getElementById('pdf-meta-creator') as HTMLInputElement | null)?.value ?? null,
        producer: (document.getElementById('pdf-meta-producer') as HTMLInputElement | null)?.value ?? null,
        dateChecked: (document.getElementById('pdf-meta-update-date') as HTMLInputElement | null)?.checked ?? null,
      }));
      const text = compact(await page.locator(root(meta)).innerText());
      const ok = values.title === marker.title && values.author === 'Ada Lovelace' && values.subject === 'Quarterly report'
        && values.keywords === 'nova, pdf, test' && values.creator === 'NOVA test suite' && values.producer === 'Original Producer'
        && values.dateChecked === true && text.includes('rich.pdf') && text.includes('3 pages') && !/Changed/.test(text);
      record('metadata-editor: opening rich.pdf pre-fills the stored producer, keywords, creator and dates checkbox (no "Changed" badges)',
        ok, JSON.stringify(values));
    }

    await page.locator('#pdf-meta-title').fill('Annual Report 2027');
    await page.locator('#pdf-meta-author').fill('Grace Hopper');
    await page.locator('#pdf-meta-keywords').fill('navy, compiler; COBOL, navy');
    {
      const badges = await page.locator(`${root(meta)} span`, { hasText: /^Changed$/ }).count();
      record('metadata-editor: editing three fields shows exactly three "Changed" badges', badges === 3, `badges=${badges}`);
    }

    const outMeta = `${WORK_DIR}/out-metadata.pdf`;
    let metaDownloadName = '';
    {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        page.locator(`${root(meta)} button[data-action="primary"]`).click(),
      ]);
      metaDownloadName = download.suggestedFilename();
      await download.saveAs(outMeta);
    }
    await page.locator(`${root(meta)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 }).catch(() => undefined);
    {
      const outBytes = readFileSync(outMeta);
      const outDoc = await PDFDocument.load(outBytes, { updateMetadata: false });
      const srcDoc = await PDFDocument.load(readFileSync(fx.rich), { updateMetadata: false });
      const sizes = outDoc.getPages().map((p) => { const { width, height } = p.getSize(); return [Math.round(width), Math.round(height)]; });
      const created = outDoc.getCreationDate()?.toISOString();
      const modifiedMs = outDoc.getModificationDate()?.getTime() ?? 0;
      const contentSame = [0, 1, 2].every((i) => contentText(outDoc, i) === contentText(srcDoc, i));
      record('metadata-editor: download is named rich-metadata.pdf', metaDownloadName === 'rich-metadata.pdf', `name=${metaDownloadName}`);
      record('metadata-editor: real output bytes contain the new title/author/keywords and the untouched subject/creator/producer',
        outDoc.getTitle() === 'Annual Report 2027' && outDoc.getAuthor() === 'Grace Hopper' && outDoc.getSubject() === 'Quarterly report'
          && outDoc.getKeywords() === 'navy, compiler, COBOL' && outDoc.getCreator() === 'NOVA test suite' && outDoc.getProducer() === 'Original Producer',
        `title=${outDoc.getTitle()} keywords=${outDoc.getKeywords()} producer=${outDoc.getProducer()}`);
      record('metadata-editor: saved PDF keeps 3 pages, original page sizes, identical page content streams, old CreationDate and a ModDate of now',
        outDoc.getPageCount() === 3 && same(sizes, [[595, 842], [595, 842], [792, 612]]) && contentSame
          && created === '2024-03-05T10:20:30.000Z' && Math.abs(Date.now() - modifiedMs) < 120_000,
        `pages=${outDoc.getPageCount()} sizes=${JSON.stringify(sizes)} contentSame=${contentSame} created=${created} modified=${outDoc.getModificationDate()?.toISOString()}`);
      const report = page.locator(`${root(meta)} [aria-label="Result report"]`);
      const reportText = compact(await report.innerText().catch(() => ''));
      const reportAttrs = {
        output: Number(await report.getAttribute('data-output-bytes').catch(() => NaN)),
        original: Number(await report.getAttribute('data-original-bytes').catch(() => NaN)),
        verified: Number(await report.getAttribute('data-verified-pages').catch(() => NaN)),
      };
      record('metadata-editor: report card shows real byte counts, 3 verified pages and the exact list of updated fields',
        reportAttrs.output === outBytes.byteLength && reportAttrs.original === fx.sizes.rich && reportAttrs.verified === 3
          && /Updated: Title, Author, Keywords, Modified date\./i.test(reportText) && /read back as requested/i.test(reportText)
          && /original PDF was not changed/i.test(reportText) && !/XMP is not changed/i.test(reportText),
        `out=${reportAttrs.output}B blob=${outBytes.byteLength}B original=${reportAttrs.original}B verified=${reportAttrs.verified} text="${reportText.slice(0, 200)}"`);
      const status = compact(await page.locator(`${root(meta)} [role="status"]`).last().innerText().catch(() => ''));
      record('metadata-editor: status names the saved file and confirm the original is unchanged',
        /Saved "rich-metadata\.pdf" with 4 changes\. The original PDF was not changed\./i.test(status), `status="${status}"`);
      const formAfter = await page.evaluate(() => ({
        keywords: (document.getElementById('pdf-meta-keywords') as HTMLInputElement | null)?.value ?? null,
        title: (document.getElementById('pdf-meta-title') as HTMLInputElement | null)?.value ?? null,
      }));
      const badgesAfter = await page.locator(`${root(meta)} span`, { hasText: /^Changed$/ }).count();
      record('metadata-editor: the form updates to the stored values (keywords normalised) and no field is marked "Changed" after saving',
        formAfter.keywords === 'navy, compiler, COBOL' && formAfter.title === 'Annual Report 2027' && badgesAfter === 0,
        JSON.stringify(formAfter));
    }

    // Nothing changed + date update off → refused, no download.
    await page.locator('#pdf-meta-update-date').uncheck();
    {
      const before = downloads.length;
      await page.locator(`${root(meta)} button[data-action="primary"]`).click();
      const alert = await waitForAlert(page, meta, /Nothing has changed yet/i);
      await page.waitForTimeout(600);
      record('metadata-editor: saving with no edits and the date option off → "Nothing has changed yet" alert, nothing downloaded',
        /Nothing has changed yet/i.test(alert) && downloads.length === before, `alert="${alert}" downloads=${downloads.length - before}`);
    }

    // Hand-built PDF: stored producer is shown and can be edited.
    await upload(page, meta, [fx.raw]);
    await page.waitForFunction(() => {
      const input = document.getElementById('pdf-meta-producer') as HTMLInputElement | null;
      return !!input && !input.disabled && input.value === 'Handmade Producer';
    }, null, { timeout: 20000 }).catch(() => undefined);
    {
      const producer = await page.locator('#pdf-meta-producer').inputValue();
      const title = await page.locator('#pdf-meta-title').inputValue();
      const alertCount = await page.locator(`${root(meta)} [role="alert"]`).count();
      record('metadata-editor: raw-meta.pdf opens with its stored "Handmade Producer" and "Raw Title"; previous result is cleared',
        producer === 'Handmade Producer' && title === 'Raw Title' && alertCount === 0
          && (await page.locator(`${root(meta)} [aria-label="Result report"]`).count()) === 0,
        `producer=${producer} title=${title} alerts=${alertCount}`);
    }
    // Errors.
    await upload(page, meta, [fx.notPdf]);
    record('metadata-editor: a non-PDF → "not a PDF" alert', /not a PDF/i.test(await waitForAlert(page, meta, /not a PDF/i)), 'alert shown');
    await upload(page, meta, [fx.damaged]);
    {
      const alert = await waitForAlert(page, meta, /could not be read as a PDF/i);
      record('metadata-editor: a truncated PDF → friendly damaged-file alert (no internal error text)',
        /damaged or incomplete/i.test(alert) && !/PDFDict|undefined|Expected instance/.test(alert), `alert="${alert}"`);
    }
    await upload(page, meta, [fx.encrypted]);
    {
      const alert = await waitForAlert(page, meta, /password-protected/i);
      record('metadata-editor: an encrypted PDF → "password-protected" alert (not "damaged")',
        /password-protected/i.test(alert) && !/damaged/i.test(alert), `alert="${alert}"`);
    }

    /* ----------------------------- 2. Page Comparison -------------------------- */
    const cmp = 'pdf-page-comparison';
    await openTool(page, cmp);
    await upload(page, cmp, [fx.rich], 0);
    await upload(page, cmp, [fx.changed], 1);
    await page.locator(`${root(cmp)} button[data-action="primary"]`).click();
    await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const card = page.locator(`${root(cmp)} [aria-label="Comparison result"]`);
      const text = compact(await card.innerText().catch(() => ''));
      const attrs = {
        identical: await card.getAttribute('data-identical-pages').catch(() => null),
        differing: await card.getAttribute('data-differing-pages').catch(() => null),
        textCompared: await card.getAttribute('data-text-compared').catch(() => null),
      };
      const ok = attrs.identical === '0' && attrs.differing === '4' && attrs.textCompared === 'true'
        && /4 page positions differ · 1 metadata field differ/.test(text)
        && /Pages \(first vs second\)\s*3 vs 4/.test(text)
        && /Identical pages\s*0/.test(text)
        && /Page size\/rotation differences\s*3/.test(text)
        && /Text differences\s*2/.test(text)
        && /Metadata differences\s*1 of 8/.test(text)
        && /PDF version\s*1\.7 vs 1\.7/.test(text);
      record('compare: summary reports 3 vs 4 pages, 0 identical, 3 size/rotation differences, 2 text differences, 1 of 8 metadata fields differing',
        ok, `attrs=${JSON.stringify(attrs)} text="${text.slice(0, 260)}"`);
      const pageChecks = [
        ['Page 1 text differs (13 → 21 characters)', /Page 1 text differs \(13 → 21 characters\)/.test(text)],
        ['Page 2 size 595.3 × 841.9 pt → 400 × 300 pt', /Page 2 size 595\.3 × 841\.9 pt → 400 × 300 pt/.test(text)],
        ['Page 3 rotation 0° → 90°', /Page 3 rotation 0° → 90°/.test(text)],
        ['Page 4 only in the second PDF', /Page 4 only in the second PDF/.test(text)],
        ['Title “Résumé – 2026” → “Different title”', /Title: “Résumé – 2026” → “Different title”/.test(text)],
        ['not-compared disclosure', /Images, fonts, vector graphics, page layout and positions are not compared/.test(text)],
      ] as [string, boolean][];
      record('compare: page list and metadata list name each real difference and disclose what is not compared',
        pageChecks.every(([, ok]) => ok), pageChecks.filter(([, ok]) => !ok).map(([name]) => name).join(' | ') || 'all present');
      const report = compact(await page.locator(`${root(cmp)} [data-action="output"]`).innerText().catch(() => ''));
      record('compare: the downloadable text report repeats the page counts, the differing pages and the compared/not-compared scope',
        /First: rich\.pdf \(3 pages/.test(report) && /Second: changed\.pdf \(4 pages/.test(report)
          && /Pages compared: 4 — fully identical: 0/.test(report) && /Page 4: only in the second PDF/.test(report)
          && /Title: "Résumé – 2026" → "Different title"/.test(report) && /Nothing was uploaded and neither PDF was changed/.test(report),
        `report="${report.slice(0, 200)}"`);
      const status = await statusText(page, cmp);
      record('compare: status reports pages compared, identical count and that neither PDF was changed',
        /Compared 4 page positions: 0 identical, 4 with differences\. Neither PDF was changed\./i.test(status), `status="${status}"`);
    }

    // Same file twice → no differences.
    await upload(page, cmp, [fx.rich], 1);
    record('compare: choosing a new file clears the previous result and its text report',
      (await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).count()) === 0
        && (await page.locator(`${root(cmp)} [data-action="output"]`).count()) === 0, 'result cleared');
    await page.locator(`${root(cmp)} button[data-action="primary"]`).click();
    await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const card = page.locator(`${root(cmp)} [aria-label="Comparison result"]`);
      const text = compact(await card.innerText().catch(() => ''));
      record('compare: rich.pdf against itself → "No differences found", 3 identical pages, all 8 metadata fields match',
        (await card.getAttribute('data-identical-pages').catch(() => null)) === '3' && (await card.getAttribute('data-differing-pages').catch(() => null)) === '0'
          && /No differences found/.test(text) && /Every page matches in size, rotation and text\./.test(text) && /All 8 fields match/.test(text),
        `text="${text.slice(0, 200)}"`);
    }

    // Swap: load two different files (changed first, rich second), then exchange them.
    await upload(page, cmp, [fx.changed], 0);
    await upload(page, cmp, [fx.rich], 1);
    {
      const captions = () => page.locator(`${root(cmp)} p.break-all`).allInnerTexts();
      const before = await captions();
      await page.locator(`${root(cmp)} button`, { hasText: /Swap/i }).click();
      const after = await captions();
      const ok = before.length === 2 && after.length === 2
        && before[0].startsWith('changed.pdf ·') && before[1].startsWith('rich.pdf ·')
        && after[0].startsWith('rich.pdf ·') && after[1].startsWith('changed.pdf ·')
        && (await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).count()) === 0;
      record('compare: Swap exchanges the two chosen files (first ↔ second) and clears the result',
        ok, `before=${JSON.stringify(before)} after=${JSON.stringify(after)}`);
    }

    // Error handling.
    // 1) A .txt file is rejected by the dropzone before it reaches the tool.
    await upload(page, cmp, [`${WORK_DIR}/notes.txt`], 1);
    {
      const alert = await waitForAlert(page, cmp, /not a supported file type/i);
      record('compare: a .txt file in the second slot → dropzone rejects it as an unsupported file type, files unchanged',
        /notes\.txt/.test(alert) && /not a supported file type/i.test(alert) && ((await page.locator(`${root(cmp)} p.break-all`).allInnerTexts())[1] || '').startsWith('changed.pdf ·'),
        `alert="${alert}"`);
    }
    // 2) A .pdf-named text file passes the extension check and is caught by the engine when comparing.
    await upload(page, cmp, [fx.notPdf], 1);
    await page.locator(`${root(cmp)} button[data-action="primary"]`).click();
    {
      const alert = await waitForAlert(page, cmp, /not a PDF/i);
      record('compare: a "not-a-pdf.pdf" text file in the second slot → friendly "not a PDF" alert, no result card',
        /not a PDF/i.test(alert) && !/PDFDict|undefined|Expected instance|Uint8Array/.test(alert)
          && (await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).count()) === 0, `alert="${alert}"`);
    }
    await upload(page, cmp, [fx.rich], 1);
    await upload(page, cmp, [fx.encrypted], 0);
    await page.locator(`${root(cmp)} button[data-action="primary"]`).click();
    {
      const alert = await waitForAlert(page, cmp, /password-protected/i);
      record('compare: an encrypted first file → "password-protected" alert, no result card',
        /password-protected/i.test(alert) && (await page.locator(`${root(cmp)} [aria-label="Comparison result"]`).count()) === 0, `alert="${alert}"`);
    }

    /* --------------------------- 3. Blank Page Detector ------------------------ */
    const blank = 'pdf-blank-page-detector';
    await openTool(page, blank);
    await upload(page, blank, [fx.scan]);
    await page.locator(`${root(blank)} [aria-label="Blank page scan result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const card = page.locator(`${root(blank)} [aria-label="Blank page scan result"]`);
      const text = compact(await card.innerText().catch(() => ''));
      const blankPages = await card.getAttribute('data-blank-pages').catch(() => null);
      const checked = await card.getAttribute('data-pages-checked').catch(() => null);
      const checks: [string, boolean][] = [
        ['blankPages=[2,5]', blankPages === '[2,5]'],
        ['pagesChecked=6', checked === '6'],
        ['blankCount=2', (await card.locator('[data-blank-count]').getAttribute('data-blank-count').catch(() => null)) === '2'],
        ['Likely blank: Page 2, Page 5', /Likely blank: Page 2, Page 5/.test(text)],
        ['Pages checked 6 of 6', /Pages checked\s*6 of 6/.test(text)],
        ['Image-only pages (not blank) Page 3', /Image-only pages \(not blank\)\s*Page 3/.test(text)],
        ['Drawing-only pages (not blank) Page 4', /Drawing-only pages \(not blank\)\s*Page 4/.test(text)],
        ['Pages with selectable text 2', /Pages with selectable text\s*2/.test(text)],
        ['scanned-pages note', /Scanned pages count as image pages/.test(text)],
        ['never removed note', /never removed or changed/.test(text)],
      ];
      record('blank-detector: scan.pdf (text, empty, image, rectangle, empty, text) → likely blank pages 2 and 5; image page 3 and drawing page 4 are not blank; 2 text pages',
        checks.every(([, ok]) => ok), checks.filter(([, ok]) => !ok).map(([name]) => name).join(' | ') || 'all present');
    }
    await upload(page, blank, [fx.rich]);
    await waitForText(page, blank, /No pages look blank\./, 20000);
    {
      const card = page.locator(`${root(blank)} [aria-label="Blank page scan result"]`);
      const text = compact(await card.innerText().catch(() => ''));
      record('blank-detector: a text-only PDF → "No pages look blank.", blank list empty, 3 pages with selectable text',
        (await card.getAttribute('data-blank-pages').catch(() => null)) === '[]' && /No pages look blank\./.test(text) && /Pages with selectable text\s*3/.test(text),
        `text="${text.slice(0, 160)}"`);
    }
    await upload(page, blank, [fx.notPdf]);
    record('blank-detector: a non-PDF → "not a PDF" alert',
      /not a PDF/i.test(await waitForAlert(page, blank, /not a PDF/i)), 'alert shown');
    await upload(page, blank, [fx.damaged]);
    {
      const alert = await waitForAlert(page, blank, /could not be read as a PDF/i);
      record('blank-detector: a truncated PDF → friendly damaged-file alert, previous result cleared',
        /damaged or incomplete/i.test(alert) && !/PDFDict|undefined|Expected instance/.test(alert)
          && (await page.locator(`${root(blank)} [aria-label="Blank page scan result"]`).count()) === 0, `alert="${alert}"`);
    }
    await upload(page, blank, [fx.encrypted]);
    {
      const alert = await waitForAlert(page, blank, /password-protected/i);
      record('blank-detector: an encrypted PDF → "password-protected" alert (not "damaged")',
        /password-protected/i.test(alert) && !/damaged/i.test(alert), `alert="${alert}"`);
    }

    record('no console errors during the desktop runs (errors, invalid files and refused input included)', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* ============================ cancel context (slow worker) ==================== */
    const cancelContext = await newTestContext(browser, { viewport: { width: 1280, height: 900 } }, [SLOW_WORKER_SCRIPT]);
    const cpage = await cancelContext.newPage();
    const cancelErrors = attachErrorLog(cpage);
    const cancelDownloads: string[] = [];
    cpage.on('download', (download) => { cancelDownloads.push(download.suggestedFilename()); });

    // Metadata editor: cancel reading, then cancel saving, then a fresh run succeeds.
    await openTool(cpage, meta);
    await upload(cpage, meta, [fx.rich]);
    await cpage.locator(`${root(meta)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
    await waitForText(cpage, meta, /Cancelled\. No file was saved/i, 5000);
    {
      const text = compact(await cpage.locator(root(meta)).innerText());
      const noForm = (await cpage.locator('#pdf-meta-title').count()) === 0;
      record('metadata-editor: Cancel while reading → neutral notice, no form, no download', /Cancelled\. No file was saved and your original PDF was not changed\./i.test(text) && noForm && cancelDownloads.length === 0,
        `cancelled="${text.slice(-90)}" form=${!noForm}`);
    }
    await upload(cpage, meta, [fx.raw]);
    await cpage.waitForFunction(() => {
      const input = document.getElementById('pdf-meta-title') as HTMLInputElement | null;
      return !!input && !input.disabled && input.value === 'Raw Title';
    }, null, { timeout: 10000 }).catch(() => undefined);
    await cpage.locator('#pdf-meta-title').fill('After Cancel');
    {
      const before = cancelDownloads.length;
      await cpage.locator(`${root(meta)} button[data-action="primary"]`).click();
      await cpage.locator(`${root(meta)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
      await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
      await waitForText(cpage, meta, /Cancelled\. No file was saved/i, 5000);
      await cpage.waitForTimeout(1500); // longer than the delayed postMessage: a download would have fired by now
      const noDownload = cancelDownloads.length === before;
      const noReport = (await cpage.locator(`${root(meta)} [aria-label="Result report"]`).count()) === 0;
      const text = compact(await cpage.locator(root(meta)).innerText());
      record('metadata-editor: Cancel while saving → "No file was saved", no download event, no report card, form stays editable',
        /Cancelled\. No file was saved and your original PDF was not changed\./i.test(text) && noDownload && noReport
          && (await cpage.locator('#pdf-meta-title').inputValue()) === 'After Cancel',
        `downloads=${cancelDownloads.length - before} report=${!noReport}`);
      // Recovery: save the same file for real.
      const [download] = await Promise.all([
        cpage.waitForEvent('download', { timeout: 30000 }),
        cpage.locator(`${root(meta)} button[data-action="primary"]`).click(),
      ]);
      const out = `${WORK_DIR}/out-after-cancel.pdf`;
      await download.saveAs(out);
      const doc = await PDFDocument.load(readFileSync(out), { updateMetadata: false });
      record('metadata-editor: a new save after Cancel downloads a valid "raw-meta-metadata.pdf" with title "After Cancel" and the stored producer',
        download.suggestedFilename() === 'raw-meta-metadata.pdf' && doc.getTitle() === 'After Cancel' && doc.getProducer() === 'Handmade Producer' && doc.getPageCount() === 1,
        `name=${download.suggestedFilename()} title=${doc.getTitle()} producer=${doc.getProducer()}`);
    }

    // Comparison: cancel while reading the second file, then recovery.
    await openTool(cpage, cmp);
    await upload(cpage, cmp, [fx.rich], 0);
    await upload(cpage, cmp, [fx.changed], 1);
    await cpage.locator(`${root(cmp)} button[data-action="primary"]`).click();
    await cpage.locator(`${root(cmp)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
    await waitForText(cpage, cmp, /Cancelled\. Nothing was compared or changed\./i, 5000);
    {
      const text = compact(await cpage.locator(root(cmp)).innerText());
      await cpage.waitForTimeout(1500);
      const noResult = (await cpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).count()) === 0;
      record('compare: Cancel → neutral notice, no comparison result, files kept for another try',
        /Cancelled\. Nothing was compared or changed\./i.test(text) && noResult && /changed\.pdf/.test(text),
        `result=${!noResult}`);
      await cpage.locator(`${root(cmp)} button[data-action="primary"]`).click();
      await cpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
      const attrs = {
        identical: await cpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).getAttribute('data-identical-pages').catch(() => null),
        differing: await cpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).getAttribute('data-differing-pages').catch(() => null),
      };
      record('compare: running again after Cancel produces the real result (0 identical, 4 differing page positions)',
        attrs.identical === '0' && attrs.differing === '4', JSON.stringify(attrs));
    }

    // Blank detector: cancel while scanning, then recovery.
    await openTool(cpage, blank);
    await upload(cpage, blank, [fx.scan]);
    await cpage.locator(`${root(blank)} [role="progressbar"]`).waitFor({ state: 'visible', timeout: 5000 });
    await cpage.getByRole('button', { name: 'Cancel', exact: true }).click();
    await waitForText(cpage, blank, /Cancelled\. Nothing was saved/i, 5000);
    {
      const text = compact(await cpage.locator(root(blank)).innerText());
      await cpage.waitForTimeout(1500);
      const noResult = (await cpage.locator(`${root(blank)} [aria-label="Blank page scan result"]`).count()) === 0;
      record('blank-detector: Cancel → neutral notice and no scan result', /Cancelled\. Nothing was saved/i.test(text) && noResult, `result=${!noResult}`);
      await upload(cpage, blank, [fx.scan]);
      await cpage.locator(`${root(blank)} [aria-label="Blank page scan result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
      const blankPages = await cpage.locator(`${root(blank)} [aria-label="Blank page scan result"]`).getAttribute('data-blank-pages').catch(() => null);
      record('blank-detector: scanning again after Cancel reports pages 2 and 5 as likely blank', blankPages === '[2,5]', `blank=${blankPages}`);
    }
    record('no console errors during the cancellation runs', cancelErrors.length === 0, cancelErrors.slice(0, 3).join(' | ') || 'none');
    await cancelContext.close();

    /* ================================== mobile 390px ============================== */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    const overflow = async () => mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));

    await openTool(mpage, meta);
    await upload(mpage, meta, [fx.raw]);
    await mpage.waitForFunction(() => {
      const input = document.getElementById('pdf-meta-title') as HTMLInputElement | null;
      return !!input && !input.disabled && input.value === 'Raw Title';
    }, null, { timeout: 20000 }).catch(() => undefined);
    {
      const width = await overflow();
      const [download] = await Promise.all([
        mpage.waitForEvent('download', { timeout: 30000 }),
        mpage.locator(`${root(meta)} button[data-action="primary"]`).click(),
      ]);
      const out = `${WORK_DIR}/out-mobile-metadata.pdf`;
      await download.saveAs(out);
      const doc = await PDFDocument.load(readFileSync(out), { updateMetadata: false });
      await mpage.locator(`${root(meta)} [aria-label="Result report"]`).waitFor({ state: 'visible', timeout: 20000 }).catch(() => undefined);
      const widthAfter = await overflow();
      record('390px mobile: metadata editor fits without sideways scroll and downloads a valid "raw-meta-metadata.pdf" (date updated)',
        width.scrollWidth <= width.innerWidth + 1 && widthAfter.scrollWidth <= widthAfter.innerWidth + 1
          && download.suggestedFilename() === 'raw-meta-metadata.pdf' && doc.getTitle() === 'Raw Title' && doc.getPageCount() === 1,
        `before=${width.scrollWidth}/${width.innerWidth} after=${widthAfter.scrollWidth}/${widthAfter.innerWidth} name=${download.suggestedFilename()}`);
    }
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-metadata.png`, fullPage: true });

    await openTool(mpage, cmp);
    await upload(mpage, cmp, [fx.rich], 0);
    await upload(mpage, cmp, [fx.changed], 1);
    await mpage.locator(`${root(cmp)} button[data-action="primary"]`).click();
    await mpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const width = await overflow();
      const text = compact(await mpage.locator(`${root(cmp)} [aria-label="Comparison result"]`).innerText().catch(() => ''));
      record('390px mobile: comparison shows the full result card without sideways scroll',
        width.scrollWidth <= width.innerWidth + 1 && /4 page positions differ · 1 metadata field differ/.test(text),
        `scrollWidth=${width.scrollWidth} innerWidth=${width.innerWidth}`);
    }
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-compare.png`, fullPage: true });

    await openTool(mpage, blank);
    await upload(mpage, blank, [fx.scan]);
    await mpage.locator(`${root(blank)} [aria-label="Blank page scan result"]`).waitFor({ state: 'visible', timeout: 30000 }).catch(() => undefined);
    {
      const width = await overflow();
      const blankPages = await mpage.locator(`${root(blank)} [aria-label="Blank page scan result"]`).getAttribute('data-blank-pages').catch(() => null);
      record('390px mobile: blank detector shows pages 2 and 5 as likely blank without sideways scroll',
        width.scrollWidth <= width.innerWidth + 1 && blankPages === '[2,5]',
        `scrollWidth=${width.scrollWidth} innerWidth=${width.innerWidth} blank=${blankPages}`);
    }
    await mpage.screenshot({ path: `${WORK_DIR}/mobile-blank.png`, fullPage: true });

    record('no console errors during the 390px mobile runs', mobileErrors.length === 0, mobileErrors.slice(0, 3).join(' | ') || 'none');
    await mobile.close();

    /* ------------------------ original fixtures are unchanged ------------------------ */
    const hashesAfter = { rich: hash(fx.rich), changed: hash(fx.changed), scan: hash(fx.scan), raw: hash(fx.raw) };
    record('original PDF files are byte-identical after all edits, comparisons and scans (SHA-256 unchanged)',
      same(hashesBefore, hashesAfter), `rich=${hashesAfter.rich.slice(0, 12)}… scan=${hashesAfter.scan.slice(0, 12)}…`);
  } finally {
    await browser.close();
  }

  console.log(`\n${results.filter((item) => item.ok).length}/${results.length} metadata-editor / comparison / blank-detector checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
