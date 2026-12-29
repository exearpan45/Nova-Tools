/**
 * Document-level tools: metadata editor, page-by-page comparison and
 * blank-page detection.
 *
 * editPdfMetadata() writes the Info dictionary fields, saves a new file and
 * re-opens it to prove every field and the page count survived. XMP metadata
 * is never touched (and its presence is reported).
 *
 * comparePdfDocuments() compares page count, per-page size/rotation, the Info
 * dictionary and per-page text (extracted with pdf.js). Images, fonts, vectors,
 * layout positions and rendering are explicitly not compared.
 *
 * detectBlankPages() scans each page with pdf.js and classifies it from what
 * the page actually draws: selectable text, images, vector drawing commands,
 * or nothing at all ("likely blank"). It never changes the document.
 */
import { loadPdfDocument, verifyPdfBytes } from './engine';
import { damagedError, encryptedError, PdfError, throwIfCancelled } from './errors';
import type {
  BlankPagesRequest,
  BlankPagesResult,
  CompareFieldDiff,
  ComparePageGeometry,
  ComparePageResult,
  CompareRequest,
  CompareResult,
  EditMetadataRequest,
  EditMetadataResult,
  PageScanKind,
  PdfJobContext,
  PdfMetadataFields,
} from './types';

/** Per-field limits keep the document information readable in viewers. */
export const METADATA_FIELD_LIMITS: Readonly<Record<keyof PdfMetadataFields, number>> = {
  title: 300,
  author: 300,
  subject: 500,
  keywords: 500,
  creator: 300,
  producer: 300,
};
export const MAX_KEYWORDS = 40;

const FIELD_LABELS: Record<keyof PdfMetadataFields, string> = {
  title: 'Title',
  author: 'Author',
  subject: 'Subject',
  keywords: 'Keywords',
  creator: 'Creator',
  producer: 'Producer',
};
const FIELD_KEYS = Object.keys(FIELD_LABELS) as (keyof PdfMetadataFields)[];

/** Pages beyond this are not scanned for blank pages (pdf.js has to parse each one). */
export const MAX_BLANK_SCAN_PAGES = 2000;

function toPlainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function isoOrNull(value?: Date): string | null {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : null;
}

function headerVersion(bytes: Uint8Array): string {
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 16));
  const match = /%PDF-(\d\.\d)/.exec(header);
  return match ? match[1] : 'unknown';
}

/* ------------------------------ Metadata editor ---------------------------- */

/**
 * Trim and validate the editable metadata fields. Keywords may be separated by
 * commas or semicolons; they are stored as one comma-separated /Keywords text
 * string (pdf-lib's array setter would join them with spaces and lose the
 * separators).
 */
export function normaliseMetadataFields(input: Partial<PdfMetadataFields> | null | undefined): PdfMetadataFields {
  // Control characters (newlines, tabs, NUL…) become spaces and runs collapse.
  const clean = (value: unknown) => {
    let out = '';
    for (const ch of String(value ?? '')) {
      out += (ch.codePointAt(0) as number) < 0x20 || ch === '\u007f' ? ' ' : ch;
    }
    return out.replace(/\s+/g, ' ').trim();
  };
  const fields: PdfMetadataFields = { title: '', author: '', subject: '', keywords: '', creator: '', producer: '' };
  for (const key of FIELD_KEYS) {
    if (key === 'keywords') continue;
    const value = clean(input?.[key]);
    const limit = METADATA_FIELD_LIMITS[key];
    if (value.length > limit) {
      throw new PdfError('unsupported', `The ${FIELD_LABELS[key].toLowerCase()} is ${value.length} characters. Keep each metadata field to ${limit} characters or fewer.`);
    }
    fields[key] = value;
  }
  const seen = new Set<string>();
  const words: string[] = [];
  for (const part of clean(input?.keywords).split(/[,;]+/)) {
    const word = part.trim();
    if (!word) continue;
    const folded = word.toLowerCase();
    if (seen.has(folded)) continue;
    seen.add(folded);
    words.push(word);
  }
  if (words.length > MAX_KEYWORDS) {
    throw new PdfError('unsupported', `There are ${words.length} keywords. Keep the list to ${MAX_KEYWORDS} keywords or fewer.`);
  }
  const keywords = words.join(', ');
  if (keywords.length > METADATA_FIELD_LIMITS.keywords) {
    throw new PdfError('unsupported', `The keyword list is ${keywords.length} characters. Keep it to ${METADATA_FIELD_LIMITS.keywords} characters or fewer.`);
  }
  fields.keywords = keywords;
  return fields;
}

