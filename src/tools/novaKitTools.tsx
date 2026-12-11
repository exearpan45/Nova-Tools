import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

/* --------------------------------- shared UI -------------------------------- */

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50';
const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200';

function downloadText(filename: string, text: string, type = 'text/plain;charset=utf-8') {
  if (!text) return;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------------------------- helpers --------------------------------- */

export type Values = Record<string, string>;
export interface KitResult { value: string; label?: string; error?: boolean }
type Compute = (values: Values) => string | KitResult;

export interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'number' | 'select' | 'color' | 'checkbox' | 'date' | 'datetime';
  value?: string;
  placeholder?: string;
  hint?: string;
  options?: { value: string; label: string }[];
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
}

export interface KitSpec { fields: FieldSpec[]; compute: Compute }

const round = (value: number, places = 6) => Math.round((value + Number.EPSILON) * 10 ** places) / 10 ** places;
const fmt = (value: number, places = 2) => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: places }) : '—';
const text = (values: Values, key: string): string => values[key] ?? '';
const required = (values: Values, key: string, label: string): string => {
  const value = (values[key] ?? '').trim();
  if (!value) throw new Error(`Enter ${label.toLowerCase()}.`);
  return value;
};
const numberValue = (values: Values, key: string, label: string, opts: { min?: number; max?: number } = {}): number => {
  const raw = (values[key] ?? '').replace(/,/g, '').trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) throw new Error(`${label} must be a number.`);
  if (opts.min !== undefined && value < opts.min) throw new Error(`${label} must be at least ${opts.min}.`);
  if (opts.max !== undefined && value > opts.max) throw new Error(`${label} must be at most ${opts.max}.`);
  return value;
};
const lines = (value: string) => value.replace(/\r\n?/g, '\n').split('\n');
const labelOf = (values: Values, key: string, fallback: string) => (values[key] ? fallback : fallback);

const identifierWords = (input: string): string[] =>
  input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const value = hex.trim().replace(/^#/, '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error('Enter a 3 or 6 digit HEX colour, such as #7657FF.');
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
};
const rgbToHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const rgbToHsl = (r: number, g: number, b: number) => {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
};
const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const contrastRatio = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const csvQuote = (cell: string) => (/[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);

const parseCsv = (source: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
};

const markdownCell = (value: unknown) => String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');

/* --------------------------------- encodings -------------------------------- */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32Encode = (input: string): string => {
  const bytes = new TextEncoder().encode(input);
  let bits = 0, buffer = 0, out = '';
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(buffer >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(buffer << (5 - bits)) & 31];
  while (out.length % 8 !== 0) out += '=';
  return out;
};
const base32Decode = (input: string): string => {
  const clean = input.replace(/\s/g, '').replace(/=+$/, '').toUpperCase();
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error('This is not valid Base32 text.');
  let bits = 0, buffer = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    buffer = (buffer << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
};

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58Encode = (input: string): string => {
  const bytes = [...new TextEncoder().encode(input)];
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let out = '';
  while (value > 0n) {
    out = B58[Number(value % 58n)] + out;
    value /= 58n;
  }
  return '1'.repeat(zeros) + out;
};
const base58Decode = (input: string): string => {
  const clean = input.trim();
  if (!clean || /[^1-9A-HJ-NP-Za-km-z]/.test(clean)) throw new Error('This is not valid Base58 text (Bitcoin alphabet).');
  let zeros = 0;
  while (zeros < clean.length && clean[zeros] === '1') zeros += 1;
  let value = 0n;
  for (const ch of clean) value = value * 58n + BigInt(B58.indexOf(ch));
  const bytes: number[] = [];
  while (value > 0n) {
    bytes.unshift(Number(value % 256n));
    value /= 256n;
  }
  return new TextDecoder().decode(new Uint8Array([...new Array(zeros).fill(0), ...bytes]));
};

/* ----------------------------------- cron ----------------------------------- */

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const parseCronField = (field: string, min: number, max: number, names?: string[]): Set<number> => {
  const result = new Set<number>();
  const lookup = (token: string): number => {
    if (names) {
      const index = names.indexOf(token.toUpperCase());
      if (index >= 0) return names === DAY_NAMES ? index : index + 1;
    }
    if (!/^\d+$/.test(token)) throw new Error(`Cron value "${token}" is not valid.`);
    const value = Number(token);
    if (value < min || value > max) throw new Error(`Cron value ${value} is outside ${min}-${max}.`);
    return value;
  };
  for (const part of field.split(',')) {
    if (!part) throw new Error('Cron fields cannot contain empty values.');
    const [rangePart, stepPart] = part.split('/');
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) throw new Error('Cron steps must be whole numbers of 1 or more.');
    let start = min, end = max;
    if (rangePart !== '*') {
      const [from, to] = rangePart.split('-');
      start = lookup(from);
      end = to === undefined ? (stepPart === undefined ? start : max) : lookup(to);
      if (end < start) throw new Error('Cron ranges must go from low to high.');
    }
    for (let value = start; value <= end; value += step) result.add(value);
  }
  return result;
};

const nextCronRuns = (expression: string, count = 5): Date[] => {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error('Use five cron fields: minute hour day-of-month month day-of-week.');
  const minutes = parseCronField(fields[0], 0, 59);
  const hours = parseCronField(fields[1], 0, 23);
  const daysOfMonth = parseCronField(fields[2], 1, 31);
  const months = parseCronField(fields[3], 1, 12, MONTH_NAMES);
  const rawDays = parseCronField(fields[4], 0, 7, DAY_NAMES);
  const daysOfWeek = new Set<number>();
  rawDays.forEach((day) => daysOfWeek.add(day === 7 ? 0 : day));
  const domRestricted = fields[2] !== '*';
  const dowRestricted = fields[4] !== '*';
  const cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  const found: Date[] = [];
  const limit = 366 * 24 * 60 * 2;
  for (let step = 0; step < limit && found.length < count; step += 1) {
    const dayMatches = domRestricted || dowRestricted
      ? (domRestricted && daysOfMonth.has(cursor.getDate())) || (dowRestricted && daysOfWeek.has(cursor.getDay()))
      : true;
    if (minutes.has(cursor.getMinutes()) && hours.has(cursor.getHours()) && months.has(cursor.getMonth() + 1) && dayMatches) {
      found.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return found;
};

/* ---------------------------------- time ------------------------------------ */

const parseDate = (input: string, label = 'date'): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) throw new Error(`Enter a valid ${label} (YYYY-MM-DD).`);
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) throw new Error(`Enter a valid ${label}.`);
  return date;
};
const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const isoWeek = (date: Date): { week: number; year: number } => {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return {
    week: Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7),
    year: target.getUTCFullYear(),
  };
};

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const TIME_ZONES = [
  'UTC', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Riyadh',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow', 'America/New_York', 'America/Chicago',
  'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Australia/Sydney', 'Pacific/Auckland',
];

