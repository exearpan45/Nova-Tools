# NOVA Tools — QA report (14 December 2026)

## NOVA 3.0 final browser QA (27 December 2026) — current

- **Canonical run:** 2026-12-27 07:59–08:08 UTC, production build in `dist/` served by `node scripts/qa-server.mjs`, Chromium 156 headless shell (Playwright 1.66.1).
- **Result:** 331 tools tested — **331 PASS, 0 FAIL, 0 PARTIAL, 0 BLOCKED, 0 NOT TESTED**; 0 console errors; route, render, interactive, console, mobile (375 × 780 overflow ≤ 2 px) and interaction checks all true for every tool.
- **Cases:** 332 functional cases in `scripts/qa/tool-qa-cases.ts` covering all 331 unique tool slugs (one duplicated case: `number-base-converter`).
- **Kit/Lab:** 162 of 162 tools verified (66 NOVA Kit + 96 NOVA Lab; 156 KitRunner cases + 6 file-based cases), 0 failures.
- **Six cases fixed from the first full run (325/6):** `image-compressor`, `pdf-merger`, `code-playground`, `heading-structure-checker`, `passphrase-generator`, `pdf-metadata-editor` — all PASS in the canonical run (details in `docs/NOVA-3.0-TEST-REPORT.md`).
- **Reports:** `qa/tool-qa-report.json` and `public/qa/tool-qa-summary.json` share the run timestamp `2026-12-27T08:08:43.536Z`. `inventory.json` and `docs/NOVA-3.0-TOOL-STATUS.md` record 331/331 `VERIFIED — BROWSER TESTED`.
- **SEO (local build validation only):** 412 sitemap URLs; 420 pages (412 sitemap + 8 intentional `noindex` pages); 421 `.html` files in `dist/` (the 420 pages plus `google59e2f90a746b25bd.html`, a Google site-verification file — not a page, not in the sitemap); 412 unique titles, descriptions and H1s; crawlable tool links home 331 / directory 331.
- **Not verified:** production deployment and live-site smoke tests were not run; Google Search Console indexing was not checked. The workspace is not a Git repository.

## NOVA 3.0 browser QA (18 December 2026) — historical, superseded

> **Superseded by the 27 December 2026 run above.** The counts below describe this earlier run only (interaction cases existed for 22 tools; the rest had route/render checks only). The current canonical report is 331 PASS / 0 FAIL / 0 PARTIAL / 0 NOT TESTED.

## NOVA 3.0 browser QA (18 December 2026)

- Registry: 331 tools.
- Browser QA report: 331 tools tested, 36 PASS, 295 PARTIAL, 0 FAIL.
- The 11 new NOVA 3.0 tools and 11 fixed older tools passed their scripted browser interaction at 1280 × 900 and had no horizontal overflow at 375 × 780.
- The Live Code Playground passed on the deployed live site under the production CSP: inline CSS/JS, inline handlers, localStorage, console/errors, complete HTML documents, external CDN CSS/JS, rerun, Stop, restart, Export .HTML and 375 px mobile overflow, with zero CSP or console errors.
- QA cases for the new tools are in `scripts/qa/tool-qa-cases.ts`.
- The preview proxy returned 403 for `manifest.json` and 404 for `/api/feedback` and `/api/activity`; these are static-preview host noise, not tool errors.
- Not done: browser interaction cases for the remaining 138 route-verified tools and the 2 PDF tools awaiting a browser file test.

## Scope of this round

- Tool inventory: 320 tools read from `inventory.json` (65 core tools plus studio, lab, kit and utility tools).
- Tools changed in this round: 62 (8 in batch 1, 4 in batch 2, 7 in batch 3, 10 in batch 4, 24 in batch 5, 9 in batch 6). PDF splitter, PDF page deleter, PDF merger, PDF compressor, PDF page extractor and PDF page rotator (shared component + status messages). Image compressor and image resizer (format, size and error handling).
- Shared code added: `src/utils/pdfSplitPlan.ts` (split plan), `scripts/test-pdf-operations.ts` (unit checks), `npm run test:pdf-ops` (runs in the build).
- Browser QA: local production build, Chromium, real files (4-page PDF, 240 × 160 PNG with transparency).
- Not done in this round: individual redesign of the other 258 tools. Their UI, logic and tests were not changed.

