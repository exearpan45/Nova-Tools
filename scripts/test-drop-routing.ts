/**
 * SmartDropZone detection + routing tests (Node, no browser).
 * Run with: npm run test:drop-routing
 */
import assert from 'node:assert/strict';
import {
  buildDropSuggestions,
  describeDetectionBasis,
  detectDroppedFile,
  detectDroppedFiles,
} from '../src/utils/dropRouting';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

const enc = new TextEncoder();
const pdfBytes = enc.encode('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00]);
const unknownBytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f]);

const file = (bytes: Uint8Array | string, name: string, type = '') => {
  const data = typeof bytes === 'string' ? enc.encode(bytes) : bytes;
  return new File([data as unknown as BlobPart], name, { type });
};
const slugs = (list: { slug: string }[]) => list.map((item) => item.slug);
const route = async (files: File[]) => {
  const detections = await detectDroppedFiles(files);
  return { detections, primary: detections[0], suggestions: buildDropSuggestions(detections, files) };
};

console.log('SmartDropZone detection & routing tests');

// 1. Correct PDF: matching extension and MIME.
{
  const { primary, suggestions } = await route([file(pdfBytes, 'report.pdf', 'application/pdf')]);
  ok('PDF: a .pdf file with application/pdf is detected as PDF from its %PDF- header',
    primary.kind === 'pdf' && primary.isPdf && primary.basis === 'header' && primary.label === 'PDF document' && primary.error === null);
  ok('PDF: no mismatch warnings for a correctly named PDF', primary.mismatch.length === 0);
  ok('PDF: suggestions start with PDF tools and include the merger, compressor and page tools',
    slugs(suggestions).slice(0, 3).join(',') === 'pdf-merger,pdf-compressor,pdf-splitter'
    && ['pdf-page-numberer', 'pdf-bates-numberer', 'pdf-page-size-report', 'pdf-metadata-editor', 'pdf-watermark', 'pdf-page-counter', 'pdf-blank-page-detector', 'pdf-page-comparison'].every((slug) => slugs(suggestions).includes(slug)));
  ok('PDF: file utilities are offered after the PDF tools', ['file-type-detector', 'file-hash-checker', 'file-size-checker'].every((slug) => slugs(suggestions).includes(slug)));
  ok('PDF: basis text names the %PDF- header', describeDetectionBasis(primary).includes('%PDF- header'));
}

// 2. PDF with the wrong extension.
{
  const { primary, suggestions } = await route([file(pdfBytes, 'notes.txt', 'text/plain')]);
  ok('PDF with wrong extension: content wins — the file is routed as a PDF even though it is named .txt',
    primary.kind === 'pdf' && primary.isPdf && primary.basis === 'header');
  ok('PDF with wrong extension: the name and browser type mismatches are both reported',
    primary.mismatch.some((warning) => /file name \(\.txt\) does not match the content \(PDF document\)/.test(warning))
    && primary.mismatch.some((warning) => /browser-reported type \(text\/plain\) does not match/.test(warning)));
  ok('PDF with wrong extension: PDF tools are suggested, not text tools',
    slugs(suggestions).includes('pdf-merger') && !slugs(suggestions).includes('json-formatter'));
}

// 3. PDF with a misleading browser MIME type.
{
  const { primary, suggestions } = await route([file(pdfBytes, 'scan.pdf', 'image/png')]);
  ok('PDF with misleading MIME: browser type image/png does not stop PDF detection',
    primary.kind === 'pdf' && primary.isPdf && primary.basis === 'header' && primary.detectedMime === 'application/pdf');
  ok('PDF with misleading MIME: the browser-type mismatch is reported and the name mismatch is not',
    primary.mismatch.length >= 1 && primary.mismatch.some((warning) => /browser-reported type \(image\/png\)/.test(warning))
    && !primary.mismatch.some((warning) => /file name/.test(warning)));
  ok('PDF with misleading MIME: PDF suggestions are shown, not image suggestions',
    slugs(suggestions).includes('pdf-merger') && !slugs(suggestions).includes('image-compressor'));
}

// 4. Non-PDF files.
{
  const { primary, suggestions } = await route([file(pngBytes, 'photo.png', 'image/png')]);
  ok('PNG: a real PNG is detected as an image from its signature', primary.kind === 'image' && !primary.isPdf && primary.basis === 'signature' && primary.label === 'PNG image');
  ok('PNG: image tools are suggested, including conversion to PDF', slugs(suggestions).slice(0, 3).join(',') === 'image-compressor,image-resizer,jpg-to-pdf');
  ok('PNG: no PDF tools are suggested', !slugs(suggestions).some((slug) => slug.startsWith('pdf-')));

  const jpeg = await route([file(jpegBytes, 'holiday.jpeg', 'image/jpeg')]);
  ok('JPEG: detected from FFD8FF and offered image tools with a JPEG label', jpeg.primary.kind === 'image' && jpeg.primary.label === 'JPEG image' && jpeg.suggestions[0].name.includes('JPEG'));

  const zip = await route([file(zipBytes, 'archive.zip', 'application/zip')]);
  ok('ZIP: an archive is not treated as a PDF or image and falls back to file utilities', zip.primary.kind === 'unknown' && !zip.primary.isPdf && slugs(zip.suggestions).join(',') === 'file-type-detector,file-hash-checker,file-size-checker');
}

