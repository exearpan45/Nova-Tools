import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Shuffle,
  Sparkles, WandSparkles, X,
} from 'lucide-react';
import type { ToolDefinition, ToolSuite } from '../types';
import { SUITE_LIST } from '../data/suitesData';
import { buildCatalogCollections } from '../discovery/liveCatalog';
import { searchTools } from '../discovery/toolSearch';
import { ToolVisualCard } from './ToolVisualCard';

interface LiveCatalogProps {
  tools: ToolDefinition[];
  onOpenTool: (slug: string) => void;
  onOpenSuite: (suite: ToolSuite) => void;
  isFavorite?: (slug: string) => boolean;
  onToggleFavorite?: (slug: string) => void;
  /** Rotation interval in milliseconds. Ten seconds is the default. */
  intervalMs?: number;
  /** Admin switch: when false, the catalogue stays on one collection. */
  rotationEnabled?: boolean;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const update = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export const LiveCatalog: React.FC<LiveCatalogProps> = ({
  tools,
  onOpenTool,
  onOpenSuite,
  isFavorite,
  onToggleFavorite,
  intervalMs = 10_000,
  rotationEnabled = true,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [seed] = useState(() => Math.floor(Math.random() * 2_000_000) + 1);
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [pageHidden, setPageHidden] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);

  // A hidden tab must not keep a rotation timer alive.
  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const collections = useMemo(() => buildCatalogCollections(tools, seed), [tools, seed]);
  const total = collections.length;
  const safeIndex = total > 0 ? index % total : 0;
  const collection = total > 0 ? collections[safeIndex] : undefined;

  const searchActive = query.trim().length > 0;
  const directoryTools = useMemo(() => {
    if (searchActive) return searchTools(tools, query, { suite: selectedSuite === 'all' ? undefined : selectedSuite, limit: 200 }).map((result) => result.tool);
    return tools.filter((tool) => selectedSuite === 'all' || tool.suite === selectedSuite);
  }, [query, searchActive, selectedSuite, tools]);

  const rotationPaused = paused || hovered || searchActive || !rotationEnabled || reducedMotion || pageHidden;

  const goTo = useCallback((next: number) => {
    if (total === 0) return;
    setIndex(((next % total) + total) % total);
    setCycle((value) => value + 1);
  }, [total]);

  const step = useCallback((direction: 1 | -1) => {
    if (total === 0) return;
    setPaused(true);
    setIndex((value) => ((value + direction) % total + total) % total);
    setCycle((value) => value + 1);
  }, [total]);

  // One timer per collection. It is cleared on every change and on unmount,
  // so duplicate timers cannot stack up.
  useEffect(() => {
    if (rotationPaused || total <= 1) return;
    const timer = window.setTimeout(() => {
      setIndex((value) => (value + 1) % total);
      setCycle((value) => value + 1);
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [cycle, index, intervalMs, rotationPaused, total]);

  const togglePause = () => {
    setPaused((value) => !value);
    setCycle((value) => value + 1);
  };

  const shuffleOne = () => {
    if (tools.length === 0) return;
    const pick = tools[Math.floor(Math.random() * tools.length)];
    setPaused(true);
    onOpenTool(pick.slug);
  };

  if (total === 0 || !collection) {
    return (
      <section id="nova-tool-catalogue" className="scroll-mt-6 rounded-3xl border border-dashed border-slate-300 p-10 text-center dark:border-white/15">
        <p className="text-sm font-bold text-slate-800 dark:text-white">The catalogue is loading.</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Registered tools appear here as soon as the registry is ready.</p>
      </section>
    );
  }

  const progressDuration = rotationEnabled ? intervalMs : 0;

  return (
    <section id="nova-tool-catalogue" className="nova-live-catalog scroll-mt-6 space-y-6">
      {/* Header + controls */}
      <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#070C18] px-4 py-6 text-white shadow-[0_26px_70px_-40px_rgba(118,87,255,.7)] sm:px-7 sm:py-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0">
          <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-violet-600/25 blur-[90px]" />
          <div className="absolute -bottom-32 left-10 h-64 w-64 rounded-full bg-cyan-500/15 blur-[95px]" />
          <div className="absolute inset-0 opacity-[.07]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.35) 1px, transparent 1px)', backgroundSize: '38px 38px', maskImage: 'linear-gradient(to bottom, black, transparent)' }} />
        </div>

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200">
              <Sparkles className="h-3.5 w-3.5" /> Live catalogue
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              The complete collection, in motion.
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              {tools.length} real tools rotate through curated collections every {Math.round(intervalMs / 1000)} seconds. Every card opens its registered route.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={shuffleOne}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-3.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              <Shuffle className="h-3.5 w-3.5" /> Surprise me
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-pressed={paused}
              disabled={!rotationEnabled}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-3.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10 disabled:opacity-50"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Resume rotation' : 'Pause rotation'}
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous collection"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[.06] text-white transition hover:bg-white/10"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next collection"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[.06] text-white transition hover:bg-white/10"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Collection stage */}
        <div
          ref={viewportRef}
          className="relative z-10 mt-6"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setHovered(true)}
          onBlurCapture={() => setHovered(false)}
          aria-live="off"
        >
          <div
            key={`${collection.id}-${cycle}`}
            className="nova-catalog-enter rounded-2xl border border-white/[.08] bg-white/[.03] p-4 backdrop-blur-md sm:p-5"
            style={{ minHeight: '19rem' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: collection.accent }}>
                  {collection.eyebrow}
                </p>
                <h3 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">{collection.title}</h3>
                <p className="mt-1 max-w-2xl text-[11px] leading-5 text-slate-400">{collection.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-white/10 bg-white/[.04] px-2.5 py-1 text-[10px] font-semibold tabular-nums text-slate-300">
                  {collection.tools.length} of {tools.length}
                </span>
                {collection.suite && (
                  <button
                    type="button"
                    onClick={() => {
                      setHovered(false);
                      onOpenSuite(collection.suite as ToolSuite);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[.04] px-2.5 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-white/10"
                  >
                    View category <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {collection.tools.map((tool, toolIndex) => (
                <div
                  key={`${collection.id}-${tool.slug}`}
                  className={`min-w-0 ${toolIndex >= 3 ? 'hidden sm:block' : ''}`}
                >
                  <ToolVisualCard
                    tool={tool}
                    compact
                    favorite={isFavorite ? isFavorite(tool.slug) : undefined}
                    onToggleFavorite={onToggleFavorite}
                    onOpen={(slug) => {
                      setPaused(true);
                      onOpenTool(slug);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Progress + dots */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="h-1 min-w-[70px] flex-1 overflow-hidden rounded-full bg-white/10" role="presentation">
              <div
                key={`progress-${collection.id}-${cycle}`}
                className="nova-catalog-progress h-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${collection.accent}, #7DE2FF)`,
                  animationDuration: `${progressDuration}ms`,
                  animationPlayState: rotationPaused ? 'paused' : 'running',
                }}
              />
            </div>
            <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
              {collections.map((item, dotIndex) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setPaused(true); goTo(dotIndex); }}
                  aria-label={`Show collection: ${item.title}`}
                  aria-current={dotIndex === safeIndex ? 'true' : undefined}
                  title={item.title}
                  className={`h-2 rounded-full transition-all ${dotIndex === safeIndex ? 'w-6 bg-cyan-300' : 'w-2 bg-white/25 hover:bg-white/50'}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Searchable full directory */}
      <div className="space-y-4">
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-violet-700 dark:text-violet-300">Search the whole collection</p>
          <h3 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Every NOVA tool, one search away.</h3>
          <p className="mx-auto mt-2 max-w-2xl text-xs leading-6 text-slate-500 dark:text-slate-400">Search by task, keyword or name. Rotation pauses while you search.</p>
        </div>

        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg shadow-violet-950/5 focus-within:border-violet-400 dark:border-white/10 dark:bg-slate-900/80">
          <WandSparkles className="h-5 w-5 shrink-0 text-violet-500" />
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setVisibleCount(12); }}
            placeholder="Try “make my photo smaller” or “convert pdf to word”…"
            aria-label="Search all NOVA tools"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear catalogue search" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-4 w-4" /></button>}
          <span className="hidden text-[10px] font-semibold text-slate-400 sm:block">{directoryTools.length} matches</span>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => { setSelectedSuite('all'); setVisibleCount(12); }} className={`rounded-full border px-3.5 py-2 text-[11px] font-bold transition ${selectedSuite === 'all' ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300'}`}>
            All tools ({tools.length})
          </button>
          {SUITE_LIST.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            if (count === 0) return null;
            return (
              <button key={suite.id} type="button" onClick={() => { setSelectedSuite(suite.id); setVisibleCount(12); }} className={`rounded-full border px-3.5 py-2 text-[11px] font-bold transition ${selectedSuite === suite.id ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300'}`}>
                {suite.name} ({count})
              </button>
            );
          })}
        </div>

        {directoryTools.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {directoryTools.slice(0, visibleCount).map((tool) => (
              <ToolVisualCard
                key={tool.slug}
                tool={tool}
                favorite={isFavorite ? isFavorite(tool.slug) : undefined}
                onToggleFavorite={onToggleFavorite}
                onOpen={onOpenTool}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
            <p className="text-sm font-bold text-slate-800 dark:text-white">No tools match “{query}”.</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try fewer words, a different task, or browse a category.</p>
            <button type="button" onClick={() => { setQuery(''); setSelectedSuite('all'); }} className="mt-3 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white">Clear filters</button>
          </div>
        )}

        {visibleCount < directoryTools.length && (
          <div className="flex justify-center">
            <button type="button" onClick={() => setVisibleCount((count) => count + 12)} className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-white px-5 py-2.5 text-xs font-bold text-violet-700 transition hover:bg-violet-50 dark:border-violet-400/30 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-400/10">
              Load more tools <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