## What changed and why

| Tool | Change | Why it matters |
|---|---|---|
| PDF splitter | Two real modes: one PDF with the selected pages, or one PDF per page. Each split file has its own download button. | Before, "split" only extracted pages into one file, which is not splitting. |
| PDF page deleter | Removes one page, a list or ranges (`1, 3, 5-8`) and refuses to remove every page. | It could remove only one page and gave no range support. |
| PDF merger | Needs at least 2 files, rejects empty or unreadable PDFs, shows page count per file, reports the merged page total. | Bad files could be skipped silently. |
| PDF compressor | Keeps the original file when the new file is not smaller. Reports real before/after sizes. | "Compression" could return a larger file. |
| PDF page extractor / rotator | Same publish path, page counts, clearer result messages, and preview URLs are released. | Avoided memory leaks from old result previews. |
| Image compressor | Keeps the original format by default (PNG stays PNG), returns the original when it is already below the target, states "x% larger" honestly, warns that PNG is lossless. | It used to turn PNG into JPEG by default, losing transparency, and could report a larger file as "saved". |
| Image resizer | Width and height are clamped to 1–20000, aspect lock keeps both values in step, warns when the size is larger than the source. | Empty or zero values could break the canvas. |
| Image tools (shared) | Output dimensions shown, "Reset adjustments" button, real error box, scratch canvas released, preview URL released on close. | Users could not see the result size and errors were hidden. |

## Batch 2 — image tools

| Tool | Change | Why it matters |
|---|---|---|
| Image cropper | Output format choice (PNG, JPEG, WebP), quality check, negative and out-of-bounds checks, result preview, real file names | It always wrote PNG and had no preview. |
| Image DPI resizer | Writes a real PNG pHYs DPI value, caps output at 40 megapixels, rejects DPI above 2400, shows the print size | The old file had no DPI data, so the claim was not true. Huge sizes could crash the browser. |
| Image format converter | White background for JPEG, quality 1–100 check, before/after size, result preview | Transparent areas used to turn black in JPEG. |
| Image metadata viewer | Reads real DPI (PNG pHYs, JPEG JFIF, JPEG EXIF), format from the file signature, aspect ratio, copy and download report, 50 MB limit | It showed only browser data and no DPI. |

Shared code: `src/utils/imageMeta.ts` (PNG DPI writer, DPI reader, aspect ratio) and `scripts/test-image-meta.ts` (7 checks, runs in the build).

## Batch 3 — text tools

| Tool | Change | Why it matters |
|---|---|---|
| Find and Replace | Shows the match count, an "ignore letter case" option, and a clear error for a bad regular expression | A bad pattern used to fail silently and return the input. |
| Remove Duplicate Lines | Options to ignore case, trim lines and drop empty lines; reports removed and kept counts | It only removed exact duplicates and gave no count. |
| Text Sorter | Fair shuffle (Fisher-Yates), case-insensitive A–Z, length ties sorted, drop empty lines, line count | Random sort was biased and empty lines stayed. |
| Text to Slug | Converts accents to plain letters (`Café` → `cafe`) and drops punctuation cleanly | Accented words used to lose letters. |
| Text Reverser | Reverses by code point | Emoji and accented letters used to break. |
| Title Case Converter | Keeps apostrophes inside words and short forms (`don't`, `'n'`) | It produced `Don'T` and `'N'`. |
| Text Cleaner | Removes script and style blocks, decodes HTML entities, normalises spaces, quotes and dashes | Entities such as `&amp;` stayed in the output. |

All text tools now offer a `.txt` download and show a placeholder when the output is empty.

Shared code: `src/utils/textTransforms.ts` and `scripts/test-text-transforms.ts` (14 checks, runs in the build).