type LoadedDoc = Awaited<ReturnType<typeof loadPdfDocument>>;

function readMetadataFields(doc: LoadedDoc): PdfMetadataFields {
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: (doc.getKeywords() || '').toString(),
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
  };
}

function sameFields(a: PdfMetadataFields, b: PdfMetadataFields): boolean {
  return FIELD_KEYS.every((key) => a[key] === b[key]);
}

export async function editPdfMetadata(request: EditMetadataRequest, ctx: PdfJobContext = {}): Promise<EditMetadataResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const bytes = new Uint8Array(request.bytes);
  const fields = normaliseMetadataFields(request.fields);

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 8 });
  const doc = await loadPdfDocument(bytes, { updateMetadata: false });
  throwIfCancelled(signal);

  let before: PdfMetadataFields;
  let pages: number;
  let hasXmp = false;
  try {
    const { PDFName } = await import('pdf-lib');
    pages = doc.getPageCount();
    before = readMetadataFields(doc);
    hasXmp = Boolean(doc.catalog.get(PDFName.of('Metadata')));
  } catch {
    throw damagedError('the document information could not be read');
  }

  const changedFields = FIELD_KEYS.filter((key) => fields[key] !== before[key]).map((key) => FIELD_LABELS[key]);
  if (request.updateModifiedDate) changedFields.push('Modified date');
  if (!changedFields.length) {
    throw new PdfError('unsupported', 'Nothing has changed yet. Edit at least one field (or tick "Update the Modified date to now") and save again.');
  }

  let savedDoc;
  let saved: Uint8Array;
  try {
    onProgress?.({ phase: 'write', message: 'Writing the new document information…', percent: 35 });
    throwIfCancelled(signal);
    if (fields.title !== before.title) doc.setTitle(fields.title);
    if (fields.author !== before.author) doc.setAuthor(fields.author);
    if (fields.subject !== before.subject) doc.setSubject(fields.subject);
    if (fields.keywords !== before.keywords) doc.setKeywords([fields.keywords]);
    if (fields.creator !== before.creator) doc.setCreator(fields.creator);
    if (fields.producer !== before.producer) doc.setProducer(fields.producer);
    if (request.updateModifiedDate) doc.setModificationDate(new Date());
    savedDoc = await doc.save();
    saved = savedDoc instanceof Uint8Array ? savedDoc : new Uint8Array(savedDoc);
  } catch (error) {
    if (error instanceof PdfError) throw error;
    throw damagedError('the new document information could not be saved');
  }
  throwIfCancelled(signal);

  // Re-open the saved bytes and prove every field plus the page count.
  onProgress?.({ phase: 'verify', message: 'Re-opening the saved file to verify the changes…', percent: 80 });
  let verified: { pages: number };
  let check: LoadedDoc;
  let stored: PdfMetadataFields;
  try {
    verified = await verifyPdfBytes(saved, { pages });
    check = await loadPdfDocument(saved, { updateMetadata: false });
    stored = readMetadataFields(check);
  } catch (error) {
    if (error instanceof PdfError && error.code === 'verify-failed') throw error;
    throw new PdfError('verify-failed', 'The updated file could not be re-opened, so it was not offered for download.');
  }
  if (!sameFields(stored, fields) || verified.pages !== pages) {
    throw new PdfError('verify-failed', 'The saved file did not contain the requested metadata, so it was not offered for download.');
  }

  onProgress?.({ phase: 'verify', message: 'Metadata verified in the saved file.', percent: 100 });
  return {
    bytes: toPlainBuffer(saved),
    originalBytes: bytes.byteLength,
    outputBytes: saved.byteLength,
    pages,
    verifiedPages: verified.pages,
    changedFields,
    hasXmp,
    stored: { ...stored, modifiedIso: isoOrNull(check.getModificationDate()), createdIso: isoOrNull(check.getCreationDate()) },
    durationMs: Date.now() - startedAt,
  };
}

/* --------------------------------- pdf.js ---------------------------------- */

type PdfJsModule = typeof import('pdfjs-dist');

/**
 * Load pdf.js. In the browser (worker or page) the worker script URL is
 * imported with Vite's `?url` suffix; under Node tests that import throws and
 * is ignored, because pdf.js runs in-process there.
 */
async function loadPdfJs(): Promise<PdfJsModule> {
  const pdfjs = await import('pdfjs-dist');
  try {
    const workerAsset = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    if (workerAsset && typeof workerAsset.default === 'string' && workerAsset.default) {
      pdfjs.GlobalWorkerOptions.workerSrc = workerAsset.default;
    }
  } catch {
    // Node (unit tests): no worker asset is needed.
  }
  return pdfjs;
}

