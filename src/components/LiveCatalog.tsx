import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Search, Shuffle, Sparkles, X,
} from 'lucide-react';
import type { ToolDefinition, ToolSuite } from '../types';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { searchTools } from '../discovery/toolSearch';
import { ToolVisualCard } from './ToolVisualCard';
import {
  CATALOG_PAGE_SIZE,
  getCatalogPageItems,
  paginateCatalog,
} from '../utils/catalogPagination';

interface LiveCatalogProps {
  tools: ToolDefinition[];
  onOpenTool: (slug: string) => void;
  onOpenSuite: (suite: ToolSuite) => void;
  isFavorite?: (slug: string) => boolean;
  onToggleFavorite?: (slug: string) => void;
  /** Rotation interval in milliseconds. Ten seconds is the default. */
  intervalMs?: number;
  /** Admin switch: when false, the catalogue stays on one page. */
  rotationEnabled?: boolean;
}

function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return compact;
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

const editorialOrder = (a: ToolDefinition, b: ToolDefinition) =>
  Number(!!b.featured) - Number(!!a.featured)
  || Number(!!b.popular) - Number(!!a.popular)
  || a.name.localeCompare(b.name);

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
  const isCompactViewport = useIsCompactViewport();
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>('all');
  const [pageHidden, setPageHidden] = useState(false);

  // A hidden tab must not keep a rotation timer alive.
  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const searchActive = query.trim().length > 0;

  // One live source: the registered tools passed by the homepage. Search keeps
  // relevance order; browsing uses a stable editorial order. No tool is added
  // or dropped when the list is split into pages.
  const orderedTools = useMemo(() => {
    if (searchActive) {
      return searchTools(tools, query, {
        suite: selectedSuite === 'all' ? undefined : selectedSuite,
        limit: 400,
      }).map((result) => result.tool);
    }
    const filtered = tools.filter((tool) => selectedSuite === 'all' || tool.suite === selectedSuite);
    return [...filtered].sort(editorialOrder);
  }, [query, searchActive, selectedSuite, tools]);

  const pagination = useMemo(
    () => paginateCatalog(orderedTools, page, CATALOG_PAGE_SIZE),
    [orderedTools, page],
  );
  const { items: pageTools, totalPages, totalItems, from, to } = pagination;
  const currentPage = pagination.page;
  const pageItems = useMemo(() => getCatalogPageItems(totalPages, currentPage), [totalPages, currentPage]);
  const visiblePageTools = isCompactViewport && !mobileExpanded ? pageTools.slice(0, 3) : pageTools;

  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);

  const filterLocksRotation = searchActive || selectedSuite !== 'all';
  const rotationPaused = paused || hovered || !rotationEnabled || reducedMotion || pageHidden || filterLocksRotation || totalPages <= 1;

  const goToPage = useCallback((nextPage: number, manual = true) => {
    const target = Math.min(Math.max(1, nextPage), totalPages);
    if (manual) setPaused(true);
    setPage(target);
    setCycle((value) => value + 1);
  }, [totalPages]);

  const stepPage = useCallback((direction: 1 | -1) => {
    if (totalPages <= 1) return;
    const next = ((currentPage - 1 + direction + totalPages) % totalPages) + 1;
    goToPage(next, true);
  }, [currentPage, goToPage, totalPages]);

  // One timer per page. It is cleared on every change and on unmount, so
  // duplicate timers cannot stack up. Focus or hover inside the stage pauses it.
  useEffect(() => {
    if (rotationPaused) return;
    const timer = window.setTimeout(() => {
      setPage((value) => (Math.min(value, totalPages) % totalPages) + 1);
      setCycle((value) => value + 1);
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [cycle, currentPage, intervalMs, rotationPaused, totalPages]);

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

  useEffect(() => {
    setMobileExpanded(false);
  }, [currentPage, selectedSuite, query]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setPage(1);
    setCycle((current) => current + 1);
  };

  const handleSuiteChange = (suite: ToolSuite | 'all') => {
    setSelectedSuite(suite);
    setPage(1);
    setCycle((current) => current + 1);
  };

  const clearFilters = () => {
    setQuery('');
    setSelectedSuite('all');
    setPage(1);
    setCycle((current) => current + 1);
  };

  const handlePaginationKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepPage(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepPage(1);
    }
  };

  if (tools.length === 0) {
    return (
      <section id="nova-tool-catalogue" className="nova-catalog scroll-mt-24">
        <div className="nova-catalog-panel">
          <div className="nova-catalog-empty">
            <span className="nova-catalog-empty-icon" aria-hidden="true"><Sparkles className="h-5 w-5" /></span>
            <p className="mt-3 text-sm font-bold" style={{ color: 'var(--nova-text-primary)' }}>The catalogue is loading.</p>
            <p className="mt-1 max-w-md text-xs leading-6" style={{ color: 'var(--nova-text-secondary)' }}>
              Registered tools appear here as soon as the registry is ready.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const selectedSuiteName = selectedSuite === 'all' ? '' : (SUITES_DATA[selectedSuite]?.name || '');
  const activeFilters = searchActive || selectedSuite !== 'all';
  const rotationEligible = rotationEnabled && !filterLocksRotation && totalPages > 1 && !reducedMotion;
  const resultsSummary = searchActive
    ? `${totalItems} ${totalItems === 1 ? 'match' : 'matches'} for “${query.trim()}”`
    : selectedSuite !== 'all'
      ? `${totalItems} ${totalItems === 1 ? 'tool' : 'tools'} in ${selectedSuiteName}`
      : `${totalItems} registered ${totalItems === 1 ? 'tool' : 'tools'}`;
  const pageTransitionKey = `${currentPage}-${selectedSuite}-${searchActive ? query.trim() : 'all'}`;
  const progressDuration = Math.max(1000, intervalMs);

  return (
    <section id="nova-tool-catalogue" className="nova-catalog scroll-mt-24">
      <div className="nova-catalog-panel">
        {/* Header + primary controls */}
        <div className="nova-catalog-head">
          <div className="nova-catalog-head-copy">
            <span className="nova-catalog-eyebrow">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Live catalogue
            </span>
            <h2 className="nova-catalog-title">Every tool. Clearly organised.</h2>
            <p className="nova-catalog-lede">
              {isCompactViewport && !mobileExpanded ? 'A quick preview of useful tools. Expand to browse the full catalogue.' : `Browse the live NOVA registry, ${CATALOG_PAGE_SIZE} tools at a time, or search and filter by category. Every card opens its registered route.`}
            </p>
          </div>

          <div className={`nova-catalog-controls ${isCompactViewport && !mobileExpanded ? "max-[767px]:hidden" : ""}`} aria-label="Catalogue controls">
            <button type="button" onClick={shuffleOne} className="nova-catalog-control">
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" /> Surprise me
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-pressed={paused}
              disabled={!rotationEligible && !paused}
              title={!rotationEnabled ? 'Rotation is turned off in site settings.' : filterLocksRotation ? 'Rotation pauses while you search or filter.' : undefined}
              className="nova-catalog-control"
            >
              {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
              {paused ? 'Resume rotation' : 'Pause rotation'}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepPage(-1)}
                disabled={totalPages <= 1}
                aria-label="Previous catalogue page"
                className="nova-catalog-control nova-catalog-icon-control"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => stepPage(1)}
                disabled={totalPages <= 1}
                aria-label="Next catalogue page"
                className="nova-catalog-control nova-catalog-icon-control"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className={`nova-catalog-search ${isCompactViewport && !mobileExpanded ? "hidden" : ""}`}>
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--nova-brand-purple)' }} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search by tool name, task or keyword…"
            aria-label="Search all NOVA tools"
            type="search"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button type="button" onClick={() => handleQueryChange('')} aria-label="Clear catalogue search" className="nova-catalog-clear">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <span className="nova-catalog-search-count" aria-hidden="true">
            {searchActive ? `${totalItems} ${totalItems === 1 ? 'match' : 'matches'}` : `${totalItems} ${totalItems === 1 ? 'tool' : 'tools'}`}
          </span>
        </div>

        {/* Category chips: one scrolling row on small screens, wrapped on wide screens. */}
        <div className={`nova-catalog-chips ${isCompactViewport && !mobileExpanded ? "hidden" : ""}`} role="group" aria-label="Filter catalogue by category">
          <button
            type="button"
            aria-pressed={selectedSuite === 'all'}
            onClick={() => handleSuiteChange('all')}
            className="nova-catalog-chip"
          >
            All tools ({tools.length})
          </button>
          {SUITE_LIST.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            if (count === 0) return null;
            return (
              <button
                key={suite.id}
                type="button"
                aria-pressed={selectedSuite === suite.id}
                onClick={() => handleSuiteChange(suite.id)}
                className="nova-catalog-chip"
              >
                {suite.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Results meta and the stage. Focus or hover inside pauses rotation. */}
        <div
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setHovered(true)}
          onBlurCapture={() => setHovered(false)}
        >
          <div className="nova-catalog-results-meta">
            <p role="status" aria-live={rotationPaused ? 'polite' : 'off'} aria-atomic="true">
              {from === 0
                ? resultsSummary
                : <>Showing <strong>{from}–{to}</strong> of <strong>{totalItems}</strong> {totalItems === 1 ? 'tool' : 'tools'}{searchActive ? ` for “${query.trim()}”` : selectedSuite !== 'all' ? ` in ${selectedSuiteName}` : ''}.</>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {selectedSuite !== 'all' && (
                <button type="button" onClick={() => onOpenSuite(selectedSuite)} className="nova-catalog-control">
                  Open category <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <span className="nova-catalog-pagination-status">Page {currentPage} of {totalPages}</span>
            </div>
          </div>

          {pageTools.length > 0 ? (
            <div key={pageTransitionKey} className="nova-catalog-grid nova-catalog-page-enter" aria-live="off">
              {visiblePageTools.map((tool, index) => (
                <ToolVisualCard
                  key={tool.slug}
                  tool={tool}
                  compact
                  position={from + index}
                  favorite={isFavorite ? isFavorite(tool.slug) : undefined}
                  onToggleFavorite={onToggleFavorite}
                  onOpen={(slug) => {
                    setPaused(true);
                    onOpenTool(slug);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="nova-catalog-empty">
              <span className="nova-catalog-empty-icon" aria-hidden="true"><Search className="h-5 w-5" /></span>
              <p className="mt-3 text-sm font-bold" style={{ color: 'var(--nova-text-primary)' }}>
                No tools match {searchActive ? `“${query.trim()}”` : 'these filters'}.
              </p>
              <p className="mt-1 max-w-md text-xs leading-6" style={{ color: 'var(--nova-text-secondary)' }}>
                Try fewer words, choose another category, or clear the filters to see all {tools.length} registered tools.
              </p>
              <button type="button" onClick={clearFilters} className="nova-catalog-control mt-4">
                Clear filters
              </button>
            </div>
          )}

          {isCompactViewport && (
            <div className="mt-4 flex flex-col items-center gap-2">
              <button type="button" onClick={() => setMobileExpanded((value) => !value)} aria-expanded={mobileExpanded} className="nova-catalog-control w-full justify-center">
                {mobileExpanded ? 'Show compact preview' : `Explore full catalogue · ${totalItems} tools`}
                <ArrowRight className={`h-3.5 w-3.5 transition-transform ${mobileExpanded ? 'rotate-90' : ''}`} aria-hidden="true" />
              </button>
              {!mobileExpanded && totalItems > 3 && <p className="text-center text-xs" style={{ color: 'var(--nova-text-secondary)' }}>Showing 3 featured tools · Expand to search and browse every category</p>}
            </div>
          )}

          {/* Rotation progress + pagination. Arrow keys move between pages. */}
          <div className={`nova-catalog-progress-track ${isCompactViewport && !mobileExpanded ? "hidden" : ""}`} role="presentation">
            <div
              key={`progress-${currentPage}-${cycle}`}
              className="nova-catalog-progress"
              style={{
                animationDuration: `${progressDuration}ms`,
                animationPlayState: rotationPaused ? 'paused' : 'running',
                opacity: rotationEligible || paused ? 1 : 0.35,
              }}
            />
          </div>

          <div className={`nova-catalog-pagination ${isCompactViewport && !mobileExpanded ? "hidden" : ""}`} onKeyDown={handlePaginationKeyDown}>
            <button
              type="button"
              onClick={() => stepPage(-1)}
              disabled={totalPages <= 1}
              aria-label="Previous catalogue page"
              className="nova-catalog-control"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Previous
            </button>

            <nav className="nova-catalog-pagination-controls" aria-label="Catalogue pages">
              {pageItems.map((item) => item.page === null ? (
                <span key={item.key} className="nova-catalog-page-gap" aria-hidden="true">…</span>
              ) : (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => goToPage(item.page as number)}
                  aria-label={`Page ${item.page}`}
                  aria-current={item.page === currentPage ? 'page' : undefined}
                  className="nova-catalog-page-btn"
                >
                  {item.page}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <span className="nova-catalog-pagination-status" aria-hidden="true">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => stepPage(1)}
                disabled={totalPages <= 1}
                aria-label="Next catalogue page"
                className="nova-catalog-control"
              >
                Next <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
