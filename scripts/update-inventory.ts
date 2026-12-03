import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { TOOLS_DATA } from '../src/data/toolsData';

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
};

const awaitingBrowserVerification: Record<string, string> = {
  'pdf-page-rotator': 'Page selection was implemented; browser input/output verification is still required.',
  'pdf-splitter': 'Page-range validation was tightened; browser input/output verification is still required.',
  'pdf-page-extractor': 'Page-range validation was tightened; browser input/output verification is still required.',
  'text-encrypt-decrypt': 'Password-based encryption now uses per-operation random salt and IV; encryption/decryption browser tests are still required.',
};

const inventory = TOOLS_DATA.map((tool, index) => {
  const pendingNote = awaitingBrowserVerification[tool.slug];
  const status = pendingNote ? 'FIXED — AWAITING TEST' : 'NOT STARTED';

  return {
    id: index + 1,
    slug: tool.slug,
    name: tool.name,
    category: tool.category || 'General',
    suite: tool.suite,
    status,
    implementationFile: componentBySuite[tool.suite] || 'src/tools/developerTools.tsx',
    functionalTestLocation: pendingNote ? 'scripts/test-pdf-page-ranges.ts (PDF page tools only)' : null,
    lastValidationResult: 'CI registry, routing, math, TypeScript, build and SEO checks passed. No individual browser workflow evidence is recorded for this tool.',
    action: pendingNote ? 'VERIFY' : 'AUDIT',
    actualFunctionality: tool.description,
    detectedBugs: pendingNote || 'Not yet audited with valid/invalid inputs and verified output.'
  };
});

writeFileSync(resolve('inventory.json'), JSON.stringify(inventory, null, 2), 'utf8');
const awaiting = inventory.filter((item) => item.status === 'FIXED — AWAITING TEST').length;
console.log(`Updated inventory.json: ${inventory.length} tools; ${awaiting} awaiting browser verification; ${inventory.length - awaiting} not yet functionally audited. No tool is marked VERIFIED by default.`);
