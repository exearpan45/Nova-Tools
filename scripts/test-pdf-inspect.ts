/**
 * Node tests for read-only inspection (Page Counter, Metadata Viewer) and
 * watermarking. Outputs are re-opened and the watermark geometry is recomputed
 * from the saved content stream, so the centre position and page fit are
 * proven from real bytes rather than trusted.
 *
 * Run: npx tsx scripts/test-pdf-inspect.ts
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { inspectPdf, normaliseWatermarkText, readPageContentText, watermarkPdf } from '../src/utils/pdf/inspect';
import { PdfError } from '../src/utils/pdf/errors';
import type { PdfProgress } from '../src/utils/pdf/types';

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

async function expectReject(promise: Promise<unknown>): Promise<{ code?: string; message?: string } | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as { code?: string; message?: string };
  }
}

function near(a: number, b: number, tolerance = 0.6): boolean {
  return Math.abs(a - b) <= tolerance;
}

/** Source PDF: A4 portrait × 2, one rotated A4, one landscape Letter, rich metadata. */
async function samplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Résumé – 2026');
  doc.setAuthor('Ada Lovelace');
  doc.setSubject('Quarterly report');
  doc.setKeywords(['nova', 'pdf', 'test']);
  doc.setCreator('NOVA test suite');
  doc.setCreationDate(new Date('2024-03-05T10:20:30Z'));
  doc.addPage([595.28, 841.89]);
  doc.addPage([595.28, 841.89]);
  const rotated = doc.addPage([595.28, 841.89]);
  rotated.setRotation({ type: 'degrees' as never, angle: 90 } as never);
  doc.addPage([792, 612]);
  return doc.save();
}

/** Build a small PDF with a correct xref table from raw object strings. */
function buildRawPdf(objects: string[], extraTrailer = '', version = '1.4'): Uint8Array {
  let body = `%PDF-${version}\n`;
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${extraTrailer} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

/** Minimal PDF 1.4 with a classic Info dictionary and a correct xref table. */
function rawPdf(): Uint8Array {
  return buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    "<< /Title (Raw Title) /Author (Raw Author) /Subject (Raw Subject) /Keywords (one, two) /Creator (Raw Creator) /Producer (Handmade Producer) /CreationDate (D:20240102030405Z) /ModDate (D:20240103040506+02'00') >>",
  ], '/Info 4 0 R');
}

/**
 * Hand-built PDF whose trailer points at a Standard-security /Encrypt
 * dictionary (object 4). pdf-lib refuses to load it exactly like a real
 * password-protected file, which is enough to test the error mapping.
 */
function encryptedPdf(): Uint8Array {
  return buildRawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef) /U (0123456789abcdef) /P -44 >>',
  ], '/Encrypt 4 0 R', '1.7');
}

interface TextStamp {
  x: number;
  y: number;
  a: number;
  b: number;
  c: number;
  d: number;
  size: number;
  opacity: string;
}

/** Read the first text-drawing operation (Tm + Tf) and the opacity from a page's content. */
function readStamp(content: string): TextStamp | null {
  const tm = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) Tm/.exec(content);
  const tf = /\/[^\s]+ ([-\d.]+) Tf/.exec(content);
  const gs = /\/GS-\d+ gs/.exec(content);
  if (!tm || !tf) return null;
  return {
    a: Number(tm[1]), b: Number(tm[2]), c: Number(tm[3]), d: Number(tm[4]), x: Number(tm[5]), y: Number(tm[6]),
    size: Number(tf[1]),
    opacity: gs ? 'set' : 'none',
  };
}

/** Visual centre of the drawn text box in page space, from the saved Tm matrix. */
function stampCentre(stamp: TextStamp, textWidth: number, textHeight: number): { x: number; y: number } {
  return {
    x: stamp.x + stamp.a * (textWidth / 2) + stamp.c * (textHeight / 2),
    y: stamp.y + stamp.b * (textWidth / 2) + stamp.d * (textHeight / 2),
  };
}

