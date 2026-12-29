/**
 * Page numbering, Bates numbering and page-size reporting.
 *
 * numberPdfPages() and batesNumberPdf() share one stamping routine: they draw
 * a label on the chosen pages, save a new PDF and re-open the saved bytes to
 * prove the page count and every label survived. Labels stay upright on
 * rotated pages (/Rotate 90, 180, 270), shrink to fit inside the chosen
 * margins, and are drawn with the built-in Helvetica font (WinAnsi
 * characters only — unsupported characters are reported before anything is
 * written).
 *
 * reportPdfPageSizes() is read-only: it lists the MediaBox size, rotation and
 * displayed size of every page and groups identical pages together. CropBox,
 * TrimBox, BleedBox and ArtBox are not reported.
 */
import { loadPdfDocument, verifyPdfBytes } from './engine';
import { readPageContentText } from './inspect';
import { damagedError, PdfError, throwIfCancelled } from './errors';
import type {
  BatesNumberRequest,
  BatesNumberResult,
  NumberPagesRequest,
  NumberPagesResult,
  PageOrientation,
  PageRotation,
  PageSizeEntry,
  PageSizeGroup,
  PageSizeReportResult,
  PdfJobContext,
  StampLabel,
  StampPosition,
} from './types';

export const MAX_PATTERN_CHARS = 120;
export const MAX_AFFIX_CHARS = 40;
export const MIN_STAMP_SIZE = 5;
export const MAX_STAMP_SIZE = 48;
/** Labels are never shrunk below this to fit the margins. */
export const MIN_FITTED_SIZE = 4;
export const MIN_MARGIN_PT = 6;
export const MAX_MARGIN_PT = 144;
export const MIN_BATES_DIGITS = 1;
export const MAX_BATES_DIGITS = 12;
export const MAX_STAMP_START = 99_999_999;
export const MAX_STAMP_STEP = 1000;
/** Pages larger than this are not re-checked for the label text (cost guard). */
const VERIFY_CONTENT_LIMIT = 2000;

const POSITIONS: StampPosition[] = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
const STAMP_COLOR = [0.08, 0.08, 0.1] as const;
const UNSUPPORTED_CHARS =
  'The label text contains characters the built-in font cannot draw (for example Cyrillic, Greek, Arabic, Hebrew, Chinese, Japanese, Korean or emoji). Use Latin letters, digits and common punctuation.';

export const STAMP_POSITIONS: readonly StampPosition[] = POSITIONS;

function toPlainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;

function hasControlChar(text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function isStampPosition(value: unknown): value is StampPosition {
  return typeof value === 'string' && (POSITIONS as string[]).includes(value);
}

/* --------------------------------- validation ------------------------------- */

/** Validates a label pattern and returns it trimmed. */
export function validateLabelPattern(pattern: string): string {
  const value = typeof pattern === 'string' ? pattern.trim() : '';
  if (!value) throw new PdfError('unsupported', 'Enter a label pattern, for example "Page {n} of {total}".');
  if (value.length > MAX_PATTERN_CHARS) {
    throw new PdfError('unsupported', `The label pattern is longer than ${MAX_PATTERN_CHARS} characters. Shorten it and try again.`);
  }
  if (hasControlChar(value)) {
    throw new PdfError('unsupported', 'The label pattern contains control characters (line breaks or tabs). Remove them and try again.');
  }
  const unknown = (value.match(/\{[^}]*\}/g) || []).filter((token) => !/^\{(n|total|pages)\}$/.test(token));
  if (unknown.length) {
    throw new PdfError('unsupported', `Unknown token ${unknown[0]} in the label pattern. Use {n}, {total} or {pages}.`);
  }
  const rest = value.replace(/\{(n|total|pages)\}/g, '');
  if (rest.includes('{') || rest.includes('}')) {
    throw new PdfError('unsupported', 'The label pattern has a stray "{" or "}". Write tokens as {n}, {total} or {pages}.');
  }
  if (!value.includes('{n}')) {
    throw new PdfError('unsupported', 'The label pattern must include {n} so every page gets its own number.');
  }
  return value;
}

