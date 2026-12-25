# NOVA Tools — Individual Tool Page UI Upgrade

## Summary

- Registered tools in the public registry: **331**
- Tools mapped to the shared individual page shell (header, description, workspace, quick navigation, guide and related sections): **331**
- Tools mapped to a purpose profile: **331**
- Tools mapped to a real renderer file: **331**
- Tools whose renderer contains direct accessibility and semantic control updates: **331**
- Tools with bespoke interactive previews that intentionally keep their own rendering logic: **72**
- Static audit gaps remaining: **0**

This audit checks source wiring. The browser route loop is the runtime check and must be run separately; its observed result is reported in the hand-off message, not inferred from this document.

## What changed for every tool

1. **Shared individual page shell** in `src/pages/ToolDetailPage.tsx`: tool icon, suite/free/private pills, page description marker, quick section navigation, workspace heading, guide cards, FAQ, related guides and related tools. Existing rating, feedback, favorite, share, guide loading and route behaviour are preserved.
2. **Shared studio design layer** in `src/styles/nova-tool-studio.css`, imported after the existing tool redesign stylesheet. It styles the page header, workspace, panels, fields, buttons, notices, inputs, output surfaces, guide cards and responsive states without changing tool processing.
3. **Purpose profile attribute** in `src/config/toolUiProfiles.ts` and `src/tools/ToolDispatcher.tsx`: every workspace receives `data-tool-profile` and every page receives the matching `data-tool-ui` value.
4. **Progressive accessibility helper** in `src/tools/workspaceEnhancements.ts`: links nearby plain labels, adds fallback accessible names to unnamed controls or icon buttons, and observes new controls with a `MutationObserver`.
5. **Direct renderer upgrades** in every suite and supporting component: shared `ToolPanel`/`ToolField`/`ToolButton`/`ToolNotice` primitives, accessible labels and pressed/busy states, live regions, primary/reset action markers, keyboard-accessible image and PDF dropzones, and an accessible shared `FileDropzone`. Tool processing, routes, options and integrations were not changed.

## Static audit checks

| Check | Result |
| --- | --- |
| pageShell | pass |
| dispatcherProfile | pass |
| stylesheetImported | pass |
| stylesheetPresent | pass |
| accessibilityHelper | pass |
| sharedPrimitives | pass |
| dropzone | pass |

- Missing direct-upgrade files: none
- Tools without a mapped renderer: none
- Renderers missing accessibility/control signals: none

## Tools by suite

| Suite | Tools |
| --- | ---: |
| calculators | 51 |
| data | 17 |
| design | 5 |
| developer | 41 |
| image | 30 |
| kit | 66 |
| pdf | 25 |
| security | 9 |
| student | 34 |
| text | 27 |
| utility | 16 |
| web | 7 |
| writing | 3 |

## Tools by UI profile

| Profile | Tools |
| --- | ---: |
| calculator | 84 |
| code | 50 |
| data | 18 |
| document | 25 |
| file | 27 |
| picker | 16 |
| text | 30 |
| visual | 15 |
| workspace | 66 |

## Tools by renderer

| Renderer | Tools |
| --- | ---: |
| `src/tools/calculatorTools.tsx` | 10 |
| `src/tools/dataTools.tsx` | 2 |
| `src/tools/designTools.tsx` | 5 |
| `src/tools/developerTools.tsx` | 25 |
| `src/tools/everydayTools.tsx` | 51 |
| `src/tools/imageTools.tsx` | 14 |
| `src/tools/nova3Tools.tsx` | 11 |
| `src/tools/novaKitTools.tsx` | 66 |
| `src/tools/novaLabTools.tsx` | 96 |
| `src/tools/pdfTools.tsx` | 10 |
| `src/tools/securityTools.tsx` | 5 |
| `src/tools/studentTools.tsx` | 8 |
| `src/tools/textTools.tsx` | 15 |
| `src/tools/utilityTools.tsx` | 6 |
| `src/tools/webTools.tsx` | 5 |
| `src/tools/writingTools.tsx` | 2 |

## Documented custom-layout tools

These **72** tools keep their own interactive preview, canvas, document viewer, picker or file workspace. They were not forced into a generic result panel because their input/output structure is purpose-specific. Each one still receives the shared page shell, studio stylesheet, purpose profile and progressive accessibility layer. Where direct improvements were safe (labels, live regions, keyboard access, semantic buttons, copy button names and status roles), they were added in the renderer.

