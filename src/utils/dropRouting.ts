/**
 * SmartDropZone detection and routing.
 *
 * Dropped files are inspected by their first 512 bytes (the same signature
 * inspector the File Type Detector uses), so a PDF is recognised by its
 * `%PDF-` header even when the name or browser MIME type says something else.
 * Suggestions are then chosen from what the content actually is. If the header
 * cannot be read the router falls back to the name and browser MIME type and
 * says so, instead of pretending the file was inspected.
 */
import { inspectFileSignature, type SignatureInspection } from './fileSignatures';

export type DropKind = 'pdf' | 'image' | 'json' | 'csv' | 'text' | 'unknown';

/** How the file type was determined. `error` means inspection failed and the fallback was used. */
export type DropBasis = 'header' | 'signature' | 'text' | 'extension' | 'browser' | 'none' | 'error';

export interface DroppedFileDetection {
  /** Routing category derived from the detected content (never from the name alone, unless inspection failed). */
  kind: DropKind;
  /** True when the `%PDF-` header was found in the file's first bytes. */
  isPdf: boolean;
  /** Human-readable detected format, e.g. "PDF document". */
  label: string;
  /** How the type was determined. */
  basis: DropBasis;
  /** MIME type implied by the content (empty when unknown or inspection failed). */
  detectedMime: string;
  /** MIME type the browser reported for the File (may be empty or wrong). */
  browserMime: string;
  /** Lower-case extension without the dot (may be empty). */
  extension: string;
  /** Human-readable warnings when the name or browser type disagrees with the content. */
  mismatch: string[];
  /** Set when reading the header failed; `kind` then comes from the name/browser type. */
  error: string | null;
  /** Full signature inspection, when it succeeded. */
  inspection: SignatureInspection | null;
}

export interface DropSuggestion {
  name: string;
  slug: string;
  desc: string;
}

export interface DroppedFileInfo {
  name: string;
  type: string;
  size: number;
}

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'bmp', 'ico', 'tif', 'tiff']);
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'log', 'rtf', 'html', 'htm', 'xml', 'svg', 'yaml', 'yml']);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 || (dot === 0 && name.length > 1) ? name.slice(dot + 1).toLowerCase() : '';
}