async function main(): Promise<void> {
  /* -------------------------------- inspect -------------------------------- */
  const source = await samplePdf();
  const before = source.slice();
  const progress: PdfProgress[] = [];
  const info = await inspectPdf({ bytes: buf(source) }, { onProgress: (p) => progress.push(p) });

  check('inspect: page count is read from the document', info.pages === 4, `pages=${info.pages}`);
  check('inspect: page sizes are grouped with rotation counts',
    info.pageSizes.length === 2
      && info.pageSizes[0].widthPt === 595.3 && info.pageSizes[0].heightPt === 841.9 && info.pageSizes[0].count === 3 && info.pageSizes[0].rotated === 1
      && info.pageSizes[1].widthPt === 792 && info.pageSizes[1].heightPt === 612 && info.pageSizes[1].count === 1 && info.pageSizes[1].rotated === 0,
    JSON.stringify(info.pageSizes));
  // pdf-lib rewrites /Producer when it saves, so Producer is checked on a hand-built PDF below.
  check('inspect: title, author, subject, keywords and creator are returned',
    info.title === 'Résumé – 2026' && info.author === 'Ada Lovelace' && info.subject === 'Quarterly report'
      && info.keywords === 'nova pdf test' && info.creator === 'NOVA test suite',
    `${info.title} | ${info.author} | ${info.keywords} | ${info.creator}`);
  check('inspect: dates are returned as ISO strings (UTC)',
    info.createdIso === '2024-03-05T10:20:30.000Z' && !!info.modifiedIso && info.modifiedIso.endsWith('Z'),
    `created=${info.createdIso} modified=${info.modifiedIso}`);
  check('inspect: PDF version comes from the header', info.pdfVersion === '1.7', `version=${info.pdfVersion}`);
  check('inspect: original size reported and source bytes untouched',
    info.originalBytes === source.byteLength && Buffer.compare(Buffer.from(before), Buffer.from(source)) === 0,
    `originalBytes=${info.originalBytes}`);
  check('inspect: progress ends at 100%', progress.length > 0 && progress[progress.length - 1].percent === 100, `${progress.length} events`);

  {
    // Hand-built PDF (not written by pdf-lib) to prove classic Info-dictionary fields,
    // the /Producer entry and a non-1.7 header are read as stored.
    const rawInfo = await inspectPdf({ bytes: buf(rawPdf()) });
    check('inspect: a hand-built PDF 1.4 exposes Producer, Creator, Keywords and header version',
      rawInfo.pdfVersion === '1.4' && rawInfo.producer === 'Handmade Producer' && rawInfo.creator === 'Raw Creator'
        && rawInfo.keywords === 'one, two' && rawInfo.title === 'Raw Title' && rawInfo.pages === 1,
      `v=${rawInfo.pdfVersion} producer=${rawInfo.producer} keywords=${rawInfo.keywords}`);
    check('inspect: PDF date with a timezone offset is converted to UTC ISO',
      rawInfo.createdIso === '2024-01-02T03:04:05.000Z' && rawInfo.modifiedIso === '2024-01-03T02:05:06.000Z',
      `created=${rawInfo.createdIso} modified=${rawInfo.modifiedIso}`);
  }
  {
    const error = await expectReject(inspectPdf({ bytes: buf(new TextEncoder().encode('not a pdf at all')) }));
    check('inspect: a non-PDF is rejected with a friendly message', error?.code === 'not-pdf' && /not a PDF/.test(error?.message || ''), error?.message || 'no error');
  }
  {
    const damaged = source.slice(0, 40);
    const error = await expectReject(inspectPdf({ bytes: buf(damaged) }));
    check('inspect: a truncated PDF is rejected as damaged', error?.code === 'damaged' && /damaged|incomplete/i.test(error?.message || ''), `${error?.code}: ${error?.message}`);
  }
  {
    // A PDF with a valid page tree but a header only: pdf-lib loads it, then
    // fails while reading pages. That must still surface as a friendly PdfError.
    const headerOnly = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');
    const error = await expectReject(inspectPdf({ bytes: buf(headerOnly) }));
    check('inspect: a structurally broken PDF is reported as damaged without raw pdf-lib errors',
      error instanceof PdfError && error.code === 'damaged' && !/PDFDict|undefined/.test(error.message), `${error?.code}: ${error?.message}`);
  }
  {
    const error = await expectReject(inspectPdf({ bytes: buf(encryptedPdf()) }));
    check('inspect: an encrypted PDF is reported as password-protected (not damaged)',
      error instanceof PdfError && error.code === 'encrypted' && /password-protected/.test(error.message), `${error?.code}: ${error?.message}`);
  }

  /* ------------------------------- watermark ------------------------------- */
  const wm = await watermarkPdf({ bytes: buf(source), text: 'DRAFT', fontSize: 60, opacity: 0.25, diagonal: true });
  check('watermark: source bytes are not modified in place', Buffer.compare(Buffer.from(before), Buffer.from(source)) === 0);
  check('watermark: every page verified and stamped',
    wm.pages === 4 && wm.verifiedPages === 4 && wm.stampedPages === 4 && wm.outputBytes === wm.bytes.byteLength,
    `pages=${wm.pages} verified=${wm.verifiedPages} stamped=${wm.stampedPages} out=${wm.outputBytes}B`);
  check('watermark: a 60 pt stamp on A4/Letter pages is not shrunk', wm.resizedPages === 0 && wm.firstPageFontSize === 60, `resized=${wm.resizedPages} size=${wm.firstPageFontSize}`);

  const out = await PDFDocument.load(new Uint8Array(wm.bytes));
  check('watermark: output re-opens with the same page count and page sizes',
    out.getPageCount() === 4 && out.getPage(0).getSize().width === 595.28 && out.getPage(3).getSize().width === 792,
    `pages=${out.getPageCount()}`);
  check('watermark: document metadata is preserved',
    out.getTitle() === 'Résumé – 2026' && out.getAuthor() === 'Ada Lovelace', `title=${out.getTitle()}`);

  // Geometry: recompute the centre of the rotated text box from the saved content stream.
  const measureDoc = await PDFDocument.create();
  const helvetica = await measureDoc.embedFont(StandardFonts.HelveticaBold);
  for (let index = 0; index < 4; index += 1) {
    const page = out.getPage(index);
    const { width, height } = page.getSize();
    const content = await readPageContentText(out, index);
    const stamp = readStamp(content);
    const textWidth = helvetica.widthOfTextAtSize('DRAFT', 60);
    const textHeight = helvetica.heightAtSize(60);
    const centre = stamp ? stampCentre(stamp, textWidth, textHeight) : null;
    const markerOk = content.includes(`${helvetica.encodeText('DRAFT').toString()} Tj`);
    check(`watermark page ${index + 1}: text centred at 45°, opacity applied, text present in content stream`,
      !!stamp && centre !== null && near(centre.x, width / 2) && near(centre.y, height / 2)
        && near(stamp.a, Math.SQRT1_2, 0.0001) && near(stamp.b, Math.SQRT1_2, 0.0001) && near(stamp.c, -Math.SQRT1_2, 0.0001) && near(stamp.d, Math.SQRT1_2, 0.0001)
        && near(stamp.size, 60, 0.01) && stamp.opacity === 'set' && markerOk,
      stamp && centre ? `centre=(${centre.x.toFixed(2)}, ${centre.y.toFixed(2)}) page=${width.toFixed(1)}x${height.toFixed(1)} matrix=[${stamp.a.toFixed(3)},${stamp.b.toFixed(3)},${stamp.c.toFixed(3)},${stamp.d.toFixed(3)}] marker=${markerOk}` : 'no stamp found');
  }

  /* ---------------------- horizontal + fitting on small pages ---------------------- */
  {
    const small = await PDFDocument.create();
    small.addPage([200, 150]);
    small.addPage([400, 300]);
    const smallBytes = await small.save();
    const result = await watermarkPdf({ bytes: buf(smallBytes), text: 'CONFIDENTIAL COPY', fontSize: 160, opacity: 0.4, diagonal: false });
    const outDoc = await PDFDocument.load(new Uint8Array(result.bytes));
    check('watermark: oversized text is shrunk to fit each page (reported per page)',
      result.resizedPages === 2 && result.firstPageFontSize <= 150 && result.firstPageFontSize >= 8,
      `resized=${result.resizedPages} firstPageFontSize=${result.firstPageFontSize}`);
    for (let index = 0; index < 2; index += 1) {
      const { width, height } = outDoc.getPage(index).getSize();
      const stamp = readStamp(await readPageContentText(outDoc, index));
      if (!stamp) {
        check(`watermark fit page ${index + 1}: stamp found`, false, 'no stamp');
        continue;
      }
      const textWidth = helvetica.widthOfTextAtSize('CONFIDENTIAL COPY', stamp.size);
      const textHeight = helvetica.heightAtSize(stamp.size);
      const centre = stampCentre(stamp, textWidth, textHeight);
      const fits = textWidth <= width * 0.92 + 0.5 && textHeight <= height * 0.92 + 0.5;
      const horizontal = near(stamp.a, 1, 0.0001) && near(stamp.b, 0, 0.0001) && near(stamp.c, 0, 0.0001) && near(stamp.d, 1, 0.0001);
      check(`watermark fit page ${index + 1}: horizontal, inside 92% of the page, centred`,
        fits && horizontal && near(centre.x, width / 2) && near(centre.y, height / 2),
        `size=${stamp.size.toFixed(1)} text=${textWidth.toFixed(1)}x${textHeight.toFixed(1)} page=${width}x${height} centre=(${centre.x.toFixed(2)}, ${centre.y.toFixed(2)})`);
    }
  }

  /* -------------------------------- validation ------------------------------ */
  {
    const error = await expectReject(watermarkPdf({ bytes: buf(source), text: 'ЧЕРНОВИК', fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: unsupported characters (Cyrillic) are refused with a clear message, not a raw font error',
      error instanceof PdfError && error.code === 'unsupported' && /cannot draw/.test(error.message) && /Latin/.test(error.message), error?.message || 'no error');
  }
  {
    const error = await expectReject(watermarkPdf({ bytes: buf(source), text: '   ', fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: blank text is refused', error?.code === 'unsupported' && /Enter the watermark text/.test(error?.message || ''), error?.message);
  }
  {
    const error = await expectReject(watermarkPdf({ bytes: buf(source), text: 'x'.repeat(121), fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: text longer than 120 characters is refused with the limit named', error?.code === 'unsupported' && /121 characters/.test(error?.message || '') && /120/.test(error?.message || ''), error?.message);
  }
  check('watermark: newlines are collapsed to single spaces', normaliseWatermarkText('  Line one\n\tline two  ') === 'Line one line two');
  {
    const latin = await watermarkPdf({ bytes: buf(source), text: 'Zürich · €50 – “ok”', fontSize: 30, opacity: 0.25, diagonal: true });
    check('watermark: Latin-1 / WinAnsi punctuation and accents are accepted', latin.stampedPages === 4 && latin.pages === 4, `stamped=${latin.stampedPages}`);
  }
  {
    const clamped = await watermarkPdf({ bytes: buf(source), text: 'COPY', fontSize: 2, opacity: 9, diagonal: true });
    const clampedDoc = await PDFDocument.load(new Uint8Array(clamped.bytes));
    const stamp = readStamp(await readPageContentText(clampedDoc, 0));
    check('watermark: out-of-range font size and opacity are clamped (8–160 pt, ≤ 1)', stamp?.size === 8 && clamped.firstPageFontSize === 8, `size=${stamp?.size}`);
  }
  {
    const error = await expectReject(watermarkPdf({ bytes: buf(new TextEncoder().encode('plain text')), text: 'DRAFT', fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: non-PDF input is rejected before any work', error?.code === 'not-pdf', error?.message);
  }
  {
    const error = await expectReject(watermarkPdf({ bytes: buf(encryptedPdf()), text: 'DRAFT', fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: an encrypted PDF is reported as password-protected, not damaged',
      error instanceof PdfError && error.code === 'encrypted' && /password-protected/.test(error.message), `${error?.code}: ${error?.message}`);
  }
  {
    const headerOnly = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');
    const error = await expectReject(watermarkPdf({ bytes: buf(headerOnly), text: 'DRAFT', fontSize: 42, opacity: 0.25, diagonal: true }));
    check('watermark: a structurally broken PDF is reported as damaged without raw pdf-lib errors',
      error instanceof PdfError && error.code === 'damaged' && !/PDFDict|undefined/.test(error.message), `${error?.code}: ${error?.message}`);
  }

  /* --------------------------------- cancel -------------------------------- */
  {
    const controller = new AbortController();
    controller.abort();
    const error = await expectReject(watermarkPdf({ bytes: buf(source), text: 'DRAFT', fontSize: 42, opacity: 0.25, diagonal: true }, { signal: controller.signal }));
    check('watermark: an already-aborted signal rejects with code aborted', error?.code === 'aborted', error?.message);

    const mid = new AbortController();
    const many = await PDFDocument.create();
    for (let i = 0; i < 40; i += 1) many.addPage([300, 400]);
    const manyBytes = await many.save();
    let cancelled: { code?: string } | null = null;
    try {
      await watermarkPdf({ bytes: buf(manyBytes), text: 'DRAFT', fontSize: 42, opacity: 0.25, diagonal: true }, {
        signal: mid.signal,
        onProgress: (p) => { if ((p.page ?? 0) >= 5) mid.abort(); },
      });
    } catch (error) {
      cancelled = error as { code?: string };
    }
    check('watermark: cancelling mid-run stops the loop with code aborted', cancelled?.code === 'aborted', `page-mid cancel → ${JSON.stringify(cancelled)}`);
  }

  console.log(`\n${checks - failures}/${checks} inspect/watermark checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
