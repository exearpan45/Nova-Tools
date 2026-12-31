import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.resolve('public');
const svgPath = path.join(publicDir, 'nova-brand.svg');
const svg = await fs.readFile(svgPath);

// One source of truth: app logo, favicon, PWA icons and social preview.
await fs.writeFile(path.join(publicDir, 'favicon.svg'), svg);

for (const size of [16, 32, 48, 96, 180, 192, 512]) {
  const png = await sharp(svg).resize(size, size, { fit: 'contain' }).png().toBuffer();
  const filename = size === 180 ? 'apple-touch-icon.png'
    : size === 192 ? 'pwa-192x192.png'
    : size === 512 ? 'pwa-512x512.png'
    : `favicon-${size}x${size}.png`;
  await fs.writeFile(path.join(publicDir, filename), png);
}

// Pure Light social preview built from the canonical light brand asset.
const socialLogo = await sharp(svg).resize(168, 168, { fit: 'contain' }).png().toBuffer();
const socialSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630"><stop stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F5F7FB"/><stop offset="1" stop-color="#EEF1FF"/></linearGradient>
  <radialGradient id="glowA" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1078 70) rotate(135) scale(360)"><stop stop-color="#8B5CF6" stop-opacity=".24"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowB" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(96 590) rotate(-45) scale(330)"><stop stop-color="#38A6E8" stop-opacity=".2"/><stop offset="1" stop-color="#38A6E8" stop-opacity="0"/></radialGradient>
  <linearGradient id="rule" x1="0" y1="0" x2="1200" y2="0"><stop stop-color="#5B5FEF" stop-opacity="0"/><stop offset=".5" stop-color="#5B5FEF" stop-opacity=".5"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<rect width="1200" height="630" fill="url(#glowA)"/>
<rect width="1200" height="630" fill="url(#glowB)"/>
<rect x="44" y="44" width="1112" height="542" rx="44" fill="#FFFFFF" fill-opacity=".72" stroke="#FFFFFF" stroke-width="2"/>
<rect x="44" y="44" width="1112" height="542" rx="44" fill="none" stroke="#DDE2F2" stroke-opacity=".9"/>
<image href="data:image/png;base64,${socialLogo.toString('base64')}" x="516" y="82" width="168" height="168" preserveAspectRatio="xMidYMid meet"/>
<text x="600" y="342" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="82" font-weight="800" letter-spacing="3" fill="#171923">NOVA<tspan dx="22" font-size="36" font-weight="600" letter-spacing="8" fill="#687083">TOOLS</tspan></text>
<text x="600" y="408" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="30" font-weight="500" fill="#475063">Clear tools. Calm workspace. Real results.</text>
<rect x="330" y="452" width="540" height="1.5" fill="url(#rule)"/>
<text x="600" y="502" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="22" font-weight="600" letter-spacing="2.5" fill="#687083">IMAGES · PDFS · TEXT · DATA · CODE · FOCUS</text>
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

console.log('Generated all browser, PWA and social assets from public/nova-brand.svg.');
