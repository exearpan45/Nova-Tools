/**
 * Node tests for the three local file utilities:
 *   src/utils/fileInspectors.ts  – Web Crypto digests, expected-digest parsing, size units
 *   src/utils/fileSignatures.ts  – magic-byte inspection, MIME/extension mismatch rules
 *
 * Digests are cross-checked against Node's own `crypto.createHash`, so a wrong
 * Web Crypto call or a wrong hex conversion fails here. Signature tests use
 * real header bytes wrapped in `File` objects, the same API the browser uses.
 *
 * Run: npx tsx scripts/test-file-tools.ts
 */
import { createHash, randomBytes } from 'node:crypto';
import {
  DEFAULT_DIGEST_KEYS, DIGEST_ALGORITHMS, canUseWebCrypto, computeDigest, digestLabel, digestsMatch,
  diskBlocks, formatBytesExact, formatDuration, humanSize, parseExpectedDigest, sizeUnits, toHex,
  transferEstimates, TRANSFER_TIERS,
} from '../src/utils/fileInspectors';
import {
  EXTENSION_MIMES, SIGNATURES, extensionMatchesContent, inspectFileSignature, mimeTypesAgree,
} from '../src/utils/fileSignatures';
import type { DigestId } from '../src/utils/fileInspectors';

let failures = 0;
let checks = 0;

function check(name: string, ok: boolean, detail = ''): void {
  checks += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
}

function buf(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function makeFile(parts: (Uint8Array | string)[], name: string, type = ''): File {
  return new File(parts as unknown as BlobPart[], name, { type });
}

const ascii = (text: string) => new TextEncoder().encode(text);
const nodeHash = (algorithm: string, data: Uint8Array) => createHash(algorithm).update(data).digest('hex');

const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01]);
const PDF_BYTES = ascii('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');

