import React, { useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { ToolField, ToolNotice, ToolPanel } from '../components/ToolUI';
import {
  ToolResultActions, ToolResultContainer, ToolResultCopyButton, ToolResultDownloadButton,
  ToolResultHeader, ToolResultMetadata, ToolResultPreview,
} from '../components/tool-result/ToolResult';
import {
  Base64ToImageTool, ChecklistMakerTool, CountdownTimerTool, Crc32Tool, DailyPlannerTool,
  FaviconGeneratorTool, HmacTool, ImageMetadataTool, MorseTool, PdfMetadataTool,
  PdfPageCountTool, PdfWatermarkTool, PinGeneratorTool, RandomDateTool, Rot13Tool,
  SitemapGeneratorTool, TextToBinaryTool, UnitPriceTool, UsernameGeneratorTool, UtmBuilderTool,
  WordDensityTool, WorldClockTool,
} from './everydayMediaTools';

export const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
export const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
export const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
export const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200';

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (value: string) => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };
  return { copied, copy };
}

export function downloadBlob(filename: string, data: BlobPart, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(filename: string, text: string, type = 'text/plain;charset=utf-8') {
  if (!text) return;
  downloadBlob(filename, text, type);
}

export const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <ToolPanel tone="input" className={className}>
    <div className={`${PANEL} !border-0 !bg-transparent !p-0 !shadow-none ${className}`.trim()}>{children}</div>
  </ToolPanel>
);

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => {
  if (React.isValidElement(children)) {
    return <ToolField label={label} hint={hint} children={children as React.ReactElement<Record<string, unknown>>} />;
  }
  return (
    <div className="nova-tool-field">
      <span className="nova-tool-field-label">{label}</span>
      {children}
      {hint && <p className="nova-tool-field-hint">{hint}</p>}
    </div>
  );
};

export const Output: React.FC<{ value: string; label?: string; filename?: string; mime?: string; mono?: boolean }> = ({ value, label = 'Result', filename = 'nova-result.txt', mime, mono = true }) => {
  if (!value) return null;
  return (
    <ToolResultContainer status="success" label={label}>
      <ToolResultHeader title={label} status="success" statusLabel="Ready" headingLevel={3} />
      <ToolResultActions label={`${label} actions`}>
        <ToolResultCopyButton value={value} />
        <ToolResultDownloadButton value={value} filename={filename} mime={mime || 'text/plain;charset=utf-8'} />
      </ToolResultActions>
      <ToolResultPreview variant={mono ? 'code' : 'text'} output text={value} label={label} />
      <ToolResultMetadata items={[{ label: 'Characters', value: value.length.toLocaleString() }]} />
    </ToolResultContainer>
  );
};

export const ErrorNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToolNotice tone="error">{children}</ToolNotice>
);

const num = (value: string): number => Number.parseFloat(value);
const round = (value: number, places = 6) => Math.round((value + Number.EPSILON) * 10 ** places) / 10 ** places;
const fmt = (value: number) => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 6 }) : '—';

/** Some browsers require TrustedHTML for DOMParser under this site's CSP. */
const trustedHtml = (value: string): string => {
  const policy = (window as unknown as { __novaTrustedTypes?: { createHTML?: (input: string) => unknown } }).__novaTrustedTypes;
  return policy?.createHTML ? (policy.createHTML(value) as string) : value;
};

const localIsoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/* ---------------------------------- text ---------------------------------- */

const SentenceCaseTool: React.FC = () => {
  const [text, setText] = useState('NOVA TOOLS MAKES SMALL TASKS FAST. paste a paragraph here to fix its capitalisation!');
  const out = useMemo(
    () => text.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-z])/g, (_m, prefix: string, letter: string) => prefix + letter.toUpperCase()),
    [text],
  );
  return (
    <Panel>
      <Field label="Text">
        <textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} data-action="input" />
      </Field>
      <Output value={out} label="Sentence case" filename="nova-sentence-case.txt" />
    </Panel>
  );
};

const TextRepeaterTool: React.FC = () => {
  const [text, setText] = useState('NOVA');
  const [count, setCount] = useState(5);
  const [separator, setSeparator] = useState('\n');
  const [repeatLines, setRepeatLines] = useState(false);
  const [out, setOut] = useState('');
  const run = () => {
    const times = Math.min(500, Math.max(1, Math.floor(count) || 1));
    const source = repeatLines ? text.split('\n').map((line) => line.repeat(times)).join('\n') : Array(times).fill(text).join(separator);
    setOut(source);
  };
  return (
    <Panel>
      <Field label="Text to repeat"><textarea className={INPUT} rows={4} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Repeat count (1–500)"><input type="number" min={1} max={500} className={INPUT} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
        <Field label="Separator">
          <select className={INPUT} value={separator} onChange={(e) => setSeparator(e.target.value)}>
            <option value={'\n'}>New line</option>
            <option value=" ">Space</option>
            <option value=", ">Comma</option>
            <option value="">None</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 pt-6 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={repeatLines} onChange={(e) => setRepeatLines(e.target.checked)} /> Repeat each line
        </label>
      </div>
      <div className="flex gap-2">
        <button type="button" className={BTN} onClick={run} data-action="primary">Repeat text</button>
        <button type="button" className={BTN2} onClick={() => { setText(''); setOut(''); }} data-action="reset"><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      <Output value={out} filename="nova-repeated.txt" />
    </Panel>
  );
};