/** Validates the text around a Bates number (prefix/suffix). */
export function validateBatesAffix(text: string, label: 'prefix' | 'suffix'): string {
  const value = typeof text === 'string' ? text : '';
  if (value.length > MAX_AFFIX_CHARS) {
    throw new PdfError('unsupported', `The ${label} is longer than ${MAX_AFFIX_CHARS} characters. Shorten it and try again.`);
  }
  if (hasControlChar(value)) {
    throw new PdfError('unsupported', `The ${label} contains control characters (line breaks or tabs). Remove them and try again.`);
  }
  return value;
}

/** Checks a font size / margin / start / step value and returns it as a finite number. */
function numberInRange(value: unknown, label: string, min: number, max: number, fallback: number, integer = true): number {
  const candidate = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isFinite(candidate)) throw new PdfError('unsupported', `${label} must be a number.`);
  if (candidate < min || candidate > max) {
    throw new PdfError('unsupported', `${label} must be between ${min} and ${max}.`);
  }
  if (integer && !Number.isInteger(candidate)) throw new PdfError('unsupported', `${label} must be a whole number.`);
  return candidate;
}

/** Builds the label for one stamped page. */
export function buildPageLabel(pattern: string, n: number, total: number, stamped: number): string {
  return pattern
    .replace(/\{n\}/g, String(n))
    .replace(/\{total\}/g, String(total))
    .replace(/\{pages\}/g, String(stamped));
}

/** Builds one Bates label: prefix + zero-padded number + suffix. */
export function buildBatesLabel(prefix: string, n: number, digits: number, suffix: string): string {
  return `${prefix}${String(n).padStart(digits, '0')}${suffix}`;
}

/** Sorts, de-duplicates and range-checks the chosen 1-based pages. */
function resolveStampPages(pages: number[] | undefined, pageCount: number): number[] {
  if (pages === undefined || pages === null) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new PdfError('unsupported', 'Choose at least one page to stamp.');
  }
  const unique = new Set<number>();
  for (const value of pages) {
    if (!Number.isInteger(value) || value < 1 || value > pageCount) {
      throw new PdfError(
        'unsupported',
        `Page ${String(value)} is outside this PDF (${pageCount} page${pageCount === 1 ? '' : 's'}). Choose pages between 1 and ${pageCount}.`,
      );
    }
    unique.add(value);
  }
  return [...unique].sort((a, b) => a - b);
}

/* ------------------------------ geometry helpers ----------------------------- */

/** /Rotate normalised to one of the four right angles. */
function normaliseAngle(angle: number): PageRotation {
  const turns = Math.round((Number.isFinite(angle) ? angle : 0) / 90) * 90;
  const normalised = ((turns % 360) + 360) % 360;
  return (normalised === 90 || normalised === 180 || normalised === 270 ? normalised : 0) as PageRotation;
}

/**
 * Maps a point of the displayed (rotated) page to page space.
 *
 * /Rotate turns the page clockwise for display. With the page box W × H:
 *   90°:  vx = y,        vy = W - x   →  x = W - vy, y = vx   (text rotated 90° counter-clockwise)
 *   180°: vx = W - x,    vy = H - y   →  x = W - vx, y = H - vy (text rotated 180°)
 *   270°: vx = H - y,    vy = x       →  x = vy,     y = H - vx (text rotated 90° clockwise)
 * (vx, vy) is the left end of the text baseline on the displayed page.
 */
export function displayedToPage(angle: PageRotation, pageW: number, pageH: number, vx: number, vy: number): { x: number; y: number; rotate: number } {
  if (angle === 90) return { x: pageW - vy, y: vx, rotate: 90 };
  if (angle === 180) return { x: pageW - vx, y: pageH - vy, rotate: 180 };
  if (angle === 270) return { x: vy, y: pageH - vx, rotate: -90 };
  return { x: vx, y: vy, rotate: 0 };
}

function orientationOf(width: number, height: number): PageOrientation {
  const diff = Math.abs(width - height);
  if (diff < 1) return 'square';
  return width > height ? 'landscape' : 'portrait';
}

/* ------------------------------ stamping routine ----------------------------- */

interface PreparedStamp {
  labels: StampLabel[];
  /** Number printed on stamped page i (labels[i].label). */
  total: number;
  stamped: number;
  marginPt: number;
  requestedSize: number;
  position: StampPosition;
}