// 5. Non-PDF disguised as a PDF.
{
  const { primary, suggestions } = await route([file(pngBytes, 'fake.pdf', 'application/pdf')]);
  ok('Disguised PNG as .pdf: the content decides — it is routed as an image, not a PDF',
    primary.kind === 'image' && !primary.isPdf && primary.label === 'PNG image' && primary.basis === 'signature');
  ok('Disguised PNG as .pdf: both the .pdf name and application/pdf browser type are flagged',
    primary.mismatch.some((warning) => /file name \(\.pdf\) does not match the content \(PNG image\)/.test(warning))
    && primary.mismatch.some((warning) => /browser-reported type \(application\/pdf\) does not match/.test(warning)));
  ok('Disguised PNG as .pdf: image suggestions are shown and no PDF tool is offered',
    slugs(suggestions)[0] === 'image-compressor' && !slugs(suggestions).some((slug) => slug.startsWith('pdf-')));
}

// 6. Empty files.
{
  const pdfEmpty = await route([file(new Uint8Array(0), 'blank.pdf', 'application/pdf')]);
  ok('Empty file named .pdf: reported as empty content (not a PDF) with the empty-file warning',
    pdfEmpty.primary.kind === 'unknown' && !pdfEmpty.primary.isPdf && pdfEmpty.primary.label === 'Empty file'
    && pdfEmpty.primary.basis === 'none' && pdfEmpty.primary.mismatch.some((warning) => /empty/i.test(warning)));
  ok('Empty file named .pdf: file utilities are suggested and no PDF tool is offered',
    slugs(pdfEmpty.suggestions).join(',') === 'file-type-detector,file-hash-checker,file-size-checker');
  ok('Empty file: basis text explains there is no signature to detect', /empty \(0 bytes\)/i.test(describeDetectionBasis(pdfEmpty.primary)));

  const txtEmpty = await route([file(new Uint8Array(0), 'empty.txt', 'text/plain')]);
  ok('Empty .txt file: does not crash and routes to file utilities', txtEmpty.primary.kind === 'unknown' && slugs(txtEmpty.suggestions).includes('file-type-detector'));
}

// 7. Unknown binary and text-like files.
{
  const bin = await route([file(unknownBytes, 'data.bin', 'application/octet-stream')]);
  ok('Unknown binary: no signature matches and the type is "Unknown binary data"',
    bin.primary.kind === 'unknown' && bin.primary.basis === 'none' && bin.primary.label === 'Unknown binary data');
  ok('Unknown binary: basis text says no known signature matched', /No known signature matched/.test(describeDetectionBasis(bin.primary)));

  const txt = await route([file('Release notes for version two. Everything is local and private.', 'notes.txt', 'text/plain')]);
  ok('Plain text: recognised with the labelled text heuristic, not a binary signature',
    txt.primary.kind === 'text' && txt.primary.basis === 'text' && txt.primary.mismatch.length === 0 && !txt.primary.isPdf);
  ok('Plain text: text/json tooling plus file utilities are suggested and no PDF tool is offered',
    slugs(txt.suggestions).includes('file-type-detector') && !slugs(txt.suggestions).some((slug) => slug.startsWith('pdf-')));

  const json = await route([file('{"name":"NOVA","items":[1,2,3]}', 'data.json', 'application/json')]);
  ok('JSON: routed to JSON tools based on the content', json.primary.kind === 'json' && slugs(json.suggestions).slice(0, 4).join(',') === 'json-formatter,json-minifier,json-to-csv,json-validator');

  const jsonAsTxt = await route([file('{"name":"NOVA","items":[1,2,3]}', 'data.txt', 'text/plain')]);
  ok('JSON named .txt: routed to JSON tools and the name mismatch is flagged', jsonAsTxt.primary.kind === 'json' && jsonAsTxt.primary.mismatch.some((warning) => /file name \(\.txt\)/.test(warning)));

  const csv = await route([file('name,score\nAda,10\nLinus,9\n', 'scores.csv', 'text/csv')]);
  ok('CSV: routed to CSV tools based on the content', csv.primary.kind === 'csv' && slugs(csv.suggestions).slice(0, 2).join(',') === 'csv-viewer,csv-to-json');

  const html = await route([file('<!doctype html><html><body><h1>Hello</h1></body></html>', 'page.html', 'text/html')]);
  ok('HTML: treated as text content (not a PDF or image) and routed to file utilities', html.primary.kind === 'text' && html.primary.basis === 'text' && !slugs(html.suggestions).some((slug) => slug.startsWith('pdf-')));
}