const STOP_WORDS = new Set('a an the and or but if then than of to in on at by for with from as is are was were be been being it its this that these those i you he she we they my your our their not no so do does did can will would should could about into over under'.split(' '));

const WordFrequencyTool: React.FC = () => {
  const [text, setText] = useState('NOVA Tools keeps small tasks simple. Paste text to count how often each word appears.');
  const [ignore, setIgnore] = useState(true);
  const [limit, setLimit] = useState(25);
  const rows = useMemo(() => {
    const words = (text.toLowerCase().match(/[a-z0-9']+/g) || []).filter((word) => !ignore || !STOP_WORDS.has(word));
    if (!words.length) return [] as { word: string; count: number; share: number }[];
    const counts = new Map<string, number>();
    words.forEach((word) => counts.set(word, (counts.get(word) || 0) + 1));
    return [...counts.entries()]
      .map(([word, count]) => ({ word, count, share: (count / words.length) * 100 }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
      .slice(0, Math.max(1, limit));
  }, [text, ignore, limit]);
  const exportText = rows.map((row) => `${row.word}\t${row.count}\t${row.share.toFixed(2)}%`).join('\n');
  return (
    <Panel>
      <Field label="Text"><textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"><input type="checkbox" checked={ignore} onChange={(e) => setIgnore(e.target.checked)} /> Ignore common words</label>
        <div className="w-32"><Field label="Show top"><input type="number" min={1} max={200} className={INPUT} value={limit} onChange={(e) => setLimit(Number(e.target.value) || 25)} /></Field></div>
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500 dark:text-slate-400"><tr><th className="py-2">Word</th><th className="py-2">Count</th><th className="py-2">Share</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {rows.map((row) => <tr key={row.word}><td className="py-1.5 font-mono text-slate-800 dark:text-slate-100">{row.word}</td><td className="py-1.5">{row.count}</td><td className="py-1.5">{row.share.toFixed(2)}%</td></tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="text-xs text-slate-500">No words found yet.</p>}
      <Output value={exportText} label="Plain-text table" filename="nova-word-frequency.txt" />
    </Panel>
  );
};

const LineNumberingTool: React.FC = () => {
  const [text, setText] = useState('First line\nSecond line\nThird line');
  const [start, setStart] = useState(1);
  const [separator, setSeparator] = useState('. ');
  const [skipEmpty, setSkipEmpty] = useState(false);
  const out = useMemo(() => {
    let index = Math.floor(start) || 1;
    return text.split('\n').filter((line) => !skipEmpty || line.trim()).map((line) => `${index++}${separator}${line}`).join('\n');
  }, [text, start, separator, skipEmpty]);
  return (
    <Panel>
      <Field label="Lines"><textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Start at"><input type="number" className={INPUT} value={start} onChange={(e) => setStart(Number(e.target.value))} /></Field>
        <Field label="Separator"><input className={INPUT} value={separator} onChange={(e) => setSeparator(e.target.value)} /></Field>
        <label className="flex items-center gap-2 pt-6 text-xs font-medium text-slate-600 dark:text-slate-300"><input type="checkbox" checked={skipEmpty} onChange={(e) => setSkipEmpty(e.target.checked)} /> Skip empty lines</label>
      </div>
      <Output value={out} filename="nova-numbered-lines.txt" />
    </Panel>
  );
};

const EmailExtractorTool: React.FC = () => {
  const [text, setText] = useState('Contact hello@nova-tools.app or support@example.com for help.');
  const emails = useMemo(() => [...new Set(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])].sort(), [text]);
  return (
    <Panel>
      <Field label="Text"><textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{emails.length} unique email address{emails.length === 1 ? '' : 'es'} found</p>
      <Output value={emails.join('\n')} label="Addresses" filename="nova-emails.txt" />
    </Panel>
  );
};

const UrlExtractorTool: React.FC = () => {
  const [text, setText] = useState('Read https://nova-tools-dun.vercel.app/tools and http://example.com/docs?page=2.');
  const urls = useMemo(() => [...new Set(text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [])], [text]);
  return (
    <Panel>
      <Field label="Text"><textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{urls.length} unique link{urls.length === 1 ? '' : 's'} found</p>
      <Output value={urls.join('\n')} label="Links" filename="nova-links.txt" />
    </Panel>
  );
};

const RemovePunctuationTool: React.FC = () => {
  const [text, setText] = useState('Hello, world! This — is a test… (really).');
  const [keepApostrophes, setKeepApostrophes] = useState(true);
  const [keepHyphens, setKeepHyphens] = useState(true);
  const out = useMemo(() => {
    let cleaned = text.replace(/[^\p{L}\p{N}\s'’-]/gu, ' ');
    if (!keepApostrophes) cleaned = cleaned.replace(/['’]/g, '');
    if (!keepHyphens) cleaned = cleaned.replace(/-/g, ' ');
    return cleaned.replace(/\s+/g, ' ').trim();
  }, [text, keepApostrophes, keepHyphens]);
  return (
    <Panel>
      <Field label="Text"><textarea className={INPUT} rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
        <label className="flex items-center gap-2"><input type="checkbox" checked={keepApostrophes} onChange={(e) => setKeepApostrophes(e.target.checked)} /> Keep apostrophes</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={keepHyphens} onChange={(e) => setKeepHyphens(e.target.checked)} /> Keep hyphens</label>
      </div>
      <Output value={out} filename="nova-clean-text.txt" />
    </Panel>
  );
};

/* ------------------------------- developers ------------------------------- */

const minifyCss = (src: string) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,>+~])\s*/g, '$1')
  .replace(/;}/g, '}')
  .trim();

const minifyJs = (src: string) => {
  let out = '';
  let i = 0;
  let mode: '' | "'" | '"' | '`' = '';
  while (i < src.length) {
    const char = src[i];
    const next = src[i + 1];
    if (mode) {
      out += char;
      if (char === '\\') { out += src[i + 1] || ''; i += 2; continue; }
      if (char === mode) mode = '';
      i += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') { mode = char; out += char; i += 1; continue; }
    if (char === '/' && next === '/') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
    if (char === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (/\s/.test(char)) {
      const before = out[out.length - 1] || '';
      let j = i;
      while (j < src.length && /\s/.test(src[j])) j += 1;
      const after = src[j] || '';
      if (/[\w$]/.test(before) && /[\w$]/.test(after)) out += ' ';
      i = j;
      continue;
    }
    out += char;
    i += 1;
  }
  return out.trim();
};

const CodeMinifierTool: React.FC<{ kind: 'css' | 'js' }> = ({ kind }) => {
  const [input, setInput] = useState(kind === 'css'
    ? '.card {\n  /* main card */\n  color: #fff;\n  padding: 16px 24px;\n}\n'
    : 'function greet(name) {\n  // say hello\n  return "Hello, " + name;\n}\n');
  const [out, setOut] = useState('');
  const [error, setError] = useState('');
  const run = () => {
    if (!input.trim()) { setError('Enter some code to minify.'); setOut(''); return; }
    setError('');
    setOut(kind === 'css' ? minifyCss(input) : minifyJs(input));
  };
  const saved = input.length && out.length ? Math.max(0, 100 - (out.length / input.length) * 100) : 0;
  return (
    <Panel>
      <Field label={kind === 'css' ? 'CSS source' : 'JavaScript source'}>
        <textarea className={INPUT} rows={9} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      </Field>
      <div className="flex gap-2">
        <button type="button" className={BTN} onClick={run} data-action="primary">Minify</button>
        <button type="button" className={BTN2} onClick={() => { setInput(''); setOut(''); setError(''); }} data-action="reset"><RefreshCw className="h-3.5 w-3.5" /> Clear</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!!out && <p className="text-xs text-slate-500 dark:text-slate-400">{input.length.toLocaleString()} → {out.length.toLocaleString()} characters ({saved.toFixed(1)}% smaller)</p>}
      <Output value={out} label="Minified code" filename={kind === 'css' ? 'nova-minified.css' : 'nova-minified.js'} />
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">This is a lightweight whitespace and comment minifier. It does not rename variables, and JavaScript regular-expression literals can confuse comment detection. Review the output before you ship it.</p>
    </Panel>
  );
};

const XmlFormatterTool: React.FC = () => {
  const [input, setInput] = useState('<?xml version="1.0"?><catalog><book id="1"><title>NOVA</title></book></catalog>');
  const [indent, setIndent] = useState(2);
  const [out, setOut] = useState('');
  const [error, setError] = useState('');
  const run = () => {
    setError('');
    setOut('');
    if (!input.trim()) { setError('Enter XML to format.'); return; }
    const doc = new DOMParser().parseFromString(trustedHtml(input.trim()), 'application/xml');
    if (doc.querySelector('parsererror')) {
      setError('This is not valid XML. Check for unclosed tags, quotes, or stray characters.');
      return;
    }
    const pad = ' '.repeat(Math.max(1, indent));
    const walk = (node: Node, depth: number): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.nodeValue?.trim();
        return value ? pad.repeat(depth) + value + '\n' : '';
      }
      if (node.nodeType === Node.COMMENT_NODE) return pad.repeat(depth) + '<!--' + node.nodeValue + '-->\n';
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const el = node as Element;
      const attrs = Array.from(el.attributes).map((a) => ` ${a.name}="${a.value}"`).join('');
      const children = Array.from(el.childNodes).map((child) => walk(child, depth + 1)).join('');
      if (!children) return `${pad.repeat(depth)}<${el.tagName}${attrs}/>\n`;
      return `${pad.repeat(depth)}<${el.tagName}${attrs}>\n${children}${pad.repeat(depth)}</${el.tagName}>\n`;
    };
    const body = Array.from(doc.childNodes).map((child) => walk(child, 0)).join('').trim();
    if (!body) setError('No XML elements were found.');
    setOut(body);
  };
  return (
    <Panel>
      <Field label="XML input"><textarea className={INPUT} rows={9} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} /></Field>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32"><Field label="Indent"><select className={INPUT} value={indent} onChange={(e) => setIndent(Number(e.target.value))}><option value={2}>2 spaces</option><option value={4}>4 spaces</option></select></Field></div>
        <button type="button" className={BTN} onClick={run} data-action="primary">Format XML</button>
        <button type="button" className={BTN2} onClick={() => { setInput(''); setOut(''); setError(''); }} data-action="reset">Clear</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Output value={out} filename="nova-formatted.xml" />
    </Panel>
  );
};

const HtmlToTextTool: React.FC = () => {
  const [input, setInput] = useState('<h1>NOVA Tools</h1><p>Turn markup into readable text.</p><ul><li>Fast</li><li>Private</li></ul>');
  const out = useMemo(() => {
    if (!input.trim()) return '';
    if (typeof DOMParser === 'undefined') {
      return input.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    }
    const doc = new DOMParser().parseFromString(trustedHtml(input), 'text/html');
    doc.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
    doc.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,tr').forEach((node) => node.append('\n'));
    return (doc.body.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }, [input]);
  return (
    <Panel>
      <Field label="HTML input"><textarea className={INPUT} rows={8} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} /></Field>
      <Output value={out} label="Plain text" mono={false} filename="nova-text.txt" />
    </Panel>
  );
};

/* ------------------------------- calculators ------------------------------ */

const SimpleInterestTool: React.FC = () => {
  const [principal, setPrincipal] = useState(10000);
  const [rate, setRate] = useState(7.5);
  const [years, setYears] = useState(3);
  const interest = (Math.max(0, principal) * Math.max(0, rate) * Math.max(0, years)) / 100;
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Principal"><input type="number" min={0} className={INPUT} value={principal} onChange={(e) => setPrincipal(num(e.target.value) || 0)} /></Field>
        <Field label="Annual rate (%)"><input type="number" min={0} step="0.01" className={INPUT} value={rate} onChange={(e) => setRate(num(e.target.value) || 0)} /></Field>
        <Field label="Time (years)"><input type="number" min={0} step="0.25" className={INPUT} value={years} onChange={(e) => setYears(num(e.target.value) || 0)} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Total interest</span><p className="text-2xl font-bold nova-accent-text">{fmt(interest)}</p></div>
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Total amount</span><p className="text-2xl font-bold text-slate-900 dark:text-white">{fmt(principal + interest)}</p></div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Formula: simple interest = principal × rate ÷ 100 × years.</p>
    </Panel>
  );
};

const CompoundInterestTool: React.FC = () => {
  const [principal, setPrincipal] = useState(10000);
  const [rate, setRate] = useState(8);
  const [years, setYears] = useState(10);
  const [frequency, setFrequency] = useState(12);
  const result = useMemo(() => {
    const p = Math.max(0, principal);
    const r = Math.max(0, rate) / 100;
    const n = Math.max(1, frequency);
    const t = Math.max(0, years);
    const amount = p * Math.pow(1 + r / n, n * t);
    return { amount, interest: amount - p };
  }, [principal, rate, years, frequency]);
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Principal"><input type="number" min={0} className={INPUT} value={principal} onChange={(e) => setPrincipal(num(e.target.value) || 0)} /></Field>
        <Field label="Annual rate (%)"><input type="number" min={0} step="0.01" className={INPUT} value={rate} onChange={(e) => setRate(num(e.target.value) || 0)} /></Field>
        <Field label="Years"><input type="number" min={0} step="0.25" className={INPUT} value={years} onChange={(e) => setYears(num(e.target.value) || 0)} /></Field>
        <Field label="Compounds per year">
          <select className={INPUT} value={frequency} onChange={(e) => setFrequency(Number(e.target.value))}>
            <option value={1}>Yearly</option><option value={2}>Half-yearly</option><option value={4}>Quarterly</option>
            <option value={12}>Monthly</option><option value={52}>Weekly</option><option value={365}>Daily</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Final amount</span><p className="text-2xl font-bold nova-accent-text">{fmt(round(result.amount, 2))}</p></div>
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Interest earned</span><p className="text-2xl font-bold text-slate-900 dark:text-white">{fmt(round(result.interest, 2))}</p></div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Formula: A = P(1 + r/n)<sup>nt</sup>. No fees or tax are included.</p>
    </Panel>
  );
};