## Batch 4 — developer tools

| Tool | Change | Why it matters |
|---|---|---|
| JSON Formatter | Minify and sort-keys options; errors give the line and column | A syntax error used to show a raw engine message. |
| JSON Validator | Says `Valid JSON`, the type and the number of keys instead of echoing the document | It used to return the formatted JSON, which did not answer "is this valid?". |
| JSON Minifier | Uses the shared formatter and the same clear errors | Errors were unclear. |
| Base64, Base64 Encoder, Base64 Decoder | URL-safe option, whitespace and missing padding accepted, clear error for bad characters or binary data | Invalid input threw a cryptic `atob` error. |
| URL Encoder | Option to keep URL structure (`: / ? #`) or encode a component | It always encoded the whole string. |
| URL Decoder | Option to treat `+` as a space; clear error for a broken `%` escape | A bad escape threw "URI malformed". |
| Hash Generator | Empty input shows a hint instead of hashes of empty text; uppercase option; copy all | It silently hashed the empty string. |
| JWT Decoder | Clear error for a malformed token | The error came from the raw parser. |

All dual-pane developer tools can download the output as `.json` or `.txt`.

Shared code: `src/utils/devCodecs.ts` and `scripts/test-dev-codecs.ts` (21 checks, runs in the build).

## Batch 5 — converter tools

| Tool | Change | Why it matters |
|---|---|---|
| CSV to JSON, JSON to CSV | Shared CSV reader and writer. Errors name the line: unclosed quote, text after a closing quote, empty or duplicate header, a row with too many columns. JSON errors give line and column | Bad CSV used to pass through or fail with no detail. |
| YAML to JSON, JSON to YAML | New YAML reader and writer. Reports tabs, `key:value` with no space, duplicate keys, bad indentation, unclosed quotes and flow-list errors, each with a line number. Supports lists of objects, quoted text and `[a, b]` / `{a: 1}` flow forms | The old reader silently accepted some broken YAML. |
| XML to JSON, JSON to XML | New pure XML parser that reports mismatched tags with both lines, unclosed tags, bare `&`, unknown entities, extra roots and bad attribute quotes. JSON to XML now puts all keys inside one root element (old output could have two roots) and has a root-name field | The XML output was not always well-formed. |
| CSV to XML, XML to CSV | Element names are checked (no silent cleanup), headers become safe unique tags, values are escaped, XML is validated before reading, records with no child elements are reported | A bad root name or broken XML gave wrong output or no message. |
| JSON to Markdown table, CSV to Markdown table | Pipes and newlines are escaped, short CSV rows are padded, bad JSON and non-object items get clear errors | Some invalid input produced an empty or wrong table. |
| TSV to CSV, TSV to JSON, JSON to TSV, CSV to fixed width, fixed width to CSV, CSV column picker | Shared parser and writer. Reports unclosed quotes, bad widths, lines wider than the widths, unknown column names (with the available list) and choices that remove every column | Errors were missing or vague. |
| CSV to SQL, JSON to SQL | Table and column names are checked as SQL names instead of silent cleanup. Text is quoted, numbers stay numbers, empty cells become NULL | Unsafe names produced broken SQL without a message. |
| JSON Lines to JSON, JSON to JSON Lines, JSON Schema generator, JSON to TypeScript | Shared JSON reader with line and column errors; names are checked; invalid TypeScript keys are quoted | Some invalid JSON gave a generic message. |
| CSV to HTML table, HTML table to CSV | Validates headers, row widths and the `<table>` element; escapes HTML; pads short rows | Empty or bad HTML gave no message. |

Workshop and Lab result downloads now use the right file extension (`.csv`, `.json`, `.yaml`, `.xml`, `.md`, `.sql`, `.ts`, `.tsv`, `.jsonl`, `.html`).

Shared code: `src/utils/converters.ts` and `scripts/test-converters.ts` (44 checks, runs in the build).

## Batch 6 — security tools

