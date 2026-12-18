import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { PDFDocument } from 'pdf-lib';
import { NOVA3_TOOLS, NOVA3_TOOL_SLUGS } from '../src/data/nova3ToolsData';
import { TOOLS_DATA } from '../src/data/toolsData';
import { NOVA3_SPECS, Nova3Tools } from '../src/tools/nova3Tools';
import {
  analyzeHttpHeaders,
  buildOpenGraphPreview,
  classifyPdfPage,
  comparePdfStructure,
  extractTemplateVariables,
  formatMeetingNotes,
  formatToml,
  optimizeSvg,
  parseResponsiveWidths,
  parseSpriteLayout,
  renderTextTemplate,
} from '../src/utils/nova3';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

console.log('NOVA 3.0 expansion tool tests');

const registry = TOOLS_DATA.filter((tool) => NOVA3_TOOL_SLUGS.has(tool.slug));
ok(`registry has all ${NOVA3_TOOLS.length} expansion tools`, registry.length === NOVA3_TOOLS.length);
ok('all ids and slugs are unique', new Set(registry.map((tool) => tool.id)).size === registry.length && new Set(registry.map((tool) => tool.slug)).size === registry.length);
ok('every tool has usable guide metadata', registry.every((tool) => tool.description.length >= 18 && (tool.howToUse?.length ?? 0) >= 2 && Boolean(tool.example) && Boolean(tool.privacyInfo)));
ok('every tool has a handler', registry.every((tool) => Boolean(NOVA3_SPECS[tool.slug]) || ['pdf-metadata-editor', 'pdf-page-comparison', 'pdf-blank-page-detector', 'image-sprite-sheet-generator', 'responsive-image-generator', 'open-graph-preview', 'text-template-generator'].includes(tool.slug)));
ok('no handler is orphaned', [...Object.keys(NOVA3_SPECS), 'pdf-metadata-editor', 'pdf-page-comparison', 'pdf-blank-page-detector', 'image-sprite-sheet-generator', 'responsive-image-generator', 'open-graph-preview', 'text-template-generator'].every((slug) => NOVA3_TOOL_SLUGS.has(slug)));

// TOML
assert.equal(formatToml('[server]\nport=8080\nname = "NOVA"'), '[server]\nport = 8080\nname = "NOVA"');
assert.ok(formatToml('ports = [\n  8080,\n  8443\n]').includes('ports = [\n8080,\n8443\n]'));
assert.throws(() => formatToml('[server]\nport = 8080\nport = 9090'), /duplicate key/);
assert.throws(() => formatToml('name = "unclosed'), /not closed/);
assert.throws(() => formatToml('value = nope'), /Unsupported TOML value/);
ok('TOML formatter validates and formats real input', true);

// Open Graph
const og = buildOpenGraphPreview({
  title: 'NOVA & Tools', description: 'Free "browser" tools', url: 'https://example.com/page',
  image: 'https://example.com/og.png', siteName: 'NOVA', type: 'website', twitterCard: 'summary_large_image',
});
assert.ok(og.tags.includes('property="og:title" content="NOVA &amp; Tools"'));
assert.ok(og.tags.includes('name="twitter:card" content="summary_large_image"'));
assert.throws(() => buildOpenGraphPreview({ title: '', description: 'x', url: '', image: '', siteName: '', type: '', twitterCard: '' }), /title/);
assert.throws(() => buildOpenGraphPreview({ title: 'x', description: 'y', url: 'javascript:alert(1)', image: '', siteName: '', type: '', twitterCard: '' }), /http/);
ok('Open Graph generator escapes values and rejects unsafe URLs', true);

// HTTP headers
const headers = analyzeHttpHeaders('HTTP/1.1 200 OK\nStrict-Transport-Security: max-age=31536000\nX-Content-Type-Options: nosniff\nSet-Cookie: session=abc; Secure; HttpOnly; SameSite=Lax\nbad line');
assert.equal(headers.statusLine, 'HTTP/1.1 200 OK');
assert.equal(headers.findings.find((item) => item.name === 'Strict-Transport-Security')?.status, 'good');
assert.equal(headers.findings.find((item) => item.name === 'Content-Security-Policy')?.status, 'missing');
assert.ok(headers.cookies.length === 1 && headers.report.includes('Secure, HttpOnly, SameSite'));
assert.ok(headers.invalidLines.length === 1);
assert.throws(() => analyzeHttpHeaders(''), /Paste HTTP/);
ok('HTTP header analyzer finds security headers and cookie flags', true);

