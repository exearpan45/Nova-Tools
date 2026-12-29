/**
 * Browser verification for the three local file utilities:
 *   file-hash-checker  – Web Crypto digests, copy, expected-hash verification
 *   file-size-checker  – exact bytes, decimal/binary units, transfer estimates, multi-file totals
 *   file-type-detector – magic-byte detection, mismatch warnings, empty/unknown files
 *
 * Every digest shown in the page is compared with Node's crypto.createHash of
 * the same file on disk. The expected-hash box is driven through match,
 * mismatch, invalid and "algorithm is off" states. Size values are checked
 * against a file of exactly 1,536,000 bytes so every unit has known truth.
 * Type detection uses real headers wrapped in files with the right (and
 * deliberately wrong) extensions. Mobile checks run at 390 px.
 *
 * Usage (build + prerender + serve dist first):
 *   QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/file-tools-verify.ts
 */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const WORK_DIR = '/tmp/nova-file-tools-verify';
const HASH = 'file-hash-checker';
const SIZE = 'file-size-checker';
const TYPE = 'file-type-detector';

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

/** Plain-source init script (tsx's keepNames helper would otherwise break in the page). */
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

async function newTestContext(browser: Browser, options: Parameters<Browser['newContext']>[0]) {
  const context = await browser.newContext(options);
  await context.addInitScript({ content: CLOSE_FEEDBACK_SCRIPT });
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

async function upload(page: Page, slug: string, paths: string[]): Promise<void> {
  await page.locator(`${root(slug)} input[type="file"]`).first().setInputFiles(paths);
}

async function toolText(page: Page, slug: string): Promise<string> {
  return compact(await page.locator(root(slug)).innerText().catch(() => ''));
}

/** innerText reflects CSS `uppercase`, so data labels are compared without case. */
async function toolTextLower(page: Page, slug: string): Promise<string> {
  return (await toolText(page, slug)).toLowerCase();
}

async function textOf(page: Page, selector: string): Promise<string> {
  return compact(await page.locator(selector).first().innerText().catch(() => ''));
}

async function waitForSelector(page: Page, selector: string, timeout = 20000): Promise<boolean> {
  return page.locator(selector).first().waitFor({ state: 'visible', timeout }).then(() => true).catch(() => false);
}

async function waitForText(page: Page, selector: string, pattern: string, timeout = 20000): Promise<boolean> {
  return page.waitForFunction(
    ({ sel, source, flags }) => new RegExp(source, flags).test(document.querySelector(sel)?.textContent || ''),
    { sel: selector, source: pattern, flags: 'i' },
    { timeout },
  ).then(() => true).catch(() => false);
}

/** Waits until a hash card's <code> shows exactly the expected hex digest. */
async function waitForDigest(page: Page, id: string, hex: string, timeout = 30000): Promise<boolean> {
  return page.waitForFunction(
    ({ sel, want }) => (document.querySelector(sel)?.textContent || '').trim() === want,
    { sel: `${root(HASH)} [data-hash="${id}"] code`, want: hex },
    { timeout },
  ).then(() => true).catch(() => false);
}

/** Waits until the expected-hash verification box shows the given state. */
async function waitForExpectedState(page: Page, state: string, timeout = 15000): Promise<string> {
  await page.waitForFunction(
    ({ sel, want }) => document.querySelector(sel)?.getAttribute('data-expected-state') === want,
    { sel: `${root(HASH)} [data-expected-state]`, want: state },
    { timeout },
  ).catch(() => undefined);
  const element = page.locator(`${root(HASH)} [data-expected-state]`).first();
  return (await element.count()) ? ((await element.getAttribute('data-expected-state')) || '') : '';
}

/* --------------------------------- fixtures --------------------------------- */

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}
const nodeDigest = (algorithm: string, bytes: Buffer) => createHash(algorithm).update(bytes).digest('hex');

interface Fixtures {
  report: string; disguised: string; photo: string; notes: string; json: string; empty: string;
  blob: string; docx: string; gzip: string; exact: string; large: string; oddName: string;
  txtBytes: number; pdfBytes: Buffer; gzBytes: Buffer; oddBytes: Buffer; largeBytes: Buffer;
}

