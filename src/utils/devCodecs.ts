/** Pure helpers for the developer tools. Each one is unit tested. */

export interface JsonResult {
  text: string;
  error: string | null;
}

function locateJsonError(message: string, source: string): number | null {
  const position = /position (\d+)/i.exec(message);
  if (position) return Number(position[1]);

  // Newer engines quote a short snippet instead of a position.
  const snippet = /(?:\.\.\.)?"([\s\S]*)" is not valid JSON/.exec(message)?.[1];
  if (snippet) {
    const start = source.indexOf(snippet);
    if (start >= 0) {
      const token = /Unexpected token '(.+?)'/.exec(message)?.[1];
      const offset = token ? snippet.indexOf(token) : -1;
      return start + (offset >= 0 ? offset : 0);
    }
  }
  if (/Unexpected end of JSON input/i.test(message)) return source.length;
  return null;
}

function jsonError(error: unknown, source: string): string {
  const message = error instanceof Error ? error.message : String(error);
  const index = locateJsonError(message, source);
  if (index !== null) {
    const before = source.slice(0, index);
    const line = before.split('\n').length;
    const column = index - before.lastIndexOf('\n');
    const detail = /Unexpected end of JSON input/i.test(message) ? 'the document ends too early' : message.replace(/\s*in JSON at position \d+.*$/i, '').replace(/,\s*\.\.\.[\s\S]*$/, '');
    return `Invalid JSON at line ${line}, column ${column}: ${detail}`;
  }
  return `Invalid JSON: ${message}`;
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = sortValue((value as Record<string, unknown>)[key]);
        return result;
      }, {});
  }
  return value;
}

/** Format, minify or sort JSON. Returns a readable error instead of throwing. */
export function formatJson(source: string, options: { minify?: boolean; sortKeys?: boolean } = {}): JsonResult {
  if (!source.trim()) return { text: '', error: 'Paste some JSON first.' };
  try {
    const parsed = JSON.parse(source);
    const value = options.sortKeys ? sortValue(parsed) : parsed;
    return { text: options.minify ? JSON.stringify(value) : JSON.stringify(value, null, 2), error: null };
  } catch (error) {
    return { text: '', error: jsonError(error, source) };
  }
}

export interface JsonSummary {
  valid: boolean;
  error: string | null;
  kind: string;
  detail: string;
}

/** Check JSON and describe it without echoing the whole document. */
export function validateJson(source: string): JsonSummary {
  if (!source.trim()) return { valid: false, error: 'Paste some JSON first.', kind: '', detail: '' };
  try {
    const parsed = JSON.parse(source);
    if (Array.isArray(parsed)) {
      return { valid: true, error: null, kind: 'array', detail: `${parsed.length} item${parsed.length === 1 ? '' : 's'}` };
    }
    if (parsed && typeof parsed === 'object') {
      const keys = Object.keys(parsed).length;
      return { valid: true, error: null, kind: 'object', detail: `${keys} top-level key${keys === 1 ? '' : 's'}` };
    }
    return { valid: true, error: null, kind: typeof parsed, detail: String(parsed).slice(0, 60) };
  } catch (error) {
    return { valid: false, error: jsonError(error, source), kind: '', detail: '' };
  }
}

function bytesToBinary(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return binary;
}

/** Encode UTF-8 text to Base64, with an optional URL-safe alphabet. */
export function encodeBase64(text: string, options: { urlSafe?: boolean } = {}): string {
  const base64 = btoa(bytesToBinary(new TextEncoder().encode(text)));
  if (!options.urlSafe) return base64;
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface DecodeResult {
  text: string;
  error: string | null;
}

/** Decode Base64 text. Whitespace, URL-safe characters and missing padding are accepted. */
export function decodeBase64(source: string): DecodeResult {
  const cleaned = source.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!cleaned) return { text: '', error: 'Paste Base64 text first.' };
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    return { text: '', error: 'This is not valid Base64. It contains characters outside A–Z, a–z, 0–9, +, / and =.' };
  }
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), error: null };
  } catch {
    return { text: '', error: 'This Base64 text does not decode to readable UTF-8 text. It may be binary data, such as an image.' };
  }
}

