import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';

/**
 * Local, dependency-free discovery engine.
 * It works on the registered tool catalogue only, so a result can never point
 * to a tool that does not exist.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'i', 'my', 'me', 'we', 'our', 'you', 'your', 'to', 'for', 'of', 'in', 'on',
  'with', 'want', 'wants', 'need', 'needs', 'make', 'makes', 'made', 'how', 'can', 'could',
  'do', 'does', 'please', 'help', 'using', 'use', 'it', 'this', 'that', 'some', 'from', 'into',
  'is', 'are', 'be', 'and', 'or', 'at', 'by', 'as', 'get', 'give', 'about', 'find', 'show',
]);

const SYNONYMS: Record<string, string[]> = {
  photo: ['image', 'picture', 'img', 'photograph'],
  picture: ['image', 'photo', 'img', 'pic'],
  pic: ['image', 'photo', 'picture'],
  image: ['photo', 'picture', 'img'],
  img: ['image', 'photo'],
  compress: ['shrink', 'reduce', 'smaller', 'optimise', 'optimize', 'resize'],
  smaller: ['compress', 'shrink', 'reduce', 'resize'],
  shrink: ['compress', 'reduce', 'resize', 'smaller'],
  reduce: ['compress', 'shrink', 'smaller', 'resize', 'convert'],
  resize: ['scale', 'compress', 'smaller', 'dimensions'],
  scale: ['resize', 'dimensions'],
  convert: ['converter', 'transform', 'change'],
  converter: ['convert', 'transform'],
  transform: ['convert', 'converter'],
  pdf: ['document', 'documents'],
  document: ['pdf', 'doc', 'file'],
  word: ['docx', 'document', 'doc'],
  docx: ['word', 'document'],
  doc: ['word', 'document'],
  qr: ['barcode', 'scan', 'code'],
  barcode: ['qr', 'code'],
  scan: ['qr', 'scanner'],
  scanner: ['qr', 'scan'],
  json: ['javascript', 'object', 'payload'],
  format: ['beautify', 'pretty', 'prettify', 'formatter'],
  beautify: ['format', 'pretty'],
  minify: ['compress', 'compact'],
  calculate: ['calculator', 'compute', 'calculation'],
  calculator: ['calculate', 'compute', 'math'],
  percentage: ['percent', 'discount', 'ratio'],
  percent: ['percentage'],
  merge: ['combine', 'join', 'append'],
  combine: ['merge', 'join'],
  split: ['separate', 'divide', 'extract'],
  extract: ['split', 'pull'],
  password: ['passphrase', 'credentials', 'secure'],
  passphrase: ['password', 'credentials'],
  secure: ['security', 'password', 'encrypt'],
  encrypt: ['cipher', 'secure', 'decrypt'],
  decrypt: ['decipher', 'encrypt'],
  text: ['string', 'words', 'content'],
  words: ['word', 'text'],
  count: ['counter', 'calculate', 'number'],
  case: ['uppercase', 'lowercase', 'capital'],
  hash: ['checksum', 'sha', 'md5'],
  colour: ['color', 'palette', 'hex'],
  color: ['colour', 'palette', 'hex'],
  timestamp: ['unix', 'epoch', 'date'],
  date: ['timestamp', 'age', 'calendar'],
  time: ['timestamp', 'duration', 'timer'],
  timer: ['countdown', 'stopwatch', 'pomodoro', 'time'],
  stopwatch: ['timer', 'clock'],
  audio: ['sound', 'mp3', 'voice'],
  video: ['movie', 'mp4', 'clip'],
  csv: ['spreadsheet', 'table', 'excel'],
  excel: ['csv', 'spreadsheet', 'xlsx'],
  table: ['csv', 'spreadsheet', 'data'],
  base64: ['encode', 'decode', 'binary'],
  encode: ['base64', 'encoder', 'decode'],
  decode: ['base64', 'decoder', 'encode'],
  regex: ['regular', 'expression', 'pattern'],
  pattern: ['regex', 'match'],
  url: ['link', 'uri', 'website'],
  link: ['url', 'uri'],
  uuid: ['guid', 'identifier', 'id'],
  unit: ['measurement', 'metric', 'imperial'],
  temperature: ['celsius', 'fahrenheit', 'kelvin'],
  age: ['birthday', 'born', 'date'],
  loan: ['emi', 'mortgage', 'interest'],
  emi: ['loan', 'mortgage', 'installment'],
  tax: ['gst', 'vat', 'sales'],
  gst: ['tax', 'vat'],
  gpa: ['grade', 'cgpa', 'marks'],
  cgpa: ['gpa', 'grade', 'marks'],
  bmi: ['weight', 'height', 'health'],
  discount: ['sale', 'off', 'savings'],
  random: ['generate', 'shuffle', 'uuid', 'number'],
  generate: ['generator', 'create', 'make'],
  generator: ['generate', 'create'],
  create: ['make', 'generate', 'build'],
  clean: ['remove', 'strip', 'delete', 'clear'],
  remove: ['delete', 'strip', 'clean', 'deduplicate'],
  delete: ['remove', 'clear'],
  duplicate: ['dedupe', 'unique', 'remove'],
  sort: ['order', 'arrange', 'alphabetical'],
  compare: ['diff', 'difference', 'match'],
  diff: ['compare', 'difference'],
  markdown: ['md', 'html'],
  html: ['markup', 'web', 'css'],
  css: ['style', 'gradient', 'design'],
  gradient: ['css', 'color'],
  colorpicker: ['color', 'picker', 'hex'],
  contrast: ['accessibility', 'wcag', 'readability'],
  ip: ['network', 'address', 'subnet'],
  jwt: ['token', 'json', 'auth'],
  sql: ['database', 'query'],
  cron: ['schedule', 'expression'],
  emoji: ['symbol', 'character'],
  roman: ['numeral', 'number'],
  binary: ['bits', 'base2', 'decimal'],
  hex: ['hexadecimal', 'colour', 'color'],
  prime: ['factor', 'number'],
  fraction: ['decimal', 'ratio'],
  percentagecalculator: ['percentage'],
  bubble: ['sort', 'order'],
  compressphoto: ['image', 'compress'],
  spelling: ['spell', 'grammar'],
  spell: ['spelling', 'grammar'],
  grammar: ['spelling', 'spell'],
  voice: ['audio', 'speech'],
  speech: ['audio', 'voice'],
};

// Build reverse synonym links once so a keyword used as a query finds tools
// that list its counterpart in keywords, synonyms, aliases or description.
const REVERSE_SYNONYMS = new Map<string, string[]>();
for (const [key, values] of Object.entries(SYNONYMS)) {
  for (const value of values) {
    const existing = REVERSE_SYNONYMS.get(value) || [];
    if (!existing.includes(key)) existing.push(key);
    REVERSE_SYNONYMS.set(value, existing);
  }
}

export function synonymsFor(token: string): string[] {
  const values = new Set([...(SYNONYMS[token] || []), ...(REVERSE_SYNONYMS.get(token) || [])]);
  return [...values].filter((value) => value !== token);
}

const FORMAT_HINTS: Array<{ pattern: RegExp; tokens: string[] }> = [
  { pattern: /\b(compress|shrink|smaller|reduce)\b.*\b(image|photo|picture)\b|\b(image|photo|picture)\b.*\b(compress|shrink|smaller|reduce)\b/i, tokens: ['compress', 'image'] },
  { pattern: /\bpdf\b.*\b(word|docx|doc)\b|\b(word|docx|doc)\b.*\bpdf\b/i, tokens: ['pdf', 'word'] },
  { pattern: /\b(pdf|document)s?\b.*\b(merge|combine|join)\b|\b(merge|combine|join)\b.*\b(pdf|document)s?\b/i, tokens: ['merge', 'pdf'] },
  { pattern: /\b(make|create|generate)\b.*\bqr\b|\bqr\b.*\b(code|generator)\b/i, tokens: ['qr', 'generator'] },
  { pattern: /\b(format|beautify|pretty)\b.*\bjson\b|\bjson\b.*\b(format|beautify|pretty)\b/i, tokens: ['json', 'format'] },
  { pattern: /\b(compare|difference)\b.*\b(text|files?)\b|\b(text|files?)\b.*\b(compare|difference)\b/i, tokens: ['compare', 'diff', 'text'] },
  { pattern: /\b(convert|change|transform)\b.*\b(unit|temperature|data|time|number)\b/i, tokens: ['convert', 'converter'] },
];

export function stemWord(word: string): string {
  if (word.length <= 4) return word;
  for (const suffix of ['ation', 'ments', 'ment', 'ings', 'ing', 'ies', 'ers', 'er', 'ed', 'es', 's']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return word.slice(0, word.length - suffix.length);
    }
  }
  return word;
}

export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Meaningful words from a query, in the order the visitor typed them. */
export function getMeaningfulTokens(input: string): string[] {
  const normalized = normalizeQuery(input);
  if (!normalized) return [];
  const raw = normalized.split(' ').filter((token) => token && !STOP_WORDS.has(token));
  return raw.length ? raw : normalized.split(' ').filter(Boolean);
}

