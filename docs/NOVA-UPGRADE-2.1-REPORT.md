# NOVA Tools 2.1 — Upgrade, Performance and QA Report

Date: 2026-12-22  
Workspace: `/workspace/chats/a9dbb54d7af58262426d2306`  
Live site: https://nova-tools-dun.vercel.app

This report records the changes made in the 2.1 engineering pass. It separates measured results from checks that could not run in this environment.

## A. Audit summary

- Registry: **331 tools** across 14 suites (`kit` 66, `everyday` 51, `calculators` 39, `developer` 37, `student` 32, `image` 27, `pdf` 22, `data` 17, `text` 16, `utility` 6, `design` 5, `security` 5, `web` 5, `writing` 3).
- Existing recorded evidence before this pass: 29 tools browser-tested, 162 tools covered by automated Node tests, 2 awaiting browser file tests, 138 route-verified only. No tool was recorded as broken in that audit.
- This pass inspected routing, startup imports, the 14 suite dispatchers, shared components, file inputs across all tools, API handlers, error boundaries and security helpers.
- Status after this pass: build, registry integrity, routing, title/SEO, prerender, security, converters, NovaKit, Nova Lab, Nova 3.0 and Ask NOVA automated suites pass. Full browser interaction testing for all 331 tools is **not complete** in this environment.

## B. Performance report (measured locally)

| Measure | Before | After |
| --- | ---: | ---: |
| Initial JavaScript preload (gzip) | ~372 kB | **154.9 kB** |
| Initial JavaScript preload (raw) | ~1,244 kB | **~546 kB** |
| Initial CSS (gzip) | not split before | **41.0 kB** |
| Largest entry script | 818 kB `shared` (233.7 kB gzip) | ~327 kB `index` (87.0 kB gzip) |
| React runtime chunk | bundled with all tools | 218.2 kB `react-vendor` (67.4 kB gzip) |
| Tool catalog on startup | full 331-tool records with guides/FAQs | lightweight `toolCatalog.generated.ts` (171 kB source) |
| Per-tool guide copy | loaded with every page | one suite detail chunk on demand (largest ~59 kB raw) |
| PDF engine (`pdf-lib`) | bundled in shared | lazy `pdf-vendor` 178 kB gzip, PDF tools only |
| Ask NOVA bot | imported document/helper code eagerly | separate 45.4 kB gzip chunk, helpers dynamically imported |
| Initial JS reduction | — | **~58% smaller (gzip)** |

Architecture changes:

- `scripts/generate-tool-catalog.ts` generates a deterministic lightweight catalog, per-suite guide chunks and guide summaries from `toolsData.ts`. Vite runs it before every build.
- Homepage, search, sidebar, favorites, workspace, workflows, Ask NOVA and SEO helpers now read the catalog instead of full tool records.
- Suite landing pages, guides, creator page, static pages and tool detail pages are lazy routes. Tool code still loads only through `ToolDispatcher` when a tool route opens.
- Link-intent prefetching warms a route chunk when the pointer or focus lands on a tool link.
- The generic `vendor` group was replaced with an explicit React-only group so unused `dompurify` and QR helpers are no longer preloaded on every page. PDF libraries stay in their own lazy chunk.
- `NovaHelpBot`'s previously ineffective dynamic import was fixed and the remaining document helpers now load on demand.

Live single-run lab measurements (cloud browser, fresh context, no service-worker cache, after deployment):

| Page / viewport | FCP | LCP | CLS | Notes |
| --- | ---: | ---: | ---: | --- |
| Homepage, mobile 390×844 | 184 ms | 572 ms | **0** | Low-performance mode; help bot deferred |
| Homepage, desktop 1280×800 | 360 ms | 1380 ms | **0** | Fresh context; fonts and lazy homepage chunk included |
| Homepage, mobile 432×560 (earlier) | 240 ms | 676 ms | **0** | Verified after footer fix |

Before the footer fix, the same fresh desktop load reported **CLS 0.1838** and mobile **CLS 0.2813**. The cause was the footer becoming visible while the lazy route fallback was on screen, then moving down when the real page replaced the fallback. The footer now stays hidden until the route content is committed.

These are single lab runs from the cloud browser, not Lighthouse field data. Run Lighthouse on desktop and mobile for repeatable scores and INP field data.

## C. Feature report

1. **Universal file dropzones (`FileDropzone`)** — click-to-upload, keyboard focus, drag-and-drop highlight, multiple file support where allowed, type validation, optional size limit, per-file error messages and same-file re-selection. Integrated into Nova 3.0 PDF/metadata/compare/blank-page/sprite/responsive tools, Everyday app-icon/image-metadata/PDF tools, and Nova Lab PDF/image tools. Existing PDF and image upload zones gain drag-and-drop through the repaired global drop handoff.
2. **SmartDropZone repair** — dropped files on a tool page now go into that tool's file input instead of opening the suggestion dialog. Suggestion clicks carry the file into the chosen tool after navigation, validate the tool's `accept` list and explain rejected files. Outside tools, Escape and backdrop close the dialog, overlays respect reduced motion, and no animation loop is used.
3. **Text tools** — added Paragraphs and Speaking time statistics, extracted a tested `analyzeText()` helper, and added Sentence case, PascalCase and CONSTANT_CASE presets to the Case Converter.
4. **Error experience** — centralized `classifyError()` / `describeErrorForUser()` categories (load, memory, permission, parse, cancelled, internal, unknown). Tool error boundaries now show friendly categorized messages without raw errors or component stacks in production. The activity reporter still sends only the route, tool slug and error name; no file content, user text, message or stack is sent.
5. **Low-end device polish** — ToolLayout scroll progress is coalesced into one animation frame.

