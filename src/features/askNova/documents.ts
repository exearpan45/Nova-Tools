import type { DocContext } from './assistant';
import { PDFDocument } from 'pdf-lib';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_CHARS = 180000;
const SUPPORTED = ['pdf', 'txt', 'md', 'markdown', 'csv', 'json', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];

const STOP_WORDS = new Set('a an the and or but if then than of to in on at by for with from as is are was were be been it its this that these those i you he she we they my your our their not no so do does did can will would should could about into over under also more most very'.split(' '));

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
      text = await readPdf(file);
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
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + '\n\n[Text truncated at 180,000 characters.]';
    const rows = extension === 'csv' ? parseCsv(text) : preRows;
    return { doc: { name: file.name, kind, text, rows }, error: null };
  } catch (error) {
    return { doc: null, error: `The file could not be read: ${error instanceof Error ? error.message : 'unknown error'}` };
  }
}

async function readPdf(file: File): Promise<string> {
  const [pdfjsLib, workerAsset] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerAsset.default;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const totalPages = pdf.numPages;
  const pages = Math.min(totalPages, 40);
  const parts: string[] = [];
  for (let page = 1; page <= pages; page += 1) {
    const content = await pdf.getPage(page);
    const text = await content.getTextContent();
    const line = text.items.map((item) => ('str' in item ? item.str : '')).join(' ').replace(/\s+/g, ' ').trim();
    if (line) parts.push(`Page ${page}\n${line}`);
    if (parts.join('\n').length > MAX_CHARS) break;
  }
  pdf.destroy();
  if (!parts.length) throw new Error('This PDF has no selectable text. Scanned pages need OCR, which is not available in this browser build.');
  if (totalPages > pages) parts.push(`[Only the first ${pages} of ${totalPages} pages were indexed. Upload a smaller PDF or split it to search later pages.]`);
  return parts.join('\n\n');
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

export function extractTable(doc: DocContext): string | null {
  let rows = doc.rows;
  if (!rows) {
    try {
      const json = JSON.parse(doc.text);
      if (Array.isArray(json) && json.length && typeof json[0] === 'object') {
        const keys = Object.keys(json[0]).slice(0, 8);
        rows = [keys, ...json.slice(0, 12).map((row: Record<string, unknown>) => keys.map((key) => String(row[key] ?? '')))];
      }
    } catch { /* not JSON */ }
  }
  if (!rows || rows.length < 2) return null;
  const width = Math.min(8, Math.max(...rows.map((row) => row.length)));
  const head = rows[0].slice(0, width);
  const body = rows.slice(1, 13).map((row) => row.slice(0, width));
  const line = (cells: string[]) => '| ' + cells.map((cell) => cell.replace(/\|/g, '\\|').slice(0, 50)).join(' | ') + ' |';
  return [line(head), '| ' + head.map(() => '---').join(' | ') + ' |', ...body.map(line)].join('\n');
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
