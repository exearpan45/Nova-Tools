/**
 * Browser verification for the three release-critical flows:
 *   1. Ask NOVA PDF reading — real PDFs uploaded through the chat widget:
 *      page count, extracted answer, partial-extraction notice on a 55-page
 *      PDF, and distinct messages for scanned, damaged, encrypted, non-PDF
 *      and empty files. Also checks the panel fits a 390 px viewport.
 *   2. SmartDropZone — synthetic file drops on the home page: a PDF named
 *      ".txt" must be routed as a PDF by its header (and handed to the merger
 *      as a renamed .pdf copy), a PNG named ".pdf" must be routed as an image,
 *      a plain text file keeps its non-PDF routing, multiple PDFs put the
 *      merger first with the batch description, "Show all" reveals all 17
 *      suggestions, and the dialog fits at 390 px.
 *   3. PDF Bundle (/workflows?workflow=wf-pdf-bundle) — add/reorder/remove,
 *      custom output name, real merge through the worker, downloaded bytes
 *      reopened to prove page count and page order, progress + real cancel
 *      (with a test-only delayed worker so Cancel can be clicked), recovery
 *      after cancel, corrupt-PDF error, empty/single validation, and 390 px.
 *
 * Usage (build + prerender + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/integration-verify.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { ENCRYPTED_PDF_BASE64 } from '../fixtures/askNovaPdfFixtures';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-integration-verify';

let failures = 0;
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail = ''): void {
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
    try { localStorage.setItem('nova_consent_v1', 'essential'); } catch (error) { /* storage blocked */ }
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

const compact = (text: string) => text.replace(/\s+/g, ' ').trim();

async function waitForText(page: Page, selector: string, pattern: string, timeout = 20000): Promise<boolean> {
  return page.waitForFunction(
    ({ sel, source }) => new RegExp(source, 'i').test(document.querySelector(sel)?.textContent || ''),
    { sel: selector, source: pattern },
    { timeout },
  ).then(() => true).catch(() => false);
}

async function waitForCount(page: Page, selector: string, count: number, timeout = 8000): Promise<boolean> {
  return page.waitForFunction(
    ({ sel, n }) => document.querySelectorAll(sel).length === n,
    { sel: selector, n: count },
    { timeout },
  ).then(() => true).catch(() => false);
}

const bodyText = async (page: Page) => compact(await page.locator('body').innerText().catch(() => ''));

/* -------------------------------- PDF fixtures ------------------------------- */

async function markerPdf(markers: string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const marker of markers) {
    const page = doc.addPage([320, 220]);
    page.drawText(`${marker} is the required token on this verification page.`, { x: 18, y: 160, size: 10, font, color: rgb(0.1, 0.1, 0.1) });
  }
  return Buffer.from(await doc.save());
}

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const F = {
  alpha: join(WORK_DIR, 'alpha.pdf'),
  beta: join(WORK_DIR, 'beta.pdf'),
  gamma: join(WORK_DIR, 'gamma.pdf'),
  long: join(WORK_DIR, 'long.pdf'),
  scanned: join(WORK_DIR, 'scanned.pdf'),
  broken: join(WORK_DIR, 'broken.pdf'),
  encrypted: join(WORK_DIR, 'encrypted.pdf'),
  notesPdf: join(WORK_DIR, 'notes.pdf'),
  empty: join(WORK_DIR, 'empty.pdf'),
  reportTxt: join(WORK_DIR, 'report.txt'),
  photoPdf: join(WORK_DIR, 'photo.pdf'),
  notesTxt: join(WORK_DIR, 'notes.txt'),
};

async function prepareFixtures(): Promise<void> {
  mkdirSync(WORK_DIR, { recursive: true });
  writeFileSync(F.alpha, await markerPdf(['ALPHAONE', 'ALPHATWO']));
  writeFileSync(F.beta, await markerPdf(['BETATOKEN']));
  writeFileSync(F.gamma, await markerPdf(['GAMMATOKEN']));
  writeFileSync(F.long, await markerPdf(Array.from({ length: 55 }, (_, index) => `LONGPAGE${index + 1}`)));

  const scanDoc = await PDFDocument.create();
  const scanPage = scanDoc.addPage([300, 200]);
  scanPage.drawRectangle({ x: 20, y: 20, width: 260, height: 160, color: rgb(0.85, 0.85, 0.85) });
  writeFileSync(F.scanned, Buffer.from(await scanDoc.save()));

  writeFileSync(F.broken, Buffer.from('%PDF-1.4\ngarbage not a real pdf body', 'latin1'));
  writeFileSync(F.encrypted, Buffer.from(ENCRYPTED_PDF_BASE64, 'base64'));
  writeFileSync(F.notesPdf, Buffer.from('This is plain text saved with a .pdf extension.\n' + 'lorem ipsum '.repeat(20), 'utf8'));
  writeFileSync(F.empty, Buffer.alloc(0));

  // A real PDF mis-named as .txt, and a real PNG mis-named as .pdf.
  writeFileSync(F.reportTxt, readFileSync(F.alpha));
  writeFileSync(F.photoPdf, Buffer.from(PNG_1X1, 'base64'));
  writeFileSync(F.notesTxt, Buffer.from('Release notes\nLine two of a plain text file.\n', 'utf8'));
}