const zoneParts = (date: Date, zone: string) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) if (part.type !== 'literal') parts[part.type] = part.value;
  return parts;
};
const zoneOffset = (date: Date, zone: string) => {
  const parts = zoneParts(date, zone);
  const asUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour) % 24, Number(parts.minute), Number(parts.second),
  );
  return asUtc - date.getTime();
};
const offsetLabel = (offsetMs: number) => {
  const sign = offsetMs < 0 ? '-' : '+';
  const total = Math.abs(Math.round(offsetMs / 60000));
  return `UTC${sign}${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/* ------------------------------- specifications ------------------------------ */

const PLACEHOLDER_TEXT = 'Paste or type your text here.';
const textField = (value = PLACEHOLDER_TEXT, rows = 6): FieldSpec => ({ key: 'text', label: 'Text', kind: 'textarea', value, rows });

export const KIT_SPECS: Record<string, KitSpec> = {
  /* --------------------------------- text --------------------------------- */
  'remove-line-breaks': {
    fields: [
      textField('First line\nSecond line\n\nThird line'),
      { key: 'separator', label: 'Join with', kind: 'select', value: ' ', options: [
        { value: ' ', label: 'Space' }, { value: '', label: 'Nothing' }, { value: ', ', label: 'Comma and space' },
      ] },
    ],
    compute: (v) => lines(text(v, 'text')).map((line) => line.trim()).filter(Boolean).join(text(v, 'separator')),
  },
  'reverse-lines': {
    fields: [textField('apple\nbanana\ncherry')],
    compute: (v) => lines(text(v, 'text')).reverse().join('\n'),
  },
  'sort-lines-by-length': {
    fields: [
      textField('ccc\nbb\na\ndd'),
      { key: 'direction', label: 'Order', kind: 'select', value: 'asc', options: [
        { value: 'asc', label: 'Shortest first' }, { value: 'desc', label: 'Longest first' },
      ] },
      { key: 'unique', label: 'Remove duplicate lines', kind: 'checkbox', value: 'false' },
    ],
    compute: (v) => {
      const list = lines(text(v, 'text')).filter((line) => line.length > 0);
      const seen = new Set<string>();
      const source = v.unique === 'true' ? list.filter((line) => (seen.has(line) ? false : (seen.add(line), true))) : list;
      const sorted = [...source].sort((a, b) => a.trim().length - b.trim().length);
      return (v.direction === 'desc' ? sorted.reverse() : sorted).join('\n');
    },
  },
  'extract-numbers': {
    fields: [
      textField('Invoice 42 paid 1,250.50 on 2026-01-05. Balance -300.'),
      { key: 'unique', label: 'Keep unique values only', kind: 'checkbox', value: 'false' },
      { key: 'separator', label: 'Separator', kind: 'select', value: '\n', options: [
        { value: '\n', label: 'New line' }, { value: ', ', label: 'Comma' }, { value: ' ', label: 'Space' },
      ] },
    ],
    compute: (v) => {
      const found = text(v, 'text').match(/\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) ?? [];
      const numbers = found.map((item) => Number(item.replace(/,/g, '')));
      const list = v.unique === 'true' ? numbers.filter((item, index) => numbers.indexOf(item) === index) : numbers;
      if (!list.length) throw new Error('No numbers were found in this text.');
      const sum = list.reduce((total, item) => total + item, 0);
      return `${list.map((item) => fmt(item, 6)).join(text(v, 'separator'))}\n\nCount: ${list.length}\nSum: ${fmt(sum, 6)}`;
    },
  },
  'extract-hashtags': {
    fields: [textField('Launch day #NOVA #tools #NOVA #free')],
    compute: (v) => {
      const tags = text(v, 'text').match(/#[\p{L}\p{N}_]+/gu) ?? [];
      const unique = Array.from(new Set(tags.map((tag) => tag.toLowerCase())));
      if (!unique.length) throw new Error('No hashtags were found.');
      return `${unique.join('\n')}\n\nUnique hashtags: ${unique.length}`;
    },
  },
  'duplicate-word-remover': {
    fields: [textField('This is is a test test of the the cleaner.')],
    compute: (v) => {
      const cleaned = text(v, 'text').replace(/\b([\p{L}\p{N}']+)(\s+\1\b)+/giu, '$1');
      const removed = (text(v, 'text').match(/\b([\p{L}\p{N}']+)(\s+\1\b)+/giu) ?? []).length;
      return `${cleaned}\n\nRemoved ${removed} repeated word${removed === 1 ? '' : 's'}.`;
    },
  },
  'vowel-consonant-counter': {
    fields: [textField('NOVA Tools makes text easy to inspect.')],
    compute: (v) => {
      const source = text(v, 'text');
      const vowels: Record<string, number> = { a: 0, e: 0, i: 0, o: 0, u: 0 };
      let consonant = 0, digit = 0, space = 0, other = 0;
      for (const ch of source.toLowerCase()) {
        if ('aeiou'.includes(ch)) vowels[ch] += 1;
        else if (/[a-z]/.test(ch)) consonant += 1;
        else if (/\d/.test(ch)) digit += 1;
        else if (/\s/.test(ch)) space += 1;
        else other += 1;
      }
      const totalVowels = Object.values(vowels).reduce((a, b) => a + b, 0);
      return [
        `Vowels: ${totalVowels}`, `Consonants: ${consonant}`, `Digits: ${digit}`,
        `Spaces: ${space}`, `Other characters: ${other}`, '',
        ...Object.entries(vowels).map(([letter, count]) => `${letter.toUpperCase()}: ${count}`),
      ].join('\n');
    },
  },
  'palindrome-checker': {
    fields: [textField('Never odd or even')],
    compute: (v) => {
      const source = text(v, 'text');
      const normalised = source.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (!normalised) throw new Error('Enter at least one letter or number.');
      const reversed = Array.from(normalised).reverse().join('');
      return [
        normalised === reversed ? 'Palindrome' : 'Not a palindrome',
        '', `Normalised: ${normalised}`, `Reversed: ${reversed}`, `Characters checked: ${normalised.length}`,
      ].join('\n');
    },
  },
  'leetspeak-converter': {
    fields: [
      textField('NOVA elite'),
      { key: 'direction', label: 'Direction', kind: 'select', value: 'to', options: [
        { value: 'to', label: 'Text to leetspeak' }, { value: 'from', label: 'Leetspeak to text' },
      ] },
      { key: 'strength', label: 'Strength', kind: 'select', value: 'basic', options: [
        { value: 'basic', label: 'Basic' }, { value: 'full', label: 'Full' },
      ] },
    ],
    compute: (v) => {
      const basic: Record<string, string> = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' };
      const full: Record<string, string> = { ...basic, b: '8', g: '6', l: '1', z: '2' };
      const map = v.strength === 'full' ? full : basic;
      const source = text(v, 'text');
      if (v.direction === 'to') {
        return Array.from(source).map((ch) => map[ch.toLowerCase()] ?? ch).join('');
      }
      const reverse: Record<string, string> = {};
      for (const [letter, symbol] of Object.entries(map)) if (!reverse[symbol]) reverse[symbol] = letter;
      return Array.from(source).map((ch) => reverse[ch] ?? ch).join('');
    },
  },
  'nato-alphabet-converter': {
    fields: [textField('NOVA 7')],
    compute: (v) => {
      const letters: Record<string, string> = {
        A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel',
        I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa',
        Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey',
        X: 'X-ray', Y: 'Yankee', Z: 'Zulu', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
        '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine', '0': 'Zero',
      };
      const words: string[] = [];
      for (const ch of text(v, 'text').toUpperCase()) {
        if (letters[ch]) words.push(letters[ch]);
        else if (!/\s/.test(ch)) words.push(ch);
      }
      if (!words.length) throw new Error('Enter a word or code to spell.');
      return words.join(' ');
    },
  },
  'tabs-to-spaces': {
    fields: [
      textField('if (ready) {\n\tstart();\n\tdone();\n}'),
      { key: 'width', label: 'Spaces per tab', kind: 'number', value: '4', min: 1, max: 8 },
    ],
    compute: (v) => text(v, 'text').replace(/\t/g, ' '.repeat(numberValue(v, 'width', 'Tab width', { min: 1, max: 8 }))),
  },
  'text-to-json-array': {
    fields: [textField('red\ngreen\nblue')],
    compute: (v) => {
      const items = lines(text(v, 'text')).filter((line) => line.trim() !== '').map((line) => line.trim());
      if (!items.length) throw new Error('Add at least one line.');
      return JSON.stringify(items, null, 2);
    },
  },
  'emoji-remover': {
    fields: [
      textField('Great work 🎉🚀 keep it up 👏'),
      { key: 'tidy', label: 'Tidy leftover spaces', kind: 'checkbox', value: 'true' },
    ],
    compute: (v) => {
      const emoji = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu;
      let cleaned = text(v, 'text').replace(emoji, '');
      if (v.tidy === 'true') cleaned = cleaned.replace(/[ \t]{2,}/g, ' ').replace(/ +$/gm, '');
      return cleaned;
    },
  },

  /* ------------------------------- developer ------------------------------- */
  'camel-case-converter': {
    fields: [{ key: 'text', label: 'Name or sentence', kind: 'text', value: 'user profile name' }],
    compute: (v) => {
      const words = identifierWords(required(v, 'text', 'a name'));
      return words.map((word, index) => index === 0 ? word : capitalise(word)).join('');
    },
  },
  'snake-case-converter': {
    fields: [{ key: 'text', label: 'Name or sentence', kind: 'text', value: 'User Profile Name' }],
    compute: (v) => identifierWords(required(v, 'text', 'a name')).join('_'),
  },
  'kebab-case-converter': {
    fields: [{ key: 'text', label: 'Name or sentence', kind: 'text', value: 'Main Card Title' }],
    compute: (v) => identifierWords(required(v, 'text', 'a name')).join('-'),
  },
  'pascal-case-converter': {
    fields: [{ key: 'text', label: 'Name or sentence', kind: 'text', value: 'user profile card' }],
    compute: (v) => identifierWords(required(v, 'text', 'a name')).map(capitalise).join(''),
  },
  'constant-case-converter': {
    fields: [{ key: 'text', label: 'Name or sentence', kind: 'text', value: 'api base url' }],
    compute: (v) => identifierWords(required(v, 'text', 'a name')).join('_').toUpperCase(),
  },
  'html-minifier': {
    fields: [{ key: 'text', label: 'HTML', kind: 'textarea', value: '<!-- note -->\n<div class="card">\n  <p>Hello</p>\n</div>', rows: 8 }],
    compute: (v) => {
      const source = text(v, 'text');
      const protectedBlocks = /(<pre[\s\S]*?<\/pre>|<textarea[\s\S]*?<\/textarea>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/gi;
      const minified = source.split(protectedBlocks).map((part, index) => index % 2 === 1 ? part : part
        .replace(/<!--[^[]*?-->/g, '')
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .trim()).join('');
      const saved = source.length - minified.length;
      return `${minified}\n\nSaved ${saved.toLocaleString()} characters (${source.length ? Math.round((saved / source.length) * 100) : 0}%).`;
    },
  },
  'xml-to-json': {
    fields: [{ key: 'text', label: 'XML', kind: 'textarea', value: '<user id="7"><name>NOVA</name><tag>tools</tag><tag>free</tag></user>', rows: 8 }],
    compute: (v) => {
      if (typeof DOMParser === 'undefined') return 'XML is parsed in the browser.';
      const source = required(v, 'text', 'XML');
      const doc = new DOMParser().parseFromString(source, 'application/xml');
      const failure = doc.querySelector('parsererror');
      if (failure) throw new Error('The XML parser reported an error. Check that all tags are closed.');
      const toValue = (element: Element): unknown => {
        const obj: Record<string, unknown> = {};
        for (const attr of Array.from(element.attributes)) obj[`@${attr.name}`] = attr.value;
        const children = Array.from(element.children);
        const ownText = Array.from(element.childNodes)
          .filter((node) => node.nodeType === 3).map((node) => node.textContent ?? '').join('').trim();
        if (!children.length) {
          if (!Object.keys(obj).length) return ownText;
          if (ownText) obj['#text'] = ownText;
          return obj;
        }
        for (const child of children) {
          const value = toValue(child);
          const key = child.tagName;
          if (!(key in obj)) obj[key] = value;
          else if (Array.isArray(obj[key])) (obj[key] as unknown[]).push(value);
          else obj[key] = [obj[key], value];
        }
        if (ownText) obj['#text'] = ownText;
        return obj;
      };
      return JSON.stringify({ [doc.documentElement.tagName]: toValue(doc.documentElement) }, null, 2);
    },
  },
  'json-to-xml': {
    fields: [{ key: 'text', label: 'JSON object', kind: 'textarea', value: '{\n  "name": "NOVA",\n  "tags": ["free", "fast"],\n  "meta": { "tools": 224 }\n}', rows: 8 }],
    compute: (v) => {
      let parsed: unknown;
      try { parsed = JSON.parse(required(v, 'text', 'JSON')); }
      catch { throw new Error('This is not valid JSON.'); }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Use a JSON object at the top level.');
      const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const tag = (key: string) => {
        const safe = key.replace(/[^A-Za-z0-9_.:-]/g, '_');
        return /^[A-Za-z_]/.test(safe) && safe ? safe : `_${safe || 'item'}`;
      };
      const build = (key: string, value: unknown, indent: string): string => {
        if (Array.isArray(value)) return value.map((item) => build(key, item, indent)).join('\n');
        if (value !== null && typeof value === 'object') {
          const record = value as Record<string, unknown>;
          const attrs = Object.keys(record).filter((k) => k.startsWith('@'))
            .map((k) => ` ${tag(k.slice(1))}="${escape(String(record[k]))}"`).join('');
          const children = Object.keys(record).filter((k) => !k.startsWith('@'));
          if (!children.length) return `${indent}<${tag(key)}${attrs} />`;
          return `${indent}<${tag(key)}${attrs}>\n${children.map((child) => build(child, record[child], indent + '  ')).join('\n')}\n${indent}</${tag(key)}>`;
        }
        return `${indent}<${tag(key)}>${escape(value === null ? '' : String(value))}</${tag(key)}>`;
      };
      return `<?xml version="1.0" encoding="UTF-8"?>\n${Object.entries(parsed as Record<string, unknown>).map(([key, value]) => build(key, value, '')).join('\n')}`;
    },
  },
  'json-escape-unescape': {
    fields: [
      { key: 'text', label: 'Input', kind: 'textarea', value: 'He said "hi"\nnext line', rows: 6 },
      { key: 'direction', label: 'Direction', kind: 'select', value: 'escape', options: [
        { value: 'escape', label: 'Escape for JSON' }, { value: 'unescape', label: 'Unescape JSON string' },
      ] },
    ],
    compute: (v) => {
      const source = text(v, 'text');
      if (v.direction === 'escape') return JSON.stringify(source);
      try {
        const parsed = source.trim().startsWith('"') ? JSON.parse(source) : JSON.parse(`"${source}"`);
        if (typeof parsed !== 'string') throw new Error('not a string');
        return parsed;
      } catch {
        throw new Error('This is not a valid escaped JSON string.');
      }
    },
  },
  'query-string-to-json': {
    fields: [{ key: 'text', label: 'Query string or URL', kind: 'textarea', value: '?page=2&tag=free&tag=new&q=nova%20tools', rows: 4 }],
    compute: (v) => {
      const raw = required(v, 'text', 'a query string');
      const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : raw;
      const params = new URLSearchParams(query);
      const result: Record<string, string | string[]> = {};
      for (const [key, value] of params.entries()) {
        if (key in result) {
          const current = result[key];
          result[key] = Array.isArray(current) ? [...current, value] : [current, value];
        } else result[key] = value;
      }
      if (!Object.keys(result).length) throw new Error('No parameters were found.');
      return JSON.stringify(result, null, 2);
    },
  },
  'json-to-query-string': {
    fields: [{ key: 'text', label: 'JSON object', kind: 'textarea', value: '{\n  "q": "nova tools",\n  "page": 2,\n  "tag": ["free", "new"]\n}', rows: 6 }],
    compute: (v) => {
      let parsed: unknown;
      try { parsed = JSON.parse(required(v, 'text', 'JSON')); }
      catch { throw new Error('This is not valid JSON.'); }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Use a JSON object at the top level.');
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (value === null) params.append(key, '');
        else if (Array.isArray(value)) value.forEach((item) => params.append(key, typeof item === 'object' ? JSON.stringify(item) : String(item)));
        else params.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
      }
      const query = params.toString();
      return `${query}\n\nFull URL: https://example.com/?${query}`;
    },
  },
  'cron-expression-helper': {
    fields: [{ key: 'text', label: 'Cron expression', kind: 'text', value: '*/15 9-17 * * 1-5' }],
    compute: (v) => {
      const expression = required(v, 'text', 'a cron expression');
      const fields = expression.trim().split(/\s+/);
      if (fields.length !== 5) throw new Error('Use five fields: minute hour day-of-month month day-of-week.');
      const runs = nextCronRuns(expression, 5);
      const weekday = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'short' });
      const stamp = (date: Date) => `${isoDate(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')} ${weekday(date)}`;
      return [
        `Minute: ${fields[0]}  Hour: ${fields[1]}  Day: ${fields[2]}  Month: ${fields[3]}  Weekday: ${fields[4]}`,
        '',
        runs.length ? 'Next runs in your local time zone:' : 'No run times were found in the next two years.',
        ...runs.map((run) => `• ${stamp(run)}`),
        '',
        'Supported syntax: *, lists, ranges, steps and JAN-DEC or SUN-SAT names.',
      ].join('\n');
    },
  },
  'css-specificity-calculator': {
    fields: [{ key: 'text', label: 'CSS selectors (one per line)', kind: 'textarea', value: '#app .card a:hover\n.card .title\nnav ul li > a', rows: 6 }],
    compute: (v) => {
      const score = (selector: string) => {
        const expanded = selector.replace(/:not\(([^)]*)\)/g, ' $1 ');
        const ids = (expanded.match(/#[\w-]+/g) ?? []).length;
        const classes = (expanded.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+(?:\([^)]*\))?/g) ?? []).length;
        const pseudo = (expanded.match(/::[\w-]+/g) ?? []).length;
        const stripped = expanded.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?/g, ' ');
        const elements = (stripped.match(/(^|[\s>+~])([a-zA-Z][\w-]*)/g) ?? []).length + pseudo;
        return { ids, classes, elements };
      };
      const selectors = lines(text(v, 'text')).map((line) => line.trim()).filter(Boolean);
      if (!selectors.length) throw new Error('Add at least one selector.');
      return selectors.map((selector) => {
        const { ids, classes, elements } = score(selector);
        return `${selector}\n  (${ids}, ${classes}, ${elements})\n  = ${ids * 100 + classes * 10 + elements}`;
      }).join('\n\n') + '\n\nScores use the (ids, classes, elements) model. Inline styles and !important are not included.';
    },
  },
  'mime-type-lookup': {
    fields: [{ key: 'text', label: 'Extension or MIME type', kind: 'text', value: 'webp' }],
    compute: (v) => {
      const table: [string, string][] = [
        ['html', 'text/html'], ['css', 'text/css'], ['js', 'text/javascript'], ['mjs', 'text/javascript'],
        ['json', 'application/json'], ['xml', 'application/xml'], ['txt', 'text/plain'], ['md', 'text/markdown'],
        ['csv', 'text/csv'], ['tsv', 'text/tab-separated-values'], ['pdf', 'application/pdf'],
        ['doc', 'application/msword'], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        ['xls', 'application/vnd.ms-excel'], ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        ['ppt', 'application/vnd.ms-powerpoint'], ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
        ['zip', 'application/zip'], ['gz', 'application/gzip'], ['tar', 'application/x-tar'], ['7z', 'application/x-7z-compressed'],
        ['rar', 'application/vnd.rar'], ['wasm', 'application/wasm'], ['rtf', 'application/rtf'],
        ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['gif', 'image/gif'],
        ['webp', 'image/webp'], ['avif', 'image/avif'], ['svg', 'image/svg+xml'], ['ico', 'image/x-icon'],
        ['bmp', 'image/bmp'], ['tif', 'image/tiff'], ['tiff', 'image/tiff'],
        ['mp3', 'audio/mpeg'], ['wav', 'audio/wav'], ['ogg', 'audio/ogg'], ['m4a', 'audio/mp4'], ['flac', 'audio/flac'],
        ['mp4', 'video/mp4'], ['webm', 'video/webm'], ['mov', 'video/quicktime'], ['avi', 'video/x-msvideo'], ['mkv', 'video/x-matroska'],
        ['woff', 'font/woff'], ['woff2', 'font/woff2'], ['ttf', 'font/ttf'], ['otf', 'font/otf'],
        ['eot', 'application/vnd.ms-fontobject'], ['ics', 'text/calendar'], ['vcf', 'text/vcard'],
        ['apk', 'application/vnd.android.package-archive'], ['epub', 'application/epub+zip'],
      ];
      const query = required(v, 'text', 'an extension or MIME type').toLowerCase().replace(/^\./, '');
      const matches = table.filter(([ext, mime]) => ext === query || mime === query
        || ext.startsWith(query) || mime.includes(query));
      if (!matches.length) throw new Error('No match in the reference table. Common formats only.');
      return matches.map(([ext, mime]) => `.${ext} → ${mime}`).join('\n') + '\n\nReference only. Servers may use a different type.';
    },
  },
  'regex-escape': {
    fields: [{ key: 'text', label: 'Literal text', kind: 'textarea', value: 'price is $5.00? (tax)', rows: 4 }],
    compute: (v) => text(v, 'text').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  },
  'json-to-markdown-table': {
    fields: [{ key: 'text', label: 'JSON array', kind: 'textarea', value: '[\n  { "name": "NOVA", "tools": 224 },\n  { "name": "Flow", "tools": 0 }\n]', rows: 8 }],
    compute: (v) => {
      let parsed: unknown;
      try { parsed = JSON.parse(required(v, 'text', 'JSON')); }
      catch { throw new Error('This is not valid JSON.'); }
      const rows = (Array.isArray(parsed) ? parsed : [parsed]).filter((row): row is Record<string, unknown> => row !== null && typeof row === 'object' && !Array.isArray(row));
      if (!rows.length) throw new Error('Use an array of JSON objects.');
      const keys: string[] = [];
      for (const row of rows) for (const key of Object.keys(row)) if (!keys.includes(key)) keys.push(key);
      const header = `| ${keys.map(markdownCell).join(' | ')} |`;
      const divider = `| ${keys.map(() => '---').join(' | ')} |`;
      const body = rows.map((row) => `| ${keys.map((key) => markdownCell(row[key])).join(' | ')} |`);
      return [header, divider, ...body].join('\n');
    },
  },
  'wcag-contrast-checker': {
    fields: [
      { key: 'foreground', label: 'Text colour', kind: 'color', value: '#111827' },
      { key: 'background', label: 'Background colour', kind: 'color', value: '#FFFFFF' },
    ],
    compute: (v) => {
      const fg = hexToRgb(required(v, 'foreground', 'a text colour'));
      const bg = hexToRgb(required(v, 'background', 'a background colour'));
      const ratio = contrastRatio(fg, bg);
      const pass = (threshold: number) => ratio >= threshold ? 'Pass' : 'Fail';
      return [
        `Contrast ratio: ${ratio.toFixed(2)}:1`,
        '',
        `AA normal text (4.5:1): ${pass(4.5)}`,
        `AA large text (3:1): ${pass(3)}`,
        `AAA normal text (7:1): ${pass(7)}`,
        `AAA large text (4.5:1): ${pass(4.5)}`,
        '',
        `Text: ${rgbToHex(fg.r, fg.g, fg.b)}  Background: ${rgbToHex(bg.r, bg.g, bg.b)}`,
      ].join('\n');
    },
  },
  'seo-meta-length-checker': {
    fields: [
      { key: 'title', label: 'SEO title', kind: 'text', value: 'NOVA Tools — Free Browser Utilities' },
      { key: 'description', label: 'Meta description', kind: 'textarea', value: 'Use free browser-based tools for text, PDFs, images, developers and everyday calculations. No sign-up needed.', rows: 3 },
    ],
    compute: (v) => {
      const title = text(v, 'title').trim();
      const description = text(v, 'description').trim();
      const status = (length: number, max: number) => length === 0 ? 'Empty' : length > max ? 'Too long' : length > max * 0.9 ? 'Near limit' : 'Good';
      return [
        `Title: ${title.length} / 60 characters — ${status(title.length, 60)}`,
        `Description: ${description.length} / 160 characters — ${status(description.length, 160)}`,
        '',
        'Search engines may rewrite titles and descriptions. These are practical limits, not fixed rules.',
        'Lengths are counted in characters, not pixels. Wide characters can still be cut off.',
      ].join('\n');
    },
  },
  'heading-structure-checker': {
    fields: [{ key: 'text', label: 'HTML', kind: 'textarea', value: '<h1>NOVA Tools</h1>\n<h2>Features</h2>\n<h3>Search</h3>\n<h2>FAQ</h2>', rows: 8 }],
    compute: (v) => {
      if (typeof DOMParser === 'undefined') return 'Headings are parsed in the browser.';
      const source = required(v, 'text', 'HTML');
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const headings = Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6'));
      if (!headings.length) throw new Error('No headings were found in this HTML.');
      const counts: Record<string, number> = {};
      const warnings: string[] = [];
      let previous = 0;
      const outline = headings.map((heading) => {
        const level = Number(heading.tagName[1]);
        counts[`H${level}`] = (counts[`H${level}`] ?? 0) + 1;
        if (previous && level > previous + 1) warnings.push(`H${previous} is followed by H${level}: "\${heading.textContent?.trim() ?? ''}".`);
        previous = level;
        return `${'  '.repeat(level - 1)}H${level}: ${heading.textContent?.trim() ?? '(empty)'}`;
      });
      const h1Count = counts.H1 ?? 0;
      if (h1Count === 0) warnings.push('There is no H1 heading.');
      if (h1Count > 1) warnings.push(`There are ${h1Count} H1 headings. Use one main heading per page.`);
      return [
        ...outline, '',
        `Counts: ${Object.entries(counts).map(([level, count]) => `${level} ${count}`).join(', ')}`,
        '',
        warnings.length ? `Warnings:\n${warnings.map((item) => `• ${item}`).join('\n')}` : 'No structural problems were found.',
      ].join('\n');
    },
  },
  'hreflang-generator': {
    fields: [
      { key: 'base', label: 'Page URL', kind: 'text', value: 'https://example.com/page' },
      { key: 'languages', label: 'Language codes', kind: 'text', value: 'en, hi, fr' },
      { key: 'append', label: 'Add /{language} to each URL', kind: 'checkbox', value: 'true' },
      { key: 'xdefault', label: 'Add x-default tag', kind: 'checkbox', value: 'true' },
    ],
    compute: (v) => {
      const base = required(v, 'base', 'a page URL');
      let url: URL;
      try { url = new URL(base); } catch { throw new Error('Enter a complete URL that starts with https://.'); }
      if (!/^https?:$/.test(url.protocol)) throw new Error('Use an http or https URL.');
      const codes = text(v, 'languages').split(',').map((code) => code.trim()).filter(Boolean);
      if (!codes.length) throw new Error('Add at least one language code.');
      for (const code of codes) if (!/^[a-z]{2,3}(-[A-Za-z]{2})?$/.test(code)) throw new Error(`"${code}" is not a language code such as en or en-GB.`);
      const tags = codes.map((code) => {
        const target = new URL(url.toString());
        if (v.append === 'true') target.pathname = `${target.pathname.replace(/\/$/, '')}/${code}`;
        return `<link rel="alternate" hreflang="${code}" href="${target.toString()}" />`;
      });
      if (v.xdefault === 'true') tags.push(`<link rel="alternate" hreflang="x-default" href="${url.toString()}" />`);
      return tags.join('\n');
    },
  },
  'svg-to-data-uri': {
    fields: [{ key: 'text', label: 'SVG markup', kind: 'textarea', value: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#7657FF"/></svg>', rows: 6 }],
    compute: (v) => {
      const source = required(v, 'text', 'SVG markup').trim();
      if (!/^<svg[\s>]/i.test(source)) throw new Error('Paste markup that starts with <svg.');
      const compact = source.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
      const encoded = `data:image/svg+xml,${encodeURIComponent(compact)}`;
      return `${encoded}\n\nCharacters: ${encoded.length}`;
    },
  },

  /* -------------------------------- converters ----------------------------- */
  'base32-encoder': {
    fields: [{ key: 'text', label: 'Text', kind: 'textarea', value: 'NOVA', rows: 4 }],
    compute: (v) => base32Encode(required(v, 'text', 'text')),
  },
  'base32-decoder': {
    fields: [{ key: 'text', label: 'Base32 value', kind: 'textarea', value: 'JZHVMQI=', rows: 4 }],
    compute: (v) => base32Decode(required(v, 'text', 'a Base32 value')),
  },
  'base58-encoder': {
    fields: [{ key: 'text', label: 'Text', kind: 'textarea', value: 'NOVA', rows: 4 }],
    compute: (v) => base58Encode(required(v, 'text', 'text')),
  },
  'base58-decoder': {
    fields: [{ key: 'text', label: 'Base58 value', kind: 'textarea', value: '2WmZY', rows: 4 }],
    compute: (v) => base58Decode(required(v, 'text', 'a Base58 value')),
  },
  'unicode-escape-converter': {
    fields: [
      { key: 'text', label: 'Input', kind: 'textarea', value: 'café 😀', rows: 4 },
      { key: 'direction', label: 'Direction', kind: 'select', value: 'encode', options: [
        { value: 'encode', label: 'Text to \\u escapes' }, { value: 'decode', label: 'Escapes to text' },
      ] },
    ],
    compute: (v) => {
      const source = text(v, 'text');
      if (v.direction === 'encode') {
        return Array.from(source).map((ch) => {
          const code = ch.codePointAt(0) ?? 0;
          if (code < 128) return ch;
          return code > 0xFFFF ? `\\u{${code.toString(16)}}` : `\\u${code.toString(16).padStart(4, '0')}`;
        }).join('');
      }
      return source
        .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)));
    },
  },
  'tsv-to-csv': {
    fields: [{ key: 'text', label: 'TSV data', kind: 'textarea', value: 'name\tquantity\tprice\nPen\t2\t10\n"Note, red"\t1\t25', rows: 8 }],
    compute: (v) => lines(text(v, 'text')).filter((line) => line.trim() !== '').map((line) => line.split('\t').map((cell) => csvQuote(cell.replace(/^"|"$/g, ''))).join(',')).join('\n'),
  },
  'csv-to-markdown-table': {
    fields: [{ key: 'text', label: 'CSV data', kind: 'textarea', value: 'name,quantity\nPen,2\n"Notebook, red",1', rows: 8 }],
    compute: (v) => {
      const rows = parseCsv(required(v, 'text', 'CSV data'));
      if (!rows.length) throw new Error('No CSV rows were found.');
      const width = Math.max(...rows.map((row) => row.length));
      const padded = rows.map((row) => [...row, ...new Array(width - row.length).fill('')]);
      const [header, ...body] = padded;
      return [
        `| ${header.map(markdownCell).join(' | ')} |`,
        `| ${header.map(() => '---').join(' | ')} |`,
        ...body.map((row) => `| ${row.map(markdownCell).join(' | ')} |`),
      ].join('\n');
    },
  },
  'rgb-to-hex': {
    fields: [
      { key: 'r', label: 'Red (0-255)', kind: 'number', value: '118', min: 0, max: 255 },
      { key: 'g', label: 'Green (0-255)', kind: 'number', value: '87', min: 0, max: 255 },
      { key: 'b', label: 'Blue (0-255)', kind: 'number', value: '255', min: 0, max: 255 },
    ],
    compute: (v) => {
      const r = numberValue(v, 'r', 'Red', { min: 0, max: 255 });
      const g = numberValue(v, 'g', 'Green', { min: 0, max: 255 });
      const b = numberValue(v, 'b', 'Blue', { min: 0, max: 255 });
      const hex = rgbToHex(r, g, b);
      return `${hex}\n\nrgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    },
  },
  'hex-to-hsl': {
    fields: [{ key: 'text', label: 'HEX colour', kind: 'color', value: '#7657FF' }],
    compute: (v) => {
      const { r, g, b } = hexToRgb(required(v, 'text', 'a HEX colour'));
      const { h, s, l } = rgbToHsl(r, g, b);
      return `hex: ${rgbToHex(r, g, b)}\nrgb: rgb(${r}, ${g}, ${b})\nhsl: hsl(${h}, ${s}%, ${l}%)`;
    },
  },
  'color-shades-generator': {
    fields: [{ key: 'text', label: 'Base colour', kind: 'color', value: '#7657FF' }],
    compute: (v) => {
      const base = hexToRgb(required(v, 'text', 'a colour'));
      const mix = (target: number, amount: number) => Math.round(target + (amount - target) * 0.5);
      const steps: { name: string; rgb: { r: number; g: number; b: number } }[] = [];
      for (const amount of [0.9, 0.75, 0.6, 0.45, 0.3, 0.15]) {
        steps.push({ name: `Tint ${Math.round(amount * 100)}%`, rgb: { r: mix(base.r, 255), g: mix(base.g, 255), b: mix(base.b, 255) } });
      }
      steps.push({ name: 'Base', rgb: base });
      for (const amount of [0.15, 0.3, 0.45, 0.6]) {
        steps.push({ name: `Shade ${Math.round(amount * 100)}%`, rgb: { r: Math.round(base.r * (1 - amount)), g: Math.round(base.g * (1 - amount)), b: Math.round(base.b * (1 - amount)) } });
      }
      return steps.map((step) => `${step.name.padEnd(12)} ${rgbToHex(step.rgb.r, step.rgb.g, step.rgb.b)}  rgb(${step.rgb.r}, ${step.rgb.g}, ${step.rgb.b})`).join('\n');
    },
  },
  'px-to-rem-converter': {
    fields: [
      { key: 'value', label: 'Value', kind: 'number', value: '24', min: 0 },
      { key: 'root', label: 'Root font size (px)', kind: 'number', value: '16', min: 1, max: 64 },
      { key: 'direction', label: 'Direction', kind: 'select', value: 'px-to-rem', options: [
        { value: 'px-to-rem', label: 'PX to REM' }, { value: 'rem-to-px', label: 'REM to PX' },
      ] },
    ],
    compute: (v) => {
      const value = numberValue(v, 'value', 'Value', { min: 0 });
      const root = numberValue(v, 'root', 'Root font size', { min: 1, max: 64 });
      return v.direction === 'px-to-rem' ? `${round(value / root, 4)}rem` : `${round(value * root, 4)}px`;
    },
  },
  'aspect-ratio-calculator': {
    fields: [
      { key: 'width', label: 'Width', kind: 'number', value: '1920', min: 1 },
      { key: 'height', label: 'Height', kind: 'number', value: '1080', min: 1 },
    ],
    compute: (v) => {
      let a = Math.round(numberValue(v, 'width', 'Width', { min: 1 }));
      let b = Math.round(numberValue(v, 'height', 'Height', { min: 1 }));
      const gcd = (x: number, y: number): number => y === 0 ? x : gcd(y, x % y);
      const divisor = gcd(a, b) || 1;
      a /= divisor; b /= divisor;
      return `Ratio: ${a}:${b}\nDecimal: ${round(a / b, 4)}\nCSS: aspect-ratio: ${a} / ${b};`;
    },
  },

  /* ---------------------------------- time --------------------------------- */
  'date-add-days': {
    fields: [
      { key: 'date', label: 'Start date', kind: 'date', value: '2026-01-01' },
      { key: 'days', label: 'Days to add (use a minus to subtract)', kind: 'number', value: '30', min: -36500, max: 36500 },
    ],
    compute: (v) => {
      const start = parseDate(required(v, 'date', 'a start date'));
      const days = Math.trunc(numberValue(v, 'days', 'Days', { min: -36500, max: 36500 }));
      const result = new Date(start);
      result.setDate(result.getDate() + days);
      const weekday = result.toLocaleDateString(undefined, { weekday: 'long' });
      return `Result: ${isoDate(result)} (${weekday})\nStart: ${isoDate(start)}\nDays added: ${days}\nWeeks: ${round(days / 7, 2)}`;
    },
  },
  'week-number-calculator': {
    fields: [{ key: 'date', label: 'Date', kind: 'date', value: '2026-01-01' }],
    compute: (v) => {
      const date = parseDate(required(v, 'date', 'a date'));
      const { week, year } = isoWeek(date);
      const monday = new Date(date);
      const day = monday.getDay() || 7;
      monday.setDate(monday.getDate() - (day - 1));
      return `ISO week: ${week}\nWeek year: ${year}\nWeek starts: ${isoDate(monday)} (Monday)\nWeekday: ${date.toLocaleDateString(undefined, { weekday: 'long' })}`;
    },
  },
  'leap-year-checker': {
    fields: [{ key: 'year', label: 'Year', kind: 'number', value: '2026', min: 1, max: 9999 }],
    compute: (v) => {
      const year = Math.trunc(numberValue(v, 'year', 'Year', { min: 1, max: 9999 }));
      const leap = isLeapYear(year);
      const next: number[] = [];
      let cursor = year + 1;
      while (next.length < 5) { if (isLeapYear(cursor)) next.push(cursor); cursor += 1; }
      return `${year} is ${leap ? 'a leap year' : 'not a leap year'}.\nDays in February: ${leap ? 29 : 28}\nDays in the year: ${leap ? 366 : 365}\n\nNext leap years: ${next.join(', ')}`;
    },
  },
  'day-of-week-finder': {
    fields: [{ key: 'date', label: 'Date', kind: 'date', value: '2026-12-25' }],
    compute: (v) => {
      const date = parseDate(required(v, 'date', 'a date'));
      const start = new Date(date.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000) + 1;
      const total = isLeapYear(date.getFullYear()) ? 366 : 365;
      return `Weekday: ${date.toLocaleDateString(undefined, { weekday: 'long' })}\nDate: ${isoDate(date)}\nDay of year: ${dayOfYear} of ${total}\nDays left in year: ${total - dayOfYear}\nISO week: ${isoWeek(date).week}`;
    },
  },
  'timezone-converter': {
    fields: [
      { key: 'when', label: 'Local date and time', kind: 'datetime', value: '2026-01-15T10:00' },
      { key: 'from', label: 'From zone', kind: 'select', value: 'Asia/Kolkata', options: TIME_ZONES.map((zone) => ({ value: zone, label: zone })) },
      { key: 'to', label: 'To zone', kind: 'select', value: 'Europe/London', options: TIME_ZONES.map((zone) => ({ value: zone, label: zone })) },
    ],
    compute: (v) => {
      const wall = required(v, 'when', 'a date and time');
      const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(wall);
      if (!match) throw new Error('Enter a date and time.');
      const from = required(v, 'from', 'a source zone');
      const to = required(v, 'to', 'a target zone');
      const wallAsUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
      let instant = new Date(wallAsUtc);
      for (let attempt = 0; attempt < 3; attempt += 1) instant = new Date(wallAsUtc - zoneOffset(instant, from));
      const check = zoneParts(instant, from);
      const wallCheck = `${check.year}-${check.month}-${check.day}T${String(Number(check.hour) % 24).padStart(2, '0')}:${check.minute}`;
      if (wallCheck !== wall.slice(0, 16)) throw new Error('That local time does not exist in the source zone (daylight-saving gap).');
      const shown = new Intl.DateTimeFormat(undefined, {
        timeZone: to, dateStyle: 'full', timeStyle: 'short',
      }).format(instant);
      const sourceOffset = zoneOffset(instant, from);
      const targetOffset = zoneOffset(instant, to);
      const difference = round((targetOffset - sourceOffset) / 3600000, 2);
      return [
        `Converted: ${shown}`,
        '',
        `Source: ${wall.replace('T', ' ')} (${from}, ${offsetLabel(sourceOffset)})`,
        `Target: ${to} (${offsetLabel(targetOffset)})`,
        `Difference: ${difference > 0 ? '+' : ''}${difference} hours`,
        `UTC: ${instant.toISOString().slice(0, 16).replace('T', ' ')}`,
      ].join('\n');
    },
  },

  /* ------------------------------- calculators ----------------------------- */
  'tip-calculator': {
    fields: [
      { key: 'bill', label: 'Bill amount', kind: 'number', value: '2000', min: 0 },
      { key: 'tip', label: 'Tip (%)', kind: 'number', value: '10', min: 0, max: 100 },
      { key: 'people', label: 'People', kind: 'number', value: '4', min: 1, max: 100 },
    ],
    compute: (v) => {
      const bill = numberValue(v, 'bill', 'Bill', { min: 0 });
      const tip = numberValue(v, 'tip', 'Tip', { min: 0, max: 100 });
      const people = Math.round(numberValue(v, 'people', 'People', { min: 1, max: 100 }));
      const tipAmount = bill * tip / 100;
      const total = bill + tipAmount;
      return [
        `Tip: ${fmt(tipAmount)}`, `Total: ${fmt(total)}`, `Each person: ${fmt(total / people)}`,
        `Tip per person: ${fmt(tipAmount / people)}`,
      ].join('\n');
    },
  },
  'cagr-calculator': {
    fields: [
      { key: 'start', label: 'Start value', kind: 'number', value: '100', min: 0 },
      { key: 'end', label: 'End value', kind: 'number', value: '200', min: 0 },
      { key: 'years', label: 'Years', kind: 'number', value: '10', min: 0.01 },
    ],
    compute: (v) => {
      const start = numberValue(v, 'start', 'Start value', { min: 0.0001 });
      const end = numberValue(v, 'end', 'End value', { min: 0 });
      const years = numberValue(v, 'years', 'Years', { min: 0.01 });
      const cagr = (end / start) ** (1 / years) - 1;
      return `CAGR: ${round(cagr * 100, 3)}%\nTotal growth: ${round((end / start - 1) * 100, 2)}%\nFinal value: ${fmt(end)}`;
    },
  },
  'roi-calculator': {
    fields: [
      { key: 'cost', label: 'Amount invested', kind: 'number', value: '10000', min: 0 },
      { key: 'value', label: 'Value returned', kind: 'number', value: '12500', min: 0 },
    ],
    compute: (v) => {
      const cost = numberValue(v, 'cost', 'Amount invested', { min: 0 });
      const value = numberValue(v, 'value', 'Value returned', { min: 0 });
      if (cost === 0) throw new Error('Amount invested must be more than zero.');
      const profit = value - cost;
      return `ROI: ${round((profit / cost) * 100, 2)}%\nProfit: ${fmt(profit)}\nMultiple: ${round(value / cost, 3)}x`;
    },
  },
  'break-even-calculator': {
    fields: [
      { key: 'fixed', label: 'Fixed costs', kind: 'number', value: '50000', min: 0 },
      { key: 'price', label: 'Price per unit', kind: 'number', value: '500', min: 0 },
      { key: 'variable', label: 'Variable cost per unit', kind: 'number', value: '300', min: 0 },
    ],
    compute: (v) => {
      const fixed = numberValue(v, 'fixed', 'Fixed costs', { min: 0 });
      const price = numberValue(v, 'price', 'Price per unit', { min: 0 });
      const variable = numberValue(v, 'variable', 'Variable cost', { min: 0 });
      const margin = price - variable;
      if (margin <= 0) throw new Error('Price must be higher than the variable cost.');
      const units = fixed / margin;
      return [
        `Break-even units: ${Math.ceil(units)}`,
        `Break-even revenue: ${fmt(Math.ceil(units) * price)}`,
        `Contribution margin: ${fmt(margin)} per unit (${round((margin / price) * 100, 2)}%)`,
      ].join('\n');
    },
  },
  'inflation-calculator': {
    fields: [
      { key: 'amount', label: 'Amount today', kind: 'number', value: '100', min: 0 },
      { key: 'rate', label: 'Average inflation (%)', kind: 'number', value: '6', min: 0, max: 100 },
      { key: 'years', label: 'Years', kind: 'number', value: '10', min: 0, max: 100 },
    ],
    compute: (v) => {
      const amount = numberValue(v, 'amount', 'Amount', { min: 0 });
      const rate = numberValue(v, 'rate', 'Inflation rate', { min: 0, max: 100 }) / 100;
      const years = numberValue(v, 'years', 'Years', { min: 0, max: 100 });
      const factor = (1 + rate) ** years;
      return [
        `Future cost of the same goods: ${fmt(amount * factor)}`,
        `Real value of ${fmt(amount)} after ${years} years: ${fmt(amount / factor)}`,
        `Price change: ${round((factor - 1) * 100, 2)}%`,
        '',
        'This uses one fixed average rate. Real inflation changes every year.',
      ].join('\n');
    },
  },
  'overtime-pay-calculator': {
    fields: [
      { key: 'rate', label: 'Hourly rate', kind: 'number', value: '200', min: 0 },
      { key: 'regular', label: 'Regular hours', kind: 'number', value: '40', min: 0, max: 744 },
      { key: 'overtime', label: 'Overtime hours', kind: 'number', value: '5', min: 0, max: 744 },
      { key: 'multiplier', label: 'Overtime multiplier', kind: 'number', value: '1.5', min: 1, max: 5, step: 0.1 },
    ],
    compute: (v) => {
      const rate = numberValue(v, 'rate', 'Hourly rate', { min: 0 });
      const regular = numberValue(v, 'regular', 'Regular hours', { min: 0 });
      const overtime = numberValue(v, 'overtime', 'Overtime hours', { min: 0 });
      const multiplier = numberValue(v, 'multiplier', 'Multiplier', { min: 1, max: 5 });
      const base = rate * regular;
      const extra = rate * overtime * multiplier;
      return [
        `Regular pay: ${fmt(base)}`, `Overtime pay: ${fmt(extra)}`, `Total pay: ${fmt(base + extra)}`,
        `Total hours: ${fmt(regular + overtime, 2)}`,
      ].join('\n');
    },
  },
  'salary-to-hourly-calculator': {
    fields: [
      { key: 'salary', label: 'Annual salary', kind: 'number', value: '1200000', min: 0 },
      { key: 'hours', label: 'Hours per week', kind: 'number', value: '40', min: 0.5, max: 168 },
      { key: 'weeks', label: 'Paid weeks per year', kind: 'number', value: '52', min: 1, max: 52 },
    ],
    compute: (v) => {
      const salary = numberValue(v, 'salary', 'Annual salary', { min: 0 });
      const hours = numberValue(v, 'hours', 'Hours per week', { min: 0.5, max: 168 });
      const weeks = numberValue(v, 'weeks', 'Paid weeks', { min: 1, max: 52 });
      const hourly = salary / (hours * weeks);
      return [
        `Hourly: ${fmt(hourly)}`, `Weekly: ${fmt(hourly * hours)}`, `Monthly: ${fmt(salary / 12)}`,
        `Working hours per year: ${fmt(hours * weeks, 1)}`,
      ].join('\n');
    },
  },
  'savings-goal-calculator': {
    fields: [
      { key: 'goal', label: 'Goal amount', kind: 'number', value: '100000', min: 1 },
      { key: 'current', label: 'Current savings', kind: 'number', value: '20000', min: 0 },
      { key: 'monthly', label: 'Monthly deposit', kind: 'number', value: '5000', min: 0 },
      { key: 'rate', label: 'Annual return (%)', kind: 'number', value: '0', min: 0, max: 50 },
    ],
    compute: (v) => {
      const goal = numberValue(v, 'goal', 'Goal', { min: 1 });
      const current = numberValue(v, 'current', 'Current savings', { min: 0 });
      const monthly = numberValue(v, 'monthly', 'Monthly deposit', { min: 0 });
      const rate = numberValue(v, 'rate', 'Annual return', { min: 0, max: 50 }) / 100 / 12;
      if (current >= goal) return `Goal already reached. You have ${fmt(current)} of ${fmt(goal)}.`;
      if (monthly <= 0 && rate <= 0) throw new Error('Add a monthly deposit or a return rate.');
      let balance = current;
      let months = 0;
      while (balance < goal && months < 1200) {
        balance = balance * (1 + rate) + monthly;
        months += 1;
      }
      if (months >= 1200) throw new Error('The goal is not reached within 100 years at this rate.');
      const date = new Date();
      date.setMonth(date.getMonth() + months);
      return [
        `Time needed: ${months} months (${Math.floor(months / 12)} years ${months % 12} months)`,
        `Target date: ${date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`,
        `Projected balance: ${fmt(balance)}`,
        `Your deposits: ${fmt(monthly * months)}`,
      ].join('\n');
    },
  },
  'standard-deviation-calculator': {
    fields: [
      textField('2, 4, 4, 4, 5, 5, 7, 9'),
      { key: 'type', label: 'Data type', kind: 'select', value: 'population', options: [
        { value: 'population', label: 'Population (divide by n)' }, { value: 'sample', label: 'Sample (divide by n-1)' },
      ] },
    ],
    compute: (v) => {
      const numbers = (text(v, 'text').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      if (numbers.length < 2) throw new Error('Enter at least two numbers.');
      const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
      const squared = numbers.reduce((total, value) => total + (value - mean) ** 2, 0);
      const divisor = v.type === 'sample' ? numbers.length - 1 : numbers.length;
      const variance = squared / divisor;
      return [
        `Count: ${numbers.length}`, `Mean: ${fmt(mean, 6)}`, `Variance: ${fmt(variance, 6)}`,
        `Standard deviation: ${fmt(Math.sqrt(variance), 6)}`,
        `Range: ${fmt(Math.max(...numbers) - Math.min(...numbers), 6)}`,
        '', `Mode: ${v.type === 'sample' ? 'Sample' : 'Population'} formula used.`,
      ].join('\n');
    },
  },
  'pace-calculator': {
    fields: [
      { key: 'distance', label: 'Distance (km)', kind: 'number', value: '5', min: 0.001, step: 0.1 },
      { key: 'hours', label: 'Hours', kind: 'number', value: '0', min: 0, max: 99 },
      { key: 'minutes', label: 'Minutes', kind: 'number', value: '25', min: 0, max: 59 },
      { key: 'seconds', label: 'Seconds', kind: 'number', value: '0', min: 0, max: 59 },
    ],
    compute: (v) => {
      const distance = numberValue(v, 'distance', 'Distance', { min: 0.001 });
      const total = numberValue(v, 'hours', 'Hours', { min: 0 }) * 3600
        + numberValue(v, 'minutes', 'Minutes', { min: 0 }) * 60
        + numberValue(v, 'seconds', 'Seconds', { min: 0 });
      if (total <= 0) throw new Error('Enter a finish time.');
      const pace = total / distance;
      const minutes = Math.floor(pace / 60);
      const seconds = Math.round(pace % 60);
      return [
        `Pace: ${minutes}:${String(seconds).padStart(2, '0')} per km`,
        `Speed: ${round(distance / (total / 3600), 2)} km/h`,
        `Finish time: ${Math.floor(total / 3600)}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(Math.round(total % 60)).padStart(2, '0')}`,
      ].join('\n');
    },
  },
  'electricity-cost-calculator': {
    fields: [
      { key: 'watts', label: 'Power (watts)', kind: 'number', value: '1500', min: 1 },
      { key: 'hours', label: 'Hours per day', kind: 'number', value: '2', min: 0, max: 24 },
      { key: 'days', label: 'Days', kind: 'number', value: '30', min: 1, max: 366 },
      { key: 'rate', label: 'Cost per kWh', kind: 'number', value: '8', min: 0 },
    ],
    compute: (v) => {
      const watts = numberValue(v, 'watts', 'Power', { min: 1 });
      const hours = numberValue(v, 'hours', 'Hours per day', { min: 0, max: 24 });
      const days = numberValue(v, 'days', 'Days', { min: 1, max: 366 });
      const rate = numberValue(v, 'rate', 'Cost per kWh', { min: 0 });
      const kwh = watts * hours * days / 1000;
      return [
        `Energy used: ${round(kwh, 3)} kWh`,
        `Estimated cost: ${fmt(kwh * rate)}`,
        `Cost per day: ${fmt(watts * hours / 1000 * rate)}`,
        `Cost per year: ${fmt(watts * hours * 365 / 1000 * rate)}`,
      ].join('\n');
    },
  },

  /* --------------------------------- security ------------------------------ */
  'passphrase-generator': {
    fields: [
      { key: 'words', label: 'Words', kind: 'number', value: '5', min: 3, max: 10 },
      { key: 'separator', label: 'Separator', kind: 'select', value: '-', options: [
        { value: '-', label: 'Dash' }, { value: '.', label: 'Dot' }, { value: '_', label: 'Underscore' }, { value: ' ', label: 'Space' },
      ] },
      { key: 'digits', label: 'Add a two-digit number', kind: 'checkbox', value: 'true' },
    ],
    compute: (v) => {
      const words = ['orbit', 'lantern', 'cedar', 'rapid', 'mint', 'harbor', 'velvet', 'canyon', 'ember', 'willow',
        'frost', 'tiger', 'maple', 'comet', 'silver', 'meadow', 'rocket', 'breeze', 'copper', 'island',
        'jasmine', 'kepler', 'lemon', 'meteor', 'nectar', 'onyx', 'pepper', 'quartz', 'river', 'saffron',
        'timber', 'umbra', 'violet', 'wagon', 'xenon', 'yonder', 'zephyr', 'anchor', 'bamboo', 'cobalt',
        'dune', 'falcon', 'glacier', 'hazel', 'ivory', 'jungle', 'kite', 'lotus', 'marble', 'nimbus',
        'oasis', 'pixel', 'quiver', 'raven', 'stone', 'tundra', 'urban', 'valor', 'whale', 'yarn',
        'zinc', 'amber', 'bronze', 'coral'];
      const count = Math.round(numberValue(v, 'words', 'Words', { min: 3, max: 10 }));
      const random = new Uint32Array(count + 1);
      crypto.getRandomValues(random);
      const chosen = Array.from({ length: count }, (_, index) => words[random[index] % words.length]);
      let phrase = chosen.join(text(v, 'separator') || '-');
      if (v.digits === 'true') phrase += (text(v, 'separator') || '-') + String(10 + (random[count] % 90));
      const bits = Math.log2(words.length ** count);
      return `${phrase}\n\nEstimated entropy: ${Math.round(bits)} bits (${count} words from a 64-word list)`;
    },
  },
  'card-number-validator': {
    fields: [{ key: 'text', label: 'Card number', kind: 'text', value: '4242 4242 4242 4242' }],
    compute: (v) => {
      const digits = required(v, 'text', 'a card number').replace(/[\s-]/g, '');
      if (!/^\d{12,19}$/.test(digits)) throw new Error('Card numbers have 12 to 19 digits.');
      let sum = 0;
      let double = false;
      for (let index = digits.length - 1; index >= 0; index -= 1) {
        let value = Number(digits[index]);
        if (double) { value *= 2; if (value > 9) value -= 9; }
        sum += value;
        double = !double;
      }
      const checksum = sum % 10 === 0;
      const brand = /^4/.test(digits) ? 'Visa'
        : /^(5[1-5]|2[2-7])/.test(digits) ? 'Mastercard'
        : /^3[47]/.test(digits) ? 'American Express'
        : /^6(?:011|5)/.test(digits) ? 'Discover'
        : /^3(?:0[0-5]|[68])/.test(digits) ? 'Diners Club'
        : /^35/.test(digits) ? 'JCB'
        : /^62/.test(digits) ? 'UnionPay'
        : 'Unknown brand';
      return [
        `Luhn checksum: ${checksum ? 'Valid' : 'Invalid'}`,
        `Brand: ${brand}`,
        `Digits: ${digits.length}`,
        '',
        'A valid checksum does not prove that a card exists or is active.',
      ].join('\n');
    },
  },
  'iban-validator': {
    fields: [{ key: 'text', label: 'IBAN', kind: 'text', value: 'GB82 WEST 1234 5698 7654 32' }],
    compute: (v) => {
      const raw = required(v, 'text', 'an IBAN').replace(/\s+/g, '').toUpperCase();
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(raw)) throw new Error('An IBAN needs a country code, two check digits and the account part.');
      const lengths: Record<string, number> = {
        AT: 20, BE: 16, CH: 21, DE: 22, ES: 24, FR: 27, GB: 22, IE: 22, IT: 27, NL: 18,
        PL: 28, PT: 25, SA: 24, TR: 26, AE: 23, SE: 24, NO: 15, DK: 18, FI: 18,
      };
      const country = raw.slice(0, 2);
      const expected = lengths[country];
      const numeric = (raw.slice(4) + raw.slice(0, 4)).replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
      let remainder = 0;
      for (const ch of numeric) remainder = (remainder * 10 + Number(ch)) % 97;
      const checksum = remainder === 1;
      const lengthOk = expected === undefined ? null : raw.length === expected;
      const lines = [
        `Country: ${country}`,
        `Length: ${raw.length}${expected ? ` (expected ${expected})` : ' (no local length table)'}`,
        `Mod-97 checksum: ${checksum ? 'Valid' : 'Invalid'}`,
        `Result: ${checksum && lengthOk !== false ? 'Valid IBAN' : 'Not a valid IBAN'}`,
        '', `Formatted: ${raw.replace(/(.{4})/g, '$1 ').trim()}`,
      ];
      if (lengthOk === false) lines.push('', 'The length does not match the country table, so treat it as invalid.');
      return lines.join('\n');
    },
  },
  'email-validator': {
    fields: [{ key: 'text', label: 'Email address', kind: 'text', value: 'hello@nova.tools' }],
    compute: (v) => {
      const email = required(v, 'text', 'an email address').trim();
      const checks: { label: string; pass: boolean }[] = [];
      checks.push({ label: 'Total length 254 or less', pass: email.length <= 254 });
      checks.push({ label: 'Exactly one @ sign', pass: (email.match(/@/g) ?? []).length === 1 });
      const [local = '', domain = ''] = email.split('@');
      checks.push({ label: 'Local part 1 to 64 characters', pass: local.length >= 1 && local.length <= 64 });
      checks.push({ label: 'Local part has no spaces or invalid symbols', pass: /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) });
      checks.push({ label: 'Local part does not start or end with a dot', pass: !/^\.|\.$/.test(local) });
      checks.push({ label: 'Domain has a valid dotted form', pass: /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(domain) });
      checks.push({ label: 'Domain labels do not start or end with a hyphen', pass: domain.split('.').every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)) });
      checks.push({ label: 'Domain extension has at least two letters', pass: /\.[A-Za-z]{2,}$/.test(domain) });
      const valid = checks.every((item) => item.pass);
      return [
        valid ? 'Valid email syntax' : 'Invalid email syntax',
        '',
        ...checks.map((item) => `${item.pass ? 'Pass' : 'Fail'} — ${item.label}`),
        '',
        'Syntax only. This tool does not check whether the mailbox exists.',
      ].join('\n');
    },
  },
};

/* ---------------------------------- component -------------------------------- */

export interface KitRunnerProps { spec: KitSpec; toolSlug: string }

export const KitRunner: React.FC<KitRunnerProps> = ({ spec, toolSlug }) => {
  const defaults = useMemo(
    () => Object.fromEntries(spec.fields.map((field) => [field.key, field.value ?? ''])) as Values,
    [spec],
  );
  const [values, setValues] = useState<Values>(defaults);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<KitResult | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Heavy tools such as the cron helper must run only when asked, not on every keystroke.
  const run = React.useCallback(() => {
    try {
      const output = spec.compute(values);
      setResult(typeof output === 'string' ? { value: output } : output);
    } catch (error) {
      setResult({ value: error instanceof Error ? error.message : 'The tool could not run with these values.', error: true });
    }
  }, [spec, values]);

  const update = (key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setResult(null);
  };
  const reset = () => { setValues(defaults); setResult(null); };

  const copy = async () => {
    if (!result?.value) return;
    if (await copyToClipboard(result.value)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div ref={wrapperRef} className={PANEL}>
      <div className="grid gap-3 sm:grid-cols-2">
        {spec.fields.map((field) => (
          <div key={field.key} className={field.kind === 'textarea' ? 'sm:col-span-2' : undefined}>
            {field.kind === 'checkbox' ? (
              <label className="flex items-center gap-2 pt-5 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={values[field.key] === 'true'}
                  onChange={(event) => update(field.key, event.target.checked ? 'true' : 'false')}
                  className="h-4 w-4 rounded border-slate-300 accent-[var(--nova-accent)]"
                />
                {field.label}
              </label>
            ) : (
              <>
                <label className={LABEL} htmlFor={`kit-${field.key}`}>{field.label}</label>
                {field.kind === 'textarea' ? (
                  <textarea
                    id={`kit-${field.key}`} className={INPUT} rows={field.rows ?? 6}
                    value={values[field.key]} placeholder={field.placeholder}
                    onChange={(event) => update(field.key, event.target.value)} data-action="input"
                  />
                ) : field.kind === 'select' ? (
                  <select id={`kit-${field.key}`} className={INPUT} value={values[field.key]} onChange={(event) => update(field.key, event.target.value)}>
                    {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                ) : (
                  <input
                    id={`kit-${field.key}`} className={INPUT}
                    type={field.kind === 'number' ? 'number' : field.kind === 'color' ? 'color' : field.kind === 'date' ? 'date' : field.kind === 'datetime' ? 'datetime-local' : 'text'}
                    value={values[field.key]} placeholder={field.placeholder}
                    min={field.min} max={field.max} step={field.step}
                    onChange={(event) => update(field.key, event.target.value)} data-action="input"
                  />
                )}
                {field.hint && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{field.hint}</p>}
              </>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BTN} onClick={run}>Run tool</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>

      {result && (
        result.error ? (
          <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300">{result.value}</p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={LABEL + ' mb-0'}>{result.label ?? 'Result'}</span>
              <div className="flex gap-2">
                <button type="button" className={BTN2} onClick={copy}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" className={BTN2} onClick={() => downloadText(`${toolSlug}.txt`, result.value)}>
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            </div>
            <pre data-action="output" className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 dark:border-white/10 dark:bg-black/40 dark:text-slate-200">{result.value}</pre>
          </div>
        )
      )}
    </div>
  );
};

interface NovaKitToolsProps { toolSlug: string }

export const NovaKitTools: React.FC<NovaKitToolsProps> = ({ toolSlug }) => {
  const spec = KIT_SPECS[toolSlug];
  if (!spec) {
    return (
      <div className={PANEL}>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This Workshop tool has no handler yet: <code>{toolSlug}</code>.</p>
      </div>
    );
  }
  return <KitRunner spec={spec} toolSlug={toolSlug} />;
};