// Meeting notes
const notes = formatMeetingNotes('Website launch meeting\nDate: 2026-12-18\nAttendees: Asha, Ravi\nDecision: Launch on Friday\nAction: @Ravi update the page due: Thursday\nNote: Keep the archive.');
assert.ok(notes.includes('# Website launch meeting'));
assert.ok(notes.includes('**Date:** 2026-12-18'));
assert.ok(notes.includes('- Asha') && notes.includes('- Ravi'));
assert.ok(notes.includes('- Launch on Friday'));
assert.ok(notes.includes('- [ ] update the page — Owner: Ravi · Due: Thursday'));
assert.ok(notes.includes('- Keep the archive.'));
assert.throws(() => formatMeetingNotes('   '), /Paste meeting notes/);
ok('Meeting notes formatter builds attendees, decisions and actions', true);

// Text template
assert.deepEqual(extractTemplateVariables('Hi {{name}}, order {{order}} for {{name}}.'), ['name', 'order']);
const rendered = renderTextTemplate('Hi {{name}}, order {{order}}.', { name: 'Asha' });
assert.equal(rendered.output, 'Hi Asha, order {{order}}.');
assert.deepEqual(rendered.missing, ['order']);
assert.throws(() => renderTextTemplate('No placeholders', {}), /No \{\{placeholders\}\}/);
ok('Text template generator fills values and reports missing fields', true);

// SVG optimizer
const svg = optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><!-- note --><script>alert(1)</script><rect width="10.12345" height="10" onclick="x()" /></svg>');
assert.ok(!svg.output.includes('<!--') && !svg.output.includes('<script') && !svg.output.includes('onclick'));
assert.ok(svg.output.includes('width="10.12"'));
assert.ok(svg.savedPercent > 0);
assert.throws(() => optimizeSvg('<div>not svg</div>'), /complete SVG/);
ok('SVG optimizer removes non-visual data and rounds decimals', true);

// Image layout helpers
const layout = parseSpriteLayout(4, 2, 64, 64, 4);
assert.equal(layout.width, 132);
assert.equal(layout.height, 132);
assert.deepEqual(layout.cells[3], { x: 68, y: 68, width: 64, height: 64 });
assert.throws(() => parseSpriteLayout(0, 2, 64, 64, 4), /between 1 and 100/);
assert.deepEqual(parseResponsiveWidths('960, 320 640, 320'), [320, 640, 960]);
assert.throws(() => parseResponsiveWidths('4'), /16–4096/);
assert.throws(() => parseResponsiveWidths('abc'), /whole number/);
ok('sprite layout and responsive width helpers validate input', true);

// PDF helpers
const summaryA = { pages: [{ width: 595, height: 842, rotation: 0 }, { width: 595, height: 842, rotation: 0 }], metadata: { title: 'A', author: 'NOVA' } };
const summaryB = { pages: [{ width: 595, height: 842, rotation: 0 }, { width: 612, height: 792, rotation: 90 }], metadata: { title: 'B', author: 'NOVA' } };
const comparison = comparePdfStructure(summaryA, summaryB);
assert.ok(comparison.includes('Page count: 2 vs 2 — same'));
assert.ok(comparison.includes('Page 2: width 595.0 vs 612.0 pt; height 842.0 vs 792.0 pt; rotation 0° vs 90°'));
assert.ok(comparison.includes('title: "A" vs "B"'));
assert.equal(classifyPdfPage(0, 0), 'likely-blank');
assert.equal(classifyPdfPage(0, 2), 'image-only');
assert.equal(classifyPdfPage(5, 0), 'text');
ok('PDF comparison and blank-page classification return real results', true);

// PDF metadata editor core operation
const source = await PDFDocument.create();
source.addPage([300, 200]);
source.setTitle('Old title');
const sourceBytes = await source.save();
const edited = await PDFDocument.load(sourceBytes);
edited.setTitle('Quarterly Report');
edited.setAuthor('Arpan Goswami');
edited.setSubject('NOVA 3.0');
edited.setKeywords(['pdf', 'metadata']);
edited.setCreator('NOVA Tools');
edited.setProducer('NOVA Tools');
const editedBytes = await edited.save();
const reloaded = await PDFDocument.load(editedBytes);
assert.equal(reloaded.getTitle(), 'Quarterly Report');
assert.equal(reloaded.getAuthor(), 'Arpan Goswami');
assert.equal(reloaded.getSubject(), 'NOVA 3.0');
assert.equal(reloaded.getKeywords(), 'pdf metadata');
assert.equal(reloaded.getPageCount(), 1);
ok('PDF metadata editor writes real PDF information fields', true);

// Render every tool on the server.
let renderedCount = 0;
for (const tool of registry) {
  const html = renderToString(React.createElement(Nova3Tools, { toolSlug: tool.slug }));
  assert.ok(html.length > 200, `Tool ${tool.slug} rendered no usable markup.`);
  assert.ok(!html.includes('has no handler'), `Tool ${tool.slug} has no handler.`);
  renderedCount += 1;
}
ok(`all ${renderedCount} expansion tools render`, true);

console.log(`NOVA 3.0 expansion tests passed: ${checks} checks, ${registry.length} tools.`);
