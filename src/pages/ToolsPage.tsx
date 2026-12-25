import React, { useEffect, useMemo, useState } from 'react';
import '../styles/nova-tool-redesign.css';
import { ArrowRight, Grid, List, Search, SlidersHorizontal, Star, WandSparkles, X } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import type { ToolSuite } from '../types';
import { ToolIcon } from '../components/ToolIcon';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { getMeaningfulTokens, searchTools, suggestTools } from '../discovery/toolSearch';
import { SuiteVisualCard } from '../components/SuiteVisualCard';
import { SearchHighlight } from '../components/SearchHighlight';

type SortMode = 'recommended' | 'az' | 'za' | 'favorites';

export const ToolsPage: React.FC = () => {
  const { currentPath, navigate, isFavorite, toggleFavorite, settings } = useNova();
  const { tools } = usePublicToolCatalog();

  const currentSuiteParam = useMemo(() => {
    try {
      const search = currentPath.includes('?') ? currentPath.split('?')[1] : '';
      const params = new URLSearchParams(search);
      const suite = params.get('suite') as ToolSuite | null;
      return suite && SUITES_DATA[suite] ? suite : null;
    } catch {
      return null;
    }
  }, [currentPath]);

  const currentQueryParam = useMemo(() => {
    try {
      const search = currentPath.includes('?') ? currentPath.split('?')[1].split('#')[0] : '';
      return new URLSearchParams(search).get('q') || '';
    } catch {
      return '';
    }
  }, [currentPath]);

  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>(() => {
    if (currentQueryParam) return 'all';
    if (currentSuiteParam) return currentSuiteParam;
    return settings.defaultSuite && settings.defaultSuite !== 'all' ? settings.defaultSuite : 'all';
  });
  const [searchQuery, setSearchQuery] = useState(() => currentQueryParam);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('recommended');

  useEffect(() => {
    if (currentQueryParam) return;
    if (currentSuiteParam) setSelectedSuite(currentSuiteParam);
    else if (!currentPath.includes('suite=')) {
      setSelectedSuite(settings.defaultSuite && settings.defaultSuite !== 'all' ? settings.defaultSuite : 'all');
    }
  }, [currentQueryParam, currentSuiteParam, currentPath, settings.defaultSuite]);

  // Deep links from the global search use /tools?q=... so the full directory
  // opens with that query already searching every active suite.
  useEffect(() => {
    if (!currentQueryParam) return;
    setSearchQuery(currentQueryParam);
    setFavoritesOnly(false);
    setSelectedSuite('all');
  }, [currentQueryParam]);

  const results = useMemo(() => {
    if (!searchQuery.trim()) return [];
    // Search once across the complete catalogue so a suite filter never hides
    // a valid match. The UI explains when a selected suite is paused for search.
    return searchTools(tools, searchQuery, { limit: 500 });
  }, [searchQuery, tools]);

  const filteredTools = useMemo(() => {
    let list = searchQuery.trim()
      ? results.map((result) => result.tool)
      : tools.filter((tool) => selectedSuite === 'all' || tool.suite === selectedSuite);
    if (favoritesOnly) list = list.filter((tool) => isFavorite(tool.slug));
    if (!searchQuery.trim()) {
      list = [...list].sort((a, b) => {
        if (sortMode === 'az') return a.name.localeCompare(b.name);
        if (sortMode === 'za') return b.name.localeCompare(a.name);
        if (sortMode === 'favorites') return Number(isFavorite(b.slug)) - Number(isFavorite(a.slug)) || a.name.localeCompare(b.name);
        return Number(!!b.featured) - Number(!!a.featured)
          || Number(!!b.popular) - Number(!!a.popular)
          || a.name.localeCompare(b.name);
      });
    } else if (sortMode === 'az' || sortMode === 'za') {
      list = [...list].sort((a, b) => sortMode === 'az' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
    }
    return list;
  }, [favoritesOnly, isFavorite, results, searchQuery, selectedSuite, sortMode, tools]);

  const reasonBySlug = useMemo(() => new Map(results.map((result) => [result.tool.slug, result.reason])), [results]);

  const handleSelectSuite = (suiteId: ToolSuite | 'all') => {
    setSelectedSuite(suiteId);
    navigate(suiteId === 'all' ? '/tools' : `/tools?suite=${suiteId}`);
  };

  const clearSearch = () => {
    setSearchQuery('');
    if (currentQueryParam) {
      navigate(selectedSuite === 'all' ? '/tools' : `/tools?suite=${selectedSuite}`);
    }
  };

  const clearFilters = () => {
    clearSearch();
    setFavoritesOnly(false);
    setSortMode('recommended');
  };

  const queryTerms = useMemo(() => getMeaningfulTokens(searchQuery), [searchQuery]);
  const suggestedTools = useMemo(() => {
    if (!searchQuery.trim() || filteredTools.length > 0) return [];
    return suggestTools(tools, searchQuery, 4);
  }, [filteredTools.length, searchQuery, tools]);

  const activeSuites = SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id));
  const featuredSuites = activeSuites
    .map((suite) => {
      const suiteTools = tools.filter((tool) => tool.suite === suite.id);
      const preferred = suiteTools.filter((tool) => tool.popular || tool.featured);
      return { suite, tools: suiteTools, picks: (preferred.length ? preferred : suiteTools).slice(0, 3) };
    })
    .slice(0, 3);

  return (
    <div className="nova-tools-directory min-w-0 animate-page-enter space-y-5 sm:space-y-7">
      <header className="relative overflow-hidden rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-5 shadow-lg shadow-violet-950/5 dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full" style={{ background: 'radial-gradient(circle, rgba(139,92,246,.13) 0%, transparent 70%)' }} />
        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-600 dark:text-violet-300">Visual tool directory</p>
            <h1 className="mt-1.5 text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {selectedSuite === 'all' ? 'All tools' : SUITES_DATA[selectedSuite].name}
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs text-slate-500 dark:text-slate-400">
              {selectedSuite === 'all'
                ? `${tools.length} tools across ${activeSuites.length} active suites. Every card opens its registered route.`
                : SUITES_DATA[selectedSuite].description}
            </p>
            <button type="button" onClick={() => navigate('/visual-finder')} className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-violet-600 hover:underline dark:text-violet-300">
              <WandSparkles className="h-3.5 w-3.5" /> Not sure of the name? Use the Visual Finder
            </button>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800/80">
              <button type="button" onClick={() => setViewMode('grid')} aria-label="Grid view" className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${viewMode === 'grid' ? 'bg-white text-violet-600 shadow-sm dark:bg-slate-900 dark:text-cyan-300' : 'text-slate-400'}`}><Grid className="h-4 w-4" /></button>
              <button type="button" onClick={() => setViewMode('list')} aria-label="List view" className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${viewMode === 'list' ? 'bg-white text-violet-600 shadow-sm dark:bg-slate-900 dark:text-cyan-300' : 'text-slate-400'}`}><List className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      </header>

      {selectedSuite !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/50">
          <p className="min-w-0 text-xs text-slate-500 dark:text-slate-400"><span className="font-bold text-slate-800 dark:text-white">{filteredTools.length}</span> {searchQuery.trim() ? 'matching tools across all suites' : 'tools in this suite'}</p>
          <button type="button" onClick={() => handleSelectSuite('all')} className="min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-violet-300 hover:text-violet-600 dark:border-slate-700 dark:text-slate-300">All suites</button>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="nova-search-field nova-directory-search">
          <span className="nova-search-field-icon" aria-hidden="true">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label="Search tools by name, task or keyword"
            placeholder="Search by task, e.g. “make my photo smaller”…"
            className="nova-search-input"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {searchQuery && (
            <button type="button" onClick={clearSearch} aria-label="Clear search" className="nova-search-icon-btn">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:contents">
          <button type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)} className={`inline-flex h-11 min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold ${favoritesOnly ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300'}`}>
            <Star className={`h-3.5 w-3.5 shrink-0 ${favoritesOnly ? 'fill-current' : ''}`} /> Favorites
          </button>
          <label className="flex h-11 min-h-11 min-w-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 dark:border-slate-800 dark:bg-slate-900/60">
            <SlidersHorizontal className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />
            <span className="sr-only">Sort tools</span>
            <select aria-label="Sort tools" value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} className="min-w-0 flex-1 border-0 bg-transparent text-[11px] font-semibold text-slate-700 outline-none sm:text-xs dark:text-slate-200">
              <option value="recommended">Recommended</option>
              <option value="az">A to Z</option>
              <option value="za">Z to A</option>
              <option value="favorites">Favorites first</option>
            </select>
          </label>
        </div>
      </div>

      {searchQuery.trim() && selectedSuite !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-500/20 bg-violet-50/70 px-4 py-3 text-xs text-slate-600 dark:bg-violet-500/10 dark:text-slate-300">
          <p className="min-w-0 leading-5">Searching all suites while “{searchQuery.trim()}” is active. The {SUITES_DATA[selectedSuite].name} filter is paused so no match is hidden.</p>
          <button type="button" onClick={clearSearch} className="min-h-10 rounded-xl border border-violet-300/50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100/70 dark:text-violet-200 dark:hover:bg-violet-500/15">Clear search &amp; view {SUITES_DATA[selectedSuite].name}</button>
        </div>
      )}

      {!searchQuery.trim() && selectedSuite === 'all' && (
        <section className="space-y-3" aria-labelledby="suite-explorer-title">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">Explore the ecosystem</p>
              <h2 id="suite-explorer-title" className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">Choose a suite</h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{activeSuites.length} active suites</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {featuredSuites.map(({ suite, tools: suiteTools, picks }) => (
              <SuiteVisualCard key={suite.id} suite={suite} count={suiteTools.length} picks={picks} onOpenSuite={() => handleSelectSuite(suite.id)} onOpenTool={(slug) => navigate(`/tools/${slug}`)} />
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeSuites.map((suite) => (
              <button key={suite.id} type="button" onClick={() => handleSelectSuite(suite.id)} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
                {suite.name} ({tools.filter((tool) => tool.suite === suite.id).length})
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400" aria-live="polite">
        Showing {filteredTools.length} of {tools.length} tools{searchQuery ? ` for “${searchQuery}”` : ''}.
      </p>

      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40 sm:px-6 sm:py-12">
          <Search className="mx-auto h-7 w-7 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-800 dark:text-white">No tools found</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">
            {searchQuery.trim() && suggestedTools.length > 0
              ? 'No exact match. Try a shorter search, another task, or one of these nearby tools.'
              : 'Try a shorter search, another task, or clear the favourites filter.'}
          </p>
          {suggestedTools.length > 0 && (
            <div className="mx-auto mt-5 w-full max-w-xl text-left">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[.14em] text-slate-500">Nearby tools</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {suggestedTools.map((tool) => {
                  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
                  return (
                    <button
                      key={tool.slug}
                      type="button"
                      onClick={() => navigate(`/tools/${tool.slug}`)}
                      className="flex min-h-14 min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}>
                        <ToolIcon name={tool.icon} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold leading-5 text-slate-900 dark:text-white">
                          <SearchHighlight text={tool.name} terms={queryTerms} />
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500 dark:text-slate-400">{tool.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={clearFilters} className="min-h-11 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Clear filters</button>
            <button type="button" onClick={() => navigate('/visual-finder')} className="min-h-11 rounded-xl border border-violet-300/50 px-4 py-2 text-xs font-semibold text-violet-600 dark:text-violet-300">Ask the Visual Finder instead</button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid auto-rows-fr grid-cols-1 gap-3 min-[520px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTools.map((tool) => (
            <ToolVisualCard
              key={tool.slug}
              tool={tool}
              favorite={isFavorite(tool.slug)}
              onToggleFavorite={toggleFavorite}
              onOpen={(slug) => navigate(`/tools/${slug}`)}
              reason={searchQuery ? reasonBySlug.get(tool.slug) : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filteredTools.map((tool) => {
            const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
            const favorite = isFavorite(tool.slug);
            return (
              <div key={tool.slug} className="group flex items-center justify-between gap-4 p-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/50" style={{ borderLeft: `3px solid ${suite.accentColor}` }}>
                <a
                  href={`/tools/${tool.slug}`}
                  onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); navigate(`/tools/${tool.slug}`); }}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}><ToolIcon name={tool.icon} className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">
                        {searchQuery ? <SearchHighlight text={tool.name} terms={queryTerms} /> : tool.name}
                      </span>
                      <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}>{suite.name}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                      {searchQuery ? <SearchHighlight text={tool.description} terms={queryTerms} /> : tool.description}
                    </span>
                    {searchQuery && reasonBySlug.get(tool.slug) && (
                      <span className="mt-0.5 block text-[10px] font-semibold text-violet-600 dark:text-violet-300">{reasonBySlug.get(tool.slug)}</span>
                    )}
                  </span>
                </a>
                <span className="flex shrink-0 items-center gap-3">
                  <button type="button" aria-label={favorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`} onClick={() => toggleFavorite(tool.slug)} className="rounded p-1 text-slate-400 hover:text-amber-500"><Star className={`h-4 w-4 ${favorite ? 'fill-amber-500 text-amber-500' : ''}`} /></button>
                  <ArrowRight aria-hidden="true" className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-violet-500" />
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ToolsPage;
