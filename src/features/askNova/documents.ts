import type { DocContext } from './assistant';
import { PDFDocument } from 'pdf-lib';

const MAX_BYTES = 10 * 1024 * 1024;
/** Character budget for indexed document text (Ask NOVA keeps this much in memory). */
export const ASK_NOVA_MAX_CHARS = 180000;
/** Page budget for PDF extraction. Later pages are not indexed. */
export const ASK_NOVA_PDF_MAX_PAGES = 40;
const SUPPORTED = ['pdf', 'txt', 'md', 'markdown', 'csv', 'json', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];

const STOP_WORDS = new Set('a an the and or but if then than of to in on at by for with from as is are was were be been it its this that these those i you he she we they my your our their not no so do does did can will would should could about into over under also more most very'.split(' '));

/** Why a PDF could not be read. Each code maps to one user-facing message. */
export type PdfReadErrorCode = 'empty' | 'not-pdf' | 'encrypted' | 'damaged' | 'scanned' | 'unreadable';

/** A PDF extraction failure with a message that is safe to show to the user. */
export class PdfReadError extends Error {
  code: PdfReadErrorCode;
  constructor(code: PdfReadErrorCode, message: string) {
    super(message);
    this.name = 'PdfReadError';
    this.code = code;
  }
}

export interface PdfExtraction {
  text: string;
  /** Pages in the PDF. */
  pageCount: number;
  /** Pages whose text was actually collected. */
  pagesIndexed: number;
  truncated: boolean;
  /** Set when truncated: what was left out. */
  notice: string | null;
}

/**
 * True when `text` covers only part of the uploaded document — either because
 * the PDF has more pages than were indexed or because the character budget
 * was reached. The chat must not describe such answers as full-document ones.
 */
export function isPartialDocument(doc: { truncated?: boolean; pages?: number; indexedPages?: number } | null | undefined): boolean {
  if (!doc) return false;
  if (doc.truncated) return true;
  return typeof doc.pages === 'number' && typeof doc.indexedPages === 'number' && doc.indexedPages < doc.pages;
}

/** Plain-language scope note for partial documents ('' when everything was extracted). */
export function documentScopeNote(doc: { truncated?: boolean; pages?: number; indexedPages?: number; notice?: string | null } | null | undefined): string {
  if (!doc || !isPartialDocument(doc)) return '';
  const detail = doc.notice
    || (doc.pages && doc.indexedPages !== undefined && doc.indexedPages < doc.pages
      ? `only ${doc.indexedPages} of ${doc.pages} pages were extracted.`
      : 'only part of the document was extracted.');
  const sentence = detail.endsWith('.') ? detail : `${detail}.`;
  return `Partial extraction: ${sentence} This answer only covers the extracted text, not the whole document.`;
}

/**
 * Load pdf.js. In the browser it runs in its bundled worker; in Node (tests)
 * the legacy build is loaded from node_modules without a worker.
 */
async function loadPdfJs(): Promise<typeof import('pdfjs-dist')> {
  if (typeof window === 'undefined') {
    const legacySpecifier = 'pdfjs-dist/legacy/build/pdf.mjs';
    return import(/* @vite-ignore */ legacySpecifier) as Promise<typeof import('pdfjs-dist')>;
  }
  const [pdfjsLib, workerAsset] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerAsset.default;
  return pdfjsLib;
}

function pdfLoadError(error: unknown): PdfReadError {
  const name = error && typeof error === 'object' && 'name' in error ? String((error as { name: unknown }).name) : '';
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (name === 'PasswordException' || /password/i.test(message)) {
    return new PdfReadError('encrypted', 'This PDF is password-protected (encrypted). Remove the password or export an unlocked copy, then upload it again.');
  }
  if (name === 'InvalidPDFException' || /invalid pdf|no pages|missing pdf|xref|format error/i.test(message)) {
    return new PdfReadError('damaged', 'This PDF is damaged, incomplete or has no pages, so its text could not be extracted.');
  }
  if (/empty/i.test(message)) {
    return new PdfReadError('empty', 'The PDF file is empty (0 bytes).');
  }
  return new PdfReadError('unreadable', `The PDF could not be read: ${message.slice(0, 160) || 'unknown error'}`);
}

/**
 * Extract selectable text from a PDF.
 *
 * Limits: at most ASK_NOVA_PDF_MAX_PAGES pages and ASK_NOVA_MAX_CHARS
 * characters are indexed. When either limit cuts the document short the result
 * is marked `truncated` with a notice saying exactly what was not read, and
 * that notice is also appended to `text`.
 */
