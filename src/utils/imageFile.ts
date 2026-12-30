/**
 * Shared image-file checks used by the image tools.
 *
 * File extensions and MIME types come from the operating system and can be
 * wrong. These helpers read the first bytes of the file so a renamed text file
 * is rejected before it reaches a decoder, and they share one cleanup-safe
 * ImageBitmap wrapper for the canvas tools.
 */

export type ImageKind = 'png' | 'jpeg' | 'webp' | 'gif' | 'bmp' | 'avif' | 'svg';

export const IMAGE_KIND_LABEL: Record<ImageKind, string> = {
  png: 'PNG',
  jpeg: 'JPG',
  webp: 'WebP',
  gif: 'GIF',
  bmp: 'BMP',
  avif: 'AVIF',
  svg: 'SVG',
};

const SVG_HEAD = /^(?:\uFEFF)?\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>]*>\s*)?<svg(?:\s|>)/i;

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...Array.from(bytes.subarray(start, Math.min(end, bytes.length))));
}

/**
 * Read the image format from magic bytes. SVG is text, so only an SVG root
 * near the start of the file is accepted. Returns null for everything else.
 */
export function sniffImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 24
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
    && ascii(bytes, 12, 16) === 'IHDR') {
    return 'png';
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'webp';
  if (bytes.length >= 10) {
    const head = ascii(bytes, 0, 6);
    if (head === 'GIF87a' || head === 'GIF89a') return 'gif';
  }
  if (bytes.length >= 14 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'bmp';
  if (bytes.length >= 16 && ascii(bytes, 4, 8) === 'ftyp') {
    const brands = ascii(bytes, 8, 32);
    if (/avif|avis/.test(brands)) return 'avif';
  }
  // SVG must not contain NUL bytes in its text header.
  if (bytes.length > 0 && bytes.subarray(0, Math.min(bytes.length, 4096)).includes(0)) return null;
  const text = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 4096)))
    .replace(/\0/g, '');
  if (SVG_HEAD.test(text)) return 'svg';
  return null;
}

export function labelsForKinds(kinds: readonly ImageKind[]): string {
  return kinds.map((kind) => IMAGE_KIND_LABEL[kind]).join(', ');
}

export function imageExtension(kind: ImageKind): string {
  return kind === 'jpeg' ? 'jpg' : kind;
}

export type ImageFileCheck =
  | { ok: true; kind: ImageKind }
  | { ok: false; error: string };

const DEFAULT_MAX_BYTES = 50 * 1024 * 1024;

/**
 * Validate an image upload by size and real file bytes. `allowed` defaults to
 * every format the canvas tools can read. MIME type and extension are never
 * trusted on their own.
 */
export async function validateImageFile(
  file: Blob & { name?: string },
  allowed?: readonly ImageKind[],
  maxBytes = DEFAULT_MAX_BYTES,
): Promise<ImageFileCheck> {
  const name = file.name ? `“${file.name}”` : 'This file';
  if (file.size === 0) return { ok: false, error: `${name} is empty. Choose an image file with content.` };
  if (file.size > maxBytes) {
    const limit = maxBytes >= 1024 * 1024
      ? `${Math.round((maxBytes / (1024 * 1024)) * 10) / 10} MB`
      : maxBytes >= 1024
        ? `${Math.round(maxBytes / 1024)} KB`
        : `${maxBytes} B`;
    return { ok: false, error: `${name} is larger than ${limit}. Choose a smaller image.` };
  }
  const accepted: readonly ImageKind[] = allowed && allowed.length > 0
    ? allowed
    : ['png', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'svg'];
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  } catch {
    return { ok: false, error: `${name} could not be read. Try choosing it again.` };
  }
  const kind = sniffImageKind(bytes);
  if (!kind) {
    return {
      ok: false,
      error: `${name} is not a supported image. Its contents do not match ${labelsForKinds(accepted)}.`,
    };
  }
  if (!accepted.includes(kind)) {
    return {
      ok: false,
      error: `${name} is ${IMAGE_KIND_LABEL[kind]}. This tool accepts ${labelsForKinds(accepted)}.`,
    };
  }
  return { ok: true, kind };
}

/**
 * Decode an image with ImageBitmap, run `work`, and always release the bitmap
 * afterwards, including when the work throws.
 */
export async function withImageBitmap<T>(
  source: Blob,
  work: (bitmap: ImageBitmap) => Promise<T>,
): Promise<T> {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('This browser cannot decode images for processing. Use a current Chrome, Edge, Firefox or Safari version.');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source);
  } catch {
    throw new Error('This image could not be decoded. The file may be damaged, or the browser does not support its format.');
  }
  try {
    return await work(bitmap);
  } finally {
    bitmap.close();
  }
}
