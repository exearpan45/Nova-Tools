import React, { useMemo, useState } from 'react';
import { Search, BookOpen, ArrowRight } from 'lucide-react';
import { GUIDE_CATEGORIES, GUIDES } from '../data/guidesData';

export const GuidesPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All topics');
  // Keep the filter bar in the agreed order, even when a category has no guides.
  const categories = useMemo(() => ['All topics', ...GUIDE_CATEGORIES], []);
  const filteredGuides = useMemo(() => {
    const term = query.trim().toLowerCase();
    return GUIDES.filter((guide) => {
      const matchesCategory = activeCategory === 'All topics' || guide.category === activeCategory;
      const searchable = (guide.title + ' ' + guide.description + ' ' + guide.category).toLowerCase();
      return matchesCategory && (!term || searchable.includes(term));
    });
  }, [query, activeCategory]);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-6 shadow-lg dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">NOVA TOOLS · LEARNING LIBRARY</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">Guides & tutorials</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">Clear, practical walkthroughs for PDFs, images, text, data, web utilities and everyday development tasks. Each guide explains the workflow, common mistakes and checks to make before using the result.</p>
        <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <BookOpen size={17} /> {GUIDES.length} original guides
        </div>
      </header>

      <section aria-label="Find a guide" className="space-y-4">
        <label htmlFor="guide-search" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Search the guide library</label>
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input id="guide-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PDFs, images, JSON, QR codes..." className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter guides by topic">
          {categories.map((category) => <button key={category} type="button" aria-pressed={activeCategory === category} onClick={() => setActiveCategory(category)} className={'rounded-full border px-3 py-2 text-xs font-semibold transition ' + (activeCategory === category ? 'border-violet-500 bg-violet-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300')}>{category}</button>)}
        </div>
      </section>

      <section aria-label="Guides" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredGuides.map((guide) => <article key={guide.slug} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
            <span>{guide.category}</span><span className="text-slate-400">{guide.readingTime}</span>
          </div>
          <h2 className="mt-3 text-lg font-bold leading-snug text-slate-900 dark:text-white"><a href={'/guides/' + guide.slug} className="outline-none focus-visible:underline">{guide.title}</a></h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{guide.description}</p>
          <a href={'/guides/' + guide.slug} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-violet-600 transition group-hover:gap-3 dark:text-violet-300">Read guide <ArrowRight size={15} /></a>
        </article>)}
      </section>

      {filteredGuides.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">No guides match that search. Try a broader topic or clear the filter.</p>}
    </main>
  );
};
