import type { Page } from 'playwright';
import type { QaCase, QaFixtures } from './tool-qa-cases';

/**
 * Individual browser QA cases for the NOVA everyday suite (text helpers,
 * calculators, unit converters, media/PDF utilities and small planners).
 * Every case enters real values through the visible form and checks the
 * rendered result.
 */

const root = (slug: string) => `[data-tool-slug="${slug}"]`;

const field = (page: Page, slug: string, label: string) =>
  page.locator(root(slug)).getByLabel(label, { exact: true }).first();

async function fill(page: Page, slug: string, label: string, value: string) {
  await field(page, slug, label).fill(value);
}

async function choose(page: Page, slug: string, label: string, value: string) {
  await field(page, slug, label).selectOption(value);
}

async function press(page: Page, slug: string, name: string) {
  await page.locator(root(slug)).getByRole('button', { name, exact: true }).first().click();
}

async function outText(page: Page, slug: string): Promise<string> {
  const out = page.locator(`${root(slug)} [data-action="output"]`).first();
  await out.waitFor({ state: 'visible', timeout: 8000 });
  return (await out.innerText()).replace(/\r\n/g, '\n').trim();
}

async function bodyText(page: Page, slug: string): Promise<string> {
  return (await page.locator(root(slug)).innerText()).replace(/\s+/g, ' ');
}

/** Wait until the compacted body text contains every expected fragment. */
async function waitForBody(page: Page, slug: string, parts: string[], timeout = 8000): Promise<{ ok: boolean; missing: string[]; text: string }> {
  let missing = parts;
  let text = '';
  const started = Date.now();
  while (Date.now() - started < timeout) {
    text = await bodyText(page, slug);
    // innerText reflects CSS text-transform, so labels styled uppercase come back
    // in capitals; compare case-insensitively to stay independent of styling.
    const lower = text.toLowerCase();
    missing = parts.filter((part) => !lower.includes(part.toLowerCase()));
    if (!missing.length) break;
    await page.waitForTimeout(150);
  }
  return { ok: missing.length === 0, missing, text };
}

/** Wait until the output area contains every expected fragment. */
async function waitForOut(page: Page, slug: string, parts: string[], timeout = 8000): Promise<{ ok: boolean; missing: string[]; out: string }> {
  let missing = parts;
  let out = '';
  const started = Date.now();
  for (;;) {
    try {
      out = await outText(page, slug);
      missing = parts.filter((part) => !out.includes(part));
      if (!missing.length) break;
    } catch {
      out = '';
    }
    if (Date.now() - started > timeout) break;
    await page.waitForTimeout(150);
  }
  return { ok: missing.length === 0, missing, out };
}

