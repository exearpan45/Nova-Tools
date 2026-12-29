/**
 * PDF Bundle workflow checks (Node): merge-list helpers in
 * src/utils/pdf/mergeOptions.ts and real merges through the shared client
 * `runPdfJob('mergePdfs')`. In Node there is no Worker, so runPdfJob uses its
 * main-thread fallback, which calls the same operation dispatcher as the
 * browser worker. Every merged file is reopened with pdf.js to prove page
 * count and page order from the output bytes.
 *
 * Run: npm run test:pdf-bundle
 */
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  DEFAULT_MERGE_FILENAME, MAX_BUNDLE_FILES, appendPdfFiles, describeMergeReport,
  movePdfFile, normalisePdfOutputName, removePdfFile,
} from '../src/utils/pdf/mergeOptions';
import { runPdfJob } from '../src/utils/pdf/client';
import { PdfError, isAbortError } from '../src/utils/pdf/errors';
import type { PdfProgress } from '../src/utils/pdf/types';
import { ENCRYPTED_PDF_BASE64 } from './fixtures/askNovaPdfFixtures';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

/** Create a real PDF where each page carries one unique marker line. */
async function makeMarkerPdf(markers: string[]): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const marker of markers) {
    const page = doc.addPage([300, 200]);
    page.drawText(`Marker ${marker}`, { x: 24, y: 150, size: 14, font });
  }
  const saved = await doc.save();
  return saved.buffer.slice(saved.byteOffset, saved.byteOffset + saved.byteLength) as ArrayBuffer;
}

/** Re-open PDF bytes with pdf.js and return the text of every page in order. */
async function readPageTexts(bytes: ArrayBuffer): Promise<string[]> {
  const specifier = 'pdfjs-dist/legacy/build/pdf.mjs';
  const pdfjs = await import(/* @vite-ignore */ specifier) as { getDocument: (options: Record<string, unknown>) => { promise: Promise<any> } };
  // pdf.js takes ownership of (detaches) the buffer it is given, so hand it a copy.
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, useWorkerFetch: false, disableFontFace: true, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let page = 1; page <= pdf.numPages; page += 1) {
    const content = await pdf.getPage(page);
    const text = await content.getTextContent();
    pages.push(text.items.map((item: unknown) => (item && typeof item === 'object' && 'str' in item ? String((item as { str: unknown }).str) : '')).join(' ').replace(/\s+/g, ' ').trim());
  }
  await pdf.destroy();
  return pages;
}

/** runPdfJob transfers input buffers to the worker, so each job gets its own copy. */
const inp = (name: string, bytes: ArrayBuffer) => ({ name, bytes: bytes.slice(0) });

const markerOf = (texts: string[]) => texts.map((text) => (/(?:Marker\s+)?([A-Z]\d)/.exec(text)?.[1] || text));

async function expectReject(run: () => Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await run();
  } catch (error) {
    return {
      code: error instanceof PdfError ? error.code : `not-pdf-error:${(error as Error)?.name}`,
      message: error instanceof Error ? error.message : String(error),
    };
  }
  return { code: 'resolved', message: '' };
}

console.log('PDF Bundle workflow tests (mergeOptions + runPdfJob mergePdfs)');

/* ------------------------------ output file name ------------------------------ */
ok('output name: the default name gets a .pdf suffix', normalisePdfOutputName('merged-documents') === 'merged-documents.pdf');
ok('output name: surrounding spaces and an existing .pdf suffix are removed once',
  normalisePdfOutputName('  Report FINAL.pdf  ') === 'Report FINAL.pdf' && normalisePdfOutputName('report.PDF') === 'report.pdf');
ok('output name: unsafe characters become dashes', normalisePdfOutputName('a/b\\c:d*e?f"g<h>i|j') === 'a-b-c-d-e-f-g-h-i-j.pdf');
ok('output name: path traversal and separators cannot escape the download name',
  normalisePdfOutputName('../../etc/passwd') === 'etc-passwd.pdf' && normalisePdfOutputName('../x') === 'x.pdf' && !normalisePdfOutputName('../x').includes('/'));
ok('output name: empty, blank, dots-only and ".pdf"-only names fall back to the default',
  ['', '   ', '...', '.pdf', '///', ' .pdf '].every((value) => normalisePdfOutputName(value) === `${DEFAULT_MERGE_FILENAME}.pdf`));
ok('output name: control characters are removed', normalisePdfOutputName('re\u0000port\u001fname\u007f') === 're-port-name.pdf');
ok('output name: very long names are capped at 80 characters plus ".pdf"',
  normalisePdfOutputName('x'.repeat(150)) === `${'x'.repeat(80)}.pdf`);
ok('output name: unicode names are kept', normalisePdfOutputName('Résumé 2026 – final') === 'Résumé 2026 – final.pdf');