const ProfitLossTool: React.FC = () => {
  const [cost, setCost] = useState(80);
  const [price, setPrice] = useState(100);
  const [quantity, setQuantity] = useState(1);
  const qty = Math.max(1, quantity || 1);
  const profit = (price - cost) * qty;
  const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
  const markup = cost > 0 ? ((price - cost) / cost) * 100 : 0;
  const isProfit = profit >= 0;
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Cost price per unit"><input type="number" min={0} step="0.01" className={INPUT} value={cost} onChange={(e) => setCost(num(e.target.value) || 0)} /></Field>
        <Field label="Selling price per unit"><input type="number" min={0} step="0.01" className={INPUT} value={price} onChange={(e) => setPrice(num(e.target.value) || 0)} /></Field>
        <Field label="Quantity"><input type="number" min={1} className={INPUT} value={quantity} onChange={(e) => setQuantity(Math.max(1, num(e.target.value) || 1))} /></Field>
      </div>
      <div className={`rounded-xl border p-4 ${isProfit ? 'border-emerald-300/60 bg-emerald-50/60 dark:border-emerald-400/20 dark:bg-emerald-500/10' : 'border-rose-300/60 bg-rose-50/60 dark:border-rose-400/20 dark:bg-rose-500/10'}`}>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{isProfit ? 'Profit' : 'Loss'}</span>
        <p className={`text-3xl font-bold ${isProfit ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>{fmt(Math.abs(round(profit, 2)))}</p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Margin {margin.toFixed(2)}% · Markup {markup.toFixed(2)}%</p>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Profit = (selling price − cost price) × quantity. Margin uses the selling price as its base; markup uses the cost price.</p>
    </Panel>
  );
};

const AverageTool: React.FC = () => {
  const [raw, setRaw] = useState('12, 18, 9, 24, 18');
  const stats = useMemo(() => {
    const values = (raw.match(/-?\d*\.?\d+/g) || []).map(Number).filter(Number.isFinite);
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const counts = new Map<number, number>();
    values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    const maxCount = Math.max(...counts.values());
    const modes = [...counts.entries()].filter(([, c]) => c === maxCount).map(([v]) => v);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return { count: values.length, sum, mean: sum / values.length, median, mode: maxCount > 1 ? modes.join(', ') : 'No repeated value', min: sorted[0], max: sorted[sorted.length - 1] };
  }, [raw]);
  return (
    <Panel>
      <Field label="Numbers" hint="Separate values with spaces, commas or new lines."><textarea className={INPUT} rows={5} value={raw} onChange={(e) => setRaw(e.target.value)} /></Field>
      {stats ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[['Count', stats.count], ['Sum', round(stats.sum, 6)], ['Mean', round(stats.mean, 6)], ['Median', round(stats.median, 6)], ['Mode', stats.mode], ['Minimum', stats.min], ['Maximum', stats.max], ['Range', stats.max - stats.min]].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-slate-200 p-3 dark:border-white/10"><span className={LABEL}>{label}</span><p className="text-lg font-bold text-slate-900 dark:text-white">{typeof value === 'number' ? fmt(value) : value}</p></div>
          ))}
        </div>
      ) : <ErrorNote>Enter at least one number.</ErrorNote>}
    </Panel>
  );
};

const RatioTool: React.FC = () => {
  const [a, setA] = useState(16);
  const [b, setB] = useState(24);
  const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
  const divisor = gcd(Math.round(a * 1000), Math.round(b * 1000)) / 1000 || 1;
  const left = a / divisor;
  const right = b / divisor;
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First value (A)"><input type="number" className={INPUT} value={a} onChange={(e) => setA(num(e.target.value) || 0)} /></Field>
        <Field label="Second value (B)"><input type="number" className={INPUT} value={b} onChange={(e) => setB(num(e.target.value) || 0)} /></Field>
      </div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
        <span className={LABEL}>Simplified ratio</span>
        <p className="text-3xl font-bold nova-accent-text">{round(left, 4)} : {round(right, 4)}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{b !== 0 ? `A is ${round(a / b, 4)} times B.` : 'The second value must not be zero.'}</p>
      </div>
    </Panel>
  );
};

const PercentageChangeTool: React.FC = () => {
  const [oldValue, setOldValue] = useState(120);
  const [newValue, setNewValue] = useState(150);
  const change = oldValue !== 0 ? ((newValue - oldValue) / Math.abs(oldValue)) * 100 : NaN;
  const up = change >= 0;
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Original value"><input type="number" className={INPUT} value={oldValue} onChange={(e) => setOldValue(num(e.target.value) || 0)} /></Field>
        <Field label="New value"><input type="number" className={INPUT} value={newValue} onChange={(e) => setNewValue(num(e.target.value) || 0)} /></Field>
      </div>
      {Number.isFinite(change) ? (
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <span className={LABEL}>{up ? 'Percentage increase' : 'Percentage decrease'}</span>
          <p className={`text-3xl font-bold ${up ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>{up ? '+' : ''}{round(change, 4)}%</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Absolute change: {fmt(round(newValue - oldValue, 6))}</p>
        </div>
      ) : <ErrorNote>The original value must not be zero.</ErrorNote>}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Formula: ((new − old) ÷ |old|) × 100.</p>
    </Panel>
  );
};