export async function extractPdf(blob: Blob): Promise<PdfExtraction> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length === 0) throw new PdfReadError('empty', 'The PDF file is empty (0 bytes).');
  const header = String.fromCharCode(...bytes.slice(0, 5));
  if (header !== '%PDF-') {
    throw new PdfReadError('not-pdf', 'This file does not start with a PDF header (%PDF-). It is damaged or is not really a PDF.');
  }

  const pdfjsLib = await loadPdfJs();
  let pdf: import('pdfjs-dist').PDFDocumentProxy | null = null;
  try {
    try {
      pdf = await pdfjsLib.getDocument({
        data: bytes,
        isEvalSupported: false,
        useWorkerFetch: false,
        disableFontFace: true,
        verbosity: 0,
      }).promise;
    } catch (error) {
      throw pdfLoadError(error);
    }

    const pageCount = pdf.numPages;
    if (!pageCount || pageCount < 1) {
      throw new PdfReadError('damaged', 'This PDF has no pages, so there is no text to read.');
    }
    const maxPages = Math.min(pageCount, ASK_NOVA_PDF_MAX_PAGES);
    const parts: string[] = [];
    let used = 0;
    let pagesProcessed = 0;
    let pagesIndexed = 0;
    let charLimited = false;

    for (let page = 1; page <= maxPages; page += 1) {
      const content = await pdf.getPage(page);
      const text = await content.getTextContent();
      const line = text.items.map((item: unknown) => (item && typeof item === 'object' && 'str' in item ? String((item as { str: unknown }).str) : '')).join(' ').replace(/\s+/g, ' ').trim();
      pagesProcessed = page;
      if (!line) continue;
      const block = `Page ${page}\n${line}`;
      const separator = parts.length ? 2 : 0;
      const remaining = ASK_NOVA_MAX_CHARS - used - separator;
      if (remaining <= 0) { charLimited = true; break; }
      if (block.length > remaining) {
        parts.push(block.slice(0, remaining));
        used += separator + remaining;
        pagesIndexed += 1;
        charLimited = true;
        break;
      }
      parts.push(block);
      used += separator + block.length;
      pagesIndexed += 1;
    }

    if (!parts.length) {
      throw new PdfReadError('scanned', `No selectable text was found in this ${pageCount}-page PDF. It may be a scanned or image-only document. OCR is not available in this browser build, so there is nothing to search or summarize here.`);
    }

    const pagesOmitted = pagesProcessed < pageCount;
    const truncated = pagesOmitted || charLimited;
    let notice: string | null = null;
    if (truncated) {
      const limitText = ASK_NOVA_MAX_CHARS.toLocaleString('en-US');
      if (charLimited && pagesOmitted) {
        notice = `only the first ${pagesProcessed} of ${pageCount} pages were extracted and the text stopped at the ${limitText}-character limit; the remaining pages and text were not indexed.`;
      } else if (charLimited) {
        notice = `the text stopped at the ${limitText}-character limit during page ${pagesProcessed} of ${pageCount}; the rest of the document was not indexed.`;
      } else {
        notice = `only the first ${pagesProcessed} of ${pageCount} pages were extracted; pages ${pagesProcessed + 1}–${pageCount} were not indexed.`;
      }
    }
    const body = parts.join('\n\n');
    const text = notice ? `${body}\n\n[Partial extraction: ${notice}]` : body;
    return { text, pageCount, pagesIndexed: Math.min(pagesIndexed, pagesProcessed), truncated, notice };
  } finally {
    try { await pdf?.destroy(); } catch { /* already closed */ }
  }
}

