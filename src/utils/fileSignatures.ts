import DOMPurify from 'dompurify';

/**
 * File signature (magic number) inspection used by the File Type Detector and
 * the File Studio intake check.
 *
 * The browser's `File.type` comes from the file extension (and can be empty or
 * wrong), so this module reads the first 512 bytes of the file and identifies
 * the real container from its signature. It never executes or uploads the file.
 * Text formats are recognised with clear heuristics and labelled as such: a
 * text heuristic is not a binary signature.
 */

export type SignatureCategory = 'image' | 'document' | 'archive' | 'audio' | 'video' | 'font' | 'executable' | 'text' | 'unknown';

export interface SignatureInspection {
  /** Human-readable format name, e.g. "PDF document". */
  detectedFormat: string;
  /** MIME type that matches the detected content (not the file name). */
  detectedMime: string;
  /** False when the file extension is known and belongs to a different format. */
  extensionMatch: boolean;
  /** False when the file is above the 100 MB client-side safety guard. */
  isValidSize: boolean;
  /** First problem worth showing, if any (kept for existing callers). */
  warning?: string;
  /** Every problem found (size guard, empty file, name/type mismatches). */
  warnings: string[];
  /** How the format was decided: binary signature, text heuristic, or nothing matched. */
  basis: 'signature' | 'text' | 'none';
  category: SignatureCategory;
  /** The magic bytes that decided the format, spaced uppercase hex ('' when none matched). */
  signatureHex: string;
  /** First 16 bytes of the file, spaced uppercase hex ('' for an empty file). */
  headerHex: string;
  /** First 16 bytes as printable ASCII, '.' for anything else. */
  headerText: string;
  /** Lower-case extension without the dot, or '' when the name has none. */
  extension: string;
  /** MIME type the browser reported for the File, or '' when it reported none. */
  browserMime: string;
  /** True when the browser-reported MIME agrees with the detected content (or made no claim). */
  mimeMatch: boolean;
  /** Extra context, e.g. that DOCX/XLSX/PPTX are ZIP containers underneath. */
  note?: string;
  /** Number of bytes read for the inspection. */
  bytesRead: number;
}

const MAX_SAFE_CLIENT_BYTES = 100 * 1024 * 1024; // 100 MB safety guard for browser memory
const HEADER_BYTES = 512;
const HEX_PREVIEW_BYTES = 16;

/** Magic bytes for every binary signature this module recognises (for display/tests). */
export const SIGNATURES = {
  png: '89 50 4E 47 0D 0A 1A 0A',
  jpeg: 'FF D8 FF',
  gif: '47 49 46 38',
  pdf: '25 50 44 46 2D',
  zip: '50 4B 03 04',
  ole: 'D0 CF 11 E0 A1 B1 1A E1',
  gzip: '1F 8B',
  '7z': '37 7A BC AF 27 1C',
  rar: '52 61 72 21 1A 07',
  xz: 'FD 37 7A 58 5A 00',
  zstd: '28 B5 2F FD',
  wasm: '00 61 73 6D',
  elf: '7F 45 4C 46',
  mp3: '49 44 33',
  flac: '66 4C 61 43',
  ogg: '4F 67 67 53',
  ebml: '1A 45 DF A3',
} as const;

