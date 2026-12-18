/**
 * Pure helpers for the NOVA 3.0 expansion tools.
 * Every helper runs locally and is covered by scripts/test-nova3.ts.
 */

/* ------------------------------- TOML tools ------------------------------- */

const TOML_BARE_KEY = /^[A-Za-z0-9_-]+$/;

function splitTomlComment(line: string): { body: string; comment: string } {
  let quote: '"' | "'" | '' = '';
  let escaped = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (quote === '"' && escaped) { escaped = false; continue; }
      if (quote === '"' && char === '\\') { escaped = true; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === '#') return { body: line.slice(0, i), comment: line.slice(i) };
  }
  return { body: line, comment: '' };
}

function findTomlEquals(line: string): number {
  let quote: '"' | "'" | '' = '';
  let escaped = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (quote === '"' && escaped) { escaped = false; continue; }
      if (quote === '"' && char === '\\') { escaped = true; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === '=') return i;
  }
  return -1;
}

function validateTomlKey(raw: string): string {
  const key = raw.trim();
  if (!key) throw new Error('A key is missing before "=".');
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | '' = '';
  for (let i = 0; i < key.length; i += 1) {
    const char = key[i];
    if (quote) {
      current += char;
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; current += char; continue; }
    if (char === '.') { parts.push(current.trim()); current = ''; continue; }
    current += char;
  }
  parts.push(current.trim());
  for (const part of parts) {
    if (!part) throw new Error(`Invalid dotted key "${key}".`);
    if (part.startsWith('"') && part.endsWith('"') && part.length >= 2) continue;
    if (part.startsWith("'") && part.endsWith("'") && part.length >= 2) continue;
    if (!TOML_BARE_KEY.test(part)) throw new Error(`Invalid key "${part}". Use letters, digits, underscores or hyphens.`);
  }
  return key;
}

function validateTomlString(value: string): void {
  const quote = value[0];
  if (quote !== '"' && quote !== "'") return;
  if (value.length < 2 || value[value.length - 1] !== quote) throw new Error('A quoted string is not closed.');
  if (quote === '"') {
    let escaped = false;
    for (let i = 1; i < value.length - 1; i += 1) {
      const char = value[i];
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === '"') throw new Error('A double-quoted string contains an unescaped quote.');
    }
    if (escaped) throw new Error('A double-quoted string ends with an incomplete escape.');
  }
}

