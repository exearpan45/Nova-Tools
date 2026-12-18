import { ToolDefinition } from '../types';

/**
 * NOVA 3.0 expansion tools.
 * Each entry has a real handler in src/tools/nova3Tools.tsx and a test in
 * scripts/test-nova3.ts. Tools that already existed under another name were
 * not duplicated; see docs/NOVA-3.0-UPGRADE-PLAN.md.
 */

const guide = (
  whatItDoes: string,
  howToUse: string[],
  example: { input: string; output: string },
  howItWorks: string,
  privacyInfo = 'Everything runs in your browser. This tool sends no input to a server.',
) => ({
  isLocal: true,
  whatItDoes: [whatItDoes],
  howToUse,
  example,
  howItWorks,
  privacyInfo,
});

export const NOVA3_TOOLS: ToolDefinition[] = [
  /* ---------------------------------- PDF ---------------------------------- */
  {
    id: 'pdf-metadata-editor', slug: 'pdf-metadata-editor', name: 'PDF Metadata Editor',
    description: 'Edit a PDF title, author, subject, keywords, creator and producer, then download a new copy.',
    suite: 'pdf', category: 'PDF Tools', icon: 'Edit', keywords: ['pdf', 'metadata', 'title', 'author', 'subject', 'keywords'],
    ...guide(
      'Reads the current PDF information fields and writes the values you enter into a new PDF.',
      ['Choose a PDF file.', 'Edit the title, author, subject, keywords, creator or producer.', 'Press Run tool and download the updated PDF.'],
      { input: 'A PDF with no title; title "Quarterly Report", author "Arpan Goswami"', output: 'A new PDF with those information fields set.' },
      'Uses pdf-lib to load the file, set the document information dictionary and save a new copy. The original file is not changed.',
    ),
    relatedSlugs: ['pdf-metadata-viewer', 'pdf-page-counter', 'pdf-page-size-report'],
  },
  {
    id: 'pdf-page-comparison', slug: 'pdf-page-comparison', name: 'PDF Page Comparison',
    description: 'Compare two PDFs page by page for page count, page size, rotation and metadata differences.',
    suite: 'pdf', category: 'PDF Tools', icon: 'FileSearch', keywords: ['pdf', 'compare', 'diff', 'page size', 'rotation', 'metadata'],
    ...guide(
      'Checks whether two PDFs have the same page count, page dimensions, rotation and information fields.',
      ['Choose the first PDF and the second PDF.', 'Press Run tool.', 'Read the page-by-page and metadata differences.'],
      { input: 'Two 3-page PDFs; page 2 is A4 in one and Letter in the other', output: 'Page 2: height 842.0 vs 792.0 pt; metadata differences listed.' },
      'Loads both files with pdf-lib and compares each page size and rotation plus the document information fields. It does not compare page text, images or rendered pixels.',
    ),
    relatedSlugs: ['pdf-metadata-editor', 'pdf-page-size-report', 'pdf-page-counter'],
  },
  {
    id: 'pdf-blank-page-detector', slug: 'pdf-blank-page-detector', name: 'PDF Blank Page Detector',
    description: 'Find pages with no selectable text and no images, and list image-only pages separately.',
    suite: 'pdf', category: 'PDF Tools', icon: 'FileSearch', keywords: ['pdf', 'blank page', 'empty page', 'scan', 'detect'],
    ...guide(
      'Scans each PDF page for selectable text and image drawing operations, then marks likely blank pages.',
      ['Choose a PDF file.', 'Press Run tool.', 'Review the likely blank pages and the image-only pages.'],
      { input: 'A 4-page PDF with an empty page 3', output: 'Page 3: likely blank. Pages with text or images are listed as not blank.' },
      'Uses pdf.js to read text items and drawing operations for each page. A page with no text and no image operation is reported as likely blank. A page with an image but no text is reported as image-only, not blank. Scanned pages are not OCRed.',
    ),
    relatedSlugs: ['pdf-page-counter', 'pdf-page-comparison', 'pdf-page-extractor'],
  },

  /* --------------------------------- Images -------------------------------- */
  {
    id: 'svg-optimizer', slug: 'svg-optimizer', name: 'SVG Optimizer',
    description: 'Clean SVG code by removing comments, metadata, editor data, scripts and extra whitespace.',
    suite: 'image', category: 'Image Tools', icon: 'FileCode', keywords: ['svg', 'optimize', 'minify', 'clean', 'vector'],
    ...guide(
      'Reduces SVG file size by removing non-visual data and rounding long decimal numbers.',
      ['Paste SVG code.', 'Press Run tool.', 'Review the smaller SVG and download it.'],
      { input: '<svg><!-- note --><rect width="10.12345" height="10"/></svg>', output: '<svg><rect width="10.12" height="10"/></svg>' },
      'Removes XML comments, metadata, script blocks, editor-only attributes, empty groups and extra whitespace. It rounds long decimal values and rejects input that is not a complete SVG document.',
    ),
    relatedSlugs: ['svg-previewer', 'favicon-generator', 'image-format-converter'],
  },
  {
    id: 'image-sprite-sheet-generator', slug: 'image-sprite-sheet-generator', name: 'Image Sprite Sheet Generator',
    description: 'Combine several images into one PNG sprite sheet with a chosen grid, cell size and gap.',
    suite: 'image', category: 'Image Tools', icon: 'Layers', keywords: ['sprite sheet', 'images', 'grid', 'css', 'game assets'],
    ...guide(
      'Draws selected images into a grid and produces a PNG sheet plus CSS background positions.',
      ['Choose two or more images.', 'Set columns, cell size and gap.', 'Press Run tool and download the PNG or copy the CSS.'],
      { input: '4 icons, 2 columns, 64 px cells, 4 px gap', output: 'A 132 × 132 px PNG and CSS positions for each icon.' },
      'Loads each image with createImageBitmap, fits it inside its cell while keeping its aspect ratio, and draws the grid on a canvas. The CSS snippet uses the same cell positions.',
    ),
    relatedSlugs: ['image-resizer', 'image-format-converter', 'favicon-generator'],
  },
  {
    id: 'responsive-image-generator', slug: 'responsive-image-generator', name: 'Responsive Image Generator',
    description: 'Create several resized copies of one image and a ready-to-use srcset list.',
    suite: 'image', category: 'Image Tools', icon: 'Image', keywords: ['responsive', 'srcset', 'image widths', 'resize', 'web'],
    ...guide(
      'Resizes one image to the widths you choose and gives each copy a download link.',
      ['Choose an image.', 'Enter widths such as 320, 640, 960.', 'Pick a format and quality, then press Run tool.'],
      { input: 'A 1600 px wide PNG; widths 320, 640, 960; WebP at 80%', output: 'Three WebP files and a srcset string with width descriptors.' },
      'Uses the browser canvas to resize the image for each width. It never upscales beyond the source width and reports each output size.',
    ),
    relatedSlugs: ['image-resizer', 'image-format-converter', 'image-compressor'],
  },

  /* ------------------------------- Developer ------------------------------- */
  {
    id: 'toml-formatter', slug: 'toml-formatter', name: 'TOML Formatter & Validator',
    description: 'Validate common TOML and format keys, tables, arrays and comments with clear line errors.',
    suite: 'developer', category: 'Developer Tools', icon: 'FileCode', keywords: ['toml', 'formatter', 'validator', 'config', 'cargo'],
    ...guide(
      'Checks TOML syntax and normalises spacing around keys, values and table headers.',
      ['Paste TOML content.', 'Press Run tool.', 'Fix any line error shown, then copy or download the formatted file.'],
      { input: '[server]\\nport=8080\\nname = "NOVA"', output: '[server]\\nport = 8080\\nname = "NOVA"' },
      'Reads tables, array tables, dotted keys, strings, numbers, booleans, dates, arrays and inline tables. It reports duplicate keys, unclosed strings or brackets and unsupported values with the line number.',
    ),
    relatedSlugs: ['yaml-to-json', 'json-formatter', 'ini-to-json'],
  },
  {
    id: 'open-graph-preview', slug: 'open-graph-preview', name: 'Open Graph Preview Generator',
    description: 'Build Open Graph and Twitter card meta tags and preview how a shared link card will look.',
    suite: 'developer', category: 'Developer Tools', icon: 'Globe', keywords: ['open graph', 'og tags', 'twitter card', 'social preview', 'meta tags'],
    ...guide(
      'Creates the meta tags for a link preview and shows a card preview from the same values.',
      ['Enter the title, description and page URL.', 'Add an image URL and site name if you have them.', 'Press Run tool and copy the meta tags.'],
      { input: 'Title "NOVA Tools", description "Free browser tools", URL "https://example.com"', output: 'og:title, og:description, og:url, twitter:card and related tags.' },
      'Escapes each value for an HTML attribute and builds standard Open Graph and Twitter card tags. It validates that URLs use http or https.',
    ),
    relatedSlugs: ['meta-tag-generator', 'url-parser', 'sitemap-xml-generator'],
  },
  {
    id: 'http-header-analyzer', slug: 'http-header-analyzer', name: 'HTTP Header Analyzer',
    description: 'Paste HTTP response headers to check security headers, cookie flags and caching details.',
    suite: 'developer', category: 'Developer Tools', icon: 'ShieldCheck', keywords: ['http headers', 'security headers', 'csp', 'hsts', 'cookies'],
    ...guide(
      'Parses raw HTTP response headers and reports which common security headers are present or missing.',
      ['Paste the response headers, including the HTTP status line if you have it.', 'Press Run tool.', 'Review each OK, CHECK and MISSING finding.'],
      { input: 'HTTP/1.1 200 OK\\nContent-Type: text/html\\nX-Content-Type-Options: nosniff', output: 'Status 200; X-Content-Type-Options OK; missing HSTS, CSP and other headers listed.' },
      'Parses "Name: value" lines, checks common security headers and cookie flags, and lists lines that could not be parsed. It is a static check and does not contact the server.',
    ),
    relatedSlugs: ['url-parser', 'meta-tag-generator', 'http-status-codes'],
  },

  /* ------------------------------- Writing/Text ---------------------------- */
  {
    id: 'meeting-notes-formatter', slug: 'meeting-notes-formatter', name: 'Meeting Notes Formatter',
    description: 'Turn rough meeting notes into a clean Markdown summary with attendees, decisions and actions.',
    suite: 'writing', category: 'Writing Tools', icon: 'PenTool', keywords: ['meeting notes', 'minutes', 'action items', 'markdown', 'summary'],
    ...guide(
      'Organises pasted notes into attendees, decisions, action items and general notes.',
      ['Paste your rough notes.', 'Mark actions with "- [ ]", "Action:" or "TODO:".', 'Press Run tool and copy or download the Markdown.'],
      { input: 'Attendees: Asha, Ravi\\nDecision: Launch on Friday\\nAction: @Ravi update the page due: Thursday', output: 'Markdown with Attendees, Decisions, Action Items and Notes sections.' },
      'Reads simple labels and checkbox lines, extracts an @owner or owner: field and a due: field, and keeps the remaining lines as notes. It does not invent decisions or attendees.',
    ),
    relatedSlugs: ['readability-checker', 'markdown-editor', 'daily-task-planner'],
  },
  {
    id: 'text-template-generator', slug: 'text-template-generator', name: 'Text Template Generator',
    description: 'Fill a reusable text template with {{placeholders}} and download the finished message.',
    suite: 'text', category: 'Text Tools', icon: 'Type', keywords: ['template', 'placeholder', 'mail merge', 'text generator', 'variables'],
    ...guide(
      'Finds every {{placeholder}} in a template, gives you a field for each one and fills the text.',
      ['Paste a template that uses {{name}} placeholders.', 'Fill the generated fields.', 'Press Run tool and copy or download the result.'],
      { input: 'Hello {{name}}, your order {{order}} is ready.', output: 'Hello Asha, your order A-104 is ready.' },
      'Finds unique placeholder names, replaces filled values and leaves missing placeholders visible with a warning.',
    ),
    relatedSlugs: ['text-repeater', 'find-and-replace', 'case-converter'],
  },
];

export const NOVA3_TOOL_SLUGS = new Set(NOVA3_TOOLS.map((tool) => tool.slug));
