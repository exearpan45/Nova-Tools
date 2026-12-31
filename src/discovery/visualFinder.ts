import type { ToolDefinition } from '../types';
import { SUITES_DATA, SUITE_LIST } from '../data/suitesData';
import { searchTools } from './toolSearch';

/**
 * Task-driven discovery for NOVA Visual Finder.
 *
 * Every match and explanation is derived from the live tool registry text
 * (name, description, keywords, synonyms, aliases, tags, category, suite).
 * Nothing here claims a capability the registry entry does not mention, and
 * nothing is uploaded or sent to an AI service.
 */

export interface FinderFacetOption {
  id: string;
  label: string;
  hint: string;
  /** Registry vocabulary used to look for evidence in a tool's own entry. */
  terms: string[];
}

export const FINDER_INPUT_OPTIONS: FinderFacetOption[] = [
  { id: 'any', label: 'Any input', hint: 'No preference', terms: [] },
  { id: 'image', label: 'Photo or image', hint: 'JPG, PNG, WebP, SVG, GIF', terms: ['image', 'photo', 'jpg', 'jpeg', 'png', 'webp', 'svg', 'gif', 'bmp', 'avatar', 'favicon'] },
  { id: 'pdf', label: 'PDF document', hint: 'Pages, merges, compression', terms: ['pdf'] },
  { id: 'text', label: 'Text or writing', hint: 'Paragraphs, lists, notes', terms: ['text', 'word', 'character', 'case', 'line', 'markdown', 'readability', 'lorem'] },
  { id: 'csv', label: 'CSV or table', hint: 'Rows and columns', terms: ['csv', 'tsv', 'table', 'spreadsheet', 'excel', 'column', 'row'] },
  { id: 'json', label: 'JSON or structured data', hint: 'Objects, arrays, YAML, XML', terms: ['json', 'yaml', 'xml', 'toml', 'structured', 'jwt'] },
  { id: 'code', label: 'Code or markup', hint: 'HTML, CSS, JS, SQL, regex', terms: ['code', 'html', 'css', 'javascript', 'sql', 'regex', 'base64', 'markup', 'minify'] },
  { id: 'url', label: 'Link, QR or contact', hint: 'URLs, Wi-Fi, vCard, barcodes', terms: ['url', 'link', 'qr', 'wifi', 'vcard', 'barcode', 'domain', 'meta tag'] },
  { id: 'number', label: 'Numbers or units', hint: 'Percentages, units, dates', terms: ['calculator', 'percentage', 'unit', 'bmi', 'age', 'discount', 'emi', 'interest', 'number', 'math', 'timestamp'] },
  { id: 'file', label: 'Generic file', hint: 'Hashes, metadata, archives', terms: ['file', 'archive', 'zip', 'hash', 'checksum', 'sha256', 'metadata', 'mime'] },
];

export const FINDER_OUTPUT_OPTIONS: FinderFacetOption[] = [
  { id: 'any', label: 'Any result', hint: 'Show the best overall matches', terms: [] },
  { id: 'smaller', label: 'A smaller file', hint: 'Compress, shrink, optimize', terms: ['compress', 'reduce', 'smaller', 'optimize', 'shrink', 'minify'] },
  { id: 'converted', label: 'A different format', hint: 'Convert between formats', terms: ['convert', 'converter', 'encode', 'decode', 'to pdf', 'to json', 'to csv'] },
  { id: 'combined', label: 'One combined file', hint: 'Merge, join or combine', terms: ['merge', 'combine', 'join', 'concatenate', 'zip'] },
  { id: 'extracted', label: 'Pages or parts pulled out', hint: 'Split, extract, crop or delete', terms: ['split', 'extract', 'delete', 'remove', 'crop', 'trim', 'slice'] },
  { id: 'clean', label: 'Tidy, formatted text', hint: 'Format, clean, sort, compare', terms: ['format', 'clean', 'sort', 'duplicate', 'diff', 'compare', 'case', 'beautify'] },
  { id: 'calculated', label: 'A number or answer', hint: 'Calculate, check or validate', terms: ['calculate', 'calculator', 'check', 'validate', 'verify', 'count'] },
  { id: 'visual', label: 'An image or graphic', hint: 'Charts, gradients, palettes, QR', terms: ['chart', 'gradient', 'palette', 'color', 'qr', 'barcode', 'svg', 'favicon', 'icon', 'diagram'] },
  { id: 'download', label: 'A ready-to-save file', hint: 'Generate, create, export', terms: ['download', 'export', 'generate', 'create', 'save'] },
];