| Tool | Change | Why it matters |
|---|---|---|
| Password generator | Shared generator with uniform random choice, option matching and entropy estimate. Regenerates when options change and disables copy when empty | No entropy feedback; output could be stale after a change. |
| Memorable passphrase | Shared generator on the 64-word list, error state, entropy line | Error messages were missing. |
| Password strength checker | New checker: common-password list, repeated-character and simple-sequence warnings, upper-bound entropy note, pass/fail checklist and empty state | A common password could look safe; guesses were presented as facts. |
| Checksum generator | Empty input shows a hint. The expected hash is validated (64 hex, any case), errors and match states are clear | It hashed empty text and silently compared bad input. |
| Text encrypt / decrypt | Shared AES-GCM helper with validation: empty text, empty passphrase, invalid Base64, short ciphertext, wrong passphrase. Clear error boxes and busy state | Bad ciphertext gave a vague or thrown error. |
| Passphrase generator (Workshop) | Uses the shared generator with secure random numbers (no modulo bias) and reports entropy | Word choice used modulo bias and the list was local to the component. |
| Card number validator | Checks input characters, length, Luhn checksum and brand-specific length rules; explains each failure | Brand lengths were not checked. |
| IBAN validator | Bigger country length table, character checks, length and checksum reasons | A few countries had no length table and errors were vague. |
| Email validator | More checks: repeated dots, domain limits, label lengths, empty labels | Several invalid forms passed. |

Shared code: `src/utils/security.ts` and `scripts/test-security.ts` (28 checks, runs in the build).

## Test results

