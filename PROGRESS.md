# NOVA Tools — progress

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
