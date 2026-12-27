# NOVA Tools — progress

## NOVA 3.0 final verification — release candidate (2026-12-27)

### Verified results

| Check | Result |
| --- | --- |
| Registered tools | 331 across 13 suites (registry `ea960ed59087`) |
| Functional QA cases | 332 (331 unique tool slugs; `number-base-converter` has a duplicate case) |
| Canonical full browser QA (`scripts/qa-tools.ts`, Chromium 156, production build) | **331 tested · 331 PASS · 0 FAIL · 0 PARTIAL · 0 BLOCKED · 0 NOT TESTED**, 0 console errors |
| Kit/Lab | 162 of 162 (66 NOVA Kit + 96 NOVA Lab; 156 KitRunner + 6 file cases) PASS |
| `npm run audit:results` | 331 tools, 13 suites, 0 defects, 331 QA PASS |
| `npm run inventory:refresh` | 331 tools, 331 `VERIFIED — BROWSER TESTED` |
| `npm run build` (final, after all script edits) | Exit 0 — all test scripts, prerender, SEO verify and SEO audit pass |
| `npm run lint` / `npm run lint:browser` | Pass (exit 0) |
| SEO (local build) | 412 sitemap URLs, 420 pages, 421 `.html` files (incl. Google verification file), 412 unique titles/descriptions/H1s, crawlable links home 331 / directory 331 |

Run window 2026-12-27 07:59:20–08:08:43 UTC; reports `qa/tool-qa-report.json` and `public/qa/tool-qa-summary.json` share the timestamp `2026-12-27T08:08:43.536Z`. Full details: `docs/NOVA-3.0-TEST-REPORT.md`.

### Changes in this verification round

- Fixed the `image-rotate` output width/height readout (`src/tools/imageTools.tsx`, 90°/270° swap).
- Added one browser QA case per registered tool: KitRunner cases generated from `compute()` by `scripts/qa/gen-kit-case-data.ts` (deterministic replay; random `passphrase-generator` checked by stable suffix + length window; browser-only `heading-structure-checker` output overridden explicitly), hand-written cases for the rest.
- Triaged and fixed the six cases that failed the first full run — all were stale test cases, not product defects.
- `scripts/update-inventory.ts` now reads `qa/tool-qa-report.json` and writes both `inventory.json` and `docs/NOVA-3.0-TOOL-STATUS.md`.
- `scripts/qa-tools.ts` removes a tool's stale failure screenshot when it passes; first-run failure screenshots are archived in `qa/evidence-superseded/2026-12-27-run1/`.
- `scripts/verify-seo-build.mjs` wording now distinguishes all `.html` files (421) from indexable pages (420).

### Not done (unchanged limits)

- No production deployment, no Git commit/push (workspace is not a Git repository), no Supabase/Google changes, no Google Search Console indexing check.
- QA is one scripted main-operation case per tool plus the Node regression scripts; it is not an exhaustive edge-case suite.

## Batch 2 of the platform programme — NOVA Lab (2026-12-11)

### Added: 96 working tools

- Registry: `src/data/novaLabToolsData.ts`. Engine: `src/tools/novaLabTools.tsx`.
- PDF (9): page numberer, Bates numberer, page-size report, numbering preview, print margins, booklet order, page scale, pages per sheet, bleed size.
- Image (10): cropper, DPI resizer, format converter, DPI calculator, print size, megapixels, crop ratio, screen PPI, contain/cover fit, batch size planner.
- Converters (24): YAML, JSON, CSV, XML, SQL, Markdown, HTML, INI, properties, JSON Lines, JSON Schema, TypeScript, fixed width, TSV and column picking.
- Education (24): GPA, grade scale, CGPA, attendance, pass marks, final score, percentile, z-score, study planner, reading time, projections, curves and test scoring.
- Business (29): margin, markup, tax, discount, invoice, late fee, commission, payroll, depreciation, loans, NPV, future and present value, rental yield, CAC, LTV, churn, conversion, ROAS, EOQ, reorder point, turnover, runway and unit price.
- No new dependency. PDF work uses the existing pdf-lib; image work uses the canvas.
- Each tool keeps its real suite, so the public suite counts and the admin registry stay correct.

### Verification that ran

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| Registry audit | Pass — 320 entries, unique IDs and slugs |
| `npm run test:lab` | Pass — 16 checks, 90 compute cases, 96 server renders, PDF stamp and page-size tests |
| `npm run test:kit` | Pass — 11 checks, 66 tools |
| `npm run build` | Pass — 320 tool routes, 376 sitemap URLs, 385 HTML files |
| SEO verifier | Pass |