| Check | Method | Result |
|---|---|---|
| Split 4-page PDF, pages 1, 2, 4 in separate mode | Browser, real file | PASS — 3 files (`page-1.pdf`, `page-2.pdf`, `page-4.pdf`), 1 page each |
| Delete pages 1 and 3 from a 4-page PDF | Browser, real file | PASS — 2 pages remain, valid PDF |
| Merge two 4-page PDFs | Browser, real files | PASS — 8 pages, valid PDF |
| Compress a PDF that cannot get smaller | Browser, real file | PASS — original kept, 4 pages, message says so |
| Extract pages 2–3 | Browser, real file | PASS — one PDF, 2 pages |
| Reject page 9 in a 4-page PDF | Browser | PASS — `Page range "9" is outside the document (1-4).`, no result produced |
| Rotate page 2 of 4 | Browser, real file | PASS — `Rotated 1 of 4 page(s) by 90°` |
| Compress a PNG already below target | Browser, real file | PASS — original returned: PNG 240 × 160, alpha kept |
| Resize PNG to width 120 with aspect lock | Browser, real file | PASS — output 120 × 80 PNG, alpha kept |
| Split plan unit checks | `npm run test:pdf-ops` | PASS — 5 checks |
| Production build | `npm run build` | PASS — lint, registry audit, routing, titles, guides, PDF ops, all tool tests, SEO verify (393 HTML files) |
| Type check | `tsc --noEmit` | PASS |
| Console errors on 6 PDF/image tool pages | Browser | PASS — none |
| Crop 240 × 160 PNG to 100 × 50 at (20, 30) | Browser, real file | PASS — PNG 100 × 50, transparency kept |
| Crop box outside the image | Browser | PASS — clear error, no download offered |
| Print size 2 inches at 300 DPI | Browser, real file | PASS — PNG 600 × 400, density 300 |
| Convert transparent PNG to JPEG | Browser, real file | PASS — JPEG 240 × 160, corner pixel light blue (138, 187, 227), not black |
| Read metadata of a PNG | Browser, real file | PASS — PNG, 240 × 160, 3:2, 25.4 DPI from pHYs |
| Image metadata unit checks | `npm run test:image-meta` | PASS — 7 checks |
| Find and replace, ignore case | Browser | PASS — `Cat cat CAT` → `fox fox fox`, status `3 matches replaced` |
| Invalid regex in find and replace | Browser | PASS — clear error, output unchanged |
| Remove duplicates with all options | Browser | PASS — `One/one/blank/Two/One` → `One\nTwo`, `3 duplicate lines removed` |
| Slug with accents | Browser | PASS — `Café déjà vu: 100% ready!` → `cafe-deja-vu-100-ready` |
| Title case with apostrophes | Browser | PASS — `Don't Stop The Rock 'n' Roll` |
| Reverse with emoji | Browser | PASS — `aé😀b` → `b😀éa` |
| Sort A–Z, drop empty lines, download | Browser + file check | PASS — `Apple/banana/cherry`, `.txt` file has the same 3 lines |
| Text transform unit checks | `npm run test:text-transforms` | PASS — 14 checks |
| JSON format, sort keys, error position | Browser | PASS — sorted output; `Invalid JSON at line 3, column 8` |
| JSON validator summary | Browser | PASS — `Valid JSON / object / 2 top-level keys` |
| Base64 Unicode and URL-safe | Browser | PASS — `Café 😀` → `Q2Fmw6kg8J+YgA==`, URL-safe `Q2Fmw6kg8J-YgA` |
| Base64 invalid input | Browser | PASS — clear error naming the allowed characters |
| URL encode component vs full | Browser | PASS — `a%2Fb%20c` and `a/b%20c` |
| URL decode broken escape | Browser | PASS — `Invalid percent escape at character 4` |
| Hash of `abc` | Browser | PASS — SHA-256 and SHA-1 match the standard digests; uppercase option works |
| Hash with empty input | Browser | PASS — hint shown, no hashes |
| JWT malformed token | Browser | PASS — clear format error |
| Developer codec unit checks | `npm run test:dev-codecs` | PASS — 21 checks |
| YAML round-trip and errors | Browser | PASS — nested YAML to JSON; tab error names line 2; JSON to YAML quotes `"a: b"` and `"true"`; bad JSON error has line and column |
| CSV and XML round-trips | Browser | PASS — `Pen & ink` → `Pen &amp; ink` → `Pen & ink`; bad root name and mismatched tag errors shown |
| XML to JSON and JSON to XML | Browser | PASS — attributes as `@id`, repeated tags as arrays; output wrapped in one `data` root; bad root name error |
| Markdown tables | Browser | PASS — pipe escaped as `\|`; bad JSON and CSV rows with commas handled |
| CSV row errors | Browser | PASS — `Data row 1 has 3 columns, but the header has 2`, unclosed quote line 2 |
| SQL, picker, fixed width, HTML errors | Browser | PASS — bad table name, unknown column with available list, widths too small, no `<table>` |
| Converter unit checks | `npm run test:converters` | PASS — 44 checks |
| Security unit checks | `npm run test:security` | PASS — 28 checks (SHA-256, AES round-trip, wrong passphrase, card, IBAN, email, password strength) |

## Ask NOVA 2.0 upgrade

| Check | Method | Result |
| --- | --- | --- |
| Ask NOVA unit and integration checks | `npm run test:asknova` | PASS — 76 checks (calculus, statistics, context follow-ups, DOCX/XLSX/ZIP parsing, page-range summary, keyword count, intent detection, backup/restore) |
| Percentage and context follow-up | Browser on preview | PASS — `15% of 800` → `120`; `multiply it by 3` → `Using the previous result 120: 360` |
| Statistics question | Browser on preview | PASS — mean 5.1667, median 4.5, mode 4 for `2, 4, 4, 5, 7, 9` |
| Polynomial derivative | Browser on preview | PASS — derivative of `3x^3 - 2x + 5` shown as `9x^2 - 2` with term-by-term steps |
| Definite integral and validation | Browser on preview | PASS — `integrate x^2 from 0 to 3` → `Integral ≈ 9` with two-estimate verification; missing limits gives a clear error |
| TXT document actions | Browser on preview | PASS — upload `report.txt`; `Summarize pages 1-2` lists both pages; `Compare page 1 and page 2`; `How many times does Arpan appear?` → 2 occurrences on page 2 |
| XLSX upload and summary | Browser on preview | PASS — upload `scores.xlsx`; summary shows real cells `Name Score Asha 91` |
| PDF page question | Browser on preview | PASS — upload 2-page PDF; `What is on page 2?` returns the real page 2 text |
| Answer download | Browser on preview | PASS — downloaded `nova-answer-2026-12-16.md` |
| Backup export, bad import, good import | Browser on preview | PASS — export downloaded; wrong-app file shows `This file was not exported by Ask NOVA`; valid file shows `Imported 1 conversation(s). Your existing conversations are kept.` |
| History restore and mobile layout | Browser on preview | PASS — chat restored after reload; at 390 × 844 the widget is 366 px wide and fits the viewport |

