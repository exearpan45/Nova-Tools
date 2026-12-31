# NOVA Tools — Phase 1 functionality inventory (static audit)

Generated: 2026-12-31T06:19:10.496Z

**Status: INCOMPLETE by design.** This pass is a static inventory of all registered tools. It records what the codebase contains and what has actually been verified; it does not claim that any untested tool is fully functional.

## Method

- Registry: `src/data/toolCatalog.generated.ts` (the single source of truth for routes).
- Renderer: reproduces `resolveLoaderKey` from `src/tools/ToolDispatcher.tsx` (NOVA3, Lab and Everyday slug sets override the catalog suite) and maps the loader key to its module file.
- Handler evidence: searches the mapped renderer for the slug as a quoted literal. If it is absent (for example, a table-driven lookup), the tool is flagged `handler not located statically` for manual review — not declared broken.
- Processing hints: scans a window around the first slug literal for canvas, pdf-lib, pdf.js, Web Crypto, Web Audio, file reading, Blob downloads, QR library, fetch, Worker, storage, Intl and sanitizer calls.
- Tests: lists existing `scripts/test-*.ts` files that mention the slug as a quoted literal, plus tests importing the same `src/utils/*` modules as the renderer.
- Runtime evidence: `qa/tool-functionality-evidence.json`, written only after an actual test/browser run.

## Summary

| Metric | Count |
| --- | ---: |
| Registered tools inventoried | 331 |
| Slug literal found in mapped renderer | 329 |
| Slug literal not located statically | 2 |
| Tools with runtime evidence recorded | 7 |
| Tools with a direct test-file reference | 229 |
| Tools with processing hints in handler window | 64 |

### Classification

| Classification | Tools |
| --- | ---: |
| unverified — static handler found | 322 |
| tested (unit/algorithm) — UI flow unverified | 7 |
| unverified — handler not located statically | 2 |

### Tools per suite and renderer

| Suite (catalog) | Tools | Loader key | Renderer |
| --- | ---: | --- | --- |
| kit | 66 | kit | `src/tools/novaKitTools.tsx` |
| calculators | 51 | calculators | `src/tools/calculatorTools.tsx` |
| developer | 41 | developer | `src/tools/developerTools.tsx` |
| student | 34 | student | `src/tools/studentTools.tsx` |
| image | 30 | image | `src/tools/imageTools.tsx` |
| text | 27 | text | `src/tools/textTools.tsx` |
| pdf | 25 | pdf | `src/tools/pdfTools.tsx` |
| data | 17 | data | `src/tools/dataTools.tsx` |
| utility | 16 | utility | `src/tools/utilityTools.tsx` |
| security | 9 | security | `src/tools/securityTools.tsx` |
| web | 7 | web | `src/tools/webTools.tsx` |
| design | 5 | design | `src/tools/designTools.tsx` |
| writing | 3 | writing | `src/tools/writingTools.tsx` |

### Renderer modules

| Loader key | Renderer | Tools | Lines | Util imports | Risk markers | Tests importing same utils |
| --- | --- | ---: | ---: | --- | --- | --- |
| calculators | `src/tools/calculatorTools.tsx` | 10 | 928 | `clipboard`, `mathExpression`, `toolValidation` | — | test-existing-tools.ts, test-math-expression.ts |
| data | `src/tools/dataTools.tsx` | 2 | 535 | `clipboard`, `converters` | — | test-converters.ts |
| design | `src/tools/designTools.tsx` | 5 | 456 | `clipboard` | — | — |
| developer | `src/tools/developerTools.tsx` | 25 | 1669 | `clipboard`, `converters`, `devCodecs`, `playground`, `toolValidation` | Math.random | test-converters.ts, test-dev-codecs.ts, test-existing-tools.ts |
| everyday | `src/tools/everydayTools.tsx` | 51 | 874 | `clipboard` | — | — |
| image | `src/tools/imageTools.tsx` | 14 | 832 | `clipboard`, `imageCompression`, `imagePalette`, `safeHtml` | dangerouslySetInnerHTML | test-image-regressions.ts |
| kit | `src/tools/novaKitTools.tsx` | 66 | 1407 | `converters`, `security` | — | test-converters.ts, test-existing-tools.ts, test-security.ts |
| lab | `src/tools/novaLabTools.tsx` | 96 | 1755 | `clipboard`, `converters`, `imageMeta` | — | test-converters.ts, test-image-meta.ts |
| nova3 | `src/tools/nova3Tools.tsx` | 11 | 701 | `nova3` | — | test-nova3.ts |
| pdf | `src/tools/pdfTools.tsx` | 10 | 882 | `clipboard`, `moveArrayItem`, `pdfCompression`, `pdfPageRanges`, `pdfSplitPlan` | — | test-file-order.ts, test-pdf-operations.ts, test-pdf-page-ranges.ts, test-pdf-roundtrip.ts |
| security | `src/tools/securityTools.tsx` | 5 | 525 | `clipboard`, `security` | — | test-existing-tools.ts, test-security.ts |
| student | `src/tools/studentTools.tsx` | 8 | 877 | `clipboard`, `safeMath` | Math.random | — |
| text | `src/tools/textTools.tsx` | 15 | 540 | `clipboard`, `textTransforms` | Math.random | test-existing-tools.ts, test-text-transforms.ts |
| utility | `src/tools/utilityTools.tsx` | 6 | 518 | `clipboard`, `dataUnits` | Math.random | test-data-units.ts |
| web | `src/tools/webTools.tsx` | 5 | 626 | `clipboard`, `toolValidation` | — | test-existing-tools.ts |
| writing | `src/tools/writingTools.tsx` | 2 | 183 | `clipboard`, `markdown` | dangerouslySetInnerHTML | test-markdown.ts |

