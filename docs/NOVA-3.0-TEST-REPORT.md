# NOVA Tools 3.0 — Test Report

Started: 2026-12-18 · Final verification: 2026-12-27

## Final verification summary (2026-12-27)

| Check | Result |
| --- | --- |
| Canonical full browser QA (`npx tsx scripts/qa-tools.ts`, production build in `dist/`, Chromium 156 headless shell, Playwright 1.66.1) | **331 tested · 331 PASS · 0 FAIL · 0 PARTIAL · 0 BLOCKED · 0 NOT TESTED** |
| Functional QA cases (`scripts/qa/tool-qa-cases.ts`) | 332 cases covering 331 unique tool slugs (one duplicated case: `number-base-converter`, see below) |
| Console errors during the full run | 0 across all 331 tools |
| Mobile layout check (375 × 780, horizontal overflow ≤ 2 px) | Pass for all 331 tools |
| `npm run build` (full pipeline incl. all test scripts, prerender, SEO verify, SEO audit) | Pass, exit 0 |
| `npm run lint` (`tsc --noEmit`) | Pass, exit 0 |
| `npm run lint:browser` (`tsc --noEmit -p tsconfig.browser-tests.json`) | Pass, exit 0 |
| `npm run audit:results` | 331 tools, 13 suites, 0 missing input/output patterns, 0 confirmed defects |
| `npm run inventory:refresh` | 331 tools, 331 `VERIFIED — BROWSER TESTED`, 0 automated-only, 0 awaiting, 0 route-verified |
| `npm run audit:seo` | Pass: 412 sitemap URLs, 412 unique titles, 412 unique descriptions, 412 unique H1s, 420 indexable HTML pages, crawlable tool links home 331 / directory 331 |
| `node scripts/verify-seo-build.mjs` | Pass: 412 sitemap URLs with matching prerendered pages and canonicals, robots, sitemap XML, origin; all 421 `.html` files in `dist/` scanned |

The canonical QA outputs are `qa/tool-qa-report.json` and `public/qa/tool-qa-summary.json`.
Both carry the same run timestamp, `2026-12-27T08:08:43.536Z`, and the same counts.

## Canonical browser QA run

- Command: `QA_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/qa-tools.ts`
- Server: `node scripts/qa-server.mjs` serving the production build in `dist/` at `http://127.0.0.1:4173`
- Run window: 2026-12-27 07:59:20 – 08:08:43 UTC (about 9.3 minutes of recorded per-tool time)
- Browser: system Chromium headless shell 156 through Playwright 1.66.1 (no browser download)
- Per-tool checks recorded in the report: `route`, `render`, `interactive`, `console`, `mobile`, `interaction`.
  Every tool has `true` on all six checks.
  - `mobile`: viewport 375 × 780, page horizontal overflow ≤ 2 px.
  - `interaction`: the tool's own case typed real inputs into the real form and asserted the rendered result
    (including real PNG/PDF files where the case has fixtures).
- `commit` in the report is `"unknown"` because this workspace is not a Git repository.

### Run history on 2026-12-27

| Run | Result | Outcome |
| --- | --- | --- |
| First full run (07:31–07:49 UTC) | 331 tested · 325 PASS · 6 FAIL · 0 PARTIAL | Six failures triaged (see below); five were stale QA cases, one (`image-compressor`) exercised only the "already below target" shortcut. All six cases were corrected and passed in focused runs (`/tmp` report dirs, not canonical). |
| Second full run (07:51 UTC) | Interrupted | The workspace restarted while it was running (about 131/331 done, 0 failures); `/tmp` was cleared and the run never wrote a report. No canonical file was touched. |
| **Final full run (07:59–08:08 UTC)** | **331 PASS · 0 FAIL · 0 PARTIAL · 0 NOT TESTED** | Canonical. |

Screenshots from the first run's six failures are kept in
`qa/evidence-superseded/2026-12-27-run1/` with a README. The canonical run had no failures,
so `qa/evidence/` is empty. `scripts/qa-tools.ts` now also deletes a tool's old failure
screenshot when that tool passes (evidence housekeeping only; it does not change any result).

### Results by suite

