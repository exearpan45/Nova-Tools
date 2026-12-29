import { defineFaqs } from './defineFaqs';

export const PDF_FAQS = defineFaqs({
  'pdf-merger': [
    [
      'Can I change the order of files before merging?',
      'Yes. After selecting two or more PDFs, use the up and down arrows in the file list to arrange them. Each file’s pages are copied in their original order, and the list order becomes the final document order.',
    ],
    [
      'Why does PDF Merger say I need two files?',
      'The tool is built for combining documents and requires at least two PDFs. If you only have one file, use the PDF Splitter or page tools to work with its pages instead. A password-protected, damaged or zero-page file also stops the merge with an error.',
    ],
    [
      'Are bookmarks, forms and attachments preserved?',
      'Pages are copied into a new PDF, so the visual page content is kept, but outlines, interactive forms, attachments, tags and some metadata may not survive the copy. Check the merged result before relying on interactive features; your originals stay unchanged.',
    ],
    [
      'Does merging upload my PDFs to a server?',
      'No. PDF-lib runs in your browser, reads each selected file into memory and produces a new downloadable PDF. Avoid merging very large files on low-memory devices.',
    ],
  ],
  'pdf-splitter': [
    [
      'What is the difference between the two split modes?',
      'One PDF with the selected pages combines your chosen pages into a single output. Separate PDF for each page creates one file per selected page, such as page-1.pdf and page-3.pdf. Combined mode is faster when you need one shorter document.',
    ],
    [
      'How do I enter page numbers and ranges?',
      'Use 1-based numbers separated by commas, with ranges written as start-end, for example 1, 3, 5-7. Both ends of a range are included. Duplicated or out-of-range numbers are rejected rather than skipped, and output pages follow ascending document order.',
    ],
    [
      'Can I split pages into two-chunk files?',
      'There is no two-way split option here. Enter the pages for the first chunk and split in combined mode, then repeat for the remaining pages. For a simple page-per-file export, choose the separate mode.',
    ],
    [
      'Is my PDF uploaded when I extract pages?',
      'No. The file is read and split with PDF-lib inside your browser, and the output files are generated locally. Encrypted, damaged or empty PDFs may fail to open; one PDF is handled at a time.',
    ],
  ],
  'jpg-to-pdf': [
    [
      'Which image formats can Image to PDF use?',
      'You can add JPG, PNG, WebP, GIF, BMP or AVIF images. JPG and PNG are embedded directly, while other browser-supported formats are decoded and embedded as PNG. Animated GIFs use the first frame.',
    ],
    [
      'Can I change page order before converting?',
      'Yes. The selected file list can be reordered before you run the conversion. Each image becomes one PDF page and pages follow the list order, so put the cover or first page at the top.',
    ],
    [
      'Can I choose A4 size, margins or orientation?',
      'No. Each page uses the image’s own pixel dimensions at 72 dpi, with no page size, margin, fit or orientation controls. If you need a specific paper size, resize or pad the images first or finish the layout in a PDF editor.',
    ],
    [
      'Does Image to PDF add text or OCR?',
      'No. It only places images on pages. Text inside the images stays as pixels, so the PDF is not searchable unless the source images already contain embedded text that survives embedding.',
    ],
    [
      'Are my images uploaded to create the PDF?',
      'No. The PDF is assembled with pdf-lib in your browser and the images stay on your device. Very large batches can use a lot of memory.',
    ],
  ],
  'pdf-page-rotator': [
    [
      'Can I rotate only some pages?',
      'Yes. Enter individual page numbers or ranges such as 1, 3, 5-8 to rotate just those pages, leaving the rest unchanged. Leave the selection empty or cover all pages if you want to turn the whole document.',
    ],
    [
      'Does rotating a page reduce quality?',
      'No. The tool changes the page’s rotation value rather than rasterising or re-encoding the content, so text and vectors stay sharp. The original file is unchanged and a new rotated copy is downloaded.',
    ],
    [
      'Is the chosen angle added to a page that is already rotated?',
      'Yes. The 90, 180 or 270 degree clockwise angle is added to each selected page’s existing rotation. Check pages that were already turned, because a second 90-degree turn can take them to 180 degrees rather than back to upright.',
    ],
    [
      'Does PDF Page Rotator handle password-protected files?',
      'Encrypted or damaged PDFs may not open and will stop with an error. Remove the password first if you own the file. Processing runs locally with pdf-lib, one PDF at a time.',
    ],
  ],
  'pdf-page-extractor': [
    [
      'Can I extract non-adjacent pages?',
      'Yes. Combine single pages and ranges with commas, for example 1, 3, 5-8, and the selected pages are copied into one new PDF in the order they appear in the document, not the order you type them.',
    ],
    [
      'What happens if one page number is outside the PDF?',
      'The extractor validates the list against the page count and stops with an error instead of silently skipping the bad entry. Correct the out-of-range or malformed token and run it again.',
    ],
    [
      'Does extraction change my original PDF?',
      'No. It copies the chosen pages into a new PDF and leaves the source file untouched. Password-protected or damaged PDFs may fail to open, and no OCR is performed.',
    ],
    [
      'Is PDF Page Extractor uploaded anywhere?',
      'No. The file is loaded and copied with pdf-lib inside your browser, so the document stays on your device.',
    ],
  ],
  'pdf-page-deleter': [
    [
      'Can I delete several pages at once?',
      'Yes. Enter single page numbers or ranges, such as 2, 5-7. The selected pages are removed from the original document and the remaining pages keep their original order in the new PDF.',
    ],
    [
      'Why can I not delete every page?',
      'A PDF with zero pages is not useful and some readers reject it. The tool checks that at least one page remains after deletion and returns an error when your selection would remove the whole document.',
    ],
    [
      'Do the page numbers change after deletion?',
      'Page numbers refer to the original document before anything is removed, and all selected pages are deleted together. The output is then renumbered automatically by the PDF reader, so page 4 may become page 3 after deleting an earlier page.',
    ],
    [
      'Is my file uploaded and can I undo the deletion?',
      'The PDF is processed locally in your browser and never sent to a server. The original file is not modified, so you can simply select it again or keep the downloaded copy if you need a different selection.',
    ],
  ],
  'file-hash-checker': [
    [
      'Which hashes does File Hash Checker show?',
      'It calculates SHA-256 and SHA-1 by default and can also add SHA-384 and SHA-512, all with the browser Web Crypto API. Each digest has its own copy button. Use SHA-256 or SHA-512 for integrity checks; SHA-1 is included only for legacy comparison and is not collision resistant.',
    ],
    [
      'How do I verify a hash I was given?',
      'Paste it into the “Verify against an expected hash” box. Spaces, colons, dashes and a leading “sha256:” are ignored, the algorithm is inferred from the digest length (40, 64, 96 or 128 hex characters) and the tool reports a match, a mismatch or an invalid value. A hash is a fingerprint, not encryption: a match shows the bytes are identical to that source, not that the file is safe.',
    ],
    [
      'Is my file uploaded to calculate its hash?',
      'No. The whole file is read into memory locally and hashed on your device. Files up to 100 MB are accepted; larger files are refused rather than partially hashed. Hashing a large file can take a moment because it uses your CPU, so wait for the results to finish.',
    ],
    [
      'Does a matching hash mean the file is safe?',
      'No. A match proves only that the file’s bytes equal the value of the expected hash. If the hash came from the same untrusted source it proves nothing, and a checksum cannot detect malware. Compare with a digest from the publisher over a trusted channel.',
    ],
    [
      'Why does the same file give a different SHA-1 and SHA-256?',
      'The algorithms produce digests of different lengths and values by design: SHA-1 is 40 hex characters, SHA-256 is 64, SHA-384 is 96 and SHA-512 is 128. Compare each with the matching algorithm published by the source rather than between two algorithms.',
    ],
  ],
  'file-size-checker': [
    [
      'Does File Size Checker read the file contents?',
      'No. It reads only metadata from the browser File API: the exact byte size, the browser-reported MIME type and the last-modified timestamp. The contents are not opened, parsed or uploaded. You can add several files to total them and remove or clear them at any time.',
    ],
    [
      'Why does the page show KB and KiB?',
      'Both systems are shown side by side: decimal units (1 KB = 1,000 bytes) and binary units (1 KiB = 1,024 bytes). The “Human Readable” figure uses binary units, matching how many operating systems display file sizes, so a 1,536,000-byte file shows as 1.46 MB there and 1.5 MB in decimal.',
    ],
    [
      'Why is the MIME type empty or unexpected?',
      'The browser supplies the MIME type from the file extension, and it can be wrong or missing. This tool only shows that reported value; use File Type Detector to check the real bytes with magic-number detection.',
    ],
    [
      'What are the transfer-time and disk-space figures?',
      'They are estimates derived from the exact byte count. Transfer time assumes full line speed (bits ÷ 8 ÷ connection speed), and disk space assumes 4,096-byte file-system blocks, so a small file can occupy more space than its byte count suggests.',
    ],
    [
      'Is the selected file uploaded?',
      'No. Only the File object metadata is read in the browser tab, and you can clear the selection before inspecting another file.',
    ],
  ],
  'file-type-detector': [
    [
      'Does File Type Detector check the real file format?',
      'Yes. It reads the first 512 bytes and matches them against known magic numbers — for example %PDF- for PDF, 89 50 4E 47 for PNG and PK for ZIP containers. Text formats such as HTML, SVG, XML, JSON and plain text are recognised with a text heuristic, which is labelled separately from a binary signature. Renamed files are flagged when the extension or browser MIME type disagrees with the content.',
    ],
    [
      'Why is the MIME type empty or application/octet-stream?',
      'The browser could not map the extension to a known type. The detector does not rely on that value: it shows the browser-reported MIME type next to the MIME type implied by the file’s first bytes and warns when they disagree.',
    ],
    [
      'Is this a virus or security scan?',
      'No. A detected format is not a safety verdict; a valid PDF, ZIP or image can still be malicious. The tool never opens, executes or uploads the file, so scan unknown or untrusted files with dedicated security software before opening them.',
    ],
    [
      'Is the file uploaded when I inspect its type?',
      'No. Only the first 512 bytes are read locally; they are never uploaded and the file is never executed by this page.',
    ],
  ],
  'pdf-compressor': [
    [
      'How does the PDF Compressor choose a compression mode?',
      'Smart mode is the default: it applies lossless structure optimization and then safely recompresses embedded images only when a smaller result is produced, keeping text, vectors and links. Lossless only skips image rewriting. Rasterize mode is an explicit fallback that renders every page as a JPEG image and states the quality trade-off.',
    ],
    [
      'What does smart compression do?',
      'Smart mode starts with a lossless rebuild and then inspects embedded images. It recompresses eligible 8-bit RGB or grayscale images in up to two adaptive passes, keeps only images that become smaller, and never applies the same pass twice. Small text, diagrams and already-compressed images are left alone.',
    ],
    [
      'What is rasterized compression?',
      'Raster mode renders each page as a JPEG image using adaptive resolution and quality. It can shrink scanned and photo-heavy PDFs much more than smart mode, but text, links and annotations stop being selectable or searchable. Choose the Small, Balanced or Detail preset to control the quality trade-off; page count and resolution limits adapt to the device.',
    ],
    [
      'Does the compressor reach my exact target size?',
      'The target is treated as a real byte limit. After building a result, NOVA reopens it, checks the page count, renders every page and compares the actual output bytes with the target. If the target is not reachable with the selected mode and device limits, NOVA reports that honestly and gives the smallest valid result instead of claiming success.',
    ],
    [
      'Why did my PDF come back unchanged or barely smaller?',
      'A PDF can already be under the target, already be compressed, or contain images that are not safe to recompress. Smart mode keeps text and vectors intact, so text-only or already-optimized files may not shrink. The result screen explains the outcome, and the original file always remains available to download separately.',
    ],
    [
      'Is PDF Compressor local and can I cancel a run?',
      'The PDF is read and processed entirely in your browser. Smart and lossless work runs in a Web Worker so the page stays responsive, and Cancel stops the active job and releases its resources. Raster mode uses your device canvas and obeys device memory limits, so very large PDFs can still take longer on low-memory devices.',
    ],
  ],
  'pdf-page-counter': [
    [
      'How does the PDF Page Counter work?',
      'It loads the selected PDF with pdf-lib in the browser, reads the document page count and displays it alongside the file size. It does not render the pages, so it is quick and lightweight.',
    ],
    [
      'Can I count pages in several PDFs at once?',
      'No. Choose one PDF per run. If you need to inspect many files, repeat the selection, or use a desktop batch utility when the list is long.',
    ],
    [
      'Why does my PDF fail to open?',
      'Encrypted or damaged PDFs may stop with an error, and the browser must be able to load pdf-lib. Remove the password if you own the file, or repair the PDF first.',
    ],
    [
      'Is the PDF uploaded to count pages?',
      'No. The file stays on your device and is read in the browser tab.',
    ],
  ],
  'pdf-metadata-viewer': [
    [
      'Which PDF metadata fields does the viewer show?',
      'It displays common document information stored in the PDF, such as title, author, subject, keywords, creator, producer and creation or modification dates, using pdf-lib document getters. Empty fields are shown as not set.',
    ],
    [
      'Why are some fields blank?',
      'PDF metadata is optional and many producers leave fields empty or write only a creator/producer. A blank field means the document does not store that value; it is not an error in the viewer.',
    ],
    [
      'Can I edit the metadata here?',
      'No. This page is a read-only viewer. Use the PDF Metadata Editor if you need to set or change title, author, subject, keywords, creator or producer in a new copy.',
    ],
    [
      'Is the PDF uploaded when I inspect metadata?',
      'No. The file is processed locally in the browser, and only the document information fields are read.',
    ],
  ],
  'pdf-watermark': [
    [
      'How is the watermark placed on the PDF?',
      'The watermark text is stamped in the centre of every page using an embedded standard font, with adjustable text size and opacity. The rest of the page content stays in place and the output is a new PDF.',
    ],
    [
      'Can I watermark only some pages or add an image logo?',
      'No. The tool stamps text on all pages and does not support page ranges, image watermarks or custom fonts. For selective marks, split the PDF first and watermark the part you need, then merge it back.',
    ],
    [
      'Does the watermark work on scanned PDFs?',
      'Yes, because it draws text on top of each page regardless of whether the page contains selectable text. It does not perform OCR or change the original scan underneath.',
    ],
    [
      'Is my PDF changed or uploaded?',
      'The source PDF is untouched and processing happens locally in your browser; the watermarked copy is downloaded separately.',
    ],
  ],
  'pdf-page-numberer': [
    [
      'Which positions and label styles can I choose?',
      'You can place numbers at the top or bottom of pages (left, centre or right), set the first number, choose a font size and pick a style: a plain number, "Page 1" or "Page 1 of 12". The label is drawn with Helvetica on every page.',
    ],
    [
      'Can I start numbering from a number other than 1?',
      'Yes. Set First number to the value you want on the first page, for example 5 to continue a chapter. The "of 12" style always uses the total page count of the PDF, while the displayed number advances from your chosen start.',
    ],
    [
      'Does numbering change the PDF pages or my original file?',
      'It draws text on top of each page and saves a new PDF; your source file is not changed. If the PDF already has printed page numbers, the stamp may overlap them, so check the downloaded copy.',
    ],
    [
      'Is the page-numbering job uploaded?',
      'No. The PDF is processed locally with pdf-lib in your browser.',
    ],
  ],
  'pdf-bates-numberer': [
    [
      'How are Bates numbers formatted?',
      'Each page gets a stamp made of your prefix, a zero-padded counter and your suffix. Set the first number and digit width, for example prefix CASE-, start 1 and width 6 gives CASE-000001, CASE-000002 and so on. The prefix and suffix are kept exactly as typed.',
    ],
    [
      'Where on the page are Bates stamps placed?',
      'The stamp is drawn at the bottom right of each page with Helvetica. The tool does not offer a position selector, custom font or per-page range, so every page receives a sequential number.',
    ],
    [
      'Do Bates numbers change the original PDF?',
      'No. The numbers are drawn on top of each page and saved into a new downloadable PDF; the source remains unchanged. Inspect pages with existing footers to make sure the stamp does not cover important content.',
    ],
    [
      'Can I process several PDFs with one numbering sequence?',
      'No. Each run handles one PDF and starts at the first number you enter. For a multi-file production set, continue the start number manually for each file or merge the files first.',
    ],
  ],
  'pdf-page-size-report': [
    [
      'What does the PDF Page Size Report show?',
      'For each page it reads the page box with pdf-lib and reports width and height in millimetres and points, orientation (portrait or landscape) and the name of the closest standard paper size. Mixed-size documents list every page.',
    ],
    [
      'How accurate is the paper-size name?',
      'The name is the nearest standard match, such as A4 or US Letter, computed from the page dimensions. Custom or slightly cropped sizes may be labelled with the closest match, so use the millimetre values when exact dimensions matter.',
    ],
    [
      'Does the report detect rotation or non-media boxes?',
      'It reads each page’s MediaBox dimensions and reports orientation from width versus height. Rotated page settings and crop/trim boxes may not be fully reflected; use the PDF Page Comparison or a preflight tool for detailed print production checks.',
    ],
    [
      'Is my PDF uploaded for the report?',
      'No. The file is loaded and measured in your browser with pdf-lib, and no server receives it.',
    ],
  ],
  'pdf-page-number-preview': [
    [
      'How do the placeholders in the pattern work?',
      'Use {n} for the current page number and {total} for the page count. For 8 pages with pattern "Page {n} of {total}" starting at 1, the preview lists Page 1 of 8 through Page 8 of 8. Text outside the braces is kept as typed.',
    ],
    [
      'Does the preview need a PDF file?',
      'No. Enter the page count directly to test a numbering plan. This lets you check spacing, prefix text and the starting number before using PDF Page Numberer on a real document.',
    ],
    [
      'Can I use a pattern that PDF Page Numberer does not support?',
      'The preview shows the labels your pattern produces, but PDF Page Numberer has its own preset styles (plain number, Page 1 or Page 1 of 12) and does not accept an arbitrary custom pattern. Use the preview to confirm total counts and numbering ranges, then pick the closest preset.',
    ],
    [
      'Where does the preview calculation run?',
      'Entirely in your browser. No file is uploaded and no page is generated by this preview tool.',
    ],
  ],
  'pdf-print-margin-calculator': [
    [
      'How is the printable area calculated?',
      'The calculator subtracts the left and right margins from the page width and the top and bottom margins from the page height. It reports the printable area in millimetres and inches plus the area in square millimetres, with negative space flagged as an error.',
    ],
    [
      'Which paper sizes are available?',
      'Choose a standard paper size such as A4 or US Letter, or enter a custom width and height in millimetres. All four margins are entered in millimetres, so convert inch margins first (1 inch = 25.4 mm).',
    ],
    [
      'Does the calculator include printer unprintable edges?',
      'No. It only subtracts the margins you enter. Many printers also have a hardware margin where they cannot print, so check your printer’s specification and add that to your margins if needed.',
    ],
    [
      'Is the paper-size arithmetic in this calculator done locally?',
      'Yes. Printable width and height are computed from the page size and margins you enter inside the browser, and nothing is uploaded or saved.'
    ],
  ],
  'pdf-booklet-page-order': [
    [
      'How does the booklet page order work?',
      'For saddle-stitch printing, pages are arranged as pairs that appear side by side on each sheet. The tool pads the page count to a multiple of four, then pairs the outermost pages inward, so an 8-page document gives sheet 1 with 8 and 1 on one side and 2 and 7 on the other.',
    ],
    [
      'What is the difference between duplex and single-sided sheets?',
      'Duplex mode presents both sides of each sheet as a front and back pair for double-sided printing. Single-sided mode lists each printed side as a separate sheet step, which is useful if you flip paper manually or print one side at a time.',
    ],
    [
      'Why does an 8-page booklet become 4 sheets?',
      'Each folded sheet carries four booklet pages (two on the front and two on the back), and the count is padded to a multiple of four. Blank pages are added in the calculation when the original count is not divisible by four.',
    ],
    [
      'Does this tool rearrange my PDF?',
      'No. It only calculates the page numbers to print in each position. Use your printer’s booklet or multiple-pages-per-sheet settings, or reorder pages manually in a PDF tool, then check a test print before running the full job.',
    ],
  ],
  'pdf-page-scale-calculator': [
    [
      'How is the scale percentage chosen?',
      'It compares the source and target page dimensions, then uses the smaller width and height factor for Fit inside and the larger factor for Fill the sheet. The result reports the percentage and final size; Fit leaves white space on one axis, while Fill crops or overflows the other.',
    ],
    [
      'Why is my A4 to Letter fit only about 94%?',
      'A4 is narrower but taller than US Letter, so fitting the whole A4 page inside Letter is limited by the width ratio, about 94.1%. The final width becomes about 197.6 mm, leaving white space above or below the content.',
    ],
    [
      'Does the calculator account for printer margins?',
      'No. It computes the scale from the paper sizes alone, without subtracting printer or page margins. If your printer cannot print to the edge, apply an additional safety margin in the print dialog.',
    ],
    [
      'Can I apply the scale to a PDF here?',
      'This tool only calculates the percentage and final dimensions. Enter those values in your PDF editor or printer scaling setting, and use a test page to confirm the result.',
    ],
  ],
  'pdf-pages-per-sheet-calculator': [
    [
      'How does the pages-per-sheet calculation work?',
      'It subtracts the gap from the usable sheet area, divides by the page size plus gap in each direction, rounds down to whole columns and rows, and multiplies them. For example, A4 with A6 pages and no gap fits a 2 × 2 grid, or 4 pages per sheet at 100%.',
    ],
    [
      'Why do gaps reduce the number of pages?',
      'Each gap takes space between pages, so it reduces how many full pages fit in a row or column. Increase the sheet size or reduce the page size or gap to fit more pages; the calculator reports the resulting grid, not a stretched layout.',
    ],
    [
      'Can I mix different page sizes in one calculation?',
      'No. The grid assumes every page uses the single page size you enter. For real PDFs with mixed sizes, check each section separately or rely on your PDF reader’s print preview.',
    ],
    [
      'Does this tool create an n-up PDF?',
      'No. It only calculates the grid and scale. Use the n-up or multiple-pages-per-sheet option in a PDF editor or printer dialog, and print a test page before a large run.',
    ],
  ],
  'pdf-print-bleed-calculator': [
    [
      'How is the document size with bleed calculated?',
      'Bleed is added to all four sides, so each dimension grows by twice the bleed value. A 210 × 297 mm trim with 3 mm bleed becomes 216 × 303 mm. The trim area stays centred inside the full document size.',
    ],
    [
      'What is the safe area in the result?',
      'The tool reports a safe area that stays inside the trim, with a 10 mm safety margin from the trim edge. Keep important text and logos inside that area so cutting and folding tolerances do not clip them.',
    ],
    [
      'Should bleed be included in the PDF page size?',
      'Yes. Export the PDF at the full document size including bleed, with crop marks or trim information handled by your printer or layout tool. This calculator gives you the numbers to enter in that export.',
    ],
    [
      'Can I use inches instead of millimetres?',
      'The inputs are trim width, trim height and bleed in millimetres. Convert from inches by multiplying by 25.4 first; the result is shown in millimetres.',
    ],
  ],
  'pdf-metadata-editor': [
    [
      'Which fields can I edit in a PDF?',
      'You can set the title, author, subject, keywords, creator and producer fields. The editor reads the current document information, writes your entered values into a new copy with pdf-lib and offers the updated PDF for download.',
    ],
    [
      'Does editing metadata change the original file?',
      'No. A new PDF is saved and your source remains untouched. The visible pages and content are not rewritten, only the document information dictionary is updated.',
    ],
    [
      'Can I clear a field instead of setting it?',
      'Leave a field blank if you want it empty in the output; the editor writes the values you provide. Check the downloaded file with PDF Metadata Viewer to confirm the stored fields, because some viewers cache or ignore certain metadata entries.',
    ],
    [
      'Is my PDF uploaded to edit its metadata?',
      'No. The file is loaded and saved in your browser, and the metadata values are not sent to a server.',
    ],
  ],
  'pdf-page-comparison': [
    [
      'What does PDF Page Comparison actually compare?',
      'It checks the page count, each page’s width, height and rotation, and the document information fields such as title and author. It reports page-by-page and metadata differences, but it does not compare text content, images or rendered pixels.',
    ],
    [
      'Does it tell me if the text of two PDFs is identical?',
      'No. Two files with different wording but the same page sizes, rotation and metadata can appear equal here. Use a text extraction diff or a visual comparison tool when wording or layout changes matter.',
    ],
    [
      'Why does a page show a difference when it looks the same?',
      'Small rounding differences in page boxes or a rotation value can trigger a report even when the printed page looks identical. The output lists the point values, such as 842.0 vs 792.0 pt, so you can judge whether the difference is significant.',
    ],
    [
      'Are the two PDFs uploaded for comparison?',
      'No. Both files are loaded with pdf-lib inside your browser and only their structural values are compared locally.',
    ],
  ],
  'pdf-blank-page-detector': [
    [
      'How does the detector decide a page is blank?',
      'It uses pdf.js to inspect each page for selectable text items and image drawing operations. A page with neither is reported as likely blank; a page with an image but no text is listed separately as image-only.',
    ],
    [
      'Is a scanned page detected as blank?',
      'No. A scan usually contains an image, so it is reported as image-only rather than blank. Because the detector does not OCR pages, it cannot tell whether an image-only scan contains useful text; review those pages yourself.',
    ],
    [
      'Why might a page with a faint line or vector shape be marked blank?',
      'The check looks for text and image operations, not every possible vector mark. A page with only a decorative rule or a tiny vector may have no text or image and be flagged as likely blank. Treat the result as a review list, not a guaranteed deletion list.',
    ],
    [
      'Can I remove the blank pages directly from this tool?',
      'No. It only reports the page numbers. Use PDF Page Deleter to remove the pages you have confirmed are unnecessary, then check the final document.',
    ],
  ],
});
