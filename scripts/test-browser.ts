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

async function installEvaluateNameShim(page: Page) {
  // tsx/esbuild keepNames can emit __name(...) inside serialized evaluate
  // callbacks. Define the helper in the page world before app scripts run.
  await page.addInitScript({ content: 'window.__name = function (fn) { return fn; };' });
}

async function mockOptionalAdminApis(page: Page) {
  // Vite preview serves the client bundle only; Vercel serverless functions are tested separately.
  // Return empty, valid payloads for optional admin overrides so browser QA measures UI behavior,
  // not expected 404s from API routes that do not exist in the static preview server.
  await page.route('**/api/tool-overrides', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ overrides: [], configured: false }),
  }));
  await page.route('**/api/tool-visuals', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ visuals: [], configured: false }),
  }));
  await page.route('**/api/feedback', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(route.request().method() === 'GET' ? { config: {} } : { ok: true }),
  }));
  await page.route('**/api/activity', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true }),
  }));
  await page.route(/\/api\/ratings(?:\?.*)?$/, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ average: 0, count: 0, userRating: 0, hidden: false }),
  }));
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
  // Block the service worker so mocked API routes receive every request in static preview QA.
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 }, serviceWorkers: 'block' });
  await installEvaluateNameShim(page);
  await mockOptionalAdminApis(page);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()); });

  // Security response headers are configured at the Vercel edge.
  const vercelConfig = JSON.parse(await readFile('vercel.json', 'utf8'));
  const generalHeaders = vercelConfig.headers.find(
    (entry: { source: string }) => entry.source === '/(.*)' || entry.source === '/((?!playground-frame).*)'
  );
  assert.ok(generalHeaders, 'vercel.json must define the general security headers entry.');
  const edgeHeaders = new Map<string, string>(
    generalHeaders.headers.map(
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

    // Individual tool page UI contract: header, description, workspace shell, profile and named controls.
    const pageHeader = page.locator('[data-tool-page-header]');
    assert.equal(await pageHeader.count(), 1, `Missing tool page header for ${tool.slug}`);
    assert.equal((await pageHeader.locator('h1').innerText()).trim(), tool.name, `Header title mismatch for ${tool.slug}`);
    const description = (await page.locator('[data-tool-description]').first().innerText()).trim();
    assert.ok(description.length > 8, `Missing tool description header for ${tool.slug}`);
    assert.equal(await page.locator('[data-tool-workspace] [data-tool-slug]').count(), 1, `Tool workspace is outside the shared shell for ${tool.slug}`);
    const profile = await workspace.getAttribute('data-tool-profile');
    assert.ok(profile && /^(calculator|code|data|document|file|picker|text|visual|workspace)$/.test(profile), `Missing UI profile for ${tool.slug}`);
    assert.equal(await page.locator('.nova-tool-page').getAttribute('data-tool-ui'), profile, `Page and workspace profile mismatch for ${tool.slug}`);

    const controlAudit = await page.evaluate(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const root = document.querySelector('[data-tool-slug]');
      if (!(root instanceof HTMLElement)) return { controls: ['missing workspace'], buttons: [] };
      const hasName = (element: Element) => {
        if ((element.getAttribute('aria-label') || '').trim()) return true;
        const labelledBy = (element.getAttribute('aria-labelledby') || '').trim();
        if (labelledBy && labelledBy.split(/\s+/).some((id) => (document.getElementById(id)?.textContent || '').trim())) return true;
        const wrappingLabel = element.closest('label');
        if (wrappingLabel && (wrappingLabel.textContent || '').trim()) return true;
        if (element.id) {
          const label = root.querySelector(`label[for="${CSS.escape(element.id)}"]`);
          if (label && (label.textContent || '').trim()) return true;
        }
        return false;
      };
      const isHidden = (element: Element) => {
        const style = window.getComputedStyle(element);
        return element.getAttribute('aria-hidden') === 'true' || style.display === 'none' || style.visibility === 'hidden';
      };
      const controls = Array.from(root.querySelectorAll('input:not([type="hidden"]), select, textarea'))
        .filter((element) => {
          if (!(element instanceof HTMLElement) || isHidden(element)) return false;
          if (element instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(element.type) && element.value.trim()) return false;
          return !hasName(element);
        })
        .map((element) => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${element.getAttribute('name') ? `[name=${element.getAttribute('name')}]` : ''}`);
      const buttons = Array.from(root.querySelectorAll('button'))
        .filter((element) => {
          if (isHidden(element)) return false;
          if ((element.textContent || '').trim()) return false;
          return !hasName(element);
        })
        .map((element) => element.id || element.getAttribute('title') || element.className.slice(0, 48));
      return { controls, buttons };
    });
    assert.deepEqual(controlAudit.controls, [], `Unnamed controls on /tools/${tool.slug}: ${controlAudit.controls.join(', ')}`);
    assert.deepEqual(controlAudit.buttons, [], `Unnamed icon buttons on /tools/${tool.slug}: ${controlAudit.buttons.join(', ')}`);
  }
  console.log(`Browser route smoke passed: ${TOOLS_DATA.length} registered tool routes with shared header, profile, workspace and accessible controls.`);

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
  assert.match((await brandLogo.getAttribute('src')) || '', /v=nova-brand-20261210-v6/);
  const renderedLogo = await brandLogo.evaluate((image) => ({
    complete: (image as HTMLImageElement).complete,
    naturalWidth: (image as HTMLImageElement).naturalWidth,
    naturalHeight: (image as HTMLImageElement).naturalHeight,
  }));
  assert.ok(renderedLogo.complete && renderedLogo.naturalWidth === 512 && renderedLogo.naturalHeight === 512, 'Visible navbar logo must load the canonical 512px NOVA artwork.');

  const canonicalLogo = await page.request.get(`${baseUrl}/nova-brand.svg?v=nova-brand-20261210-v6`);
  const faviconSvg = await page.request.get(`${baseUrl}/favicon.svg?v=nova-brand-20261210-v6`);
  assert.ok(canonicalLogo.ok() && faviconSvg.ok(), 'Canonical logo and SVG favicon must both load.');
  assert.equal(await faviconSvg.text(), await canonicalLogo.text(), 'Favicon SVG must be generated from the exact same canonical logo file.');

  const brandAssets = [
    '/favicon-16x16.png?v=nova-brand-20261210-v6',
    '/favicon-32x32.png?v=nova-brand-20261210-v6',
    '/favicon-48x48.png?v=nova-brand-20261210-v6',
    '/favicon-96x96.png?v=nova-brand-20261210-v6',
    '/favicon.ico?v=nova-brand-20261210-v6',
    '/apple-touch-icon.png?v=nova-brand-20261210-v6',
    '/pwa-192x192.png?v=nova-brand-20261210-v6',
    '/pwa-512x512.png?v=nova-brand-20261210-v6',
    '/og-image.png?v=nova-brand-20261210-v6',
  ];
  for (const asset of brandAssets) {
    const response = await page.request.get(`${baseUrl}${asset}`);
    assert.ok(response.ok(), 'Brand asset should load: ' + asset);
  }
  const socialImageResponse = await page.request.get(`${baseUrl}/og-image.png?v=nova-brand-20261210-v6`);
  const socialImage = await sharp(await socialImageResponse.body()).metadata();
  assert.equal(socialImage.width, 1200, 'Open Graph image must be 1200px wide.');
  assert.equal(socialImage.height, 630, 'Open Graph image must be 630px tall.');

  const manifestResponse = await page.request.get(`${baseUrl}/manifest.json?v=nova-brand-20261210-v6`);
  assert.ok(manifestResponse.ok(), 'PWA manifest should be served.');
  const manifest = await manifestResponse.json();
  assert.ok(manifest.icons.some((icon: { src: string }) => icon.src.includes('/pwa-192x192.png?v=nova-brand-20261210-v6')) && manifest.icons.some((icon: { src: string }) => icon.src.includes('/pwa-512x512.png?v=nova-brand-20261210-v6')), 'PWA manifest must reference the versioned current-brand icons.');
  const serviceWorkerResponse = await page.request.get(`${baseUrl}/sw.js`);
  assert.match(await serviceWorkerResponse.text(), /const CACHE_NAME = 'nova-tools-v[0-9]+\.[0-9]+-[^']+';/, 'Service worker must use a versioned cache namespace so activation invalidates older cached assets.');
  assert.match(await serviceWorkerResponse.text(), /keys\.filter\(\(key\) => key !== CACHE_NAME\)\.map\(\(key\) => caches\.delete\(key\)\)/, 'Service worker activation must delete every cache namespace except the current one.');

  const heroDescription = page.locator('.nova-home-v2 section').first().locator('p').filter({ hasText: 'Describe the job' });
  await heroDescription.waitFor({ state: 'visible' });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileDescriptionSize = await heroDescription.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  assert.ok(mobileDescriptionSize >= 16, 'Homepage hero description should remain comfortably readable on mobile.');
  await page.setViewportSize({ width: 1365, height: 900 });

  // Redesigned homepage interactions: hero suggestions and the live catalogue must use registry data.
  const heroSearch = page.getByRole('combobox', { name: 'NOVA Visual Finder search' });
  await heroSearch.fill('image compressor');
  await page.getByRole('option', { name: /Image Compressor/ }).first().waitFor({ state: 'visible' });
  await page.locator('.nova-hero-finder-wrap button[aria-label="Clear search"]').click();
  assert.equal(await heroSearch.inputValue(), '', 'The hero search clear button should empty the query.');

  const catalogue = page.locator('#nova-tool-catalogue input[type="search"]');
  await catalogue.fill('word counter');
  await page.getByRole('heading', { name: /Word Counter/i }).first().waitFor({ state: 'visible' });
  assert.ok(await page.locator('#nova-tool-catalogue').getByRole('heading', { name: /Word Counter/i }).count() > 0,
    'Catalogue search should display the matching registered tool.');
  await catalogue.fill('');
  const firstCatalogueCard = await page.locator('#nova-tool-catalogue article').first().getAttribute('data-tool-card');
  assert.ok(firstCatalogueCard, 'The live catalogue should render a registered tool card.');
  await page.locator('#nova-tool-catalogue .nova-catalog-pagination button[aria-label="Next catalogue page"]').click();
  await page.waitForFunction((previous) => {
    const first = document.querySelector('#nova-tool-catalogue article');
    return Boolean(first && first.getAttribute('data-tool-card') !== previous);
  }, firstCatalogueCard, { timeout: 5000 });
  const nextCatalogueCard = await page.locator('#nova-tool-catalogue article').first().getAttribute('data-tool-card');
  assert.ok(await page.locator('#nova-tool-catalogue article').count() > 12,
    'The next catalogue page should show a full page of tool cards.');
  assert.notEqual(nextCatalogueCard, firstCatalogueCard,
    'The next catalogue page should reveal additional tool cards.');

  const faq = page.locator('details').filter({ has: page.getByText('What is NOVA Tools?', { exact: true }) }).last();
  await faq.locator('summary').click();
  assert.equal(await faq.evaluate((element) => (element as HTMLDetailsElement).open), true,
    'Homepage FAQ should expand when selected.');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 2),
    'Homepage should not overflow horizontally at 390px.');
  const faqSummaryHeight = await faq.locator('summary').evaluate((element) => element.getBoundingClientRect().height);
  assert.ok(faqSummaryHeight >= 44, `Homepage FAQ summary should be a comfortable touch target, got ${faqSummaryHeight}px.`);
  assert.equal(await faq.evaluate((element) => (element as HTMLDetailsElement).open), true,
    'Homepage FAQ should remain open after resizing to mobile.');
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
  const rotatedPdf = await saveDownloadedPdf(page, 'Rotate pages');
  assert.deepEqual(rotatedPdf.getPages().map((pdfPage) => pdfPage.getRotation().angle), [0, 90, 0]);

  // PDF merger: reordering the selected files must change the output page order.
  await page.goto(`${baseUrl}/tools/pdf-merger`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-tool-slug="pdf-merger"] input[type="file"]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await createPdf([90]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await createPdf([180]) },
  ]);
  await page.getByRole('button', { name: 'Move second.pdf up' }).click();
  const mergedPdf = await saveDownloadedPdf(page, 'Merge PDFs');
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
  const imagePdf = await saveDownloadedPdf(page, 'Convert images to PDF');
  assert.equal(imagePdf.getPageCount(), 2, 'PNG and WebP inputs should each produce one PDF page.');

  // PDF Compressor: real compression, verification, progress, raster mode, cancellation and drag-and-drop.
  const makeHeavyPdf = async () => {
    const width = 1100;
    const height = 800;
    const raw = Buffer.alloc(width * height * 3);
    let seed = 123456789;
    for (let i = 0; i < raw.length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      raw[i] = (seed >>> 24) & 255;
    }
    const jpeg = await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
    const doc = await PDFDocument.create();
    const embedded = await doc.embedJpg(jpeg);
    for (let pageIndex = 0; pageIndex < 3; pageIndex += 1) {
      const pdfPage = doc.addPage([595, 842]);
      pdfPage.drawImage(embedded, { x: 0, y: 0, width: 595, height: 432 });
    }
    return Buffer.from(await doc.save());
  };
  const heavyPdf = await makeHeavyPdf();
  await page.goto(`${baseUrl}/tools/pdf-compressor`, { waitUntil: 'domcontentloaded' });
  const compressor = page.locator('[data-tool-slug="pdf-compressor"]');
  await compressor.waitFor({ state: 'visible' });
  await page.locator('#pdf-compressor-file').setInputFiles({ name: 'heavy.pdf', mimeType: 'application/pdf', buffer: heavyPdf });
  const selectedPdfDetails = compressor.locator('[aria-label="Selected PDF details"]');
  await selectedPdfDetails.waitFor({ state: 'visible' });
  // The file card appears immediately; PDF metadata is loaded asynchronously.
  // Wait for the actual page-count result instead of asserting during the loading state.
  await page.waitForFunction(() => {
    const details = document.querySelector('[aria-label="Selected PDF details"]');
    return Boolean(details?.textContent?.match(/\b3 pages\b/));
  }, undefined, { timeout: 30_000 });
  assert.match(await selectedPdfDetails.innerText(), /3 pages/);
  await compressor.getByRole('button', { name: '300 KB', exact: true }).click();
  await compressor.locator('[data-action="primary"]').click();
  const smartProgress: Array<{ percent: string | null; text: string }> = [];
  let smartResultVisible = false;
  let sawVerifyingStage = false;
  for (let attempt = 0; attempt < 1200; attempt += 1) {
    const state = await compressor.evaluate((root) => {
      const progress = root.querySelector('.nova-progress') as HTMLElement | null;
      const result = root.querySelector('[data-target-reached]');
      return {
        percent: progress?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') ?? null,
        text: progress?.innerText.replace(/\s+/g, ' ').trim() || '',
        result: Boolean(result),
      };
    });
    if (state.text) {
      smartProgress.push({ percent: state.percent, text: state.text });
      if (/Verifying/i.test(state.text)) sawVerifyingStage = true;
    }
    if (state.result) {
      smartResultVisible = true;
      break;
    }
    await page.waitForTimeout(30);
  }
  assert.ok(smartResultVisible, 'Smart compression should produce a result in the browser.');
  assert.ok(smartProgress.some((entry) => /Reading|Analyzing|Optimizing|Compressing|Verifying/i.test(entry.text)), 'Compressor should report real processing stages.');
  assert.ok(smartProgress.every((entry) => entry.percent === null || Number(entry.percent) <= 99), 'Compressor must never show 100% before verification completes.');
  assert.ok(sawVerifyingStage, 'Compressor should show the verification stage before offering the result.');
  const smartResult = compressor.locator('[data-target-reached]');
  assert.equal(await smartResult.getAttribute('data-target-reached'), 'true');
  assert.match(await smartResult.innerText(), /Target reached/i);
  assert.match(await smartResult.innerText(), /Original \d+(?:\.\d+)? (?:KB|MB) → output \d+(?:\.\d+)? (?:KB|MB)/);
  const [compressedDownload] = await Promise.all([
    page.waitForEvent('download'),
    compressor.locator('[data-action="download-result"]').click(),
  ]);
  const compressedPath = await compressedDownload.path();
  assert.ok(compressedPath, 'Compressed PDF download should produce a file.');
  const compressedBytes = await readFile(compressedPath);
  assert.ok(compressedBytes.length <= 300 * 1024, `Smart output should stay under the 300 KB target, got ${compressedBytes.length} bytes.`);
  const compressedPdf = await PDFDocument.load(compressedBytes);
  assert.equal(compressedPdf.getPageCount(), 3, 'Smart output should keep all 3 pages.');
  assert.equal(await compressor.locator('a[download]').filter({ hasText: 'Download original PDF' }).count(), 1, 'Original PDF must stay downloadable.');

  // Raster fallback: explicit trade-off, verified output and working download.
  await compressor.locator('input[type="radio"][value="raster"]').check();
  await compressor.locator('[data-action="primary"]').click();
  await page.waitForFunction(
    () => {
      const result = document.querySelector('[data-tool-slug="pdf-compressor"] [data-target-reached]');
      return Boolean(result && /Rasterize pages/i.test(result.textContent || '') && /Target reached|Smallest result/i.test(result.textContent || ''));
    },
    undefined,
    { timeout: 45000 }
  );
  const rasterText = await compressor.locator('[data-target-reached]').innerText();
  assert.match(rasterText, /Rasterize pages/i);
  assert.match(rasterText, /no longer selectable or searchable/i);
  const [rasterDownload] = await Promise.all([
    page.waitForEvent('download'),
    compressor.locator('[data-action="download-result"]').click(),
  ]);
  const rasterPath = await rasterDownload.path();
  assert.ok(rasterPath, 'Raster PDF download should produce a file.');
  const rasterPdf = await PDFDocument.load(await readFile(rasterPath));
  assert.equal(rasterPdf.getPageCount(), 3, 'Raster output should keep all 3 pages.');

  // Cancellation: stop during processing and release without a result.
  await compressor.locator('[data-action="primary"]').click();
  await compressor.getByRole('button', { name: 'Cancel compression' }).waitFor({ state: 'visible', timeout: 15000 });
  await compressor.getByRole('button', { name: 'Cancel compression' }).click();
  await compressor.locator('.nova-progress[data-status="cancelled"]').waitFor({ state: 'visible', timeout: 15000 });
  assert.match(await compressor.locator('.nova-progress').innerText(), /Compression cancelled|Compression stopped/i);
  assert.equal(await compressor.locator('[data-target-reached]').count(), 0, 'Cancelled run must not publish an output.');

  // Shared upload control: nested drag depth, invalid file errors, valid drop and outside-drop prevention.
  const nestedDrag = await compressor.evaluate(async (root) => {
    const zone = root.querySelector('label.nova-dropzone');
    const inner = zone?.querySelector('span');
    if (!(zone instanceof HTMLElement) || !(inner instanceof HTMLElement)) return null;
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'drag.pdf', { type: 'application/pdf' }));
    const fire = (target: Element, type: string) => target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    const wait = () => new Promise((resolve) => setTimeout(resolve, 60));
    fire(zone, 'dragenter'); await wait();
    const entered = zone.getAttribute('data-dragging');
    fire(inner, 'dragenter'); await wait();
    fire(inner, 'dragleave'); await wait();
    const nested = zone.getAttribute('data-dragging');
    fire(zone, 'dragleave'); await wait();
    const left = zone.getAttribute('data-dragging');
    return { entered, nested, left };
  });
  assert.deepEqual(nestedDrag, { entered: 'true', nested: 'true', left: null }, 'Nested drag events should not flicker the drop zone.');
  const badDrop = await compressor.evaluate(async (root) => {
    const zone = root.querySelector('label.nova-dropzone');
    if (!(zone instanceof HTMLElement)) return null;
    const dt = new DataTransfer();
    dt.items.add(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    for (const type of ['dragenter', 'dragover', 'drop']) {
      zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
    return root.querySelector('[role="alert"]')?.textContent || null;
  });
  assert.match(String(badDrop), /not a supported file type/i, 'Unsupported drop should show a clear error.');
  const smallPdfBase64 = Buffer.from(await createPdf([0])).toString('base64');
  const validDrop = await page.evaluate(async (base64) => {
    const root = document.querySelector('[data-tool-slug="pdf-compressor"]');
    const zone = root?.querySelector('label.nova-dropzone');
    if (!(root instanceof HTMLElement) || !(zone instanceof HTMLElement)) return null;
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'dropped.pdf', { type: 'application/pdf' }));
    for (const type of ['dragenter', 'dragover', 'drop']) {
      zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
    await new Promise((resolve) => setTimeout(resolve, 900));
    return {
      details: root.querySelector('[aria-label="Selected PDF details"]')?.textContent?.replace(/\s+/g, ' ').trim() || null,
      alert: root.querySelector('[role="alert"]')?.textContent || null,
    };
  }, smallPdfBase64);
  assert.match(String(validDrop?.details), /dropped\.pdf/, 'A valid dropped PDF should load into the compressor.');
  assert.equal(validDrop?.alert, null, 'Valid drop should clear the upload error.');
  const outsideDrop = await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'outside.pdf', { type: 'application/pdf' }));
    const event = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  assert.equal(outsideDrop, true, 'Dropping a file outside an upload zone must not navigate the browser.');
  console.log('PDF Compressor browser checks passed: smart target, verification, raster mode, cancel, drag-and-drop.');

  const openTool = async (slug: string) => {
    await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
    const workspace = page.locator(`[data-tool-slug="${slug}"]`);
    await workspace.waitFor({ state: 'visible' });
    return workspace;
  };
  const assertTextOutput = async (slug: string, sourceText: string, expected: string) => {
    const workspace = await openTool(slug);
    const input = workspace.locator('textarea:not([readonly])').first();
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
  assert.match(await baseConverter.innerText(), /Hexadecimal \(Base 16\)\s+FF\b/, 'Number base converter should produce hexadecimal output.');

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
  assert.equal(await percentage.locator('span.text-4xl').innerText(), '20', 'Percentage calculator should calculate 10% of 200.');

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
  const jsonValidationSummary = jsonValidator.locator('textarea[readonly]');
  await jsonValidationSummary.waitFor({ state: 'visible' });
  assert.match(await jsonValidationSummary.inputValue(), /^Valid JSON\nType: object\nContents: 1 top-level key$/,
    'JSON validator should accept valid JSON and describe its top-level shape.');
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
  assert.match(await duplicateCsvHeaders.innerText(), /appears more than once/i,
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
  assert.ok(
    [...'!@#$%^&*()_+-=[]{}|;:,.<>?'].some((character) => randomStringValue.includes(character)),
    'Random string should include symbols by default.',
  );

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
  const demoJwt = [
    Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: '1234567890', name: 'NOVA Demo', iat: 1516239022 })).toString('base64url'),
    'demo-signature',
  ].join('.');
  await jwt.locator('textarea').first().fill(demoJwt);
  await page.waitForFunction(() => document.querySelector('[data-tool-slug="jwt-decoder"]')?.textContent?.includes('NOVA Demo'), { timeout: 3000 }).catch(() => undefined);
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
  assert.ok(userAgentInfo.browser && userAgentInfo.browserVersion && userAgentInfo.raw && userAgentInfo.language && userAgentInfo.platform,
    'User-agent parser should report the active browser environment.');

  const playground = await openTool('code-playground');
  // The editor starts empty and the preview is paused; load the counter template and run it.
  await playground.locator('select').selectOption('counter');
  await page.waitForFunction(() =>
    (document.querySelector('[data-tool-slug="code-playground"] textarea') as HTMLTextAreaElement | null)?.value.includes('Counter App'),
    { timeout: 3000 });
  await playground.getByRole('button', { name: 'Run Preview' }).click();
  const playgroundFrame = playground
    .frameLocator('iframe[title="NOVA Code Playground Preview"]')
    .frameLocator('iframe[title="Playground website preview"]');
  await playgroundFrame.getByRole('button', { name: '+', exact: true }).click();
  await playgroundFrame.locator('#num').filter({ hasText: /^1$/ }).waitFor({ state: 'visible', timeout: 10000 });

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
  await page.waitForFunction(
    () => (document.querySelector('[data-tool-slug="random-password"] span.font-mono.text-lg')?.textContent || '').split('-').length === 4,
    { timeout: 3000 }
  );
  const passphraseText = await memorablePassword.locator('span.font-mono.text-lg').innerText();
  assert.equal(passphraseText.split('-').length, 4, 'Memorable password should contain four words by default.');
  await memorablePassword.locator('input[type="range"]').fill('6');
  await page.waitForFunction(
    () => (document.querySelector('[data-tool-slug="random-password"] span.font-mono.text-lg')?.textContent || '').split('-').length === 6,
    { timeout: 3000 }
  );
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
  await page.waitForFunction(
    () => /Very Strong/.test(document.querySelector('[data-tool-slug="password-strength-checker"]')?.textContent || ''),
    { timeout: 3000 }
  );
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
  await page.waitForFunction(
    () => /Checksums match perfectly/i.test(document.querySelector('[data-tool-slug="checksum-generator"]')?.textContent || ''),
    { timeout: 5000 }
  );
  assert.match(await checksum.innerText(), /Checksums match perfectly/i, 'Checksum verifier should confirm a matching SHA-256 digest.');

  // Search 2.0: unified global search, keyboard, scopes, fallback, destinations and directory coverage.
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  const heroSearchInput = page.getByRole('combobox', { name: 'NOVA Visual Finder search' });
  await heroSearchInput.waitFor({ state: 'visible' });
  await heroSearchInput.focus();
  await page.keyboard.press('Control+k');
  const globalDialog = page.getByRole('dialog', { name: 'Search NOVA Tools' });
  await globalDialog.waitFor({ state: 'visible' });
  const globalInput = page.locator('#nova-global-search-input');
  await page.waitForFunction(
    () => document.activeElement?.id === 'nova-global-search-input',
    { timeout: 3000 }
  );
  assert.equal(await globalInput.evaluate((el) => document.activeElement === el), true,
    'Global search should focus its input when opened with the keyboard shortcut.');
  assert.ok(await globalDialog.locator('[role=option]').count() > 0,
    'Empty global search should show real popular and featured tools.');
  await globalInput.fill('file studio');
  await globalDialog.getByRole('option', { name: /File Studio/i }).first().waitFor({ state: 'visible' });
  assert.match(await globalDialog.locator('[role=option]').first().innerText(), /File Studio/,
    'File Studio should be the first global result for its own name.');
  const firstOptionId = await globalInput.getAttribute('aria-activedescendant');
  await page.keyboard.press('ArrowDown');
  const nextOptionId = await globalInput.getAttribute('aria-activedescendant');
  assert.ok(firstOptionId && nextOptionId && firstOptionId !== nextOptionId,
    'Arrow keys should move the active global search option.');
  await globalDialog.getByRole('button', { name: 'Image Studio', exact: true }).click();
  await globalInput.fill('image');
  await page.waitForFunction(
    () => {
      const badges = Array.from(document.querySelectorAll('.nova-search-dialog [role=option] .nova-search-result-badge'));
      return badges.length > 0 && badges.slice(0, 8).every((badge) => (badge.textContent || '').trim() === 'Image Studio');
    },
    { timeout: 3000 }
  );
  const scopeBadges = await globalDialog.locator('[role=option] .nova-search-result-badge').allInnerTexts();
  assert.ok(scopeBadges.length > 0 && scopeBadges.slice(0, 8).every((badge) => badge.trim() === 'Image Studio'),
    'The suite filter should show only tools from the chosen suite.');
  await globalInput.fill('json formatter');
  await globalDialog.getByRole('heading', { name: 'No matches in Image Studio' }).waitFor({ state: 'visible' });
  await globalDialog.getByRole('button', { name: 'Search all categories' }).click();
  await globalDialog.locator('[role=option]').first().waitFor({ state: 'visible' });
  assert.match(await globalDialog.locator('[role=option] .nova-search-result-title').first().innerText(), /JSON Formatter/i,
    'Global search should offer matching tools from other categories instead of hiding them.');
  await globalInput.fill('zzzzqqqxxyy');
  await globalDialog.getByRole('heading', { name: /No exact matches for/ }).waitFor({ state: 'visible' });
  assert.ok(await globalDialog.locator('[role=option]').count() > 0,
    'An unmatched global query should suggest real nearby tools.');
  await globalInput.fill('file studio');
  await globalDialog.getByRole('option', { name: /File Studio/i }).first().click();
  await page.waitForURL('**/file-studio');
  assert.ok((await page.locator('h1').first().innerText()).length > 0,
    'Opening a destination from global search should load its real page.');

  // The tool directory searches all suites while a query is active, and supports ?q= deep links.
  await page.goto(`${baseUrl}/tools?suite=image`, { waitUntil: 'domcontentloaded' });
  const directorySearch = page.getByRole('searchbox', { name: 'Search tools by name, task or keyword' });
  await directorySearch.fill('json formatter');
  await page.getByRole('heading', { name: /JSON Formatter/i }).first().waitFor({ state: 'visible' });
  assert.match(await page.locator('body').innerText(), /Searching all suites/,
    'Directory search should explain that search runs across all suites.');
  await page.goto(`${baseUrl}/tools?q=word%20counter`, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.getByRole('searchbox', { name: 'Search tools by name, task or keyword' }).inputValue(), 'word counter',
    'The directory should restore a search query from the ?q= URL parameter.');
  await page.getByRole('heading', { name: /Word Counter/i }).first().waitFor({ state: 'visible' });
  console.log('Search 2.0 browser checks passed: keyboard, scopes, fallback, destinations and directory coverage.');

  // Mobile smoke: key workspaces must not create horizontal document overflow.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await installEvaluateNameShim(mobile);
  await mockOptionalAdminApis(mobile);
  await mobile.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  const mobileNav = mobile.getByRole('navigation', { name: 'Mobile navigation' });
  const quickAccessLink = mobileNav.getByRole('button', { name: /Saved tools/i });
  await quickAccessLink.waitFor({ state: 'visible' });
  assert.equal(await mobileNav.getByRole('button').count(), 6,
    'Mobile navigation should show six compact destinations including Quick Access.');
  await quickAccessLink.click();
  await mobile.waitForURL('**/favorites');
  await mobile.getByRole('heading', { name: 'Favorite Tools' }).waitFor({ state: 'visible' });
  const quickNavOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(quickNavOverflow <= 2, `Quick Access navigation caused horizontal overflow of ${quickNavOverflow}px.`);
  console.log('Mobile Quick Access navigation passed at 390px width.');

  // Mobile Search 2.0: full-width input, scrollable filters, readable cards and a safe close button.
  const mobileSearchButton = mobile.locator('button[aria-label="Search tools"]:visible').first();
  const mobileSearchButtonBox = await mobileSearchButton.boundingBox();
  assert.ok(mobileSearchButtonBox && mobileSearchButtonBox.width >= 40 && mobileSearchButtonBox.height >= 40,
    'The mobile search trigger should be a comfortable touch target.');
  await mobileSearchButton.click();
  const mobileSearchDialog = mobile.getByRole('dialog', { name: 'Search NOVA Tools' });
  await mobileSearchDialog.waitFor({ state: 'visible' });
  const mobileGlobalInput = mobile.locator('#nova-global-search-input');
  await mobile.waitForFunction(
    () => document.activeElement?.id === 'nova-global-search-input',
    { timeout: 3000 }
  );
  assert.equal(await mobileGlobalInput.evaluate((el) => document.activeElement === el), true,
    'Mobile search should focus its input on open.');
  const mobileSearchMetrics = await mobile.evaluate(() => {
    const dialog = document.querySelector('.nova-search-dialog');
    const input = document.querySelector('#nova-global-search-input');
    const filters = document.querySelector('.nova-search-filters');
    const dialogRect = dialog?.getBoundingClientRect();
    const inputRect = input?.getBoundingClientRect();
    return {
      dialogWidth: dialogRect?.width || 0,
      inputWidth: inputRect?.width || 0,
      filtersScrollable: Boolean(filters && filters.scrollWidth > filters.clientWidth + 2),
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  assert.ok(mobileSearchMetrics.dialogWidth >= 380, `Mobile search dialog should fill the screen width, got ${mobileSearchMetrics.dialogWidth}px.`);
  assert.ok(mobileSearchMetrics.inputWidth >= 220, `Mobile search input should use the available width, got ${mobileSearchMetrics.inputWidth}px.`);
  assert.equal(mobileSearchMetrics.filtersScrollable, true, 'Mobile category filters should scroll horizontally.');
  assert.ok(mobileSearchMetrics.pageOverflow <= 2, 'Opening mobile search should not create horizontal page overflow.');
  await mobileGlobalInput.fill('photo');
  await mobile.waitForFunction(
    () => {
      const options = Array.from(document.querySelectorAll('.nova-search-dialog [role=option]'));
      return options.length > 0 && options.some((option) => /photo/i.test(option.textContent || ''));
    },
    { timeout: 3000 }
  );
  const mobileCardMetrics = await mobile.evaluate(() => {
    const options = Array.from(document.querySelectorAll('.nova-search-dialog [role=option]'));
    const title = options[0]?.querySelector('.nova-search-result-title');
    return {
      count: options.length,
      minTitleWidth: Math.min(...options.map((option) => option.querySelector('.nova-search-result-title')?.getBoundingClientRect().width || 999)),
      minOptionHeight: Math.min(...options.map((option) => option.getBoundingClientRect().height)),
      titleFontSize: title ? parseFloat(getComputedStyle(title).fontSize) : 0,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  assert.ok(mobileCardMetrics.count > 0, 'Mobile search should show result cards.');
  assert.ok(mobileCardMetrics.minTitleWidth >= 100, 'Mobile result titles should not wrap one letter per line.');
  assert.ok(mobileCardMetrics.minOptionHeight >= 44, 'Mobile search results should be comfortable touch targets.');
  assert.ok(mobileCardMetrics.titleFontSize >= 15, 'Mobile result titles should remain readable.');
  assert.ok(mobileCardMetrics.pageOverflow <= 2, 'Mobile search results should not create horizontal overflow.');
  await mobileGlobalInput.fill('zzzzqqqxxyy');
  await mobileSearchDialog.getByRole('heading', { name: /No exact matches for/ }).waitFor({ state: 'visible' });
  await mobileSearchDialog.locator('.nova-search-close').click();
  await mobileSearchDialog.waitFor({ state: 'hidden' });
  assert.ok((await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 2,
    'Closing mobile search should restore a layout without horizontal overflow.');
  console.log('Mobile Search 2.0 checks passed at 390px width.');

  for (const tool of TOOLS_DATA) {
    const route = `/tools/${tool.slug}`;
    await mobile.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
    await mobile.waitForSelector(`[data-tool-slug="${tool.slug}"]`);
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Horizontal overflow of ${overflow}px on ${route}`);
    assert.equal(await mobile.locator('[data-tool-page-header] h1').innerText(), tool.name, `Mobile header mismatch on ${route}`);
    assert.ok(await mobile.locator('[data-tool-slug]').getAttribute('data-tool-profile'), `Missing mobile UI profile on ${route}`);
  }
  console.log(`Mobile layout smoke passed: all ${TOOLS_DATA.length} tool routes at 390px width with shared header and profile.`);

  assert.deepEqual(pageErrors, [], `Unexpected browser runtime errors: ${pageErrors.join(' | ')}`);
  console.log('Browser functional tests passed: password generation, encryption round-trip, file hash, PDF rotation, PDF merge order, image-to-PDF, and mobile layout.');
}

try {
  await run();
} catch (error) {
  const details = (error instanceof Error ? error.stack || error.message : String(error))
    .replace(/\r?\n/g, ' | ')
    .slice(0, 900);
  console.error(`::error title=Browser test failure::${details}`);
  throw error;
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
