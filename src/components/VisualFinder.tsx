import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, Compass, CornerDownLeft, GitFork, Layers, Search, Sparkles, X,
} from 'lucide-react';
import type { ToolDefinition, WorkflowDefinition } from '../types';
import { getMeaningfulTokens } from '../discovery/toolSearch';
import {
  searchGlobal, suggestGlobal,
  type GlobalSearchEntry, type GlobalSearchResult,
} from '../discovery/globalSearch';
import { ToolIcon } from './ToolIcon';
import { SearchHighlight } from './SearchHighlight';

const DEFAULT_PROMPTS = [
  'Make my photo smaller',
  'Compress a PDF',
  'Format JSON',
  'Create a QR code',
  'Count words in text',
];

interface VisualFinderProps {
  tools: ToolDefinition[];
  onOpen: (slug: string) => void;
  /** Optional route opener so studios, workflows and guides can open too. */
  onOpenPath?: (path: string) => void;
  workflows?: WorkflowDefinition[];
  variant?: 'hero' | 'panel';
  placeholder?: string;
  prompts?: string[];
  showAllLink?: boolean;
  onOpenAll?: () => void;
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

export const VisualFinder: React.FC<VisualFinderProps> = ({
  tools,
  onOpen,
  onOpenPath,
  workflows = [],
  variant = 'panel',
  placeholder = 'Search tools, studios, or describe a task…',
  prompts = DEFAULT_PROMPTS,
  showAllLink = false,
  onOpenAll,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const listboxId = useId();
  const includeDestinations = Boolean(onOpenPath);

  const scheduleSearch = useCallback((value: string) => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    if (!value.trim()) {
      setDebouncedQuery('');
      return;
    }
    // A short debounce keeps typing light while the unified index stays instant.
    debounceTimerRef.current = window.setTimeout(() => setDebouncedQuery(value), 90);
  }, []);

  useEffect(() => () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
  }, []);

  const handleChange = (value: string) => {
    setQuery(value);
    setSelectedIndex(0);
    scheduleSearch(value);
  };