const bodyCase = (
  slug: string,
  title: string,
  setup: (page: Page, fixtures: QaFixtures) => Promise<void>,
  expectParts: string[],
): QaCase => ({
  slug,
  title,
  async run(page, fixtures) {
    await setup(page, fixtures);
    const result = await waitForBody(page, slug, expectParts);
    return {
      ok: result.ok,
      detail: result.ok ? `Page shows: ${expectParts.join(' · ')}` : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 180)}`,
    };
  },
});

const outCase = (
  slug: string,
  title: string,
  setup: (page: Page, fixtures: QaFixtures) => Promise<void>,
  expectParts: string[],
): QaCase => ({
  slug,
  title,
  async run(page, fixtures) {
    await setup(page, fixtures);
    const result = await waitForOut(page, slug, expectParts);
    return {
      ok: result.ok,
      detail: result.ok ? `Output shows: ${expectParts.join(' · ')}` : `Missing ${result.missing.join(' | ')} — output: ${result.out.slice(0, 160)}`,
    };
  },
});

export const CASES: QaCase[] = [
  /* ------------------------------------------------------------ text helpers */
  outCase('sentence-case-converter', 'Sentence-case a shouted paragraph', async (page) => {
    await fill(page, 'sentence-case-converter', 'Text', 'HELLO WORLD. THIS IS NOVA!');
  }, ['Hello world. This is nova!']),
  outCase('text-repeater', 'Repeat NOVA three times with spaces', async (page) => {
    await fill(page, 'text-repeater', 'Text to repeat', 'NOVA');
    await fill(page, 'text-repeater', 'Repeat count (1–500)', '3');
    await choose(page, 'text-repeater', 'Separator', ' ');
    await press(page, 'text-repeater', 'Repeat text');
  }, ['NOVA NOVA NOVA']),
  outCase('word-frequency-counter', 'Count repeated words in a short sentence', async (page) => {
    await fill(page, 'word-frequency-counter', 'Text', 'go go stop go');
  }, ['go\t3\t75.00%']),
  outCase('line-numbering-tool', 'Number non-empty lines from 1', async (page) => {
    await fill(page, 'line-numbering-tool', 'Lines', 'alpha\n\nbeta');
    await page.locator(root('line-numbering-tool')).getByLabel('Skip empty lines').check();
  }, ['1. alpha\n2. beta']),
  outCase('email-extractor', 'Extract two email addresses', async (page) => {
    await fill(page, 'email-extractor', 'Text', 'Mail zeta@example.com or alpha@nova.test today.');
  }, ['alpha@nova.test\nzeta@example.com']),
  outCase('url-extractor', 'Extract two links from text', async (page) => {
    await fill(page, 'url-extractor', 'Text', 'See https://nova.example/a and http://x.test/b now.');
  }, ['https://nova.example/a\nhttp://x.test/b']),
  outCase('remove-punctuation', 'Strip punctuation but keep the apostrophe', async (page) => {
    await fill(page, 'remove-punctuation', 'Text', "Hello, world! It's fine.");
  }, ["Hello world It's fine"]),
  outCase('css-minifier', 'Minify a CSS rule and drop its comment', async (page) => {
    await fill(page, 'css-minifier', 'CSS source', '.a {\n  /* note */\n  color: red;\n  margin: 0px 4px;\n}');
    await press(page, 'css-minifier', 'Minify');
  }, ['.a{color:red;margin:0px 4px}']),
  outCase('javascript-minifier', 'Minify JavaScript and drop its comment', async (page) => {
    await fill(page, 'javascript-minifier', 'JavaScript source', 'const x = 1; // note\nconst y = x + 2;');
    await press(page, 'javascript-minifier', 'Minify');
  }, ['const x=1;const y=x+2;']),
  outCase('xml-formatter', 'Indent a compact XML document', async (page) => {
    await fill(page, 'xml-formatter', 'XML input', '<a><b>1</b></a>');
    await press(page, 'xml-formatter', 'Format XML');
  }, ['<a>', '  <b>', '1', '</b>', '</a>']),
  outCase('html-to-text', 'Turn headings and paragraphs into plain text', async (page) => {
    await fill(page, 'html-to-text', 'HTML input', '<h1>Hello</h1><p>World</p>');
  }, ['Hello\nWorld']),

  /* ------------------------------------------------------------- calculators */
  bodyCase('simple-interest-calculator', 'Simple interest on 1000 at 5% for 2 years', async (page) => {
    await fill(page, 'simple-interest-calculator', 'Principal', '1000');
    await fill(page, 'simple-interest-calculator', 'Annual rate (%)', '5');
    await fill(page, 'simple-interest-calculator', 'Time (years)', '2');
  }, ['Total interest 100', 'Total amount 1,100']),
  bodyCase('compound-interest-calculator', 'Compound 1000 at 10% yearly for 1 year', async (page) => {
    await fill(page, 'compound-interest-calculator', 'Principal', '1000');
    await fill(page, 'compound-interest-calculator', 'Annual rate (%)', '10');
    await fill(page, 'compound-interest-calculator', 'Years', '1');
    await choose(page, 'compound-interest-calculator', 'Compounds per year', '1');
  }, ['Final amount 1,100', 'Interest earned 100']),
  bodyCase('profit-loss-calculator', 'Profit on three units bought at 80 and sold at 100', async (page) => {
    await fill(page, 'profit-loss-calculator', 'Cost price per unit', '80');
    await fill(page, 'profit-loss-calculator', 'Selling price per unit', '100');
    await fill(page, 'profit-loss-calculator', 'Quantity', '3');
  }, ['Profit 60', 'Margin 20.00%', 'Markup 25.00%']),
  bodyCase('average-calculator', 'Mean median and mode of five numbers', async (page) => {
    await fill(page, 'average-calculator', 'Numbers', '12, 18, 9, 24, 18');
  }, ['Count 5', 'Sum 81', 'Mean 16.2', 'Median 18', 'Mode 18', 'Minimum 9', 'Maximum 24', 'Range 15']),
  bodyCase('ratio-calculator', 'Simplify 16 : 24', async (page) => {
    await fill(page, 'ratio-calculator', 'First value (A)', '16');
    await fill(page, 'ratio-calculator', 'Second value (B)', '24');
  }, ['Simplified ratio 2 : 3', 'A is 0.6667 times B.']),
  bodyCase('percentage-change-calculator', 'Percentage increase from 120 to 150', async (page) => {
    await fill(page, 'percentage-change-calculator', 'Original value', '120');
    await fill(page, 'percentage-change-calculator', 'New value', '150');
  }, ['Percentage increase', '+25%', 'Absolute change: 30']),
  {
    slug: 'prime-number-checker',
    title: 'Recognise 97 as prime and 98 as composite',
    async run(page) {
      await fill(page, 'prime-number-checker', 'Whole number', '97');
      const prime = await waitForBody(page, 'prime-number-checker', ['97 is prime.']);
      await fill(page, 'prime-number-checker', 'Whole number', '98');
      const composite = await waitForBody(page, 'prime-number-checker', ['98 is not prime.', 'Factors below 98: 2, 7, 14, 49']);
      return {
        ok: prime.ok && composite.ok,
        detail: prime.ok && composite.ok ? '97 reported prime; 98 reported not prime with factors 2, 7, 14, 49' : `${prime.text.slice(0, 160)}`,
      };
    },
  },
  outCase('factorial-calculator', 'Compute 5!', async (page) => {
    await fill(page, 'factorial-calculator', 'n', '5');
  }, ['120']),
  bodyCase('gcd-lcm-calculator', 'Find GCD and LCM of 12 18 and 24', async (page) => {
    await fill(page, 'gcd-lcm-calculator', 'Positive numbers', '12, 18, 24');
  }, ['GCD 6', 'LCM 72']),
  outCase('number-to-words', 'Write 42 in words', async (page) => {
    await fill(page, 'number-to-words', 'Number', '42');
  }, ['forty-two']),
  outCase('scientific-notation-converter', 'Convert 0.00042 to scientific notation', async (page) => {
    await fill(page, 'scientific-notation-converter', 'Number', '0.00042');
    await fill(page, 'scientific-notation-converter', 'Significant figures', '4');
    await press(page, 'scientific-notation-converter', 'Convert');
  }, ['4.200 × 10^-4', 'Engineering form: 420.000 × 10^-6']),
  bodyCase('working-days-calculator', 'Count working days in a full week', async (page) => {
    await fill(page, 'working-days-calculator', 'Start date', '2026-03-02');
    await fill(page, 'working-days-calculator', 'End date', '2026-03-08');
  }, ['Working days 5', 'Weekend days 2', 'All days 7']),

  /* -------------------------------------------------------------- converters */
  bodyCase('pressure-converter', 'Convert 1000 Pa to kPa', async (page) => {
    await fill(page, 'pressure-converter', 'Pressure value', '1000');
  }, ['Converted value 1']),
  bodyCase('energy-converter', 'Convert 1000 J to kJ', async (page) => {
    await fill(page, 'energy-converter', 'Energy value', '1000');
  }, ['Converted value 1']),
  bodyCase('power-converter', 'Convert 1000 W to kW', async (page) => {
    await fill(page, 'power-converter', 'Power value', '1000');
  }, ['Converted value 1']),
  bodyCase('angle-converter', 'Convert 180 degrees to radians', async (page) => {
    await fill(page, 'angle-converter', 'Angle value', '180');
  }, ['Converted value 3.141593']),
  bodyCase('frequency-converter', 'Convert 1000 Hz to kHz', async (page) => {
    await fill(page, 'frequency-converter', 'Frequency value', '1000');
  }, ['Converted value 1']),
  bodyCase('fuel-economy-converter', 'Convert 5 km/L to 20 L/100 km', async (page) => {
    await fill(page, 'fuel-economy-converter', 'Fuel economy value', '5');
  }, ['Converted value 20']),
  bodyCase('word-density-checker', 'Show density for beta repeated twice in four words', async (page) => {
    await fill(page, 'word-density-checker', 'Content', 'alpha beta beta gamma');
  }, ['beta', '2 · 50.00%']),
  bodyCase('unit-price-calculator', 'Compare 10 for 2 kg with 4 for 0.5 kg', async (page) => {
    await fill(page, 'unit-price-calculator', 'Offer A price', '10');
    await fill(page, 'unit-price-calculator', 'Offer A quantity', '2');
    await fill(page, 'unit-price-calculator', 'Offer B price', '4');
    await fill(page, 'unit-price-calculator', 'Offer B quantity', '0.5');
  }, ['Offer A per kg 5.00', 'Offer B per kg 8.00', 'Offer A has the lower unit price.']),

  /* ----------------------------------------------------------- media and PDF */
  {
    slug: 'base64-to-image',
    title: 'Decode a data URL into a preview image',
    async run(page) {
      await fill(
        page,
        'base64-to-image',
        'Base64 or data URL',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      );
      const img = page.locator(`${root('base64-to-image')} img[alt="Decoded preview"]`);
      await img.waitFor({ state: 'visible', timeout: 6000 });
      const src = (await img.getAttribute('src')) || '';
      const ok = src.startsWith('data:image/png;base64,');
      return { ok, detail: ok ? 'Decoded preview image rendered from the data URL' : `Unexpected preview src: ${src.slice(0, 60)}` };
    },
  },
  {
    slug: 'favicon-generator',
    title: 'Generate six favicon sizes from the sample image',
    fixture: 'image',
    async run(page, fixtures) {
      await page.locator(`${root('favicon-generator')} input[type="file"]`).setInputFiles(fixtures.imagePath);
      await page.locator(`${root('favicon-generator')} img[alt="512 by 512 icon"]`).waitFor({ state: 'visible', timeout: 8000 });
      const links = page.locator(`${root('favicon-generator')} a[download]`);
      const count = await links.count();
      const names: string[] = [];
      for (let i = 0; i < count; i += 1) names.push((await links.nth(i).getAttribute('download')) || '');
      // Icons are named after the uploaded file: sample-favicon-16x16.png, sample-pwa-512x512.png, ...
      const expected = ['favicon-16x16.png', 'favicon-32x32.png', 'favicon-48x48.png', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'];
      const ok = count === 6 && expected.every((name) => names.some((item) => item.endsWith(name)));
      return { ok, detail: ok ? `Generated all six icons: ${names.join(', ')}` : `Found ${count} downloads: ${names.join(', ')}` };
    },
  },
  {
    slug: 'image-metadata-viewer',
    title: 'Read name format and dimensions of the sample image',
    fixture: 'image',
    async run(page, fixtures) {
      await page.locator(`${root('image-metadata-viewer')} input[type="file"]`).setInputFiles(fixtures.imagePath);
      const result = await waitForBody(page, 'image-metadata-viewer', ['File name', 'sample.png', 'Format', 'PNG', 'Dimensions', '320 × 240', 'Aspect ratio', '4:3']);
      return { ok: result.ok, detail: result.ok ? 'Reported sample.png, PNG, 320 × 240, 4:3' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 220)}` };
    },
  },
  {
    slug: 'pdf-page-counter',
    title: 'Count the two pages of a PDF',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await page.locator(`${root('pdf-page-counter')} input[type="file"]`).setInputFiles(fixtures.blankPdfPath);
      const result = await waitForBody(page, 'pdf-page-counter', ['Page count', '2', 'blank-pages.pdf']);
      return { ok: result.ok, detail: result.ok ? 'Reported 2 pages for blank-pages.pdf' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 220)}` };
    },
  },
  {
    slug: 'pdf-metadata-viewer',
    title: 'Show the page count and empty metadata fields of a PDF',
    fixture: 'pdfs',
    async run(page, fixtures) {
      await page.locator(`${root('pdf-metadata-viewer')} input[type="file"]`).setInputFiles(fixtures.blankPdfPath);
      const result = await waitForBody(page, 'pdf-metadata-viewer', ['File name', 'blank-pages.pdf', 'Page count', '2', 'Title', 'Not set']);
      return { ok: result.ok, detail: result.ok ? 'Reported file name, page count 2 and unset Title' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 220)}` };
    },
  },
  {
    slug: 'pdf-watermark',
    title: 'Stamp a NOVA QA watermark and get a download link',
    fixture: 'pdfs',
    async run(page, fixtures) {
      const r = root('pdf-watermark');
      await page.locator(`${r} input[type="file"]`).setInputFiles(fixtures.pdfPath);
      await fill(page, 'pdf-watermark', 'Watermark text', 'NOVA QA');
      // The tool saves the result through a programmatic anchor, so listen for the browser download event.
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        page.locator(r).getByRole('button', { name: 'Add watermark and download' }).click(),
      ]);
      const name = download.suggestedFilename();
      await download.cancel().catch(() => undefined);
      const ok = name === 'one-watermarked.pdf';
      return { ok, detail: ok ? 'Triggered download of one-watermarked.pdf' : `Unexpected download name: ${name}` };
    },
  },
  {
    slug: 'world-clock',
    title: 'Show default zones and add Asia/Tokyo',
    async run(page) {
      await choose(page, 'world-clock', 'Add a time zone', 'Asia/Tokyo');
      await press(page, 'world-clock', 'Add');
      const result = await waitForBody(page, 'world-clock', ['UTC', 'Europe/London', 'America/New_York', 'Asia/Kolkata', 'Asia/Tokyo', 'Tokyo']);
      const timeOk = /\d{2}:\d{2}/.test(result.text);
      return { ok: result.ok && timeOk, detail: result.ok && timeOk ? 'Five zones shown with clock times after adding Asia/Tokyo' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 180)}` };
    },
  },
  {
    slug: 'countdown-timer',
    title: 'Set 1:30 start it and pause',
    async run(page) {
      const r = root('countdown-timer');
      const timer = page.locator(`${r} [role="timer"]`);
      await fill(page, 'countdown-timer', 'Minutes', '1');
      await fill(page, 'countdown-timer', 'Seconds', '30');
      const ready = (await timer.innerText()).trim();
      await page.locator(r).getByRole('button', { name: 'Start', exact: true }).click();
      await page.waitForTimeout(2400);
      const running = (await timer.innerText()).trim();
      await page.locator(r).getByRole('button', { name: 'Pause', exact: true }).click();
      await page.waitForTimeout(1300);
      const paused = (await timer.innerText()).trim();
      await page.waitForTimeout(1300);
      const after = (await timer.innerText()).trim();
      const ok = ready === '01:30' && /^01:2[0-9]$/.test(running) && paused === after;
      return { ok, detail: ok ? `01:30 → counting (${running}) → paused at ${paused}` : `ready=${ready} running=${running} paused=${paused} after=${after}` };
    },
  },
  {
    slug: 'pin-generator',
    title: 'Generate seven six-digit PINs',
    async run(page) {
      await fill(page, 'pin-generator', 'Digits (4–12)', '6');
      await fill(page, 'pin-generator', 'How many (1–50)', '7');
      await press(page, 'pin-generator', 'Generate PINs');
      const out = await outText(page, 'pin-generator');
      const lines = out.split('\n').map((line) => line.trim()).filter(Boolean);
      const ok = lines.length === 7 && lines.every((line) => /^\d{6}$/.test(line));
      return { ok, detail: ok ? `Generated 7 PINs of 6 digits (first: ${lines[0]})` : `Got ${lines.length} lines: ${out.slice(0, 80)}` };
    },
  },
  {
    slug: 'username-generator',
    title: 'Generate six usernames with trailing digits',
    async run(page) {
      await press(page, 'username-generator', 'Generate usernames');
      const out = await outText(page, 'username-generator');
      const lines = out.split('\n').map((line) => line.trim()).filter(Boolean);
      const ok = lines.length === 6 && lines.every((line) => /^[a-z]+[._-][a-z]+[._-]\d{2}$/.test(line));
      return { ok, detail: ok ? `Generated 6 usernames (first: ${lines[0]})` : `Got ${lines.length} lines: ${out.slice(0, 100)}` };
    },
  },
  {
    slug: 'random-date-generator',
    title: 'Generate four dates inside January 2026',
    async run(page) {
      await fill(page, 'random-date-generator', 'Earliest date', '2026-01-01');
      await fill(page, 'random-date-generator', 'Latest date', '2026-01-31');
      await fill(page, 'random-date-generator', 'How many', '4');
      await press(page, 'random-date-generator', 'Generate dates');
      const out = await outText(page, 'random-date-generator');
      const lines = out.split('\n').map((line) => line.trim()).filter(Boolean);
      const ok = lines.length === 4 && lines.every((line) => /^2026-01-\d{2}$/.test(line));
      return { ok, detail: ok ? `Generated 4 dates in January 2026: ${lines.join(', ')}` : `Got ${lines.length} lines: ${out.slice(0, 100)}` };
    },
  },
  outCase('sitemap-xml-generator', 'Build a sitemap with monthly change frequency', async (page) => {
    await fill(page, 'sitemap-xml-generator', 'URLs', 'https://nova.example/\nhttps://nova.example/about');
    await choose(page, 'sitemap-xml-generator', 'Change frequency', 'monthly');
    await press(page, 'sitemap-xml-generator', 'Build sitemap');
  }, [
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '<loc>https://nova.example/</loc>',
    '<loc>https://nova.example/about</loc>',
    '<changefreq>monthly</changefreq>',
    '<priority>0.8</priority>',
  ]),
  outCase('utm-builder', 'Build a tagged campaign link', async (page) => {
    await fill(page, 'utm-builder', 'Source (required)', 'audit');
  }, [
    'https://example.com/landing?',
    'utm_source=audit',
    'utm_medium=email',
    'utm_campaign=spring-launch',
  ]),
  outCase('rot13-converter', 'ROT13-encode Hello', async (page) => {
    await fill(page, 'rot13-converter', 'Text (encoded or plain)', 'Hello');
  }, ['Uryyb']),
  outCase('morse-code-converter', 'Encode SOS as Morse code', async (page) => {
    await chooseMorse(page);
  }, ['... --- ...']),
  outCase('binary-text-converter', 'Encode AB as binary', async (page) => {
    await fill(page, 'binary-text-converter', 'Text', 'AB');
  }, ['01000001 01000010']),
  {
    slug: 'hmac-generator',
    title: 'Match the RFC 4231 HMAC-SHA256 test vector',
    async run(page) {
      const expected = 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8';
      await fill(page, 'hmac-generator', 'Message', 'The quick brown fox jumps over the lazy dog');
      await fill(page, 'hmac-generator', 'Secret key', 'key');
      await choose(page, 'hmac-generator', 'Hash algorithm', 'SHA-256');
      await press(page, 'hmac-generator', 'Generate HMAC');
      const result = await waitForOut(page, 'hmac-generator', [expected]);
      return { ok: result.ok, detail: result.ok ? 'HMAC-SHA256 matched the RFC 4231 test vector' : `Output: ${result.out.slice(0, 100)}` };
    },
  },
  bodyCase('crc32-checksum', 'Match the standard CRC-32 check value', async (page) => {
    await fill(page, 'crc32-checksum', 'Text', '123456789');
  }, ['CRC-32 (hex) cbf43926']),
  {
    slug: 'checklist-maker',
    title: 'Add two items and tick the first one',
    async run(page) {
      const r = root('checklist-maker');
      const input = page.locator(`${r} input[aria-label="New checklist item"]`);
      for (const item of ['Buy milk', 'Call bank']) {
        await input.fill(item);
        await page.locator(r).getByRole('button', { name: 'Add', exact: true }).click();
      }
      const before = await waitForBody(page, 'checklist-maker', ['0 of 2 done', '0%', 'Buy milk', 'Call bank']);
      await page.locator(`${r} input[aria-label="Mark Buy milk"]`).check();
      const after = await waitForBody(page, 'checklist-maker', ['1 of 2 done', '50%']);
      const ok = before.ok && after.ok;
      return { ok, detail: ok ? 'Added 2 items (0 of 2, 0%) and ticked one (1 of 2, 50%)' : `before=${before.text.slice(0, 100)} after=${after.text.slice(0, 100)}` };
    },
  },
  {
    slug: 'daily-task-planner',
    title: 'Add a task and see the completion summary',
    async run(page) {
      const r = root('daily-task-planner');
      await page.locator(`${r} input[aria-label="Task title"]`).fill('Write report');
      await page.locator(`${r} input[aria-label="Task time"]`).fill('14:30');
      await page.locator(r).getByRole('button', { name: 'Add', exact: true }).click();
      const result = await waitForBody(page, 'daily-task-planner', ['Write report', '14:30', '0 of 1 tasks complete']);
      return { ok: result.ok, detail: result.ok ? 'Task "Write report" listed at 14:30 with 0 of 1 complete' : `Missing ${result.missing.join(' | ')} — text: ${result.text.slice(0, 160)}` };
    },
  },
];

async function chooseMorse(page: Page) {
  await fill(page, 'morse-code-converter', 'Plain text', 'SOS');
}