export function queryTokens(input: string): string[] {
  const meaningful = getMeaningfulTokens(input);
  const tokens = new Set<string>();
  for (const token of meaningful) {
    tokens.add(token);
    tokens.add(stemWord(token));
    for (const synonym of synonymsFor(token)) {
      tokens.add(synonym);
      tokens.add(stemWord(synonym));
    }
  }
  for (const hint of FORMAT_HINTS) {
    if (hint.pattern.test(input)) hint.tokens.forEach((token) => tokens.add(token));
  }
  return [...tokens];
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

export function fuzzyAllowance(token: string): number {
  if (token.length < 4) return 0;
  return token.length >= 8 ? 2 : 1;
}

export function wordsOf(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);
}

export function fuzzyMatch(token: string, word: string): boolean {
  const allowance = fuzzyAllowance(token);
  if (allowance <= 0) return false;
  if (Math.abs(word.length - token.length) > allowance) return false;
  return levenshtein(word, token) <= allowance;
}

export function wordMatches(token: string, word: string): boolean {
  if (word === token || stemWord(word) === stemWord(token)) return true;
  if (token.length >= 2 && word.startsWith(token)) return true;
  return fuzzyMatch(token, word);
}

export interface ToolSearchResult {
  tool: ToolDefinition;
  score: number;
  reason: string;
  matched: string[];
  /** Number of meaningful query tokens that matched this tool. */
  matchedCount?: number;
}

