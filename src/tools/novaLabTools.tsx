import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw, Upload } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { withPngDpi } from '../utils/imageMeta';
import { KitRunner, type KitSpec, type Values } from './novaKitTools';

/**
 * NOVA Lab engine: PDF page numbering and page maths, image DPI and crop maths,
 * file converters, education utilities and business utilities.
 * Every slug has its own compute function. File tools use pdf-lib or canvas and
 * never upload anything.
 */

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50';
const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200';

const round = (value: number, places = 2) => Math.round((value + Number.EPSILON) * 10 ** places) / 10 ** places;
const fmt = (value: number, places = 2) => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: places }) : '—';
const text = (v: Values, key: string) => v[key] ?? '';
const required = (v: Values, key: string, label: string) => {
  const value = (v[key] ?? '').trim();
  if (!value) throw new Error(`Enter ${label}.`);
  return value;
};
const num = (v: Values, key: string, label: string, opts: { min?: number; max?: number } = {}) => {
  const raw = (v[key] ?? '').replace(/,/g, '').trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) throw new Error(`${label} must be a number.`);
  if (opts.min !== undefined && value < opts.min) throw new Error(`${label} must be at least ${opts.min}.`);
  if (opts.max !== undefined && value > opts.max) throw new Error(`${label} must be at most ${opts.max}.`);
  return value;
};
const list = (value: string) => value.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean);
const csvRows = (source: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((item) => item.some((value) => value.trim() !== ''));
};
const csvQuote = (cell: string) => (/[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
const toCsv = (rows: string[][]) => rows.map((row) => row.map(csvQuote).join(',')).join('\n');
const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pad = (value: number, width: number) => String(value).padStart(width, '0');
const money = (value: number) => Number.isFinite(value) ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

/* ---------------------------------- YAML ----------------------------------- */

type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };

const yamlScalar = (raw: string): YamlValue => {
  const value = raw.trim();
  if (!value) return null;
  if (/^"(.*)"$/.test(value)) return value.slice(1, -1).replace(/\\"/g, '"');
  if (/^'(.*)'$/.test(value)) return value.slice(1, -1).replace(/''/g, "'");
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null' || value === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return value;
};

const parseYaml = (source: string): YamlValue => {
  const rows = source.replace(/\r\n?/g, '\n').split('\n')
    .map((line) => ({ raw: line, indent: line.match(/^ */)?.[0].length ?? 0, body: line.trim() }))
    .filter((row) => row.body && !row.body.startsWith('#'));
  if (rows.some((row) => row.raw.includes('\t'))) throw new Error('Use spaces for indentation, not tabs.');
  let index = 0;
  const walk = (indent: number): YamlValue => {
    const first = rows[index];
    if (!first) return null;
    if (first.body.startsWith('- ')) {
      const items: YamlValue[] = [];
      while (index < rows.length && rows[index].indent === indent && rows[index].body.startsWith('- ')) {
        const body = rows[index].body.slice(2).trim();
        index += 1;
        if (!body) items.push(walk(indent + 2));
        else if (/^[^:]+:(\s|$)/.test(body)) {
          const [key, ...rest] = body.split(':');
          const object: { [key: string]: YamlValue } = {};
          const value = rest.join(':').trim();
          object[key.trim()] = value ? yamlScalar(value) : (rows[index]?.indent > indent ? walk(indent + 2) : null);
          while (index < rows.length && rows[index].indent > indent) {
            const child = rows[index];
            const [childKey, ...childRest] = child.body.split(':');
            index += 1;
            const childValue = childRest.join(':').trim();
            object[childKey.trim()] = childValue ? yamlScalar(childValue) : (rows[index]?.indent > child.indent ? walk(rows[index].indent) : null);
          }
          items.push(object);
        } else items.push(yamlScalar(body));
      }
      return items;
    }
    const object: { [key: string]: YamlValue } = {};
    while (index < rows.length && rows[index].indent === indent) {
      const row = rows[index];
      const match = row.body.match(/^([^:]+):(.*)$/);
      if (!match) throw new Error(`Line ${index + 1} is not a key: value pair.`);
      const key = match[1].trim();
      const rest = match[2].trim();
      index += 1;
      if (rest) object[key] = yamlScalar(rest);
      else object[key] = rows[index] && rows[index].indent > indent ? walk(rows[index].indent) : null;
    }
    return object;
  };
  return walk(rows[0]?.indent ?? 0);
};

const yamlString = (value: string) => (/^[A-Za-z0-9 _./-]+$/.test(value) && !/^(true|false|null|~|-?\d+(\.\d+)?)$/.test(value) ? value : JSON.stringify(value));

const toYaml = (value: YamlValue, indent = 0): string => {
  const padText = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return `${padText}[]`;
    return value.map((item) => {
      if (item && typeof item === 'object') return `${padText}-\n${toYaml(item, indent + 2)}`;
      return `${padText}- ${typeof item === 'string' ? yamlString(item) : String(item)}`;
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return `${padText}{}`;
    return entries.map(([key, item]) => {
      if (item && typeof item === 'object') return `${padText}${key}:\n${toYaml(item, indent + 2)}`;
      return `${padText}${key}: ${typeof item === 'string' ? yamlString(item) : String(item)}`;
    }).join('\n');
  }
  return `${padText}${value === null ? 'null' : String(value)}`;
};

/* ------------------------------- Markdown ---------------------------------- */

const markdownToHtml = (source: string): string => {
  const blocks = source.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  const inline = (value: string) => escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  return blocks.map((block) => {
    const fence = block.match(/^```(\w*)\n([\s\S]*?)```$/);
    if (fence) return `<pre><code>${escapeHtml(fence[2].replace(/\n$/, ''))}</code></pre>`;
    const heading = block.match(/^(#{1,6})\s+(.*)$/);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (/^([-*]|\d+\.)\s+/m.test(block)) {
      const ordered = /^\d+\.\s+/.test(block);
      const items = block.split('\n').filter(Boolean).map((line) => line.replace(/^([-*]|\d+\.)\s+/, ''));
      return `<${ordered ? 'ol' : 'ul'}>\n${items.map((item) => `  <li>${inline(item)}</li>`).join('\n')}\n</${ordered ? 'ol' : 'ul'}>`;
    }
    return `<p>${inline(block).replace(/\n/g, '<br />')}</p>`;
  }).join('\n');
};

const htmlToMarkdown = (source: string): string => {
  const inline = (value: string) => value
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
    .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '*$1*')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return source
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code: string) => `\n\n\`\`\`\n${code.replace(/<[^>]+>/g, '').trim()}\n\`\`\`\n\n`)
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, body: string) => `\n\n${'#'.repeat(Number(level))} ${inline(body)}\n\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, body: string) => `- ${inline(body)}\n`)
    .replace(/<\/?(ul|ol)[^>]*>/gi, '\n')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, body: string) => `\n\n${inline(body)}\n\n`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

/* ---------------------------------- specs ---------------------------------- */

const PDF_POSITIONS = [
  { value: 'bottom-center', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
];

const PAPER: Record<string, [number, number]> = {
  a4: [210, 297], a5: [148, 210], a6: [105, 148], letter: [215.9, 279.4], legal: [215.9, 355.6], a3: [297, 420],
};

const paperName = (width: number, height: number): string => {
  const w = Math.min(width, height);
  const h = Math.max(width, height);
  for (const [name, [pw, ph]] of Object.entries(PAPER)) {
    if (Math.abs(w - Math.min(pw, ph)) < 2 && Math.abs(h - Math.max(pw, ph)) < 2) return name.toUpperCase();
  }
  return 'custom';
};

export const LAB_SPECS: Record<string, KitSpec> = {
  'pdf-page-number-preview': {
    fields: [
      { key: 'pages', label: 'Page count', kind: 'number', value: '8', min: 1 },
      { key: 'start', label: 'First number', kind: 'number', value: '1' },
      { key: 'pattern', label: 'Label pattern', kind: 'text', value: 'Page {n} of {total}', hint: 'Use {n} for the number and {total} for the page count.' },
    ],
    compute: (v) => {
      const pages = num(v, 'pages', 'Page count', { min: 1, max: 5000 });
      const start = num(v, 'start', 'First number');
      const pattern = required(v, 'pattern', 'a label pattern');
      const labels = Array.from({ length: Math.min(pages, 200) }, (_, i) => pattern.replace(/\{n\}/g, String(start + i)).replace(/\{total\}/g, String(pages)));
      return [`${pages} labels, from ${start} to ${start + pages - 1}:`, '', ...labels.map((label, i) => `${i + 1}. ${label}`), pages > 200 ? `\nOnly the first 200 labels are shown.` : ''].join('\n').trim();
    },
  },
  'pdf-print-margin-calculator': {
    fields: [
      { key: 'paper', label: 'Paper size', kind: 'select', value: 'a4', options: Object.keys(PAPER).map((key) => ({ value: key, label: key.toUpperCase() })) },
      { key: 'margin', label: 'Margin on each side (mm)', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const [w, h] = PAPER[text(v, 'paper')] ?? PAPER.a4;
      const margin = num(v, 'margin', 'Margin', { min: 0 });
      const width = w - margin * 2;
      const height = h - margin * 2;
      if (width <= 0 || height <= 0) throw new Error('The margins are larger than the page.');
      return [
        `Paper: ${w} × ${h} mm`,
        `Printable area: ${round(width, 1)} × ${round(height, 1)} mm`,
        `In inches: ${round(width / 25.4, 2)} × ${round(height / 25.4, 2)} in`,
        `Area: ${fmt(width * height, 0)} mm²`,
      ].join('\n');
    },
  },
  'pdf-booklet-page-order': {
    fields: [{ key: 'pages', label: 'Document pages', kind: 'number', value: '8', min: 4 }],
    compute: (v) => {
      const pages = Math.ceil(num(v, 'pages', 'Document pages', { min: 1 }) / 4) * 4;
      const sheets: string[] = [];
      for (let sheet = 0; sheet < pages / 4; sheet += 1) {
        const front = [pages - sheet * 2, 1 + sheet * 2];
        const back = [2 + sheet * 2, pages - 1 - sheet * 2];
        sheets.push(`Sheet ${sheet + 1}: front ${front[0]} and ${front[1]}, back ${back[0]} and ${back[1]}`);
      }
      return [`${pages} pages on ${pages / 4} sheets (padded to a multiple of four).`, '', ...sheets, '', 'Print double-sided, flip on the short edge, then fold in the middle.'].join('\n');
    },
  },
  'pdf-page-scale-calculator': {
    fields: [
      { key: 'source', label: 'Source paper', kind: 'select', value: 'a4', options: Object.keys(PAPER).map((key) => ({ value: key, label: key.toUpperCase() })) },
      { key: 'target', label: 'Target paper', kind: 'select', value: 'letter', options: Object.keys(PAPER).map((key) => ({ value: key, label: key.toUpperCase() })) },
      { key: 'mode', label: 'Mode', kind: 'select', value: 'fit', options: [{ value: 'fit', label: 'Fit inside' }, { value: 'fill', label: 'Fill the sheet' }] },
    ],
    compute: (v) => {
      const [sw, sh] = PAPER[text(v, 'source')] ?? PAPER.a4;
      const [tw, th] = PAPER[text(v, 'target')] ?? PAPER.letter;
      const factors = [tw / sw, th / sh];
      const scale = text(v, 'mode') === 'fill' ? Math.max(...factors) : Math.min(...factors);
      const width = sw * scale;
      const height = sh * scale;
      return [
        `Scale: ${round(scale * 100, 1)}%`,
        `Final size: ${round(width, 1)} × ${round(height, 1)} mm`,
        `White space: ${round(Math.abs(tw - width), 1)} mm across, ${round(Math.abs(th - height), 1)} mm down`,
      ].join('\n');
    },
  },
  'pdf-pages-per-sheet-calculator': {
    fields: [
      { key: 'sheet', label: 'Sheet paper', kind: 'select', value: 'a4', options: Object.keys(PAPER).map((key) => ({ value: key, label: key.toUpperCase() })) },
      { key: 'page', label: 'Page paper', kind: 'select', value: 'a6', options: Object.keys(PAPER).map((key) => ({ value: key, label: key.toUpperCase() })) },
      { key: 'gap', label: 'Gap (mm)', kind: 'number', value: '0', min: 0 },
    ],
    compute: (v) => {
      const [sw, sh] = PAPER[text(v, 'sheet')] ?? PAPER.a4;
      const [pw, ph] = PAPER[text(v, 'page')] ?? PAPER.a6;
      const gap = num(v, 'gap', 'Gap', { min: 0 });
      const columns = Math.floor((sw + gap) / (pw + gap));
      const rows = Math.floor((sh + gap) / (ph + gap));
      if (columns < 1 || rows < 1) throw new Error('The page is larger than the sheet.');
      const scale = Math.min((sw - gap * (columns - 1)) / (pw * columns), (sh - gap * (rows - 1)) / (ph * rows));
      return [
        `${columns} columns × ${rows} rows = ${columns * rows} pages per sheet`,
        `Scale each page to ${round(scale * 100, 1)}%`,
        `Used area: ${round(columns * pw * scale + gap * (columns - 1), 1)} × ${round(rows * ph * scale + gap * (rows - 1), 1)} mm`,
      ].join('\n');
    },
  },
  'pdf-print-bleed-calculator': {
    fields: [
      { key: 'width', label: 'Trim width (mm)', kind: 'number', value: '210', min: 1 },
      { key: 'height', label: 'Trim height (mm)', kind: 'number', value: '297', min: 1 },
      { key: 'bleed', label: 'Bleed (mm)', kind: 'number', value: '3', min: 0 },
      { key: 'safe', label: 'Safe margin (mm)', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Trim width', { min: 1 });
      const height = num(v, 'height', 'Trim height', { min: 1 });
      const bleed = num(v, 'bleed', 'Bleed', { min: 0 });
      const safe = num(v, 'safe', 'Safe margin', { min: 0 });
      if (safe * 2 >= width || safe * 2 >= height) throw new Error('The safe margin is too large for the trim size.');
      return [
        `Document size: ${round(width + bleed * 2, 1)} × ${round(height + bleed * 2, 1)} mm`,
        `Trim box: ${round(width, 1)} × ${round(height, 1)} mm`,
        `Safe area: ${round(width - safe * 2, 1)} × ${round(height - safe * 2, 1)} mm`,
        `Bleed on each side: ${bleed} mm`,
      ].join('\n');
    },
  },
  'image-dpi-calculator': {
    fields: [
      { key: 'width', label: 'Pixel width', kind: 'number', value: '3000', min: 1 },
      { key: 'height', label: 'Pixel height', kind: 'number', value: '2000', min: 1 },
      { key: 'inches', label: 'Printed width (inches)', kind: 'number', value: '10', min: 0.1 },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Pixel width', { min: 1 });
      const height = num(v, 'height', 'Pixel height', { min: 1 });
      const inches = num(v, 'inches', 'Printed width', { min: 0.01 });
      const dpi = width / inches;
      return [
        `DPI: ${round(dpi, 1)} (${round(dpi, 1)} PPI)`,
        `Printed height: ${round(height / dpi, 2)} inches (${round((height / dpi) * 2.54, 1)} cm)`,
        dpi >= 300 ? 'Good for print at 300 DPI or more.' : dpi >= 150 ? 'Acceptable for a poster or a draft.' : 'Low for print; expect visible pixels.',
      ].join('\n');
    },
  },
  'image-print-size-calculator': {
    fields: [
      { key: 'width', label: 'Pixel width', kind: 'number', value: '2400', min: 1 },
      { key: 'height', label: 'Pixel height', kind: 'number', value: '3000', min: 1 },
      { key: 'dpi', label: 'DPI', kind: 'number', value: '300', min: 1 },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Pixel width', { min: 1 });
      const height = num(v, 'height', 'Pixel height', { min: 1 });
      const dpi = num(v, 'dpi', 'DPI', { min: 1 });
      return [
        `Print size: ${round(width / dpi, 2)} × ${round(height / dpi, 2)} inches`,
        `In centimetres: ${round((width / dpi) * 2.54, 1)} × ${round((height / dpi) * 2.54, 1)} cm`,
        `Megapixels: ${round((width * height) / 1e6, 1)}`,
      ].join('\n');
    },
  },
  'image-megapixel-calculator': {
    fields: [
      { key: 'width', label: 'Pixel width', kind: 'number', value: '6000', min: 1 },
      { key: 'height', label: 'Pixel height', kind: 'number', value: '4000', min: 1 },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Pixel width', { min: 1 });
      const height = num(v, 'height', 'Pixel height', { min: 1 });
      const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
      const gcd = divisor(width, height);
      return [
        `Megapixels: ${round((width * height) / 1e6, 2)}`,
        `Total pixels: ${fmt(width * height, 0)}`,
        `Aspect ratio: ${width / gcd}:${height / gcd}`,
      ].join('\n');
    },
  },
  'image-crop-ratio-calculator': {
    fields: [
      { key: 'width', label: 'Image width', kind: 'number', value: '1200', min: 1 },
      { key: 'height', label: 'Image height', kind: 'number', value: '800', min: 1 },
      { key: 'ratio', label: 'Target ratio', kind: 'text', value: '1:1', hint: 'For example 16:9, 4:5 or 1:1.' },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Image width', { min: 1 });
      const height = num(v, 'height', 'Image height', { min: 1 });
      const match = required(v, 'ratio', 'a ratio').match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
      if (!match) throw new Error('Write the ratio as two numbers, such as 16:9.');
      const target = Number(match[1]) / Number(match[2]);
      let cropWidth = width;
      let cropHeight = Math.round(width / target);
      if (cropHeight > height) { cropHeight = height; cropWidth = Math.round(height * target); }
      return [
        `Crop: ${cropWidth} × ${cropHeight} px`,
        `Offset: x ${Math.round((width - cropWidth) / 2)}, y ${Math.round((height - cropHeight) / 2)}`,
        `Uses ${round((cropWidth * cropHeight) / (width * height) * 100, 1)}% of the image`,
      ].join('\n');
    },
  },
  'image-pixel-density-calculator': {
    fields: [
      { key: 'width', label: 'Horizontal pixels', kind: 'number', value: '1920', min: 1 },
      { key: 'height', label: 'Vertical pixels', kind: 'number', value: '1080', min: 1 },
      { key: 'diagonal', label: 'Diagonal (inches)', kind: 'number', value: '24', min: 1 },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Horizontal pixels', { min: 1 });
      const height = num(v, 'height', 'Vertical pixels', { min: 1 });
      const diagonal = num(v, 'diagonal', 'Diagonal', { min: 0.1 });
      const ppi = Math.hypot(width, height) / diagonal;
      return [
        `Pixel density: ${round(ppi, 1)} PPI`,
        `Pixel pitch: ${round(25.4 / ppi, 4)} mm`,
        `Aspect ratio: ${round(width / height, 3)}:1`,
      ].join('\n');
    },
  },
  'image-fit-calculator': {
    fields: [
      { key: 'width', label: 'Image width', kind: 'number', value: '1200', min: 1 },
      { key: 'height', label: 'Image height', kind: 'number', value: '800', min: 1 },
      { key: 'boxWidth', label: 'Box width', kind: 'number', value: '600', min: 1 },
      { key: 'boxHeight', label: 'Box height', kind: 'number', value: '600', min: 1 },
      { key: 'mode', label: 'Fit', kind: 'select', value: 'contain', options: [{ value: 'contain', label: 'Contain' }, { value: 'cover', label: 'Cover' }] },
    ],
    compute: (v) => {
      const width = num(v, 'width', 'Image width', { min: 1 });
      const height = num(v, 'height', 'Image height', { min: 1 });
      const boxWidth = num(v, 'boxWidth', 'Box width', { min: 1 });
      const boxHeight = num(v, 'boxHeight', 'Box height', { min: 1 });
      const scale = text(v, 'mode') === 'cover'
        ? Math.max(boxWidth / width, boxHeight / height)
        : Math.min(boxWidth / width, boxHeight / height);
      const shownWidth = width * scale;
      const shownHeight = height * scale;
      return [
        `Shown size: ${round(shownWidth, 1)} × ${round(shownHeight, 1)} px`,
        `Scale: ${round(scale * 100, 1)}%`,
        text(v, 'mode') === 'cover'
          ? `Cropped: ${round(Math.max(0, shownWidth - boxWidth), 1)} px across, ${round(Math.max(0, shownHeight - boxHeight), 1)} px down`
          : `Empty space: ${round(Math.max(0, boxWidth - shownWidth), 1)} px across, ${round(Math.max(0, boxHeight - shownHeight), 1)} px down`,
      ].join('\n');
    },
  },
  'image-batch-size-planner': {
    fields: [
      { key: 'size', label: 'Average file size', kind: 'number', value: '450', min: 0 },
      { key: 'unit', label: 'Unit', kind: 'select', value: 'KB', options: [{ value: 'KB', label: 'KB' }, { value: 'MB', label: 'MB' }] },
      { key: 'count', label: 'Number of images', kind: 'number', value: '120', min: 1 },
      { key: 'overhead', label: 'Overhead (%)', kind: 'number', value: '2.5', min: 0 },
    ],
    compute: (v) => {
      const size = num(v, 'size', 'Average file size', { min: 0 });
      const count = num(v, 'count', 'Number of images', { min: 1 });
      const overhead = num(v, 'overhead', 'Overhead', { min: 0 });
      const kb = text(v, 'unit') === 'MB' ? size * 1000 : size;
      const total = kb * count;
      return [
        `Total: ${fmt(total / 1000, 2)} MB (${fmt(total, 0)} KB)`,
        `With ${overhead}% overhead: ${fmt((total * (1 + overhead / 100)) / 1000, 2)} MB`,
        `Average per image: ${fmt(kb, 1)} KB`,
      ].join('\n');
    },
  },
  'yaml-to-json': {
    fields: [{ key: 'text', label: 'YAML', kind: 'textarea', value: 'name: NOVA\ntags:\n  - free\n  - fast\nactive: true', rows: 10 }],
    compute: (v) => JSON.stringify(parseYaml(required(v, 'text', 'YAML')), null, 2),
  },
  'json-to-yaml': {
    fields: [{ key: 'text', label: 'JSON', kind: 'textarea', value: '{"name":"NOVA","tags":["free","fast"],"active":true}', rows: 10 }],
    compute: (v) => {
      let parsed: YamlValue;
      try { parsed = JSON.parse(required(v, 'text', 'JSON')) as YamlValue; } catch { throw new Error('This is not valid JSON.'); }
      return toYaml(parsed);
    },
  },
  'csv-to-xml': {
    fields: [
      { key: 'text', label: 'CSV', kind: 'textarea', value: 'name,qty\nPen,2\nBook,1', rows: 8 },
      { key: 'root', label: 'Root element', kind: 'text', value: 'rows' },
      { key: 'row', label: 'Row element', kind: 'text', value: 'row' },
    ],
    compute: (v) => {
      const rows = csvRows(required(v, 'text', 'CSV'));
      if (rows.length < 2) throw new Error('Add a header row and at least one data row.');
      const root = required(v, 'root', 'a root element').replace(/[^A-Za-z0-9_-]/g, '');
      const rowName = required(v, 'row', 'a row element').replace(/[^A-Za-z0-9_-]/g, '');
      const header = rows[0].map((cell) => cell.trim().replace(/[^A-Za-z0-9_-]/g, '_') || 'field');
      const body = rows.slice(1).map((row) => `  <${rowName}>\n${header.map((key, i) => `    <${key}>${escapeXml(row[i] ?? '')}</${key}>`).join('\n')}\n  </${rowName}>`).join('\n');
      return `<?xml version="1.0" encoding="UTF-8"?>\n<${root}>\n${body}\n</${root}>`;
    },
  },
  'xml-to-csv': {
    fields: [
      { key: 'text', label: 'XML', kind: 'textarea', value: '<rows><row><name>Pen</name><qty>2</qty></row><row><name>Book</name><qty>1</qty></row></rows>', rows: 8 },
      { key: 'record', label: 'Record element', kind: 'text', value: 'row' },
    ],
    compute: (v) => {
      const source = required(v, 'text', 'XML');
      const record = required(v, 'record', 'a record element');
      const blocks = [...source.matchAll(new RegExp(`<${record}[^>]*>([\\s\\S]*?)</${record}>`, 'g'))];
      if (!blocks.length) throw new Error(`No <${record}> elements were found.`);
      const rows = blocks.map((block) => [...block[1].matchAll(/<([A-Za-z0-9_-]+)[^>]*>([\s\S]*?)<\/\1>/g)]
        .map((match) => match[2].replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()));
      const header = [...blocks[0][1].matchAll(/<([A-Za-z0-9_-]+)[^>]*>/g)].map((match) => match[1]);
      return toCsv([header, ...rows]);
    },
  },
  'csv-to-sql': {
    fields: [
      { key: 'text', label: 'CSV', kind: 'textarea', value: 'name,qty\nPen,2', rows: 8 },
      { key: 'table', label: 'Table name', kind: 'text', value: 'items' },
    ],
    compute: (v) => {
      const rows = csvRows(required(v, 'text', 'CSV'));
      if (rows.length < 2) throw new Error('Add a header row and at least one data row.');
      const table = required(v, 'table', 'a table name').replace(/[^A-Za-z0-9_]/g, '_');
      const columns = rows[0].map((cell) => cell.trim().replace(/[^A-Za-z0-9_]/g, '_') || 'col');
      return rows.slice(1).map((row) => `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => {
        const cell = (row[i] ?? '').trim();
        return cell === '' ? 'NULL' : /^-?\d+(\.\d+)?$/.test(cell) ? cell : `'${cell.replace(/'/g, "''")}'`;
      }).join(', ')});`).join('\n');
    },
  },
  'json-to-sql': {
    fields: [
      { key: 'text', label: 'JSON array', kind: 'textarea', value: '[{"name":"Pen","qty":2}]', rows: 8 },
      { key: 'table', label: 'Table name', kind: 'text', value: 'items' },
    ],
    compute: (v) => {
      let data: unknown;
      try { data = JSON.parse(required(v, 'text', 'JSON')); } catch { throw new Error('This is not valid JSON.'); }
      if (!Array.isArray(data) || !data.length) throw new Error('Use a JSON array with at least one object.');
      const table = required(v, 'table', 'a table name').replace(/[^A-Za-z0-9_]/g, '_');
      const columns = Object.keys(data[0] as Record<string, unknown>);
      return data.map((item) => {
        const record = item as Record<string, unknown>;
        return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((key) => {
          const value = record[key];
          if (value === null || value === undefined) return 'NULL';
          if (typeof value === 'number') return String(value);
          if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
          return `'${String(typeof value === 'object' ? JSON.stringify(value) : value).replace(/'/g, "''")}'`;
        }).join(', ')});`;
      }).join('\n');
    },
  },
  'markdown-to-html': {
    fields: [{ key: 'text', label: 'Markdown', kind: 'textarea', value: '# Title\n\n**bold** and `code`\n\n- one\n- two', rows: 10 }],
    compute: (v) => markdownToHtml(required(v, 'text', 'Markdown')),
  },
  'html-to-markdown': {
    fields: [{ key: 'text', label: 'HTML', kind: 'textarea', value: '<h1>Title</h1><p><strong>bold</strong> and <em>italic</em></p>', rows: 10 }],
    compute: (v) => htmlToMarkdown(required(v, 'text', 'HTML')),
  },
  'ini-to-json': {
    fields: [{ key: 'text', label: 'INI', kind: 'textarea', value: '[server]\nport=8080\nhost=localhost', rows: 8 }],
    compute: (v) => {
      const result: Record<string, Record<string, string>> = {};
      let section = 'default';
      for (const line of required(v, 'text', 'INI').replace(/\r\n?/g, '\n').split('\n')) {
        const clean = line.trim();
        if (!clean || clean.startsWith(';') || clean.startsWith('#')) continue;
        const header = clean.match(/^\[(.+)\]$/);
        if (header) { section = header[1].trim(); result[section] = result[section] ?? {}; continue; }
        const pair = clean.match(/^([^=:]+)[=:](.*)$/);
        if (!pair) throw new Error(`Cannot read this line: ${clean}`);
        result[section] = result[section] ?? {};
        result[section][pair[1].trim()] = pair[2].trim();
      }
      return JSON.stringify(result, null, 2);
    },
  },
  'json-to-ini': {
    fields: [{ key: 'text', label: 'JSON', kind: 'textarea', value: '{"server":{"port":8080,"host":"localhost"}}', rows: 8 }],
    compute: (v) => {
      let data: Record<string, unknown>;
      try { data = JSON.parse(required(v, 'text', 'JSON')) as Record<string, unknown>; } catch { throw new Error('This is not valid JSON.'); }
      const lines: string[] = [];
      const plain: string[] = [];
      for (const [key, value] of Object.entries(data)) {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          lines.push(`[${key}]`, ...Object.entries(value as Record<string, unknown>).map(([k, val]) => `${k}=${String(val)}`), '');
        } else plain.push(`${key}=${String(value)}`);
      }
      if (plain.length) lines.unshift('[default]', ...plain, '');
      return lines.join('\n').trim();
    },
  },
  'properties-to-json': {
    fields: [{ key: 'text', label: 'Properties', kind: 'textarea', value: 'server.port=8080\napp.name=NOVA', rows: 8 }],
    compute: (v) => {
      const result: Record<string, string> = {};
      for (const line of required(v, 'text', 'Properties').replace(/\r\n?/g, '\n').split('\n')) {
        const clean = line.trim();
        if (!clean || clean.startsWith('#') || clean.startsWith('!')) continue;
        const pair = clean.match(/^([^=:]+)[=:](.*)$/);
        if (!pair) throw new Error(`Cannot read this line: ${clean}`);
        result[pair[1].trim()] = pair[2].trim();
      }
      return JSON.stringify(result, null, 2);
    },
  },
  'json-to-properties': {
    fields: [{ key: 'text', label: 'JSON', kind: 'textarea', value: '{"server.port":8080,"app.name":"NOVA"}', rows: 8 }],
    compute: (v) => {
      let data: Record<string, unknown>;
      try { data = JSON.parse(required(v, 'text', 'JSON')) as Record<string, unknown>; } catch { throw new Error('This is not valid JSON.'); }
      const flat: [string, string][] = [];
      const walk = (value: unknown, prefix: string) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          for (const [key, child] of Object.entries(value as Record<string, unknown>)) walk(child, prefix ? `${prefix}.${key}` : key);
        } else flat.push([prefix, String(value)]);
      };
      walk(data, '');
      return flat.map(([key, value]) => `${key}=${value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}`).join('\n');
    },
  },
  'csv-to-html-table': {
    fields: [{ key: 'text', label: 'CSV', kind: 'textarea', value: 'name,qty\nPen,2', rows: 8 }],
    compute: (v) => {
      const rows = csvRows(required(v, 'text', 'CSV'));
      if (rows.length < 2) throw new Error('Add a header row and at least one data row.');
      const head = rows[0].map((cell) => `<th>${escapeHtml(cell)}</th>`).join('');
      const body = rows.slice(1).map((row) => `    <tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('\n');
      return `<table>\n  <thead><tr>${head}</tr></thead>\n  <tbody>\n${body}\n  </tbody>\n</table>`;
    },
  },
  'html-table-to-csv': {
    fields: [{ key: 'text', label: 'HTML', kind: 'textarea', value: '<table><tr><th>name</th><th>qty</th></tr><tr><td>Pen</td><td>2</td></tr></table>', rows: 8 }],
    compute: (v) => {
      const source = required(v, 'text', 'HTML');
      const rows = [...source.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
        [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) =>
          cell[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()));
      if (!rows.length) throw new Error('No table rows were found.');
      return toCsv(rows);
    },
  },
  'jsonl-to-json': {
    fields: [{ key: 'text', label: 'JSON Lines', kind: 'textarea', value: '{"a":1}\n{"a":2}', rows: 8 }],
    compute: (v) => {
      const rows = required(v, 'text', 'JSON Lines').split('\n').map((line) => line.trim()).filter(Boolean);
      const values = rows.map((line, i) => {
        try { return JSON.parse(line) as unknown; } catch { throw new Error(`Line ${i + 1} is not valid JSON.`); }
      });
      return JSON.stringify(values, null, 2);
    },
  },
  'json-to-jsonl': {
    fields: [{ key: 'text', label: 'JSON array', kind: 'textarea', value: '[{"a":1},{"a":2}]', rows: 8 }],
    compute: (v) => {
      let data: unknown;
      try { data = JSON.parse(required(v, 'text', 'JSON')); } catch { throw new Error('This is not valid JSON.'); }
      if (!Array.isArray(data)) throw new Error('Use a JSON array.');
      return data.map((item) => JSON.stringify(item)).join('\n');
    },
  },
  'json-schema-generator': {
    fields: [{ key: 'text', label: 'JSON sample', kind: 'textarea', value: '{"name":"NOVA","count":3,"tags":["a"]}', rows: 8 }],
    compute: (v) => {
      let data: unknown;
      try { data = JSON.parse(required(v, 'text', 'JSON')); } catch { throw new Error('This is not valid JSON.'); }
      const schemaOf = (value: unknown): Record<string, unknown> => {
        if (value === null) return { type: 'null' };
        if (Array.isArray(value)) return { type: 'array', items: value.length ? schemaOf(value[0]) : {} };
        if (typeof value === 'object') {
          const properties = Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, child]) => [key, schemaOf(child)]));
          return { type: 'object', properties, required: Object.keys(properties) };
        }
        return { type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string' };
      };
      return JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', ...schemaOf(data) }, null, 2);
    },
  },
  'json-to-typescript': {
    fields: [
      { key: 'text', label: 'JSON sample', kind: 'textarea', value: '{"name":"NOVA","tags":["a"]}', rows: 8 },
      { key: 'name', label: 'Root interface name', kind: 'text', value: 'Root' },
    ],
    compute: (v) => {
      let data: unknown;
      try { data = JSON.parse(required(v, 'text', 'JSON')); } catch { throw new Error('This is not valid JSON.'); }
      const root = required(v, 'name', 'an interface name').replace(/[^A-Za-z0-9_]/g, '');
      const interfaces: string[] = [];
      const typeOf = (value: unknown, name: string): string => {
        if (value === null) return 'null';
        if (Array.isArray(value)) return value.length ? `${typeOf(value[0], `${name}Item`)}[]` : 'unknown[]';
        if (typeof value === 'object') {
          const entries = Object.entries(value as Record<string, unknown>);
          interfaces.push(`export interface ${name} {\n${entries.map(([key, child]) => `  ${key}: ${typeOf(child, `${name}${key.charAt(0).toUpperCase()}${key.slice(1)}`)};`).join('\n')}\n}`);
          return name;
        }
        return typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
      };
      const rootType = typeOf(data, root);
      return [...interfaces, ...(rootType === root ? [] : [`export type ${root} = ${rootType};`])].join('\n\n');
    },
  },
  'fixed-width-to-csv': {
    fields: [
      { key: 'text', label: 'Fixed width text', kind: 'textarea', value: 'NOVA Tools 42\nPen        2 ', rows: 8 },
      { key: 'widths', label: 'Column widths', kind: 'text', value: '11,3', hint: 'Character counts, separated by commas.' },
    ],
    compute: (v) => {
      const widths = list(required(v, 'widths', 'column widths')).map((item) => Number(item));
      if (widths.some((width) => !Number.isFinite(width) || width < 1)) throw new Error('Every width must be a whole number above zero.');
      const rows = required(v, 'text', 'fixed width text').replace(/\r\n?/g, '\n').split('\n').filter((line) => line.length);
      return toCsv(rows.map((line) => {
        let offset = 0;
        return widths.map((width) => { const cell = line.slice(offset, offset + width).trim(); offset += width; return cell; });
      }));
    },
  },
  'csv-to-fixed-width': {
    fields: [
      { key: 'text', label: 'CSV', kind: 'textarea', value: 'name,qty\nPen,2\nNotebook,10', rows: 8 },
      { key: 'align', label: 'Alignment', kind: 'select', value: 'left', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] },
    ],
    compute: (v) => {
      const rows = csvRows(required(v, 'text', 'CSV'));
      if (!rows.length) throw new Error('Add at least one row.');
      const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => (row[i] ?? '').length)));
      const right = text(v, 'align') === 'right';
      return rows.map((row) => widths.map((width, i) => {
        const cell = row[i] ?? '';
        return right ? cell.padStart(width) : cell.padEnd(width);
      }).join('  ').trimEnd()).join('\n');
    },
  },
  'tsv-to-json': {
    fields: [{ key: 'text', label: 'TSV', kind: 'textarea', value: 'name\tqty\nPen\t2', rows: 8 }],
    compute: (v) => {
      const rows = required(v, 'text', 'TSV').replace(/\r\n?/g, '\n').split('\n').filter(Boolean).map((line) => line.split('\t'));
      if (rows.length < 2) throw new Error('Add a header row and at least one data row.');
      const header = rows[0].map((cell) => cell.trim());
      return JSON.stringify(rows.slice(1).map((row) => Object.fromEntries(header.map((key, i) => [key, row[i] ?? '']))), null, 2);
    },
  },
  'json-to-tsv': {
    fields: [{ key: 'text', label: 'JSON array', kind: 'textarea', value: '[{"name":"Pen","qty":2}]', rows: 8 }],
    compute: (v) => {
      let data: unknown;
      try { data = JSON.parse(required(v, 'text', 'JSON')); } catch { throw new Error('This is not valid JSON.'); }
      if (!Array.isArray(data) || !data.length) throw new Error('Use a JSON array with at least one object.');
      const columns = Object.keys(data[0] as Record<string, unknown>);
      const clean = (value: unknown) => String(value ?? '').replace(/[\t\n\r]+/g, ' ');
      return [columns.join('\t'), ...data.map((item) => columns.map((key) => clean((item as Record<string, unknown>)[key])).join('\t'))].join('\n');
    },
  },
  'html-to-plain-text': {
    fields: [{ key: 'text', label: 'HTML', kind: 'textarea', value: '<h1>Title</h1><p>Hello <b>world</b></p>', rows: 8 }],
    compute: (v) => {
      const source = required(v, 'text', 'HTML')
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|h[1-6]|li|tr|section|article)>/gi, '\n\n')
        .replace(/<li[^>]*>/gi, '- ')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      return source.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    },
  },
  'csv-column-picker': {
    fields: [
      { key: 'text', label: 'CSV', kind: 'textarea', value: 'name,qty,price\nPen,2,10', rows: 8 },
      { key: 'mode', label: 'Mode', kind: 'select', value: 'keep', options: [{ value: 'keep', label: 'Keep these columns' }, { value: 'drop', label: 'Drop these columns' }] },
      { key: 'columns', label: 'Column names', kind: 'text', value: 'name,price' },
    ],
    compute: (v) => {
      const rows = csvRows(required(v, 'text', 'CSV'));
      if (rows.length < 2) throw new Error('Add a header row and at least one data row.');
      const header = rows[0].map((cell) => cell.trim());
      const wanted = list(required(v, 'columns', 'column names')).map((name) => name.toLowerCase());
      const unknown = wanted.filter((name) => !header.some((cell) => cell.toLowerCase() === name));
      if (unknown.length) throw new Error(`These columns are not in the CSV: ${unknown.join(', ')}.`);
      const keep = text(v, 'mode') === 'keep';
      const indexes = header.map((cell, i) => ({ cell, i })).filter(({ cell }) => wanted.includes(cell.toLowerCase()) === keep).map(({ i }) => i);
      if (!indexes.length) throw new Error('That choice would remove every column.');
      return toCsv(rows.map((row) => indexes.map((i) => row[i] ?? '')));
    },
  },
  'gpa-from-credits': {
    fields: [{ key: 'text', label: 'Courses (credits, grade point)', kind: 'textarea', value: '3, 9\n4, 8', rows: 6 }],
    compute: (v) => {
      const rows = required(v, 'text', 'course rows').split('\n').map((line) => line.trim()).filter(Boolean);
      let credits = 0;
      let points = 0;
      rows.forEach((line, i) => {
        const [credit, grade] = line.split(/[,;]/).map((item) => Number(item.trim()));
        if (!Number.isFinite(credit) || !Number.isFinite(grade) || credit <= 0) throw new Error(`Line ${i + 1} needs credits and a grade point.`);
        credits += credit;
        points += credit * grade;
      });
      return [`GPA: ${round(points / credits, 2)}`, `Credits: ${fmt(credits, 1)}`, `Grade points earned: ${fmt(points, 1)}`].join('\n');
    },
  },
  'grade-scale-converter': {
    fields: [
      { key: 'text', label: 'Percentage or letter', kind: 'text', value: '85' },
      { key: 'direction', label: 'Direction', kind: 'select', value: 'to-letter', options: [{ value: 'to-letter', label: 'Percentage to letter' }, { value: 'to-percent', label: 'Letter to percentage' }] },
    ],
    compute: (v) => {
      const scale: [string, number, number][] = [['A', 90, 4], ['B', 80, 3], ['C', 70, 2], ['D', 60, 1], ['F', 0, 0]];
      if (text(v, 'direction') === 'to-percent') {
        const letter = required(v, 'text', 'a letter grade').toUpperCase().replace(/[+-]/g, '');
        const row = scale.find(([name]) => name === letter);
        if (!row) throw new Error('Use A, B, C, D or F.');
        return `Letter ${row[0]}: ${row[1]}% and up, grade point ${row[2]}.`;
      }
      const percent = num(v, 'text', 'Percentage', { min: 0, max: 100 });
      const row = scale.find(([, floor]) => percent >= floor) ?? scale[scale.length - 1];
      return [`Letter: ${row[0]}`, `Grade point: ${row[2]}`, `Percentage: ${round(percent, 2)}%`].join('\n');
    },
  },
  'cgpa-to-percentage': {
    fields: [
      { key: 'cgpa', label: 'CGPA', kind: 'number', value: '8.2', min: 0 },
      { key: 'factor', label: 'Multiplier', kind: 'number', value: '9.5', min: 0.1 },
    ],
    compute: (v) => {
      const cgpa = num(v, 'cgpa', 'CGPA', { min: 0 });
      const factor = num(v, 'factor', 'Multiplier', { min: 0.01 });
      return `Percentage: ${round(cgpa * factor, 2)}%\nCGPA ${cgpa} × ${factor}`;
    },
  },
  'percentage-to-cgpa': {
    fields: [
      { key: 'percent', label: 'Percentage', kind: 'number', value: '77.9', min: 0, max: 100 },
      { key: 'factor', label: 'Multiplier', kind: 'number', value: '9.5', min: 0.1 },
    ],
    compute: (v) => {
      const percent = num(v, 'percent', 'Percentage', { min: 0, max: 100 });
      const factor = num(v, 'factor', 'Multiplier', { min: 0.01 });
      return `CGPA: ${round(percent / factor, 2)}\n${percent}% ÷ ${factor}`;
    },
  },
  'attendance-percentage': {
    fields: [
      { key: 'attended', label: 'Classes attended', kind: 'number', value: '72', min: 0 },
      { key: 'total', label: 'Classes held', kind: 'number', value: '90', min: 1 },
      { key: 'required', label: 'Required percentage', kind: 'number', value: '75', min: 0, max: 100 },
    ],
    compute: (v) => {
      const attended = num(v, 'attended', 'Classes attended', { min: 0 });
      const total = num(v, 'total', 'Classes held', { min: 1 });
      const required = num(v, 'required', 'Required percentage', { min: 0, max: 100 });
      if (attended > total) throw new Error('Attended classes cannot be more than classes held.');
      const percent = (attended / total) * 100;
      const canMiss = Math.max(0, Math.floor((attended * 100) / required) - total);
      return [
        `Attendance: ${round(percent, 2)}%`,
        percent >= required ? `Above the ${required}% requirement.` : `Below the ${required}% requirement by ${round(required - percent, 2)} points.`,
        `You can miss ${canMiss} more class${canMiss === 1 ? '' : 'es'}.`,
      ].join('\n');
    },
  },
  'classes-to-reach-attendance': {
    fields: [
      { key: 'attended', label: 'Classes attended', kind: 'number', value: '60', min: 0 },
      { key: 'total', label: 'Classes held', kind: 'number', value: '90', min: 1 },
      { key: 'required', label: 'Target percentage', kind: 'number', value: '75', min: 1, max: 100 },
    ],
    compute: (v) => {
      const attended = num(v, 'attended', 'Classes attended', { min: 0 });
      const total = num(v, 'total', 'Classes held', { min: 1 });
      const required = num(v, 'required', 'Target percentage', { min: 1, max: 100 });
      if (attended > total) throw new Error('Attended classes cannot be more than classes held.');
      if ((attended / total) * 100 >= required) return `Already at ${round((attended / total) * 100, 2)}%, above the ${required}% target.`;
      for (let extra = 1; extra <= 10000; extra += 1) {
        if (((attended + extra) / (total + extra)) * 100 >= required) return `Attend ${extra} classes in a row to reach ${required}%.\nNew attendance: ${round(((attended + extra) / (total + extra)) * 100, 2)}%`;
      }
      throw new Error('That target cannot be reached by attending more classes.');
    },
  },
  'marks-needed-to-pass': {
    fields: [
      { key: 'current', label: 'Marks so far', kind: 'number', value: '35', min: 0 },
      { key: 'currentMax', label: 'Maximum so far', kind: 'number', value: '50', min: 1 },
      { key: 'finalMax', label: 'Final exam maximum', kind: 'number', value: '50', min: 1 },
      { key: 'pass', label: 'Pass percentage', kind: 'number', value: '40', min: 0, max: 100 },
    ],
    compute: (v) => {
      const current = num(v, 'current', 'Marks so far', { min: 0 });
      const currentMax = num(v, 'currentMax', 'Maximum so far', { min: 1 });
      const finalMax = num(v, 'finalMax', 'Final exam maximum', { min: 1 });
      const pass = num(v, 'pass', 'Pass percentage', { min: 0, max: 100 });
      if (current > currentMax) throw new Error('Marks so far cannot be more than the maximum.');
      const needed = (pass / 100) * (currentMax + finalMax) - current;
      if (needed <= 0) return `You have already passed with ${round((current / (currentMax + finalMax)) * 100, 2)}%.`;
      if (needed > finalMax) return `Passing is not possible: you need ${round(needed, 2)} of ${finalMax} marks.`;
      return `You need ${round(needed, 2)} of ${finalMax} in the final exam.\nThat is ${round((needed / finalMax) * 100, 2)}% in the final.`;
    },
  },
  'final-score-needed': {
    fields: [
      { key: 'current', label: 'Current percentage', kind: 'number', value: '72', min: 0, max: 100 },
      { key: 'weight', label: 'Final exam weight (%)', kind: 'number', value: '40', min: 1, max: 100 },
      { key: 'target', label: 'Target overall (%)', kind: 'number', value: '80', min: 0, max: 100 },
    ],
    compute: (v) => {
      const current = num(v, 'current', 'Current percentage', { min: 0, max: 100 });
      const weight = num(v, 'weight', 'Final exam weight', { min: 1, max: 100 });
      const target = num(v, 'target', 'Target overall', { min: 0, max: 100 });
      const needed = (target - current * (1 - weight / 100)) / (weight / 100);
      if (needed > 100) return `The target is out of reach. You would need ${round(needed, 2)}% in the final exam.`;
      if (needed <= 0) return `You have already reached the target. The final exam cannot lower it below ${round(current * (1 - weight / 100), 2)}%.`;
      return `You need ${round(needed, 2)}% in the final exam.\nBest possible overall: ${round(current * (1 - weight / 100) + weight, 2)}%.`;
    },
  },
  'exam-percentage': {
    fields: [
      { key: 'scored', label: 'Marks scored', kind: 'number', value: '68', min: 0 },
      { key: 'max', label: 'Maximum marks', kind: 'number', value: '80', min: 1 },
    ],
    compute: (v) => {
      const scored = num(v, 'scored', 'Marks scored', { min: 0 });
      const max = num(v, 'max', 'Maximum marks', { min: 1 });
      if (scored > max) throw new Error('Marks scored cannot be more than the maximum.');
      const percent = (scored / max) * 100;
      const band = percent >= 90 ? 'A' : percent >= 80 ? 'B' : percent >= 70 ? 'C' : percent >= 60 ? 'D' : 'F';
      return `Percentage: ${round(percent, 2)}%\nGrade band: ${band}\nMarks: ${scored} of ${max}`;
    },
  },
  'percentile-calculator': {
    fields: [
      { key: 'rank', label: 'Your rank', kind: 'number', value: '250', min: 1 },
      { key: 'total', label: 'Total candidates', kind: 'number', value: '10000', min: 1 },
    ],
    compute: (v) => {
      const rank = num(v, 'rank', 'Your rank', { min: 1 });
      const total = num(v, 'total', 'Total candidates', { min: 1 });
      if (rank > total) throw new Error('Rank cannot be more than the total candidates.');
      const percentile = ((total - rank) / total) * 100;
      return [`Percentile: ${round(percentile, 2)}`, `You are ahead of ${fmt(total - rank, 0)} of ${fmt(total, 0)} candidates.`].join('\n');
    },
  },
  'z-score-calculator': {
    fields: [
      { key: 'score', label: 'Score', kind: 'number', value: '85' },
      { key: 'mean', label: 'Mean', kind: 'number', value: '70' },
      { key: 'sd', label: 'Standard deviation', kind: 'number', value: '10', min: 0.0001 },
    ],
    compute: (v) => {
      const score = num(v, 'score', 'Score');
      const mean = num(v, 'mean', 'Mean');
      const sd = num(v, 'sd', 'Standard deviation', { min: 0.0001 });
      const z = (score - mean) / sd;
      return [`Z-score: ${round(z, 3)}`, z > 0 ? 'Above the mean.' : z < 0 ? 'Below the mean.' : 'Exactly at the mean.', `About ${round(50 + z * 34, 1)}% of a normal group score lower.`].join('\n');
    },
  },
  'study-hours-planner': {
    fields: [
      { key: 'text', label: 'Subjects (name, weight)', kind: 'textarea', value: 'Maths, 3\nHistory, 1', rows: 6 },
      { key: 'hours', label: 'Total hours', kind: 'number', value: '8', min: 0.5 },
    ],
    compute: (v) => {
      const hours = num(v, 'hours', 'Total hours', { min: 0.1 });
      const rows = required(v, 'text', 'subject rows').split('\n').map((line) => line.trim()).filter(Boolean).map((line, i) => {
        const [name, weight] = line.split(/[,;]/);
        const value = Number((weight ?? '').trim());
        if (!name?.trim() || !Number.isFinite(value) || value <= 0) throw new Error(`Line ${i + 1} needs a subject and a weight above zero.`);
        return { name: name.trim(), weight: value };
      });
      const total = rows.reduce((sum, row) => sum + row.weight, 0);
      return rows.map((row) => `${row.name}: ${round((row.weight / total) * hours, 1)} hours`).join('\n') + `\n\nTotal: ${fmt(hours, 1)} hours`;
    },
  },
  'reading-time-calculator': {
    fields: [
      { key: 'text', label: 'Text or word count', kind: 'textarea', value: 'NOVA Tools gives you free browser tools for text, files and numbers.', rows: 5 },
      { key: 'wpm', label: 'Reading speed (words per minute)', kind: 'number', value: '200', min: 1 },
    ],
    compute: (v) => {
      const source = required(v, 'text', 'text or a word count');
      const wpm = num(v, 'wpm', 'Reading speed', { min: 1 });
      const words = /^\d+$/.test(source.trim()) ? Number(source.trim()) : source.trim().split(/\s+/).length;
      const seconds = Math.round((words / wpm) * 60);
      return [`Words: ${fmt(words, 0)}`, `Reading time: ${Math.floor(seconds / 60)} min ${seconds % 60} s`, `At ${wpm} words per minute.`].join('\n');
    },
  },
  'semester-gpa-projection': {
    fields: [
      { key: 'cgpa', label: 'Current CGPA', kind: 'number', value: '7.8', min: 0 },
      { key: 'credits', label: 'Credits earned', kind: 'number', value: '90', min: 1 },
      { key: 'next', label: 'Next semester credits', kind: 'number', value: '20', min: 1 },
      { key: 'target', label: 'Target CGPA', kind: 'number', value: '8', min: 0 },
    ],
    compute: (v) => {
      const cgpa = num(v, 'cgpa', 'Current CGPA', { min: 0 });
      const credits = num(v, 'credits', 'Credits earned', { min: 1 });
      const next = num(v, 'next', 'Next semester credits', { min: 1 });
      const target = num(v, 'target', 'Target CGPA', { min: 0 });
      const needed = (target * (credits + next) - cgpa * credits) / next;
      if (needed > 10) return `The target is out of reach. You would need a GPA of ${round(needed, 2)} next semester.`;
      if (needed <= 0) return `You have already passed the target. Any GPA next semester keeps you above ${target}.`;
      return `You need a GPA of ${round(needed, 2)} next semester.\nThat is ${round(needed * 10, 1)}% on a 10-point scale.`;
    },
  },
  'quiz-average-calculator': {
    fields: [{ key: 'text', label: 'Quiz scores', kind: 'textarea', value: '8, 9, 7, 10', rows: 5 }],
    compute: (v) => {
      const scores = list(required(v, 'text', 'quiz scores')).map((item) => Number(item));
      if (scores.some((score) => !Number.isFinite(score))) throw new Error('Every score must be a number.');
      const total = scores.reduce((sum, score) => sum + score, 0);
      const best = Math.max(...scores);
      const worst = Math.min(...scores);
      return [`Average: ${round(total / scores.length, 2)}`, `Best: ${best}`, `Worst: ${worst}`, `Spread: ${round(best - worst, 2)}`, `Quizzes: ${scores.length}`].join('\n');
    },
  },
  'time-per-question-planner': {
    fields: [
      { key: 'minutes', label: 'Exam minutes', kind: 'number', value: '180', min: 1 },
      { key: 'questions', label: 'Questions', kind: 'number', value: '60', min: 1 },
      { key: 'reading', label: 'Reading time to reserve (minutes)', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const minutes = num(v, 'minutes', 'Exam minutes', { min: 1 });
      const questions = num(v, 'questions', 'Questions', { min: 1 });
      const reading = num(v, 'reading', 'Reading time', { min: 0 });
      if (reading >= minutes) throw new Error('Reading time must be less than the exam time.');
      const perQuestion = ((minutes - reading) * 60) / questions;
      return [
        `Time per question: ${Math.floor(perQuestion / 60)} min ${Math.round(perQuestion % 60)} s`,
        `Working time: ${minutes - reading} minutes for ${questions} questions`,
        `Checkpoint every 10 questions: ${round(((minutes - reading) / questions) * 10, 1)} minutes`,
      ].join('\n');
    },
  },
  'grade-curve-calculator': {
    fields: [
      { key: 'text', label: 'Scores', kind: 'textarea', value: '40, 60, 80', rows: 5 },
      { key: 'mode', label: 'Curve', kind: 'select', value: 'flat', options: [{ value: 'flat', label: 'Flat points' }, { value: 'sqrt', label: 'Square root' }] },
      { key: 'points', label: 'Flat points', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const scores = list(required(v, 'text', 'scores')).map((item) => Number(item));
      if (scores.some((score) => !Number.isFinite(score) || score < 0)) throw new Error('Every score must be zero or more.');
      const points = num(v, 'points', 'Flat points', { min: 0 });
      const curved = scores.map((score) => Math.min(100, text(v, 'mode') === 'sqrt' ? Math.sqrt(score) * 10 : score + points));
      const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
      return [
        `Curved scores: ${curved.map((score) => round(score, 1)).join(', ')}`,
        `Old average: ${round(average(scores), 2)}`,
        `New average: ${round(average(curved), 2)}`,
      ].join('\n');
    },
  },
  'weighted-average-marks': {
    fields: [{ key: 'text', label: 'Assessments (marks, weight)', kind: 'textarea', value: '80, 30\n60, 20', rows: 6 }],
    compute: (v) => {
      const rows = required(v, 'text', 'assessment rows').split('\n').map((line) => line.trim()).filter(Boolean).map((line, i) => {
        const [marks, weight] = line.split(/[,;]/).map((item) => Number(item.trim()));
        if (!Number.isFinite(marks) || !Number.isFinite(weight) || weight <= 0) throw new Error(`Line ${i + 1} needs marks and a weight above zero.`);
        return { marks, weight };
      });
      const weight = rows.reduce((sum, row) => sum + row.weight, 0);
      const weighted = rows.reduce((sum, row) => sum + row.marks * row.weight, 0) / weight;
      return [
        `Weighted average: ${round(weighted, 2)}`,
        `Total weight: ${fmt(weight, 1)}`,
        Math.abs(weight - 100) < 0.01 ? 'Weights add up to 100.' : `Note: the weights add up to ${fmt(weight, 1)}, not 100.`,
      ].join('\n');
    },
  },
  'marks-improvement-needed': {
    fields: [
      { key: 'scored', label: 'Marks scored', kind: 'number', value: '68', min: 0 },
      { key: 'max', label: 'Maximum marks', kind: 'number', value: '80', min: 1 },
      { key: 'target', label: 'Target percentage', kind: 'number', value: '90', min: 0, max: 100 },
    ],
    compute: (v) => {
      const scored = num(v, 'scored', 'Marks scored', { min: 0 });
      const max = num(v, 'max', 'Maximum marks', { min: 1 });
      const target = num(v, 'target', 'Target percentage', { min: 0, max: 100 });
      if (scored > max) throw new Error('Marks scored cannot be more than the maximum.');
      const needed = Math.ceil((target / 100) * max - scored);
      if (needed <= 0) return `You are already at or above ${target}%.`;
      return `You need ${needed} more mark${needed === 1 ? '' : 's'} for ${target}%.\nCurrent: ${round((scored / max) * 100, 2)}%`;
    },
  },
  'attendance-bunk-budget': {
    fields: [
      { key: 'attended', label: 'Classes attended', kind: 'number', value: '80', min: 0 },
      { key: 'total', label: 'Classes held', kind: 'number', value: '100', min: 1 },
      { key: 'required', label: 'Required percentage', kind: 'number', value: '75', min: 1, max: 100 },
      { key: 'future', label: 'Future classes', kind: 'number', value: '10', min: 1 },
    ],
    compute: (v) => {
      const attended = num(v, 'attended', 'Classes attended', { min: 0 });
      const total = num(v, 'total', 'Classes held', { min: 1 });
      const required = num(v, 'required', 'Required percentage', { min: 1, max: 100 });
      const future = num(v, 'future', 'Future classes', { min: 1 });
      if (attended > total) throw new Error('Attended classes cannot be more than classes held.');
      let best = 0;
      for (let miss = 0; miss <= future; miss += 1) {
        if (((attended + future - miss) / (total + future)) * 100 >= required) best = miss;
      }
      return [
        `You can miss ${best} of the next ${future} classes.`,
        `Attendance then: ${round(((attended + future - best) / (total + future)) * 100, 2)}%`,
        best === 0 ? 'Attend every class to keep the requirement.' : `Attend at least ${future - best} of the next ${future}.`,
      ].join('\n');
    },
  },
  'exam-countdown-days': {
    fields: [
      { key: 'date', label: 'Exam date', kind: 'date', value: '2027-03-01' },
      { key: 'hours', label: 'Study hours per day', kind: 'number', value: '3', min: 0 },
    ],
    compute: (v) => {
      const raw = required(v, 'date', 'an exam date');
      const target = new Date(`${raw}T00:00:00`);
      if (Number.isNaN(target.getTime())) throw new Error('Enter a valid date.');
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const days = Math.round((target.getTime() - today.getTime()) / 86400000);
      if (days < 0) return `That date was ${Math.abs(days)} days ago.`;
      const hours = num(v, 'hours', 'Study hours', { min: 0 });
      return [
        `${days} days left`,
        `${Math.floor(days / 7)} weeks and ${days % 7} days`,
        `Study hours at ${hours} a day: ${fmt(days * hours, 0)}`,
      ].join('\n');
    },
  },
  'credits-to-graduation': {
    fields: [
      { key: 'earned', label: 'Credits earned', kind: 'number', value: '90', min: 0 },
      { key: 'required', label: 'Credits required', kind: 'number', value: '160', min: 1 },
      { key: 'perSemester', label: 'Credits per semester', kind: 'number', value: '20', min: 1 },
    ],
    compute: (v) => {
      const earned = num(v, 'earned', 'Credits earned', { min: 0 });
      const required = num(v, 'required', 'Credits required', { min: 1 });
      const perSemester = num(v, 'perSemester', 'Credits per semester', { min: 1 });
      if (earned >= required) return `You have all ${required} credits.`;
      const left = required - earned;
      return [
        `${Math.ceil(left / perSemester)} more semesters`,
        `${left} credits left`,
        `At ${perSemester} credits a semester.`,
      ].join('\n');
    },
  },
  'subject-grade-averager': {
    fields: [{ key: 'text', label: 'Letter grades', kind: 'textarea', value: 'A\nB+\nB', rows: 6 }],
    compute: (v) => {
      const points: Record<string, number> = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, F: 0 };
      const grades = required(v, 'text', 'letter grades').split(/[\n,;]+/).map((item) => item.trim().toUpperCase()).filter(Boolean);
      const values = grades.map((grade) => {
        const value = points[grade];
        if (value === undefined) throw new Error(`Unknown grade: ${grade}`);
        return value;
      });
      const average = values.reduce((sum, value) => sum + value, 0) / values.length;
      const nearest = Object.entries(points).reduce((best, [grade, value]) => Math.abs(value - average) < Math.abs(best[1] - average) ? [grade, value] : best, ['A', 4]);
      return [`Average grade point: ${round(average, 2)}`, `Nearest grade: ${nearest[0]}`, `Subjects: ${grades.length}`].join('\n');
    },
  },
  'test-score-calculator': {
    fields: [
      { key: 'correct', label: 'Correct answers', kind: 'number', value: '45', min: 0 },
      { key: 'wrong', label: 'Wrong answers', kind: 'number', value: '10', min: 0 },
      { key: 'total', label: 'Total questions', kind: 'number', value: '60', min: 1 },
      { key: 'penalty', label: 'Penalty per wrong answer', kind: 'number', value: '0.25', min: 0 },
    ],
    compute: (v) => {
      const correct = num(v, 'correct', 'Correct answers', { min: 0 });
      const wrong = num(v, 'wrong', 'Wrong answers', { min: 0 });
      const total = num(v, 'total', 'Total questions', { min: 1 });
      const penalty = num(v, 'penalty', 'Penalty', { min: 0 });
      if (correct + wrong > total) throw new Error('Correct and wrong answers add up to more than the total.');
      const net = correct - wrong * penalty;
      return [
        `Net marks: ${round(net, 2)} of ${total}`,
        `Percentage: ${round((net / total) * 100, 2)}%`,
        `Unanswered: ${total - correct - wrong}`,
      ].join('\n');
    },
  },
  'profit-margin-calculator': {
    fields: [
      { key: 'cost', label: 'Cost', kind: 'number', value: '800', min: 0 },
      { key: 'price', label: 'Selling price', kind: 'number', value: '1000', min: 0 },
    ],
    compute: (v) => {
      const cost = num(v, 'cost', 'Cost', { min: 0 });
      const price = num(v, 'price', 'Selling price', { min: 0 });
      if (price === 0) throw new Error('The selling price must be above zero.');
      const profit = price - cost;
      return [
        `Profit: ${money(profit)}`,
        `Margin: ${round((profit / price) * 100, 2)}%`,
        `Markup: ${cost ? round((profit / cost) * 100, 2) : '—'}%`,
      ].join('\n');
    },
  },
  'markup-calculator': {
    fields: [
      { key: 'cost', label: 'Cost', kind: 'number', value: '800', min: 0 },
      { key: 'markup', label: 'Markup (%)', kind: 'number', value: '25', min: 0 },
    ],
    compute: (v) => {
      const cost = num(v, 'cost', 'Cost', { min: 0 });
      const markup = num(v, 'markup', 'Markup', { min: 0 });
      const price = cost * (1 + markup / 100);
      const profit = price - cost;
      return [`Price: ${money(price)}`, `Profit: ${money(profit)}`, `Margin: ${price ? round((profit / price) * 100, 2) : 0}%`].join('\n');
    },
  },
  'target-selling-price': {
    fields: [
      { key: 'cost', label: 'Cost', kind: 'number', value: '800', min: 0 },
      { key: 'margin', label: 'Target margin (%)', kind: 'number', value: '20', min: 0, max: 99.99 },
    ],
    compute: (v) => {
      const cost = num(v, 'cost', 'Cost', { min: 0 });
      const margin = num(v, 'margin', 'Target margin', { min: 0, max: 99.99 });
      const price = cost / (1 - margin / 100);
      return [`Selling price: ${money(price)}`, `Profit: ${money(price - cost)}`, `Margin: ${margin}%`].join('\n');
    },
  },
  'sales-tax-calculator': {
    fields: [
      { key: 'amount', label: 'Amount', kind: 'number', value: '2500', min: 0 },
      { key: 'rate', label: 'Tax rate (%)', kind: 'number', value: '8', min: 0 },
    ],
    compute: (v) => {
      const amount = num(v, 'amount', 'Amount', { min: 0 });
      const rate = num(v, 'rate', 'Tax rate', { min: 0 });
      const tax = amount * (rate / 100);
      return [`Tax: ${money(tax)}`, `Total: ${money(amount + tax)}`, `Rate: ${rate}%`].join('\n');
    },
  },
  'reverse-tax-calculator': {
    fields: [
      { key: 'total', label: 'Total including tax', kind: 'number', value: '2700', min: 0 },
      { key: 'rate', label: 'Tax rate (%)', kind: 'number', value: '8', min: 0 },
    ],
    compute: (v) => {
      const total = num(v, 'total', 'Total', { min: 0 });
      const rate = num(v, 'rate', 'Tax rate', { min: 0 });
      const net = total / (1 + rate / 100);
      return [`Net: ${money(net)}`, `Tax: ${money(total - net)}`, `Rate: ${rate}%`].join('\n');
    },
  },
  'discount-stack-calculator': {
    fields: [
      { key: 'price', label: 'Price', kind: 'number', value: '2000', min: 0 },
      { key: 'discounts', label: 'Discounts (%)', kind: 'text', value: '20, 10' },
    ],
    compute: (v) => {
      const price = num(v, 'price', 'Price', { min: 0 });
      const discounts = list(required(v, 'discounts', 'discounts')).map((item) => Number(item));
      if (discounts.some((item) => !Number.isFinite(item) || item < 0 || item > 100)) throw new Error('Every discount must be between 0 and 100.');
      const final = discounts.reduce((value, discount) => value * (1 - discount / 100), price);
      return [
        `Final price: ${money(final)}`,
        `Saving: ${money(price - final)} (${round(((price - final) / price) * 100, 2)}%)`,
        `Discounts applied in order: ${discounts.join('%, ')}%`,
      ].join('\n');
    },
  },
  'invoice-total-calculator': {
    fields: [
      { key: 'items', label: 'Items (quantity, unit price)', kind: 'textarea', value: '2, 500\n1, 250', rows: 5 },
      { key: 'discount', label: 'Discount (%)', kind: 'number', value: '10', min: 0, max: 100 },
      { key: 'tax', label: 'Tax (%)', kind: 'number', value: '18', min: 0 },
      { key: 'shipping', label: 'Shipping', kind: 'number', value: '50', min: 0 },
    ],
    compute: (v) => {
      const rows = required(v, 'items', 'invoice items').split('\n').map((line) => line.trim()).filter(Boolean).map((line, i) => {
        const [qty, price] = line.split(/[,;]/).map((item) => Number(item.trim()));
        if (!Number.isFinite(qty) || !Number.isFinite(price) || qty <= 0) throw new Error(`Line ${i + 1} needs a quantity and a unit price.`);
        return qty * price;
      });
      const discount = num(v, 'discount', 'Discount', { min: 0, max: 100 });
      const tax = num(v, 'tax', 'Tax', { min: 0 });
      const shipping = num(v, 'shipping', 'Shipping', { min: 0 });
      const subtotal = rows.reduce((sum, value) => sum + value, 0);
      const discountValue = subtotal * (discount / 100);
      const taxValue = (subtotal - discountValue) * (tax / 100);
      return [
        `Subtotal: ${money(subtotal)}`,
        `Discount: ${money(discountValue)}`,
        `Tax: ${money(taxValue)}`,
        `Shipping: ${money(shipping)}`,
        `Total: ${money(subtotal - discountValue + taxValue + shipping)}`,
      ].join('\n');
    },
  },
  'invoice-due-date-calculator': {
    fields: [
      { key: 'date', label: 'Invoice date', kind: 'date', value: '2026-12-01' },
      { key: 'days', label: 'Payment term (days)', kind: 'number', value: '30', min: 0 },
    ],
    compute: (v) => {
      const raw = required(v, 'date', 'an invoice date');
      const start = new Date(`${raw}T00:00:00`);
      if (Number.isNaN(start.getTime())) throw new Error('Enter a valid date.');
      const days = num(v, 'days', 'Payment term', { min: 0 });
      const due = new Date(start.getTime() + days * 86400000);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const left = Math.round((due.getTime() - today.getTime()) / 86400000);
      return [
        `Due date: ${due.toISOString().slice(0, 10)}`,
        left >= 0 ? `${left} days left` : `${Math.abs(left)} days overdue`,
        `Terms: net ${days}`,
      ].join('\n');
    },
  },
  'late-fee-calculator': {
    fields: [
      { key: 'amount', label: 'Amount due', kind: 'number', value: '10000', min: 0 },
      { key: 'rate', label: 'Monthly rate (%)', kind: 'number', value: '2', min: 0 },
      { key: 'days', label: 'Days late', kind: 'number', value: '45', min: 0 },
    ],
    compute: (v) => {
      const amount = num(v, 'amount', 'Amount due', { min: 0 });
      const rate = num(v, 'rate', 'Monthly rate', { min: 0 });
      const days = num(v, 'days', 'Days late', { min: 0 });
      const fee = amount * (rate / 100) * (days / 30);
      return [`Late fee: ${money(fee)}`, `Total due: ${money(amount + fee)}`, `${days} days at ${rate}% a month`].join('\n');
    },
  },
  'commission-calculator': {
    fields: [
      { key: 'sale', label: 'Sale value', kind: 'number', value: '250000', min: 0 },
      { key: 'rate', label: 'Commission (%)', kind: 'number', value: '3', min: 0 },
      { key: 'base', label: 'Base salary', kind: 'number', value: '20000', min: 0 },
    ],
    compute: (v) => {
      const sale = num(v, 'sale', 'Sale value', { min: 0 });
      const rate = num(v, 'rate', 'Commission', { min: 0 });
      const base = num(v, 'base', 'Base salary', { min: 0 });
      const commission = sale * (rate / 100);
      return [`Commission: ${money(commission)}`, `Total pay: ${money(base + commission)}`, `Rate: ${rate}%`].join('\n');
    },
  },
  'salary-hike-calculator': {
    fields: [
      { key: 'salary', label: 'Current annual salary', kind: 'number', value: '600000', min: 0 },
      { key: 'hike', label: 'Hike (%)', kind: 'number', value: '12', min: 0 },
    ],
    compute: (v) => {
      const salary = num(v, 'salary', 'Salary', { min: 0 });
      const hike = num(v, 'hike', 'Hike', { min: 0 });
      const increase = salary * (hike / 100);
      return [`New salary: ${money(salary + increase)}`, `Monthly: ${money((salary + increase) / 12)}`, `Increase: ${money(increase)}`].join('\n');
    },
  },
  'payroll-deduction-calculator': {
    fields: [
      { key: 'gross', label: 'Gross monthly pay', kind: 'number', value: '60000', min: 0 },
      { key: 'pension', label: 'Pension (%)', kind: 'number', value: '12', min: 0, max: 100 },
      { key: 'tax', label: 'Tax on the rest (%)', kind: 'number', value: '10', min: 0, max: 100 },
    ],
    compute: (v) => {
      const gross = num(v, 'gross', 'Gross pay', { min: 0 });
      const pension = num(v, 'pension', 'Pension', { min: 0, max: 100 });
      const tax = num(v, 'tax', 'Tax', { min: 0, max: 100 });
      const pensionValue = gross * (pension / 100);
      const taxValue = (gross - pensionValue) * (tax / 100);
      return [
        `Pension: ${money(pensionValue)}`,
        `Tax: ${money(taxValue)}`,
        `Take home: ${money(gross - pensionValue - taxValue)}`,
      ].join('\n');
    },
  },
  'straight-line-depreciation': {
    fields: [
      { key: 'cost', label: 'Asset cost', kind: 'number', value: '100000', min: 0 },
      { key: 'salvage', label: 'Salvage value', kind: 'number', value: '10000', min: 0 },
      { key: 'years', label: 'Useful life (years)', kind: 'number', value: '5', min: 1 },
    ],
    compute: (v) => {
      const cost = num(v, 'cost', 'Cost', { min: 0 });
      const salvage = num(v, 'salvage', 'Salvage value', { min: 0 });
      const years = num(v, 'years', 'Useful life', { min: 1 });
      if (salvage > cost) throw new Error('The salvage value cannot be more than the cost.');
      const yearly = (cost - salvage) / years;
      return [
        `Yearly charge: ${money(yearly)}`,
        `Book value after 1 year: ${money(cost - yearly)}`,
        `Book value after ${years} years: ${money(salvage)}`,
      ].join('\n');
    },
  },
  'declining-balance-depreciation': {
    fields: [
      { key: 'cost', label: 'Asset cost', kind: 'number', value: '100000', min: 0 },
      { key: 'rate', label: 'Rate per year (%)', kind: 'number', value: '20', min: 0, max: 100 },
      { key: 'years', label: 'Years', kind: 'number', value: '3', min: 1, max: 50 },
    ],
    compute: (v) => {
      const cost = num(v, 'cost', 'Cost', { min: 0 });
      const rate = num(v, 'rate', 'Rate', { min: 0, max: 100 });
      const years = num(v, 'years', 'Years', { min: 1, max: 50 });
      let book = cost;
      const rows: string[] = [];
      for (let year = 1; year <= years; year += 1) {
        const charge = book * (rate / 100);
        book -= charge;
        rows.push(`Year ${year}: charge ${money(charge)}, book value ${money(book)}`);
      }
      return rows.join('\n');
    },
  },
  'loan-payment-summary': {
    fields: [
      { key: 'amount', label: 'Loan amount', kind: 'number', value: '500000', min: 1 },
      { key: 'rate', label: 'Annual rate (%)', kind: 'number', value: '9', min: 0 },
      { key: 'months', label: 'Months', kind: 'number', value: '60', min: 1 },
    ],
    compute: (v) => {
      const amount = num(v, 'amount', 'Loan amount', { min: 1 });
      const rate = num(v, 'rate', 'Annual rate', { min: 0 });
      const months = num(v, 'months', 'Months', { min: 1 });
      const monthlyRate = rate / 1200;
      const payment = monthlyRate === 0 ? amount / months : (amount * monthlyRate) / (1 - (1 + monthlyRate) ** -months);
      const total = payment * months;
      return [
        `Monthly payment: ${money(payment)}`,
        `Total interest: ${money(total - amount)}`,
        `Total cost: ${money(total)}`,
      ].join('\n');
    },
  },
  'npv-calculator': {
    fields: [
      { key: 'initial', label: 'Initial investment', kind: 'number', value: '-10000' },
      { key: 'flows', label: 'Yearly cash flows', kind: 'text', value: '3000, 4000, 5000' },
      { key: 'rate', label: 'Discount rate (%)', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const initial = num(v, 'initial', 'Initial investment');
      const flows = list(required(v, 'flows', 'cash flows')).map((item) => Number(item));
      if (flows.some((flow) => !Number.isFinite(flow))) throw new Error('Every cash flow must be a number.');
      const rate = num(v, 'rate', 'Discount rate', { min: 0 }) / 100;
      const npv = flows.reduce((sum, flow, i) => sum + flow / (1 + rate) ** (i + 1), initial);
      return [
        `NPV: ${money(npv)}`,
        npv >= 0 ? 'Positive, so the project adds value at this rate.' : 'Negative, so the project loses value at this rate.',
        `Discounted over ${flows.length} years at ${round(rate * 100, 2)}%.`,
      ].join('\n');
    },
  },
  'future-value-calculator': {
    fields: [
      { key: 'amount', label: 'Present amount', kind: 'number', value: '100000', min: 0 },
      { key: 'rate', label: 'Annual rate (%)', kind: 'number', value: '8' },
      { key: 'years', label: 'Years', kind: 'number', value: '10', min: 0 },
      { key: 'periods', label: 'Compounds per year', kind: 'select', value: '1', options: [{ value: '1', label: 'Yearly' }, { value: '12', label: 'Monthly' }, { value: '4', label: 'Quarterly' }] },
    ],
    compute: (v) => {
      const amount = num(v, 'amount', 'Present amount', { min: 0 });
      const rate = num(v, 'rate', 'Annual rate') / 100;
      const years = num(v, 'years', 'Years', { min: 0 });
      const periods = num(v, 'periods', 'Compounds per year', { min: 1 });
      const future = amount * (1 + rate / periods) ** (periods * years);
      return [`Future value: ${money(future)}`, `Interest earned: ${money(future - amount)}`, `Compounded ${periods} time${periods === 1 ? '' : 's'} a year.`].join('\n');
    },
  },
  'present-value-calculator': {
    fields: [
      { key: 'amount', label: 'Future amount', kind: 'number', value: '200000', min: 0 },
      { key: 'rate', label: 'Annual rate (%)', kind: 'number', value: '8' },
      { key: 'years', label: 'Years', kind: 'number', value: '10', min: 0 },
    ],
    compute: (v) => {
      const amount = num(v, 'amount', 'Future amount', { min: 0 });
      const rate = num(v, 'rate', 'Annual rate') / 100;
      const years = num(v, 'years', 'Years', { min: 0 });
      const present = amount / (1 + rate) ** years;
      return [`Present value: ${money(present)}`, `Discount: ${money(amount - present)}`, `At ${round(rate * 100, 2)}% a year.`].join('\n');
    },
  },
  'rental-yield-calculator': {
    fields: [
      { key: 'rent', label: 'Monthly rent', kind: 'number', value: '25000', min: 0 },
      { key: 'value', label: 'Property value', kind: 'number', value: '5000000', min: 1 },
      { key: 'costs', label: 'Yearly costs', kind: 'number', value: '60000', min: 0 },
    ],
    compute: (v) => {
      const rent = num(v, 'rent', 'Monthly rent', { min: 0 });
      const value = num(v, 'value', 'Property value', { min: 1 });
      const costs = num(v, 'costs', 'Yearly costs', { min: 0 });
      const yearly = rent * 12;
      return [
        `Gross yield: ${round((yearly / value) * 100, 2)}%`,
        `Net yield: ${round(((yearly - costs) / value) * 100, 2)}%`,
        `Yearly rent: ${money(yearly)}`,
      ].join('\n');
    },
  },
  'cac-calculator': {
    fields: [
      { key: 'spend', label: 'Marketing spend', kind: 'number', value: '50000', min: 0 },
      { key: 'customers', label: 'New customers', kind: 'number', value: '125', min: 1 },
    ],
    compute: (v) => {
      const spend = num(v, 'spend', 'Spend', { min: 0 });
      const customers = num(v, 'customers', 'New customers', { min: 1 });
      return [`CAC: ${money(spend / customers)} per customer`, `Spend: ${money(spend)}`, `Customers: ${fmt(customers, 0)}`].join('\n');
    },
  },
  'ltv-calculator': {
    fields: [
      { key: 'order', label: 'Average order value', kind: 'number', value: '1200', min: 0 },
      { key: 'orders', label: 'Orders per year', kind: 'number', value: '4', min: 0 },
      { key: 'years', label: 'Years retained', kind: 'number', value: '3', min: 0 },
      { key: 'margin', label: 'Gross margin (%)', kind: 'number', value: '40', min: 0, max: 100 },
    ],
    compute: (v) => {
      const order = num(v, 'order', 'Order value', { min: 0 });
      const orders = num(v, 'orders', 'Orders per year', { min: 0 });
      const years = num(v, 'years', 'Years', { min: 0 });
      const margin = num(v, 'margin', 'Margin', { min: 0, max: 100 });
      const revenue = order * orders * years;
      return [
        `Revenue LTV: ${money(revenue)}`,
        `Margin LTV: ${money(revenue * (margin / 100))}`,
        `Orders in total: ${fmt(orders * years, 0)}`,
      ].join('\n');
    },
  },
  'churn-rate-calculator': {
    fields: [
      { key: 'start', label: 'Customers at the start', kind: 'number', value: '1000', min: 1 },
      { key: 'lost', label: 'Customers lost', kind: 'number', value: '40', min: 0 },
    ],
    compute: (v) => {
      const start = num(v, 'start', 'Customers at the start', { min: 1 });
      const lost = num(v, 'lost', 'Customers lost', { min: 0 });
      if (lost > start) throw new Error('Lost customers cannot be more than the starting count.');
      const churn = (lost / start) * 100;
      return [
        `Churn rate: ${round(churn, 2)}%`,
        churn > 0 ? `Average lifetime: ${round(100 / churn, 1)} months` : 'No churn, so the lifetime is unlimited.',
        `Retention: ${round(100 - churn, 2)}%`,
      ].join('\n');
    },
  },
  'conversion-rate-calculator': {
    fields: [
      { key: 'visitors', label: 'Visitors', kind: 'number', value: '4000', min: 1 },
      { key: 'conversions', label: 'Conversions', kind: 'number', value: '120', min: 0 },
    ],
    compute: (v) => {
      const visitors = num(v, 'visitors', 'Visitors', { min: 1 });
      const conversions = num(v, 'conversions', 'Conversions', { min: 0 });
      if (conversions > visitors) throw new Error('Conversions cannot be more than visitors.');
      const rate = (conversions / visitors) * 100;
      return [
        `Conversion rate: ${round(rate, 2)}%`,
        `One conversion every ${rate > 0 ? round(100 / rate, 1) : '—'} visitors`,
        `Visitors: ${fmt(visitors, 0)}`,
      ].join('\n');
    },
  },
  'roas-calculator': {
    fields: [
      { key: 'spend', label: 'Ad spend', kind: 'number', value: '20000', min: 1 },
      { key: 'revenue', label: 'Revenue', kind: 'number', value: '80000', min: 0 },
      { key: 'margin', label: 'Gross margin (%)', kind: 'number', value: '40', min: 0, max: 100 },
    ],
    compute: (v) => {
      const spend = num(v, 'spend', 'Ad spend', { min: 1 });
      const revenue = num(v, 'revenue', 'Revenue', { min: 0 });
      const margin = num(v, 'margin', 'Margin', { min: 0, max: 100 });
      const roas = revenue / spend;
      const breakEven = margin > 0 ? 100 / margin : Infinity;
      return [
        `ROAS: ${round(roas, 2)}`,
        `Break-even ROAS: ${Number.isFinite(breakEven) ? round(breakEven, 2) : '—'}`,
        `Profit after ad spend: ${money(revenue * (margin / 100) - spend)}`,
      ].join('\n');
    },
  },
  'eoq-calculator': {
    fields: [
      { key: 'demand', label: 'Yearly demand (units)', kind: 'number', value: '12000', min: 1 },
      { key: 'order', label: 'Order cost', kind: 'number', value: '500', min: 0 },
      { key: 'holding', label: 'Holding cost per unit', kind: 'number', value: '30', min: 0.01 },
    ],
    compute: (v) => {
      const demand = num(v, 'demand', 'Demand', { min: 1 });
      const order = num(v, 'order', 'Order cost', { min: 0 });
      const holding = num(v, 'holding', 'Holding cost', { min: 0.01 });
      const eoq = Math.sqrt((2 * demand * order) / holding);
      return [
        `EOQ: ${round(eoq, 2)} units`,
        `Orders a year: ${round(demand / eoq, 1)}`,
        `Order every ${round(365 / (demand / eoq), 1)} days`,
      ].join('\n');
    },
  },
  'reorder-point-calculator': {
    fields: [
      { key: 'demand', label: 'Daily demand', kind: 'number', value: '40', min: 0 },
      { key: 'lead', label: 'Lead time (days)', kind: 'number', value: '7', min: 0 },
      { key: 'safety', label: 'Safety stock', kind: 'number', value: '100', min: 0 },
    ],
    compute: (v) => {
      const demand = num(v, 'demand', 'Daily demand', { min: 0 });
      const lead = num(v, 'lead', 'Lead time', { min: 0 });
      const safety = num(v, 'safety', 'Safety stock', { min: 0 });
      const point = demand * lead + safety;
      return [`Reorder point: ${fmt(point, 0)} units`, `Lead-time demand: ${fmt(demand * lead, 0)}`, `Safety stock: ${fmt(safety, 0)}`].join('\n');
    },
  },
  'inventory-turnover-calculator': {
    fields: [
      { key: 'cogs', label: 'Cost of goods sold', kind: 'number', value: '600000', min: 0 },
      { key: 'inventory', label: 'Average inventory', kind: 'number', value: '100000', min: 1 },
    ],
    compute: (v) => {
      const cogs = num(v, 'cogs', 'Cost of goods sold', { min: 0 });
      const inventory = num(v, 'inventory', 'Average inventory', { min: 1 });
      const turnover = cogs / inventory;
      return [
        `Turnover: ${round(turnover, 2)} times a year`,
        `Days of stock: ${round(365 / turnover, 1)}`,
        `Inventory value: ${money(inventory)}`,
      ].join('\n');
    },
  },
  'cash-runway-calculator': {
    fields: [
      { key: 'cash', label: 'Cash on hand', kind: 'number', value: '1200000', min: 0 },
      { key: 'burn', label: 'Monthly net burn', kind: 'number', value: '150000' },
    ],
    compute: (v) => {
      const cash = num(v, 'cash', 'Cash on hand', { min: 0 });
      const burn = num(v, 'burn', 'Monthly net burn');
      if (burn <= 0) return `Cash: ${money(cash)}\nNo burn, so the runway has no limit.`;
      return [`Runway: ${round(cash / burn, 1)} months`, `Cash: ${money(cash)}`, `Burn: ${money(burn)} a month`].join('\n');
    },
  },
  'price-per-unit-comparator': {
    fields: [
      { key: 'priceA', label: 'Pack A price', kind: 'number', value: '250', min: 0 },
      { key: 'sizeA', label: 'Pack A size', kind: 'number', value: '1', min: 0.0001 },
      { key: 'priceB', label: 'Pack B price', kind: 'number', value: '400', min: 0 },
      { key: 'sizeB', label: 'Pack B size', kind: 'number', value: '1.8', min: 0.0001 },
    ],
    compute: (v) => {
      const priceA = num(v, 'priceA', 'Pack A price', { min: 0 });
      const sizeA = num(v, 'sizeA', 'Pack A size', { min: 0.0001 });
      const priceB = num(v, 'priceB', 'Pack B price', { min: 0 });
      const sizeB = num(v, 'sizeB', 'Pack B size', { min: 0.0001 });
      const unitA = priceA / sizeA;
      const unitB = priceB / sizeB;
      const cheaper = unitA < unitB ? 'A' : unitB < unitA ? 'B' : 'both';
      const difference = Math.abs(unitA - unitB) / Math.max(unitA, unitB) * 100;
      return [
        `Pack A: ${money(unitA)} per unit`,
        `Pack B: ${money(unitB)} per unit`,
        cheaper === 'both' ? 'Both packs cost the same per unit.' : `Pack ${cheaper} is ${round(difference, 1)}% cheaper per unit.`,
      ].join('\n');
    },
  },
};

/* ------------------------------ PDF operations ------------------------------ */

export interface StampOptions {
  mode: 'number' | 'bates';
  position?: string;
  start: number;
  size: number;
  style?: string;
  prefix?: string;
  suffix?: string;
  digits?: number;
}

/** Draws page numbers or Bates stamps on a PDF and returns the new bytes. */
export async function stampPdf(bytes: ArrayBuffer, options: StampOptions): Promise<Uint8Array & { pages: number }> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  if (!pages.length) throw new Error('This PDF has no pages.');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.max(6, Math.min(48, options.size || 11));
  const start = Number.isFinite(options.start) ? options.start : 1;
  const digits = Math.max(1, Math.min(12, options.digits || 6));
  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    const label = options.mode === 'bates'
      ? `${options.prefix ?? ''}${pad(start + i, digits)}${options.suffix ?? ''}`
      : options.style === 'number' ? String(start + i)
        : options.style === 'page' ? `Page ${start + i}`
          : `Page ${start + i} of ${pages.length}`;
    const textWidth = font.widthOfTextAtSize(label, size);
    const position = options.mode === 'bates' ? 'bottom-right' : options.position ?? 'bottom-center';
    const x = position.endsWith('left') ? 36 : position.endsWith('right') ? width - textWidth - 36 : (width - textWidth) / 2;
    const y = position.startsWith('top') ? height - size - 24 : 24;
    page.drawText(label, { x, y, size, font, color: rgb(0.1, 0.1, 0.1) });
  });
  const saved = await doc.save();
  return Object.assign(saved, { pages: pages.length });
}

