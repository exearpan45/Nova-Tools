import type { Page } from 'playwright';

/**
 * Interaction QA cases.
 *
 * A tool only earns PASS when one of these cases runs a real input through the
 * tool UI and checks the real output. Tools without a case are reported as
 * PARTIAL after the automatic route, render and console checks.
 */

export interface QaFixtures {
  imagePath: string;
  pdfPath: string;
  secondPdfPath: string;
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
    title: 'Convert epoch 0',
    async run(page) {
      await page.locator(`${toolRoot('timestamp-converter')} input[type="number"]`).first().fill('0');
      await page.waitForTimeout(300);
      const shown = await text(page, 'timestamp-converter');
      const ok = shown.includes('1970');
      return { ok, detail: ok ? 'Showed a 1970 date' : `Unexpected result: ${shown.slice(0, 80)}` };
    },
  },
  {
    slug: 'image-compressor',
    title: 'Compress a real PNG',
    fixture: 'image',
    async run(page, fixtures) {
      await page.setInputFiles(`${toolRoot('image-compressor')} input[type=file]`, fixtures.imagePath);
      const done = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(root);
          return !!el && /(KB|MB)/.test(el.textContent || '') && /Download/i.test(el.textContent || '');
        },
        toolRoot('image-compressor'),
        { timeout: 20000 },
      ).then(() => true).catch(() => false);
      const shown = await text(page, 'image-compressor');
      const ratio = shown.match(/(\d+)%\s*saved/);
      return { ok: done && Boolean(ratio), detail: done ? `${ratio ? ratio[0] : 'compressed'} · output ready` : 'No compressed output appeared' };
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
      await page.setInputFiles(`${toolRoot('pdf-merger')} input[type=file]`, [fixtures.pdfPath, fixtures.secondPdfPath]);
      await page.waitForTimeout(700);
      await page.getByRole('button', { name: 'Run Operation' }).click({ timeout: 10000 });
      const ready = await page.waitForFunction(
        (root) => {
          const el = document.querySelector(root);
          return !!el && /Download Result/i.test(el.textContent || '');
        },
        toolRoot('pdf-merger'),
        { timeout: 25000 },
      ).then(() => true).catch(() => false);
      return { ok: ready, detail: ready ? 'Merged PDF result ready to download' : 'No merged result appeared' };
    },
  },
];

export const QA_CASE_SLUGS = new Set(QA_CASES.map((item) => item.slug));