## Ask NOVA 3.0 upgrade

| Check | Method | Result |
| --- | --- | --- |
| Ask NOVA unit and integration checks | `npm run test:asknova` | PASS — 136 checks (symbolic polynomial antiderivatives verified by differentiation, extended maths, dataset analysis and CSV export, static code review/documentation, routing, GST follow-up) |
| Build with all suites | `npm run build` | PASS — Ask NOVA 136 checks, all other suites, SEO verification |
| Antiderivative and limit | Browser on preview | PASS — `integrate 3x^2 + 2x - 5` → `Antiderivative: x^3 + x^2 - 5x + C` with check; `limit of (x^2 - 1)/(x - 1) as x -> 1` → `Limit ≈ 2` with both-side steps and numeric estimate note |
| Linear system, matrix, complex, probability, geometry | Browser on preview | PASS — `Solve 2x + 3y = 7 and x - y = 1` → `x = 2, y = 1` with substitution check; `determinant of [[2, 1], [5, 3]]` → `1`; `complex: (3 + 4i) * (1 - 2i)` → `11 − 2i`; `probability of exactly 2 heads in 3 coin tosses` → `0.375 (37.5%)`; `distance between (0, 0) and (3, 4)` → `5` |
| GST context follow-up | Browser on preview | PASS — `15% of 800` → `120`; `Add 18% GST to that` → tax `₹21.60`, total `₹141.60`; `What is 10% of that` uses the new total → `14.16` (before this upgrade these added the raw number or used the wrong value) |
| Code review and documentation outline | Browser on preview, Developer mode | PASS — `Review this code: function add(a, b) { var sum = a == b; console.log(sum); return sum; }` → `Code review — JavaScript (static)`, 3 line 1 findings (Uses var, Loose equality comparison, Debug output) and the no-execution note; `Document this code: def add(a, b): ...` → `CODE DOCUMENTATION — PYTHON` with `add(a, b)` and static limits |
| Dataset analysis and column errors | Browser on preview, Documents mode, real `scores.csv` | PASS — `Analyze this dataset` → `4 data row(s) × 3 column(s)` with types, fill counts, distinct counts and Score min/max/mean; `average of column Score` → `85.666667` from 3 numeric values with 1 skipped; `average of column Missing` → error listing `Name, Score, Team` |
| CSV export | Browser on preview, real `scores.csv` | PASS — `Export table as CSV` shows a `scores.csv` download; fetched blob content has the header and all 4 data rows, including the empty Score cell |

## Desktop and mobile QA

- Desktop (1366 × 900) and mobile (390 × 844) on the live site: PDF Splitter, PDF Page Deleter, Image Compressor and Image Resizer open, show the right tab title, and have no sideways scroll.
- Mobile splitter: file list, page count and both split modes are visible and reachable.
- Live downloads checked in Node: `page-removed.pdf` has 2 pages, a split file has 1 page, the compressed image is PNG 240 × 160 with transparency.
- Live smoke check (`npm run smoke:live`): PASS — 4 key pages and all 12 footer link targets.

## Known limitations