function splitTopLevel(value: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | '' = '';
  let escaped = false;
  let square = 0;
  let curly = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (quote) {
      current += char;
      if (quote === '"' && escaped) { escaped = false; continue; }
      if (quote === '"' && char === '\\') { escaped = true; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; current += char; continue; }
    if (char === '[') square += 1;
    if (char === ']') square -= 1;
    if (char === '{') curly += 1;
    if (char === '}') curly -= 1;
    if (char === separator && square === 0 && curly === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  if (quote) throw new Error('A quoted string is not closed.');
  if (square !== 0 || curly !== 0) throw new Error('A bracket or brace is not closed.');
  parts.push(current);
  return parts;
}

function validateTomlValue(raw: string): void {
  const value = raw.trim();
  if (!value) throw new Error('A value is missing after "=".');
  if (value.startsWith('"') || value.startsWith("'")) {
    validateTomlString(value);
    return;
  }
  if (value.startsWith('[')) {
    if (!value.endsWith(']')) throw new Error('An array is not closed with "]".');
    const inner = value.slice(1, -1).trim();
    if (!inner) return;
    for (const item of splitTopLevel(inner, ',')) {
      if (!item.trim()) continue;
      validateTomlValue(item);
    }
    return;
  }
  if (value.startsWith('{')) {
    if (!value.endsWith('}')) throw new Error('An inline table is not closed with "}".');
    const inner = value.slice(1, -1).trim();
    if (!inner) return;
    for (const pair of splitTopLevel(inner, ',')) {
      const eq = findTomlEquals(pair);
      if (eq < 0) throw new Error(`Inline table entry "${pair.trim()}" needs a key = value pair.`);
      validateTomlKey(pair.slice(0, eq));
      validateTomlValue(pair.slice(eq + 1));
    }
    return;
  }
  if (value === 'true' || value === 'false') return;
  if (/^[+-]?(?:\d[\d_]*)(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?$/.test(value)) return;
  if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return;
  if (/^\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value)) return;
  throw new Error(`Unsupported TOML value "${value}". Use a string, number, boolean, date, array or inline table.`);
}

function bracketBalance(value: string): number {
  let quote: '"' | "'" | '' = '';
  let escaped = false;
  let balance = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (quote) {
      if (quote === '"' && escaped) { escaped = false; continue; }
      if (quote === '"' && char === '\\') { escaped = true; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === '[') balance += 1;
    if (char === ']') balance -= 1;
  }
  return balance;
}

/** Validate and format a practical TOML subset. Throws a readable error on bad input. */
export function formatToml(input: string): string {
  const source = input.replace(/\r\n?/g, '\n');
  if (!source.trim()) throw new Error('Paste TOML content to format.');
  const lines = source.split('\n');
  const output: string[] = [];
  const definedTables = new Set<string>();
  let currentTable = '';
  let keys = new Set<string>();
  let blankPending = false;

  const pushBlank = () => {
    if (output.length && output[output.length - 1] !== '') blankPending = true;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index];
    const { body, comment } = splitTomlComment(rawLine);
    const trimmed = body.trim();
    if (!trimmed) {
      if (comment.trim()) {
        if (blankPending) { output.push(''); blankPending = false; }
        output.push(comment.trim());
      } else {
        pushBlank();
      }
      continue;
    }
    if (blankPending) { output.push(''); blankPending = false; }

    if (trimmed.startsWith('[[')) {
      if (!trimmed.endsWith(']]')) throw new Error(`Line ${index + 1}: array table header needs closing "]]".`);
      const path = trimmed.slice(2, -2).trim();
      validateTomlKey(path);
      currentTable = path;
      keys = new Set<string>();
      output.push(`[[${path}]]${comment ? ` ${comment.trim()}` : ''}`);
      continue;
    }
    if (trimmed.startsWith('[')) {
      if (!trimmed.endsWith(']')) throw new Error(`Line ${index + 1}: table header needs a closing "]".`);
      const path = trimmed.slice(1, -1).trim();
      validateTomlKey(path);
      if (definedTables.has(path)) throw new Error(`Line ${index + 1}: table [${path}] is defined more than once.`);
      definedTables.add(path);
      currentTable = path;
      keys = new Set<string>();
      output.push(`[${path}]${comment ? ` ${comment.trim()}` : ''}`);
      continue;
    }

    const eq = findTomlEquals(trimmed);
    if (eq < 0) throw new Error(`Line ${index + 1}: expected "key = value".`);
    const key = validateTomlKey(trimmed.slice(0, eq));
    const fullKey = currentTable ? `${currentTable}.${key}` : key;
    if (keys.has(key)) throw new Error(`Line ${index + 1}: duplicate key "${key}" in ${currentTable ? `[${currentTable}]` : 'the root table'}.`);
    keys.add(key);

    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('[') && bracketBalance(value) > 0) {
      let next = index + 1;
      while (next < lines.length && bracketBalance(value) > 0) {
        const continuation = splitTomlComment(lines[next]).body.trim();
        if (continuation) value += `\n${continuation}`;
        next += 1;
      }
      if (bracketBalance(value) !== 0) throw new Error(`Line ${index + 1}: array value for "${key}" is not closed.`);
      index = next - 1;
    }
    validateTomlValue(value);
    const formattedValue = value.includes('\n') ? value : value.replace(/\s+/g, ' ');
    output.push(`${key} = ${formattedValue}${comment ? ` ${comment.trim()}` : ''}`);
    void fullKey;
  }

  while (output.length && output[output.length - 1] === '') output.pop();
  return output.join('\n');
}

/* --------------------------- Open Graph preview --------------------------- */

export interface OpenGraphInput {
  title: string;
  description: string;
  url: string;
  image: string;
  siteName: string;
  type: string;
  twitterCard: string;
}

const escapeAttr = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function validateHttpUrl(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`${label} must be a full http or https URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${label} must start with http:// or https://.`);
  }
  return parsed.toString();
}

