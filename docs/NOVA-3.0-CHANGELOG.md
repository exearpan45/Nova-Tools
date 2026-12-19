# NOVA Tools 3.0 — Changelog

## 2026-12-19 — Premium Experience 2.0

### Changed

- **Homepage Live Catalogue:** replaced the collection carousel with a registry-driven, paginated catalogue (16 tools per page, 21 pages for 331 tools). Cards show the tool number, name, description, category, icon and open indicator. Added working previous/next arrows, numbered pages, arrow-key navigation, search, category chips with horizontal mobile scrolling, pause/resume rotation and reduced-motion handling.
- **Global sidebar:** organised navigation into MAIN, PRODUCTIVITY, STUDIOS & HUBS, UTILITIES and ACCOUNT & SUPPORT from one shared registry. Every legacy utility destination is kept (34 links in total), with added Help & Contact and About NOVA entries. Collapse/expand (256 px ↔ 80 px), tooltips, accessible labels and active states were rebuilt.
- **Sidebar local-processing card:** now reads the live registry and shows `100% Local Processing`, `331 of 331 registered tools run fully in your browser`, a meter and a note about tools that use external services. The collapsed state keeps the summary in its tooltip and screen-reader text.
- **Mobile navigation:** added an accessible drawer (`role="dialog"`, overlay, focus trap, Escape close, scroll lock, focus restore) opened from the header menu button; the six-action bottom dock remains.
- **Shared tool result system:** added `ToolResultContainer`, `ToolResultHeader`, `ToolResultStatus`, `ToolResultPreview`, `ToolResultActions`, `ToolResultMetadata`, `ToolResultEmptyState`, `ToolResultError`, `ToolResultLoading` and `ToolResultFeedback`, plus copy/download helpers. Common output helpers and dispatcher loading/error states use the shared components; bespoke tool outputs keep their markup and receive the shared result surface and tokens.
- **Design tokens:** added `src/styles/nova-premium.css` for result surfaces, catalogue cards, sidebar, drawer and metadata styling without replacing the existing theme.
- **Hero mini catalogue:** dot indicators now track the active page instead of only the first five pages.

### Added

- `scripts/audit-tool-results.mjs` (`npm run audit:results`) and `qa/tool-audit-2.0.json` / `docs/NOVA-3.0-tool-audit.md`: 331 tools across 14 suites, 331 with a detected input pattern and output pattern, 0 flagged for review.
- `scripts/test-premium-ui.ts` (`npm run test:premium`): pagination, navigation registry and shared-component export checks.
- Premium before/after screenshots in `qa/screenshots/`.

### Fixed

- `npm run audit:results` now generates `public/registry/tools.json` first through `preaudit:results`; clean CI and Vercel installs no longer fail on the git-ignored registry file.

### Verification

- `npm run build` passes in a clean CI-style clone on Node 22.24.0 and in the workspace on Node 24.22.1: lint, registry audit, result audit, premium checks and all existing test suites pass; 331 tool routes and 394 sitemap URLs are prerendered and verified.
- Live production checks on `https://nova-tools-dun.vercel.app/` passed on desktop 1440 px and mobile 390 px: catalogue pagination, last page (11 cards), search, PDF category filter and reset, sidebar 34 links, collapse/expand and tooltip, local card accuracy, mobile drawer modal/focus/Escape, no horizontal overflow and zero app console errors.
- Live tool result check on `/tools/sentence-case-converter`: shared result rendered with `Ready` status, metadata and Copy/Download; Copy set the real clipboard and showed `Copied`, and Download produced `nova-sentence-case.txt`.
- Deployed to Vercel from commits `bf9c55d` and `7f01e26` on `main`; Vercel reported deployment success for `7f01e26`.

### Limits

- Existing tool QA remains **36 PASS, 295 PARTIAL, 0 FAIL**. The 295 PARTIAL tools have route/basic-render coverage but still need full per-tool input → output → copy/download browser verification; they are not confirmed bugs.
- The 331-tool audit is a registry mapping and file-level pattern scan. Shared result components directly cover the common output helpers (62 tools in the audit count); bespoke tools keep their own React result code with the shared styling layer.
- Full local `npm run qa:tools` / Playwright CLI runs remain unavailable in this VM because Chromium system libraries cannot be installed; browser checks used Freebuff's preview browser.

## 2026-12-18 — Live Code Playground CSP fix

### Fixed