const TEXT_OP_LIMIT_MESSAGE = 'The built-in text reader could not open this PDF, so page text was not compared.';

function openWithPdfJs(pdfjs: PdfJsModule, bytes: Uint8Array) {
  // pdf.js transfers (detaches) the buffer it is given, so hand it a copy.
  return pdfjs.getDocument({ data: bytes.slice(), useWorkerFetch: false, isEvalSupported: false, disableFontFace: true, verbosity: 0 });
}

function normaliseText(value: string): string {
  return value.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
}

/* ------------------------------ Page comparison ----------------------------- */

function readGeometry(doc: LoadedDoc): ComparePageGeometry[] {
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return { widthPt: round1(width), heightPt: round1(height), rotation: ((Math.round(page.getRotation().angle) % 360) + 360) % 360 };
  });
}

function geometryDiffsFor(a: ComparePageGeometry, b: ComparePageGeometry): string[] {
  const diffs: string[] = [];
  if (Math.abs(a.widthPt - b.widthPt) > 0.5 || Math.abs(a.heightPt - b.heightPt) > 0.5) {
    diffs.push(`size ${a.widthPt} × ${a.heightPt} pt → ${b.widthPt} × ${b.heightPt} pt`);
  }
  if (a.rotation !== b.rotation) diffs.push(`rotation ${a.rotation}° → ${b.rotation}°`);
  return diffs;
}

interface TextExtraction {
  texts: string[];
  ok: boolean;
}