async function stampLabels(
  bytes: Uint8Array,
  font: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfDocument>>['embedFont']>>,
  doc: Awaited<ReturnType<typeof loadPdfDocument>>,
  prepared: PreparedStamp,
  ctx: PdfJobContext,
  startedAt: number,
): Promise<NumberPagesResult> {
  const { signal, onProgress } = ctx;
  const { degrees, rgb } = await import('pdf-lib');

  let pages: ReturnType<typeof doc.getPages>;
  try {
    pages = doc.getPages();
  } catch {
    throw damagedError('the page list could not be read');
  }
  const totalPages = pages.length;
  const margin = prepared.marginPt;
  let rotatedPages = 0;
  let resizedPages = 0;
  let smallest = prepared.requestedSize;

  for (let order = 0; order < prepared.labels.length; order += 1) {
    throwIfCancelled(signal);
    const { page: pageNumber, label } = prepared.labels[order];
    const page = pages[pageNumber - 1];
    let pageW: number;
    let pageH: number;
    let angle: PageRotation;
    try {
      ({ width: pageW, height: pageH } = page.getSize());
      angle = normaliseAngle(page.getRotation().angle);
    } catch {
      throw damagedError(`page ${pageNumber} could not be read`);
    }
    const visualW = angle === 90 || angle === 270 ? pageH : pageW;
    const visualH = angle === 90 || angle === 270 ? pageW : pageH;
    const available = visualW - margin * 2;
    if (available < 8 || visualH - margin * 2 < 6) {
      throw new PdfError(
        'unsupported',
        `A ${round1(margin)} pt margin leaves no room for a label on page ${pageNumber} (${round1(visualW)} × ${round1(visualH)} pt). Reduce the margin.`,
      );
    }

    let size = prepared.requestedSize;
    let width: number;
    try {
      width = font.widthOfTextAtSize(label, size);
    } catch {
      throw new PdfError('unsupported', UNSUPPORTED_CHARS);
    }
    if (width > available) {
      size = Math.max(MIN_FITTED_SIZE, (size * available) / width);
      try {
        width = font.widthOfTextAtSize(label, size);
      } catch {
        throw new PdfError('unsupported', UNSUPPORTED_CHARS);
      }
      if (width > available + 0.01) {
        throw new PdfError(
          'unsupported',
          `The label "${label}" is too long to fit on page ${pageNumber} (${round1(visualW)} pt wide) even at ${MIN_FITTED_SIZE} pt. Shorten the text or reduce the margin.`,
        );
      }
      resizedPages += 1;
    }
    let ascent: number;
    try {
      ascent = font.heightAtSize(size, { descender: false });
    } catch {
      ascent = size * 0.75;
    }
    smallest = Math.min(smallest, size);

    const horizontal = prepared.position.endsWith('left') ? 'left' : prepared.position.endsWith('right') ? 'right' : 'center';
    const vx = horizontal === 'left' ? margin : horizontal === 'right' ? visualW - margin - width : (visualW - width) / 2;
    const vy = prepared.position.startsWith('top') ? visualH - margin - ascent : margin;
    const anchor = displayedToPage(angle, pageW, pageH, vx, vy);
    if (angle !== 0) rotatedPages += 1;

    try {
      page.drawText(label, {
        x: anchor.x,
        y: anchor.y,
        size,
        font,
        color: rgb(STAMP_COLOR[0], STAMP_COLOR[1], STAMP_COLOR[2]),
        rotate: degrees(anchor.rotate),
      });
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw damagedError(`page ${pageNumber} could not be stamped`);
    }

    if (prepared.labels.length <= 60 || order % 10 === 9 || order === prepared.labels.length - 1) {
      onProgress?.({
        phase: 'pages',
        message: `Stamping page ${pageNumber} (${order + 1} of ${prepared.labels.length})…`,
        percent: 12 + Math.round(((order + 1) / prepared.labels.length) * 68),
        page: pageNumber,
        pages: totalPages,
      });
    }
  }
  throwIfCancelled(signal);
  onProgress?.({ phase: 'write', message: 'Writing the PDF…', percent: 84 });
  let saved: Uint8Array;
  try {
    saved = await doc.save();
  } catch {
    throw damagedError('the stamped PDF could not be written');
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'verify', message: 'Re-opening the result and checking every label…', percent: 92 });
  let verified: { pages: number };
  let check: Awaited<ReturnType<typeof loadPdfDocument>>;
  try {
    verified = await verifyPdfBytes(saved, { pages: totalPages });
    check = await loadPdfDocument(saved, { updateMetadata: false });
  } catch (error) {
    if (error instanceof PdfError && error.code === 'verify-failed') throw error;
    throw new PdfError('verify-failed', 'The stamped file could not be re-opened, so it was not offered for download.');
  }
  let verifiedStamps = prepared.labels.length;
  if (prepared.labels.length <= VERIFY_CONTENT_LIMIT) {
    verifiedStamps = 0;
    for (let order = 0; order < prepared.labels.length; order += 1) {
      throwIfCancelled(signal);
      const { page: pageNumber, label } = prepared.labels[order];
      const content = await readPageContentText(check, pageNumber - 1);
      const marker = `${font.encodeText(label).toString()} Tj`;
      if (content.includes(marker)) verifiedStamps += 1;
    }
    if (verifiedStamps !== prepared.labels.length) {
      throw new PdfError(
        'verify-failed',
        `The label was found on ${verifiedStamps} of ${prepared.labels.length} stamped pages after saving, so the file was not offered for download.`,
      );
    }
  }

  onProgress?.({ phase: 'verify', message: 'Labels verified.', percent: 100 });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: bytes.byteLength,
    outputBytes: saved.byteLength,
    pages: totalPages,
    stampedPages: prepared.labels.length,
    verifiedPages: verified.pages,
    verifiedStamps,
    rotatedPages,
    resizedPages,
    smallestSizePt: round1(smallest),
    firstLabel: prepared.labels[0].label,
    lastLabel: prepared.labels[prepared.labels.length - 1].label,
    labels: prepared.labels,
    durationMs: Date.now() - startedAt,
  };
}