### Template-level input/output inference

| Template | Tools | Input (inferred) | Output (inferred) |
| --- | ---: | --- | --- |
| calc | 107 | Numeric fields (template-inferred) | Computed numeric result (template-inferred) |
| code | 61 | Pasted code/data text (template-inferred) | Formatted/validated/encoded text (template-inferred) |
| text | 43 | Pasted text (template-inferred) | Transformed text, copyable (template-inferred) |
| data | 40 | Structured data text or table file (template-inferred) | Table, JSON, CSV or converted data (template-inferred) |
| image | 30 | Image file or pasted image source (template-inferred) | Processed image download/preview (template-inferred) |
| generator | 25 | Options/parameters (template-inferred) | Generated text, code, data or downloadable asset (template-inferred) |
| pdf | 25 | PDF file(s) or selected source files (template-inferred) | PDF file(s) or extracted text (template-inferred) |

## Known limitations of this audit

- It does not execute each tool. Output correctness, edge cases, accuracy and bugs per tool are not established by this file.
- Processing hints are textual and shared-window based; they may list capabilities used by a neighbouring handler in the same suite module.
- The template input/output column is inferred from the presentation template and is not a verified format list.
- Loader mapping mirrors `ToolDispatcher.tsx`; if that file changes, this script must be updated to match.
- Existing tests are listed, not all run by this script. See the functionality upgrade report for which tests were actually executed and their results.

## Complete inventory (331 tools)

