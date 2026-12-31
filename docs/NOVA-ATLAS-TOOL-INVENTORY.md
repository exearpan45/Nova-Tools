# NOVA ATLAS / 2026 — Tool Inventory

Generated 2026-12-31T05:46:46.376Z by `scripts/atlas-tool-audit.ts` from the generated catalog, `toolWorkflows.ts` and the batch slug sets.

## Headline counts

| Measure | Count |
| --- | --- |
| Tools discovered in registry | 331 |
| Unique slugs | 331 |
| Browser-rendered in preview (route opened, no page errors, no overflow) | 2 |
| Upload → process → download exercised in browser | 0 |
| Template-styled only (not yet opened in browser) | 329 |
| Tools with rewritten per-tool JSX for the 2026 brief | 0 |

“Redesigned” in this inventory means the shared ATLAS + NOVA 2026 + Pure Light workspace layer — the template header, stage attributes and token set — applies to the tool page. It does not mean the tool’s own JSX or logic was rewritten. No tool was operated end-to-end in the preview browser, so none is marked interaction-tested.

## By suite

| Suite | Tools |
| --- | --- |
| kit | 66 |
| calculators | 51 |
| developer | 41 |
| student | 34 |
| image | 30 |
| text | 27 |
| pdf | 25 |
| data | 17 |
| utility | 16 |
| security | 9 |
| web | 7 |
| design | 5 |
| writing | 3 |

## By workflow template

| Template | Tools |
| --- | --- |
| Calculator workspace | 107 |
| Developer workspace | 61 |
| Text workspace | 43 |
| Converter workspace | 40 |
| Image workspace | 30 |
| Generator workspace | 25 |
| PDF workspace | 25 |

## By renderer module

| Module | Tools |
| --- | --- |
| src/tools/novaLabTools.tsx | 96 |
| src/tools/novaKitTools.tsx | 66 |
| src/tools/everydayTools.tsx (re-exports everydayMediaTools.tsx) | 51 |
| src/tools/developerTools.tsx | 25 |
| src/tools/textTools.tsx | 15 |
| src/tools/imageTools.tsx | 14 |
| src/tools/nova3Tools.tsx | 11 |
| src/tools/calculatorTools.tsx | 10 |
| src/tools/pdfTools.tsx | 10 |
| src/tools/studentTools.tsx | 8 |
| src/tools/utilityTools.tsx | 6 |
| src/tools/designTools.tsx | 5 |
| src/tools/securityTools.tsx | 5 |
| src/tools/webTools.tsx | 5 |
| src/tools/dataTools.tsx | 2 |
| src/tools/writingTools.tsx | 2 |

## Verification status

### Browser-rendered in preview (2)

| Tool | Viewport | Evidence | Upload/process/download |
| --- | --- | --- | --- |
| `image-compressor` | desktop 1365x860 | Template header, dropzone and guide rendered under the 2026 tokens. Upload/compress/download not exercised. | Not exercised |
| `pdf-compressor` | desktop 1365x860 | PDF workspace head and dropzone rendered; dropzone tile icon still uses a rose tint. Upload/compress/download not exercised. | Not exercised |

### Template-styled, not browser-verified (329)

These routes receive the shared template layer in source but were **not opened in the preview browser** during this pass. Treat them as unverified.