interface SearchDocument {
  tool: ToolDefinition;
  normalizedName: string;
  keywords: string[];
  description: string;
  category: string;
  suiteName: string;
  nameWords: string[];
  keywordWords: string[];
  categoryWords: string[];
  descriptionWords: string[];
}

const indexCache = new WeakMap<ToolDefinition[], SearchDocument[]>();
const resultCache = new WeakMap<ToolDefinition[], Map<string, ToolSearchResult[]>>();

function buildIndex(tools: ToolDefinition[]): SearchDocument[] {
  const cached = indexCache.get(tools);
  if (cached) return cached;
  const docs = tools.map((tool) => {
    const functional = tool as ToolDefinition & { synonyms?: string[]; aliases?: string[]; tags?: string[] };
    const keywords = [
      ...(tool.keywords || []),
      ...(functional.synonyms || []),
      ...(functional.aliases || []),
    ].filter(Boolean);
    const tags = functional.tags || [];
    const suite = SUITES_DATA[tool.suite];
    const suiteName = suite?.name || tool.suite;
    const category = tool.category || '';
    const suiteDescription = suite?.description || '';
    return {
      tool,
      normalizedName: normalizeQuery(tool.name),
      keywords,
      description: tool.description || '',
      category,
      suiteName,
      nameWords: wordsOf(tool.name),
      keywordWords: wordsOf([...keywords, ...tags].join(' ')),
      categoryWords: wordsOf([category, suiteName, ...tags].join(' ')),
      descriptionWords: wordsOf([tool.description || '', suiteDescription].join(' ')),
    };
  });
  indexCache.set(tools, docs);
  return docs;
}

interface FieldWeights {
  exact: number;
  prefix: number;
  fuzzy: number;
}

const FIELD_WEIGHTS: Array<{ field: 'name' | 'keyword' | 'category' | 'description'; words: keyof SearchDocument; weights: FieldWeights }> = [
  { field: 'name', words: 'nameWords', weights: { exact: 180, prefix: 130, fuzzy: 95 } },
  { field: 'keyword', words: 'keywordWords', weights: { exact: 85, prefix: 62, fuzzy: 52 } },
  { field: 'category', words: 'categoryWords', weights: { exact: 48, prefix: 34, fuzzy: 0 } },
  { field: 'description', words: 'descriptionWords', weights: { exact: 30, prefix: 20, fuzzy: 16 } },
];

interface TokenMatch {
  score: number;
  field: 'name' | 'keyword' | 'category' | 'description' | 'none';
  word: string;
  fuzzy: boolean;
}

const NO_MATCH: TokenMatch = { score: 0, field: 'none', word: '', fuzzy: false };

