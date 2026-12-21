import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';
import { SUITE_LIST } from '../data/suitesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { CategoryExplorer } from '../components/CategoryExplorer';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { trackCategoryViewed } from '../utils/analytics';
import type { ToolSuite } from '../types';

export const CategoriesPage: React.FC = () => {
  const { navigate, isFavorite, toggleFavorite } = useNova();
  const { tools } = usePublicToolCatalog();

  const openSuite = (id: ToolSuite) => {
    trackCategoryViewed(id);
    navigate(SUITE_ROUTE_BY_ID[id] || `/tools?suite=${id}`);
  };

  const featured = tools.filter((tool) => tool.featured || tool.popular).slice(0, 8);
  const activeSuites = SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)).length;

  return (
    <div className="animate-page-enter space-y-8 pb-8">
      <header className="relative overflow-hidden rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-5 shadow-lg dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full" style={{ background: 'radial-gradient(circle, rgba(139,92,246,.18) 0%, transparent 70%)' }} />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-violet-700 dark:text-violet-200">
            <Sparkles className="h-3 w-3" /> Visual category explorer
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Find your starting point.
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {tools.length} tools across {activeSuites} active suites. Every count is calculated from the live registry, so a newly registered tool appears here automatically.
          </p>
          <button type="button" onClick={() => navigate('/visual-finder')} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500">
            Describe what you need <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <section aria-label="Tool categories">
        <h2 className="sr-only">Tool categories</h2>
        <CategoryExplorer tools={tools} onOpenSuite={openSuite} onOpenTool={(slug) => navigate(`/tools/${slug}`)} />
      </section>

      {featured.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-amber-700 dark:text-amber-300">Editorially featured</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">Good places to start</h2>
            </div>
            <button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">
              All tools <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((tool) => (
              <ToolVisualCard
                key={tool.slug}
                tool={tool}
                compact
                favorite={isFavorite(tool.slug)}
                onToggleFavorite={toggleFavorite}
                onOpen={(slug) => navigate(`/tools/${slug}`)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default CategoriesPage;
