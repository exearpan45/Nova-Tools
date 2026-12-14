# NOVA Tools — QA report (14 December 2026)

## Scope of this round

- Tool inventory: 320 tools read from `inventory.json` (65 core tools plus studio, lab, kit and utility tools).
- Tools changed in this round: 12 (8 in batch 1, 4 in batch 2). PDF splitter, PDF page deleter, PDF merger, PDF compressor, PDF page extractor and PDF page rotator (shared component + status messages). Image compressor and image resizer (format, size and error handling).
- Shared code added: `src/utils/pdfSplitPlan.ts` (split plan), `scripts/test-pdf-operations.ts` (unit checks), `npm run test:pdf-ops` (runs in the build).
- Browser QA: local production build, Chromium, real files (4-page PDF, 240 × 160 PNG with transparency).
- Not done in this round: individual redesign of the other 308 tools. Their UI, logic and tests were not changed.

## What changed and why

| Tool | Change | Why it matters |
|---|---|---|
| PDF splitter | Two real modes: one PDF with the selected pages, or one PDF per page. Each split file has its own download button. | Before, "split" only extracted pages into one file, which is not splitting. |
| PDF page deleter | Removes one page, a list or ranges (`1, 3, 5-8`) and refuses to remove every page. | It could remove only one page and gave no range support. |
| PDF merger | Needs at least 2 files, rejects empty or unreadable PDFs, shows page count per file, reports the merged page total. | Bad files could be skipped silently. |
| PDF compressor | Keeps the original file when the new file is not smaller. Reports real before/after sizes. | "Compression" could return a larger file. |
| PDF page extractor / rotator | Same publish path, page counts, clearer result messages, and preview URLs are released. | Avoided memory leaks from old result previews. |
| Image compressor | Keeps the original format by default (PNG stays PNG), returns the original when it is already below the target, states "x% larger" honestly, warns that PNG is lossless. | It used to turn PNG into JPEG by default, losing transparency, and could report a larger file as "saved". |
| Image resizer | Width and height are clamped to 1–20000, aspect lock keeps both values in step, warns when the size is larger than the source. | Empty or zero values could break the canvas. |
| Image tools (shared) | Output dimensions shown, "Reset adjustments" button, real error box, scratch canvas released, preview URL released on close. | Users could not see the result size and errors were hidden. |

## Batch 2 — image tools

| Tool | Change | Why it matters |
|---|---|---|
| Image cropper | Output format choice (PNG, JPEG, WebP), quality check, negative and out-of-bounds checks, result preview, real file names | It always wrote PNG and had no preview. |
| Image DPI resizer | Writes a real PNG pHYs DPI value, caps output at 40 megapixels, rejects DPI above 2400, shows the print size | The old file had no DPI data, so the claim was not true. Huge sizes could crash the browser. |
| Image format converter | White background for JPEG, quality 1–100 check, before/after size, result preview | Transparent areas used to turn black in JPEG. |
| Image metadata viewer | Reads real DPI (PNG pHYs, JPEG JFIF, JPEG EXIF), format from the file signature, aspect ratio, copy and download report, 50 MB limit | It showed only browser data and no DPI. |

Shared code: `src/utils/imageMeta.ts` (PNG DPI writer, DPI reader, aspect ratio) and `scripts/test-image-meta.ts` (7 checks, runs in the build).

## Test results

| Check | Method | Result |
|---|---|---|
| Split 4-page PDF, pages 1, 2, 4 in separate mode | Browser, real file | PASS — 3 files (`page-1.pdf`, `page-2.pdf`, `page-4.pdf`), 1 page each |
| Delete pages 1 and 3 from a 4-page PDF | Browser, real file | PASS — 2 pages remain, valid PDF |
| Merge two 4-page PDFs | Browser, real files | PASS — 8 pages, valid PDF |
| Compress a PDF that cannot get smaller | Browser, real file | PASS — original kept, 4 pages, message says so |
| Extract pages 2–3 | Browser, real file | PASS — one PDF, 2 pages |
| Reject page 9 in a 4-page PDF | Browser | PASS — `Page range "9" is outside the document (1-4).`, no result produced |
| Rotate page 2 of 4 | Browser, real file | PASS — `Rotated 1 of 4 page(s) by 90°` |
| Compress a PNG already below target | Browser, real file | PASS — original returned: PNG 240 × 160, alpha kept |
| Resize PNG to width 120 with aspect lock | Browser, real file | PASS — output 120 × 80 PNG, alpha kept |
| Split plan unit checks | `npm run test:pdf-ops` | PASS — 5 checks |
| Production build | `npm run build` | PASS — lint, registry audit, routing, titles, guides, PDF ops, all tool tests, SEO verify (393 HTML files) |
| Type check | `tsc --noEmit` | PASS |
| Console errors on 6 PDF/image tool pages | Browser | PASS — none |
| Crop 240 × 160 PNG to 100 × 50 at (20, 30) | Browser, real file | PASS — PNG 100 × 50, transparency kept |
| Crop box outside the image | Browser | PASS — clear error, no download offered |
| Print size 2 inches at 300 DPI | Browser, real file | PASS — PNG 600 × 400, density 300 |
| Convert transparent PNG to JPEG | Browser, real file | PASS — JPEG 240 × 160, corner pixel light blue (138, 187, 227), not black |
| Read metadata of a PNG | Browser, real file | PASS — PNG, 240 × 160, 3:2, 25.4 DPI from pHYs |
| Image metadata unit checks | `npm run test:image-meta` | PASS — 7 checks |

## Desktop and mobile QA

- Desktop (1366 × 900) and mobile (390 × 844) on the live site: PDF Splitter, PDF Page Deleter, Image Compressor and Image Resizer open, show the right tab title, and have no sideways scroll.
- Mobile splitter: file list, page count and both split modes are visible and reachable.
- Live downloads checked in Node: `page-removed.pdf` has 2 pages, a split file has 1 page, the compressed image is PNG 240 × 160 with transparency.
- Live smoke check (`npm run smoke:live`): PASS — 4 key pages and all 12 footer link targets.

## Known limitations

1. **PDF protection/encryption and PDF-to-image are not built.** No such tool exists in the repository, and adding encrypted-PDF writing needs a different library. Not faked.
2. **PDF page reordering does not exist as a tool.** Only file order in the merger can be changed.
3. **Text-preserving compression is limited.** It removes unused objects, but it cannot recompress embedded images. Scanned PDFs need rasterize mode, which caps at 80 pages and removes selectable text.
4. **No background removal, OCR or animated-image tools.** Their backends do not exist.
5. **Remaining 308 tools were not individually upgraded.** This round covered the PDF and image repair plus the shared helpers.
6. **Vercel dashboard status is not readable** without a token. Deployment was checked from the live site.
