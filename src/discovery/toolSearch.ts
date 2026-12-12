import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';

/**
 * Local, dependency-free discovery engine. It works on the registered tool
 * catalogue only, so a result can never point to a tool that does not exist.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'i', 'my', 'me', 'we', 'our', 'you', 'your', 'to', 'for', 'of', 'in', 'on',
  'with', 'want', 'wants', 'need', 'needs', 'make', 'makes', 'made', 'how', 'can', 'could',
  'do', 'does', 'please', 'help', 'using', 'use', 'it', 'this', 'that', 'some', 'from', 'into',
  'is', 'are', 'be', 'and', 'or', 'at', 'by', 'as', 'get', 'give',
]);

const SYNONYMS: Record<string, string[]> = {
  photo: ['image', 'picture', 'img', 'photograph'],
  picture: ['image', 'photo', 'img'],
  image: ['photo', 'picture', 'img'],
  img: ['image', 'photo'],
  compress: ['shrink', 'reduce', 'smaller', 'optimise', 'optimize', 'resize'],
  smaller: ['compress', 'shrink', 'reduce', 'resize'],
  shrink: ['compress', 'reduce', 'resize'],
  reduce: ['compress', 'shrink', 'smaller', 'resize', 'convert'],
  resize: ['scale', 'compress', 'smaller', 'dimensions'],
  scale: ['resize', 'dimensions'],
  convert: ['converter', 'transform', 'change'],
  converter: ['convert', 'transform'],
  pdf: ['document', 'documents'],
  word: ['docx', 'document', 'doc'],
  docx: ['word', 'document'],
  qr: ['barcode', 'scan', 'code'],
  barcode: ['qr', 'code'],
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
  password: ['passphrase', 'credentials', 'secure'],
  secure: ['security', 'password', 'encrypt'],
  encrypt: ['cipher', 'secure', 'decrypt'],
  decrypt: ['decipher', 'decrypt'],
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
  audio: ['sound', 'mp3', 'voice'],
  video: ['movie', 'mp4', 'clip'],
  csv: ['spreadsheet', 'table', 'excel'],
  excel: ['csv', 'spreadsheet', 'xlsx'],
  base64: ['encode', 'decode', 'binary'],
  encode: ['base64', 'encoder'],
  decode: ['base64', 'decoder'],
  regex: ['regular', 'expression', 'pattern'],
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
  bmi: ['weight', 'height', 'health'],
  discount: ['sale', 'off', 'savings'],
  random: ['generate', 'shuffle', 'uuid', 'number'],
  generate: ['generator', 'create', 'make'],
  generator: ['generate', 'create'],
  clean: ['remove', 'strip', 'delete', 'clear'],
  remove: ['delete', 'strip', 'clean', 'deduplicate'],
  duplicate: ['dedupe', 'unique', 'remove'],
  sort: ['order', 'arrange', 'alphabetical'],
  compare: ['diff', 'difference', 'match'],
  diff: ['compare', 'difference'],
  markdown: ['md', 'html'],
  html: ['markup', 'web', 'css'],
  css: ['style', 'gradient', 'design'],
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
};

const FORMAT_HINTS: Array<{ pattern: RegExp; tokens: string[] }> = [
  { pattern: /\b(compress|shrink|smaller|reduce)\b.*\b(image|photo|picture)\b|\b(image|photo|picture)\b.*\b(compress|shrink|smaller|reduce)\b/i, tokens: ['compress', 'image'] },
  { pattern: /\bpdf\b.*\b(word|docx|doc)\b|\b(word|docx|doc)\b.*\bpdf\b/i, tokens: ['pdf', 'word'] },
  { pattern: /\b(pdf|document)s?\b.*\b(merge|combine|join)\b|\b(merge|combine|join)\b.*\b(pdf|document)s?\b/i, tokens: ['merge', 'pdf'] },
  { pattern: /\b(make|create|generate)\b.*\bqr\b|\bqr\b.*\b(code|generator)\b/i, tokens: ['qr', 'generator'] },
  { pattern: /\b(format|beautify|pretty)\b.*\bjson\b|\bjson\b.*\b(format|beautify|pretty)\b/i, tokens: ['json', 'format'] },
];

function stem(word: string): string {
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

export function queryTokens(input: string): string[] {
  const normalized = normalizeQuery(input);
  const raw = normalized.split(' ').filter((token) => token && !STOP_WORDS.has(token));
  const tokens = new Set<string>();
  for (const token of raw) {
    tokens.add(token);
    tokens.add(stem(token));
    for (const synonym of SYNONYMS[token] || []) {
      tokens.add(synonym);
      tokens.add(stem(synonym));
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

function fuzzyAllowance(token: string): number {
  if (token.length < 4) return 0;
  return token.length >= 8 ? 2 : 1;
}

function fieldWords(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);
}

function wordMatches(token: string, word: string): boolean {
  if (word === token || stem(word) === stem(token)) return true;
  if (token.length >= 3 && word.startsWith(token)) return true;
  const allowance = fuzzyAllowance(token);
  return allowance > 0 && Math.abs(word.length - token.length) <= allowance && levenshtein(word, token) <= allowance;
}

export interface ToolSearchResult {
  tool: ToolDefinition;
  score: number;
  reason: string;
  matched: string[];
}

interface SearchDocument {
  tool: ToolDefinition;
  name: string;
  keywords: string[];
  description: string;
  category: string;
  suiteName: string;
  words: string[];
  nameWords: string[];
  keywordWords: string[];
  descriptionWords: string[];
}

const indexCache = new WeakMap<ToolDefinition[], SearchDocument[]>();

function buildIndex(tools: ToolDefinition[]): SearchDocument[] {
  const cached = indexCache.get(tools);
  if (cached) return cached;
  const docs = tools.map((tool) => {
    const keywords = [
      ...tool.keywords,
      ...((tool as ToolDefinition & { synonyms?: string[] }).synonyms || []),
    ].filter(Boolean);
    const suiteName = SUITES_DATA[tool.suite]?.name || tool.suite;
    return {
      tool,
      name: tool.name,
      keywords,
      description: tool.description,
      category: tool.category || '',
      suiteName,
      words: fieldWords([tool.name, keywords.join(' '), tool.description, tool.category || '', suiteName].join(' ')),
      nameWords: fieldWords(tool.name),
      keywordWords: fieldWords(keywords.join(' ')),
      descriptionWords: fieldWords(tool.description),
    };
  });
  indexCache.set(tools, docs);
  return docs;
}

const cache = new Map<string, ToolSearchResult[]>();

export function searchTools(
  tools: ToolDefinition[],
  rawQuery: string,
  options: { suite?: string; limit?: number } = {},
): ToolSearchResult[] {
  const normalized = normalizeQuery(rawQuery);
  if (!normalized) return [];
  const cacheKey = `${normalized}|${options.suite || 'all'}|${tools.length}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const tokens = queryTokens(rawQuery);
  const meaningful = normalized.split(' ').filter((token) => !STOP_WORDS.has(token));
  const docs = buildIndex(tools).filter((doc) => !options.suite || doc.tool.suite === options.suite);
  const results: ToolSearchResult[] = [];

  for (const doc of docs) {
    const docName = doc.name.toLowerCase();
    const nameTokens = meaningful.filter((token) => docName.includes(token));
    let score = 0;
    let reason = '';
    const matched = new Set<string>();

    if (docName === normalized) {
      score = 1200;
      reason = 'Exact tool name match';
      matched.add(doc.name);
    } else if (docName.startsWith(normalized)) {
      score = 760;
      reason = 'Tool name starts with your search';
      matched.add(doc.name);
    } else if (meaningful.length > 1 && docName.includes(normalized)) {
      score = 640;
      reason = 'Tool name contains your search';
      matched.add(doc.name);
    } else if (nameTokens.length === meaningful.length) {
      score = 560;
      reason = 'All words match the tool name';
      nameTokens.forEach((token) => matched.add(token));
    } else if (nameTokens.length > 0) {
      score = 320 + nameTokens.length * 40;
      reason = 'Partial tool name match';
      nameTokens.forEach((token) => matched.add(token));
    }

    let keywordHits = 0;
    let fuzzyHits = 0;
    for (const token of tokens) {
      const directKeyword = doc.keywordWords.some((word) => word === token || stem(word) === stem(token));
      if (directKeyword) keywordHits += 1;
      else if (doc.keywordWords.some((word) => word.startsWith(token) && token.length >= 3)) keywordHits += 1;
      else if (fuzzyAllowance(token) > 0) {
        const fuzzy = [...doc.keywordWords, ...doc.nameWords].find((word) => wordMatches(token, word));
        if (fuzzy) { fuzzyHits += 1; matched.add(fuzzy); }
      }
    }
    if (keywordHits > 0) {
      score += Math.min(200, keywordHits * 36);
      reason = reason || 'Matches a tool keyword';
      keywordHits = Math.min(keywordHits, 3);
      for (let i = 0; i < keywordHits; i += 1) matched.add(tokens[i] || '');
    }
    if (fuzzyHits > 0) {
      score += fuzzyHits * 90;
      reason = reason || 'Close spelling match';
    }

    const descriptionHits = tokens.filter((token) =>
      token.length >= 3 && doc.descriptionWords.some((word) => wordMatches(token, word))
    ).length;
    if (descriptionHits > 0) {
      score += Math.min(90, descriptionHits * 24);
      reason = reason || 'Matches the tool description';
    }

    const suiteHit = tokens.some((token) => fieldWords(doc.suiteName).some((word) => word === token || word.startsWith(token)));
    const categoryHit = tokens.some((token) => fieldWords(doc.category).some((word) => word === token || word.startsWith(token)));
    if (suiteHit || categoryHit) {
      score += 30;
      reason = reason || 'Matches this category';
    }

    if (score === 0) continue;
    if (doc.tool.popular || doc.tool.featured) score += 6;

    results.push({
      tool: doc.tool,
      score,
      reason,
      matched: [...matched].filter(Boolean).slice(0, 3),
    });
  }

  results.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
  const limited = results.slice(0, options.limit || 20);
  if (cache.size > 120) cache.clear();
  cache.set(cacheKey, limited);
  return limited;
}

/** Nearby tools when nothing matches: same suite first, then editor picks. */
export function suggestTools(tools: ToolDefinition[], rawQuery: string, limit = 4): ToolDefinition[] {
  const tokens = queryTokens(rawQuery);
  const suites = new Set<string>();
  for (const tool of tools) {
    if (tokens.some((token) => fieldWords(tool.name).some((word) => word.startsWith(token) && token.length >= 3))) {
      suites.add(tool.suite);
    }
  }
  const seen = new Set<string>();
  const picks: ToolDefinition[] = [];
  const add = (tool: ToolDefinition) => {
    if (seen.has(tool.slug) || picks.length >= limit) return;
    seen.add(tool.slug);
    picks.push(tool);
  };
  tools.filter((tool) => suites.has(tool.suite)).forEach(add);
  tools.filter((tool) => tool.popular || tool.featured).forEach(add);
  tools.forEach(add);
  return picks;
}

export function scorePlainText(query: string, fields: string[]): number {
  const tokens = queryTokens(query);
  if (!tokens.length) return 0;
  let score = 0;
  for (const token of tokens) {
    const best = fields.reduce((max, field, index) => {
      const words = fieldWords(field);
      if (words.some((word) => word === token)) return Math.max(max, 30 - index * 2);
      if (words.some((word) => word.startsWith(token) && token.length >= 3)) return Math.max(max, 22 - index * 2);
      return max;
    }, 0);
    if (best === 0) return 0;
    score += best;
  }
  return score;
}