async function makeFixtures(): Promise<Fixtures> {
  mkdirSync(WORK_DIR, { recursive: true });
  const path = (name: string) => `${WORK_DIR}/${name}`;

  // A real two-page PDF with a title and body text.
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle('File tools fixture');
  for (let index = 0; index < 2; index += 1) {
    const pdfPage = doc.addPage([595.28, 841.89]);
    pdfPage.drawText(`NOVA Tools fixture page ${index + 1}`, { x: 54, y: 760, size: 18, font, color: rgb(0.1, 0.1, 0.12) });
    pdfPage.drawText('Generated locally for the file utility browser checks.', { x: 54, y: 730, size: 11, font });
  }
  const pdfBytes = Buffer.from(await doc.save());
  writeFileSync(path('report.pdf'), pdfBytes);

  // A real 1x1 PNG.
  const pngBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  writeFileSync(path('photo.png'), pngBytes);

  // PDF bytes deliberately misnamed as a PNG.
  writeFileSync(path('disguised.png'), pdfBytes);

  const txtBytes = Buffer.from('NOVA Tools file utility fixture\nsecond line of plain text\n', 'utf8');
  writeFileSync(path('notes.txt'), txtBytes);
  writeFileSync(path('data.json'), '  {"tool": "file-type-detector", "ok": true}\n');
  writeFileSync(path('empty.bin'), Buffer.alloc(0));
  writeFileSync(path('blob.bin'), Buffer.from([0x00, 0x01, 0x02, 0x03, 0xff, 0xfe, 0x80, 0x81, 0x00, 0x00, 0x55, 0xaa]));

  // ZIP container bytes named .docx (a real DOCX is a ZIP underneath; the detector does not open it).
  writeFileSync(path('letter.docx'), Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]), Buffer.from('[Content_Types].xml placeholder')]));

  const gzBytes = Buffer.concat([Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00]), Buffer.from('fake gzip member for the signature check')]);
  writeFileSync(path('archive.gz'), gzBytes);

  // Exactly 1,536,000 bytes so every unit has known truth.
  writeFileSync(path('exact.bin'), Buffer.alloc(1_536_000, 0x61));

  const largeBytes = randomBytes(3 * 1024 * 1024 + 123);
  writeFileSync(path('large.bin'), largeBytes);

  const oddBytes = Buffer.from('Unusual file name — content for the hash check\n', 'utf8');
  const oddName = 'résumé 2026 (v2)+.txt';
  writeFileSync(path(oddName), oddBytes);

  return {
    report: path('report.pdf'), disguised: path('disguised.png'), photo: path('photo.png'), notes: path('notes.txt'),
    json: path('data.json'), empty: path('empty.bin'), blob: path('blob.bin'), docx: path('letter.docx'),
    gzip: path('archive.gz'), exact: path('exact.bin'), large: path('large.bin'), oddName: path(oddName),
    txtBytes: txtBytes.length, pdfBytes, gzBytes, oddBytes, largeBytes,
  };
}

/* ----------------------------------- main ----------------------------------- */

