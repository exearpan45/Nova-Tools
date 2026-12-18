# NOVA Tools 3.0 — Performance Report

Generated: 2026-12-18

## What changed

- The 11 new tools live in `src/tools/nova3Tools.tsx`, loaded through a separate lazy loader in `ToolDispatcher`.
- `pdf-lib` is imported on demand inside the PDF metadata editor and PDF comparison tool.
- `pdfjs-dist` and its worker are imported on demand inside the PDF blank-page detector.
- Image tools use the browser Canvas API and `createImageBitmap`; no new image library was added.
- No new runtime dependency was added.
- The new tools use the existing shared `KitRunner` for text-based tools, so they do not duplicate form, copy, download or reset code.

## Bundle sizes from the production build

| Asset | Size | Gzip |
| --- | ---: | ---: |
| `index-*.js` | 177.45 kB | 51.48 kB |
| `shared-*.js` | 590.42 kB | 169.25 kB |
| `pdf-vendor-*.js` | 426.90 kB | 178.02 kB |
| `pdf.worker.min-*.mjs` | 1,375.83 kB | — |
| `nova3Tools-*.js` | 43.07 kB | 12.92 kB |
| `NovaHelpBot-*.js` | 151.46 kB | 50.32 kB |
| `everydayTools-*.js` | 82.29 kB | 21.35 kB |
| `novaLabTools-*.js` | 58.54 kB | 16.89 kB |
| `studentTools-*.js` | 53.19 kB | 15.53 kB |
| `HomePage-*.js` | 38.80 kB | 9.48 kB |
| `index-*.css` | 239.80 kB | 32.80 kB |

## Observations

- The new tools add only a 43.07 kB lazy chunk (12.92 kB gzip) to the initial page load.
- `shared-*.js` is 590.42 kB (169.25 kB gzip), above Vite’s 500 kB warning threshold. It is lazy-loaded, but it is still a large shared chunk.
- `pdf-vendor-*.js` is 426.90 kB (178.02 kB gzip) and is only loaded by PDF tools.
- `pdf.worker.min-*.mjs` is 1.38 MB and is only loaded when a PDF text or blank-page operation needs pdf.js.
- The build reports an ineffective dynamic import for `src/features/askNova/documents.ts`: it is dynamically imported by `assistant.ts` but also statically imported by `NovaHelpBot.tsx`. This is an existing issue and was not changed in this upgrade.
- The build reports 1,988 transformed modules and completes in about 1 second in this environment.

## Safe limits added for new tools

- PDF metadata editor and PDF comparison: 50 MB per file.
- PDF blank-page detector: 50 MB per file, first 100 pages checked, with a clear note when pages are skipped.
- Sprite sheet generator: up to 100 images, 20 MB each, cell size 8–2048 px, gap 0–64 px, sheet limit 8192 px per side.
- Responsive image generator: 16–4096 px widths, up to 8 widths, no upscaling beyond the source width.
- SVG optimizer: rejects input that is not a complete SVG document.
- Text tools: no file upload and no heavy library.

## Not measured

- No Lighthouse, WebPageTest or real-device profiling was run.
- No memory measurement was taken for large PDF or image files.
- No slow-network test was run.
- No production bundle comparison was made because no deployment was performed.

## Recommended next steps

1. Measure the live site with Lighthouse on desktop and mobile.
2. Split `shared-*.js` further if the live profile shows a long main-thread block.
3. Add a Web Worker for large sprite sheets or responsive image batches if profiling shows UI blocking.
4. Re-check the `documents.ts` dynamic import warning and remove the duplicate static import if it is safe.