## D. Bug report

| Bug | Root cause | Fix |
| --- | --- | --- |
| Dropping a file on a tool page opened the suggestion modal instead of loading the file | Global window `drop` handler called `preventDefault()` and always set the smart-drop suggestion file, with no tool handoff | On tool routes the handler finds the tool workspace, validates each file against input `accept`, fills the input through `DataTransfer`, dispatches `input` and `change`, and scrolls to the tool. Local tool drop handlers that call `preventDefault()` are left in control. |
| Suggestion tool opened without the dropped file | Suggestion buttons only navigated; file was discarded | Pending file is delivered to the newly mounted tool input with a bounded retry and a clear message if the input does not appear. |
| `NovaHelpBot` failed typecheck with `currentTool` used before declaration | Initial `chatMode` state referenced a derived value declared below it | Initial state now reads `currentToolBase`; hooks run in stable order. |
| Prerender generated wrong HTML when tool text contained `$` patterns | `String.replace` interpreted `$&`, `$'` and similar in replacement strings | Prerender uses a function replacement; 4 escaping regression tests run in the build. |
| Raw render-error text and component stack could appear to visitors | ErrorBoundary displayed `error.message` and stack directly | Friendly categorized copy; raw stack only in development builds. |
| Text tools lacked paragraph/speaking metrics and several common case formats | Not implemented | Added tested helpers and controls. |

## E. Testing report

Run: `npm run build` (includes catalog generation, typecheck, registry audit, all unit suites, sitemap, vite build, prerender, SEO verification and SEO audit).

| Check | Result |
| --- | --- |
| TypeScript (`tsc --noEmit`) | PASS |
| Registry integrity + premium UI + routing | PASS |
| Titles / guides / prerender escaping | PASS — 412 unique titles; 44 guides; escaping tests |
| File handoff validation (`test:files`) | PASS — 15 assertions |
| Error experience (`test:errors`) | PASS |
| Existing unit suites (PDF ops, image meta, text transforms, codecs, converters, security, existing, math, theme) | PASS |
| Ask NOVA, NovaKit, Nova Lab, Nova 3.0, Everyday smoke | PASS — 136/11/16/15/51 checks respectively |
| Feedback/activity/visuals API tests | PASS, with the pre-existing non-fatal visuals HTTP 500 warning in the local test environment |
| Vite production build + prerender | PASS — 331 tool routes, 86 static routes, 421 HTML files |
| SEO verify + audit | PASS — 412 sitemap URLs with unique titles, descriptions and H1s |
| Production dependency audit (`npm audit --omit=dev`) | PASS — 0 vulnerabilities |
| Local Playwright suite | **BLOCKED locally** — Chromium system libraries missing and cloud browser blocks `127.0.0.1` |
| Live browser checks (fresh cloud browser) | **PASS** — homepage drop modal, suggestion handoff to tool, direct tool drop, shared Dropzone image upload + bad-type rejection, Case Converter presets, Word Counter statistics; no page errors |
| Live smoke (`npm run smoke:live`) | **PASS** — 4 key pages and all 12 footer link targets return the right titles and headings |
| Lighthouse CWV | **NOT MEASURED** — live lab timings above are single-run observations |

## F. Security and privacy notes

- API handlers reviewed: origin allow-list, IP rate limits, input length/format cleaning, and server-only Supabase service-role usage in `api/activity.js`, `api/contact.js`, `api/feedback.js` and `api/ratings.js`.
- No service keys or API secrets are present in frontend code or tracked files; only `.env.example` is tracked.
- File tools process in browser memory; no uploaded file content is sent by the new dropzone or handoff code.
- Client error reports carry no messages, stacks, email addresses or file names.
- Production dependency audit reports zero known vulnerabilities.

## G. Deployment and remaining work

- Git commits pushed to `main`: `6e72fce` (catalog split, file drops, error messages), `0213d2b` (footer hide + low-end bot deferral), `d1f381c` (remove empty crawler footer), `bb923d3` (reveal footer after route content), plus the final report/formatting commit.
- Vercel deployment: **LIVE** — the new bundle and CSS were confirmed on https://nova-tools-dun.vercel.app, including the drag-and-drop handoff, categorized error copy and new text presets.
- Live checks passed: `npm run smoke:live`, fresh-context CLS measurements, and Playwright checks for file drops, modal handoff, FileDropzone validation, word statistics and case presets. No browser page errors were recorded.
- Remaining work:
  - Browser-test the 138 previously route-only tools and record PASS/FAIL evidence per tool.
  - Run Lighthouse on desktop and mobile against production and record FCP/LCP/INP/CLS.
  - PDF encryption/protection, OCR and true PDF-to-image remain out of scope as documented in the 3.0 audit.
  - A Vercel deploy hook or token is not present in this workspace; deployment relies on the connected GitHub push or must be run by the owner.
