# NOVA Tools 3.0 — Test Report

Generated: 2026-12-18

## Commands that ran

| Command | Result | Notes |
| --- | --- | --- |
| `npm run lint` | Pass | TypeScript check passed with no errors. |
| `npm run audit:registry` | Pass | 331 entries; 331 unique IDs; 331 unique slugs; icons, related links, workflows, quick actions and suite handlers checked. |
| `npm run test:nova3` | Pass | 15 checks across 11 new tools: registry, metadata, handlers, TOML, Open Graph, HTTP headers, meeting notes, text templates, SVG optimizer, sprite layout, responsive widths, PDF comparison, blank-page classification, PDF metadata writing and server rendering. |
| `npm run test:existing` | Pass | 16 checks for the existing-tool fixes: hex colour parsing, contrast ratio, HTML attribute escaping, robots.txt building, local ISO date parsing, age and date difference, epoch parsing, Roman numeral validation, BMI validation, user-agent parsing, safe HTML entities, real password symbol pool size, and the playground document builder (fragment bridge, full-document preservation with tab CSS/JS, full export without bridge, closing script tag escaping). |
| `npm run build` | Pass | Runs lint, registry audit, routing, titles, guides, PDF ops, image metadata, text transforms, dev codecs, converters, security, math, theme, everyday smoke, Ask NOVA, Workshop, Lab, NOVA 3.0, feedback, activity, discovery and visuals tests, then registry, sitemap, Vite build, prerender and SEO verify. |
| `npm run inventory:refresh` | Pass | 331 tools: 29 browser-tested, 162 automated-tested, 2 awaiting browser tests, 138 route-verified with functional audit pending. |
| `npm run test:search` | Pass | Multi-word, reversed, cross-field, exact, partial and no-match search scoring cases. |
| `npx tsx scripts/test-tools.ts` | Pass | 12 checks: unique slugs, minimum count, required metadata, related links and core math/format checks. |
| `npm audit --omit=dev` | Pass | 0 vulnerabilities in production dependencies. |

## Build output

- Registry: 331 tools written to `public/registry/tools.json` (registry `79614e11d6e6`).
- Sitemap: 394 routes.
- Prerendered: 68 static page routes and 331 tool routes.
- SEO verifier: 394 unique titles, 394 unique descriptions, 394 sitemap URLs with matching prerendered pages and canonicals, 403 HTML files verified.
- New lazy chunk: `nova3Tools-*.js` at 43.07 kB (12.92 kB gzip).

## Browser QA for the 11 new tools

Ran in the preview browser against the production build at 1280 × 900 and 375 × 780. All 11 tools passed the main interaction and had no horizontal overflow at 375 px. The QA cases are now in `scripts/qa/tool-qa-cases.ts` and the results are in `qa/tool-qa-report.json`.

| Tool | Browser result |
| --- | --- |
| PDF Metadata Editor | Edited metadata and created a PDF download link |
| PDF Page Comparison | Compared two real PDFs and reported page count and size differences |
| PDF Blank Page Detector | Scanned a two-page PDF and reported page 2 as likely blank |
| SVG Optimizer | Removed a script and event handler and rounded decimals |
| Image Sprite Sheet Generator | Built a sprite sheet preview and CSS output from two PNGs |
| Responsive Image Generator | Created two responsive downloads and a `srcset` snippet |
| TOML Formatter & Validator | Formatted TOML keys with spacing |
| Open Graph Preview Generator | Built escaped OG and Twitter tags |
| HTTP Header Analyzer | Found present and missing security headers and cookie flags |
| Meeting Notes Formatter | Built a Markdown heading, decision and action item |
| Text Template Generator | Filled two placeholders |

The preview proxy returned 403 for `manifest.json` and 404 for `/api/feedback` and `/api/activity` because static preview has no serverless functions. These are host noise, not tool errors.

## Browser QA for the fixed older tools

