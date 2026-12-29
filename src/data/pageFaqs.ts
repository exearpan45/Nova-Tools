import type { FAQItem, ToolSuite } from '../types';

/** Authored FAQs for the 13 suite landing pages. */
export type SuitePageId = Exclude<ToolSuite, 'everyday'>;

export const SUITE_PAGE_FAQS: Record<SuitePageId, FAQItem[]> = {
  image: [
    {
      question: 'Do image edits and format conversions happen on my device?',
      answer: 'Yes. The image tools read your selected file in the browser, use canvas or local parsing to transform it, and give you a download link. Your image is not uploaded to NOVA Tools, although the page itself still loads normal website assets.',
    },
    {
      question: 'Will Image Compressor always make a file smaller?',
      answer: 'Not always. Savings depend on the original format, dimensions, quality setting and image content; an already optimised file or a change to a less efficient format can grow. Check the reported output size and preview before replacing your original.',
    },
    {
      question: 'When should I use Image Resizer instead of Image DPI Resizer?',
      answer: 'Use Image Resizer to change pixel width and height for screens or uploads. Use Image DPI Resizer when you know the physical print size and target DPI, so it can calculate pixel dimensions; the DPI Calculator and Print Size Calculator only report the relationship between size, DPI and pixels.',
    },
    {
      question: 'Can I upload a folder of images and process them all at once?',
      answer: 'There is no general folder or bulk queue for the image tools; most pages work on one selected image at a time. Sprite Sheet Generator and Responsive Image Generator can create several output images from one source, and Image Batch Size Planner estimates total weight for multiple sizes without processing files.',
    },
  ],
  pdf: [
    {
      question: 'Which PDF tasks can I complete without uploading a document?',
      answer: 'Merging, splitting, extracting or deleting pages, rotating pages, adding watermarks and page numbers, compressing, reading metadata and several page-layout calculators run in your browser. The original file stays on your device, and edits are saved as a new download.',
    },
    {
      question: 'Can I control the order of pages when merging PDFs?',
      answer: 'Yes. PDF Merger lets you arrange the selected files before combining them. Page-based tools such as Page Extractor, Page Rotator and Page Deleter use page numbers and ranges like 1, 3, 5-8, so check the numbering against your original document before downloading.',
    },
    {
      question: 'What file inspection tools are included in this suite?',
      answer: 'Besides PDF utilities, the suite includes File Hash Checker, File Size Checker and File Type Detector for quick local checks. The hash checker calculates real Web Crypto digests and verifies an expected hash; the size checker shows exact bytes in decimal and binary units; the type detector reads the file’s magic bytes and warns when the name or browser MIME type disagrees with the content. A checksum or detected format describes a file but does not prove that it is safe.',
    },
    {
      question: 'Can I edit the body text of a PDF or OCR a scanned page?',
      answer: 'No. These tools work with document structure, pages, images, watermarks, metadata and print measurements; they do not rewrite existing paragraph text or convert a scan into searchable text with OCR. Keep the original PDF as a backup because every edit creates a new copy.',
    },
  ],
  text: [
    {
      question: 'Do the text and typography tools run locally?',
      answer: 'Yes. Counting, case changes, sorting, cleaning, extracting, diffing and transforming pasted text all run in browser memory. No input is uploaded, and output is available to copy or download from the result panel.',
    },
    {
      question: 'Do case converters change punctuation, numbers or line breaks?',
      answer: 'The case tools change letter casing and leave digits, punctuation and line breaks alone. Title Case and Sentence Case also apply their own rules to short words and quoted forms, so review headings and proper nouns that should keep unusual capitalisation.',
    },
    {
      question: 'Is there a size limit for Text Diff Checker or large lists?',
      answer: 'Text Diff Checker uses a line-level comparison with a cap of about two million comparison cells, so very long documents should be split into smaller sections. Other tools depend on available browser memory; if a page becomes slow, work with a copy in smaller chunks.',
    },
    {
      question: 'What is the difference between Word Frequency and Word Density?',
      answer: 'Word Frequency counts how often words appear and can exclude common stop words, which changes the share denominator. Word Density shows the top 20 terms without that stop-word filter. Both are text-analysis aids, not writing-quality verdicts.',
    },
  ],
  developer: [
    {
      question: 'Can these tools replace a production compiler or build pipeline?',
      answer: 'No. Formatters, minifiers and converters are lightweight helpers for quick checks, snippets and small files. The CSS and JavaScript minifiers are textual passes, and several formatters are regex-based, so use parser-aware build tools and tests before shipping production code.',
    },
    {
      question: 'Is it safe to paste production credentials into developer tools?',
      answer: 'Avoid pasting live API keys, passwords or customer records into any website, even when the tool processes input locally in your browser. Use short-lived test tokens or dummy data, and remember that JWT Decoder reads claims without verifying the token’s signature.',
    },
    {
      question: 'Which developer tools validate their input?',
      answer: 'JSON Formatter, JSON Validator, XML Formatter and TOML Formatter parse their input and report syntax problems. HTML, CSS, SQL and Markdown helpers only reformat text, and the JSON Schema and TypeScript generators infer a best-effort shape from your sample rather than proving every edge case.',
    },
    {
      question: 'Can I inspect a local file without sending it to a server?',
      answer: 'File Inspector reads the file in the browser to show metadata, whole-file checksums and a hex view of the first 4,096 bytes. Large files still have to fit in memory for hashing, and the browser-reported MIME type is a hint rather than magic-byte detection.',
    },
  ],
  student: [
    {
      question: 'Are Student & Academic tools allowed for coursework and exams?',
      answer: 'They are study aids for practising, checking calculations and planning time. Whether you may use them for an assignment or exam depends on your school’s rules; always show your working when asked and do not use tools where they are prohibited.',
    },
    {
      question: 'Are GPA and grade calculations based on my institution’s scale?',
      answer: 'The GPA and CGPA calculators use a 0–10 grade-point scale, and Grade Scale Converter uses a fixed A–F table. Grading systems vary, so enter values from your own transcript and check percentage or credit conversions against your institution’s official rules.',
    },
    {
      question: 'Do the focus timers keep running if I close the page?',
      answer: 'Timers such as Pomodoro Focus Timer and Stopwatch run in the open page only. Closing or reloading the tab resets them, and browsers may throttle intervals in background tabs, so keep the page visible for accurate timing.',
    },
    {
      question: 'How current is the Interactive Periodic Table data?',
      answer: 'It uses a fixed built-in dataset of the 118 known elements and does not fetch live updates. Element names, weights and properties are reference values for study; verify precise or recent values against an official chemistry source.',
    },
  ],
  calculators: [
    {
      question: 'Do these calculators include tax, fees and local rules?',
      answer: 'Each calculator states its own assumptions and most use simplified formulas. Some, such as the GST Calculator, use preset rates with a dollar sign, while loan and payroll tools omit fees, insurance and regional tax bands. Check the notes on the tool page before relying on a figure.',
    },
    {
      question: 'Do calculators convert currencies or switch number formats?',
      answer: 'No. There is no currency conversion or regional rounding engine; results are displayed with a dollar sign or the browser’s number formatting. Enter all amounts in one currency and apply your own exchange rate or local rounding rules afterward.',
    },
    {
      question: 'How do Date Difference and Working Days count endpoints?',
      answer: 'Date Difference excludes the end date, so 1 January to 31 December 2026 is 364 days. Working Days includes both start and end dates, counts Monday to Friday, and excludes listed holidays only when they fall on a weekday.',
    },
    {
      question: 'Why can a calculator result differ from my bank or payroll statement?',
      answer: 'These tools use transparent textbook formulas: simple or reducing-balance interest, flat percentage deductions, 30-day late-fee months and no hidden compounding or fees. Small differences usually come from rounding, day-count conventions, fees or regional rules, so reconcile with the provider’s statement.',
    },
  ],
  web: [
    {
      question: 'Are QR codes created here static or tracking redirects?',
      answer: 'QR Generator encodes your URL, Wi-Fi details, email or text directly into the code, with no shortener or tracking redirect. The code does not expire, but the destination itself can change or go offline, and the code cannot be edited without generating a new one.',
    },
    {
      question: 'What is the difference between URL Parser and URL Encoder?',
      answer: 'URL Parser & Inspector splits a link into its parts and removes listed tracking parameters so you can review the destination. URL Encoder & Decoder in Developer Tools instead percent-encodes or decodes text. They solve different jobs.',
    },
    {
      question: 'Which web tools generate files I can publish?',
      answer: 'Robots.txt Generator and Sitemap XML Generator create text files, while HTML Meta Tags Generator, UTM Builder and the Developer Tools Open Graph Preview build code or links you copy into a page or campaign. Review every value before publishing.',
    },
    {
      question: 'Do these tools fetch my site or confirm a URL is reachable?',
      answer: 'No. The robots, sitemap, metadata, UTM and QR builders generate output from what you enter; they do not crawl a website or test whether links resolve. Open the destination yourself or use a QR scanner to verify the result before sharing it.',
    },
  ],
  design: [
    {
      question: 'Do these CSS generators change my website directly?',
      answer: 'No. Each design tool produces a CSS snippet for you to review and paste into your own project. Nothing is injected into a live site, and there is no account or project sync, so copy the CSS you want to keep before leaving the page.',
    },
    {
      question: 'Why can generated CSS look different in my project?',
      answer: 'Inherited fonts, resets, existing shadows, background colours, dark-mode overrides and browser support all affect the result. Test the snippet in your own layout; for example, glassmorphism output uses white rgba colours and a WebKit backdrop-filter alongside the standard property.',
    },
    {
      question: 'Which design generators have limited controls?',
      answer: 'Some are intentionally compact: the gradient generator takes three colour stops, the box-shadow generator uses a fixed shadow colour without an inset option, and the border-radius and button pages share a focused button-style workflow. Use the generated CSS as a starting point for finer edits.',
    },
    {
      question: 'Can I save presets or compare palettes in the Design suite?',
      answer: 'These are quick generators rather than a saved design library. They do not store named presets, sync between devices or check accessibility for every combination; use the WCAG Contrast Checker in Workshop and copy or version the CSS in your project.',
    },
  ],
  security: [
    {
      question: 'Are generated passwords and passphrases created securely in my browser?',
      answer: 'Yes. Password Generator, Passphrase Generator and the security-focused PIN and random-string tools use browser cryptography rather than Math.random(), and generated values are not sent or stored by NOVA. Save what you keep in a password manager and use a unique value per account.',
    },
    {
      question: 'Can I recover text encrypted with Text Encrypt & Decrypt?',
      answer: 'No. Encryption uses a password-derived AES-GCM key and a random salt and IV; NOVA does not store your password or provide a recovery key. If you forget the password, the ciphertext cannot be recovered on this page.',
    },
    {
      question: 'Does a checksum prove that a file or message is safe?',
      answer: 'No. SHA-256 checksums, HMACs and CRC32 detect changes and help compare integrity against a trusted reference, but they do not detect malware or prove origin by themselves. CRC32 is not cryptographic, and a checksum is only as trustworthy as the reference value you compare it with.',
    },
    {
      question: 'How strong is a PIN from PIN Generator?',
      answer: 'A 4–12 digit PIN is convenient for device or card use, but its small character space makes it weaker than a long password against guessing. Use longer PINs where allowed, never reuse them as website passwords, and avoid sharing the output over insecure channels.',
    },
  ],
  data: [
    {
      question: 'Which data formats can the Data & Tables suite convert between?',
      answer: 'It covers CSV, TSV, JSON, JSON Lines, YAML, XML, INI, properties, fixed-width text and Markdown tables, alongside a CSV viewer, column picker and CSV-to-chart generator. Conversions run in your browser.',
    },
    {
      question: 'Does YAML to JSON support every YAML feature?',
      answer: 'No. The YAML converter handles a practical subset of common mappings, sequences and scalars, and rejects tabs and unsupported constructs such as anchors. For complex YAML with custom tags or merges, use a full YAML library in your build pipeline.',
    },
    {
      question: 'How are quoted cells handled in CSV and TSV conversions?',
      answer: 'The CSV and TSV parsers understand quoted fields, embedded commas, quotes and line breaks, so spreadsheet exports keep those values in one cell. Fixed-width input instead relies on the exact character widths you supply; a line longer than the combined widths returns an error.',
    },
    {
      question: 'Why do some values show as zero in CSV-to-Chart?',
      answer: 'The chart generator reads the first two columns, parses numbers with parseFloat and clamps non-numeric or negative values to zero. Donut charts also drop zero-valued slices and use their own colours, so check column order and data types if the chart looks wrong. Output is available as SVG or PNG at 920 × 520.',
    },
  ],
  writing: [
    {
      question: 'Are the writing tools a replacement for an editor or fact-checker?',
      answer: 'No. They help with readability feedback, Markdown previewing and tidying rough meeting notes. They do not verify facts, check plagiarism, rewrite arguments or judge whether your tone suits the audience; a human review is still needed.',
    },
    {
      question: 'How accurate is the Readability Checker score?',
      answer: 'It estimates syllables from vowel groups and applies the Flesch Reading Ease formula to estimate a US grade band. Treat the score as a rough guide, since syllable estimation and formula assumptions can differ from a language teacher’s assessment.',
    },
    {
      question: 'Does Markdown Editor support every Markdown extension?',
      answer: 'It provides a lightweight live preview of common Markdown, not a full CommonMark implementation with every extension. Tables, footnotes, embeds and platform-specific syntax may render differently, so check important documents in their final publishing platform.',
    },
    {
      question: 'Is my draft uploaded or saved in a cloud account?',
      answer: 'No. The writing tools process text locally in your browser and do not create cloud documents or require an account. Copy or download anything you want to keep; NOVA does not keep a copy of your draft on a server.',
    },
  ],
  kit: [
    {
      question: 'What is NOVA Workshop?',
      answer: 'NOVA Workshop is a suite of 66 smaller utilities for text, encoding, developer references, colour, time, simple money and pay estimates, and format validation. Each one opens as its own focused tool rather than a single all-purpose app.',
    },
    {
      question: 'Do Workshop calculators fetch live exchange rates, taxes or tariffs?',
      answer: 'No. Tools such as tip, CAGR, break-even, inflation, overtime, electricity cost and savings-goal calculators use the values and rates you type in. They do not fetch live financial data, local tax rules or utility tariffs, so results are estimates rather than advice.',
    },
    {
      question: 'Can Workshop validators prove a card, bank account or email exists?',
      answer: 'No. Card Number Validator checks the Luhn checksum and brand-length rules, IBAN Validator checks country structure and mod-97, and Email Address Validator checks syntax only. None contacts a bank, payment network or mail server to confirm that the identifier is active.',
    },
    {
      question: 'Are Workshop encoders suitable for protecting secrets?',
      answer: 'No. Base32, Base58, Unicode escape, query-string and other encoders are reversible formats, not encryption. They run locally in your browser, but anyone who sees the output can reverse it; use the Security & Crypto suite for encryption and password generation.',
    },
  ],
  utility: [
    {
      question: 'Which unit categories does Unit Converter cover?',
      answer: 'Unit Converter handles length, weight, area, volume and speed, with US volume units and results rounded to six decimals. Temperature has its own Temperature Converter, and pressure, energy, power, angle, frequency and fuel economy each have dedicated converters in this suite.',
    },
    {
      question: 'What does Time Converter actually convert?',
      answer: 'Time Converter takes a number of seconds and breaks it into minutes, hours, days, weeks, months and years using average month and year lengths. It does not convert calendar dates or time zones; use Date Difference for dates and Time Zone Converter for zones.',
    },
    {
      question: 'Are Random Number Generator results suitable for passwords or keys?',
      answer: 'No. Random Number Generator is intended for games, draws and sampling, not cryptographic secrets. Use Password Generator, Passphrase Generator or a security-focused random tool when unpredictability matters for protection.',
    },
    {
      question: 'What are the limits of World Clock and Countdown Timer?',
      answer: 'World Clock shows a fixed list of 16 time zones rather than every IANA zone. Countdown Timer counts down from minutes and seconds with start, pause and reset controls, but it runs in the open page and does not send a notification or alarm when it finishes.',
    },
  ],
};

