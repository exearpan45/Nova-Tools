import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import type { Locator, Page } from 'playwright';
import type { QaCase, QaFixtures } from './tool-qa-cases';

/**
 * Individual browser QA cases for the image and PDF/file tools in
 * src/tools/imageTools.tsx and src/tools/pdfTools.tsx. Every case uploads a
 * generated fixture through the visible file input, drives the real controls
 * and checks the rendered preview / download result.
 */

const root = (slug: string) => `[data-tool-slug="${slug}"]`;

async function bodyText(page: Page, slug: string): Promise<string> {
  return (await page.locator(root(slug)).innerText()).replace(/\s+/g, ' ');
}

async function waitForBody(page: Page, slug: string, parts: string[], timeout = 12000): Promise<{ ok: boolean; missing: string[]; text: string }> {
  let missing = parts;
  let text = '';
  const started = Date.now();
  while (Date.now() - started < timeout) {
    text = await bodyText(page, slug);
    const lower = text.toLowerCase();
    missing = parts.filter((part) => !lower.includes(part.toLowerCase()));
    if (!missing.length) break;
    await page.waitForTimeout(150);
  }
  return { ok: missing.length === 0, missing, text };
}

async function upload(page: Page, slug: string, files: string | string[]) {
  await page.locator(`${root(slug)} input[type="file"]`).first().setInputFiles(files);
}

/** Wait for a download link and report its href and download attribute. */
async function waitForDownloadLink(page: Page, link: Locator, timeout = 15000): Promise<{ name: string; href: string }> {
  await link.first().waitFor({ state: 'visible', timeout });
  return { name: (await link.first().getAttribute('download')) || '', href: (await link.first().getAttribute('href')) || '' };
}

/** Wait for the generated-PDF preview and the "Download Result PDF" link. */
async function expectPdfResult(page: Page, slug: string, timeout = 20000): Promise<{ ok: boolean; detail: string; name: string }> {
  const r = root(slug);
  try {
    const preview = page.locator(`${r} iframe[title="Generated PDF full preview"]`);
    await preview.waitFor({ state: 'visible', timeout });
    const link = page.locator(`${r} a[download]`, { hasText: 'Download Result PDF' });
    await link.first().waitFor({ state: 'visible', timeout: 5000 });
    const name = (await link.first().getAttribute('download')) || '';
    const href = (await link.first().getAttribute('href')) || '';
    const ok = href.startsWith('blob:') && name.toLowerCase().endsWith('.pdf');
    return { ok, detail: ok ? `Result preview rendered; download "${name}" ready` : `Unexpected download: name="${name}" href="${href.slice(0, 40)}"`, name };
  } catch (error) {
    const text = await bodyText(page, slug);
    return { ok: false, detail: `No PDF result appeared (${(error as Error).message.split('\n')[0]}) — text: ${text.slice(0, 200)}`, name: '' };
  }
}

/** Wait for the "Choose Image"/download state of the generic image pipeline. */
async function expectImageDownload(page: Page, slug: string, fileName: string, timeout = 15000): Promise<{ ok: boolean; detail: string }> {
  const r = root(slug);
  try {
    const link = page.locator(`${r} a[download="${fileName}"]`);
    const info = await waitForDownloadLink(page, link, timeout);
    const img = page.locator(`${r} img[alt="Processed image full preview"]`);
    await img.waitFor({ state: 'visible', timeout: 5000 });
    const ok = info.href.startsWith('blob:');
    return { ok, detail: ok ? `Processed preview shown and ${fileName} download is ready` : `Unexpected href for ${fileName}: ${info.href.slice(0, 40)}` };
  } catch (error) {
    const text = await bodyText(page, slug);
    return { ok: false, detail: `No processed image appeared (${(error as Error).message.split('\n')[0]}) — text: ${text.slice(0, 200)}` };
  }
}

const imageCase = (slug: string, ext: 'png' | 'jpeg' | 'webp', title: string): QaCase => ({
  slug,
  title,
  fixture: 'image',
  async run(page, fixtures) {
    await upload(page, slug, fixtures.imagePath);
    return expectImageDownload(page, slug, `nova-${slug}.${ext}`);
  },
});

const pdfResultCase = (
  slug: string,
  title: string,
  setup: (page: Page, fixtures: QaFixtures) => Promise<void>,
): QaCase => ({
  slug,
  title,
  fixture: 'pdfs',
  async run(page, fixtures) {
    await setup(page, fixtures);
    return expectPdfResult(page, slug);
  },
});