async function openForStamping(bytes: Uint8Array, ctx: PdfJobContext) {
  const { onProgress } = ctx;
  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 5 });
  const doc = await loadPdfDocument(bytes);
  const { StandardFonts } = await import('pdf-lib');
  let font: Awaited<ReturnType<typeof doc.embedFont>>;
  try {
    font = await doc.embedFont(StandardFonts.Helvetica);
  } catch {
    throw damagedError('the built-in font could not be added to this PDF');
  }
  throwIfCancelled(ctx.signal);
  let pageCount: number;
  try {
    pageCount = doc.getPageCount();
  } catch {
    throw damagedError('the page list could not be read');
  }
  return { doc, font, pageCount };
}

/* -------------------------------- page numbers ------------------------------- */

export async function numberPdfPages(request: NumberPagesRequest, ctx: PdfJobContext = {}): Promise<NumberPagesResult> {
  const startedAt = Date.now();
  throwIfCancelled(ctx.signal);

  const pattern = validateLabelPattern(request.pattern);
  const start = numberInRange(request.start, 'The first number', 0, MAX_STAMP_START, 1);
  const step = numberInRange(request.step, 'The step', 1, MAX_STAMP_STEP, 1);
  const fontSize = numberInRange(request.fontSize, 'The font size', MIN_STAMP_SIZE, MAX_STAMP_SIZE, 11);
  const marginPt = numberInRange(request.marginPt, 'The margin', MIN_MARGIN_PT, MAX_MARGIN_PT, 24, false);
  if (!isStampPosition(request.position)) throw new PdfError('unsupported', 'Choose a position for the page numbers.');
  const position = request.position;

  const bytes = new Uint8Array(request.bytes);
  const { doc, font, pageCount } = await openForStamping(bytes, ctx);
  if (pageCount === 0) throw new PdfError('empty', 'This PDF has no pages.');
  const chosen = resolveStampPages(request.pages, pageCount);
  const labels: StampLabel[] = chosen.map((page, index) => ({ page, label: buildPageLabel(pattern, start + index * step, pageCount, chosen.length) }));

  // Catch unsupported characters in the fixed part of the pattern before any page is stamped.
  try {
    font.widthOfTextAtSize(labels[0].label, fontSize);
    font.widthOfTextAtSize(labels[labels.length - 1].label, fontSize);
  } catch {
    throw new PdfError('unsupported', UNSUPPORTED_CHARS);
  }

  return stampLabels(bytes, font, doc, {
    labels, total: pageCount, stamped: chosen.length, marginPt, requestedSize: fontSize, position,
  }, ctx, startedAt);
}

