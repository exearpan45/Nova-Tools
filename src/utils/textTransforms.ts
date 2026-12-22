/** Pure text transforms used by the text tools. Each one is unit tested. */

export function titleCase(text: string): string {
  return text
    .replace(/[A-Za-z\u00C0-\u024F]+(?:['’][A-Za-z\u00C0-\u024F]+)*/g, (word) => {
      const lower = word.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    // Short quoted forms such as 'n' or 'til stay lowercase.
    .replace(/(^|[\s(\[])'([A-Za-z]{1,3})'/g, (_, before: string, word: string) => `${before}'${word.toLowerCase()}'`);
}

/** Lowercase text, then capitalise the first letter of each sentence or line. */
export function sentenceCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[.!?]\s+|\n\s*)([a-z\u00C0-\u024F])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
}

/** Split text into words for programming-style case formats. */
function caseWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
}

/** Turn text into camelCase. */
export function camelCase(text: string): string {
  return caseWords(text)
    .map((word, index) => index === 0
      ? word.toLowerCase()
      : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/** Turn text into PascalCase. */
export function pascalCase(text: string): string {
  return caseWords(text)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/** Turn text into CONSTANT_CASE. */
export function constantCase(text: string): string {
  return caseWords(text).map((word) => word.toUpperCase()).join('_');
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  nonEmptyLines: number;
  sentences: number;
  paragraphs: number;
  readingTimeMinutes: number;
  speakingTimeMinutes: number;
}

/** Live statistics used by the text tools and Ask NOVA. */
export function analyzeText(text: string): TextStats {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text ? text.split(/\r\n|\r|\n/) : [];
  const sentences = trimmed ? (trimmed.match(/[^.!?]+[.!?]+/g) || [trimmed]).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((part) => part.trim().length > 0).length : 0;
  return {
    words,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    lines: lines.length,
    nonEmptyLines: lines.filter((line) => line.trim().length > 0).length,
    sentences,
    paragraphs,
    readingTimeMinutes: Math.ceil(words / 200),
    speakingTimeMinutes: Math.ceil(words / 130),
  };
}

/** Reverse by code point so emoji and accented letters stay intact. */
export function reverseText(text: string): string {
  return Array.from(text).reverse().join('');
}

/** Make a URL slug and keep accented letters as plain ASCII. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface DedupeOptions {
  ignoreCase?: boolean;
  trim?: boolean;
  dropEmpty?: boolean;
}

export function dedupeLines(text: string, options: DedupeOptions = {}): { text: string; kept: number; removed: number } {
  const lines = text.split(/\r\n|\r|\n/);
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of lines) {
    const line = options.trim ? raw.trim() : raw;
    if (options.dropEmpty && line.trim() === '') continue;
    const key = options.ignoreCase ? line.toLowerCase() : line;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
  }
  return { text: kept.join('\n'), kept: kept.length, removed: lines.length - kept.length };
}

export type SortMode = 'asc' | 'desc' | 'length' | 'shuffle';

export function sortLines(text: string, mode: SortMode, options: { dropEmpty?: boolean } = {}): { text: string; count: number } {
  let lines = text.split(/\r\n|\r|\n/);
  if (options.dropEmpty) lines = lines.filter((line) => line.trim() !== '');

  if (mode === 'asc') lines = [...lines].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  else if (mode === 'desc') lines = [...lines].sort((a, b) => b.localeCompare(a, undefined, { sensitivity: 'base' }));
  else if (mode === 'length') lines = [...lines].sort((a, b) => a.length - b.length || a.localeCompare(b));
  else {
    // Fisher-Yates: every order is equally likely, unlike sort(() => Math.random() - 0.5).
    lines = [...lines];
    for (let i = lines.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [lines[i], lines[j]] = [lines[j], lines[i]];
    }
  }
  return { text: lines.join('\n'), count: lines.length };
}

export interface ReplaceOptions {
  regex?: boolean;
  caseInsensitive?: boolean;
}

export function replaceText(text: string, find: string, replacement: string, options: ReplaceOptions = {}): { text: string; matches: number; error: string | null } {
  if (!find) return { text, matches: 0, error: null };
  try {
    if (options.regex) {
      const flags = 'g' + (options.caseInsensitive ? 'i' : '');
      const pattern = new RegExp(find, flags);
      const matches = (text.match(pattern) || []).length;
      return { text: text.replace(pattern, replacement), matches, error: null };
    }
    if (options.caseInsensitive) {
      const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(escaped, 'gi');
      const matches = (text.match(pattern) || []).length;
      return { text: text.replace(pattern, replacement), matches, error: null };
    }
    const parts = text.split(find);
    return { text: parts.join(replacement), matches: parts.length - 1, error: null };
  } catch (error) {
    return { text, matches: 0, error: 'That regular expression is not valid: ' + (error as Error).message };
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
};

/** Decode a numeric HTML entity, keeping the original text when the code is invalid. */
function decodeNumericEntity(code: number, original: string): string {
  if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) return original;
  try {
    return String.fromCodePoint(code);
  } catch {
    return original;
  }
}

/** Remove HTML tags, decode common entities and tidy quotes and dashes. */
export function cleanText(text: string): string {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (match, code: string) => decodeNumericEntity(Number(code), match))
    .replace(/&#x([0-9a-f]+);/gi, (match, code: string) => decodeNumericEntity(parseInt(code, 16), match))
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .trim();
}
