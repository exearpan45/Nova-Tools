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
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search categories or the tools inside them…"
            aria-label="Search tool categories"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-xs text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-violet-400 dark:border-white/10 dark:bg-slate-900/70 dark:text-white"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear category search" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-slate-900/70">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
          <span className="sr-only">Sort categories</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} aria-label="Sort categories" className="h-11 bg-transparent text-xs font-semibold text-slate-700 outline-none dark:text-slate-200">
            <option value="featured">Featured first</option>
            <option value="count">Most tools</option>
            <option value="az">A to Z</option>
          </select>
        </label>
      </div>

      {visible.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-white/15">
          <p className="text-sm font-bold text-slate-800 dark:text-white">No category matches “{query}”.</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try a tool name, a task, or clear the search.</p>
          <button type="button" onClick={() => setQuery('')} className="mt-3 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white">Clear search</button>
        </div>
      )}
    </div>
  );
};