const PrimeCheckerTool: React.FC = () => {
  const [value, setValue] = useState('97');
  const result = useMemo(() => {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || value.trim() === '') return null;
    if (n < 2) return { n, prime: false, factors: [] as number[] };
    const factors: number[] = [];
    for (let i = 2; i * i <= n; i += 1) {
      if (n % i === 0) { factors.push(i); if (i !== n / i) factors.push(n / i); }
    }
    return { n, prime: factors.length === 0, factors: factors.sort((a, b) => a - b) };
  }, [value]);
  return (
    <Panel>
      <Field label="Whole number"><input type="number" className={INPUT} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      {result ? (
        <div className="space-y-2">
          <p className={`rounded-xl border p-4 text-sm font-semibold ${result.prime ? 'border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-amber-300/60 bg-amber-50 text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200'}`}>
            {result.n} is {result.prime ? 'prime' : 'not prime'}.
          </p>
          {!result.prime && result.n >= 2 && <p className="text-xs text-slate-500 dark:text-slate-400">Factors below {result.n}: {result.factors.join(', ')}</p>}
        </div>
      ) : <ErrorNote>Enter a whole number to test.</ErrorNote>}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">The test divides by every integer up to the square root. It is intended for everyday numbers, not huge integers.</p>
    </Panel>
  );
};

