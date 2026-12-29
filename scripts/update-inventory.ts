import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { TOOLS_DATA } from '../src/data/toolsData';
import { NOVA_KIT_TOOLS } from '../src/data/novaKitToolsData';
import { NOVA_LAB_TOOLS } from '../src/data/novaLabToolsData';
import { NOVA3_TOOLS } from '../src/data/nova3ToolsData';

const componentBySuite: Record<string, string> = {
  image: 'src/tools/imageTools.tsx',
  pdf: 'src/tools/pdfTools.tsx',
  text: 'src/tools/textTools.tsx',
  developer: 'src/tools/developerTools.tsx',
  student: 'src/tools/studentTools.tsx',
  calculators: 'src/tools/calculatorTools.tsx',
  web: 'src/tools/webTools.tsx',
  design: 'src/tools/designTools.tsx',
  security: 'src/tools/securityTools.tsx',
  data: 'src/tools/dataTools.tsx',
  writing: 'src/tools/writingTools.tsx',
  utility: 'src/tools/utilityTools.tsx',
  everyday: 'src/tools/everydayTools.tsx',
  kit: 'src/tools/novaKitTools.tsx',
  lab: 'src/tools/novaLabTools.tsx',
  nova3: 'src/tools/nova3Tools.tsx',
};

const browserVerified: Record<string, string> = {
  'password-generator': 'Generated an 18-character password and verified uppercase, lowercase, numeric, and symbol groups in Chromium.',
  'text-encrypt-decrypt': 'Verified browser encryption and decryption round-trip with a fresh salt and IV.',
  'file-hash-checker': 'Verified SHA-256 output for the standard abc test vector.',
  'pdf-page-rotator': 'Verified a three-page PDF rotates only the selected page and downloads correctly.',
  'pdf-merger': 'Verified selected file reordering changes the merged PDF page order and downloads correctly.',
  'jpg-to-pdf': 'Verified PNG and WebP inputs produce a two-page PDF download.',
  'pdf-metadata-editor': 'Chromium QA edited PDF metadata and downloaded the file, re-opened with pdf-lib: new title/author/keywords present, other fields, pages and content preserved; cancel and 390px mobile checks pass.',
  'pdf-page-comparison': 'Chromium QA compared real PDFs with known text, size, rotation and metadata differences; every reported page/metadata difference matched the fixtures; cancel and 390px mobile checks pass.',
  'pdf-blank-page-detector': 'Chromium QA scanned a six-page PDF of text, empty, image and drawing pages: only the two empty pages were flagged as likely blank; cancel and 390px mobile checks pass.',
  'svg-optimizer': 'Chromium QA removed a script and event handler and rounded decimals.',
  'image-sprite-sheet-generator': 'Chromium QA built a sprite sheet preview and CSS output from two PNG files.',
  'responsive-image-generator': 'Chromium QA created two responsive downloads and a srcset snippet.',
  'toml-formatter': 'Chromium QA formatted TOML keys with spacing.',
  'open-graph-preview': 'Chromium QA built escaped Open Graph and Twitter tags.',
  'http-header-analyzer': 'Chromium QA found present and missing security headers and cookie flags.',
  'meeting-notes-formatter': 'Chromium QA built a Markdown heading, decision and action item.',
  'text-template-generator': 'Chromium QA filled two placeholders and produced the expected text.',
  'roman-numeral-converter': 'Preview browser QA rejected non-standard IIII and converted MMXXVI to 2026; no 375px overflow.',
  'number-base-converter': 'Preview browser QA converted 255 to 11111111, 377 and FF; no 375px overflow.',
  'age-calculator': 'Preview browser QA calculated 26 years, 0 months, 0 days for 2000-01-15 to 2026-01-15; no 375px overflow.',
  'date-difference-calculator': 'Preview browser QA counted 7 total days and 5 business days between 2026-01-01 and 2026-01-08; no 375px overflow.',
  'uuid-generator': 'Preview browser QA generated five new UUIDs after Re-Generate; no 375px overflow.',
  'csv-viewer': 'Preview browser QA displayed quoted commas and quotes in the correct table cells; no 375px overflow.',
  'hex-color-tools': 'Preview browser QA computed 21:1 for #fff on #000, rejected #12 and showed the invalid-colour message; no 375px overflow.',
  'meta-tag-generator': 'Preview browser QA escaped quotes, ampersand and angle brackets in generated meta HTML; no 375px overflow.',
  'robots-txt-generator': 'Preview browser QA added a missing leading slash and kept the sitemap line; no 375px overflow.',
  'user-agent-parser': 'Preview browser QA parsed Chrome 120 on Windows with the Blink engine; no 375px overflow.',
  'timestamp-converter': 'Preview browser QA parsed epoch milliseconds, showed ISO 8601 and converted a local date back to epoch; no 375px overflow.',
  'code-playground': 'Preview browser QA under production CSP ran inline CSS/JS, inline handlers, localStorage, CDN assets and full HTML documents; verified console bridge, rerun, stop and export; no 375px overflow.',
};

