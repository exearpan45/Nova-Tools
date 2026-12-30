# NOVA Tools — working notes

## Shared PDF engine (complete)
- Pure ops live in `src/utils/pdf/` and run in Node tests; the browser calls them through `src/utils/pdf/client.ts`
  (`runPdfJob`), one worker per job, hard cancel by terminating the worker, main-thread fallback only when
  `Worker` is unavailable.
- `src/utils/pdf/transform.ts`: `mergePdfs`, `editPdfPages` (extract / delete / rotate), `splitPdf`, `imagesToPdf`.
- JPG to PDF honesty: upright JPEG bytes are embedded verbatim; PNG pixels are stored losslessly by pdf-lib
  (the original PNG file is repacked, not copied byte-for-byte) — do not claim "embedded as-is" for PNG.
- Errors that users can fix arrive as `PdfError`; they render in a `role="alert"` box and are not logged to the
  console. Unexpected errors are logged by the worker.
- Result cards: compressor has its own `aria-label="Report"` card; the other worker tools share
  `aria-label="Result report"` with `data-output-bytes`, `data-original-bytes`, `data-verified-pages`.
- PDF Bundle (`/workflows?workflow=wf-pdf-bundle`, `src/pages/WorkflowsPage.tsx`) runs through
  `runPdfJob('mergePdfs')` with real progress, `AbortSignal` cancellation and a verified report. Pure helpers
  (`DEFAULT_MERGE_FILENAME`, `MAX_BUNDLE_FILES = 50`, `normalisePdfOutputName`, `movePdfFile`, `removePdfFile`,
  `appendPdfFiles`, `describeMergeReport`) live in `src/utils/pdf/mergeOptions.ts`. `runPdfJob` detaches input
  ArrayBuffers, so the page reads fresh `file.arrayBuffer()` on every run; never reuse a list item's buffer.
  `mergePdfs` turns a broken page tree into `PdfError('damaged', '"<name>" is damaged or incomplete, so its pages could not be read.')`.
- Tool-selector keys: `[data-smart-drop]` dialog, `[data-pdf-bundle]` workflow panel, `[data-pdf-item="<name>"]`
  list rows, `[data-pipeline-detail]` merge report line, `#nova-astra-panel` Ask NOVA panel.

## Ask NOVA PDF reading
- `src/features/askNova/documents.ts`: `extractPdf(blob)` returns `{ text, pageCount, pagesIndexed, truncated, notice }`.
  Limits: `ASK_NOVA_MAX_CHARS = 180000`, `ASK_NOVA_PDF_MAX_PAGES = 40`. Any truncation is disclosed by
  `documentScopeNote(doc)` ("Partial extraction: … This answer only covers the extracted text, not the whole document.");
  `runNovaAssistant` in `src/features/askNova/assistant.ts` appends that note to non-error document answers.
- `PdfReadError` codes: `empty`, `not-pdf`, `encrypted`, `damaged`, `scanned`, `unreadable`. Scanned PDFs state that
  OCR is not available in this browser build — never claim OCR. Upload errors render in `#nova-astra-panel [role="alert"]`.
- `sentences()` keeps only segments ending in `.!?` or at least 40 characters, so QA fixtures need real sentences
  for `answerFromDocument` to cite them.

## SmartDropZone and file routing
- `src/utils/dropRouting.ts`: `detectDroppedFile` reads the `%PDF-` header asynchronously before trusting name or
  MIME type; `buildDropSuggestions` puts `pdf-merger` first for PDFs (then the other PDF tools, then
  `file-type-detector`, `file-hash-checker`, `file-size-checker`), image or text tools otherwise;
  `describeDetectionBasis` reports the evidence (`header`, `signature`, `text`, `extension`, `browser`, `none`, `error`).
- `src/components/SmartDropZone.tsx`: dialog `[data-smart-drop]` carries `data-kind`, `data-is-pdf`, `data-basis`,
  `data-mismatch-count`, `data-suggestion-slugs`. Six suggestions show first; `[data-action="toggle-suggestions"]`
  reveals the rest. Mis-named PDFs go to `pdf-*` tools as a renamed `<base>.pdf` copy. Escape, backdrop and
  `[aria-label="Close file suggestions"]` close it.

## Image tools
- `src/utils/imageFile.ts` is the shared image-file check: `sniffImageKind` reads real PNG/JPEG/WebP/GIF/BMP/AVIF/SVG headers, `validateImageFile` rejects empty, oversized, renamed and unsupported files before decoding, and `withImageBitmap` closes every ImageBitmap in `finally`. Image tools must validate bytes, not only MIME type or extension.
- Image errors must stay visible when no preview is loaded (the alert sits outside the `imageSrc` block in `src/tools/imageTools.tsx`).
- Crop prefill in `src/tools/novaLabTools.tsx` must read `bitmap.width`/`bitmap.height` before the bitmap closes; React state updaters run after `withImageBitmap` returns.
- The image compressor only keeps an original file unchanged when its real input format matches the selected output format. A format change must still encode.
- `scripts/test-image-file.ts` (`npm run test:image-file`) is part of `npm run build`. Browser QA for `image-compressor` (in `scripts/qa/tool-qa-cases.ts`) first checks that a renamed text file is rejected, then compresses the real PNG sample.