const FactorialTool: React.FC = () => {
  const [value, setValue] = useState('20');
  const result = useMemo(() => {
    if (value.trim() === '') return { error: 'Enter a whole number of 0 or more.' };
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n < 0) return { error: 'Enter a whole number of 0 or more.' };
    if (n > 10000) return { error: 'Use 10,000 or fewer to keep the browser responsive.' };
    let total = 1n;
    for (let i = 2; i <= n; i += 1) total *= BigInt(i);
    return { value: total.toString() };
  }, [value]);
  return (
    <Panel>
      <Field label="n"><input type="number" min={0} max={10000} className={INPUT} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      {'error' in result ? <ErrorNote>{result.error}</ErrorNote> : <Output value={result.value} label={`${Math.floor(Number(value))}!`} filename="nova-factorial.txt" />}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Uses exact integer arithmetic (BigInt), so no rounding is applied.</p>
    </Panel>
  );
};

const GcdLcmTool: React.FC = () => {
  const [raw, setRaw] = useState('12, 18, 24');
  const values = useMemo(() => (raw.match(/\d+/g) || []).map(Number).filter((n) => n > 0), [raw]);
  const result = useMemo(() => {
    if (values.length < 2) return null;
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    const g = values.reduce((a, b) => gcd(a, b));
    const l = values.reduce((a, b) => Math.abs(a * b) / gcd(a, b));
    return { g, l };
  }, [values]);
  return (
    <Panel>
      <Field label="Positive numbers" hint="Separate with commas or spaces."><input className={INPUT} value={raw} onChange={(e) => setRaw(e.target.value)} /></Field>
      {result ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>GCD</span><p className="text-3xl font-bold nova-accent-text">{fmt(result.g)}</p></div>
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>LCM</span><p className="text-3xl font-bold text-slate-900 dark:text-white">{fmt(result.l)}</p></div>
        </div>
      ) : <ErrorNote>Enter at least two positive whole numbers.</ErrorNote>}
    </Panel>
  );
};

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const threeDigitsToWords = (value: number): string => {
  const parts: string[] = [];
  if (value >= 100) { parts.push(ONES[Math.floor(value / 100)] + ' hundred'); value %= 100; }
  if (value >= 20) { parts.push(TENS[Math.floor(value / 10)] + (value % 10 ? '-' + ONES[value % 10] : '')); }
  else if (value > 0) parts.push(ONES[value]);
  return parts.join(' ');
};