export interface FinderCriteria {
  goal: string;
  /** Suite id from SUITE_LIST, or 'any'. */
  suite: string;
  /** Option id from FINDER_INPUT_OPTIONS. */
  input: string;
  /** Option id from FINDER_OUTPUT_OPTIONS. */
  output: string;
  /** Extra free-text keywords, treated as additional search words. */
  keywords: string;
}

export const EMPTY_FINDER_CRITERIA: FinderCriteria = {
  goal: '',
  suite: 'any',
  input: 'any',
  output: 'any',
  keywords: '',
};

export const FINDER_PRESETS: { label: string; criteria: FinderCriteria }[] = [
  {
    label: 'Shrink a photo for the web',
    criteria: { goal: 'compress photo for website', suite: 'image', input: 'image', output: 'smaller', keywords: '' },
  },
  {
    label: 'Combine PDFs into one file',
    criteria: { goal: 'merge pdf files', suite: 'pdf', input: 'pdf', output: 'combined', keywords: '' },
  },
  {
    label: 'Turn a CSV into JSON',
    criteria: { goal: 'convert csv to json', suite: 'developer', input: 'csv', output: 'converted', keywords: '' },
  },
  {
    label: 'Make a QR code for a link',
    criteria: { goal: 'qr code for website link', suite: 'web', input: 'url', output: 'any', keywords: '' },
  },
  {
    label: 'Tidy a list of text lines',
    criteria: { goal: 'clean sort remove duplicate lines', suite: 'text', input: 'text', output: 'clean', keywords: '' },
  },
  {
    label: 'Format and check JSON',
    criteria: { goal: 'format and validate json', suite: 'developer', input: 'json', output: 'clean', keywords: '' },
  },
];

export interface FinderMatch {
  tool: ToolDefinition;
  score: number;
  suiteName: string;
  reasons: string[];
  /** Registry words/phrases that produced the match, lower-case. */
  matchedTerms: string[];
}

export interface FinderMatchResult {
  matches: FinderMatch[];
  /** True when not every chosen constraint could be met and ranking was loosened. */
  relaxed: boolean;
  note: string;
  applied: FinderCriteria;
  hasCriteria: boolean;
  considered: number;
}

