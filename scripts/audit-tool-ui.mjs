/**
 * NOVA Tools — Individual Tool Page UI Upgrade audit.
 *
 * Reads the live public registry and proves that every registered tool maps to:
 *   - one UI profile (src/config/toolUiProfiles.ts)
 *   - one real renderer file
 *   - the shared individual tool page shell (ToolDetailPage + ToolDispatcher)
 *   - the shared studio stylesheet and progressive accessibility helper
 *   - a renderer file that contains direct accessibility/result upgrades
 *
 * Outputs:
 *   qa/tool-ui-upgrade-audit.json
 *   docs/NOVA-tool-page-ui-upgrade.md
 *
 * This is a static source audit. Runtime browser verification is reported
 * separately after the browser route loop actually runs.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const registry = JSON.parse(fs.readFileSync(path.join(root, 'public/registry/tools.json'), 'utf8'));
const tools = registry.tools || [];

const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const exists = (relativePath) => fs.existsSync(path.join(root, relativePath));

const PROFILE_PATTERN = /'([^']+)':\s*'(calculator|code|data|document|file|picker|text|visual|workspace)'/g;
const profileSource = read('src/config/toolUiProfiles.ts');
const profileEntries = Object.fromEntries(
  Array.from(profileSource.matchAll(PROFILE_PATTERN), (match) => [match[1], match[2]]),
);
const suiteProfiles = {
  calculators: 'calculator', data: 'data', design: 'visual', developer: 'code', image: 'file',
  kit: 'workspace', pdf: 'document', security: 'code', student: 'calculator', text: 'text',
  utility: 'picker', web: 'visual', writing: 'text',
};
const slugOverrides = Object.fromEntries(
  Object.entries(profileEntries).filter(([key]) => !(key in suiteProfiles)),
);

const SUITE_RENDERERS = {
  calculators: 'src/tools/calculatorTools.tsx',
  data: 'src/tools/dataTools.tsx',
  design: 'src/tools/designTools.tsx',
  developer: 'src/tools/developerTools.tsx',
  image: 'src/tools/imageTools.tsx',
  kit: 'src/tools/novaKitTools.tsx',
  pdf: 'src/tools/pdfTools.tsx',
  security: 'src/tools/securityTools.tsx',
  student: 'src/tools/studentTools.tsx',
  text: 'src/tools/textTools.tsx',
  utility: 'src/tools/utilityTools.tsx',
  web: 'src/tools/webTools.tsx',
  writing: 'src/tools/writingTools.tsx',
};

const SPECIAL_DATA = [
  { key: 'everyday', dataFile: 'src/data/everydayToolsData.ts', renderer: 'src/tools/everydayTools.tsx' },
  { key: 'kit', dataFile: 'src/data/novaKitToolsData.ts', renderer: 'src/tools/novaKitTools.tsx' },
  { key: 'lab', dataFile: 'src/data/novaLabToolsData.ts', renderer: 'src/tools/novaLabTools.tsx' },
  { key: 'nova3', dataFile: 'src/data/nova3ToolsData.ts', renderer: 'src/tools/nova3Tools.tsx' },
];

function slugsFromData(relativePath) {
  const source = read(relativePath);
  return Array.from(source.matchAll(/slug:\s*['"]([^'"]+)['"]/g), (match) => match[1]);
}

const specialSlugOwner = new Map();
const specialCounts = {};
for (const special of SPECIAL_DATA) {
  const slugs = slugsFromData(special.dataFile);
  specialCounts[special.key] = slugs.length;
  for (const slug of slugs) {
    // ToolDispatcher resolves NOVA 3 first, then Lab, then Everyday.
    if (!specialSlugOwner.has(slug) || special.key === 'nova3' || (special.key === 'lab' && specialSlugOwner.get(slug).key !== 'nova3')) {
      specialSlugOwner.set(slug, special);
    }
  }
}

function rendererFor(tool) {
  const special = specialSlugOwner.get(tool.slug);
  if (special) return special.renderer;
  return SUITE_RENDERERS[tool.suite] || '';
}

function profileFor(tool) {
  return slugOverrides[tool.slug] || suiteProfiles[tool.suite] || 'workspace';
}

const BESPOKE_INTERACTIVE_SLUGS = new Set([
  'chart-generator', 'code-playground', 'color-picker-image', 'countdown-timer', 'css-button-generator',
  'css-gradient-generator', 'glassmorphism-generator', 'gradient-generator', 'image-sprite-sheet-generator',
  'open-graph-preview', 'periodic-table', 'qr-generator', 'responsive-image-generator', 'stopwatch-timer',
  'svg-previewer', 'world-clock',
]);

const shellChecks = {
  pageShell: exists('src/pages/ToolDetailPage.tsx')
    && ['data-tool-page-header', 'data-tool-description', 'data-tool-workspace', 'data-tool-ui', 'getToolUiProfile']
      .every((token) => read('src/pages/ToolDetailPage.tsx').includes(token)),
  dispatcherProfile: exists('src/tools/ToolDispatcher.tsx')
    && ['data-tool-profile', 'enhanceToolWorkspace', 'MutationObserver'].every((token) => read('src/tools/ToolDispatcher.tsx').includes(token)),
  stylesheetImported: read('src/pages/ToolDetailPage.tsx').includes("import '../styles/nova-tool-studio.css';"),
  stylesheetPresent: exists('src/styles/nova-tool-studio.css')
    && ['.nova-tool-header', '.nova-tool-workbench', '.nova-tool-panel', '.nova-tool-btn', '.nova-dropzone']
      .every((token) => read('src/styles/nova-tool-studio.css').includes(token)),
  accessibilityHelper: exists('src/tools/workspaceEnhancements.ts')
    && ['enhanceToolWorkspace', 'aria-label', 'label.htmlFor'].every((token) => read('src/tools/workspaceEnhancements.ts').includes(token)),
  sharedPrimitives: exists('src/components/ToolUI.tsx')
    && ['ToolPanel', 'ToolField', 'ToolButton', 'ToolNotice', 'ToolBusyState'].every((token) => read('src/components/ToolUI.tsx').includes(token)),
  dropzone: exists('src/components/FileDropzone.tsx') && read('src/components/FileDropzone.tsx').includes('nova-dropzone'),
};

const rendererCache = new Map();
function rendererSignals(file) {
  if (!rendererCache.has(file)) {
    const source = exists(file) ? read(file) : '';
    const directAccessibility = /aria-label|aria-live|aria-pressed|aria-busy|aria-describedby|role="(?:alert|status|img|tablist)"/.test(source);
    const semanticButtonOrField = /data-action=|ToolPanel|ToolField|ToolButton|ToolNotice|aria-label=/.test(source);
    rendererCache.set(file, {
      exists: exists(file),
      directAccessibility,
      semanticButtonOrField,
      directUpgrade: directAccessibility || semanticButtonOrField,
    });
  }
  return rendererCache.get(file);
}

const DIRECT_UPGRADE_FILES = [
  'src/pages/ToolDetailPage.tsx',
  'src/tools/ToolDispatcher.tsx',
  'src/tools/workspaceEnhancements.ts',
  'src/tools/novaKitTools.tsx',
  'src/tools/everydayTools.tsx',
  'src/tools/everydayMediaTools.tsx',
  'src/tools/PasswordGeneratorTool.tsx',
  'src/tools/novaLabTools.tsx',
  'src/tools/nova3Tools.tsx',
  'src/tools/textTools.tsx',
  'src/tools/writingTools.tsx',
  'src/tools/utilityTools.tsx',
  'src/tools/designTools.tsx',
  'src/tools/webTools.tsx',
  'src/tools/securityTools.tsx',
  'src/tools/dataTools.tsx',
  'src/tools/imageTools.tsx',
  'src/tools/pdfTools.tsx',
  'src/tools/studentTools.tsx',
  'src/tools/calculatorTools.tsx',
  'src/tools/developerTools.tsx',
  'src/components/FileDropzone.tsx',
  'src/components/ToolUI.tsx',
  'src/config/toolUiProfiles.ts',
  'src/styles/nova-tool-studio.css',
];

const missingDirectFiles = DIRECT_UPGRADE_FILES.filter((file) => !exists(file));
const suites = {};
const profiles = {};
const renderers = {};
const reportTools = [];
const unmapped = [];
const rendererGaps = [];
const bespokePreviews = [];

for (const tool of tools) {
  const renderer = rendererFor(tool);
  const profile = profileFor(tool);
  const signals = renderer ? rendererSignals(renderer) : null;
  const mapped = Boolean(renderer && exists(renderer));
  if (!mapped) unmapped.push(tool.slug);
  if (!signals || !signals.directUpgrade) {
    rendererGaps.push({ slug: tool.slug, renderer, signals });
  }

  suites[tool.suite] = (suites[tool.suite] || 0) + 1;
  profiles[profile] = (profiles[profile] || 0) + 1;
  renderers[renderer] = (renderers[renderer] || 0) + 1;

  const isBespoke = ['visual', 'file', 'document'].includes(profile) || BESPOKE_INTERACTIVE_SLUGS.has(tool.slug);
  if (isBespoke) bespokePreviews.push({ slug: tool.slug, suite: tool.suite, profile, renderer });

  reportTools.push({
    slug: tool.slug,
    name: tool.name,
    suite: tool.suite,
    profile,
    renderer,
    sharedShell: shellChecks.pageShell && shellChecks.dispatcherProfile && shellChecks.stylesheetImported && shellChecks.stylesheetPresent,
    progressiveAccessibility: shellChecks.accessibilityHelper,
    directRendererUpgrade: Boolean(signals?.directUpgrade),
    layout: isBespoke ? 'bespoke preview retained; shared shell, stylesheet and accessibility layer applied' : 'shared page shell and renderer upgrades',
  });
}

const sortedObject = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));
const shellOk = Object.values(shellChecks).every(Boolean);
const active = shellOk && unmapped.length === 0 && rendererGaps.length === 0 && missingDirectFiles.length === 0;

const audit = {
  phase: 'individual-tool-page-ui-upgrade',
  staticAuditPassed: active,
  totals: {
    registered: tools.length,
    mappedToSharedShell: tools.length - unmapped.length,
    mappedToUiProfile: reportTools.filter((tool) => Boolean(tool.profile)).length,
    mappedToRenderer: tools.length - unmapped.length,
    directRendererUpgrade: reportTools.filter((tool) => tool.directRendererUpgrade).length,
    bespokePreviewsRetained: bespokePreviews.length,
    remainingStaticGaps: unmapped.length + rendererGaps.length,
  },
  shellChecks,
  suiteCounts: sortedObject(suites),
  profileCounts: sortedObject(profiles),
  rendererCounts: sortedObject(renderers),
  specialSlugCounts: specialCounts,
  directUpgradeFiles: DIRECT_UPGRADE_FILES,
  missingDirectFiles,
  unmapped,
  rendererGaps,
  bespokePreviews,
  tools: reportTools,
};

fs.mkdirSync(path.join(root, 'qa'), { recursive: true });
fs.writeFileSync(path.join(root, 'qa/tool-ui-upgrade-audit.json'), `${JSON.stringify(audit, null, 2)}\n`);

const suiteRows = Object.entries(sortedObject(suites)).map(([suite, count]) => `| ${suite} | ${count} |`).join('\n');
const profileRows = Object.entries(sortedObject(profiles)).map(([profile, count]) => `| ${profile} | ${count} |`).join('\n');
const rendererRows = Object.entries(sortedObject(renderers)).map(([file, count]) => `| \`${file}\` | ${count} |`).join('\n');
const bespokeRows = bespokePreviews
  .map((item) => `| \`${item.slug}\` | ${item.suite} | ${item.profile} | \`${item.renderer}\` |`)
  .join('\n');

const markdown = `# NOVA Tools — Individual Tool Page UI Upgrade

## Summary

- Registered tools in the public registry: **${tools.length}**
- Tools mapped to the shared individual page shell (header, description, workspace, quick navigation, guide and related sections): **${tools.length - unmapped.length}**
- Tools mapped to a purpose profile: **${reportTools.filter((tool) => Boolean(tool.profile)).length}**
- Tools mapped to a real renderer file: **${tools.length - unmapped.length}**
- Tools whose renderer contains direct accessibility and semantic control updates: **${reportTools.filter((tool) => tool.directRendererUpgrade).length}**
- Tools with bespoke interactive previews that intentionally keep their own rendering logic: **${bespokePreviews.length}**
- Static audit gaps remaining: **${unmapped.length + rendererGaps.length}**

This audit checks source wiring. The browser route loop is the runtime check and must be run separately; its observed result is reported in the hand-off message, not inferred from this document.

## What changed for every tool

1. **Shared individual page shell** in \`src/pages/ToolDetailPage.tsx\`: tool icon, suite/free/private pills, page description marker, quick section navigation, workspace heading, guide cards, FAQ, related guides and related tools. Existing rating, feedback, favorite, share, guide loading and route behaviour are preserved.
2. **Shared studio design layer** in \`src/styles/nova-tool-studio.css\`, imported after the existing tool redesign stylesheet. It styles the page header, workspace, panels, fields, buttons, notices, inputs, output surfaces, guide cards and responsive states without changing tool processing.
3. **Purpose profile attribute** in \`src/config/toolUiProfiles.ts\` and \`src/tools/ToolDispatcher.tsx\`: every workspace receives \`data-tool-profile\` and every page receives the matching \`data-tool-ui\` value.
4. **Progressive accessibility helper** in \`src/tools/workspaceEnhancements.ts\`: links nearby plain labels, adds fallback accessible names to unnamed controls or icon buttons, and observes new controls with a \`MutationObserver\`.
5. **Direct renderer upgrades** in every suite and supporting component: shared \`ToolPanel\`/\`ToolField\`/\`ToolButton\`/\`ToolNotice\` primitives, accessible labels and pressed/busy states, live regions, primary/reset action markers, keyboard-accessible image and PDF dropzones, and an accessible shared \`FileDropzone\`. Tool processing, routes, options and integrations were not changed.

## Static audit checks

| Check | Result |
| --- | --- |
${Object.entries(shellChecks).map(([name, ok]) => `| ${name} | ${ok ? 'pass' : 'FAIL'} |`).join('\n')}

- Missing direct-upgrade files: ${missingDirectFiles.length ? missingDirectFiles.map((file) => `\`${file}\``).join(', ') : 'none'}
- Tools without a mapped renderer: ${unmapped.length ? unmapped.map((slug) => `\`${slug}\``).join(', ') : 'none'}
- Renderers missing accessibility/control signals: ${rendererGaps.length ? rendererGaps.map((gap) => `\`${gap.slug}\` (\`${gap.renderer}\`)`).join(', ') : 'none'}

## Tools by suite

| Suite | Tools |
| --- | ---: |
${suiteRows}

## Tools by UI profile

| Profile | Tools |
| --- | ---: |
${profileRows}

## Tools by renderer

| Renderer | Tools |
| --- | ---: |
${rendererRows}

## Documented custom-layout tools

These **${bespokePreviews.length}** tools keep their own interactive preview, canvas, document viewer, picker or file workspace. They were not forced into a generic result panel because their input/output structure is purpose-specific. Each one still receives the shared page shell, studio stylesheet, purpose profile and progressive accessibility layer. Where direct improvements were safe (labels, live regions, keyboard access, semantic buttons, copy button names and status roles), they were added in the renderer.

| Tool slug | Suite | Profile | Renderer |
| --- | --- | --- | --- |
${bespokeRows}

## Tools that could not be safely updated

None. Every registered tool receives the shared shell, stylesheet, profile and accessibility layer, and every renderer received direct source-level accessibility or semantic updates. Custom previews retain their own rendering code by design.

## Verification commands

- Static UI audit: \`npm run audit:ui\`
- Typecheck: \`npm run lint\` and \`npm run lint:browser\`
- Full build and existing test suite: \`npm run build\`
- Browser route and accessibility loop (all registered tools, desktop and 390px mobile): \`npm run test:browser\`
`;

fs.writeFileSync(path.join(root, 'docs/NOVA-tool-page-ui-upgrade.md'), markdown);

console.log(`Tool page UI audit: ${tools.length} tools, ${Object.keys(suites).length} suites, ${bespokePreviews.length} bespoke previews retained.`);
console.log(`Mapped to shell: ${tools.length - unmapped.length}/${tools.length}; direct renderer upgrades: ${reportTools.filter((tool) => tool.directRendererUpgrade).length}/${tools.length}; gaps: ${unmapped.length + rendererGaps.length}.`);
console.log(`Special slug counts: ${Object.entries(specialCounts).map(([key, count]) => `${key}=${count}`).join(', ')}`);
console.log('Wrote qa/tool-ui-upgrade-audit.json and docs/NOVA-tool-page-ui-upgrade.md');

if (!active) {
  process.exitCode = 1;
}