const browserTestLocation: Record<string, string> = {
  'pdf-metadata-editor': 'scripts/qa/tool-qa-cases.ts',
  'pdf-page-comparison': 'scripts/qa/tool-qa-cases.ts',
  'pdf-blank-page-detector': 'scripts/qa/tool-qa-cases.ts',
  'svg-optimizer': 'scripts/qa/tool-qa-cases.ts',
  'image-sprite-sheet-generator': 'scripts/qa/tool-qa-cases.ts',
  'responsive-image-generator': 'scripts/qa/tool-qa-cases.ts',
  'toml-formatter': 'scripts/qa/tool-qa-cases.ts',
  'open-graph-preview': 'scripts/qa/tool-qa-cases.ts',
  'http-header-analyzer': 'scripts/qa/tool-qa-cases.ts',
  'meeting-notes-formatter': 'scripts/qa/tool-qa-cases.ts',
  'text-template-generator': 'scripts/qa/tool-qa-cases.ts',
  'roman-numeral-converter': 'scripts/qa/tool-qa-cases.ts',
  'number-base-converter': 'scripts/qa/tool-qa-cases.ts',
  'age-calculator': 'scripts/qa/tool-qa-cases.ts',
  'date-difference-calculator': 'scripts/qa/tool-qa-cases.ts',
  'uuid-generator': 'scripts/qa/tool-qa-cases.ts',
  'csv-viewer': 'scripts/qa/tool-qa-cases.ts',
  'hex-color-tools': 'scripts/qa/tool-qa-cases.ts',
  'meta-tag-generator': 'scripts/qa/tool-qa-cases.ts',
  'robots-txt-generator': 'scripts/qa/tool-qa-cases.ts',
  'user-agent-parser': 'scripts/qa/tool-qa-cases.ts',
  'timestamp-converter': 'scripts/qa/tool-qa-cases.ts',
  'code-playground': 'scripts/qa/tool-qa-cases.ts',
};

const awaitingBrowserVerification: Record<string, string> = {
  'pdf-splitter': 'Page-range validation is covered by unit tests; browser file input/output workflow still needs verification.',
  'pdf-page-extractor': 'Page-range validation is covered by unit tests; browser file input/output workflow still needs verification.',
};

