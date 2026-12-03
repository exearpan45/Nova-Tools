import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.resolve('public');
const svgPath = path.join(publicDir, 'favicon.svg');
const svg = await fs.readFile(svgPath);

// Generate every raster brand asset from the single approved orbital-N SVG.
// This prevents old, manually maintained icons from reappearing after builds.
for (const size of [16, 32, 48, 96, 180, 192, 512]) {
  const png = await sharp(svg).resize(size, size, { fit: 'contain' }).png().toBuffer();
  const filename = size === 180 ? 'apple-touch-icon.png'
    : size === 192 ? 'pwa-192x192.png'
    : size === 512 ? 'pwa-512x512.png'
    : `favicon-${size}x${size}.png`;
  await fs.writeFile(path.join(publicDir, filename), png);
}

// Create a fresh 1200x630 social preview using the same current brand mark.
const socialSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630"><stop stop-color="#080D1C"/><stop offset="1" stop-color="#171735"/></linearGradient>
  <linearGradient id="brand" x1="350" y1="250" x2="850" y2="400"><stop stop-color="#72f0f2"/><stop offset=".55" stop-color="#8b83ff"/><stop offset="1" stop-color="#d99bff"/></linearGradient>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<circle cx="1030" cy="80" r="300" fill="#7257d8" opacity=".12"/>
<circle cx="130" cy="590" r="280" fill="#20c5d6" opacity=".10"/>
<rect x="520" y="76" width="160" height="160" rx="42" fill="#101426" stroke="#ffffff" stroke-opacity=".12"/>
<g transform="translate(520 76) scale(.3125)">
  <path d="M117 384V133c0-20 25-29 38-14l202 231c14 15 39 6 39-14V128" stroke="url(#brand)" stroke-width="66" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M96 421C188 443 328 400 416 91" stroke="#42d8e8" stroke-width="19" stroke-linecap="round" fill="none"/>
  <circle cx="411" cy="91" r="31" fill="#b9f7ff"/>
</g>
<text x="600" y="340" text-anchor="middle" font-family="Arial,sans-serif" font-size="76" font-weight="800" fill="#ffffff">NOVA <tspan fill="url(#brand)">TOOLS</tspan></text>
<text x="600" y="414" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#c5c8dc">Simple tools. Done well.</text>
<text x="600" y="480" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" fill="#8f96b2">Free, fast tools for everyday tasks</text>
</svg>`);
await sharp(socialSvg).png().toFile(path.join(publicDir, 'og-image.png'));

// ICO with an embedded 48px PNG for broad browser compatibility.
const png48 = await sharp(svg).resize(48, 48, { fit: 'contain' }).png().toBuffer();
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry.writeUInt8(48, 0);
entry.writeUInt8(48, 1);
entry.writeUInt8(0, 2);
entry.writeUInt8(0, 3);
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(png48.length, 8);
entry.writeUInt32LE(22, 12);
await fs.writeFile(path.join(publicDir, 'favicon.ico'), Buffer.concat([header, entry, png48]));

console.log('Generated 16/32/48/96px favicons, Apple Touch, 192/512px PWA icons, ICO, and 1200x630 Open Graph PNG from the canonical NOVA logo.');