/* --------------------------------- reordering --------------------------------- */
const list = ['A', 'B', 'C'];
ok('reorder: moving an item up swaps it with the previous item', JSON.stringify(movePdfFile(list, 2, -1)) === JSON.stringify(['A', 'C', 'B']));
ok('reorder: moving an item down swaps it with the next item', JSON.stringify(movePdfFile(list, 0, 1)) === JSON.stringify(['B', 'A', 'C']));
ok('reorder: out-of-range moves return an unchanged copy and never mutate the input',
  JSON.stringify(movePdfFile(list, 0, -1)) === JSON.stringify(list) && JSON.stringify(movePdfFile(list, 2, 1)) === JSON.stringify(list)
  && movePdfFile(list, 0, 1) !== list && JSON.stringify(list) === JSON.stringify(['A', 'B', 'C']));
ok('remove: removing an item drops only that item and leaves the input untouched',
  JSON.stringify(removePdfFile(list, 1)) === JSON.stringify(['A', 'C']) && removePdfFile(list, 1) !== list && JSON.stringify(list) === JSON.stringify(['A', 'B', 'C']));
ok('remove: out-of-range removal is a safe no-op', JSON.stringify(removePdfFile(list, 9)) === JSON.stringify(list) && JSON.stringify(removePdfFile(list, -1)) === JSON.stringify(list));

/* --------------------------------- appending ---------------------------------- */
const mk = (name: string, size: number, lastModified = 100) => ({ name, size, lastModified });
{
  const result = appendPdfFiles([mk('a.pdf', 10), mk('b.pdf', 20)], [mk('b.pdf', 20), mk('c.pdf', 30), mk('a.pdf', 99)]);
  ok('append: keeps existing order, skips exact duplicates and keeps same-name files with different sizes',
    result.files.map((file) => `${file.name}:${file.size}`).join(',') === 'a.pdf:10,b.pdf:20,c.pdf:30,a.pdf:99' && result.duplicates === 1 && result.overflow === 0);
  const many = Array.from({ length: MAX_BUNDLE_FILES }, (_, index) => mk(`f${index}.pdf`, index + 1));
  const overflow = appendPdfFiles(many, [mk('extra-1.pdf', 1), mk('extra-2.pdf', 2), mk('f0.pdf', 1)]);
  ok('append: the 50-file cap is enforced and extra files are reported as overflow',
    overflow.files.length === MAX_BUNDLE_FILES && overflow.overflow === 2 && overflow.duplicates === 1 && overflow.files[MAX_BUNDLE_FILES - 1].name === `f${MAX_BUNDLE_FILES - 1}.pdf`);
}

/* -------------------------------- report line --------------------------------- */
ok('report: the completion line states files, pages, verified pages, size and time',
  describeMergeReport({ fileCount: 3, pages: 9, verifiedPages: 9, outputBytes: 1536000, durationMs: 420 }) === '3 files merged · 9 pages · verified 9/9 · 1.46 MB · 0.4 s');

/* ------------------------- real merges through runPdfJob ----------------------- */
const a = await makeMarkerPdf(['A1', 'A2']);
const b = await makeMarkerPdf(['B1']);
const c = await makeMarkerPdf(['C1', 'C2']);
const d = await makeMarkerPdf(['D1']);
const aCopy = new Uint8Array(a.slice(0));
const bCopy = new Uint8Array(b.slice(0));
const cCopy = new Uint8Array(c.slice(0));

// Two-document merge.
{
  const progress: PdfProgress[] = [];
  const result = await runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('b.pdf', b)] }, {
    onProgress: (item) => progress.push(item),
  });
  const texts = await readPageTexts(result.bytes);
  ok('two-document merge: result reports 2 files, 3 pages and 3 verified pages',
    result.fileCount === 2 && result.pages === 3 && result.verifiedPages === 3 && markerOf(texts).join(',') === 'A1,A2,B1');
  ok('two-document merge: output starts with a PDF header and reopens with pdf.js',
    Buffer.from(result.bytes.slice(0, 5)).toString('latin1') === '%PDF-' && texts.length === 3);
  ok('two-document merge: outputBytes matches the returned bytes and is the sum of the pages of both files',
    result.outputBytes === result.bytes.byteLength && result.originalBytes === a.byteLength + b.byteLength);
  ok('two-document merge: progress events are real engine phases with increasing merge percentages',
    progress.some((item) => item.phase === 'analyze') && progress.some((item) => item.phase === 'merge' && item.message.includes('file 2 of 2'))
    && progress.some((item) => item.phase === 'verify') && progress[progress.length - 1].percent === 93);
}

// Custom order (B before A).
{
  const result = await runPdfJob('mergePdfs', { files: [inp('b.pdf', b), inp('a.pdf', a)] });
  const texts = await readPageTexts(result.bytes);
  ok('custom order: merging B then A produces pages B1, A1, A2 in that exact order', markerOf(texts).join(',') === 'B1,A1,A2');
}

