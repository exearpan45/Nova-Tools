import React, { useState, useMemo, useEffect } from 'react';
import '../styles/nova-tool-redesign.css';
import {
  Search, Grid, List, Star, Filter, ArrowRight, Sparkles, Check
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { ToolSuite } from '../types';
import { ToolIcon } from '../components/ToolIcon';

export const ToolsPage: React.FC = () => {
  const { currentPath, navigate, isFavorite, toggleFavorite, settings } = useNova();
  const { tools } = usePublicToolCatalog();

  // Parse URL query parameter from currentPath
  const currentSuiteParam = useMemo(() => {
    try {
      const search = currentPath.includes('?') ? currentPath.split('?')[1] : '';
      const params = new URLSearchParams(search);
      const s = params.get('suite') as ToolSuite | null;
      if (s && SUITES_DATA[s]) return s;
      return null;
    } catch {
      return null;
    }
  }, [currentPath]);

  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>(() => {
    if (currentSuiteParam) return currentSuiteParam;
    if (settings.defaultSuite && settings.defaultSuite !== 'all') return settings.defaultSuite;
    return 'all';
  });

  useEffect(() => {
    if (currentSuiteParam) {
      setSelectedSuite(currentSuiteParam);
    } else if (!currentPath.includes('suite=')) {
      setSelectedSuite(settings.defaultSuite && settings.defaultSuite !== 'all' ? settings.defaultSuite : 'all');
    }
  }, [currentSuiteParam, currentPath, settings.defaultSuite]);

  const handleToolCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, slug: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      navigate('/tools/' + slug);
    }
  };

  const handleSelectSuite = (suiteId: ToolSuite | 'all') => {
    setSelectedSuite(suiteId);
    if (suiteId === 'all') {
      navigate('/tools');
    } else {
      navigate(`/tools?suite=${suiteId}`);
    }
  };

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortMode, setSortMode] = useState<'recommended' | 'az' | 'za' | 'favorites'>('recommended');

  // Filter tools
  const filteredTools = useMemo(() => {
    return tools.filter((tool) => {
      const matchSuite = selectedSuite === 'all' || tool.suite === selectedSuite;
      const tokens = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const searchable = [tool.name, tool.description, tool.slug, ...tool.keywords].join(' ').toLowerCase();
      const matchSearch = tokens.length === 0 || tokens.every((token) => searchable.includes(token));
      const matchFavorite = !favoritesOnly || isFavorite(tool.slug);
      return matchSuite && matchSearch && matchFavorite;
    }).sort((a, b) => {
      if (sortMode === 'az') return a.name.localeCompare(b.name);
      if (sortMode === 'za') return b.name.localeCompare(a.name);
      if (sortMode === 'favorites') return Number(isFavorite(b.slug)) - Number(isFavorite(a.slug)) || a.name.localeCompare(b.name);
      return Number(!!b.popular) - Number(!!a.popular) || a.name.localeCompare(b.name);
    });
  }, [selectedSuite, searchQuery, favoritesOnly, sortMode, isFavorite, tools]);

  return (
    <div className="nova-tools-directory space-y-5 sm:space-y-8 animate-page-enter min-w-0">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-5 sm:p-7 dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] shadow-lg shadow-violet-950/5"><div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-violet-500/10 blur-3xl" /><div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {selectedSuite === 'all' ? 'Tools Directory' : SUITES_DATA[selectedSuite].name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {selectedSuite === 'all'
              ? `Browse all ${tools.length} client-side utilities across ${SUITE_LIST.length} suites`
              : SUITES_DATA[selectedSuite].description}
          </p>
        </div>

        {/* View mode toggle */}
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Grid view"
              aria-label="Grid view"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div></div>

      {/* The suite chooser is shown on the directory; a selected suite gets a focused workspace. */}
      {selectedSuite === 'all' && (
      <section className="nova-suite-explorer space-y-3" aria-labelledby="suite-explorer-title">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">Explore the ecosystem</p>
            <h2 id="suite-explorer-title" className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">Choose your studio</h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">12 focused suites</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
          {SUITE_LIST.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            return (
              <button
                key={suite.id}
                type="button"
                onClick={() => handleSelectSuite(suite.id)}
                aria-label={suite.name + " suite"}
                className="nova-suite-card group relative min-w-0 overflow-hidden rounded-2xl border p-3.5 sm:p-4 text-left transition-all"
                style={{ '--suite-accent': suite.accentColor } as React.CSSProperties}
              >
                <span className="pointer-events-none absolute -right-7 -top-8 h-20 w-20 rounded-full opacity-10 blur-2xl" style={{ backgroundColor: suite.accentColor }} />
                <span className="relative flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}>
                    <ToolIcon name={suite.icon} className="h-4.5 w-4.5" />
                  </span>
                  <span className="rounded-full px-2 py-1 text-[10px] font-bold tabular-nums" style={{ backgroundColor: `${suite.accentColor}16`, color: suite.accentColor }}>{count} tools</span>
                </span>
                <span className="relative mt-3 block text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{suite.name}</span>
                <span className="relative mt-1 block text-[10px] sm:text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">{suite.description}</span>
                <span className="relative mt-3 flex items-center gap-1 text-[10px] font-bold" style={{ color: suite.accentColor }}>Explore suite <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" /></span>
              </button>
            );
          })}
        </div>
      </section>
      )}

      {/* Suite filters remain available from the directory view. */}
      {selectedSuite === 'all' && (
      <>
      {/* Mobile suite picker: avoids a tiny 12-tab strip on phones. */}
      <div className="sm:hidden">
        <label htmlFor="mobile-suite-filter" className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
          Browse by category
        </label>
        <select
          id="mobile-suite-filter"
          value={selectedSuite}
          onChange={(e) => handleSelectSuite(e.target.value as ToolSuite | 'all')}
          className="w-full min-h-11 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          <option value="all">All Tools ({tools.length})</option>
          {SUITE_LIST.map((suite) => (
            <option key={suite.id} value={suite.id}>
              {suite.name} ({tools.filter((tool) => tool.suite === suite.id).length})
            </option>
          ))}
        </select>
      </div>

      {/* Desktop/tablet suite tabs */}
      <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar -mx-1 px-1 sm:mx-0">
        <button
          onClick={() => handleSelectSuite('all')}
          className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            selectedSuite === 'all'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
              : 'bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-cyan-500/50'
          }`}
        >
          All Tools ({tools.length})
        </button>
        {SUITE_LIST.map((suite) => {
          const count = tools.filter((t) => t.suite === suite.id).length;

          return (
            <button
              key={suite.id}
              onClick={() => handleSelectSuite(suite.id)}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-cyan-500/50"
            >
              <span>{suite.name}</span>
              <span
                className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400"
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      </>
      )}

      {selectedSuite !== 'all' && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{SUITES_DATA[selectedSuite].name} workspace</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{filteredTools.length} tools available in this suite</p>
          </div>
          <button type="button" onClick={() => handleSelectSuite('all')} className="shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">All suites</button>
        </div>
      )}

      {/* Search, sort and favourites controls */}
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tools by name, task or keyword"
            placeholder={`Search ${selectedSuite === 'all' ? 'all' : SUITES_DATA[selectedSuite].name} tools...`}
            className="w-full pl-10 pr-4 py-2.5 sm:py-3 text-xs rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-900 dark:text-white placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <button type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${favoritesOnly ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300'}`}>
          <Star className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-current' : ''}`} /> Favorites
        </button>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900/60">
          <span className="text-[11px] text-slate-500">Sort</span>
          <select aria-label="Sort tools" value={sortMode} onChange={(e) => setSortMode(e.target.value as typeof sortMode)} className="min-w-0 border-0 bg-transparent py-2 text-xs font-semibold text-slate-700 outline-none dark:text-slate-200">
            <option value="recommended">Recommended</option>
            <option value="az">A to Z</option>
            <option value="za">Z to A</option>
            <option value="favorites">Favorites first</option>
          </select>
        </label>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400" aria-live="polite">Showing {filteredTools.length} of {tools.length} tools. Search by what you want to do, not just the tool name.</p>

      {/* Tools Content: Grid or List */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <Search className="mx-auto h-7 w-7 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-800 dark:text-white">No tools found</h2>
          <p className="mt-1 text-sm text-slate-500">Try a shorter search or clear the favourites filter.</p>
          <button type="button" onClick={() => { setSearchQuery(''); setFavoritesOnly(false); setSortMode('recommended'); }} className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Clear filters</button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {filteredTools.map((tool) => {
            const suite = SUITES_DATA[tool.suite];
            const isFav = isFavorite(tool.slug);

            return (
              <div
                key={tool.slug}
                onClick={() => navigate(`/tools/${tool.slug}`)}
                onKeyDown={(event) => handleToolCardKeyDown(event, tool.slug)}
                role="link"
                tabIndex={0}
                aria-label={tool.name + " tool"}
                className="p-4 sm:p-5 min-w-0 rounded-2xl border bg-white dark:bg-slate-900/50 hover:shadow-lg cursor-pointer transition-all active:scale-[0.98] group flex flex-col justify-between"
                style={{ borderColor: `${suite.accentColor}55`, boxShadow: `inset 3px 0 0 ${suite.accentColor}70` }}
              >
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider truncate max-w-[80px] sm:max-w-none"
                      style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}
                    >
                      {suite.name}
                    </span>
                    <button
                      type="button"
                      aria-label={isFav ? "Remove " + tool.name + " from favorites" : "Add " + tool.name + " to favorites"}
                      title={isFav ? "Remove from favorites" : "Add to favorites"}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(tool.slug);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-amber-500 transition-colors"
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`} />
                    </button>
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors line-clamp-2 break-words">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400">
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Local</span>
                  <span className="group-hover:text-cyan-500 font-semibold flex items-center gap-0.5">
                    Open <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm divide-y divide-slate-100 dark:divide-slate-800">
          {filteredTools.map((tool) => {
            const suite = SUITES_DATA[tool.suite];
            const isFav = isFavorite(tool.slug);

            return (
              <div
                key={tool.slug}
                onClick={() => navigate(`/tools/${tool.slug}`)}
                onKeyDown={(event) => handleToolCardKeyDown(event, tool.slug)}
                role="link"
                tabIndex={0}
                aria-label={tool.name + " tool"}
                className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer transition-colors group"
                style={{ borderLeft: `3px solid ${suite.accentColor}` }}
              >
                <div className="flex items-center gap-3 truncate">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold"
                    style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors">
                        {tool.name}
                      </span>
                      <span
                        className="px-1.5 py-0.2 rounded text-[10px] uppercase font-bold"
                        style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}
                      >
                        {suite.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate max-w-xl">{tool.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(tool.slug);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-amber-500"
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`} />
                  </button>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