export interface FinderDifferenceNote {
  slug: string;
  name: string;
  distinctive: string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Word-start match so "compress" hits "compressed" but "qr" never hits "square". */
function containsTerm(text: string, term: string): boolean {
  if (!term) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(term.toLowerCase())}`).test(text);
}

function termsMatching(text: string, terms: string[]): string[] {
  const hits: string[] = [];
  for (const term of terms) {
    if (containsTerm(text, term) && !hits.includes(term)) hits.push(term);
  }
  return hits;
}

function toolText(tool: ToolDefinition, suiteName: string): string {
  return [
    tool.name,
    tool.description,
    ...(tool.keywords || []),
    ...(tool.synonyms || []),
    ...(tool.aliases || []),
    ...(tool.tags || []),
    tool.category || '',
    suiteName,
  ]
    .join(' ')
    .toLowerCase();
}

function humanTerms(terms: string[], max = 4): string {
  const shown = terms.slice(0, max).map((term) => `“${term}”`);
  return shown.join(', ') + (terms.length > max ? ` +${terms.length - max} more` : '');
}

export function inputOption(id: string): FinderFacetOption {
  return FINDER_INPUT_OPTIONS.find((option) => option.id === id) || FINDER_INPUT_OPTIONS[0];
}

export function outputOption(id: string): FinderFacetOption {
  return FINDER_OUTPUT_OPTIONS.find((option) => option.id === id) || FINDER_OUTPUT_OPTIONS[0];
}

export function suiteLabel(id: string): string {
  if (id === 'any') return 'Any category';
  const suites = SUITES_DATA as Record<string, { name?: string } | undefined>;
  return SUITE_LIST.find((suite) => suite.id === id)?.name || suites[id]?.name || id;
}

/**
 * Match tools against guided criteria. Hard constraints are applied first
 * (suite, goal, input, output); only if nothing satisfies all of them are the
 * format filters loosened into ranking boosts, with an honest note.
 */
export function matchToolsForDiscovery(
  tools: ToolDefinition[],
  criteria: FinderCriteria,
  limit = 12,
): FinderMatchResult {
  const input = inputOption(criteria.input);
  const output = outputOption(criteria.output);
  const suite = criteria.suite || 'any';
  const goalQuery = [criteria.goal.trim(), criteria.keywords.trim()].filter(Boolean).join(' ').trim();
  const hasGoal = goalQuery.length > 0;
  const needInput = input.id !== 'any';
  const needOutput = output.id !== 'any';
  const hasSuite = suite !== 'any';
  const hasCriteria = hasGoal || needInput || needOutput || hasSuite;

  if (!hasCriteria) {
    return { matches: [], relaxed: false, note: '', applied: criteria, hasCriteria: false, considered: 0 };
  }

  const goalHits = new Map<string, { score: number; reason: string; matched: string[] }>();
  if (hasGoal) {
    const found = searchTools(tools, goalQuery, { limit: Math.max(tools.length, 1) });
    for (const result of found) {
      goalHits.set(result.tool.slug, { score: result.score, reason: result.reason, matched: result.matched || [] });
    }
  }

  const scopedTools = tools.filter((tool) => !hasSuite || tool.suite === suite);
  const evaluations: Array<FinderMatch & { inputMatched: boolean; outputMatched: boolean; goalMatched: boolean }> = [];

  for (const tool of scopedTools) {
    const suiteName = SUITES_DATA[tool.suite]?.name || tool.suite;
    const text = toolText(tool, suiteName);
    const goal = goalHits.get(tool.slug);
    const goalScore = goal?.score || 0;
    const inputHits = needInput ? termsMatching(text, input.terms) : [];
    const outputHits = needOutput ? termsMatching(text, output.terms) : [];

    const reasons: string[] = [];
    if (goalScore > 0 && goal) {
      reasons.push(goal.reason || `Matches your words for “${goalQuery}”.`);
    }
    if (needInput && inputHits.length > 0) {
      reasons.push(`Catalogue entry mentions ${humanTerms(inputHits)} — matches the input “${input.label}”.`);
    }
    if (needOutput && outputHits.length > 0) {
      reasons.push(`Catalogue entry mentions ${humanTerms(outputHits)} — matches the result “${output.label}”.`);
    }

    const matchedTerms = Array.from(new Set([
      ...(goal?.matched || []).map((term) => term.toLowerCase()),
      ...inputHits,
      ...outputHits,
    ]));

    const score = Math.round(
      Math.min(goalScore, 600)
      + Math.min(inputHits.length, 3) * 9
      + Math.min(outputHits.length, 3) * 11
      + (tool.featured ? 5 : 0)
      + (tool.popular ? 3 : 0),
    );

    evaluations.push({
      tool,
      score,
      suiteName,
      reasons,
      matchedTerms,
      inputMatched: inputHits.length > 0,
      outputMatched: outputHits.length > 0,
      goalMatched: !hasGoal || goalScore > 0,
    });
  }

  const matchesAll = (item: (typeof evaluations)[number], requireGoal: boolean, requireFacets: boolean) =>
    (!requireGoal || item.goalMatched)
    && (!requireFacets || !needInput || item.inputMatched)
    && (!requireFacets || !needOutput || item.outputMatched);

  const finish = (items: Array<(typeof evaluations)[number]>, relaxed: boolean, note: string): FinderMatchResult => ({
    matches: items
      .slice()
      .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
      .slice(0, Math.max(1, limit))
      .map(({ tool, score: itemScore, suiteName, reasons, matchedTerms }) => ({
        tool, score: itemScore, suiteName, reasons, matchedTerms,
      })),
    relaxed,
    note,
    applied: criteria,
    hasCriteria: true,
    considered: scopedTools.length,
  });

  // 1. Full match: every chosen format constraint satisfied. Goal words are a
  //    boost when format choices are present, because natural-language goals
  //    often include words a correct tool entry never needs (e.g. "for my website").
  //    With no format choices, the goal itself is the constraint.
  const goalIsConstraint = hasGoal && !needInput && !needOutput;
  const strict = evaluations.filter((item) => matchesAll(item, goalIsConstraint, true));
  if (strict.length > 0) {
    const goalHadEvidence = !hasGoal || strict.some((item) => item.goalMatched);
    const note = goalHadEvidence
      ? ''
      : `Your goal words were not found in these tool entries, so matches are based on your category and format choices. Each card lists the registry text it matched.`;
    return finish(strict, false, note);
  }

  // 2. If format choices caused the empty result, keep the goal and category and treat formats as boosts.
  if (needInput || needOutput) {
    const goalOnly = evaluations.filter((item) => matchesAll(item, true, false));
    if (goalOnly.length > 0) {
      const kept = hasGoal ? 'goal and category' : 'category';
      return finish(
        goalOnly,
        true,
        `No ${hasSuite ? suiteLabel(suite) + ' ' : ''}tool matched every choice at once. Your ${kept} were kept; the input and result choices now lift tools that mention them.`,
      );
    }
  }

  // 3. Goal words matched nothing: fall back to category/format evidence only.
  const facetOnly = evaluations.filter((item) => matchesAll(item, false, true) && (item.inputMatched || item.outputMatched));
  if (facetOnly.length > 0) {
    return finish(
      facetOnly,
      true,
      hasGoal
        ? `No tool text matched “${goalQuery}” together with your other choices. Showing tools that fit your category and format choices instead — try fewer or simpler goal words.`
        : 'Showing tools that fit your category and format choices.',
    );
  }

  const emptyNote = hasGoal && !needInput && !needOutput
    ? `No tool text in ${hasSuite ? `the ${suiteLabel(suite)} suite` : 'the registry'} matched “${goalQuery}”. Try a simpler phrase, a different category, or the input and result choices.`
    : `No tool in ${hasSuite ? `the ${suiteLabel(suite)} suite` : 'the registry'} matches those choices yet. Try “Any input”, “Any result” or a different category.`;

  return {
    matches: [],
    relaxed: true,
    note: emptyNote,
    applied: criteria,
    hasCriteria: true,
    considered: scopedTools.length,
  };
}

/**
 * Highlight what is genuinely different about the top matches: matched
 * registry words that no other top match shares. Returns nothing when there
 * is no evidence-based difference to show.
 */
export function buildDifferenceNotes(matches: FinderMatch[], take = 3): FinderDifferenceNote[] {
  const top = matches.slice(0, take);
  if (top.length < 2) return [];
  return top
    .map((match) => {
      const others = top.filter((other) => other.tool.slug !== match.tool.slug);
      const distinctive = match.matchedTerms
        .filter((term) => !others.some((other) => other.matchedTerms.includes(term)))
        .slice(0, 4);
      return { slug: match.tool.slug, name: match.tool.name, distinctive };
    })
    .filter((note) => note.distinctive.length > 0);
}

export function activeCriteriaCount(criteria: FinderCriteria): number {
  return [
    criteria.goal.trim().length > 0,
    criteria.keywords.trim().length > 0,
    criteria.suite !== 'any',
    criteria.input !== 'any',
    criteria.output !== 'any',
  ].filter(Boolean).length;
}