/** Reads the page sizes of a PDF in points. */
export async function readPdfPageSizes(bytes: ArrayBuffer): Promise<{ width: number; height: number }[]> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPages().map((page) => page.getSize());
}

/* -------------------------------- file tools -------------------------------- */

export const FILE_SLUGS = new Set([
  'pdf-page-numberer', 'pdf-bates-numberer', 'pdf-page-size-report',
  'image-crop-tool', 'image-dpi-resizer', 'image-format-converter',
]);

interface Download { name: string; url: string; size: number }

const LabFileTool: React.FC<{ slug: string }> = ({ slug }) => {
  const [file, setFile] = useState<File | null>(null);
  const [values, setValues] = useState<Values>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [download, setDownload] = useState<Download | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isPdf = slug.startsWith('pdf-');
  const fields = useMemo(() => {
    if (slug === 'pdf-page-numberer') return [
      { key: 'position', label: 'Position', kind: 'select' as const, value: 'bottom-center', options: PDF_POSITIONS },
      { key: 'start', label: 'First number', kind: 'number' as const, value: '1' },
      { key: 'size', label: 'Font size', kind: 'number' as const, value: '11' },
      { key: 'style', label: 'Label style', kind: 'select' as const, value: 'page-of', options: [{ value: 'number', label: '1' }, { value: 'page', label: 'Page 1' }, { value: 'page-of', label: 'Page 1 of 12' }] },
    ];
    if (slug === 'pdf-bates-numberer') return [
      { key: 'prefix', label: 'Prefix', kind: 'text' as const, value: 'CASE-' },
      { key: 'suffix', label: 'Suffix', kind: 'text' as const, value: '' },
      { key: 'start', label: 'First number', kind: 'number' as const, value: '1' },
      { key: 'digits', label: 'Digit width', kind: 'number' as const, value: '6' },
    ];
    if (slug === 'image-crop-tool') return [
      { key: 'x', label: 'Left (px)', kind: 'number' as const, value: '0' },
      { key: 'y', label: 'Top (px)', kind: 'number' as const, value: '0' },
      { key: 'width', label: 'Width (px)', kind: 'number' as const, value: '600' },
      { key: 'height', label: 'Height (px)', kind: 'number' as const, value: '400' },
      { key: 'format', label: 'Output format', kind: 'select' as const, value: 'image/png', options: [{ value: 'image/png', label: 'PNG (keeps transparency)' }, { value: 'image/jpeg', label: 'JPEG (smaller, no transparency)' }, { value: 'image/webp', label: 'WebP' }] },
      { key: 'quality', label: 'Quality (JPEG and WebP)', kind: 'number' as const, value: '90' },
    ];
    if (slug === 'image-dpi-resizer') return [
      { key: 'inches', label: 'Print width (inches)', kind: 'number' as const, value: '6' },
      { key: 'dpi', label: 'DPI', kind: 'number' as const, value: '300' },
    ];
    if (slug === 'image-format-converter') return [
      { key: 'format', label: 'Output format', kind: 'select' as const, value: 'image/jpeg', options: [{ value: 'image/jpeg', label: 'JPEG' }, { value: 'image/png', label: 'PNG' }, { value: 'image/webp', label: 'WebP' }] },
      { key: 'quality', label: 'Quality (JPEG and WebP)', kind: 'number' as const, value: '85' },
    ];
    return [];
  }, [slug]);

  const current = (key: string) => values[key] ?? fields.find((field) => field.key === key)?.value ?? '';

  const reset = () => {
    setValues({});
    setMessage('');
    setError('');
    setDownload((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return null;
    });
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  // Release the result preview when the tool closes.
  useEffect(() => () => {
    setDownload((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return null;
    });
  }, []);

  const pick = (next: File | null) => {
    setDownload(null);
    setMessage('');
    setError('');
    if (!next) { setFile(null); return; }
    if (next.size > 50 * 1024 * 1024) { setError('Use a file smaller than 50 MB.'); setFile(null); return; }
    const okType = isPdf ? next.type === 'application/pdf' || next.name.toLowerCase().endsWith('.pdf') : next.type.startsWith('image/');
    if (!okType) { setError(isPdf ? 'Choose a PDF file.' : 'Choose a PNG, JPEG or WebP image.'); setFile(null); return; }
    setFile(next);
  };

  const save = (blob: Blob, name: string) => {
    setDownload((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return { name, url: URL.createObjectURL(blob), size: blob.size };
    });
  };

  const run = async () => {
    if (!file) { setError('Choose a file first.'); return; }
    setBusy(true);
    setError('');
    setMessage('');
    setDownload(null);
    try {
      const bytes = await file.arrayBuffer();
      if (isPdf) {
        if (slug === 'pdf-page-size-report') {
          const sizes = await readPdfPageSizes(bytes);
          const rows = sizes.map((size, i) => `Page ${i + 1}: ${round((size.width * 25.4) / 72, 1)} × ${round((size.height * 25.4) / 72, 1)} mm, ${size.width > size.height ? 'landscape' : 'portrait'}, ${paperName((size.width * 25.4) / 72, (size.height * 25.4) / 72)}`);
          setMessage([`${sizes.length} pages`, '', ...rows].join('\n'));
        } else {
          const out = await stampPdf(bytes, {
            mode: slug === 'pdf-bates-numberer' ? 'bates' : 'number',
            position: current('position'),
            start: Number(current('start')) || 1,
            size: Number(current('size')) || 11,
            style: current('style'),
            prefix: current('prefix'),
            suffix: current('suffix'),
            digits: Number(current('digits')) || 6,
          });
          save(new Blob([out as BlobPart], { type: 'application/pdf' }), `${slug}.pdf`);
          setMessage(`Added labels to ${out.pages} page${out.pages === 1 ? '' : 's'}. Download the new PDF below.`);
        }
      } else {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) throw new Error('This browser cannot draw on a canvas.');
        const encode = async (format: string, qualityPercent: number) => {
          if (!Number.isFinite(qualityPercent) || qualityPercent < 1 || qualityPercent > 100) {
            throw new Error('Quality must be between 1 and 100.');
          }
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, qualityPercent / 100));
          if (!blob) throw new Error('The browser cannot write that format. Try PNG.');
          return blob;
        };
        const extensionFor = (format: string) => (format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg');
        const sizeKb = (bytes: number) => `${Math.round((bytes / 1024) * 10) / 10} KB`;

        if (slug === 'image-crop-tool') {
          const x = Math.round(Number(current('x')) || 0);
          const y = Math.round(Number(current('y')) || 0);
          const width = Math.round(Number(current('width')) || 0);
          const height = Math.round(Number(current('height')) || 0);
          if (x < 0 || y < 0) throw new Error('Left and top values cannot be negative.');
          if (width < 1 || height < 1) throw new Error('Width and height must be at least 1 pixel.');
          if (x + width > bitmap.width || y + height > bitmap.height) {
            throw new Error(`The crop box is outside the image (${bitmap.width} × ${bitmap.height}). Move it left or up, or use a smaller size.`);
          }
          const format = current('format');
          canvas.width = width;
          canvas.height = height;
          if (format === 'image/jpeg') {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, width, height);
          }
          context.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
          const blob = await encode(format, Number(current('quality')) || 90);
          save(blob, `cropped.${extensionFor(format)}`);
          setMessage(`Cropped ${width} × ${height} px from a ${bitmap.width} × ${bitmap.height} image.\nOutput: ${extensionFor(format).toUpperCase()}, ${sizeKb(blob.size)}.`);
        } else if (slug === 'image-dpi-resizer') {
          const inches = Number(current('inches')) || 0;
          const dpi = Number(current('dpi')) || 0;
          if (inches <= 0 || dpi <= 0) throw new Error('Enter a print width and a DPI above zero.');
          if (dpi > 2400) throw new Error('Use a DPI value of 2400 or less.');
          const width = Math.round(inches * dpi);
          const height = Math.round((bitmap.height / bitmap.width) * width);
          if (width < 1 || height < 1) throw new Error('That print size is too small to make an image.');
          if (width * height > 40_000_000) {
            throw new Error(`That would be ${width} × ${height} px (${Math.round((width * height) / 1e6)} megapixels). Keep it under 40 megapixels so the browser does not run out of memory.`);
          }
          canvas.width = width;
          canvas.height = height;
          context.imageSmoothingQuality = 'high';
          context.drawImage(bitmap, 0, 0, width, height);
          const png = await encode('image/png', 100);
          // Canvas output has no DPI field, so write a real pHYs chunk.
          const withDpi = withPngDpi(new Uint8Array(await png.arrayBuffer()), dpi);
          const blob = new Blob([withDpi as unknown as BlobPart], { type: 'image/png' });
          save(blob, 'print-size.png');
          setMessage(`Resampled to ${width} × ${height} px (${sizeKb(blob.size)}).\nThe PNG now records ${dpi} DPI, so it prints ${inches} inches wide.`);
        } else {
          const format = current('format');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          if (format === 'image/jpeg') {
            // JPEG has no transparency; fill white so transparent areas do not turn black.
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
          }
          context.drawImage(bitmap, 0, 0);
          const blob = await encode(format, Number(current('quality')) || 85);
          const extension = extensionFor(format);
          save(blob, `converted.${extension}`);
          setMessage(`Converted to ${extension.toUpperCase()} at ${bitmap.width} × ${bitmap.height} px.\nOriginal ${sizeKb(file.size)} → output ${sizeKb(blob.size)}.`);
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The tool could not read this file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={PANEL}>
      <div>
        <label className={LABEL} htmlFor={`lab-file-${slug}`}>{isPdf ? 'PDF file' : 'Image file'}</label>
        <input
          id={`lab-file-${slug}`} ref={inputRef} type="file" data-action="input"
          accept={isPdf ? 'application/pdf' : 'image/png,image/jpeg,image/webp'}
          onChange={(event) => pick(event.target.files?.[0] ?? null)}
          className={INPUT}
        />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {file ? `${file.name} · ${(file.size / 1024).toFixed(1)} KB` : 'The file stays on your device. Nothing is uploaded.'}
        </p>
      </div>

      {fields.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key}>
              <label className={LABEL} htmlFor={`lab-${slug}-${field.key}`}>{field.label}</label>
              {field.kind === 'select' ? (
                <select id={`lab-${slug}-${field.key}`} className={INPUT} value={current(field.key)} onChange={(event) => setValues((old) => ({ ...old, [field.key]: event.target.value }))}>
                  {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              ) : (
                <input
                  id={`lab-${slug}-${field.key}`} className={INPUT} type={field.kind === 'number' ? 'number' : 'text'}
                  value={current(field.key)} data-action="input"
                  onChange={(event) => setValues((old) => ({ ...old, [field.key]: event.target.value }))}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BTN} onClick={run} disabled={busy}>
          <Upload className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Run tool'}
        </button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

      {message && !error && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={LABEL + ' mb-0'}>Result</span>
            {download && (
              <a href={download.url} download={download.name} className={BTN2}>
                <Download className="h-3.5 w-3.5" /> Download {download.name}
              </a>
            )}
          </div>
          <pre data-action="output" className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 dark:border-white/10 dark:bg-black/40 dark:text-slate-200">{message}</pre>
          {download && /\.(png|jpe?g|webp)$/i.test(download.name) && (
            <img
              src={download.url}
              alt="Preview of the generated image"
              className="max-h-64 w-auto rounded-xl border border-slate-200 object-contain dark:border-white/10"
            />
          )}
        </div>
      )}
    </div>
  );
};

export const NovaLabTools: React.FC<{ toolSlug: string }> = ({ toolSlug }) => {
  if (FILE_SLUGS.has(toolSlug)) return <LabFileTool slug={toolSlug} />;
  const spec = LAB_SPECS[toolSlug];
  if (!spec) {
    return (
      <div className={PANEL}>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This Lab tool has no handler yet: <code>{toolSlug}</code>.</p>
      </div>
    );
  }
  return <KitRunner spec={spec} toolSlug={toolSlug} />;
};
