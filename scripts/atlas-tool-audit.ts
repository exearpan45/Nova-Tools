/**
 * ATLAS / NOVA 2026 tool inventory.
 *
 * Builds a per-tool record for every entry in the generated catalog so the
 * redesign report can quote exact counts instead of estimates. It reads the
 * same modules the app uses (`toolCatalog.generated`, `toolWorkflows`, the
 * batch slug sets) and writes:
 *   - qa/atlas-tool-inventory.json
 *   - docs/NOVA-ATLAS-TOOL-INVENTORY.md
 *
 * Status is deliberately conservative:
 *   - "template-styled"      the shared ATLAS/2026 workspace layer applies
 *   - "browser-rendered"     additionally opened in the preview browser
 *   - interactionTested      only true when upload -> process -> download was
 *                            actually exercised (none at the time of writing)
 *
 * Run: npx tsx scripts/atlas-tool-audit.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_CATALOG } from '../src/data/toolCatalog.generated';
import { getToolTemplate, TOOL_TEMPLATES } from '../src/config/toolWorkflows';
import { NOVA3_TOOL_SLUGS } from '../src/data/nova3ToolsData';
import { LAB_TOOL_SLUGS } from '../src/data/novaLabToolsData';
import { EVERYDAY_TOOLS } from '../src/data/everydayToolsData';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EVERYDAY_SLUGS = new Set(EVERYDAY_TOOLS.map((tool) => tool.slug));

/** Mirrors SUITE_LOADERS in src/tools/ToolDispatcher.tsx. */
const SUITE_MODULES: Record<string, string> = {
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
  kit: 'src/tools/novaKitTools.tsx',
  lab: 'src/tools/novaLabTools.tsx',
  nova3: 'src/tools/nova3Tools.tsx',
  everyday: 'src/tools/everydayTools.tsx (re-exports everydayMediaTools.tsx)',
};

function rendererFor(tool: { slug: string; suite: string }): string {
  if (NOVA3_TOOL_SLUGS.has(tool.slug)) return 'nova3';
  if (LAB_TOOL_SLUGS.has(tool.slug)) return 'lab';
  if (EVERYDAY_SLUGS.has(tool.slug)) return 'everyday';
  return tool.suite;
}

/**
 * Preview-browser evidence gathered by hand with check_preview on
 * 2026-12-31. A record here means the route returned HTTP 200 with no page
 * errors and no horizontal overflow. It does NOT mean the tool was operated.
 */
const RENDER_EVIDENCE: Record<string, { viewport: string; note: string }> = {
  'image-compressor': {
    viewport: 'desktop 1365x860',
    note: 'Template header, dropzone and guide rendered under the 2026 tokens. Upload/compress/download not exercised.',
  },
  'pdf-compressor': {
    viewport: 'desktop 1365x860',
    note: 'PDF workspace head and dropzone rendered; dropzone tile icon still uses a rose tint. Upload/compress/download not exercised.',
  },
};

interface InventoryRow {
  slug: string;
  name: string;
  suite: string;
  category: string;
  template: string;
  templateLabel: string;
  renderer: string;
  rendererModule: string;
  designLayer: 'atlas-template + nova-2026 + nova-light';
  status: 'browser-rendered' | 'template-styled';
  browserRendered: boolean;
  interactionTested: boolean;
  evidence: string;
}

const rows: InventoryRow[] = TOOL_CATALOG.map((tool) => {
  const template = getToolTemplate(tool);
  const renderer = rendererFor(tool);
  const evidence = RENDER_EVIDENCE[tool.slug];
  return {
    slug: tool.slug,
    name: tool.name,
    suite: tool.suite,
    category: tool.category || '',
    template,
    templateLabel: TOOL_TEMPLATES[template].label,
    renderer,
    rendererModule: SUITE_MODULES[renderer] || 'unknown',
    designLayer: 'atlas-template + nova-2026 + nova-light',
    status: evidence ? 'browser-rendered' : 'template-styled',
    browserRendered: Boolean(evidence),
    interactionTested: false,
    evidence: evidence ? `${evidence.viewport} — ${evidence.note}` : '',
  };
});

function countBy(key: (row: InventoryRow) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows) out[key(row)] = (out[key(row)] || 0) + 1;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

const uniqueSlugs = new Set(rows.map((row) => row.slug));
const unknownTemplates = rows.filter((row) => !TOOL_TEMPLATES[row.template as keyof typeof TOOL_TEMPLATES]);
const unknownRenderers = rows.filter((row) => row.rendererModule === 'unknown');

const summary = {
  generatedAt: new Date().toISOString(),
  discovered: rows.length,
  uniqueSlugs: uniqueSlugs.size,
  bySuite: countBy((row) => row.suite),
  byTemplate: countBy((row) => row.templateLabel),
  byRenderer: countBy((row) => row.rendererModule),
  browserRendered: rows.filter((row) => row.browserRendered).length,
  interactionTested: rows.filter((row) => row.interactionTested).length,
  templateStyledOnly: rows.filter((row) => row.status === 'template-styled').length,
  unknownTemplates: unknownTemplates.map((row) => row.slug),
  unknownRenderers: unknownRenderers.map((row) => row.slug),
  deepBespokeRedesign: {
    note: 'Every tool page receives the shared workspace template layer (stage header, stage attributes, 2026 tokens). Per-tool JSX was not rewritten for the 2026 brief; the PDF Compressor deep JSX pass is still pending.',
    count: 0,
  },
  unverified: rows.filter((row) => !row.browserRendered).map((row) => row.slug),
  unverifiedInteraction: rows.map((row) => row.slug),
  designLayers: ['src/styles/nova-atlas-tools.css', 'src/styles/nova-2026.css', 'src/styles/nova-light.css (pure light)', 'src/tools/ToolDispatcher.tsx (stage attributes)'],
};

