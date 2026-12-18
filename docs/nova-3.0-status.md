# NOVA Tools 3.0 — Progress and Verification

> Historical snapshot from the 158-tool release. Current status is in `docs/NOVA-3.0-TOOL-STATUS.md` and `docs/NOVA-3.0-COMPLETE-AUDIT.md` (331 tools).

## What changed

### Tool library: 107 → 158
- Added 51 working browser-side tools in a new **Everyday Toolkit** suite (`src/tools/everydayTools.tsx`, `src/tools/everydayMediaTools.tsx`).
- Registry metadata lives in `src/data/everydayToolsData.ts` and is merged into the single `TOOLS_DATA` registry in `src/data/toolsData.ts`.
- New tool groups: text transforms and extractors, CSS/JS/XML/HTML utilities, interest/profit/statistics/number-theory calculators, pressure/energy/power/angle/frequency/fuel converters, image and PDF inspectors plus a PDF watermark tool, world clock and countdown, PIN/username/date generators, sitemap and UTM builders, ROT13/Morse/binary/HMAC/CRC32 encoders, checklist and daily planner.
- Tools with browser-local storage (checklist, planner) save only in `localStorage`.

### Appearance
- AMOLED is now the default theme (`ThemeId` includes `amoled`), with true-black surfaces, header, sidebar, cards and inputs.
- Standard dark, light and system themes still work; `resolveTheme` maps AMOLED to dark.
- Accent colour is stored in settings and exposed as `--nova-accent` / `--nova-accent-soft`. It drives focus rings, form control accent colour, active mobile navigation, selected settings cards, and all new tool surfaces.
- New settings controls: 10 accent presets, custom colour picker, three text sizes, and a reset-to-defaults button. Preferences persist in `nova_v2_settings` and restore before first paint through `public/js/early-theme.js`.

### Branding
- `public/nova-brand.svg` is a new four-point NOVA spark mark on a black squircle.
- The build regenerates `favicon.svg`, `favicon.ico`, 16/32/48/180/192/512 PNG icons, `apple-touch-icon.png`, PWA icons and `og-image.png` from that one file.
- Logo cache version changed to `nova-brand-20261210-v6` in the app, manifest, service worker, index.html and SEO test expectations.
- The old asset version string no longer exists in the repository.

## Verification that ran

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass |
| Registry audit | Pass — 158 entries, 158 unique IDs and slugs |
| Theme preference tests | Pass — 8 cases, including AMOLED |
| Math and routing tests | Pass (part of the build) |
| Production build (`npm run build`) | Pass |
| Prerendered tool routes | 158 |
| SEO build verifier | Pass — 213 sitemap URLs, 222 HTML files, canonicals and schema |
| Server-render smoke test (`scripts/smoke-everyday.tsx`) | Pass — all 51 new tools render |

## Not verified

- **Interactive behaviour in a browser was not tested.** The cloud browser received the private-preview 403 page, and `localhost` is blocked in that browser, so clicks, file uploads, downloads and clipboard actions could not be exercised. The new tools were checked by type checking, production build and server rendering only.
- Mobile layout and visual appearance were not inspected.
- The production deployment was not run. The live URL still serves the previous release until a Vercel deployment is made.

## Known limitations and remaining work

1. Full interaction QA for the 51 new tools (valid, invalid and empty input; copy/download/reset; file handling).
2. Legacy pages and suite tools still use fixed violet/cyan Tailwind colours in many places. The accent setting is fully applied to new surfaces and shared controls but not every legacy button.
3. A full visual redesign of every existing page was not attempted; the AMOLED theme and new logo restyle the shared shell, while page structures remain.
4. `inventory.json` was not regenerated and still describes the previous 107-tool release.
5. Vercel deployment and live-domain verification remain.

## Continuation point

- Add per-tool options inside existing suite files when auditing each legacy tool.
- Run `npm run build` before any deploy; it now validates the 158-route registry against the prerendered output.
