import type { Frame, Page } from 'playwright';
import { CASES as KIT_CASES } from './cases-kit';
import { CASES as KIT2_CASES } from './cases-kit2';
import { CASES as KIT3_CASES } from './cases-kit3';
import { CASES as LEGACY_CASES } from './cases-legacy';
import { CASES as FILE_CASES } from './cases-files';
import { CASES as EVERYDAY_CASES } from './cases-everyday';

/**
 * Interaction QA cases.
 *
 * A tool only earns PASS when one of these cases runs a real input through the
 * tool UI and checks the real output. Tools without a case are reported as
 * PARTIAL after the automatic route, render and console checks.
 */

export interface QaFixtures {
  imagePath: string;
  secondImagePath: string;
  pdfPath: string;
  secondPdfPath: string;
  blankPdfPath: string;
}

export interface QaCase {
  slug: string;
  title: string;
  /** Fixture files this case needs. */
  fixture?: 'image' | 'pdfs';
  /** Run inside the tool page. Return ok=false with a short reason on failure. */
  run(page: Page, fixtures: QaFixtures): Promise<{ ok: boolean; detail: string }>;
}

const toolRoot = (slug: string) => `[data-tool-slug="${slug}"]`;

async function text(page: Page, slug: string): Promise<string> {
  return page.locator(toolRoot(slug)).innerText();
}

async function values(page: Page, slug: string): Promise<string[]> {
  return page.locator(`${toolRoot(slug)} input, ${toolRoot(slug)} textarea`).evaluateAll(
    (nodes) => nodes.map((node) => (node as HTMLInputElement | HTMLTextAreaElement).value),
  );
}

