import type { DocContext } from './assistant';
import { PDFDocument } from 'pdf-lib';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_CHARS = 180000;
const SUPPORTED = ['pdf', 'txt', 'md', 'markdown', 'csv', 'json', 'docx', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];

const STOP_WORDS = new Set('a an the and or but if then than of to in on at by for with from as is are was were be been it its this that these those i you he she we they my your our their not no so do does did can will would should could about into over under also more most very'.split(' '));

export async function extractDocument(file: File): Promise<{ doc: DocContext | null; error: string | null }> {
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  if (!SUPPORTED.includes(extension)) {
    return { doc: null, error: `Unsupported file type “.${extension}”. Use PDF, TXT, MD, CSV, JSON, DOCX or a supported image (PNG, JPG, WEBP, GIF, BMP).` };
  }
  if (file.size > MAX_BYTES) {
    return { doc: null, error: 'The file is larger than 10 MB. Use a smaller file.' };
  }
  try {
    let text = '';
    let kind = extension;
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
    } else {
      text = await file.text();
      kind = extension === 'md' || extension === 'markdown' ? 'Markdown' : extension.toUpperCase();
    }
    text = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return { doc: null, error: 'No readable text was found in the file.' };
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + '\n\n[Text truncated at 180,000 characters.]';
    const rows = extension === 'csv' ? parseCsv(text) : undefined;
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

/** Read word/document.xml from a DOCX zip without a new dependency. */
async function readDocx(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('this is not a valid DOCX archive.');
  const entries = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  for (let entry = 0; entry < entries; entry += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    if (name === 'word/document.xml') {
      const localName = view.getUint16(localOffset + 26, true);
      const localExtra = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localName + localExtra;
      const data = bytes.slice(start, start + compressedSize);
      let xml: string;
      if (method === 0) {
        xml = new TextDecoder().decode(data);
      } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        xml = await new Response(stream).text();
      } else {
        throw new Error('this DOCX uses a compression method the browser cannot open.');
      }
      return xml
        .replace(/<w:tab[^>]*\/>/g, '\t')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:br[^>]*\/>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error('the DOCX file has no document text.');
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