| Suite | Tools | PASS | FAIL |
| --- | ---: | ---: | ---: |
| kit (NOVA Kit) | 66 | 66 | 0 |
| calculators | 51 | 51 | 0 |
| developer | 41 | 41 | 0 |
| student | 34 | 34 | 0 |
| image | 30 | 30 | 0 |
| text | 27 | 27 | 0 |
| pdf | 25 | 25 | 0 |
| data | 17 | 17 | 0 |
| utility | 16 | 16 | 0 |
| security | 9 | 9 | 0 |
| web | 7 | 7 | 0 |
| design | 5 | 5 | 0 |
| writing | 3 | 3 | 0 |
| **Total** | **331** | **331** | **0** |

### The six cases that failed in the first full run

Each one failed again in isolation with the old case, passed after the case was corrected,
and passed in the final canonical run.

| Tool | Why it failed in run 1 | Fix | Final canonical result |
| --- | --- | --- | --- |
| `image-compressor` | The component processes only when the user presses "Compress Image/Again" and fills a target; the old case expected output right after upload. | Case sets target 1 KB, presses the button, waits for the download; target 1 KB is below the 1.6 KB sample so a real re-encode runs. | PASS — "Target reached: 910.0 B (target 1 KB)…" and download offered |
| `pdf-merger` | The action button is `button[data-action="primary"]` labelled "Merge PDFs"; the old case looked for "Run Operation". | Case presses "Merge PDFs" and waits for the preview iframe and `a[download]`. | PASS — `merged-document.pdf` ready to download |
| `code-playground` | The Console tab now renders a Terminal icon and `Console (N)` badge; the old case matched the exact text `Console`. | Case matches `button[role="tab"]` with text `/Console/`. | PASS — HTML, CSS, inline handler, localStorage and console ran |
| `heading-structure-checker` | `compute()` needs `DOMParser`, so the Node generator recorded the placeholder "Headings are parsed in the browser." instead of the browser output. | `gen-kit-case-data.ts` has a `BROWSER_OUTPUT_OVERRIDES` entry with the real 116-char browser output; the generator now reports a problem if a Node placeholder appears without an override. | PASS — output matched compute() (116 chars) |
| `passphrase-generator` | Random output cannot equal a recorded string. | Generator runs `compute()` 3× and records `variable: { suffix, minLength, maxLength }`; the runner checks the stable suffix and a ±16-char length window. | PASS — 186 chars, stable 129-char suffix matched |
| `pdf-metadata-editor` | The generated `one.pdf` has no metadata, so the editor opens with empty fields; the old case waited for `Old title`. | Case waits for the empty enabled title field, fills title "Quarterly Report" / author "NOVA QA", runs the tool, downloads, and re-reads the PDF with `pdf-lib` to assert title, author and 1 page. | PASS — `one-metadata.pdf` contains title, author and 1 page |

No failure in either run was classified as test-side without reproducing it against the component source.

## Kit/Lab coverage (NOVA Kit + NOVA Lab)

| Group | Tools | QA cases | Result |
| --- | ---: | ---: | --- |
| NOVA Kit (`src/data/novaKitToolsData.ts`, suite `kit`) | 66 | 66 KitRunner cases (default + changed-field variant from `kit-case-data.ts`) | 66 PASS |
| NOVA Lab (`src/data/novaLabToolsData.ts`, real suites) | 96 | 90 KitRunner cases + 6 file-based cases (`pdf-page-numberer`, `pdf-bates-numberer`, `pdf-page-size-report`, `image-crop-tool`, `image-dpi-resizer`, `image-format-converter`) | 96 PASS |
| **Total** | **162** | **162** | **162 PASS · 0 FAIL · 0 PARTIAL · 0 BLOCKED** |

All 162 Kit/Lab tools are covered — no missing case (checked against both registries).
The "238-case Kit/Lab batch" figure from earlier planning is not reproducible from the case
inventory: the files hold 68 + 47 + 47 = 162 Kit/Lab cases (Kit 68, Kit2 44 + 3 PDF file cases,
Kit3 44 + 3 image file cases), which is the verified number reported here.

KitRunner covers 156 tools through `scripts/qa/gen-kit-case-data.ts`
(`npx tsx scripts/qa/gen-kit-case-data.ts` → "156 tools, 66 default-only, 0 problems").
Only `passphrase-generator` is random; it is checked by stable suffix and length window.

## Case-suite composition (332 cases, 331 tools)

