/**
 * Node tests for the document-level PDF operations behind the Metadata Editor,
 * Page Comparison and Blank Page Detector: editPdfMetadata, comparePdfDocuments
 * and detectBlankPages.
 *
 * Outputs are always re-opened from their real bytes: the metadata editor's
 * saved file is loaded again to prove every field and the page count, and the
 * comparison / blank-page results are checked against documents whose
 * differences are known exactly.
 *
 * Run: npx tsx scripts/test-pdf-document.ts
 */
import { createHash } from 'node:crypto';
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import sharp from 'sharp';
import {
  MAX_BLANK_SCAN_PAGES,
  classifyScannedPage,
  comparePdfDocuments,
  detectBlankPages,
  editPdfMetadata,
  normaliseMetadataFields,
} from '../src/utils/pdf/document';
import { inspectPdf } from '../src/utils/pdf/inspect';
import { PdfError } from '../src/utils/pdf/errors';
import type { PdfMetadataFields, PdfProgress } from '../src/utils/pdf/types';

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

function text(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

async function expectReject(promise: Promise<unknown>): Promise<{ name?: string; code?: string; message?: string } | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as { name?: string; code?: string; message?: string };
  }
}

function sha(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function hex(bytes: Uint8Array): string {
  return sha(bytes).slice(0, 12);
}

const BASE: PdfMetadataFields = { title: '', author: '', subject: '', keywords: '', creator: '', producer: '' };

/** Build a small PNG with sharp (used as an embedded image on one test page). */
async function tinyPng(): Promise<Uint8Array> {
  return new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: '#3366ff' } }).png().toBuffer());
}

/**
 * Three pages: page 1 A4 with text, page 2 A4 with text, page 3 Letter
 * landscape with text. All metadata fields filled.
 */
async function textPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle('Résumé – 2026');
  doc.setAuthor('Ada Lovelace');
  doc.setSubject('Quarterly report');
  doc.setKeywords(['nova, pdf, test']);
  doc.setCreator('NOVA test suite');
  doc.setProducer('Original Producer');
  doc.setCreationDate(new Date('2024-03-05T10:20:30Z'));
  doc.setModificationDate(new Date('2024-03-06T11:22:33Z'));
  for (const [size, label] of [[[595.28, 841.89], 'Page one text'], [[595.28, 841.89], 'Page two text'], [[792, 612], 'Page three text']] as [[number, number], string][]) {
    const page = doc.addPage(size);
    page.drawText(label, { x: 48, y: size[1] - 80, size: 16, font });
  }
  return doc.save();
}

/** Minimal PDF 1.4 built from raw objects, with a correct xref table. */
function rawPdf(version = '1.4'): Uint8Array {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
  ];
  let body = `%PDF-${version}\n`;
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return text(body);
}

/** Hand-built PDF whose trailer points at a Standard-security /Encrypt dictionary. */
function encryptedPdf(): Uint8Array {
  let body = '%PDF-1.7\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef) /U (0123456789abcdef) /P -44 >>',
  ];
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 4 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return text(body);
}

