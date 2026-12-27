import type { Page } from 'playwright';
import type { QaCase, QaFixtures } from './tool-qa-cases';
import { KIT_CASE_DATA, KIT_VARIABLE_SLACK } from './kit-case-data';

/**
 * Browser cases for KitRunner tools (NOVA Kit + NOVA Lab).
 *
 * Each tool gets its own case built from scripts/qa/kit-case-data.ts: the case
 * types that tool's inputs into the real form, presses "Run tool", and compares
 * the rendered output with what the tool's compute() function returned when the
 * table was generated.
 */

const root = (slug: string) => `[data-tool-slug="${slug}"]`;
const normalize = (value: string) => value.replace(/\r\n/g, '\n').trimEnd();

export function kitCase(slug: string): QaCase {
  const entry = KIT_CASE_DATA[slug];
  if (!entry) throw new Error(`kit-case-data has no entry for ${slug}`);
  return {
    slug,
    title: entry.title,
    async run(page) {
      const r = root(slug);
      for (const [key, value] of Object.entries(entry.inputs)) {
        const field = page.locator(`${r} #kit-${key}`);
        const kind = await field.evaluate((node) => {
          const el = node as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
          if (el.tagName === 'SELECT') return 'select';
          if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox') return 'checkbox';
          return 'fill';
        });
        if (kind === 'checkbox') await field.setChecked(value === 'true');
        else if (kind === 'select') await field.selectOption(value);
        else await field.fill(value);
      }
      await page.locator(r).getByRole('button', { name: 'Run tool', exact: true }).click();
      const errorNotice = page.locator(`${r} .nova-tool-notice--error`);
      const out = page.locator(`${r} [data-action="output"]`).first();
      await out.waitFor({ state: 'visible', timeout: 10000 });
      if (await errorNotice.count()) {
        return { ok: false, detail: `Tool reported an error: ${(await errorNotice.first().innerText()).slice(0, 120)}` };
      }
      const shown = normalize(await out.innerText());
      if (entry.variable) {
        // Random generators: the output cannot equal a recorded string. Check the
        // deterministic tail (entropy note, labels) and a tolerant length window.
        const { suffix, minLength, maxLength } = entry.variable;
        const suffixOk = suffix ? shown.endsWith(suffix) : shown.length > 0;
        const lengthOk = shown.length >= Math.max(1, minLength - KIT_VARIABLE_SLACK) && shown.length <= maxLength + KIT_VARIABLE_SLACK;
        const ok = suffixOk && lengthOk;
        return {
          ok,
          detail: ok
            ? `Random output matched the stable ${suffix.length}-char suffix (${shown.length} chars, sampled ${minLength}–${maxLength})`
            : `Random output check failed: suffixOk=${suffixOk} length=${shown.length} sampled=${minLength}–${maxLength} tail="${shown.slice(-80)}"`,
        };
      }
      const ok = shown.length === entry.length && shown.startsWith(entry.expect);
      if (ok) return { ok: true, detail: `Output matched compute() result (${entry.length} chars)` };
      return {
        ok: false,
        detail: `Expected ${entry.length} chars starting "${entry.expect.slice(0, 60)}" but got ${shown.length} chars starting "${shown.slice(0, 60)}"`,
      };
    },
  };
}

export function casesFor(slugs: string[]): QaCase[] {
  return slugs.map((slug) => kitCase(slug));
}

/* -------------------------------------------------------------------------- */
/* Lab file-upload tools                                                      */
/* -------------------------------------------------------------------------- */

async function runLabFile(page: Page, slug: string, filePath: string, fields: Record<string, string>) {
  const r = root(slug);
  await page.locator(`#lab-file-${slug}`).setInputFiles(filePath);
  for (const [key, value] of Object.entries(fields)) {
    const field = page.locator(`#lab-${slug}-${key}`);
    const tag = await field.evaluate((node) => node.tagName);
    if (tag === 'SELECT') await field.selectOption(value);
    else await field.fill(value);
  }
  await page.locator(r).getByRole('button', { name: 'Run tool', exact: true }).click();
}

async function readLabResult(page: Page, slug: string) {
  const r = root(slug);
  const error = page.locator(`${r} [role="alert"]`);
  const status = page.locator(`${r} [role="status"]`);
  await Promise.race([
    status.waitFor({ state: 'visible', timeout: 15000 }),
    error.waitFor({ state: 'visible', timeout: 15000 }),
  ]);
  if (await error.count()) {
    return { message: '', download: null as { name: string; href: string } | null, error: (await error.first().innerText()).trim() };
  }
  const message = normalize(await page.locator(`${r} [role="status"] pre[data-action="output"]`).innerText());
  const link = page.locator(`${r} [role="status"] a[download]`);
  const download = (await link.count())
    ? { name: (await link.first().getAttribute('download')) || '', href: (await link.first().getAttribute('href')) || '' }
    : null;
  return { message, download, error: '' };
}