| Tool | Route | Suite / loader | Template | Handler literal | Processing hints | Test refs | Classification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Calculator | `/tools/calculator` | calculators / calculators | calc | found | — | `test-browser.ts`, `test-search-2.ts`, `test-visual-discovery.ts` | unverified — static handler found |
| Percentage Calculator | `/tools/percentage-calculator` | calculators / calculators | calc | found | — | `test-browser.ts`, `test-search-2.ts` | unverified — static handler found |
| Age Calculator | `/tools/age-calculator` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| BMI Calculator | `/tools/bmi-calculator` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Unit Converter | `/tools/unit-converter` | utility / utility | data | found | — | `test-browser.ts` | unverified — static handler found |
| Temperature Converter | `/tools/temperature-converter` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Data Converter | `/tools/data-converter` | utility / utility | data | found | — | `test-browser.ts` | unverified — static handler found |
| Time Converter | `/tools/time-converter` | utility / utility | data | found | — | `test-browser.ts` | unverified — static handler found |
| Password Generator | `/tools/password-generator` | security / security | generator | found | — | `test-browser.ts` | unverified — static handler found |
| QR Generator | `/tools/qr-generator` | web / web | generator | found | canvas-2d, qr-library | `test-search-2.ts` | unverified — static handler found |
| Word Counter | `/tools/word-counter` | text / text | text | not located | — | `test-browser.ts`, `test-search-2.ts`, `test-visual-discovery.ts` | unverified — handler not located statically |
| Character Counter | `/tools/character-counter` | text / text | text | not located | — | `test-browser.ts` | unverified — handler not located statically |
| Case Converter | `/tools/case-converter` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| JSON Formatter | `/tools/json-formatter` | developer / developer | code | found | canvas-2d, web-crypto, file-reader | `test-activity-api.ts`, `test-browser.ts`, `test-feedback-api.ts`, `test-feedback.ts`, `test-search-2.ts`, `test-visual-discovery.ts` | unverified — static handler found |
| Base64 Tool | `/tools/base64` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| Discount Calculator | `/tools/discount-calculator` | calculators / calculators | calc | found | — | `test-browser.ts`, `test-prerender-escaping.ts` | unverified — static handler found |
| UUID Generator | `/tools/uuid-generator` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| Timestamp Converter | `/tools/timestamp-converter` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| Text Sorter | `/tools/text-sorter` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| URL Encoder & Decoder | `/tools/url-encoder` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| Image Compressor | `/tools/image-compressor` | image / image | image | found | canvas-2d, file-reader, blob-download | `test-search-2.ts`, `test-tool-visuals-api.ts` | tested (unit/algorithm) — UI flow unverified |
| Image Resizer | `/tools/image-resizer` | image / image | image | found | canvas-2d, file-reader, blob-download | — | unverified — static handler found |
| PDF Merger | `/tools/pdf-merger` | pdf / pdf | pdf | found | pdf-lib, file-reader, blob-download | `test-browser.ts`, `test-search-2.ts` | tested (unit/algorithm) — UI flow unverified |
| PDF Splitter | `/tools/pdf-splitter` | pdf / pdf | pdf | found | canvas-2d, pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | — | tested (unit/algorithm) — UI flow unverified |
| Text Diff Checker | `/tools/text-diff` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Lorem Ipsum Generator | `/tools/lorem-ipsum-generator` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Regex Tester | `/tools/regex-tester` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| CGPA Calculator | `/tools/cgpa-calculator` | student / student | calc | found | — | — | unverified — static handler found |
| Scientific Calculator | `/tools/scientific-calculator` | student / student | calc | found | — | — | unverified — static handler found |
| CSS Gradient Generator | `/tools/gradient-generator` | design / design | generator | found | — | — | unverified — static handler found |
| Hash Generator | `/tools/hash-generator` | developer / developer | code | found | canvas-2d, web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| CSV Viewer | `/tools/csv-viewer` | data / data | data | found | — | — | unverified — static handler found |
| Readability Checker | `/tools/readability-checker` | writing / writing | text | found | dompurify | — | unverified — static handler found |
| Random Number Generator | `/tools/random-number` | utility / utility | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Uppercase Converter | `/tools/uppercase-converter` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Lowercase Converter | `/tools/lowercase-converter` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Title Case Converter | `/tools/title-case-converter` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Remove Duplicate Lines | `/tools/remove-duplicate-lines` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Remove Extra Spaces | `/tools/remove-extra-spaces` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Text Reverser | `/tools/text-reverser` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Text Cleaner | `/tools/text-cleaner` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| Find and Replace | `/tools/find-and-replace` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| JSON Validator | `/tools/json-validator` | developer / developer | code | found | canvas-2d, web-crypto, file-reader | `test-browser.ts`, `test-search-2.ts` | unverified — static handler found |
| JSON Minifier | `/tools/json-minifier` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| JSON to CSV Converter | `/tools/json-to-csv` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| CSV to JSON Converter | `/tools/csv-to-json` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| Base64 Encoder | `/tools/base64-encoder` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| Base64 Decoder | `/tools/base64-decoder` | developer / developer | code | found | web-crypto, file-reader | `test-browser.ts` | unverified — static handler found |
| URL Decoder | `/tools/url-decoder` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| JWT Decoder | `/tools/jwt-decoder` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| HTML Entity Encoder | `/tools/html-entity-encoder` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| HTML Entity Decoder | `/tools/html-entity-decoder` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| Random String Generator | `/tools/random-string-generator` | developer / developer | code | found | web-crypto | `test-browser.ts` | unverified — static handler found |
| User Agent Parser | `/tools/user-agent-parser` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| Image to PDF Converter | `/tools/jpg-to-pdf` | pdf / pdf | pdf | found | pdf-lib, file-reader, blob-download | `test-browser.ts` | unverified — static handler found |
| PDF Page Rotator | `/tools/pdf-page-rotator` | pdf / pdf | pdf | found | canvas-2d, pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | `test-browser.ts` | tested (unit/algorithm) — UI flow unverified |
| PDF Page Extractor | `/tools/pdf-page-extractor` | pdf / pdf | pdf | found | canvas-2d, pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | — | tested (unit/algorithm) — UI flow unverified |
| PDF Page Deleter | `/tools/pdf-page-deleter` | pdf / pdf | pdf | found | canvas-2d, pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | — | tested (unit/algorithm) — UI flow unverified |
| File Hash Checker | `/tools/file-hash-checker` | pdf / pdf | pdf | found | pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | `test-browser.ts` | unverified — static handler found |
| File Size Inspector | `/tools/file-size-checker` | pdf / pdf | pdf | found | — | — | unverified — static handler found |
| File Type Inspector | `/tools/file-type-detector` | pdf / pdf | pdf | found | — | — | unverified — static handler found |
| Password Strength Checker | `/tools/password-strength-checker` | security / security | generator | found | — | `test-browser.ts` | unverified — static handler found |
| Checksum Generator & Validator | `/tools/checksum-generator` | security / security | generator | found | — | `test-browser.ts` | unverified — static handler found |
| Memorable Passphrase Generator | `/tools/random-password` | security / security | generator | found | — | `test-browser.ts` | unverified — static handler found |
| Text Encrypt & Decrypt | `/tools/text-encrypt-decrypt` | security / security | generator | found | — | `test-browser.ts` | unverified — static handler found |
| CSS Box Shadow Generator | `/tools/box-shadow-generator` | design / design | generator | found | — | — | unverified — static handler found |
| CSS Border Radius Generator | `/tools/border-radius-generator` | design / design | generator | found | — | — | unverified — static handler found |
| CSS Glassmorphism Generator | `/tools/glassmorphism-generator` | design / design | generator | found | — | — | unverified — static handler found |
| CSS Button Generator | `/tools/css-button-generator` | design / design | generator | found | — | — | unverified — static handler found |
| GPA & CGPA Calculator | `/tools/gpa-calculator` | student / student | calc | found | — | — | unverified — static handler found |
| Pomodoro Focus Timer | `/tools/pomodoro-timer` | student / student | calc | found | — | — | unverified — static handler found |
| Stopwatch & Lap Timer | `/tools/stopwatch` | student / student | calc | found | — | — | unverified — static handler found |
| Fraction Calculator | `/tools/fraction-calculator` | student / student | calc | found | — | — | unverified — static handler found |
| Random Question & Decision Picker | `/tools/random-question-picker` | student / student | calc | found | — | — | unverified — static handler found |
| URL Parser & Inspector | `/tools/url-parser` | web / web | generator | found | blob-download, qr-library | — | unverified — static handler found |
| HTML Meta Tags Generator | `/tools/meta-tag-generator` | web / web | generator | found | — | — | unverified — static handler found |
| Live Contrast Checker | `/tools/hex-color-tools` | web / web | generator | found | — | — | unverified — static handler found |
| Robots.txt Generator | `/tools/robots-txt-generator` | web / web | generator | found | — | — | unverified — static handler found |
| JPG to PNG Converter | `/tools/jpg-to-png` | image / image | image | found | file-reader, dompurify | — | unverified — static handler found |
| PNG to JPG Converter | `/tools/png-to-jpg` | image / image | image | found | file-reader, dompurify | — | unverified — static handler found |
| WebP to PNG Converter | `/tools/webp-to-png` | image / image | image | found | file-reader, dompurify | — | unverified — static handler found |
| WebP to JPG Converter | `/tools/webp-to-jpg` | image / image | image | found | file-reader, blob-download, dompurify | — | unverified — static handler found |
| Image Grayscale Filter | `/tools/image-grayscale` | image / image | image | found | file-reader, blob-download, dompurify | — | unverified — static handler found |
| Image Blur Tool | `/tools/image-blur` | image / image | image | found | canvas-2d, file-reader, blob-download | — | unverified — static handler found |
| Image Rotator | `/tools/image-rotate` | image / image | image | found | — | — | unverified — static handler found |
| Image Flipper | `/tools/image-flip` | image / image | image | found | — | — | unverified — static handler found |
| Image Color Eyedropper | `/tools/color-picker-image` | image / image | image | found | — | — | unverified — static handler found |
| Image Color Palette Extractor | `/tools/color-palette-generator` | image / image | image | found | — | — | unverified — static handler found |
| Image to Base64 Data URL | `/tools/image-base64` | image / image | image | found | — | — | unverified — static handler found |
| SVG Viewer & Code Tester | `/tools/svg-previewer` | image / image | image | found | canvas-2d, blob-download, dompurify | — | unverified — static handler found |
| PDF Compressor | `/tools/pdf-compressor` | pdf / pdf | pdf | found | canvas-2d, pdf-lib, pdfjs-dist, web-crypto, file-reader, blob-download | — | tested (unit/algorithm) — UI flow unverified |
| Random Choice Picker | `/tools/random-choice` | utility / utility | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Number Base Converter | `/tools/number-base-converter` | utility / utility | data | found | — | `test-browser.ts` | unverified — static handler found |
| Markdown Editor & Live Previewer | `/tools/markdown-editor` | writing / writing | text | found | dompurify | — | unverified — static handler found |
| Text to URL Slug Converter | `/tools/text-to-slug` | text / text | text | found | — | `test-browser.ts` | unverified — static handler found |
| HTML Formatter & Beautifier | `/tools/html-formatter` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| CSS Formatter & Beautifier | `/tools/css-formatter` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| SQL Query Formatter | `/tools/sql-formatter` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| HTTP Status Code Reference | `/tools/http-status-codes` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| Goods & Services Tax (GST) Calculator | `/tools/gst-calculator` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Loan EMI Calculator | `/tools/emi-calculator` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Date Difference Calculator | `/tools/date-difference-calculator` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Roman Numeral Converter | `/tools/roman-numeral-converter` | calculators / calculators | calc | found | — | `test-browser.ts` | unverified — static handler found |
| Live Code Playground | `/tools/code-playground` | developer / developer | code | found | blob-download | `test-browser.ts` | unverified — static handler found |
| File Inspector & Hex Viewer | `/tools/file-inspector` | developer / developer | code | found | — | `test-browser.ts` | unverified — static handler found |
| CSV-to-Chart Generator | `/tools/chart-generator` | data / data | generator | found | — | — | unverified — static handler found |
| Interactive Periodic Table | `/tools/periodic-table` | student / student | calc | found | — | — | unverified — static handler found |
| Sentence Case Converter | `/tools/sentence-case-converter` | text / everyday | text | found | — | — | unverified — static handler found |
| Text Repeater | `/tools/text-repeater` | text / everyday | text | found | — | — | unverified — static handler found |
| Word Frequency Counter | `/tools/word-frequency-counter` | text / everyday | text | found | — | — | unverified — static handler found |
| Line Numbering Tool | `/tools/line-numbering-tool` | text / everyday | text | found | — | — | unverified — static handler found |
| Email Extractor | `/tools/email-extractor` | text / everyday | text | found | — | — | unverified — static handler found |
| URL Extractor | `/tools/url-extractor` | text / everyday | text | found | — | — | unverified — static handler found |
| Remove Punctuation | `/tools/remove-punctuation` | text / everyday | text | found | — | — | unverified — static handler found |
| CSS Minifier | `/tools/css-minifier` | developer / everyday | code | found | — | — | unverified — static handler found |
| JavaScript Minifier | `/tools/javascript-minifier` | developer / everyday | code | found | — | — | unverified — static handler found |
| XML Formatter | `/tools/xml-formatter` | developer / everyday | code | found | — | — | unverified — static handler found |
| HTML to Text | `/tools/html-to-text` | developer / everyday | code | found | — | — | unverified — static handler found |
| Simple Interest Calculator | `/tools/simple-interest-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Compound Interest Calculator | `/tools/compound-interest-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Profit and Loss Calculator | `/tools/profit-loss-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Average Calculator | `/tools/average-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Ratio Calculator | `/tools/ratio-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Percentage Change Calculator | `/tools/percentage-change-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Prime Number Checker | `/tools/prime-number-checker` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Factorial Calculator | `/tools/factorial-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| GCD and LCM Calculator | `/tools/gcd-lcm-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Number to Words | `/tools/number-to-words` | utility / everyday | data | found | — | — | unverified — static handler found |
| Scientific Notation Converter | `/tools/scientific-notation-converter` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Working Days Calculator | `/tools/working-days-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Pressure Converter | `/tools/pressure-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Energy Converter | `/tools/energy-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Power Converter | `/tools/power-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Angle Converter | `/tools/angle-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Frequency Converter | `/tools/frequency-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Fuel Economy Converter | `/tools/fuel-economy-converter` | utility / everyday | data | found | — | — | unverified — static handler found |
| Word Density Checker | `/tools/word-density-checker` | text / everyday | text | found | — | — | unverified — static handler found |
| Unit Price Calculator | `/tools/unit-price-calculator` | calculators / everyday | calc | found | — | — | unverified — static handler found |
| Base64 to Image | `/tools/base64-to-image` | image / everyday | image | found | — | — | unverified — static handler found |
| Favicon Generator | `/tools/favicon-generator` | image / everyday | image | found | — | — | unverified — static handler found |
| Image Metadata Viewer | `/tools/image-metadata-viewer` | image / everyday | image | found | — | — | unverified — static handler found |
| PDF Page Counter | `/tools/pdf-page-counter` | pdf / everyday | pdf | found | — | — | unverified — static handler found |
| PDF Metadata Viewer | `/tools/pdf-metadata-viewer` | pdf / everyday | pdf | found | — | — | unverified — static handler found |
| PDF Watermark Tool | `/tools/pdf-watermark` | pdf / everyday | pdf | found | — | — | unverified — static handler found |
| World Clock | `/tools/world-clock` | utility / everyday | calc | found | — | — | unverified — static handler found |
| Countdown Timer | `/tools/countdown-timer` | utility / everyday | calc | found | — | — | unverified — static handler found |
| PIN Generator | `/tools/pin-generator` | security / everyday | generator | found | — | — | unverified — static handler found |
| Username Generator | `/tools/username-generator` | security / everyday | generator | found | — | — | unverified — static handler found |
| Random Date Generator | `/tools/random-date-generator` | utility / everyday | calc | found | — | — | unverified — static handler found |
| Sitemap XML Generator | `/tools/sitemap-xml-generator` | web / everyday | generator | found | — | — | unverified — static handler found |
| UTM Builder | `/tools/utm-builder` | web / everyday | generator | found | — | — | unverified — static handler found |
| ROT13 Converter | `/tools/rot13-converter` | text / everyday | text | found | — | — | unverified — static handler found |
| Morse Code Converter | `/tools/morse-code-converter` | text / everyday | text | found | — | — | unverified — static handler found |
| Binary to Text Converter | `/tools/binary-text-converter` | text / everyday | text | found | — | — | unverified — static handler found |
| HMAC Generator | `/tools/hmac-generator` | security / everyday | generator | found | — | — | unverified — static handler found |
| CRC32 Checksum | `/tools/crc32-checksum` | security / everyday | generator | found | — | — | unverified — static handler found |
| Checklist Maker | `/tools/checklist-maker` | student / everyday | calc | found | — | — | unverified — static handler found |
| Daily Task Planner | `/tools/daily-task-planner` | student / everyday | calc | found | — | — | unverified — static handler found |
| Remove Line Breaks | `/tools/remove-line-breaks` | kit / kit | text | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Reverse Lines | `/tools/reverse-lines` | kit / kit | text | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Sort Lines by Length | `/tools/sort-lines-by-length` | kit / kit | text | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Extract Numbers | `/tools/extract-numbers` | kit / kit | text | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Extract Hashtags | `/tools/extract-hashtags` | kit / kit | text | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Duplicate Word Remover | `/tools/duplicate-word-remover` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Vowel and Consonant Counter | `/tools/vowel-consonant-counter` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Palindrome Checker | `/tools/palindrome-checker` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Leetspeak Converter | `/tools/leetspeak-converter` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| NATO Alphabet Converter | `/tools/nato-alphabet-converter` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Tabs to Spaces | `/tools/tabs-to-spaces` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Text to JSON Array | `/tools/text-to-json-array` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Emoji Remover | `/tools/emoji-remover` | kit / kit | text | found | — | `test-novakit.ts` | unverified — static handler found |
| Camel Case Converter | `/tools/camel-case-converter` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Snake Case Converter | `/tools/snake-case-converter` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Kebab Case Converter | `/tools/kebab-case-converter` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Pascal Case Converter | `/tools/pascal-case-converter` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Constant Case Converter | `/tools/constant-case-converter` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| HTML Minifier | `/tools/html-minifier` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| XML to JSON | `/tools/xml-to-json` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| JSON to XML | `/tools/json-to-xml` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| JSON Escape and Unescape | `/tools/json-escape-unescape` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Query String to JSON | `/tools/query-string-to-json` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| JSON to Query String | `/tools/json-to-query-string` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Cron Expression Helper | `/tools/cron-expression-helper` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| CSS Specificity Calculator | `/tools/css-specificity-calculator` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| MIME Type Lookup | `/tools/mime-type-lookup` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Regex Escape | `/tools/regex-escape` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| JSON to Markdown Table | `/tools/json-to-markdown-table` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| WCAG Contrast Checker | `/tools/wcag-contrast-checker` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| SEO Meta Length Checker | `/tools/seo-meta-length-checker` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Heading Structure Checker | `/tools/heading-structure-checker` | kit / kit | code | found | — | — | unverified — static handler found |
| Hreflang Tag Generator | `/tools/hreflang-generator` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| SVG to Data URI | `/tools/svg-to-data-uri` | kit / kit | code | found | — | `test-novakit.ts` | unverified — static handler found |
| Base32 Encoder | `/tools/base32-encoder` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Base32 Decoder | `/tools/base32-decoder` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Base58 Encoder | `/tools/base58-encoder` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Base58 Decoder | `/tools/base58-decoder` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Unicode Escape Converter | `/tools/unicode-escape-converter` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| TSV to CSV | `/tools/tsv-to-csv` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| CSV to Markdown Table | `/tools/csv-to-markdown-table` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| RGB to HEX Converter | `/tools/rgb-to-hex` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| HEX to HSL Converter | `/tools/hex-to-hsl` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Colour Shades Generator | `/tools/color-shades-generator` | kit / kit | generator | found | — | `test-novakit.ts` | unverified — static handler found |
| PX to REM Converter | `/tools/px-to-rem-converter` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Aspect Ratio Calculator | `/tools/aspect-ratio-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Date Add or Subtract Days | `/tools/date-add-days` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Week Number Calculator | `/tools/week-number-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Leap Year Checker | `/tools/leap-year-checker` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Day of Week Finder | `/tools/day-of-week-finder` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Time Zone Converter | `/tools/timezone-converter` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Tip Calculator | `/tools/tip-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| CAGR Calculator | `/tools/cagr-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| ROI Calculator | `/tools/roi-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Break-Even Calculator | `/tools/break-even-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Inflation Calculator | `/tools/inflation-calculator` | kit / kit | calc | found | intl-format | `test-novakit.ts` | unverified — static handler found |
| Overtime Pay Calculator | `/tools/overtime-pay-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Salary to Hourly Calculator | `/tools/salary-to-hourly-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Savings Goal Calculator | `/tools/savings-goal-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Standard Deviation Calculator | `/tools/standard-deviation-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Running Pace Calculator | `/tools/pace-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Electricity Cost Calculator | `/tools/electricity-cost-calculator` | kit / kit | calc | found | — | `test-novakit.ts` | unverified — static handler found |
| Passphrase Generator | `/tools/passphrase-generator` | kit / kit | generator | found | — | `test-novakit.ts` | unverified — static handler found |
| Card Number Validator | `/tools/card-number-validator` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| IBAN Validator | `/tools/iban-validator` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| Email Address Validator | `/tools/email-validator` | kit / kit | data | found | — | `test-novakit.ts` | unverified — static handler found |
| PDF Page Numberer | `/tools/pdf-page-numberer` | pdf / lab | pdf | found | pdf-lib | — | unverified — static handler found |
| PDF Bates Numberer | `/tools/pdf-bates-numberer` | pdf / lab | pdf | found | pdf-lib | — | unverified — static handler found |
| PDF Page Size Report | `/tools/pdf-page-size-report` | pdf / lab | pdf | found | pdf-lib | — | unverified — static handler found |
| PDF Page Number Preview | `/tools/pdf-page-number-preview` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| PDF Print Margin Calculator | `/tools/pdf-print-margin-calculator` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| PDF Booklet Page Order | `/tools/pdf-booklet-page-order` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| PDF Page Scale Calculator | `/tools/pdf-page-scale-calculator` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| Pages Per Sheet Calculator | `/tools/pdf-pages-per-sheet-calculator` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| PDF Bleed Size Calculator | `/tools/pdf-print-bleed-calculator` | pdf / lab | pdf | found | — | `test-novalab.ts` | unverified — static handler found |
| Image Cropper | `/tools/image-crop-tool` | image / lab | image | found | pdf-lib | — | unverified — static handler found |
| Image DPI Resizer | `/tools/image-dpi-resizer` | image / lab | image | found | pdf-lib | — | unverified — static handler found |
| Image Format Converter | `/tools/image-format-converter` | image / lab | image | found | pdf-lib | — | unverified — static handler found |
| Image DPI Calculator | `/tools/image-dpi-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Image Print Size Calculator | `/tools/image-print-size-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Megapixel Calculator | `/tools/image-megapixel-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Crop Ratio Calculator | `/tools/image-crop-ratio-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Screen Pixel Density Calculator | `/tools/image-pixel-density-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Image Fit Calculator | `/tools/image-fit-calculator` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| Image Batch Size Planner | `/tools/image-batch-size-planner` | image / lab | image | found | — | `test-novalab.ts` | unverified — static handler found |
| YAML to JSON | `/tools/yaml-to-json` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to YAML | `/tools/json-to-yaml` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| CSV to XML | `/tools/csv-to-xml` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| XML to CSV | `/tools/xml-to-csv` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| CSV to SQL Insert | `/tools/csv-to-sql` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to SQL Insert | `/tools/json-to-sql` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| Markdown to HTML | `/tools/markdown-to-html` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| HTML to Markdown | `/tools/html-to-markdown` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| INI to JSON | `/tools/ini-to-json` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to INI | `/tools/json-to-ini` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| Properties to JSON | `/tools/properties-to-json` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to Properties | `/tools/json-to-properties` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| CSV to HTML Table | `/tools/csv-to-html-table` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| HTML Table to CSV | `/tools/html-table-to-csv` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON Lines to JSON | `/tools/jsonl-to-json` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to JSON Lines | `/tools/json-to-jsonl` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON Schema Generator | `/tools/json-schema-generator` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to TypeScript | `/tools/json-to-typescript` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| Fixed Width to CSV | `/tools/fixed-width-to-csv` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| CSV to Fixed Width | `/tools/csv-to-fixed-width` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| TSV to JSON | `/tools/tsv-to-json` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| JSON to TSV | `/tools/json-to-tsv` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| HTML to Plain Text | `/tools/html-to-plain-text` | developer / lab | code | found | — | `test-novalab.ts` | unverified — static handler found |
| CSV Column Picker | `/tools/csv-column-picker` | data / lab | data | found | — | `test-novalab.ts` | unverified — static handler found |
| GPA from Credits | `/tools/gpa-from-credits` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Grade Scale Converter | `/tools/grade-scale-converter` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| CGPA to Percentage | `/tools/cgpa-to-percentage` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Percentage to CGPA | `/tools/percentage-to-cgpa` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Attendance Percentage | `/tools/attendance-percentage` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Classes to Reach Attendance | `/tools/classes-to-reach-attendance` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Marks Needed to Pass | `/tools/marks-needed-to-pass` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Final Score Needed | `/tools/final-score-needed` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Exam Percentage | `/tools/exam-percentage` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Percentile Calculator | `/tools/percentile-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Z-Score Calculator | `/tools/z-score-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Study Hours Planner | `/tools/study-hours-planner` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Reading Time Calculator | `/tools/reading-time-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Semester GPA Projection | `/tools/semester-gpa-projection` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Quiz Average Calculator | `/tools/quiz-average-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Time Per Question Planner | `/tools/time-per-question-planner` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Grade Curve Calculator | `/tools/grade-curve-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Weighted Average Marks | `/tools/weighted-average-marks` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Marks Improvement Needed | `/tools/marks-improvement-needed` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Attendance Bunk Budget | `/tools/attendance-bunk-budget` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Exam Countdown | `/tools/exam-countdown-days` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Credits to Graduation | `/tools/credits-to-graduation` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Subject Grade Averager | `/tools/subject-grade-averager` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Test Score Calculator | `/tools/test-score-calculator` | student / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Profit Margin Calculator | `/tools/profit-margin-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Markup Calculator | `/tools/markup-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Target Selling Price | `/tools/target-selling-price` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Sales Tax Calculator | `/tools/sales-tax-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Reverse Tax Calculator | `/tools/reverse-tax-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Discount Stack Calculator | `/tools/discount-stack-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Invoice Total Calculator | `/tools/invoice-total-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Invoice Due Date Calculator | `/tools/invoice-due-date-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Late Fee Calculator | `/tools/late-fee-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Commission Calculator | `/tools/commission-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Salary Hike Calculator | `/tools/salary-hike-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Payroll Deduction Calculator | `/tools/payroll-deduction-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Straight Line Depreciation | `/tools/straight-line-depreciation` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Declining Balance Depreciation | `/tools/declining-balance-depreciation` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Loan Payment Summary | `/tools/loan-payment-summary` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| NPV Calculator | `/tools/npv-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Future Value Calculator | `/tools/future-value-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Present Value Calculator | `/tools/present-value-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Rental Yield Calculator | `/tools/rental-yield-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Customer Acquisition Cost | `/tools/cac-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Customer Lifetime Value | `/tools/ltv-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Churn Rate Calculator | `/tools/churn-rate-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Conversion Rate Calculator | `/tools/conversion-rate-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| ROAS Calculator | `/tools/roas-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| EOQ Calculator | `/tools/eoq-calculator` | calculators / lab | calc | found | — | `test-novalab.ts` | unverified — static handler found |
| Reorder Point Calculator | `/tools/reorder-point-calculator` | calculators / lab | calc | found | pdf-lib | `test-novalab.ts` | unverified — static handler found |
| Inventory Turnover Calculator | `/tools/inventory-turnover-calculator` | calculators / lab | calc | found | pdf-lib | `test-novalab.ts` | unverified — static handler found |
| Cash Runway Calculator | `/tools/cash-runway-calculator` | calculators / lab | calc | found | pdf-lib | `test-novalab.ts` | unverified — static handler found |
| Price Per Unit Comparator | `/tools/price-per-unit-comparator` | calculators / lab | calc | found | pdf-lib | `test-novalab.ts` | unverified — static handler found |
| PDF Metadata Editor | `/tools/pdf-metadata-editor` | pdf / nova3 | pdf | found | — | `test-nova3.ts` | unverified — static handler found |
| PDF Page Comparison | `/tools/pdf-page-comparison` | pdf / nova3 | pdf | found | — | `test-nova3.ts` | unverified — static handler found |
| PDF Blank Page Detector | `/tools/pdf-blank-page-detector` | pdf / nova3 | pdf | found | — | `test-nova3.ts` | unverified — static handler found |
| SVG Optimizer | `/tools/svg-optimizer` | image / nova3 | image | found | — | — | unverified — static handler found |
| Image Sprite Sheet Generator | `/tools/image-sprite-sheet-generator` | image / nova3 | image | found | — | `test-nova3.ts` | unverified — static handler found |
| Responsive Image Generator | `/tools/responsive-image-generator` | image / nova3 | image | found | — | `test-nova3.ts` | unverified — static handler found |
| TOML Formatter & Validator | `/tools/toml-formatter` | developer / nova3 | code | found | — | — | unverified — static handler found |
| Open Graph Preview Generator | `/tools/open-graph-preview` | developer / nova3 | generator | found | — | `test-nova3.ts` | unverified — static handler found |
| HTTP Header Analyzer | `/tools/http-header-analyzer` | developer / nova3 | code | found | — | — | unverified — static handler found |
| Meeting Notes Formatter | `/tools/meeting-notes-formatter` | writing / nova3 | text | found | — | — | unverified — static handler found |
| Text Template Generator | `/tools/text-template-generator` | text / nova3 | text | found | — | `test-nova3.ts` | unverified — static handler found |