const jsonPath = resolve(ROOT, 'qa/atlas-tool-inventory.json');
mkdirSync(dirname(jsonPath), { recursive: true });
writeFileSync(jsonPath, `${JSON.stringify({ summary, tools: rows }, null, 2)}\n`, 'utf8');

/* ── Markdown report ─────────────────────────────────────────────────── */
const lines: string[] = [];
const table = (record: Record<string, number>) =>
  Object.entries(record).map(([key, value]) => `| ${key} | ${value} |`);

lines.push('# NOVA ATLAS / 2026 — Tool Inventory');
lines.push('');
lines.push(`Generated ${summary.generatedAt} by \`scripts/atlas-tool-audit.ts\` from the generated catalog, \`toolWorkflows.ts\` and the batch slug sets.`);
lines.push('');
lines.push('## Headline counts');
lines.push('');
lines.push('| Measure | Count |');
lines.push('| --- | --- |');
lines.push(`| Tools discovered in registry | ${summary.discovered} |`);
lines.push(`| Unique slugs | ${summary.uniqueSlugs} |`);
lines.push(`| Browser-rendered in preview (route opened, no page errors, no overflow) | ${summary.browserRendered} |`);
lines.push('| Upload → process → download exercised in browser | 0 |');
lines.push(`| Template-styled only (not yet opened in browser) | ${summary.templateStyledOnly} |`);
lines.push('| Tools with rewritten per-tool JSX for the 2026 brief | 0 |');
lines.push('');
lines.push('“Redesigned” in this inventory means the shared ATLAS + NOVA 2026 + Pure Light workspace layer — the template header, stage attributes and token set — applies to the tool page. It does not mean the tool’s own JSX or logic was rewritten. No tool was operated end-to-end in the preview browser, so none is marked interaction-tested.');
lines.push('');
lines.push('## By suite');
lines.push('');
lines.push('| Suite | Tools |');
lines.push('| --- | --- |');
lines.push(...table(summary.bySuite));
lines.push('');
lines.push('## By workflow template');
lines.push('');
lines.push('| Template | Tools |');
lines.push('| --- | --- |');
lines.push(...table(summary.byTemplate));
lines.push('');
lines.push('## By renderer module');
lines.push('');
lines.push('| Module | Tools |');
lines.push('| --- | --- |');
lines.push(...table(summary.byRenderer));
lines.push('');
lines.push('## Verification status');
lines.push('');
lines.push('### Browser-rendered in preview (2)');
lines.push('');
lines.push('| Tool | Viewport | Evidence | Upload/process/download |');
lines.push('| --- | --- | --- | --- |');
for (const row of rows.filter((item) => item.browserRendered)) {
  lines.push(`| \`${row.slug}\` | ${RENDER_EVIDENCE[row.slug].viewport} | ${RENDER_EVIDENCE[row.slug].note} | Not exercised |`);
}
lines.push('');
lines.push(`### Template-styled, not browser-verified (${summary.templateStyledOnly})`);
lines.push('');
lines.push('These routes receive the shared template layer in source but were **not opened in the preview browser** during this pass. Treat them as unverified.');
lines.push('');
lines.push(summary.unverified.map((slug) => `\`${slug}\``).join(', '));
lines.push('');
lines.push('### Alignment checks');
lines.push('');
lines.push(`- Tools whose template could not be resolved: ${summary.unknownTemplates.length ? summary.unknownTemplates.join(', ') : 'none'}`);
lines.push(`- Tools whose renderer module could not be resolved: ${summary.unknownRenderers.length ? summary.unknownRenderers.join(', ') : 'none'}`);
lines.push('');
lines.push('## Known gaps');
lines.push('');
lines.push('- PDF Compressor: only the shared template layer is applied; the deep JSX pass in `src/tools/pdfTools.tsx` is pending. Its dropzone tile icon still uses a rose tint in the preview.');
lines.push('- Image tools: JSX in `src/tools/imageTools.tsx` is unchanged; the visible update comes from the template header and `.nova-dropzone` CSS. The `.atlas-img*` rules in `src/styles/nova-atlas-tools.css` are not referenced by any component.');
lines.push('- No tool logic, handler, route, upload, processing step, download or export was modified in this pass.');
lines.push('');
lines.push('Full per-tool records: `qa/atlas-tool-inventory.json`.');
lines.push('');

const mdPath = resolve(ROOT, 'docs/NOVA-ATLAS-TOOL-INVENTORY.md');
mkdirSync(dirname(mdPath), { recursive: true });
writeFileSync(mdPath, `${lines.join('\n')}\n`, 'utf8');

console.log(JSON.stringify({
  discovered: summary.discovered,
  uniqueSlugs: summary.uniqueSlugs,
  browserRendered: summary.browserRendered,
  templateStyledOnly: summary.templateStyledOnly,
  unknownTemplates: summary.unknownTemplates.length,
  unknownRenderers: summary.unknownRenderers.length,
  byTemplate: summary.byTemplate,
  byRenderer: summary.byRenderer,
}, null, 2));
