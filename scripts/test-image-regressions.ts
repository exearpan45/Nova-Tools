/**
 * Regression checks for image tool fixes:
 * - Color Palette Generator must not overflow channel 255.
 * - SVG Viewer sanitization must request TrustedHTML under the production CSP.
 * Run: npx tsx scripts/test-image-regressions.ts
 */
import assert from 'node:assert/strict';
import { getImageTargetBytes } from '../src/utils/imageCompression';
import {
  extractPaletteFromImageData,
  paletteColorFromRgb,
  quantizePaletteChannel,
  rgbToHex,
} from '../src/utils/imagePalette';
import {
  SVG_PREVIEW_SANITIZE_OPTIONS,
  sanitizeSvgPreview,
} from '../src/utils/safeHtml';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('ok   ' + label);
};

console.log('Image regression tests');

assert.equal(getImageTargetBytes('', 'KB'), null, 'empty target input remains empty while editing');
assert.equal(getImageTargetBytes('1', 'KB'), 1024, 'a one-kilobyte target is accepted');
assert.equal(getImageTargetBytes('100', 'KB'), 102400, 'a 100-kilobyte target is accepted');
assert.equal(getImageTargetBytes('0.5', 'MB'), 524288, 'decimal megabyte targets are accepted');
assert.equal(getImageTargetBytes('0', 'KB'), null, 'zero is not a valid compression target');
assert.equal(getImageTargetBytes('abc', 'KB'), null, 'non-numeric targets are rejected');
checks += 6;
console.log('ok   target-size input accepts clearing, whole values and decimals without coercing keystrokes');

for (let value = 0; value <= 255; value += 1) {
  const quantized = quantizePaletteChannel(value);
  assert.ok(
    Number.isInteger(quantized) && quantized >= 0 && quantized <= 255,
    `quantizePaletteChannel(${value}) returned ${quantized}`,
  );
}
ok('quantizePaletteChannel never returns a value above 255 or below 0', true);
ok('channel 255 stays 255', quantizePaletteChannel(255) === 255);
ok('channel 0 stays 0', quantizePaletteChannel(0) === 0);
ok('ordinary channels still quantize by 32', quantizePaletteChannel(40) === 32 && quantizePaletteChannel(90) === 96 && quantizePaletteChannel(200) === 192);

ok('pure red maps to #ff0000', paletteColorFromRgb(255, 0, 0) === '#ff0000');
ok('pure blue maps to #0000ff', paletteColorFromRgb(0, 0, 255) === '#0000ff');
ok('white maps to #ffffff', paletteColorFromRgb(255, 255, 255) === '#ffffff');
ok('mid blue maps to #2060c0', paletteColorFromRgb(40, 90, 200) === '#2060c0');

for (const [r, g, b] of [[0, 0, 0], [255, 255, 255], [255, 0, 0], [0, 255, 0], [0, 0, 255], [15, 16, 17], [239, 240, 241]]) {
  const hex = paletteColorFromRgb(r, g, b);
  assert.match(hex, /^#[0-9a-f]{6}$/, `rgb(${r},${g},${b}) produced ${hex}`);
  assert.ok(!hex.includes('256'), 'hex channels must not overflow');
}
ok('every sampled channel range produces a valid 6-digit hex color', true);
ok('rgbToHex clamps out-of-range values', rgbToHex(300, -10, 255) === '#ff00ff');

const width = 100;
const height = 100;
const pixels = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const i = (y * width + x) * 4;
    const left = x < width / 2;
    pixels[i] = left ? 255 : 0;
    pixels[i + 1] = 0;
    pixels[i + 2] = left ? 0 : 255;
    pixels[i + 3] = 255;
  }
}
const palette = extractPaletteFromImageData(pixels, 4);
ok('red/blue image extracts two colors', palette.length === 2);
ok('red/blue palette contains #ff0000 and #0000ff', palette.includes('#ff0000') && palette.includes('#0000ff'));
ok('red/blue palette does not contain black or overflow colors', !palette.includes('#000000') && !palette.includes('#000100'));

ok('SVG preview sanitizer requests TrustedHTML', SVG_PREVIEW_SANITIZE_OPTIONS.RETURN_TRUSTED_TYPE === true);
ok('SVG preview keeps SVG profile and filters', SVG_PREVIEW_SANITIZE_OPTIONS.USE_PROFILES.svg === true && SVG_PREVIEW_SANITIZE_OPTIONS.USE_PROFILES.svgFilters === true);
ok('SVG preview allows the use tag', SVG_PREVIEW_SANITIZE_OPTIONS.ADD_TAGS.includes('use'));

const fakeTrustedHtml = { __trustedHtml: true };
let receivedConfig: typeof SVG_PREVIEW_SANITIZE_OPTIONS | undefined;
let receivedInput = '';
const sanitized = sanitizeSvgPreview('<svg><script>alert(1)</script><circle r="4"/></svg>', (dirty, config) => {
  receivedInput = dirty;
  receivedConfig = config;
  return fakeTrustedHtml;
});
ok('SVG preview calls the sanitizer with the source markup', receivedInput.includes('<svg>'));
ok('SVG preview passes the TrustedHTML option to the sanitizer', receivedConfig?.RETURN_TRUSTED_TYPE === true);
ok('SVG preview returns the sanitizer output unchanged (TrustedHTML in the browser)', sanitized === (fakeTrustedHtml as unknown as string));

console.log(`\nPASS: ${checks} image regression checks passed.`);