export async function extractDocument(file: File): Promise<{ doc: DocContext | null; error: string | null }> {
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  if (!SUPPORTED.includes(extension)) {
    return { doc: null, error: `Unsupported file type “.${extension}”. Use PDF, TXT, MD, CSV, JSON, DOCX, XLSX or a supported image (PNG, JPG, WEBP, GIF, BMP).` };
  }
  if (file.size > MAX_BYTES) {
    return { doc: null, error: 'The file is larger than 10 MB. Use a smaller file.' };
  }
  try {
    let text = '';
    let kind = extension;
    let preRows: string[][] | undefined;
    let pdf: PdfExtraction | null = null;
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(extension)) {
      const imageUrl = URL.createObjectURL(file);
      try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('The image could not be decoded.')); image.src = imageUrl; });
        const recognized = await readImageText(image).catch(() => '');
        text = 'Image: ' + file.name + '\nDimensions: ' + image.naturalWidth + ' × ' + image.naturalHeight + ' pixels\nFile size: ' + (file.size / 1024).toFixed(1) + ' KB' + (recognized ? '\n\nRecognized text (browser OCR):\n' + recognized : '\n\nNo text could be recognized by this browser. Visual descriptions and object recognition require a connected vision model.');
        kind = 'Image';
      } finally { URL.revokeObjectURL(imageUrl); }
    } else if (extension === 'pdf') {
      pdf = await extractPdf(file);
      text = pdf.text;
      kind = 'PDF';
    } else if (extension === 'docx') {
      text = await readDocx(file);
      kind = 'DOCX';
    } else if (extension === 'xlsx') {
      const sheet = await readXlsx(file);
      preRows = sheet.rows;
      text = sheet.rows.map((row) => row.map((cell) => cell.replace(/\t|\n/g, ' ')).join('\t')).join('\n');
      kind = 'XLSX';
    } else {
      text = await file.text();
      kind = extension === 'md' || extension === 'markdown' ? 'Markdown' : extension.toUpperCase();
    }
    text = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return { doc: null, error: 'No readable text was found in the file.' };
    let truncated = false;
    let notice: string | null = null;
    if (pdf) {
      truncated = pdf.truncated;
      notice = pdf.notice;
    } else if (text.length > ASK_NOVA_MAX_CHARS) {
      const limitText = ASK_NOVA_MAX_CHARS.toLocaleString('en-US');
      text = text.slice(0, ASK_NOVA_MAX_CHARS);
      truncated = true;
      notice = `only the first ${limitText} characters were extracted; the rest of the file was not indexed.`;
      text += `\n\n[Partial extraction: ${notice}]`;
    }
    const rows = extension === 'csv' ? parseCsv(text) : preRows;
    return {
      doc: {
        name: file.name,
        kind,
        text,
        rows,
        ...(pdf ? { pages: pdf.pageCount, indexedPages: pdf.pagesIndexed } : {}),
        truncated,
        notice,
      },
      error: null,
    };
  } catch (error) {
    if (error instanceof PdfReadError) return { doc: null, error: error.message };
    return { doc: null, error: `The file could not be read: ${error instanceof Error ? error.message : 'unknown error'}` };
  }
}

const decodeXmlEntities = (value: string): string => value
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));

/** Open one entry from a ZIP archive (stored or deflate-raw). No new dependency. */
export async function extractZipEntry(bytes: Uint8Array, wanted: string | RegExp): Promise<{ name: string; text: string } | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('this is not a valid ZIP archive.');
  const entryCount = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  if (offset === 0xffffffff || entryCount === 0xffff) throw new Error('this ZIP file is too large or uses ZIP64.');
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    const matches = typeof wanted === 'string' ? name === wanted : wanted.test(name);
    if (matches) {
      if (compressedSize > 50 * 1024 * 1024 || uncompressedSize > 80 * 1024 * 1024) throw new Error('the file inside the archive is too large to read here.');
      if (localOffset + 30 > bytes.length) throw new Error('the ZIP file is damaged.');
      const localName = view.getUint16(localOffset + 26, true);
      const localExtra = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localName + localExtra;
      const data = bytes.slice(start, start + compressedSize);
      if (method === 0) return { name, text: new TextDecoder().decode(data) };
      if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return { name, text: await new Response(stream).text() };
      }
      throw new Error('this file uses a compression method the browser cannot open.');
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

export function parseDocxXml(xml: string): string {
  return decodeXmlEntities(xml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<[^>]+>/g, ''));
}

/** Read word/document.xml from a DOCX zip without a new dependency. */
async function readDocx(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entry = await extractZipEntry(bytes, 'word/document.xml');
  if (!entry) throw new Error('this DOCX archive has no document text.');
  const text = parseDocxXml(entry.text);
  if (!text.trim()) throw new Error('the DOCX file has no document text.');
  return text;
}

export function parseXlsxSharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si[\s>]([\s\S]*?)<\/si>/g)].map((match) => {
    const parts = [...match[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXmlEntities(part[1]));
    return parts.join('');
  });
}

const columnNumber = (letters: string): number => letters.toUpperCase().split('').reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;