`calculator`, `percentage-calculator`, `age-calculator`, `bmi-calculator`, `unit-converter`, `temperature-converter`, `data-converter`, `time-converter`, `password-generator`, `qr-generator`, `word-counter`, `character-counter`, `case-converter`, `json-formatter`, `base64`, `discount-calculator`, `uuid-generator`, `timestamp-converter`, `text-sorter`, `url-encoder`, `image-resizer`, `pdf-merger`, `pdf-splitter`, `text-diff`, `lorem-ipsum-generator`, `regex-tester`, `cgpa-calculator`, `scientific-calculator`, `gradient-generator`, `hash-generator`, `csv-viewer`, `readability-checker`, `random-number`, `uppercase-converter`, `lowercase-converter`, `title-case-converter`, `remove-duplicate-lines`, `remove-extra-spaces`, `text-reverser`, `text-cleaner`, `find-and-replace`, `json-validator`, `json-minifier`, `json-to-csv`, `csv-to-json`, `base64-encoder`, `base64-decoder`, `url-decoder`, `jwt-decoder`, `html-entity-encoder`, `html-entity-decoder`, `random-string-generator`, `user-agent-parser`, `jpg-to-pdf`, `pdf-page-rotator`, `pdf-page-extractor`, `pdf-page-deleter`, `file-hash-checker`, `file-size-checker`, `file-type-detector`, `password-strength-checker`, `checksum-generator`, `random-password`, `text-encrypt-decrypt`, `box-shadow-generator`, `border-radius-generator`, `glassmorphism-generator`, `css-button-generator`, `gpa-calculator`, `pomodoro-timer`, `stopwatch`, `fraction-calculator`, `random-question-picker`, `url-parser`, `meta-tag-generator`, `hex-color-tools`, `robots-txt-generator`, `jpg-to-png`, `png-to-jpg`, `webp-to-png`, `webp-to-jpg`, `image-grayscale`, `image-blur`, `image-rotate`, `image-flip`, `color-picker-image`, `color-palette-generator`, `image-base64`, `svg-previewer`, `random-choice`, `number-base-converter`, `markdown-editor`, `text-to-slug`, `html-formatter`, `css-formatter`, `sql-formatter`, `http-status-codes`, `gst-calculator`, `emi-calculator`, `date-difference-calculator`, `roman-numeral-converter`, `code-playground`, `file-inspector`, `chart-generator`, `periodic-table`, `sentence-case-converter`, `text-repeater`, `word-frequency-counter`, `line-numbering-tool`, `email-extractor`, `url-extractor`, `remove-punctuation`, `css-minifier`, `javascript-minifier`, `xml-formatter`, `html-to-text`, `simple-interest-calculator`, `compound-interest-calculator`, `profit-loss-calculator`, `average-calculator`, `ratio-calculator`, `percentage-change-calculator`, `prime-number-checker`, `factorial-calculator`, `gcd-lcm-calculator`, `number-to-words`, `scientific-notation-converter`, `working-days-calculator`, `pressure-converter`, `energy-converter`, `power-converter`, `angle-converter`, `frequency-converter`, `fuel-economy-converter`, `word-density-checker`, `unit-price-calculator`, `base64-to-image`, `favicon-generator`, `image-metadata-viewer`, `pdf-page-counter`, `pdf-metadata-viewer`, `pdf-watermark`, `world-clock`, `countdown-timer`, `pin-generator`, `username-generator`, `random-date-generator`, `sitemap-xml-generator`, `utm-builder`, `rot13-converter`, `morse-code-converter`, `binary-text-converter`, `hmac-generator`, `crc32-checksum`, `checklist-maker`, `daily-task-planner`, `remove-line-breaks`, `reverse-lines`, `sort-lines-by-length`, `extract-numbers`, `extract-hashtags`, `duplicate-word-remover`, `vowel-consonant-counter`, `palindrome-checker`, `leetspeak-converter`, `nato-alphabet-converter`, `tabs-to-spaces`, `text-to-json-array`, `emoji-remover`, `camel-case-converter`, `snake-case-converter`, `kebab-case-converter`, `pascal-case-converter`, `constant-case-converter`, `html-minifier`, `xml-to-json`, `json-to-xml`, `json-escape-unescape`, `query-string-to-json`, `json-to-query-string`, `cron-expression-helper`, `css-specificity-calculator`, `mime-type-lookup`, `regex-escape`, `json-to-markdown-table`, `wcag-contrast-checker`, `seo-meta-length-checker`, `heading-structure-checker`, `hreflang-generator`, `svg-to-data-uri`, `base32-encoder`, `base32-decoder`, `base58-encoder`, `base58-decoder`, `unicode-escape-converter`, `tsv-to-csv`, `csv-to-markdown-table`, `rgb-to-hex`, `hex-to-hsl`, `color-shades-generator`, `px-to-rem-converter`, `aspect-ratio-calculator`, `date-add-days`, `week-number-calculator`, `leap-year-checker`, `day-of-week-finder`, `timezone-converter`, `tip-calculator`, `cagr-calculator`, `roi-calculator`, `break-even-calculator`, `inflation-calculator`, `overtime-pay-calculator`, `salary-to-hourly-calculator`, `savings-goal-calculator`, `standard-deviation-calculator`, `pace-calculator`, `electricity-cost-calculator`, `passphrase-generator`, `card-number-validator`, `iban-validator`, `email-validator`, `pdf-page-numberer`, `pdf-bates-numberer`, `pdf-page-size-report`, `pdf-page-number-preview`, `pdf-print-margin-calculator`, `pdf-booklet-page-order`, `pdf-page-scale-calculator`, `pdf-pages-per-sheet-calculator`, `pdf-print-bleed-calculator`, `image-crop-tool`, `image-dpi-resizer`, `image-format-converter`, `image-dpi-calculator`, `image-print-size-calculator`, `image-megapixel-calculator`, `image-crop-ratio-calculator`, `image-pixel-density-calculator`, `image-fit-calculator`, `image-batch-size-planner`, `yaml-to-json`, `json-to-yaml`, `csv-to-xml`, `xml-to-csv`, `csv-to-sql`, `json-to-sql`, `markdown-to-html`, `html-to-markdown`, `ini-to-json`, `json-to-ini`, `properties-to-json`, `json-to-properties`, `csv-to-html-table`, `html-table-to-csv`, `jsonl-to-json`, `json-to-jsonl`, `json-schema-generator`, `json-to-typescript`, `fixed-width-to-csv`, `csv-to-fixed-width`, `tsv-to-json`, `json-to-tsv`, `html-to-plain-text`, `csv-column-picker`, `gpa-from-credits`, `grade-scale-converter`, `cgpa-to-percentage`, `percentage-to-cgpa`, `attendance-percentage`, `classes-to-reach-attendance`, `marks-needed-to-pass`, `final-score-needed`, `exam-percentage`, `percentile-calculator`, `z-score-calculator`, `study-hours-planner`, `reading-time-calculator`, `semester-gpa-projection`, `quiz-average-calculator`, `time-per-question-planner`, `grade-curve-calculator`, `weighted-average-marks`, `marks-improvement-needed`, `attendance-bunk-budget`, `exam-countdown-days`, `credits-to-graduation`, `subject-grade-averager`, `test-score-calculator`, `profit-margin-calculator`, `markup-calculator`, `target-selling-price`, `sales-tax-calculator`, `reverse-tax-calculator`, `discount-stack-calculator`, `invoice-total-calculator`, `invoice-due-date-calculator`, `late-fee-calculator`, `commission-calculator`, `salary-hike-calculator`, `payroll-deduction-calculator`, `straight-line-depreciation`, `declining-balance-depreciation`, `loan-payment-summary`, `npv-calculator`, `future-value-calculator`, `present-value-calculator`, `rental-yield-calculator`, `cac-calculator`, `ltv-calculator`, `churn-rate-calculator`, `conversion-rate-calculator`, `roas-calculator`, `eoq-calculator`, `reorder-point-calculator`, `inventory-turnover-calculator`, `cash-runway-calculator`, `price-per-unit-comparator`, `pdf-metadata-editor`, `pdf-page-comparison`, `pdf-blank-page-detector`, `svg-optimizer`, `image-sprite-sheet-generator`, `responsive-image-generator`, `toml-formatter`, `open-graph-preview`, `http-header-analyzer`, `meeting-notes-formatter`, `text-template-generator`

### Alignment checks

- Tools whose template could not be resolved: none
- Tools whose renderer module could not be resolved: none

## Known gaps

- PDF Compressor: only the shared template layer is applied; the deep JSX pass in `src/tools/pdfTools.tsx` is pending. Its dropzone tile icon still uses a rose tint in the preview.
- Image tools: JSX in `src/tools/imageTools.tsx` is unchanged; the visible update comes from the template header and `.nova-dropzone` CSS. The `.atlas-img*` rules in `src/styles/nova-atlas-tools.css` are not referenced by any component.
- No tool logic, handler, route, upload, processing step, download or export was modified in this pass.

Full per-tool records: `qa/atlas-tool-inventory.json`.

