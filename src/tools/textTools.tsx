import React, { useState, useMemo } from 'react';
import {
  Copy, Check, RefreshCw, Trash2, ArrowUpDown, AlignLeft,
  Search, CaseSensitive, GitCompare, Sparkles, FileText, Download
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { analyzeText, camelCase, cleanText, constantCase, dedupeLines, pascalCase, replaceText, reverseText, sentenceCase, slugify, sortLines, titleCase } from '../utils/textTransforms';

interface TextProps {
  toolSlug: string;
}

type DiffLine = { kind: 'unchanged' | 'added' | 'removed'; text: string };

function createLineDiff(originalText: string, modifiedText: string) {
  const original = originalText ? originalText.split(/\r\n|\r|\n/) : [];
  const modified = modifiedText ? modifiedText.split(/\r\n|\r|\n/) : [];
  const columns = modified.length + 1;
  const cells = (original.length + 1) * columns;

  // Keep the diff predictable and memory-safe for very large pasted documents.
  if (cells > 2_000_000) {
    return { lines: [] as DiffLine[], added: 0, removed: 0, error: 'This comparison is too large for the browser diff limit. Try comparing fewer lines at a time.' };
  }

  const table = new Uint32Array(cells);
  for (let i = original.length - 1; i >= 0; i -= 1) {
    for (let j = modified.length - 1; j >= 0; j -= 1) {
      const index = i * columns + j;
      table[index] = original[i] === modified[j]
        ? table[(i + 1) * columns + j + 1] + 1
        : Math.max(table[(i + 1) * columns + j], table[i * columns + j + 1]);
    }
  }

  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;
  let i = 0;
  let j = 0;
  while (i < original.length || j < modified.length) {
    if (i < original.length && j < modified.length && original[i] === modified[j]) {
      lines.push({ kind: 'unchanged', text: original[i] });
      i += 1;
      j += 1;
    } else if (j < modified.length && (
      i === original.length ||
      table[i * columns + j + 1] >= table[(i + 1) * columns + j]
    )) {
      lines.push({ kind: 'added', text: modified[j] });
      added += 1;
      j += 1;
    } else {
      lines.push({ kind: 'removed', text: original[i] });
      removed += 1;
      i += 1;
    }
  }

  return { lines, added, removed, error: null as string | null };
}

export const TextTools: React.FC<TextProps> = ({ toolSlug }) => {
  const [inputText, setInputText] = useState<string>('');
  const [secondaryText, setSecondaryText] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Find & Replace
  const [findStr, setFindStr] = useState<string>('');
  const [replaceStr, setReplaceStr] = useState<string>('');
  const [useRegex, setUseRegex] = useState<boolean>(false);
  const [replaceIgnoreCase, setReplaceIgnoreCase] = useState<boolean>(false);

  // Sorting options
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | 'length' | 'shuffle'>('asc');
  const [sortDropEmpty, setSortDropEmpty] = useState<boolean>(false);

  // Duplicate line options
  const [dedupeIgnoreCase, setDedupeIgnoreCase] = useState<boolean>(false);
  const [dedupeTrim, setDedupeTrim] = useState<boolean>(false);
  const [dedupeDropEmpty, setDedupeDropEmpty] = useState<boolean>(false);

  // Lorem Ipsum options
  const [loremCount, setLoremCount] = useState<number>(3);
  const [loremType, setLoremType] = useState<'paragraphs' | 'sentences' | 'words'>('paragraphs');

  // Text Stats
  const stats = useMemo(() => analyzeText(inputText), [inputText]);

  const diffResult = useMemo(
    () => toolSlug === 'text-diff' ? createLineDiff(inputText, secondaryText) : null,
    [toolSlug, inputText, secondaryText]
  );

  const replaceResult = useMemo(
    () => replaceText(inputText, findStr, replaceStr, { regex: useRegex, caseInsensitive: replaceIgnoreCase }),
    [inputText, findStr, replaceStr, useRegex, replaceIgnoreCase]
  );

  const dedupeResult = useMemo(
    () => dedupeLines(inputText, { ignoreCase: dedupeIgnoreCase, trim: dedupeTrim, dropEmpty: dedupeDropEmpty }),
    [inputText, dedupeIgnoreCase, dedupeTrim, dedupeDropEmpty]
  );

  const sortResult = useMemo(
    () => sortLines(inputText, sortDirection, { dropEmpty: sortDropEmpty }),
    [inputText, sortDirection, sortDropEmpty]
  );

  // Derived output text based on toolSlug
  const transformedText = useMemo(() => {
    if (!inputText) return '';

    switch (toolSlug) {
      case 'uppercase-converter':
        return inputText.toUpperCase();
      case 'lowercase-converter':
        return inputText.toLowerCase();
      case 'title-case-converter':
        return titleCase(inputText);
      case 'case-converter':
        return inputText; // Will show multi-format selector
      case 'remove-duplicate-lines':
        return dedupeResult.text;
      case 'remove-extra-spaces': {
        return inputText
          .split('\n')
          .map((line) => line.replace(/[ \t]+/g, ' ').trim())
          .join('\n')
          .replace(/\n{3,}/g, '\n\n');
      }
      case 'text-sorter':
        return sortResult.text;
      case 'text-reverser':
        return reverseText(inputText);
      case 'text-cleaner':
        return cleanText(inputText);
      case 'text-to-slug':
        return slugify(inputText);
      case 'find-and-replace':
        return replaceResult.text;
      default:
        return inputText;
    }
  }, [inputText, toolSlug, sortResult, dedupeResult, replaceResult]);

  // Lorem Ipsum Generator Logic
  const generateLorem = () => {
    const wordsPool = [
      'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
      'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore',
      'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation',
      'ullamco', 'laboris', 'nisi', 'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis',
      'aute', 'irure', 'in', 'reprehenderit', 'voluptate', 'velit', 'esse', 'cillum', 'fugiat',
      'nulla', 'pariatur', 'excepteur', 'sint', 'occaecat', 'cupidatat', 'non', 'proident', 'sunt'
    ];

    if (loremType === 'words') {
      const generated = Array.from({ length: loremCount }, () =>
        wordsPool[Math.floor(Math.random() * wordsPool.length)]
      ).join(' ');
      setInputText(generated.charAt(0).toUpperCase() + generated.slice(1) + '.');
    } else if (loremType === 'sentences') {
      const sentencesArr = Array.from({ length: loremCount }, () => {
        const len = 6 + Math.floor(Math.random() * 8);
        const s = Array.from({ length: len }, () =>
          wordsPool[Math.floor(Math.random() * wordsPool.length)]
        ).join(' ');
        return s.charAt(0).toUpperCase() + s.slice(1) + '.';
      });
      setInputText(sentencesArr.join(' '));
    } else {
      const paragraphsArr = Array.from({ length: loremCount }, () => {
        const sCount = 3 + Math.floor(Math.random() * 3);
        const s = Array.from({ length: sCount }, () => {
          const len = 7 + Math.floor(Math.random() * 8);
          const words = Array.from({ length: len }, () =>
            wordsPool[Math.floor(Math.random() * wordsPool.length)]
          ).join(' ');
          return words.charAt(0).toUpperCase() + words.slice(1) + '.';
        }).join(' ');
        return s;
      });
      setInputText(paragraphsArr.join('\n\n'));
    }
  };

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Real-time Text Statistics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3" role="group" aria-label="Text statistics">
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Words</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            {stats.words.toLocaleString()}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Characters</span>
          <span className="text-xl font-bold font-mono text-amber-500">
            {stats.characters.toLocaleString()}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">No Spaces</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            {stats.charactersNoSpaces.toLocaleString()}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Lines</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            {stats.lines}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Sentences</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            {stats.sentences}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Paragraphs</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            {stats.paragraphs.toLocaleString()}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Read Time</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            ~{stats.readingTimeMinutes}m
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-medium text-slate-400 block mb-1">Speaking</span>
          <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
            ~{stats.speakingTimeMinutes}m
          </span>
        </div>
      </div>

      {/* Special Tool Specific Options Bar */}
      {toolSlug === 'lorem-ipsum-generator' && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Count:</span>
            <input
              type="number"
              min="1"
              max="50"
              value={loremCount}
              onChange={(e) => setLoremCount(Math.min(50, Math.max(1, Math.round(Number(e.target.value) || 1))))}
              aria-label="How many to generate"
              className="w-16 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex gap-1">
            {(['paragraphs', 'sentences', 'words'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setLoremType(type)}
                className={`px-3 py-1 text-xs font-medium rounded-lg capitalize transition-colors ${
                  loremType === type
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-action="primary"
            onClick={generateLorem}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm ml-auto"
          >
            <Sparkles className="w-3.5 h-3.5" /> Generate Lorem
          </button>
        </div>
      )}

      {toolSlug === 'text-sorter' && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-2">Sort Mode:</span>
          {(['asc', 'desc', 'length', 'shuffle'] as const).map((dir) => (
                          <button
                key={dir}
                type="button"
                aria-pressed={sortDirection === dir}
                onClick={() => setSortDirection(dir)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg uppercase tracking-wider transition-colors ${
                sortDirection === dir
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {dir === 'asc' ? 'A to Z' : dir === 'desc' ? 'Z to A' : dir === 'length' ? 'By Length' : 'Randomize'}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={sortDropEmpty} onChange={(e) => setSortDropEmpty(e.target.checked)} className="rounded text-amber-500" />
            Remove empty lines
          </label>
          <p role="status" className="w-full text-xs text-slate-500 dark:text-slate-400">{sortResult.count} line{sortResult.count === 1 ? '' : 's'} in the result.</p>
        </div>
      )}

      {toolSlug === 'find-and-replace' && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="text-find-input" className="text-xs text-slate-400 block mb-1">Find</label>
              <input
                id="text-find-input"
                aria-label="Find text or pattern"
                type="text"
                value={findStr}
                onChange={(e) => setFindStr(e.target.value)}
                placeholder="Word or pattern to search..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="text-replace-input" className="text-xs text-slate-400 block mb-1">Replace With</label>
              <input
                id="text-replace-input"
                aria-label="Replacement text"
                type="text"
                value={replaceStr}
                onChange={(e) => setReplaceStr(e.target.value)}
                placeholder="Replacement text..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useRegex}
                onChange={(e) => setUseRegex(e.target.checked)}
                className="rounded text-amber-500"
              />
              Use Regular Expressions (Regex)
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceIgnoreCase}
                onChange={(e) => setReplaceIgnoreCase(e.target.checked)}
                className="rounded text-amber-500"
              />
              Ignore letter case
            </label>
          </div>
          {replaceResult.error ? (
            <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">{replaceResult.error}</p>
          ) : (
            <p role="status" className="text-xs text-slate-500 dark:text-slate-400">
              {findStr ? `${replaceResult.matches} match${replaceResult.matches === 1 ? '' : 'es'} replaced.` : 'Type something in Find to start replacing.'}
            </p>
          )}
        </div>
      )}

      {toolSlug === 'remove-duplicate-lines' && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-2">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={dedupeIgnoreCase} onChange={(e) => setDedupeIgnoreCase(e.target.checked)} className="rounded text-amber-500" />
              Ignore letter case
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={dedupeTrim} onChange={(e) => setDedupeTrim(e.target.checked)} className="rounded text-amber-500" />
              Trim spaces around lines
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={dedupeDropEmpty} onChange={(e) => setDedupeDropEmpty(e.target.checked)} className="rounded text-amber-500" />
              Remove empty lines
            </label>
          </div>
          <p role="status" className="text-xs text-slate-500 dark:text-slate-400">
            {dedupeResult.removed} duplicate line{dedupeResult.removed === 1 ? '' : 's'} removed. {dedupeResult.kept} line{dedupeResult.kept === 1 ? '' : 's'} kept.
          </p>
        </div>
      )}

      {/* Main Text Editor Workspace */}
      {toolSlug === 'text-diff' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Original Text</span>
            <textarea
              aria-label="Original text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste or type your original text here…"
              className="w-full h-80 p-4 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Modified Text</span>
            <textarea
              aria-label="Modified text"
              value={secondaryText}
              onChange={(e) => setSecondaryText(e.target.value)}
              placeholder="Enter the text to compare or edit here…"
              className="w-full h-80 p-4 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="lg:col-span-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Line-by-line differences</span>
              <span data-diff-summary="true" className="text-xs font-semibold text-slate-500">
                {diffResult?.added ?? 0} added · {diffResult?.removed ?? 0} removed
              </span>
            </div>
            {diffResult?.error ? (
              <p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">{diffResult.error}</p>
            ) : (
              <div role="list" aria-label="Text differences" aria-live="polite" className="max-h-96 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2 font-mono text-xs">
                {diffResult?.lines.length ? diffResult.lines.map((line, index) => (
                  <div
                    key={index}
                    role="listitem"
                    data-diff-kind={line.kind}
                    className={`flex gap-3 whitespace-pre-wrap break-words rounded px-2 py-1 ${
                      line.kind === 'added'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : line.kind === 'removed'
                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                          : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-4 shrink-0 select-none text-center">{line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' '}</span>
                    <span>{line.text || ' '}</span>
                  </div>
                )) : <p className="p-3 text-slate-500">No differences found.</p>}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Input Text</span>
              <button
                onClick={() => setInputText('')}
                className="text-xs text-rose-500 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
            <textarea
              aria-label="Input text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Start typing or paste your text here…"
              className="w-full h-80 p-4 text-xs font-sans rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Processed Output</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handleCopy(transformedText)}
                  disabled={!transformedText}
                  className="text-xs flex items-center gap-1.5 text-amber-600 dark:text-amber-400 hover:underline font-medium disabled:opacity-40 disabled:no-underline"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Result'}
                </button>
                {transformedText && (
                  <a
                    href={`data:text/plain;charset=utf-8,${encodeURIComponent(transformedText)}`}
                    download={`nova-${toolSlug}.txt`}
                    className="text-xs flex items-center gap-1.5 text-amber-600 dark:text-amber-400 hover:underline font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> Download .txt
                  </a>
                )}
              </div>
            </div>
            <textarea
              readOnly
              data-action="output"
              aria-live="polite"
              value={transformedText}
              aria-label="Processed output"
              placeholder="The result appears here as you type."
              className="w-full h-80 p-4 text-xs font-sans rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 shadow-inner"
            />
          </div>
        </div>
      )}

      {/* Case Converter Quick Preset Strip */}
      {toolSlug === 'case-converter' && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
            Quick one-click transformations
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'UPPERCASE', fn: () => setInputText(inputText.toUpperCase()) },
              { label: 'lowercase', fn: () => setInputText(inputText.toLowerCase()) },
              { label: 'Sentence case', fn: () => setInputText(sentenceCase(inputText)) },
              { label: 'Title Case', fn: () => setInputText(titleCase(inputText)) },
              { label: 'camelCase', fn: () => setInputText(camelCase(inputText)) },
              { label: 'PascalCase', fn: () => setInputText(pascalCase(inputText)) },
              { label: 'snake_case', fn: () => setInputText(inputText.toLowerCase().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '')) },
              { label: 'kebab-case', fn: () => setInputText(inputText.toLowerCase().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9-]/g, '')) },
              { label: 'CONSTANT_CASE', fn: () => setInputText(constantCase(inputText)) },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={preset.fn}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-amber-500 hover:text-white transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
