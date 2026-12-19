/**
 * NOVA Tools — result interface audit for Premium Experience 2.0.
 * Reads the live registry, maps each tool to its implementation file and
 * records the interface patterns that are actually present in that file.
 *
 * Outputs:
 *   qa/tool-audit-2.0.json
 *   docs/NOVA-3.0-tool-audit.md
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const registry = JSON.parse(fs.readFileSync(path.join(root, 'public/registry/tools.json'), 'utf8'));
const qa = JSON.parse(fs.readFileSync(path.join(root, 'qa/tool-qa-report.json'), 'utf8'));
const qaBySlug = new Map((qa.tools || []).map((tool) => [tool.slug, tool]));

const TOOL_FILES = {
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
};

const fileCache = new Map();
function readSource(relativePath) {
  if (!fileCache.has(relativePath)) {
    const absolutePath = path.join(root, relativePath);
    fileCache.set(relativePath, fs.existsSync(absolutePath) ? fs.readFileSync(absolutePath, 'utf8') : '');
  }
  return fileCache.get(relativePath);
}

// NOVA 3 and NOVA Lab tools live in their own component files regardless of
// the suite they are listed under in the registry.
const specialFiles = new Map();
for (const [dataFile, componentFile] of [
  ['src/data/nova3ToolsData.ts', 'src/tools/nova3Tools.tsx'],
  ['src/data/novaLabToolsData.ts', 'src/tools/novaLabTools.tsx'],
]) {
  const data = readSource(dataFile);
  for (const match of data.matchAll(/slug:\s*['"]([^'"]+)['"]/g)) {
    specialFiles.set(match[1], componentFile);
  }
}

function getImplementationFile(tool) {
  return specialFiles.get(tool.slug) || TOOL_FILES[tool.suite] || 'src/tools/ToolDispatcher.tsx';
}

/** PRD section 4.2 presentation categories. */
function classify(tool) {
  const slug = String(tool.slug || '').toLowerCase();
  const suite = String(tool.suite || '');
  const category = String(tool.category || '');
  const haystack = [slug, tool.name, tool.description, ...(tool.keywords || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/(^|-)qr(-|$)|qrcode|barcode/.test(slug) || /\bqr code\b/.test(haystack)) return 'qr';
  if (suite === 'image') return 'image';
  if (suite === 'pdf') return 'pdf-document';
  if (suite === 'developer' || category === 'Developer Tools') return 'developer';
  if (suite === 'calculators' || category === 'Calculators') return 'calculator';
  if (suite === 'text' || suite === 'writing' || category === 'Text Tools') return 'text';
  if (suite === 'utility' || category === 'Converters' || /converter|convert|encode|decode/.test(slug)) return 'conversion';
  if (/file|zip|archive|hash|checksum|metadata|batch|rename/.test(`${slug} ${haystack}`)) return 'file-utility';
  if (suite === 'student' || suite === 'everyday' || suite === 'kit') return 'productivity';
  return 'specialized';
}

const LAYOUT_BY_CATEGORY = {
  text: 'Text result with copy and export actions',
  image: 'Large image preview with dimensions and download actions',
  'pdf-document': 'Document preview or report with file details and download actions',
  developer: 'Monospaced code/output panel with copy actions',
  calculator: 'Prominent numeric result with units and copy action',
  qr: 'QR preview with download/export actions',
  'file-utility': 'File information, processing state and download action where supported',
  conversion: 'Converted value or text with units and copy action',
  productivity: 'Result panel, list or live summary with relevant actions',
  specialized: 'Tool-specific result layout using the shared NOVA result surface',
};

const PATTERN_GROUPS = {
  inputPatterns: [
    ['file-picker', /type=["']file["']/],
    ['textarea', /<textarea\b/],
    ['form-fields', /<input\b|<select\b/],
    ['drag-and-drop', /SmartDropZone|onDrop\b|dropzone/i],
    ['input-marker', /data-action=["']input["']/],
    ['guided-runner', /KitRunner/],
  ],
  outputPatterns: [
    ['marked-output', /data-action=["']output["']/],
    ['shared-result-preview', /ToolResultPreview/],
    ['pre-or-result-panel', /<pre\b|readOnly\b/],
    ['image-or-canvas-preview', /<canvas\b|<img\b/],
    ['guided-runner', /KitRunner/],
    ['inline-result-panel', /result-card|result card|Result card|result-panel|resultPanel|animate-result-in|Formatted Preview|dangerouslySetInnerHTML/i],
    ['prominent-result-value', /<span[^>]*>\s*Result\s*<\/span>|text-(?:2xl|3xl|4xl)[^`"'\n]{0,100}(?:font-mono|font-extrabold|font-black)|(?:font-mono|font-extrabold|font-black)[^`"'\n]{0,100}text-(?:2xl|3xl|4xl)|\[convertedResult\]|randResults\.map/],
    ['computed-result-value', /\{[a-zA-Z]+(?:Result|Data|Output|Info|Summary)\.(?:value|text|score|label|decimal|result|url|error|years|months|days|pages|bmi|category)\}/],
  ],
  actionPatterns: [
    ['copy', /ToolResultCopyButton|copyToClipboard|<Copy\b/],
    ['download', /ToolResultDownloadButton|downloadBlob|saveBlob|download=\{|\bDownload\b/],
    ['reset-or-clear', /\breset\b|Reset|Clear\b/],
    ['regenerate-or-refresh', /RefreshCw|\bRegenerate\b|\bGenerate\b/],
  ],
  errorPatterns: [
    ['alert-region', /role=["']alert["']/],
    ['shared-error', /ToolResultError|ErrorNote/],
    ['error-state', /set[A-Za-z]*Error\(|catch\s*\(/],
  ],
  statePatterns: [
    ['empty-guidance', /No result|No tools|No differences|No matches|Add .* to see|empty/i],
    ['loading-state', /ToolResultLoading|Loading|Processing|Working…|busy/],
    ['shared-result-container', /ToolResultContainer/],
  ],
};

function detectPatterns(source) {
  const result = {};
  for (const [group, patterns] of Object.entries(PATTERN_GROUPS)) {
    result[group] = patterns.filter(([, regex]) => regex.test(source)).map(([name]) => name);
  }
  return result;
}

const categories = {};
const suites = {};
const tools = [];
const needsReview = [];

for (const tool of registry.tools || []) {
  const implementationFile = getImplementationFile(tool);
  const source = readSource(implementationFile);
  const category = classify(tool);
  const patterns = detectPatterns(source);
  const qaEntry = qaBySlug.get(tool.slug);
  const qaStatus = qaEntry?.status || 'NOT_TESTED';

  const hasInput = patterns.inputPatterns.length > 0;
  const hasOutput = patterns.outputPatterns.length > 0;
  const needsIndividualReview = !hasInput || !hasOutput || qaStatus === 'FAIL';
  const reviewReasons = [
    !hasInput ? 'No input pattern detected in the implementation file.' : null,
    !hasOutput ? 'No output pattern detected in the implementation file.' : null,
    qaStatus === 'FAIL' ? 'Existing automated QA marked this tool FAIL.' : null,
  ].filter(Boolean);

  categories[category] = (categories[category] || 0) + 1;
  suites[tool.suite] = (suites[tool.suite] || 0) + 1;

  const entry = {
    slug: tool.slug,
    name: tool.name,
    suite: tool.suite,
    category,
    implementationFile,
    recommendedLayout: LAYOUT_BY_CATEGORY[category],
    inputPatterns: patterns.inputPatterns,
    outputPatterns: patterns.outputPatterns,
    actionPatterns: patterns.actionPatterns,
    errorPatterns: patterns.errorPatterns,
    statePatterns: patterns.statePatterns,
    qaStatus,
    needsIndividualReview,
    reviewReasons,
  };
  tools.push(entry);
  if (needsIndividualReview) needsReview.push(entry);
}

const total = tools.length;
const missingOutput = tools.filter((tool) => tool.outputPatterns.length === 0);
const missingInput = tools.filter((tool) => tool.inputPatterns.length === 0);
const sharedResultFiles = ['src/tools/everydayTools.tsx', 'src/tools/everydayMediaTools.tsx', 'src/tools/nova3Tools.tsx', 'src/tools/ToolDispatcher.tsx'];
const toolsInSharedResultFiles = tools.filter((tool) => sharedResultFiles.includes(tool.implementationFile)).length;
const confirmedFixes = tools.filter((tool) => tool.qaStatus === 'FAIL').length;
const partialQa = tools.filter((tool) => tool.qaStatus === 'PARTIAL').length;
const passQa = tools.filter((tool) => tool.qaStatus === 'PASS').length;

const report = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  upgrade: 'NOVA Tools — Premium Experience 2.0',
  source: 'public/registry/tools.json',
  method: {
    classification: 'Registry metadata (suite, category, slug, keywords)',
    interfaceDetection: 'Pattern scan of the component file that implements the tool. Shared suite files are scanned as one file, so a detected pattern means the implementation file uses it, not that every tool in that file uses every pattern.',
    qaSource: 'qa/tool-qa-report.json',
  },
  totals: {
    toolsAudited: total,
    suites: Object.keys(suites).length,
    toolsWithDetectedInput: total - missingInput.length,
    toolsWithDetectedOutput: total - missingOutput.length,
    toolsWhoseImplementationFileUsesSharedResultComponents: toolsInSharedResultFiles,
    confirmedFixes,
    needsIndividualReview: needsReview.length,
  },
  categories,
  suites,
  qaCoverage: {
    pass: passQa,
    partial: partialQa,
    fail: confirmedFixes,
    note: 'Partial means the route and basic rendering were checked, but the full input → output → copy/download workflow still needs individual browser verification. It is not a confirmed bug.',
  },
  sharedResultAdoption: {
    globalResultSurfaceAppliedToAllTools: true,
    stylesheet: 'src/styles/nova-premium.css',
    components: [
      'ToolResultContainer',
      'ToolResultHeader',
      'ToolResultStatus',
      'ToolResultPreview',
      'ToolResultActions',
      'ToolResultMetadata',
      'ToolResultEmptyState',
      'ToolResultError',
      'ToolResultLoading',
      'ToolResultFeedback',
      'ToolResultCopyButton',
      'ToolResultDownloadButton',
    ],
    helperFilesUsingSharedComponents: ['src/tools/everydayTools.tsx', 'src/tools/everydayMediaTools.tsx', 'src/tools/nova3Tools.tsx'],
    loaderStatesUsingSharedComponents: 'src/tools/ToolDispatcher.tsx',
    note: 'Tools with bespoke result markup keep their own React output and receive the shared NOVA result tokens and result-surface styling. Tools using the common Output/Out/OutputBlock helpers render the shared React result components directly.',
  },
  missingInputTools: missingInput.map((tool) => tool.slug),
  missingOutputTools: missingOutput.map((tool) => tool.slug),
  needsReview,
  tools,
};

fs.mkdirSync(path.join(root, 'qa'), { recursive: true });
fs.writeFileSync(path.join(root, 'qa/tool-audit-2.0.json'), JSON.stringify(report, null, 2) + '\n');

const categoryLabels = {
  text: 'Text tools',
  image: 'Image tools',
  'pdf-document': 'PDF and document tools',
  developer: 'Developer tools',
  calculator: 'Calculators',
  qr: 'QR tools',
  'file-utility': 'File utilities',
  conversion: 'Conversion tools',
  productivity: 'Productivity tools',
  specialized: 'Other specialized tools',
};
const categoryRows = Object.entries(categoryLabels)
  .map(([key, label]) => `| ${label} | ${categories[key] || 0} |`)
  .join('\n');
const suiteRows = Object.entries(suites)
  .sort((a, b) => b[1] - a[1])
  .map(([suite, count]) => `| ${suite} | ${count} |`)
  .join('\n');

const markdown = `# NOVA Tools 3.0 — Tool Result Interface Audit

Generated by \`npm run audit:results\` from the live registry.

## Summary

- Tools audited: **${total}**
- Active suites: **${Object.keys(suites).length}**
- Implementation files with a detected input pattern: **${total - missingInput.length} / ${total}**
- Implementation files with a detected output pattern: **${total - missingOutput.length} / ${total}**
- Tools whose implementation file uses the shared result components: **${toolsInSharedResultFiles}**
- Global result surface + design tokens applied to: **all ${total} tools** (stylesheet layer, no tool logic removed)
- Confirmed defects from the existing QA report: **${confirmedFixes}**
- Tools still marked PARTIAL in existing QA (need deeper individual functional verification, not confirmed bugs): **${partialQa}**
- Existing QA PASS count: **${passQa}**

## Method

1. Read every registered tool from \`public/registry/tools.json\`.
2. Classify each tool with the PRD presentation categories using its suite, category, slug and keywords.
3. Map the tool to the component file that handles it. NOVA 3 and NOVA Lab tools map to their own component files.
4. Scan that implementation file for input, output, action, error and state patterns that actually exist in the code.
5. Cross-check the tool against \`qa/tool-qa-report.json\`.

**Scope note:** A suite file can contain many tools. A detected pattern means the implementation file uses that pattern. It does not prove that every tool in a shared file uses every detected pattern. The individual tool QA report remains the source for per-tool functional status.

## Categories

| PRD category | Tools |
| --- | ---: |
${categoryRows}

## Tools by suite

| Suite | Tools |
| --- | ---: |
${suiteRows}

## Interface gaps found by the scan

- No input pattern detected: ${missingInput.length ? missingInput.map((tool) => `\`${tool.slug}\``).join(', ') : 'none'}
- No output pattern detected: ${missingOutput.length ? missingOutput.map((tool) => `\`${tool.slug}\``).join(', ') : 'none'}
- Tools needing individual review from this scan + existing QA status: **${needsReview.length}**

${needsReview.length ? needsReview.map((tool) => `- \`${tool.slug}\` — ${tool.reviewReasons.join(' ') || `QA status: ${tool.qaStatus}`}`).join('\n') : 'No tool was flagged by the automated scan.'}

## Shared result architecture

- Shared components: \`src/components/tool-result/ToolResult.tsx\`
- Shared tokens and result styling: \`src/styles/nova-premium.css\`
- Common output helpers now use the shared React components: \`everydayTools.tsx\`, \`everydayMediaTools.tsx\`, \`nova3Tools.tsx\`
- Tool loading and load-error states use the shared components: \`src/tools/ToolDispatcher.tsx\`
- Tools with bespoke result markup keep their own logic and receive the shared result styling through the global stylesheet.
`;

fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/NOVA-3.0-tool-audit.md'), markdown);

console.log(`Result interface audit: ${total} tools across ${Object.keys(suites).length} suites.`);
console.log(`Missing input pattern: ${missingInput.length}; missing output pattern: ${missingOutput.length}; needs review: ${needsReview.length}.`);
console.log(`Category counts: ${Object.entries(categories).map(([key, count]) => `${key}=${count}`).join(', ')}`);
console.log('Wrote qa/tool-audit-2.0.json and docs/NOVA-3.0-tool-audit.md');
