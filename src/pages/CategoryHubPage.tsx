import React from 'react';
import type { FAQItem, ToolSuite } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { ToolIcon } from '../components/ToolIcon';
import { useNova } from '../context/NovaContext';

interface CategoryHubPageProps {
  category?: string;
  suite?: ToolSuite;
  title: string;
  description: string;
  overview?: { heading: string; body: string }[];
  faqs?: FAQItem[];
  relatedLinks?: { label: string; path: string }[];
}

export const CategoryHubPage: React.FC<CategoryHubPageProps> = ({ category, suite, title, description, overview = [], faqs = [], relatedLinks = [] }) => {
  const { tools: visibleTools } = usePublicToolCatalog();
  const { navigate, isFavorite, toggleFavorite } = useNova();
  const suiteInfo = suite ? SUITES_DATA[suite] : undefined;
  const categoryName = suiteInfo?.name || category || title;
  const tools = suite
    ? visibleTools.filter((tool) => tool.suite === suite)
    : visibleTools.filter((tool) => tool.category === category);

  return (
    <div className="mx-auto w-full max-w-6xl animate-page-enter space-y-7 px-1 py-4 sm:px-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <a href="/" className="underline">Home</a> / <a href="/categories" className="underline">All categories</a> / {title}
      </nav>
      <header className="relative overflow-hidden rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-6 shadow-lg dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full" style={{ background: `radial-gradient(circle, ${suiteInfo?.accentColor || '#8b5cf6'}33 0%, transparent 70%)` }} />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">NOVA TOOLS · {suiteInfo ? 'TOOL SUITE' : 'CATEGORY'}</p>
            <div className="mt-3 flex items-center gap-3">
              {suiteInfo && (
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ backgroundColor: `${suiteInfo.accentColor}18`, color: suiteInfo.accentColor }}>
                  <ToolIcon name={suiteInfo.icon} className="h-5 w-5" />
                </span>
              )}
              <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">{title}</h1>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{description}</p>
            <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">{tools.length} browser-based tools in this collection</p>
          </div>
          <button type="button" onClick={() => navigate('/visual-finder')} className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300/60 bg-white/80 px-3 py-2 text-[11px] font-bold text-violet-700 dark:border-violet-400/30 dark:bg-white/[.05] dark:text-violet-200">
            Not sure? Use the Visual Finder
          </button>
        </div>
      </header>

      {overview.length > 0 && (
        <section aria-labelledby="category-about-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white/80 p-5 dark:border-slate-800 dark:bg-slate-900/40 sm:p-6">
          <h2 id="category-about-heading" className="text-xl font-bold text-slate-900 dark:text-white">About this collection</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {overview.map((item) => (
              <div key={item.heading} className="space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.heading}</h3>
                <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{item.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="category-tools-heading" className="space-y-4">
        <h2 id="category-tools-heading" className="text-xl font-bold text-slate-900 dark:text-white">Explore {categoryName} tools</h2>
        {tools.length > 0 ? (
          <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool) => (
              <ToolVisualCard
                key={tool.slug}
                tool={tool}
                favorite={isFavorite(tool.slug)}
                onToggleFavorite={toggleFavorite}
                onOpen={(slug) => navigate(`/tools/${slug}`)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
            This category has no available tools right now. Browse the full directory instead.
          </p>
        )}
      </section>

      {relatedLinks.length > 0 && (
        <section aria-labelledby="category-related-heading" className="space-y-3">
          <h2 id="category-related-heading" className="text-xl font-bold text-slate-900 dark:text-white">Related collections</h2>
          <ul className="flex flex-wrap gap-2">
            {relatedLinks.map((link) => (
              <li key={link.path}>
                <a
                  href={link.path}
                  onClick={(event) => { event.preventDefault(); navigate(link.path); }}
                  className="inline-flex rounded-full border border-violet-300/70 bg-white px-3 py-2 text-sm font-semibold text-violet-700 transition hover:border-violet-500 dark:border-violet-800 dark:bg-slate-900 dark:text-violet-300"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {faqs.length > 0 && (
        <section aria-labelledby="category-faq-heading" className="space-y-3">
          <h2 id="category-faq-heading" className="text-xl font-bold text-slate-900 dark:text-white">Frequently asked questions</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {faqs.map((faq) => (
              <article key={faq.question} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
                <h3 className="font-semibold text-slate-900 dark:text-white">{faq.question}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>
      )}

    </div>
  );
};
