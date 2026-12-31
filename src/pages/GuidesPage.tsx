import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, Clock, Code2, FileText, Image as ImageIcon, LayoutGrid, Library,
  ListTree, MessageCircle, Route, Search, Sparkles, Timer, Type, Workflow, Wrench, X,
} from 'lucide-react';
import { GUIDE_CATEGORIES, GUIDES, type Guide } from '../data/guidesData';
import { useNova } from '../context/NovaContext';
import {
  categoryCounts, formatMinutes, getLearningPaths, readingMinutes, searchGuides, sortGuides,
} from '../utils/guideLibrary';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>> = {
  'Getting Started': Sparkles,
  'PDF Tools': FileText,
  'Image Tools': ImageIcon,
  'Text Tools': Type,
  'Developer Tools': Code2,
  Productivity: Timer,
  'NOVA Workspace': LayoutGrid,
  'NOVA Flow': Workflow,
  'Ask NOVA AI': MessageCircle,
};

type GuideSort = 'recommended' | 'shortest' | 'longest' | 'az';

const SORT_LABELS: { id: GuideSort; label: string }[] = [
  { id: 'recommended', label: 'Library order' },
  { id: 'shortest', label: 'Shortest first' },
  { id: 'longest', label: 'Deepest first' },
  { id: 'az', label: 'Title A–Z' },
];

const START_HERE = [
  { label: 'New to NOVA Tools?', path: '/guides/getting-started-with-nova-tools', icon: Sparkles },
  { label: 'Ready to automate?', path: '/guides/chain-tools-with-nova-flow', icon: Workflow },
  { label: 'Meet ASTRA, the assistant', path: '/guides/use-ask-nova-to-find-tools', icon: MessageCircle },
];

function CategoryIcon({ category, size = 13 }: { category: string; size?: number }) {
  const Icon = CATEGORY_ICONS[category] || BookOpen;
  return <Icon size={size} aria-hidden />;
}