Ran in the preview browser against the production build at 1280 × 900 and 375 × 780. All 11 tools passed the main interaction and had no horizontal overflow at 375 px. Headings shown in uppercase by CSS were matched case-insensitively.

| Tool | Browser result |
| --- | --- |
| Roman Numeral Converter | Rejected `IIII` with a clear message and converted `MMXXVI` to 2026 |
| Number Base Converter | Converted 255 to `11111111`, `377` and `FF` |
| Age Calculator | Calculated 26 years, 0 months, 0 days for 2000-01-15 to 2026-01-15 |
| Date Difference Calculator | Counted 7 total days and 5 business days |
| UUID Generator | Clicking Re-Generate produced five new UUIDs |
| CSV Viewer | Pasted CSV with quoted comma and quotes; table kept 2 cells per row |
| Live Contrast Checker | Computed 21:1 for `#fff` on `#000` and rejected `#12` |
| Meta Tags Generator | Escaped quotes, ampersand and angle brackets in generated HTML |
| Robots.txt Generator | Added the missing leading slash and kept the sitemap line |
| User Agent Parser | Parsed a Chrome 120 Windows string with the Blink engine |
| Timestamp Converter | Parsed epoch milliseconds, showed ISO 8601 and converted a local date back |

The QA report now has **36 PASS, 295 PARTIAL, 0 FAIL**. `inventory.json` records 29 browser-tested tools. The remaining 138 route-verified tools still need tool-specific tests.

## Browser QA for the Live Code Playground CSP fix

Tested in the preview browser on the deployed live site (`https://nova-tools-dun.vercel.app/tools/code-playground`) under the real production CSP: the app response keeps `require-trusted-types-for 'script'`, the strict `script-src` without `'unsafe-inline'`, and the original Trusted Types allowlist; the `/playground-frame` response has its own scoped CSP. All checks passed with zero CSP, Trusted Types or console errors from the app.

| Check | Result |
| --- | --- |
| Inline CSS and JS fragments | Styles applied, JS ran and DOM updated |
| Inline event handler (`onclick`) | Ran in the sandboxed preview and logged to the Console tab |
| `localStorage` in the opaque sandbox | In-memory fallback returned the stored value |
| Console and error bridge | Logs, `console.error` and uncaught errors appeared in the Console tab |
| Complete pasted HTML document | Kept `<html>`/`<body>` classes and attributes, head styles and head scripts |
| External CDN CSS and JS | Bootstrap CSS applied and `confetti` loaded from jsDelivr |
| CSS and JS tabs on a full document | Appended to the document and ran |
| Rerun, Stop and restart | Replaced the preview without duplicate frames; Stop removed it; Run restarted it |
| Export .HTML download | Full document kept `<html>`/`<body>` attributes and head content, included tab CSS/JS, and omitted the preview bridge |
| Mobile overflow at 375 px | No horizontal page overflow; preview stayed inside the tool panel |

QA report and inventory now record the playground as browser tested: **36 PASS, 295 PARTIAL, 0 FAIL**, 29 browser-tested tools, 138 route-verified tools.

## Tests that did not run in this session

| Check | Status | Reason |
| --- | --- | --- |
| Full `npm run qa:tools` run | Not run | The local Chromium binary is missing system libraries in this VM. The 11 new tools and 11 fixed older tools were run with the preview browser instead. The report covers 331 tools: 36 PASS, 295 PARTIAL, 0 FAIL. |
| Browser tool tests (`npm run test:browser`, `npm run test:kit:browser`) | Not run | Need Chromium and a preview server. |
| Mobile screenshots and visual review | Not run | Only the 375 px overflow check was measured; no screenshots were reviewed. |
| Production smoke test (`npm run smoke:live`) | Not run | Deployment was verified with the preview browser and curl header checks instead. |
| `npm run test:tools` | Not available | The package has no script with that name. The underlying `scripts/test-tools.ts` was run directly with `npx tsx` and passed. |

## Unresolved defects and risks