  const clearSearch = () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    setQuery('');
    setDebouncedQuery('');
    setSelectedIndex(0);
    inputRef.current?.focus();
  };

  const applyPrompt = (prompt: string) => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    setQuery(prompt);
    setDebouncedQuery(prompt);
    setSelectedIndex(0);
    inputRef.current?.focus();
  };

  const results = useMemo<GlobalSearchResult[]>(() => {
    if (!debouncedQuery.trim()) return [];
    const found = searchGlobal(tools, workflows, debouncedQuery, {
      scope: 'all',
      limit: includeDestinations ? 9 : 7,
    });
    return (includeDestinations ? found : found.filter((entry) => entry.kind === 'tool')).slice(0, includeDestinations ? 8 : 6);
  }, [debouncedQuery, includeDestinations, tools, workflows]);

  const nearby = useMemo<GlobalSearchResult[]>(() => {
    if (!debouncedQuery.trim() || results.length > 0) return [];
    const found = suggestGlobal(tools, workflows, debouncedQuery, {
      scope: 'all',
      limit: includeDestinations ? 5 : 4,
    });
    return (includeDestinations ? found : found.filter((entry) => entry.kind === 'tool')).slice(0, 4);
  }, [debouncedQuery, includeDestinations, results.length, tools, workflows]);

  const navEntries = results.length > 0 ? results : nearby;
  const hasQuery = query.trim().length > 0;
  const hasSettledQuery = debouncedQuery.trim().length > 0;

  useEffect(() => {
    setSelectedIndex(0);
  }, [debouncedQuery]);

  useEffect(() => {
    if (selectedIndex >= navEntries.length) setSelectedIndex(0);
  }, [navEntries.length, selectedIndex]);

  useEffect(() => {
    if (!hasSettledQuery) return;
    const option = document.getElementById(`${listboxId}-option-${selectedIndex}`);
    option?.scrollIntoView({ block: 'nearest' });
  }, [hasSettledQuery, listboxId, navEntries.length, selectedIndex]);

  const openEntry = useCallback((entry: GlobalSearchEntry | GlobalSearchResult) => {
    if (onOpenPath) {
      onOpenPath(entry.path);
      return;
    }
    if (entry.toolSlug) onOpen(entry.toolSlug);
  }, [onOpen, onOpenPath]);

  const openDirectorySearch = useCallback(() => {
    const clean = query.trim();
    if (!clean || !onOpenPath) return;
    onOpenPath(`/tools?q=${encodeURIComponent(clean)}`);
  }, [onOpenPath, query]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (navEntries.length > 0) {
      openEntry(navEntries[Math.min(selectedIndex, navEntries.length - 1)]);
      return;
    }
    openDirectorySearch();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const total = navEntries.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (total > 0) setSelectedIndex((index) => (index + 1) % total);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (total > 0) setSelectedIndex((index) => (index - 1 + total) % total);
    } else if (event.key === 'Home' && total > 0) {
      event.preventDefault();
      setSelectedIndex(0);
    } else if (event.key === 'End' && total > 0) {
      event.preventDefault();
      setSelectedIndex(total - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (navEntries.length > 0) openEntry(navEntries[Math.min(selectedIndex, navEntries.length - 1)]);
      else if (query.trim()) openDirectorySearch();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      clearSearch();
    }
  };

  const queryTerms = useMemo(() => getMeaningfulTokens(debouncedQuery), [debouncedQuery]);

  return (
    <div className={`nova-finder ${variant === 'hero' ? 'nova-finder--hero' : 'nova-finder--panel'}`}>
      <form className="nova-finder-bar" role="search" onSubmit={handleSubmit}>
        <span className="nova-finder-icon" aria-hidden="true">
          <Search className="h-5 w-5" />
        </span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          className="nova-finder-input"
          aria-label="NOVA Visual Finder search"
          placeholder={placeholder}
          role="combobox"
          aria-expanded={hasQuery && navEntries.length > 0}
          aria-controls={hasQuery && navEntries.length > 0 ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={hasQuery && navEntries.length > 0 && navEntries[selectedIndex] ? `${listboxId}-option-${selectedIndex}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {query && (
          <button
            type="button"
            className="nova-search-icon-btn nova-finder-clear"
            onClick={clearSearch}
            aria-label="Clear search"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button type="submit" className="nova-finder-submit" aria-label="Search NOVA Tools">
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {!hasQuery && prompts.length > 0 && (
        <div className="nova-finder-prompts" aria-label="Suggested searches">
          {prompts.map((prompt) => (
            <button key={prompt} type="button" className="nova-finder-prompt" onClick={() => applyPrompt(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
      )}

      {hasQuery && hasSettledQuery && (
        <div className="nova-finder-results">
          {navEntries.length > 0 ? (
            <>
              <div className="nova-finder-results-head">
                <span>{results.length > 0 ? 'Best matches from NOVA' : 'No exact matches · Nearby picks'}</span>
                <span>{includeDestinations ? 'Tools & more' : 'Tools'}</span>
              </div>
              <div
                className="nova-finder-results-list"
                id={listboxId}
                role="listbox"
                aria-label="Visual Finder results"
              >
                {navEntries.map((entry, index) => {
                  const selected = index === selectedIndex;
                  const terms = entry.matched.length
                    ? Array.from(new Set([...queryTerms, ...entry.matched]))
                    : queryTerms;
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
                          <span className="nova-search-result-badge">{entry.badge}</span>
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
                        {selected ? <CornerDownLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="nova-finder-results-empty">
              <p className="nova-finder-results-empty-title">No matches for “{debouncedQuery.trim()}”</p>
              <p className="nova-finder-results-empty-text">
                Try a shorter phrase or a different keyword. Every result comes from the live NOVA registry.
              </p>
              {onOpenPath && (
                <div className="nova-search-empty-actions">
                  <button type="button" className="nova-search-action-btn" onClick={openDirectorySearch}>
                    Search the full directory
                  </button>
                </div>
              )}
            </div>
          )}
          {showAllLink && onOpenAll && (
            <div style={{ padding: '0.1rem 0.55rem 0.5rem' }}>
              <button type="button" className="nova-search-inline-link" onClick={onOpenAll}>
                Open Visual Finder <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VisualFinder;
