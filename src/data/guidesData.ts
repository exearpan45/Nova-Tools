export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  code?: string;
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  category: string;
  readingTime: string;
  sections: GuideSection[];
  relatedLinks: { label: string; path: string }[];
}

/**
 * The nine public guide categories, in display order.
 * Every guide must use one of these names so the filter bar stays fixed.
 */
export const GUIDE_CATEGORIES = [
  'Getting Started',
  'PDF Tools',
  'Image Tools',
  'Text Tools',
  'Developer Tools',
  'Productivity',
  'NOVA Workspace',
  'NOVA Flow',
  'Ask NOVA AI',
] as const;

export type GuideCategory = (typeof GUIDE_CATEGORIES)[number];

export const GUIDES: Guide[] = [
  {
    slug: 'convert-images-to-pdf',
    title: 'How to Convert Images to PDF in Your Browser',
    description: 'A practical workflow for combining JPG, PNG and other supported images into one PDF while checking page order, orientation and output quality.',
    category: 'PDF Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Prepare the source images', paragraphs: ['Collect the images you want to include and give them clear filenames before selecting them. If the pages belong in a particular order, sort them first so it is easier to review the sequence in the converter.', 'Check that each file opens normally and uses a supported image format. Very large photographs can use substantial browser memory, so start with a small sample if you are unsure how your device will handle the batch.'] },
      { heading: 'Choose page order and layout', paragraphs: ['Open the Image to PDF tool, select the images and review the preview or file list. Move any page that is out of order before converting. The Image to PDF tool places each image on its own page at the image’s pixel size, so there are no page size, margin or orientation controls to set here. Resize or add margins to the images first if you need a fixed page size.', 'If the source images have different proportions, each page keeps its own image dimensions. Check the preview before exporting, and use the move up and move down buttons to fix an image that is in the wrong position.'] },
      { heading: 'Export and verify the PDF', paragraphs: ['Create the PDF, download it and open the result in a PDF reader. Check the first and last pages, page count, orientation and text readability. Keep the original images until you have confirmed that the exported document is correct.', 'Supported conversion happens in the browser, but the website still makes ordinary network requests to load its pages and assets. Avoid selecting sensitive files on a shared or public device.'] }
    ],
    relatedLinks: [{ label: 'Image to PDF', path: '/tools/jpg-to-pdf' }, { label: 'Image tools', path: '/image-tools' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'merge-pdf-files-in-order',
    title: 'How to Merge PDF Files in the Correct Order',
    description: 'Learn how to combine several PDF documents, arrange pages before merging and verify the final file without losing the originals.',
    category: 'PDF Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Plan the document sequence', paragraphs: ['Decide which document should appear first and which should appear last. A simple filename prefix such as 01, 02 and 03 can make the intended order easier to see when you select multiple files.', 'Open each source PDF once to confirm that it is the right document and that its pages are readable. If you need only a few pages from a large file, extract those pages before merging.'] },
      { heading: 'Add and arrange the PDFs', paragraphs: ['Open the PDF merger, add the source files and inspect the displayed order. Use the move controls to arrange the list before starting the merge. Do not assume that a file picker always preserves the order in which files were clicked.', 'If the PDFs use different page sizes or orientations, the merged document may contain a mixture. That is usually acceptable, but check the result if the document will be printed or submitted.'] },
      { heading: 'Check the merged document', paragraphs: ['Download the merged PDF and verify the page count, first page, last page and a few pages from the middle. Confirm that bookmarks, form fields or other special PDF features still behave as expected in your reader.', 'Keep the original documents until the merged copy has been checked. Browser-based processing avoids a separate file-upload step for supported operations, but it does not replace a backup.'] }
    ],
    relatedLinks: [{ label: 'PDF merger', path: '/tools/pdf-merger' }, { label: 'PDF splitter', path: '/tools/pdf-splitter' }, { label: 'PDF page extractor', path: '/tools/pdf-page-extractor' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'extract-pages-from-pdf',
    title: 'How to Extract Specific Pages from a PDF',
    description: 'Understand page ranges, single-page selections and the checks to make before sharing an extracted PDF or removing pages from a copy.',
    category: 'PDF Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Identify the pages you need', paragraphs: ['Open the PDF and note the page numbers shown by the reader. Printed page labels can differ from the PDF file page index when a document contains a cover, preface or Roman-numbered section.', 'Write down the exact pages or ranges before opening the extractor. This reduces mistakes when a document contains many pages or several separate sections.'] },
      { heading: 'Enter and review page ranges', paragraphs: ['Use the extractor to select individual pages or a supported range. Separate multiple ranges using the format shown by the tool, and check whether the interface expects one-based page numbers.', 'Preview the selection if the tool provides one. A range that is valid syntactically can still select the wrong section if the page numbering was misunderstood.'] },
      { heading: 'Save a separate copy', paragraphs: ['Export the extracted pages as a new PDF and open it to verify the page count and sequence. The original PDF should remain unchanged; keep it until the extracted copy has been reviewed.', 'If the extracted document contains private information, store and share it carefully. Removing pages from a copy does not erase them from the original source file.'] }
    ],
    relatedLinks: [{ label: 'PDF page extractor', path: '/tools/pdf-page-extractor' }, { label: 'PDF splitter', path: '/tools/pdf-splitter' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'compress-images-for-web',
    title: 'How to Compress Images for a Faster Website',
    description: 'Choose sensible image dimensions and quality settings to reduce page weight while keeping images clear on common screens.',
    category: 'Image Tools',
    readingTime: '5 min read',
    sections: [
      { heading: 'Start with the display size', paragraphs: ['An image does not need to be several thousand pixels wide if it will only appear in a small card. Estimate the largest display size and export close to the pixel dimensions your layout actually needs.', 'Keep an untouched source copy. If you later change the page layout or need a larger image, the original gives you room to export again without repeatedly recompressing an already compressed file.'] },
      { heading: 'Choose a format and quality', paragraphs: ['JPEG is commonly useful for photographs, while PNG is useful when transparency or crisp flat graphics matter. WebP and AVIF can offer smaller files for supported browsers, but check the requirements of the site or publishing platform before choosing an output format.', 'For lossy formats, adjust quality gradually and compare the preview at the size visitors will see. A smaller file is not automatically better if text, edges or important details become difficult to read.'] },
      { heading: 'Measure the result', paragraphs: ['Compare the source and exported file sizes and inspect the image at its intended display size. Check both desktop and mobile layouts because a responsive page may use different image dimensions at different breakpoints.', 'Use descriptive filenames and appropriate alternative text when publishing images. Compression improves file weight, but it does not replace accessible page content or good layout choices.'] }
    ],
    relatedLinks: [{ label: 'Image compressor', path: '/tools/image-compressor' }, { label: 'Image resizer', path: '/tools/image-resizer' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'choose-jpeg-png-webp-avif',
    title: 'JPEG vs PNG vs WebP vs AVIF: Which Format to Choose?',
    description: 'Compare JPEG, PNG, WebP and AVIF by transparency, photographic detail, file size and browser or platform compatibility before exporting an image.',
    category: 'Image Tools',
    readingTime: '5 min read',
    sections: [
      { heading: 'Understand the main differences', paragraphs: ['JPEG is widely supported and often suitable for photographs. PNG supports lossless images and transparency, which makes it useful for logos, interface graphics and screenshots with sharp edges.', 'WebP supports lossy and lossless compression and transparency. AVIF can produce compact images, but the best choice depends on the browsers, editing tools and publishing systems your audience uses.'] },
      { heading: 'Match the format to the content', paragraphs: ['For a photograph, compare JPEG, WebP and AVIF at similar visual quality. For a logo or graphic that needs a transparent background, compare PNG and formats that preserve transparency. For screenshots containing small text, inspect edges carefully because compression artefacts can reduce legibility.', 'Do not convert a file repeatedly between lossy formats. Each conversion can discard more detail, so keep the original and create final exports from that source.'] },
      { heading: 'Check compatibility before publishing', paragraphs: ['Confirm that the destination website or application accepts the format and that the image displays correctly on the devices you support. If a platform automatically converts uploads, review the result after publishing.', 'Use the format that balances visual quality, file size and compatibility for the specific image. There is no single best format for every picture.'] }
    ],
    relatedLinks: [{ label: 'Image compressor', path: '/tools/image-compressor' }, { label: 'Image resizer', path: '/tools/image-resizer' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'resize-images-without-distortion',
    title: 'Resize an Image Without Stretching or Distortion',
    description: 'Use aspect ratios, proportional dimensions and careful previews to resize an image for the web or a document while preserving its original shape and detail.',
    category: 'Image Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Understand the aspect ratio', paragraphs: ['An image aspect ratio describes the relationship between its width and height. If the width and height are both changed by the same scale factor, the image keeps its original proportions.', 'For example, an image that is twice as wide as it is tall has a 2:1 ratio. If you choose a new width, calculate the height using the same ratio rather than entering unrelated values.'] },
      { heading: 'Choose fit, contain or crop', paragraphs: ['A contain or fit option keeps the entire image visible and may leave empty space around it. A cover or crop option fills the target area but can cut off the edges. Stretching forces the image into the target dimensions and can make people or objects look unnaturally wide or tall.', 'Use a crop only when the composition allows it. Keep the subject and any important text away from the edges if the image will be displayed in multiple aspect ratios.'] },
      { heading: 'Preview at the final size', paragraphs: ['Inspect the resized image at the dimensions where it will be used. Check small text, fine lines and important details, and avoid enlarging a small source image more than necessary.', 'Keep the original file and give the exported version a clear name so that you can tell which dimensions it contains.'] }
    ],
    relatedLinks: [{ label: 'Image resizer', path: '/tools/image-resizer' }, { label: 'Image compressor', path: '/tools/image-compressor' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'create-and-test-website-qr-codes',
    title: 'How to Create and Test a QR Code for a Website',
    description: 'Create a QR code for a web address, choose readable contrast and test the destination on a phone before printing or sharing the code.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Prepare the destination URL', paragraphs: ['Copy the complete website address and check that it opens correctly in a browser. Use the public page you intend people to visit rather than a private editing or preview address.', 'Keep the URL as short and clear as practical. Long addresses can create denser QR patterns, which may be harder to scan when printed very small.'] },
      { heading: 'Generate a high-contrast code', paragraphs: ['Choose the URL option in QR Studio, enter the address and generate the code. Dark foreground modules on a light background are a reliable starting point. Avoid low contrast, busy backgrounds or decorative overlays that cover the code.', 'If you add a logo, keep it small and use a high error-correction setting when the generator offers one. A logo should never cover so much of the code that the pattern becomes difficult to decode.'] },
      { heading: 'Test before distributing', paragraphs: ['Scan the exported image with more than one camera app if possible. Confirm that the decoded address matches the intended destination and that the page opens on a phone.', 'Test a printed copy at the size and distance people will use. A QR code that scans on a large monitor may be too small or low contrast on a label.'] }
    ],
    relatedLinks: [{ label: 'QR generator', path: '/tools/qr-generator' }, { label: 'QR Studio', path: '/qr-studio' }, { label: 'Web & Network tools', path: '/web-network-tools' }]
  },
  {
    slug: 'make-a-wifi-qr-code-safely',
    title: 'How to Make a Wi-Fi QR Code and Share It Carefully',
    description: 'Create a QR code for a wireless network, confirm the network name and security type, and understand when it is appropriate to share access.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Confirm the network details', paragraphs: ['Before creating a Wi-Fi QR code, confirm the exact network name and security type with the network owner. Network names are case-sensitive on some devices, so copy the details rather than guessing.', 'Only create a code for a network you are authorised to share. Do not use a public sign or an untrusted device to expose a private network password.'] },
      { heading: 'Create the code', paragraphs: ['Choose the Wi-Fi option in QR Studio and enter the confirmed network name and security setting. Enter the password only when the network owner has authorised you to share it with the intended visitors.', 'Generate the QR code and scan it with a test device. Confirm that the device recognises the correct network before printing or displaying the code.'] },
      { heading: 'Share it with the right audience', paragraphs: ['A Wi-Fi QR code can make guest access easier, but anyone who can scan it may be able to read or use the encoded network details. Share it only with the people who should have access.', 'If a network password changes, create a new code and remove old printed copies. A QR code does not expire automatically when the password is updated.'] }
    ],
    relatedLinks: [{ label: 'QR generator', path: '/tools/qr-generator' }, { label: 'QR Studio', path: '/qr-studio' }]
  },
  {
    slug: 'format-and-validate-json',
    title: 'How to Format and Validate JSON',
    description: 'Use a JSON formatter to make structured data readable, identify syntax errors and check the result before using it in an application.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Start with valid JSON structure', paragraphs: ['JSON represents data using objects, arrays, strings, numbers, booleans and null. Property names and string values use double quotes, and commas separate items without a trailing comma after the final item.', 'Copy a small sample first if you are working with a large configuration. This makes it easier to isolate a syntax problem without changing the original data.'] },
      { heading: 'Format and read the error', paragraphs: ['Paste the text into the JSON formatter and run validation or formatting. If parsing fails, read the error position and inspect the nearby quotation marks, brackets, commas and value types.', 'After the input is valid, choose indentation that makes nested objects easy to scan. Minified JSON is compact for transfer, while pretty-printed JSON is easier for people to review.'] },
      { heading: 'Verify before using the output', paragraphs: ['Compare important keys and values with the original input, especially when the JSON controls application behaviour. Formatting changes whitespace, not the intended data structure, but manual edits can still introduce mistakes.', 'Do not paste live API keys, access tokens or private customer records into an online tool. Use non-sensitive sample data when testing.'] }
    ],
    relatedLinks: [{ label: 'JSON formatter', path: '/tools/json-formatter' }, { label: 'JSON validator', path: '/tools/json-validator' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'convert-csv-to-json',
    title: 'How to Convert CSV Data to JSON',
    description: 'Prepare a CSV file, understand headers and quoted values, then convert rows into JSON objects and check the exported data before using it.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Check the CSV structure', paragraphs: ['A typical CSV file contains one row of column headings followed by data rows. Check that each row has the expected number of fields and that quoted values are closed correctly.', 'Commas can appear inside a quoted field, so splitting every line at every comma is not a reliable CSV parsing method. Use a parser that respects quoted fields and escaped quotation marks.'] },
      { heading: 'Convert rows into objects', paragraphs: ['Open the CSV-to-JSON tool and provide the file or text. When headers are enabled, each row can become an object whose keys come from the first row and whose values come from the corresponding cells.', 'Think about how empty cells, dates, leading zeros and numeric-looking identifiers should be represented. A postal code or product code may need to remain a string even when it contains only digits.'] },
      { heading: 'Validate the converted data', paragraphs: ['Format the resulting JSON and inspect several records from the beginning, middle and end. Confirm that columns have not shifted and that commas inside quoted values remain part of the correct field.', 'Keep a copy of the source CSV. If the data contains personal or confidential information, use an approved local workflow and avoid sharing it unnecessarily.'] }
    ],
    relatedLinks: [{ label: 'CSV to JSON', path: '/tools/csv-to-json' }, { label: 'JSON to CSV', path: '/tools/json-to-csv' }, { label: 'Data & Tables tools', path: '/data-table-tools' }]
  },
  {
    slug: 'base64-is-encoding-not-encryption',
    title: 'Base64 Is Encoding, Not Encryption: How It Works',
    description: 'Understand what Base64 changes, where it is useful, and why encoded text is not secret. Also see how it differs from encryption and compression.',
    category: 'Developer Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'What Base64 does', paragraphs: ['Base64 represents binary data using a limited set of printable characters. It is useful when a system expects text but needs to carry bytes such as a small file fragment or an encoded payload.', 'Encoding is reversible without a secret key. Anyone who has the Base64 text can decode it, so Base64 does not hide the contents or provide confidentiality.'] },
      { heading: 'Where it is commonly used', paragraphs: ['You may encounter Base64 in data URLs, email attachments, API payloads and debugging output. Some systems use a URL-safe variant that replaces characters that have special meaning in URLs.', 'The encoded form is usually larger than the original binary data. It is a transport representation, not a compression method.'] },
      { heading: 'Protect sensitive information properly', paragraphs: ['Never treat a Base64 string as a password, encrypted file or secure token simply because it looks unreadable. If information must remain confidential, use an established encryption design and keep the keys protected.', 'When debugging, use sample values rather than live credentials. Decode only data you are authorised to inspect.'] }
    ],
    relatedLinks: [{ label: 'Base64 encoder and decoder', path: '/tools/base64' }, { label: 'Base64 decoder', path: '/tools/base64-decoder' }, { label: 'Base64 encoder', path: '/tools/base64-encoder' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'check-file-integrity-with-sha256',
    title: 'How to Check File Integrity with a SHA-256 Checksum',
    description: 'Learn how to calculate a file hash and compare it with a trusted checksum without confusing integrity checks with malware detection.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Understand what a checksum tells you', paragraphs: ['A cryptographic hash produces a fixed-length digest from file contents. If the file changes, its digest will usually change as well, which makes a checksum useful for comparing two copies.', 'A matching hash is meaningful only when the reference checksum comes from a source you trust. A hash copied from the same untrusted download page does not independently establish that the file is genuine.'] },
      { heading: 'Calculate the file hash', paragraphs: ['Choose the file in a checksum tool and select the algorithm required by the publisher or comparison source. SHA-256 is commonly used for file integrity checks.', 'The tool reads the file and displays a digest. Large files may take longer to process and can require additional browser memory, so avoid running several large checks at once on a low-memory device.'] },
      { heading: 'Compare the result carefully', paragraphs: ['Compare every character of the generated digest with the trusted reference. A single different character means the values do not match.', 'A matching checksum confirms that the bytes match the reference value; it does not prove that a file is safe, well-designed or free from unwanted behaviour. Keep your operating system and security software up to date.'] }
    ],
    relatedLinks: [{ label: 'File hash checker', path: '/tools/file-hash-checker' }, { label: 'Hash generator', path: '/tools/hash-generator' }, { label: 'File Studio', path: '/file-studio' }]
  },
  {
    slug: 'create-unique-passwords',
    title: 'How to Create and Manage Unique Passwords',
    description: 'Learn why password uniqueness matters, how random generation helps and why a password manager is useful for keeping credentials separate.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Use a different password for each account', paragraphs: ['Reusing the same password across multiple websites creates a chain of risk: if one service is compromised, the same password may be tried elsewhere. Unique credentials limit that kind of reuse.', 'A longer random password is generally harder to guess than a short predictable phrase. Avoid personal details, common patterns and small changes to an old password.'] },
      { heading: 'Generate and store credentials carefully', paragraphs: ['A password generator can create random combinations using selected character sets. For important accounts, a reputable password manager with a built-in generator is a practical way to create and store unique credentials.', 'Do not send passwords in ordinary messages, screenshots or shared documents. Keep recovery codes in a secure place and use multi-factor authentication when a service offers it.'] },
      { heading: 'Protect the account as a whole', paragraphs: ['A strong password is one part of account security. Keep recovery email access protected, review active sessions and be cautious of unexpected sign-in links.', 'Never share a password with another person or enter it into a page you reached from an unsolicited message. If you think a password has been exposed, change it on the official service and review other accounts that may have reused it.'] }
    ],
    relatedLinks: [{ label: 'Password generator', path: '/tools/password-generator' }, { label: 'Password strength checker', path: '/tools/password-strength-checker' }, { label: 'Security tools', path: '/security-crypto-tools' }]
  },
  {
    slug: 'compare-two-text-versions',
    title: 'Compare Two Text Versions and Review the Differences',
    description: 'Use a text diff workflow to find additions, removals and changed lines when reviewing drafts, configuration files, code or edited documents.',
    category: 'Text Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Prepare comparable versions', paragraphs: ['Place the earlier version in one input and the updated version in the other. Keep the original line breaks where possible, because line-based comparisons are easier to interpret when paragraphs and code blocks are aligned.', 'If the two texts come from different systems, check whether one uses different line endings or whitespace. These differences can create extra changes that are not meaningful to the reader.'] },
      { heading: 'Read additions and removals', paragraphs: ['Run the comparison and review the highlighted differences. Additions show content present in the newer version, while removals show content that appeared only in the earlier version.', 'A diff identifies text changes, not whether a change is correct. Review the surrounding context and check that important headings, values, links and punctuation have not been removed accidentally.'] },
      { heading: 'Use the result as a review aid', paragraphs: ['For code or configuration, run the relevant tests after reviewing a diff. For writing, read the complete updated passage to make sure the changes still flow naturally.', 'Do not paste confidential source code or private records into an online comparison tool unless you are authorised to do so. Use a local editor for sensitive material.'] }
    ],
    relatedLinks: [{ label: 'Text diff', path: '/tools/text-diff' }, { label: 'Text cleaner', path: '/tools/text-cleaner' }, { label: 'Text tools', path: '/text-typography-tools' }]
  },
  {
    slug: 'clean-and-sort-text-lines',
    title: 'How to Clean, Sort and Remove Duplicate Text Lines',
    description: 'Prepare a list by trimming unwanted whitespace, sorting entries and removing duplicates while preserving important formatting.',
    category: 'Text Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Decide what should be preserved', paragraphs: ['Before cleaning a list, decide whether blank lines, leading spaces, repeated entries or the original order carry meaning. A list of names may be sorted alphabetically, while a sequence of instructions may need to stay in its original order.', 'Keep an untouched copy of the source text so that you can compare the output if the cleaning rules remove something important.'] },
      { heading: 'Apply one transformation at a time', paragraphs: ['Remove extra spaces or blank lines first, then sort or deduplicate only if the task requires it. Applying one operation at a time makes it easier to see which change affected the result.', 'Check whether sorting is case-sensitive and whether duplicate detection treats upper- and lowercase letters as the same. These details can matter in identifiers and code lists.'] },
      { heading: 'Review the cleaned list', paragraphs: ['Compare the number of lines before and after each operation. Check a few entries near the beginning and end, and search for values that must remain present.', 'If the text contains identifiers, preserve leading zeros and punctuation. A general text cleaner should not be used as a substitute for validating structured data.'] }
    ],
    relatedLinks: [{ label: 'Text sorter', path: '/tools/text-sorter' }, { label: 'Remove duplicate lines', path: '/tools/remove-duplicate-lines' }, { label: 'Text cleaner', path: '/tools/text-cleaner' }]
  },
  {
    slug: 'count-words-and-characters',
    title: 'How Word and Character Counters Work',
    description: 'Understand common word-count and character-count rules, including spaces, line breaks and differences between writing platforms.',
    category: 'Text Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Know which count you need', paragraphs: ['A word count usually estimates the number of word-like groups in a passage. A character count may include spaces and punctuation, or exclude spaces depending on the selected mode.', 'Different publishing platforms can use slightly different counting rules for contractions, hyphenated words, emojis and non-Latin scripts. Treat an online count as a useful estimate unless the destination platform provides its own official counter.'] },
      { heading: 'Check spaces and line breaks', paragraphs: ['If a form has a strict character limit, confirm whether spaces and line breaks count. Copy the final text into the destination field before submitting so that you can compare its counter with the one you used while drafting.', 'Remove accidental leading or trailing spaces, but do not delete meaningful punctuation or paragraph breaks just to change the number.'] },
      { heading: 'Use counts as a planning aid', paragraphs: ['Counts can help you plan a title, description, short post or assignment draft. They cannot measure clarity, accuracy or originality, so read the text again after editing.', 'For an important submission, follow the exact counting rules provided by the school, platform or publisher rather than relying on a generic estimate.'] }
    ],
    relatedLinks: [{ label: 'Word counter', path: '/tools/word-counter' }, { label: 'Character counter', path: '/tools/character-counter' }, { label: 'Writing tools', path: '/writing-markdown-tools' }]
  },
  {
    slug: 'build-css-gradients',
    title: 'How to Build a CSS Gradient That Fits Your Interface',
    description: 'Learn how colour stops, direction and contrast work together when creating a reusable CSS gradient background for a website or app interface.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose a purpose and direction', paragraphs: ['Decide whether the gradient is a subtle surface, a decorative accent or a strong visual feature. A gentle direction and a small number of related colours can work well behind interface content.', 'Linear gradients move along an angle or direction, while radial gradients spread from a chosen point. Choose the type that supports the layout instead of adding colour without a clear purpose.'] },
      { heading: 'Adjust colour stops', paragraphs: ['Colour stops define where each colour appears along the gradient. Start with two stops, then add another only if it improves the transition. Large jumps between unrelated colours can make a page harder to read.', 'Preview the gradient behind the actual text and controls. A background that looks attractive by itself may reduce contrast once interface content is placed on top.'] },
      { heading: 'Copy and test the CSS', paragraphs: ['Use the generator to create the CSS declaration, copy it into your stylesheet and test it at different screen widths. Add a solid fallback colour where appropriate.', 'Check text contrast, focus indicators and the visual hierarchy after applying the gradient. Decorative backgrounds should not make important controls or information harder to find.'], code: 'background: #7657FF; /* fallback */\nbackground: linear-gradient(135deg, #7657FF 0%, #00D9FF 100%);' }
    ],
    relatedLinks: [{ label: 'CSS gradient generator', path: '/tools/gradient-generator' }, { label: 'WCAG contrast checker', path: '/tools/wcag-contrast-checker' }, { label: 'Design Studio', path: '/design-studio' }, { label: 'Design & CSS tools', path: '/design-css-tools' }]
  },
  {
    slug: 'check-colour-contrast',
    title: 'How to Check Colour Contrast for Readable Interfaces',
    description: 'Use contrast ratios as one part of an accessible colour system and review text, controls and focus states in their real layout.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Understand foreground and background', paragraphs: ['Contrast describes the difference in perceived brightness between text or interface elements and the surface behind them. A low contrast combination can be difficult for many people to read, especially at small sizes.', 'Check the actual foreground and background pair used by the component. Gradients, transparency, images and hover states can change the effective colours.'] },
      { heading: 'Check the right content', paragraphs: ['Review body text, headings, labels, buttons, icons that communicate meaning and visible focus indicators. Larger text can have different minimum contrast requirements from ordinary text, so use the guidance shown by the checker.', 'A numeric ratio is a useful test, but it does not replace checking font size, weight, spacing, line length and the surrounding layout.'] },
      { heading: 'Design beyond the ratio', paragraphs: ['Do not communicate status using colour alone. Pair colour with text, icons or another clear visual cue, and make keyboard focus easy to see.', 'Test the finished page in light and dark themes and at the screen sizes your visitors use. Accessible design is a set of decisions across the interface, not a single score.'] }
    ],
    relatedLinks: [{ label: 'WCAG contrast checker', path: '/tools/wcag-contrast-checker' }, { label: 'Live contrast checker', path: '/tools/hex-color-tools' }, { label: 'CSS gradient generator', path: '/tools/gradient-generator' }, { label: 'Design & CSS tools', path: '/design-css-tools' }]
  },
  {
    slug: 'convert-units-and-data-sizes',
    title: 'How to Convert Units and Understand Data Sizes',
    description: 'Avoid common mistakes when converting measurements, time values and digital storage units by checking labels and number bases.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Check the unit before calculating', paragraphs: ['A number is meaningful only when its unit is clear. Write down the starting unit and the target unit before converting, and check whether the conversion is exact or an approximation.', 'For physical measurements, use the same unit system throughout a calculation. Mixing metres and centimetres or hours and minutes without converting first can produce a result that is off by a factor.'] },
      { heading: 'Understand bits, bytes and prefixes', paragraphs: ['A bit is a single binary digit and a byte commonly contains eight bits. Network speeds are often written in bits per second, while file sizes are commonly written in bytes.', 'Decimal prefixes use powers of 1,000, while binary prefixes use powers of 1,024. Check whether a value is written as MB or MiB before comparing it with a storage limit or download estimate.'] },
      { heading: 'Round only at the end', paragraphs: ['Keep enough precision during intermediate steps and round the final displayed value to a sensible number of decimal places. Early rounding can accumulate small errors.', 'Read the result together with its unit label. A correct number with the wrong unit can still lead to a wrong decision.'] }
    ],
    relatedLinks: [{ label: 'Unit converter', path: '/tools/unit-converter' }, { label: 'Data converter', path: '/tools/data-converter' }, { label: 'Everyday utility tools', path: '/everyday-utility-tools' }]
  },
  {
    slug: 'plan-a-balanced-study-session',
    title: 'How to Plan a Balanced Study Session with a Timer',
    description: 'Break a study task into manageable steps, use a focus timer flexibly, and leave room for review, breaks and rest so the session stays productive.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose one clear task', paragraphs: ['Start by writing down what you want to understand or finish. A specific task such as reviewing one concept or solving a short set of practice problems is easier to begin than a vague goal to study everything.', 'Estimate the work realistically and divide a large topic into smaller steps. A timer is a planning aid; it should not become pressure to work continuously or ignore how you feel.'] },
      { heading: 'Use focus intervals flexibly', paragraphs: ['A Pomodoro-style timer can provide a simple work interval followed by a break. Choose a length that suits the task and adjust it when you need more time to understand a difficult idea.', 'During a break, step away from the screen, stretch comfortably, drink water or do something relaxing. If concentration is fading, pause and return later rather than forcing a longer session.'] },
      { heading: 'Review what you learned', paragraphs: ['At the end, write a short summary from memory and note any questions that remain. Active recall and spaced review can make a study session more useful than simply rereading the same notes.', 'Keep the plan flexible. Sleep, meals, movement and time away from study are important parts of a sustainable routine.'] }
    ],
    relatedLinks: [{ label: 'Focus Studio', path: '/focus' }, { label: 'Scientific calculator', path: '/tools/scientific-calculator' }, { label: 'Student tools', path: '/student-tools' }]
  },
  {
    slug: 'getting-started-with-nova-tools',
    title: 'Getting Started with NOVA Tools',
    description: 'Find a tool, run it, save favourites for later and understand how NOVA Tools stores preferences, recent items and workspace data on this device.',
    category: 'Getting Started',
    readingTime: '4 min read',
    sections: [
      { heading: 'Find the right tool', paragraphs: ['Open Tools from the header or footer to browse by suite, or press Ctrl + K (⌘ + K on macOS) to open the command search. Type what you want to do, for example “compress image” or “json”, and choose a result.', 'The homepage also lists Quick Actions for common tasks, and each tool page shows related tools at the end so you can move to the next step without returning to the list.'] },
      { heading: 'Run a tool', paragraphs: ['Open the tool and read its short description first. Add your file with the picker or drop area, or type into the fields, then press the action button. Results appear on the same page and most tools offer a copy or download button.', 'If a tool processes a file in the browser, the page says so. Where a feature needs an external service, the page states that before you submit.'] },
      { heading: 'Keep the tools you use', paragraphs: ['Use the favourite control on a tool page or card to add it to Favorites. Recently opened tools appear under Recently Used. Both lists are stored in this browser only.', 'Install the site from your browser menu if you want a home-screen icon and faster repeat visits. The app shell is cached, but individual tool results are never cached.'] },
      { heading: 'Choose a performance budget', paragraphs: ['Settings offers LOW, BALANCED and FULL visual modes. LOW reduces effects and background work for older phones and low-memory laptops. The app chooses LOW automatically on devices that report limited memory or reduced motion.', 'Changing the mode does not change tool results. It only changes visual and background behaviour.'] }
    ],
    relatedLinks: [{ label: 'All tools', path: '/tools' }, { label: 'Calculator', path: '/tools/calculator' }, { label: 'JSON formatter', path: '/tools/json-formatter' }, { label: 'Categories', path: '/categories' }, { label: 'Guides', path: '/guides' }]
  },
  {
    slug: 'create-a-daily-dashboard-routine',
    title: 'Daily Routine with the Dashboard and Quick Actions',
    description: 'Use dashboard widgets, favourites, recent tools and floating mini apps to reach your everyday tasks in fewer steps, with data kept in this browser.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Start from the dashboard', paragraphs: ['Open Dashboard to see the widgets you have enabled, your recent tools and your saved items. The dashboard is a starting point, not a separate account: everything on it comes from data stored in this browser.', 'Use the widget controls to hide a section you do not need and move the ones you use to the top. The order is saved automatically.'] },
      { heading: 'Pin the tools you repeat', paragraphs: ['Add a tool to Favorites from its card or page. Favourites then appear on the homepage and in the command search, which keeps a frequent task two clicks away.', 'For a one-off calculation, use the floating mini apps: calculator, quick notes, mini timer, colour inspector and unit converter. They stay available while you work on another tool.'] },
      { heading: 'Review the week', paragraphs: ['Open Recently Used to see what you actually worked on. If a tool keeps appearing there, add it to Favorites. If a saved item is no longer needed, remove it from the relevant list.', 'Settings includes data controls to clear a single area, such as search history or notes, without wiping everything else.'] }
    ],
    relatedLinks: [{ label: 'All tools', path: '/tools' }, { label: 'Pomodoro timer', path: '/tools/pomodoro-timer' }, { label: 'NOVA Flow', path: '/workflows' }]
  },
  {
    slug: 'organise-notes-and-tasks-in-workspace',
    title: 'Organise Notes, Tasks and Snippets in NOVA Workspace',
    description: 'A practical setup for the workspace note, task list, snippet vault and collections, including how to export your local data before clearing it.',
    category: 'NOVA Workspace',
    readingTime: '5 min read',
    sections: [
      { heading: 'Set up the note and task list', paragraphs: ['Open Workspace. The note area is a single rich scratchpad that saves as you type; the task list keeps short items with a done state. Use the note for context and the task list for actions you can finish.', 'Give tasks a clear starting verb, such as “send the signed PDF” rather than “PDF”. A short list that is reviewed each morning is more useful than a long one that is never read.'] },
      { heading: 'Store reusable snippets', paragraphs: ['The clipboard and snippet vault keeps short text you paste often, such as an address block, a command or a reply template. Add a title and a category so the search field can find it later.', 'The vault warns you when the same text already exists, which prevents duplicate entries. Copy a snippet with its copy button instead of selecting the text by hand.'] },
      { heading: 'Group related items in collections', paragraphs: ['Collections group tools and links for one project. Create a collection, then add the tools you use for that project so you can open the group instead of searching each time.', 'Rename a collection when the project changes. Remove finished collections so the list stays short.'] },
      { heading: 'Export before you clear anything', paragraphs: ['Workspace data lives in this browser. Use the export control in the vault to download a JSON copy before clearing site data, changing browser or resetting a device.', 'The import control restores that JSON file. Review the preview before confirming an import, because it can add entries that already exist.'] }
    ],
    relatedLinks: [{ label: 'Checklist maker', path: '/tools/checklist-maker' }, { label: 'Daily task planner', path: '/tools/daily-task-planner' }, { label: 'All tools', path: '/tools' }, { label: 'Privacy Policy', path: '/privacy-policy' }]
  },
  {
    slug: 'chain-tools-with-nova-flow',
    title: 'Chain Tools Together with NOVA Flow',
    description: 'Build a repeatable multi-step workflow, run it with a small test input and read the step log when something needs attention or a step fails.',
    category: 'NOVA Flow',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose a repeatable task', paragraphs: ['NOVA Flow runs supported tools in sequence. Start with a task you repeat, such as preparing an image and then placing it in a PDF, or cleaning text and then counting it.', 'A workflow is only useful when each step has a clear input and output. Write the steps on paper first if the order is not obvious.'] },
      { heading: 'Add the steps in order', paragraphs: ['Open NOVA Flow and add a step for each tool. Choose the tool, give the step a short label and set the options it needs. Steps run from top to bottom, and the output of one step is passed to the next where the tools support it.', 'Use the move controls to change the order. Remove a step rather than leaving it disabled if it is not part of the task.'] },
      { heading: 'Run and check the log', paragraphs: ['Run the workflow with a small test file first. Each step reports its status and message. If a step fails, correct its input or options and run again; a failed step stops the chain.', 'Save the workflow with a descriptive name so it appears in your saved list, and use the command search to open it later.'] },
      { heading: 'Keep workflows small', paragraphs: ['Short workflows are easier to debug and reuse. If a chain grows beyond a few steps, split it into two workflows with a named hand-off file.', 'Workflow definitions are stored in this browser. Export them if you want a backup or want to move them to another device.'] }
    ],
    relatedLinks: [{ label: 'NOVA Flow', path: '/workflows' }, { label: 'All tools', path: '/tools' }, { label: 'Image to PDF', path: '/tools/jpg-to-pdf' }]
  },
  {
    slug: 'use-ask-nova-to-find-tools',
    title: 'Use Ask NOVA to Find Tools and Check a File',
    description: 'How the local NOVA assistant searches the tool registry, calculates, reads a document and reviews code, plus its limits.',
    category: 'Ask NOVA AI',
    readingTime: '4 min read',
    sections: [
      { heading: 'Open the assistant', paragraphs: ['Select the Ask NOVA button in the interface to open the assistant panel. It opens over the current page, so the browser tab keeps the name of the page you were on.', 'Type a request in plain language, for example “find a tool to compress an image” or “what is 18% of 2450”. The assistant decides whether the request needs a tool suggestion, a calculation or a document read.'] },
      { heading: 'Get a tool recommendation', paragraphs: ['When your message describes a task, the assistant searches the live tool registry and replies with the best match, a short reason and a link. The match comes from the same registry that powers search, so it includes every tool currently published.', 'If the reply suggests a tool that does not fit, edit your message to add the file type or the desired output. You can edit a previous message and resend it.'] },
      { heading: 'Read a document or check code', paragraphs: ['Attach a supported text or image file to ask about its contents, or paste code to request a review. Reading happens in this browser tab. Large files are limited by available browser memory.', 'Treat every answer as a draft. Check numbers, quotations and code changes yourself before you use them in important work.'] },
      { heading: 'Know the limits', paragraphs: ['Ask NOVA is a local assistant, not a hosted language model. It does not answer open-ended general-knowledge questions, and it will say so instead of inventing a reply. Replies can be incomplete when a file is unusual or a request is ambiguous.', 'Conversations are stored in this browser. Clear them from the assistant panel when you no longer need them.'] }
    ],
    relatedLinks: [{ label: 'Visual Finder', path: '/visual-finder' }, { label: 'JSON formatter', path: '/tools/json-formatter' }, { label: 'All tools', path: '/tools' }, { label: 'Guides', path: '/guides' }]
  },
  {
    slug: 'manage-local-data-and-performance',
    title: 'Manage Local Data and Choose a Performance Mode',
    description: 'Understand what NOVA stores in the browser, how to remove one category at a time, and how the LOW, BALANCED and FULL performance modes differ.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Know what is stored', paragraphs: ['Theme, performance mode, favourites, recent tools, search history, workspace notes and tasks, snippets, collections, workflows, dashboard layout and Ask NOVA conversations are stored in this browser using local storage.', 'The Privacy Policy lists these items and the external services used by hosting, email and optional analytics. Nothing in the workspace is synced to another device.'] },
      { heading: 'Clear one area at a time', paragraphs: ['Open Settings and use the data controls to clear a single category, such as recent tools or Ask NOVA conversations. Each control states what it removes before you confirm.', 'Clearing site data from the browser removes everything, including saved workflows. Export anything you need first.'] },
      { heading: 'Pick a visual mode', paragraphs: ['LOW reduces animation, blur and background work. BALANCED is the everyday default. FULL keeps all visual effects. The setting is remembered on this device.', 'The mode is a visual budget only. It does not change calculations, conversions or file output.'] }
    ],
    relatedLinks: [{ label: 'Checklist maker', path: '/tools/checklist-maker' }, { label: 'Browser utilities', path: '/browser-utilities' }, { label: 'Privacy Policy', path: '/privacy-policy' }, { label: 'Cookie Policy', path: '/cookie-policy' }]
  },
  {
    slug: 'pick-a-random-choice-fairly',
    title: 'How to Pick a Random Choice from a List Fairly',
    description: 'Prepare a clean list of options, pick one at random in your browser and understand the limits of simple random pickers for casual decisions.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Write each option on its own line', paragraphs: ['Start with a short list of options that are genuinely comparable, such as four meals, three tasks or a set of names. Remove duplicates unless you intentionally want the same option to have a larger chance.', 'The Random Choice Picker trims each line and ignores blank lines. If the same text appears twice, it counts as two separate choices and doubles that option’s odds.'] },
      { heading: 'Make the draw', paragraphs: ['Open the Random Choice Picker, paste the list and press Pick a Random Item. Every non-empty line has equal odds on each press, and the chosen option appears below the button.', 'Press the button again for a fresh draw. Only the latest result is shown, and the list stays in the current tab only, so copy anything you need before reloading or closing the page.'] },
      { heading: 'Know when a simple picker is not enough', paragraphs: ['The picker uses Math.random() in your browser. That is fine for a casual meal, game or chore decision, but it is not designed for security tokens, lotteries or audited draws.', 'If you need weighted odds, reproducible results or cryptographic randomness, use a purpose-built tool or a documented random source instead.'] }
    ],
    relatedLinks: [{ label: 'Random Choice Picker', path: '/tools/random-choice' }, { label: 'Random number generator', path: '/tools/random-number' }, { label: 'Random question picker', path: '/tools/random-question-picker' }, { label: 'Everyday utility tools', path: '/everyday-utility-tools' }]
  },
  {
    slug: 'format-sql-queries',
    title: 'How to Format and Read SQL Queries',
    description: 'Tidy a long SQL statement with consistent keyword case and clause breaks, then check strings, comments and dialect details before running it in your database.',
    category: 'Developer Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Start with a copy of the query', paragraphs: ['Keep the original query in your database client or editor before formatting. The formatter rewrites text, so a saved copy lets you compare the result and recover anything unexpected.', 'Remove or replace live credentials, connection strings and sensitive values before pasting a query into any online tool. Small sample queries are safer for testing the layout.'] },
      { heading: 'Let the formatter break the clauses', paragraphs: ['Paste the query into the SQL Formatter. It uppercases common keywords such as SELECT, FROM, WHERE, JOIN, GROUP BY and ORDER BY, then moves main clauses onto separate lines.', 'Read the result from top to bottom. Moving SELECT, FROM, WHERE and ORDER BY onto their own lines makes it easier to spot a missing join condition, an unexpected filter or a sort that should not be there.'] },
      { heading: 'Review the output before running it', paragraphs: ['The formatter uses regular expressions rather than a full SQL parser. It can uppercase the same word inside a quoted string or comment, and it does not validate syntax or understand every database dialect.', 'Check quoted strings, comments, column names and subquery indentation by hand. If the query contains keyword-like words in text values, edit those lines back before copying the result into your database client.'] }
    ],
    relatedLinks: [{ label: 'SQL formatter', path: '/tools/sql-formatter' }, { label: 'CSV to SQL insert', path: '/tools/csv-to-sql' }, { label: 'JSON formatter', path: '/tools/json-formatter' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'understand-http-status-codes',
    title: 'HTTP Status Codes Explained: 2xx to 5xx',
    description: 'Learn how HTTP status code classes work, what common codes such as 200, 301, 401, 403, 404, 429 and 500 mean, and how to look them up quickly.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Read the first digit first', paragraphs: ['An HTTP status code tells you how a server responded to a request. The first digit groups the response: 2xx means success, 3xx means redirection, 4xx points to a client-side problem and 5xx points to a server-side failure.', 'The first digit narrows the cause quickly. A 404 during a browser test suggests a wrong or moved address, while a 502 or 503 points to a gateway or upstream service that did not answer correctly.'] },
      { heading: 'Recognise the common codes', paragraphs: ['200 OK is the usual successful response. 301 Moved Permanently and 302 Found redirect a request, while 304 Not Modified tells the browser to use a cached copy. 400 Bad Request and 422 Unprocessable Entity indicate invalid input in different forms.', '401 Unauthorized means authentication is missing or failed; 403 Forbidden means the server understood the request but will not allow it. 404 Not Found means the resource is missing, and 429 Too Many Requests signals rate limiting. On the server side, 500 Internal Server Error, 502 Bad Gateway, 503 Service Unavailable and 504 Gateway Timeout are the most common failures.'] },
      { heading: 'Look up a code and check the context', paragraphs: ['Use the HTTP Status Code Reference to search by number or word, filter by class and copy a code with its title. Click a card to copy values such as 429 Too Many Requests into notes, tests or documentation.', 'The reference lists 18 common codes with short plain-English summaries. For a complete list or formal definitions, check the IANA HTTP Status Code Registry and the relevant RFC. A status code alone never proves why a request failed: read the response body or server logs as well.'] }
    ],
    relatedLinks: [{ label: 'HTTP status code reference', path: '/tools/http-status-codes' }, { label: 'HTTP header analyzer', path: '/tools/http-header-analyzer' }, { label: 'URL parser', path: '/tools/url-parser' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'test-html-css-javascript-in-browser',
    title: 'Test HTML, CSS and JS in a Browser Playground',
    description: 'Use a sandboxed browser playground to try markup, styles and scripts, inspect console output and export a self-contained demo file.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Start from a small page', paragraphs: ['Open the Live Code Playground and switch between the HTML, CSS and JS tabs. For a quick test, keep the page small: one element, a short style rule and a few lines of script are enough to check an idea.', 'You can also load a starter template such as the Counter App, Neon Cyberpunk Card or 2D Particle Canvas and edit it. Templates replace the current editor content, so copy anything you want to keep first.'] },
      { heading: 'Run the preview and read the console', paragraphs: ['Select Run Preview to assemble the three tabs into one page and load it in the preview pane. Use Stop when you want to end a running preview, and select Run Preview again after making changes.', 'Open the Console tab to see messages logged by console.log, warnings and runtime errors from the preview. The console keeps the most recent 50 entries. If the preview does not report readiness within about eight seconds, it stops with a timeout message.'] },
      { heading: 'Export and understand the limits', paragraphs: ['Select Export .HTML to download a single self-contained file containing your markup, a style block and a script block. Open the downloaded file in a browser to confirm it behaves the same way outside the playground.', 'The preview runs in a sandboxed iframe without same-origin access, so your code cannot read NOVA Tools cookies or storage. There is no server runtime, build step or package manager; code that needs a backend, a local file or a bundler must be tested in a proper development environment.', 'No code is uploaded by the playground. Avoid pasting live API keys or private data into the editors, and review any exported file before sharing it.'] }
    ],
    relatedLinks: [{ label: 'Live Code Playground', path: '/tools/code-playground' }, { label: 'HTML formatter', path: '/tools/html-formatter' }, { label: 'CSS formatter', path: '/tools/css-formatter' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'make-a-checklist-you-will-use',
    title: 'How to Make a Checklist That You Will Actually Use',
    description: 'Turn a repeated task into a short, practical checklist, tick items off in your browser and understand where the list is stored and when it is cleared.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'Keep the list short and specific', paragraphs: ['Write each item as a clear action that can be marked done, such as “pack passport” or “send signed PDF”. Short, specific items are easier to check than vague headings.', 'Group steps in the order you will do them and remove anything that never changes. A checklist with a handful of real steps is more useful than a long list that gets ignored.'] },
      { heading: 'Add, tick and reuse the list', paragraphs: ['Open the Checklist Maker, type an item into the field and press Add or Enter. Tick the checkbox when the item is done; the count and progress bar update immediately.', 'Use the bin button to remove a single item or Clear checklist to start a new job. Completed items stay visible with a strike-through until you delete them or clear the list.'] },
      { heading: 'Know where the checklist is saved', paragraphs: ['The list is stored in this browser on this device, so it returns when you reopen the page in the same browser. It is not uploaded, linked to an account or synced to another device.', 'The tool keeps one checklist at a time. If you clear this site’s browser data or press Clear checklist, the saved items are removed and cannot be restored. Keep important lists in a separate document as well.'] }
    ],
    relatedLinks: [{ label: 'Checklist maker', path: '/tools/checklist-maker' }, { label: 'Daily task planner', path: '/tools/daily-task-planner' }, { label: 'All text tools', path: '/text-tools' }, { label: 'Everyday utility tools', path: '/everyday-utility-tools' }]
  },
  {
    slug: 'change-text-case-and-clean-spacing',
    title: 'How to Change Text Case and Clean Spacing',
    description: 'Pick the right case tool for headings, labels and code identifiers, then clean pasted spacing and duplicate lines without damaging the text.',
    category: 'Text Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose the case that fits the job', paragraphs: ['Use the Uppercase Converter for short labels, coupon codes or headings that should shout, and the Lowercase Converter for tags, emails or keywords that need a consistent form. Both change letters only; numbers, punctuation, spacing and line breaks stay where they are.', 'The Title Case Converter capitalises every Latin-script word, including short words such as of and the, so it does not follow AP or Chicago rules. For identifiers, the Case Converter has six presets, including camelCase, snake_case and kebab-case. It does not include Sentence case or CONSTANT_CASE, and each preset overwrites the input box with no undo.'] },
      { heading: 'Tidy spacing and pasted markup', paragraphs: ['Remove Extra Spaces collapses runs of spaces and tabs inside each line to one space, trims both ends of every line and reduces three or more line breaks to one blank line. It will also collapse double spaces you wanted to keep in code or ASCII art, so check the result in those cases.', 'Text Cleaner strips HTML tags, script and style blocks, decodes numeric entities and a short list of common named entities, turns non-breaking spaces into normal spaces and normalises curly quotes and dashes. It is a pattern-based cleaner, not an HTML parser or sanitiser: unknown named entities stay as written, so do not treat its output as safe HTML.'] },
      { heading: 'Deduplicate and review before counting', paragraphs: ['Remove Duplicate Lines compares whole lines and keeps the first occurrence in its original position. Turn on Ignore case or Trim lines when spacing or case differences should count as the same entry, and use drop-empty if blank lines are noise rather than data.', 'Keep a copy of the original list. None of these text tools uploads or saves your input, so a reload loses the result. Review the cleaned list before using it for a mail merge, import or count.'] }
    ],
    relatedLinks: [{ label: 'Case converter', path: '/tools/case-converter' }, { label: 'Title case converter', path: '/tools/title-case-converter' }, { label: 'Remove extra spaces', path: '/tools/remove-extra-spaces' }, { label: 'Text cleaner', path: '/tools/text-cleaner' }, { label: 'All text tools', path: '/text-tools' }]
  },
  {
    slug: 'use-regular-expressions-safely',
    title: 'How to Use Regular Expressions Safely',
    description: 'Test JavaScript regular expressions with the right flags, understand capture groups and replacement patterns, and avoid patterns that freeze the page.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Start with a small, realistic sample', paragraphs: ['Paste a short piece of real text that includes both matches and near-misses. A pattern that only finds what you expect on a clean sample may fail on punctuation, extra spaces or accented letters in the real data.', 'When a simple substring search is enough, use literal mode in Find and Replace instead of a regular expression. Literal case-sensitive mode replaces exact text without giving dollar signs special meaning.'] },
      { heading: 'Know the flags and the built-in limits', paragraphs: ['Regex Tester runs JavaScript regular expressions and offers five flags: g for all matches, i for case-insensitive matching, m for multiline anchors, s so dot matches newlines, and u for Unicode mode. Without g you only see the first match.', 'Even with g, the tester stops after 500 matches. It has no timeout or protection against catastrophic backtracking, so a nested quantifier on a long string can freeze the tab. Simplify the pattern or test it on a shorter sample first. The page does not upload your text.'] },
      { heading: 'Check replacements and capture groups', paragraphs: ['The tester shows each match position and any captured groups, which makes it easier to confirm that a group wraps what you intended. Keep groups small and explicit, and test edge cases such as an empty string or a missing separator.', 'In regex mode, and in case-insensitive literal mode, replacement text follows JavaScript rules: a dollar sign followed by an ampersand inserts the whole match, and a dollar sign followed by a number inserts a capture group. Write two dollar signs for a literal dollar. Preview the replacement before using the same pattern in production code.'] }
    ],
    relatedLinks: [{ label: 'Regex tester', path: '/tools/regex-tester' }, { label: 'Find and replace', path: '/tools/find-and-replace' }, { label: 'Developer tools', path: '/developer-tools' }, { label: 'Guides', path: '/guides' }]
  },
  {
    slug: 'encode-urls-and-html-entities',
    title: 'Encode URLs and HTML Entities Correctly',
    description: 'Understand when to percent-encode a URL component, when to keep URL structure, and how HTML entity encoding and decoding differ.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Encode a URL component, not the whole URL by accident', paragraphs: ['Use URL Encoder with “Keep URL structure” off to encode a single query value, path segment or filename. It calls encodeURIComponent, so separators such as /, ?, & and # are escaped and cannot break out of their part of the URL.', 'Turn “Keep URL structure” on only for a complete URL. That mode uses encodeURI and leaves :, /, ? and # intact, which means an ampersand or hash inside one query value is not escaped. Check which mode you need before copying the output.'] },
      { heading: 'Escape HTML text for display', paragraphs: ['HTML Entity Encoder replaces five characters: &, <, >, double quote and apostrophe. Use it when a tag, attribute or code sample should appear as literal text on a page. It does not encode accented letters or emoji, and running it twice turns an existing &amp; into &amp;amp;.', 'Escaping five characters helps text display literally, but it is not a complete HTML sanitiser. For user-generated rich text, use a dedicated sanitising library. For plain text, keep the escaped output in a text context rather than injecting it as markup.'] },
      { heading: 'Decode carefully and check the result', paragraphs: ['URL Decoder reverses percent escapes and reports the character position of a broken % sequence. The “Treat + as a space” option suits form-encoded query strings only; in a normal URL a plus may be a literal plus. The decoder returns one string, not a query table; use URL Parser to split parameters.', 'HTML Entity Decoder uses the browser parser to turn entities into text. Because it reads the input as HTML, literal tags are treated as markup and dropped from the returned text; only escaped angle brackets survive as text. Treat decoded output as plain text, not sanitised HTML.'] }
    ],
    relatedLinks: [{ label: 'URL encoder', path: '/tools/url-encoder' }, { label: 'URL decoder', path: '/tools/url-decoder' }, { label: 'HTML entity encoder', path: '/tools/html-entity-encoder' }, { label: 'HTML entity decoder', path: '/tools/html-entity-decoder' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'calculate-percentages-ages-and-discounts',
    title: 'Calculate Percentages, Ages and Discounts',
    description: 'Use percentage, age and discount calculators for everyday sums and learn the assumptions each one makes before relying on the result.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Pick the percentage formula you need', paragraphs: ['The Percentage Calculator has four modes. “What is X% of Y?” multiplies by X and divides by 100. “X is what % of Y?” divides X by Y and multiplies by 100, and shows N/A when Y is zero.', '“% Increase / Decrease” treats X as the starting value and Y as the new value, so X cannot be zero. “% Difference” divides the gap by the average of the absolute values of X and Y, which avoids choosing a starting point. Only the first mode skips two-decimal rounding.'] },
      { heading: 'Apply discounts and tax in the right order', paragraphs: ['The Discount Calculator subtracts a percentage discount from the original price. It then charges the entered sales tax on the discounted price, not on the original price, and shows total savings, tax and final price in dollars.', 'It handles one percentage discount at a time. There is no fixed “$ off” field, no stacked discounts and no quick preset buttons. If two discounts apply, run the second calculation on the final price from the first, and check whether your local tax rules differ.'] },
      { heading: 'Work out ages and dates carefully', paragraphs: ['The Age Calculator accepts a birth date and any as-of date on or after it, then shows years, months and days plus total days, hours, minutes and the weekday of birth. The as-of date defaults to today in your browser’s local timezone.', 'For a 29 February birthday, the next-birthday count rolls to 1 March in non-leap years. The tool shows days until the next birthday only, not a months-and-days countdown. It does not account for the timezone of birth, so treat it as a calendar-date calculation.'] }
    ],
    relatedLinks: [{ label: 'Percentage calculator', path: '/tools/percentage-calculator' }, { label: 'Discount calculator', path: '/tools/discount-calculator' }, { label: 'Age calculator', path: '/tools/age-calculator' }, { label: 'Everyday utility tools', path: '/everyday-utility-tools' }]
  },
  {
    slug: 'how-bmi-is-calculated',
    title: 'How Is BMI Calculated?',
    description: 'Learn the BMI formula for metric and imperial units, what the adult categories mean and what BMI cannot tell you about health.',
    category: 'Productivity',
    readingTime: '3 min read',
    sections: [
      { heading: 'The BMI formula', paragraphs: ['Body Mass Index divides weight in kilograms by height in metres squared. For example, 70 kg at 1.75 m gives 70 ÷ 3.0625, or about 22.9. In imperial units the formula is weight in pounds divided by height in inches squared, multiplied by 703.', 'The BMI Calculator shows one decimal place and assigns an adult category. Below 18.5 is shown as underweight, 18.5 to 24.9 as normal, 25 to 29.9 as overweight and 30 or above as obese. These cut-offs are fixed in the tool for adults.'] },
      { heading: 'Use the right units', paragraphs: ['Choose Metric and enter kilograms and centimetres, or choose Imperial and enter pounds and total inches. The imperial mode has no separate feet and inches fields: convert 5 ft 9 in to 69 inches before typing it in.', 'The page shows only the BMI score and category. It does not provide a healthy-weight range, a chart or child and teen percentiles. The note under the result explains that BMI is a rough screening measure, not a diagnosis.'] },
      { heading: 'Treat BMI as one screening number', paragraphs: ['BMI does not measure body fat directly and does not distinguish muscle from fat. Athletes, pregnant people, older adults and people with some health conditions may get a number that does not reflect their health, so clinicians use other measurements as well.', 'The calculator is for general information, not medical advice. For anyone under 18, or for any concern about weight or health, speak to a qualified health professional who can use age- and sex-specific assessment.'] }
    ],
    relatedLinks: [{ label: 'BMI calculator', path: '/tools/bmi-calculator' }, { label: 'Percentage calculator', path: '/tools/percentage-calculator' }, { label: 'Everyday utility tools', path: '/everyday-utility-tools' }]
  },
  {
    slug: 'split-rotate-and-remove-pdf-pages',
    title: 'Split, Rotate and Remove PDF Pages',
    description: 'A safe workflow for extracting, splitting, rotating and deleting pages from a PDF using one-based ranges and checking the output before sharing.',
    category: 'PDF Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Write page ranges in one-based numbers', paragraphs: ['All four page tools use the document’s file page numbers, starting at 1. Enter single pages or inclusive ranges separated by commas, such as 1, 3, 5-8. A range includes both ends, so 5-8 selects pages 5, 6, 7 and 8.', 'The tools validate the whole selection before writing a new file. An out-of-range page, a reversed range or a duplicate page stops the operation with a message instead of silently skipping it. Printed page labels can differ from file page numbers when there is a cover or Roman-numbered front matter.'] },
      { heading: 'Choose the right page operation', paragraphs: ['PDF Page Extractor copies selected pages into one new PDF in ascending order. PDF Splitter does the same or, when “Separate PDF for each page” is selected, creates one PDF per selected page with its own download button.', 'PDF Page Rotator adds 90, 180 or 270 degrees clockwise to the selected pages without rasterising them. PDF Page Deleter removes the selected pages and requires at least one page to remain. None of these tools reorders pages or edits their contents.'] },
      { heading: 'Verify the output and protect private pages', paragraphs: ['Open the downloaded PDF and check the page count, order and orientation. Confirm that the pages you meant to keep are present and that nothing unintended was removed. Password-protected or damaged PDFs may fail to open; remove the protection in a proper PDF editor first.', 'Each operation writes a new file in your browser and leaves the source unchanged. Deleting pages from a copy does not erase them from the original, so store or dispose of the original with that in mind.'] }
    ],
    relatedLinks: [{ label: 'PDF page extractor', path: '/tools/pdf-page-extractor' }, { label: 'PDF splitter', path: '/tools/pdf-splitter' }, { label: 'PDF page rotator', path: '/tools/pdf-page-rotator' }, { label: 'PDF page deleter', path: '/tools/pdf-page-deleter' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'reduce-pdf-file-size',
    title: 'How to Reduce PDF File Size',
    description: 'Compare preserved-text and rasterized PDF compression, set a realistic target size and know when returning the original file is the right result.',
    category: 'PDF Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Start with preserved-text mode', paragraphs: ['With “Rasterize pages” off, PDF Compressor reloads the PDF and resaves it with object streams while keeping text, links and vector graphics intact. This safe mode only removes some structural overhead, so savings are often modest and sometimes zero.', 'Because the tool will not hand back a larger file, it compares the result with the original. If the resaved PDF is not smaller, it keeps your original and says so in the status line. That is a valid outcome, not an error.'] },
      { heading: 'Use rasterization for scanned or photo-heavy files', paragraphs: ['With “Rasterize pages” on, each page is rendered to an image and rebuilt as a PDF using several quality and resolution steps until the target size is met or the smallest attempt is found. This can shrink scans and photo PDFs much more than preserved-text mode.', 'Rasterized output has no selectable or searchable text, so do not use it for documents that need copy, search or accessibility. The mode is capped at 80 pages per file, and the lowest quality steps can look soft or blurry.'] },
      { heading: 'Check the size and readability before sharing', paragraphs: ['Read the status message: it reports the original and output sizes, whether the target was reached, and whether pages were rasterized. If the target was not reached, you still get the smallest result found, which may be enough for an upload limit.', 'Open the compressed PDF and inspect a few text-heavy and image-heavy pages. Compression does not remove passwords or fix a damaged file, and a scanned PDF still has no text layer without OCR. Keep the original until the copy is verified.'] }
    ],
    relatedLinks: [{ label: 'PDF compressor', path: '/tools/pdf-compressor' }, { label: 'PDF splitter', path: '/tools/pdf-splitter' }, { label: 'PDF tools', path: '/pdf-tools' }, { label: 'Image compressor', path: '/tools/image-compressor' }]
  },
  {
    slug: 'check-files-before-sharing',
    title: 'Check Files Before Sharing Them',
    description: 'Inspect a file’s size, reported type, checksums and header bytes before sending it, and understand what each local check can prove.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Read the metadata first', paragraphs: ['File Size Inspector shows the exact byte count, a readable size using 1024-based units, the browser-reported MIME type and the last-modified date. File Type Inspector shows similar metadata; it does not inspect magic bytes, so a renamed file or an empty MIME type can be misleading.', 'File Inspector goes further and shows a hex and ASCII dump of the first 4,096 bytes, 16 bytes per row and 16 rows per page. Use it to check a file signature alongside the reported type. All of these tools read the file on your device without uploading it.'] },
      { heading: 'Verify integrity with SHA-256', paragraphs: ['File Hash Checker computes SHA-256 and SHA-1 fingerprints for a selected file, while File Inspector computes SHA-256, SHA-384 and SHA-1. Compare the digest character by character with a checksum published by a source you trust; a checksum from the same download page does not independently prove authenticity.', 'SHA-1 is kept for legacy comparisons only. A matching hash means the bytes match the expected value, not that the file is safe or free of malware. Keep security software up to date and scan unknown files.'] },
      { heading: 'Before you share a file', paragraphs: ['Check the size against the email or upload limit, confirm the extension and reported type match what you expect, and record a checksum if the recipient needs to verify the transfer. Remove hidden personal data with the right editor when that matters.', 'Local processing means the file is not uploaded to NOVA, but the page still loads ordinary website assets and the file stays on any shared device you use. Check the content on screen before sending, and keep an untouched backup.'] }
    ],
    relatedLinks: [{ label: 'File size inspector', path: '/tools/file-size-checker' }, { label: 'File type inspector', path: '/tools/file-type-detector' }, { label: 'File hash checker', path: '/tools/file-hash-checker' }, { label: 'File inspector', path: '/tools/file-inspector' }, { label: 'File Studio', path: '/file-studio' }]
  },
  {
    slug: 'generate-uuids-and-timestamps',
    title: 'Generate UUIDs and Convert Unix Timestamps',
    description: 'Use random UUID v4 identifiers and convert Unix timestamps in seconds or milliseconds without confusing local time, UTC and identifier safety.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Know what a UUID v4 gives you', paragraphs: ['UUID Generator calls crypto.randomUUID() in your browser and returns canonical lowercase, hyphenated UUID v4 values in the 8-4-4-4-12 pattern. You can ask for 1 to 50 per batch; a new batch replaces the old output, and there are no uppercase, no-hyphen or file-export options.', 'A UUID is a random identifier, not a secret. Do not use one as an authentication token, password reset code or access key. Copy the values you need before regenerating the batch.'] },
      { heading: 'Convert timestamps in both directions', paragraphs: ['Timestamp Converter accepts a whole number and shows Unix seconds, milliseconds, UTC, local time, ISO 8601 and a relative label. Values with an absolute value of 1e12 or more are treated as milliseconds, so a 13-digit millisecond value is read correctly and a 10-digit value is read as seconds.', 'For the reverse direction, pick a local date and time and the tool shows epoch seconds and milliseconds. The picker uses your browser’s local timezone, while the result cards include UTC so you can compare. Current Epoch Time fills a fresh value; there is no live ticking clock or pause control.'] },
      { heading: 'Avoid common time and identifier mistakes', paragraphs: ['Store timestamps with their unit recorded, or standardise on seconds or milliseconds across a project. A value in the wrong unit can land decades or millennia away, and a free-form date string is not valid input in the timestamp box.', 'When reading an exp or iat claim from a JWT, use the JWT Decoder to inspect it, but remember that the decoder does not verify the signature. Treat decoded claims as unverified until your server checks the token.'] }
    ],
    relatedLinks: [{ label: 'UUID generator', path: '/tools/uuid-generator' }, { label: 'Timestamp converter', path: '/tools/timestamp-converter' }, { label: 'JWT decoder', path: '/tools/jwt-decoder' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'write-meta-tags-and-robots-txt',
    title: 'Write Meta Tags and robots.txt',
    description: 'Generate basic title, description and social meta tags, write a clear robots.txt and understand what these tags and crawl rules cannot do.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Write a title and description for people first', paragraphs: ['Give each page a clear, specific title and a description that says what the page offers. The Meta Tag Generator shows counters and warns above 60 title characters and 160 description characters, but length is only a guide: search engines may rewrite or shorten snippets.', 'Avoid repeating the same title and description across pages and do not stuff keywords. Values are HTML-escaped in the output so quotes do not break the tags.'] },
      { heading: 'Know what the meta generator includes', paragraphs: ['The output contains a title element, a meta title, a meta description, Open Graph tags for type, URL, title, description and image, and Twitter Card tags using summary_large_image. You can copy the whole block and paste it into your page head.', 'Despite the field label, the Canonical URL value only fills og:url and twitter:url. No link rel canonical tag is generated. The tool also does not create JSON-LD, robots directives, favicons or a live search and social preview; validate URLs and add those tags separately.'] },
      { heading: 'Use robots.txt as a crawl hint', paragraphs: ['Robots.txt Generator builds one User-agent group with one Disallow line per path and an optional Sitemap URL. Paths are normalised to start with a slash. If the Disallow list is empty, it emits a bare “Disallow:” line, which allows crawling rather than blocking everything.', 'The generator has no Allow rules, multiple user-agent groups or crawl-delay directive; edit the copied file by hand if you need them. Robots.txt is not access control and is not a noindex directive. Use a noindex tag or response header to keep a page out of search results, and never rely on robots.txt to hide private data.'] }
    ],
    relatedLinks: [{ label: 'Meta tag generator', path: '/tools/meta-tag-generator' }, { label: 'robots.txt generator', path: '/tools/robots-txt-generator' }, { label: 'HTTP header analyzer', path: '/tools/http-header-analyzer' }, { label: 'Web and network tools', path: '/web-network-tools' }]
  },
  {
    slug: 'use-study-tools-for-grades-and-revision',
    title: 'Use Study Tools for Grades and Revision',
    description: 'Plan revision with focus tools, estimate a credit-weighted CGPA and use the scientific calculator and periodic table for quick study checks.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Plan the study session before you start', paragraphs: ['Write down a small number of specific tasks and work through them one at a time. A focus timer such as the Pomodoro timer can structure short work blocks, and a checklist keeps the next step visible without a long plan.', 'Alternate subjects and include short breaks rather than studying one topic for hours. The guide on planning a balanced study session covers a simple weekly rhythm that fits alongside these tools.'] },
      { heading: 'Estimate your CGPA carefully', paragraphs: ['CGPA Calculator uses a 0–10 grade-point scale and weights each course by its credits. Multiply each grade point by its credits, add the results and divide by the total credits. The course rows live in page memory only, so copy the result before reloading.', 'It does not convert 4.0-scale or letter grades and does not apply your institution’s rules for retakes, dropped courses, honours weights or rounding. Use it to explore how a grade changes your average, then check the official transcript or your student handbook.'] },
      { heading: 'Use calculators and references as quick checks', paragraphs: ['The Scientific Calculator handles powers, roots, logarithms, trigonometry, factorials and constants, with DEG or RAD selection and a short history of the latest 12 entries. It uses floating-point arithmetic, so small rounding differences from a textbook answer are normal, and history is lost on reload.', 'The Periodic Table lists 118 elements with search by name, symbol or atomic number, category filters and a detail card for mass, electron configuration, group and period, phase, electronegativity and discovery year. Treat the values as general reference data and use the data sheet your course specifies for precise calculations.'] }
    ],
    relatedLinks: [{ label: 'CGPA calculator', path: '/tools/cgpa-calculator' }, { label: 'Scientific calculator', path: '/tools/scientific-calculator' }, { label: 'Periodic table', path: '/tools/periodic-table' }, { label: 'Study session guide', path: '/guides/plan-a-balanced-study-session' }, { label: 'Student tools', path: '/student-tools' }]
  },
  {
    slug: 'edit-markdown-and-check-readability',
    title: 'Edit Markdown and Check Readability',
    description: 'Use a lightweight Markdown preview for simple notes and check readability with Flesch Reading Ease before sharing a draft.',
    category: 'Text Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Write simple Markdown the editor understands', paragraphs: ['The Markdown Editor handles a small, common subset of Markdown: #, ## and ### headings, > blockquotes, **bold**, *italic*, inline code with backticks, unordered list items starting with “- ” and paragraphs separated by blank lines. The top heading renders as a large second-level heading in the preview.', 'Tables, images, links, fenced code blocks, numbered lists and nested lists are not parsed and stay as plain text. The bold, italic, blockquote and code buttons append a short sample snippet to the end of the document rather than wrapping the selected text.'] },
      { heading: 'Preview, sanitise and copy the HTML', paragraphs: ['The preview updates as you type and is sanitised with DOMPurify before display. Copy HTML copies the rendered markup of the preview, not your Markdown source, so keep the source separately if you need to edit again.', 'The editor does not save your document: reloading or closing the page loses it. Copy the Markdown or the HTML before leaving, and use a full Markdown editor if you need tables, links, images or saved files.'] },
      { heading: 'Check readability before publishing', paragraphs: ['Readability Checker calculates Flesch Reading Ease from word count, sentence count and estimated syllables, then shows a rough US grade band. Its syllable estimate is based on vowel groups, not a dictionary, so individual scores can be a few points off.', 'The formula is designed for English prose. Scores for code, lists, tables or other languages are not meaningful, and a high score does not prove the content is accurate or well organised. Use it to compare a draft with a revision and to spot long sentences worth shortening.'] }
    ],
    relatedLinks: [{ label: 'Markdown editor', path: '/tools/markdown-editor' }, { label: 'Readability checker', path: '/tools/readability-checker' }, { label: 'Word counter', path: '/tools/word-counter' }, { label: 'Writing tools', path: '/writing-markdown-tools' }]
  },
  {
    slug: 'turn-csv-data-into-a-chart',
    title: 'Turn CSV Data into a Chart',
    description: 'Shape a two-column CSV file, pick a sensible chart type and export a clean SVG or PNG without uploading your data.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Prepare two columns: label and value', paragraphs: ['Chart Generator reads CSV with a header row and uses the first column for labels and the second for numeric values. Extra columns are ignored and rows with an empty label are skipped. Wrap labels that contain commas or quotes in double quotes so the CSV parser keeps them in one cell.', 'Values are parsed with parseFloat and clamped at 0, so negative numbers and non-numeric cells are shown as zero. Donut charts drop zero-value slices. Clean the data before charting if those values matter, and use CSV Viewer to spot malformed rows.'] },
      { heading: 'Choose the chart type that fits the question', paragraphs: ['Use a bar chart to compare categories, a line or area chart for values in a clear sequence such as months, and a donut chart for parts of a whole. The tool plots a single series, so it cannot show two lines or grouped bars side by side.', 'You can set the title and pick from five preset colours for bar, line and area charts. Donut slices use generated colours and ignore the palette. There are no axis labels or legends beyond the donut chips, so keep labels short and put units in the title or surrounding text.'] },
      { heading: 'Export and check the figure', paragraphs: ['SVG export is vector markup that stays sharp when scaled. PNG export is a 920 × 520 image with a white background, which is convenient for slides and documents that do not accept SVG. Neither export includes your CSV data beyond the labels and values drawn on the chart.', 'Open the downloaded file and check that labels do not overlap, the title is accurate and the scale tells the right story. The chart title and colour are not saved, so set them again if you reload the page.'] }
    ],
    relatedLinks: [{ label: 'Chart generator', path: '/tools/chart-generator' }, { label: 'CSV viewer', path: '/tools/csv-viewer' }, { label: 'CSV to JSON', path: '/tools/csv-to-json' }, { label: 'Data table tools', path: '/data-table-tools' }]
  },
  {
    slug: 'use-finance-calculators-for-pricing-and-loans',
    title: 'Use Finance Calculators for Pricing, Tax and Loans',
    description: 'A practical map of the NOVA TOOLS finance calculators: how price, margin, markup, tax, invoices, loans, depreciation and business metrics fit together.',
    category: 'Productivity',
    readingTime: '5 min read',
    sections: [
      { heading: 'Start with price, cost and margin', paragraphs: ['Profit margin divides profit by the selling price, while markup divides profit by the cost. A 20 percent margin is not the same as a 20 percent markup, so decide which figure your business or assignment uses before you enter numbers. The [Profit Margin Calculator](/tools/profit-margin-calculator) and [Markup Calculator](/tools/markup-calculator) show both values for one sale.', 'When you know the cost and need a target price, the [Target Selling Price tool](/tools/target-selling-price) works backwards from a margin. The [Discount Stack Calculator](/tools/discount-stack-calculator) shows why two percentage discounts do not simply add up, and the [Price Per Unit Comparator](/tools/price-per-unit-comparator) checks whether a larger pack is really cheaper.'] },
      { heading: 'Add tax, invoices and payment terms', paragraphs: ['For a tax-inclusive receipt, use the [Reverse Tax Calculator](/tools/reverse-tax-calculator) to split the net amount from the tax. Add tax to a net price with the [Sales Tax Calculator](/tools/sales-tax-calculator) or the [GST Calculator](/tools/gst-calculator). The [Invoice Total Calculator](/tools/invoice-total-calculator) applies a discount, then tax, then shipping in that fixed order.', 'The [Invoice Due Date Calculator](/tools/invoice-due-date-calculator) counts calendar days from the invoice date, and the [Late Fee Calculator](/tools/late-fee-calculator) estimates a simple monthly charge. Both tools follow the figures you enter and are planning aids, not legal or accounting advice.'] },
      { heading: 'Plan loans, assets and business metrics', paragraphs: ['Use the [EMI Calculator](/tools/emi-calculator) or [Loan Payment Summary](/tools/loan-payment-summary) to compare monthly payments and total interest on a fixed-rate loan. For savings and projects, the [Future Value Calculator](/tools/future-value-calculator), [Present Value Calculator](/tools/present-value-calculator) and [NPV Calculator](/tools/npv-calculator) help compare a lump sum or a yearly cash flow list against a discount rate. Asset costs can be spread with the [Straight Line Depreciation](/tools/straight-line-depreciation) and [Declining Balance Depreciation](/tools/declining-balance-depreciation) tools.', 'Business metrics have their own calculators: [Customer Acquisition Cost](/tools/cac-calculator), [Customer Lifetime Value](/tools/ltv-calculator), [Churn Rate](/tools/churn-rate-calculator), [Conversion Rate](/tools/conversion-rate-calculator) and [ROAS](/tools/roas-calculator). Stock planning uses the [EOQ Calculator](/tools/eoq-calculator), [Reorder Point Calculator](/tools/reorder-point-calculator) and [Inventory Turnover Calculator](/tools/inventory-turnover-calculator). Read each result as a simple model from the inputs you supply, and keep one period and currency consistent across a comparison.'] }
    ],
    relatedLinks: [{ label: 'Profit Margin Calculator', path: '/tools/profit-margin-calculator' }, { label: 'Invoice Total Calculator', path: '/tools/invoice-total-calculator' }, { label: 'EMI Calculator', path: '/tools/emi-calculator' }, { label: 'Calculators', path: '/calculators' }]
  },
  {
    slug: 'plan-study-time-and-track-grades',
    title: 'Plan Study Time and Track Grades and Attendance',
    description: 'How to use the study planners, grade converters and attendance tools together to plan revision, check targets and stay within attendance rules.',
    category: 'Productivity',
    readingTime: '5 min read',
    sections: [
      { heading: 'Plan the time before the exam', paragraphs: ['Start with the [Exam Countdown](/tools/exam-countdown-days) to turn an exam date into days and study hours. The [Study Hours Planner](/tools/study-hours-planner) shares those hours between subjects in proportion to the weights you give each one. Rounding lands on half hours, so check the shares add up to the time you really have.', 'During a paper, the [Time Per Question Planner](/tools/time-per-question-planner) reserves reading time and divides the rest by the question count. The [Reading Time Calculator](/tools/reading-time-calculator) estimates how long a text takes at your reading speed. For focus blocks, use the [Pomodoro Timer](/tools/pomodoro-timer) and the [Stopwatch](/tools/stopwatch); both live in the open tab, so refreshing the page resets them.'] },
      { heading: 'Turn marks into grades and targets', paragraphs: ['The [Exam Percentage](/tools/exam-percentage) and [Test Score Calculator](/tools/test-score-calculator) turn marks into a percentage, and the score calculator subtracts a penalty for wrong answers. [Marks Needed to Pass](/tools/marks-needed-to-pass) and [Final Score Needed](/tools/final-score-needed) show whether a target is still reachable, while [Marks Improvement Needed](/tools/marks-improvement-needed) rounds up to the next whole mark.', 'For a course average, the [Weighted Average Marks](/tools/weighted-average-marks) tool warns when assessment weights do not add to 100. The [GPA Calculator](/tools/gpa-calculator) and [GPA from Credits](/tools/gpa-from-credits) weight grade points by credits. The [Grade Scale Converter](/tools/grade-scale-converter) maps a percentage to a letter and a 4.0 point using a standard US scale, and your school may use different cut-offs.'] },
      { heading: 'Check attendance and CGPA rules', paragraphs: ['The [Attendance Percentage](/tools/attendance-percentage) tool shows your current rate and gap, and [Classes to Reach Attendance](/tools/classes-to-reach-attendance) finds how many classes in a row reach a target. The [Attendance Bunk Budget](/tools/attendance-bunk-budget) returns the largest number of future misses that still passes your rule.', 'For CGPA, the [CGPA to Percentage](/tools/cgpa-to-percentage) and [Percentage to CGPA](/tools/percentage-to-cgpa) tools use the multiplier you enter because universities differ. The [Semester GPA Projection](/tools/semester-gpa-projection) finds the GPA needed next term for a target CGPA and reports when the target is out of reach. Always confirm the final figures with your school rule book.'] }
    ],
    relatedLinks: [{ label: 'Study Hours Planner', path: '/tools/study-hours-planner' }, { label: 'GPA Calculator', path: '/tools/gpa-calculator' }, { label: 'Attendance Percentage', path: '/tools/attendance-percentage' }, { label: 'Student tools', path: '/student-tools' }]
  },
  {
    slug: 'convert-between-data-formats',
    title: 'Convert Between JSON, YAML, CSV and Config',
    description: 'Choose the right data format converter, understand what each tool keeps and drops, and check the result before importing it into another system.',
    category: 'Developer Tools',
    readingTime: '5 min read',
    sections: [
      { heading: 'Choose the source and target format', paragraphs: ['JSON and YAML suit nested settings, CSV and TSV suit rows in a table, and INI, properties and TOML suit simple key and value configuration. Pick the converter that matches both ends of the move. The [YAML to JSON](/tools/yaml-to-json) and [JSON to YAML](/tools/json-to-yaml) tools read and write nested data, while [CSV to XML](/tools/csv-to-xml) and [XML to CSV](/tools/xml-to-csv) work with flat records.', 'For tabular data, the [TSV to JSON](/tools/tsv-to-json), [JSON to TSV](/tools/json-to-tsv), [CSV to Fixed Width](/tools/csv-to-fixed-width) and [Fixed Width to CSV](/tools/fixed-width-to-csv) tools cover common export shapes. The [CSV Column Picker](/tools/csv-column-picker) trims unneeded columns first, which makes the later conversion easier to read.'] },
      { heading: 'Know the limits of each converter', paragraphs: ['Each tool handles a clear subset. YAML input uses two-space indentation and rejects tabs and anchors. XML to CSV needs the record element name, and the header comes from the first record. TSV values stay as text so leading zeros are kept. JSON Lines tools expect one complete value per line or a JSON array at the top level.', 'Configuration converters follow one level or dotted keys. INI values stay strings, properties tools keep dotted keys flat, and JSON to properties flattens nested objects with dots. If a tool reports a line error or an unknown name, fix the source rather than editing the output by hand.'] },
      { heading: 'Validate the result', paragraphs: ['Paste the converted output into a formatter or validator before importing it. The [JSON Formatter](/tools/json-formatter) checks syntax and indentation, and the [XML to JSON](/tools/xml-to-json) and [JSON to XML](/tools/json-to-xml) tools help with smaller payloads. Keep the original file until the new one opens correctly in its destination system.', 'Conversions happen in the browser, and no file is sent to a server. For sensitive exports, still close the tab after copying the result so the data does not stay in a shared browser session.'] }
    ],
    relatedLinks: [{ label: 'JSON to YAML', path: '/tools/json-to-yaml' }, { label: 'YAML to JSON', path: '/tools/yaml-to-json' }, { label: 'CSV to XML', path: '/tools/csv-to-xml' }, { label: 'Data tools', path: '/data-table-tools' }]
  },
  {
    slug: 'build-accessible-colour-palettes',
    title: 'Build Accessible Colour Palettes from Images',
    description: 'Extract colours from an image, convert between HEX, RGB and HSL, generate shades and check contrast so your palette stays readable.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Pick a starting colour', paragraphs: ['The [Image Color Eyedropper](/tools/color-picker-image) samples one pixel from an uploaded image and reports HEX, RGB and HSL values. The [Image Color Palette Extractor](/tools/color-palette-generator) samples clusters across the image and returns six dominant colours. Use the palette as a starting point, because it reports dominant buckets rather than exact coverage.', 'Convert a single colour with the [RGB to HEX](/tools/rgb-to-hex) and [HEX to HSL](/tools/hex-to-hsl) tools. HSL is useful when you want to keep hue steady and adjust lightness, while HEX is the usual form for CSS and design tokens. Remember that the eyedropper reads the image on the canvas, so an embedded colour profile may not be applied.'] },
      { heading: 'Build a scale and check contrast', paragraphs: ['The [Colour Shades Generator](/tools/color-shades-generator) mixes one base colour with white and black at fixed ratios to make ten shades. That is enough for hover states and borders, though hand tuning may give a softer result. The [WCAG Contrast Checker](/tools/wcag-contrast-checker) and [Hex Color Tools](/tools/hex-color-tools) report the contrast ratio for a text and background pair, with WCAG AA and AAA thresholds.', 'Check the pairs you will actually ship: body text on its page background, button labels, and links on cards. A ratio pass covers colour contrast only, not font size, spacing or the rest of an accessibility review. For moving colours between formats in a stylesheet, the [HEX to HSL](/tools/hex-to-hsl) output gives clean values to paste.'] }
    ],
    relatedLinks: [{ label: 'WCAG Contrast Checker', path: '/tools/wcag-contrast-checker' }, { label: 'Colour Shades Generator', path: '/tools/color-shades-generator' }, { label: 'Colour contrast guide', path: '/guides/check-colour-contrast' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'work-with-dates-times-and-time-zones',
    title: 'Work with Dates, Durations and Time Zones',
    description: 'Find the right date or time tool for counting days, adding durations, checking week numbers, converting time zones and scheduling recurring runs.',
    category: 'Productivity',
    readingTime: '4 min read',
    sections: [
      { heading: 'Count and shift calendar dates', paragraphs: ['The [Date Difference Calculator](/tools/date-difference-calculator) counts the gap between two dates and the weekdays in between, using plain calendar dates with no time zone handling. For a deadline, the [Date Add or Subtract Days](/tools/date-add-days) tool returns the new ISO date and weekday after a positive or negative day count.', 'The [Week Number Calculator](/tools/week-number-calculator) uses the ISO-8601 Thursday rule, so the week year can differ from the calendar year near January and December. The [Leap Year Checker](/tools/leap-year-checker), [Day of Week Finder](/tools/day-of-week-finder) and [Exam Countdown](/tools/exam-countdown-days) cover quick calendar questions without a spreadsheet.'] },
      { heading: 'Convert durations and time zones', paragraphs: ['For durations, the [Time Converter](/tools/time-converter) changes milliseconds, seconds, minutes, hours, days, weeks, months and years using an average month and a 365-day year. The [Timestamp Converter](/tools/timestamp-converter) switches between Unix epoch seconds or milliseconds and readable dates, including UTC and local time.', 'The [Time Zone Converter](/tools/timezone-converter) takes a wall-clock date and time and applies the source and target zone rules, including daylight saving. It uses the browser time zone data, so update the browser if a region changed its rules recently. When a job runs on a schedule, the [Cron Expression Helper](/tools/cron-expression-helper) previews the next five runs in your local zone; compare that with the server zone before deploying.'] }
    ],
    relatedLinks: [{ label: 'Date Difference Calculator', path: '/tools/date-difference-calculator' }, { label: 'Time Zone Converter', path: '/tools/timezone-converter' }, { label: 'Time Converter', path: '/tools/time-converter' }, { label: 'Converters', path: '/converters' }]
  },
  {
    slug: 'convert-and-edit-images-in-the-browser',
    title: 'Convert, Resize and Edit Images in Your Browser',
    description: 'Pick the right image tool for format conversion, resizing, cropping, print sizing, responsive copies and simple filters without uploading files.',
    category: 'Image Tools',
    readingTime: '5 min read',
    sections: [
      { heading: 'Convert and resize for the web', paragraphs: ['Use the [Image Format Converter](/tools/image-format-converter) to re-encode a picture, or the [WebP to PNG](/tools/webp-to-png) and [WebP to JPG](/tools/webp-to-jpg) tools for the common WebP cases. JPEG uses the quality slider and flattens transparency; PNG ignores quality and saves lossless files that are usually larger. The [Responsive Image Generator](/tools/responsive-image-generator) creates several widths and a srcset string without upscaling above the source width.', 'For layout work, the [Image Cropper](/tools/image-crop-tool) cuts an exact pixel rectangle as PNG, and the [Crop Ratio Calculator](/tools/image-crop-ratio-calculator) returns the largest centred box for a target ratio. The [Image Fit Calculator](/tools/image-fit-calculator) checks contain and cover behaviour before you pick a size.'] },
      { heading: 'Prepare for print and simple edits', paragraphs: ['The [Image DPI Calculator](/tools/image-dpi-calculator) and [Image Print Size Calculator](/tools/image-print-size-calculator) divide pixels by printed inches or DPI. When you need new pixel dimensions, the [Image DPI Resizer](/tools/image-dpi-resizer) resamples to a target width in inches at a chosen DPI while keeping the aspect ratio. The [Megapixel Calculator](/tools/image-megapixel-calculator) and [Screen Pixel Density Calculator](/tools/image-pixel-density-calculator) cover pixel count and screen PPI questions.', 'Simple edits stay local: the [Grayscale Filter](/tools/image-grayscale), [Image Blur](/tools/image-blur), [Image Rotator](/tools/image-rotate) and [Image Flipper](/tools/image-flip) redraw the picture on a canvas and save a new file. Redrawing can drop metadata such as EXIF, and blur is not secure redaction. For icons, the [SVG Optimizer](/tools/svg-optimizer), [SVG Viewer](/tools/svg-previewer), [SVG to Data URI](/tools/svg-to-data-uri) and [Sprite Sheet Generator](/tools/image-sprite-sheet-generator) cover cleanup, preview, embedding and packing.'] }
    ],
    relatedLinks: [{ label: 'Image Format Converter', path: '/tools/image-format-converter' }, { label: 'Responsive Image Generator', path: '/tools/responsive-image-generator' }, { label: 'Image Cropper', path: '/tools/image-crop-tool' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'plan-pdf-printing-and-numbering',
    title: 'Plan PDF Printing, Numbering and Booklets',
    description: 'Use the PDF planning and document tools to number pages, choose Bates labels, plan booklets and n-up printing, add bleed and check page sizes before printing.',
    category: 'PDF Tools',
    readingTime: '5 min read',
    sections: [
      { heading: 'Number pages and label bundles', paragraphs: ['The [PDF Page Numberer](/tools/pdf-page-numberer) stamps Helvetica text on every page in sequence, with a chosen position, start number and label style. Test the pattern first with the [PDF Page Number Preview](/tools/pdf-page-number-preview), which replaces {n} and {total} and shows the full label list without needing a file.', 'For legal or filing bundles, the [PDF Bates Numberer](/tools/pdf-bates-numberer) adds a prefix, suffix and zero-padded counter such as CASE-000001 to each page. Check the prefix and suffix before stamping a large file, because they are kept exactly as typed. Both tools write a new PDF and leave your original file unchanged.'] },
      { heading: 'Plan the printed sheet', paragraphs: ['The [PDF Page Size Report](/tools/pdf-page-size-report) lists each page box in millimetres and points and names the closest standard paper size, which helps catch mixed A4 and Letter files. The [PDF Print Margin Calculator](/tools/pdf-print-margin-calculator) subtracts four margins from a sheet and reports the printable area. For different paper, the [PDF Page Scale Calculator](/tools/pdf-page-scale-calculator) gives the shrink or grow percentage for fit inside or fill.', 'The [Pages Per Sheet Calculator](/tools/pdf-pages-per-sheet-calculator) finds an n-up grid that fits without cutting a page. The [PDF Booklet Page Order](/tools/pdf-booklet-page-order) lists the page pairs for a folded booklet and pads the count to a multiple of four. The [PDF Bleed Size Calculator](/tools/pdf-print-bleed-calculator) adds equal bleed on all sides and reports the document size and safe area. These tools calculate a plan; they do not change the PDF print settings for you.'] },
      { heading: 'Check the file before and after', paragraphs: ['The [PDF Metadata Editor](/tools/pdf-metadata-editor) writes title, author, subject, keywords, creator and producer fields into a new copy, without touching XMP streams or bookmarks. The [PDF Page Comparison](/tools/pdf-page-comparison) compares page count, dimensions, rotation and information fields between two files, not page text or pixels. The [PDF Blank Page Detector](/tools/pdf-blank-page-detector) uses pdf.js to mark pages with no text and no image operation as likely blank, and reports image-only pages separately.'] }
    ],
    relatedLinks: [{ label: 'PDF Page Numberer', path: '/tools/pdf-page-numberer' }, { label: 'PDF Booklet Page Order', path: '/tools/pdf-booklet-page-order' }, { label: 'PDF Metadata Editor', path: '/tools/pdf-metadata-editor' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'convert-markdown-html-and-tables',
    title: 'Convert Markdown, HTML, CSV and Tables Safely',
    description: 'Move content between Markdown, HTML, plain text and tables with formatters and converters, and know what each one keeps or escapes.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Format markup before converting', paragraphs: ['Start by making the source readable. The [HTML Formatter](/tools/html-formatter) indents tags with two spaces and handles void elements such as br and img without adding closing tags. The [CSS Formatter](/tools/css-formatter) normalises spacing in a stylesheet, and the [HTML Minifier](/tools/html-minifier) goes the other way for a small static page while protecting pre, textarea, script and style blocks.', 'When a snippet looks right, convert it. [Markdown to HTML](/tools/markdown-to-html) supports headings, bold, italic, inline and fenced code, links, lists and paragraphs, and escapes raw HTML. [HTML to Markdown](/tools/html-to-markdown) handles the common tags and keeps the text of unknown ones. Use [HTML to Plain Text](/tools/html-to-plain-text) when you only need words and line breaks.'] },
      { heading: 'Turn tables between CSV, HTML and Markdown', paragraphs: ['The [CSV to HTML Table](/tools/csv-to-html-table) tool writes a plain table with a header and HTML-escaped cells. [HTML Table to CSV](/tools/html-table-to-csv) extracts rows from pasted table markup through the browser parser. For documentation, [CSV to Markdown Table](/tools/csv-to-markdown-table) and [JSON to Markdown Table](/tools/json-to-markdown-table) escape pipes and pad short rows.', 'None of these converters fetch a URL or open a file; they work on the text you paste. Merged cells, scripts and inline styles are not carried across, so check the result in its destination. Raw HTML in Markdown is escaped, which is safer for untrusted content but means embedded tags appear as text.'] }
    ],
    relatedLinks: [{ label: 'Markdown to HTML', path: '/tools/markdown-to-html' }, { label: 'CSV to HTML Table', path: '/tools/csv-to-html-table' }, { label: 'HTML Formatter', path: '/tools/html-formatter' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'clean-and-transform-text-without-code',
    title: 'Clean and Transform Text Without Writing Code',
    description: 'Tidy lists, join or reverse lines, remove duplicates, rewrite letter case and strip unwanted characters with the browser text tools.',
    category: 'Text Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Clean a list before using it', paragraphs: ['Paste one item per line and pick the tool that matches the job. [Remove Line Breaks](/tools/remove-line-breaks) joins lines with a space or custom separator and drops empty lines. [Reverse Lines](/tools/reverse-lines) flips the order without editing each line, and [Sort Lines by Length](/tools/sort-lines-by-length) orders items by character count and can remove duplicates.', 'For larger lists, the [Text Sorter](/tools/text-sorter) handles alphabetical, natural and length sorting plus deduplication. The [Duplicate Word Remover](/tools/duplicate-word-remover) collapses words that repeat directly after each other, such as "is is", while leaving repeated words with other text between them alone.'] },
      { heading: 'Change case and strip characters', paragraphs: ['Code-friendly case formats have their own converters: [camelCase](/tools/camel-case-converter), [snake_case](/tools/snake-case-converter), [kebab-case](/tools/kebab-case-converter), [PascalCase](/tools/pascal-case-converter) and [CONSTANT_CASE](/tools/constant-case-converter). Each splits words on spaces, punctuation and case changes, so review names with acronyms after conversion. The [Tabs to Spaces](/tools/tabs-to-spaces) tool replaces each tab with a fixed run of spaces.', 'The [Emoji Remover](/tools/emoji-remover) strips pictographic characters and can tidy leftover spacing. [Extract Numbers](/tools/extract-numbers) pulls decimal and negative values and can total them, while [Extract Hashtags](/tools/extract-hashtags) lists unique tags in lowercase. For small text jobs, [Palindrome Checker](/tools/palindrome-checker), [Leetspeak Converter](/tools/leetspeak-converter), [NATO Alphabet Converter](/tools/nato-alphabet-converter) and [Vowel and Consonant Counter](/tools/vowel-consonant-counter) cover checks and transforms.'] }
    ],
    relatedLinks: [{ label: 'Text Sorter', path: '/tools/text-sorter' }, { label: 'Remove Line Breaks', path: '/tools/remove-line-breaks' }, { label: 'Text tools', path: '/text-tools' }, { label: 'Clean and sort text lines', path: '/guides/clean-and-sort-text-lines' }]
  },
  {
    slug: 'style-css-components-with-generators',
    title: 'Style CSS Components with Visual Generators',
    description: 'Create shadows, rounded corners, glass effects and button styles visually, then copy clean CSS and check spacing with helper converters.',
    category: 'Developer Tools',
    readingTime: '4 min read',
    sections: [
      { heading: 'Design one component at a time', paragraphs: ['The [CSS Box Shadow Generator](/tools/box-shadow-generator) turns offset, blur, spread and inset controls into a standard box-shadow declaration on a live card. The [CSS Border Radius Generator](/tools/border-radius-generator) sets one corner curvature and outputs a border-radius rule, not separate values for each corner. Use the preview to judge the effect, then check it on your own element size and background.', 'For a frosted panel, the [Glassmorphism Generator](/tools/glassmorphism-generator) combines backdrop-filter blur with a semi-transparent background and border. Browsers without backdrop-filter support show the plain transparent background, so make sure text stays readable without the blur. The [CSS Button Generator](/tools/css-button-generator) covers background, text colour, label, padding and radius; add hover and focus states in your stylesheet.'] },
      { heading: 'Keep spacing and colour consistent', paragraphs: ['Generators output one declaration per idea. Copy the values into design tokens if your project uses them, and rename the generated selector to match your markup. Pair the CSS tools with [PX to REM Converter](/tools/px-to-rem-converter) for root-relative sizing and [Aspect Ratio Calculator](/tools/aspect-ratio-calculator) for media boxes.', 'For colour, the [Colour Shades Generator](/tools/color-shades-generator) makes light and dark steps from a base colour and the [WCAG Contrast Checker](/tools/wcag-contrast-checker) confirms text remains readable on the result. When two selectors conflict, the [CSS Specificity Calculator](/tools/css-specificity-calculator) scores each one so you can see which rule wins before adding !important.'] }
    ],
    relatedLinks: [{ label: 'Box Shadow Generator', path: '/tools/box-shadow-generator' }, { label: 'Glassmorphism Generator', path: '/tools/glassmorphism-generator' }, { label: 'CSS Button Generator', path: '/tools/css-button-generator' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
];

export const GUIDE_PATHS = GUIDES.map((guide) => '/guides/' + guide.slug);
