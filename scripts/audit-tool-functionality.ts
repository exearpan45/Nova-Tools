/**
 * NOVA Tools — Phase 1 functionality inventory (static audit).
 *
 * Maps every registered catalog tool to:
 *   - the renderer module the dispatcher actually lazy-loads for it,
 *   - the workflow template shown around it,
 *   - whether its slug literal is present in that renderer source,
 *   - processing/dependency hints found in that renderer module,
 *   - existing automated test scripts that mention the slug or import a
 *     utility the renderer imports.
 *
 * This is deliberately a STATIC audit. Finding a slug and canvas/pdf/crypto
 * calls in source is not proof that a tool behaves correctly at runtime.
 * Tools are only marked verified when an entry exists in
 * qa/tool-functionality-evidence.json (recorded after an actual test or
 * browser run).
 *
 * Writes:
 *   - qa/tool-functionality-inventory.json
 *   - docs/NOVA-TOOL-FUNCTIONALITY-AUDIT.md
 *
 * Run: npx tsx scripts/audit-tool-functionality.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_CATALOG } from '../src/data/toolCatalog.generated';
import { EVERYDAY_TOOLS } from '../src/data/everydayToolsData';
import { LAB_TOOL_SLUGS } from '../src/data/novaLabToolsData';
import { NOVA3_TOOL_SLUGS } from '../src/data/nova3ToolsData';
import { getToolTemplate } from '../src/config/toolWorkflows';
import type { ToolDefinition } from '../src/types';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Same suite -> module table as SUITE_LOADERS in src/tools/ToolDispatcher.tsx. */
const RENDERER_FILES: Record<string, string> = {
  image: 'imageTools.tsx',
  pdf: 'pdfTools.tsx',
  text: 'textTools.tsx',
  developer: 'developerTools.tsx',
  student: 'studentTools.tsx',
  calculators: 'calculatorTools.tsx',
  web: 'webTools.tsx',
  design: 'designTools.tsx',
  security: 'securityTools.tsx',
  data: 'dataTools.tsx',
  writing: 'writingTools.tsx',
  utility: 'utilityTools.tsx',
  everyday: 'everydayTools.tsx',
  kit: 'novaKitTools.tsx',
  lab: 'novaLabTools.tsx',
  nova3: 'nova3Tools.tsx',
};

const EVERYDAY_TOOL_SLUGS = new Set(EVERYDAY_TOOLS.map((tool) => tool.slug));

interface EvidenceEntry {
  method: string;
  date: string;
  detail: string;
  /** 'browser-flow' or 'full' = real UI run; 'algorithm' / 'unit' = code-level tests only. */
  scope?: 'browser-flow' | 'algorithm' | 'unit' | 'full';
}

interface Evidence {
  notes?: string;
  tools?: Record<string, EvidenceEntry>;
}

interface ModuleInfo {
  loaderKey: string;
  file: string;
  toolCount: number;
  lines: number;
  imports: string[];
  utilImports: string[];
  riskMarkers: string[];
  testFiles: string[];
  testFilesImportingUtils: string[];
}

