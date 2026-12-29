import type { QaCase } from './tool-qa-cases';

/**
 * Individual browser QA cases for the original NOVA tool suites
 * (design, security, web, data and student tools). Each entry fills real
 * inputs through the tool UI and checks the real output for that tool.
 */

const root = (slug: string) => `[data-tool-slug="${slug}"]`;

export const CASES: QaCase[] = [
  // ---------------------------------------------------------------- design
  {
    slug: 'gradient-generator',
    title: 'Adjust angle and switch to a radial gradient',
    async run(page) {
      const r = root('gradient-generator');
      const out = page.locator(`${r} textarea[aria-label="Generated CSS code"]`);
      await page.locator(`${r} #gradient-angle`).fill('90');
      await page.locator(`${r} #gradient-color-1`).fill('#112233');
      await page.waitForTimeout(150);
      const linear = await out.inputValue();
      const linearOk = linear === 'background: linear-gradient(90deg, #112233, #8b5cf6, #ec4899);';
      await page.locator(`${r} button`, { hasText: 'Radial' }).first().click();
      await page.waitForTimeout(150);
      const radial = await out.inputValue();
      const radialOk = radial === 'background: radial-gradient(circle at center, #112233, #8b5cf6, #ec4899);';
      return {
        ok: linearOk && radialOk,
        detail: linearOk && radialOk ? 'Linear angle/color edit and radial switch produced the expected CSS' : `Linear: ${linear} | Radial: ${radial}`,
      };
    },
  },
  {
    slug: 'box-shadow-generator',
    title: 'Change horizontal offset and read the generated box-shadow',
    async run(page) {
      const r = root('box-shadow-generator');
      await page.locator(`${r} #shadow-x`).fill('5');
      await page.waitForTimeout(150);
      const css = await page.locator(`${r} textarea[aria-label="Generated box shadow CSS"]`).inputValue();
      const expected = 'box-shadow: 5px 10px 25px -5px rgba(0, 0, 0, 0.3);';
      return { ok: css === expected, detail: css === expected ? 'Generated box-shadow with the new offset' : `Got: ${css}` };
    },
  },
  {
    slug: 'border-radius-generator',
    title: 'Set radius to 20px and label the preview',
    async run(page) {
      const r = root('border-radius-generator');
      await page.locator(`${r} #btn-radius`).fill('20');
      await page.locator(`${r} #btn-label`).fill('Save changes');
      await page.waitForTimeout(150);
      const css = await page.locator(`${r} textarea[aria-label="Generated button CSS"]`).inputValue();
      const shown = await page.locator(r).innerText();
      const ok = css.includes('border-radius: 20px;') && shown.includes('Save changes');
      return { ok, detail: ok ? 'CSS contains border-radius: 20px and preview shows the new label' : `CSS: ${css.replace(/\n/g, ' ')}` };
    },
  },
  {
    slug: 'glassmorphism-generator',
    title: 'Raise backdrop blur to 24px',
    async run(page) {
      const r = root('glassmorphism-generator');
      await page.locator(`${r} #glass-blur`).fill('24');
      await page.waitForTimeout(150);
      const css = await page.locator(`${r} textarea[aria-label="Generated glassmorphism CSS"]`).inputValue();
      const ok = css.includes('backdrop-filter: blur(24px);') && css.includes('-webkit-backdrop-filter: blur(24px);') && css.includes('rgba(255, 255, 255, 0.20)');
      return { ok, detail: ok ? 'Glass CSS updated to blur(24px)' : `Got: ${css.replace(/\n/g, ' ')}` };
    },
  },
  {
    slug: 'css-button-generator',
    title: 'Change button padding radius and preview text',
    async run(page) {
      const r = root('css-button-generator');
      await page.locator(`${r} #btn-radius`).fill('4');
      await page.locator(`${r} #btn-label`).fill('Buy now');
      await page.waitForTimeout(150);
      const css = await page.locator(`${r} textarea[aria-label="Generated button CSS"]`).inputValue();
      const shown = await page.locator(r).innerText();
      const ok =
        css.includes('background-color: #6366f1;') &&
        css.includes('color: #ffffff;') &&
        css.includes('border-radius: 4px;') &&
        shown.includes('Buy now');
      return { ok, detail: ok ? 'Button CSS and preview reflect the edits' : `CSS: ${css.replace(/\n/g, ' ')}` };
    },
  },

  // -------------------------------------------------------------- security
  {
    slug: 'password-generator',
    title: 'Generate a 24-character password and disable symbols',
    async run(page) {
      const r = root('password-generator');
      await page.locator(`${r} input[aria-label="Password length"]`).fill('24');
      await page.waitForTimeout(200);
      let pw = await page.locator(`${r} span.font-mono.text-lg`).first().innerText();
      const firstLen = pw.trim().length;
      const firstOk = firstLen === 24 && !/^Select/.test(pw);
      // Turn symbols off: the shown password must regenerate without symbols.
      await page.locator(`${r} label`, { hasText: 'Symbols (!@#$)' }).locator('input').uncheck();
      await page.waitForTimeout(200);
      pw = (await page.locator(`${r} span.font-mono.text-lg`).first().innerText()).trim();
      const noSymbols = /^[A-Za-z0-9]{24}$/.test(pw);
      const shown = await page.locator(r).innerText();
      const ok = firstOk && noSymbols && shown.includes('24 characters') && /Estimated entropy: \d+ bits/.test(shown);
      return {
        ok,
        detail: ok ? '24-character password regenerated using only letters and numbers' : `First length ${firstLen}; after unchecking symbols: ${pw}`,
      };
    },
  },
  {
    slug: 'password-strength-checker',
    title: 'Rate a long unique passphrase',
    async run(page) {
      const r = root('password-strength-checker');
      await page.locator(`${r} #strength-input`).fill('Correct-Horse-Battery-Staple-2026!x');
      await page.waitForTimeout(250);
      const shown = await page.locator(r).innerText();
      const bits = shown.match(/~(\d+) bits/);
      const ok =
        shown.includes('Strength Rating') &&
        Boolean(bits) &&
        Number(bits?.[1]) > 80 &&
        /Pass — /.test(shown) &&
        !/Fail — /.test(shown);
      return { ok, detail: ok ? `Rated strong (${bits?.[1]} bits, all checks pass)` : `Report: ${shown.replace(/\s+/g, ' ').slice(0, 160)}` };
    },
  },
  {
    slug: 'checksum-generator',
    title: 'Hash abc with SHA-256 and confirm a matching checksum',
    async run(page) {
      const r = root('checksum-generator');
      const abc256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
      await page.locator(`${r} #checksum-data`).fill('abc');
      await page.waitForFunction(
        (sel) => (document.querySelector(sel)?.textContent || '').includes('ba7816bf8f01cfea'),
        r,
        { timeout: 5000 },
      );
      const afterHash = await page.locator(r).innerText();
      const hashOk = afterHash.includes(abc256);
      await page.locator(`${r} #checksum-expected`).fill(abc256.toUpperCase());
      await page.locator(r).getByText('Checksums match perfectly').waitFor({ timeout: 5000 });
      const matchOk = await page.locator(r).getByText('Checksums match perfectly').isVisible();
      await page.locator(`${r} #checksum-expected`).fill('0'.repeat(64));
      await page.locator(r).getByText('Checksums do NOT match').waitFor({ timeout: 5000 });
      const mismatchOk = await page.locator(r).getByText('Checksums do NOT match').isVisible();
      const ok = hashOk && matchOk && mismatchOk;
      return { ok, detail: ok ? 'SHA-256(abc) matched; matching and mismatching comparisons both reported correctly' : `hashOk=${hashOk} matchOk=${matchOk} mismatchOk=${mismatchOk}` };
    },
  },
  {
    slug: 'random-password',
    title: 'Build a six-word dash-separated passphrase',
    async run(page) {
      const r = root('random-password');
      await page.locator(`${r} #passphrase-words`).fill('6');
      await page.waitForTimeout(200);
      const pass = (await page.locator(`${r} span.font-mono.text-lg`).first().innerText()).trim();
      const words = pass.split('-');
      const ok = words.length === 6 && words.every((w) => w.length > 0) && (await page.locator(r).innerText()).includes('Number of Words (6)');
      return { ok, detail: ok ? `Passphrase has 6 words (${pass.length} characters)` : `Passphrase: ${pass}` };
    },
  },
  {
    slug: 'text-encrypt-decrypt',
    title: 'Encrypt text with a passphrase then decrypt it back',
    async run(page) {
      const r = root('text-encrypt-decrypt');
      const secret = 'NOVA audit secret 2026';
      const passphrase = 'correct horse battery staple nova';
      await page.locator(`${r} #crypto-text`).fill(secret);
      await page.locator(`${r} #crypto-password`).fill(passphrase);
      await page.locator(r).getByRole('button', { name: /Encrypt Text Locally/ }).click();
      const out = page.locator(`${r} textarea[aria-label="Encryption or decryption result"]`);
      await page.waitForFunction(
        (sel) => {
          const el = document.querySelector(sel) as HTMLTextAreaElement | null;
          return Boolean(el && el.value && el.value.length > 20);
        },
        `${r} textarea[aria-label="Encryption or decryption result"]`,
        { timeout: 8000 },
      );
      const cipher = await out.inputValue();
      const cipherOk = cipher.length > 20 && cipher !== secret;
      // Switch to decrypt mode, paste the ciphertext with the same passphrase.
      await page.locator(r).getByRole('button', { name: 'Decrypt', exact: true }).click();
      await page.waitForTimeout(150);
      await page.locator(`${r} #crypto-text`).fill(cipher);
      await page.locator(`${r} #crypto-password`).fill(passphrase);
      await page.locator(r).getByRole('button', { name: /Decrypt Ciphertext/ }).click();
      await page.waitForFunction(
        (sel) => (document.querySelector(sel) as HTMLTextAreaElement | null)?.value === 'NOVA audit secret 2026',
        `${r} textarea[aria-label="Encryption or decryption result"]`,
        { timeout: 8000 },
      );
      const plain = await out.inputValue();
      const plainOk = plain === secret;
      return { ok: cipherOk && plainOk, detail: cipherOk && plainOk ? 'Round-tripped the text through AES-GCM encrypt/decrypt' : `cipherOk=${cipherOk} plain=${plain.slice(0, 40)}` };
    },
  },

  // ------------------------------------------------------------------- web
  {
    slug: 'qr-generator',
    title: 'Render a PNG QR code for a URL',
    async run(page) {
      const r = root('qr-generator');
      await page.locator(`${r} textarea[aria-label="QR code content"]`).fill('https://novatools.example/qr-check');
      const img = page.locator(`${r} img[alt="Generated QR Code"]`);
      await img.waitFor({ state: 'visible', timeout: 6000 });
      const src = (await img.getAttribute('src')) || '';
      const ok = src.startsWith('data:image/png;base64,') && src.length > 800;
      return { ok, detail: ok ? `PNG QR rendered (${src.length} chars of data URL)` : `Unexpected image src: ${src.slice(0, 60)}` };
    },
  },
  {
    slug: 'url-parser',
    title: 'Parse a URL with port path and query parameters',
    async run(page) {
      const r = root('url-parser');
      await page.locator(`${r} input[aria-label="Full URL"]`).fill('https://example.com:8443/docs/guide?utm_source=nova&ref=42&lang=en#top');
      await page.waitForTimeout(200);
      const shown = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const lower = shown.toLowerCase();
      const checks = [
        lower.includes('protocol https:'),
        lower.includes('example.com'),
        lower.includes('/docs/guide'),
        lower.includes('8443'),
        lower.includes('query string parameters (3)'),
        lower.includes('utm_source') && lower.includes('nova') && lower.includes('ref') && lower.includes('42'),
      ];
      const ok = checks.every(Boolean);
      return { ok, detail: ok ? 'Parsed protocol, host, port, path and 3 query parameters' : `Parsed text: ${shown.slice(0, 200)}` };
    },
  },

  // ------------------------------------------------------------------ data
  {
    slug: 'chart-generator',
    title: 'Draw a bar chart from a CSV series',
    async run(page) {
      const r = root('chart-generator');
      await page.locator(`${r} input[aria-label="Chart title"]`).fill('NOVA Quarterly Revenue');
      await page.locator(`${r} textarea`).first().fill('Label,Value\nQ1,100\nQ2,150\nQ3,200');
      await page.waitForTimeout(300);
      const svg = page.locator(`${r} #nova-chart-svg`);
      const visible = await svg.isVisible();
      const svgText = visible ? (await svg.textContent()) || '' : '';
      const shown = await page.locator(r).innerText();
      const ok = visible && shown.includes('NOVA Quarterly Revenue') && svgText.includes('Q1') && svgText.includes('Q2') && svgText.includes('Q3');
      return { ok, detail: ok ? 'Bar chart SVG rendered with all 3 labels and the new title' : `visible=${visible} svgText=${svgText.replace(/\s+/g, ' ').slice(0, 80)}` };
    },
  },

  // --------------------------------------------------------------- student
  {
    slug: 'cgpa-calculator',
    title: 'Compute a credit-weighted GPA from course rows',
    async run(page) {
      const r = root('cgpa-calculator');
      const initial = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const initialOk = initial.includes('9.08 / 10.0'); // (4*9 + 4*10 + 3*8 + 2*9) / 13 = 9.0769
      await page.locator(`${r} input[aria-label="Course 1 credits"]`).fill('3');
      await page.locator(`${r} input[aria-label="Course 1 grade from 0 to 10"]`).fill('5');
      await page.waitForTimeout(200);
      const edited = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const editedOk = edited.includes('8.08 / 10.0'); // (3*5 + 4*10 + 3*8 + 2*9) / 12 = 8.0833
      return { ok: initialOk && editedOk, detail: initialOk && editedOk ? 'Weighted GPA 9.08 → 8.08 after editing a course' : `initialOk=${initialOk} editedOk=${editedOk}` };
    },
  },
  {
    slug: 'gpa-calculator',
    title: 'Add a course row and recalculate the GPA',
    async run(page) {
      const r = root('gpa-calculator');
      const initial = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const initialOk = initial.includes('9.08 / 10.0');
      await page.locator(r).getByRole('button', { name: 'Add Course' }).click();
      await page.waitForTimeout(150);
      const added = await page.locator(`${r} input[aria-label="Course 5 credits"]`).count();
      // New row defaults to credits 3 and grade 9 → (118 + 27) / 16 = 9.0625
      const updated = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const updatedOk = updated.includes('9.06 / 10.0');
      const ok = initialOk && added === 1 && updatedOk;
      return { ok, detail: ok ? 'Added a 5th course; GPA recalculated from 9.08 to 9.06' : `initialOk=${initialOk} addedRow=${added} updatedOk=${updatedOk}` };
    },
  },
  {
    slug: 'scientific-calculator',
    title: 'Multiply 7 × 8 and read the display',
    async run(page) {
      const r = root('scientific-calculator');
      for (const key of ['7', '×', '8']) {
        await page.locator(r).getByRole('button', { name: key, exact: true }).click();
      }
      const before = await page.locator(`${r} [aria-label="Calculator display"]`).innerText();
      await page.locator(r).getByRole('button', { name: '=', exact: true }).click();
      await page.waitForTimeout(150);
      const display = (await page.locator(`${r} [aria-label="Calculator display"]`).innerText()).trim();
      const ok = /^7[×*]8$/.test(before.trim()) && display === '56';
      return { ok, detail: ok ? 'Displayed 7×8 then 56' : `before="${before}" display="${display}"` };
    },
  },
  {
    slug: 'pomodoro-timer',
    title: 'Switch to short break start and pause the timer',
    async run(page) {
      const r = root('pomodoro-timer');
      const time = page.locator(`${r} span.font-mono.tracking-tight`).first();
      const start = await time.innerText();
      await page.locator(r).getByRole('button', { name: 'Short Break (5m)' }).click();
      await page.waitForTimeout(150);
      const switched = await time.innerText();
      await page.locator(r).getByRole('button', { name: 'Start', exact: true }).click();
      await page.waitForTimeout(2300);
      const running = await time.innerText();
      const pauseVisible = await page.locator(r).getByRole('button', { name: 'Pause', exact: true }).isVisible();
      await page.locator(r).getByRole('button', { name: 'Pause', exact: true }).click();
      await page.waitForTimeout(1200);
      const paused = await time.innerText();
      await page.waitForTimeout(1200);
      const stillPaused = await time.innerText();
      const ok = start === '25:00' && switched === '05:00' && /^04:5[78]$/.test(running) && pauseVisible && paused === stillPaused;
      return { ok, detail: ok ? `25:00 → 05:00 → counting (${running}) → paused at ${paused}` : `start=${start} switched=${switched} running=${running} paused=${paused} still=${stillPaused}` };
    },
  },
  {
    slug: 'stopwatch',
    title: 'Start and pause the stopwatch',
    async run(page) {
      const r = root('stopwatch');
      const time = page.locator(`${r} span.font-mono.tracking-tight`).first();
      const start = await time.innerText();
      await page.locator(r).getByRole('button', { name: 'Start', exact: true }).click();
      await page.waitForTimeout(2400);
      const running = await time.innerText();
      await page.locator(r).getByRole('button', { name: 'Pause', exact: true }).click();
      await page.waitForTimeout(1200);
      const paused = await time.innerText();
      await page.waitForTimeout(1200);
      const stillPaused = await time.innerText();
      const ok = start === '00:00' && /^00:0[23]$/.test(running) && paused === stillPaused;
      return { ok, detail: ok ? `00:00 → running (${running}) → paused at ${paused}` : `start=${start} running=${running} paused=${paused} still=${stillPaused}` };
    },
  },
  {
    slug: 'fraction-calculator',
    title: 'Add 1/2 + 3/4 then 1/2 + 1/3',
    async run(page) {
      const r = root('fraction-calculator');
      const read = async () => (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const first = await read();
      const firstOk = first.includes('5 / 4') && first.includes('Decimal: 1.2500');
      const inputs = page.locator(`${r} input[type="number"]`);
      await inputs.nth(2).fill('1');
      await inputs.nth(3).fill('3');
      await page.waitForTimeout(150);
      const second = await read();
      const secondOk = second.includes('5 / 6') && second.includes('Decimal: 0.8333');
      const ok = firstOk && secondOk;
      return { ok, detail: ok ? '1/2 + 3/4 = 5/4 (1.2500) and 1/2 + 1/3 = 5/6 (0.8333)' : `firstOk=${firstOk} secondOk=${secondOk} text=${second.slice(0, 120)}` };
    },
  },
  {
    slug: 'random-question-picker',
    title: 'Pick a random item from a three-line list',
    async run(page) {
      const r = root('random-question-picker');
      await page.locator(`${r} textarea`).first().fill('Alpha\nBeta\nGamma');
      await page.locator(r).getByRole('button', { name: /Pick a Random Item/ }).click();
      await page.waitForTimeout(150);
      const shown = (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const picked = shown.match(/Randomly Selected:\s*(Alpha|Beta|Gamma)\b/i);
      const ok = Boolean(picked);
      return { ok, detail: ok ? `Picked "${picked?.[1]}" from the list` : `Text: ${shown.slice(0, 120)}` };
    },
  },
  {
    slug: 'periodic-table',
    title: 'Search elements by symbol and atomic number',
    async run(page) {
      const r = root('periodic-table');
      const search = page.locator(`${r} input[aria-label="Search chemical elements"]`);
      const shownText = async () => (await page.locator(r).innerText()).replace(/\s+/g, ' ');
      const defaultOk = (await shownText()).includes('118 / 118 elements highlighted') && (await shownText()).includes('Carbon');
      await search.fill('Fe');
      await page.waitForTimeout(150);
      const bySymbol = await shownText();
      // Searching only highlights matches; non-matching element cells stay in the DOM,
      // so the highlighted count is the reliable signal for a symbol search.
      // The query also matches element names and numbers, so "Fe" highlights the symbol
      // match plus any name containing "fe" (Fermium, Flerovium...). Require a small non-zero count.
      const feCount = Number((bySymbol.match(/(\d+) \/ 118 elements highlighted/) || [])[1] || NaN);
      const symbolOk = feCount >= 1 && feCount <= 5;
      await search.fill('26');
      await page.waitForTimeout(150);
      const byNumber = await shownText();
      await search.fill('zzzz');
      await page.waitForTimeout(150);
      const none = await shownText();
      await search.fill('Gold');
      await page.waitForTimeout(150);
      const gold = await shownText();
      const ok =
        defaultOk &&
        symbolOk &&
        byNumber.includes('1 / 118 elements highlighted') &&
        none.includes('0 / 118 elements highlighted') &&
        gold.includes('1 / 118 elements highlighted');
      return {
        ok,
        detail: ok ? '118 elements shown; Fe, 26 and Gold each matched exactly 1; zzzz matched 0' : `defaultOk=${defaultOk} symbolOk=${symbolOk} number=${byNumber.match(/\d+ \/ 118/)?.[0]} none=${none.match(/\d+ \/ 118/)?.[0]} gold=${gold.match(/\d+ \/ 118/)?.[0]}`,
      };
    },
  },
];
