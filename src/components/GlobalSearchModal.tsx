import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Compass, CornerDownLeft, GitFork, History, Layers,
  Search, Sparkles, Star, X,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { SUITE_LIST } from '../data/suitesData';
import { trackSearchPerformed } from '../utils/analytics';
import { getMeaningfulTokens } from '../discovery/toolSearch';
import {
  getDestinationEntries, getPopularToolEntries, getSearchScopeLabel, getToolSearchEntry,
  searchGlobal, suggestGlobal, suggestSearchQueries,
  type GlobalSearchEntry, type GlobalSearchResult,
} from '../discovery/globalSearch';
import { ToolIcon } from './ToolIcon';
import { SearchHighlight } from './SearchHighlight';

interface SearchSection {
  id: string;
  title: string;
  hint?: string;
  entries: GlobalSearchResult[];
}

function asResult(entry: GlobalSearchEntry, extra: Partial<GlobalSearchResult> = {}): GlobalSearchResult {
  return { ...entry, score: 0, reason: '', matched: [], ...extra };
}

function EntryIcon({ entry }: { entry: GlobalSearchEntry }) {
  if (entry.kind === 'tool' || entry.kind === 'suite') {
    return <ToolIcon name={entry.icon || 'Wrench'} className="h-[18px] w-[18px]" />;
  }
  if (entry.kind === 'workflow') return <GitFork className="h-[18px] w-[18px]" aria-hidden="true" />;
  if (entry.kind === 'guide') return <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />;
  if (entry.kind === 'studio') return <Layers className="h-[18px] w-[18px]" aria-hidden="true" />;
  return <Compass className="h-[18px] w-[18px]" aria-hidden="true" />;
}

const MAX_VISIBLE_RESULTS = 24;