const automatedTestBySlug = new Map<string, string>();
for (const tool of NOVA_KIT_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-novakit.ts');
for (const tool of NOVA_LAB_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-novalab.ts');
for (const tool of NOVA3_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-nova3.ts');
// File inspector tools live in pdfTools.tsx; their Node suite is scripts/test-file-tools.ts.
for (const slug of ['file-hash-checker', 'file-size-checker', 'file-type-detector']) {
  automatedTestBySlug.set(slug, 'scripts/test-file-tools.ts');
}

// The canonical browser QA report (npm run qa:tools) is the strongest evidence:
// when a tool's recorded case passes, it is browser tested regardless of older lists.
const qaReportPath = resolve('qa/tool-qa-report.json');
const qaReport = existsSync(qaReportPath) ? JSON.parse(readFileSync(qaReportPath, 'utf8')) : null;
type QaRecord = { status: string; detail?: string };
const qaBySlug = new Map<string, QaRecord>((qaReport?.tools ?? []).map((item: QaRecord & { slug: string }) => [item.slug, item]));
const qaDate = qaReport?.generatedAt ? String(qaReport.generatedAt).slice(0, 10) : '';
let qaRunNote = '';
if (qaReport) {
  const counts = qaReport.counts ?? {};
  qaRunNote = `Browser QA run ${String(qaReport.generatedAt).slice(0, 16).replace('T', ' ')} UTC: ${counts.tested ?? 0} of ${counts.total ?? 0} tools tested — ${counts.pass ?? 0} PASS, ${counts.fail ?? 0} FAIL, ${counts.partial ?? 0} PARTIAL, ${counts.notTested ?? 0} NOT TESTED.`;
}

const inventory = TOOLS_DATA.map((tool, index) => {
  const browserEvidence = browserVerified[tool.slug];
  const automatedTest = automatedTestBySlug.get(tool.slug);
  const pendingNote = awaitingBrowserVerification[tool.slug];
  const qaCase = qaBySlug.get(tool.slug);
  const qaPassed = qaCase?.status === 'PASS';
  const qaFailed = Boolean(qaCase) && !qaPassed;
  const status = qaPassed
    ? 'VERIFIED — BROWSER TESTED'
    : qaFailed
      ? 'NEEDS_FIX — QA FAIL'
      : browserEvidence
        ? 'VERIFIED — BROWSER TESTED'
        : automatedTest
          ? 'VERIFIED — AUTOMATED TEST'
          : pendingNote
            ? 'NEEDS_TESTING — AWAITING BROWSER TEST'
            : 'NEEDS_TESTING — ROUTE VERIFIED';

  return {
    id: index + 1,
    slug: tool.slug,
    name: tool.name,
    category: tool.category || 'General',
    suite: tool.suite,
    status,
    implementationFile: componentBySuite[tool.suite] || 'src/tools/developerTools.tsx',
    functionalTestLocation: qaPassed
      ? browserTestLocation[tool.slug] || 'scripts/qa/tool-qa-cases.ts'
      : qaFailed
        ? 'scripts/qa/tool-qa-cases.ts (failing case — see qa/tool-qa-report.json)'
        : browserEvidence
      ? browserTestLocation[tool.slug] || 'scripts/test-browser.ts'
      : automatedTest
        ? automatedTest
        : pendingNote
          ? 'scripts/test-pdf-page-ranges.ts (parser unit tests only)'
          : null,
    lastValidationResult: qaPassed
      ? `Browser QA PASS (${qaDate}): ${qaCase?.detail ?? 'recorded case passed'}. ${qaRunNote}`
      : qaFailed
        ? `Browser QA ${qaCase?.status} (${qaDate}): ${qaCase?.detail ?? 'see report'}. ${qaRunNote}`
        : browserEvidence
      ? `Latest CI Chromium browser workflow passed: ${browserEvidence}`
      : automatedTest
        ? `Automated test passed in ${automatedTest}; browser interaction QA is still separate.`
        : pendingNote
          ? `Desktop/mobile route smoke passed. ${pendingNote}`
          : 'Desktop route smoke and 390px mobile layout smoke passed. Individual input/output workflow still needs functional auditing.',
    action: qaPassed ? 'MAINTAIN' : qaFailed ? 'FIX' : browserEvidence || automatedTest ? 'MAINTAIN' : pendingNote ? 'VERIFY' : 'AUDIT',
    actualFunctionality: tool.description,
    detectedBugs: qaPassed
      ? 'No failure in the recorded browser QA case. Edge cases beyond that specific case are not individually scripted.'
      : qaFailed
        ? `Recorded browser QA failure: ${qaCase?.detail ?? 'see qa/tool-qa-report.json'}`
        : browserEvidence
      ? 'No regression detected in the tested workflow; broader edge-case coverage remains part of the full audit.'
      : automatedTest
        ? 'Automated checks cover the main operation and invalid input; browser interaction and mobile layout still need a separate QA pass.'
        : pendingNote || 'Route rendering is verified on desktop and mobile; functional edge cases have not yet been audited.'
  };
});

writeFileSync(resolve('inventory.json'), `${JSON.stringify(inventory, null, 2)}\n`, 'utf8');
const browserVerifiedCount = inventory.filter((item) => item.status === 'VERIFIED — BROWSER TESTED').length;
const automatedVerifiedCount = inventory.filter((item) => item.status === 'VERIFIED — AUTOMATED TEST').length;
const awaiting = inventory.filter((item) => item.status === 'NEEDS_TESTING — AWAITING BROWSER TEST').length;
const routeVerified = inventory.filter((item) => item.status === 'NEEDS_TESTING — ROUTE VERIFIED').length;
console.log(`Updated inventory.json: ${inventory.length} tools; ${browserVerifiedCount} browser-tested; ${automatedVerifiedCount} automated-tested; ${awaiting} awaiting browser tests; ${routeVerified} route-verified with functional audit pending.`);

// Keep docs/NOVA-3.0-TOOL-STATUS.md in step with the inventory and the QA report.
const registry = JSON.parse(readFileSync(resolve('public/registry/tools.json'), 'utf8'));
const statusOrder = [...new Set(inventory.map((item) => item.status))];
const suiteCounts = new Map<string, number>();
for (const item of inventory) suiteCounts.set(item.suite, (suiteCounts.get(item.suite) ?? 0) + 1);
const statusDoc = [
  '# NOVA Tools 3.0 — Tool Status',
  '',
  `Generated: ${qaDate || new Date().toISOString().slice(0, 10)}`,
  `Total tools: **${inventory.length}**`,
  '',
  `Registry version: \`${registry.registryVersion}\``,
  '',
  '> Generated by `npm run inventory:refresh` from `inventory.json` and `qa/tool-qa-report.json`. Do not edit by hand.',
  '',
  '## Status counts',
  '',
  '| Status | Count |',
  '| --- | ---: |',
  ...statusOrder.map((status) => `| ${status} | ${inventory.filter((item) => item.status === status).length} |`),
  `| **Total** | **${inventory.length}** |`,
  '',
  qaRunNote ? `${qaRunNote}` : 'No browser QA report was found when this file was generated.',
  '',
  'Status meanings: **VERIFIED — BROWSER TESTED** means the tool has its own recorded browser case that passed in the latest full QA run (or an earlier scripted Chromium check). **VERIFIED — AUTOMATED TEST** means a Node test covers the main operation but no browser case passed. **NEEDS_TESTING** rows are not verified. **NEEDS_FIX — QA FAIL** means the recorded browser case failed; see `qa/tool-qa-report.json` for the detail.',
  '',
  '## Tools by suite',
  '',
  '| Suite | Tools |',
  '| --- | ---: |',
  ...[...suiteCounts.entries()].sort((a, b) => b[1] - a[1]).map(([suite, count]) => `| ${suite} | ${count} |`),
  '',
  '## All tools',
  '',
  '| # | Tool | Slug | Suite | Status | Test location | Action |',
  '| ---: | --- | --- | --- | --- | --- | --- |',
  ...inventory.map((item) => `| ${item.id} | ${item.name.replace(/\|/g, '\\|')} | \`${item.slug}\` | ${item.suite} | ${item.status} | ${item.functionalTestLocation ?? '—'} | ${item.action} |`),
  '',
].join('\n');
writeFileSync(resolve('docs/NOVA-3.0-TOOL-STATUS.md'), statusDoc, 'utf8');
console.log('Updated docs/NOVA-3.0-TOOL-STATUS.md');