### Not done in this batch

- The admin panel addendum (17 sections) is not started. The existing admin still reads the generated registry.
- The 96 new tools were checked by tests and the build. A browser pass covered the Workshop suite; the Lab file tools were checked in the browser separately.

## Batch 1 of the platform programme — NOVA Workshop (2026-12-11)

### Audit

- Stack: React 19, Vite 8, TypeScript, Tailwind 4. No server database in the public repo. Supabase is used by `nova-tools-admin`, not the public site.
- Before this batch: 158 tools, 13 suites, 20 guides, 213 sitemap URLs.
- The public catalogue is generated from `src/data/toolsData.ts` plus `everydayToolsData.ts`; the admin reads `public/registry/tools.json`.
- Hardcoded count fixed: the Tools directory now reads `SUITE_LIST.length` instead of "12 suites".
- The SEO build verifier reads the tool data files, so new registry files must be added to its expected-slug list. It now includes `novaKitToolsData.ts`.
- Root `tsconfig.json` no longer type-checks `nova-tools-admin`: the admin is a separate package with its own dependencies and tsconfig.

### Added: 66 working tools in a new NOVA Workshop suite

- Registry: `src/data/novaKitToolsData.ts`.
- Engine and UI: `src/tools/novaKitTools.tsx`. Each tool has its own compute function; the shared panel adds run, reset, copy, download, live results, visible error messages and example defaults.
- Groups: 13 text tools, 19 developer and web tools, 8 encoding and colour converters, 5 date and time tools, 11 money and everyday calculators, 4 security checkers and 2 format helpers.
- Examples: identifier case conversion, HTML minify, XML and JSON conversion, query strings, cron preview, CSS specificity, MIME lookup, RFC 4648 Base32, Bitcoin Base58, Unicode escapes, CSV and Markdown tables, WCAG contrast, colour shades, PX and REM, aspect ratio, ISO week numbers, time-zone conversion, tip and salary splits, CAGR, ROI, break-even, inflation, savings goals, standard deviation, running pace, electricity cost, passphrases, Luhn card checks, IBAN mod-97 and email syntax.
- Suite landing page: `/workshop-tools`, with FAQ structured data and crawlable tool links.
- No new dependency. All work runs in the browser.

### Verification that ran

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| Registry audit | Pass — 224 entries, 224 unique IDs and slugs |
| `npm run test:kit` | Pass — 11 checks, 66 tools, 66 server renders |
| Existing tests (routing, math, theme, everyday, Ask NOVA) | Pass inside the build |
| `npm run build` | Pass |
| Prerendered tool routes | 224 |
| SEO verifier | Pass — 280 sitemap URLs, 289 HTML files, canonicals and schema |

### Browser pass (2026-12-11, after the first commit)

A real Chromium pass ran over all 66 Workshop tools on the local dev host.

- 66 of 66 pages loaded, showed their own heading, and produced output from the default example values when **Run tool** was pressed.
- No tool showed a result before Run was pressed, and no tool recalculated while text or numbers were typed. The old live-run effect was removed from `src/tools/novaKitTools.tsx`; changing a value now clears the previous result.
- Copy, Download and Reset were checked on a sample across the groups (`cron-expression-helper`, `base32-encoder`, `tip-calculator`): the Copy button confirms, the download file is named after the tool, and Reset clears the result.
- Bad input shows a readable error message (checked on the cron helper and the tip calculator with a negative value).
- The cron page at a 390 px width did not scroll sideways. Desktop and mobile screenshots were reviewed.
- No page errors were raised by the Workshop pages.

### Not verified

- The live Vercel site still serves the previous release until this commit is deployed. Production pages are checked after the push.
- The browser pass ran on the local dev build. The repeatable script is `scripts/test-novakit-browser.ts` (`npm run test:kit:browser`), but this machine has no Chromium system libraries, so the local script itself was executed through the cloud browser instead of the CLI.

### Limits that remain

- The PRD target is 320 tools. This batch reaches 224. It does not claim 320.
- The batch does not include the full visual redesign, new studios, a new global search or a ZIP package.
- No paid API, model or service was added.

### Next batch (in PRD order)

1. 96 more genuinely distinct tools, mainly PDF page numbering, image DPI and crop, file converters, education and business utilities. Do not duplicate existing handlers.
2. Full visual pass on the home page, tool page and mobile navigation, then a visual review in a browser.
3. Studio grouping and workflow presets that reuse this suite.
4. Owner-login check of the admin count (224) and activation workflow.
5. Final ZIP and a refreshed README and tool-health report.

