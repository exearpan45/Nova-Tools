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

export const GUIDES: Guide[] = [
  {
    slug: 'convert-images-to-pdf',
    title: 'How to Convert Images to PDF in Your Browser',
    description: 'A practical workflow for combining JPG, PNG and other supported images into one PDF while checking page order, orientation and output quality.',
    category: 'PDF & Images',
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
    category: 'PDF & Files',
    readingTime: '4 min read',
    sections: [
      { heading: 'Plan the document sequence', paragraphs: ['Decide which document should appear first and which should appear last. A simple filename prefix such as 01, 02 and 03 can make the intended order easier to see when you select multiple files.', 'Open each source PDF once to confirm that it is the right document and that its pages are readable. If you need only a few pages from a large file, extract those pages before merging.'] },
      { heading: 'Add and arrange the PDFs', paragraphs: ['Open the PDF merger, add the source files and inspect the displayed order. Use the move controls to arrange the list before starting the merge. Do not assume that a file picker always preserves the order in which files were clicked.', 'If the PDFs use different page sizes or orientations, the merged document may contain a mixture. That is usually acceptable, but check the result if the document will be printed or submitted.'] },
      { heading: 'Check the merged document', paragraphs: ['Download the merged PDF and verify the page count, first page, last page and a few pages from the middle. Confirm that bookmarks, form fields or other special PDF features still behave as expected in your reader.', 'Keep the original documents until the merged copy has been checked. Browser-based processing avoids a separate file-upload step for supported operations, but it does not replace a backup.'] }
    ],
    relatedLinks: [{ label: 'PDF merger', path: '/tools/pdf-merger' }, { label: 'PDF page extractor', path: '/tools/pdf-page-extractor' }, { label: 'PDF tools', path: '/pdf-tools' }]
  },
  {
    slug: 'extract-pages-from-pdf',
    title: 'How to Extract Specific Pages from a PDF',
    description: 'Understand page ranges, single-page selections and the checks to make before sharing an extracted PDF.',
    category: 'PDF & Files',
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
    category: 'Image Processing',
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
    title: 'JPEG vs PNG vs WebP vs AVIF: Which Image Format Should You Choose?',
    description: 'Compare common image formats by transparency, photographic detail, file size and browser or platform compatibility.',
    category: 'Image Processing',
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
    title: 'How to Resize an Image Without Stretching or Distorting It',
    description: 'Use aspect ratios, proportional dimensions and careful previews to resize an image while preserving its original shape.',
    category: 'Image Processing',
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
    description: 'Create a QR code for a web address, choose readable styling and verify the destination before printing or sharing it.',
    category: 'QR & Web',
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
    description: 'Create a QR code for a wireless network, check the network details and understand when it is appropriate to share it.',
    category: 'QR & Web',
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
    description: 'Prepare a CSV file, understand headers and quoted values, then convert rows into JSON objects and verify the output.',
    category: 'Data & Tables',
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
    title: 'Base64 Is Encoding, Not Encryption: What It Actually Does',
    description: 'Understand what Base64 changes, where it is useful and why encoded text should not be treated as secret or protected data.',
    category: 'Developer Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'What Base64 does', paragraphs: ['Base64 represents binary data using a limited set of printable characters. It is useful when a system expects text but needs to carry bytes such as a small file fragment or an encoded payload.', 'Encoding is reversible without a secret key. Anyone who has the Base64 text can decode it, so Base64 does not hide the contents or provide confidentiality.'] },
      { heading: 'Where it is commonly used', paragraphs: ['You may encounter Base64 in data URLs, email attachments, API payloads and debugging output. Some systems use a URL-safe variant that replaces characters that have special meaning in URLs.', 'The encoded form is usually larger than the original binary data. It is a transport representation, not a compression method.'] },
      { heading: 'Protect sensitive information properly', paragraphs: ['Never treat a Base64 string as a password, encrypted file or secure token simply because it looks unreadable. If information must remain confidential, use an established encryption design and keep the keys protected.', 'When debugging, use sample values rather than live credentials. Decode only data you are authorised to inspect.'] }
    ],
    relatedLinks: [{ label: 'Base64 tools', path: '/tools/base64' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'check-file-integrity-with-sha256',
    title: 'How to Check File Integrity with a SHA-256 Checksum',
    description: 'Learn how to calculate a file hash and compare it with a trusted checksum without confusing integrity checks with malware detection.',
    category: 'Security & Files',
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
    category: 'Security & Privacy',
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
    title: 'How to Compare Two Text Versions and Review the Differences',
    description: 'Use a text diff workflow to find additions, removals and changed lines when reviewing drafts, configuration files or code.',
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
    category: 'Writing & Text',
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
    description: 'Learn how colour stops, direction and contrast work together when creating a reusable CSS gradient background.',
    category: 'Design & CSS',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose a purpose and direction', paragraphs: ['Decide whether the gradient is a subtle surface, a decorative accent or a strong visual feature. A gentle direction and a small number of related colours can work well behind interface content.', 'Linear gradients move along an angle or direction, while radial gradients spread from a chosen point. Choose the type that supports the layout instead of adding colour without a clear purpose.'] },
      { heading: 'Adjust colour stops', paragraphs: ['Colour stops define where each colour appears along the gradient. Start with two stops, then add another only if it improves the transition. Large jumps between unrelated colours can make a page harder to read.', 'Preview the gradient behind the actual text and controls. A background that looks attractive by itself may reduce contrast once interface content is placed on top.'] },
      { heading: 'Copy and test the CSS', paragraphs: ['Use the generator to create the CSS declaration, copy it into your stylesheet and test it at different screen widths. Add a solid fallback colour where appropriate.', 'Check text contrast, focus indicators and the visual hierarchy after applying the gradient. Decorative backgrounds should not make important controls or information harder to find.'] }
    ],
    relatedLinks: [{ label: 'Gradient generator', path: '/tools/gradient-generator' }, { label: 'Design Studio', path: '/design-studio' }, { label: 'Design & CSS tools', path: '/design-css-tools' }]
  },
  {
    slug: 'check-colour-contrast',
    title: 'How to Check Colour Contrast for Readable Interfaces',
    description: 'Use contrast ratios as one part of an accessible colour system and review text, controls and focus states in their real layout.',
    category: 'Accessibility & Design',
    readingTime: '4 min read',
    sections: [
      { heading: 'Understand foreground and background', paragraphs: ['Contrast describes the difference in perceived brightness between text or interface elements and the surface behind them. A low contrast combination can be difficult for many people to read, especially at small sizes.', 'Check the actual foreground and background pair used by the component. Gradients, transparency, images and hover states can change the effective colours.'] },
      { heading: 'Check the right content', paragraphs: ['Review body text, headings, labels, buttons, icons that communicate meaning and visible focus indicators. Larger text can have different minimum contrast requirements from ordinary text, so use the guidance shown by the checker.', 'A numeric ratio is a useful test, but it does not replace checking font size, weight, spacing, line length and the surrounding layout.'] },
      { heading: 'Design beyond the ratio', paragraphs: ['Do not communicate status using colour alone. Pair colour with text, icons or another clear visual cue, and make keyboard focus easy to see.', 'Test the finished page in light and dark themes and at the screen sizes your visitors use. Accessible design is a set of decisions across the interface, not a single score.'] }
    ],
    relatedLinks: [{ label: 'Design Studio', path: '/design-studio' }, { label: 'Design & CSS tools', path: '/design-css-tools' }, { label: 'All tools', path: '/tools' }]
  },
  {
    slug: 'convert-units-and-data-sizes',
    title: 'How to Convert Units and Understand Data Sizes',
    description: 'Avoid common mistakes when converting measurements, time values and digital storage units by checking labels and number bases.',
    category: 'Everyday Utilities',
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
    description: 'Break a study task into manageable steps, use a timer flexibly and leave room for review and breaks.',
    category: 'Student & Academic',
    readingTime: '4 min read',
    sections: [
      { heading: 'Choose one clear task', paragraphs: ['Start by writing down what you want to understand or finish. A specific task such as reviewing one concept or solving a short set of practice problems is easier to begin than a vague goal to study everything.', 'Estimate the work realistically and divide a large topic into smaller steps. A timer is a planning aid; it should not become pressure to work continuously or ignore how you feel.'] },
      { heading: 'Use focus intervals flexibly', paragraphs: ['A Pomodoro-style timer can provide a simple work interval followed by a break. Choose a length that suits the task and adjust it when you need more time to understand a difficult idea.', 'During a break, step away from the screen, stretch comfortably, drink water or do something relaxing. If concentration is fading, pause and return later rather than forcing a longer session.'] },
      { heading: 'Review what you learned', paragraphs: ['At the end, write a short summary from memory and note any questions that remain. Active recall and spaced review can make a study session more useful than simply rereading the same notes.', 'Keep the plan flexible. Sleep, meals, movement and time away from study are important parts of a sustainable routine.'] }
    ],
    relatedLinks: [{ label: 'Focus Studio', path: '/focus' }, { label: 'Scientific calculator', path: '/tools/scientific-calculator' }, { label: 'Student tools', path: '/student-tools' }]
  },
  {
    slug: 'use-aspect-ratios-for-images',
    title: 'How to Use Aspect Ratios When Preparing Images',
    description: 'Understand common image proportions and choose dimensions that fit cards, banners and social previews without accidental cropping.',
    category: 'Image Processing',
    readingTime: '3 min read',
    sections: [
      { heading: 'Recognise common proportions', paragraphs: ['An aspect ratio compares width with height. A square image is 1:1, a widescreen image is commonly 16:9 and a portrait image is taller than it is wide.', 'Choose the ratio based on the space where the image will appear. A banner, thumbnail and profile image may each need a different crop from the same source.'] },
      { heading: 'Plan the crop around the subject', paragraphs: ['Keep important content away from the edges when you know the image will be cropped for different screens. A centred subject is often easier to adapt, but the best crop depends on the image.', 'Do not stretch an image to force it into a target ratio. Use a crop or contain option and check which parts of the source remain visible.'] },
      { heading: 'Export and inspect', paragraphs: ['Resize the image to the dimensions required by the destination and preview it at the final display size. Check that text, faces, logos and other important details are not cut off.', 'Keep the original source so you can create another crop if the layout changes.'] }
    ],
    relatedLinks: [{ label: 'Image resizer', path: '/tools/image-resizer' }, { label: 'Image compressor', path: '/tools/image-compressor' }, { label: 'Image tools', path: '/image-tools' }]
  },
  {
    slug: 'minify-json-and-keep-a-readable-copy',
    title: 'When to Minify JSON and When to Keep It Readable',
    description: 'Compare pretty-printed and minified JSON, understand the trade-offs and keep a reviewable source copy for debugging.',
    category: 'Developer Tools',
    readingTime: '3 min read',
    sections: [
      { heading: 'Pretty-printed JSON is easier to review', paragraphs: ['Indentation and line breaks make nested objects easier to inspect. Use readable formatting while editing configuration, reviewing API responses or debugging data structures.', 'Consistent indentation also makes version-control diffs easier to read because a small change is less likely to shift an entire file onto one line.'] },
      { heading: 'Minified JSON is compact', paragraphs: ['Minification removes unnecessary whitespace while preserving the JSON data structure. It can be useful when a system expects a compact payload or when a file is being transferred.', 'Minification does not compress the data in the same way as a compression format. It simply removes formatting characters that are not required by the JSON syntax.'] },
      { heading: 'Keep the source and validate the output', paragraphs: ['Keep a readable copy as the source of truth and generate a minified copy when needed. Validate the result after minifying and avoid making manual edits to a long single-line file.', 'Do not use minification as a security measure. It does not hide secrets or make data confidential.'] }
    ],
    relatedLinks: [{ label: 'JSON formatter', path: '/tools/json-formatter' }, { label: 'JSON minifier', path: '/tools/json-minifier' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  {
    slug: 'prepare-text-for-online-forms',
    title: 'How to Prepare Text for Online Forms and Character Limits',
    description: 'Clean a draft, check its length and review how spaces, line breaks and punctuation affect a form field.',
    category: 'Writing & Text',
    readingTime: '3 min read',
    sections: [
      { heading: 'Draft before entering the form', paragraphs: ['Write the text in a separate editor first, especially when the form may time out or has a strict character limit. This gives you a copy to review before submission.', 'Keep the message focused on the information requested. Clear headings and short paragraphs can make longer responses easier to read.'] },
      { heading: 'Clean and count the text', paragraphs: ['Remove accidental spaces at the beginning or end, check repeated blank lines and use a character counter if the destination has a limit. Confirm whether the limit includes spaces and line breaks.', 'Do not remove meaningful punctuation or important details only to reduce the count. If the response is too long, rewrite it more clearly rather than making it harder to understand.'] },
      { heading: 'Review in the destination field', paragraphs: ['Paste the final text into the form and check the platform counter if it provides one. Some services count emojis, line breaks or special characters differently from a general text tool.', 'Before submitting, read the whole response once more and confirm that it contains no private information that does not need to be shared.'] }
    ],
    relatedLinks: [{ label: 'Word counter', path: '/tools/word-counter' }, { label: 'Character counter', path: '/tools/character-counter' }, { label: 'Text cleaner', path: '/tools/text-cleaner' }]
  },
  {
    slug: 'create-readable-markdown',
    title: 'How to Write Readable Markdown for Notes and Documentation',
    description: 'Use headings, lists, links and code blocks to organise Markdown so that it remains easy to scan and maintain.',
    category: 'Writing & Markdown',
    readingTime: '4 min read',
    sections: [
      { heading: 'Use a clear heading structure', paragraphs: ['Start with one page title and organise the rest of the document with descriptive section headings. Headings should describe the content that follows rather than simply styling a line of text.', 'Keep heading levels in order. A section heading should sit below the page title, and nested topics should use the next level rather than skipping several levels for appearance.'] },
      { heading: 'Choose lists and code blocks carefully', paragraphs: ['Use numbered lists when sequence matters and bullet lists when order does not. Keep list items parallel in style so that readers can scan them quickly.', 'Use fenced code blocks for examples that need their spacing preserved. Add a language label when the destination supports syntax highlighting, and keep long examples focused on the point being explained.'] },
      { heading: 'Preview before publishing', paragraphs: ['Preview the rendered document to check links, tables, code blocks and line breaks. Markdown support differs slightly between platforms, so confirm that the destination renders the features you used.', 'Use descriptive link text instead of pasting a long raw URL into the middle of a sentence. Keep the source Markdown so you can update the document later.'] }
    ],
    relatedLinks: [{ label: 'Writing tools', path: '/writing-markdown-tools' }, { label: 'Text tools', path: '/text-typography-tools' }, { label: 'Learning Hub', path: '/learning-hub' }]
  },
  {
    slug: 'check-file-types-before-opening',
    title: 'Why You Should Check a File Type Before Opening It',
    description: 'Learn why filenames and extensions can be misleading, how file signatures help identify formats and what a file check can and cannot tell you.',
    category: 'Files & Privacy',
    readingTime: '4 min read',
    sections: [
      { heading: 'An extension is only a label', paragraphs: ['A filename ending in .pdf or .png does not prove that the contents use that format. Extensions can be changed accidentally or deliberately, and some applications use generic extensions for several data types.', 'A file signature or magic-byte check examines the opening bytes of a file and compares them with known format patterns. It can provide a stronger clue than the filename alone.'] },
      { heading: 'Inspect the file before using it', paragraphs: ['Use a file inspector to review the detected type, size and other available metadata. If the detected format does not match the expected format, do not rename it and assume the contents have been converted.', 'When a file is unexpected, confirm its origin with the sender or download it again from the official source.'] },
      { heading: 'Remember the limits of detection', paragraphs: ['A recognised file signature does not prove that a file is safe. Malicious content can exist inside files that use ordinary formats, and a file-type detector is not a malware scanner.', 'Keep your browser and operating system updated, use trusted sources and avoid opening unexpected attachments.'] }
    ],
    relatedLinks: [{ label: 'File type detector', path: '/tools/file-type-detector' }, { label: 'File inspector', path: '/tools/file-inspector' }, { label: 'File Studio', path: '/file-studio' }]
  }
];

export const GUIDE_PATHS = GUIDES.map((guide) => '/guides/' + guide.slug);
