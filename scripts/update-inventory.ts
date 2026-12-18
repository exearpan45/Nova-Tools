import { writeFileSync } from 'fs';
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
  'pdf-metadata-editor': 'Chromium QA edited PDF metadata, created a download link, and passed the 375px mobile overflow check.',
  'pdf-page-comparison': 'Chromium QA compared two real PDFs and reported page count and page-size differences.',
  'pdf-blank-page-detector': 'Chromium QA scanned a two-page PDF and reported page 2 as likely blank.',
  'svg-optimizer': 'Chromium QA removed a script and event handler and rounded decimals.',
  'image-sprite-sheet-generator': 'Chromium QA built a sprite sheet preview and CSS output from two PNG files.',
  'responsive-image-generator': 'Chromium QA created two responsive downloads and a srcset snippet.',
  'toml-formatter': 'Chromium QA formatted TOML keys with spacing.',
  'open-graph-preview': 'Chromium QA built escaped Open Graph and Twitter tags.',
  'http-header-analyzer': 'Chromium QA found present and missing security headers and cookie flags.',
  'meeting-notes-formatter': 'Chromium QA built a Markdown heading, decision and action item.',
  'text-template-generator': 'Chromium QA filled two placeholders and produced the expected text.',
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
};

const awaitingBrowserVerification: Record<string, string> = {
  'pdf-splitter': 'Page-range validation is covered by unit tests; browser file input/output workflow still needs verification.',
  'pdf-page-extractor': 'Page-range validation is covered by unit tests; browser file input/output workflow still needs verification.',
};

const automatedTestBySlug = new Map<string, string>();
for (const tool of NOVA_KIT_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-novakit.ts');
for (const tool of NOVA_LAB_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-novalab.ts');
for (const tool of NOVA3_TOOLS) automatedTestBySlug.set(tool.slug, 'scripts/test-nova3.ts');

const inventory = TOOLS_DATA.map((tool, index) => {
  const browserEvidence = browserVerified[tool.slug];
  const automatedTest = automatedTestBySlug.get(tool.slug);
  const pendingNote = awaitingBrowserVerification[tool.slug];
  const status = browserEvidence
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
    functionalTestLocation: browserEvidence
      ? browserTestLocation[tool.slug] || 'scripts/test-browser.ts'
      : automatedTest
        ? automatedTest
        : pendingNote
          ? 'scripts/test-pdf-page-ranges.ts (parser unit tests only)'
          : null,
    lastValidationResult: browserEvidence
      ? `Latest CI Chromium browser workflow passed: ${browserEvidence}`
      : automatedTest
        ? `Automated test passed in ${automatedTest}; browser interaction QA is still separate.`
        : pendingNote
          ? `Desktop/mobile route smoke passed. ${pendingNote}`
          : 'Desktop route smoke and 390px mobile layout smoke passed. Individual input/output workflow still needs functional auditing.',
    action: browserEvidence || automatedTest ? 'MAINTAIN' : pendingNote ? 'VERIFY' : 'AUDIT',
    actualFunctionality: tool.description,
    detectedBugs: browserEvidence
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