const PROCESSING_MARKERS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'canvas-2d', pattern: /getContext\(['"]2d['"]\)|toBlob\(|toDataURL\(/ },
  { label: 'pdf-lib', pattern: /pdf-lib|PDFDocument/ },
  { label: 'pdfjs-dist', pattern: /pdfjs-dist|getDocument\(/ },
  { label: 'web-crypto', pattern: /crypto\.subtle|crypto\.getRandomValues/ },
  { label: 'web-audio', pattern: /AudioContext|OfflineAudioContext/ },
  { label: 'file-reader', pattern: /FileReader|\.arrayBuffer\(\)|\.text\(\)/ },
  { label: 'blob-download', pattern: /new Blob\(|URL\.createObjectURL/ },
  { label: 'qr-library', pattern: /QRCode|qrcode/ },
  { label: 'network-fetch', pattern: /\bfetch\(/ },
  { label: 'worker', pattern: /new Worker\(|Worker\(/ },
  { label: 'local-storage', pattern: /localStorage|sessionStorage/ },
  { label: 'intl-format', pattern: /Intl\./ },
  { label: 'dompurify', pattern: /DOMPurify|sanitize/ },
];

const RISK_MARKERS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'eval(', pattern: /\beval\s*\(/ },
  { label: 'new Function', pattern: /new Function\s*\(/ },
  { label: 'fetch(', pattern: /\bfetch\s*\(/ },
  { label: 'dangerouslySetInnerHTML', pattern: /dangerouslySetInnerHTML/ },
  { label: 'Math.random', pattern: /Math\.random\s*\(/ },
  { label: 'document.write', pattern: /document\.write\s*\(/ },
  { label: 'TODO/FIXME', pattern: /TODO|FIXME|HACK/ },
];

const TEMPLATE_IO: Record<string, { input: string; output: string }> = {
  image: { input: 'Image file or pasted image source (template-inferred)', output: 'Processed image download/preview (template-inferred)' },
  pdf: { input: 'PDF file(s) or selected source files (template-inferred)', output: 'PDF file(s) or extracted text (template-inferred)' },
  text: { input: 'Pasted text (template-inferred)', output: 'Transformed text, copyable (template-inferred)' },
  code: { input: 'Pasted code/data text (template-inferred)', output: 'Formatted/validated/encoded text (template-inferred)' },
  data: { input: 'Structured data text or table file (template-inferred)', output: 'Table, JSON, CSV or converted data (template-inferred)' },
  calc: { input: 'Numeric fields (template-inferred)', output: 'Computed numeric result (template-inferred)' },
  generator: { input: 'Options/parameters (template-inferred)', output: 'Generated text, code, data or downloadable asset (template-inferred)' },
};

function readJson<T>(relativePath: string, fallback: T): T {
  const full = resolve(ROOT, relativePath);
  if (!existsSync(full)) return fallback;
  try {
    return JSON.parse(readFileSync(full, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function resolveLoaderKey(tool: Pick<ToolDefinition, 'slug' | 'suite'>): string {
  if (NOVA3_TOOL_SLUGS.has(tool.slug)) return 'nova3';
  if (LAB_TOOL_SLUGS.has(tool.slug)) return 'lab';
  if (EVERYDAY_TOOL_SLUGS.has(tool.slug)) return 'everyday';
  return tool.suite;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function quotedLiteralPattern(value: string): RegExp {
  return new RegExp(`['"\`]${escapeRegex(value)}['"\`]`);
}

function extractImports(source: string): { all: string[]; utils: string[] } {
  const all = new Set<string>();
  const utils = new Set<string>();
  const patterns = [
    /from\s+['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /import\s+['"]([^'"]+)['"]/g,
    /require\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const spec = match[1];
      all.add(spec);
      if (spec.startsWith('../utils/') || spec.startsWith('./utils/')) utils.add(spec);
    }
  }
  return { all: [...all].sort(), utils: [...utils].sort() };
}

function markersIn(text: string, markers: Array<{ label: string; pattern: RegExp }>): string[] {
  return markers.filter((marker) => marker.pattern.test(text)).map((marker) => marker.label);
}

function windowAround(source: string, index: number, radius: number): string {
  return source.slice(Math.max(0, index - radius), Math.min(source.length, index + radius));
}

function slugIndexIn(source: string, slug: string): number {
  const pattern = quotedLiteralPattern(slug);
  const match = pattern.exec(source);
  return match ? match.index : -1;
}

function main() {
  const evidence = readJson<Evidence>('qa/tool-functionality-evidence.json', {
    notes: 'No runtime evidence recorded yet.',
    tools: {},
  });
  const evidenceTools = evidence.tools ?? {};

  const rendererDir = resolve(ROOT, 'src/tools');
  const testDir = resolve(ROOT, 'scripts');
  const testFileNames = readdirSync(testDir)
    .filter((name) => /^test-.*\.(ts|mjs|js)$/.test(name))
    .sort();
  const testSources = new Map<string, string>(
    testFileNames.map((name) => [name, readFileSync(resolve(testDir, name), 'utf8')]),
  );

  // Cache renderer source analysis per loader key.
  const moduleCache = new Map<string, { source: string; imports: string[]; utils: string[] }>();
  const loadModule = (loaderKey: string) => {
    const cached = moduleCache.get(loaderKey);
    if (cached) return cached;
    const file = RENDERER_FILES[loaderKey] ?? RENDERER_FILES.developer;
    const source = readFileSync(resolve(rendererDir, file), 'utf8');
    const { all, utils } = extractImports(source);
    const loaded = { source, imports: all, utils };
    moduleCache.set(loaderKey, loaded);
    return loaded;
  };

  // For module-level test linkage: tests importing the same ../src/utils/... files.
  const moduleTests = new Map<string, { literal: string[]; utilImporters: string[] }>();
  const slugsByLoader = new Map<string, ToolDefinition[]>();
  for (const tool of TOOL_CATALOG) {
    const key = resolveLoaderKey(tool);
    const list = slugsByLoader.get(key) ?? [];
    list.push(tool);
    slugsByLoader.set(key, list);
  }
  for (const [loaderKey, tools] of slugsByLoader.entries()) {
    const mod = loadModule(loaderKey);
    const utilBaseNames = mod.utils.map((spec) => spec.split('/').pop() as string);
    const literal: string[] = [];
    const utilImporters: string[] = [];
    for (const [name, text] of testSources.entries()) {
      if (tools.some((tool) => quotedLiteralPattern(tool.slug).test(text))) literal.push(name);
      const importsSameUtil = mod.utils.some((spec) => {
        const base = spec.split('/').pop() as string;
        return text.includes(spec) || new RegExp(`utils/${escapeRegex(base)}['"]`).test(text);
      });
      if (importsSameUtil && utilBaseNames.length > 0) utilImporters.push(name);
    }
    moduleTests.set(loaderKey, { literal: literal.sort(), utilImporters: utilImporters.sort() });
  }

  const moduleSummaries: ModuleInfo[] = [];
  const tools = TOOL_CATALOG.map((tool) => {
    const loaderKey = resolveLoaderKey(tool);
    const file = RENDERER_FILES[loaderKey] ?? RENDERER_FILES.developer;
    const mod = loadModule(loaderKey);
    const template = getToolTemplate(tool);
    const index = slugIndexIn(mod.source, tool.slug);
    const located = index >= 0;
    const windowText = located ? windowAround(mod.source, index, 4000) : '';
    const processingHints = located ? markersIn(windowText, PROCESSING_MARKERS) : [];
    const directTests = testFileNames.filter((name) => quotedLiteralPattern(tool.slug).test(testSources.get(name) ?? ''));
    const evidenceEntry = evidenceTools[tool.slug];
    const browserVerified = evidenceEntry?.scope === 'browser-flow' || evidenceEntry?.scope === 'full';
    const classification = evidenceEntry
      ? browserVerified
        ? 'runtime-verified in browser'
        : 'tested (unit/algorithm) — UI flow unverified'
      : located
        ? 'unverified — static handler found'
        : 'unverified — handler not located statically';
    const io = TEMPLATE_IO[template] ?? TEMPLATE_IO.code;
    return {
      slug: tool.slug,
      name: tool.name,
      route: `/tools/${tool.slug}`,
      suite: tool.suite,
      category: tool.category,
      description: tool.description,
      loaderKey,
      rendererFile: `src/tools/${file}`,
      template,
      handlerLiteralLocated: located,
      handlerOccurrences: located ? (mod.source.match(new RegExp(quotedLiteralPattern(tool.slug).source, 'g')) ?? []).length : 0,
      processingHints,
      templateInferredInput: io.input,
      templateInferredOutput: io.output,
      moduleDependencies: mod.imports,
      moduleUtilImports: mod.utils,
      directTestFiles: directTests,
      moduleTestFiles: moduleTests.get(loaderKey)?.literal ?? [],
      moduleTestFilesImportingUtils: moduleTests.get(loaderKey)?.utilImporters ?? [],
      runtimeEvidence: evidenceEntry ?? null,
      classification,
      perToolRuntimeChecks: evidenceEntry ? 1 : 0,
    };
  });

  for (const [loaderKey, list] of [...slugsByLoader.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const file = RENDERER_FILES[loaderKey] ?? RENDERER_FILES.developer;
    const mod = loadModule(loaderKey);
    moduleSummaries.push({
      loaderKey,
      file: `src/tools/${file}`,
      toolCount: list.length,
      lines: mod.source.split('\n').length,
      imports: mod.imports,
      utilImports: mod.utils,
      riskMarkers: markersIn(mod.source, RISK_MARKERS),
      testFiles: moduleTests.get(loaderKey)?.literal ?? [],
      testFilesImportingUtils: moduleTests.get(loaderKey)?.utilImporters ?? [],
    });
  }

  const countBy = (values: string[]) => {
    const map = new Map<string, number>();
    for (const value of values) map.set(value, (map.get(value) ?? 0) + 1);
    return Object.fromEntries([...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
  };

  const summary = {
    totalTools: tools.length,
    handlerLocated: tools.filter((tool) => tool.handlerLiteralLocated).length,
    handlerNotLocated: tools.filter((tool) => !tool.handlerLiteralLocated).length,
    runtimeVerified: tools.filter((tool) => tool.runtimeEvidence).length,
    directTestReference: tools.filter((tool) => tool.directTestFiles.length > 0).length,
    withProcessingHints: tools.filter((tool) => tool.processingHints.length > 0).length,
    byClassification: countBy(tools.map((tool) => tool.classification)),
    byLoader: countBy(tools.map((tool) => tool.loaderKey)),
    bySuite: countBy(tools.map((tool) => tool.suite)),
    byTemplate: countBy(tools.map((tool) => tool.template)),
    byTemplateInputOutput: Object.fromEntries(Object.entries(TEMPLATE_IO).map(([key, io]) => [key, io])),
  };

  const inventory = {
    generatedAt: new Date().toISOString(),
    auditKind: 'static-inventory-v1',
    notes: [
      'Static audit only. Handler located means the slug literal appears in the renderer module the dispatcher lazy-loads; it is not proof of correct runtime behaviour.',
      'Processing hints are detected in a +/-4000 character window around the first slug literal in the renderer source and can be shared across neighbouring handlers.',
      'Input/output formats are template-level inferences, not per-tool verified formats.',
      'Runtime verification is recorded only from qa/tool-functionality-evidence.json after an actual test or browser run.',
      'Per-tool accuracy, edge cases, limitations and bugs still require individual review and tests; they are explicitly not claimed here.',
    ],
    evidenceNotes: evidence.notes ?? '',
    summary,
    modules: moduleSummaries,
    tools,
  };

  mkdirSync(resolve(ROOT, 'qa'), { recursive: true });
  mkdirSync(resolve(ROOT, 'docs'), { recursive: true });
  writeFileSync(resolve(ROOT, 'qa/tool-functionality-inventory.json'), JSON.stringify(inventory, null, 2) + '\n');

  const md: string[] = [];
  md.push('# NOVA Tools — Phase 1 functionality inventory (static audit)');
  md.push('');
  md.push(`Generated: ${inventory.generatedAt}`);
  md.push('');
  md.push('**Status: INCOMPLETE by design.** This pass is a static inventory of all registered tools. It records what the codebase contains and what has actually been verified; it does not claim that any untested tool is fully functional.');
  md.push('');
  md.push('## Method');
  md.push('');
  md.push('- Registry: `src/data/toolCatalog.generated.ts` (the single source of truth for routes).');
  md.push('- Renderer: reproduces `resolveLoaderKey` from `src/tools/ToolDispatcher.tsx` (NOVA3, Lab and Everyday slug sets override the catalog suite) and maps the loader key to its module file.');
  md.push('- Handler evidence: searches the mapped renderer for the slug as a quoted literal. If it is absent (for example, a table-driven lookup), the tool is flagged `handler not located statically` for manual review — not declared broken.');
  md.push('- Processing hints: scans a window around the first slug literal for canvas, pdf-lib, pdf.js, Web Crypto, Web Audio, file reading, Blob downloads, QR library, fetch, Worker, storage, Intl and sanitizer calls.');
  md.push('- Tests: lists existing `scripts/test-*.ts` files that mention the slug as a quoted literal, plus tests importing the same `src/utils/*` modules as the renderer.');
  md.push('- Runtime evidence: `qa/tool-functionality-evidence.json`, written only after an actual test/browser run.');
  md.push('');
  md.push('## Summary');
  md.push('');
  md.push('| Metric | Count |');
  md.push('| --- | ---: |');
  md.push(`| Registered tools inventoried | ${summary.totalTools} |`);
  md.push(`| Slug literal found in mapped renderer | ${summary.handlerLocated} |`);
  md.push(`| Slug literal not located statically | ${summary.handlerNotLocated} |`);
  md.push(`| Tools with runtime evidence recorded | ${summary.runtimeVerified} |`);
  md.push(`| Tools with a direct test-file reference | ${summary.directTestReference} |`);
  md.push(`| Tools with processing hints in handler window | ${summary.withProcessingHints} |`);
  md.push('');
  md.push('### Classification');
  md.push('');
  md.push('| Classification | Tools |');
  md.push('| --- | ---: |');
  for (const [label, count] of Object.entries(summary.byClassification)) md.push(`| ${label} | ${count} |`);
  md.push('');
  md.push('### Tools per suite and renderer');
  md.push('');
  md.push('| Suite (catalog) | Tools | Loader key | Renderer |');
  md.push('| --- | ---: | --- | --- |');
  const loaderCounts = summary.byLoader;
  for (const [suite, count] of Object.entries(summary.bySuite)) {
    const sampleLoader = tools.find((tool) => tool.suite === suite)?.loaderKey ?? suite;
    md.push(`| ${suite} | ${count} | ${sampleLoader} | \`src/tools/${RENDERER_FILES[sampleLoader] ?? RENDERER_FILES.developer}\` |`);
  }
  md.push('');
  md.push('### Renderer modules');
  md.push('');
  md.push('| Loader key | Renderer | Tools | Lines | Util imports | Risk markers | Tests importing same utils |');
  md.push('| --- | --- | ---: | ---: | --- | --- | --- |');
  for (const mod of moduleSummaries) {
    md.push(`| ${mod.loaderKey} | \`${mod.file}\` | ${mod.toolCount} | ${mod.lines} | ${mod.utilImports.map((item) => `\`${item.split('/').pop()}\``).join(', ') || '—'} | ${mod.riskMarkers.join(', ') || '—'} | ${mod.testFilesImportingUtils.join(', ') || '—'} |`);
  }
  md.push('');
  md.push('### Template-level input/output inference');
  md.push('');
  md.push('| Template | Tools | Input (inferred) | Output (inferred) |');
  md.push('| --- | ---: | --- | --- |');
  for (const [template, count] of Object.entries(summary.byTemplate)) {
    const io = TEMPLATE_IO[template] ?? TEMPLATE_IO.code;
    md.push(`| ${template} | ${count} | ${io.input} | ${io.output} |`);
  }
  md.push('');
  md.push('## Known limitations of this audit');
  md.push('');
  md.push('- It does not execute each tool. Output correctness, edge cases, accuracy and bugs per tool are not established by this file.');
  md.push('- Processing hints are textual and shared-window based; they may list capabilities used by a neighbouring handler in the same suite module.');
  md.push('- The template input/output column is inferred from the presentation template and is not a verified format list.');
  md.push('- Loader mapping mirrors `ToolDispatcher.tsx`; if that file changes, this script must be updated to match.');
  md.push('- Existing tests are listed, not all run by this script. See the functionality upgrade report for which tests were actually executed and their results.');
  md.push('');
  md.push(`## Complete inventory (${tools.length} tools)`);
  md.push('');
  md.push('| Tool | Route | Suite / loader | Template | Handler literal | Processing hints | Test refs | Classification |');
  md.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const tool of tools) {
    const testRefs = tool.directTestFiles.length > 0 ? tool.directTestFiles.map((name) => `\`${name}\``).join(', ') : '—';
    md.push(`| ${tool.name.replace(/\|/g, '\\|')} | \`${tool.route}\` | ${tool.suite} / ${tool.loaderKey} | ${tool.template} | ${tool.handlerLiteralLocated ? 'found' : 'not located'} | ${tool.processingHints.join(', ') || '—'} | ${testRefs} | ${tool.classification} |`);
  }
  md.push('');
  writeFileSync(resolve(ROOT, 'docs/NOVA-TOOL-FUNCTIONALITY-AUDIT.md'), md.join('\n'));

  console.log(`Tools inventoried: ${summary.totalTools}`);
  console.log(`Handler literal located: ${summary.handlerLocated}; not located statically: ${summary.handlerNotLocated}`);
  console.log(`Runtime evidence recorded: ${summary.runtimeVerified}; direct test references: ${summary.directTestReference}`);
  console.log(`By classification: ${JSON.stringify(summary.byClassification)}`);
  console.log(`By loader: ${JSON.stringify(summary.byLoader)}`);
  console.log('Wrote qa/tool-functionality-inventory.json and docs/NOVA-TOOL-FUNCTIONALITY-AUDIT.md');
}

main();