1. **PDF protection/encryption and PDF-to-image are not built.** No such tool exists in the repository, and adding encrypted-PDF writing needs a different library. Not faked.
2. **PDF page reordering does not exist as a tool.** Only file order in the merger can be changed.
3. **Text-preserving compression is limited.** It removes unused objects, but it cannot recompress embedded images. Scanned PDFs need rasterize mode, which caps at 80 pages and removes selectable text.
4. **No background removal, OCR or animated-image tools.** Their backends do not exist.
5. **Remaining 258 tools were not individually upgraded.** This round covered the PDF, image, text, developer, converter and security repairs plus the shared helpers.
6. **Vercel dashboard status is not readable** without a token. Deployment was checked from the live site.
7. **Ask NOVA has no connected cloud AI model.** General knowledge, translation, open-ended writing and arbitrary code generation are refused with an honest message, not faked. Answers come from local deterministic engines and exact text search.
8. **Image OCR depends on the browser.** Text detection uses the browser `TextDetector` API when it exists (such as Chrome). NOVA does not describe objects, diagrams or charts and says so.
9. **Spreadsheet and document limits.** XLSX reads the first worksheet only, does not calculate formulas, and old `.xls` is not supported. DOCX reads paragraph text, not images or layout. PDF text indexing is capped at 40 pages.
10. **Calculus and maths scope.** Derivatives and indefinite antiderivatives cover polynomials in `x` only; every antiderivative is verified by differentiation and gets `+ C`. Limits are two-sided numeric estimates at finite points, not symbolic proofs. Matrices are up to 4 × 4; linear systems have 2–3 variables and linear equations. Probability covers single-die events, binomial cases, combinations and permutations. Unsupported questions get an honest limit message.
11. **Code is never executed.** Ask NOVA detects common languages, reviews, explains and outlines code with local static pattern rules. It does not run untrusted code, prove correctness or replace a compiler.
12. **Dataset and document limits.** Dataset actions use rows extracted from CSV, XLSX (first sheet), JSON object arrays and tab or pipe tables in text. Preview shows limited rows; CSV export uses all extracted rows. Formula cells in XLSX are not recalculated and old `.xls` is not supported.

## NOVA 3.0 existing-tool upgrade QA (2026-12-18)

Ran against the production build in the preview browser at 1280 × 900 and 375 × 780. All 11 fixed tools passed the main interaction and had no horizontal overflow.

| Tool | QA result |
| --- | --- |
| Roman Numeral Converter | PASS — `IIII` rejected with a message that suggests `IV`; `MMXXVI` returns 2026 |
| Number Base Converter | PASS — 255 returns `11111111`, `377` and `FF`; copy buttons shown |
| Age Calculator | PASS — 2000-01-15 to 2026-01-15 gives 26 years, 0 months, 0 days |
| Date Difference Calculator | PASS — 2026-01-01 to 2026-01-08 gives 7 total days and 5 business days |
| UUID Generator | PASS — Re-Generate button creates five new UUIDv4 values |
| CSV Viewer | PASS — pasted CSV with quoted comma and escaped quotes stays in two cells |
| Live Contrast Checker | PASS — `#fff` on `#000` gives 21:1; `#12` shows a clear error |
| Meta Tags Generator | PASS — quotes, `&`, `<` and `>` are escaped in generated HTML |
| Robots.txt Generator | PASS — `admin` becomes `Disallow: /admin` and the sitemap line stays |
| User Agent Parser | PASS — Chrome 120 / Windows 10 or 11 / Blink identified from the pasted string |
| Timestamp Converter | PASS — 13-digit value read as milliseconds; local date converts back to epoch |

QA report: 331 tools, 35 PASS, 296 PARTIAL, 0 FAIL. Inventory: 28 browser-tested, 162 automated-tested, 2 awaiting browser tests, 139 route-verified. Full `npm run qa:tools` was not run because local Chromium lacks system libraries; the preview browser was used instead.

Remaining gaps: 139 route-verified tools still need individual functional tests and browser interaction cases. The 2 PDF tools (`pdf-splitter`, `pdf-page-extractor`) still need a browser file pass.
