# NOVA Tools 3.0 — Upgrade Plan

Generated: 2026-12-18

## Goal

Improve the existing NOVA Tools platform without replacing working tools, adding fake processing, or duplicating tools that already exist. Work is split into small, reversible stages. The rollback point is the Git tag `pre-nova-3.0-upgrade` at commit `587442f`.

## Stage status

| Stage | Scope | Status | What was done | What remains |
| --- | --- | --- | --- | --- |
| A | Complete audit and backup | Done | Created tag `pre-nova-3.0-upgrade`; read the registry, tool engines, tests and QA report; generated `docs/NOVA-3.0-COMPLETE-AUDIT.md` and `docs/NOVA-3.0-TOOL-STATUS.md`. | Keep the audit current when tools change. |
| B | Critical infrastructure and data persistence | Not changed | The public site has no server database. The separate admin app and Supabase migration were not changed in this workspace. | Admin deployment, migration and production verification need owner credentials. |
| C | Repair confirmed broken tools | Partial | Fixed the password helper fallback to `Math.random`; removed stale hardcoded suite counts; corrected misleading “Trending” and “zero quality loss” copy; kept all existing tests passing. | Run a browser pass on the 150 route-verified tools and the 2 PDF tools awaiting a browser file test. |
| D | Upgrade every existing tool | Partial | Added real validation, clear errors, copy/download/reset controls and tests for 11 new tools. Existing tool suites already had many upgrades from earlier batches. | Individual UX and edge-case upgrades for the remaining legacy tools. |
| E | Shared UI and homepage redesign | Partial | Kept the existing AMOLED-first design system; fixed homepage copy and reduced-motion behaviour; improved search labels. | A full visual redesign of every legacy page was not attempted. |
| F | Ask NOVA, Workspace, Flow and Quick Actions | Not changed | Existing implementations were preserved. | Further upgrades need separate scoped work and browser tests. |
| G | Add about 30 new tools | Partial | Added 11 genuinely missing tools. Documented 19 proposals that already exist or overlap existing tools. | Add only new, non-duplicate tools after checking the registry. |
| H | Performance, privacy, accessibility and SEO | Partial | New tools load in a separate lazy chunk; PDF and image libraries load on demand; SEO build verifier passes for 331 tools; reduced-motion check added; dependency audit has 0 vulnerabilities. | Browser performance profiling, mobile screenshots and a full accessibility audit. |
| I | Full regression testing | Partial | Typecheck, registry audit, unit tests, production build, sitemap and SEO verification pass. Browser QA passed for the 11 new tools, including a 375 px overflow check. | Browser interaction QA for the remaining 150 route-verified tools and the 2 PDF tools awaiting a browser file test. |
| J | Production release and final report | Blocked | Production build is ready in `dist/`. | Deployment needs the owner’s Vercel/GitHub credentials. No deployment was claimed. |

## New tools added

1. PDF Metadata Editor — `pdf-metadata-editor`
2. PDF Page Comparison — `pdf-page-comparison`
3. PDF Blank Page Detector — `pdf-blank-page-detector`
4. SVG Optimizer — `svg-optimizer`
5. Image Sprite Sheet Generator — `image-sprite-sheet-generator`
6. Responsive Image Generator — `responsive-image-generator`
7. TOML Formatter & Validator — `toml-formatter`
8. Open Graph Preview Generator — `open-graph-preview`
9. HTTP Header Analyzer — `http-header-analyzer`
10. Meeting Notes Formatter — `meeting-notes-formatter`
11. Text Template Generator — `text-template-generator`

## Duplicate proposals not added

The PRD listed 30 target tools. These 19 already exist under another name or overlap enough that adding another tool would break the no-duplicate rule:

- PDF Page Extractor with visual selection → existing `pdf-page-extractor`
- PDF Page Label Generator → existing `pdf-page-numberer` and `pdf-page-number-preview`
- PDF Booklet Layout → existing `pdf-booklet-page-order` (order calculator only)
- Image Palette Extractor → existing `color-palette-generator`
- Favicon Generator → existing `favicon-generator`
- Image Dimension Analyzer → existing `image-metadata-viewer` and `image-megapixel-calculator`
- YAML Formatter and Validator → existing `yaml-to-json` and `json-to-yaml`
- Markdown Table Generator → existing `json-to-markdown-table` and `csv-to-markdown-table`
- CSS Gradient Generator → existing `gradient-generator`
- HTML Preview Playground → existing `code-playground` and `svg-previewer`
- Web Color Contrast Checker → existing `wcag-contrast-checker` and `hex-color-tools`
- JSON to TypeScript Converter → existing `json-to-typescript`
- JavaScript Minifier → existing `javascript-minifier`
- Clipboard Formatter → existing text cleaning and case tools; clipboard reading also needs a browser permission
- Daily Planner Generator → existing `daily-task-planner`
- Checklist Generator → existing `checklist-maker`
- File Checksum Verifier → existing `file-hash-checker` and `checksum-generator`
- Reading Time Calculator → existing `reading-time-calculator`
- Data Table Viewer → existing `csv-viewer`

## Next actions

1. Run a browser pass for the 150 route-verified tools and the 2 PDF tools awaiting a browser file test.
2. Add browser interaction cases to `scripts/qa/tool-qa-cases.ts` for high-value legacy tools.
3. Deploy with owner credentials and verify the live site.
4. Continue individual upgrades for legacy tools only where a real gap is confirmed.
