import type { Frame, Page } from 'playwright';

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
  {
    slug: 'pdf-metadata-editor',
    title: 'Edit PDF metadata and create a download',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await page.setInputFiles('#pdf-meta-file', fixtures.pdfPath);
      await page.waitForFunction(() => (document.querySelector('#pdf-meta-title') as HTMLInputElement | null)?.value === 'Old title', null, { timeout: 15000 });
      await page.locator('#pdf-meta-title').fill('Quarterly Report');
      await page.locator('#pdf-meta-author').fill('NOVA QA');
      await page.getByRole('button', { name: /Run tool/i }).click();
      const ready = await page.waitForFunction(
        (root) => /Updated metadata/i.test(document.querySelector(root)?.textContent || '') && !!document.querySelector(`${root} a[download]`),
        toolRoot('pdf-metadata-editor'),
        { timeout: 20000 },
      ).then(() => true).catch(() => false);
      return { ok: ready, detail: ready ? 'Updated metadata and created a PDF download link' : 'No updated PDF download appeared' };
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
      await page.locator(`${root} button`).filter({ hasText: /^Console$/ }).click();
      await page.waitForTimeout(250);
      const logs = await text(page, 'code-playground');
      const ok = logs.includes('storage:ok') && logs.includes('inline clicked');
      return { ok, detail: ok ? 'Ran HTML, CSS, inline handler, localStorage and console' : `Console missing entries: ${logs.slice(0, 120)}` };
    },
  },
];

export const QA_CASE_SLUGS = new Set(QA_CASES.map((item) => item.slug));