| Tool slug | Suite | Profile | Renderer |
| --- | --- | --- | --- |
| `qr-generator` | web | visual | `src/tools/webTools.tsx` |
| `image-compressor` | image | file | `src/tools/imageTools.tsx` |
| `image-resizer` | image | file | `src/tools/imageTools.tsx` |
| `pdf-merger` | pdf | document | `src/tools/pdfTools.tsx` |
| `pdf-splitter` | pdf | document | `src/tools/pdfTools.tsx` |
| `gradient-generator` | design | visual | `src/tools/designTools.tsx` |
| `jpg-to-pdf` | pdf | document | `src/tools/pdfTools.tsx` |
| `pdf-page-rotator` | pdf | document | `src/tools/pdfTools.tsx` |
| `pdf-page-extractor` | pdf | document | `src/tools/pdfTools.tsx` |
| `pdf-page-deleter` | pdf | document | `src/tools/pdfTools.tsx` |
| `file-hash-checker` | pdf | document | `src/tools/pdfTools.tsx` |
| `file-size-checker` | pdf | document | `src/tools/pdfTools.tsx` |
| `file-type-detector` | pdf | document | `src/tools/pdfTools.tsx` |
| `box-shadow-generator` | design | visual | `src/tools/designTools.tsx` |
| `border-radius-generator` | design | visual | `src/tools/designTools.tsx` |
| `glassmorphism-generator` | design | visual | `src/tools/designTools.tsx` |
| `css-button-generator` | design | visual | `src/tools/designTools.tsx` |
| `meta-tag-generator` | web | visual | `src/tools/webTools.tsx` |
| `hex-color-tools` | web | visual | `src/tools/webTools.tsx` |
| `jpg-to-png` | image | file | `src/tools/imageTools.tsx` |
| `png-to-jpg` | image | file | `src/tools/imageTools.tsx` |
| `webp-to-png` | image | file | `src/tools/imageTools.tsx` |
| `webp-to-jpg` | image | file | `src/tools/imageTools.tsx` |
| `image-grayscale` | image | file | `src/tools/imageTools.tsx` |
| `image-blur` | image | file | `src/tools/imageTools.tsx` |
| `image-rotate` | image | file | `src/tools/imageTools.tsx` |
| `image-flip` | image | file | `src/tools/imageTools.tsx` |
| `color-picker-image` | image | visual | `src/tools/imageTools.tsx` |
| `color-palette-generator` | image | file | `src/tools/imageTools.tsx` |
| `image-base64` | image | file | `src/tools/imageTools.tsx` |
| `svg-previewer` | image | visual | `src/tools/imageTools.tsx` |
| `pdf-compressor` | pdf | document | `src/tools/pdfTools.tsx` |
| `code-playground` | developer | code | `src/tools/developerTools.tsx` |
| `file-inspector` | developer | file | `src/tools/developerTools.tsx` |
| `chart-generator` | data | data | `src/tools/dataTools.tsx` |
| `periodic-table` | student | data | `src/tools/studentTools.tsx` |
| `base64-to-image` | image | file | `src/tools/everydayTools.tsx` |
| `favicon-generator` | image | file | `src/tools/everydayTools.tsx` |
| `image-metadata-viewer` | image | file | `src/tools/everydayTools.tsx` |
| `pdf-page-counter` | pdf | document | `src/tools/everydayTools.tsx` |
| `pdf-metadata-viewer` | pdf | document | `src/tools/everydayTools.tsx` |
| `pdf-watermark` | pdf | document | `src/tools/everydayTools.tsx` |
| `world-clock` | utility | picker | `src/tools/everydayTools.tsx` |
| `countdown-timer` | utility | picker | `src/tools/everydayTools.tsx` |
| `sitemap-xml-generator` | web | visual | `src/tools/everydayTools.tsx` |
| `utm-builder` | web | visual | `src/tools/everydayTools.tsx` |
| `pdf-page-numberer` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-bates-numberer` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-page-size-report` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-page-number-preview` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-print-margin-calculator` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-booklet-page-order` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-page-scale-calculator` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-pages-per-sheet-calculator` | pdf | document | `src/tools/novaLabTools.tsx` |
| `pdf-print-bleed-calculator` | pdf | document | `src/tools/novaLabTools.tsx` |
| `image-crop-tool` | image | file | `src/tools/novaLabTools.tsx` |
| `image-dpi-resizer` | image | file | `src/tools/novaLabTools.tsx` |
| `image-format-converter` | image | file | `src/tools/novaLabTools.tsx` |
| `image-dpi-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-print-size-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-megapixel-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-crop-ratio-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-pixel-density-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-fit-calculator` | image | file | `src/tools/novaLabTools.tsx` |
| `image-batch-size-planner` | image | file | `src/tools/novaLabTools.tsx` |
| `pdf-metadata-editor` | pdf | document | `src/tools/nova3Tools.tsx` |
| `pdf-page-comparison` | pdf | document | `src/tools/nova3Tools.tsx` |
| `pdf-blank-page-detector` | pdf | document | `src/tools/nova3Tools.tsx` |
| `svg-optimizer` | image | file | `src/tools/nova3Tools.tsx` |
| `image-sprite-sheet-generator` | image | visual | `src/tools/nova3Tools.tsx` |
| `responsive-image-generator` | image | visual | `src/tools/nova3Tools.tsx` |
| `open-graph-preview` | developer | visual | `src/tools/nova3Tools.tsx` |

## Tools that could not be safely updated

None. Every registered tool receives the shared shell, stylesheet, profile and accessibility layer, and every renderer received direct source-level accessibility or semantic updates. Custom previews retain their own rendering code by design.

## Verification commands

- Static UI audit: `npm run audit:ui`
- Typecheck: `npm run lint` and `npm run lint:browser`
- Full build and existing test suite: `npm run build`
- Browser route and accessibility loop (all registered tools, desktop and 390px mobile): `npm run test:browser`