## Ask NOVA 2.0 — four features (2026-12-10)

- [x] Audited existing Ask NOVA: local rule-based retrieval in `src/components/NovaHelpBot.tsx`; no AI endpoint or model configured (`GEMINI_API_KEY` is listed but unused).
- [x] Safe maths parser `src/features/askNova/math.ts`: no `eval`, precedence, functions, factorial, percent, modulo, division-by-zero guard.
- [x] `src/features/askNova/assistant.ts`: GST, EMI, interest, discount, percentage change, equations, units, dates, text, JSON/regex/error help, live-registry routing, conversation context, NOVA Flow with carried results and kept outputs.
- [x] `src/features/askNova/documents.ts`: PDF (pdfjs, 40 pages), TXT, MD, CSV, JSON and DOCX (zip reader, `DecompressionStream`); 10 MB limit; extractive summary, key points, Q&A, table extraction.
- [x] `src/features/askNova/RichText.tsx`: code blocks with copy buttons, markdown tables and inline formatting.
- [x] `NovaHelpBot.tsx` upgraded: mode chips, multiline input (Enter / Shift+Enter), upload, copy/regenerate/stop, timestamps, localStorage conversations with new, rename, delete, history; tool guide tabs preserved.
- [x] `scripts/test-asknova.ts` added to the build: 36 checks pass.
- [x] `npx tsc --noEmit` and `npm run build` pass (158 tool routes, 213 sitemap URLs, SEO verify).
- [x] Local browser check: GST, NOVA Flow discount→GST, Developer JSON with copy button, CSV upload, summary and table extraction.
- [x] Live deployment verified: `0b6efa0` on production; EMI for ₹5,00,000 at 8.5% for 20 years gives ₹4,339.12 for 240 months.

### Limits (honest)

- No language model is connected: free-form writing, translation, code generation and general knowledge are not available. Ask NOVA says so and offers local alternatives.
- Documents are processed in the browser only; nothing is uploaded. Scanned PDFs without selectable text need OCR and are rejected with a message.
- Flow steps run only capabilities that exist locally; a failed step is marked failed and earlier outputs stay.

## NOVA Tools / NOVA Admin sync — progress

## Chosen architecture

- **Source of truth:** `src/data/toolsData.ts` (`TOOLS_DATA`) plus `src/data/everydayToolsData.ts`.
- **Published catalogue:** `generate-tool-registry.ts` writes `public/registry/tools.json` during the build.
  It has 158 tools, 13 suites, 20 guides, unique IDs, per-tool `version` hashes and a stable `registryVersion`.
- **Endpoint:** `https://nova-tools-dun.vercel.app/registry/tools.json` — static JSON, CORS `*`, `must-revalidate`.
- **Admin:** `nova-tools-admin/server/novaSource.ts` fetches this JSON. It no longer parses TypeScript.
- **Realtime:** no websocket. The admin loads on open, on tab focus, and polls every 60 seconds.
  This is near-live, not instant.
- **Operational fields:** activation, visibility and featured stay in `admin_tool_overrides` (Supabase or local SQLite).
  The public site reads them from `/api/tool-overrides`.
- **Conflict rule:** public metadata always wins. Pending admin metadata is returned as `pendingPatch`, not applied.
  Publishing metadata still requires a GitHub commit from the admin.
- **Caching:** admin server snapshot 60 s; browser poll 60 s; registry HTTP is revalidated.

## Status

- [x] Audited both repositories.
- [x] Cause: admin parsed only `RAW_TOOLS_DATA` (107 tools); the 51 everyday tools are in another file.
- [x] Main registry generator, build step, headers and stable version.
- [x] Main build passes: 158 routes, 213 sitemap URLs, SEO verify.
- [x] Main deployed: commit `73e4a00`; live registry has 158 tools and 158 unique IDs.
- [x] Admin reads the registry, 60 s cache, polling, last-sync label, error retry, no duplicate in-flight request.
- [x] Admin merge no longer lets pending metadata overwrite public metadata.
- [x] Admin `tsc --noEmit`, `vite build` and 17 tests pass.
- [x] Registry change test: 158 → add 159 → rename/category/description updated → remove 158, no duplicates.
- [x] Admin commit `262ff27` ready locally.
- [x] Admin deployed: commit `97bca10`; deploy trigger `14c51e3`.
- [x] Production admin Tools page serves the registry label, last-sync time and 60 s refresh.
- [ ] Owner-login UI check of the 158 count and activation workflow.

## Test data

Test tool `sync-test-tool` was used only against a local mock registry and then removed.
Nothing was added to the production registry.