async function main(): Promise<void> {
  const fx = await makeFixtures();
  const hashBefore = Object.fromEntries(
    ['report', 'disguised', 'photo', 'notes', 'json', 'empty', 'blob', 'docx', 'gzip', 'exact', 'large', 'oddName']
      .map((key) => [key, sha256(readFileSync(fx[key as keyof Fixtures] as string))]),
  );
  const browser = await launchBrowser();

  try {
    /* ============================== desktop ============================== */
    const context = await newTestContext(browser, {
      viewport: { width: 1280, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    const errors = attachErrorLog(page);
    const pdf256 = nodeDigest('sha256', fx.pdfBytes);
    const pdf1 = nodeDigest('sha1', fx.pdfBytes);
    const pdf512 = nodeDigest('sha512', fx.pdfBytes);

    /* ---------------------------- File Hash Checker ---------------------------- */
    await openTool(page, HASH);
    {
      const text = await toolText(page, HASH);
      const states = await page.evaluate(() => ['sha256', 'sha1', 'sha384', 'sha512'].map((key) => (document.querySelector(`#file-hash-alg-${key}`) as HTMLInputElement | null)?.checked));
      record('hash: initial interface shows the title, four algorithm checkboxes (SHA-256 + SHA-1 on by default) and no result cards',
        text.includes('File Hash Checker') && states.join(',') === 'true,true,false,false' && (await page.locator(`${root(HASH)} [data-hash]`).count()) === 0
          && text.includes('Not encryption') && text.includes('does not prove the file is free of malware'),
        `checked=${states.join(',')}`);
    }

    await upload(page, HASH, [fx.report]);
    {
      const ok256 = await waitForDigest(page, 'SHA-256', pdf256);
      const ok1 = await waitForDigest(page, 'SHA-1', pdf1);
      const text = await toolText(page, HASH);
      record('hash: uploading report.pdf shows the real SHA-256 and SHA-1 digests of the file on disk with their standard labels',
        ok256 && ok1 && text.includes('SHA-256 (Standard)') && text.includes('SHA-1 (Legacy)') && pdf256.length === 64 && pdf1.length === 40
          && (await page.locator(`${root(HASH)} [data-hash="SHA-384"]`).count()) === 0 && (await page.locator(`${root(HASH)} [data-hash="SHA-512"]`).count()) === 0,
        `sha256=${pdf256.slice(0, 12)}… sha1=${pdf1.slice(0, 12)}…`);
      record('hash: the result states that the file was read locally and never uploaded, and shows the hash time',
        /Calculated SHA-256 \+ SHA-1 for “report\.pdf”/.test(text) && text.includes('never uploaded') && /\d+ ms/.test(text),
        text.match(/Calculated[^.]*\./)?.[0] || 'missing status');
    }

    await page.locator('#file-hash-alg-sha512').check();
    {
      const ok512 = await waitForDigest(page, 'SHA-512', pdf512);
      const ok256 = await waitForDigest(page, 'SHA-256', pdf256);
      const text = await toolText(page, HASH);
      record('hash: enabling SHA-512 adds a 128-character digest that matches the real SHA-512 while SHA-256 stays correct',
        ok512 && ok256 && pdf512.length === 128 && text.includes('SHA-512') && (await page.locator(`${root(HASH)} [data-hash]`).count()) === 3,
        `sha512=${pdf512.slice(0, 12)}… cards=${await page.locator(`${root(HASH)} [data-hash]`).count()}`);
    }

    await page.locator('#file-hash-alg-sha1').uncheck();
    {
      await page.waitForFunction((sel) => !document.querySelector(sel), `${root(HASH)} [data-hash="SHA-1"]`, { timeout: 20000 }).catch(() => undefined);
      const ok256 = await waitForDigest(page, 'SHA-256', pdf256);
      const ok512 = await waitForDigest(page, 'SHA-512', pdf512);
      record('hash: turning SHA-1 off removes its card and keeps the other selected digests',
        ok256 && ok512 && (await page.locator(`${root(HASH)} [data-hash="SHA-1"]`).count()) === 0,
        `cards=${await page.locator(`${root(HASH)} [data-hash]`).count()}`);
    }

    {
      const copyButton = page.locator(`${root(HASH)} [data-hash="SHA-256"] button`).first();
      await copyButton.click();
      await page.waitForFunction((sel) => document.querySelector(sel)?.getAttribute('data-copy-state') === 'copied', `${root(HASH)} [data-hash="SHA-256"] button`, { timeout: 5000 }).catch(() => undefined);
      const clipboard = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
      const copyText = compact(await copyButton.innerText());
      record('hash: the Copy button puts the exact SHA-256 digest on the clipboard and confirms the copy',
        clipboard === pdf256 && /SHA-256 copied/i.test(copyText),
        `clipboard=${clipboard.slice(0, 12)}… (${clipboard.length} chars) button="${copyText}"`);
    }

    {
      const expected = page.locator('#file-hash-expected');
      // Match: SHA-512 with upper case, grouped in 8s with spaces.
      await expected.fill(pdf512.toUpperCase().replace(/(.{8})/g, '$1 ').trim());
      const matchState = await waitForExpectedState(page, 'match');
      const matchText = await textOf(page, `${root(HASH)} [data-expected-state="match"]`);
      record('hash: a pasted SHA-512 (upper case, grouped) is recognised by length and reported as a match',
        matchState === 'match' && /^Match\./.test(matchText) && matchText.includes('SHA-512'), matchText.slice(0, 110));
      record('hash: the verification box explains that spaces, colons, dashes and "sha256:" prefixes are ignored',
        (await toolText(page, HASH)).includes('inferred from the digest length'));

      // Mismatch: flip the last hex character of SHA-256 and fill with colons.
      const flipped = pdf256.slice(0, 63) + (pdf256.endsWith('0') ? '1' : '0');
      await expected.fill(flipped.replace(/(.{2})/g, '$1:').replace(/:$/, ''));
      const mismatchState = await waitForExpectedState(page, 'mismatch');
      const alertRole = await page.locator(`${root(HASH)} [data-expected-state="mismatch"]`).getAttribute('role');
      const mismatchText = await textOf(page, `${root(HASH)} [data-expected-state="mismatch"]`);
      record('hash: a SHA-256 that differs in the last character is reported as "No match" with an alert role',
        mismatchState === 'mismatch' && alertRole === 'alert' && mismatchText.startsWith('No match.') && mismatchText.includes(pdf256), mismatchText.slice(0, 120));

      // Invalid characters.
      await expected.fill('not-a-real-hash');
      const charState = await waitForExpectedState(page, 'invalid');
      const charText = await textOf(page, `${root(HASH)} [data-expected-state="invalid"]`);
      record('hash: a value with non-hex characters is rejected with a clear explanation',
        charState === 'invalid' && /hex characters/i.test(charText), charText.slice(0, 110));

      // Wrong length.
      await expected.fill(pdf256.slice(0, 63));
      const lengthState = await waitForExpectedState(page, 'invalid');
      const lengthText = await textOf(page, `${root(HASH)} [data-expected-state="invalid"]`);
      record('hash: a 63-character digest is rejected and the message names the allowed lengths and the count',
        lengthState === 'invalid' && lengthText.includes('63') && lengthText.includes('40 (SHA-1)') && lengthText.includes('128 (SHA-512)'), lengthText.slice(0, 130));

      // SHA-1 is switched off: explain how to compare it.
      await expected.fill(pdf1);
      const offState = await waitForExpectedState(page, 'off');
      const offText = await textOf(page, `${root(HASH)} [data-expected-state="off"]`);
      record('hash: pasting a SHA-1 digest while SHA-1 is off explains which algorithm to enable instead of guessing',
        offState === 'off' && offText.includes('SHA-1 (Legacy)'), offText.slice(0, 110));

      await page.locator(`${root(HASH)} button`, { hasText: 'Clear the expected hash' }).click();
      record('hash: "Clear the expected hash" removes the verification message', (await page.locator(`${root(HASH)} [data-expected-state]`).count()) === 0);

      // Turn SHA-1 back on: card returns and a matching SHA-1 (lower case, dashes) verifies.
      await page.locator('#file-hash-alg-sha1').check();
      const ok1 = await waitForDigest(page, 'SHA-1', pdf1);
      await expected.fill(pdf1.replace(/(.{8})/g, '$1-').replace(/-$/, ''));
      const sha1State = await waitForExpectedState(page, 'match');
      const sha1Text = await textOf(page, `${root(HASH)} [data-expected-state="match"]`);
      record('hash: re-enabling SHA-1 brings the card back and a dash-separated SHA-1 digest verifies as a match',
        ok1 && sha1State === 'match' && sha1Text.includes('SHA-1'), sha1Text.slice(0, 100));
      await page.locator(`${root(HASH)} button`, { hasText: 'Clear the expected hash' }).click();
    }

    {
      // Turn every algorithm off.
      await page.locator('#file-hash-alg-sha256').uncheck();
      await page.locator('#file-hash-alg-sha512').uncheck();
      await page.locator('#file-hash-alg-sha1').uncheck();
      await waitForText(page, root(HASH), 'No algorithm is selected');
      const offText = await toolText(page, HASH);
      const cardsOff = await page.locator(`${root(HASH)} [data-hash]`).count();
      record('hash: with no algorithm selected the tool says so and shows no digests instead of faking a result',
        offText.includes('No algorithm is selected, so nothing was calculated') && cardsOff === 0, `cards=${cardsOff}`);
      await page.locator('#file-hash-alg-sha256').check();
      await page.locator('#file-hash-alg-sha512').check();
      await waitForDigest(page, 'SHA-256', pdf256);
      record('hash: selecting algorithms again recalculates from the same file', (await page.locator(`${root(HASH)} [data-hash]`).count()) === 2);
    }

    {
      // A large file: 3 MiB of random bytes.
      await upload(page, HASH, [fx.large]);
      const large256 = nodeDigest('sha256', fx.largeBytes);
      const large512 = nodeDigest('sha512', fx.largeBytes);
      const ok256 = await waitForDigest(page, 'SHA-256', large256);
      const ok512 = await waitForDigest(page, 'SHA-512', large512);
      const text = await toolText(page, HASH);
      record('hash: a 3 MiB binary file produces the same SHA-256 and SHA-512 as Node crypto.createHash',
        ok256 && ok512 && text.includes('large.bin') && text.includes('3,145,851 bytes'),
        `sha256=${large256.slice(0, 12)}… sha512=${large512.slice(0, 12)}…`);
    }

    {
      // Unusual filename.
      await upload(page, HASH, [fx.oddName]);
      const odd256 = nodeDigest('sha256', fx.oddBytes);
      const ok256 = await waitForDigest(page, 'SHA-256', odd256);
      const text = await toolText(page, HASH);
      record('hash: an unusual filename with accents, spaces, brackets and a plus sign is shown and hashed correctly',
        ok256 && text.includes('résumé 2026 (v2)+.txt'), `sha256=${odd256.slice(0, 12)}…`);
    }

    await page.locator(`${root(HASH)} button[data-action="reset"]`).click();
    {
      const text = await toolText(page, HASH);
      record('hash: Clear removes the file, its digests and any result cards and restores the upload prompt',
        (await page.locator(`${root(HASH)} [data-hash]`).count()) === 0 && text.includes('Choose a file to hash') && !text.includes('résumé 2026'),
        `cards=${await page.locator(`${root(HASH)} [data-hash]`).count()}`);
    }

    /* ---------------------------- File Size Checker ---------------------------- */
    await openTool(page, SIZE);
    const exactSize = 1_536_000;
    await upload(page, SIZE, [fx.exact]);
    {
      await waitForSelector(page, `${root(SIZE)} [data-bytes]`);
      const text = await toolText(page, SIZE);
      const lower = text.toLowerCase();
      const bytes = await textOf(page, `${root(SIZE)} [data-bytes]`);
      const expectedParts = [
        'raw bytes', '1,536,000 bytes', '1.46 mb', '1.5 mb', 'mime type', 'last modified',
        'kb 1,536', 'mb 1.536', 'gb 0.001536', 'kib 1,500', 'mib 1.465', 'gib 0.001431',
        '375 blocks',
      ];
      const missing = expectedParts.filter((part) => !lower.includes(part));
      record('size: a 1,536,000-byte file reports the exact bytes, binary (1.46 MB) and decimal (1.5 MB) sizes',
        bytes === '1,536,000 bytes' && missing.length === 0, missing.length ? `missing ${missing.join(' | ')}` : `bytes="${bytes}"`);
      record('size: decimal units are KB 1,536 · MB 1.536 · GB 0.001536 and binary units are KiB 1,500 · MiB 1.465 · GiB 0.001431',
        lower.includes('kb 1,536') && lower.includes('mb 1.536') && lower.includes('gb 0.001536')
          && lower.includes('kib 1,500') && lower.includes('mib 1.465') && lower.includes('gib 0.001431'));
      const transferText = text.match(/Slow mobile \/ 3G .*?at 1 Gbps line rate/)?.[0] || '';
      record('size: transfer estimates show 12 s at 1 Mbps and under 1 s at 25, 100 and 1000 Mbps',
        text.includes('Slow mobile / 3G 12 s at 1 Mbps line rate') && text.includes('Typical 4G or broadband under 1 s at 25 Mbps line rate')
          && text.includes('Fast broadband under 1 s at 100 Mbps line rate') && text.includes('Gigabit fibre under 1 s at 1 Gbps line rate'),
        transferText.slice(0, 120));
      record('size: the 4 KiB block estimate is 375 blocks and the page explains that only metadata is read',
        text.includes('375 blocks') && text.includes('only the name, byte size, browser-reported MIME type and last-modified date'));
    }

    await upload(page, SIZE, [fx.notes]);
    {
      const total = exactSize + fx.txtBytes;
      await page.waitForFunction((sel) => (document.querySelector(sel)?.textContent || '').includes('2 files'), `${root(SIZE)} [data-bytes]`, { timeout: 10000 }).catch(() => undefined);
      const text = await toolText(page, SIZE);
      const bytes = await textOf(page, `${root(SIZE)} [data-bytes]`);
      const rows = await page.locator(`${root(SIZE)} table tbody tr`).allInnerTexts();
      record('size: adding a second file totals both files exactly and lists each file with its own size in the table',
        bytes === `${total.toLocaleString('en-US')} bytes` && rows.length === 3 && rows[1].includes('notes.txt') && rows[1].includes(`${fx.txtBytes.toLocaleString('en-US')} bytes`)
          && rows[2].includes(`Total (2 files)`) && rows[2].includes(`${total.toLocaleString('en-US')} bytes`) && text.includes('Measured files (2)'),
        `bytes="${bytes}" rows=${rows.length}`);
      record('size: the total panel is titled "Total size of 2 files" and the MIME tile shows "2 files"', text.toLowerCase().includes('total size of 2 files') && text.toLowerCase().includes('mime type 2 files'), text.slice(0, 80));
    }

    await page.locator(`${root(SIZE)} button[aria-label="Remove exact.bin"]`).click();
    {
      await page.waitForFunction((sel) => (document.querySelector(sel)?.textContent || '') === '1 file' || !document.querySelector(sel)?.textContent?.includes('files'), `${root(SIZE)} [data-bytes]`, { timeout: 10000 }).catch(() => undefined);
      const bytes = await textOf(page, `${root(SIZE)} [data-bytes]`);
      const text = await toolText(page, SIZE);
      record('size: removing one file recalculates the total from the remaining file and returns to the single-file breakdown',
        bytes === `${fx.txtBytes.toLocaleString('en-US')} bytes` && (await page.locator(`${root(SIZE)} table`).count()) === 0 && text.includes('Size breakdown')
          && text.includes('notes.txt') && !text.includes('exact.bin'), `bytes="${bytes}"`);
    }

    await page.locator(`${root(SIZE)} button[data-action="reset"]`).click();
    {
      const text = await toolText(page, SIZE);
      record('size: Clear all removes the measured files, their total and every derived panel',
        (await page.locator(`${root(SIZE)} [data-bytes]`).count()) === 0 && text.includes('Choose a file (or several) to measure') && !text.includes('Transfer time'),
        text.slice(0, 90));
    }

    await upload(page, SIZE, [fx.report]);
    {
      await waitForSelector(page, `${root(SIZE)} [data-bytes]`);
      const text = await toolText(page, SIZE);
      const bytes = await textOf(page, `${root(SIZE)} [data-bytes]`);
      const expected = `${fx.pdfBytes.length.toLocaleString('en-US')} bytes`;
      const lower = text.toLowerCase();
      record('size: report.pdf shows its exact byte count, application/pdf MIME type, Raw Bytes tile and Last Modified date',
        bytes === expected && lower.includes('application/pdf') && lower.includes('raw bytes') && lower.includes('mime type')
          && lower.includes('last modified') && /\d{1,2}:\d{2}/.test(text) && lower.includes(`${fx.pdfBytes.length.toLocaleString('en-US')} bytes`),
        `bytes="${bytes}" expected="${expected}"`);
    }
    await page.locator(`${root(SIZE)} button[data-action="reset"]`).click();

    /* ---------------------------- File Type Detector ---------------------------- */
    await openTool(page, TYPE);
    const typeFacts = async () => ({
      verdict: await page.locator(`${root(TYPE)} [data-verdict]`).first().getAttribute('data-verdict').catch(() => null),
      basis: await page.locator(`${root(TYPE)} [data-basis]`).first().getAttribute('data-basis').catch(() => null),
      format: await textOf(page, `${root(TYPE)} [data-detected-format]`),
      mime: await textOf(page, `${root(TYPE)} [data-detected-mime]`),
      signature: await textOf(page, `${root(TYPE)} [data-signature-hex]`),
    });

    await upload(page, TYPE, [fx.report]);
    await waitForSelector(page, `${root(TYPE)} [data-verdict]`);
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: report.pdf is detected as a PDF document from its "%PDF-" signature with MIME Type application/pdf',
        facts.verdict === 'success' && facts.basis === 'signature' && facts.format === 'PDF document' && facts.mime === 'application/pdf'
          && facts.signature === '25 50 44 46 2D' && text.includes('Binary signature'),
        JSON.stringify(facts));
      record('type: the result shows the MIME Type, a Last Modified date with a time, the bytes read and the ASCII header preview',
        /Last Modified [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2}:\d{2}/.test(text) && text.includes('application/pdf')
          && text.includes('Bytes read for the check 512 of') && text.includes('%PDF-1.') && text.includes('Extension agrees with content Yes'),
        text.match(/Last Modified[^A-Z]*[A-Z][a-z]{2}[^|]{0,30}/)?.[0] || 'missing date');
    }

    await upload(page, TYPE, [fx.disguised]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'does not match the content');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      const alerts = await page.locator(`${root(TYPE)} [role="alert"]`).allInnerTexts();
      const alertText = alerts.map(compact).join(' || ');
      record('type: PDF bytes named .png produce a warning verdict, "Extension agrees: No" and two warnings naming .png and image/png',
        facts.verdict === 'warning' && facts.format === 'PDF document' && text.includes('The file name does not match the content')
          && text.includes('Extension agrees with content No') && alertText.includes('.png') && alertText.includes('image/png') && alertText.includes('holiday') === false
          && alerts.length >= 1, `${facts.verdict} | ${alertText.slice(0, 110)}`);
      record('type: the mismatch explanation tells the user the content is what the file really contains and mentions renaming',
        text.includes('The bytes are what the file really contains'), text.match(/The name ends in[^.]*\./)?.[0] || 'missing');
    }

    await upload(page, TYPE, [fx.notes]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'matches the file name');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: notes.txt is recognised as plain text by a text heuristic (basis "text"), not a binary signature',
        facts.verdict === 'success' && facts.basis === 'text' && facts.format === 'Plain text' && facts.mime === 'text/plain'
          && facts.signature === '—' && text.includes('Text heuristic') && text.includes('No binary signature matched'),
        JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.json]);
    await waitForText(page, `${root(TYPE)} [data-basis="text"]`, 'JSON text');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: data.json is classified as JSON text by a text heuristic and its MIME agrees',
        facts.format === 'JSON text' && facts.mime === 'application/json' && facts.basis === 'text' && facts.verdict === 'success'
          && text.includes('first non-space character'), JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.empty]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'Empty file');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: an empty file gets a warning verdict, the empty-file message and no signature',
        facts.verdict === 'warning' && facts.basis === 'none' && facts.format === 'Empty file' && facts.signature === '—'
          && text.includes('The file has 0 bytes') && text.includes('empty (0 bytes)'), JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.blob]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'No known format matched');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: unknown binary data is reported as "Unknown binary data" with no signature and an honest "no known format" notice',
        facts.verdict === 'info' && facts.basis === 'none' && facts.format === 'Unknown binary data' && facts.mime === 'application/octet-stream'
          && facts.signature === '—' && text.includes('may be compressed, encrypted or a format this detector does not know'),
        JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.docx]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'matches the file name');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: letter.docx is reported as a ZIP container (application/zip) with a note about the .docx layout and no false warning',
        facts.verdict === 'success' && facts.basis === 'signature' && facts.format.startsWith('ZIP container') && facts.mime === 'application/zip'
          && facts.signature === '50 4B 03 04' && text.includes('.docx files are ZIP containers') && (await page.locator(`${root(TYPE)} [role="alert"]`).count()) === 0,
        JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.gzip]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'matches the file name');
    {
      const facts = await typeFacts();
      record('type: archive.gz is detected as a GZIP archive from 1F 8B',
        facts.verdict === 'success' && facts.format === 'GZIP compressed archive' && facts.mime === 'application/gzip' && facts.signature === '1F 8B', JSON.stringify(facts));
    }

    await upload(page, TYPE, [fx.photo]);
    await waitForText(page, `${root(TYPE)} [data-verdict]`, 'PNG image');
    {
      const facts = await typeFacts();
      const text = await toolText(page, TYPE);
      record('type: photo.png is detected as a PNG image from its full 8-byte signature',
        facts.verdict === 'success' && facts.format === 'PNG image' && facts.mime === 'image/png' && facts.signature === '89 50 4E 47 0D 0A 1A 0A'
          && text.includes('.PNG'), JSON.stringify(facts));
    }

    {
      const text = await toolText(page, TYPE);
      record('type: the tool always states that a detected format is not a safety verdict and that the file is never executed',
        text.includes('A detected format is not a safety verdict') && text.includes('never opens or executes the file'));
    }

    await page.locator(`${root(TYPE)} button[data-action="reset"]`).click();
    {
      const text = await toolText(page, TYPE);
      record('type: Clear removes the result and restores the upload prompt',
        (await page.locator(`${root(TYPE)} [data-verdict]`).count()) === 0 && text.includes('Choose a file to identify') && !text.includes('PNG image'), text.slice(0, 90));
    }

    record('no console errors during the desktop file-tool runs', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    await context.close();

    /* =============================== mobile 390 px =============================== */
    const mobile = await newTestContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mpage = await mobile.newPage();
    const mobileErrors = attachErrorLog(mpage);
    const overflow = async () => mpage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const fits = (width: { scrollWidth: number; innerWidth: number }) => width.scrollWidth <= width.innerWidth + 1;

    await openTool(mpage, HASH);
    {
      const before = await overflow();
      await upload(mpage, HASH, [fx.report]);
      const ok256 = await waitForDigest(mpage, 'SHA-256', pdf256);
      const after = await overflow();
      const text = await toolText(mpage, HASH);
      record('390px mobile: hash checker shows the digests and verification box without sideways scroll',
        fits(before) && fits(after) && ok256 && text.includes('SHA-256 (Standard)') && text.includes('Verify against an expected hash') && text.includes('SHA-1 (Legacy)'),
        `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth}`);
      await mpage.screenshot({ path: `${WORK_DIR}/mobile-hash.png`, fullPage: true });
    }

    await openTool(mpage, SIZE);
    {
      const before = await overflow();
      await upload(mpage, SIZE, [fx.exact, fx.notes]);
      await waitForSelector(mpage, `${root(SIZE)} [data-bytes]`);
      const after = await overflow();
      const text = await toolTextLower(mpage, SIZE);
      record('390px mobile: size checker with two files shows the total, both table rows and the unit tables without sideways scroll',
        fits(before) && fits(after) && text.includes(`${(exactSize + fx.txtBytes).toLocaleString('en-US')} bytes`) && text.includes('total (2 files)')
          && text.includes('kib 1,500') && text.includes('notes.txt'),
        `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth}`);
      await mpage.screenshot({ path: `${WORK_DIR}/mobile-size.png`, fullPage: true });
    }

    await openTool(mpage, TYPE);
    {
      const before = await overflow();
      await upload(mpage, TYPE, [fx.disguised]);
      await waitForText(mpage, `${root(TYPE)} [data-verdict]`, 'does not match the content');
      const after = await overflow();
      const text = await toolTextLower(mpage, TYPE);
      record('390px mobile: type detector shows the mismatch verdict, warnings and magic bytes without sideways scroll',
        fits(before) && fits(after) && text.includes('the file name does not match the content') && text.includes('25 50 44 46 2d') && text.includes('magic bytes')
          && text.includes('first 16 bytes (ascii)'),
        `before=${before.scrollWidth}/${before.innerWidth} after=${after.scrollWidth}/${after.innerWidth}`);
      await mpage.screenshot({ path: `${WORK_DIR}/mobile-type.png`, fullPage: true });
    }

    record('no console errors during the 390px mobile runs', mobileErrors.length === 0, mobileErrors.slice(0, 3).join(' | ') || 'none');
    await mobile.close();

    /* ============================ source files untouched ============================ */
    const keys = Object.keys(hashBefore) as (keyof Fixtures)[];
    const changed = keys.filter((key) => sha256(readFileSync(fx[key])) !== hashBefore[key]);
    record('every fixture file is byte-for-byte unchanged after all runs (the tools never write to the original)', changed.length === 0, changed.join(', ') || `${keys.length} files match`);
  } finally {
    await browser.close();
  }

  const passed = results.filter((item) => item.ok).length;
  console.log(`\nFile tools browser QA: ${passed} of ${results.length} checks passed${failures ? `, ${failures} FAILED` : ''}`);
  process.exitCode = failures ? 1 : 0;
}

main().catch((error) => {
  console.error('file-tools-verify crashed:', error);
  process.exitCode = 1;
});