| Source | Cases |
| --- | ---: |
| `cases-kit.ts` | 68 |
| `cases-kit2.ts` | 47 (44 KitRunner + 3 PDF file cases) |
| `cases-kit3.ts` | 47 (44 KitRunner + 3 image file cases) |
| `cases-files.ts` | 21 |
| `cases-everyday.ts` | 51 |
| `cases-legacy.ts` | 21 |
| Hand-written base cases in `tool-qa-cases.ts` | 77 |
| **Total** | **332** |

`number-base-converter` appears twice (base cases and `cases-legacy.ts`). It is one
registered tool and two test cases — a test-suite duplication, not an extra tool. All other
331 slugs are unique, and every registered tool has at least one case.

## Product bugs fixed and verified

| Bug | Fix | Verification |
| --- | --- | --- |
| `image-rotate` reported the un-swapped width/height after a 90°/270° rotation (a `swapped` variable was out of scope at the `setProcessedWidth/Height` calls) | `src/tools/imageTools.tsx`: compute `const dimsSwapped = rotation % 180 !== 0;` before the setters and use it | Chromium focused run showed output 240 × 320 px for a 320 × 240 source rotated 90°; `image-rotate` PASS in the final full run |
| SQL formatter output (earlier session) | `src/utils/devCodecs.ts` `formatSql` | `npm run test:dev-codecs` passes in the final build |
| Markdown preview (earlier session) | `src/utils/markdown.ts` | `npm run test:markdown` passes in the final build |
| Data converter precision (earlier session) | `src/utils/dataUnits.ts` | `npm run test:data-units` passes in the final build; `data-converter` PASS in the full run |

## HTML file counts: 420 vs 421 (resolved)

The build prints two different HTML totals. Both are correct; they count different things:

| Report | Count | What it counts |
| --- | ---: | --- |
| `scripts/verify-seo-build.mjs` | 421 | Every `.html` file anywhere in `dist/` (it scans all of them for stale custom-domain references) |
| `scripts/audit-seo.mjs` | 420 | Pages: every `**/index.html`, plus `404.html` and `playground-frame.html` |

The one file in the difference is `dist/google59e2f90a746b25bd.html` (copied from `public/`).
Its entire content is `google-site-verification: google59e2f90a746b25bd.html` — a Google Search
Console site-verification file. It is not an HTML page (no `<html>`, no content, not a route),
it is not in the sitemap, and audit-seo correctly ignores it.

The 420 pages break down as:

- 412 pages listed in `sitemap.xml` (86 prerendered static routes + 331 tool routes, minus the
  `noindex` utility pages, all with matching prerendered files and canonicals);
- 8 pages that intentionally carry `<meta name="robots" content="noindex">` and are excluded
  from the sitemap: `404.html`, `playground-frame.html`, `dashboard/`, `favorites/`, `recent/`,
  `settings/`, `workspace/`, `clipboard-vault/`.

So the sitemap count (412) is not affected, there is no duplicate or fallback page hidden in the
difference, and it is not an SEO problem. No files were changed. The only change is wording:
`verify-seo-build.mjs` now says "all 421 .html files in dist/ verified (indexable pages plus the
Google site-verification file; see docs/NOVA-3.0-TEST-REPORT.md)".

## Build output (final production build, 2026-12-27)

- Registry: 331 tools written to `public/registry/tools.json` (registry `ea960ed59087`).
- Prerendered: 86 static page routes and 331 tool routes with unique SEO metadata; preserved `public/404.html`.
- Sitemap: 412 URLs.
- `verify-seo-build.mjs`: 412 unique titles, 412 unique descriptions, shortest sitemap page 153 words
  (`/developer-lab`); 412 sitemap URLs have matching prerendered pages and canonicals; robots,
  sitemap XML and origin pass; all 421 `.html` files scanned.
- `audit:seo`: 412 sitemap URLs, 420 pages, 412 unique titles, 412 unique descriptions,
  412 unique H1s, shortest page 153 words (`/developer-lab`); crawlable tool links: home 331, directory 331.
- No Vite chunk-size warnings were printed (the previous `shared-*.js` warning is gone; the build now
  emits `index-*.js` at 323 kB / 85 kB gzip, `pdf-*.js` at 330 kB, `pdf-vendor-*.js` at 429 kB / 178 kB gzip
  and `toolFaqs-*.js` at 344 kB / 116 kB gzip as the largest chunks).

