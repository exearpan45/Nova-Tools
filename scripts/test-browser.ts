import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { PDFDocument, degrees } from 'pdf-lib';
import sharp from 'sharp';
import { chromium, type Browser, type Page } from 'playwright';
import { TOOLS_DATA } from '../src/data/toolsData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { GUIDES } from '../src/data/guidesData';

const baseUrl = 'http://127.0.0.1:4173';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

let browser: Browser | undefined;
const pageErrors: string[] = [];

async function waitForServer() {
  for (let attempt = 0; attempt < 45; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // Preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('Vite preview server did not become ready within 45 seconds.');
}

async function createPdf(rotations: number[]) {
  const document = await PDFDocument.create();
  for (const rotation of rotations) {
    const page = document.addPage([300, 400]);
    page.setRotation(degrees(rotation));
  }
  return Buffer.from(await document.save());
}

async function saveDownloadedPdf(page: Page, buttonName: string) {
  await page.getByRole('button', { name: buttonName }).click();
  const downloadLink = page.getByRole('link', { name: 'Download Result PDF' });
  try {
    await downloadLink.waitFor({ state: 'visible', timeout: 30000 });
  } catch {
    const details = await page.locator('[data-tool-slug]').innerText();
    throw new Error(`PDF operation did not produce a visible download link. Workspace output: ${details.slice(-1800)}. Browser errors: ${pageErrors.slice(-8).join(' | ')}`);
  }
  const downloadPromise = page.waitForEvent('download');
  await downloadLink.click();
  const download = await downloadPromise;
  const path = await download.path();
  assert.ok(path, 'Browser download should produce a file path.');
  return PDFDocument.load(await readFile(path));
}

async function run() {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()); });

  // Security response headers are configured at the Vercel edge.
  const vercelConfig = JSON.parse(await readFile('vercel.json', 'utf8'));
  const edgeHeaders = new Map<string, string>(
    vercelConfig.headers.find((entry: { source: string }) => entry.source === '/(.*)').headers.map(
      (header: { key: string; value: string }) => [header.key.toLowerCase(), header.value] as [string, string]
    )
  );
  assert.equal(edgeHeaders.get('x-content-type-options'), 'nosniff');
  assert.equal(edgeHeaders.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(edgeHeaders.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.match(edgeHeaders.get('strict-transport-security') || '', /max-age=63072000; includeSubDomains; preload/);
  assert.match(edgeHeaders.get('content-security-policy') || '', /default-src 'self'/);
  assert.match(edgeHeaders.get('content-security-policy') || '', /object-src 'none'/);
  assert.match(edgeHeaders.get('content-security-policy') || '', /frame-ancestors 'self'/);
  assert.match(edgeHeaders.get('permissions-policy') || '', /geolocation=\(\)/);

  // Route smoke test: every registered tool must render its own workspace directly.
  for (const tool of TOOLS_DATA) {
    const response = await page.goto(`${baseUrl}/tools/${tool.slug}`, { waitUntil: 'domcontentloaded' });
    assert.ok(response && response.ok(), `HTTP response failed for ${tool.slug}`);
    const workspace = page.locator(`[data-tool-slug="${tool.slug}"]`);
    try {
      await workspace.waitFor({ state: 'visible', timeout: 12000 });
    } catch (error) {
      const bodyText = (await page.locator('body').innerText()).slice(0, 2500);
      console.error(`ROUTE WORKSPACE FAILURE: ${tool.slug} (${tool.name})`);
      console.error(`URL: ${page.url()}`);
      console.error(`BODY: ${bodyText}`);
      console.error(`BROWSER ERRORS: ${pageErrors.join(' | ')}`);
      throw error;
    }
    assert.equal(await workspace.getAttribute('data-tool-slug'), tool.slug);
    assert.equal((await page.locator('h1').first().innerText()).trim(), tool.name, `Wrong page heading for ${tool.slug}`);
  }
  console.log(`Browser route smoke passed: ${TOOLS_DATA.length} registered tool routes.`);

  // Every curated suite should have a crawlable landing page with its own tools.
  for (const suitePage of SUITE_LANDING_PAGES) {
    const response = await page.goto(`${baseUrl}${suitePage.path}`, { waitUntil: 'domcontentloaded' });
    assert.ok(response && response.ok(), `Suite landing page failed: ${suitePage.path}`);
    const heading = page.locator('h1').first();
    await heading.waitFor({ state: 'visible', timeout: 8000 });
    assert.equal((await heading.innerText()).trim(), suitePage.name, `Incorrect suite heading for ${suitePage.path}`);
    assert.ok(await page.locator('a[href^="/tools/"]').count() > 0, `Suite page has no crawlable tool links: ${suitePage.path}`);
  }
  console.log(`Suite landing page smoke passed: ${SUITE_LANDING_PAGES.length} categories.`);

  // The guide library and every original article must render as a real route.
  const guidesIndexResponse = await page.goto(`${baseUrl}/guides`, { waitUntil: 'domcontentloaded' });
  assert.ok(guidesIndexResponse && guidesIndexResponse.ok(), 'Guides index failed to load.');
  await page.getByRole('heading', { name: 'Guides & tutorials', exact: true }).waitFor({ state: 'visible' });
  assert.ok(await page.locator('a[href^="/guides/"]').count() >= GUIDES.length, 'Guides index is missing article links.');
  for (const guide of GUIDES) {
    const response = await page.goto(`${baseUrl}/guides/${guide.slug}`, { waitUntil: 'domcontentloaded' });
    assert.ok(response && response.ok(), `Guide failed to load: ${guide.slug}`);
    const heading = page.locator('h1').first();
    await heading.waitFor({ state: 'visible', timeout: 8000 });
    assert.equal((await heading.innerText()).trim(), guide.title, `Incorrect guide title for ${guide.slug}`);
    assert.ok(await page.locator('section[aria-labelledby="related-tools-heading"] a').count() > 0,
      `Guide has no related tool links: ${guide.slug}`);
  }
  console.log(`Guide browser smoke passed: ${GUIDES.length} articles.`);

  // The visible brand mark and PWA assets must use the cache-busted current logo.
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  const brandLogo = page.locator('img[src^="/nova-brand.svg"]').first();
  await brandLogo.waitFor({ state: 'visible' });
  assert.match((await brandLogo.getAttribute('src')) || '', /v=nova-brand-20261204-v5/);
  const renderedLogo = await brandLogo.evaluate((image) => ({
    complete: (image as HTMLImageElement).complete,
    naturalWidth: (image as HTMLImageElement).naturalWidth,
    naturalHeight: (image as HTMLImageElement).naturalHeight,
  }));
  assert.ok(renderedLogo.complete && renderedLogo.naturalWidth === 512 && renderedLogo.naturalHeight === 512, 'Visible navbar logo must load the canonical 512px NOVA artwork.');

  const canonicalLogo = await page.request.get(`${baseUrl}/nova-brand.svg?v=nova-brand-20261204-v5`);
  const faviconSvg = await page.request.get(`${baseUrl}/favicon.svg?v=nova-brand-20261204-v5`);
  assert.ok(canonicalLogo.ok() && faviconSvg.ok(), 'Canonical logo and SVG favicon must both load.');
  assert.equal(await faviconSvg.text(), await canonicalLogo.text(), 'Favicon SVG must be generated from the exact same canonical logo file.');

  const brandAssets = [
    '/favicon-16x16.png?v=nova-brand-20261204-v5',
    '/favicon-32x32.png?v=nova-brand-20261204-v5',
    '/favicon-48x48.png?v=nova-brand-20261204-v5',
    '/favicon-96x96.png?v=nova-brand-20261204-v5',
    '/favicon.ico?v=nova-brand-20261204-v5',
    '/apple-touch-icon.png?v=nova-brand-20261204-v5',
    '/pwa-192x192.png?v=nova-brand-20261204-v5',
    '/pwa-512x512.png?v=nova-brand-20261204-v5',
    '/og-image.png?v=nova-brand-20261204-v5',
  ];
  for (const asset of brandAssets) {
    const response = await page.request.get(`${baseUrl}${asset}`);
    assert.ok(response.ok(), 'Brand asset should load: ' + asset);
  }
  const socialImageResponse = await page.request.get(`${baseUrl}/og-image.png?v=nova-brand-20261204-v5`);
  const socialImage = await sharp(await socialImageResponse.body()).metadata();
  assert.equal(socialImage.width, 1200, 'Open Graph image must be 1200px wide.');
  assert.equal(socialImage.height, 630, 'Open Graph image must be 630px tall.');

  const manifestResponse = await page.request.get(`${baseUrl}/manifest.json?v=nova-brand-20261204-v5`);
  assert.ok(manifestResponse.ok(), 'PWA manifest should be served.');
  const manifest = await manifestResponse.json();
  assert.ok(manifest.icons.some((icon: { src: string }) => icon.src.includes('/pwa-192x192.png?v=nova-brand-20261204-v5')) && manifest.icons.some((icon: { src: string }) => icon.src.includes('/pwa-512x512.png?v=nova-brand-20261204-v5')), 'PWA manifest must reference the versioned current-brand icons.');
  const serviceWorkerResponse = await page.request.get(`${baseUrl}/sw.js`);
  assert.match(await serviceWorkerResponse.text(), /nova-tools-v2\.9/, 'Service worker must invalidate the previous logo cache.');

  const heroDescription = page.getByText('From everyday calculations and file conversions to creative projects and developer tasks, find the right tool and get straight to work in one simple, free workspace.');
  await heroDescription.waitFor({ state: 'visible' });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileDescriptionSize = await heroDescription.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  assert.ok(mobileDescriptionSize >= 16, 'Homepage hero description should remain comfortably readable on mobile.');
  await page.setViewportSize({ width: 1365, height: 900 });

  // Redesigned homepage interactions: hero suggestions and the live catalogue must use registry data.
  const heroSearch = page.getByRole('textbox', { name: 'What would you like to do?' });
  await heroSearch.fill('image compressor');
  await page.getByRole('button', { name: /Image Compressor/ }).first().waitFor({ state: 'visible' });
  await heroSearch.fill('');

  const catalogue = page.getByRole('textbox', { name: 'Search all NOVA tools' });
  await catalogue.fill('word counter');
  await page.getByRole('heading', { name: /Word Counter/i }).first().waitFor({ state: 'visible' });
  assert.ok(await page.locator('#nova-tool-catalogue').getByRole('heading', { name: /Word Counter/i }).count() > 0,
    'Catalogue search should display the matching registered tool.');
  await catalogue.fill('');
  await page.getByRole('button', { name: /Load more tools/i }).click();
  assert.ok(await page.locator('#nova-tool-catalogue article').count() > 12,
    'Load more should reveal additional tool cards.');

  const faq = page.locator('details').filter({ has: page.getByText('What is NOVA Tools?', { exact: true }) }).last();
  await faq.locator('summary').click();
  assert.equal(await faq.evaluate((element) => (element as HTMLDetailsElement).open), true,
    'Homepage FAQ should expand when selected.');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 2),
    'Homepage should not overflow horizontally at 390px.');
  await page.setViewportSize({ width: 1365, height: 900 });

  // PRD compatibility route should resolve to the existing canonical image-to-PDF tool.
  await page.goto(`${baseUrl}/tools/image-to-pdf`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-tool-slug="jpg-to-pdf"]').waitFor({ state: 'visible' });

  // Password generator: selected character groups must all appear in the generated result.
  await page.goto(`${baseUrl}/tools/password-generator`, { waitUntil: 'domcontentloaded' });
  const passwordOutput = page.locator('[data-tool-slug="password-generator"] span.font-mono.text-lg.font-bold').first();
  await passwordOutput.waitFor({ state: 'visible' });
  const generatedPassword = (await passwordOutput.innerText()).trim();
  assert.equal(generatedPassword.length, 18, 'Default generated password should contain 18 characters.');
  assert.match(generatedPassword, /[A-Z]/, 'Generated password should include uppercase characters.');
  assert.match(generatedPassword, /[a-z]/, 'Generated password should include lowercase characters.');
  assert.match(generatedPassword, /[0-9]/, 'Generated password should include numbers.');
  assert.match(generatedPassword, /[^A-Za-z0-9]/, 'Generated password should include symbols.');

  // Text encryption round-trip using a fresh salt and IV.
  await page.goto(`${baseUrl}/tools/text-encrypt-decrypt`, { waitUntil: 'domcontentloaded' });
  const cryptoWorkspace = page.locator('[data-tool-slug="text-encrypt-decrypt"]');
  const plaintext = 'NOVA browser encryption regression';
  const cryptoText = cryptoWorkspace.locator('textarea').first();
  const cryptoPassword = cryptoWorkspace.locator('input[type="password"]');
  await cryptoText.fill(plaintext);
  await cryptoPassword.fill('qa-only-passphrase-2026');
  await cryptoWorkspace.getByRole('button', { name: 'Encrypt Text Locally' }).click();
  const encryptedOutput = cryptoWorkspace.locator('textarea[readonly]');
  await encryptedOutput.waitFor({ state: 'visible', timeout: 20000 });
  const ciphertext = await encryptedOutput.inputValue();
  assert.ok(ciphertext.length > 40 && ciphertext !== plaintext, 'Encryption should produce encoded ciphertext.');
  await cryptoWorkspace.getByRole('button', { name: 'Decrypt', exact: true }).click();
  await cryptoText.fill(ciphertext);
  await cryptoWorkspace.getByRole('button', { name: 'Decrypt Ciphertext' }).click();
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-tool-slug="text-encrypt-decrypt"]');
    const output = root?.querySelector('textarea[readonly]') as HTMLTextAreaElement | null;
    return output?.value === 'NOVA browser encryption regression';
  }, undefined, { timeout: 20000 });

  // File Hash Checker: SHA-256 of "abc" must match the standard known digest.
  await page.goto(`${baseUrl}/tools/file-hash-checker`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-tool-slug="file-hash-checker"] input[type="file"]').setInputFiles({
    name: 'abc.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('abc'),
  });
  await page.getByText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', { exact: true })
    .waitFor({ state: 'visible', timeout: 12000 });

  // PDF page rotation: only page 2 should rotate; pages 1 and 3 remain unchanged.
  await page.goto(`${baseUrl}/tools/pdf-page-rotator`, { waitUntil: 'domcontentloaded' });
  const threePagePdf = await createPdf([0, 0, 0]);
  assert.equal((await PDFDocument.load(threePagePdf)).getPageCount(), 3, 'PDF rotation fixture must contain three pages.');
  await page.locator('[data-tool-slug="pdf-page-rotator"] input[type="file"]').setInputFiles({
    name: 'three-page.pdf',
    mimeType: 'application/pdf',
    buffer: threePagePdf,
  });
  await page.locator('[aria-label="Pages to rotate"]').fill('2');
  const rotatedPdf = await saveDownloadedPdf(page, 'Run Operation');
  assert.deepEqual(rotatedPdf.getPages().map((pdfPage) => pdfPage.getRotation().angle), [0, 90, 0]);

  // PDF merger: reordering the selected files must change the output page order.
  await page.goto(`${baseUrl}/tools/pdf-merger`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-tool-slug="pdf-merger"] input[type="file"]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await createPdf([90]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await createPdf([180]) },
  ]);
  await page.getByRole('button', { name: 'Move second.pdf up' }).click();
  const mergedPdf = await saveDownloadedPdf(page, 'Run Operation');
  assert.deepEqual(mergedPdf.getPages().map((pdfPage) => pdfPage.getRotation().angle), [180, 90]);

  // Image-to-PDF: a valid PNG must produce a one-page PDF download.
  const onePixelPng = await sharp({
    create: { width: 1, height: 1, channels: 3, background: { r: 24, g: 48, b: 72 } },
  }).png().toBuffer();
  await page.goto(`${baseUrl}/tools/image-to-pdf`, { waitUntil: 'domcontentloaded' });
  const onePixelWebp = await sharp({
    create: { width: 2, height: 2, channels: 3, background: { r: 80, g: 120, b: 160 } },
  }).webp().toBuffer();
  await page.locator('[data-tool-slug="jpg-to-pdf"] input[type="file"]').setInputFiles([
    { name: 'pixel.png', mimeType: 'image/png', buffer: onePixelPng },
    { name: 'pixel.webp', mimeType: 'image/webp', buffer: onePixelWebp },
  ]);
  const imagePdf = await saveDownloadedPdf(page, 'Run Operation');
  assert.equal(imagePdf.getPageCount(), 2, 'PNG and WebP inputs should each produce one PDF page.');

  const openTool = async (slug: string) => {
    await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
    const workspace = page.locator(`[data-tool-slug="${slug}"]`);
    await workspace.waitFor({ state: 'visible' });
    return workspace;
  };
  const assertTextOutput = async (slug: string, sourceText: string, expected: string) => {
    const workspace = await openTool(slug);
    const input = workspace.locator('textarea[placeholder="Paste or type your text here..."]');
    await input.fill(sourceText);
    const output = workspace.locator('textarea[readonly]').first();
    await page.waitForFunction(
      ({ selector, expectedValue }) => (document.querySelector(selector) as HTMLTextAreaElement | null)?.value === expectedValue,
      { selector: `[data-tool-slug="${slug}"] textarea[readonly]`, expectedValue: expected },
      { timeout: 3000 }
    ).catch(() => undefined);
    assert.equal(await output.inputValue(), expected, `${slug} should produce its expected transformed text.`);
  };

  // Text suite: verify actual transformations and live statistics, not just route rendering.
  await assertTextOutput('uppercase-converter', 'nova Tools 2026', 'NOVA TOOLS 2026');
  await assertTextOutput('lowercase-converter', 'NOVA Tools 2026', 'nova tools 2026');
  await assertTextOutput('title-case-converter', 'nova TOOLS 2026', 'Nova Tools 2026');
  await assertTextOutput('remove-duplicate-lines', 'alpha\nbeta\nalpha', 'alpha\nbeta');
  await assertTextOutput('remove-extra-spaces', '  nova   tools \n\n\n beta  ', 'nova tools\n\nbeta');
  await assertTextOutput('text-reverser', 'NOVA', 'AVON');
  await assertTextOutput('text-cleaner', '<b>“NOVA”</b> – tools', '"NOVA" - tools');
  await assertTextOutput('text-to-slug', 'NOVA Tools 2026!', 'nova-tools-2026');

  const wordCounter = await openTool('word-counter');
  await wordCounter.locator('textarea').first().fill('one two\nthree');
  assert.match(await wordCounter.innerText(), /Words\s+3/, 'Word counter should count words across lines.');
  const characterCounter = await openTool('character-counter');
  await characterCounter.locator('textarea').first().fill('a b');
  assert.match(await characterCounter.innerText(), /Characters\s+3/, 'Character counter should include spaces.');
  assert.match(await characterCounter.innerText(), /No Spaces\s+2/, 'Character counter should separately count non-space characters.');

  const caseConverter = await openTool('case-converter');
  const caseInput = caseConverter.locator('textarea').first();
  await caseInput.fill('nova tools');
  await caseConverter.getByRole('button', { name: 'UPPERCASE' }).click();
  assert.equal(await caseInput.inputValue(), 'NOVA TOOLS', 'Case converter uppercase preset should transform the input.');
  await caseConverter.getByRole('button', { name: 'kebab-case' }).click();
  assert.equal(await caseInput.inputValue(), 'nova-tools', 'Case converter kebab-case preset should transform the input.');

  const textSorter = await openTool('text-sorter');
  await textSorter.locator('textarea').first().fill('zeta\nalpha\nbeta');
  await textSorter.getByRole('button', { name: 'A to Z' }).click();
  assert.equal(await textSorter.locator('textarea[readonly]').inputValue(), 'alpha\nbeta\nzeta', 'Text sorter should sort lines alphabetically.');

  const findReplace = await openTool('find-and-replace');
  await findReplace.locator('textarea').first().fill('hello hello');
  await findReplace.getByPlaceholder('Word or pattern to search...').fill('hello');
  await findReplace.getByPlaceholder('Replacement text...').fill('NOVA');
  assert.equal(await findReplace.locator('textarea[readonly]').inputValue(), 'NOVA NOVA', 'Find and Replace should replace every matching occurrence.');

  const lorem = await openTool('lorem-ipsum-generator');
  await lorem.locator('input[type="number"]').first().fill('2');
  await lorem.getByRole('button', { name: 'words', exact: true }).click();
  await lorem.getByRole('button', { name: 'Generate Lorem' }).click();
  const loremText = await lorem.locator('textarea').first().inputValue();
  assert.equal(loremText.trim().replace(/\.$/, '').split(/\s+/).length, 2, 'Lorem generator should honor the selected word count.');

  const textDiff = await openTool('text-diff');
  const diffInputs = textDiff.locator('textarea');
  await diffInputs.nth(0).fill('alpha\nbeta\ngamma');
  await diffInputs.nth(1).fill('alpha\nBETA\ndelta');
  assert.equal(await diffInputs.nth(0).inputValue(), 'alpha\nbeta\ngamma', 'Text Diff should retain the full original multiline input.');
  assert.equal(await diffInputs.nth(1).inputValue(), 'alpha\nBETA\ndelta', 'Text Diff should retain the full modified multiline input.');
  await page.waitForFunction(
    () => document.querySelector('[data-diff-summary="true"]')?.textContent?.trim() === '2 added · 2 removed',
    { timeout: 3000 }
  ).catch(() => undefined);
  assert.equal(await textDiff.locator('[data-diff-summary="true"]').innerText(), '2 added · 2 removed', 'Text Diff should report added and removed lines.');
  assert.equal(await textDiff.locator('[data-diff-kind="added"]').count(), 2, 'Text Diff should render both added lines.');
  assert.equal(await textDiff.locator('[data-diff-kind="removed"]').count(), 2, 'Text Diff should render both removed lines.');

  // Utility suite: verify conversion math, bounds and generated result counts.
  const unitConverter = await openTool('unit-converter');
  await unitConverter.locator('select').nth(0).selectOption({ label: 'Meters (m)' });
  await unitConverter.locator('select').nth(1).selectOption({ label: 'Centimeters (cm)' });
  await unitConverter.locator('input[type="number"]').first().fill('1');
  assert.match(await unitConverter.innerText(), /100/, 'Unit converter should convert one meter to 100 centimeters.');

  const timeConverter = await openTool('time-converter');
  await timeConverter.locator('input[type="number"]').first().fill('7200');
  assert.match(await timeConverter.innerText(), /120 min/, 'Time converter should calculate minutes.');
  assert.match(await timeConverter.innerText(), /2 hrs/, 'Time converter should calculate hours.');
  assert.match(await timeConverter.innerText(), /7,200,000 ms/, 'Time converter should calculate milliseconds.');

  const randomNumber = await openTool('random-number');
  const randomInputs = randomNumber.locator('input[type="number"]');
  await randomInputs.nth(0).fill('5');
  await randomInputs.nth(1).fill('5');
  await randomInputs.nth(2).fill('3');
  await randomNumber.getByRole('button', { name: 'Generate Random Numbers' }).click();
  const randomValues = await randomNumber.locator('span.px-4.py-2').allInnerTexts();
  assert.deepEqual(randomValues, ['5', '5', '5'], 'Random number generator should honor fixed bounds and requested count.');

  const randomChoice = await openTool('random-choice');
  await randomChoice.locator('textarea').first().fill('NOVA\nTOOLS\nREADY');
  await randomChoice.getByRole('button', { name: 'Pick a Random Item' }).click();
  const selectedChoice = await randomChoice.locator('div.text-3xl').innerText();
  assert.ok(['NOVA', 'TOOLS', 'READY'].includes(selectedChoice), 'Random choice picker must return one of the supplied choices.');

  const dataConverter = await openTool('data-converter');
  await dataConverter.locator('input[type="number"]').first().fill('1');
  await dataConverter.locator('select').first().selectOption('MB');
  const mbResult = await dataConverter.getByRole('button').filter({ hasText: /^MB/ }).first().innerText();
  assert.match(mbResult, /1\s+Tap to copy/, 'Data converter should preserve one MB in its MB result.');
  assert.match(await dataConverter.innerText(), /1,048,576/, 'Binary data converter should calculate bytes using 1024-based units.');

  const baseConverter = await openTool('number-base-converter');
  await baseConverter.locator('input[type="number"]').first().fill('255');
  assert.match(await baseConverter.innerText(), /11111111/, 'Number base converter should produce binary output.');
  assert.match(await baseConverter.innerText(), /377/, 'Number base converter should produce octal output.');
  assert.match(await baseConverter.innerText(), /0xFF/, 'Number base converter should produce hexadecimal output.');

  // Calculator suite: exercise inputs, modes and computed results for every calculator.
  const calculator = await openTool('calculator');
  await calculator.getByRole('button', { name: 'AC', exact: true }).click();
  await calculator.getByRole('button', { name: '2', exact: true }).click();
  await calculator.getByRole('button', { name: '+', exact: true }).click();
  await calculator.getByRole('button', { name: '3', exact: true }).click();
  await calculator.getByRole('button', { name: '=', exact: true }).click();
  assert.equal(await calculator.locator('div.text-3xl').first().innerText(), '5', 'Calculator should evaluate 2 + 3.');

  const percentage = await openTool('percentage-calculator');
  await percentage.locator('input[type="number"]').nth(0).fill('10');
  await percentage.locator('input[type="number"]').nth(1).fill('200');
  assert.equal(await percentage.locator('span.text-4xl').innerText(), '20',
    'Percentage calculator should calculate 10% of 200.');
  await percentage.getByRole('button', { name: 'X is what % of Y?' }).click();
  await percentage.locator('input[type="number"]').nth(1).fill('0');
  assert.equal(await percentage.locator('span.text-4xl').innerText(), 'N/A',
    'Percentage ratio should reject a zero denominator.');
  assert.match(await percentage.innerText(), /Cannot divide by zero/i);
  await percentage.locator('button').nth(2).click();
  await percentage.locator('input[type="number"]').nth(0).fill('0');
  assert.equal(await percentage.locator('span.text-4xl').innerText(), 'N/A',
    'Percentage change should reject a zero starting value.');
  assert.match(await percentage.innerText(), /Initial value cannot be zero/i);

  const age = await openTool('age-calculator');
  await age.locator('input[type="date"]').nth(0).fill('2000-01-01');
  await age.locator('input[type="date"]').nth(1).fill('2001-01-01');
  assert.match(await age.locator('div.text-3xl').innerText(), /1\s+years?,\s+0\s+months?,\s+0\s+days?/,
    'Age calculator should calculate exact elapsed years, months and days.');

  const bmi = await openTool('bmi-calculator');
  assert.match(await bmi.getByRole('note').innerText(), /not suitable for anyone under 18/i,
    'BMI calculator must explain that adult categories are not suitable for minors.');

  const discount = await openTool('discount-calculator');
  const discountInputs = discount.locator('input[type="number"]');
  await discountInputs.nth(0).fill('100');
  await discountInputs.nth(1).fill('20');
  await discountInputs.nth(2).fill('10');
  assert.equal(await discount.locator('span.text-3xl').innerText(), '$88.00',
    'Discount calculator should apply discount before sales tax.');

  const temperature = await openTool('temperature-converter');
  const temperatureInputs = temperature.locator('input[type="number"]');
  await temperatureInputs.nth(0).fill('0');
  assert.equal(await temperatureInputs.nth(1).inputValue(), '32', '0°C should convert to 32°F.');
  assert.equal(await temperatureInputs.nth(2).inputValue(), '273.15', '0°C should convert to 273.15 K.');

  const gst = await openTool('gst-calculator');
  await gst.locator('input[type="number"]').nth(0).fill('1000');
  await gst.getByRole('button', { name: '18%', exact: true }).click();
  assert.equal(await gst.locator('span.text-xl').last().innerText(), '$1180.00',
    'GST-exclusive calculation should add 18% to 1000.');

  const emi = await openTool('emi-calculator');
  const emiInputs = emi.locator('input[type="number"]');
  await emiInputs.nth(0).fill('1200');
  await emiInputs.nth(1).fill('0');
  await emiInputs.nth(2).fill('12');
  assert.equal(await emi.locator('span.text-3xl').innerText(), '$100.00',
    'Zero-interest EMI should divide principal evenly across the tenure.');

  const dateDifference = await openTool('date-difference-calculator');
  await dateDifference.locator('input[type="date"]').nth(0).fill('2026-01-01');
  await dateDifference.locator('input[type="date"]').nth(1).fill('2026-01-08');
  assert.equal(await dateDifference.getByText('Total Days', { exact: true }).locator('xpath=..').locator('span').last().innerText(), '7',
    'Date difference should count seven elapsed days.');
  assert.equal(await dateDifference.getByText('Business Days', { exact: true }).locator('xpath=..').locator('span').last().innerText(), '5',
    'Date difference should count five weekdays in the interval.');

  const roman = await openTool('roman-numeral-converter');
  const romanInput = roman.locator('input[type="text"]').first();
  await romanInput.fill('2026');
  assert.equal(await roman.locator('span.text-3xl').innerText(), 'MMXXVI', 'Roman numeral converter should convert 2026.');
  await romanInput.fill('XIV');
  assert.equal(await roman.locator('span.text-3xl').innerText(), '14', 'Roman numeral converter should convert Roman numerals to integers.');

  // PDF file workflows: split, extract, delete pages, inspect file metadata, and compress.
  const threePageFixture = await createPdf([0, 90, 180]);
  for (const slug of ['pdf-splitter', 'pdf-page-extractor'] as const) {
    const workspace = await openTool(slug);
    await workspace.locator('input[type="file"]').setInputFiles({
      name: 'three-page.pdf', mimeType: 'application/pdf', buffer: threePageFixture,
    });
    await workspace.locator('input[placeholder="1, 2, 4-6"]').fill('1,3');
    const extracted = await saveDownloadedPdf(page, 'Run Operation');
    assert.equal(extracted.getPageCount(), 2, `${slug} should export exactly the selected pages.`);
  }

  const pageDeleter = await openTool('pdf-page-deleter');
  await pageDeleter.locator('input[type="file"]').setInputFiles({
    name: 'three-page.pdf', mimeType: 'application/pdf', buffer: threePageFixture,
  });
  await pageDeleter.locator('input[type="number"]').fill('2');
  const deletedPagePdf = await saveDownloadedPdf(page, 'Run Operation');
  assert.equal(deletedPagePdf.getPageCount(), 2, 'PDF page deleter should remove only the requested page.');

  for (const slug of ['file-size-checker', 'file-type-detector'] as const) {
    const workspace = await openTool(slug);
    await workspace.locator('input[type="file"]').setInputFiles({
      name: 'nova-audit.txt', mimeType: 'text/plain', buffer: Buffer.from('NOVA audit'),
    });
    await workspace.getByText('Raw Bytes', { exact: true }).waitFor({ state: 'visible' });
    assert.match(await workspace.innerText(), /nova-audit\.txt/, `${slug} should inspect the selected file.`);
    assert.match(await workspace.innerText(), /10 bytes/, `${slug} should report the correct file size.`);
  }

  const pdfCompressor = await openTool('pdf-compressor');
  await pdfCompressor.locator('input[type="file"]').setInputFiles({
    name: 'three-page.pdf', mimeType: 'application/pdf', buffer: threePageFixture,
  });
  const compressedPdf = await saveDownloadedPdf(page, 'Run Operation');
  assert.equal(compressedPdf.getPageCount(), 3, 'PDF compressor should preserve every page in preserve-text mode.');

  // Image suite: exercise actual browser canvas processing and downloadable output.
  const auditPng = await sharp({
    create: { width: 8, height: 6, channels: 3, background: { r: 24, g: 48, b: 72 } },
  }).png().toBuffer();
  for (const slug of [
    'image-compressor', 'image-resizer', 'jpg-to-png', 'png-to-jpg',
    'webp-to-png', 'webp-to-jpg', 'image-grayscale', 'image-blur',
    'image-rotate', 'image-flip',
  ] as const) {
    const workspace = await openTool(slug);
    await workspace.locator('input[type="file"]').setInputFiles({
      name: 'nova-pixel.png', mimeType: 'image/png', buffer: auditPng,
    });
    const processed = workspace.locator('img[alt="Processed image full preview"]');
    await processed.waitFor({ state: 'visible', timeout: 15000 });
    const download = workspace.getByRole('link', { name: 'Download', exact: true });
    await download.waitFor({ state: 'visible', timeout: 5000 });
    assert.match(await download.getAttribute('href') || '', /^blob:/, `${slug} should produce a local downloadable image.`);
  }

  const paletteTool = await openTool('color-palette-generator');
  await paletteTool.locator('input[type="file"]').setInputFiles({
    name: 'nova-palette.png', mimeType: 'image/png', buffer: auditPng,
  });
  await paletteTool.getByText('Extracted Color Palette', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
  assert.ok(await paletteTool.locator('button').filter({ hasText: /#[0-9a-f]{6}/i }).count() > 0,
    'Image palette extractor should return selectable HEX colour swatches.');

  const imageBase64 = await openTool('image-base64');
  await imageBase64.locator('input[type="file"]').setInputFiles({
    name: 'nova-base64.png', mimeType: 'image/png', buffer: auditPng,
  });
  await page.waitForFunction(
    () => (document.querySelector('[data-tool-slug="image-base64"] textarea[readonly]') as HTMLTextAreaElement | null)?.value.startsWith('data:image/png;base64,'),
    undefined, { timeout: 10000 }
  );
  assert.ok((await imageBase64.locator('textarea[readonly]').inputValue()).length > 40,
    'Image-to-Base64 should produce a non-empty data URL.');

  const eyedropper = await openTool('color-picker-image');
  await eyedropper.locator('input[type="file"]').setInputFiles({
    name: 'nova-color.png', mimeType: 'image/png', buffer: auditPng,
  });
  const eyedropperCanvas = eyedropper.locator('canvas[aria-label="Click image to inspect a color"]');
  await eyedropperCanvas.waitFor({ state: 'visible', timeout: 10000 });
  const canvasBounds = await eyedropperCanvas.boundingBox();
  assert.ok(canvasBounds, 'Image eyedropper canvas should be measurable.');
  await eyedropperCanvas.click({ position: { x: Math.max(1, canvasBounds!.width / 2), y: Math.max(1, canvasBounds!.height / 2) } });
  await eyedropper.getByText('HEX:', { exact: true }).waitFor({ state: 'visible' });
  assert.match(await eyedropper.innerText(), /#183048/i, 'Image eyedropper should report the sampled pixel colour.');

  // Student tools: verify grade weighting, scientific arithmetic, fractions, timers and lookup.
  for (const slug of ['cgpa-calculator', 'gpa-calculator'] as const) {
    const workspace = await openTool(slug);
    assert.equal(await workspace.locator('span.text-4xl').innerText(), '9.08 / 10.0',
      `${slug} should calculate the credit-weighted grade average.`);
  }

  const scientific = await openTool('scientific-calculator');
  await scientific.getByRole('button', { name: 'C', exact: true }).click();
  await scientific.getByRole('button', { name: '2', exact: true }).click();
  await scientific.getByRole('button', { name: '+', exact: true }).click();
  await scientific.getByRole('button', { name: '3', exact: true }).click();
  await scientific.getByRole('button', { name: '=', exact: true }).click();
  assert.equal(await scientific.locator('span.text-2xl').innerText(), '5',
    'Scientific calculator should evaluate basic arithmetic.');

  const fraction = await openTool('fraction-calculator');
  assert.equal(await fraction.locator('span.text-3xl').innerText(), '5 / 4',
    'Fraction calculator should simplify one-half plus three-quarters.');
  await fraction.locator('input[type="number"]').nth(2).fill('0');
  await fraction.getByRole('button', { name: '÷', exact: true }).click();
  assert.equal(await fraction.locator('span.text-3xl').innerText(), 'Undefined',
    'Fraction calculator should reject division by zero.');

  const stopwatch = await openTool('stopwatch');
  await stopwatch.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(1150);
  assert.notEqual(await stopwatch.locator('span.text-5xl').innerText(), '00:00',
    'Stopwatch should advance after starting.');
  await stopwatch.getByRole('button', { name: 'Pause' }).click();

  const pomodoro = await openTool('pomodoro-timer');
  await pomodoro.getByRole('button', { name: 'Short Break (5m)' }).click();
  assert.equal(await pomodoro.locator('span.text-5xl').innerText(), '05:00',
    'Pomodoro short break should set a five-minute timer.');
  await pomodoro.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(1150);
  assert.equal(await pomodoro.locator('span.text-5xl').innerText(), '04:59',
    'Pomodoro countdown should decrement while running.');
  await pomodoro.getByRole('button', { name: 'Pause' }).click();

  const questionPicker = await openTool('random-question-picker');
  await questionPicker.locator('textarea').fill('NOVA\nTOOLS');
  await questionPicker.getByRole('button', { name: 'Pick a Random Item' }).click();
  assert.ok(['NOVA', 'TOOLS'].includes(await questionPicker.locator('p.text-lg').innerText()),
    'Random question picker should return one supplied non-empty line.');

  const periodicTable = await openTool('periodic-table');
  await periodicTable.getByRole('textbox', { name: 'Search chemical elements' }).fill('Fe');
  assert.match(await periodicTable.innerText(), /2\s*\/\s*118 elements highlighted/,
    'Periodic table search should isolate Iron.');
  await periodicTable.locator('button[title^="26 Iron"]').click();
  await periodicTable.getByRole('heading', { name: 'Iron', exact: true }).waitFor({ state: 'visible' });
  assert.match(await periodicTable.innerText(), /Fe/,
    'Selecting an element should update its detail panel.');

  // Web utilities: QR generation, URL parsing, metadata, contrast and robots rules.
  const qrGenerator = await openTool('qr-generator');
  await qrGenerator.locator('textarea').fill('https://example.com/nova-audit');
  await qrGenerator.locator('img[alt="Generated QR Code"]').waitFor({ state: 'visible', timeout: 10000 });
  assert.match(await qrGenerator.locator('img[alt="Generated QR Code"]').getAttribute('src') || '', /^data:image\/png;base64,/,
    'QR generator should render a real PNG data URL.');
  assert.ok(await qrGenerator.getByRole('link', { name: 'PNG' }).count() === 1,
    'QR generator should provide a downloadable PNG.');

  const urlParser = await openTool('url-parser');
  await urlParser.locator('input[type="text"]').first().fill('https://example.com/nova/path?source=browser');
  assert.match(await urlParser.innerText(), /example\.com/, 'URL parser should extract the hostname.');
  assert.match(await urlParser.innerText(), /\/nova\/path/, 'URL parser should extract the pathname.');
  assert.match(await urlParser.innerText(), /browser/, 'URL parser should expose query parameters.');

  const metaGenerator = await openTool('meta-tag-generator');
  await metaGenerator.locator('input[aria-label="Page Title"]').fill('NOVA Audit Page');
  await metaGenerator.locator('textarea[aria-label="Page Description"]').fill('A browser-tested metadata description for NOVA.');
  assert.equal(await metaGenerator.locator('input[aria-label="Page Title"]').inputValue(), 'NOVA Audit Page',
    'Meta tag generator should retain the entered page title.');
  assert.match(await metaGenerator.locator('textarea[readonly]').first().inputValue(), /<title>NOVA Audit Page<\/title>/,
    'Meta tag generator should emit a matching title tag.');

  const contrastTool = await openTool('hex-color-tools');
  await contrastTool.locator('input[type="text"]').nth(0).fill('#000000');
  await contrastTool.locator('input[type="text"]').nth(1).fill('#ffffff');
  assert.match(await contrastTool.innerText(), /Contrast Ratio:\s*21(?:\.0+)?\s*:\s*1/,
    'Contrast checker should calculate the maximum 21:1 ratio for black on white.');
  assert.match(await contrastTool.innerText(), /WCAG AA Normal \(PASS\)/,
    'Contrast checker should report the correct WCAG result.');

  const robotsGenerator = await openTool('robots-txt-generator');
  await robotsGenerator.locator('input[type="text"]').first().fill('NOVA-Bot');
  await robotsGenerator.locator('textarea').first().fill('/private\n/admin');
  await robotsGenerator.locator('input[type="text"]').nth(1).fill('https://example.com/sitemap.xml');
  const robotsOutput = await robotsGenerator.locator('textarea[readonly]').inputValue();
  assert.match(robotsOutput, /User-agent: NOVA-Bot/);
  assert.match(robotsOutput, /Disallow: \/private/);
  assert.match(robotsOutput, /Sitemap: https:\/\/example\.com\/sitemap\.xml/);

  // Design generators: ensure each generated CSS workspace responds to its controls.
  const gradient = await openTool('gradient-generator');
  assert.match(await gradient.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /linear-gradient/);
  await gradient.getByRole('button', { name: 'Radial' }).click();
  assert.match(await gradient.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /radial-gradient/);

  const shadow = await openTool('box-shadow-generator');
  assert.match(await shadow.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /box-shadow/);
  await shadow.locator('input[type="range"]').first().evaluate((element) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, '20');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.match(await shadow.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /20px/);

  const glass = await openTool('glassmorphism-generator');
  assert.match(await glass.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /backdrop-filter/);
  await glass.locator('input[type="range"]').first().evaluate((element) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, '24');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.match(await glass.locator('textarea[aria-label="Generated CSS code"]').inputValue(), /24px/);

  for (const slug of ['border-radius-generator', 'css-button-generator'] as const) {
    const workspace = await openTool(slug);
    const css = workspace.locator('textarea[aria-label="Generated CSS code"]');
    assert.match(await css.inputValue(), /border-radius/,
      `${slug} should produce border-radius CSS.`);
    if (slug === 'css-button-generator') {
      await workspace.locator('input[type="text"]').first().fill('NOVA Ready');
      assert.match(await workspace.innerText(), /NOVA Ready/,
        'CSS button generator should update its preview label.');
    }
  }

  // Data and writing tools: verify searchable CSV, SVG chart, readability and Markdown preview.
  const csvViewer = await openTool('csv-viewer');
  assert.match(await csvViewer.innerText(), /Alice Johnson/,
    'CSV viewer should render the bundled sample rows.');
  await csvViewer.locator('input[placeholder="Search across all cells..."]').fill('Alice');
  assert.match(await csvViewer.innerText(), /Showing 1 of 5 rows/,
    'CSV viewer search should filter matching rows.');

  const chartGenerator = await openTool('chart-generator');
  await chartGenerator.locator('textarea').first().fill('Month,Revenue\n"Jan, Q1",10\nFeb,20');
  await chartGenerator.locator('input[placeholder="Chart Title"]').fill('NOVA Revenue Audit');
  await chartGenerator.locator('button').filter({ hasText: /^Line$/ }).click();
  await chartGenerator.locator('svg#nova-chart-svg').waitFor({ state: 'visible' });
  assert.match(await chartGenerator.innerText(), /NOVA Revenue Audit/,
    'Chart generator should use the supplied title and render a chart.');
  assert.match(await chartGenerator.locator('svg#nova-chart-svg').innerText(), /Jan, Q1/,
    'Chart generator should preserve commas inside quoted CSV labels.');
  await chartGenerator.locator('textarea').first().fill('Month,Revenue\n"Jan,10\nFeb,20');
  await chartGenerator.getByRole('alert').waitFor({ state: 'visible' });
  assert.match(await chartGenerator.getByRole('alert').innerText(), /unterminated quoted field/i,
    'Chart generator should explain malformed quoted CSV input.');

  const readability = await openTool('readability-checker');
  const readabilityInput = readability.locator('textarea').first();
  await readabilityInput.fill('The quick brown fox jumps over the lazy dog. This short sentence is easy to read.');
  assert.match(await readability.innerText(), /Flesch Reading Ease/,
    'Readability checker should display a reading-ease score.');
  assert.match(await readability.locator('span.text-4xl').innerText(), /\d+(?:\.\d+)? \/ 100/,
    'Readability checker should calculate a numeric score.');

  const markdown = await openTool('markdown-editor');
  await markdown.locator('textarea').first().fill('# NOVA Audit\n\n**Ready**');
  await markdown.locator('h2').filter({ hasText: 'NOVA Audit' }).waitFor({ state: 'visible' });
  assert.match(await markdown.innerText(), /Ready/,
    'Markdown editor should render formatted preview content.');

  const svgPreviewer = await openTool('svg-previewer');
  await svgPreviewer.locator('textarea[placeholder*="Paste raw"]').fill('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle cx="10" cy="10" r="8" fill="#00aa88"/></svg>');
  assert.ok(await svgPreviewer.locator('svg').count() > 0,
    'SVG previewer should render sanitized vector markup.');

  // Developer tools suite: validate real data transformations and browser-generated values.
  const assertDeveloperOutput = async (slug: string, source: string, expected: string) => {
    const workspace = await openTool(slug);
    const input = workspace.locator('textarea[placeholder="Paste code or data here..."]');
    await input.fill(source);
    const output = workspace.locator('textarea[readonly]').first();
    await page.waitForFunction(
      ({ selector, expectedValue }) => (document.querySelector(selector) as HTMLTextAreaElement | null)?.value === expectedValue,
      { selector: `[data-tool-slug="${slug}"] textarea[readonly]`, expectedValue: expected },
      { timeout: 3000 }
    ).catch(() => undefined);
    assert.equal(await output.inputValue(), expected, `${slug} should produce the expected output.`);
  };

  const jsonFormatter = await openTool('json-formatter');
  await jsonFormatter.locator('textarea[placeholder="Paste code or data here..."]').fill('{"name":"NOVA","count":2}');
  assert.deepEqual(JSON.parse(await jsonFormatter.locator('textarea[readonly]').inputValue()), { name: 'NOVA', count: 2 },
    'JSON formatter should preserve valid JSON data.');
  const jsonMinifier = await openTool('json-minifier');
  await jsonMinifier.locator('textarea[placeholder="Paste code or data here..."]').fill('{ "name" : "NOVA", "count" : 2 }');
  assert.equal(await jsonMinifier.locator('textarea[readonly]').inputValue(), '{"name":"NOVA","count":2}',
    'JSON minifier should remove unnecessary whitespace.');
  const jsonValidator = await openTool('json-validator');
  await jsonValidator.locator('textarea[placeholder="Paste code or data here..."]').fill('{"ok":true}');
  assert.deepEqual(JSON.parse(await jsonValidator.locator('textarea[readonly]').inputValue()), { ok: true },
    'JSON validator should accept valid JSON.');
  await jsonValidator.locator('textarea[placeholder="Paste code or data here..."]').fill('{bad json');
  assert.match(await jsonValidator.innerText(), /Validation Error/i, 'JSON validator should report malformed JSON.');

  await assertDeveloperOutput('base64-encoder', 'hello', 'aGVsbG8=');
  await assertDeveloperOutput('base64-decoder', 'aGVsbG8=', 'hello');
  await assertDeveloperOutput('url-encoder', 'hello world', 'hello%20world');
  await assertDeveloperOutput('url-decoder', 'hello%20world', 'hello world');
  await assertDeveloperOutput('html-entity-encoder', '<b>NOVA</b>', '&lt;b&gt;NOVA&lt;/b&gt;');
  await assertDeveloperOutput('html-entity-decoder', '&lt;b&gt;NOVA&lt;/b&gt;', '<b>NOVA</b>');
  await assertDeveloperOutput('json-to-csv', '[{"name":"NOVA User","note":"Hello, \\"NOVA\\""}]', 'name,note\nNOVA User,"Hello, ""NOVA"""');
  const expectedCsvJson = JSON.stringify([{ name: 'NOVA User', city: 'Kolkata', note: 'Hello, "NOVA"' }], null, 2);
  await assertDeveloperOutput('csv-to-json', 'name,city,note\n"NOVA User","Kolkata","Hello, ""NOVA"""', expectedCsvJson);
  await assertDeveloperOutput('json-to-csv', '[{"name":"NOVA"},{"city":"Kolkata"}]', 'name,city\nNOVA,\n,Kolkata');
  const duplicateCsvHeaders = await openTool('csv-to-json');
  await duplicateCsvHeaders.locator('textarea[placeholder="Paste code or data here..."]').fill('name,name\nA,B');
  assert.match(await duplicateCsvHeaders.innerText(), /headers must be unique/i,
    'CSV converter should reject duplicate column names rather than silently overwriting data.');

  const uuidGenerator = await openTool('uuid-generator');
  const uuidOutput = await uuidGenerator.locator('textarea[readonly]').inputValue();
  const uuidLines = uuidOutput.split(/\r?\n/).filter(Boolean);
  assert.equal(uuidLines.length, 5, 'UUID generator should generate its default batch of five UUIDs.');
  assert.ok(uuidLines.every(value => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)),
    'UUID generator should produce valid version-4 UUIDs.');

  const randomString = await openTool('random-string-generator');
  const randomStringValue = await randomString.locator('textarea[readonly]').inputValue();
  assert.equal(randomStringValue.length, 32, 'Random string generator should honor its default length.');
  assert.match(randomStringValue, /[A-Z]/, 'Random string should include uppercase characters by default.');
  assert.match(randomStringValue, /[a-z]/, 'Random string should include lowercase characters by default.');
  assert.match(randomStringValue, /[0-9]/, 'Random string should include numeric characters by default.');

  const regexTester = await openTool('regex-tester');
  await regexTester.locator('input[placeholder="Enter regex pattern..."]').fill('\\d+');
  await regexTester.locator('textarea[placeholder="Paste text to test against regex..."]').fill('A12 B34');
  assert.match(await regexTester.innerText(), /2 matches/, 'Regex tester should identify both numeric matches.');

  const hashGenerator = await openTool('hash-generator');
  await hashGenerator.locator('input[type="text"]').first().fill('abc');
  await page.waitForFunction(() => {
    const label = Array.from(document.querySelectorAll('span')).find(node => node.textContent?.trim() === 'SHA256');
    return label?.parentElement?.querySelectorAll('span')[1]?.textContent?.trim() === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  }, { timeout: 3000 }).catch(() => undefined);
  assert.ok((await hashGenerator.innerText()).includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    'Hash generator should produce the standard SHA-256 abc test vector.');

  const timestamp = await openTool('timestamp-converter');
  await timestamp.locator('input[type="number"]').fill('0');
  assert.match(await timestamp.innerText(), /Thu, 01 Jan 1970 00:00:00 GMT/,
    'Timestamp converter should translate Unix epoch zero to UTC correctly.');

  const statusCodes = await openTool('http-status-codes');
  await statusCodes.locator('input[placeholder*="Search by code"]').fill('404');
  assert.match(await statusCodes.innerText(), /Not Found/, 'HTTP status search should find 404 Not Found.');

  const base64 = await openTool('base64');
  const base64Input = base64.locator('textarea[placeholder="Paste code or data here..."]');
  await base64Input.fill('hello');
  await base64.getByRole('button', { name: 'Encode to Base64' }).click();
  assert.equal(await base64.locator('textarea[readonly]').inputValue(), 'aGVsbG8=', 'Combined Base64 tool should encode text.');
  await base64.getByRole('button', { name: 'Decode Base64' }).click();
  await base64Input.fill('aGVsbG8=');
  assert.equal(await base64.locator('textarea[readonly]').inputValue(), 'hello', 'Combined Base64 tool should decode Base64 text.');

  const jwt = await openTool('jwt-decoder');
  assert.match(await jwt.innerText(), /HS256/, 'JWT decoder should display the token header algorithm.');
  assert.match(await jwt.innerText(), /NOVA Demo/, 'JWT decoder should display the demo payload.');
  assert.match(await jwt.innerText(), /verify HMAC\/RSA keys server-side/i,
    'JWT decoder should clearly state that decoding does not verify the signature.');

  const htmlFormatter = await openTool('html-formatter');
  await htmlFormatter.locator('textarea[placeholder="Paste code or data here..."]').fill('<div><p>NOVA</p></div>');
  const htmlFormatted = await htmlFormatter.locator('textarea[readonly]').inputValue();
  assert.match(htmlFormatted, /<div>[\s\S]*<p>[\s\S]*NOVA[\s\S]*<\/p>[\s\S]*<\/div>/,
    'HTML formatter should indent nested elements into separate lines.');

  const cssFormatter = await openTool('css-formatter');
  await cssFormatter.locator('textarea[placeholder="Paste code or data here..."]').fill('.card{color:red;}');
  const cssFormatted = await cssFormatter.locator('textarea[readonly]').inputValue();
  assert.match(cssFormatted, /\.card\s*\{/);
  assert.match(cssFormatted, /color:red;/, 'CSS formatter should retain declarations.');

  const sqlFormatter = await openTool('sql-formatter');
  await sqlFormatter.locator('textarea[placeholder="Paste code or data here..."]').fill('select id from users where id = 1;');
  const sqlFormatted = await sqlFormatter.locator('textarea[readonly]').inputValue();
  assert.match(sqlFormatted, /SELECT[\s\S]*FROM[\s\S]*WHERE/i, 'SQL formatter should normalize clauses and retain query order.');

  const userAgent = await openTool('user-agent-parser');
  const userAgentInfo = JSON.parse(await userAgent.locator('textarea[readonly]').inputValue());
  assert.ok(userAgentInfo.userAgent && userAgentInfo.language && userAgentInfo.platform,
    'User-agent parser should report the active browser environment.');

  const playground = await openTool('code-playground');
  // The preview is intentionally paused on first load; start it before testing its sandboxed output.
  await playground.getByRole('button', { name: 'Run Preview' }).click();
  const playgroundFrame = playground.frameLocator('iframe[title="NOVA Code Playground Preview"]');
  await playgroundFrame.getByRole('button', { name: 'Clicks: 0' }).click();
  await playgroundFrame.getByRole('button', { name: 'Clicks: 1' }).waitFor({ state: 'visible' });

  const fileInspector = await openTool('file-inspector');
  await fileInspector.locator('#file-inspector-input').setInputFiles({
    name: 'nova-test.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('abc')
  });
  await page.waitForFunction(
    () => document.body.innerText.includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    { timeout: 5000 }
  ).catch(() => undefined);
  assert.match(await fileInspector.innerText(), /nova-test\.txt/, 'File inspector should display the uploaded filename.');
  assert.ok((await fileInspector.innerText()).includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    'File inspector should compute the correct SHA-256 hash for the uploaded file.');

  // Security utilities: verify generated output, local hashing and strength feedback.
  const memorablePassword = await openTool('random-password');
  const passphraseText = await memorablePassword.locator('span.font-mono.text-lg').innerText();
  assert.equal(passphraseText.split('-').length, 4, 'Memorable password should contain four words by default.');
  await memorablePassword.locator('input[type="range"]').fill('6');
  assert.equal((await memorablePassword.locator('span.font-mono.text-lg').innerText()).split('-').length, 6,
    'Memorable password should honor the selected word count.');
  await memorablePassword.getByRole('button', { name: '.', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-tool-slug="random-password"] span.font-mono.text-lg')?.textContent?.split('.').length === 6,
    { timeout: 3000 }
  );
  assert.equal((await memorablePassword.locator('span.font-mono.text-lg').innerText()).split('.').length, 6,
    'Memorable password should regenerate when the separator changes.');

  const strengthChecker = await openTool('password-strength-checker');
  await strengthChecker.locator('input[type="password"]').fill('NOVA-Tools-2026-Strong!');
  assert.match(await strengthChecker.innerText(), /Very Strong/, 'Password strength checker should respond to a long mixed-character sample.');

  const checksum = await openTool('checksum-generator');
  const checksumInput = checksum.locator('input[type="text"]').first();
  await checksumInput.fill('abc');
  const expectedSha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  await page.waitForFunction(
    () => document.body.innerText.includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    { timeout: 3000 }
  ).catch(() => undefined);
  await checksum.locator('input[placeholder="Paste checksum to compare..."]').fill(expectedSha256);
  assert.match(await checksum.innerText(), /Checksums match perfectly/i, 'Checksum verifier should confirm a matching SHA-256 digest.');

  // Mobile smoke: key workspaces must not create horizontal document overflow.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  const mobileNav = mobile.getByRole('navigation', { name: 'Mobile navigation' });
  const quickAccessLink = mobileNav.getByRole('button', { name: /Quick access to favorites/i });
  await quickAccessLink.waitFor({ state: 'visible' });
  assert.equal(await mobileNav.getByRole('button').count(), 6,
    'Mobile navigation should show six compact destinations including Quick Access.');
  await quickAccessLink.click();
  await mobile.waitForURL('**/favorites');
  await mobile.getByRole('heading', { name: 'Favorite Tools' }).waitFor({ state: 'visible' });
  const quickNavOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(quickNavOverflow <= 2, `Quick Access navigation caused horizontal overflow of ${quickNavOverflow}px.`);
  console.log('Mobile Quick Access navigation passed at 390px width.');

  for (const tool of TOOLS_DATA) {
    const route = `/tools/${tool.slug}`;
    await mobile.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
    await mobile.waitForSelector(`[data-tool-slug="${tool.slug}"]`);
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Horizontal overflow of ${overflow}px on ${route}`);
  }
  console.log(`Mobile layout smoke passed: all ${TOOLS_DATA.length} tool routes at 390px width.`);

  assert.deepEqual(pageErrors, [], `Unexpected browser runtime errors: ${pageErrors.join(' | ')}`);
  console.log('Browser functional tests passed: password generation, encryption round-trip, file hash, PDF rotation, PDF merge order, image-to-PDF, and mobile layout.');
}

try {
  await run();
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
