import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Search, Sparkles, WandSparkles, X } from 'lucide-react';
import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { searchTools, suggestTools } from '../discovery/toolSearch';
import { ToolIcon } from './ToolIcon';
import { getToolVisual } from '../discovery/toolVisuals';

interface VisualFinderProps {
  tools: ToolDefinition[];
  onOpen: (slug: string) => void;
  variant?: 'hero' | 'panel';
  placeholder?: string;
  prompts?: string[];
  showAllLink?: boolean;
  onOpenAll?: () => void;
}

const DEFAULT_PROMPTS = [
  'Compress my image',
  'Convert PDF to Word',
  'Generate a QR code',
  'Calculate my percentage',
  'Format JSON',
  'Merge PDF files',
];

export const VisualFinder: React.FC<VisualFinderProps> = ({
  tools,
  onOpen,
  variant = 'panel',
  placeholder = 'Describe what you want to do…',
  prompts = DEFAULT_PROMPTS,
  showAllLink = false,
  onOpenAll,
}) => {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hero = variant === 'hero';

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 120);
    return () => window.clearTimeout(timer);
  }, [query]);

  const results = useMemo(() => {
    if (!debounced.trim()) return [];
    return searchTools(tools, debounced, { limit: 6 });
  }, [debounced, tools]);

  const suggestions = useMemo(() => {
    if (!debounced.trim() || results.length > 0) return [];
    return suggestTools(tools, debounced, 4);
  }, [debounced, results.length, tools]);

  useEffect(() => setSelected(0), [debounced]);

  const open = (slug: string) => onOpen(slug);

  return (
    <div className={`relative w-full ${hero ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
      <div
        className={`group flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition ${
          hero
            ? 'border-white/15 bg-[#070C18]/80 shadow-2xl shadow-black/30 backdrop-blur-xl focus-within:border-cyan-300/60'
            : 'border-slate-200 bg-white shadow-lg shadow-violet-950/5 focus-within:border-violet-400 dark:border-white/10 dark:bg-[#0B1322]/90'
        }`}
      >
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${hero ? 'bg-cyan-300/10 text-cyan-200' : 'bg-violet-500/10 text-violet-600 dark:text-violet-300'}`}>
          <WandSparkles className="h-4 w-4" />
        </span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setSelected((index) => Math.min(index + 1, Math.max(0, results.length - 1)));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setSelected((index) => Math.max(0, index - 1));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              if (results[selected]) open(results[selected].tool.slug);
              else if (suggestions[0]) open(suggestions[0].slug);
            } else if (event.key === 'Escape') {
              setQuery('');
            }
          }}
          placeholder={placeholder}
          aria-label="NOVA Visual Finder search"
          className={`!min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-sm !shadow-none !outline-none focus:!border-0 focus:!shadow-none ${hero ? 'text-white placeholder:text-slate-500' : 'placeholder:text-slate-400'}`}
        />
        {query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); inputRef.current?.focus(); }}
            aria-label="Clear search"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className={`hidden rounded-md border px-2 py-1 text-[10px] font-semibold sm:block ${hero ? 'border-white/10 bg-white/10 text-slate-300' : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-white/10 dark:bg-white/[.04]'}`}>
            Enter ↵
          </kbd>
        )}
      </div>

      {!query && (
        <div className={`mt-3 ${hero ? "hidden sm:block" : ""}`}>
          {hero && <p className="mb-2 px-1 text-[9px] font-bold uppercase tracking-[.18em] text-cyan-200/65">Try a task</p>}
          <div className="flex flex-wrap gap-2" aria-label="Popular tasks to try">
          {prompts.slice(0, hero ? 4 : 6).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => { setQuery(prompt); inputRef.current?.focus(); }}
              className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold transition duration-200 hover:-translate-y-0.5 ${
                hero
                  ? 'border-cyan-200/15 bg-white/[.035] text-slate-300 hover:border-cyan-200/45 hover:bg-cyan-200/[.07] hover:text-white'
                  : 'border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-600 dark:border-white/10 dark:text-slate-400 dark:hover:text-cyan-200'
              }`}
            >
              {prompt}
            </button>
          ))}
          </div>
        </div>
      )}

      {query && (
        <div
          className={`mt-2 overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${
            hero ? 'border-white/10 bg-[#0A1120]/97' : 'border-slate-200 bg-white/98 dark:border-white/10 dark:bg-[#0A1120]/98'
          }`}
          role="listbox"
          aria-label="Tool recommendations"
        >
          <div className={`flex items-center justify-between gap-2 border-b px-4 py-2 ${hero ? 'border-white/[.06]' : 'border-slate-100 dark:border-white/[.06]'}`}>
            <span className={`text-[9px] font-bold uppercase tracking-[.18em] ${hero ? 'text-cyan-200/80' : 'text-violet-600 dark:text-violet-300'}`}>
              NOVA Visual Finder
            </span>
            <span className={`text-[10px] ${hero ? 'text-slate-500' : 'text-slate-400'}`}>
              {results.length > 0 ? `${results.length} matching tools` : 'No direct match'}
            </span>
          </div>

          {results.length > 0 ? results.map((result, index) => {
            const suite = SUITES_DATA[result.tool.suite] || SUITES_DATA.utility;
            const visual = getToolVisual(result.tool);
            return (
              <button
                key={result.tool.slug}
                type="button"
                role="option"
                aria-selected={index === selected}
                onMouseEnter={() => setSelected(index)}
                onClick={() => open(result.tool.slug)}
                className={`flex w-full items-start gap-3 border-b px-4 py-3 text-left transition last:border-0 ${
                  index === selected
                    ? hero ? 'bg-white/[.07]' : 'bg-violet-50/70 dark:bg-white/[.05]'
                    : 'border-transparent'
                } ${hero ? 'border-white/[.05]' : 'border-slate-100 dark:border-white/[.05]'}`}
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10" style={{ backgroundColor: `${visual.accent}20`, color: visual.secondary }}>
                  <ToolIcon name={result.tool.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold">{result.tool.name}</span>
                    <span className="rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider" style={{ backgroundColor: `${suite.accentColor}20`, color: suite.accentColor }}>
                      {suite.name}
                    </span>
                  </span>
                  <span className={`mt-0.5 block truncate text-[10px] ${hero ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>{result.tool.description}</span>
                  {result.reason && (
                    <span className={`mt-1 flex items-center gap-1 text-[9px] font-semibold ${hero ? 'text-cyan-200/80' : 'text-violet-600 dark:text-violet-300'}`}>
                      <Sparkles className="h-2.5 w-2.5" /> {result.reason}{result.matched.length ? `: ${result.matched.join(', ')}` : ''}
                    </span>
                  )}
                </span>
                <ArrowUpRight className={`mt-1 h-3.5 w-3.5 shrink-0 ${hero ? 'text-cyan-200' : 'text-violet-500 dark:text-cyan-200'}`} />
              </button>
            );
          }) : (
            <div className="px-4 py-4">
              <p className={`text-xs font-semibold ${hero ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'}`}>
                No tool matches “{query}” yet.
              </p>
              <p className={`mt-1 text-[10px] ${hero ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                Try a task in different words, or start with one of these nearby tools.
              </p>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {suggestions.map((tool) => (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => open(tool.slug)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[10px] font-semibold transition ${
                      hero ? 'border-white/10 text-slate-300 hover:border-cyan-300/40 hover:text-white' : 'border-slate-200 text-slate-600 hover:border-violet-300 dark:border-white/10 dark:text-slate-300'
                    }`}
                  >
                    <ToolIcon name={tool.icon} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tool.name}</span>
                    <ArrowRight className="ml-auto h-3 w-3 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {showAllLink && onOpenAll && results.length > 0 && (
            <button
              type="button"
              onClick={onOpenAll}
              className={`flex w-full items-center justify-between px-4 py-2.5 text-[10px] font-bold ${hero ? 'text-cyan-200 hover:bg-white/[.06]' : 'text-violet-600 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-white/[.04]'}`}
            >
              <span className="inline-flex items-center gap-1.5"><Search className="h-3 w-3" /> Open the full Visual Finder</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