### Test scripts that ran inside the final build

`generate:favicons`, `generate:catalog`, `audit:faqs`, `lint`, `audit:registry` (331 entries, integrity checks pass),
`audit:results`, `test:premium`, `test:routing`, `test:titles`, `test:guides`, `test:prerender`, `test:files`,
`test:errors`, `test:pdf-ops`, `test:image-meta`, `test:image-regressions`, `test:text-transforms`,
`test:markdown`, `test:data-units`, `test:dev-codecs`, `test:converters`, `test:security`, `test:existing`,
`test:math`, `test:theme`, `test:reveal`, `test:everyday`, `test:asknova`, `test:kit` (66 tools),
`test:lab` (96 tools), `test:nova3` (11 tools), `test:feedback`, `test:feedback:api`, `test:activity:api`,
`test:discovery`, `test:search`, `test:search2`, `test:visuals:api` — all pass, then `generate:sitemap`,
`vite build`, `prerender`, `verify:seo`, `audit:seo`.

## Local SEO validation scope

The SEO checks above are **local technical validation of the production build** (`dist/`): canonical
URLs, `robots.txt`, sitemap contents, indexability/noindex, titles, descriptions, H1s, Open Graph/Twitter
tags, JSON-LD structured data, internal links and homepage tool links. They do not measure or claim
Google Search Console indexing, crawl status or ranking. The site at `https://nova-tools-dun.vercel.app`
was not re-tested live from this workspace.

## Not done in this verification round

| Check | Status | Reason |
| --- | --- | --- |
| Deployment / live smoke test (`npm run smoke:live`) | Not run | No deployment was requested or allowed; no deploy credentials are available here |
| Google Search Console / real indexing | Not checked | No access to external accounts |
| Visual review of mobile screenshots | Not done | The run measures 375 px horizontal overflow on every tool; it does not take a screenshot per page |
| `npm run test:browser` / `npm run test:kit:browser` (older standalone Playwright suites) | Not run | Superseded for coverage by the canonical `qa:tools` run, where every tool has its own case |
| Invalid-input / reset / copy edge cases for every tool | Partially covered | Each tool has one scripted main-operation case; many also have Node edge-case tests, but edge cases are not scripted for all 331 tools |
| Git commit / push | Not possible | The workspace is not a Git repository |

## Known limits that remain

- **PDF protection/encryption and PDF-to-image** are not built. No encrypted-PDF writer is in the dependency set.
- **Text-preserving PDF compression** removes unused objects but does not recompress embedded images.
- **OCR** is not implemented. Scanned PDFs and images without selectable text are reported honestly.
- **Ask NOVA** has no connected cloud AI model. It uses local deterministic engines and exact text search.
- **Browser QA coverage** is one main-operation case per tool (331 tools, 0 failures, 0 console errors,
  0 mobile overflow). It is not an exhaustive edge-case suite.
- **Production deployment** was not performed in this workspace. The build output is ready for the owner to deploy.

## Earlier session records (2026-12-18 to 2026-12-19)

These records are kept for history. The QA totals written in them (36 PASS / 295 PARTIAL;
394 sitemap URLs; 403 HTML files; 29 browser-tested tools) were superseded by the final
2026-12-27 verification above.

- 2026-12-18: NOVA 3.0 expansion — 11 new tools added, 11 older tools fixed. Preview-browser QA at
  1280 × 900 and 375 × 780 passed for all 22; the Live Code Playground CSP fix was checked on the
  deployed site. `qa/tool-qa-cases.ts` held interaction cases for those tools while the remaining
  tools only had route/render checks (recorded as PARTIAL at the time).
- 2026-12-19: Premium Experience 2.0 — paginated homepage catalogue, grouped sidebar, shared tool
  result components with Copy/Download, mobile drawer. Production build and live checks passed
  on desktop 1440 px and mobile 390 px; `npm run audit:results` added.
- 2026-12-27: every registered tool received its own browser QA case (KitRunner cases generated from
  `compute()` by `scripts/qa/gen-kit-case-data.ts`, hand-written cases for the rest); `image-rotate`
  output-dimension bug fixed; the first full run found six stale cases, which were fixed; the final
  run passed 331 / 331. `npm run inventory:refresh` and `npm run audit:results` now read
  `qa/tool-qa-report.json` directly.