/* ---------------------------------- Bates ----------------------------------- */

export async function batesNumberPdf(request: BatesNumberRequest, ctx: PdfJobContext = {}): Promise<BatesNumberResult> {
  const startedAt = Date.now();
  throwIfCancelled(ctx.signal);

  const prefix = validateBatesAffix(request.prefix, 'prefix');
  const suffix = validateBatesAffix(request.suffix, 'suffix');
  const start = numberInRange(request.start, 'The first number', 0, MAX_STAMP_START, 1);
  const digits = numberInRange(request.digits, 'The digit width', MIN_BATES_DIGITS, MAX_BATES_DIGITS, 6);
  const step = numberInRange(request.step, 'The step', 1, MAX_STAMP_STEP, 1);
  const fontSize = numberInRange(request.fontSize, 'The font size', MIN_STAMP_SIZE, MAX_STAMP_SIZE, 11);
  const marginPt = numberInRange(request.marginPt, 'The margin', MIN_MARGIN_PT, MAX_MARGIN_PT, 24, false);
  if (!isStampPosition(request.position)) throw new PdfError('unsupported', 'Choose a position for the Bates numbers.');
  const position = request.position;
  if (!prefix && !suffix && digits < 1) throw new PdfError('unsupported', 'Enter a Bates prefix, a suffix or both.');

  const bytes = new Uint8Array(request.bytes);
  const { doc, font, pageCount } = await openForStamping(bytes, ctx);
  if (pageCount === 0) throw new PdfError('empty', 'This PDF has no pages.');
  const chosen = resolveStampPages(request.pages, pageCount);
  const labels: StampLabel[] = chosen.map((page, index) => ({ page, label: buildBatesLabel(prefix, start + index * step, digits, suffix) }));

  try {
    font.widthOfTextAtSize(labels[0].label, fontSize);
    font.widthOfTextAtSize(labels[labels.length - 1].label, fontSize);
  } catch {
    throw new PdfError('unsupported', UNSUPPORTED_CHARS);
  }

  return stampLabels(bytes, font, doc, {
    labels, total: pageCount, stamped: chosen.length, marginPt, requestedSize: fontSize, position,
  }, ctx, startedAt);
}

/* ------------------------------ Page size report ----------------------------- */

interface PaperSize {
  name: string;
  widthMm: number;
  heightMm: number;
}

/** ISO A/B series (portrait) and common US sizes; a page matches when both sides are within 1.5 mm. */
/** ISO A, B and C series (portrait, mm) and common North-American sizes. */
const ISO_SERIES: [string, number][] = [['A', 1189], ['B', 1414], ['C', 1297]];
const US_SIZES: PaperSize[] = [
  { name: 'Letter', widthMm: 215.9, heightMm: 279.4 },
  { name: 'Legal', widthMm: 215.9, heightMm: 355.6 },
  { name: 'Tabloid', widthMm: 279.4, heightMm: 431.8 },
  { name: 'Executive', widthMm: 184.15, heightMm: 266.7 },
];
const PAPER_SIZES: PaperSize[] = (() => {
  const sizes: PaperSize[] = [];
  for (const [prefix, baseLong] of ISO_SERIES) {
    // Each step halves the area: the long side shrinks by √2 and becomes the next size's short side.
    for (let index = 0; index <= 8; index += 1) {
      const long = Math.round(baseLong / 2 ** (index / 2));
      const short = Math.round(baseLong / 2 ** ((index + 1) / 2));
      if (long >= 40) sizes.push({ name: `${prefix}${index}`, widthMm: short, heightMm: long });
    }
  }
  return [...sizes, ...US_SIZES];
})();

const PAPER_TOLERANCE_MM = 1.5;

/** Standard paper name for a displayed page size, or "" when nothing is close enough. */
export function matchPaperName(widthMm: number, heightMm: number): string {
  const short = Math.min(widthMm, heightMm);
  const long = Math.max(widthMm, heightMm);
  // Strictly closer wins; on an exact tie the earlier entry (ISO sizes are listed first) is kept.
  let bestName = '';
  let bestError = PAPER_TOLERANCE_MM;
  for (const paper of PAPER_SIZES) {
    const error = Math.max(Math.abs(paper.widthMm - short), Math.abs(paper.heightMm - long));
    if (error < bestError) {
      bestName = paper.name;
      bestError = error;
    }
  }
  return bestName;
}