- **Live Code Playground:** preview now works on the production CSP. The old preview assigned user HTML with `innerHTML`, which the production Trusted Types policy blocked, and it used a blob URL whose document inherited the strict site CSP. The preview now builds the document as text without `innerHTML` or `DOMParser` Trusted Types sinks, hosts user websites in a sandboxed frame served from the clean `/playground-frame` URL with its own scoped CSP, and sends the generated document through `postMessage` with source checks.
- Payloads now keep complete pasted HTML documents: `<html>` and `<body>` attributes, head styles/links/scripts, body markup, external CDN CSS and JS, and inline event handlers all work.
- Inline CSS and JS tabs append to full documents; fragments are wrapped in a complete document with charset and viewport meta tags.
- The preview console captures `log`, `info`, `warn`, `error`, `debug`, uncaught errors and unhandled promise rejections. `localStorage` and `sessionStorage` fall back to per-run in-memory storage because the sandbox has an opaque origin.
- The Stop button, rerun without remounting, restart after Stop, template loading and the 8-second no-response timeout were verified.
- Export .HTML now uses the same document builder without the preview bridge, supports full pasted documents, and escapes closing script tags.
- `vercel.json` now applies the strict global headers to all paths except `/playground-frame` and `/playground-frame.html`; those two paths get a dedicated CSP that allows user inline/external scripts and styles while keeping `frame-ancestors 'self'`, `object-src 'none'` and `nosniff`.
- `scripts/verify-seo-build.mjs` now asserts that the global CSP excludes the playground frame host page and that the frame has its own permissive CSP.

### Added

- `src/utils/playground.ts` with the pure playground document builder and bridge script.
- `public/playground-frame.html` with the inline host script that renders the nested sandboxed preview and forwards console output.
- Three new checks in `scripts/test-existing-tools.ts` (16 total) for the playground document builder and full-document export.
- A browser QA case for `code-playground` in `scripts/qa/tool-qa-cases.ts`.

### Verification

- `npm run lint` — pass.
- `npm run test:existing` — pass, 16 checks.
- `npm run build` — pass, 331 tools, 394 sitemap URLs, 403 HTML files, SEO verification pass.
- Deployed to Vercel from commits `671317d`, `112e5de`, `80003d8` and `b4615cc` on `main`; Vercel reported deployment success.
- Live-site QA on `https://nova-tools-dun.vercel.app/tools/code-playground` under the real production CSP (strict app CSP with Trusted Types; scoped CSP on `/playground-frame`) passed with zero CSP or console errors: inline CSS/JS and `onclick` changed the DOM, `localStorage` fallback worked, console logs/errors and uncaught errors were captured, a complete HTML document kept `<html>`/`<body>` attributes and head scripts, Bootstrap CSS and `confetti` loaded from jsDelivr, CSS/JS tabs applied, Export .HTML downloaded the full document without the bridge, rerun/Stop/restart worked, and 375 px had no horizontal overflow.
- `qa/tool-qa-report.json` now has 36 PASS, 295 PARTIAL, 0 FAIL; `inventory.json` records 29 browser-tested tools and 138 route-verified tools.

### Limits

- The sandbox has an opaque origin, so APIs that require a real origin (for example CORS APIs that do not allow `*`) can still fail. That is a browser sandbox limit, not a preview bug.
- Mobile visual screenshots and the full local `npm run qa:tools` run were not done; the 375 px overflow check and live preview-browser QA passed.

## 2026-12-18 — NOVA 3.0 expansion

### Added

- 11 working browser-side tools, bringing the live registry from 320 to 331 tools:
  - PDF Metadata Editor
  - PDF Page Comparison
  - PDF Blank Page Detector
  - SVG Optimizer
  - Image Sprite Sheet Generator
  - Responsive Image Generator
  - TOML Formatter & Validator
  - Open Graph Preview Generator
  - HTTP Header Analyzer
  - Meeting Notes Formatter
  - Text Template Generator
- New pure helper module `src/utils/nova3.ts` with validation and readable errors.
- New tool engine `src/tools/nova3Tools.tsx`, loaded as its own lazy chunk.
- New registry file `src/data/nova3ToolsData.ts`.
- New test script `scripts/test-nova3.ts` (15 checks, 11 tools), added to the production build.
- Audit and release documents under `docs/NOVA-3.0-*.md`.

### Changed

- `src/data/toolsData.ts` now includes the NOVA 3.0 registry.
- `src/tools/ToolDispatcher.tsx` routes the new tools to their own lazy chunk.
- `scripts/audit-tool-registry.mjs`, `scripts/verify-seo-build.mjs` and `scripts/update-inventory.ts` now include the new registry and engine.
- `inventory.json` now records 331 tools, with separate browser-tested and automated-tested statuses.
- `README.md` and the in-app changelog now show the current 331-tool count.
- `docs/nova-3.0-status.md` is marked as a historical snapshot.

### Fixed

- The homepage no longer labels random picks as “Trending tools”. They are now “Explore something new” and say they are random, not usage data.
- The homepage hero rotation now respects `prefers-reduced-motion`.
- Search no longer shows a hardcoded suite count or claims “zero quality loss” for lossy image compression.
- The onboarding tour now reads the live tool and suite counts instead of “107 tools, 12 suites”.
- The password helper no longer falls back to `Math.random` when Web Crypto is unavailable; it now reports a clear error.
- The homepage FAQ no longer says workspace features may ask for a sign-in that does not exist.

