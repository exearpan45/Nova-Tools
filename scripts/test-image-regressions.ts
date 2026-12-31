/**
 * Regression checks for image tool fixes:
 * - Color Palette Generator must not overflow channel 255.
 * - SVG Viewer sanitization must request TrustedHTML under the production CSP.
 * Run: npx tsx scripts/test-image-regressions.ts
 */
import assert from 'node:assert/strict';
import { getImageTargetBytes, searchImageCompression } from '../src/utils/imageCompression';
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

// Adaptive target-size compression search (used by the Image Compressor).
type MockCandidate = { size: number; quality: number };
const makeMockEncoder = (sizeFor: (width: number, height: number, quality: number) => number) => {
  const state = { calls: 0 };
  const encode = async (width: number, height: number, quality: number): Promise<MockCandidate> => {
    state.calls += 1;
    return { size: Math.round(sizeFor(width, height, quality)), quality };
  };
  return { encode, state };
};
const baseSearch = { targetWidth: 1000, targetHeight: 1000, baseQuality: 0.8, canAdjustQuality: true };

const qualityEncoder = makeMockEncoder((w, h, q) => (w * h * q) / 100 + 500);
const qualitySearch = await searchImageCompression({ ...baseSearch, targetBytes: 3000, encode: qualityEncoder.encode });
if (!qualitySearch) throw new Error('expected a compression result for target 3000');
ok('compression search keeps full resolution when quality reduction can meet the target', qualitySearch.targetReached && qualitySearch.width === 1000 && qualitySearch.height === 1000 && qualitySearch.scale === 1);
ok('compression search returns a candidate at or below the target', qualitySearch.best.size <= 3000);
ok('compression search finds the highest fitting quality within 4 probes (0.231, 2810 bytes)', qualitySearch.quality === 0.231 && qualitySearch.best.size === 2810);
ok('quality search is bounded: 1 base + 1 floor + 4 probes = 6 encodes at one scale', qualitySearch.attempts === 6 && qualitySearch.scalesTried === 1 && qualityEncoder.state.calls === 6);

const scaleEncoder = makeMockEncoder((w, h, q) => (w * h * q) / 100 + 500);
const scaleSearch = await searchImageCompression({ ...baseSearch, targetBytes: 1000, encode: scaleEncoder.encode });
if (!scaleSearch) throw new Error('expected a downscaled compression result for target 1000');
ok('compression search downscales only when quality alone cannot reach the target (scale 0.46)', scaleSearch.targetReached && scaleSearch.scale === 0.46 && scaleSearch.width === 460 && scaleSearch.height === 460);
ok('downscaled result is at or below the target and keeps the best quality at that scale (0.231, 989 bytes)', scaleSearch.best.size === 989 && scaleSearch.quality === 0.231);
ok('downscaled fallback tried three failing scales (2 probes each) then 6 encodes at the fitting scale', scaleSearch.attempts === 12 && scaleSearch.scalesTried === 4 && scaleEncoder.state.calls === 12);

const floorEncoder = makeMockEncoder((w, h, q) => (w * h * q) / 100 + 500);
const floorSearch = await searchImageCompression({ ...baseSearch, targetBytes: 2000, encode: floorEncoder.encode });
if (!floorSearch) throw new Error('expected a result at the exact quality-floor target');
ok('quality floor is accepted when it lands exactly on the target', floorSearch.targetReached && floorSearch.quality === 0.15 && floorSearch.best.size === 2000);

const unreachableEncoder = makeMockEncoder((w, h, q) => (w * h * q) / 100 + 500);
const unreachableSearch = await searchImageCompression({ ...baseSearch, targetBytes: 100, encode: unreachableEncoder.encode });
if (!unreachableSearch) throw new Error('expected the smallest candidate when the target is unreachable');
ok('unreachable target returns the smallest candidate without claiming success', !unreachableSearch.targetReached && unreachableSearch.width === 320 && unreachableSearch.height === 320 && unreachableSearch.best.size === 654);
ok('unreachable search is bounded to base + floor probes on all five scales (10 encodes)', unreachableSearch.attempts === 10 && unreachableSearch.scalesTried === 5 && unreachableEncoder.state.calls === 10);

const losslessEncoder = makeMockEncoder((w, h) => w * h + 100);
const losslessSearch = await searchImageCompression({ ...baseSearch, canAdjustQuality: false, targetBytes: 200000, encode: losslessEncoder.encode });
if (!losslessSearch) throw new Error('expected a lossless downscale result');
ok('lossless (PNG) search never varies quality and encodes once per scale', losslessSearch.targetReached && losslessSearch.scale === 0.32 && losslessSearch.quality === 0.8 && losslessSearch.attempts === 5 && losslessSearch.scalesTried === 5 && losslessEncoder.state.calls === 5);

const instantEncoder = makeMockEncoder((w, h) => w * h + 100);
const instantSearch = await searchImageCompression({ ...baseSearch, targetBytes: 2000000, encode: instantEncoder.encode });
if (!instantSearch) throw new Error('expected an immediate base-quality result');
ok('a base-quality candidate that already fits is returned after one encode', instantSearch.targetReached && instantSearch.attempts === 1 && instantSearch.scalesTried === 1 && instantSearch.quality === 0.8 && instantSearch.scale === 1);

const nullSearch = await searchImageCompression({ ...baseSearch, targetBytes: 1000, encode: async () => null });
ok('search returns null when the encoder never produces a usable candidate', nullSearch === null);
let invalidTargetCalls = 0;
const invalidTargetSearch = await searchImageCompression({
  ...baseSearch,
  targetBytes: 0,
  encode: async () => {
    invalidTargetCalls += 1;
    return { size: 1 };
  },
});
ok('search rejects a non-positive target without calling the encoder', invalidTargetSearch === null && invalidTargetCalls === 0);

console.log(`\nPASS: ${checks} image regression checks passed.`);
