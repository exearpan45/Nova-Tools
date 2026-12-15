import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../../utils/clipboard';

const inline = (text: string, keyPrefix: string): React.ReactNode[] => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={key} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-cyan-200">{part.slice(1, -1)}</code>;
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
};

const CodeBlock: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-700 bg-black/60">
      <div className="flex items-center justify-between border-b border-slate-700/70 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wide text-slate-400">{language || 'code'}</span>
        <button
          type="button"
          onClick={async () => {
            if (await copyToClipboard(code)) {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }
          }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-white/10"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto p-3 text-[11px] leading-relaxed text-slate-200"><code>{code}</code></pre>
    </div>
  );
};

const Table: React.FC<{ rows: string[][] }> = ({ rows }) => (
  <div className="my-2 overflow-x-auto rounded-lg border border-slate-700">
    <table className="w-full text-left text-[11px]">
      <thead className="bg-white/5 text-slate-300">
        <tr>{rows[0].map((cell, index) => <th key={index} className="px-2 py-1.5 font-semibold">{cell.trim()}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-800">
        {rows.slice(1).map((row, rowIndex) => (
          <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="px-2 py-1.5 text-slate-300">{cell.trim()}</td>)}</tr>
        ))}
      </tbody>
    </table>
  </div>
);

export function normalizeRichText(value: string): string {
  // Repair escaped line breaks in prose without changing literal escapes in code blocks.
  return value.split(/(```[\\w+-]*\\n?[\\s\\S]*?```)/g).map((part) => {
    if (part.startsWith('```')) return part;
    return part.replace(/\\\\r\\\\n/g, '\n').replace(/\\\\n/g, '\n').replace(/\\\\t/g, '  ');
  }).join('');
}

export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const normalizedText = normalizeRichText(text);
  const blocks = normalizedText.split(/\\`\\`\\`([\\w+-]*)\\n?([\\s\\S]*?)\\`\\`\\`/g);
  const output: React.ReactNode[] = [];
  for (let index = 0; index < blocks.length; index += 3) {
    const plain = blocks[index];
    const language = blocks[index + 1];
    const code = blocks[index + 2];
    if (plain) {
      const lines = plain.split('\n');
      let tableRows: string[][] = [];
      const flushTable = () => {
        if (tableRows.length) { output.push(<Table key={`table-${output.length}`} rows={tableRows} />); tableRows = []; }
      };
      lines.forEach((line, lineIndex) => {
        if (/^\s*\|.*\|\s*$/.test(line)) {
          if (/^\s*\|[\s:|-]+\|\s*$/.test(line)) return;
          tableRows.push(line.trim().replace(/^\||\|$/g, '').split('|'));
          return;
        }
        flushTable();
        const trimmed = line.trim();
        if (!trimmed) return;
        if (trimmed.startsWith('### ')) {
          output.push(<p key={`h-${lineIndex}`} className="mt-2 text-xs font-bold uppercase tracking-wide text-cyan-300">{inline(trimmed.slice(4), `h-${lineIndex}`)}</p>);
        } else if (trimmed.startsWith('• ') || trimmed.startsWith('- ')) {
          output.push(<p key={`b-${lineIndex}`} className="flex gap-1.5 pl-1 text-slate-200"><span className="text-cyan-400">•</span><span>{inline(trimmed.slice(2), `b-${lineIndex}`)}</span></p>);
        } else if (/^\d+\.\s/.test(trimmed)) {
          output.push(<p key={`n-${lineIndex}`} className="pl-1 text-slate-200">{inline(trimmed, `n-${lineIndex}`)}</p>);
        } else {
          output.push(<p key={`p-${lineIndex}`} className="whitespace-pre-wrap leading-relaxed text-slate-200">{inline(trimmed, `p-${lineIndex}`)}</p>);
        }
      });
      flushTable();
    }
    if (code !== undefined) output.push(<CodeBlock key={`code-${index}`} code={code.replace(/\n$/, '')} language={language} />);
  }
  return <div className="space-y-1.5">{output}</div>;
};

export default RichText;
