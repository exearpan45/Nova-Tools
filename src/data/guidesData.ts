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
      { heading: 'Choose page order and layout', paragraphs: ['Open the Image to PDF tool, select the images and review the preview or file list. Move any page that is out of order before converting. Choose the available page sizing and orientation options to suit the document rather than stretching an image to fill the page.', 'If the source images have different proportions, a fit or contain layout usually preserves the full image. A fill or crop layout may remove parts near the edges, so inspect the preview before exporting.'] },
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
    relatedLinks: [{ label: 'PDF merger', path: '/tools/pdf-splitter' }, { label: 'PDF page extractor', path: '/tools/pdf-page-extractor' }, { label: 'PDF tools', path: '/pdf-tools' }]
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
    relatedLinks: [{ label: 'Password generator', path: '/tools/password-generator' }, { label: 'Password strength checker', path: '/tools/password-generator' }, { label: 'Security tools', path: '/security-crypto-tools' }]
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

];

export const GUIDE_PATHS = GUIDES.map((guide) => '/guides/' + guide.slug);