export function pdfFileCase(slug: string): QaCase {
  const configs: Record<string, { title: string; fields: Record<string, string>; expect: string[]; download?: string }> = {
    'pdf-page-numberer': {
      title: 'Number both pages starting at 3 and download the stamped PDF',
      fields: { start: '3' },
      expect: ['Added labels to 2 pages.'],
      download: 'pdf-page-numberer.pdf',
    },
    'pdf-bates-numberer': {
      title: 'Apply NOVA-0007 Bates numbers to both pages',
      fields: { prefix: 'NOVA-', start: '7', digits: '4' },
      expect: ['Added labels to 2 pages.'],
      download: 'pdf-bates-numberer.pdf',
    },
    'pdf-page-size-report': {
      title: 'Report the page sizes of a two-page PDF',
      fields: {},
      expect: ['2 pages', 'Page 1: 105.8 × 70.6 mm, landscape', 'Page 2: 105.8 × 70.6 mm, landscape'],
    },
  };
  const config = configs[slug];
  if (!config) throw new Error(`No file case configured for ${slug}`);
  return {
    slug,
    title: config.title,
    fixture: 'pdfs',
    async run(page, fixtures: QaFixtures) {
      await runLabFile(page, slug, fixtures.blankPdfPath, config.fields);
      const result = await readLabResult(page, slug);
      if (result.error) return { ok: false, detail: `Error: ${result.error}` };
      const missing = config.expect.filter((part) => !result.message.includes(part));
      const downloadOk = config.download
        ? Boolean(result.download && result.download.name === config.download && result.download.href.startsWith('blob:'))
        : true;
      const ok = missing.length === 0 && downloadOk;
      return {
        ok,
        detail: ok
          ? `Result: ${result.message.replace(/\n/g, ' ').slice(0, 120)}${config.download ? ` · download ${config.download}` : ''}`
          : `Message: ${result.message.replace(/\n/g, ' ').slice(0, 140)} · download=${JSON.stringify(result.download)} · missing=${missing.join('|')}`,
      };
    },
  };
}

export function imageFileCase(slug: string): QaCase {
  const configs: Record<string, { title: string; fields: Record<string, string>; expect: string[]; download: string; preview?: boolean }> = {
    'image-crop-tool': {
      title: 'Crop a 100×80 region from the 320×240 sample',
      fields: { width: '100', height: '80' },
      expect: ['Cropped 100 × 80 px from a 320 × 240 image.', 'Output: PNG'],
      download: 'cropped.png',
      preview: true,
    },
    'image-dpi-resizer': {
      title: 'Resample the sample to a 200×150 px, 100 DPI PNG',
      fields: { inches: '2', dpi: '100' },
      expect: ['Resampled to 200 × 150 px', 'The PNG now records 100 DPI, so it prints 2 inches wide.'],
      download: 'print-size.png',
    },
    'image-format-converter': {
      title: 'Convert the PNG sample to JPEG',
      fields: { format: 'image/jpeg' },
      expect: ['Converted to JPG at 320 × 240 px.'],
      download: 'converted.jpg',
    },
  };
  const config = configs[slug];
  if (!config) throw new Error(`No file case configured for ${slug}`);
  return {
    slug,
    title: config.title,
    fixture: 'image',
    async run(page, fixtures: QaFixtures) {
      await runLabFile(page, slug, fixtures.imagePath, config.fields);
      const result = await readLabResult(page, slug);
      if (result.error) return { ok: false, detail: `Error: ${result.error}` };
      const missing = config.expect.filter((part) => !result.message.includes(part));
      const downloadOk = Boolean(result.download && result.download.name === config.download && result.download.href.startsWith('blob:'));
      const previewOk = config.preview
        ? await page.locator(`${root(slug)} [role="status"] img[alt="Preview of the generated image"]`).isVisible()
        : true;
      const ok = missing.length === 0 && downloadOk && previewOk;
      return {
        ok,
        detail: ok
          ? `Result: ${result.message.replace(/\n/g, ' ').slice(0, 120)} · download ${config.download}${config.preview ? ' · preview rendered' : ''}`
          : `Message: ${result.message.replace(/\n/g, ' ').slice(0, 140)} · download=${JSON.stringify(result.download)} · preview=${previewOk} · missing=${missing.join('|')}`,
      };
    },
  };
}