async function extractTexts(
  pdfjs: PdfJsModule,
  bytes: Uint8Array,
  onPage: (page: number, total: number) => void,
  signal?: AbortSignal,
): Promise<TextExtraction> {
  let pdf;
  try {
    pdf = await openWithPdfJs(pdfjs, bytes).promise;
  } catch {
    return { texts: [], ok: false };
  }
  const texts: string[] = [];
  try {
    const total = pdf.numPages;
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      throwIfCancelled(signal);
      onPage(pageNumber, total);
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const parts: string[] = [];
      for (const item of content.items as Array<{ str?: unknown }>) {
        if (item && typeof item.str === 'string') parts.push(item.str);
      }
      texts.push(normaliseText(parts.join(' ')));
      page.cleanup();
    }
    return { texts, ok: true };
  } catch (error) {
    if (error instanceof PdfError) throw error;
    return { texts: [], ok: false };
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

function readMetadataForCompare(doc: LoadedDoc): Record<string, string> {
  const iso = (value?: Date) => {
    const result = isoOrNull(value);
    return result ? result.replace('.000Z', 'Z') : '';
  };
  return {
    Title: doc.getTitle() || '',
    Author: doc.getAuthor() || '',
    Subject: doc.getSubject() || '',
    Keywords: (doc.getKeywords() || '').toString(),
    Creator: doc.getCreator() || '',
    Producer: doc.getProducer() || '',
    Created: iso(doc.getCreationDate()),
    Modified: iso(doc.getModificationDate()),
  };
}

export async function comparePdfDocuments(request: CompareRequest, ctx: PdfJobContext = {}): Promise<CompareResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const firstBytes = new Uint8Array(request.first);
  const secondBytes = new Uint8Array(request.second);

  onProgress?.({ phase: 'analyze', message: 'Opening the first PDF…', percent: 3 });
  const firstDoc = await loadPdfDocument(firstBytes, { updateMetadata: false });
  throwIfCancelled(signal);
  onProgress?.({ phase: 'analyze', message: 'Opening the second PDF…', percent: 8 });
  const secondDoc = await loadPdfDocument(secondBytes, { updateMetadata: false });
  throwIfCancelled(signal);

  let firstGeometry: ComparePageGeometry[];
  let secondGeometry: ComparePageGeometry[];
  let firstMeta: Record<string, string>;
  let secondMeta: Record<string, string>;
  try {
    firstGeometry = readGeometry(firstDoc);
    secondGeometry = readGeometry(secondDoc);
    firstMeta = readMetadataForCompare(firstDoc);
    secondMeta = readMetadataForCompare(secondDoc);
  } catch {
    throw damagedError('the page list or document information could not be read');
  }

  const metadataKeys = Object.keys(firstMeta);
  const metadataDiffs: CompareFieldDiff[] = metadataKeys
    .filter((key) => firstMeta[key] !== secondMeta[key])
    .map((key) => ({ field: key, first: firstMeta[key], second: secondMeta[key] }));

  // Text comparison with pdf.js. A reader failure on either file only skips the
  // text part; the structural comparison above still stands.
  onProgress?.({ phase: 'pages', message: 'Reading the text of the first PDF…', percent: 12 });
  const pdfjs = await loadPdfJs().catch(() => null);
  let firstText: TextExtraction = { texts: [], ok: false };
  let secondText: TextExtraction = { texts: [], ok: false };
  if (pdfjs) {
    firstText = await extractTexts(pdfjs, firstBytes, (page, total) => {
      onProgress?.({ phase: 'pages', message: `Reading the text of the first PDF — page ${page} of ${total}…`, percent: 12 + Math.round((page / Math.max(1, total)) * 34) });
    }, signal);
    throwIfCancelled(signal);
    onProgress?.({ phase: 'pages', message: 'Reading the text of the second PDF…', percent: 48 });
    secondText = await extractTexts(pdfjs, secondBytes, (page, total) => {
      onProgress?.({ phase: 'pages', message: `Reading the text of the second PDF — page ${page} of ${total}…`, percent: 48 + Math.round((page / Math.max(1, total)) * 34) });
    }, signal);
    throwIfCancelled(signal);
  }
  const textCompared = Boolean(pdfjs) && firstText.ok && secondText.ok && firstText.texts.length === firstGeometry.length && secondText.texts.length === secondGeometry.length;
  const textNote = textCompared
    ? 'Text is compared after collapsing whitespace, in reading order reported by the text extractor. Images, fonts, vector graphics, page layout and positions are not compared.'
    : pdfjs
      ? TEXT_OP_LIMIT_MESSAGE
      : 'The text reader could not be loaded, so page text was not compared.';

  onProgress?.({ phase: 'verify', message: 'Comparing pages…', percent: 90 });
  const total = Math.max(firstGeometry.length, secondGeometry.length);
  const pages: ComparePageResult[] = [];
  let geometryDifferingPages = 0;
  let textDifferingPages = 0;
  let identicalPages = 0;
  for (let index = 0; index < total; index += 1) {
    throwIfCancelled(signal);
    const a = firstGeometry[index] ?? null;
    const b = secondGeometry[index] ?? null;
    const firstChars = textCompared && index < firstText.texts.length ? firstText.texts[index].length : 0;
    const secondChars = textCompared && index < secondText.texts.length ? secondText.texts[index].length : 0;
    if (!a || !b) {
      const onlyFirst = !b;
      geometryDifferingPages += 1;
      textDifferingPages += 1;
      pages.push({
        page: index + 1, status: onlyFirst ? 'only-first' : 'only-second', first: a, second: b,
        geometryDiffs: [], text: textCompared ? (onlyFirst ? 'only-first' : 'only-second') : 'not-compared',
        firstTextChars: firstChars, secondTextChars: secondChars,
      });
      continue;
    }
    const geometryDiffs = geometryDiffsFor(a, b);
    let text: ComparePageResult['text'] = 'not-compared';
    if (textCompared) {
      text = firstText.texts[index] === secondText.texts[index] ? 'same' : 'different';
      if (text === 'different') textDifferingPages += 1;
    }
    if (geometryDiffs.length) geometryDifferingPages += 1;
    const status = geometryDiffs.length || text === 'different' ? 'different' : 'same';
    if (status === 'same' && text === 'same') identicalPages += 1;
    pages.push({ page: index + 1, status, first: a, second: b, geometryDiffs, text, firstTextChars: firstChars, secondTextChars: secondChars });
  }

  onProgress?.({ phase: 'verify', message: 'Comparison ready.', percent: 100 });
  return {
    firstPages: firstGeometry.length,
    secondPages: secondGeometry.length,
    firstBytes: firstBytes.byteLength,
    secondBytes: secondBytes.byteLength,
    firstVersion: headerVersion(firstBytes),
    secondVersion: headerVersion(secondBytes),
    metadataFieldsCompared: metadataKeys.length,
    metadataDiffs,
    pages,
    geometryDifferingPages,
    textDifferingPages,
    identicalPages,
    textCompared,
    textNote,
    durationMs: Date.now() - startedAt,
  };
}

/* ----------------------------- Blank page detector ------------------------- */

/** Operator names that paint an image (any of these makes a page "image-only"). */
const IMAGE_OPERATORS = [
  'paintImageXObject', 'paintInlineImageXObject', 'paintImageMaskXObject', 'paintImageXObjectRepeat',
  'paintImageMaskXObjectGroup', 'paintImageMaskXObjectRepeat', 'paintInlineImageXObjectGroup', 'paintSolidColorImageMask',
  'paintImageXObjectGroup',
];
/** Operator names that paint vector graphics (paths, fills, strokes, shadings). */
const DRAWING_OPERATORS = [
  'constructPath', 'fill', 'eoFill', 'fillStroke', 'eoFillStroke', 'stroke', 'closeStroke', 'closeFillStroke', 'closeEOFillStroke',
  'rectangle', 'shadingFill',
];

