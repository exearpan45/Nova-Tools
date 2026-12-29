import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const registryPaths = ['src/data/toolsData.ts', 'src/data/everydayToolsData.ts', 'src/data/novaKitToolsData.ts', 'src/data/novaLabToolsData.ts', 'src/data/nova3ToolsData.ts'];
const registrySources = registryPaths.map((file) => ({ file, source: readFileSync(resolve(file), 'utf8') }));
const source = registrySources[0].source;
// These three file utilities are intentionally delegated from the PDF & Files
// suite component to the dedicated FileInspectorTool implementation.
const fileInspectorSource = readFileSync(resolve('src/tools/fileInspectorTools.tsx'), 'utf8');
const delegatedFileInspectorSlugs = new Set(['file-hash-checker', 'file-size-checker', 'file-type-detector']);
// The numbered/Bates/page-size PDF tools are delegated from NOVA Lab to the
// shared LabPdfTool component, which owns their per-slug handlers.
const labPdfSource = readFileSync(resolve('src/tools/novaLabPdfTools.tsx'), 'utf8');
const entryPattern = /\{\s*id:\s*['"]([^'"]+)['"][\s\S]*?slug:\s*['"]([^'"]+)['"][\s\S]*?name:\s*['"]([^'"]+)['"][\s\S]*?description:\s*['"]([^'"]+)['"]/g;
const entries = registrySources.flatMap(({ file, source: text }) => [...text.matchAll(entryPattern)]
  .map((match) => ({ file, id: match[1], slug: match[2], name: match[3], description: match[4] })));

const errors = [];
const warnings = [];
const ids = new Set();
const slugs = new Set();

for (const tool of entries) {
  for (const [field, value] of Object.entries(tool)) {
    if (!value.trim()) errors.push(`Empty ${field} for registry entry ${JSON.stringify(tool)}`);
  }
  if (ids.has(tool.id)) errors.push(`Duplicate tool id: ${tool.id}`);
  if (slugs.has(tool.slug)) errors.push(`Duplicate tool slug: ${tool.slug}`);
  ids.add(tool.id);
  slugs.add(tool.slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tool.slug)) errors.push(`Invalid URL slug: ${tool.slug}`);
  if (tool.description.length < 18) warnings.push(`Short description: ${tool.slug}`);
}

if (entries.length === 0) errors.push('No tool entries could be read from src/data/toolsData.ts.');
if (!source.includes('export const TOOLS_BY_SLUG')) errors.push('TOOLS_BY_SLUG export is missing.');

const relatedMatches = [...source.matchAll(/relatedSlugs:\s*\[([^\]]*)\]/g)];
for (const match of relatedMatches) {
  const related = [...match[1].matchAll(/['"]([^'"]+)['"]/g)].map((item) => item[1]);
  for (const slug of related) {
    if (!slugs.has(slug)) errors.push(`Related tool slug does not exist in registry: ${slug}`);
  }
}

// Cross-check hard-coded navigation and workflow links against the actual registry.
const workflowSource = readFileSync(resolve('src/data/workflowsData.ts'), 'utf8');
const dropZoneSource = readFileSync(resolve('src/components/SmartDropZone.tsx'), 'utf8');
const homeSource = readFileSync(resolve('src/pages/HomePage.tsx'), 'utf8');
const dispatcherSource = readFileSync(resolve('src/tools/ToolDispatcher.tsx'), 'utf8');

const suiteSource = readFileSync(resolve('src/data/suitesData.ts'), 'utf8');
const iconSource = readFileSync(resolve('src/components/ToolIcon.tsx'), 'utf8');
const iconMapStart = iconSource.indexOf('const ICONS:');
const iconMapOpen = iconSource.indexOf('{', iconMapStart);
const iconMapEnd = iconSource.indexOf('\n};', iconMapOpen);
if (iconMapStart < 0 || iconMapOpen < 0 || iconMapEnd < 0) {
  errors.push('ToolIcon registry map is missing.');
} else {
  const mappedIcons = new Set(
    iconSource.slice(iconMapOpen + 1, iconMapEnd).split(',').map((name) => name.trim()).filter(Boolean)
  );
  const registryIcons = [
    ...registrySources.flatMap(({ source: text }) => [...text.matchAll(/icon:\s*['"]([^'"]+)['"]/g)].map((match) => match[1])),
    ...[...suiteSource.matchAll(/icon:\s*['"]([^'"]+)['"]/g)].map((match) => match[1]),
  ];
  for (const icon of new Set(registryIcons)) {
    if (!mappedIcons.has(icon)) errors.push(`Icon is not mapped in ToolIcon: ${icon}`);
  }
}

const typesSource = readFileSync(resolve('src/types.ts'), 'utf8');

const workflowSlugs = [...workflowSource.matchAll(/toolSlug:\s*'([^']+)'/g)].map((match) => match[1]);
for (const slug of workflowSlugs) {
  if (!slugs.has(slug)) errors.push(`Workflow references missing tool slug: ${slug}`);
}

const dropZoneSlugs = [...dropZoneSource.matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]);
for (const slug of dropZoneSlugs) {
  if (!slugs.has(slug)) errors.push(`Smart file-drop suggestions reference missing tool slug: ${slug}`);
}

const quickActionBlock = homeSource.match(/const quickActions = \[([\s\S]*?)\];/);
if (!quickActionBlock) {
  errors.push('Could not locate homepage quick actions list.');
} else {
  const quickActionSlugs = [...quickActionBlock[1].matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]);
  for (const slug of quickActionSlugs) {
    if (!slugs.has(slug)) errors.push(`Homepage quick action references missing tool slug: ${slug}`);
  }
}