function bytesToHex(bytes: Uint8Array, limit = bytes.length): string {
  return Array.from(bytes.slice(0, limit))
    .map((value) => value.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

function startsWithBytes(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((value, index) => bytes[index] === value);
}

/** Map of extension → MIME type the content must have for the name to agree. */
export const EXTENSION_MIMES: Record<string, string[]> = {
  png: ['image/png'], apng: ['image/png'],
  jpg: ['image/jpeg'], jpeg: ['image/jpeg'], jpe: ['image/jpeg'], jfif: ['image/jpeg'],
  gif: ['image/gif'], webp: ['image/webp'], bmp: ['image/bmp'], tif: ['image/tiff'], tiff: ['image/tiff'],
  ico: ['image/x-icon'], heic: ['image/heic'], heif: ['image/heic'], avif: ['image/avif'],
  pdf: ['application/pdf'],
  zip: ['application/zip'], gz: ['application/gzip'], tgz: ['application/gzip'], '7z': ['application/x-7z-compressed'],
  rar: ['application/vnd.rar'], bz2: ['application/x-bzip2'], xz: ['application/x-xz'], zst: ['application/zstd'],
  docx: ['application/zip'], xlsx: ['application/zip'], pptx: ['application/zip'], odt: ['application/zip'],
  ods: ['application/zip'], odp: ['application/zip'], epub: ['application/zip'], jar: ['application/zip'], apk: ['application/zip'],
  doc: ['application/x-ole-storage'], xls: ['application/x-ole-storage'], ppt: ['application/x-ole-storage'],
  msg: ['application/x-ole-storage'], msi: ['application/x-ole-storage'],
  wasm: ['application/wasm'], sqlite: ['application/vnd.sqlite3'], db: ['application/vnd.sqlite3'],
  mp3: ['audio/mpeg'], wav: ['audio/wav'], ogg: ['audio/ogg'], oga: ['audio/ogg'], opus: ['audio/ogg'],
  flac: ['audio/flac'], mid: ['audio/midi'], midi: ['audio/midi'], m4a: ['audio/mp4'],
  mp4: ['video/mp4'], m4v: ['video/mp4'], mov: ['video/quicktime'], webm: ['video/webm'], mkv: ['video/webm'], avi: ['video/x-msvideo'],
  woff: ['font/woff'], woff2: ['font/woff2'], ttf: ['font/sfnt'], otf: ['font/otf'],
  exe: ['application/vnd.microsoft.portable-executable'], dll: ['application/vnd.microsoft.portable-executable'],
  svg: ['image/svg+xml'], json: ['application/json'], html: ['text/html'], htm: ['text/html'], xml: ['application/xml'],
  txt: ['text/plain'], text: ['text/plain'], md: ['text/plain'], markdown: ['text/plain'], csv: ['text/plain'],
  tsv: ['text/plain'], log: ['text/plain'], ini: ['text/plain'], yml: ['text/plain'], yaml: ['text/plain'],
  toml: ['text/plain'], js: ['text/plain'], mjs: ['text/plain'], cjs: ['text/plain'], jsx: ['text/plain'], ts: ['text/plain'],
  tsx: ['text/plain'], css: ['text/plain'], scss: ['text/plain'], py: ['text/plain'], rb: ['text/plain'], go: ['text/plain'],
  rs: ['text/plain'], c: ['text/plain'], h: ['text/plain'], cpp: ['text/plain'], java: ['text/plain'], kt: ['text/plain'],
  sh: ['text/plain'], bat: ['text/plain'], sql: ['text/plain'], php: ['text/plain'], swift: ['text/plain'],
};

/** ZIPS whose inner layout matters more than the outer container name. */
const ZIP_BASED = new Set(['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'epub', 'jar', 'apk']);

/** Browser MIME types that mean "no useful claim" and therefore never conflict. */
function browserMimeMakesNoClaim(mime: string): boolean {
  return !mime || mime === 'application/octet-stream' || mime === 'application/unknown' || mime === 'binary/octet-stream';
}

/** True when the browser-reported MIME type is compatible with the detected content. */
export function mimeTypesAgree(detectedMime: string, browserMime: string): boolean {
  if (browserMimeMakesNoClaim(browserMime)) return true;
  if (detectedMime === browserMime) return true;
  const detectedText = detectedMime.startsWith('text/') || ['application/json', 'application/xml', 'image/svg+xml'].includes(detectedMime);
  const browserText = browserMime.startsWith('text/') || ['application/json', 'application/xml', 'image/svg+xml', 'text/json', 'application/javascript'].includes(browserMime);
  if (detectedText && browserText) return true;
  // The browser often labels Markdown/CSV as application/octet-stream or leaves them empty, already handled above.
  if (detectedMime === 'application/zip' && ['application/x-zip-compressed', 'application/x-zip', 'application/x-apk'].includes(browserMime)) return true;
  // ZIP-based documents are ZIP containers underneath, so a specific document MIME is compatible with the ZIP signature.
  if (detectedMime === 'application/zip' && /^application\/(vnd\.openxmlformats-officedocument\.|vnd\.oasis\.opendocument\.|epub\+zip$|java-archive$|vnd\.android\.package-archive$|x-zip-compressed$)/.test(browserMime)) return true;
  // Legacy Office files share the OLE compound-file container.
  if (detectedMime === 'application/x-ole-storage' && ['application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint', 'application/vnd.ms-installer', 'application/x-msi', 'application/x-msdownload'].includes(browserMime)) return true;
  return false;
}

/** True when the file extension is known and belongs to a different format than the detected content. */
export function extensionMatchesContent(extension: string, detectedMime: string): boolean {
  const allowed = EXTENSION_MIMES[extension.toLowerCase()];
  if (!allowed) return true; // Unknown or missing extension: the name makes no claim either way.
  return allowed.includes(detectedMime);
}

/** Text-only formats recognised by looking at readable text (never a binary signature). */
function classifyText(sample: string): { format: string; mime: string; category: SignatureCategory; note?: string } | null {
  const trimmed = sample.replace(/^\uFEFF/, '').trimStart();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('<!doctype html') || lower.startsWith('<html')) {
    return { format: 'HTML document (text)', mime: 'text/html', category: 'text' };
  }
  if (lower.startsWith('<?xml') || lower.startsWith('<svg')) {
    const isSvg = lower.startsWith('<svg') || /<svg[\s>]/.test(lower);
    return isSvg
      ? { format: 'SVG image (XML text)', mime: 'image/svg+xml', category: 'image' }
      : { format: 'XML document (text)', mime: 'application/xml', category: 'text' };
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return {
      format: 'JSON text', mime: 'application/json', category: 'text',
      note: 'Recognised from the first non-space character ({ or [), not from a binary signature.',
    };
  }
  return null;
}

/**
 * Inspects the first bytes of a file. Reads at most 512 bytes for the header
 * even for very large files; size alone is checked against the 100 MB guard.
 */
export async function inspectFileSignature(file: File): Promise<SignatureInspection> {
  const isValidSize = file.size <= MAX_SAFE_CLIENT_BYTES;
  const buffer = await file.slice(0, HEADER_BYTES).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const browserMime = (file.type || '').toLowerCase().split(';')[0].trim();
  const dot = file.name.lastIndexOf('.');
  const extension = dot > 0 || (dot === 0 && file.name.length > 1) ? file.name.slice(dot + 1).toLowerCase() : '';
  const hasBytes = bytes.length > 0;

  let detectedFormat = 'Unknown binary data';
  let detectedMime = 'application/octet-stream';
  let category: SignatureCategory = 'unknown';
  let basis: SignatureInspection['basis'] = 'none';
  let signatureHex = '';
  let note: string | undefined;

  const set = (format: string, mime: string, nextCategory: SignatureCategory, nextBasis: SignatureInspection['basis'], signature: string) => {
    detectedFormat = format;
    detectedMime = mime;
    category = nextCategory;
    basis = nextBasis;
    signatureHex = signature;
  };

  if (!hasBytes) {
    set('Empty file', 'application/x-empty', 'unknown', 'none', '');
  } else if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    set('PNG image', 'image/png', 'image', 'signature', bytesToHex(bytes, 8));
  } else if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    set('JPEG image', 'image/jpeg', 'image', 'signature', bytesToHex(bytes, 3));
  } else if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) {
    set('GIF image', 'image/gif', 'image', 'signature', bytesToHex(bytes, 6));
  } else if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') {
    set('WebP image', 'image/webp', 'image', 'signature', `${bytesToHex(bytes, 4)} … ${bytesToHex(bytes.slice(8, 12), 4)}`);
  } else if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WAVE') {
    set('WAV audio', 'audio/wav', 'audio', 'signature', `${bytesToHex(bytes, 4)} … ${bytesToHex(bytes.slice(8, 12), 4)}`);
  } else if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'AVI ') {
    set('AVI video', 'video/x-msvideo', 'video', 'signature', `${bytesToHex(bytes, 4)} … ${bytesToHex(bytes.slice(8, 12), 4)}`);
  } else if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    set('BMP image', 'image/bmp', 'image', 'signature', bytesToHex(bytes, 2));
  } else if (startsWithBytes(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWithBytes(bytes, [0x4d, 0x4d, 0x00, 0x2a])) {
    set('TIFF image', 'image/tiff', 'image', 'signature', bytesToHex(bytes, 4));
  } else if (startsWithBytes(bytes, [0x00, 0x00, 0x01, 0x00])) {
    set('ICO icon image', 'image/x-icon', 'image', 'signature', bytesToHex(bytes, 4));
  } else if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    set('PDF document', 'application/pdf', 'document', 'signature', bytesToHex(bytes, 5));
  } else if (startsWithBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    set('Legacy Office document or OLE container (DOC/XLS/PPT/MSI)', 'application/x-ole-storage', 'document', 'signature', bytesToHex(bytes, 8));
    note = 'DOC, XLS, PPT and MSI files share the OLE compound-file container. The exact document type is inside the container.';
  } else if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06) || (bytes[2] === 0x07 && bytes[3] === 0x08))) {
    set('ZIP container (ZIP, DOCX, XLSX, PPTX, JAR, APK, EPUB…)', 'application/zip', 'archive', 'signature', bytesToHex(bytes, 4));
    if (ZIP_BASED.has(extension)) {
      note = `.${extension} files are ZIP containers with a specific internal layout. The outer container is ZIP; this check does not open it.`;
    }
  } else if (startsWithBytes(bytes, [0x1f, 0x8b])) {
    set('GZIP compressed archive', 'application/gzip', 'archive', 'signature', bytesToHex(bytes, 2));
  } else if (startsWithBytes(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    set('7-Zip archive', 'application/x-7z-compressed', 'archive', 'signature', bytesToHex(bytes, 6));
  } else if (bytes.length >= 7 && ascii(bytes, 0, 5) === 'Rar!\x1a' && bytes[5] === 0x07) {
    set('RAR archive', 'application/vnd.rar', 'archive', 'signature', bytesToHex(bytes, 6));
  } else if (startsWithBytes(bytes, [0x42, 0x5a, 0x68])) {
    set('BZIP2 compressed archive', 'application/x-bzip2', 'archive', 'signature', bytesToHex(bytes, 3));
  } else if (startsWithBytes(bytes, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) {
    set('XZ compressed archive', 'application/x-xz', 'archive', 'signature', bytesToHex(bytes, 6));
  } else if (startsWithBytes(bytes, [0x28, 0xb5, 0x2f, 0xfd])) {
    set('Zstandard compressed archive', 'application/zstd', 'archive', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 16 && ascii(bytes, 0, 16) === 'SQLite format 3\x00') {
    set('SQLite database', 'application/vnd.sqlite3', 'document', 'signature', bytesToHex(bytes, 15));
  } else if (startsWithBytes(bytes, [0x00, 0x61, 0x73, 0x6d])) {
    set('WebAssembly module', 'application/wasm', 'executable', 'signature', bytesToHex(bytes, 4));
  } else if (startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    set('ELF executable or shared library', 'application/x-elf', 'executable', 'signature', bytesToHex(bytes, 4));
  } else if (startsWithBytes(bytes, [0x4d, 0x5a])) {
    set('Windows executable (PE) or DOS program', 'application/vnd.microsoft.portable-executable', 'executable', 'signature', bytesToHex(bytes, 2));
  } else if (startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xce]) || startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf]) || startsWithBytes(bytes, [0xce, 0xfa, 0xed, 0xfe]) || startsWithBytes(bytes, [0xcf, 0xfa, 0xed, 0xfe])) {
    set('Mach-O executable (macOS)', 'application/x-mach-binary', 'executable', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 3 && ascii(bytes, 0, 3) === 'ID3') {
    set('MP3 audio', 'audio/mpeg', 'audio', 'signature', bytesToHex(bytes, 3));
  } else if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2)) {
    set('MP3 audio', 'audio/mpeg', 'audio', 'signature', bytesToHex(bytes, 2));
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'fLaC') {
    set('FLAC audio', 'audio/flac', 'audio', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'OggS') {
    set('Ogg audio or video', 'audio/ogg', 'audio', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'MThd') {
    set('MIDI audio', 'audio/midi', 'audio', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp') {
    const brand = ascii(bytes, 8, 12);
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1' || brand === 'msf1' || brand === 'hevc') {
      set('HEIC / HEIF image', 'image/heic', 'image', 'signature', `${bytesToHex(bytes, 4)} … ftyp ${brand}`);
    } else if (brand === 'avif' || brand === 'avis') {
      set('AVIF image', 'image/avif', 'image', 'signature', `${bytesToHex(bytes, 4)} … ftyp ${brand}`);
    } else if (brand === 'M4A ') {
      set('M4A audio (MP4 container)', 'audio/mp4', 'audio', 'signature', `${bytesToHex(bytes, 4)} … ftyp ${brand}`);
    } else if (brand === 'qt  ') {
      set('QuickTime movie', 'video/quicktime', 'video', 'signature', `${bytesToHex(bytes, 4)} … ftyp ${brand}`);
    } else {
      set('MP4 video (ISO base media)', 'video/mp4', 'video', 'signature', `${bytesToHex(bytes, 4)} … ftyp ${brand}`);
      note = `The ftyp brand is "${brand.trim()}". MOV, M4A and HEIC files use the same container family.`;
    }
  } else if (startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    set('WebM or Matroska video (EBML)', 'video/webm', 'video', 'signature', bytesToHex(bytes, 4));
    note = 'WebM and MKV share the EBML container; both are reported as video/webm here.';
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'wOFF') {
    set('WOFF web font', 'font/woff', 'font', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'wOF2') {
    set('WOFF2 web font', 'font/woff2', 'font', 'signature', bytesToHex(bytes, 4));
  } else if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'OTTO') {
    set('OpenType font', 'font/otf', 'font', 'signature', bytesToHex(bytes, 4));
  } else if (startsWithBytes(bytes, [0x00, 0x01, 0x00, 0x00, 0x00])) {
    set('TrueType font', 'font/sfnt', 'font', 'signature', bytesToHex(bytes, 5));
  } else if (startsWithBytes(bytes, [0xef, 0xbb, 0xbf])) {
    // A UTF-8 byte order mark is a real signature; the text after it may still identify HTML, SVG, XML or JSON.
    const afterBom = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(3));
    const classified = classifyText(afterBom);
    if (classified && classified.mime !== 'text/plain') {
      // The BOM is a real signature, but HTML/SVG/XML/JSON itself is still decided by a text heuristic.
      set(classified.format, classified.mime, classified.category, 'text', bytesToHex(bytes, 3));
      note = classified.note
        ? `${classified.note} A UTF-8 byte order mark (EF BB BF) comes first.`
        : 'A UTF-8 byte order mark (EF BB BF) comes first; the text after it identifies the format.';
    } else {
      set('UTF-8 text (with byte order mark)', 'text/plain', 'text', 'signature', bytesToHex(bytes, 3));
    }
  } else if (startsWithBytes(bytes, [0xff, 0xfe]) || startsWithBytes(bytes, [0xfe, 0xff])) {
    set('UTF-16 text (with byte order mark)', 'text/plain', 'text', 'signature', bytesToHex(bytes, 2));
  } else {
    // No binary signature matched: decide whether this is readable text.
    const sample = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const controlCount = Array.from(sample).filter((char) => {
      const code = char.charCodeAt(0);
      return (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f;
    }).length;
    if (sample.length > 0 && controlCount / sample.length < 0.02) {
      const classified = classifyText(sample);
      if (classified) {
        set(classified.format, classified.mime, classified.category, 'text', '');
        note = classified.note;
      } else {
        set('Plain text', 'text/plain', 'text', 'text', '');
        note = 'No binary signature matched; the bytes are readable text (TXT, CSV, Markdown, code or similar).';
      }
    } else {
      set('Unknown binary data', 'application/octet-stream', 'unknown', 'none', '');
    }
  }

  const extensionMatch = extensionMatchesContent(extension, detectedMime);
  const mimeMatch = mimeTypesAgree(detectedMime, browserMime);

  const warnings: string[] = [];
  if (file.size === 0) warnings.push('This file is empty (0 bytes), so there is nothing to detect.');
  if (!isValidSize) warnings.push('This file is larger than 100 MB. Only its first bytes were inspected, and other tools on this page may refuse files that large.');
  if (!extensionMatch) {
    warnings.push(`The name ends in "${extension ? `.${extension}` : 'a dot'}" but the first bytes are ${detectedFormat.toLowerCase()} (${detectedMime}). The name and the content disagree.`);
  }
  if (!mimeMatch) {
    warnings.push(`The browser reported MIME type "${browserMime}", but the content looks like ${detectedFormat.toLowerCase()} (${detectedMime}).`);
  }

  const header = bytes.subarray(0, HEX_PREVIEW_BYTES);
  return {
    detectedFormat,
    detectedMime,
    extensionMatch,
    isValidSize,
    warning: warnings[0],
    warnings,
    basis,
    category,
    signatureHex,
    headerHex: bytesToHex(header),
    headerText: Array.from(header).map((value) => (value >= 0x20 && value <= 0x7e ? String.fromCharCode(value) : '.')).join(''),
    extension,
    browserMime,
    mimeMatch,
    note,
    bytesRead: bytes.length,
  };
}

export function sanitizeSvgContent(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus'],
  });
}
