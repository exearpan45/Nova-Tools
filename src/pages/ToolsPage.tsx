import React, { useEffect, useMemo, useState } from 'react';
import '../styles/nova-tool-redesign.css';
import '../styles/nova-editorial.css';
import '../styles/nova-workspace.css';
import '../styles/nova-atlas.css';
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
    <div className="atlas-directory nova-tools-directory min-w-0 animate-page-enter">
      <header className="atlas-directory-head">
        <div className="atlas-directory-copy">
          <p className="atlas-directory-kicker"><span>{tools.length}</span> tools in the index</p>
          <h1>{selectedSuite === 'all' ? 'Find the right tool.' : SUITES_DATA[selectedSuite].name}</h1>
          <p>
            {selectedSuite === 'all'
              ? 'Search by name or describe the job. Filter by suite, choose a view, and open any registered tool directly.'
              : SUITES_DATA[selectedSuite].description}
          </p>
          <button type="button" onClick={() => navigate('/visual-finder')} className="atlas-directory-link">
            <WandSparkles className="h-3.5 w-3.5" /> Not sure of the name? Describe the task instead
          </button>
        </div>
        <div className="atlas-directory-plate" aria-hidden="true">
          <span className="atlas-directory-plate-label">Complete index</span>
          <strong>{tools.length}</strong>
          <span className="atlas-directory-plate-sub">{activeSuites.length} suites, one address</span>
          <span className="atlas-directory-plate-grid" />
        </div>
      </header>

      {selectedSuite !== 'all' && (
        <div className="atlas-directory-context">
          <p><span>{filteredTools.length}</span> {searchQuery.trim() ? 'matching tools across all suites' : 'tools in this suite'}</p>
          <button type="button" onClick={() => handleSelectSuite('all')}>All suites</button>
        </div>
      )}

      <div className="atlas-filter-bar">
        <div className="nova-search-field nova-directory-search atlas-directory-search">
          <span className="nova-search-field-icon" aria-hidden="true">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label="Search tools by name, task or keyword"
            placeholder="Search by task, name or keyword…"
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
        <div className="atlas-filter-tools">
          <button type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)} className={`atlas-filter-btn${favoritesOnly ? ' is-active' : ''}`}>
            <Star className={`h-3.5 w-3.5 shrink-0 ${favoritesOnly ? 'fill-current' : ''}`} /> Favorites
          </button>
          <label className="atlas-sort-field">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">Sort tools</span>
            <select aria-label="Sort tools" value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}>
              <option value="recommended">Recommended</option>
              <option value="az">A to Z</option>
              <option value="za">Z to A</option>
              <option value="favorites">Favorites first</option>
            </select>
          </label>
          <div className="atlas-view-toggle" role="group" aria-label="Directory view">
            <button type="button" onClick={() => setViewMode('grid')} aria-label="Grid view" aria-pressed={viewMode === 'grid'}><Grid className="h-4 w-4" /></button>
            <button type="button" onClick={() => setViewMode('list')} aria-label="List view" aria-pressed={viewMode === 'list'}><List className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {searchQuery.trim() && selectedSuite !== 'all' && (
        <div className="atlas-directory-note">
          <p>Searching all suites while “{searchQuery.trim()}” is active. The {SUITES_DATA[selectedSuite].name} filter is paused so no match is hidden.</p>
          <button type="button" onClick={clearSearch}>Clear search &amp; view {SUITES_DATA[selectedSuite].name}</button>
        </div>
      )}

      {!searchQuery.trim() && selectedSuite === 'all' && (
        <section className="atlas-suite-section" aria-labelledby="suite-explorer-title">
          <div className="atlas-suite-heading">
            <div>
              <p>Three places to begin</p>
              <h2 id="suite-explorer-title">Choose a suite</h2>
            </div>
            <span>{activeSuites.length} active suites</span>
          </div>
          <div className="atlas-suite-grid">
            {featuredSuites.map(({ suite, tools: suiteTools, picks }) => (
              <SuiteVisualCard key={suite.id} suite={suite} count={suiteTools.length} picks={picks} onOpenSuite={() => handleSelectSuite(suite.id)} onOpenTool={(slug) => navigate(`/tools/${slug}`)} />
            ))}
          </div>
          <div className="atlas-suite-chips">
            {activeSuites.map((suite) => (
              <button key={suite.id} type="button" onClick={() => handleSelectSuite(suite.id)}>
                {suite.name} <span>{tools.filter((tool) => tool.suite === suite.id).length}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="atlas-result-count" aria-live="polite">
        Showing <strong>{filteredTools.length}</strong> of {tools.length} tools{searchQuery ? ` for “${searchQuery}”` : ''}.
      </p>

      {filteredTools.length === 0 ? (
        <div className="atlas-directory-empty">
          <Search className="mx-auto h-7 w-7" />
          <h2>No tools found</h2>
          <p>
            {searchQuery.trim() && suggestedTools.length > 0
              ? 'No exact match. Try a shorter search, another task, or one of these nearby tools.'
              : 'Try a shorter search, another task, or clear the favourites filter.'}
          </p>
          {suggestedTools.length > 0 && (
            <div className="atlas-nearby">
              <p className="atlas-nearby-label">Nearby tools</p>
              <div className="atlas-nearby-grid">
                {suggestedTools.map((tool) => (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => navigate(`/tools/${tool.slug}`)}
                    className="atlas-nearby-tool"
                  >
                    <span className="atlas-nearby-icon">
                      <ToolIcon name={tool.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="atlas-nearby-name">
                        <SearchHighlight text={tool.name} terms={queryTerms} />
                      </span>
                      <span className="atlas-nearby-desc">{tool.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="atlas-directory-empty-actions">
            <button type="button" onClick={clearFilters} className="atlas-btn atlas-btn--solid">Clear filters</button>
            <button type="button" onClick={() => navigate('/visual-finder')} className="atlas-btn atlas-btn--line">Ask the Visual Finder instead</button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="atlas-card-grid">
          {filteredTools.map((tool, index) => (
            <ToolVisualCard
              key={tool.slug}
              tool={tool}
              favorite={isFavorite(tool.slug)}
              onToggleFavorite={toggleFavorite}
              onOpen={(slug) => navigate(`/tools/${slug}`)}
              reason={searchQuery ? reasonBySlug.get(tool.slug) : undefined}
              position={index + 1}
            />
          ))}
        </div>
      ) : (
        <div className="atlas-tool-list">
          {filteredTools.map((tool) => {
            const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
            const favorite = isFavorite(tool.slug);
            return (
              <div key={tool.slug} className="atlas-tool-row group">
                <a
                  href={`/tools/${tool.slug}`}
                  onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); navigate(`/tools/${tool.slug}`); }}
                  className="atlas-tool-row-link"
                >
                  <span className="atlas-tool-row-icon"><ToolIcon name={tool.icon} className="h-[18px] w-[18px]" /></span>
                  <span className="atlas-tool-row-copy">
                    <span className="atlas-tool-row-title">
                      {searchQuery ? <SearchHighlight text={tool.name} terms={queryTerms} /> : tool.name}
                      <span className="atlas-tool-row-suite">{suite.name}</span>
                    </span>
                    <span className="atlas-tool-row-desc">
                      {searchQuery ? <SearchHighlight text={tool.description} terms={queryTerms} /> : tool.description}
                    </span>
                    {searchQuery && reasonBySlug.get(tool.slug) && (
                      <span className="atlas-tool-row-reason">{reasonBySlug.get(tool.slug)}</span>
                    )}
                  </span>
                </a>
                <span className="atlas-tool-row-actions">
                  <button
                    type="button"
                    aria-label={favorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
                    aria-pressed={favorite}
                    onClick={() => toggleFavorite(tool.slug)}
                    className={`atlas-tool-row-fav${favorite ? ' is-active' : ''}`}
                  >
                    <Star className={`h-3.5 w-3.5 ${favorite ? 'fill-current' : ''}`} aria-hidden="true" />
                  </button>
                  <ArrowRight aria-hidden="true" className="atlas-tool-row-arrow h-4 w-4" />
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