/**
 * Classify a page from what it draws. Text wins over everything; a page with
 * no text is "image-only" when it paints an image, "drawings-only" when it
 * paints vector graphics (which includes a plain white background rectangle),
 * and "likely-blank" only when it paints nothing at all.
 */
export function classifyScannedPage(textChars: number, imageOps: number, drawingOps: number): PageScanKind {
  if (textChars > 0) return 'text';
  if (imageOps > 0) return 'image-only';
  if (drawingOps > 0) return 'drawings-only';
  return 'likely-blank';
}

function countOperators(fnArray: ArrayLike<number>, names: Set<number>): number {
  let count = 0;
  for (let index = 0; index < fnArray.length; index += 1) {
    if (names.has(fnArray[index])) count += 1;
  }
  return count;
}

export async function detectBlankPages(request: BlankPagesRequest, ctx: PdfJobContext = {}): Promise<BlankPagesResult> {
  const startedAt = Date.now();
  const { signal, onProgress } = ctx;
  throwIfCancelled(signal);
  const bytes = new Uint8Array(request.bytes);

  onProgress?.({ phase: 'analyze', message: 'Opening the PDF…', percent: 3 });
  // pdf-lib opens first so encrypted / damaged files get the same friendly errors as every other tool.
  const doc = await loadPdfDocument(bytes, { updateMetadata: false });
  throwIfCancelled(signal);
  let totalPages: number;
  try {
    totalPages = doc.getPageCount();
  } catch {
    throw damagedError('the page list could not be read');
  }
  if (totalPages < 1) throw new PdfError('damaged', 'This PDF has no pages.');
  const limit = Math.min(totalPages, MAX_BLANK_SCAN_PAGES);

  let pdfjs: PdfJsModule;
  let pdf;
  try {
    pdfjs = await loadPdfJs();
    pdf = await openWithPdfJs(pdfjs, bytes).promise;
  } catch (error) {
    const code = (error as { name?: string } | null)?.name;
    if (code === 'PasswordException') throw encryptedError();
    throw new PdfError('damaged', 'This PDF could not be scanned for blank pages. It may be damaged.');
  }

  const imageOps = new Set<number>(IMAGE_OPERATORS.map((name) => (pdfjs.OPS as Record<string, number | undefined>)[name]).filter((value): value is number => typeof value === 'number'));
  const drawingOps = new Set<number>(DRAWING_OPERATORS.map((name) => (pdfjs.OPS as Record<string, number | undefined>)[name]).filter((value): value is number => typeof value === 'number'));

  const blankPages: number[] = [];
  const imageOnlyPages: number[] = [];
  const drawingOnlyPages: number[] = [];
  let textPageCount = 0;
  try {
    for (let pageNumber = 1; pageNumber <= limit; pageNumber += 1) {
      throwIfCancelled(signal);
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let textChars = 0;
      for (const item of content.items as Array<{ str?: unknown }>) {
        if (item && typeof item.str === 'string') textChars += item.str.replace(/\s+/g, '').length;
      }
      const operators = await page.getOperatorList();
      const kind = classifyScannedPage(textChars, countOperators(operators.fnArray, imageOps), countOperators(operators.fnArray, drawingOps));
      if (kind === 'text') textPageCount += 1;
      else if (kind === 'image-only') imageOnlyPages.push(pageNumber);
      else if (kind === 'drawings-only') drawingOnlyPages.push(pageNumber);
      else blankPages.push(pageNumber);
      page.cleanup();
      onProgress?.({
        phase: 'pages',
        message: `Scanning page ${pageNumber} of ${limit}…`,
        percent: 5 + Math.round((pageNumber / limit) * 90),
        page: pageNumber,
        pages: limit,
      });
    }
  } catch (error) {
    if (error instanceof PdfError) throw error;
    throw new PdfError('damaged', 'This PDF could not be scanned for blank pages. It may be damaged.');
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
  throwIfCancelled(signal);

  onProgress?.({ phase: 'verify', message: 'Scan complete.', percent: 100 });
  return {
    originalBytes: bytes.byteLength,
    totalPages,
    pagesChecked: limit,
    truncated: totalPages > limit,
    blankPages,
    imageOnlyPages,
    drawingOnlyPages,
    textPageCount,
    durationMs: Date.now() - startedAt,
  };
}
