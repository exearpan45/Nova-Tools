/**
 * Visual Finder discovery checks against the real tool registry.
 * Verifies criteria validation, honest match evidence, relaxation notes and
 * deterministic ordering.
 * Run: npx tsx scripts/test-visual-finder.ts
 */
import { TOOL_CATALOG } from '../src/data/toolCatalog.generated';
import { SUITE_LIST } from '../src/data/suitesData';
import type { ToolDefinition } from '../src/types';
import {
  EMPTY_FINDER_CRITERIA,
  FINDER_INPUT_OPTIONS,
  FINDER_OUTPUT_OPTIONS,
  FINDER_PRESETS,
  activeCriteriaCount,
  buildDifferenceNotes,
  inputOption,
  matchToolsForDiscovery,
  outputOption,
  suiteLabel,
} from '../src/discovery/visualFinder';

const tools = TOOL_CATALOG as unknown as ToolDefinition[];
let failures = 0;
let checks = 0;
function check(condition: unknown, message: string) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error('FAIL:', message);
  }
}
function slugs(result: ReturnType<typeof matchToolsForDiscovery>): string[] {
  return result.matches.map((match) => match.tool.slug);
}

// Option integrity
check(FINDER_INPUT_OPTIONS[0].id === 'any', 'input options start with any');
check(FINDER_OUTPUT_OPTIONS[0].id === 'any', 'output options start with any');
check(new Set(FINDER_INPUT_OPTIONS.map((option) => option.id)).size === FINDER_INPUT_OPTIONS.length, 'input option ids are unique');
check(new Set(FINDER_OUTPUT_OPTIONS.map((option) => option.id)).size === FINDER_OUTPUT_OPTIONS.length, 'output option ids are unique');
check(FINDER_INPUT_OPTIONS.every((option) => option.id === 'any' || option.terms.length > 0), 'every input option has registry vocabulary');
check(FINDER_OUTPUT_OPTIONS.every((option) => option.id === 'any' || option.terms.length > 0), 'every output option has registry vocabulary');
check(inputOption('missing').id === 'any', 'unknown input option falls back to any');
check(outputOption('missing').id === 'any', 'unknown output option falls back to any');
check(suiteLabel('any') === 'Any category', 'suiteLabel handles any');
check(SUITE_LIST.every((suite) => suiteLabel(suite.id) === suite.name), 'suiteLabel returns real suite names');

// Empty criteria must not pretend to recommend anything
const empty = matchToolsForDiscovery(tools, EMPTY_FINDER_CRITERIA);
check(empty.hasCriteria === false, 'empty criteria reports hasCriteria=false');
check(empty.matches.length === 0, 'empty criteria returns no matches');
check(activeCriteriaCount(EMPTY_FINDER_CRITERIA) === 0, 'empty criteria counts zero');
check(activeCriteriaCount({ ...EMPTY_FINDER_CRITERIA, goal: 'resize', input: 'image' }) === 2, 'active criteria counts goal + input');

// Presets are valid and produce real matches
check(FINDER_PRESETS.length >= 5, 'at least five presets exist');
for (const preset of FINDER_PRESETS) {
  check(!('suite' in preset.criteria) || preset.criteria.suite === 'any' || SUITE_LIST.some((suite) => suite.id === preset.criteria.suite), `preset "${preset.label}" uses an existing suite`);
  check(FINDER_INPUT_OPTIONS.some((option) => option.id === preset.criteria.input), `preset "${preset.label}" uses an existing input option`);
  check(FINDER_OUTPUT_OPTIONS.some((option) => option.id === preset.criteria.output), `preset "${preset.label}" uses an existing output option`);
  const result = matchToolsForDiscovery(tools, preset.criteria);
  check(result.matches.length >= 2, `preset "${preset.label}" finds at least two real tools`);
  check(result.matches.every((match) => tools.some((tool) => tool.slug === match.tool.slug)), `preset "${preset.label}" only returns registry tools`);
  check(result.matches.every((match) => preset.criteria.suite === 'any' || match.tool.suite === preset.criteria.suite), `preset "${preset.label}" respects the suite filter`);
}

// Grounded expectations against the real registry
const shrink = FINDER_PRESETS.find((preset) => preset.label === 'Shrink a photo for the web')!;
check(slugs(matchToolsForDiscovery(tools, shrink.criteria)).includes('image-compressor'), 'photo preset surfaces Image Compressor');
const pdfSmaller = matchToolsForDiscovery(tools, { ...EMPTY_FINDER_CRITERIA, suite: 'pdf', input: 'pdf', output: 'smaller' });
check(pdfSmaller.matches.length > 0 && slugs(pdfSmaller).includes('pdf-compressor'), 'PDF + smaller result surfaces PDF Compressor');
check(pdfSmaller.matches.every((match) => match.tool.suite === 'pdf'), 'PDF + smaller result stays inside the PDF suite');
check(pdfSmaller.matches.every((match) => match.reasons.some((reason) => reason.includes('“pdf”'))), 'PDF matches explain the registry term');
check(pdfSmaller.matches.every((match) => match.reasons.some((reason) => /compress|reduce|smaller|optimize|shrink|minify/.test(reason.toLowerCase()))), 'PDF + smaller matches explain the result evidence');