## Verification
- Node suites, all in `npm run build`: `test:pdf-engine`, `test:pdf-ops`, `test:pdf-transform` (30),
  `test:pdf-inspect` (36), `test:pdf-document` (36), `test:pdf-lab` (41), `test:pdf-bundle` (32),
  `test:file-tools` (88), `test:asknova` (168), `test:drop-routing` (46), `test:files` (15 assertions).
- Browser QA suites (all need a fresh build; focused runs must set `QA_REPORT_DIR=/tmp/...` to keep `qa/` untouched):
  `qa:file-tools` (47), `qa:pdf-core` (13), `qa:pdf-compressor` (8), `qa:pdf-inspect` (31), `qa:pdf-document` (42),
  `qa:pdf-lab` (46), `qa:integration` (52 — Ask NOVA uploads, SmartDropZone drops, PDF Bundle merge / cancel /
  recovery / mobile), and the canonical `qa:tools` (331 tools, writes `qa/tool-qa-report.json`).
- `dist/` is build output and is not kept between workspace sessions: run `npx vite build && npx tsx scripts/prerender.ts`
  and start `node scripts/qa-server.mjs` (port 4173) before browser QA.
- Browser byte-level checks (npm scripts `qa:pdf-compressor` 8 checks, `qa:pdf-core` 13 checks,
  `qa:pdf-inspect` 31 checks for Page Counter / Metadata Viewer / Watermark). Build + prerender +
  `node scripts/qa-server.mjs` first, then `QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa/...`
  in the background (takes ~50 s). `qa:pdf-inspect` delays worker postMessage in a test-only init script so
  Cancel is deterministic.
- `npm run lint:browser` (typechecks `scripts/qa/*.ts`) is part of `npm run build`.
- pdf-lib's `EncryptedPDFError` leaves `name === "Error"`; `isEncryptedError` in `engine.ts` matches the message.
  Read-only tools load with `updateMetadata: false` so pdf-lib does not rewrite `/Producer` or `/ModDate`.
- Shell commands stop at 90 s: run browser verifications with `nohup ... > /tmp/x.log 2>&1 &` and poll.
- pdf-lib content streams are `PDFArray` (not a JS array) of `PDFRawStream`; decode with `decodePDFRawStream`.
  `page.drawImage` emits a chain of `cm` matrices applied as `CTM' = M × CTM`.
- Focused QA runs must set `QA_REPORT_DIR=/tmp/...` to keep the canonical `qa/` report untouched.
- Document-level batch (PDF Metadata Editor, PDF Page Comparison, PDF Blank Page Detector):
  engine in `src/utils/pdf/document.ts`; Node tests `npm run test:pdf-document` (36 checks, in `npm run build`);
  browser byte-level checks `npm run qa:pdf-document` (42 checks: pre-fill, real download bytes re-opened with
  pdf-lib, page content streams/CreationDate preserved, comparison diffs vs known truth, blank heuristics,
  Cancel + recovery, 390px mobile). The metadata editor saves via `setKeywords([joined])` and only calls
  `setModificationDate` when asked; comparison text uses pdf.js, geometry/metadata use pdf-lib.
- Browser-test gotchas: tsx injects a `__name` helper into named inner functions, so `page.evaluate`
  callbacks must be plain expressions (no inner `const fn = ...`); a `.pdf`-named text file passes
  Playwright's MIME guess and is rejected by the engine, not the dropzone; `[role="status"]` inside a tool can
  include the output block's sr-only copy announcement, so pick the longest non-empty status text;
  `data-blank-count` lives on the number element, not the result section.
- Consent banner: preset `localStorage.setItem('nova_consent_v1', 'essential')` in the QA context init script or the
  bottom-right banner blocks clicks.
- Playwright role names match substrings: when the PDF Bundle list is empty the dropzone button's name reads
  "Choose or drop at least two PDF files to merge PDFs only…", so `getByRole('button', { name: 'Merge PDFs' })`
  matches it first. Use `exact: true`. Ask NOVA's floating open button is hidden on desktop; use
  `button[aria-label="Open ASTRA"]:visible`.
- `runPdfJob` detaches input ArrayBuffers and pdf.js detaches the `data` buffer it is given: clone with
  `bytes.slice(0)` (or `file.arrayBuffer()` per run) in tests and UI code.