async function main(): Promise<void> {
  /* ---------------------------------------------------------------- */
  /* Web Crypto digests                                                */
  /* ---------------------------------------------------------------- */
  check('Web Crypto is available in this Node runtime', canUseWebCrypto());

  const vectors: { id: DigestId; node: string; abc: string }[] = [
    { id: 'SHA-256', node: 'sha256', abc: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' },
    { id: 'SHA-1', node: 'sha1', abc: 'a9993e364706816aba3e25717850c26c9cd0d89d' },
    { id: 'SHA-384', node: 'sha384', abc: 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7' },
    { id: 'SHA-512', node: 'sha512', abc: 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f' },
  ];
  for (const vector of vectors) {
    const hex = await computeDigest(vector.id, buf(ascii('abc')));
    check(`${vector.id} of "abc" matches the published test vector`, hex === vector.abc, hex.slice(0, 16) + '…');
    check(`${vector.id} hex is lower-case with ${vector.abc.length} characters`, /^[0-9a-f]+$/.test(hex) && hex.length === vector.abc.length);
  }

  // Multi-block data (1 MiB random) against Node's own implementation.
  const big = new Uint8Array(randomBytes(1024 * 1024 + 17));
  for (const vector of vectors) {
    const hex = await computeDigest(vector.id, buf(big));
    check(`${vector.id} of 1 MiB of random bytes matches Node crypto.createHash`, hex === nodeHash(vector.node, big), hex.slice(0, 16) + '…');
  }

  check('computeDigest of an empty buffer matches Node for SHA-256', (await computeDigest('SHA-256', new ArrayBuffer(0))) === nodeHash('sha256', new Uint8Array(0)));
  check('toHex converts bytes to padded lower-case hex', toHex(new Uint8Array([0, 1, 15, 16, 255])) === '00010f10ff' && toHex(new Uint8Array([0xab]).buffer) === 'ab');

  check('DIGEST_ALGORITHMS lists SHA-256, SHA-1, SHA-384 and SHA-512 in that order',
    DIGEST_ALGORITHMS.map((item) => item.id).join(',') === 'SHA-256,SHA-1,SHA-384,SHA-512');
  check('default algorithms are SHA-256 and SHA-1 only (SHA-384/512 are opt-in)',
    DEFAULT_DIGEST_KEYS.join(',') === 'sha256,sha1' && DIGEST_ALGORITHMS.filter((item) => item.defaultOn).length === 2);
  check('canonical labels are "SHA-256 (Standard)" and "SHA-1 (Legacy)"', digestLabel('SHA-256') === 'SHA-256 (Standard)' && digestLabel('SHA-1') === 'SHA-1 (Legacy)');
  check('hex lengths are 64, 40, 96 and 128', DIGEST_ALGORITHMS.map((item) => item.hexLength).join(',') === '64,40,96,128');
  check('only SHA-1 is flagged as legacy', DIGEST_ALGORITHMS.filter((item) => item.legacy).map((item) => item.id).join(',') === 'SHA-1');

  /* ---------------------------------------------------------------- */
  /* Expected digest parsing and comparison                            */
  /* ---------------------------------------------------------------- */
  const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const parsedUpper = parseExpectedDigest(`  SHA256: ${sha256.toUpperCase().replace(/(.{8})/g, '$1 ')}  `);
  check('parseExpectedDigest accepts upper case, spaces and a "SHA256:" prefix',
    parsedUpper.ok && parsedUpper.hex === sha256 && parsedUpper.algorithm === 'SHA-256' && parsedUpper.hexLength === 64, JSON.stringify(parsedUpper).slice(0, 90));
  const parsedColons = parseExpectedDigest(sha256.replace(/(.{2})/g, '$1:').replace(/:$/, ''));
  check('parseExpectedDigest accepts colon-separated bytes', parsedColons.ok && parsedColons.hex === sha256);
  const parsedDashes = parseExpectedDigest(sha256.replace(/(.{8})/g, '$1-').replace(/-$/, ''));
  check('parseExpectedDigest accepts dash-separated groups', parsedDashes.ok && parsedDashes.hex === sha256);
  const parsedSha1 = parseExpectedDigest('a9993e364706816aba3e25717850c26c9cd0d89d');
  check('a 40-character digest is inferred as SHA-1', parsedSha1.ok && parsedSha1.algorithm === 'SHA-1' && parsedSha1.hexLength === 40);
  const parsed384 = parseExpectedDigest('cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
  check('a 96-character digest is inferred as SHA-384', parsed384.ok && parsed384.algorithm === 'SHA-384');
  const parsed512 = parseExpectedDigest('ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
  check('a 128-character digest is inferred as SHA-512', parsed512.ok && parsed512.algorithm === 'SHA-512');

  const emptyParsed = parseExpectedDigest('   ');
  check('an empty expected hash is reported as empty', !emptyParsed.ok && emptyParsed.reason === 'empty');
  const badChars = parseExpectedDigest('zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz');
  check('non-hex characters are rejected with a clear message', !badChars.ok && badChars.reason === 'chars' && /hex characters/i.test(badChars.message));
  const badLength = parseExpectedDigest(sha256.slice(0, 63));
  check('a 63-character digest is rejected and the message states the allowed lengths and the actual count',
    !badLength.ok && badLength.reason === 'length' && badLength.message.includes('63') && badLength.message.includes('40 (SHA-1)') && badLength.message.includes('64 (SHA-256)') && badLength.message.includes('96 (SHA-384)') && badLength.message.includes('128 (SHA-512)'));

  check('digestsMatch is true for identical digests', digestsMatch(sha256, sha256));
  check('digestsMatch ignores case', digestsMatch(sha256.toUpperCase(), sha256));
  check('digestsMatch is false when only the last character differs', !digestsMatch(sha256.slice(0, 63) + (sha256.endsWith('d') ? 'e' : 'd'), sha256));
  check('digestsMatch is false for different lengths or empty input', !digestsMatch(sha256.slice(0, 40), sha256) && !digestsMatch('', ''));

  /* ---------------------------------------------------------------- */
  /* Size formatting                                                   */
  /* ---------------------------------------------------------------- */
  check('formatBytesExact: 0 B, 1023 B, 1.00 KB, 1.50 KB, 1.00 MB, 1.00 GB',
    formatBytesExact(0) === '0 B' && formatBytesExact(1023) === '1023 B' && formatBytesExact(1024) === '1.00 KB'
    && formatBytesExact(1536) === '1.50 KB' && formatBytesExact(1048576) === '1.00 MB' && formatBytesExact(1073741824) === '1.00 GB',
    [0, 1023, 1024, 1536, 1048576, 1073741824].map(formatBytesExact).join(' | '));
  check('formatBytesExact returns a dash for negative or non-finite input', formatBytesExact(-1) === '—' && formatBytesExact(Number.NaN) === '—');
  check('humanSize uses decimal units with one decimal place: 999 B, 1.0 KB, 1.5 MB, 1.0 GB',
    humanSize(999) === '999 B' && humanSize(1000) === '1.0 KB' && humanSize(1536000) === '1.5 MB' && humanSize(1e9) === '1.0 GB',
    [999, 1000, 1536000, 1e9].map(humanSize).join(' | '));

  const units = sizeUnits(1536000);
  const unit = (name: string) => units.find((row) => row.unit === name);
  check('sizeUnits returns six rows: KB, MB, GB then KiB, MiB, GiB',
    units.map((row) => row.unit).join(',') === 'KB,MB,GB,KiB,MiB,GiB');
  check('sizeUnits decimal rows are 1,536 KB, 1.536 MB and 0.001536 GB for 1,536,000 bytes',
    unit('KB')?.value === '1,536' && unit('MB')?.value === '1.536' && unit('GB')?.value === '0.001536',
    `${unit('KB')?.value} | ${unit('MB')?.value} | ${unit('GB')?.value}`);
  check('sizeUnits binary rows are 1,500 KiB, 1.465 MiB and 0.001431 GiB for 1,536,000 bytes',
    unit('KiB')?.value === '1,500' && unit('MiB')?.value === '1.465' && unit('GiB')?.value === '0.001431',
    `${unit('KiB')?.value} | ${unit('MiB')?.value} | ${unit('GiB')?.value}`);
  check('sizeUnits labels the decimal and binary systems distinctly',
    units.filter((row) => row.system === 'Decimal (1,000)').length === 3 && units.filter((row) => row.system === 'Binary (1,024)').length === 3);
  check('sizeUnits shows zero for zero bytes and does not produce NaN for negative input', sizeUnits(0).every((row) => row.value === '0') && sizeUnits(-5).every((row) => row.value === '0'));

  /* ---------------------------------------------------------------- */
  /* Transfer estimates and disk blocks                                */
  /* ---------------------------------------------------------------- */
  check('TRANSFER_TIERS covers 1, 25, 100 and 1000 Mbps', TRANSFER_TIERS.map((tier) => tier.mbps).join(',') === '1,25,100,1000');
  const oneMeg = transferEstimates(1_000_000);
  check('1,000,000 bytes takes 8 s at 1 Mbps, under 1 s at 25, 100 and 1000 Mbps',
    oneMeg[0].display === '8 s' && oneMeg[1].display === 'under 1 s' && oneMeg[2].display === 'under 1 s' && oneMeg[3].display === 'under 1 s',
    oneMeg.map((item) => item.display).join(' | '));
  check('transfer speed labels read "1 Mbps", "25 Mbps", "100 Mbps" and "1 Gbps"',
    oneMeg.map((item) => item.speed).join(',') === '1 Mbps,25 Mbps,100 Mbps,1 Gbps');
  check('transfer estimates of 12,500,000 bytes at 100 Mbps is 1 s (bits / speed)',
    Math.abs(transferEstimates(12_500_000).find((item) => item.mbps === 100)!.seconds - 1) < 1e-9);
  check('zero-byte files take 0 s at every speed', transferEstimates(0).every((item) => item.display === '0 s' && item.seconds === 0));
  check('formatDuration: 0 s, under 1 s, 45 s, 1 min 30 s, 1 h 2 min',
    formatDuration(0) === '0 s' && formatDuration(0.4) === 'under 1 s' && formatDuration(45) === '45 s'
    && formatDuration(90) === '1 min 30 s' && formatDuration(3725) === '1 h 2 min',
    [0, 0.4, 45, 90, 3725].map(formatDuration).join(' | '));
  check('formatDuration returns a dash for negative or non-finite input', formatDuration(-1) === '—' && formatDuration(Number.POSITIVE_INFINITY) === '—');
  check('diskBlocks: 0 → 0, 1 → 1, 4096 → 1, 4097 → 2, 1,536,000 → 375',
    diskBlocks(0) === 0 && diskBlocks(1) === 1 && diskBlocks(4096) === 1 && diskBlocks(4097) === 2 && diskBlocks(1_536_000) === 375,
    [0, 1, 4096, 4097, 1_536_000].map((value) => String(diskBlocks(value))).join(' '));
  check('diskBlocks supports a custom block size and never returns a negative count', diskBlocks(5000, 1000) === 5 && diskBlocks(-1) === 0);

  /* ---------------------------------------------------------------- */
  /* Signature table and compatibility helpers                         */
  /* ---------------------------------------------------------------- */
  check('SIGNATURES.pdf is the hex of "%PDF-"', SIGNATURES.pdf === '25 50 44 46 2D');
  check('SIGNATURES.png is the hex of the PNG header', SIGNATURES.png === '89 50 4E 47 0D 0A 1A 0A');
  check('SIGNATURES.zip, .gzip and .7z match their magic bytes',
    SIGNATURES.zip === '50 4B 03 04' && SIGNATURES.gzip === '1F 8B' && SIGNATURES['7z'] === '37 7A BC AF 27 1C');

  check('mimeTypesAgree: no browser claim (empty or octet-stream) never conflicts', mimeTypesAgree('image/png', '') && mimeTypesAgree('image/png', 'application/octet-stream'));
  check('mimeTypesAgree: identical MIME types agree', mimeTypesAgree('application/pdf', 'application/pdf'));
  check('mimeTypesAgree: a PDF named as a PNG conflicts', !mimeTypesAgree('application/pdf', 'image/png'));
  check('mimeTypesAgree: text formats are treated as one family', mimeTypesAgree('text/plain', 'text/html') && mimeTypesAgree('application/json', 'text/plain'));
  check('mimeTypesAgree: a DOCX MIME type agrees with the ZIP container signature', mimeTypesAgree('application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
  check('mimeTypesAgree: a DOC MIME type agrees with the OLE container signature', mimeTypesAgree('application/x-ole-storage', 'application/msword'));
  check('mimeTypesAgree: a PDF MIME type does not agree with the ZIP signature', !mimeTypesAgree('application/zip', 'application/pdf'));

  check('extensionMatchesContent: pdf + application/pdf agrees; png + application/pdf disagrees',
    extensionMatchesContent('pdf', 'application/pdf') && !extensionMatchesContent('png', 'application/pdf'));
  check('extensionMatchesContent: unknown or empty extensions make no claim', extensionMatchesContent('bin', 'application/pdf') && extensionMatchesContent('', 'application/pdf'));
  check('extensionMatchesContent: is case-insensitive and knows docx is ZIP-based',
    extensionMatchesContent('PDF', 'application/pdf') && extensionMatchesContent('docx', 'application/zip') && !extensionMatchesContent('docx', 'application/pdf'));
  check('EXTENSION_MIMES maps jpg, jpeg and jfif to image/jpeg', ['jpg', 'jpeg', 'jfif'].every((ext) => EXTENSION_MIMES[ext]?.includes('image/jpeg')));

  /* ---------------------------------------------------------------- */
  /* inspectFileSignature on real bytes                                */
  /* ---------------------------------------------------------------- */
  const png = await inspectFileSignature(makeFile([PNG_HEADER], 'photo.png', 'image/png'));
  check('PNG: detected as PNG image by signature, no warnings',
    png.detectedFormat === 'PNG image' && png.detectedMime === 'image/png' && png.basis === 'signature' && png.category === 'image'
    && png.signatureHex === SIGNATURES.png && png.extensionMatch && png.mimeMatch && png.warnings.length === 0,
    `${png.detectedFormat} | ${png.signatureHex}`);
  check('PNG: header hex and ASCII preview show the first bytes',
    png.headerHex.startsWith('89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52') && png.headerText.startsWith('.PNG........IHDR'), `${png.headerHex} | ${png.headerText}`);
  check('PNG: bytesRead equals the file size for a 20-byte file', png.bytesRead === PNG_HEADER.length);

  const pdf = await inspectFileSignature(makeFile([PDF_BYTES], 'report.pdf', 'application/pdf'));
  check('PDF: detected as PDF document by signature',
    pdf.detectedFormat === 'PDF document' && pdf.detectedMime === 'application/pdf' && pdf.basis === 'signature' && pdf.category === 'document'
    && pdf.signatureHex === '25 50 44 46 2D' && pdf.extensionMatch && pdf.mimeMatch && pdf.warnings.length === 0);
  check('PDF: ASCII preview starts with "%PDF-1.7"', pdf.headerText.startsWith('%PDF-1.7') && pdf.headerHex.startsWith('25 50 44 46 2D 31 2E 37'), `${pdf.headerHex} | ${pdf.headerText}`);

  // Only the first 512 bytes are read, even for a 1 MiB file.
  const largeHeader = new Uint8Array(1024 * 1024);
  largeHeader.set(PDF_BYTES);
  const large = await inspectFileSignature(makeFile([largeHeader], 'big.pdf', 'application/pdf'));
  check('a 1 MiB PDF is inspected from its first 512 bytes only', large.bytesRead === 512 && large.detectedMime === 'application/pdf', `bytesRead=${large.bytesRead}`);

  const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
  const docx = await inspectFileSignature(makeFile([zipBytes, ascii('fake container body')], 'letter.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
  check('DOCX: reported as a ZIP container with the docx note and no false warnings',
    docx.detectedMime === 'application/zip' && docx.category === 'archive' && docx.basis === 'signature'
    && docx.extensionMatch && docx.mimeMatch && docx.warnings.length === 0 && (docx.note || '').includes('.docx'),
    `${docx.detectedFormat} | warnings=${docx.warnings.length}`);
  const exeAsZip = await inspectFileSignature(makeFile([zipBytes], 'program.exe', 'application/x-msdownload'));
  check('ZIP bytes named .exe produce an extension warning', !exeAsZip.extensionMatch && exeAsZip.warnings.some((item) => item.includes('.exe')), exeAsZip.warnings[0] || '');

  const ole = await inspectFileSignature(makeFile([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])], 'old.doc', 'application/msword'));
  check('OLE: legacy .doc with the OLE header is recognised and agrees with its MIME type',
    ole.detectedMime === 'application/x-ole-storage' && ole.category === 'document' && ole.extensionMatch && ole.mimeMatch && (ole.note || '').includes('OLE'));

  const gzip = await inspectFileSignature(makeFile([new Uint8Array([0x1f, 0x8b, 0x08, 0x00])], 'archive.gz', ''));
  check('GZIP: detected by 1F 8B with an empty browser MIME type', gzip.detectedFormat === 'GZIP compressed archive' && gzip.detectedMime === 'application/gzip' && gzip.signatureHex === '1F 8B' && gzip.extensionMatch && gzip.mimeMatch);

  const mp4Bytes = new Uint8Array(24);
  mp4Bytes.set([0x00, 0x00, 0x00, 0x18], 0);
  mp4Bytes.set(ascii('ftypisom'), 4);
  const mp4 = await inspectFileSignature(makeFile([mp4Bytes], 'clip.mp4', 'video/mp4'));
  check('MP4: ftyp isom is detected as MP4 video with the brand in the note',
    mp4.detectedMime === 'video/mp4' && mp4.category === 'video' && mp4.basis === 'signature' && mp4.extensionMatch && mp4.mimeMatch && (mp4.note || '').includes('isom'),
    `${mp4.detectedFormat} | ${mp4.note || ''}`);

  const webp = await inspectFileSignature(makeFile([ascii('RIFF\u001a\u0000\u0000\u0000WEBPVP8 ')], 'photo.webp', 'image/webp'));
  check('WebP: RIFF....WEBP is detected by signature', webp.detectedMime === 'image/webp' && webp.basis === 'signature' && webp.extensionMatch && webp.mimeMatch);

  const json = await inspectFileSignature(makeFile([ascii('  {"name": "NOVA", "tools": 331}\n')], 'data.json', 'application/json'));
  check('JSON: recognised as a text heuristic (not a binary signature) and agrees with .json',
    json.detectedFormat === 'JSON text' && json.detectedMime === 'application/json' && json.basis === 'text' && json.signatureHex === ''
    && json.extensionMatch && json.mimeMatch && (json.note || '').includes('first non-space character'), `${json.detectedFormat} | ${json.basis}`);

  const svg = await inspectFileSignature(makeFile([ascii('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>')], 'icon.svg', 'image/svg+xml'));
  check('SVG: recognised from its XML text as image/svg+xml with a text basis',
    svg.detectedFormat === 'SVG image (XML text)' && svg.detectedMime === 'image/svg+xml' && svg.basis === 'text' && svg.extensionMatch && svg.mimeMatch);

  const xml = await inspectFileSignature(makeFile([ascii('<?xml version="1.0"?><root><item/></root>')], 'feed.xml', 'application/xml'));
  check('XML: recognised as application/xml with a text basis', xml.detectedMime === 'application/xml' && xml.basis === 'text' && xml.extensionMatch && xml.mimeMatch);

  const html = await inspectFileSignature(makeFile([ascii('\uFEFF<!DOCTYPE html><html><body>Hello</body></html>')], 'page.html', 'text/html'));
  check('HTML: BOM + doctype is recognised as text/html', html.detectedMime === 'text/html' && html.basis === 'text' && html.extensionMatch && html.mimeMatch, `${html.detectedFormat} | ${html.basis}`);

  const text = await inspectFileSignature(makeFile([ascii('hello world\nsecond line')], 'notes.txt', 'text/plain'));
  check('Plain text: recognised as text/plain with a text basis and a note that no signature matched',
    text.detectedFormat === 'Plain text' && text.detectedMime === 'text/plain' && text.basis === 'text' && text.extensionMatch && text.mimeMatch && (text.note || '').includes('No binary signature'), text.note || '');

  const bom = await inspectFileSignature(makeFile([new Uint8Array([0xef, 0xbb, 0xbf]), ascii('hello')], 'bom.txt', 'text/plain'));
  check('UTF-8 BOM is detected by its bytes as a signature', bom.detectedMime === 'text/plain' && bom.basis === 'signature' && bom.signatureHex === 'EF BB BF' && bom.extensionMatch);

  const misnamedPng = await inspectFileSignature(makeFile([PDF_BYTES], 'holiday.png', 'image/png'));
  check('PDF bytes named .png: detected as PDF, extension and MIME both disagree, two warnings',
    misnamedPng.detectedMime === 'application/pdf' && !misnamedPng.extensionMatch && !misnamedPng.mimeMatch && misnamedPng.warnings.length === 2
    && misnamedPng.warnings.some((item) => item.includes('.png')) && misnamedPng.warnings.some((item) => item.includes('image/png')),
    misnamedPng.warnings.join(' || '));

  const textAsPdf = await inspectFileSignature(makeFile([ascii('This is not a PDF, just a note.')], 'invoice.pdf', 'application/pdf'));
  check('text named .pdf: detected as plain text with extension and MIME warnings',
    textAsPdf.detectedMime === 'text/plain' && textAsPdf.basis === 'text' && !textAsPdf.extensionMatch && !textAsPdf.mimeMatch && textAsPdf.warnings.length === 2);

  const unknown = await inspectFileSignature(makeFile([new Uint8Array([0x00, 0x01, 0x02, 0x03, 0xff, 0xfe, 0x80, 0x81, 0x00, 0x00])], 'blob.bin', ''));
  check('unknown binary: reported as unknown data with basis "none" and no warnings',
    unknown.detectedMime === 'application/octet-stream' && unknown.basis === 'none' && unknown.category === 'unknown'
    && unknown.signatureHex === '' && unknown.extensionMatch && unknown.mimeMatch && unknown.warnings.length === 0);

  const empty = await inspectFileSignature(makeFile([], 'empty.txt', 'text/plain'));
  check('empty file: reported as an empty file with an empty-file warning',
    empty.detectedFormat === 'Empty file' && empty.detectedMime === 'application/x-empty' && empty.basis === 'none' && empty.bytesRead === 0
    && empty.headerHex === '' && empty.headerText === '' && empty.warnings.some((item) => item.includes('empty (0 bytes)')),
    empty.warnings.join(' || '));

  const noExtension = await inspectFileSignature(makeFile([PDF_BYTES], 'README', ''));
  check('a file without an extension makes no name claim and still gets its PDF result', noExtension.detectedMime === 'application/pdf' && noExtension.extension === '' && noExtension.extensionMatch && noExtension.warnings.length === 0);
  check('warning mirrors the first warning (kept for older callers)', misnamedPng.warning === misnamedPng.warnings[0] && unknown.warning === undefined);

  console.log(`\n${checks - failures}/${checks} file utility checks passed.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