const suiteType = typesSource.match(/export type ToolSuite =([\s\S]*?);/);
const declaredSuites = suiteType ? [...suiteType[1].matchAll(/'([^']+)'/g)].map((match) => match[1]) : [];
// The dispatcher maps each suite to a lazy loader (`image: () => import(...)`),
// so accept either that map or a legacy switch case.
const dispatchedSuites = new Set([
  ...[...dispatcherSource.matchAll(/case '([^']+)'\s*:/g)].map((match) => match[1]),
  ...[...dispatcherSource.matchAll(/^\s{2}([a-z]+):\s*\(\)\s*=>\s*import\(/gm)].map((match) => match[1]),
]);
for (const suite of declaredSuites) {
  if (!dispatchedSuites.has(suite)) errors.push(`Tool suite has no dispatcher case: ${suite}`);
}

// Verify every registered tool is routed to a suite component that handles its slug.
const implementationPattern = /\{\s*id:\s*['"]([^'"]+)['"][\s\S]*?slug:\s*['"]([^'"]+)['"][\s\S]*?name:\s*['"]([^'"]+)['"][\s\S]*?description:\s*['"]([^'"]+)['"][\s\S]*?category:\s*['"]([^'"]+)['"]/g;
const implementationEntries = registrySources.flatMap(({ file, source: text }) => [...text.matchAll(implementationPattern)]
  .map((match) => ({ file, id: match[1], slug: match[2], name: match[3], category: match[5] })));
const explicitSuiteBlock = source.match(/\(\(\{([\s\S]*?)\}\)\s+as Record<string, ToolSuite>\)\[tool\.id\]/);
const explicitSuiteMap = new Map(
  explicitSuiteBlock
    ? [...explicitSuiteBlock[1].matchAll(/['"]([^'"]+)['"]:\s*['"]([^'"]+)['"]/g)].map((match) => [match[1], match[2]])
    : []
);
const categorySuiteMap = {
  Calculators: 'calculators',
  Converters: 'utility',
  Generators: 'security',
  'Text Tools': 'text',
  'Developer Tools': 'developer',
};
const componentBySuite = {
  image: 'imageTools',
  pdf: 'pdfTools',
  text: 'textTools',
  developer: 'developerTools',
  student: 'studentTools',
  calculators: 'calculatorTools',
  web: 'webTools',
  design: 'designTools',
  security: 'securityTools',
  data: 'dataTools',
  writing: 'writingTools',
  utility: 'utilityTools',
  everyday: 'everydayTools',
  kit: 'novaKitTools',
  lab: 'novaLabTools',
  nova3: 'nova3Tools',
};
const componentSources = new Map();
for (const [suite, component] of Object.entries(componentBySuite)) {
  componentSources.set(suite, readFileSync(resolve(`src/tools/${component}.tsx`), 'utf8'));
}
for (const tool of implementationEntries) {
  const suite = tool.file === 'src/data/everydayToolsData.ts'
    ? 'everyday'
    : tool.file === 'src/data/novaKitToolsData.ts'
    ? 'kit'
    : tool.file === 'src/data/novaLabToolsData.ts'
    ? 'lab'
    : tool.file === 'src/data/nova3ToolsData.ts'
    ? 'nova3'
    : explicitSuiteMap.get(tool.id)
    || (tool.id === 'qr-generator' ? 'web'
      : tool.id === 'temperature-converter' ? 'calculators'
      : tool.id === 'uuid-generator' || tool.id === 'timestamp-converter' ? 'developer'
      : categorySuiteMap[tool.category] || 'utility');
  const component = componentSources.get(suite);
  if (!component) {
    errors.push(`Tool ${tool.slug} maps to unknown suite: ${suite}`);
    continue;
  }
  // These two tools are intentionally handled by the shared text-statistics panel.
  const sharedTextStatistics = tool.slug === 'word-counter' || tool.slug === 'character-counter';
  const delegatedFileInspector = delegatedFileInspectorSlugs.has(tool.slug)
    && component.includes('isFileInspectorSlug')
    && component.includes('FileInspectorTool')
    && fileInspectorSource.includes(`'${tool.slug}'`);
  const delegatedLabPdf = component.includes('LAB_PDF_SLUGS')
    && component.includes('LabPdfTool')
    && labPdfSource.includes(`'${tool.slug}'`);
  if (!sharedTextStatistics && !delegatedFileInspector && !delegatedLabPdf && !component.includes(`'${tool.slug}'`) && !component.includes(`"${tool.slug}"`)) {
    errors.push(`No tool-specific handler reference found for ${tool.slug} in suite ${suite}`);
  }
}
if (implementationEntries.length !== entries.length) {
  errors.push(`Could only map ${implementationEntries.length} of ${entries.length} registry entries to suite implementations.`);
}

console.log(`NOVA Tools registry audit: ${entries.length} entries`);
console.log(`Unique IDs: ${ids.size}; unique slugs: ${slugs.size}`);
if (warnings.length) {
  console.warn(`Warnings (${warnings.length}):`);
  warnings.forEach((warning) => console.warn(`  - ${warning}`));
}
if (errors.length) {
  console.error(`Registry audit failed with ${errors.length} error(s):`);
  errors.forEach((error) => console.error(`  - ${error}`));
  process.exitCode = 1;
} else {
  console.log('Registry integrity checks passed.');
}
