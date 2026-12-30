/**
 * Image file validation checks: real file signatures, renamed files, empty
 * files, size limits and SVG text sniffing.
 * Run: npx tsx scripts/test-image-file.ts
 */
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  IMAGE_KIND_LABEL,
  imageExtension,
  labelsForKinds,
  sniffImageKind,
  validateImageFile,
} from '../src/utils/imageFile';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('ok   ' + label);
};

const png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer());
const jpeg = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 0, g: 255, b: 0 } } }).jpeg().toBuffer());
const webp = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 0, g: 0, b: 255 } } }).webp().toBuffer());
const gif = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 10, g: 20, b: 30 } } }).gif().toBuffer());
const bmp = new Uint8Array(54);
bmp[0] = 0x42;
bmp[1] = 0x4d;
const avif = new Uint8Array(32);
avif.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 0); // ....ftypavif
const svg = new TextEncoder().encode('<?xml version="1.0"?>\n<!-- logo -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');

assert.equal(sniffImageKind(png), 'png');
assert.equal(sniffImageKind(jpeg), 'jpeg');
assert.equal(sniffImageKind(webp), 'webp');
assert.equal(sniffImageKind(gif), 'gif');
assert.equal(sniffImageKind(bmp), 'bmp');
assert.equal(sniffImageKind(avif), 'avif');
assert.equal(sniffImageKind(svg), 'svg');
assert.equal(sniffImageKind(new TextEncoder().encode('<html><body><svg></svg></body></html>')), null);
assert.equal(sniffImageKind(new TextEncoder().encode('<svg><script>alert(1)</script></svg>')) !== null, true, 'sanitizer handles script inside a real SVG later in the pipeline');
assert.equal(sniffImageKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), null, 'a PNG signature without a header chunk is not accepted');
assert.equal(sniffImageKind(new TextEncoder().encode('<svg')), null, 'an incomplete SVG tag is not accepted');
assert.equal(sniffImageKind(new Uint8Array(0)), null);
ok('sniffImageKind recognises PNG, JPEG, WebP, GIF, BMP, AVIF and SVG and rejects other data', true);

assert.equal(imageExtension('jpeg'), 'jpg');
assert.equal(imageExtension('png'), 'png');
assert.equal(labelsForKinds(['png', 'jpeg', 'webp']), 'PNG, JPG, WebP');
assert.equal(IMAGE_KIND_LABEL.avif, 'AVIF');
ok('labels and extensions are stable', true);

const makeFile = (bytes: Uint8Array, name: string, type: string) => new File([bytes as unknown as BlobPart], name, { type });

const fakePng = await validateImageFile(makeFile(new TextEncoder().encode('This is plain text, not a PNG.'), 'fake.png', 'image/png'));
assert.equal(fakePng.ok, false);
if (!fakePng.ok) assert.match(fakePng.error, /not a supported image/);
ok('a text file renamed to fake.png with an image/png MIME type is rejected by its bytes', true);

const fakeJpeg = await validateImageFile(makeFile(new TextEncoder().encode('This is plain text, not a JPEG.'), 'photo.jpg', 'image/jpeg'));
assert.equal(fakeJpeg.ok, false);
ok('a renamed fake JPEG is rejected too', true);

// Content wins over the file name: a GIF with a .jpg name is still read as GIF.
const disguisedGif = await validateImageFile(makeFile(gif, 'photo.jpg', 'image/jpeg'));
assert.deepEqual(disguisedGif, { ok: true, kind: 'gif' });
ok('a real GIF named photo.jpg is accepted as GIF by its bytes', true);

const realPng = await validateImageFile(makeFile(png, 'pixel.png', 'image/png'));
assert.deepEqual(realPng, { ok: true, kind: 'png' });
const realGif = await validateImageFile(makeFile(gif, 'anim.gif', 'image/gif'));
assert.deepEqual(realGif, { ok: true, kind: 'gif' });
const realSvg = await validateImageFile(makeFile(svg, 'logo.svg', 'image/svg+xml'));
assert.deepEqual(realSvg, { ok: true, kind: 'svg' });
ok('real PNG, GIF and SVG files pass validation', true);

const wrongType = await validateImageFile(makeFile(jpeg, 'photo.jpg', 'image/jpeg'), ['png', 'webp']);
assert.equal(wrongType.ok, false);
if (!wrongType.ok) {
  assert.match(wrongType.error, /is JPG/);
  assert.match(wrongType.error, /PNG, WebP/);
}
ok('an unsupported real format is refused with the accepted list', true);

const wrongMimeButRealPng = await validateImageFile(makeFile(png, 'mystery.bin', 'application/octet-stream'));
assert.deepEqual(wrongMimeButRealPng, { ok: true, kind: 'png' });
ok('a real PNG with a wrong extension and MIME type is accepted by its bytes', true);

const empty = await validateImageFile(makeFile(new Uint8Array(0), 'empty.png', 'image/png'));
assert.equal(empty.ok, false);
if (!empty.ok) assert.match(empty.error, /empty/);
ok('an empty upload is rejected with a clear message', true);

const oversized = await validateImageFile(makeFile(new Uint8Array(2048), 'big.png', 'image/png'), ['png'], 1024);
assert.equal(oversized.ok, false);
if (!oversized.ok) assert.match(oversized.error, /larger than 1 KB/);
ok('oversized images are rejected with the actual limit', true);

const svgWithScript = await validateImageFile(makeFile(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml'));
assert.deepEqual(svgWithScript, { ok: true, kind: 'svg' });
ok('SVG text is accepted as SVG here; the preview sanitizer remains responsible for script removal', true);

console.log(`\nPASS: ${checks} image file validation checks passed.`);
