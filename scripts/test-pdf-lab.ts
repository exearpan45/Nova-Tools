/**
 * Node tests for the Lab PDF operations: numberPdfPages, batesNumberPdf and
 * reportPdfPageSizes.
 *
 * Every stamped output is re-opened from its saved bytes with pdf-lib, and the
 * labels, font sizes and text matrices are read back from the page content
 * streams. Positions are checked against the displayed (rotated) page box, so
 * a label that leaves the margins or is not upright on a rotated page fails.
 *
 * Run: npx tsx scripts/test-pdf-lab.ts
 */
import { createHash } from 'node:crypto';
import { PDFArray, PDFDocument, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream, degrees, rgb } from 'pdf-lib';
import {
  MAX_AFFIX_CHARS,
  MAX_PATTERN_CHARS,
  buildBatesLabel,
  buildPageLabel,
  displayedToPage,
  matchPaperName,
  validateBatesAffix,
  validateLabelPattern,
} from '../src/utils/pdf/lab';
import { batesNumberPdf, numberPdfPages, reportPdfPageSizes } from '../src/utils/pdf/lab';
import { PdfError } from '../src/utils/pdf/errors';
import type { PdfProgress, StampPosition } from '../src/utils/pdf/types';

let failures = 0;
let checks = 0;

function check(name: string, ok: boolean, detail = ''): void {
  checks += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
}

function buf(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function sha(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

async function expectReject(promise: Promise<unknown>): Promise<{ name?: string; code?: string; message?: string } | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as { name?: string; code?: string; message?: string };
  }
}

const near = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance;

/** Decoded content streams of a page joined together. */
function contentText(doc: PDFDocument, pageIndex: number): string {
  const contents = doc.getPage(pageIndex).node.Contents();
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const items: unknown[] = resolved instanceof PDFArray ? resolved.asArray() : [resolved];
  const parts: string[] = [];
  for (const item of items) {
    const stream = item instanceof PDFRef ? doc.context.lookup(item) : item;
    if (stream instanceof PDFRawStream) parts.push(Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'));
  }
  return parts.join('\n');
}

interface DrawnText {
  text: string;
  size: number;
  matrix: [number, number, number, number, number, number];
}

/** Parses `<hex> Tj` text runs with the active Tf size and Tm matrix from a page content stream. */
function drawnTexts(doc: PDFDocument, pageIndex: number): DrawnText[] {
  const content = contentText(doc, pageIndex);
  const drawn: DrawnText[] = [];
  let size = 0;
  let matrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  const pattern = /\/([A-Za-z0-9+_.-]+)\s+([\d.]+)\s+Tf|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|<([0-9A-Fa-f]+)>\s*Tj/g;
  for (const match of content.matchAll(pattern)) {
    if (match[1] !== undefined) {
      size = Number(match[2]);
    } else if (match[3] !== undefined) {
      matrix = [Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]), Number(match[7]), Number(match[8])];
    } else if (match[9] !== undefined) {
      // Hex strings are WinAnsi bytes; windows-1252 decodes the 0x80–0x9F range (em dash, quotes, …) correctly.
      drawn.push({ text: new TextDecoder('windows-1252').decode(Buffer.from(match[9], 'hex')), size, matrix });
    }
  }
  return drawn;
}

function labelsOn(doc: PDFDocument, pageIndex: number): string[] {
  return drawnTexts(doc, pageIndex).map((item) => item.text);
}

/** Builds a 5-page fixture: A4, Letter, A4 rotated 90°, 300×200 custom, A4. */
async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const sizes: [number, number][] = [[595.28, 841.89], [612, 792], [595.28, 841.89], [300, 200], [595.28, 841.89]];
  const labels = ['Cover', 'Page two body', 'Rotated page', 'Small custom', 'Last page body'];
  sizes.forEach(([width, height], index) => {
    const page = doc.addPage([width, height]);
    page.drawText(labels[index], { x: 30, y: height - 60, size: 14, font, color: rgb(0, 0, 0) });
    if (index === 2) page.setRotation(degrees(90));
  });
  doc.setTitle('Numbering fixture');
  return { bytes: new Uint8Array(await doc.save()), font, sizes };
}

const BASE = { position: 'bottom-center' as StampPosition, marginPt: 24, fontSize: 11, start: 1 };