export function parseXlsxWorksheet(xml: string, sharedStrings: string[] = []): string[][] {
  const rows: string[][] = [];
  const MAX_ROWS = 5000;
  const MAX_COLUMNS = 100;
  for (const rowMatch of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    if (rows.length >= MAX_ROWS) break;
    if (!rowMatch[1]) { rows.push([]); continue; }
    const row: string[] = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] || '';
      const ref = /\br="([A-Z]+)\d+"/.exec(attrs)?.[1];
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1] || 'n';
      const index = ref ? columnNumber(ref) : row.length;
      if (index < 0 || index >= MAX_COLUMNS) continue;
      let value = '';
      if (type === 's') {
        const pointer = /<v>\s*(\d+)\s*<\/v>/.exec(body)?.[1];
        value = pointer === undefined ? '' : sharedStrings[Number(pointer)] ?? '';
      } else if (type === 'inlineStr') {
        value = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXmlEntities(part[1])).join('');
      } else if (type === 'b') {
        value = /<v>\s*1\s*<\/v>/.test(body) ? 'TRUE' : 'FALSE';
      } else {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '';
        value = type === 'str' ? decodeXmlEntities(raw) : raw;
      }
      while (row.length < index) row.push('');
      row[index] = value;
    }
    while (row.length && row[row.length - 1] === '') row.pop();
    rows.push(row);
  }
  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

/** Read the first worksheet from an XLSX file inside the browser. */
async function readXlsx(file: File): Promise<{ rows: string[][] }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sheetEntry = await extractZipEntry(bytes, /^xl\/worksheets\/sheet\d+\.xml$/);
  if (!sheetEntry) throw new Error('this XLSX archive has no worksheet.');
  const sharedEntry = await extractZipEntry(bytes, 'xl/sharedStrings.xml');
  const shared = sharedEntry ? parseXlsxSharedStrings(sharedEntry.text) : [];
  const rows = parseXlsxWorksheet(sheetEntry.text, shared);
  if (!rows.length) throw new Error('the first worksheet is empty or uses an unsupported format.');
  return { rows };
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (char !== '\r') field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((line) => line.some((cell) => cell.trim()));
}

const sentences = (text: string): string[] =>
  (text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+|[^.!?]{40,}$/g) || [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 20);

export function summarizeDocument(text: string, maxSentences = 5, bullets = false): string {
  const list = sentences(text);
  if (!list.length) {
    const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return 'The document has too little text to summarize.';
    const header = parseCsv(lines[0])[0] || [];
    if (header.length > 1) {
      const sample = lines[1] ? ` First row: ${lines[1].replace(/,/g, ', ')}.` : '';
      return `The file has ${Math.max(0, lines.length - 1)} data row(s) and ${header.length} column(s): ${header.join(', ')}.${sample}`;
    }
    return lines.slice(0, 5).join(' ').slice(0, 400);
  }
  const frequency = new Map<string, number>();
  for (const word of text.toLowerCase().match(/[a-z]{3,}/g) || []) {
    if (STOP_WORDS.has(word)) continue;
    frequency.set(word, (frequency.get(word) || 0) + 1);
  }
  const scored = list.map((sentence, index) => {
    const words = sentence.toLowerCase().match(/[a-z]{3,}/g) || [];
    const score = words.reduce((total, word) => total + (frequency.get(word) || 0), 0) / Math.max(4, words.length);
    return { sentence, index, score };
  });
  const chosen = scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.index - b.index);
  if (bullets) return chosen.map((item) => `• ${item.sentence.slice(0, 260)}`).join('\n');
  return chosen.map((item) => item.sentence.slice(0, 320)).join(' ');
}

