# NOVA Tools 3.0 — Changelog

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

### Not done

- No production deployment was performed.
- No full browser interaction pass was run for the remaining 150 route-verified tools or the 2 PDF tools awaiting a browser file test.
- No full visual redesign of legacy pages.
- No Ask NOVA, Workspace, Flow or Quick Actions changes.