/** Authored FAQs for the three broad category hubs. */
export const CATEGORY_PAGE_FAQS: Record<string, FAQItem[]> = {
  '/converters': [
    {
      question: 'What kinds of converters are listed in this directory?',
      answer: 'This page gathers every NOVA tool labelled as a converter, so it spans units, temperatures, data sizes, times, number bases, colours, image formats, PDF creation and data formats. Some also belong to a curated suite such as Image Studio, PDF & Files or Data & Tables.',
    },
    {
      question: 'Why do some converters also appear in a suite?',
      answer: 'This is a broad directory organised by the tool’s category label, while suites group tools by workflow. A converter can reasonably appear in both. Use the suite pages when you want related tools together, or stay here for the full category list.',
    },
    {
      question: 'Are converted files or values uploaded to NOVA Tools?',
      answer: 'Most file, text and value conversions run locally in your browser, so the input is processed on your device. The website still loads its normal assets, and a tool that uses a network feature will say so on its own page; check that note before converting sensitive data.',
    },
    {
      question: 'Why isn’t my exact unit or file format listed?',
      answer: 'Coverage is intentional rather than universal: Unit Converter covers five common categories, image and PDF support depends on the tool and your browser’s codecs, and data converters handle common formats only. Open the specific tool page to see its accepted inputs and outputs before assuming a format works.',
    },
  ],
  '/generators': [
    {
      question: 'Which generators should I use for passwords and security tokens?',
      answer: 'Use Password Generator, Passphrase Generator or PIN Generator in the Security & Crypto suite for credentials, and Random String Generator for secure ASCII tokens. Random Number Generator, Random Choice Picker and Random Date Generator are intended for ordinary choices and sampling, not secrets.',
    },
    {
      question: 'Are generated values saved so I can recover them later?',
      answer: 'No. Generators create values in browser memory and do not store them in an account. Copy or save anything you need before reloading or closing the page; for passwords, store the value in a password manager rather than keeping it in a note.',
    },
    {
      question: 'Do QR codes expire, and can I edit one after generating it?',
      answer: 'A QR code made by QR Generator is static: the content is encoded directly, so the code does not expire and cannot be edited without generating a new one. The destination URL, Wi-Fi details or text can change independently, so test the code before sharing or printing it.',
    },
    {
      question: 'Can I save colour palettes or generator presets in NOVA?',
      answer: 'Generator pages are quick utilities rather than project storage: they produce values, QR images or CSS for you to copy or download, without a saved preset library or account sync. Keep the values you want in your own design system or project files.',
    },
  ],
  '/text-tools': [
    {
      question: 'How is All Text Tools different from the curated text suites?',
      answer: 'This directory lists every tool labelled as a text tool, including extractors, converters and helpers that may sit in another suite. Text & Typography and Writing & Markdown are shorter curated collections focused on editing, comparison, readability and Markdown.',
    },
    {
      question: 'Do text utilities send my writing to a server?',
      answer: 'No. The text tools process pasted input in your browser and return the result for you to copy or download. Very long documents are still limited by browser memory and the selected algorithm, so keep a copy of important text before running heavy transformations.',
    },
    {
      question: 'Which tools should I use to clean messy copy?',
      answer: 'Remove Extra Spaces trims and collapses whitespace, Remove Duplicate Lines deduplicates a list, and Text Cleaner combines tag stripping, entity decoding and punctuation normalisation. Apply them one at a time and review the result, because each cleanup is easier to check separately.',
    },
    {
      question: 'Can I compare two drafts or pull emails and links out of text?',
      answer: 'Yes. Text Diff Checker compares two texts line by line, subject to its comparison-cell limit, while Email Extractor and URL Extractor scan pasted text for addresses and links. Review extracted items before using them, since a text pattern match can miss unusual formats or catch unwanted strings.',
    },
  ],
};