export function answerFromDocument(text: string, question: string): string {
  const queryWords = (question.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((word) => !STOP_WORDS.has(word));
  if (!queryWords.length) return 'Ask a question with more detail about the document.';
  const pageBlocks = text.split(/(?=^Page \d+\s*$)/m);
  const candidates = pageBlocks.flatMap((block) => {
    const page = /^Page (\d+)\s*$/m.exec(block)?.[1];
    const content = block.replace(/^Page \d+\s*$/m, '').trim();
    return sentences(content).map((sentence) => ({ sentence, page }));
  });
  const matches = candidates.map((item, index) => {
    const lower = item.sentence.toLowerCase();
    const score = queryWords.reduce((total, word) => total + (lower.includes(word) ? word.length : 0), 0);
    return { ...item, index, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.index - b.index);
  if (!matches.length) return 'I did not find that information in the document. I only answer from the supplied text.';
  return 'From **the document**:\n\n' + matches.map((item) => (item.page ? '**Page ' + item.page + ':** ' : '') + '“' + item.sentence.slice(0, 320) + '”').join('\n\n') + '\n\nThis is a local text match, not a generated interpretation.';
}

/** Find table rows in uploaded data: rows from CSV/XLSX, JSON objects, or tab/pipe text tables. */
export function tableRowsFromDocument(doc: { text: string; rows?: string[][] }): string[][] | null {
  if (doc.rows && doc.rows.length >= 2) return doc.rows;
  let json: unknown = null;
  try { json = JSON.parse(doc.text); } catch { /* not JSON */ }
  if (Array.isArray(json) && json.length && json[0] && typeof json[0] === 'object' && !Array.isArray(json[0])) {
    const records = json as Record<string, unknown>[];
    const keys = [...new Set(records.flatMap((record) => Object.keys(record || {})))].slice(0, 20);
    if (keys.length) {
      return [keys, ...records.slice(0, 5000).map((record) => keys.map((key) => {
        const value = record?.[key];
        if (value === null || value === undefined) return '';
        return typeof value === 'object' ? JSON.stringify(value) : String(value);
      }))];
    }
  }
  const lines = doc.text.split('\n').map((line) => line.trim()).filter(Boolean);
  const tabRows = lines.filter((line) => line.includes('\t')).map((line) => line.split('\t').map((cell) => cell.trim()));
  if (tabRows.length >= 2 && tabRows[0].length >= 2 && tabRows.every((row) => row.length === tabRows[0].length)) return tabRows.slice(0, 5001);
  const pipeRows = lines
    .filter((line) => /^\|.*\|$/.test(line))
    .map((line) => line.slice(1, -1).split('|').map((cell) => cell.trim()))
    .filter((row) => !row.every((cell) => /^:?-{3,}:?$/.test(cell)));
  if (pipeRows.length >= 2 && pipeRows[0].length >= 2 && pipeRows.every((row) => row.length === pipeRows[0].length)) return pipeRows.slice(0, 5001);
  return null;
}

export function extractTable(doc: DocContext): string | null {
  const rows = tableRowsFromDocument(doc);
  if (!rows || rows.length < 2) return null;
  const width = Math.min(8, Math.max(...rows.map((row) => row.length)));
  const head = rows[0].slice(0, width);
  const body = rows.slice(1, 13).map((row) => row.slice(0, width));
  const line = (cells: string[]) => '| ' + cells.map((cell) => cell.replace(/\|/g, '\\|').slice(0, 50)).join(' | ') + ' |';
  return [line(head), '| ' + head.map(() => '---').join(' | ') + ' |', ...body.map(line)].join('\n');
}

/* ------------------------------ table analysis ----------------------------- */

const roundStat = (value: number): number => Math.round((value + Math.sign(value) * Number.EPSILON) * 1e6) / 1e6;
const statText = (value: number): string => {
  const rounded = roundStat(value);
  return String(Object.is(rounded, -0) ? 0 : rounded);
};

const numericCell = (value: string): number | null => {
  const cleaned = value.trim().replace(/[,\s₹$€£]/g, '').replace(/%$/, '');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

function headersOf(rows: string[][]): string[] {
  const width = Math.max(...rows.map((row) => row.length));
  const header = rows[0] || [];
  return Array.from({ length: width }, (_, index) => header[index]?.trim() || `Column ${index + 1}`);
}

export interface ColumnSummary {
  index: number;
  name: string;
  type: 'number' | 'text' | 'mixed' | 'empty';
  filled: number;
  empty: number;
  numericCount: number;
  distinct: number;
  min: number | null;
  max: number | null;
  sum: number | null;
  mean: number | null;
  median: number | null;
  samples: string[];
}

export interface TableAnalysis { rowCount: number; columnCount: number; headers: string[]; columns: ColumnSummary[]; }

export function analyzeTable(rows: string[][]): TableAnalysis {
  if (!rows.length) throw new Error('The table has no rows to analyze.');
  if (rows.length < 2) throw new Error('The table needs a header row and at least one data row to analyze.');
  const headers = headersOf(rows);
  const dataRows = rows.slice(1);
  const columns: ColumnSummary[] = headers.map((name, index) => {
    const rawValues = dataRows.map((row) => (row[index] ?? '').trim());
    const nonEmpty = rawValues.filter((value) => value !== '');
    const numericValues = nonEmpty.map(numericCell).filter((value): value is number => value !== null);
    const sorted = [...numericValues].sort((a, b) => a - b);
    const hasNumbers = numericValues.length > 0;
    const type: ColumnSummary['type'] = !nonEmpty.length ? 'empty' : numericValues.length === nonEmpty.length ? 'number' : hasNumbers ? 'mixed' : 'text';
    const sum = hasNumbers ? roundStat(numericValues.reduce((total, value) => total + value, 0)) : null;
    const mean = hasNumbers ? roundStat(sum! / numericValues.length) : null;
    const median = hasNumbers
      ? roundStat(sorted.length % 2 ? sorted[Math.floor(sorted.length / 2)] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2)
      : null;
    return {
      index,
      name,
      type,
      filled: nonEmpty.length,
      empty: rawValues.length - nonEmpty.length,
      numericCount: numericValues.length,
      distinct: new Set(nonEmpty).size,
      min: hasNumbers ? sorted[0] : null,
      max: hasNumbers ? sorted[sorted.length - 1] : null,
      sum,
      mean,
      median,
      samples: [...new Set(nonEmpty)].slice(0, 3).map((value) => value.slice(0, 40)),
    };
  });
  return { rowCount: dataRows.length, columnCount: headers.length, headers, columns };
}

export function formatTableAnalysis(rows: string[][]): string {
  const analysis = analyzeTable(rows);
  const shown = analysis.columns.slice(0, 12);
  const cellText = (value: number | null) => (value === null ? '—' : statText(value));
  const line = (cells: string[]) => '| ' + cells.map((cell) => cell.replace(/\|/g, '\\|')).join(' | ') + ' |';
  const table = [
    line(['Column', 'Type', 'Filled', 'Empty', 'Distinct', 'Min', 'Max', 'Mean']),
    '| ' + ['---', '---', '---', '---', '---', '---', '---', '---'].join(' | ') + ' |',
    ...shown.map((column) => line([
      column.name, column.type, String(column.filled), String(column.empty), String(column.distinct),
      cellText(column.min), cellText(column.max), cellText(column.mean),
    ])),
  ].join('\n');
  const more = analysis.columns.length > shown.length ? `\n\nShowing the first ${shown.length} of ${analysis.columns.length} columns.` : '';
  return `**Dataset overview:** ${analysis.rowCount} data row(s) × ${analysis.columnCount} column(s).\n\n${table}${more}\n\nTypes and statistics use the extracted values only.`;
}

export function findColumnIndex(rows: string[][], query: string): number {
  const headers = headersOf(rows);
  const cleaned = query.trim().replace(/^["“”']+|["“”']+$/g, '').trim();
  if (!cleaned) throw new Error('Tell me the column name, for example: average of column Score.');
  if (/^\d+$/.test(cleaned)) {
    const index = Number(cleaned) - 1;
    if (index >= 0 && index < headers.length) return index;
    throw new Error(`Column number ${cleaned} is outside this table. It has ${headers.length} column(s): ${headers.join(', ')}.`);
  }
  const lower = cleaned.toLowerCase();
  const exact = headers.map((header, index) => ({ header, index })).filter(({ header }) => header.toLowerCase() === lower);
  if (exact.length === 1) return exact[0].index;
  const matches = headers.map((header, index) => ({ header, index })).filter(({ header }) => header.toLowerCase().includes(lower));
  if (matches.length === 1) return matches[0].index;
  if (matches.length > 1) throw new Error(`Column “${cleaned}” is ambiguous. It matches: ${matches.map((match) => match.header).join(', ')}. Use the full column name.`);
  throw new Error(`Column “${cleaned}” was not found. Available columns: ${headers.join(', ')}.`);
}

export type ColumnStat = 'sum' | 'mean' | 'median' | 'min' | 'max' | 'count' | 'distinct';

const STAT_LABELS: Record<ColumnStat, string> = {
  sum: 'Sum', mean: 'Mean', median: 'Median', min: 'Minimum', max: 'Maximum', count: 'Count', distinct: 'Distinct values',
};

export function columnStat(rows: string[][], columnQuery: string, stat: ColumnStat): string {
  const index = findColumnIndex(rows, columnQuery);
  const analysis = analyzeTable(rows);
  const column = analysis.columns[index];
  const label = STAT_LABELS[stat];
  if (stat === 'count') {
    return `**${label} of “${column.name}”:** ${column.filled} filled value(s) out of ${analysis.rowCount} data row(s) (${column.empty} empty).`;
  }
  if (stat === 'distinct') {
    return `**${label} in “${column.name}”:** ${column.distinct} distinct filled value(s) out of ${column.filled}.`;
  }
  if (column.type === 'empty') throw new Error(`Column “${column.name}” has no values to calculate.`);
  if (column.min === null || column.max === null || column.sum === null || column.mean === null || column.median === null) {
    throw new Error(`Column “${column.name}” has no numeric values. It is a ${column.type} column.`);
  }
  const value = stat === 'sum' ? column.sum : stat === 'mean' ? column.mean : stat === 'median' ? column.median : stat === 'min' ? column.min : column.max;
  const skipped = analysis.rowCount - column.numericCount;
  const note = skipped > 0 ? ` Based on ${column.numericCount} numeric value(s); ${skipped} cell(s) were empty or non-numeric and skipped.` : ` Based on ${column.numericCount} numeric value(s).`;
  return `**${label} of “${column.name}”:** ${statText(value)}.${note}`;
}

/** Build a CSV file from table rows with correct quoting. */
export function buildCsv(rows: string[][]): string {
  return rows.map((row) => row.map((cell) => {
    const text = String(cell ?? '');
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\n') + '\n';
}


export function findInDocument(text: string, term: string): string {
  const query = term.trim();
  if (!query) return 'Tell me the name or phrase you want me to find.';
  const lines = text.split(/\n/);
  const found: string[] = [];
  let page = '';
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    const pageMatch = /^Page (\d+)$/i.exec(line);
    if (pageMatch) { page = pageMatch[1]; continue; }
    const position = line.toLowerCase().indexOf(query.toLowerCase());
    if (position >= 0) {
      const start = Math.max(0, position - 90);
      const end = Math.min(line.length, position + query.length + 110);
      found.push((page ? 'Page ' + page + ': ' : '') + (start ? '…' : '') + line.slice(start, end) + (end < line.length ? '…' : ''));
      if (found.length >= 30) break;
    }
  }
  return found.length ? '**' + found.length + ' match(es)**\n\n' + found.join('\n\n') : 'I could not find “' + query + '” in the extracted text.';
}

export function extractDocumentDetails(text: string): string {
  const collect = (pattern: RegExp, limit = 30) => [...new Set(text.match(pattern) || [])].slice(0, limit);
  const emails = collect(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi);
  const urls = collect(/https?:\/\/[^\s<>()]+/gi);
  const phones = collect(/(?:\+?\d[\d .()/-]{7,}\d)/g);
  const dates = collect(/\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4})\b/gi);
  const names = collect(/\b[A-Z][a-z]{1,}(?:[-'][A-Z]?[a-z]+)?(?:\s+[A-Z][a-z]{1,}(?:[-'][A-Z]?[a-z]+)?){1,2}\b/g, 40)
    .filter((name) => !/^(Page|Chapter|Figure|Table|The|This|These|Those|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/.test(name));
  const sections = [
    ['Possible names (capitalization-based; verify manually)', names],
    ['Email addresses', emails], ['Phone-like numbers', phones], ['Dates', dates], ['Links', urls],
  ].filter(([, values]) => (values as string[]).length);
  return sections.length
    ? sections.map(([label, values]) => '**' + label + '**\n' + (values as string[]).map((value) => '• ' + value).join('\n')).join('\n\n')
    : 'No names, contact details, dates or links were confidently detected in the extracted text.';
}

export function extractPageText(text: string, page: number): string | null {
  const blocks = text.split(/(?=^Page \d+\s*$)/m);
  const block = blocks.find((part) => new RegExp(`^Page ${page}\\s*$`, 'm').test(part));
  return block ? block.replace(/^Page \d+\s*$/m, '').trim() : null;
}

export function summarizePageRange(text: string, from: number, to: number, bullets = false): string {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1) throw new Error('Page numbers must be whole numbers of 1 or more.');
  if (from > to) throw new Error('Page ranges must go from low to high, for example: pages 2-4.');
  if (to - from > 39) throw new Error('That range is too wide. Ask for 40 pages or fewer at a time.');
  const pages: { page: number; text: string }[] = [];
  const missing: number[] = [];
  for (let page = from; page <= to; page += 1) {
    const content = extractPageText(text, page);
    if (content) pages.push({ page, text: content });
    else missing.push(page);
  }
  if (!pages.length) {
    const found = [...text.matchAll(/^Page (\d+)\s*$/gm)].map((match) => Number(match[1]));
    throw new Error(found.length
      ? `Pages ${from}-${to} were not found in the extracted text. This file has pages ${found[0]}-${found[found.length - 1]}.`
      : 'This file has no page marks. Page summaries work for PDF text extracted by Ask NOVA.');
  }
  const joined = pages.map((item) => `Page ${item.page}\n${item.text}`).join('\n\n');
  const body = bullets ? summarizeDocument(joined, 7, true) : summarizeDocument(joined, 5);
  const note = missing.length ? `\n\nPages not found in the indexed text: ${missing.join(', ')}.` : '';
  return `**Pages ${from}–${to}** (${pages.length} page(s) indexed)\n\n${body}${note}`;
}

export function countInDocument(text: string, term: string): string {
  const query = term.trim();
  if (!query) return 'Tell me the word or phrase to count.';
  if (query.length > 120) return 'Use a shorter word or phrase (120 characters or fewer).';
  let total = 0;
  const pages = new Set<string>();
  let page = '';
  const selected = query.toLowerCase();
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const pageMatch = /^Page (\d+)$/i.exec(line);
    if (pageMatch) { page = pageMatch[1]; continue; }
    const lower = line.toLowerCase();
    let position = 0;
    for (;;) {
      const found = lower.indexOf(selected, position);
      if (found < 0) break;
      total += 1;
      if (page) pages.add(page);
      position = found + Math.max(1, selected.length);
    }
  }
  if (!total) return `I could not find “${query}” in the extracted text.`;
  return `**${total}** occurrence(s) of “${query}” found${pages.size ? ` on page(s) ${[...pages].join(', ')}` : ''}. Counts are case-insensitive and use the extracted text.`;
}

export { SUPPORTED };


async function readImageText(image: HTMLImageElement): Promise<string> {
  const Detector = (window as Window & { TextDetector?: new () => { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>> } }).TextDetector;
  if (!Detector) return '';
  const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) return '';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const result = await new Detector().detect(canvas);
  return result.map((item) => item.rawValue || '').filter(Boolean).join('\n').slice(0, 12000);
}

export async function extractPdfPages(file: File, pageSpec: string): Promise<{ blob: Blob; pages: number[]; totalPages: number }> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) throw new Error('Upload a PDF before asking to extract pages.');
  const source = await PDFDocument.load(await file.arrayBuffer());
  const totalPages = source.getPageCount();
  const pages = parsePdfPageSelection(pageSpec, totalPages);
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, pages.map((page) => page - 1));
  copied.forEach((page) => output.addPage(page));
  const bytes = await output.save();
  const blobBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(blobBuffer).set(bytes);
  return { blob: new Blob([blobBuffer], { type: 'application/pdf' }), pages, totalPages };
}