- 138 tools still need a tool-specific functional test; 2 PDF tools have parser tests but still need a browser file pass.
- The browser-tested tools passed the main browser interaction and 375 px overflow check, but invalid-input, reset, copy and download edge cases are not all scripted yet.
- The production build warns that `shared-*.js` is larger than 500 kB (601.38 kB, 172.43 kB gzip). It is lazy-loaded, but it is still a large shared chunk.
- The build warns that `src/features/askNova/documents.ts` is both dynamically and statically imported, so the dynamic import does not create a separate chunk.
- Deployed to Vercel from commits `671317d`, `112e5de`, `80003d8` and `b4615cc`; live header checks and live preview-browser QA passed.

## Browser QA for Premium Experience 2.0

Production checks ran in the preview browser against `https://nova-tools-dun.vercel.app/` after Vercel reported deployment success for commit `7f01e26`. The production app returned zero console errors or page errors during these checks; the preview host's manifest 403 and the dev-only `/api/activity` 404 did not occur on production.

| Area | Check | Result |
| --- | --- | --- |
| Catalogue | First page shows 16 real registry tools, `Showing 1–16 of 331 tools`, `Page 1 of 21` | Pass |
| Catalogue | Next arrow moves to page 2 with no duplicate cards | Pass |
| Catalogue | ArrowRight moves to page 3 | Pass |
| Catalogue | Page 21 shows the last 11 tools (`321–331`) | Pass |
| Catalogue | Search for `Word Counter` narrows results and shows a relevant set | Pass |
| Catalogue | `PDF & Files (22)` chip filters to 22 tools; reset returns to 331 | Pass |
| Catalogue | No horizontal overflow at 1920×1080, 1366×768, 2400×1200, 1708×960, 1536×864, 1093×768, 1366 px, 820/768/600 px | Pass |
| Sidebar | Five groups and all 34 destinations, including every legacy utility link | Pass (expanded & tooltip) |
| Sidebar | Local card shows `100% Local Processing`, `331 of 331`, meter and external-service note | Pass |
| Sidebar | Collapse to 80 px, labels on links, tooltip `Home`, collapsed summary; expand back to 256 px | Pass |
| Mobile 390×844 | No horizontal page overflow, desktop sidebar hidden, six dock actions | Pass |
| Mobile drawer | `role="dialog"`, `aria-modal`, 320 px wide, 34 links, focus on close button, scroll lock | Pass |
| Mobile drawer | Escape closes, restores focus to menu button and restores page scroll | Pass |
| Mobile catalogue | 16 cards in one column, chips scroll inside their row (2180 px content in 318 px), arrows stay together, next page works | Pass |
| Shared result | `/tools/sentence-case-converter`: `Ready`, code preview, character metadata, Copy/Download | Pass |
| Shared result | Copy writes the real clipboard text, shows `Copied`, then returns to `Copy` | Pass |
| Shared result | Download produces `nova-sentence-case.txt` | Pass |
| Shared result | `/tools/rot13-converter`: shared `Out` helper returns `Uryyb ABIN` with Copy/Download | Pass |
| Regression | Calculator workspace loads with 20 controls and no overflow | Pass |
| Mobile result | `/tools/sentence-case-converter` at 390 px has no horizontal overflow | Pass |

Screenshots reviewed: `qa/screenshots/premium-before-home-1440.png`, `premium-after-live-home-1440.png`, `premium-after-live-catalogue-1440.png`, `premium-after-sidebar-collapsed-1440.png`, `premium-after-live-home-mobile-390.png`, `premium-after-live-mobile-drawer-390.png`, `premium-after-tool-result-1280.png` and `premium-after-tool-result-mobile-390.png`.

Premium audit outputs: `qa/tool-audit-2.0.json` and `docs/NOVA-3.0-tool-audit.md` record 331 tools across 14 suites, 331 with detected input and output patterns, 0 flagged for review, 0 confirmed QA failures, 36 PASS and 295 PARTIAL. The audit is not a substitute for per-tool functional testing.