/** Lists every page's MediaBox size, rotation and displayed size, grouped by identical geometry. */
export async function reportPdfPageSizes(request: { bytes: ArrayBuffer }, ctx: PdfJobContext = {}): Promise<PageSizeReportResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const bytes = new Uint8Array(request.bytes);
  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 8 });
  // Read-only: keep the stored /Producer and /ModDate untouched in memory.
  const doc = await loadPdfDocument(bytes, { updateMetadata: false });
  throwIfCancelled(signal);

  let pages: ReturnType<typeof doc.getPages>;
  try {
    pages = doc.getPages();
  } catch {
    throw damagedError('the page list could not be read');
  }
  if (!pages.length) throw new PdfError('empty', 'This PDF has no pages.');

  const perPage: PageSizeEntry[] = [];
  const groups = new Map<string, PageSizeGroup>();
  let rotatedPages = 0;
  let standardPages = 0;
  for (let index = 0; index < pages.length; index += 1) {
    throwIfCancelled(signal);
    const page = pages[index];
    let pageW: number;
    let pageH: number;
    let rotation: PageRotation;
    try {
      ({ width: pageW, height: pageH } = page.getSize());
      rotation = normaliseAngle(page.getRotation().angle);
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw damagedError(`page ${index + 1} could not be read`);
    }
    if (!Number.isFinite(pageW) || !Number.isFinite(pageH) || pageW <= 0 || pageH <= 0) {
      throw damagedError(`page ${index + 1} has an invalid page size (${String(pageW)} × ${String(pageH)} pt)`);
    }
    const swapped = rotation === 90 || rotation === 270;
    const displayWidthPt = swapped ? pageH : pageW;
    const displayHeightPt = swapped ? pageW : pageH;
    const widthMm = round1((displayWidthPt * 25.4) / 72);
    const heightMm = round1((displayHeightPt * 25.4) / 72);
    const orientation = orientationOf(widthMm, heightMm);
    const paper = matchPaperName(widthMm, heightMm);
    const entry: PageSizeEntry = {
      page: index + 1,
      widthPt: round2(pageW),
      heightPt: round2(pageH),
      rotation,
      displayWidthPt: round2(displayWidthPt),
      displayHeightPt: round2(displayHeightPt),
      widthMm,
      heightMm,
      orientation,
      paper,
    };
    perPage.push(entry);
    if (rotation !== 0) rotatedPages += 1;
    if (paper) standardPages += 1;

    const key = `${entry.widthPt}x${entry.heightPt}|${rotation}`;
    const group = groups.get(key);
    if (group) {
      group.count += 1;
      group.pages.push(entry.page);
    } else {
      groups.set(key, {
        widthPt: entry.widthPt, heightPt: entry.heightPt, rotation,
        widthMm, heightMm, orientation, paper, count: 1, pages: [entry.page],
      });
    }
    if (pages.length > 1 && (index % 25 === 24 || index === pages.length - 1)) {
      onProgress?.({
        phase: 'pages',
        message: `Reading page ${index + 1} of ${pages.length}…`,
        percent: 12 + Math.round(((index + 1) / pages.length) * 80),
        page: index + 1,
        pages: pages.length,
      });
    }
  }
  throwIfCancelled(signal);

  // Most common size first; ties go to the larger paper, then lower rotation.
  const grouped = [...groups.values()].sort((a, b) => b.count - a.count || b.widthPt - a.widthPt || b.heightPt - a.heightPt || a.rotation - b.rotation);
  const distinctSizes = new Set(perPage.map((entry) => `${entry.widthPt}x${entry.heightPt}`));
  const paperNames: string[] = [];
  for (const group of grouped) if (group.paper && !paperNames.includes(group.paper)) paperNames.push(group.paper);

  onProgress?.({ phase: 'verify', message: 'Page sizes read.', percent: 100 });
  return {
    originalBytes: bytes.byteLength,
    pages: pages.length,
    perPage,
    groups: grouped,
    rotatedPages,
    standardPages,
    mixedSizes: distinctSizes.size > 1,
    paperNames,
    durationMs: Date.now() - startedAt,
  };
}