const NumberToWordsTool: React.FC = () => {
  const [value, setValue] = useState('1234567');
  const words = useMemo(() => {
    const cleaned = value.replace(/,/g, '').trim();
    if (!cleaned || cleaned === '-' || !/^-?\d*\.?\d*$/.test(cleaned)) return 'Enter a whole number or a decimal, such as 42 or 12.5.';
    const negative = cleaned.startsWith('-');
    const [wholeRaw, fractionRaw = ''] = cleaned.replace(/-/g, '').split('.');
    const digits = `${wholeRaw || '0'}${fractionRaw}`;
    if (digits.replace(/^0+/, '').length > 15) return 'Please use a number below 1,000,000,000,000,000.';
    let n = Number(wholeRaw || '0');
    if (!Number.isSafeInteger(n)) return 'That number is too large to read exactly.';
    const fraction = fractionRaw ? ' point ' + fractionRaw.split('').map((digit) => ONES[Number(digit)]).join(' ') : '';
    if (n === 0 && !fractionRaw.replace(/0+$/, '')) return 'zero';
    const scales = ['', ' thousand', ' million', ' billion', ' trillion'];
    const chunks: number[] = [];
    while (n > 0) { chunks.push(n % 1000); n = Math.floor(n / 1000); }
    const text = chunks.map((chunk, index) => chunk ? threeDigitsToWords(chunk) + scales[index] : '').filter(Boolean).reverse().join(', ');
    return (negative ? 'minus ' : '') + (text || 'zero') + fraction;
  }, [value]);
  return (
    <Panel>
      <Field label="Number"><input className={INPUT} value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" /></Field>
      <Output value={words} label="In words" mono={false} filename="nova-number-words.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Uses the international short scale: thousand, million, billion, trillion.</p>
    </Panel>
  );
};

const ScientificNotationTool: React.FC = () => {
  const [value, setValue] = useState('0.00042');
  const [figures, setFigures] = useState(4);
  const [error, setError] = useState('');
  const [out, setOut] = useState('');
  const convert = () => {
    const n = Number(value);
    if (!Number.isFinite(n) || value.trim() === '') { setError('Enter a valid number.'); setOut(''); return; }
    if (n === 0) { setError(''); setOut('0'); return; }
    setError('');
    const exponent = Math.floor(Math.log10(Math.abs(n)));
    const mantissa = n / 10 ** exponent;
    const digits = Math.min(12, Math.max(1, figures));
    setOut(`${mantissa.toFixed(digits - 1)} × 10^${exponent}\nEngineering form: ${(n / 10 ** (exponent - (exponent % 3 + 3) % 3)).toFixed(digits - 1)} × 10^${exponent - (exponent % 3 + 3) % 3}`);
  };
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Number"><input className={INPUT} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        <Field label="Significant figures"><input type="number" min={1} max={12} className={INPUT} value={figures} onChange={(e) => setFigures(Number(e.target.value) || 4)} /></Field>
      </div>
      <div className="flex gap-2">
        <button type="button" className={BTN} onClick={convert} data-action="primary">Convert</button>
        <button type="button" className={BTN2} onClick={() => { setValue(''); setOut(''); setError(''); }} data-action="reset">Clear</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Output value={out} label="Scientific notation" filename="nova-scientific.txt" />
    </Panel>
  );
};

