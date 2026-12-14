/**
 * Small, dependency-free image metadata helpers.
 * They read and write DPI values that browsers do not expose.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function isPng(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function writeUint32(target: Uint8Array, offset: number, value: number) {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

/** Build a PNG pHYs chunk that records the DPI value. */
function buildPhysChunk(dpi: number): Uint8Array {
  const perMetre = Math.max(1, Math.round(dpi / 0.0254));
  const chunk = new Uint8Array(21);
  writeUint32(chunk, 0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  writeUint32(chunk, 8, perMetre);
  writeUint32(chunk, 12, perMetre);
  chunk[16] = 1; // unit: metre
  writeUint32(chunk, 17, crc32(chunk.subarray(4, 17)));
  return chunk;
}

/**
 * Return a PNG with a pHYs chunk that records `dpi`.
 * An existing pHYs chunk is replaced so the value is not ambiguous.
 */
export function withPngDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  if (!isPng(bytes)) throw new Error('DPI metadata can only be written into PNG files.');
  if (!Number.isFinite(dpi) || dpi <= 0) throw new Error('DPI must be a number above zero.');

  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  let inserted = false;
  while (offset + 8 <= bytes.length) {
    const length = readUint32(bytes, offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const end = offset + 12 + length;
    if (end > bytes.length) throw new Error('This PNG file is damaged.');
    if (type !== 'pHYs') chunks.push(bytes.subarray(offset, end));
    if (type === 'IHDR' && !inserted) {
      chunks.push(buildPhysChunk(dpi));
      inserted = true;
    }
    offset = end;
    if (type === 'IEND') break;
  }
  if (!inserted) throw new Error('This PNG file has no header chunk.');

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  let position = 0;
  for (const chunk of chunks) {
    output.set(chunk, position);
    position += chunk.length;
  }
  return output;
}

export interface ImageDpi {
  x: number;
  y: number;
  source: 'PNG pHYs' | 'JPEG JFIF' | 'JPEG EXIF';
}

/** Read XResolution, YResolution and ResolutionUnit from an EXIF block. */
function readExifDpi(bytes: Uint8Array, start: number, length: number): ImageDpi | null {
  const end = Math.min(bytes.length, start + length);
  if (start + 8 > end) return null;
  const little = bytes[start] === 0x49 && bytes[start + 1] === 0x49;
  const read16 = (offset: number) => (little ? bytes[offset] | (bytes[offset + 1] << 8) : (bytes[offset] << 8) | bytes[offset + 1]);
  const read32 = (offset: number) => (little
    ? bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)
    : (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;

  const ifd = start + read32(start + 4);
  if (ifd + 2 > end) return null;
  const count = read16(ifd);
  let x: number | null = null;
  let y: number | null = null;
  let unit = 2;

  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > end) break;
    const tag = read16(entry);
    const type = read16(entry + 2);
    const valueOffset = read32(entry + 8);
    if (tag === 0x011a || tag === 0x011b) {
      if (type !== 5) continue;
      const rational = start + valueOffset;
      if (rational + 8 > end) continue;
      const numerator = read32(rational);
      const denominator = read32(rational + 4);
      if (!denominator) continue;
      const value = numerator / denominator;
      if (tag === 0x011a) x = value;
      else y = value;
    } else if (tag === 0x0128 && type === 3) {
      unit = read16(entry + 8);
    }
  }

  if (x === null || y === null) return null;
  const factor = unit === 3 ? 2.54 : 1;
  return { x: Math.round(x * factor), y: Math.round(y * factor), source: 'JPEG EXIF' };
}

/** Read the DPI stored in a PNG pHYs chunk or a JPEG JFIF header. */
export function readImageDpi(bytes: Uint8Array): ImageDpi | null {
  if (isPng(bytes)) {
    let offset = 8;
    while (offset + 8 <= bytes.length) {
      const length = readUint32(bytes, offset);
      const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
      if (type === 'pHYs' && length === 9) {
        const x = readUint32(bytes, offset + 8);
        const y = readUint32(bytes, offset + 12);
        const unit = bytes[offset + 16];
        if (unit === 1) {
          return { x: Math.round(x * 0.0254 * 10) / 10, y: Math.round(y * 0.0254 * 10) / 10, source: 'PNG pHYs' };
        }
        return null;
      }
      if (type === 'IEND') break;
      offset += 12 + length;
    }
    return null;
  }

  // JPEG: look for the JFIF APP0 segment.
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (marker === 0xe0 && bytes[offset + 4] === 0x4a && bytes[offset + 5] === 0x46 && bytes[offset + 6] === 0x49 && bytes[offset + 7] === 0x46) {
        const units = bytes[offset + 11];
        const x = (bytes[offset + 12] << 8) | bytes[offset + 13];
        const y = (bytes[offset + 14] << 8) | bytes[offset + 15];
        if (units === 1) return { x, y, source: 'JPEG JFIF' };
        if (units === 2) return { x: Math.round(x * 2.54), y: Math.round(y * 2.54), source: 'JPEG JFIF' };
        return null;
      }
      if (marker === 0xe1 && length > 8 && String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)) === 'Exif') {
        const exif = readExifDpi(bytes, offset + 10, length - 8);
        if (exif) return exif;
      }
      if (marker === 0xda) break;
      offset += 2 + length;
    }
  }
  return null;
}

/** Greatest common divisor, used for a readable aspect ratio. */
export function aspectRatio(width: number, height: number): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 'unknown';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(width), Math.round(height));
  const w = Math.round(width) / divisor;
  const h = Math.round(height) / divisor;
  return w > 50 || h > 50 ? (width / height).toFixed(3) + ':1' : `${w}:${h}`;
}