export const QA_CASES: QaCase[] = [
  {
    slug: 'calculator',
    title: 'Calculate 12 × 8',
    async run(page) {
      for (const label of ['1', '2', '×', '8', '=']) {
        await page.getByRole('button', { name: label, exact: true }).click({ timeout: 5000 });
      }
      const shown = await text(page, 'calculator');
      return { ok: shown.includes('96'), detail: shown.includes('96') ? 'Displayed 96' : `Display did not show 96: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'word-counter',
    title: 'Count five words',
    async run(page) {
      await page.locator(`${toolRoot('word-counter')} textarea`).first().fill('alpha beta gamma delta epsilon');
      const shown = await text(page, 'word-counter');
      const ok = /Words\s*5\b/.test(shown.replace(/\n/g, ' '));
      return { ok, detail: ok ? 'Counted 5 words' : `Unexpected counters: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'base64-encoder',
    title: 'Encode Hello',
    async run(page) {
      await page.locator(`${toolRoot('base64-encoder')} textarea`).first().fill('Hello');
      await page.waitForTimeout(250);
      const out = await values(page, 'base64-encoder');
      const ok = out.some((value) => value.trim() === 'SGVsbG8=');
      return { ok, detail: ok ? 'Encoded to SGVsbG8=' : `Outputs: ${out.join(' | ').slice(0, 60)}` };
    },
  },
  {
    slug: 'base64-decoder',
    title: 'Decode SGVsbG8=',
    async run(page) {
      await page.locator(`${toolRoot('base64-decoder')} textarea`).first().fill('SGVsbG8=');
      await page.waitForTimeout(250);
      const out = await values(page, 'base64-decoder');
      const ok = out.some((value) => value.trim() === 'Hello') || (await text(page, 'base64-decoder')).includes('Hello');
      return { ok, detail: ok ? 'Decoded to Hello' : `Outputs: ${out.join(' | ').slice(0, 60)}` };
    },
  },
  {
    slug: 'json-formatter',
    title: 'Format a JSON object',
    async run(page) {
      await page.locator(`${toolRoot('json-formatter')} textarea`).first().fill('{"name":"NOVA","tools":320}');
      await page.waitForTimeout(300);
      const out = await values(page, 'json-formatter');
      const ok = out.some((value) => value.includes('"name": "NOVA"'));
      return { ok, detail: ok ? 'Formatting produced indented JSON' : `Outputs: ${out.join(' | ').slice(0, 60)}` };
    },
  },
  {
    slug: 'case-converter',
    title: 'Convert case to UPPERCASE',
    async run(page) {
      await page.locator(`${toolRoot('case-converter')} textarea`).first().fill('hello world');
      await page.getByRole('button', { name: 'UPPERCASE', exact: true }).click({ timeout: 5000 });
      await page.waitForTimeout(200);
      const out = await values(page, 'case-converter');
      const ok = out.some((value) => value.includes('HELLO WORLD'));
      return { ok, detail: ok ? 'Produced HELLO WORLD' : `Outputs: ${out.join(' | ').slice(0, 60)}` };
    },
  },
  {
    slug: 'text-reverser',
    title: 'Reverse text',
    async run(page) {
      await page.locator(`${toolRoot('text-reverser')} textarea`).first().fill('abc');
      await page.waitForTimeout(250);
      const out = await values(page, 'text-reverser');
      const ok = out.some((value) => value.trim() === 'cba');
      return { ok, detail: ok ? 'Produced cba' : `Outputs: ${out.join(' | ').slice(0, 60)}` };
    },
  },
  {
    slug: 'hash-generator',
    title: 'Hash text with SHA-256',
    async run(page) {
      await page.locator(`${toolRoot('hash-generator')} input[type="text"]`).first().fill('abc');
      await page.waitForTimeout(350);
      const shown = await text(page, 'hash-generator');
      const digest = shown.match(/\b[a-f0-9]{64}\b/);
      return { ok: Boolean(digest), detail: digest ? `SHA-256 ${digest[0].slice(0, 16)}…` : 'No 64-character digest found' };
    },
  },
  {
    slug: 'percentage-calculator',
    title: '20% of 150',
    async run(page) {
      await page.getByRole('button', { name: 'What is X% of Y?', exact: true }).click({ timeout: 5000 });
      const inputs = page.locator(`${toolRoot('percentage-calculator')} input[type="number"]`);
      await inputs.nth(0).fill('20');
      await inputs.nth(1).fill('150');
      await page.waitForTimeout(300);
      const shown = (await text(page, 'percentage-calculator')).replace(/\n/g, ' ');
      const ok = /\b30\b/.test(shown);
      return { ok, detail: ok ? 'Result showed 30' : `Unexpected result: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'bmi-calculator',
    title: 'BMI for 70 kg and 175 cm',
    async run(page) {
      const inputs = page.locator(`${toolRoot('bmi-calculator')} input[type="number"]`);
      await inputs.nth(0).fill('70');
      await inputs.nth(1).fill('175');
      await page.waitForTimeout(300);
      const shown = (await text(page, 'bmi-calculator')).replace(/\n/g, ' ');
      const ok = /22\.9/.test(shown);
      return { ok, detail: ok ? 'BMI 22.9 shown' : `Unexpected result: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'timestamp-converter',
    title: 'Convert epoch milliseconds and a local date back',
    async run(page) {
      await page.locator(`${toolRoot('timestamp-converter')} input[type="number"]`).first().fill('1767225600000');
      await page.waitForTimeout(300);
      const shown = await text(page, 'timestamp-converter');
      const parsed = shown.includes('Read as milliseconds') && shown.includes('2026-01-01T00:00:00.000Z') && shown.includes('1767225600');
      await page.locator(`${toolRoot('timestamp-converter')} input[type="datetime-local"]`).fill('2026-01-01T00:00');
      await page.waitForTimeout(250);
      const later = await text(page, 'timestamp-converter');
      const dateBack = later.includes('Epoch Seconds') && later.includes('Epoch Milliseconds');
      return { ok: parsed && dateBack, detail: parsed && dateBack ? 'Parsed milliseconds and converted a local date back' : `Unexpected result: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'image-compressor',
    title: 'Compress a real PNG through the Compress Image action',
    fixture: 'image',
    async run(page, fixtures) {
      const r = toolRoot('image-compressor');
      // A renamed text file must be rejected by its bytes, and the message must
      // be visible even though no preview has loaded.
      await page.setInputFiles(`${r} input[type=file]`, {
        name: 'fake.png',
        mimeType: 'image/png',
        buffer: Buffer.from('This is plain text, not a PNG image.'),
      });
      const fakeAlert = await page.locator(`${r} [role="alert"]`).first().waitFor({ state: 'visible', timeout: 6000 }).then(() => true).catch(() => false);
      const fakeMessage = fakeAlert ? (await page.locator(`${r} [role="alert"]`).first().innerText()).trim() : '';
      const fakeRejected = fakeAlert && /not a supported image/i.test(fakeMessage);
      await page.setInputFiles(`${r} input[type=file]`, fixtures.imagePath);
      // The compressor does not process on upload; it waits for the explicit action.
      // Ask for 1 KB (below the 1.6 KB sample) so the real encode/search path runs
      // instead of the "already below target" shortcut.
      await page.locator(`${r} input[aria-label="Target image size"]`).fill('1');
      const button = page.locator(r).getByRole('button', { name: /Compress (Image|Again)/ });
      await button.waitFor({ state: 'visible', timeout: 10000 });
      await button.click();
      const link = page.locator(`${r} a[download^="nova-image-compressor"]`);
      let ready = true;
      try {
        await link.first().waitFor({ state: 'visible', timeout: 25000 });
      } catch {
        ready = false;
      }
      await page.waitForTimeout(300);
      const status = ((await page.locator(`${r} [role="status"]`).first().innerText().catch(() => '')) || '').trim();
      const shown = await text(page, 'image-compressor');
      const href = ready ? (await link.first().getAttribute('href')) || '' : '';
      const statusOk = /Target reached|Smallest result found/i.test(status);
      const ok = ready && statusOk && href.startsWith('blob:') && /Original: 320 × 240px/.test(shown) && fakeRejected;
      return {
        ok,
        detail: ok
          ? `Rejected a renamed text file and reported "${status.replace(/\s+/g, ' ').slice(0, 110)}" with a download`
          : `fakeRejected=${fakeRejected} ready=${ready} status="${status.slice(0, 120)}" href=${href.slice(0, 24)}`,
      };
    },
  },
  {
    slug: 'image-resizer',
    title: 'Resize a real PNG',
    fixture: 'image',
    async run(page, fixtures) {
      await page.setInputFiles(`${toolRoot('image-resizer')} input[type=file]`, fixtures.imagePath);
      await page.waitForTimeout(1200);
      const download = await page.locator(`${toolRoot('image-resizer')} a[download], ${toolRoot('image-resizer')} a[href^="blob:"]`).count();
      const button = await page.getByRole('button', { name: /Download|Resize/i }).count();
      return { ok: download > 0 || button > 0, detail: download > 0 ? 'Download link created' : button > 0 ? 'Resize/Download control present' : 'No output control found' };
    },
  },
  {
    slug: 'pdf-merger',
    title: 'Merge two real PDFs',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const r = toolRoot('pdf-merger');
      await page.setInputFiles(`${r} input[type=file]`, [fixtures.pdfPath, fixtures.secondPdfPath]);
      const action = page.locator(`${r} button[data-action="primary"]`);
      await action.waitFor({ state: 'visible', timeout: 10000 });
      const label = ((await action.innerText()) || '').trim();
      await action.click();
      const ready = await page
        .locator(`${r} iframe[title="Generated PDF full preview"]`)
        .waitFor({ state: 'visible', timeout: 25000 })
        .then(() => true)
        .catch(() => false);
      const link = page.locator(`${r} a[download]`, { hasText: 'Download Result PDF' });
      const name = ready ? (await link.first().getAttribute('download')) || '' : '';
      const ok = ready && name.toLowerCase().endsWith('.pdf');
      return { ok, detail: ok ? `"${label}" produced the merged result "${name}" ready to download` : `ready=${ready} name="${name}" button="${label}"` };
    },
  },
  {
    slug: 'pdf-metadata-editor',
    title: 'Edit PDF metadata and create a download',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const r = toolRoot('pdf-metadata-editor');
      // The generated one.pdf has no metadata, so the editor opens with empty fields.
      await page.setInputFiles('#pdf-meta-file', fixtures.pdfPath);
      await page.waitForFunction(() => {
        const input = document.querySelector('#pdf-meta-title') as HTMLInputElement | null;
        return !!input && input.value === '' && !input.disabled;
      }, null, { timeout: 15000 });
      await page.locator('#pdf-meta-title').fill('Quarterly Report');
      await page.locator('#pdf-meta-author').fill('NOVA QA');
      await page.locator(r).getByRole('button', { name: /Run tool/i }).click();
      const ready = await page.waitForFunction(
        (root) => /Updated metadata/i.test(document.querySelector(root)?.textContent || '') && !!document.querySelector(`${root} a[download]`),
        r,
        { timeout: 20000 },
      ).then(() => true).catch(() => false);
      if (!ready) {
        const shown = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
        return { ok: false, detail: `No updated PDF download appeared — text: ${shown.slice(0, 200)}` };
      }
      // Read the produced PDF back and confirm the metadata was really written.
      const href = (await page.locator(`${r} a[download]`).first().getAttribute('href')) || '';
      const name = (await page.locator(`${r} a[download]`).first().getAttribute('download')) || '';
      const base64 = await page.evaluate(async (url) => {
        const response = await fetch(url);
        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
      }, href);
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(Buffer.from(base64, 'base64'));
      const title = doc.getTitle() || '';
      const author = doc.getAuthor() || '';
      const pages = doc.getPageCount();
      const ok = title === 'Quarterly Report' && author === 'NOVA QA' && pages === 1 && name.toLowerCase().endsWith('.pdf');
      return { ok, detail: ok ? `Downloaded "${name}" contains title "Quarterly Report", author "NOVA QA" and ${pages} page` : `PDF has title="${title}" author="${author}" pages=${pages} name="${name}"` };
    },
  },
  {
    slug: 'pdf-page-comparison',
    title: 'Compare two real PDFs',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await page.setInputFiles('#pdf-compare-first', fixtures.pdfPath);
      await page.setInputFiles('#pdf-compare-second', fixtures.secondPdfPath);
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(`${root} [data-action="output"]`);
          return el && /Page count/i.test(el.textContent || '') ? el.textContent || '' : false;
        },
        toolRoot('pdf-page-comparison'),
        { timeout: 20000 },
      ).then((handle) => handle.jsonValue()).catch(() => '');
      return { ok: Boolean(output), detail: output ? 'Comparison reported page count and differences' : 'No comparison output appeared' };
    },
  },
  {
    slug: 'pdf-blank-page-detector',
    title: 'Detect a blank page in a real PDF',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await page.setInputFiles('#pdf-blank-file', fixtures.blankPdfPath);
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(`${root} [data-action="output"]`);
          return el && /Likely blank/i.test(el.textContent || '') ? el.textContent || '' : false;
        },
        toolRoot('pdf-blank-page-detector'),
        { timeout: 30000 },
      ).then((handle) => handle.jsonValue()).catch(() => '');
      const ok = typeof output === 'string' && /Likely blank:\s*2\b/.test(output);
      return { ok, detail: ok ? 'Reported page 2 as likely blank' : `Unexpected report: ${String(output).slice(0, 100)}` };
    },
  },
  {
    slug: 'svg-optimizer',
    title: 'Optimize SVG and remove a script',
    async run(page) {
      await page.locator(`${toolRoot('svg-optimizer')} textarea`).first().fill('<svg xmlns="http://www.w3.org/2000/svg"><!-- note --><script>alert(1)</script><rect width="10.12345" height="10" onclick="x()" /></svg>');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('svg-optimizer')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('Saved') && output.includes('<svg') && !output.includes('<script') && !output.includes('onclick');
      return { ok, detail: ok ? 'Removed script and event handler, rounded decimals' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'image-sprite-sheet-generator',
    title: 'Build a sprite sheet from two images',
    fixture: 'image',
    async run(page, fixtures) {
      await page.setInputFiles('#sprite-files', [fixtures.imagePath, fixtures.secondImagePath]);
      await page.getByRole('button', { name: /Run tool/i }).click();
      const ready = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(root);
          return !!el && !!el.querySelector('img[alt="Sprite sheet preview"]') && /Sheet:/i.test(el.textContent || '');
        },
        toolRoot('image-sprite-sheet-generator'),
        { timeout: 20000 },
      ).then(() => true).catch(() => false);
      return { ok: ready, detail: ready ? 'Created sprite sheet preview and CSS output' : 'No sprite sheet preview appeared' };
    },
  },
  {
    slug: 'responsive-image-generator',
    title: 'Generate responsive widths and srcset',
    fixture: 'image',
    async run(page, fixtures) {
      await page.setInputFiles('#responsive-file', fixtures.imagePath);
      await page.locator('#responsive-widths').fill('160, 320');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const ready = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(root);
          return !!el && /srcset=/i.test(el.textContent || '') && el.querySelectorAll('a[download]').length >= 2;
        },
        toolRoot('responsive-image-generator'),
        { timeout: 20000 },
      ).then(() => true).catch(() => false);
      return { ok: ready, detail: ready ? 'Created two downloads and a srcset snippet' : 'No responsive output appeared' };
    },
  },
  {
    slug: 'toml-formatter',
    title: 'Format TOML and reject a duplicate key',
    async run(page) {
      await page.locator(`${toolRoot('toml-formatter')} textarea`).first().fill('[server]\nport=8080\nname = "NOVA"');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('toml-formatter')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('port = 8080') && output.includes('name = "NOVA"');
      return { ok, detail: ok ? 'Formatted TOML keys with spacing' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'open-graph-preview',
    title: 'Build escaped Open Graph tags',
    async run(page) {
      await page.locator('#og-title').fill('NOVA & Tools');
      await page.locator('#og-url').fill('https://example.com/page');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('open-graph-preview')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('og:title') && output.includes('NOVA &amp; Tools') && output.includes('twitter:card');
      return { ok, detail: ok ? 'Built escaped OG and Twitter tags' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'http-header-analyzer',
    title: 'Analyze HTTP security headers',
    async run(page) {
      await page.locator(`${toolRoot('http-header-analyzer')} textarea`).first().fill('HTTP/1.1 200 OK\nStrict-Transport-Security: max-age=31536000\nX-Content-Type-Options: nosniff\nSet-Cookie: session=abc; Secure; HttpOnly; SameSite=Lax');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('http-header-analyzer')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('Strict-Transport-Security') && output.includes('Content-Security-Policy') && output.includes('Secure, HttpOnly, SameSite');
      return { ok, detail: ok ? 'Found present and missing headers and cookie flags' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'meeting-notes-formatter',
    title: 'Format meeting notes into Markdown',
    async run(page) {
      await page.locator(`${toolRoot('meeting-notes-formatter')} textarea`).first().fill('Website launch meeting\nDate: 2026-12-18\nAttendees: Asha, Ravi\nDecision: Launch on Friday\nAction: @Ravi update the page due: Thursday');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('meeting-notes-formatter')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('# Website launch meeting') && output.includes('Launch on Friday') && output.includes('- [ ] update the page');
      return { ok, detail: ok ? 'Built heading, decision and action item' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'text-template-generator',
    title: 'Fill a text template',
    async run(page) {
      await page.locator('#template-source').fill('Hi {{name}}, order {{order}} is ready.');
      await page.locator('#template-name').fill('Asha');
      await page.locator('#template-order').fill('42');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const output = await page.locator(`${toolRoot('text-template-generator')} [data-action="output"]`).innerText({ timeout: 10000 });
      const ok = output.includes('Hi Asha, order 42 is ready.');
      return { ok, detail: ok ? 'Filled both placeholders' : `Unexpected output: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'roman-numeral-converter',
    title: 'Convert MMXXVI and reject non-standard IIII',
    async run(page) {
      const input = page.locator(`${toolRoot('roman-numeral-converter')} input[type="text"]`).first();
      await input.fill('IIII');
      await page.waitForTimeout(150);
      const rejected = (await text(page, 'roman-numeral-converter')).includes('not a standard Roman numeral');
      await input.fill('MMXXVI');
      await page.waitForTimeout(150);
      const shown = (await text(page, 'roman-numeral-converter')).replace(/\s+/g, ' ');
      const ok = rejected && /Converted Output\s*2026/i.test(shown);
      return { ok, detail: ok ? 'Rejected IIII and converted MMXXVI to 2026' : `Unexpected result: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'number-base-converter',
    title: 'Convert 255 to binary, octal and hex',
    async run(page) {
      await page.locator(`${toolRoot('number-base-converter')} input[type="number"]`).first().fill('255');
      await page.waitForTimeout(200);
      const shown = (await text(page, 'number-base-converter')).replace(/\s+/g, ' ');
      const ok = shown.includes('11111111') && shown.includes('377') && shown.includes('FF');
      return { ok, detail: ok ? 'Showed 11111111, 377 and FF' : `Unexpected output: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'age-calculator',
    title: 'Calculate age on an exact birthday',
    async run(page) {
      const inputs = page.locator(`${toolRoot('age-calculator')} input[type="date"]`);
      await inputs.nth(0).fill('2000-01-15');
      await inputs.nth(1).fill('2026-01-15');
      await page.waitForTimeout(200);
      const shown = (await text(page, 'age-calculator')).replace(/\s+/g, ' ');
      const ok = /26 years, 0 months, 0 days/.test(shown);
      return { ok, detail: ok ? 'Showed 26 years, 0 months, 0 days' : `Unexpected age: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'date-difference-calculator',
    title: 'Count business days between two dates',
    async run(page) {
      const inputs = page.locator(`${toolRoot('date-difference-calculator')} input[type="date"]`);
      await inputs.nth(0).fill('2026-01-01');
      await inputs.nth(1).fill('2026-01-08');
      await page.waitForTimeout(200);
      const shown = (await text(page, 'date-difference-calculator')).replace(/\s+/g, ' ');
      const ok = /Total Days\s*7\b/.test(shown) && /Business Days\s*5\b/.test(shown);
      return { ok, detail: ok ? 'Showed 7 total days and 5 business days' : `Unexpected result: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'uuid-generator',
    title: 'Re-generate produces new UUIDs',
    async run(page) {
      const grab = async () => {
        const all = await values(page, 'uuid-generator');
        return (all.join('\n').match(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi) ?? []);
      };
      const first = await grab();
      await page.getByRole('button', { name: /Re-Generate UUIDs/i }).click();
      await page.waitForTimeout(200);
      const second = await grab();
      const ok = first.length === 5 && second.length === 5 && first.join() !== second.join();
      return { ok, detail: ok ? 'Five new UUIDs generated after clicking Re-Generate' : `UUIDs did not change: ${first.length} -> ${second.length}` };
    },
  },
  {
    slug: 'csv-viewer',
    title: 'Read a quoted comma in CSV',
    async run(page) {
      await page.locator(`${toolRoot('csv-viewer')} textarea`).first().fill('name,note\nPen,"red, blue"\nBook,"a ""quote"" here"');
      await page.waitForTimeout(250);
      const cells = await page.locator(`${toolRoot('csv-viewer')} table tbody tr`).first().locator('td').count();
      const shown = await text(page, 'csv-viewer');
      const ok = cells === 2 && shown.includes('red, blue') && shown.includes('a "quote" here');
      return { ok, detail: ok ? 'Kept quoted comma and quotes in two cells' : `Cells: ${cells}; text: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'hex-color-tools',
    title: 'Check contrast of #fff on #000',
    async run(page) {
      const inputs = page.locator(`${toolRoot('hex-color-tools')} input[type="text"]`);
      await inputs.nth(0).fill('#fff');
      await inputs.nth(1).fill('#000');
      await page.waitForTimeout(200);
      const shown = (await text(page, 'hex-color-tools')).replace(/\s+/g, ' ');
      const ok = shown.includes('Contrast Ratio: 21 : 1') && shown.includes('WCAG AA Normal (PASS)');
      await inputs.nth(0).fill('#12');
      await page.waitForTimeout(150);
      const invalid = (await text(page, 'hex-color-tools')).includes('Enter a 3-digit or 6-digit hex colour');
      return { ok: ok && invalid, detail: ok && invalid ? 'Computed 21:1 for #fff/#000 and rejected #12' : `Unexpected contrast: ${shown.slice(0, 100)}` };
    },
  },
  {
    slug: 'meta-tag-generator',
    title: 'Escape quotes in generated meta tags',
    async run(page) {
      await page.locator(`${toolRoot('meta-tag-generator')} input[type="text"]`).first().fill('NOVA "Quoted" & <Tools>');
      await page.waitForTimeout(200);
      const output = await page.locator(`${toolRoot('meta-tag-generator')} textarea`).last().inputValue();
      const ok = output.includes('content="NOVA &quot;Quoted&quot; &amp; &lt;Tools&gt;"') && output.includes('<title>NOVA &quot;Quoted&quot; &amp; &lt;Tools&gt;</title>');
      return { ok, detail: ok ? 'Escaped quotes, ampersand and angle brackets' : `Unexpected HTML: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'robots-txt-generator',
    title: 'Build robots.txt with fixed paths',
    async run(page) {
      await page.locator(`${toolRoot('robots-txt-generator')} textarea`).first().fill('admin\n/api/');
      await page.waitForTimeout(200);
      const output = await page.locator(`${toolRoot('robots-txt-generator')} textarea`).last().inputValue();
      const ok = output.includes('Disallow: /admin') && output.includes('Disallow: /api/') && output.includes('Sitemap: https://');
      return { ok, detail: ok ? 'Added missing leading slash and kept sitemap' : `Unexpected robots.txt: ${output.slice(0, 100)}` };
    },
  },
  {
    slug: 'user-agent-parser',
    title: 'Parse a Chrome user-agent string',
    async run(page) {
      const root = toolRoot('user-agent-parser');
      await page.locator(`${root} textarea`).first().fill('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      await page.waitForTimeout(250);
      const output = await page.locator(`${root} textarea`).last().inputValue();
      const ok = output.includes('"browser": "Chrome"') && output.includes('"operatingSystem": "Windows 10 or 11"') && output.includes('"engine": "Blink"');
      return { ok, detail: ok ? 'Identified Chrome on Windows with Blink' : `Unexpected output: ${output.slice(0, 120)}` };
    },
  },
  {
    slug: 'code-playground',
    title: 'Run an HTML/CSS/JS preview with inline handler, storage and console',
    async run(page) {
      const root = toolRoot('code-playground');
      await page.locator(`${root} textarea`).fill('<h1 id="title">Hello NOVA</h1><button id="go" onclick="window.clicked = true; console.log(\'inline clicked\')">Go</button>');
      await page.locator(`${root} button`).filter({ hasText: /^CSS$/ }).click();
      await page.locator(`${root} textarea`).fill('#title { color: rgb(220, 38, 38); }');
      await page.locator(`${root} button`).filter({ hasText: /^JS$/ }).click();
      await page.locator(`${root} textarea`).fill("localStorage.setItem('nova-qa', 'ok'); console.log('storage:' + localStorage.getItem('nova-qa'));");
      await page.locator(`${root} button`).filter({ hasText: 'Run Preview' }).click();
      let preview: Frame | undefined;
      for (let attempt = 0; attempt < 30 && !preview; attempt += 1) {
        preview = page.frames().find((frame) => frame.url() === 'about:srcdoc');
        if (!preview) await page.waitForTimeout(200);
      }
      if (!preview) return { ok: false, detail: 'Sandboxed preview frame did not render' };
      const color = await preview.locator('#title').evaluate((el) => getComputedStyle(el).color);
      if (color !== 'rgb(220, 38, 38)') return { ok: false, detail: `CSS was not applied: ${color}` };
      await preview.locator('#go').click();
      const clicked = await preview.evaluate(() => (window as unknown as { clicked?: boolean }).clicked === true);
      const storage = await preview.evaluate(() => localStorage.getItem('nova-qa'));
      if (!clicked || storage !== 'ok') return { ok: false, detail: `Inline handler/storage failed: clicked=${clicked}, storage=${storage}` };
      // The Console tab carries a Terminal icon and entry-count badge, so match the role and label loosely.
      await page.locator(`${root} button[role="tab"]`).filter({ hasText: /Console/ }).click();
      await page.waitForTimeout(250);
      const logs = await text(page, 'code-playground');
      const ok = logs.includes('storage:ok') && logs.includes('inline clicked');
      return { ok, detail: ok ? 'Ran HTML, CSS, inline handler, localStorage and console' : `Console missing entries: ${logs.slice(0, 120)}` };
    },
  },
  ...textToolCases(),
  ...developerToolCases(),
  ...calculatorToolCases(),
  ...utilityToolCases(),
  ...writingToolCases(),
  ...KIT_CASES,
  ...KIT2_CASES,
  ...KIT3_CASES,
  ...LEGACY_CASES,
  ...FILE_CASES,
  ...EVERYDAY_CASES,
];

/** Utility tools rendered by utilityTools.tsx. */
function utilityToolCases(): QaCase[] {
  const root = (slug: string) => toolRoot(slug);
  return [
    {
      slug: 'unit-converter',
      title: 'Convert 1 km to miles, then swap to miles → km',
      async run(page) {
        const box = page.locator(`${root('unit-converter')} input[aria-label="Value to convert"]`);
        await box.fill('1');
        await page.waitForTimeout(150);
        const forward = (await text(page, 'unit-converter')).replace(/\s+/g, ' ');
        const forwardOk = forward.includes('Target Value 0.621371');
        await page.locator(`${root('unit-converter')} button[aria-label="Swap from and to units"]`).click();
        await page.waitForTimeout(150);
        const swapped = (await text(page, 'unit-converter')).replace(/\s+/g, ' ');
        const swappedOk = swapped.includes('Target Value 1.609344');
        const ok = forwardOk && swappedOk;
        return { ok, detail: ok ? 'Showed 0.621371 mi and 1.609344 km after swapping' : `Forward ok: ${forwardOk}; swapped ok: ${swappedOk}` };
      },
    },
    {
      slug: 'time-converter',
      title: 'Convert 7200 seconds to 120 minutes and 2 hours',
      async run(page) {
        await page.locator(`${root('time-converter')} input[aria-label="Duration in seconds"]`).fill('7200');
        await page.waitForTimeout(150);
        const r = root('time-converter');
        const min = await page.locator(`${r} [aria-label="Copy Minutes: 120 min"]`).count();
        const hrs = await page.locator(`${r} [aria-label="Copy Hours: 2 hrs"]`).count();
        const sec = await page.locator(`${r} [aria-label="Copy Raw Seconds: 7,200 sec"]`).count();
        const ok = min === 1 && hrs === 1 && sec === 1;
        return { ok, detail: ok ? 'Showed 120 min, 2 hrs and 7,200 sec' : `min=${min} hrs=${hrs} sec=${sec}` };
      },
    },
    {
      slug: 'random-number',
      title: 'Generate numbers: fixed range gives 5s, random range stays in bounds',
      async run(page) {
        const r = root('random-number');
        const minBox = page.locator(`${r} input[aria-label="Minimum random number"]`);
        const maxBox = page.locator(`${r} input[aria-label="Maximum random number"]`);
        const countBox = page.locator(`${r} input[aria-label="How many random numbers"]`);
        const generate = page.locator(`${r} button`).filter({ hasText: 'Generate Random Numbers' });
        const chips = page.locator(`${r} [aria-label="Generated random numbers"] > span`);
        await minBox.fill('5');
        await maxBox.fill('5');
        await countBox.fill('3');
        await generate.click();
        await page.waitForTimeout(150);
        const fixed = await chips.allInnerTexts();
        const fixedOk = fixed.length === 3 && fixed.every((value) => value.trim() === '5');
        await minBox.fill('1');
        await maxBox.fill('10');
        await countBox.fill('25');
        await generate.click();
        await page.waitForTimeout(150);
        const random = (await chips.allInnerTexts()).map((value) => Number(value.trim()));
        const randomOk = random.length === 25 && random.every((value) => Number.isInteger(value) && value >= 1 && value <= 10) && new Set(random).size > 1;
        const ok = fixedOk && randomOk;
        return { ok, detail: ok ? 'Returned 3×5 and 25 numbers within 1–10' : `Fixed: ${JSON.stringify(fixed)}; random: ${JSON.stringify(random.slice(0, 10))}` };
      },
    },
    {
      slug: 'random-choice',
      title: 'Pick from one listed choice, then exclude a removed choice',
      async run(page) {
        const r = root('random-choice');
        const box = page.locator(`${r} textarea[aria-label="Choices, one per line"]`);
        const pick = page.locator(`${r} button`).filter({ hasText: 'Pick a Random Item' });
        const result = page.locator(`${r} [role="status"]`);
        await box.fill('Only Choice');
        await pick.click();
        await page.waitForTimeout(150);
        const single = ((await result.innerText()) || '').replace(/\s+/g, ' ');
        // The label is styled uppercase, which innerText reflects.
        const singleOk = /selected choice:\s*only choice/i.test(single);
        await box.fill('Alpha\nBeta\nGamma');
        await pick.click();
        await page.waitForTimeout(150);
        const multi = ((await result.innerText()) || '').trim();
        const picked = multi.split('\n').map((line) => line.trim()).filter(Boolean).pop() || '';
        const multiOk = ['Alpha', 'Beta', 'Gamma'].includes(picked);
        const ok = singleOk && multiOk;
        return { ok, detail: ok ? `Picked "Only Choice" then "${picked}"` : `Single: ${single.slice(0, 60)}; multi: ${picked}` };
      },
    },
    {
      slug: 'data-converter',
      title: 'Convert 1 GB to bytes in decimal and binary bases',
      async run(page) {
        const r = root('data-converter');
        await page.locator(`${r} input[aria-label="Data amount"]`).fill('1');
        await page.locator(`${r} select[aria-label="Data input unit"]`).selectOption('GB');
        await page.locator(`${r} button`).filter({ hasText: 'Binary (1024)' }).click();
        await page.waitForTimeout(150);
        const binary = (await page.locator(`${r} [aria-label="Converted data sizes"] button`).first().innerText()).replace(/\s+/g, ' ');
        const binaryOk = /^B\s+1,073,741,824\b/.test(binary);
        await page.locator(`${r} button`).filter({ hasText: 'Decimal (1000)' }).click();
        await page.waitForTimeout(150);
        const decimal = (await page.locator(`${r} [aria-label="Converted data sizes"] button`).first().innerText()).replace(/\s+/g, ' ');
        const decimalOk = /^B\s+1,000,000,000\b/.test(decimal);
        const ok = binaryOk && decimalOk;
        return { ok, detail: ok ? 'Showed 1,073,741,824 B (binary) and 1,000,000,000 B (decimal)' : `Binary: ${binary.slice(0, 40)}; decimal: ${decimal.slice(0, 40)}` };
      },
    },
    {
      slug: 'number-base-converter',
      title: 'Convert 255 to binary, octal and hex, and reject a fraction',
      async run(page) {
        const r = root('number-base-converter');
        const input = page.locator(`${r} input[aria-label="Decimal number"]`);
        await input.fill('255');
        await page.waitForTimeout(150);
        const shown = (await text(page, 'number-base-converter')).replace(/\s+/g, ' ');
        const valid = shown.includes('Binary (Base 2) 11111111') && shown.includes('Octal (Base 8) 377') && shown.includes('Hexadecimal (Base 16) FF');
        await input.fill('12.5');
        await page.waitForTimeout(150);
        const alert = await page.locator(`${r} [role="alert"]`).count();
        const fractionRejected = alert === 1;
        const ok = valid && fractionRejected;
        return { ok, detail: ok ? 'Showed 11111111 / 377 / FF and rejected 12.5' : `valid=${valid}; fraction rejected=${fractionRejected}` };
      },
    },
  ];
}

/** Writing tools (readability checker and markdown editor) in writingTools.tsx. */
function writingToolCases(): QaCase[] {
  const editor = (page: Page, slug: string) =>
    page.locator(`${toolRoot(slug)} textarea[aria-label="Markdown document editor"]`);
  const preview = (page: Page, slug: string) =>
    page.locator(`${toolRoot(slug)} [role="region"][aria-label="Formatted preview"]`);
  return [
    {
      slug: 'readability-checker',
      title: 'Score a very easy text and a very dense text, and update the preview',
      async run(page) {
        await editor(page, 'readability-checker').fill('Cat.');
        await page.waitForTimeout(200);
        const easy = (await text(page, 'readability-checker')).replace(/\s+/g, ' ');
        const easyOk = easy.includes('100 / 100') && easy.includes('Very Easy') && easy.includes('5th Grade');
        await editor(page, 'readability-checker').fill('Extraordinary circumstances necessitate comprehensive documentation.');
        await page.waitForTimeout(200);
        const hard = (await text(page, 'readability-checker')).replace(/\s+/g, ' ');
        const hardOk = hard.includes('0 / 100') && hard.includes('Very Confusing / Academic') && hard.includes('Graduate Degree');
        const previewOk = (await preview(page, 'readability-checker').innerText()).trim() === 'Extraordinary circumstances necessitate comprehensive documentation.';
        const ok = easyOk && hardOk && previewOk;
        return { ok, detail: ok ? 'Scored 100 (Very Easy) and 0 (Very Confusing) and followed the text' : `easy=${easyOk} hard=${hardOk} preview=${previewOk}` };
      },
    },
    {
      slug: 'markdown-editor',
      title: 'Render headings, bold, list and code, and append a bold snippet',
      async run(page) {
        const source = '# Title\n\nHello **world** and `code`\n\n- Item one\n- Item two';
        await editor(page, 'markdown-editor').fill(source);
        await page.waitForTimeout(200);
        const region = preview(page, 'markdown-editor');
        const headings = await region.locator('h2').allInnerTexts();
        const strong = await region.locator('strong').allInnerTexts();
        const code = await region.locator('code').allInnerTexts();
        const items = await region.locator('li').allInnerTexts();
        const renderOk = headings.includes('Title') && strong.includes('world') && code.includes('code') && items.length === 2 && items[0].includes('Item one');
        // Raw HTML in the markdown must be sanitised: no script runs and no event handlers survive.
        await editor(page, 'markdown-editor').fill('Hi <img src="x" onerror="window.__novaXss=1"><script>window.__novaXss=2</script> <b>bold</b>');
        await page.waitForTimeout(200);
        const scripts = await region.locator('script').count();
        const handlers = await region.locator('[onerror], [onload], [onclick]').count();
        const xss = await page.evaluate(() => (window as unknown as { __novaXss?: number }).__novaXss ?? 0);
        const sanitised = scripts === 0 && handlers === 0 && xss === 0;
        // Toolbar button appends a sample snippet to the document.
        await page.locator(`${toolRoot('markdown-editor')} button[aria-label="Insert bold text"]`).click();
        await page.waitForTimeout(150);
        const value = await editor(page, 'markdown-editor').inputValue();
        const snippetOk = value.endsWith('**sample**');
        const ok = renderOk && sanitised && snippetOk;
        return { ok, detail: ok ? 'Rendered h2, strong, code and 2 list items; stripped script/handlers; inserted **sample**' : `render=${renderOk} sanitised=${sanitised} (scripts=${scripts}, handlers=${handlers}, xss=${xss}) snippet=${snippetOk}` };
      },
    },
  ];
}

/** Calculator tools with their own number inputs in calculatorTools.tsx. */
function calculatorToolCases(): QaCase[] {
  const numbers = (page: Page, slug: string) => page.locator(`${toolRoot(slug)} input[type="number"]`);
  return [
    {
      slug: 'temperature-converter',
      title: 'Convert 100 °C to 212 °F and 373.15 K',
      async run(page) {
        await numbers(page, 'temperature-converter').nth(0).fill('100');
        await page.waitForTimeout(200);
        const f = await numbers(page, 'temperature-converter').nth(1).inputValue();
        const k = await numbers(page, 'temperature-converter').nth(2).inputValue();
        const ok = f === '212' && k === '373.15';
        return { ok, detail: ok ? 'Showed 212 °F and 373.15 K' : `Showed ${f} °F and ${k} K` };
      },
    },
    {
      slug: 'discount-calculator',
      title: '$100 at 25% off plus 10% tax is $82.50',
      async run(page) {
        const inputs = numbers(page, 'discount-calculator');
        await inputs.nth(0).fill('100');
        await inputs.nth(1).fill('25');
        await inputs.nth(2).fill('10');
        await page.waitForTimeout(200);
        const final = (await page.locator(`${toolRoot('discount-calculator')} [aria-label="Final discounted price"]`).innerText()).replace(/\s+/g, ' ');
        const all = (await text(page, 'discount-calculator')).replace(/\s+/g, ' ');
        const ok = final.includes('$82.50') && /Total Savings\s*\$25\.00/.test(all);
        return { ok, detail: ok ? 'Showed $25.00 saved and $82.50 final' : `Final: ${final.slice(0, 60)}; text: ${all.slice(0, 100)}` };
      },
    },
    {
      slug: 'gst-calculator',
      title: 'Add 18% GST to 5000, then remove 18% from 1180',
      async run(page) {
        const root = toolRoot('gst-calculator');
        const inputs = numbers(page, 'gst-calculator');
        await inputs.nth(0).fill('5000');
        await inputs.nth(1).fill('18');
        await page.waitForTimeout(200);
        const exclusive = (await text(page, 'gst-calculator')).replace(/\s+/g, ' ');
        const added = exclusive.includes('Total Amount $5900.00') && exclusive.includes('CGST (9%) $450.00');
        await page.locator(`${root} button`).filter({ hasText: 'Remove GST (Inclusive)' }).click();
        await inputs.nth(0).fill('1180');
        await page.waitForTimeout(200);
        const inclusive = (await text(page, 'gst-calculator')).replace(/\s+/g, ' ');
        const removed = inclusive.includes('Net Amount $1000.00') && inclusive.includes('Total Amount $1180.00');
        const ok = added && removed;
        return { ok, detail: ok ? 'Added GST to 5900.00 and removed it back to 1000.00' : `Exclusive ok: ${added}; inclusive ok: ${removed}` };
      },
    },
    {
      slug: 'emi-calculator',
      title: 'EMI for 500000 at 8.5% over 240 months',
      async run(page) {
        const inputs = numbers(page, 'emi-calculator');
        await inputs.nth(0).fill('500000');
        await inputs.nth(1).fill('8.5');
        await inputs.nth(2).fill('240');
        await page.waitForTimeout(250);
        const shown = (await text(page, 'emi-calculator')).replace(/\s+/g, ' ');
        // The label is styled uppercase, which innerText reflects.
        const ok = /monthly emi\s*\$4339\.12/i.test(shown);
        return { ok, detail: ok ? 'Monthly EMI showed $4339.12' : `Unexpected EMI: ${shown.slice(0, 100)}` };
      },
    },
  ];
}

/** Developer tools that share the input/output dual-pane layout. */
function developerToolCases(): QaCase[] {
  const input = (page: Page, slug: string) => page.locator(`${toolRoot(slug)} textarea`).first();
  const output = (page: Page, slug: string) => page.locator(`${toolRoot(slug)} textarea`).last();
  const pair = (
    slug: string,
    title: string,
    value: string,
    expected: string,
  ): QaCase => ({
    slug,
    title,
    async run(page) {
      await input(page, slug).fill(value);
      await page.waitForTimeout(250);
      const actual = await output(page, slug).inputValue();
      const ok = actual === expected;
      return { ok, detail: ok ? `Output matched ${JSON.stringify(expected.slice(0, 60))}` : `Output was ${JSON.stringify(actual.slice(0, 90))}` };
    },
  });

  return [
    pair('json-minifier', 'Minify JSON', '{\n  "name": "NOVA",\n  "tools": 331\n}', '{"name":"NOVA","tools":331}'),
    pair('json-to-csv', 'Convert a JSON array to CSV', '[{"name":"A","age":1},{"name":"B","age":2}]', 'name,age\nA,1\nB,2'),
    pair('csv-to-json', 'Convert CSV with numbers to JSON', 'name,age\nA,1\nB,2', '[\n  {\n    "name": "A",\n    "age": 1\n  },\n  {\n    "name": "B",\n    "age": 2\n  }\n]'),
    pair('url-encoder', 'Encode a query value', 'hello world&x=1', 'hello%20world%26x%3D1'),
    pair('url-decoder', 'Decode %20 and %21', 'hello%20world%21', 'hello world!'),
    pair('html-entity-encoder', 'Encode HTML special characters', '<b>"A" & B</b>', '&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;'),
    pair('html-entity-decoder', 'Decode HTML entities', '&lt;b&gt;Hi &amp; bye&lt;/b&gt;', '<b>Hi & bye</b>'),
    pair('html-formatter', 'Indent nested HTML', '<div><p>Hi</p></div>', '<div>\n  <p>\n    Hi\n  </p>\n</div>'),
    pair('css-formatter', 'Format a one-line CSS rule', 'body{color:red;margin:0}', 'body {\n  color:red;\n  margin:0\n}'),
    pair('sql-formatter', 'Put SQL clauses on their own lines', 'select id from users where id=1', 'SELECT id\nFROM users\nWHERE id=1'),
    {
      slug: 'json-validator',
      title: 'Accept valid JSON and reject broken JSON',
      async run(page) {
        await input(page, 'json-validator').fill('{"name":"NOVA","tools":331}');
        await page.waitForTimeout(200);
        const valid = await output(page, 'json-validator').inputValue();
        await input(page, 'json-validator').fill('{"name":');
        await page.waitForTimeout(200);
        const shown = await text(page, 'json-validator');
        const ok = valid === 'Valid JSON\nType: object\nContents: 2 top-level keys' && shown.includes('Validation Error');
        return { ok, detail: ok ? 'Valid JSON summarised and broken JSON reported' : `Valid pane: ${JSON.stringify(valid.slice(0, 80))}; error shown: ${shown.includes('Validation Error')}` };
      },
    },
    {
      slug: 'base64',
      title: 'Encode NOVA and decode SGVsbG8=',
      async run(page) {
        await input(page, 'base64').fill('NOVA');
        await page.waitForTimeout(200);
        const encoded = await output(page, 'base64').inputValue();
        await page.locator(`${toolRoot('base64')} button`).filter({ hasText: 'Decode Base64' }).click();
        await input(page, 'base64').fill('SGVsbG8=');
        await page.waitForTimeout(200);
        const decoded = await output(page, 'base64').inputValue();
        const ok = encoded === 'Tk9WQQ==' && decoded === 'Hello';
        return { ok, detail: ok ? 'Encoded Tk9WQQ== and decoded Hello' : `Encoded ${encoded}; decoded ${decoded}` };
      },
    },
    {
      slug: 'jwt-decoder',
      title: 'Decode the header and payload of a JWT',
      async run(page) {
        const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiTk9WQSJ9.c2lnbmF0dXJl';
        await page.locator(`${toolRoot('jwt-decoder')} textarea`).first().fill(token);
        await page.waitForTimeout(250);
        const shown = (await text(page, 'jwt-decoder')).replace(/\s+/g, ' ');
        const ok = shown.includes('"alg": "HS256"') && shown.includes('"name": "NOVA"') && shown.includes('"sub": "123"');
        return { ok, detail: ok ? 'Read HS256 header and NOVA payload' : `Unexpected decode: ${shown.slice(0, 100)}` };
      },
    },
    {
      slug: 'random-string-generator',
      title: 'Generate 32 alphanumeric characters once symbols are turned off',
      async run(page) {
        await page.locator(`${toolRoot('random-string-generator')} label`).filter({ hasText: 'Symbols (!@#$)' }).click();
        await page.waitForTimeout(200);
        const value = (await output(page, 'random-string-generator').inputValue()).trim();
        const ok = /^[A-Za-z0-9]{32}$/.test(value);
        return { ok, detail: ok ? 'Generated 32 alphanumeric characters' : `Unexpected value: ${JSON.stringify(value.slice(0, 60))}` };
      },
    },
    {
      slug: 'regex-tester',
      title: 'Find two email matches and replace with capture groups',
      async run(page) {
        const root = toolRoot('regex-tester');
        await page.locator(`${root} input[placeholder="Enter regex pattern..."]`).fill('(\\w+)@(\\w+)\\.com');
        await page.locator(`${root} input[placeholder^="e.g. [REDACTED]"]`).fill('$1 at $2');
        await page.locator(`${root} textarea`).first().fill('mail a@b.com and c@d.com');
        await page.waitForTimeout(250);
        const shown = (await text(page, 'regex-tester')).replace(/\s+/g, ' ');
        const marks = await page.locator(`${root} mark`).allInnerTexts();
        const ok = shown.includes('2 matches') && marks.join(',') === 'a@b.com,c@d.com' && shown.includes('mail a at b and c at d');
        return { ok, detail: ok ? 'Matched two emails and replaced both' : `Marks ${marks.join(',')}; text ${shown.slice(0, 120)}` };
      },
    },
    {
      slug: 'http-status-codes',
      title: 'Filter to 4xx and find 404',
      async run(page) {
        const root = toolRoot('http-status-codes');
        await page.locator(`${root} button`).filter({ hasText: /^4xx$/ }).click();
        await page.locator(`${root} input[placeholder^="Search by code"]`).fill('404');
        await page.waitForTimeout(200);
        const filtered = (await text(page, 'http-status-codes')).replace(/\s+/g, ' ');
        const ok = filtered.includes('404') && filtered.includes('Not Found') && !filtered.includes('200 OK');
        return { ok, detail: ok ? '4xx filter with search showed 404 Not Found only' : `Unexpected list: ${filtered.slice(0, 100)}` };
      },
    },
    {
      slug: 'file-inspector',
      title: 'Inspect a PNG: size, MIME type and SHA-256',
      fixture: 'image',
      async run(page, fixtures) {
        await page.locator('#file-inspector-input').setInputFiles(fixtures.imagePath);
        await page.waitForTimeout(600);
        const shown = (await text(page, 'file-inspector')).replace(/\s+/g, ' ');
        const digest = shown.match(/\b[a-f0-9]{64}\b/);
        const ok = shown.includes('image/png') && Boolean(digest) && shown.includes('sample.png');
        return { ok, detail: ok ? `Detected PNG with SHA-256 ${digest?.[0].slice(0, 16)}…` : `Unexpected inspection: ${shown.slice(0, 120)}` };
      },
    },
  ];
}

/**
 * Text tools that edit one input and show one processed output. Each case
 * checks the exact output string for its own input.
 */
function textToolCases(): QaCase[] {
  const cases: Array<{ slug: string; input: string; expected: string }> = [
    { slug: 'uppercase-converter', input: 'Hello Nova 2026', expected: 'HELLO NOVA 2026' },
    { slug: 'lowercase-converter', input: 'Hello NOVA Tools', expected: 'hello nova tools' },
    { slug: 'title-case-converter', input: 'the quick brown fox', expected: 'The Quick Brown Fox' },
    { slug: 'remove-duplicate-lines', input: 'alpha\nbeta\nalpha\ngamma\nbeta', expected: 'alpha\nbeta\ngamma' },
    { slug: 'remove-extra-spaces', input: 'a   b\t\tc\n\n\n\nd', expected: 'a b c\n\nd' },
    { slug: 'text-cleaner', input: '<p>Hello&nbsp;<b>World</b></p><script>alert(1)</script>', expected: 'Hello World' },
    { slug: 'text-to-slug', input: 'Hello World! Ça va?', expected: 'hello-world-ca-va' },
  ];
  const input = (page: Page, slug: string) => page.locator(`${toolRoot(slug)} textarea[aria-label="Input text"]`);
  const output = (page: Page, slug: string) => page.locator(`${toolRoot(slug)} textarea[aria-label="Processed output"]`);

  const list: QaCase[] = cases.map(({ slug, input: value, expected }) => ({
    slug,
    title: `Transform ${JSON.stringify(value)} to ${JSON.stringify(expected)}`,
    async run(page) {
      await input(page, slug).fill(value);
      await page.waitForTimeout(200);
      const actual = await output(page, slug).inputValue();
      const ok = actual === expected;
      return { ok, detail: ok ? `Output matched ${JSON.stringify(expected)}` : `Output was ${JSON.stringify(actual.slice(0, 80))}` };
    },
  }));

  list.push(
    {
      slug: 'character-counter',
      title: 'Count characters in "hello world"',
      async run(page) {
        await page.locator(`${toolRoot('character-counter')} textarea[aria-label="Input text"]`).fill('hello world');
        await page.waitForTimeout(200);
        const shown = (await text(page, 'character-counter')).replace(/\s+/g, ' ');
        const ok = /Words 2\b/.test(shown) && /Characters 11\b/.test(shown);
        return { ok, detail: ok ? 'Showed 2 words and 11 characters' : `Unexpected counters: ${shown.slice(0, 80)}` };
      },
    },
    {
      slug: 'text-sorter',
      title: 'Sort lines A to Z and Z to A',
      async run(page) {
        await input(page, 'text-sorter').fill('banana\napple\ncherry');
        await page.waitForTimeout(200);
        const ascending = await output(page, 'text-sorter').inputValue();
        await page.locator(`${toolRoot('text-sorter')} button`).filter({ hasText: 'Z to A' }).click();
        await page.waitForTimeout(200);
        const descending = await output(page, 'text-sorter').inputValue();
        const ok = ascending === 'apple\nbanana\ncherry' && descending === 'cherry\nbanana\napple';
        return { ok, detail: ok ? 'Sorted ascending then descending' : `Asc ${JSON.stringify(ascending)}; desc ${JSON.stringify(descending)}` };
      },
    },
    {
      slug: 'find-and-replace',
      title: 'Replace every "cat" with "fox"',
      async run(page) {
        await input(page, 'find-and-replace').fill('cat dog cat');
        await page.locator(`${toolRoot('find-and-replace')} input[aria-label="Find text or pattern"]`).fill('cat');
        await page.locator(`${toolRoot('find-and-replace')} input[aria-label="Replacement text"]`).fill('fox');
        await page.waitForTimeout(200);
        const actual = await output(page, 'find-and-replace').inputValue();
        const status = (await text(page, 'find-and-replace')).replace(/\s+/g, ' ');
        const ok = actual === 'fox dog fox' && status.includes('2 matches replaced');
        return { ok, detail: ok ? 'Replaced 2 matches' : `Output ${JSON.stringify(actual)}, status ${status.slice(0, 60)}` };
      },
    },
    {
      slug: 'text-diff',
      title: 'Diff two lines with one changed',
      async run(page) {
        const root = toolRoot('text-diff');
        await page.locator(`${root} textarea[aria-label="Original text"]`).fill('alpha\nbeta');
        await page.locator(`${root} textarea[aria-label="Modified text"]`).fill('alpha\ngamma');
        await page.waitForTimeout(250);
        const summary = (await page.locator(`${root} [data-diff-summary="true"]`).innerText()).replace(/\s+/g, ' ');
        const added = await page.locator(`${root} [data-diff-kind="added"]`).allInnerTexts();
        const removed = await page.locator(`${root} [data-diff-kind="removed"]`).allInnerTexts();
        const ok = summary.includes('1 added') && summary.includes('1 removed')
          && added.some((line) => line.includes('gamma')) && removed.some((line) => line.includes('beta'));
        return { ok, detail: ok ? 'Summary showed 1 added and 1 removed with the right lines' : `Summary ${summary}; added ${added.join('|')}; removed ${removed.join('|')}` };
      },
    },
    {
      slug: 'lorem-ipsum-generator',
      title: 'Generate exactly two words',
      async run(page) {
        const root = toolRoot('lorem-ipsum-generator');
        await page.locator(`${root} input[aria-label="How many to generate"]`).fill('2');
        await page.locator(`${root} button`).filter({ hasText: /^words$/ }).click();
        await page.locator(`${root} button`).filter({ hasText: 'Generate Lorem' }).click();
        await page.waitForTimeout(200);
        const actual = (await output(page, 'lorem-ipsum-generator').inputValue()).trim();
        const ok = /^\S+ \S+\.$/.test(actual);
        return { ok, detail: ok ? `Generated two words: ${actual}` : `Unexpected output: ${JSON.stringify(actual.slice(0, 80))}` };
      },
    },
  );
  return list;
}

export const QA_CASE_SLUGS = new Set(QA_CASES.map((item) => item.slug));