const WorkingDaysTool: React.FC = () => {
  const today = localIsoDate(new Date());
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [holidays, setHolidays] = useState('');
  const result = useMemo(() => {
    const from = new Date(start + 'T00:00:00');
    const to = new Date(end + 'T00:00:00');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
    const holidaySet = new Set(holidays.split(/[\s,]+/).filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item)));
    const [early, late] = from <= to ? [from, to] : [to, from];
    let business = 0;
    let weekend = 0;
    const cursor = new Date(early);
    let guard = 0;
    while (cursor <= late && guard < 20000) {
      const day = cursor.getDay();
      const iso = localIsoDate(cursor);
      if (day === 0 || day === 6) weekend += 1;
      else if (!holidaySet.has(iso)) business += 1;
      cursor.setDate(cursor.getDate() + 1);
      guard += 1;
    }
    return { business, weekend, total: business + weekend };
  }, [start, end, holidays]);
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Start date"><input type="date" className={INPUT} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="End date"><input type="date" className={INPUT} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="Holidays to exclude (optional)" hint="Use YYYY-MM-DD values, separated by commas.">
        <input className={INPUT} value={holidays} onChange={(e) => setHolidays(e.target.value)} placeholder="2026-12-25, 2027-01-01" />
      </Field>
      {result ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Working days</span><p className="text-2xl font-bold nova-accent-text">{result.business}</p></div>
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Weekend days</span><p className="text-2xl font-bold text-slate-900 dark:text-white">{result.weekend}</p></div>
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>All days</span><p className="text-2xl font-bold text-slate-900 dark:text-white">{result.total}</p></div>
        </div>
      ) : <ErrorNote>Choose two valid dates.</ErrorNote>}
    </Panel>
  );
};

/* -------------------------------- converters ------------------------------ */

type UnitDef = { id: string; label: string; toBase: (value: number) => number; fromBase: (value: number) => number };
const linearUnit = (id: string, label: string, factor: number): UnitDef => ({ id, label, toBase: (v) => v * factor, fromBase: (v) => v / factor });