function matchTokenInWords(words: string[], token: string, weights: FieldWeights): { score: number; word: string; fuzzy: boolean } {
  let best = { score: 0, word: '', fuzzy: false };
  for (const word of words) {
    let score = 0;
    let fuzzy = false;
    if (word === token || stemWord(word) === stemWord(token)) {
      score = weights.exact;
    } else if (token.length >= 2 && word.startsWith(token)) {
      score = weights.prefix;
    } else if (weights.fuzzy > 0 && fuzzyMatch(token, word)) {
      score = weights.fuzzy;
      fuzzy = true;
    }
    if (score > best.score) best = { score, word, fuzzy };
  }
  return best;
}

function bestMatchForToken(doc: SearchDocument, token: string): TokenMatch {
  let best: TokenMatch = NO_MATCH;
  for (const { field, words, weights } of FIELD_WEIGHTS) {
    const match = matchTokenInWords(doc[words] as string[], token, weights);
    if (match.score > best.score) {
      best = { score: match.score, field, word: match.word, fuzzy: match.fuzzy };
    }
  }
  return best;
}

function bestSynonymMatch(doc: SearchDocument, token: string): TokenMatch {
  let best: TokenMatch = NO_MATCH;
  for (const synonym of synonymsFor(token)) {
    for (const { field, words, weights } of FIELD_WEIGHTS) {
      const match = matchTokenInWords(doc[words] as string[], synonym, weights);
      const score = Math.round(match.score * 0.58);
      if (score > best.score) {
        best = { score, field, word: match.word, fuzzy: match.fuzzy };
      }
    }
  }
  return best;
}

export function searchTools(
  tools: ToolDefinition[],
  rawQuery: string,
  options: { suite?: string; limit?: number } = {},
): ToolSearchResult[] {
  const normalized = normalizeQuery(rawQuery);
  if (!normalized) return [];
  const suiteKey = options.suite || 'all';
  const limit = Math.max(1, options.limit || 20);
  const cacheKey = `${rawQuery.trim().toLowerCase()}|${suiteKey}|${limit}`;
  let toolCache = resultCache.get(tools);
  if (!toolCache) {
    toolCache = new Map();
    resultCache.set(tools, toolCache);
  }
  const cached = toolCache.get(cacheKey);
  if (cached) return cached;

  const meaningful = getMeaningfulTokens(rawQuery);
  const docs = buildIndex(tools).filter((doc) => !options.suite || doc.tool.suite === options.suite);
  const scored: Array<{ result: ToolSearchResult; matchedCount: number }> = [];

  for (const doc of docs) {
    let score = 0;
    let reason = '';
    let matchedPrimary = 0;
    let nameHits = 0;
    let keywordHits = 0;
    let categoryHits = 0;
    let descriptionHits = 0;
    let fuzzyHits = 0;
    let synonymHits = 0;
    const matched = new Set<string>();

    // Whole-name phrase bonuses. Normalised names handle punctuation such as "&".
    if (doc.normalizedName === normalized) {
      score += 1400;
      reason = 'Exact tool name match';
      matched.add(doc.tool.name);
    } else if (normalized.length >= 3 && doc.normalizedName.startsWith(normalized)) {
      score += 700;
      reason = 'Tool name starts with your search';
    } else if (meaningful.length > 1 && doc.normalizedName.includes(normalized)) {
      score += 600;
      reason = 'Tool name contains your search';
    } else if (meaningful.length > 0 && meaningful.every((token) => doc.nameWords.some((word) => wordMatches(token, word)))) {
      score += 300;
      reason = 'All words match the tool name';
    }

    for (const token of meaningful) {
      const direct = bestMatchForToken(doc, token);
      let best = direct;
      let fromSynonym = false;
      if (direct.score < 45) {
        const synonym = bestSynonymMatch(doc, token);
        if (synonym.score > best.score) {
          best = synonym;
          fromSynonym = true;
        }
      }
      if (best.score <= 0) continue;
      matchedPrimary += 1;
      score += best.score;
      if (!matched.has(token)) matched.add(token);
      if (fromSynonym) synonymHits += 1;
      else if (best.fuzzy) fuzzyHits += 1;
      if (best.field === 'name') nameHits += 1;
      else if (best.field === 'keyword') keywordHits += 1;
      else if (best.field === 'category') categoryHits += 1;
      else if (best.field === 'description') descriptionHits += 1;
    }

    if (matchedPrimary === 0) continue;

    const coverage = matchedPrimary / meaningful.length;
    score += Math.round(coverage * 100);
    if (matchedPrimary === meaningful.length) score += 40;

    if (!reason) {
      if (fuzzyHits > 0 && nameHits + keywordHits === fuzzyHits) reason = 'Close spelling match';
      else if (nameHits > 0) reason = keywordHits > 0 ? 'Tool name and keyword match' : 'Tool name match';
      else if (keywordHits > 0) reason = 'Keyword match';
      else if (categoryHits > 0) reason = 'Matches this category';
      else if (descriptionHits > 0) reason = 'Matches the tool description';
      else if (synonymHits > 0) reason = 'Related by keyword';
    }

    if (doc.tool.popular || doc.tool.featured) score += 5;

    scored.push({
      result: {
        tool: doc.tool,
        score,
        reason,
        matched: [...matched].filter(Boolean).slice(0, 3),
        matchedCount: matchedPrimary,
      },
      matchedCount: matchedPrimary,
    });
  }

  // For multi-word searches, prefer tools that match every word. If none do,
  // fall back to partial matches so natural task phrases still return useful tools.
  let pool = scored;
  if (meaningful.length > 1) {
    const fullMatches = scored.filter((item) => item.matchedCount === meaningful.length);
    if (fullMatches.length > 0) pool = fullMatches;
  }

  const results = pool.map((item) => item.result).sort((a, b) =>
    b.score - a.score
    || a.tool.name.localeCompare(b.tool.name)
    || a.tool.slug.localeCompare(b.tool.slug),
  );
  const limited = results.slice(0, limit);
  if (toolCache.size > 180) toolCache.clear();
  toolCache.set(cacheKey, limited);
  return limited;
}