export function buildOpenGraphPreview(input: OpenGraphInput): { tags: string; preview: OpenGraphInput } {
  const title = input.title.trim();
  if (!title) throw new Error('Enter a page title.');
  const description = input.description.trim();
  if (!description) throw new Error('Enter a page description.');
  const url = validateHttpUrl(input.url, 'Page URL');
  const image = validateHttpUrl(input.image, 'Image URL');
  const siteName = input.siteName.trim();
  const type = input.type.trim() || 'website';
  const twitterCard = input.twitterCard.trim() || 'summary_large_image';
  const tags = [
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:type" content="${escapeAttr(type)}" />`,
    url ? `<meta property="og:url" content="${escapeAttr(url)}" />` : '',
    image ? `<meta property="og:image" content="${escapeAttr(image)}" />` : '',
    siteName ? `<meta property="og:site_name" content="${escapeAttr(siteName)}" />` : '',
    `<meta name="twitter:card" content="${escapeAttr(twitterCard)}" />`,
    `<meta name="twitter:title" content="${escapeAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeAttr(image)}" />` : '',
  ].filter(Boolean).join('\n');
  return { tags, preview: { title, description, url, image, siteName, type, twitterCard } };
}

/* --------------------------- HTTP header analyzer -------------------------- */

export interface HeaderFinding {
  name: string;
  present: boolean;
  value: string;
  status: 'good' | 'warn' | 'missing';
  note: string;
}

