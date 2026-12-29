# NOVA Tools upload and progress audit

Date: 2026-12-29

## Shared building blocks

- `src/components/FileDropzone.tsx` — shared upload control: click and keyboard picker, drag-over and drop state, nested drag depth handling, type and size validation, selected file count/size summary, accessible error message, single or multiple files, and always-on `preventDefault` so drops never navigate the page.
- `src/components/ProcessingProgress.tsx` + `src/styles/processing-progress.css` — shared progress surface: determinate or honest indeterminate bar, stage label, file and page counts, live elapsed time, cancel action, success/error/cancelled states, `role="status"` announcements and an ARIA progressbar. It never advances from a timer; values come only from real work events.
- `src/components/SmartDropZone.tsx` — global outside-drop handler: prevents browser navigation for dropped files, hands files to the open tool when possible, and keeps the existing tool suggestion dialog for non-tool pages.

## File-accepting tools

| Area / tool | Accepted files | Upload control | Progress / cancellation |
| --- | --- | --- | --- |
| PDF Compressor | One PDF | Shared `FileDropzone` | Real worker stages, page X of Y, verification before 100%, cancel, separate original and compressed downloads |
| PDF Merger | Two or more PDFs | Shared `FileDropzone`, multiple | Per-file merge stages; no mid-run cancel |
| PDF Splitter, Page Extractor, Page Deleter, Page Rotator | One PDF | Shared `FileDropzone` | Real stage and per-output-file progress; no mid-run cancel |
| JPG / PNG and other supported images to PDF | Multiple images | Shared `FileDropzone`, multiple | Per-image conversion stage; no mid-run cancel |
| File Hash Checker | Any file | Shared `FileDropzone` | Reading and SHA checksum stages |
| File Size Inspector, File Type Inspector | Any file | Shared `FileDropzone` | Instant metadata; no progress bar needed |
| Image Studio image tools (compressor, resizer, rotator, converter, blur, grayscale, palette, eyedropper) | One image | Shared `FileDropzone` | Real encode attempts for target-size compression, cancel on Image Compressor; fast transforms stay clean |
| File Inspector (Developer Toolkit) | Any file up to 200 MB | Shared `FileDropzone` | Reading, checksum and hex-dump stages |
| PDF Metadata Editor (Nova 3) | One PDF | Shared `FileDropzone` | Load, metadata write and ready stages |
| PDF Page Comparison (Nova 3) | Two PDFs | Shared `FileDropzone` (two inputs) | Reading both PDFs, comparison and ready stages |
| PDF Blank Page Detector (Nova 3) | One PDF | Shared `FileDropzone` | Per-page scan progress and final result |
| Sprite Sheet Generator (Nova 3) | Multiple images | Shared `FileDropzone`, multiple | Per-image drawing progress |
| Responsive Image Generator (Nova 3) | One image | Shared `FileDropzone` | Per-width encode progress |
| Nova Lab file tools (PDF page/Bates numberer, PDF page-size report, image crop, DPI resizer, format converter) | One PDF or image | Shared `FileDropzone` | Read, decode, stamp/encode and ready stages |
| PDF Page Counter, PDF Watermark (Everyday Media) | One PDF | Shared `FileDropzone` | Page counter load/read stages; watermark per-page progress |
| Image Metadata, PDF Metadata, app icon/favicon tools (Everyday Media) | One image or PDF | Shared `FileDropzone` | Small local metadata work; no progress bar needed |
| QR Studio centre logo and batch QR sheet | One logo image, batch text | Shared `FileDropzone` for logo | Batch QR generation shows file X of Y progress |
| File Studio batch queue | Multiple files | Shared `FileDropzone`, multiple | Per-file progress, overall determinate progress, cancel, success/error result |
| Workflows image and PDF workbench inputs | One image or two or more PDFs | Shared `FileDropzone` | Stage progress, file/page counts, elapsed time, result states |

## App-level imports (no shared drop zone added)

Workflows `.json` import, Workspace snippet JSON import, Settings/Favorites/Recent backup restore and ASTRA attachment/backup pickers are local, instant settings/backup imports rather than tools. They keep their native file pickers and validate parsed JSON locally.

## Tools without file input

No drag-and-drop or progress UI was added to text, calculator, generator or form tools that do not accept files.

## Notes and limits

- Processing progress is shown only where work is asynchronous or long enough to need it. Very fast operations hide the progress panel behind a short delay to prevent flicker.
- Legacy PDF operations do not implement cancellation; their buttons stay disabled while the operation runs.
- Raster compression limits come from the device profile (pages, megapixels, DPI and maximum input size).
- Verification in this release used Chromium through the cloud browser; Firefox, Safari, Android and low-memory hardware were not available for direct runs.
