/**
 * Image metadata checks: PNG DPI writing, DPI reading and aspect ratio.
 * Run: npx tsx scripts/test-image-meta.ts
 */
import sharp from 'sharp';
import { aspectRatio, readImageDpi, withPngDpi } from '../src/utils/imageMeta';

let failures = 0;
const check = async (label: string, run: () => Promise<void> | void) => {
  try {
    await run();
    console.log('ok   ' + label);
  } catch (error) {
    failures += 1;
    console.error('FAIL ' + label + ': ' + (error as Error).message);
  }
};

const equal = (actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
};

const makePng = () => sharp({ create: { width: 40, height: 20, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 0.5 } } }).png().toBuffer();

await check('writes 300 DPI into a PNG that sharp can still read', async () => {
  const source = new Uint8Array(await makePng());
  const output = withPngDpi(source, 300);
  const meta = await sharp(Buffer.from(output)).metadata();
  equal([meta.format, meta.width, meta.height], ['png', 40, 20]);
  if (Math.round(meta.density ?? 0) !== 300) throw new Error(`sharp reports density ${meta.density}`);
});

await check('reads the DPI back from the PNG pHYs chunk', async () => {
  const output = withPngDpi(new Uint8Array(await makePng()), 150);
  const dpi = readImageDpi(output);
  equal(dpi, { x: 150, y: 150, source: 'PNG pHYs' });
});

await check('replaces an existing DPI value instead of adding a second one', async () => {
  const first = withPngDpi(new Uint8Array(await makePng()), 72);
  const second = withPngDpi(first, 600);
  const dpi = readImageDpi(second);
  equal(dpi, { x: 600, y: 600, source: 'PNG pHYs' });
  const text = Buffer.from(second).toString('latin1');
  equal(text.split('pHYs').length - 1, 1);
});

await check('reads DPI from a JPEG EXIF block', async () => {
  const jpeg = await sharp({ create: { width: 20, height: 10, channels: 3, background: { r: 1, g: 2, b: 3 } } })
    .jpeg()
    .withMetadata({ density: 200 })
    .toBuffer();
  const dpi = readImageDpi(new Uint8Array(jpeg));
  if (!dpi) throw new Error('no JPEG DPI found');
  if (dpi.source !== 'JPEG EXIF') throw new Error(`unexpected source ${dpi.source}`);
  if (Math.abs(dpi.x - 200) > 1) throw new Error(`expected about 200 DPI, got ${dpi.x}`);
});

await check('reports no DPI for a JPEG without a density header', async () => {
  const jpeg = await sharp({ create: { width: 10, height: 10, channels: 3, background: { r: 0, g: 0, b: 0 } } }).jpeg().toBuffer();
  equal(readImageDpi(new Uint8Array(jpeg)), null);
});

await check('aspect ratio is reduced and readable', () => {
  equal(aspectRatio(1920, 1080), '16:9');
  equal(aspectRatio(240, 160), '3:2');
  equal(aspectRatio(0, 10), 'unknown');
});

await check('refuses to write DPI into a non-PNG file', () => {
  let threw = false;
  try {
    withPngDpi(new Uint8Array([1, 2, 3, 4]), 300);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error('non-PNG input should throw');
});

if (failures > 0) {
  console.error(`\n${failures} image metadata check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: image DPI writing, DPI reading and aspect ratio behave as expected.');