export const GuidesPage: React.FC = () => {
  const { navigate } = useNova();
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All topics');
  const [sort, setSort] = useState<GuideSort>('recommended');
  const [showAllGuides, setShowAllGuides] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query);

  const follow = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(path);
  };

  const categories = useMemo(() => ['All topics', ...GUIDE_CATEGORIES], []);
  const counts = useMemo(() => {
    const map = new Map(categoryCounts(GUIDES).map((entry) => [entry.category, entry.count]));
    map.set('All topics', GUIDES.length);
    return map;
  }, []);
  const paths = useMemo(() => getLearningPaths(GUIDES), []);
  const totalMinutes = useMemo(() => GUIDES.reduce((sum, guide) => sum + readingMinutes(guide), 0), []);
  const totalLabel = totalMinutes >= 60 ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m` : `${totalMinutes} min`;

  const guideMatches = useMemo(
    () => sortGuides(searchGuides(GUIDES, deferredQuery, activeCategory), sort),
    [deferredQuery, activeCategory, sort],
  );
  const searching = deferredQuery.trim().length > 0 || activeCategory !== 'All topics';
  const visibleGuides = searching || showAllGuides ? guideMatches : guideMatches.slice(0, 12);
  const hiddenCount = searching || showAllGuides ? 0 : Math.max(0, guideMatches.length - visibleGuides.length);
  const featuredPaths = useMemo(() => paths.slice(0, 3), [paths]);

  const resetFilters = () => {
    setQuery('');
    setActiveCategory('All topics');
    inputRef.current?.focus();
  };

  return (
    <div className="nx-page nx-guides">
      <header className="nx-hero">
        <div className="nx-hero-grid">
          <div>
            <span className="nx-eyebrow"><i className="nx-eyebrow-dot" aria-hidden="true" />NOVA Tools · Learning hub</span>
            <h1 className="nx-title">Learn the work,<br /><em>not just the button.</em></h1>
            <p className="nx-lede">
              Short, practical guides for images, PDFs, text, data, code and focus. Each one explains the
              workflow, the mistakes to avoid and the checks to make before you share the result.
            </p>

            <div className="nx-searchbar" role="search">
              <Search size={19} className="nx-searchbar-icon" aria-hidden="true" />
              <label htmlFor="guide-search" className="sr-only">Search the guide library</label>
              <input
                ref={inputRef}
                id="guide-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && query) {
                    event.preventDefault();
                    setQuery('');
                  }
                }}
                placeholder="Search PDFs, images, JSON, QR codes, workspace…"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              {query ? (
                <button type="button" className="nx-searchbar-clear" aria-label="Clear guide search" onClick={() => { setQuery(''); inputRef.current?.focus(); }}>
                  <X size={16} aria-hidden="true" />
                </button>
              ) : (
                <span className="nx-searchbar-kbd" aria-hidden="true"><Search size={12} /> {GUIDES.length} guides</span>
              )}
            </div>
          </div>

          <aside className="nx-hero-panel" aria-label="Library overview">
            <div className="nx-stat-row">
              <div className="nx-stat"><strong>{GUIDES.length}</strong><span>Original guides</span></div>
              <div className="nx-stat"><strong>{GUIDE_CATEGORIES.length}</strong><span>Topics</span></div>
              <div className="nx-stat"><strong>{totalLabel}</strong><span>Total reading</span></div>
            </div>
            <div className="nx-hero-path">
              {START_HERE.map((item) => (
                <a key={item.path} href={item.path} onClick={(event) => follow(event, item.path)}>
                  <span className="nx-hero-path-icon"><item.icon size={17} aria-hidden="true" /></span>
                  <span><b>{item.label}</b><small>{GUIDES.find((guide) => `/guides/${guide.slug}` === item.path)?.title}</small></span>
                </a>
              ))}
            </div>
          </aside>
        </div>
      </header>

      <section className="nx-section" id="learning-paths" aria-labelledby="paths-heading">
        <div className="nx-section-head">
          <div>
            <h2 className="nx-section-title" id="paths-heading">Learning paths</h2>
            <p className="nx-section-sub">
              {paths.length} curated routes through the library. Follow one in order, or dip into a single guide — each step opens a full walkthrough.
            </p>
          </div>
          <a
            className="nx-btn nx-btn--ghost nx-btn--sm"
            href="/visual-finder"
            onClick={(event) => follow(event, '/visual-finder')}
          >
            <Route size={15} aria-hidden="true" /> Not sure where to start?
          </a>
        </div>

        <div className="nx-paths">
          {featuredPaths.map((path, index) => (
            <article className="nx-path-card" key={path.id}>
              <div className="nx-path-top">
                <span className="nx-path-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="nx-path-meta"><Clock size={13} aria-hidden="true" /> {formatMinutes(path.totalMinutes).replace(' read', '')} · {path.guides.length} guides</span>
              </div>
              <h3>{path.title}</h3>
              <p>{path.description}</p>
              <ol className="nx-path-steps">
                {path.guides.map((guide, stepIndex) => (
                  <li key={guide.slug}>
                    <a href={`/guides/${guide.slug}`} onClick={(event) => follow(event, `/guides/${guide.slug}`)}>
                      <span className="nx-path-step-num" aria-hidden="true">{stepIndex + 1}</span>
                      <span>{guide.title}</span>
                      <small>{guide.readingTime.replace(' read', '')}</small>
                    </a>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
        {paths.length > featuredPaths.length && (
          <p className="nx-path-note">
            Also in the library:{' '}
            {paths.slice(featuredPaths.length).map((path, index) => (
              <React.Fragment key={path.id}>
                {index > 0 ? ' · ' : ''}
                <a
                  href={`/guides/${path.guides[0].slug}`}
                  onClick={(event) => follow(event, `/guides/${path.guides[0].slug}`)}
                  style={{ color: '#4b4fe0', fontWeight: 700 }}
                >
                  {path.title}
                </a>
              </React.Fragment>
            ))}
          </p>
        )}
      </section>

      <section className="nx-section" id="all-guides" aria-labelledby="all-guides-heading">
        <div className="nx-section-head">
          <div>
            <h2 className="nx-section-title" id="all-guides-heading">Browse every guide</h2>
            <p className="nx-section-sub">Filter by topic or search titles and full guide text. Results update as you type.</p>
          </div>
        </div>

        <div className="nx-chips" role="group" aria-label="Filter guides by topic">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className="nx-chip"
              aria-pressed={activeCategory === category}
              onClick={() => setActiveCategory(category)}
            >
              {category !== 'All topics' && <CategoryIcon category={category} />}
              {category}
              <span>{counts.get(category) || 0}</span>
            </button>
          ))}
        </div>

        <div className="nx-toolbar">
          <p className="nx-result-count" role="status" aria-live="polite">
            Showing <b>{visibleGuides.length}</b> of <b>{guideMatches.length}</b> {guideMatches.length === 1 ? 'guide' : 'guides'}
            {activeCategory !== 'All topics' ? ` in ${activeCategory}` : ''}
            {deferredQuery.trim() ? ` for “${deferredQuery.trim()}”` : ''}
            {hiddenCount > 0 ? ` · ${hiddenCount} more in the full library` : ''}
          </p>
          <label className="nx-sort">
            Sort
            <select value={sort} onChange={(event) => setSort(event.target.value as GuideSort)} aria-label="Sort guides">
              {SORT_LABELS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
        </div>

        {visibleGuides.length > 0 ? (
          <div className="nx-guide-grid" style={{ marginTop: 16 }}>
            {visibleGuides.map((guide: Guide) => (
              <article className="nx-guide-card" key={guide.slug}>
                <div className="nx-guide-card-top">
                  <span className="nx-guide-cat"><CategoryIcon category={guide.category} /> {guide.category}</span>
                  <span className="nx-guide-time"><Clock size={13} aria-hidden="true" /> {guide.readingTime.replace(' read', '')}</span>
                </div>
                <h3>
                  <a href={`/guides/${guide.slug}`} onClick={(event) => follow(event, `/guides/${guide.slug}`)}>
                    {guide.title}
                  </a>
                </h3>
                <p>{guide.description}</p>
                <div className="nx-guide-card-foot">
                  <span>{guide.sections.length} steps · {guide.relatedLinks.length} linked resources</span>
                  <span className="nx-guide-cta" aria-hidden="true">Read <ArrowRight size={14} /></span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="nx-empty" style={{ marginTop: 16 }}>
            <span className="nx-empty-icon"><Search size={22} aria-hidden="true" /></span>
            <h3>No guides match that search</h3>
            <p>
              Nothing in the library matched {deferredQuery.trim() ? `“${deferredQuery.trim()}”` : 'these filters'}
              {activeCategory !== 'All topics' ? ` inside ${activeCategory}` : ''}. Try a shorter phrase, a different topic, or reset the filters.
            </p>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="nx-btn nx-btn--sm" onClick={resetFilters}>Reset search and filters</button>
              <a className="nx-btn nx-btn--ghost nx-btn--sm" href="/tools" onClick={(event) => follow(event, '/tools')}><Wrench size={14} aria-hidden="true" /> Browse tools instead</a>
            </div>
          </div>
        )}

        {hiddenCount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
            <button type="button" className="nx-btn nx-btn--ghost" onClick={() => setShowAllGuides(true)}>
              <Library size={16} aria-hidden="true" /> Show the full library ({GUIDES.length} guides)
            </button>
          </div>
        )}
      </section>

      <section className="nx-section" aria-label="Keep exploring">
        <div className="nx-related">
          <h2>Keep exploring</h2>
          <p className="nx-related-sub">Reading is a good start. These hubs turn the guides into finished work.</p>
          <div className="nx-tool-links">
            <a className="nx-tool-link" href="/tools" onClick={(event) => follow(event, '/tools')}>
              <span className="nx-tool-link-icon"><Wrench size={17} aria-hidden="true" /></span>
              <span><b>All tools</b><small>Search, filter and open any tool</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </a>
            <a className="nx-tool-link" href="/visual-finder" onClick={(event) => follow(event, '/visual-finder')}>
              <span className="nx-tool-link-icon"><ListTree size={17} aria-hidden="true" /></span>
              <span><b>Visual Finder</b><small>Describe a task, get matching tools</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </a>
            <a className="nx-tool-link" href="/workflows" onClick={(event) => follow(event, '/workflows')}>
              <span className="nx-tool-link-icon"><Workflow size={17} aria-hidden="true" /></span>
              <span><b>NOVA Flow</b><small>Chain steps into a repeatable workflow</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </a>
            <a className="nx-tool-link" href="/workspace" onClick={(event) => follow(event, '/workspace')}>
              <span className="nx-tool-link-icon"><LayoutGrid size={17} aria-hidden="true" /></span>
              <span><b>Workspace</b><small>Notes, tasks, favourites and collections</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
