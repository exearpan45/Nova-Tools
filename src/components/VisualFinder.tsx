import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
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
  const listboxId = useId();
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

  const openBestMatch = () => {
    if (results[selected]) open(results[selected].tool.slug);
    else if (suggestions[0]) open(suggestions[0].slug);
    else inputRef.current?.focus();
  };

  return (
    <div className={`nova-finder relative w-full ${hero ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
      <div
        className={`nova-finder-bar group flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition sm:gap-3 sm:px-4 sm:py-3 ${
          hero
            ? 'border-violet-300/25 bg-[#070C18]/90 shadow-[0_16px_50px_-26px_rgba(118,87,255,.75)] backdrop-blur-xl focus-within:border-cyan-300/60 focus-within:ring-2 focus-within:ring-violet-500/25'
            : 'border-slate-200 bg-white shadow-lg shadow-violet-950/5 focus-within:border-violet-400 dark:border-white/10 dark:bg-[#0B1322]/90'
        }`}
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${hero ? 'bg-violet-400/15 text-violet-200' : 'bg-violet-500/10 text-violet-600 dark:text-violet-300'}`}>
          <WandSparkles className="h-4 w-4" aria-hidden="true" />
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
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={Boolean(query)}
          aria-controls={listboxId}
          aria-activedescendant={query && results[selected] ? `${listboxId}-option-${selected}` : undefined}
          className={`!min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-sm !shadow-none !outline-none focus:!border-0 focus:!shadow-none sm:!text-[15px] ${hero ? 'text-white placeholder:text-slate-400' : 'placeholder:text-slate-400'}`}
        />
        {query && (
          <button
            type="button"
            onClick={() => { setQuery(''); inputRef.current?.focus(); }}
            aria-label="Clear search"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {query ? (
          <button
            type="button"
            onClick={openBestMatch}
            aria-label={results[selected] ? `Open ${results[selected].tool.name}` : 'Find a tool'}
            title={results[selected] ? `Open ${results[selected].tool.name}` : 'Find a tool'}
            className={`nova-finder-submit flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 text-white shadow-[0_8px_24px_-10px_rgba(118,87,255,.9)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${!results[selected] && !suggestions[0] ? 'opacity-60' : ''}`}
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd className={`hidden rounded-md border px-2 py-1 text-[10px] font-semibold sm:block ${hero ? 'border-white/10 bg-white/10 text-slate-300' : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-white/10 dark:bg-white/[.04]'}`}>
            Enter ↵
          </kbd>
        )}
      </div>

      {!query && (
        <div className={`${hero ? 'mt-2 hidden sm:block' : 'mt-3'}`}>
          {hero && <p className="mb-1.5 px-1 text-[9px] font-bold uppercase tracking-[.18em] text-violet-200/70">Try a task</p>}
          <div className="flex flex-wrap gap-1.5 sm:gap-2" aria-label="Popular tasks to try">
            {prompts.slice(0, hero ? 3 : 6).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => { setQuery(prompt); inputRef.current?.focus(); }}
                className={`rounded-full border font-semibold transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${hero ? 'px-2.5 py-1 text-[9.5px]' : 'px-3 py-1.5 text-[10px]'} ${
                  hero
                    ? 'border-violet-200/15 bg-white/[.04] text-slate-300 hover:border-cyan-200/45 hover:bg-cyan-200/[.07] hover:text-white'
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
          id={listboxId}
          className={`mt-2 overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${
            hero ? 'border-violet-300/20 bg-[#0A1022]/98' : 'border-slate-200 bg-white/98 dark:border-white/10 dark:bg-[#0A1120]/98'
          }`}
          role="listbox"
          aria-label="Tool recommendations"
        >
          <div className={`flex items-center justify-between gap-2 border-b px-4 py-2 ${hero ? 'border-white/[.07]' : 'border-slate-100 dark:border-white/[.06]'}`}>
            <span className={`text-[9px] font-bold uppercase tracking-[.18em] ${hero ? 'text-violet-200/80' : 'text-violet-600 dark:text-violet-300'}`}>
              NOVA Visual Finder
            </span>
            <span className={`text-[10px] ${hero ? 'text-slate-400' : 'text-slate-400'}`} aria-live="polite">
              {results.length > 0 ? `${results.length} matching tools` : 'No direct match'}
            </span>
          </div>

          {results.length > 0 ? results.map((result, index) => {
            const suite = SUITES_DATA[result.tool.suite] || SUITES_DATA.utility;
            const visual = getToolVisual(result.tool);
            return (
              <button
                key={result.tool.slug}
                id={`${listboxId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === selected}
                onMouseEnter={() => setSelected(index)}
                onClick={() => open(result.tool.slug)}
                className={`flex w-full items-start gap-3 border-b px-4 py-3 text-left transition last:border-0 ${
                  index === selected
                    ? hero ? 'bg-violet-400/[.10]' : 'bg-violet-50/70 dark:bg-white/[.05]'
                    : 'border-transparent'
                } ${hero ? 'border-white/[.05]' : 'border-slate-100 dark:border-white/[.05]'}`}
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10" style={{ backgroundColor: `${visual.secondary}18`, color: visual.secondary }}>
                  <ToolIcon name={result.tool.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold">{result.tool.name}</span>
                    <span className={`rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${hero ? 'border-violet-300/20 bg-violet-400/10 text-violet-100' : 'border-violet-500/15 bg-violet-500/10 text-violet-700 dark:border-violet-300/20 dark:bg-violet-400/10 dark:text-violet-200'}`}>
                      {suite.name}
                    </span>
                  </span>
                  <span className={`mt-0.5 block truncate text-[10px] ${hero ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>{result.tool.description}</span>
                  {result.reason && (
                    <span className={`mt-1 flex items-center gap-1 text-[9px] font-semibold ${hero ? 'text-cyan-200/80' : 'text-violet-600 dark:text-violet-300'}`}>
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" /> {result.reason}{result.matched.length ? `: ${result.matched.join(', ')}` : ''}
                    </span>
                  )}
                </span>
                <ArrowUpRight className={`mt-1 h-3.5 w-3.5 shrink-0 ${hero ? 'text-cyan-200' : 'text-violet-500 dark:text-cyan-200'}`} aria-hidden="true" />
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
                    <ArrowRight className="ml-auto h-3 w-3 shrink-0" aria-hidden="true" />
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
              <span className="inline-flex items-center gap-1.5"><Search className="h-3 w-3" aria-hidden="true" /> Open the full Visual Finder</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