const CONVERTERS: Record<string, { title: string; units: UnitDef[] }> = {
  'pressure-converter': { title: 'Pressure', units: [linearUnit('pa', 'Pascal (Pa)', 1), linearUnit('kpa', 'Kilopascal (kPa)', 1000), linearUnit('mpa', 'Megapascal (MPa)', 1e6), linearUnit('bar', 'Bar', 100000), linearUnit('psi', 'Pound per square inch (psi)', 6894.757), linearUnit('atm', 'Atmosphere (atm)', 101325), linearUnit('torr', 'Torr (mmHg)', 133.322)] },
  'energy-converter': { title: 'Energy', units: [linearUnit('j', 'Joule (J)', 1), linearUnit('kj', 'Kilojoule (kJ)', 1000), linearUnit('cal', 'Calorie (cal)', 4.184), linearUnit('kcal', 'Kilocalorie (kcal)', 4184), linearUnit('wh', 'Watt-hour (Wh)', 3600), linearUnit('kwh', 'Kilowatt-hour (kWh)', 3600000), linearUnit('btu', 'British thermal unit (BTU)', 1055.056)] },
  'power-converter': { title: 'Power', units: [linearUnit('w', 'Watt (W)', 1), linearUnit('kw', 'Kilowatt (kW)', 1000), linearUnit('mw', 'Megawatt (MW)', 1e6), linearUnit('hp', 'Mechanical horsepower (hp)', 745.6999), linearUnit('btuh', 'BTU per hour', 0.2930711)] },
  'angle-converter': { title: 'Angle', units: [linearUnit('deg', 'Degree (°)', 1), linearUnit('rad', 'Radian (rad)', 180 / Math.PI), linearUnit('grad', 'Gradian (gon)', 0.9), linearUnit('turn', 'Turn', 360), linearUnit('arcmin', 'Arcminute (′)', 1 / 60)] },
  'frequency-converter': { title: 'Frequency', units: [linearUnit('hz', 'Hertz (Hz)', 1), linearUnit('khz', 'Kilohertz (kHz)', 1000), linearUnit('mhz', 'Megahertz (MHz)', 1e6), linearUnit('ghz', 'Gigahertz (GHz)', 1e9), linearUnit('rpm', 'Revolutions per minute (rpm)', 1 / 60)] },
  'fuel-economy-converter': { title: 'Fuel economy', units: [
    { id: 'kmpl', label: 'Kilometres per litre (km/L)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'l100', label: 'Litres per 100 km (L/100 km)', toBase: (v) => (v > 0 ? 100 / v : 0), fromBase: (v) => (v > 0 ? 100 / v : 0) },
    { id: 'mpgus', label: 'Miles per US gallon (mpg)', toBase: (v) => v * 0.425143707, fromBase: (v) => v / 0.425143707 },
    { id: 'mpguk', label: 'Miles per imperial gallon (mpg)', toBase: (v) => v * 0.354006190, fromBase: (v) => v / 0.354006190 },
  ] },
};

const UnitFamilyTool: React.FC<{ family: string }> = ({ family }) => {
  const config = CONVERTERS[family];
  const [value, setValue] = useState(1);
  const [from, setFrom] = useState(config.units[0].id);
  const [to, setTo] = useState(config.units[1]?.id || config.units[0].id);
  const result = useMemo(() => {
    if (!Number.isFinite(value)) return NaN;
    const fromUnit = config.units.find((unit) => unit.id === from);
    const toUnit = config.units.find((unit) => unit.id === to);
    if (!fromUnit || !toUnit) return NaN;
    return toUnit.fromBase(fromUnit.toBase(value));
  }, [config, value, from, to]);
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={config.title + ' value'}><input type="number" className={INPUT} value={value} onChange={(e) => setValue(num(e.target.value) || 0)} /></Field>
        <Field label="From"><select className={INPUT} value={from} onChange={(e) => setFrom(e.target.value)}>{config.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></Field>
        <Field label="To"><select className={INPUT} value={to} onChange={(e) => setTo(e.target.value)}>{config.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></Field>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
        <div>
          <span className={LABEL}>Converted value</span>
          <p className="text-3xl font-bold nova-accent-text">{fmt(round(result, 8))}</p>
        </div>
        <button type="button" className={BTN2} onClick={() => { setFrom(to); setTo(from); }}>Swap units</button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Every conversion goes through one base unit. Values are rounded to eight decimals for display.</p>
    </Panel>
  );
};

/* -------------------------------- registry -------------------------------- */

const TOOLS: Record<string, React.FC> = {
  'sentence-case-converter': SentenceCaseTool,
  'text-repeater': TextRepeaterTool,
  'word-frequency-counter': WordFrequencyTool,
  'line-numbering-tool': LineNumberingTool,
  'email-extractor': EmailExtractorTool,
  'url-extractor': UrlExtractorTool,
  'remove-punctuation': RemovePunctuationTool,
  'css-minifier': () => <CodeMinifierTool kind="css" />,
  'javascript-minifier': () => <CodeMinifierTool kind="js" />,
  'xml-formatter': XmlFormatterTool,
  'html-to-text': HtmlToTextTool,
  'simple-interest-calculator': SimpleInterestTool,
  'compound-interest-calculator': CompoundInterestTool,
  'profit-loss-calculator': ProfitLossTool,
  'average-calculator': AverageTool,
  'ratio-calculator': RatioTool,
  'percentage-change-calculator': PercentageChangeTool,
  'prime-number-checker': PrimeCheckerTool,
  'factorial-calculator': FactorialTool,
  'gcd-lcm-calculator': GcdLcmTool,
  'number-to-words': NumberToWordsTool,
  'scientific-notation-converter': ScientificNotationTool,
  'working-days-calculator': WorkingDaysTool,
  'pressure-converter': () => <UnitFamilyTool family="pressure-converter" />,
  'energy-converter': () => <UnitFamilyTool family="energy-converter" />,
  'power-converter': () => <UnitFamilyTool family="power-converter" />,
  'angle-converter': () => <UnitFamilyTool family="angle-converter" />,
  'frequency-converter': () => <UnitFamilyTool family="frequency-converter" />,
  'fuel-economy-converter': () => <UnitFamilyTool family="fuel-economy-converter" />,
  'word-density-checker': WordDensityTool,
  'unit-price-calculator': UnitPriceTool,
  'base64-to-image': Base64ToImageTool,
  'favicon-generator': FaviconGeneratorTool,
  'image-metadata-viewer': ImageMetadataTool,
  'pdf-page-counter': PdfPageCountTool,
  'pdf-metadata-viewer': PdfMetadataTool,
  'pdf-watermark': PdfWatermarkTool,
  'world-clock': WorldClockTool,
  'countdown-timer': CountdownTimerTool,
  'pin-generator': PinGeneratorTool,
  'username-generator': UsernameGeneratorTool,
  'random-date-generator': RandomDateTool,
  'sitemap-xml-generator': SitemapGeneratorTool,
  'utm-builder': UtmBuilderTool,
  'rot13-converter': Rot13Tool,
  'morse-code-converter': MorseTool,
  'binary-text-converter': TextToBinaryTool,
  'hmac-generator': HmacTool,
  'crc32-checksum': Crc32Tool,
  'checklist-maker': ChecklistMakerTool,
  'daily-task-planner': DailyPlannerTool,
};

export const EVERYDAY_TOOL_SLUGS = Object.keys(TOOLS);

interface EverydayProps {
  toolSlug: string;
}

export const EverydayTools: React.FC<EverydayProps> = ({ toolSlug }) => {
  const Tool = TOOLS[toolSlug];
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  if (!Tool) {
    return (
      <div className={PANEL}>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">This toolkit does not have a handler for <code>{toolSlug}</code> yet.</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Open the All Tools directory to pick a working utility.</p>
      </div>
    );
  }
  return <div ref={wrapperRef}><Tool /></div>;
};