// Multiple documents (4) in a custom order, matching the reorder helper.
{
  const original = [
    inp('a.pdf', a), inp('b.pdf', b), inp('c.pdf', c), inp('d.pdf', d),
  ];
  const reordered = movePdfFile(original, 3, -1); // a, b, d, c
  const result = await runPdfJob('mergePdfs', { files: reordered });
  const texts = await readPageTexts(result.bytes);
  ok('multiple-document merge: four files in reordered order give A1, A2, B1, D1, C1, C2',
    result.fileCount === 4 && result.pages === 6 && result.verifiedPages === 6 && markerOf(texts).join(',') === 'A1,A2,B1,D1,C1,C2');
}

// Removing a document before merging (equivalent to removing index 1 from [a, b, c]).
{
  const result = await runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('c.pdf', c)] });
  const texts = await readPageTexts(result.bytes);
  ok('removing a document: merging the remaining [a, c] gives A1, A2, C1, C2 and no B pages',
    markerOf(texts).join(',') === 'A1,A2,C1,C2' && !texts.join(' ').includes('Marker B1'));
}

// Repeated runs and preservation of the original input bytes.
{
  const first = await runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('c.pdf', c)] });
  const second = await runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('c.pdf', c)] });
  const firstTexts = (await readPageTexts(first.bytes)).join('|');
  const secondTexts = (await readPageTexts(second.bytes)).join('|');
  ok('repeated runs: the same inputs produce the same pages each time', firstTexts === secondTexts && first.pages === second.pages && first.pages === 4);
  ok('repeated runs: the original input buffers are unchanged after merging',
    Buffer.from(a).equals(Buffer.from(aCopy)) && Buffer.from(b).equals(Buffer.from(bCopy)) && Buffer.from(c).equals(Buffer.from(cCopy)));
}

// Empty input and too few files.
{
  const empty = await expectReject(() => runPdfJob('mergePdfs', { files: [] }));
  ok('empty input: no files is rejected before any work with a clear message', empty.code === 'unsupported' && /at least two PDF files/.test(empty.message));
  const single = await expectReject(() => runPdfJob('mergePdfs', { files: [inp('a.pdf', a)] }));
  ok('empty input: one file is rejected because a merge needs at least two', single.code === 'unsupported' && /at least two PDF files/.test(single.message));
}

// Invalid, corrupt and encrypted inputs.
{
  const notPdf = new TextEncoder().encode('this is plain text, not a pdf').buffer as ArrayBuffer;
  const invalid = await expectReject(() => runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('notes.pdf', notPdf)] }));
  ok('invalid input: a non-PDF in the list is rejected and the error names the file',
    invalid.code === 'not-pdf' && invalid.message.includes('"notes.pdf"'));

  const corrupt = new TextEncoder().encode('%PDF-1.4\ngarbage not a real pdf body').buffer as ArrayBuffer;
  const damaged = await expectReject(() => runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('broken.pdf', corrupt)] }));
  ok('corrupt input: a damaged PDF is rejected with a damaged-PDF error naming the file',
    damaged.code === 'damaged' && damaged.message.includes('"broken.pdf"'));

  const encryptedBytes = Uint8Array.from(Buffer.from(ENCRYPTED_PDF_BASE64, 'base64'));
  const encryptedBuffer = encryptedBytes.buffer.slice(encryptedBytes.byteOffset, encryptedBytes.byteOffset + encryptedBytes.byteLength) as ArrayBuffer;
  const locked = await expectReject(() => runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('locked.pdf', encryptedBuffer)] }));
  ok('encrypted input: a password-protected PDF is refused with the encrypted code and a password message',
    locked.code === 'encrypted' && locked.message.includes('"locked.pdf" is password-protected'));
}

// Cancellation: a pre-aborted signal rejects immediately with the aborted error and no progress.
{
  const controller = new AbortController();
  controller.abort();
  const progress: PdfProgress[] = [];
  const cancelled = await expectReject(() => runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('b.pdf', b)] }, {
    signal: controller.signal,
    onProgress: (item) => progress.push(item),
  }));
  ok('cancellation: an aborted signal rejects with the aborted error before any work starts', cancelled.code === 'aborted' && progress.length === 0);

  const mid = new AbortController();
  let caught: unknown = null;
  try {
    await runPdfJob('mergePdfs', { files: [inp('a.pdf', a), inp('b.pdf', b), inp('c.pdf', c)] }, {
      signal: mid.signal,
      onProgress: (item) => { if (item.phase === 'merge') mid.abort(); },
    });
  } catch (error) { caught = error; }
  ok('cancellation: aborting during the merge stops the job and rejects with an abort error (no output is returned)',
    caught !== null && isAbortError(caught));
}

console.log(`\nPDF Bundle tests passed: ${checks} checks.`);
