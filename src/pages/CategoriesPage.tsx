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
    <div className="atlas-categories animate-page-enter">
      <header className="atlas-directory-head atlas-categories-head">
        <div className="atlas-directory-copy">
          <p className="atlas-directory-kicker"><Sparkles className="h-3.5 w-3.5" /> Category explorer</p>
          <h1>Start with a territory.</h1>
          <p>
            {tools.length} tools across {activeSuites} active suites. Every count comes from the live registry,
            so new tools appear in the right place as soon as they are added.
          </p>
          <button type="button" onClick={() => navigate('/visual-finder')} className="atlas-btn atlas-btn--solid">
            Describe what you need <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        <div className="atlas-directory-plate atlas-categories-plate" aria-hidden="true">
          <span className="atlas-directory-plate-label">Suite map</span>
          <strong>{activeSuites}</strong>
          <span className="atlas-directory-plate-sub">working collections</span>
          <span className="atlas-directory-plate-grid" />
        </div>
      </header>

      <section aria-label="Tool categories" className="atlas-categories-explorer">
        <h2 className="sr-only">Tool categories</h2>
        <CategoryExplorer tools={tools} onOpenSuite={openSuite} onOpenTool={(slug) => navigate(`/tools/${slug}`)} />
      </section>

      {featured.length > 0 && (
        <section className="atlas-categories-featured">
          <div className="atlas-subhead">
            <div>
              <p>Editorially featured</p>
              <h2>Good places to start</h2>
            </div>
            <button type="button" onClick={() => navigate('/tools')}>
              All tools <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="atlas-card-grid">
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
