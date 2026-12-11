import type { FAQItem, ToolSuite } from '../types';

export interface SuiteLandingPage {
  suite: ToolSuite;
  path: string;
  name: string;
  title: string;
  description: string;
  faqs: FAQItem[];
}

export const SUITE_LANDING_PAGES: SuiteLandingPage[] = [
  {
    suite: 'image',
    path: '/image-tools',
    name: 'Image Studio',
    title: 'Free Online Image Tools — Compress, Resize & Convert | NOVA Tools',
    description: 'Compress, resize, inspect and prepare images with free browser-based image tools. Compare formats, adjust dimensions and export files locally without creating an account.',
    faqs: [
      { question: 'Can I resize or compress an image without uploading it?', answer: 'Supported image operations run in your browser. Select a local image, choose the available settings, preview the result and download the exported file.' },
      { question: 'Which image formats can I use?', answer: 'Supported formats depend on the selected tool and browser. Check each tool page for its accepted input and output formats before processing a large batch.' },
      { question: 'Will compression always make an image smaller?', answer: 'Not always. Results depend on the original format, dimensions, image content and quality setting. Compare the preview and output size before replacing the original.' }
    ]
  },
  {
    suite: 'pdf',
    path: '/pdf-tools',
    name: 'PDF & Files',
    title: 'Free Online PDF Tools — Merge, Split, Rotate & Convert | NOVA Tools',
    description: 'Work with PDF files in your browser. Merge documents, extract or reorder pages, rotate pages, convert supported images to PDF and inspect local file details.',
    faqs: [
      { question: 'Can I merge PDF files in a chosen order?', answer: 'Yes. Add the documents in the order you want, review the file list and use the merge tool to create a combined PDF.' },
      { question: 'Can I convert more than one image to PDF?', answer: 'The image-to-PDF tool supports multiple selected images. Review the order before converting and open the downloaded PDF to confirm the result.' },
      { question: 'Are my PDF files uploaded to NOVA Tools?', answer: 'The supported PDF operations are processed in your browser. Your browser still makes normal requests to load the website and its assets.' }
    ]
  },
  {
    suite: 'text',
    path: '/text-typography-tools',
    name: 'Text & Typography',
    title: 'Free Online Text Tools — Word Count, Case, Sort & Compare | NOVA Tools',
    description: 'Count words and characters, change text case, clean whitespace, sort lines, compare text and make common writing transformations with browser-based utilities.',
    faqs: [
      { question: 'Can I compare two versions of a document?', answer: 'Use the text comparison tool to inspect additions and removals between two text inputs. For important documents, keep the original files as a backup.' },
      { question: 'Do text tools preserve line breaks?', answer: 'Most tools preserve line breaks unless the selected operation is specifically designed to join, wrap, sort or clean lines. Review the preview before copying the result.' },
      { question: 'Can I process long text?', answer: 'The practical limit depends on browser memory and the selected operation. For very large text, work with a copy and try smaller sections if the page becomes slow.' }
    ]
  },
  {
    suite: 'developer',
    path: '/developer-tools',
    name: 'Developer Tools',
    title: 'Free Online Developer Tools — JSON, Base64, Regex & Hashes | NOVA Tools',
    description: 'Format and validate JSON, encode or decode Base64, inspect URLs, test regular expressions, calculate hashes and use practical browser-based web development helpers.',
    faqs: [
      { question: 'Can I paste production credentials into developer tools?', answer: 'Avoid entering API keys, passwords, access tokens or private customer data into any website. Use non-sensitive sample values when testing.' },
      { question: 'Does the JSON formatter validate syntax?', answer: 'The formatter parses the supplied JSON and reports syntax errors before formatting or minifying valid input.' },
      { question: 'Can I use the tools on a phone?', answer: 'The developer utilities are browser-based and responsive, although editing long code or data is generally easier on a larger screen.' }
    ]
  },
  {
    suite: 'student',
    path: '/student-tools',
    name: 'Student & Academic',
    title: 'Free Student Tools — Study Calculators, Science & References | NOVA Tools',
    description: 'Use practical academic utilities for grades, fractions, scientific calculations, periodic-table reference and study-session planning in one browser-based collection.',
    faqs: [
      { question: 'Are the academic tools suitable for learning?', answer: 'They can help check calculations and explore reference information. Follow your course requirements and show the reasoning when an assignment asks for working.' },
      { question: 'Can I use the periodic table as a study reference?', answer: 'The periodic-table tool provides element information for quick reference. Verify details against your textbook or official course material when accuracy is important.' },
      { question: 'Do study timers track activity online?', answer: 'The focus tools run in the browser. Any locally saved session history stays in the browser storage for that site unless you clear it.' }
    ]
  },
  {
    suite: 'calculators',
    path: '/calculators',
    name: 'Calculators',
    title: 'Free Online Calculators — Everyday Maths & Date Calculations | NOVA Tools',
    description: 'Calculate percentages, discounts, dates, time intervals, grades and common mathematical values with clear browser-based calculators and worked inputs.',
    faqs: [
      { question: 'Are calculator results rounded?', answer: 'Rounding and displayed precision can differ by calculator. Check the units and decimal places shown with each result before using it elsewhere.' },
      { question: 'Can I verify a calculation?', answer: 'Enter a small known example first, then compare the result with a separate calculation or trusted reference when the answer matters.' },
      { question: 'Do calculators require an account?', answer: 'You can open the calculators without creating an account. Some preferences may be stored locally in your browser.' }
    ]
  },
  {
    suite: 'web',
    path: '/web-network-tools',
    name: 'Web & Network',
    title: 'Free Web & Network Tools — URLs, QR Codes & Web Utilities | NOVA Tools',
    description: 'Inspect and transform URLs, create QR codes, check colour contrast and prepare common website metadata with practical web and network utilities.',
    faqs: [
      { question: 'Can I create a QR code for a website?', answer: 'Choose the URL option in QR Studio, enter the address, review the generated code and download the available image format.' },
      { question: 'What should I check before sharing a QR code?', answer: 'Test the code with a camera app, confirm the destination address and avoid encoding private information that should not be shared.' },
      { question: 'Do web utilities contact external services?', answer: 'Many operations run locally, but features that need live network information may contact the relevant service. Read the individual tool description for its behaviour.' }
    ]
  },
  {
    suite: 'design',
    path: '/design-css-tools',
    name: 'Design & CSS',
    title: 'Free Design & CSS Tools — Gradients, Shadows & Colour | NOVA Tools',
    description: 'Create CSS gradients, box shadows, colour palettes and reusable visual styles with live previews and copy-ready browser-based design utilities.',
    faqs: [
      { question: 'Can I copy generated CSS into my project?', answer: 'Yes. Review the generated declarations, copy the result and test it in your project because surrounding styles and browser support can affect the final appearance.' },
      { question: 'Can I check colour contrast?', answer: 'Use the contrast checker to compare foreground and background colours. Review the ratio and test the design in its real layout.' },
      { question: 'Are generated styles responsive?', answer: 'The generated values are CSS snippets. Add responsive rules where needed and test the result at the screen sizes your project supports.' }
    ]
  },
  {
    suite: 'security',
    path: '/security-crypto-tools',
    name: 'Security & Crypto',
    title: 'Free Security Tools — Passwords, Hashes & Text Encryption | NOVA Tools',
    description: 'Use browser-based security helpers for random password generation, password-strength feedback, checksums and local text encryption demonstrations.',
    faqs: [
      { question: 'Is a hash the same as encryption?', answer: 'No. A cryptographic hash is designed to be one-way, while encryption is designed to be reversible with the correct key or password.' },
      { question: 'Should I use an online password generator for an important account?', answer: 'Use a trusted password manager with a built-in generator for important accounts. Never share generated passwords or reuse them across services.' },
      { question: 'Can I use a checksum to prove a file is safe?', answer: 'A checksum can help compare file integrity against a trusted reference value. It does not prove that a file is harmless or trustworthy.' }
    ]
  },
  {
    suite: 'data',
    path: '/data-table-tools',
    name: 'Data & Tables',
    title: 'Free Data & Table Tools — CSV, JSON & Format Conversion | NOVA Tools',
    description: 'Inspect CSV tables and review rows, columns and values with a browser-based viewer. Related format-conversion utilities are available in the Everyday Utility suite.',
    faqs: [
      { question: 'Can I convert CSV data to JSON?', answer: 'Use the CSV viewer to inspect rows and columns. For CSV-to-JSON conversion, open the data-conversion utilities in the Everyday Utility suite and validate the output before using it in an application.' },
      { question: 'What happens when CSV fields contain commas?', answer: 'A CSV parser should respect quoted fields. If a file uses unusual delimiters or malformed quotes, inspect the output and correct the source before importing it elsewhere.' },
      { question: 'Can I process private datasets?', answer: 'Use non-sensitive samples whenever possible. Browser-side processing reduces the need to upload file contents, but you should still review the privacy notes for the selected tool.' }
    ]
  },
  {
    suite: 'writing',
    path: '/writing-markdown-tools',
    name: 'Writing & Markdown',
    title: 'Free Writing Tools — Readability, Markdown & Text Review | NOVA Tools',
    description: 'Review text readability, inspect sentence statistics and prepare Markdown content with lightweight browser-based writing utilities.',
    faqs: [
      { question: 'Does a readability score judge whether writing is good?', answer: 'No. A readability score is a rough indicator based on text features. It cannot judge accuracy, originality, tone or whether the writing suits its audience.' },
      { question: 'Can I preview Markdown before sharing it?', answer: 'Use the Markdown preview to review headings, lists, links and code formatting, then check the rendered result in the destination platform.' },
      { question: 'Should I rely only on automated writing feedback?', answer: 'No. Automated measures can help identify patterns, but a person should review meaning, context, factual accuracy and clarity.' }
    ]
  },
  {
    suite: 'kit',
    path: '/workshop-tools',
    name: 'NOVA Workshop',
    title: 'NOVA Workshop — Free Converters, Checkers and Calculators | NOVA Tools',
    description: 'Use practical browser tools for identifiers, JSON, XML, Base32, Base58, colour, time zones, pricing, pay and security checks.',
    faqs: [
      { question: 'Do Workshop tools send my data to a server?', answer: 'No. Each Workshop tool runs in your browser. File and text inputs are not uploaded by these tools.' },
      { question: 'Why do some results say they are estimates?', answer: 'Money and time tools use the values and rates you enter. They do not fetch live rates, taxes or bank data, so treat the result as an estimate.' },
      { question: 'Can Workshop tools replace a professional check?', answer: 'No. Identifier, card and IBAN checks validate form and checksums only. They do not prove that an account, card or mailbox exists.' }
    ]
  },
  {
    suite: 'utility',
    path: '/everyday-utility-tools',
    name: 'Everyday Utility',
    title: 'Free Everyday Utility Tools — Unit, Time & Number Converters | NOVA Tools',
    description: 'Convert common units, compare time values and generate random numbers with small, straightforward utilities for everyday tasks.',
    faqs: [
      { question: 'Do unit converters show the original and converted values?', answer: 'The converter displays the selected input and corresponding output. Check the unit labels carefully before copying a result.' },
      { question: 'Can I convert time zones?', answer: 'Use the available time utilities for supported time conversions. Confirm the date as well as the clock time because daylight-saving rules can affect some locations.' },
      { question: 'Are random numbers suitable for security?', answer: 'Use a cryptographically secure generator for security-sensitive values. A general-purpose random-number tool may be intended only for ordinary selection or demonstration.' }
    ]
  }
];

export const SUITE_ROUTE_BY_ID = Object.fromEntries(
  SUITE_LANDING_PAGES.map((page) => [page.suite, page.path])
) as Record<ToolSuite, string>;