/** Encode a full URL (keeps : / ? #) or a single component (encodes them). */
export function encodeUrl(text: string, options: { full?: boolean } = {}): string {
  return options.full ? encodeURI(text) : encodeURIComponent(text);
}

/** Decode a URL or component and report a clear error for a broken escape. */
export function decodeUrl(source: string, options: { plusAsSpace?: boolean } = {}): DecodeResult {
  if (!source) return { text: '', error: 'Paste a URL or encoded text first.' };
  const prepared = options.plusAsSpace ? source.replace(/\+/g, ' ') : source;
  const broken = /%(?![0-9a-f]{2})/i.exec(prepared);
  if (broken) {
    const index = broken.index;
    return { text: '', error: `Invalid percent escape at character ${index + 1}. A % must be followed by two hex digits, such as %20.` };
  }
  try {
    return { text: decodeURIComponent(prepared), error: null };
  } catch {
    return { text: '', error: 'This text could not be decoded. Check the % escapes and try again.' };
  }
}

export type HashAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

/** Hash UTF-8 text with Web Crypto. */
export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export interface JwtResult {
  header: Record<string, unknown> | null;
  payload: Record<string, unknown> | null;
  signature: string;
  error: string | null;
  warnings: string[];
}

function decodeBase64Url(part: string): string {
  const cleaned = part.replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
  return new TextDecoder().decode(Uint8Array.from(atob(padded), (char) => char.charCodeAt(0)));
}

/** Decode a JWT header and payload. The signature is not verified. */
export function decodeJwt(token: string): JwtResult {
  const empty: JwtResult = { header: null, payload: null, signature: '', error: null, warnings: [] };
  const trimmed = token.trim();
  if (!trimmed) return { ...empty, error: 'Paste a JWT first.' };
  const parts = trimmed.split('.');
  if (parts.length < 2) return { ...empty, error: 'A JWT needs at least a header and a payload, separated by dots.' };
  if (parts.length > 3) return { ...empty, error: 'A JWT has three parts. This token has more, so it is not a JWT.' };

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    const warnings: string[] = ['The signature is not checked. Treat the claims as unverified until your server validates them.'];
    const exp = typeof payload.exp === 'number' ? payload.exp : null;
    if (exp !== null) {
      if (exp * 1000 < Date.now()) warnings.push('This token has expired.');
    } else {
      warnings.push('This token has no expiry (exp) claim.');
    }
    return { header, payload, signature: parts[2] || '', error: null, warnings };
  } catch {
    return { ...empty, error: 'This token could not be decoded. The header or payload is not valid Base64 JSON.' };
  }
}

const SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN',
  'INNER JOIN', 'OUTER JOIN', 'ON', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT',
  'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE',
  'DROP TABLE', 'ALTER TABLE', 'AS', 'DISTINCT', 'UNION', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
];

// Longest first, and applied in one pass: a separate "JOIN" pass used to run
// after "LEFT JOIN" and split the already-placed "LEFT JOIN" onto two lines.
const SQL_MAIN_CLAUSES = [
  'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'GROUP BY', 'ORDER BY',
  'SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'JOIN', 'ON', 'SET', 'VALUES',
];

const SQL_CLAUSE_PATTERN = new RegExp(`\\s*\\b(${SQL_MAIN_CLAUSES.join('|')})\\b\\s*`, 'g');

/**
 * Light SQL formatter: upper-cases keywords and starts each main clause on a
 * new line. It does not parse strings or comments, so it is deliberately
 * limited to tidying short queries.
 *
 * The whitespace patterns must be written with "\\s" inside the template
 * literal. A single "\s" collapses to a plain "s" and the pattern then eats
 * stray "s" characters next to keywords, leaving double and trailing spaces.
 */
export function formatSql(source: string): string {
  let sql = source;
  for (const keyword of SQL_KEYWORDS) {
    sql = sql.replace(new RegExp(`\\b${keyword}\\b`, 'gi'), keyword);
  }
  sql = sql.replace(SQL_CLAUSE_PATTERN, `\n$1 `);
  return sql
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}
