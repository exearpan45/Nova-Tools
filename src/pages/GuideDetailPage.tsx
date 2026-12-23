import React from 'react';
import { GUIDES } from '../data/guidesData';

interface GuideDetailPageProps {
  slug: string;
}

export const GuideDetailPage: React.FC<GuideDetailPageProps> = ({ slug }) => {
  const guide = GUIDES.find((item) => item.slug === slug);
  if (!guide) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Guide not found</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">This guide is not available. Browse the guide library for other walkthroughs.</p>
        <a href="/guides" className="inline-flex font-semibold text-violet-600 underline dark:text-violet-300">Browse all guides</a>
      </div>
    );
  }
  return (
  <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
    <article className="space-y-7">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500 dark:text-slate-400">
        <a href="/" className="underline">Home</a> / <a href="/guides" className="underline">Guides</a> / {guide.title}
      </nav>
      <header className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-white via-violet-50/60 to-cyan-50/60 p-6 shadow-lg dark:from-[#10182B] dark:via-[#11142B] dark:to-[#0B1B2A] sm:p-9">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
          <span>{guide.category}</span><span className="text-slate-400">•</span><span>{guide.readingTime}</span>
        </div>
        <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 dark:text-white sm:text-4xl">{guide.title}</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600 dark:text-slate-300">{guide.description}</p>
      </header>

      <div className="space-y-7">
        {guide.sections.map((section, index) => <section key={section.heading} data-nova-reveal="card" className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50 sm:p-7">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{index + 1}. {section.heading}</h2>
          <div className="mt-4 space-y-3 text-sm leading-7 text-slate-700 dark:text-slate-300">
            {section.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
          </div>
          {section.bullets && <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700 dark:text-slate-300">{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
          {section.code && <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-6 text-slate-100"><code>{section.code}</code></pre>}
        </section>)}
      </div>

      <section aria-labelledby="related-tools-heading" data-nova-reveal="card" className="rounded-2xl border border-violet-500/20 bg-violet-50/60 p-5 dark:bg-violet-950/20 sm:p-7">
        <h2 id="related-tools-heading" className="text-xl font-bold text-slate-900 dark:text-white">Related NOVA Tools</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {guide.relatedLinks.map((link) => <li key={link.path}><a href={link.path} className="inline-flex rounded-full border border-violet-300/70 bg-white px-3 py-2 text-sm font-semibold text-violet-700 transition hover:border-violet-500 dark:border-violet-800 dark:bg-slate-900 dark:text-violet-300">{link.label}</a></li>)}
        </ul>
      </section>
      <p className="text-sm text-slate-500 dark:text-slate-400"><a href="/guides" className="font-semibold text-violet-600 underline dark:text-violet-300">Browse all guides</a> · <a href="/tools" className="font-semibold text-violet-600 underline dark:text-violet-300">Explore all tools</a></p>
    </article>
  </div>
  );
};