function fallbackKind(extension: string, browserMime: string): DropKind {
  if (browserMime === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (browserMime.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (browserMime === 'application/json' || extension === 'json') return 'json';
  if (browserMime.includes('csv') || extension === 'csv') return 'csv';
  if (browserMime.startsWith('text/') || TEXT_EXTENSIONS.has(extension)) return 'text';
  return 'unknown';
}

function fallbackLabel(kind: DropKind): string {
  switch (kind) {
    case 'pdf': return 'PDF (from the file name or browser type)';
    case 'image': return 'Image (from the file name or browser type)';
    case 'json': return 'JSON (from the file name or browser type)';
    case 'csv': return 'CSV (from the file name or browser type)';
    case 'text': return 'Text (from the file name or browser type)';
    default: return 'Unknown file (from the file name or browser type)';
  }
}

/** Decide the routing kind from what the content actually is. */
function kindFromInspection(inspection: SignatureInspection, extension: string): DropKind {
  if (inspection.category === 'image') return 'image';
  if (inspection.basis === 'signature' && inspection.detectedMime === 'application/pdf') return 'pdf';
  const mime = inspection.detectedMime.toLowerCase();
  if (mime === 'application/json' || (inspection.category === 'text' && extension === 'json')) return 'json';
  if (mime.includes('csv') || (inspection.category === 'text' && extension === 'csv' && /\t|,/.test(inspection.headerText))) return 'csv';
  if (inspection.category === 'text') return 'text';
  return 'unknown';
}

/** Inspect one dropped file (reads at most its first 512 bytes). Never throws. */
export async function detectDroppedFile(file: File): Promise<DroppedFileDetection> {
  const extension = extensionOf(file.name || '');
  const browserMime = (file.type || '').toLowerCase().split(';')[0].trim();
  let inspection: SignatureInspection | null = null;
  let error: string | null = null;
  try {
    inspection = await inspectFileSignature(file);
  } catch (cause) {
    error = cause instanceof Error && cause.message ? cause.message : 'The file header could not be read.';
  }

  if (!inspection) {
    const kind = fallbackKind(extension, browserMime);
    return {
      kind,
      isPdf: kind === 'pdf',
      label: fallbackLabel(kind),
      basis: 'error',
      detectedMime: '',
      browserMime,
      extension,
      mismatch: [],
      error,
      inspection: null,
    };
  }

  const kind = kindFromInspection(inspection, extension);
  const isPdf = inspection.basis === 'signature' && inspection.detectedMime === 'application/pdf';
  const mismatch: string[] = [];
  if (!inspection.isValidSize) {
    mismatch.push('The file is larger than the 100 MB client-side limit; tools may refuse it.');
  }
  if (inspection.detectedFormat === 'Empty file') {
    // Nothing to compare against: the empty-file warning below is enough.
  } else {
    if (!inspection.extensionMatch && inspection.extension) {
      mismatch.push(`The file name (.${inspection.extension}) does not match the content (${inspection.detectedFormat}).`);
    }
    if (!inspection.extensionMatch && !inspection.extension) {
      mismatch.push(`The file has no extension, so the content (${inspection.detectedFormat}) is the only type information.`);
    }
    if (!inspection.mimeMatch && browserMime) {
      mismatch.push(`The browser-reported type (${browserMime}) does not match the content (${inspection.detectedFormat}).`);
    }
  }
  const warnings = inspection.warnings.filter((warning) => !mismatch.includes(warning));
  const basis: DropBasis = isPdf ? 'header' : inspection.basis;
  return {
    kind,
    isPdf,
    label: inspection.detectedFormat,
    basis,
    detectedMime: inspection.detectedMime,
    browserMime,
    extension,
    mismatch: [...mismatch, ...warnings],
    error: null,
    inspection,
  };
}

/** Inspect every dropped file (header bytes only). Order is preserved. */
export async function detectDroppedFiles(files: File[]): Promise<DroppedFileDetection[]> {
  return Promise.all(files.map((file) => detectDroppedFile(file)));
}

const PDF_TOOLS: DropSuggestion[] = [
  { name: 'PDF Compressor', slug: 'pdf-compressor', desc: 'Shrink a PDF with a target size or quality preset' },
  { name: 'PDF Merger', slug: 'pdf-merger', desc: 'Combine PDF documents in the order you choose' },
  { name: 'PDF Splitter', slug: 'pdf-splitter', desc: 'Split a document into separate PDFs by page range' },
  { name: 'PDF Page Extractor', slug: 'pdf-page-extractor', desc: 'Save selected pages by page number or range' },
  { name: 'PDF Page Rotator', slug: 'pdf-page-rotator', desc: 'Rotate PDF pages by a selected angle' },
  { name: 'PDF Page Deleter', slug: 'pdf-page-deleter', desc: 'Remove pages and save the remaining document' },
  { name: 'PDF Page Numberer', slug: 'pdf-page-numberer', desc: 'Stamp page numbers with a format, position and start number' },
  { name: 'PDF Bates Numberer', slug: 'pdf-bates-numberer', desc: 'Apply sequential Bates numbers with a custom prefix' },
  { name: 'PDF Page Size Report', slug: 'pdf-page-size-report', desc: 'Report page dimensions, orientation and mixed paper sizes' },
  { name: 'PDF Metadata Editor', slug: 'pdf-metadata-editor', desc: 'Edit title, author, subject and keywords' },
  { name: 'PDF Watermark Tool', slug: 'pdf-watermark', desc: 'Add a text or image watermark across pages' },
  { name: 'PDF Page Counter', slug: 'pdf-page-counter', desc: 'Count pages and read document details' },
  { name: 'PDF Blank Page Detector', slug: 'pdf-blank-page-detector', desc: 'Find pages with no visible content' },
  { name: 'PDF Page Comparison', slug: 'pdf-page-comparison', desc: 'Compare the text of two pages side by side' },
];

const FILE_TOOLS: DropSuggestion[] = [
  { name: 'Detect True File Type', slug: 'file-type-detector', desc: 'Verify the format from its magic bytes' },
  { name: 'Calculate File Hash', slug: 'file-hash-checker', desc: 'Create a SHA-256 checksum to compare file integrity' },
  { name: 'Check File Size', slug: 'file-size-checker', desc: 'Inspect exact bytes, units and file metadata' },
];

/**
 * Choose actionable tools for the dropped file(s).
 *
 * The detection decides the category; the file names do not. When several
 * PDFs are dropped together, the merger comes first so the whole batch can be
 * handed to it. `detections[0]` is the file shown in the dialog.
 */
export function buildDropSuggestions(detections: DroppedFileDetection[], files: DroppedFileInfo[]): DropSuggestion[] {
  const primary = detections[0];
  if (!primary) return FILE_TOOLS;
  const dedupe = (list: DropSuggestion[]) => {
    const seen = new Set<string>();
    return list.filter((item) => (seen.has(item.slug) ? false : (seen.add(item.slug), true)));
  };

  if (primary.kind === 'pdf') {
    const pdfCount = Math.max(1, detections.filter((item) => item.isPdf).length);
    const merge: DropSuggestion = pdfCount > 1
      ? { name: 'Merge PDFs', slug: 'pdf-merger', desc: `Combine the ${pdfCount} dropped PDFs into one file, in the order you choose` }
      : { name: 'Merge PDFs', slug: 'pdf-merger', desc: 'Combine this PDF with other PDF documents' };
    return dedupe([merge, ...PDF_TOOLS.filter((tool) => tool.slug !== 'pdf-merger'), ...FILE_TOOLS]);
  }

  if (primary.kind === 'image') {
    const ext = primary.extension;
    const mime = primary.detectedMime || primary.browserMime;
    const imageLabel = primary.inspection && primary.label !== 'Empty file' && primary.basis !== 'error' && primary.basis !== 'none'
      ? ` (${primary.label.replace(/ image$/i, '')})`
      : '';
    const supportsImageToPdf = mime === 'image/jpeg' || mime === 'image/png' || ext === 'jpg' || ext === 'jpeg' || ext === 'png';
    return dedupe([
      { name: `Compress Image${imageLabel}`, slug: 'image-compressor', desc: 'Reduce file size with an adjustable quality setting' },
      { name: 'Resize Image', slug: 'image-resizer', desc: 'Change pixel dimensions or scale' },
      ...(supportsImageToPdf ? [{ name: 'Convert Images to PDF', slug: 'jpg-to-pdf', desc: 'Place supported JPG and PNG images in a PDF' }] : []),
      ...FILE_TOOLS,
    ]);
  }

  if (primary.kind === 'json') {
    return dedupe([
      { name: 'Format & Beautify JSON', slug: 'json-formatter', desc: 'Pretty print with indentation' },
      { name: 'Minify JSON Payload', slug: 'json-minifier', desc: 'Remove whitespace for APIs' },
      { name: 'Convert JSON to CSV', slug: 'json-to-csv', desc: 'Export tabular spreadsheet' },
      { name: 'Validate JSON Syntax', slug: 'json-validator', desc: 'Detect exact error line numbers' },
      ...FILE_TOOLS,
    ]);
  }

  if (primary.kind === 'csv') {
    return dedupe([
      { name: 'View CSV Data', slug: 'csv-viewer', desc: 'Inspect rows and columns in a table' },
      { name: 'Convert CSV to JSON', slug: 'csv-to-json', desc: 'Convert tabular rows into structured JSON' },
      ...FILE_TOOLS,
    ]);
  }

  if (primary.kind === 'text') {
    return dedupe([
      { name: 'View as Text / JSON Tools', slug: 'json-formatter', desc: 'Format structured text if this file turns out to be JSON' },
      ...FILE_TOOLS,
    ]);
  }

  void files;
  return dedupe([...FILE_TOOLS]);
}

/** One-line explanation of how the type was detected, for the dialog. */
export function describeDetectionBasis(detection: DroppedFileDetection): string {
  if (detection.error) return `Header check failed (${detection.error}) — suggestions use the file name and browser type instead.`;
  if (detection.inspection?.detectedFormat === 'Empty file') return 'The file is empty (0 bytes), so there is no signature to detect.';
  switch (detection.basis) {
    case 'header': return 'Detected from the %PDF- header in the first bytes of the file.';
    case 'signature': return `Detected from the file’s binary signature (${detection.inspection?.signatureHex || 'magic bytes'}).`;
    case 'text': return 'Recognised with a text heuristic (readable text, not a binary signature).';
    case 'none': return 'No known signature matched these bytes.';
    default: return 'Detected from the file name and browser type.';
  }
}