const mergePdf = FINDER_PRESETS.find((preset) => preset.label === 'Combine PDFs into one file')!;
check(slugs(matchToolsForDiscovery(tools, mergePdf.criteria)).includes('pdf-merger'), 'merge preset surfaces PDF Merger');

const csvJson = FINDER_PRESETS.find((preset) => preset.label === 'Turn a CSV into JSON')!;
const csvResult = matchToolsForDiscovery(tools, csvJson.criteria);
check(slugs(csvResult).includes('csv-to-json'), 'CSV preset surfaces CSV to JSON');
check(csvResult.matches.every((match) => match.tool.suite === 'developer'), 'CSV preset respects the developer suite');

const qr = FINDER_PRESETS.find((preset) => preset.label === 'Make a QR code for a link')!;
check(slugs(matchToolsForDiscovery(tools, qr.criteria)).includes('qr-generator'), 'QR preset surfaces QR Generator');

const tidy = FINDER_PRESETS.find((preset) => preset.label === 'Tidy a list of text lines')!;
check(matchToolsForDiscovery(tools, tidy.criteria).matches.length > 0, 'text tidy preset finds real tools');

const jsonFormat = FINDER_PRESETS.find((preset) => preset.label === 'Format and check JSON')!;
check(slugs(matchToolsForDiscovery(tools, jsonFormat.criteria)).includes('json-formatter'), 'JSON preset surfaces JSON Formatter');

// Every match must carry at least one reason built from real evidence
for (const preset of FINDER_PRESETS) {
  for (const match of matchToolsForDiscovery(tools, preset.criteria).matches) {
    check(match.reasons.length > 0, `match ${match.tool.slug} for "${preset.label}" has a reason`);
    check(match.score > 0, `match ${match.tool.slug} for "${preset.label}" has a positive score`);
    check(match.matchedTerms.length > 0, `match ${match.tool.slug} for "${preset.label}" lists matched registry terms`);
  }
}

// Keyword input behaves like extra goal words
const keywordOnly = matchToolsForDiscovery(tools, { ...EMPTY_FINDER_CRITERIA, keywords: 'qr code' });
check(keywordOnly.matches.length > 0, 'keywords alone find tools');
check(slugs(keywordOnly).includes('qr-generator'), 'keywords "qr code" surface QR Generator');

// Relaxation is honest and only happens when needed
const relaxedResult = matchToolsForDiscovery(tools, { ...EMPTY_FINDER_CRITERIA, goal: 'percentage', suite: 'calculators', input: 'pdf', output: 'smaller' });
check(relaxedResult.relaxed === true, 'impossible format combination is reported as relaxed');
check(relaxedResult.matches.length > 0, 'relaxed match still returns relevant tools');
check(relaxedResult.matches.every((match) => match.tool.suite === 'calculators'), 'relaxation keeps the chosen category');
check(relaxedResult.note.includes('matched every choice at once'), 'relaxed note explains what happened');

const noMatch = matchToolsForDiscovery(tools, { ...EMPTY_FINDER_CRITERIA, goal: 'zxqvbnm plmokn' });
check(noMatch.matches.length === 0, 'nonsense goal returns no matches');
check(noMatch.relaxed === true, 'nonsense goal is flagged as relaxed');
check(noMatch.note.includes('No tool text'), 'nonsense goal explains that no registry text matched');

// Determinism and purity
const first = slugs(matchToolsForDiscovery(tools, shrink.criteria, 8));
const second = slugs(matchToolsForDiscovery(tools, shrink.criteria, 8));
check(JSON.stringify(first) === JSON.stringify(second), 'matching is deterministic');
check(matchToolsForDiscovery(tools, shrink.criteria, 3).matches.length <= 3, 'limit is respected');
const snapshot = tools.map((tool) => tool.slug).join(',');
matchToolsForDiscovery(tools, shrink.criteria);
check(tools.map((tool) => tool.slug).join(',') === snapshot, 'matching does not mutate the registry');

// Difference notes only use distinctive, shared-free evidence
check(buildDifferenceNotes([]).length === 0, 'no difference notes for zero matches');
const single = matchToolsForDiscovery(tools, pdfSmaller.applied).matches.slice(0, 1);
check(buildDifferenceNotes(single).length === 0, 'no difference notes for a single match');
const top = matchToolsForDiscovery(tools, pdfSmaller.applied).matches.slice(0, 3);
const notes = buildDifferenceNotes(top);
for (const note of notes) {
  const match = top.find((item) => item.tool.slug === note.slug)!;
  const others = top.filter((item) => item.tool.slug !== note.slug);
  check(note.distinctive.length > 0 && note.distinctive.length <= 4, `difference note for ${note.slug} is bounded`);
  check(note.distinctive.every((term) => match.matchedTerms.includes(term)), `difference terms for ${note.slug} come from its own matched terms`);
  check(note.distinctive.every((term) => !others.some((other) => other.matchedTerms.includes(term))), `difference terms for ${note.slug} are not shared by other top matches`);
}

if (failures) {
  console.error(`\n${failures} of ${checks} Visual Finder check(s) failed.`);
  process.exit(1);
}
console.log(`PASS: ${checks} Visual Finder discovery checks passed.`);