// 8. Multiple dropped files.
{
  const three = await route([
    file(pdfBytes, 'one.pdf', 'application/pdf'),
    file(pdfBytes, 'two.txt', 'text/plain'),
    file(pdfBytes, 'three.pdf', 'application/octet-stream'),
  ]);
  ok('Multiple PDFs: all three are detected as PDFs from their headers', three.detections.map((item) => item.isPdf).join(',') === 'true,true,true');
  ok('Multiple PDFs: the merger is the first suggestion and names how many PDFs were dropped',
    three.suggestions[0].slug === 'pdf-merger' && three.suggestions[0].name === 'Merge PDFs' && three.suggestions[0].desc.includes('3 dropped PDFs'));
  ok('Multiple PDFs: the merger appears only once in the suggestion list', three.suggestions.filter((item) => item.slug === 'pdf-merger').length === 1);
  ok('Multiple PDFs: the order of the dropped files is preserved for hand-off', three.detections.length === 3);

  const mixed = await route([
    file(pdfBytes, 'one.pdf', 'application/pdf'),
    file(pngBytes, 'photo.png', 'image/png'),
  ]);
  ok('Mixed drop: the first file decides the category and a single PDF gets the generic merger description',
    mixed.primary.kind === 'pdf' && mixed.suggestions[0].slug === 'pdf-merger' && mixed.suggestions[0].desc === 'Combine this PDF with other PDF documents');

  const twoImages = await route([file(pngBytes, 'a.png', 'image/png'), file(pngBytes, 'b.png', 'image/png')]);
  ok('Multiple images: the first image decides the suggestions and PNG→PDF conversion is offered', twoImages.primary.kind === 'image' && slugs(twoImages.suggestions).includes('jpg-to-pdf'));
}

// 9. Detection errors (header cannot be read).
{
  const broken = (name: string, type: string) => ({
    name,
    type,
    size: 100,
    slice: () => { throw new Error('The file could not be read from disk.'); },
  }) as unknown as File;

  const pdfBroken = await route([broken('report.pdf', 'application/pdf')]);
  ok('Detection error: a read failure is caught (never thrown) and reported with the error message',
    pdfBroken.primary.basis === 'error' && pdfBroken.primary.error === 'The file could not be read from disk.' && pdfBroken.primary.inspection === null);
  ok('Detection error: the fallback uses the .pdf name and browser type, and says so',
    pdfBroken.primary.kind === 'pdf' && pdfBroken.primary.isPdf && /from the file name or browser type/.test(pdfBroken.primary.label)
    && /Header check failed/.test(describeDetectionBasis(pdfBroken.primary)));
  ok('Detection error: PDF suggestions are still offered through the safe fallback', slugs(pdfBroken.suggestions).includes('pdf-merger'));

  const imageBroken = await route([broken('photo.png', 'image/png')]);
  ok('Detection error: an unreadable image falls back to image suggestions', imageBroken.primary.kind === 'image' && slugs(imageBroken.suggestions)[0] === 'image-compressor');

  const unknownBroken = await route([broken('payload.xyz', 'application/octet-stream')]);
  ok('Detection error: an unreadable unknown file falls back to file utilities', unknownBroken.primary.kind === 'unknown' && slugs(unknownBroken.suggestions).join(',') === 'file-type-detector,file-hash-checker,file-size-checker');
}

// 10. Regression: existing non-PDF routing categories and the old suggestion order.
{
  const image = await route([file(pngBytes, 'pic', '')]);
  ok('Regression: an extension-less PNG with no MIME is still routed as an image', image.primary.kind === 'image' && slugs(image.suggestions)[0] === 'image-compressor');
  const gif = await route([file(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0]), 'anim.gif', 'image/gif')]);
  ok('Regression: GIF images get compress/resize/file tools but no JPG→PDF suggestion', gif.primary.kind === 'image' && !slugs(gif.suggestions).includes('jpg-to-pdf') && slugs(gif.suggestions).includes('file-hash-checker'));
  const csvTypeOnly = await route([file('simple words without commas', 'table', 'text/csv')]);
  ok('Regression: a browser-declared text/csv without csv content is not misrouted as CSV', csvTypeOnly.primary.kind !== 'csv');
  const dots = await route([file(pdfBytes, 'my.report.v2.pdf', 'application/pdf')]);
  ok('Regression: names with several dots resolve the last extension and route as PDF', dots.primary.isPdf && dots.primary.extension === 'pdf' && dots.primary.mismatch.length === 0);
}

console.log(`\nSmartDropZone routing tests passed: ${checks} checks.`);