export const GlobalSearchModal: React.FC = () => {
  const { tools } = usePublicToolCatalog();
  const {
    searchOpen,
    setSearchOpen,
    navigate,
    favorites,
    recentTools,
    workflows,
    recentSearches,
    recordSearchQuery,
    removeRecentSearch,
    clearRecentSearches,
  } = useNova();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const listboxId = useId();

  const close = useCallback(() => setSearchOpen(false), [setSearchOpen]);

  // Manage focus, page scroll and state when the dialog opens or closes.
  useEffect(() => {
    if (!searchOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setScope('all');
    setSelectedIndex(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 35);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [searchOpen]);

  const filters = useMemo(() => {
    const activeSuites = new Set(tools.map((tool) => tool.suite));
    return [
      { id: 'all', label: 'All' },
      { id: 'studios', label: 'Studios & Hubs' },
      ...SUITE_LIST.filter((suite) => activeSuites.has(suite.id)).map((suite) => ({ id: suite.id, label: suite.name })),
    ];
  }, [tools]);

  useEffect(() => {
    if (!filters.some((filter) => filter.id === scope)) setScope('all');
  }, [filters, scope]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, scope]);

  // Keep the active category chip visible in the horizontally scrolling bar.
  useEffect(() => {
    const bar = filtersRef.current;
    if (!bar) return;
    const active = bar.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!active) return;
    const target = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, target), behavior: 'auto' });
  }, [scope, searchOpen]);

  const filterLabel = getSearchScopeLabel(scope);
  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;

  // Search the complete catalogue once per query; scopes filter that live set,
  // so changing category never runs a separate, incomplete search.
  const allResults = useMemo(
    () => (hasQuery ? searchGlobal(tools, workflows, query, { scope: 'all', limit: 800 }) : []),
    [hasQuery, query, tools, workflows],
  );

  const scopedResults = useMemo(() => {
    if (!hasQuery) return [];
    if (scope === 'all') return allResults;
    if (scope === 'studios') return allResults.filter((entry) => entry.kind !== 'tool');
    return allResults.filter((entry) => entry.kind === 'tool' && entry.suite === scope);
  }, [allResults, hasQuery, scope]);

  const crossScopeResults = useMemo(() => {
    if (!hasQuery || scope === 'all' || scopedResults.length > 0 || allResults.length === 0) return [];
    return allResults.slice(0, 4);
  }, [allResults, hasQuery, scope, scopedResults.length]);

  const suggestionEntries = useMemo(() => {
    if (!hasQuery || scopedResults.length > 0 || allResults.length > 0) return [];
    return suggestGlobal(tools, workflows, query, { scope: 'all', limit: 4 });
  }, [allResults.length, hasQuery, query, scopedResults.length, tools, workflows]);

  const suggestedQueries = useMemo(() => {
    if (!hasQuery || scopedResults.length > 0 || allResults.length > 0) return [];
    return suggestSearchQueries(tools, query, 4);
  }, [allResults.length, hasQuery, query, scopedResults.length, tools]);

  const toolsBySlug = useMemo(() => new Map(tools.map((tool) => [tool.slug, tool])), [tools]);

  // Empty query: real recent tools, popular/featured registry tools and live destinations.
  const emptySections = useMemo<SearchSection[]>(() => {
    if (hasQuery) return [];
    const sections: SearchSection[] = [];
    const usedPaths = new Set<string>();
    const push = (id: string, title: string, entries: GlobalSearchEntry[], hint?: string, max = 12) => {
      const unique = entries.filter((entry) => {
        if (usedPaths.has(entry.path)) return false;
        usedPaths.add(entry.path);
        return true;
      }).slice(0, max);
      if (unique.length) sections.push({ id, title, hint, entries: unique.map((entry) => asResult(entry)) });
    };

    const includesTools = scope === 'all' || (scope !== 'studios' && SUITE_LIST.some((suite) => suite.id === scope));
    if (includesTools) {
      if (scope === 'all' && recentTools.length > 0) {
        const recentEntries = recentTools.slice(0, 4)
          .map((item) => toolsBySlug.get(item.slug))
          .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
          .map((tool) => ({ ...getToolSearchEntry(tool, favorites), isRecent: true }));
        push('recent-tools', 'Recent tools', recentEntries, undefined, 4);
      }
      const popular = getPopularToolEntries(tools, scope, scope === 'all' ? 8 : 14, favorites);
      push(
        'popular-tools',
        scope === 'all' ? 'Popular & featured tools' : `Popular in ${filterLabel}`,
        popular,
        scope === 'all' ? 'Featured first, then popular tools from the live registry.' : undefined,
        scope === 'all' ? 8 : 14,
      );
    }

    if (scope === 'all' || scope === 'studios') {
      const destinations = getDestinationEntries(tools, workflows)
        .filter((entry) => entry.kind !== 'guide')
        .slice(0, scope === 'all' ? 5 : 24);
      push(
        'destinations',
        scope === 'all' ? 'Studios & destinations' : 'Studios, hubs & workflows',
        destinations,
        scope === 'studios' ? 'Type to search every suite, workflow, guide and navigation page.' : undefined,
        scope === 'all' ? 5 : 24,
      );
    }
    if (scope === 'all' && sections.length === 0) {
      push('popular-fallback', 'Popular tools', getPopularToolEntries(tools, 'all', 8, favorites), undefined, 8);
    }
    return sections;
  }, [favorites, filterLabel, hasQuery, recentTools, scope, tools, toolsBySlug, workflows]);

  const resultSections = useMemo<SearchSection[]>(() => {
    if (!hasQuery) return emptySections;
    if (scopedResults.length > 0) {
      return [{
        id: 'results',
        title: `${scopedResults.length} ${scopedResults.length === 1 ? 'result' : 'results'} for “${trimmedQuery}”`,
        entries: scopedResults.slice(0, MAX_VISIBLE_RESULTS),
      }];
    }
    if (crossScopeResults.length > 0) {
      return [{
        id: 'cross-scope',
        title: 'Matches in other categories',
        hint: `No matches in ${filterLabel}. Open a result below or search all categories.`,
        entries: crossScopeResults,
      }];
    }
    if (suggestionEntries.length > 0) {
      return [{
        id: 'suggestions',
        title: 'Nearby tools & destinations',
        entries: suggestionEntries,
      }];
    }
    return [];
  }, [crossScopeResults, emptySections, filterLabel, hasQuery, scopedResults, suggestionEntries, trimmedQuery]);

  const navEntries = useMemo(() => resultSections.flatMap((section) => section.entries), [resultSections]);
  const highlightQueryTerms = useMemo(() => getMeaningfulTokens(query), [query]);

  useEffect(() => {
    if (selectedIndex >= navEntries.length) setSelectedIndex(0);
  }, [navEntries.length, selectedIndex]);

  useEffect(() => {
    if (!searchOpen) return;
    const activeOption = document.getElementById(`${listboxId}-option-${selectedIndex}`);
    activeOption?.scrollIntoView({ block: 'nearest' });
  }, [listboxId, navEntries.length, searchOpen, selectedIndex, query, scope]);

  const recordIfUseful = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length >= 2) recordSearchQuery(clean);
  }, [recordSearchQuery]);

  const openEntry = useCallback((entry: GlobalSearchResult | GlobalSearchEntry) => {
    const clean = query.trim();
    if (clean.length >= 2) {
      recordSearchQuery(clean);
      trackSearchPerformed(allResults.length, scope);
    }
    setSearchOpen(false);
    navigate(entry.path);
  }, [allResults.length, navigate, query, recordSearchQuery, scope, setSearchOpen]);

  const applySearchTerm = useCallback((term: string) => {
    setScope('all');
    setQuery(term);
    setSelectedIndex(0);
    inputRef.current?.focus();
  }, []);

  const openToolsSearch = useCallback(() => {
    const clean = query.trim();
    if (!clean) return;
    recordSearchQuery(clean);
    trackSearchPerformed(allResults.length, scope);
    setSearchOpen(false);
    navigate(`/tools?q=${encodeURIComponent(clean)}`);
  }, [allResults.length, navigate, query, recordSearchQuery, scope, setSearchOpen]);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.nativeEvent.isComposing) return;
    const total = navEntries.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (total > 0) setSelectedIndex((index) => (index + 1) % total);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (total > 0) setSelectedIndex((index) => (index - 1 + total) % total);
      return;
    }
    if (event.key === 'Home' && total > 0) {
      event.preventDefault();
      setSelectedIndex(0);
      return;
    }
    if (event.key === 'End' && total > 0) {
      event.preventDefault();
      setSelectedIndex(total - 1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const active = navEntries[selectedIndex];
      if (active) {
        openEntry(active);
      } else if (hasQuery) {
        openToolsSearch();
      }
    }
  };

  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!searchOpen) return null;

  const visibleToolResults = scopedResults.filter((entry) => entry.kind === 'tool').length;
  const showViewAll = scopedResults.length > MAX_VISIBLE_RESULTS && visibleToolResults > 0;
  const statusText = hasQuery
    ? (scopedResults.length > 0
        ? `${scopedResults.length} ${scopedResults.length === 1 ? 'result' : 'results'} for ${trimmedQuery}`
        : crossScopeResults.length > 0
          ? `No matches in ${filterLabel}. ${allResults.length} matches in other categories.`
          : suggestionEntries.length > 0
            ? `No exact matches for ${trimmedQuery}. Showing nearby results.`
            : `No matches for ${trimmedQuery}`)
    : `${navEntries.length} popular tools and destinations`;

  const noResults = hasQuery && scopedResults.length === 0 && crossScopeResults.length === 0 && suggestionEntries.length === 0;
  const showSuggestionNotice = hasQuery && scopedResults.length === 0 && crossScopeResults.length === 0 && suggestionEntries.length > 0;

  return (
    <div
      className="nova-search-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="nova-search-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search NOVA Tools"
        onKeyDown={handleDialogKeyDown}
      >
        <div className="nova-search-header" role="search">
          <div className="nova-search-field">
            <span className="nova-search-field-icon" aria-hidden="true">
              <Search className="h-5 w-5" />
            </span>
            <input
              ref={inputRef}
              id="nova-global-search-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
              role="combobox"
              aria-label="Search NOVA Tools, studios, workflows and guides"
              aria-expanded={navEntries.length > 0}
              aria-controls={navEntries.length > 0 ? listboxId : undefined}
              aria-autocomplete="list"
              aria-activedescendant={navEntries.length > 0 && navEntries[selectedIndex] ? `${listboxId}-option-${selectedIndex}` : undefined}
              className="nova-search-input"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
              placeholder="Search tools, studios, workflows…"
            />
            {query && (
              <button
                type="button"
                className="nova-search-icon-btn"
                onClick={() => {
                  setQuery('');
                  setSelectedIndex(0);
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button type="button" className="nova-search-close" onClick={close} aria-label="Close search">
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="nova-search-close-text">Close</span>
          </button>
        </div>

        <div ref={filtersRef} className="nova-search-filters" role="group" aria-label="Search categories">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className="nova-search-filter"
              aria-pressed={scope === filter.id}
              onClick={() => {
                setScope(filter.id);
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="nova-search-sr" role="status" aria-live="polite">{statusText}</div>

        <div className="nova-search-scroll">
          {!hasQuery && recentSearches.length > 0 && (
            <div className="nova-search-recents">
              <div className="nova-search-recents-head">
                <span className="nova-search-recents-title">
                  <History className="h-3.5 w-3.5" aria-hidden="true" /> Recent searches
                </span>
                <button type="button" className="nova-search-clear-history" onClick={clearRecentSearches}>
                  Clear history
                </button>
              </div>
              <div className="nova-search-recent-list">
                {recentSearches.map((term) => (
                  <div className="nova-search-recent-chip" key={term}>
                    <button
                      type="button"
                      className="nova-search-recent-term"
                      onClick={() => applySearchTerm(term)}
                      aria-label={`Search for ${term}`}
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      className="nova-search-recent-remove"
                      onClick={() => removeRecentSearch(term)}
                      aria-label={`Remove recent search ${term}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {crossScopeResults.length > 0 && (
            <div className="nova-search-empty" style={{ paddingBottom: '0.15rem' }}>
              <span className="nova-search-empty-icon" aria-hidden="true">
                <Search className="h-5 w-5" />
              </span>
              <h2 className="nova-search-empty-title">No matches in {filterLabel}</h2>
              <p className="nova-search-empty-text">
                Found {allResults.length} matching {allResults.length === 1 ? 'result' : 'results'} in other categories.
              </p>
              <div className="nova-search-empty-actions">
                <button
                  type="button"
                  className="nova-search-action-btn is-primary"
                  onClick={() => {
                    setScope('all');
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                >
                  Search all categories
                </button>
              </div>
            </div>
          )}

          {showSuggestionNotice && (
            <div className="nova-search-empty" style={{ paddingBottom: '0.15rem' }}>
              <span className="nova-search-empty-icon" aria-hidden="true">
                <Sparkles className="h-5 w-5" />
              </span>
              <h2 className="nova-search-empty-title">No exact matches for “{trimmedQuery}”</h2>
              <p className="nova-search-empty-text">
                Check the spelling or try a different keyword. These real tools and destinations from NOVA are close alternatives.
              </p>
            </div>
          )}

          {noResults && (
            <div className="nova-search-empty">
              <span className="nova-search-empty-icon" aria-hidden="true">
                <Sparkles className="h-5 w-5" />
              </span>
              <h2 className="nova-search-empty-title">No results for “{trimmedQuery}”</h2>
              <p className="nova-search-empty-text">
                Check the spelling, use fewer words, or try one of these popular searches from the live tool registry.
              </p>
              {suggestedQueries.length > 0 && (
                <>
                  <p className="nova-search-empty-text" style={{ marginTop: '0.2rem', fontWeight: 600 }}>Try searching for</p>
                  <div className="nova-search-suggestion-chips">
                    {suggestedQueries.map((term) => (
                      <button key={term} type="button" className="nova-search-suggestion-chip" onClick={() => applySearchTerm(term)}>
                        {term}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="nova-search-empty-actions">
                <button type="button" className="nova-search-action-btn" onClick={openToolsSearch}>
                  Search the full directory
                </button>
                <button
                  type="button"
                  className="nova-search-action-btn"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate('/visual-finder');
                  }}
                >
                  Open Visual Finder <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {resultSections.length > 0 && (
            <div
              className="nova-search-results"
              id={listboxId}
              role="listbox"
              aria-label={hasQuery ? 'Search results' : 'Popular tools and destinations'}
            >
              {(() => {
                let optionIndex = 0;
                return resultSections.map((section) => (
                  <div
                    key={section.id}
                    className="nova-search-section"
                    role="group"
                    aria-labelledby={`${listboxId}-${section.id}-title`}
                  >
                    <div id={`${listboxId}-${section.id}-title`} className="nova-search-section-title">
                      {section.title}
                    </div>
                    {section.hint && <p className="nova-search-section-hint">{section.hint}</p>}
                    {section.entries.map((entry) => {
                      const index = optionIndex;
                      optionIndex += 1;
                      const terms = entry.matched.length
                        ? Array.from(new Set([...highlightQueryTerms, ...entry.matched]))
                        : highlightQueryTerms;
                      const selected = index === selectedIndex;
                      return (
                        <button
                          key={entry.id}
                          id={`${listboxId}-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          tabIndex={-1}
                          className="nova-search-result"
                          style={{ '--nova-search-accent': entry.accentColor } as React.CSSProperties}
                          onClick={() => openEntry(entry)}
                        >
                          <span className="nova-search-result-icon" aria-hidden="true">
                            <EntryIcon entry={entry} />
                          </span>
                          <span className="nova-search-result-main">
                            <span className="nova-search-result-head">
                              <span className="nova-search-result-title">
                                <SearchHighlight text={entry.title} terms={terms} />
                              </span>
                              <span className="nova-search-result-badge">
                                {entry.isFavorite && <Star className="mr-1 h-2.5 w-2.5 fill-current" aria-hidden="true" />}
                                {entry.badge}
                              </span>
                            </span>
                            <span className="nova-search-result-desc">
                              <SearchHighlight text={entry.subtitle} terms={terms} />
                            </span>
                            {entry.reason && (
                              <span className="nova-search-result-reason">
                                <Sparkles className="h-3 w-3" aria-hidden="true" /> {entry.reason}
                              </span>
                            )}
                          </span>
                          <span className="nova-search-result-arrow" aria-hidden="true">
                            {selected ? <CornerDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ));
              })()}
            </div>
          )}

          {showViewAll && (
            <div style={{ padding: '0.15rem 0.65rem 0.9rem' }}>
              <button type="button" className="nova-search-action-btn" onClick={openToolsSearch} style={{ width: '100%' }}>
                View all {visibleToolResults} matching tools in the directory
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="nova-search-footer">
          <div className="nova-search-footer-group">
            <span><span className="nova-search-kbd">↑</span> <span className="nova-search-kbd">↓</span> Navigate</span>
            <span><span className="nova-search-kbd">Enter</span> Open</span>
            <span><span className="nova-search-kbd">Esc</span> Close</span>
          </div>
          <span>All tools, studios, workflows &amp; guides included</span>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearchModal;
