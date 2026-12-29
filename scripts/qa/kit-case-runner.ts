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
      const expectClockFree = clockNeutral(entry.expect);
      const shownClockFree = clockNeutral(shown);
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
      // Clock-derived fragments ("next runs" for cron, "Target date" for savings goals) are recorded
      // when the table is generated and legitimately change with the wall clock, so compare them as
      // placeholders while every other character still has to match the recorded compute() output.
      if (shownClockFree.startsWith(expectClockFree) && shownClockFree.length >= expectClockFree.length) {
        return { ok: true, detail: `Output matched compute() result (${entry.length} chars; clock-derived dates compared as placeholders)` };
      }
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

async function statusText(page: Page, slug: string): Promise<string> {
  return page.locator(`${root(slug)} [role="status"]`).evaluateAll((nodes) =>
    nodes.map((node) => (node.textContent || '').trim()).filter(Boolean).sort((a, b) => b.length - a.length)[0] || '');
}

export function pdfFileCase(slug: string): QaCase {
  const configs: Record<string, { title: string; fields: Record<string, string>; expect: string[]; downloadSuffix?: string }> = {
    'pdf-page-numberer': {
      title: 'Number both pages starting at 3 and download the stamped PDF',
      fields: { pages: '', pattern: 'Page {n} of {total}', start: '3', step: '1', margin: '10', size: '11' },
      expect: ['Added 2 page numbers', '"Page 3 of 2"', '"Page 4 of 2"', 'The original PDF was not changed.'],
      downloadSuffix: '-numbered.pdf',
    },
    'pdf-bates-numberer': {
      title: 'Apply NOVA-0007 and NOVA-0008 Bates numbers and download the stamped PDF',
      fields: { pages: '', prefix: 'NOVA-', suffix: '', start: '7', digits: '4', step: '1', margin: '10', size: '11' },
      expect: ['Added 2 Bates numbers', '"NOVA-0007"', '"NOVA-0008"', 'The original PDF was not changed.'],
      downloadSuffix: '-bates.pdf',
    },
    'pdf-page-size-report': {
      title: 'Report the page sizes of a two-page PDF',
      fields: {},
      expect: ['Pages: 2 · Distinct sizes: 1', '105.8 × 70.6 mm (300 × 200 pt)', 'Custom', 'landscape', 'Page 2: 105.8 × 70.6 mm (300 × 200 pt)'],
    },
  };
  const config = configs[slug];
  if (!config) throw new Error(`No file case configured for ${slug}`);
  return {
    slug,
    title: config.title,
    fixture: 'pdfs',
    async run(page, fixtures: QaFixtures) {
      const r = root(slug);
      await page.locator(`#lab-file-${slug}`).setInputFiles(fixtures.blankPdfPath);
      if (!config.downloadSuffix) {
        const alert = page.locator(`${r} [role="alert"]`);
        const report = page.locator(`${r} [aria-label="Result report"]`);
        await Promise.race([
          report.waitFor({ state: 'visible', timeout: 20000 }),
          alert.waitFor({ state: 'visible', timeout: 20000 }),
        ]);
        if (await alert.count()) return { ok: false, detail: `Error: ${(await alert.first().innerText()).trim().slice(0, 180)}` };
        const output = normalize(await page.locator(`${r} [data-action="output"]`).first().innerText());
        const missing = config.expect.filter((part) => !output.includes(part));
        const verified = (await report.getAttribute('data-verified-pages')) || '';
        const ok = missing.length === 0 && verified === '2';
        return {
          ok,
          detail: ok
            ? `Report: ${output.split('\n')[0].slice(0, 100)} · verified pages ${verified}`
            : `Output: ${output.replace(/\n/g, ' ').slice(0, 160)} · verified=${verified} · missing=${missing.join('|')}`,
        };
      }

      // Page Numberer / Bates Numberer: first wait for the page analysis that
      // reveals the form, then enter values, run, and check the download link.
      const analysisAlert = page.locator(`${r} [role="alert"]`);
      await Promise.race([
        page.locator(`#lab-${slug}-pages`).waitFor({ state: 'visible', timeout: 20000 }),
        analysisAlert.waitFor({ state: 'visible', timeout: 20000 }),
      ]);
      if (await analysisAlert.count()) return { ok: false, detail: `Analysis error: ${(await analysisAlert.first().innerText()).trim().slice(0, 180)}` };
      for (const [key, value] of Object.entries(config.fields)) {
        const field = page.locator(`#lab-${slug}-${key}`);
        const tag = await field.evaluate((node) => node.tagName);
        if (tag === 'SELECT') await field.selectOption(value);
        else await field.fill(value);
      }
      await page.locator(`${r} [data-action="primary"]`).click();
      const alert = page.locator(`${r} [role="alert"]`);
      const report = page.locator(`${r} [aria-label="Result report"]`);
      await Promise.race([
        report.waitFor({ state: 'visible', timeout: 30000 }),
        alert.waitFor({ state: 'visible', timeout: 30000 }),
      ]);
      if (await alert.count()) return { ok: false, detail: `Error: ${(await alert.first().innerText()).trim().slice(0, 180)}` };
      const status = await statusText(page, slug);
      const output = normalize(await page.locator(`${r} [data-action="output"]`).first().innerText());
      const link = page.locator(`${r} a[data-action="download"]`).first();
      const linkCount = await link.count();
      const name = linkCount ? (await link.getAttribute('download')) || '' : '';
      const href = linkCount ? (await link.getAttribute('href')) || '' : '';
      const missing = config.expect.filter((part) => !status.includes(part) && !output.includes(part));
      const downloadOk = name.endsWith(config.downloadSuffix) && href.startsWith('blob:');
      const verified = (await report.getAttribute('data-verified-pages')) || '';
      const ok = missing.length === 0 && downloadOk && verified === '2';
      return {
        ok,
        detail: ok
          ? `Status: ${status.slice(0, 100)} · download ${name} · verified pages ${verified}`
          : `Status: ${status.slice(0, 140)} · download=${name || '(none)'} href=${href.slice(0, 24)} · verified=${verified} · missing=${missing.join('|')}`,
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

/** Replaces wall-clock fragments ("2026-12-29 09:15 Tue", "February 2029") so recorded QA tables stay valid. */
export function clockNeutral(value: string): string {
  return value
    .replace(/\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?: \w{3})?)?/g, '<date>')
    .replace(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/g, '<month-year>');
}