async function main(): Promise<void> {
  const source = await textPdf();
  const sourceHash = sha(source);

  /* ============================ 1. Metadata editor ============================ */

  {
    const r = await editPdfMetadata({
      bytes: buf(source),
      fields: { title: 'Annual Report 2027', author: 'Grace Hopper', subject: 'Compiler research', keywords: 'navy, compiler; COBOL, navy', creator: 'NOVA Editor', producer: 'NOVA Producer' },
      updateModifiedDate: true,
    });
    const saved = new Uint8Array(r.bytes);
    const reopened = await PDFDocument.load(saved, { updateMetadata: false });
    const title = reopened.getTitle();
    const author = reopened.getAuthor();
    const subject = reopened.getSubject();
    const keywords = reopened.getKeywords();
    const creator = reopened.getCreator();
    const producer = reopened.getProducer();
    const created = reopened.getCreationDate()?.toISOString();
    const modified = reopened.getModificationDate()?.toISOString();
    const pages = reopened.getPages().map((p) => { const s = p.getSize(); return [Math.round(s.width), Math.round(s.height)]; });
    const modifiedMs = modified ? new Date(modified).getTime() : 0;
    check('metadata: re-opened output has every edited field (keywords de-duplicated and comma-separated)',
      title === 'Annual Report 2027' && author === 'Grace Hopper' && subject === 'Compiler research' && keywords === 'navy, compiler, COBOL' && creator === 'NOVA Editor' && producer === 'NOVA Producer',
      `title=${title} author=${author} subject=${subject} keywords=${keywords} creator=${creator} producer=${producer}`);
    check('metadata: page count, page sizes and CreationDate are preserved; ModDate is set to now',
      reopened.getPageCount() === 3 && JSON.stringify(pages) === JSON.stringify([[595, 842], [595, 842], [792, 612]])
        && created === '2024-03-05T10:20:30.000Z' && Math.abs(Date.now() - modifiedMs) < 60_000,
      `pages=${reopened.getPageCount()} created=${created} modified=${modified}`);
    check('metadata: changedFields lists exactly the edited fields plus the Modified date; hasXmp is false',
      JSON.stringify(r.changedFields) === JSON.stringify(['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'Modified date']) && r.hasXmp === false,
      JSON.stringify(r.changedFields));
    check('metadata: real byte counts, verified pages and stored values come from the saved file',
      r.originalBytes === source.byteLength && r.outputBytes === saved.byteLength && r.verifiedPages === 3
        && r.stored.title === 'Annual Report 2027' && r.stored.keywords === 'navy, compiler, COBOL' && r.stored.modifiedIso === modified,
      `in=${r.originalBytes} out=${r.outputBytes} verified=${r.verifiedPages}`);
    check('metadata: the original file was not modified', (sha(source)) === sourceHash && (sha(new Uint8Array(buf(source)))) === sourceHash, hex(source));
  }

  {
    // Only one field changes; keywords and producer stay as stored; ModDate stays as stored when not requested.
    const r = await editPdfMetadata({ bytes: buf(source), fields: { ...BASE, title: 'New title', author: 'Ada Lovelace', subject: 'Quarterly report', keywords: 'nova, pdf, test', creator: 'NOVA test suite', producer: 'Original Producer' }, updateModifiedDate: false });
    const reopened = await PDFDocument.load(new Uint8Array(r.bytes), { updateMetadata: false });
    check('metadata: editing only the title keeps other fields and the stored ModDate when "update date" is off',
      JSON.stringify(r.changedFields) === JSON.stringify(['Title']) && reopened.getTitle() === 'New title'
        && reopened.getModificationDate()?.toISOString() === '2024-03-06T11:22:33.000Z' && reopened.getProducer() === 'Original Producer',
      `changed=${JSON.stringify(r.changedFields)} modified=${reopened.getModificationDate()?.toISOString()}`);
  }

  {
    // Clearing a field stores an empty value.
    const r = await editPdfMetadata({ bytes: buf(source), fields: { ...BASE, title: '', author: 'Ada Lovelace', subject: 'Quarterly report', keywords: 'nova, pdf, test', creator: 'NOVA test suite', producer: 'Original Producer' }, updateModifiedDate: false });
    const reopened = await PDFDocument.load(new Uint8Array(r.bytes), { updateMetadata: false });
    check('metadata: clearing the title stores an empty title and reports it as changed',
      r.changedFields.includes('Title') && (reopened.getTitle() || '') === '' && reopened.getAuthor() === 'Ada Lovelace',
      `title=${JSON.stringify(reopened.getTitle())} changed=${JSON.stringify(r.changedFields)}`);
  }

  {
    // Unicode round trip, including characters outside WinAnsi (stored as UTF-16 hex strings).
    const title = 'Résumé – 日本語 ✓';
    const r = await editPdfMetadata({ bytes: buf(source), fields: { ...BASE, title, author: 'Ada Lovelace', subject: 'Quarterly report', keywords: 'nova, pdf, test', creator: 'NOVA test suite', producer: 'Original Producer' }, updateModifiedDate: false });
    const reopened = await PDFDocument.load(new Uint8Array(r.bytes), { updateMetadata: false });
    const info = await inspectPdf({ bytes: buf(new Uint8Array(r.bytes)) });
    check('metadata: Unicode title round-trips in the saved file and reads back through inspectPdf',
      reopened.getTitle() === title && info.title === title && r.stored.title === title, `title=${reopened.getTitle()}`);
  }

  {
    const doc = await PDFDocument.create();
    doc.addPage([200, 100]);
    const xmp = doc.context.stream('<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"/><?xpacket end="w"?>', { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmp));
    doc.setTitle('XMP carried');
    const bytes = await doc.save();
    const r = await editPdfMetadata({ bytes: buf(bytes), fields: { ...BASE, title: 'Info title' }, updateModifiedDate: false });
    const reopened = await PDFDocument.load(new Uint8Array(r.bytes), { updateMetadata: false });
    const stream = reopened.catalog.lookup(PDFName.of('Metadata'));
    check('metadata: a PDF with an XMP stream is flagged hasXmp; the XMP stream is left untouched while Info is updated',
      r.hasXmp === true && reopened.getTitle() === 'Info title' && Boolean(stream) && !r.changedFields.includes('XMP'),
      `hasXmp=${r.hasXmp} changed=${JSON.stringify(r.changedFields)}`);
  }

  {
    const error = await expectReject(editPdfMetadata({ bytes: buf(source), fields: { ...BASE, title: 'x'.repeat(301) }, updateModifiedDate: true }));
    check('metadata: a 301-character title is refused with a clear field limit message',
      error instanceof PdfError && error.code === 'unsupported' && /title is 301 characters/.test(error.message) && /300 characters or fewer/.test(error.message), error?.message);
  }
  {
    const error = await expectReject(editPdfMetadata({ bytes: buf(source), fields: { ...BASE, keywords: Array.from({ length: 41 }, (_, i) => `k${i}`).join(', ') }, updateModifiedDate: false }));
    check('metadata: 41 keywords are refused ("Keep the list to 40 keywords or fewer")',
      error instanceof PdfError && error.code === 'unsupported' && /41 keywords/.test(error.message) && /40 keywords or fewer/.test(error.message), error?.message);
  }
  {
    const unchanged: PdfMetadataFields = { title: 'Résumé – 2026', author: 'Ada Lovelace', subject: 'Quarterly report', keywords: 'nova, pdf, test', creator: 'NOVA test suite', producer: 'Original Producer' };
    const error = await expectReject(editPdfMetadata({ bytes: buf(source), fields: unchanged, updateModifiedDate: false }));
    check('metadata: saving with no changes and no date update is refused with "Nothing has changed yet"',
      error instanceof PdfError && error.code === 'unsupported' && /Nothing has changed yet/.test(error.message), error?.message);
  }
  {
    const normalised = normaliseMetadataFields({ title: '  A   title\n', author: ' Ada ', subject: 'S', keywords: 'Alpha, beta; ALPHA,, gamma ', creator: 'C', producer: 'P' });
    check('normaliseMetadataFields: collapses whitespace, de-duplicates keywords case-insensitively and joins them with ", "',
      normalised.title === 'A title' && normalised.author === 'Ada' && normalised.keywords === 'Alpha, beta, gamma' && normalised.subject === 'S', JSON.stringify(normalised));
  }
  {
    const error = await expectReject(editPdfMetadata({ bytes: buf(text('plain text')), fields: { ...BASE, title: 'X' }, updateModifiedDate: false }));
    check('metadata: non-PDF input → "not a PDF"', error?.code === 'not-pdf', error?.message);
  }
  {
    const error = await expectReject(editPdfMetadata({ bytes: buf(encryptedPdf()), fields: { ...BASE, title: 'X' }, updateModifiedDate: false }));
    check('metadata: encrypted input → "password-protected", never damaged', error?.code === 'encrypted' && /password-protected/.test(error?.message || ''), error?.message);
  }
  {
    const headerOnly = text('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');
    const error = await expectReject(editPdfMetadata({ bytes: buf(headerOnly), fields: { ...BASE, title: 'X' }, updateModifiedDate: false }));
    check('metadata: a structurally broken PDF → friendly damaged error without raw pdf-lib text',
      error instanceof PdfError && error.code === 'damaged' && !/PDFDict|undefined|Expected instance/.test(error.message), `${error?.code}: ${error?.message}`);
  }
  {
    const controller = new AbortController();
    controller.abort();
    const error = await expectReject(editPdfMetadata({ bytes: buf(source), fields: { ...BASE, title: 'X' }, updateModifiedDate: false }, { signal: controller.signal }));
    check('metadata: a pre-aborted signal stops before any work (code aborted)', error?.code === 'aborted', error?.message);
  }

  /* ============================= 2. Page comparison ============================ */

  {
    const r = await comparePdfDocuments({ first: buf(source), second: buf(source) });
    check('compare: the same file twice → identical pages, no geometry/text/metadata differences',
      r.firstPages === 3 && r.secondPages === 3 && r.geometryDifferingPages === 0 && r.textDifferingPages === 0 && r.identicalPages === 3
        && r.metadataDiffs.length === 0 && r.metadataFieldsCompared === 8 && r.textCompared === true && r.firstVersion === '1.7',
      `identical=${r.identicalPages} geometryDiffs=${r.geometryDifferingPages} textDiffs=${r.textDifferingPages} metaDiffs=${r.metadataDiffs.length} textCompared=${r.textCompared} note=${r.textNote.slice(0, 60)}`);
  }

  // Build a modified copy: page 1 text changed, page 2 resized, page 3 rotated, new page 4, title changed.
  const second = await PDFDocument.create();
  {
    const font = await second.embedFont(StandardFonts.Helvetica);
    second.setTitle('Different title');
    second.setAuthor('Ada Lovelace');
    second.setSubject('Quarterly report');
    second.setKeywords(['nova, pdf, test']);
    second.setCreator('NOVA test suite');
    second.setProducer('Original Producer');
    second.setCreationDate(new Date('2024-03-05T10:20:30Z'));
    second.setModificationDate(new Date('2024-03-06T11:22:33Z'));
    const p1 = second.addPage([595.28, 841.89]);
    p1.drawText('Page one text changed', { x: 48, y: 841.89 - 80, size: 16, font });
    const p2 = second.addPage([400, 300]);
    p2.drawText('Page two text', { x: 48, y: 300 - 40, size: 16, font });
    const p3 = second.addPage([792, 612]);
    p3.setRotation(degrees(90));
    p3.drawText('Page three text', { x: 48, y: 612 - 80, size: 16, font });
    const p4 = second.addPage([200, 200]);
    p4.drawText('Page four only in second', { x: 20, y: 150, size: 12, font });
  }
  const secondBytes = await second.save();
  {
    const r = await comparePdfDocuments({ first: buf(source), second: buf(secondBytes) });
    const p = r.pages;
    check('compare: page geometry differences are reported per page (size on page 2, rotation on page 3) and the extra page is "only-second"',
      r.geometryDifferingPages === 3 && p[1].geometryDiffs.join(' | ') === 'size 595.3 × 841.9 pt → 400 × 300 pt'
        && p[2].geometryDiffs.join(' | ') === 'rotation 0° → 90°' && p[3].status === 'only-second' && p[3].second !== null && p[3].first === null && p[0].geometryDiffs.length === 0,
      `geometry=${r.geometryDifferingPages} p2="${p[1].geometryDiffs.join(' | ')}" p3="${p[2].geometryDiffs.join(' | ')}" p4=${p[3].status}`);
    check('compare: text differences are detected per page (changed page 1, only-second page 4) while pages 2 and 3 keep identical text',
      r.textCompared === true && r.textDifferingPages === 2 && p[0].text === 'different' && p[1].text === 'same' && p[2].text === 'same' && p[3].text === 'only-second'
        && p[0].firstTextChars === 'Page one text'.length && p[0].secondTextChars === 'Page one text changed'.length,
      `textDiffs=${r.textDifferingPages} p1=${p[0].text} (${p[0].firstTextChars}→${p[0].secondTextChars}) p2=${p[1].text} p3=${p[2].text} p4=${p[3].text}`);
    check('compare: metadata differences list only the changed field (Title); 8 fields are compared',
      r.metadataFieldsCompared === 8 && r.metadataDiffs.length === 1 && r.metadataDiffs[0].field === 'Title' && r.metadataDiffs[0].first === 'Résumé – 2026' && r.metadataDiffs[0].second === 'Different title',
      JSON.stringify(r.metadataDiffs));
    check('compare: no page is counted identical, and the text note states what is not compared',
      r.identicalPages === 0 && /Images, fonts, vector graphics, page layout and positions are not compared/.test(r.textNote) && r.firstPages === 3 && r.secondPages === 4,
      `identical=${r.identicalPages}`);
  }
  {
    // Whitespace-only text differences do not count as a text difference.
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.addPage([300, 200]).drawText('Hello   world', { x: 10, y: 100, size: 12, font });
    const spaced = await doc.save();
    const doc2 = await PDFDocument.create();
    const font2 = await doc2.embedFont(StandardFonts.Helvetica);
    doc2.addPage([300, 200]).drawText('Hello world', { x: 60, y: 60, size: 12, font: font2 });
    const plain = await doc2.save();
    const r = await comparePdfDocuments({ first: buf(spaced), second: buf(spaced) });
    const r2 = await comparePdfDocuments({ first: buf(spaced), second: buf(plain) });
    check('compare: text is compared after collapsing whitespace (extra spaces and a moved position are not text differences)',
      r.textCompared && r.textDifferingPages === 0 && r2.textCompared && r2.textDifferingPages === 0 && r2.identicalPages === 1 && r2.pages[0].firstTextChars === 'Hello world'.length,
      `same-spacing diff=${r2.textDifferingPages} chars=${r2.pages[0].firstTextChars}`);
  }
  {
    const r = await comparePdfDocuments({ first: buf(rawPdf('1.4')), second: buf(rawPdf('1.7')) });
    check('compare: PDF header versions are reported (1.4 vs 1.7) and a text-less document still compares structurally',
      r.firstVersion === '1.4' && r.secondVersion === '1.7' && r.firstPages === 1 && r.secondPages === 1 && r.geometryDifferingPages === 0 && r.textCompared === true && r.identicalPages === 1,
      `versions=${r.firstVersion}/${r.secondVersion} textCompared=${r.textCompared}`);
  }
  {
    const error = await expectReject(comparePdfDocuments({ first: buf(source), second: buf(encryptedPdf()) }));
    check('compare: an encrypted second file → "password-protected"', error?.code === 'encrypted' && /password-protected/.test(error?.message || ''), error?.message);
  }
  {
    const error = await expectReject(comparePdfDocuments({ first: buf(text('plain text')), second: buf(source) }));
    check('compare: a non-PDF first file → "not a PDF"', error?.code === 'not-pdf', error?.message);
  }
  {
    const controller = new AbortController();
    let aborted = false;
    let lastPercent = 0;
    const progress: PdfProgress[] = [];
    const error = await expectReject(comparePdfDocuments({ first: buf(source), second: buf(secondBytes) }, {
      signal: controller.signal,
      onProgress: (p) => {
        progress.push(p);
        if (typeof p.percent === 'number') lastPercent = p.percent;
        if (!aborted && /second PDF — page 1/.test(p.message)) { aborted = true; controller.abort(); }
      },
    }));
    check('compare: cancelling while reading the second file stops the loop with code aborted',
      aborted && error?.code === 'aborted' && progress.some((p) => /second PDF — page/.test(p.message)),
      `aborted=${aborted} code=${error?.code} lastPercent=${lastPercent}`);
  }

  /* ========================== 3. Blank page detector ========================== */

  const blankDoc = await PDFDocument.create();
  {
    const font = await blankDoc.embedFont(StandardFonts.Helvetica);
    blankDoc.addPage([300, 400]).drawText('Text page one', { x: 20, y: 350, size: 14, font });
    blankDoc.addPage([300, 400]); // page 2: nothing at all
    const image = await blankDoc.embedPng(await tinyPng());
    blankDoc.addPage([300, 400]).drawImage(image, { x: 50, y: 100, width: 100, height: 100 }); // page 3: image only
    blankDoc.addPage([300, 400]).drawRectangle({ x: 30, y: 30, width: 200, height: 120, borderWidth: 2 }); // page 4: vector drawing only
    blankDoc.addPage([300, 400]); // page 5: nothing at all
    blankDoc.addPage([300, 400]).drawText('Text page six', { x: 20, y: 350, size: 14, font });
  }
  const blankBytes = await blankDoc.save();
  const blankHash = sha(blankBytes);
  {
    const progress: PdfProgress[] = [];
    const r = await detectBlankPages({ bytes: buf(blankBytes) }, { onProgress: (p) => progress.push(p) });
    check('blank: empty pages are flagged (2 and 5); image, vector-drawing and text pages are not',
      JSON.stringify(r.blankPages) === JSON.stringify([2, 5]) && JSON.stringify(r.imageOnlyPages) === JSON.stringify([3])
        && JSON.stringify(r.drawingOnlyPages) === JSON.stringify([4]) && r.textPageCount === 2,
      `blank=${JSON.stringify(r.blankPages)} image=${JSON.stringify(r.imageOnlyPages)} drawings=${JSON.stringify(r.drawingOnlyPages)} text=${r.textPageCount}`);
    check('blank: all 6 pages checked, not truncated, progress reaches 100, original bytes unchanged',
      r.totalPages === 6 && r.pagesChecked === 6 && r.truncated === false && r.originalBytes === blankBytes.byteLength
        && progress[progress.length - 1]?.percent === 100 && (sha(blankBytes)) === blankHash && MAX_BLANK_SCAN_PAGES >= 1000,
      `checked=${r.pagesChecked}/${r.totalPages} last=${progress[progress.length - 1]?.percent}%`);
  }
  {
    const empty = await PDFDocument.create();
    empty.addPage([200, 200]);
    const bytes = await empty.save();
    const r = await detectBlankPages({ bytes: buf(bytes) });
    check('blank: a single-page PDF with nothing on the page → page 1 is likely blank',
      JSON.stringify(r.blankPages) === JSON.stringify([1]) && r.imageOnlyPages.length === 0 && r.drawingOnlyPages.length === 0 && r.textPageCount === 0,
      `blank=${JSON.stringify(r.blankPages)}`);
  }
  {
    check('classifyScannedPage: text beats images, images beat drawings, drawings beat blank',
      classifyScannedPage(5, 0, 0) === 'text' && classifyScannedPage(0, 2, 0) === 'image-only' && classifyScannedPage(0, 1, 4) === 'image-only'
        && classifyScannedPage(0, 0, 3) === 'drawings-only' && classifyScannedPage(0, 0, 0) === 'likely-blank',
      [classifyScannedPage(5, 0, 0), classifyScannedPage(0, 2, 0), classifyScannedPage(0, 0, 3), classifyScannedPage(0, 0, 0)].join(','));
  }
  {
    const error = await expectReject(detectBlankPages({ bytes: buf(encryptedPdf()) }));
    check('blank: encrypted input → "password-protected"', error?.code === 'encrypted' && /password-protected/.test(error?.message || ''), error?.message);
  }
  {
    const error = await expectReject(detectBlankPages({ bytes: buf(text('not a pdf')) }));
    check('blank: non-PDF input → "not a PDF"', error?.code === 'not-pdf', error?.message);
  }
  {
    const error = await expectReject(detectBlankPages({ bytes: buf(text('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n')) }));
    check('blank: a structurally broken PDF → friendly damaged error', error instanceof PdfError && error.code === 'damaged' && !/PDFDict|undefined|Expected instance/.test(error.message), `${error?.code}: ${error?.message}`);
  }
  {
    const controller = new AbortController();
    const error = await expectReject(detectBlankPages({ bytes: buf(blankBytes) }, {
      signal: controller.signal,
      onProgress: (p) => { if (!controller.signal.aborted && /Scanning page 2/.test(p.message)) controller.abort(); },
    }));
    check('blank: cancelling mid-scan stops the loop with code aborted', error?.code === 'aborted', `${error?.code}: ${error?.message}`);
  }
  {
    const controller = new AbortController();
    controller.abort();
    const error = await expectReject(detectBlankPages({ bytes: buf(blankBytes) }, { signal: controller.signal }));
    check('blank: a pre-aborted signal stops before any work (code aborted)', error?.code === 'aborted', error?.message);
  }

  console.log(`\n${checks - failures}/${checks} document-tool checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