### Verification

- `npm run lint` — pass.
- `npm run audit:registry` — pass, 331 entries, unique IDs and slugs.
- `npm run test:nova3` — pass, 15 checks, 11 tools.
- `npm run build` — pass, 331 tool routes, 394 sitemap URLs, 402 HTML files, SEO verification pass.
- `npm audit --omit=dev` — 0 vulnerabilities.
- Browser QA for all 11 new tools passed in the preview browser, including a 375 px overflow check. QA cases were added to `scripts/qa/tool-qa-cases.ts` and results to `qa/tool-qa-report.json`.

## 2026-12-18 — Existing tool fixes and upgrades

### Fixed

- **Roman Numeral Converter:** validates standard Roman numerals. Non-standard forms such as `IIII`, `IC` and `VX` now show a clear error with the correct form instead of a wrong number. Output copy is disabled for invalid input.
- **Age Calculator and Date Difference Calculator:** parse `YYYY-MM-DD` as local midnight and reject impossible dates. Business-day counts no longer shift by a day in time zones behind UTC.
- **BMI Calculator:** shows an invalid-input message for zero or negative height/weight instead of `0.0 Underweight`.
- **Number Base Converter:** rejects empty, decimal and unsafe values instead of showing `0xInvalid`; handles negative numbers correctly; adds copy buttons for binary, octal and hex.
- **UUID Generator:** the Re-Generate button now creates five new UUIDs. It did nothing before.
- **CSV Viewer:** added a CSV input box and Clear button. The tool had no way to enter CSV data before. It now uses the shared CSV parser, so quoted commas, quotes and line breaks work, and it shows clear errors for bad CSV. All data tools now share that parser and report bad CSV instead of misreading it.
- **Live Contrast Checker:** accepts 3-digit and 6-digit hex values, rejects invalid colours with a message, and shows `—` instead of a false ratio. The example output in the registry was corrected from 15.68 to 17.85 (`#fff` on `#0f172a`).
- **Meta Tags Generator:** escapes quotes, `&`, `<` and `>` in generated HTML, shows title and description length counters, and removes a stale tool count from the default description.
- **QR Generator:** shows a clear error when content is too long instead of silently keeping an old QR code.
- **Robots.txt Generator:** adds a missing leading `/` to disallow paths, skips blank lines and omits an empty Sitemap line.
- **Timestamp Converter:** now matches its description. It accepts seconds or milliseconds, validates input, shows Unix seconds/milliseconds, UTC, local time, ISO 8601 and relative time, and converts a local date and time back to epoch values.
- **User Agent Parser:** parses the user-agent string entered in the box and falls back to this browser when the box is empty. It reports browser, version, operating system, device type and engine.
- **Random String Generator:** shows an error when no character set is selected instead of silently switching to lowercase.
- **Text Cleaner:** invalid numeric HTML entities such as `&#99999999;` stay as text instead of crashing.
- **Random Number Generator:** validates whole-number limits and count instead of producing `NaN`.
- **Security helpers:** password and passphrase entropy estimates use the real 26-symbol pool instead of 33.
- **Image tools:** revoke the previous output URL when another image is chosen.

### Added

- `src/utils/toolValidation.ts` with pure helpers for colours, markup, dates, epochs, Roman numerals, BMI and user-agent parsing.
- `scripts/test-existing-tools.ts` (13 checks), added to `npm run build` as `npm run test:existing`.
- Browser QA cases for the Roman Numeral Converter, Number Base Converter, Age Calculator, Date Difference Calculator, UUID Generator, CSV Viewer, Live Contrast Checker, Meta Tags Generator, Robots.txt Generator and User Agent Parser, plus an updated Timestamp Converter case.

### Verification

- `npm run lint` — pass.
- `npm run test:existing` — pass, 13 checks at that stage (now 16).
- Other automated test scripts (text transforms, converters, security, etc.) — pass.
- `npm run build` — pass, 331 tools, 394 sitemap URLs, 403 HTML files, SEO verification pass.
- Preview browser QA at 1280 × 900 and 375 × 780 — all 11 fixed tools passed the main interaction and had no horizontal overflow. Current report totals: 36 PASS, 295 PARTIAL, 0 FAIL; `inventory.json` marks 29 tools as browser-tested.

### Not done

- No production deployment was performed.
- No full browser interaction pass was run for the remaining 150 route-verified tools or the 2 PDF tools awaiting a browser file test.
- No full visual redesign of legacy pages.
- No Ask NOVA, Workspace, Flow or Quick Actions changes.
