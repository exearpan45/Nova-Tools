import React from 'react';
import { TOOLS_DATA } from '../data/toolsData';

interface CategoryHubPageProps { category: string; title: string; description: string; }

export const CategoryHubPage: React.FC<CategoryHubPageProps> = ({ category, title, description }) => {
  const tools = TOOLS_DATA.filter((tool) => tool.category === category);
  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-12">
      <header className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-6 shadow-lg dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">NOVA TOOLS · CATEGORY</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">{description}</p>
        <p className="mt-4 text-xs font-semibold text-slate-500 dark:text-slate-400">{tools.length} browser-based tools in this category</p>
      </header>
      <section aria-labelledby="category-tools-heading" className="space-y-4">
        <h2 id="category-tools-heading" className="text-xl font-bold text-slate-900 dark:text-white">Explore {category}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => <li key={tool.slug}>
            <a href={'/tools/' + tool.slug} className="block h-full rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/60">
              <h3 className="font-bold text-slate-900 dark:text-white">{tool.name}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{tool.description}</p>
              <span className="mt-3 inline-block text-xs font-semibold text-violet-600 dark:text-violet-300">Open tool →</span>
            </a>
          </li>)}
        </ul>
      </section>
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500"><a href="/" className="underline">Home</a> / <a href="/tools" className="underline">All tools</a> / {category}</nav>
    </main>
  );
};