export function analyzeHttpHeaders(raw: string): { statusLine: string; headers: Record<string, string>; findings: HeaderFinding[]; cookies: string[]; invalidLines: string[]; report: string } {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  if (!raw.trim()) throw new Error('Paste HTTP response headers to analyze.');
  let statusLine = 'Status line not provided';
  let start = 0;
  const first = lines[0].trim();
  if (/^HTTP\/\d(?:\.\d)?\s+\d{3}/i.test(first)) {
    statusLine = first;
    start = 1;
  }
  const headers: Record<string, string> = {};
  const invalidLines: string[] = [];
  let lastKey = '';
  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (/^[ \t]+/.test(line) && lastKey) {
      headers[lastKey] += ` ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon <= 0) { invalidLines.push(`Line ${i + 1}: ${line.trim().slice(0, 80)}`); continue; }
    const key = line.slice(0, colon).trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(key)) { invalidLines.push(`Line ${i + 1}: ${line.trim().slice(0, 80)}`); continue; }
    const value = line.slice(colon + 1).trim();
    headers[key] = headers[key] ? `${headers[key]}, ${value}` : value;
    lastKey = key;
  }
  if (!Object.keys(headers).length) throw new Error('No valid "Name: value" headers were found.');

  const get = (name: string) => headers[name] || '';
  const hsts = get('strict-transport-security');
  const hstsMax = Number((hsts.match(/max-age=(\d+)/i) || [])[1] || 0);
  const csp = get('content-security-policy');
  const xcto = get('x-content-type-options');
  const xfo = get('x-frame-options');
  const referrer = get('referrer-policy');
  const permissions = get('permissions-policy');
  const findings: HeaderFinding[] = [
    {
      name: 'Strict-Transport-Security', present: Boolean(hsts), value: hsts,
      status: hsts ? (hstsMax >= 31536000 ? 'good' : 'warn') : 'missing',
      note: hsts ? (hstsMax >= 31536000 ? 'HSTS is set for at least one year.' : 'HSTS max-age is shorter than one year (31536000 seconds).') : 'Add HSTS on HTTPS origins.',
    },
    {
      name: 'Content-Security-Policy', present: Boolean(csp), value: csp,
      status: csp ? 'good' : 'missing',
      note: csp ? 'A CSP is present. Review its directives for your app.' : 'No CSP was found. It limits script and resource injection.',
    },
    {
      name: 'X-Content-Type-Options', present: Boolean(xcto), value: xcto,
      status: xcto.toLowerCase() === 'nosniff' ? 'good' : xcto ? 'warn' : 'missing',
      note: xcto.toLowerCase() === 'nosniff' ? 'MIME sniffing is disabled.' : 'Set this header to "nosniff".',
    },
    {
      name: 'X-Frame-Options', present: Boolean(xfo), value: xfo,
      status: /^(deny|sameorigin)$/i.test(xfo.trim()) ? 'good' : xfo ? 'warn' : 'missing',
      note: /^(deny|sameorigin)$/i.test(xfo.trim()) ? 'Framing is restricted.' : 'Use DENY or SAMEORIGIN, or frame-ancestors in CSP.',
    },
    {
      name: 'Referrer-Policy', present: Boolean(referrer), value: referrer,
      status: referrer && !/unsafe-url/i.test(referrer) ? 'good' : referrer ? 'warn' : 'missing',
      note: referrer ? (/unsafe-url/i.test(referrer) ? 'unsafe-url sends full URLs to other sites.' : 'A referrer policy is present.') : 'Set a policy such as strict-origin-when-cross-origin.',
    },
    {
      name: 'Permissions-Policy', present: Boolean(permissions), value: permissions,
      status: permissions ? 'good' : 'missing',
      note: permissions ? 'A permissions policy is present.' : 'Restrict browser features you do not use.',
    },
  ];
  const cookies = Object.entries(headers)
    .filter(([key]) => key === 'set-cookie')
    .flatMap(([, value]) => value.split(/,(?=\s*[A-Za-z0-9_-]+=)/).map((item) => item.trim()))
    .filter(Boolean);
  const cookieNotes = cookies.map((cookie) => {
    const name = cookie.split('=')[0].trim();
    const flags = ['Secure', 'HttpOnly', 'SameSite'].filter((flag) => new RegExp(`(?:^|;\\s*)${flag}(?:=|;|$)`, 'i').test(cookie));
    return `${name}: ${flags.length ? flags.join(', ') : 'no Secure, HttpOnly or SameSite flag found'}`;
  });
  const report = [
    statusLine,
    `${Object.keys(headers).length} header${Object.keys(headers).length === 1 ? '' : 's'} parsed`,
    '',
    'Security headers:',
    ...findings.map((item) => `${item.status === 'good' ? 'OK' : item.status === 'warn' ? 'CHECK' : 'MISSING'} ${item.name}${item.value ? `: ${item.value}` : ''} — ${item.note}`),
    '',
    cookies.length ? `Cookies (${cookies.length}):\n${cookieNotes.join('\n')}` : 'Cookies: none found in Set-Cookie.',
    invalidLines.length ? `\nIgnored lines:\n${invalidLines.join('\n')}` : '',
    '',
    'This is a static header check. It does not test the live server or prove that a policy is complete.',
  ].filter(Boolean).join('\n');
  return { statusLine, headers, findings, cookies, invalidLines, report };
}

/* --------------------------- Meeting notes formatter ---------------------- */

export function formatMeetingNotes(raw: string): string {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Paste meeting notes to format.');
  let title = 'Meeting Notes';
  let date = '';
  const attendees: string[] = [];
  const decisions: string[] = [];
  const actions: { text: string; owner: string; due: string }[] = [];
  const notes: string[] = [];
  let start = 0;
  const first = lines[0];
  if (!/^(date|attendees|present|participants|action|todo|task|decision|decided|notes?):/i.test(first) && !/^[-*]\s*\[[ xX]\]/.test(first)) {
    title = first.replace(/^#+\s*/, '');
    start = 1;
  }
  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i];
    const dateMatch = line.match(/^(?:date|when):\s*(.+)$/i);
    if (dateMatch) { date = dateMatch[1].trim(); continue; }
    const attendeeMatch = line.match(/^(?:attendees|present|participants):\s*(.+)$/i);
    if (attendeeMatch) {
      attendees.push(...attendeeMatch[1].split(/[,;]+/).map((item) => item.trim()).filter(Boolean));
      continue;
    }
    const actionMatch = line.match(/^(?:[-*]\s*\[[ xX]\]|action:|todo:|task:)\s*(.+)$/i);
    if (actionMatch) {
      let text = actionMatch[1].trim();
      let owner = '';
      let due = '';
      const ownerMatch = text.match(/(?:^|\s)@([A-Za-z0-9_.-]+)/);
      if (ownerMatch) { owner = ownerMatch[1]; text = text.replace(ownerMatch[0], '').trim(); }
      const ownerLabel = text.match(/\bowner:\s*([^,;]+)/i);
      if (ownerLabel) { owner = owner || ownerLabel[1].trim(); text = text.replace(ownerLabel[0], '').trim(); }
      const dueLabel = text.match(/\bdue:\s*([^,;]+)/i);
      if (dueLabel) { due = dueLabel[1].trim(); text = text.replace(dueLabel[0], '').trim(); }
      text = text.replace(/^[-–—:,\s]+|[-–—:,\s]+$/g, '');
      if (text) actions.push({ text, owner, due });
      continue;
    }
    const decisionMatch = line.match(/^(?:decision|decided):\s*(.+)$/i);
    if (decisionMatch) { decisions.push(decisionMatch[1].trim()); continue; }
    const noteMatch = line.match(/^notes?:\s*(.+)$/i);
    if (noteMatch) { notes.push(noteMatch[1].trim()); continue; }
    notes.push(line.replace(/^[-*]\s+/, ''));
  }
  const out = [`# ${title}`];
  if (date) out.push('', `**Date:** ${date}`);
  out.push('', '## Attendees', attendees.length ? attendees.map((name) => `- ${name}`).join('\n') : '- None recorded.');
  out.push('', '## Decisions', decisions.length ? decisions.map((item) => `- ${item}`).join('\n') : '- None recorded.');
  out.push('', '## Action Items', actions.length ? actions.map((item) => {
    const meta = [item.owner ? `Owner: ${item.owner}` : '', item.due ? `Due: ${item.due}` : ''].filter(Boolean).join(' · ');
    return `- [ ] ${item.text}${meta ? ` — ${meta}` : ''}`;
  }).join('\n') : '- None recorded.');
  out.push('', '## Notes', notes.length ? notes.map((item) => `- ${item}`).join('\n') : '- None recorded.');
  return out.join('\n');
}

/* --------------------------- Text template generator ---------------------- */

const TEMPLATE_PATTERN = /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g;

export function extractTemplateVariables(template: string): string[] {
  const found: string[] = [];
  for (const match of template.matchAll(TEMPLATE_PATTERN)) {
    if (!found.includes(match[1])) found.push(match[1]);
  }
  return found;
}

export function renderTextTemplate(template: string, values: Record<string, string>): { output: string; missing: string[] } {
  if (!template.trim()) throw new Error('Enter a template with {{placeholders}}.');
  const variables = extractTemplateVariables(template);
  if (!variables.length) throw new Error('No {{placeholders}} were found. Add one, for example {{name}}.');
  const missing: string[] = [];
  const output = template.replace(TEMPLATE_PATTERN, (whole, key: string) => {
    const value = values[key];
    if (value === undefined || value.trim() === '') {
      if (!missing.includes(key)) missing.push(key);
      return whole;
    }
    return value;
  });
  return { output, missing };
}

/* ------------------------------- SVG optimizer ---------------------------- */

export function optimizeSvg(input: string): { output: string; originalBytes: number; outputBytes: number; savedPercent: number } {
  const source = input.trim();
  if (!source) throw new Error('Paste SVG code to optimize.');
  if (!/<svg[\s>]/i.test(source) || !/<\/svg>/i.test(source)) throw new Error('Enter a complete SVG document with an <svg> root and closing </svg> tag.');
  const originalBytes = new TextEncoder().encode(source).length;
  let output = source
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<sodipodi:namedview[\s\S]*?\/>/gi, '')
    .replace(/\s(?:xmlns:inkscape|xmlns:sodipodi|inkscape:[A-Za-z0-9_-]+|sodipodi:[A-Za-z0-9_-]+)="[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/<g\b[^>]*>\s*<\/g>/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .replace(/(\d+\.\d{3,})/g, (number) => String(Number(Number(number).toFixed(2))))
    .trim();
  if (!/<svg[\s>]/i.test(output) || !/<\/svg>/i.test(output)) throw new Error('The SVG root was lost while optimizing. Check the source.');
  const outputBytes = new TextEncoder().encode(output).length;
  const savedPercent = originalBytes > 0 ? Math.max(0, Math.round((1 - outputBytes / originalBytes) * 1000) / 10) : 0;
  return { output, originalBytes, outputBytes, savedPercent };
}

/* --------------------------- Image layout helpers ------------------------- */

export interface SpriteLayout {
  columns: number;
  rows: number;
  width: number;
  height: number;
  cells: { x: number; y: number; width: number; height: number }[];
}

export function parseSpriteLayout(count: number, columns: number, cellWidth: number, cellHeight: number, gap: number): SpriteLayout {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error('Choose between 1 and 100 images.');
  if (!Number.isInteger(columns) || columns < 1 || columns > 20) throw new Error('Columns must be a whole number from 1 to 20.');
  if (!Number.isFinite(cellWidth) || cellWidth < 8 || cellWidth > 2048) throw new Error('Cell width must be between 8 and 2048 pixels.');
  if (!Number.isFinite(cellHeight) || cellHeight < 8 || cellHeight > 2048) throw new Error('Cell height must be between 8 and 2048 pixels.');
  if (!Number.isFinite(gap) || gap < 0 || gap > 64) throw new Error('Gap must be between 0 and 64 pixels.');
  const cols = Math.min(columns, count);
  const rows = Math.ceil(count / cols);
  const width = cols * cellWidth + (cols - 1) * gap;
  const height = rows * cellHeight + (rows - 1) * gap;
  if (width > 8192 || height > 8192) throw new Error('The sprite sheet would be larger than 8192 pixels. Use smaller cells or fewer columns.');
  const cells = Array.from({ length: count }, (_, index) => ({
    x: (index % cols) * (cellWidth + gap),
    y: Math.floor(index / cols) * (cellHeight + gap),
    width: cellWidth,
    height: cellHeight,
  }));
  return { columns: cols, rows, width, height, cells };
}

export function parseResponsiveWidths(input: string): number[] {
  const values = input.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean);
  if (!values.length) throw new Error('Enter at least one width, such as 320, 640, 960.');
  const widths = new Set<number>();
  for (const value of values) {
    if (!/^\d+$/.test(value)) throw new Error(`"${value}" is not a whole number width.`);
    const width = Number(value);
    if (width < 16 || width > 4096) throw new Error(`Width ${width} is outside the 16–4096 pixel range.`);
    widths.add(width);
  }
  if (widths.size > 8) throw new Error('Use 8 widths or fewer to keep the batch small.');
  return [...widths].sort((a, b) => a - b);
}