/** Nearby real tools when nothing matches: close spelling first, then popular picks. */
export function suggestTools(tools: ToolDefinition[], rawQuery: string, limit = 4): ToolDefinition[] {
  const tokens = getMeaningfulTokens(rawQuery);
  const scored = tools.map((tool) => {
    const functional = tool as ToolDefinition & { synonyms?: string[]; aliases?: string[]; tags?: string[] };
    const nameWords = wordsOf(tool.name);
    const keywordWords = wordsOf([
      ...(tool.keywords || []),
      ...(functional.synonyms || []),
      ...(functional.aliases || []),
      ...(functional.tags || []),
    ].join(' '));
    let score = 0;
    for (const token of tokens) {
      let best = 0;
      for (const word of nameWords) {
        if (word === token || stemWord(word) === stemWord(token)) best = Math.max(best, 36);
        else if (token.length >= 2 && word.startsWith(token)) best = Math.max(best, 20);
        else if (fuzzyMatch(token, word)) best = Math.max(best, 16);
      }
      for (const word of keywordWords) {
        if (word === token || stemWord(word) === stemWord(token)) best = Math.max(best, 14);
        else if (token.length >= 2 && word.startsWith(token)) best = Math.max(best, 9);
        else if (fuzzyMatch(token, word)) best = Math.max(best, 7);
      }
      score += best;
    }
    if (tool.popular || tool.featured) score += 1;
    return { tool, score };
  });

  scored.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
  const seen = new Set<string>();
  const picks: ToolDefinition[] = [];
  for (const { tool } of [...scored, ...tools.map((item) => ({ tool: item, score: 0 }))]) {
    if (seen.has(tool.slug)) continue;
    seen.add(tool.slug);
    picks.push(tool);
    if (picks.length >= limit) break;
  }
  return picks;
}

/**
 * Plain-field scorer kept for lightweight callers. Every meaningful query token
 * must match a field; field order acts as a relevance weight.
 */
export function scorePlainText(query: string, fields: string[]): number {
  const tokens = queryTokens(query);
  if (!tokens.length) return 0;
  let score = 0;
  for (const token of tokens) {
    const best = fields.reduce((max, field, index) => {
      const words = wordsOf(field);
      if (words.some((word) => word === token || stemWord(word) === stemWord(token))) return Math.max(max, 30 - index * 2);
      if (words.some((word) => word.startsWith(token) && token.length >= 2)) return Math.max(max, 22 - index * 2);
      if (fuzzyMatch(token, field)) return Math.max(max, 12 - index * 2);
      return max;
    }, 0);
    if (best === 0) return 0;
    score += best;
  }
  return score;
}