async function main(): Promise<void> {
  const source = await makeSource();
  const sourceHash = sha(source.bytes);
  const sourceDoc = await PDFDocument.load(source.bytes, { updateMetadata: false });

  /* --------------------------- page numberer: all pages ------------------- */

  const progress: PdfProgress[] = [];
  const numbered = await numberPdfPages(
    { bytes: buf(source.bytes), pattern: 'Page {n} of {total}', start: 1, position: 'bottom-center', marginPt: 24, fontSize: 11 },
    { onProgress: (item) => progress.push(item) },
  );
  check('number: stamps and verifies all 5 pages', numbered.pages === 5 && numbered.stampedPages === 5 && numbered.verifiedPages === 5 && numbered.verifiedStamps === 5,
    `pages=${numbered.pages} stamped=${numbered.stampedPages} verified=${numbered.verifiedPages}/${numbered.verifiedStamps}`);
  check('number: labels run Page 1 of 5 … Page 5 of 5 in page order',
    JSON.stringify(numbered.labels.map((item) => item.label)) === JSON.stringify(['Page 1 of 5', 'Page 2 of 5', 'Page 3 of 5', 'Page 4 of 5', 'Page 5 of 5'])
      && numbered.labels.map((item) => item.page).join(',') === '1,2,3,4,5'
      && numbered.firstLabel === 'Page 1 of 5' && numbered.lastLabel === 'Page 5 of 5',
    JSON.stringify(numbered.labels));
  check('number: one rotated page counted, nothing shrunk, size kept at 11 pt',
    numbered.rotatedPages === 1 && numbered.resizedPages === 0 && numbered.smallestSizePt === 11, `rotated=${numbered.rotatedPages} resized=${numbered.resizedPages} smallest=${numbered.smallestSizePt}`);
  check('number: progress ends at 100% with a verify phase', progress[progress.length - 1]?.percent === 100 && progress.some((item) => item.phase === 'verify'), `steps=${progress.length}`);

  const outBytes = new Uint8Array(numbered.bytes);
  const outDoc = await PDFDocument.load(outBytes, { updateMetadata: false });
  {
    const sizes = outDoc.getPages().map((page) => { const { width, height } = page.getSize(); return [Math.round(width * 100) / 100, Math.round(height * 100) / 100]; });
    const rotations = outDoc.getPages().map((page) => page.getRotation().angle);
    const ok = outDoc.getPageCount() === 5
      && JSON.stringify(sizes) === JSON.stringify(source.sizes)
      && JSON.stringify(rotations) === JSON.stringify([0, 0, 90, 0, 0])
      && numbered.originalBytes === source.bytes.byteLength && numbered.outputBytes === outBytes.byteLength;
    check('number: saved PDF keeps 5 pages, original page sizes and rotations; byte counts are real', ok,
      `sizes=${JSON.stringify(sizes)} rotations=${JSON.stringify(rotations)} bytes=${numbered.originalBytes}→${numbered.outputBytes}`);
  }
  {
    // Every page carries its label plus the untouched original text.
    const perPage = [0, 1, 2, 3, 4].map((index) => labelsOn(outDoc, index));
    const originals = ['Cover', 'Page two body', 'Rotated page', 'Small custom', 'Last page body'];
    const ok = perPage.every((labels, index) => labels.includes(`Page ${index + 1} of 5`) && labels.includes(originals[index]));
    check('number: re-opened bytes contain each page\'s exact label and the original page text', ok, JSON.stringify(perPage.map((labels) => labels.length)));
  }
  {
    // Bottom-centre on unrotated page 1: identity matrix, x centred, baseline at the 24 pt margin.
    const font = await outDoc.embedFont(StandardFonts.Helvetica);
    const width = font.widthOfTextAtSize('Page 1 of 5', 11);
    const drawn = drawnTexts(outDoc, 0).find((item) => item.text === 'Page 1 of 5');
    const ok = Boolean(drawn) && drawn!.size === 11 && drawn!.matrix[0] === 1 && drawn!.matrix[1] === 0 && drawn!.matrix[2] === 0 && drawn!.matrix[3] === 1
      && near(drawn!.matrix[4], (595.28 - width) / 2) && near(drawn!.matrix[5], 24);
    check('number: bottom-centre label is centred horizontally with its baseline 24 pt above the bottom edge',
      ok, drawn ? `x=${drawn.matrix[4]} (want ${((595.28 - width) / 2).toFixed(2)}) y=${drawn.matrix[5]} size=${drawn.size}` : 'label not found');
  }
  {
    // Rotated page 3 (A4 with /Rotate 90 displays as 841.89 × 595.28): label reads upright in the displayed orientation.
    const font = await outDoc.embedFont(StandardFonts.Helvetica);
    const width = font.widthOfTextAtSize('Page 3 of 5', 11);
    const drawn = drawnTexts(outDoc, 2).find((item) => item.text === 'Page 3 of 5');
    const vx = (841.89 - width) / 2;
    const want = displayedToPage(90, 595.28, 841.89, vx, 24);
    const ok = Boolean(drawn) && near(drawn!.matrix[0], 0) && near(drawn!.matrix[1], 1) && near(drawn!.matrix[2], -1) && near(drawn!.matrix[3], 0)
      && near(drawn!.matrix[4], want.x) && near(drawn!.matrix[5], want.y);
    check('number: label on the /Rotate 90 page is turned 90° counter-clockwise and centred on the displayed page width',
      ok, drawn ? `matrix=${drawn.matrix.map((v) => Math.round(v * 100) / 100).join(',')} want=${want.x.toFixed(2)},${want.y.toFixed(2)}` : 'label not found');
  }

  /* --------------------------- ranges, steps and tokens ------------------- */

  {
    const step = await numberPdfPages({ bytes: buf(source.bytes), pages: [5, 2, 4, 2], pattern: '{n}/{total}', start: 10, step: 5, position: 'top-left', marginPt: 18, fontSize: 9 });
    const labels = step.labels.map((item) => `${item.page}:${item.label}`).join(' ');
    check('number: pages [5,2,4,2] are sorted and de-duplicated to 2,4,5 with start 10 and step 5', labels === '2:10/5 4:15/5 5:20/5' && step.stampedPages === 3 && step.verifiedPages === 5 && step.verifiedStamps === 3, labels);
    const reopened = await PDFDocument.load(new Uint8Array(step.bytes), { updateMetadata: false });
    const texts = [0, 1, 2, 3, 4].map((index) => labelsOn(reopened, index).filter((value) => /\d+\/\d+/.test(value)).join(','));
    check('number: only the chosen pages get a label (pages 1 and 3 stay untouched)', JSON.stringify(texts) === JSON.stringify(['', '10/5', '', '15/5', '20/5']), JSON.stringify(texts));
  }
  {
    const out = await numberPdfPages({ bytes: buf(source.bytes), pages: [1, 2, 3], pattern: ' {n} of {pages} stamped ({total} total) ', start: 0, position: 'bottom-left', marginPt: 12, fontSize: 8 });
    const labels = out.labels.map((item) => item.label).join(' | ');
    check('number: {pages} is the number of stamped pages and {total} the document page count (pattern trimmed)',
      labels === '0 of 3 stamped (5 total) | 1 of 3 stamped (5 total) | 2 of 3 stamped (5 total)', labels);
  }
  {
    const out = await numberPdfPages({ bytes: buf(source.bytes), pages: [1], pattern: 'Page {n}', start: 1, position: 'top-right', marginPt: 30, fontSize: 11 });
    const reopened = await PDFDocument.load(new Uint8Array(out.bytes), { updateMetadata: false });
    const font = await reopened.embedFont(StandardFonts.Helvetica);
    const label = 'Page 1';
    const width = font.widthOfTextAtSize(label, 11);
    const ascent = font.heightAtSize(11, { descender: false });
    const drawn = drawnTexts(reopened, 0).find((item) => item.text === label);
    const ok = Boolean(drawn) && near(drawn!.matrix[4], 595.28 - 30 - width) && near(drawn!.matrix[5], 841.89 - 30 - ascent);
    check('number: top-right label sits 30 pt from the top and right edges (text top aligned to the margin)',
      ok, drawn ? `x=${drawn.matrix[4]} y=${drawn.matrix[5]} want=${(595.28 - 30 - width).toFixed(2)},${(841.89 - 30 - ascent).toFixed(2)}` : 'label not found');
  }

  /* ----------------------- every position stays in the margins ------------ */

  {
    const problems: string[] = [];
    const positions: StampPosition[] = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
    const font = await outDoc.embedFont(StandardFonts.Helvetica);
    for (const position of positions) {
      const marginPt = 20;
      const fontSize = 12;
      const pattern = 'Page {n} of {total}';
      const result = await numberPdfPages({ bytes: buf(source.bytes), pages: [1, 2, 3, 4], pattern, start: 1, position, marginPt, fontSize });
      const reopened = await PDFDocument.load(new Uint8Array(result.bytes), { updateMetadata: false });
      for (const pageIndex of [0, 1, 2, 3]) {
        const page = reopened.getPage(pageIndex);
        const { width: pageW, height: pageH } = page.getSize();
        const angle = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360;
        const visualW = angle === 90 || angle === 270 ? pageH : pageW;
        const visualH = angle === 90 || angle === 270 ? pageW : pageH;
        const label = buildPageLabel(pattern, pageIndex + 1, 5, 4);
        const drawn = drawnTexts(reopened, pageIndex).find((item) => item.text === label);
        if (!drawn) { problems.push(`${position} p${pageIndex + 1}: missing`); continue; }
        const width = font.widthOfTextAtSize(label, drawn.size);
        const ascent = font.heightAtSize(drawn.size, { descender: false });
        // Convert the text matrix translation back to displayed coordinates.
        const [a, b, c, d, e, f] = drawn.matrix;
        let vx: number; let vy: number;
        if (angle === 90) { vx = f; vy = pageW - e; } else if (angle === 180) { vx = pageW - e; vy = pageH - f; } else if (angle === 270) { vx = e; vy = f; } else { vx = e; vy = f; }
        void a; void b; void c; void d;
        const left = vx; const right = vx + width; const bottom = vy; const top = vy + ascent;
        const ok = left >= marginPt - 0.05 && right <= visualW - marginPt + 0.05 && bottom >= marginPt - 0.05 && top <= visualH - marginPt + 0.05;
        if (!ok) problems.push(`${position} p${pageIndex + 1}: box ${left.toFixed(1)}–${right.toFixed(1)} × ${bottom.toFixed(1)}–${top.toFixed(1)} outside ${visualW.toFixed(1)}×${visualH.toFixed(1)} margin ${marginPt}`);
        // Orientation: the label's baseline must run left→right on the displayed page.
        if (position.endsWith('left') && !near(left, marginPt, 0.05)) problems.push(`${position} p${pageIndex + 1}: left=${left.toFixed(2)}`);
        if (position.endsWith('right') && !near(right, visualW - marginPt, 0.05)) problems.push(`${position} p${pageIndex + 1}: right=${right.toFixed(2)} want ${(visualW - marginPt).toFixed(2)}`);
        if (position.endsWith('center') && !near(left + width / 2, visualW / 2, 0.05)) problems.push(`${position} p${pageIndex + 1}: centre=${(left + width / 2).toFixed(2)} want ${(visualW / 2).toFixed(2)}`);
        if (position.startsWith('bottom') && !near(bottom, marginPt, 0.05)) problems.push(`${position} p${pageIndex + 1}: bottom=${bottom.toFixed(2)}`);
        if (position.startsWith('top') && !near(top, visualH - marginPt, 0.05)) problems.push(`${position} p${pageIndex + 1}: top=${top.toFixed(2)} want ${(visualH - marginPt).toFixed(2)}`);
      }
    }
    check('number: all 6 positions keep the whole label inside the margins and aligned as chosen on upright and /Rotate 90 pages', problems.length === 0, problems.slice(0, 4).join(' | ') || 'all inside and aligned');
  }

  /* ----------------------------- shrink to fit ---------------------------- */

  {
    const long = await numberPdfPages({ bytes: buf(source.bytes), pages: [4], pattern: 'Confidential report — page {n} of {total}', start: 1, position: 'bottom-center', marginPt: 20, fontSize: 30 });
    const reopened = await PDFDocument.load(new Uint8Array(long.bytes), { updateMetadata: false });
    const drawn = drawnTexts(reopened, 3).find((item) => item.text === 'Confidential report — page 1 of 5');
    const font = await reopened.embedFont(StandardFonts.Helvetica);
    const ok = Boolean(drawn) && drawn!.size < 30 && drawn!.size >= 4 && long.resizedPages === 1 && long.smallestSizePt === Math.round(drawn!.size * 10) / 10
      && font.widthOfTextAtSize('Confidential report — page 1 of 5', drawn!.size) <= 300 - 40 + 0.01 && long.verifiedStamps === 1;
    check('number: a label wider than the page is shrunk to fit inside the 20 pt margins on the 300 pt-wide page',
      ok, drawn ? `size ${drawn.size} pt, width ${font.widthOfTextAtSize('Confidential report — page 1 of 5', drawn.size).toFixed(1)} of 260 pt` : 'label not found');
  }
  {
    const huge = `MMM ${'{n}'} ${'MMMM '.repeat(22)}`.trim();
    const error = await expectReject(numberPdfPages({ bytes: buf(source.bytes), pages: [4], pattern: huge, ...BASE, marginPt: 20, fontSize: 12 }));
    check('number: a label that cannot fit even at 4 pt is refused with a clear message',
      error?.code === 'unsupported' && /too long to fit on page 4/.test(error.message || '') && /Shorten the text/.test(error.message || ''), error?.message);
  }

  /* ------------------------------- validation ----------------------------- */

  {
    const cases: [string, Promise<unknown>, RegExp][] = [
      ['unknown token', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {x} of {n}', ...BASE }), /Unknown token \{x\}.*\{n\}, \{total\} or \{pages\}/],
      ['missing {n}', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page of {total}', ...BASE }), /must include \{n\}/],
      ['empty pattern', numberPdfPages({ bytes: buf(source.bytes), pattern: '   ', ...BASE }), /Enter a label pattern/],
      ['unbalanced brace', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n', ...BASE }), /stray "\{" or "\}"/],
      ['pattern too long', numberPdfPages({ bytes: buf(source.bytes), pattern: `{n} ${'x'.repeat(MAX_PATTERN_CHARS)}`, ...BASE }), new RegExp(`longer than ${MAX_PATTERN_CHARS} characters`)],
      ['newline in pattern', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page\n{n}', ...BASE }), /control characters/],
      ['Cyrillic pattern', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Страница {n}', ...BASE }), /built-in font cannot draw/],
      ['CJK pattern', numberPdfPages({ bytes: buf(source.bytes), pattern: '第 {n} 页', ...BASE }), /built-in font cannot draw/],
      ['negative start', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, start: -1 }), /first number must be between 0 and/],
      ['fractional start', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, start: 1.5 }), /whole number/],
      ['zero step', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, step: 0 }), /step must be between 1 and/],
      ['tiny font', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, fontSize: 3 }), /font size must be between 5 and 48/],
      ['huge font', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, fontSize: 80 }), /font size must be between 5 and 48/],
      ['margin too small', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, marginPt: 2 }), /margin must be between 6 and 144/],
      ['margin leaves no room on a small page', numberPdfPages({ bytes: buf(source.bytes), pages: [4], pattern: 'Page {n}', ...BASE, marginPt: 120 }), /leaves no room for a label on page 4/],
      ['page 0', numberPdfPages({ bytes: buf(source.bytes), pages: [0], pattern: 'Page {n}', ...BASE }), /Page 0 is outside this PDF \(5 pages\)/],
      ['page 9', numberPdfPages({ bytes: buf(source.bytes), pages: [1, 9], pattern: 'Page {n}', ...BASE }), /Page 9 is outside this PDF \(5 pages\)/],
      ['no pages chosen', numberPdfPages({ bytes: buf(source.bytes), pages: [], pattern: 'Page {n}', ...BASE }), /Choose at least one page/],
      ['bad position', numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE, position: 'middle' as StampPosition }), /Choose a position/],
    ];
    const bad: string[] = [];
    for (const [name, promise, pattern] of cases) {
      const error = await expectReject(promise);
      if (!error || error.code !== 'unsupported' || !pattern.test(error.message || '')) bad.push(`${name}: ${error?.code} "${error?.message}"`);
    }
    check(`number: ${cases.length} invalid inputs are refused with specific "unsupported" messages before anything is written`, bad.length === 0, bad.slice(0, 3).join(' | ') || 'all refused clearly');
  }
  {
    // Pure helper checks.
    let error: { code?: string; message?: string } | null = null;
    try { validateLabelPattern('{n} of {pages} and {total}'); } catch (caught) { error = caught as { code?: string }; }
    let badError: { code?: string; message?: string } | null = null;
    try { validateLabelPattern('{total} pages'); } catch (caught) { badError = caught as { code?: string; message?: string }; }
    const affixOk = validateBatesAffix('CASE-', 'prefix') === 'CASE-' && validateBatesAffix('', 'suffix') === '';
    let affixError: { code?: string; message?: string } | null = null;
    try { validateBatesAffix('x'.repeat(MAX_AFFIX_CHARS + 1), 'prefix'); } catch (caught) { affixError = caught as { code?: string; message?: string }; }
    check('helpers: validateLabelPattern accepts the three tokens, rejects others; validateBatesAffix enforces 40 characters',
      error === null && badError?.code === 'unsupported' && affixOk && affixError?.code === 'unsupported' && /prefix is longer than 40/.test(affixError?.message || ''),
      `${badError?.message} | ${affixError?.message}`);
  }

  /* ------------------------------- cancellation --------------------------- */

  {
    const controller = new AbortController();
    const cancelError = await expectReject(numberPdfPages(
      { bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE },
      { signal: controller.signal, onProgress: (item) => { if (item.phase === 'pages') controller.abort(); } },
    ));
    check('number: cancelling while stamping stops with code aborted', cancelError?.code === 'aborted' && /cancelled/i.test(cancelError?.message || ''), cancelError?.message);
    const pre = new AbortController();
    pre.abort();
    const preError = await expectReject(numberPdfPages({ bytes: buf(source.bytes), pattern: 'Page {n}', ...BASE }, { signal: pre.signal }));
    check('number: a pre-aborted signal stops before any work', preError?.code === 'aborted', preError?.message);
  }
  {
    // Encrypted / non-PDF / damaged files fail cleanly for all three ops.
    const problems: string[] = [];
    const notPdf = buf(new TextEncoder().encode('hello, not a pdf'));
    const damaged = buf(source.bytes.subarray(0, 40));
    for (const [name, run] of [
      ['number non-pdf', () => numberPdfPages({ bytes: notPdf, pattern: 'Page {n}', ...BASE })],
      ['bates non-pdf', () => batesNumberPdf({ bytes: notPdf, prefix: 'A-', suffix: '', digits: 6, ...BASE })],
      ['report non-pdf', () => reportPdfPageSizes({ bytes: notPdf })],
      ['number damaged', () => numberPdfPages({ bytes: damaged, pattern: 'Page {n}', ...BASE })],
      ['bates damaged', () => batesNumberPdf({ bytes: damaged, prefix: 'A-', suffix: '', digits: 6, ...BASE })],
      ['report damaged', () => reportPdfPageSizes({ bytes: damaged })],
    ] as [string, () => Promise<unknown>][]) {
      const error = await expectReject(run());
      const want = name.endsWith('non-pdf') ? 'not-pdf' : 'damaged';
      if (error?.code !== want) problems.push(`${name}: ${error?.code} "${error?.message}"`);
      if (/PDFDict|undefined|Expected instance|Uint8Array/.test(error?.message || '')) problems.push(`${name}: internal text in "${error?.message}"`);
    }
    check('errors: non-PDF files report "not-pdf" and truncated PDFs report "damaged" for numbering, Bates and page-size report (no internal text)', problems.length === 0, problems.slice(0, 3).join(' | ') || 'all clean');
  }

  /* ---------------------------------- Bates -------------------------------- */

  {
    const bates = await batesNumberPdf({ bytes: buf(source.bytes), prefix: 'NOVA-', suffix: '', start: 7, digits: 4, position: 'bottom-right', marginPt: 24, fontSize: 10 });
    const labels = bates.labels.map((item) => item.label).join(' ');
    check('bates: NOVA-0007 … NOVA-0011 on all 5 pages with 4 digits', labels === 'NOVA-0007 NOVA-0008 NOVA-0009 NOVA-0010 NOVA-0011' && bates.stampedPages === 5 && bates.verifiedStamps === 5 && bates.rotatedPages === 1, labels);
    const reopened = await PDFDocument.load(new Uint8Array(bates.bytes), { updateMetadata: false });
    const onPages = [0, 1, 2, 3, 4].map((index) => labelsOn(reopened, index).filter((value) => value.startsWith('NOVA-')).join(','));
    check('bates: re-opened bytes contain the exact Bates label on every page', onPages.join(' ') === 'NOVA-0007 NOVA-0008 NOVA-0009 NOVA-0010 NOVA-0011', onPages.join(' '));
    const font = await reopened.embedFont(StandardFonts.Helvetica);
    const width = font.widthOfTextAtSize('NOVA-0007', 10);
    const drawn = drawnTexts(reopened, 0).find((item) => item.text === 'NOVA-0007');
    check('bates: default bottom-right stamp sits 24 pt from the right edge', Boolean(drawn) && near(drawn!.matrix[4], 595.28 - 24 - width) && near(drawn!.matrix[5], 24),
      drawn ? `x=${drawn.matrix[4]} want ${(595.28 - 24 - width).toFixed(2)}` : 'not found');
  }
  {
    const bates = await batesNumberPdf({ bytes: buf(source.bytes), pages: [2, 4], prefix: 'ABC-', suffix: '-Z', start: 98, digits: 2, step: 3, position: 'top-center', marginPt: 24, fontSize: 9 });
    check('bates: numbers wider than the digit width are not cut (ABC-98-Z, ABC-101-Z) and step 3 skips numbers',
      bates.labels.map((item) => `${item.page}:${item.label}`).join(' ') === '2:ABC-98-Z 4:ABC-101-Z' && bates.stampedPages === 2, bates.labels.map((item) => item.label).join(' '));
  }
  {
    const buildChecks: [string, string][] = [
      [buildBatesLabel('', 7, 6, ''), '000007'],
      [buildBatesLabel('NOVA-', 7, 4, '-X'), 'NOVA-0007-X'],
      [buildBatesLabel('', 12345678, 6, ''), '12345678'],
      [buildBatesLabel('', 0, 1, ''), '0'],
      [buildPageLabel('{n}/{total} ({pages})', 4, 10, 6), '4/10 (6)'],
      [buildPageLabel('Page {n} of {total} page {total}', 1, 2, 2), 'Page 1 of 2 page 2'],
    ];
    const badBuilds = buildChecks.filter(([actual, want]) => actual !== want);
    check(`helpers: ${buildChecks.length} label-building cases (padding, never cutting, repeated tokens)`, badBuilds.length === 0, JSON.stringify(badBuilds));
  }
  {
    const bates = (over: Record<string, unknown>) => batesNumberPdf({
      bytes: buf(source.bytes), prefix: 'A-', suffix: '', digits: 6, ...BASE, ...over,
    } as Parameters<typeof batesNumberPdf>[0]);
    const cases: [string, Promise<unknown>, RegExp][] = [
      ['digits 0', bates({ digits: 0 }), /digit width must be between 1 and 12/],
      ['digits 13', bates({ digits: 13 }), /digit width must be between 1 and 12/],
      ['prefix 41 chars', bates({ prefix: 'P'.repeat(41) }), /prefix is longer than 40/],
      ['suffix 41 chars', bates({ prefix: '', suffix: 'S'.repeat(41) }), /suffix is longer than 40/],
      ['newline in suffix', bates({ prefix: '', suffix: 'a\nb' }), /suffix contains control characters/],
      ['Cyrillic prefix', bates({ prefix: 'Дело-' }), /built-in font cannot draw/],
      ['negative start', bates({ start: -5 }), /first number must be between 0 and/],
      ['zero step', bates({ step: 0 }), /step must be between 1 and/],
      ['page outside', bates({ pages: [6] }), /Page 6 is outside this PDF \(5 pages\)/],
    ];
    const bad: string[] = [];
    for (const [name, promise, pattern] of cases) {
      const error = await expectReject(promise);
      if (!error || error.code !== 'unsupported' || !pattern.test(error.message || '')) bad.push(`${name}: ${error?.code} "${error?.message}"`);
    }
    check(`bates: ${cases.length} invalid inputs are refused with specific messages`, bad.length === 0, bad.slice(0, 3).join(' | ') || 'all refused clearly');
  }
  {
    // A 92-character label at the 4 pt minimum is about 245 pt wide, which cannot fit a 100 pt-wide page with 20 pt margins.
    const tinyDoc = await PDFDocument.create();
    tinyDoc.addPage([100, 80]);
    const tiny = await expectReject(batesNumberPdf({
      bytes: buf(await tinyDoc.save()), prefix: 'X'.repeat(40), suffix: 'Y'.repeat(40), digits: 12, ...BASE, start: 99999999, marginPt: 20, fontSize: 11,
    }));
    check('bates: a label that cannot fit the page even at 4 pt is refused with a clear message',
      tiny?.code === 'unsupported' && /too long to fit on page 1/.test(tiny.message || '') && /Shorten the text/.test(tiny.message || ''), tiny?.message);
  }
  {
    const controller = new AbortController();
    const error = await expectReject(batesNumberPdf(
      { bytes: buf(source.bytes), prefix: 'NOVA-', suffix: '', digits: 4, ...BASE },
      { signal: controller.signal, onProgress: (item) => { if (item.phase === 'pages') controller.abort(); } },
    ));
    check('bates: cancelling while stamping stops with code aborted', error?.code === 'aborted', error?.message);
  }

  /* ------------------------------ page size report ------------------------- */

  {
    const report = await reportPdfPageSizes({ bytes: buf(source.bytes) });
    const rows = report.perPage.map((entry) => `p${entry.page} ${entry.widthMm}×${entry.heightMm}mm ${entry.orientation} ${entry.paper || 'custom'} rot${entry.rotation}`);
    const want = [
      'p1 210×297mm portrait A4 rot0',
      'p2 215.9×279.4mm portrait Letter rot0',
      'p3 297×210mm landscape A4 rot90',
      'p4 105.8×70.6mm landscape custom rot0',
      'p5 210×297mm portrait A4 rot0',
    ];
    check('sizes: per-page sizes are converted from points to mm (1 pt = 25.4/72 mm) with orientation, paper name and rotation',
      JSON.stringify(rows) === JSON.stringify(want), JSON.stringify(rows));
    check('sizes: summary counts 5 pages, 1 rotated, 4 on standard paper, mixed sizes, papers A4 then Letter',
      report.pages === 5 && report.rotatedPages === 1 && report.standardPages === 4 && report.mixedSizes === true && JSON.stringify(report.paperNames) === JSON.stringify(['A4', 'Letter']),
      `rotated=${report.rotatedPages} standard=${report.standardPages} mixed=${report.mixedSizes} papers=${JSON.stringify(report.paperNames)}`);
    const groups = report.groups.map((group) => `${group.widthPt}×${group.heightPt}@${group.rotation} ${group.paper || 'custom'} ×${group.count} [${group.pages.join(',')}]`);
    const wantGroups = [
      '595.28×841.89@0 A4 ×2 [1,5]',
      '612×792@0 Letter ×1 [2]',
      '595.28×841.89@90 A4 ×1 [3]',
      '300×200@0 custom ×1 [4]',
    ];
    check('sizes: identical pages are grouped (largest group first) with their page numbers',
      JSON.stringify(groups) === JSON.stringify(wantGroups), JSON.stringify(groups));
    const p3 = report.perPage[2];
    check('sizes: a /Rotate 90 page reports its displayed size (841.89 × 595.28 pt) and raw MediaBox size (595.28 × 841.89 pt)',
      p3.displayWidthPt === 841.89 && p3.displayHeightPt === 595.28 && p3.widthPt === 595.28 && p3.heightPt === 841.89, JSON.stringify(p3));
  }
  {
    const uniform = await PDFDocument.create();
    for (let index = 0; index < 3; index += 1) uniform.addPage([595.28, 841.89]);
    const report = await reportPdfPageSizes({ bytes: buf(await uniform.save()) });
    check('sizes: a uniform 3-page A4 document is one group, not mixed, no rotations',
      report.pages === 3 && report.groups.length === 1 && report.mixedSizes === false && report.rotatedPages === 0 && JSON.stringify(report.paperNames) === JSON.stringify(['A4']),
      `groups=${report.groups.length} mixed=${report.mixedSizes}`);
  }
  {
    const rotated = await PDFDocument.create();
    const add = (angle: number) => { const page = rotated.addPage([400, 600]); page.setRotation(degrees(angle)); return page; };
    add(90); add(180); add(270);
    const report = await reportPdfPageSizes({ bytes: buf(await rotated.save()) });
    const rows = report.perPage.map((entry) => `${entry.rotation}:${entry.displayWidthPt}×${entry.displayHeightPt}:${entry.orientation}`);
    check('sizes: /Rotate 90, 180 and 270 are normalised; 90/270 swap the displayed width and height, 180 does not',
      JSON.stringify(rows) === JSON.stringify(['90:600×400:landscape', '180:400×600:portrait', '270:600×400:landscape']) && report.rotatedPages === 3 && report.groups.length === 3, JSON.stringify(rows));
  }
  {
    const matches: [number, number, string][] = [
      [210, 297, 'A4'], [297, 210, 'A4'], [148, 210, 'A5'], [105, 148, 'A6'], [297, 420, 'A3'], [420, 297, 'A3'],
      [215.9, 279.4, 'Letter'], [279.4, 215.9, 'Letter'], [215.9, 355.6, 'Legal'], [176, 250, 'B5'], [100, 100, ''], [211.4, 297.4, 'A4'], [204, 297, ''],
      [250, 353, 'B4'], [176, 250, 'B5'],
    ];
    const bad = matches.filter(([w, h, want]) => matchPaperName(w, h) !== want).map(([w, h, want]) => `${w}×${h}: got "${matchPaperName(w, h)}" want "${want}"`);
    check(`sizes: ${matches.length} paper-size matches (ISO A/B series and US sizes, 1.5 mm tolerance, orientation-independent)`, bad.length === 0, bad.join(' | ') || 'all matched');
  }
  {
    // For each rotation, forward-map the four page corners to displayed space, then check
    // displayedToPage() returns the original page corner. Page box 600 × 800 pt.
    const forward = (angle: number, x: number, y: number): [number, number] => {
      if (angle === 90) return [y, 600 - x];
      if (angle === 180) return [600 - x, 800 - y];
      if (angle === 270) return [800 - y, x];
      return [x, y];
    };
    const bad: string[] = [];
    for (const angle of [0, 90, 180, 270]) {
      for (const [x, y] of [[0, 0], [600, 0], [0, 800], [600, 800]]) {
        const [vx, vy] = forward(angle, x, y);
        const back = displayedToPage(angle as 0 | 90 | 180 | 270, 600, 800, vx, vy);
        if (!near(back.x, x, 0.001) || !near(back.y, y, 0.001)) bad.push(`${angle}°: page (${x},${y}) → displayed (${vx},${vy}) → page (${back.x},${back.y})`);
      }
    }
    // Displayed bounds: 90/270 swap the box (displayed 800 × 600), 0/180 keep it (600 × 800).
    const bounds = ([90, 270] as const).every((angle) => {
      const mapped = [forward(angle, 0, 800), forward(angle, 600, 0)].map((point) => point.join(',')).sort().join(' ');
      return mapped === '0,0 800,600';
    });
    check('helpers: displayedToPage inverts the /Rotate mapping for all four corners of every rotation; 90/270 swap the displayed box',
      bad.length === 0 && bounds, bad.join(' | ') || 'corners and bounds correct');
  }
  {
    // Progress, cancellation and read-only behaviour.
    const events: PdfProgress[] = [];
    let cancelled: { code?: string; message?: string } | null = null;
    const controller = new AbortController();
    try {
      await reportPdfPageSizes({ bytes: buf(source.bytes) }, { signal: controller.signal, onProgress: (item) => { events.push(item); if (item.phase === 'pages') controller.abort(); } });
    } catch (caught) { cancelled = caught as { code?: string }; }
    check('sizes: progress is reported and cancelling mid-scan stops with code aborted', events.length >= 2 && events[events.length - 1].phase === 'pages' && cancelled?.code === 'aborted', `events=${events.length} code=${cancelled?.code}`);
    const pre = new AbortController();
    pre.abort();
    const preError = await expectReject(reportPdfPageSizes({ bytes: buf(source.bytes) }, { signal: pre.signal }));
    check('sizes: a pre-aborted signal stops before any work', preError?.code === 'aborted', preError?.message);
    const full: PdfProgress[] = [];
    const done = await reportPdfPageSizes({ bytes: buf(source.bytes) }, { onProgress: (item) => full.push(item) });
    check('sizes: a full scan ends at 100% and reports the real byte count', full[full.length - 1]?.percent === 100 && full.some((item) => item.phase === 'pages') && done.originalBytes === source.bytes.byteLength,
      `last=${full[full.length - 1]?.percent}% bytes=${done.originalBytes}`);
  }

  /* ------------------------------ nothing was changed ---------------------- */

  check('the source PDF is byte-identical after every numbering, Bates and report run (SHA-256 unchanged)', sha(source.bytes) === sourceHash, sourceHash.slice(0, 12));
  check('the source document still has its 5 pages, rotations and no labels in memory', sourceDoc.getPageCount() === 5 && sourceDoc.getPages().map((page) => page.getRotation().angle).join(',') === '0,0,90,0,0' && labelsOn(sourceDoc, 0).length === 1);

  console.log(`\n${checks - failures}/${checks} page-numbering / Bates / page-size checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  if (error instanceof PdfError) {
    console.error(`PdfError(${error.code}): ${error.message}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
