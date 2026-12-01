import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.resolve('public');
const svgPath = path.join(publicDir, 'favicon.svg');
const svg = await fs.readFile(svgPath);

const png48 = await sharp(svg).resize(48, 48, { fit: 'contain' }).png().toBuffer();
await fs.writeFile(path.join(publicDir, 'favicon-48x48.png'), png48);

const png96 = await sharp(svg).resize(96, 96, { fit: 'contain' }).png().toBuffer();
await fs.writeFile(path.join(publicDir, 'favicon-96x96.png'), png96);

const apple = await sharp(svg).resize(180, 180, { fit: 'contain' }).png().toBuffer();
await fs.writeFile(path.join(publicDir, 'apple-touch-icon.png'), apple);

// ICO files may contain an embedded PNG image. The 48px image is used
// for modern browsers and gives Google a conventional /favicon.ico URL.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // icon type
header.writeUInt16LE(1, 4); // image count

const entry = Buffer.alloc(16);
entry.writeUInt8(48, 0); // width
entry.writeUInt8(48, 1); // height
entry.writeUInt8(0, 2); // palette
entry.writeUInt8(0, 3); // reserved
entry.writeUInt16LE(1, 4); // color planes
entry.writeUInt16LE(32, 6); // bits per pixel
entry.writeUInt32LE(png48.length, 8);
entry.writeUInt32LE(22, 12); // image offset: 6-byte header + 16-byte entry

await fs.writeFile(path.join(publicDir, 'favicon.ico'), Buffer.concat([header, entry, png48]));
console.log('Generated 48px, 96px, Apple Touch, and ICO favicons from public/favicon.svg');