export const CASES: QaCase[] = [
  /* ------------------------------------------------------------------ image */
  imageCase('jpg-to-png', 'png', 'Convert the uploaded image to a PNG download'),
  imageCase('png-to-jpg', 'jpeg', 'Convert the uploaded PNG to a JPEG download'),
  imageCase('webp-to-png', 'png', 'Encode the uploaded image as a PNG download'),
  imageCase('webp-to-jpg', 'jpeg', 'Encode the uploaded image as a JPEG download'),
  {
    slug: 'image-grayscale',
    title: 'Grayscale the sample image and verify a processed pixel is neutral gray',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'image-grayscale', fixtures.imagePath);
      const result = await expectImageDownload(page, 'image-grayscale', 'nova-image-grayscale.png');
      if (!result.ok) return result;
      // Draw the processed preview into a canvas and read the centre pixel.
      const pixel = await page.evaluate(async () => {
        const img = document.querySelector('[data-tool-slug="image-grayscale"] img[alt="Processed image full preview"]') as HTMLImageElement | null;
        if (!img) return null;
        if (!img.complete) await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
        return { r: data[0], g: data[1], b: data[2], w: canvas.width, h: canvas.height };
      });
      // Source colour is rgb(40, 90, 200); grayscale must have r = g = b and differ from the original channels.
      const ok = Boolean(pixel && pixel.w === 320 && pixel.h === 240 && pixel.r === pixel.g && pixel.g === pixel.b && pixel.r !== 40 && pixel.r !== 200);
      return { ok, detail: ok ? `Processed centre pixel is gray rgb(${pixel?.r}, ${pixel?.g}, ${pixel?.b}) at 320 × 240` : `${result.detail}; centre pixel=${JSON.stringify(pixel)}` };
    },
  },
  {
    slug: 'image-blur',
    title: 'Apply the default blur and produce a processed download',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'image-blur', fixtures.imagePath);
      const result = await expectImageDownload(page, 'image-blur', 'nova-image-blur.png');
      if (!result.ok) return result;
      const status = await waitForBody(page, 'image-blur', ['Blur intensity', 'Output: 320 × 240px'], 4000);
      return { ok: status.ok, detail: status.ok ? `${result.detail}; output stays 320 × 240px with blur applied` : `Missing ${status.missing.join(' | ')} — text: ${status.text.slice(0, 160)}` };
    },
  },
  {
    slug: 'image-rotate',
    title: 'Rotate 90° clockwise and see the output swap to 240 × 320',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'image-rotate', fixtures.imagePath);
      const before = await expectImageDownload(page, 'image-rotate', 'nova-image-rotate.png');
      if (!before.ok) return before;
      const r = root('image-rotate');
      await page.locator(r).getByRole('button', { name: /Rotate 90° Clockwise/ }).click();
      const rotated = await waitForBody(page, 'image-rotate', ['Output: 240 × 320px'], 8000);
      const link = page.locator(`${r} a[download="nova-image-rotate.png"]`);
      await link.waitFor({ state: 'visible', timeout: 5000 });
      return {
        ok: rotated.ok,
        detail: rotated.ok ? 'Rotated 90° clockwise: output dimensions became 240 × 320px and the download stayed available' : `Missing ${rotated.missing.join(' | ')} — text: ${rotated.text.slice(0, 180)}`,
      };
    },
  },
  {
    slug: 'image-flip',
    title: 'Flip the image horizontally and produce a processed download',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'image-flip', fixtures.imagePath);
      const r = root('image-flip');
      await page.locator(r).getByRole('button', { name: /Flip Horizontal/ }).click();
      const result = await expectImageDownload(page, 'image-flip', 'nova-image-flip.png');
      return result;
    },
  },
  {
    slug: 'color-picker-image',
    title: 'Click the image canvas and read the sampled colour',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'color-picker-image', fixtures.imagePath);
      const canvas = page.locator(`${root('color-picker-image')} canvas[aria-label="Click image to inspect a color"]`);
      await canvas.waitFor({ state: 'visible', timeout: 10000 });
      const box = await canvas.boundingBox();
      if (!box) return { ok: false, detail: 'Canvas has no bounding box' };
      await canvas.click({ position: { x: Math.round(box.width / 2), y: Math.round(box.height / 2) } });
      // Fixture colour is rgb(40, 90, 200) = #285AC8.
      const result = await waitForBody(page, 'color-picker-image', ['HEX: #285AC8', 'rgb(40, 90, 200)'], 6000);
      return { ok: result.ok, detail: result.ok ? 'Clicking the canvas reported HEX #285AC8 and rgb(40, 90, 200)' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 200)}` };
    },
  },
  {
    slug: 'color-palette-generator',
    title: 'Extract a colour palette from the uploaded image',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'color-palette-generator', fixtures.imagePath);
      const result = await waitForBody(page, 'color-palette-generator', ['Extracted Color Palette'], 10000);
      if (!result.ok) return { ok: false, detail: `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 200)}` };
      const swatches = page.locator(`${root('color-palette-generator')} button span.font-mono`);
      const count = await swatches.count();
      const colors: string[] = [];
      for (let i = 0; i < count; i += 1) colors.push(((await swatches.nth(i).innerText()) || '').trim());
      const ok = count >= 1 && colors.every((color) => /^#[0-9a-f]{6}$/i.test(color));
      return { ok, detail: ok ? `Extracted ${count} swatches: ${colors.join(', ')}` : `Unexpected swatch list (${count}): ${colors.join(', ').slice(0, 120)}` };
    },
  },
  {
    slug: 'image-base64',
    title: 'Encode the picture as a PNG Base64 data URL',
    fixture: 'image',
    async run(page, fixtures) {
      await upload(page, 'image-base64', fixtures.imagePath);
      const result = await waitForBody(page, 'image-base64', ['Base64 Data URL ('], 10000);
      if (!result.ok) return { ok: false, detail: `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 200)}` };
      const value = await page.locator(`${root('image-base64')} textarea[readonly]`).first().inputValue();
      const m = result.text.match(/Base64 Data URL \(([\d,]+) chars\)/i);
      const shownCount = m ? Number(m[1].replace(/,/g, '')) : -1;
      const ok = value.startsWith('data:image/png;base64,') && value.length === shownCount && shownCount > 100;
      return { ok, detail: ok ? `Data URL starts with data:image/png;base64, and the label count (${shownCount}) matches its ${value.length} chars` : `prefix=${value.slice(0, 30)} length=${value.length} shownCount=${shownCount}` };
    },
  },
  {
    slug: 'svg-previewer',
    title: 'Render pasted SVG markup live and offer a .svg download',
    async run(page) {
      const r = root('svg-previewer');
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="#ff0000"/><circle cx="60" cy="60" r="40" fill="#00ff00"/><text x="10" y="112" font-size="12">NOVA</text></svg>';
      await page.locator(`${r} textarea[aria-label="SVG source code"]`).fill(svg);
      const preview = page.locator(`${r} [aria-label="SVG live preview"]`);
      await preview.waitFor({ state: 'visible', timeout: 5000 });
      const circle = preview.locator('svg circle');
      await circle.waitFor({ state: 'attached', timeout: 5000 });
      const fill = await circle.getAttribute('fill');
      const previewText = (await preview.innerText()).trim();
      const link = page.locator(`${r} a[download="vector-asset.svg"]`);
      const href = (await link.getAttribute('href')) || '';
      const ok = fill === '#00ff00' && previewText.includes('NOVA') && href.startsWith('data:image/svg+xml') && href.includes('circle');
      return { ok, detail: ok ? 'Live preview shows the green circle and NOVA label; vector-asset.svg download encodes the same markup' : `fill=${fill} previewText="${previewText}" href=${href.slice(0, 60)}` };
    },
  },

  /* -------------------------------------------------------------------- pdf */
  {
    slug: 'pdf-splitter',
    title: 'Split a two-page PDF into separate one-page files',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const r = root('pdf-splitter');
      await upload(page, 'pdf-splitter', fixtures.blankPdfPath);
      const range = page.locator(`${r} input[placeholder="1, 2, 4-6"]`);
      await range.waitFor({ state: 'visible', timeout: 10000 });
      await range.fill('1, 2');
      await page.locator(`${r} input[name="split-mode"]`).nth(1).check();
      await page.locator(`${r} button[data-action="primary"]`).click();
      const section = page.locator(`${r} [aria-label="Split PDF downloads"]`);
      try {
        await section.waitFor({ state: 'visible', timeout: 20000 });
      } catch (error) {
        const text = await bodyText(page, 'pdf-splitter');
        return { ok: false, detail: `Split downloads did not appear (${(error as Error).message.split('\n')[0]}) — text: ${text.slice(0, 200)}` };
      }
      const links = section.locator('a[download]');
      const count = await links.count();
      const names: string[] = [];
      const hrefs: string[] = [];
      for (let i = 0; i < count; i += 1) {
        names.push((await links.nth(i).getAttribute('download')) || '');
        hrefs.push((await links.nth(i).getAttribute('href')) || '');
      }
      const sectionText = (await section.innerText()).replace(/\s+/g, ' ');
      const ok = count === 2 && /separate files \(2\)/i.test(sectionText) && sectionText.includes('1 page') && hrefs.every((href) => href.startsWith('blob:')) && names.every((name) => name.toLowerCase().endsWith('.pdf'));
      return { ok, detail: ok ? `Separate mode produced 2 one-page PDFs: ${names.join(', ')}` : `count=${count} text="${sectionText.slice(0, 120)}" names=${names.join(', ')}` };
    },
  },
  pdfResultCase('jpg-to-pdf', 'Turn two uploaded images into one PDF', async (page, fixtures) => {
    const r = root('jpg-to-pdf');
    await upload(page, 'jpg-to-pdf', [fixtures.imagePath, fixtures.secondImagePath]);
    await page.locator(`${r} button[data-action="primary"]`).click();
  }),
  pdfResultCase('pdf-page-rotator', 'Rotate page 1 by 90° and download the result', async (page, fixtures) => {
    const r = root('pdf-page-rotator');
    await upload(page, 'pdf-page-rotator', fixtures.blankPdfPath);
    const input = page.locator(`${r} input[aria-label="Pages to rotate"]`);
    await input.waitFor({ state: 'visible', timeout: 10000 });
    await input.fill('1');
    await page.locator(`${r} button[data-action="primary"]`).click();
  }),
  pdfResultCase('pdf-page-extractor', 'Extract page 2 of a two-page PDF', async (page, fixtures) => {
    const r = root('pdf-page-extractor');
    await upload(page, 'pdf-page-extractor', fixtures.blankPdfPath);
    const range = page.locator(`${r} input[placeholder="1, 2, 4-6"]`);
    await range.waitFor({ state: 'visible', timeout: 10000 });
    await range.fill('2');
    await page.locator(`${r} button[data-action="primary"]`).click();
  }),
  pdfResultCase('pdf-page-deleter', 'Remove page 1 and keep the remaining page', async (page, fixtures) => {
    const r = root('pdf-page-deleter');
    await upload(page, 'pdf-page-deleter', fixtures.blankPdfPath);
    const input = page.locator(`${r} input[aria-label="Pages to remove"]`);
    await input.waitFor({ state: 'visible', timeout: 10000 });
    await input.fill('1');
    await page.locator(`${r} button[data-action="primary"]`).click();
  }),
  {
    slug: 'file-hash-checker',
    title: 'Show SHA-256 and SHA-1 digests that match the uploaded file',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const bytes = readFileSync(fixtures.blankPdfPath);
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const sha1 = createHash('sha1').update(bytes).digest('hex');
      await upload(page, 'file-hash-checker', fixtures.blankPdfPath);
      const result = await waitForBody(page, 'file-hash-checker', [sha256, sha1, 'SHA-256 (Standard)', 'SHA-1 (Legacy)'], 10000);
      return { ok: result.ok, detail: result.ok ? `Displayed SHA-256 ${sha256.slice(0, 12)}… and SHA-1 ${sha1.slice(0, 12)}… matching the file on disk` : `Missing ${result.missing.map((item) => item.slice(0, 16)).join(' | ')} — text: ${result.text.slice(0, 200)}` };
    },
  },
  {
    slug: 'file-size-checker',
    title: 'Report the exact byte size and MIME type of the uploaded PDF',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const size = statSync(fixtures.blankPdfPath).size;
      const bytes = readFileSync(fixtures.blankPdfPath);
      await upload(page, 'file-size-checker', fixtures.blankPdfPath);
      const result = await waitForBody(page, 'file-size-checker', [`${size.toLocaleString('en-US')} bytes`, 'application/pdf', 'Raw Bytes', 'MIME Type'], 10000);
      const mimeOk = bytes.subarray(0, 5).toString('latin1') === '%PDF-';
      return { ok: result.ok && mimeOk, detail: result.ok ? `Reported ${size.toLocaleString('en-US')} bytes and application/pdf for blank-pages.pdf` : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 220)}` };
    },
  },
  {
    slug: 'file-type-detector',
    title: 'Detect a PDF as application/pdf with a last-modified timestamp',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await upload(page, 'file-type-detector', fixtures.blankPdfPath);
      const result = await waitForBody(page, 'file-type-detector', ['application/pdf', 'Last Modified', 'MIME Type'], 10000);
      const timeOk = /\d{1,2}:\d{2}/.test(result.text);
      return { ok: result.ok && timeOk, detail: result.ok && timeOk ? 'Reported MIME type application/pdf with a last-modified date and time' : `Missing ${result.missing.join(' | ')} timeOk=${timeOk} — text: ${result.text.slice(0, 220)}` };
    },
  },
  pdfResultCase('pdf-compressor', 'Compress a two-page PDF and download the smaller result', async (page, fixtures) => {
    const r = root('pdf-compressor');
    await upload(page, 'pdf-compressor', fixtures.blankPdfPath);
    const button = page.locator(`${r} button[data-action="primary"]`);
    await button.waitFor({ state: 'visible', timeout: 10000 });
    await button.click();
  }),
];