export function matchPdfPageSpec(question: string): string | null {
  const match = question.match(/\bpages?\s+([0-9][0-9,\s-]*(?:(?:to|through)\s*\d+)?(?:\s*(?:and|,)\s*\d+)*)/i);
  return match?.[1]?.trim() || null;
}

export function parsePdfPageSelection(spec: string, totalPages: number): number[] {
  const matches = [...spec.matchAll(/(\d+)\s*(?:-|to|through)\s*(\d+)|(\d+)/gi)];
  const selected = new Set<number>();
  for (const match of matches) {
    if (match[1] && match[2]) {
      const start = Number(match[1]); const end = Number(match[2]);
      if (start > end) throw new Error('Page ranges must be ascending, for example 2-4.');
      if (start < 1 || end > totalPages) throw new Error(`Page range ${start}-${end} is outside this PDF. It has ${totalPages} page(s).`);
      for (let page = start; page <= end; page += 1) selected.add(page);
    } else {
      const page = Number(match[3]);
      if (page < 1 || page > totalPages) throw new Error(`Page ${page} is outside this PDF. It has ${totalPages} page(s).`);
      selected.add(page);
    }
  }
  if (!selected.size) throw new Error('No valid page numbers found. This PDF has ' + totalPages + ' page(s).');
  return [...selected].sort((a, b) => a - b);
}
