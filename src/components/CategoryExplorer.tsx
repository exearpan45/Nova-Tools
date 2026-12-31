import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { ToolDefinition, ToolSuite } from '../types';
import { SUITE_LIST } from '../data/suitesData';
import { SuiteVisualCard } from './SuiteVisualCard';

interface CategoryExplorerProps {
  tools: ToolDefinition[];
  onOpenSuite: (id: ToolSuite) => void;
  onOpenTool: (slug: string) => void;
  limit?: number;
}

type SortMode = 'featured' | 'count' | 'az';

export const CategoryExplorer: React.FC<CategoryExplorerProps> = ({ tools, onOpenSuite, onOpenTool, limit }) => {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('featured');

  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SUITE_LIST.map((suite) => {
      const suiteTools = tools.filter((tool) => tool.suite === suite.id);
      const preferred = suiteTools.filter((tool) => tool.popular || tool.featured);
      const picks = (preferred.length ? preferred : suiteTools).slice(0, 3);
      return { suite, tools: suiteTools, picks };
    })
      .filter((entry) => entry.tools.length > 0)
      .filter((entry) => {
        if (!q) return true;
        return entry.suite.name.toLowerCase().includes(q)
          || entry.suite.description.toLowerCase().includes(q)
          || entry.tools.some((tool) =>
            [tool.name, tool.description, ...tool.keywords, ...(tool.synonyms || [])].join(' ').toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sort === 'count') return b.tools.length - a.tools.length || a.suite.name.localeCompare(b.suite.name);
        if (sort === 'az') return a.suite.name.localeCompare(b.suite.name);
        return Number(b.picks.some((tool) => tool.featured)) - Number(a.picks.some((tool) => tool.featured))
          || b.tools.length - a.tools.length;
      });
  }, [query, sort, tools]);

  const visible = limit ? cards.slice(0, limit) : cards;

  return (
    <div className="atlas-explorer">
      <div className="atlas-explorer-bar">
        <div className="atlas-explorer-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search categories or the tools inside them…"
            aria-label="Search tool categories"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear category search">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <label className="atlas-sort-field">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="sr-only">Sort categories</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} aria-label="Sort categories">
            <option value="featured">Featured first</option>
            <option value="count">Most tools</option>
            <option value="az">A to Z</option>
          </select>
        </label>
      </div>

      {visible.length > 0 ? (
        <div className="atlas-suite-grid">
          {visible.map(({ suite, tools: suiteTools, picks }) => (
            <SuiteVisualCard
              key={suite.id}
              suite={suite}
              count={suiteTools.length}
              picks={picks}
              onOpenSuite={() => onOpenSuite(suite.id)}
              onOpenTool={onOpenTool}
            />
          ))}
        </div>
      ) : (
        <div className="atlas-directory-empty atlas-explorer-empty">
          <h2>No category matches “{query}”.</h2>
          <p>Try a tool name, a task, or clear the search.</p>
          <div className="atlas-directory-empty-actions">
            <button type="button" onClick={() => setQuery('')} className="atlas-btn atlas-btn--solid">Clear search</button>
          </div>
        </div>
      )}
    </div>
  );
};