/* ------------------------------ re-open merged PDF --------------------------- */

/** Re-open PDF bytes with pdf.js (Node) and return the text of every page in order. */
async function readPageTexts(bytes: Buffer): Promise<string[]> {
  const specifier = 'pdfjs-dist/legacy/build/pdf.mjs';
  const pdfjs = await import(/* @vite-ignore */ specifier) as {
    getDocument: (options: Record<string, unknown>) => { promise: Promise<any> };
  };
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const pdf = await pdfjs.getDocument({ data: copy, isEvalSupported: false, useWorkerFetch: false, disableFontFace: true, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let page = 1; page <= pdf.numPages; page += 1) {
    const content = await pdf.getPage(page);
    const text = await content.getTextContent();
    pages.push(text.items.map((item: unknown) => (item && typeof item === 'object' && 'str' in item ? String((item as { str: unknown }).str) : '')).join(' ').replace(/\s+/g, ' ').trim());
  }
  await pdf.destroy();
  return pages;
}

const markerOf = (texts: string[]) => texts.map((text) => (/(?:Marker\s+)?([A-Z]+[0-9A-Z]*)/.exec(text)?.[1] || text));

/* ---------------------------------- Ask NOVA --------------------------------- */

async function askNovaChecks(browser: Browser): Promise<void> {
  const context = await newTestContext(browser, { viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const errors = attachErrorLog(page);

  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.locator('button[aria-label="Open ASTRA"]:visible').first().waitFor({ state: 'visible', timeout: 20000 });
  await page.locator('button[aria-label="Open ASTRA"]:visible').first().click();
  await page.locator('#nova-astra-panel').waitFor({ state: 'visible', timeout: 10000 });

  const uploadInput = page.locator('#nova-astra-panel input[type="file"][accept*=".pdf"]').first();
  const composer = page.locator('#nova-astra-panel form textarea').first();
  const sendButton = page.locator('#nova-astra-panel form button[type="submit"]').first();

  async function ask(question: string): Promise<void> {
    await composer.fill(question);
    await page.waitForFunction(
      () => {
        const button = document.querySelector('#nova-astra-panel form button[type="submit"]') as HTMLButtonElement | null;
        return !!button && !button.disabled;
      },
      null,
      { timeout: 10000 },
    ).catch(() => undefined);
    await sendButton.click().catch(() => composer.press('Enter'));
  }

  async function waitIdle(): Promise<void> {
    await page.waitForFunction(
      () => {
        const button = document.querySelector('#nova-astra-panel form button[type="submit"]') as HTMLButtonElement | null;
        const input = document.querySelector('#nova-astra-panel input[type="file"][accept*=".pdf"]') as HTMLInputElement | null;
        return !!button && !!input && !input.disabled;
      },
      null,
      { timeout: 30000 },
    ).catch(() => undefined);
  }

  // 1. Real two-page PDF: upload message states pages + extracted characters.
  await uploadInput.setInputFiles(F.alpha);
  const loaded = await waitForText(page, '#nova-astra-panel', 'Loaded[\\s\\S]{0,40}alpha\\.pdf[\\s\\S]{0,80}PDF, 2 pages[\\s\\S]{0,80}extracted characters', 25000);
  record('Ask NOVA: uploading alpha.pdf reports PDF, 2 pages and extracted characters', loaded, compact(await page.locator('#nova-astra-panel').innerText()).slice(-260));

  // 2. A question is answered from the extracted text, with the page number.
  await waitIdle();
  await ask('What does the document say about ALPHAONE?');
  const answered = await waitForText(page, '#nova-astra-panel', 'Page 1[\\s\\S]{0,60}ALPHAONE', 20000);
  record('Ask NOVA: a question about ALPHAONE is answered from the PDF text with page 1 cited', answered, compact(await page.locator('#nova-astra-panel').innerText()).slice(-200));

  // 3. 55-page PDF: upload message discloses partial extraction (40 of 55 pages).
  await waitIdle();
  await uploadInput.setInputFiles(F.long);
  const partialLoaded = await waitForText(page, '#nova-astra-panel', 'Loaded[\\s\\S]{0,40}long\\.pdf[\\s\\S]{0,90}55 pages[\\s\\S]{0,30}40 indexed', 45000)
    && await waitForText(page, '#nova-astra-panel', 'Partial extraction[\\s\\S]{0,60}first 40 of 55 pages', 15000);
  record('Ask NOVA: a 55-page PDF reports 55 pages / 40 indexed and a partial-extraction message', partialLoaded,
    compact(await page.locator('#nova-astra-panel').innerText()).slice(-240));

  // 4. The answer to a question on the partial PDF carries the partial note.
  await waitIdle();
  await ask('Tell me about LONGPAGE3');
  const partialAnswer = await waitForText(page, '#nova-astra-panel', 'LONGPAGE3[\\s\\S]{0,600}This answer only covers the extracted text, not the whole document', 20000);
  record('Ask NOVA: the answer from a partially extracted PDF states it covers only the extracted text', partialAnswer,
    compact(await page.locator('#nova-astra-panel').innerText()).slice(-260));

  // 5. Distinct, accurate errors for unusable PDFs.
  await waitIdle();
  const errorCases: { file: string; pattern: string; label: string }[] = [
    { file: F.scanned, pattern: 'scanned or image-only[\\s\\S]{0,80}OCR is not available', label: 'scanned PDF explains no text layer and no OCR' },
    { file: F.broken, pattern: 'damaged, incomplete or has no pages', label: 'damaged PDF' },
    { file: F.encrypted, pattern: 'password-protected \\(encrypted\\)', label: 'password-protected PDF' },
    { file: F.notesPdf, pattern: 'does not start with a PDF header', label: 'text file named .pdf is rejected as not a PDF' },
    { file: F.empty, pattern: 'empty \\(0 bytes\\)', label: '0-byte PDF' },
  ];
  for (const item of errorCases) {
    await uploadInput.setInputFiles(item.file);
    const shown = await page.waitForFunction(
      ({ source }) => {
        const alert = document.querySelector('#nova-astra-panel [role="alert"]');
        return !!alert && new RegExp(source, 'i').test(alert.textContent || '');
      },
      { source: item.pattern },
      { timeout: 25000 },
    ).then(() => true).catch(() => false);
    const alertText = compact(await page.locator('#nova-astra-panel [role="alert"]').first().innerText().catch(() => ''));
    record(`Ask NOVA error — ${item.label}`, shown, alertText.slice(0, 130));
    await waitIdle();
  }

  const realErrors = errors.filter((line) => !/Download the React DevTools/.test(line));
  record('Ask NOVA: no unexpected console or page errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
  await context.close();

  // Mobile: the panel fits a 390 px screen.
  const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 } });
  const mpage = await mobile.newPage();
  await mpage.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await mpage.locator('button[aria-label="Open ASTRA"]:visible').first().waitFor({ state: 'visible', timeout: 20000 });
  await mpage.locator('button[aria-label="Open ASTRA"]:visible').first().click();
  await mpage.locator('#nova-astra-panel').waitFor({ state: 'visible', timeout: 10000 });
  const panelBox = await mpage.locator('#nova-astra-panel').boundingBox();
  const mobileOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record('Ask NOVA mobile 390px: the panel fits inside the viewport',
    !!panelBox && panelBox.x >= -1 && panelBox.x + panelBox.width <= 391, JSON.stringify(panelBox));
  record('Ask NOVA mobile 390px: no horizontal page overflow', mobileOverflow <= 1, `overflow=${mobileOverflow}px`);
  await mobile.close();
}

/* ------------------------------- SmartDropZone ------------------------------- */

type DropFile = { name: string; type: string; path: string };

async function dropFiles(page: Page, files: DropFile[]): Promise<void> {
  const payload = files.map((file) => ({ name: file.name, type: file.type, base64: readFileSync(file.path).toString('base64') }));
  await page.evaluate((items) => {
    const dt = new DataTransfer();
    for (const item of items) {
      const raw = atob(item.base64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      dt.items.add(new File([bytes], item.name, { type: item.type }));
    }
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, payload);
}

async function waitDialog(page: Page, timeout = 10000): Promise<boolean> {
  return page.locator('[data-smart-drop]').first().waitFor({ state: 'visible', timeout }).then(() => true).catch(() => false);
}

async function waitDetectionDone(page: Page, timeout = 10000): Promise<boolean> {
  return page.waitForFunction(
    () => {
      const dialog = document.querySelector('[data-smart-drop]');
      return !!dialog && dialog.getAttribute('data-detecting') === 'false';
    },
    null,
    { timeout },
  ).then(() => true).catch(() => false);
}

type DialogAttrs = { kind: string; isPdf: string; basis: string; mismatches: number; slugs: string[] };

async function dialogAttrs(page: Page): Promise<DialogAttrs> {
  return page.locator('[data-smart-drop]').first().evaluate((el) => ({
    kind: el.getAttribute('data-kind') || '',
    isPdf: el.getAttribute('data-is-pdf') || '',
    basis: el.getAttribute('data-basis') || '',
    mismatches: Number(el.getAttribute('data-mismatch-count') || '0'),
    slugs: (el.getAttribute('data-suggestion-slugs') || '').split(',').filter(Boolean),
  }));
}

async function openHome(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.locator('button[aria-label="Open ASTRA"]:visible').first().waitFor({ state: 'visible', timeout: 20000 });
}

async function dropRoutingChecks(browser: Browser): Promise<void> {
  const context = await newTestContext(browser, { viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const errors = attachErrorLog(page);

  /* A. PDF bytes named report.txt with a text/plain MIME type. */
  await openHome(page);
  await dropFiles(page, [{ name: 'report.txt', type: 'text/plain', path: F.reportTxt }]);
  const shownA = await waitDialog(page);
  const doneA = shownA && await waitDetectionDone(page);
  const attrsA = doneA ? await dialogAttrs(page) : null;
  const dialogTextA = compact(await page.locator('[data-smart-drop]').first().innerText().catch(() => ''));
  record('SmartDropZone: a PDF named report.txt is detected as PDF from its header (not name/MIME)',
    !!attrsA && attrsA.kind === 'pdf' && attrsA.isPdf === 'true' && attrsA.basis === 'header',
    attrsA ? `kind=${attrsA.kind} isPdf=${attrsA.isPdf} basis=${attrsA.basis}` : 'dialog did not finish detecting');
  record('SmartDropZone: the name/MIME mismatch is warned and the basis is explained',
    !!attrsA && attrsA.mismatches >= 1 && /does not match the content/i.test(dialogTextA) && /%PDF- header/i.test(dialogTextA),
    `mismatches=${attrsA?.mismatches} text=${dialogTextA.slice(0, 180)}`);
  record('SmartDropZone: the dialog labels its "Detected file" and "Suggested actions" sections',
    /Detected file/i.test(dialogTextA) && /Suggested actions/i.test(dialogTextA), dialogTextA.slice(0, 120));
  const slugsA = attrsA?.slugs || [];
  record('SmartDropZone: PDF suggestions start with pdf-merger and list all 17 tools without duplicates',
    slugsA.length === 17 && slugsA[0] === 'pdf-merger' && new Set(slugsA).size === 17
    && ['pdf-compressor', 'pdf-page-counter', 'pdf-page-comparison', 'file-type-detector', 'file-size-checker'].every((slug) => slugsA.includes(slug)),
    `count=${slugsA.length} first=${slugsA[0]} last=${slugsA[slugsA.length - 1]}`);
  const visibleA = await page.locator('[data-suggestion]').count();
  record('SmartDropZone: six suggestions are visible before expanding', visibleA === 6, `visible=${visibleA}`);
  await page.locator('[data-action="toggle-suggestions"]').first().click();
  const expandedA = await page.locator('[data-suggestion]').count();
  record('SmartDropZone: "Show all" reveals all 17 suggestions', expandedA === 17, `visible=${expandedA}`);

  // Open the merger from the dialog: the mis-named file arrives as report.pdf.
  await page.locator('[data-suggestion="pdf-merger"]').first().click();
  const mergerReady = await page.locator('[data-tool-slug="pdf-merger"]').first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true).catch(() => false);
  const handedPdf = mergerReady && await waitForText(page, '[data-tool-slug="pdf-merger"]', 'report\\.pdf', 15000);
  const pathA = new URL(page.url()).pathname;
  record('SmartDropZone: choosing PDF Merger opens /tools/pdf-merger with the PDF handed over as report.pdf',
    mergerReady && handedPdf && pathA === '/tools/pdf-merger', `path=${pathA} handed=${handedPdf}`);
  record('SmartDropZone: the dialog closes after choosing a tool', await page.locator('[data-smart-drop]').count() === 0, '');

  /* B. PNG bytes named photo.pdf with an application/pdf MIME type. */
  await openHome(page);
  await dropFiles(page, [{ name: 'photo.pdf', type: 'application/pdf', path: F.photoPdf }]);
  const shownB = await waitDialog(page);
  const doneB = shownB && await waitDetectionDone(page);
  const attrsB = doneB ? await dialogAttrs(page) : null;
  const dialogTextB = compact(await page.locator('[data-smart-drop]').first().innerText().catch(() => ''));
  record('SmartDropZone: PNG bytes named photo.pdf are routed as an image, not a PDF',
    !!attrsB && attrsB.kind === 'image' && attrsB.isPdf === 'false' && attrsB.basis === 'signature',
    attrsB ? `kind=${attrsB.kind} isPdf=${attrsB.isPdf} basis=${attrsB.basis}` : 'dialog did not finish detecting');
  record('SmartDropZone: the PNG-as-PDF mismatch is warned and image tools come first (no pdf-merger)',
    !!attrsB && attrsB.mismatches >= 1 && attrsB.slugs[0] === 'image-compressor' && attrsB.slugs.includes('image-resizer')
    && !attrsB.slugs.includes('pdf-merger') && /does not match the content/i.test(dialogTextB),
    `slugs=${(attrsB?.slugs || []).join(',')}`);
  await page.keyboard.press('Escape');
  const escapedB = await page.locator('[data-smart-drop]').first().waitFor({ state: 'hidden', timeout: 5000 }).then(() => true).catch(() => false);
  record('SmartDropZone: Escape closes the dialog', escapedB, '');

  /* C. Plain text file: non-PDF routing is unchanged and the X button closes. */
  await dropFiles(page, [{ name: 'notes.txt', type: 'text/plain', path: F.notesTxt }]);
  const shownC = await waitDialog(page);
  const doneC = shownC && await waitDetectionDone(page);
  const attrsC = doneC ? await dialogAttrs(page) : null;
  record('SmartDropZone: a plain .txt file keeps text routing (json-formatter first, no pdf-merger, no mismatch)',
    !!attrsC && attrsC.kind === 'text' && attrsC.isPdf === 'false' && attrsC.mismatches === 0
    && attrsC.slugs[0] === 'json-formatter' && attrsC.slugs.includes('file-type-detector') && !attrsC.slugs.includes('pdf-merger'),
    attrsC ? `kind=${attrsC.kind} basis=${attrsC.basis} mismatches=${attrsC.mismatches} first=${attrsC.slugs[0]}` : 'dialog did not finish detecting');
  await page.locator('[aria-label="Close file suggestions"]').first().click();
  const closedC = await page.locator('[data-smart-drop]').first().waitFor({ state: 'hidden', timeout: 5000 }).then(() => true).catch(() => false);
  record('SmartDropZone: the close button dismisses the dialog', closedC, '');

  /* D. Two PDFs dropped together: merger first, batch description, both handed over in order. */
  await dropFiles(page, [
    { name: 'alpha.pdf', type: 'application/pdf', path: F.alpha },
    { name: 'beta.pdf', type: 'application/pdf', path: F.beta },
  ]);
  const shownD = await waitDialog(page);
  const doneD = shownD && await waitDetectionDone(page);
  const attrsD = doneD ? await dialogAttrs(page) : null;
  const dialogTextD = compact(await page.locator('[data-smart-drop]').first().innerText().catch(() => ''));
  record('SmartDropZone: dropping two PDFs shows no mismatch and puts pdf-merger first with the batch description',
    !!attrsD && attrsD.kind === 'pdf' && attrsD.mismatches === 0 && attrsD.slugs[0] === 'pdf-merger'
    && /Combine the 2 dropped PDFs into one file, in the order you choose/i.test(dialogTextD),
    dialogTextD.slice(0, 200));
  await page.locator('[data-suggestion="pdf-merger"]').first().click();
  const mergerReadyD = await page.locator('[data-tool-slug="pdf-merger"]').first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true).catch(() => false);
  const bothLoaded = mergerReadyD && await waitForText(page, '[data-tool-slug="pdf-merger"]', 'alpha\\.pdf[\\s\\S]{0,120}beta\\.pdf', 15000);
  const mergerTextD = compact(await page.locator('[data-tool-slug="pdf-merger"]').first().innerText().catch(() => ''));
  record('SmartDropZone: both dropped PDFs are handed to the merger in drop order',
    mergerReadyD && bothLoaded && mergerTextD.indexOf('alpha.pdf') < mergerTextD.indexOf('beta.pdf'),
    `both=${bothLoaded} order=${mergerTextD.indexOf('alpha.pdf') < mergerTextD.indexOf('beta.pdf')}`);

  const realErrors = errors.filter((line) => !/Download the React DevTools/.test(line));
  record('SmartDropZone: no unexpected console or page errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
  await context.close();

  /* E. Mobile 390 px: dialog fits, six suggestions visible, Escape works. */
  const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 } });
  const mpage = await mobile.newPage();
  await openHome(mpage);
  await dropFiles(mpage, [{ name: 'alpha.pdf', type: 'application/pdf', path: F.alpha }]);
  const shownM = await waitDialog(mpage);
  const doneM = shownM && await waitDetectionDone(mpage);
  const boxM = await mpage.locator('[data-smart-drop]').first().boundingBox();
  const overflowM = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const visibleM = await mpage.locator('[data-suggestion]').count();
  record('SmartDropZone mobile 390px: the dialog fits inside the viewport with six suggestions',
    doneM && !!boxM && boxM.x >= -1 && boxM.x + boxM.width <= 391 && visibleM === 6,
    `box=${JSON.stringify(boxM)} visible=${visibleM}`);
  record('SmartDropZone mobile 390px: no horizontal page overflow', overflowM <= 1, `overflow=${overflowM}px`);
  await mpage.keyboard.press('Escape');
  const escapedM = await mpage.locator('[data-smart-drop]').first().waitFor({ state: 'hidden', timeout: 5000 }).then(() => true).catch(() => false);
  record('SmartDropZone mobile 390px: Escape closes the dialog', escapedM, '');
  await mobile.close();
}

/* --------------------------------- PDF Bundle -------------------------------- */

async function openBundle(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/workflows?workflow=wf-pdf-bundle`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-pdf-bundle]').first().waitFor({ state: 'visible', timeout: 20000 });
}

async function bundleOrder(page: Page): Promise<string[]> {
  return page.locator('[data-pdf-item]').evaluateAll((items) => items.map((item) => item.getAttribute('data-pdf-item') || ''));
}

async function bundleChecks(browser: Browser): Promise<void> {
  const context = await newTestContext(browser, { viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = attachErrorLog(page);
  await openBundle(page);

  const input = page.locator('[data-pdf-bundle] input[type="file"]').first();
  const runButton = page.getByRole('button', { name: 'Merge PDFs', exact: true }).first();

  // Add three PDFs.
  await input.setInputFiles([F.alpha, F.beta, F.gamma]);
  await waitForCount(page, '[data-pdf-item]', 3);
  record('PDF Bundle: three added PDFs appear in the merge list in selection order',
    JSON.stringify(await bundleOrder(page)) === JSON.stringify(['alpha.pdf', 'beta.pdf', 'gamma.pdf']), (await bundleOrder(page)).join(','));

  // Reorder: move gamma up.
  await page.locator('[aria-label="Move gamma.pdf up"]').first().click();
  record('PDF Bundle: moving gamma up yields alpha, gamma, beta',
    JSON.stringify(await bundleOrder(page)) === JSON.stringify(['alpha.pdf', 'gamma.pdf', 'beta.pdf']), (await bundleOrder(page)).join(','));

  // Remove beta.
  await page.locator('[aria-label="Remove beta.pdf"]').first().click();
  record('PDF Bundle: removing beta leaves alpha, gamma',
    JSON.stringify(await bundleOrder(page)) === JSON.stringify(['alpha.pdf', 'gamma.pdf']), (await bundleOrder(page)).join(','));

  // Re-add beta, then move gamma to the top: gamma, alpha, beta.
  await input.setInputFiles([F.beta]);
  await waitForCount(page, '[data-pdf-item]', 3);
  await page.locator('[aria-label="Move gamma.pdf up"]').first().click();
  record('PDF Bundle: re-adding beta and moving gamma up yields gamma, alpha, beta',
    JSON.stringify(await bundleOrder(page)) === JSON.stringify(['gamma.pdf', 'alpha.pdf', 'beta.pdf']), (await bundleOrder(page)).join(','));

  // Custom output name.
  await page.locator('#pdf-output-name').fill('QA Release Bundle');
  const helperText = compact(await page.locator('[data-pdf-bundle]').first().innerText());
  record('PDF Bundle: the output-name preview shows the sanitised file name QA Release Bundle.pdf',
    helperText.includes('QA Release Bundle.pdf'), '');

  // Merge through the worker.
  await runButton.click();
  const detailShown = await waitForText(page, '[data-pipeline-detail]', '3 files merged[\\s\\S]{0,20}4 pages[\\s\\S]{0,20}verified 4/4', 30000);
  const detail = compact(await page.locator('[data-pipeline-detail]').first().innerText().catch(() => ''));
  record('PDF Bundle: merging reports 3 files, 4 pages and verified 4/4', detailShown, detail);

  const downloadLink = page.locator('a[download]').first();
  const linkShown = await downloadLink.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false);
  const linkText = compact(await downloadLink.innerText().catch(() => ''));
  const linkName = await downloadLink.getAttribute('download').catch(() => null);
  record('PDF Bundle: the download link uses the custom name QA Release Bundle.pdf',
    linkShown && linkName === 'QA Release Bundle.pdf' && /Download QA Release Bundle\.pdf/i.test(linkText), `name=${linkName} text=${linkText}`);

  // Download and reopen the bytes to prove page count and order.
  let downloadBytes: Buffer | null = null;
  let suggested = '';
  try {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      downloadLink.click(),
    ]);
    suggested = download.suggestedFilename();
    const path = await download.path();
    downloadBytes = path ? readFileSync(path) : null;
  } catch (error) {
    record('PDF Bundle: clicking Download saves the merged file', false, String(error).slice(0, 140));
  }
  if (downloadBytes) {
    record('PDF Bundle: the saved download is named QA Release Bundle.pdf with a %PDF- header',
      suggested === 'QA Release Bundle.pdf' && downloadBytes.subarray(0, 5).toString('latin1') === '%PDF-',
      `suggested=${suggested} bytes=${downloadBytes.byteLength}`);
    const reopened = await PDFDocument.load(downloadBytes, { updateMetadata: false });
    const pageCount = reopened.getPageCount();
    const texts = await readPageTexts(downloadBytes);
    const markers = markerOf(texts);
    record('PDF Bundle: reopened download has 4 pages in the order GAMMA, ALPHAONE, ALPHATWO, BETA',
      pageCount === 4 && markers.join(',') === 'GAMMATOKEN,ALPHAONE,ALPHATWO,BETATOKEN', `pages=${pageCount} markers=${markers.join(',')}`);
  } else {
    record('PDF Bundle: the saved download is named QA Release Bundle.pdf with a %PDF- header', false, 'no download captured');
    record('PDF Bundle: reopened download has 4 pages in the order GAMMA, ALPHAONE, ALPHATWO, BETA', false, 'no download captured');
  }

  record('PDF Bundle: the merge list keeps its order after downloading',
    JSON.stringify(await bundleOrder(page)) === JSON.stringify(['gamma.pdf', 'alpha.pdf', 'beta.pdf']), (await bundleOrder(page)).join(','));

  // Validation: empty list and a single file.
  await page.locator('[data-action="clear-pdfs"]').first().click();
  await waitForCount(page, '[data-pdf-item]', 0);
  await runButton.click();
  const emptyError = await waitForText(page, 'body', 'Add at least two PDF files to merge', 8000);
  record('PDF Bundle: running with no files explains that at least two PDFs are needed', emptyError, '');
  await input.setInputFiles([F.alpha]);
  await waitForCount(page, '[data-pdf-item]', 1);
  await runButton.click();
  const singleError = await waitForText(page, 'body', 'Add at least one more PDF', 8000);
  record('PDF Bundle: running with one file asks for one more PDF', singleError, '');

  // Corrupt PDF: damaged error naming the file, list kept, no output.
  await page.locator('[data-action="clear-pdfs"]').first().click();
  await waitForCount(page, '[data-pdf-item]', 0);
  await input.setInputFiles([F.alpha, F.broken]);
  await waitForCount(page, '[data-pdf-item]', 2);
  await runButton.click();
  const damagedShown = await waitForText(page, 'body', 'broken\\.pdf[\\s\\S]{0,40}damaged or incomplete', 25000);
  const damagedText = await bodyText(page);
  const damagedOrder = await bundleOrder(page);
  record('PDF Bundle: a corrupt PDF shows a damaged-PDF error naming broken.pdf and no output',
    damagedShown && damagedOrder.length === 2 && await page.locator('[data-pipeline-detail]').count() === 0,
    `shown=${damagedShown} list=${damagedOrder.join(',')} error=${(damagedText.match(/"[^"]*broken\.pdf"[^.]*\./) || [''])[0].slice(0, 110)}`);

  const realErrors = errors.filter((line) => !/Download the React DevTools/.test(line));
  record('PDF Bundle: no unexpected console or page errors on the desktop flow', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
  await context.close();

  // Cancel + recovery with a test-only delayed worker.
  const slow = await newTestContext(browser, { viewport: { width: 1280, height: 900 } }, [SLOW_WORKER_SCRIPT]);
  const spage = await slow.newPage();
  const slowErrors = attachErrorLog(spage);
  await openBundle(spage);
  const sinput = spage.locator('[data-pdf-bundle] input[type="file"]').first();
  const srun = spage.getByRole('button', { name: 'Merge PDFs', exact: true }).first();
  await sinput.setInputFiles([F.alpha, F.beta, F.gamma]);
  await waitForCount(spage, '[data-pdf-item]', 3);
  await srun.click();
  const progressShown = await spage.locator('[data-pdf-progress]').first().waitFor({ state: 'visible', timeout: 6000 }).then(() => true).catch(() => false);
  const progressText = compact(await spage.locator('[data-pdf-progress]').first().innerText().catch(() => ''));
  const progressNow = await spage.locator('[data-pdf-progress] [role="progressbar"]').first().getAttribute('aria-valuenow').catch(() => null);
  record('PDF Bundle: real progress panel appears while the worker job runs',
    progressShown && /Preparing 3 PDF documents/i.test(progressText) && progressNow !== null && /%/.test(progressText),
    `now=${progressNow} text=${progressText.slice(0, 110)}`);

  await spage.locator('[data-action="cancel-pdf-merge"]').first().click();
  const cancelShown = await waitForText(spage, 'body', 'Merge cancelled\\. No output file was created and your original PDFs are unchanged', 10000);
  await spage.waitForTimeout(1800); // longer than the delayed postMessage: a download would have fired by now
  const afterCancel = {
    detail: await spage.locator('[data-pipeline-detail]').count(),
    download: await spage.locator('a[download]').count(),
    progress: await spage.locator('[data-pdf-progress]').count(),
    order: await bundleOrder(spage),
    runEnabled: await srun.isEnabled().catch(() => false),
  };
  record('PDF Bundle: Cancel stops the merge, states no output was created and leaves the list intact',
    cancelShown && afterCancel.detail === 0 && afterCancel.download === 0 && afterCancel.progress === 0
    && afterCancel.order.length === 3 && afterCancel.runEnabled,
    JSON.stringify(afterCancel));

  // Recovery: run again after cancelling and get a verified result.
  await srun.click();
  const recovered = await waitForText(spage, '[data-pipeline-detail]', '3 files merged[\\s\\S]{0,20}4 pages[\\s\\S]{0,20}verified 4/4', 30000);
  const recoveredDetail = compact(await spage.locator('[data-pipeline-detail]').first().innerText().catch(() => ''));
  record('PDF Bundle: a second merge after cancelling completes with 3 files, 4 pages, verified 4/4', recovered, recoveredDetail);
  const slowRealErrors = slowErrors.filter((line) => !/Download the React DevTools/.test(line));
  record('PDF Bundle: no unexpected console or page errors in the cancel flow', slowRealErrors.length === 0, slowRealErrors.slice(0, 3).join(' | '));
  await slow.close();

  // Mobile 390 px: layout fits and a merge still works.
  const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 } });
  const mpage = await mobile.newPage();
  await openBundle(mpage);
  const minput = mpage.locator('[data-pdf-bundle] input[type="file"]').first();
  const mrun = mpage.getByRole('button', { name: 'Merge PDFs', exact: true }).first();
  await minput.setInputFiles([F.alpha, F.beta]);
  await waitForCount(mpage, '[data-pdf-item]', 2);
  await mpage.locator('#pdf-output-name').fill('mobile-bundle');
  const mbox = await mpage.locator('[data-pdf-bundle]').first().boundingBox();
  const moverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record('PDF Bundle mobile 390px: the bundle panel fits the viewport with no horizontal overflow',
    !!mbox && mbox.x >= -1 && mbox.x + mbox.width <= 391 && moverflow <= 1,
    `box=${JSON.stringify(mbox)} overflow=${moverflow}px`);
  await mrun.click();
  const mdetail = await waitForText(mpage, '[data-pipeline-detail]', '2 files merged[\\s\\S]{0,20}3 pages[\\s\\S]{0,20}verified 3/3', 30000);
  const mdetailText = compact(await mpage.locator('[data-pipeline-detail]').first().innerText().catch(() => ''));
  const mlink = await mpage.locator('a[download]').first().getAttribute('download').catch(() => null);
  record('PDF Bundle mobile 390px: merging two PDFs completes with a custom-named download',
    mdetail && mlink === 'mobile-bundle.pdf', `${mdetailText} link=${mlink}`);
  const moverflowAfter = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record('PDF Bundle mobile 390px: still no horizontal overflow after the result appears', moverflowAfter <= 1, `overflow=${moverflowAfter}px`);
  await mobile.close();
}

/* ------------------------------------ main ----------------------------------- */

console.log(`NOVA integration browser QA against ${BASE_URL}`);
await prepareFixtures();
const browser = await launchBrowser();
try {
  console.log('\n— Ask NOVA PDF reading —');
  await askNovaChecks(browser);
  console.log('\n— SmartDropZone —');
  await dropRoutingChecks(browser);
  console.log('\n— PDF Bundle workflow —');
  await bundleChecks(browser);
} catch (error) {
  record('suite crashed before finishing', false, error instanceof Error ? `${error.message}\n${(error.stack || '').split('\n').slice(1, 4).join('\n')}` : String(error));
} finally {
  await browser.close().catch(() => undefined);
}

const passed = results.filter((item) => item.ok).length;
const summary = `${passed} of ${results.length} checks passed, ${failures} failed`;
writeFileSync(join(WORK_DIR, 'report.json'), JSON.stringify({ baseUrl: BASE_URL, passed, total: results.length, failures, results }, null, 2));
console.log(`\n${summary}`);
process.exit(failures > 0 ? 1 : 0);