/* ------------------------------ PDF helpers ------------------------------- */

export interface PdfPageSummary { width: number; height: number; rotation: number; }
export interface PdfSummary { pages: PdfPageSummary[]; metadata: Record<string, string>; }

export function comparePdfStructure(a: PdfSummary, b: PdfSummary): string {
  const lines: string[] = [];
  lines.push(`Page count: ${a.pages.length} vs ${b.pages.length} — ${a.pages.length === b.pages.length ? 'same' : 'different'}`);
  const max = Math.max(a.pages.length, b.pages.length);
  let pageDiffs = 0;
  for (let i = 0; i < max; i += 1) {
    const left = a.pages[i];
    const right = b.pages[i];
    if (!left || !right) {
      lines.push(`Page ${i + 1}: only in ${left ? 'first' : 'second'} PDF`);
      pageDiffs += 1;
      continue;
    }
    const diffs: string[] = [];
    if (Math.abs(left.width - right.width) > 0.5) diffs.push(`width ${left.width.toFixed(1)} vs ${right.width.toFixed(1)} pt`);
    if (Math.abs(left.height - right.height) > 0.5) diffs.push(`height ${left.height.toFixed(1)} vs ${right.height.toFixed(1)} pt`);
    if (left.rotation !== right.rotation) diffs.push(`rotation ${left.rotation}° vs ${right.rotation}°`);
    if (diffs.length) {
      lines.push(`Page ${i + 1}: ${diffs.join('; ')}`);
      pageDiffs += 1;
    }
  }
  if (!pageDiffs) lines.push('Page sizes and rotations match on every page.');
  const metadataKeys = [...new Set([...Object.keys(a.metadata), ...Object.keys(b.metadata)])].sort();
  const metadataDiffs = metadataKeys.filter((key) => (a.metadata[key] || '') !== (b.metadata[key] || ''));
  if (metadataDiffs.length) {
    lines.push('', 'Metadata differences:');
    for (const key of metadataDiffs) lines.push(`- ${key}: "${a.metadata[key] || ''}" vs "${b.metadata[key] || ''}"`);
  } else {
    lines.push('', 'Metadata fields match.');
  }
  lines.push('', 'This compares page structure and metadata only. It does not compare page text, images or rendered pixels.');
  return lines.join('\n');
}

export type PdfPageKind = 'text' | 'image-only' | 'likely-blank';

export function classifyPdfPage(textLength: number, imageCount: number): PdfPageKind {
  if (textLength > 0) return 'text';
  if (imageCount > 0) return 'image-only';
  return 'likely-blank';
}
