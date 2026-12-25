import React from 'react';
import { ArrowRight, Compass, Sparkles, WandSparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { VisualFinder } from '../components/VisualFinder';
import { ToolIcon } from '../components/ToolIcon';

export const VisualFinderPage: React.FC = () => {
  const { navigate, workflows } = useNova();
  const { tools } = usePublicToolCatalog();

  const openSuite = (id: string) => {
    const route = SUITE_LANDING_PAGES.find((page) => page.suite === id)?.path;
    navigate(route || `/tools?suite=${id}`);
  };

  return (
    <div className="animate-page-enter space-y-8 pb-10">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-violet-500/20 bg-[#070C18] px-5 py-10 text-white shadow-[0_30px_100px_-40px_rgba(118,87,255,.7)] sm:px-10 sm:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -right-24 -top-28 h-[26rem] w-[26rem] rounded-full" style={{ background: 'radial-gradient(circle, rgba(124,58,237,.30) 0%, transparent 68%)' }} />
          <div className="absolute -bottom-40 left-[18%] h-[24rem] w-[24rem] rounded-full" style={{ background: 'radial-gradient(circle, rgba(6,182,212,.20) 0%, transparent 68%)' }} />
          <div className="absolute inset-0 opacity-[.09]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.2) 1px, transparent 1px)', backgroundSize: '44px 44px', maskImage: 'linear-gradient(to bottom, black, transparent 90%)' }} />
        </div>

        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.22em] text-violet-200">
            <WandSparkles className="h-3.5 w-3.5" /> NOVA Visual Finder
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.02] tracking-[-.05em] sm:text-6xl">
            Say what you need.{' '}
            <span className="block bg-gradient-to-r from-[#AFA0FF] via-[#73D8E7] to-[#A2E5C1] bg-clip-text text-transparent">We find the tool.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
            Describe the job in your own words. The finder searches all {tools.length} real NOVA tools by purpose, keyword and common spelling, then shows why each one fits.
          </p>
          <div className="mt-7 text-left">
            <VisualFinder
              tools={tools}
              workflows={workflows}
              variant="hero"
              onOpen={(slug) => navigate(`/tools/${slug}`)}
              onOpenPath={(path) => navigate(path)}
              placeholder="I want to reduce the size of my photo without losing quality…"
            />
          </div>
          <p className="mt-4 text-[10px] text-slate-500">
            Local search only. No paid AI service and no invented tools.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-600 dark:text-violet-300">Or start from a goal</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Browse by category</h2>
          </div>
          <button type="button" onClick={() => navigate('/categories')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">
            All categories <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SUITE_LIST.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            if (count === 0) return null;
            return (
              <button
                key={suite.id}
                type="button"
                onClick={() => openSuite(suite.id)}
                className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg dark:border-white/10 dark:bg-[#0C1425]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}>
                  <ToolIcon name={suite.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold text-slate-900 dark:text-white">{suite.name}</span>
                  <span className="mt-0.5 block text-[10px] text-slate-500 dark:text-slate-400">{count} tools</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-500" />
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Compass, title: 'Purpose first', text: 'Search understands tasks such as “make my photo smaller”, not just exact names.' },
          { icon: Sparkles, title: 'Real tools only', text: 'Every recommendation comes from the live NOVA registry. Nothing is invented.' },
          { icon: WandSparkles, title: 'Works offline-ish', text: 'The finder runs in your browser. Tool metadata loads with the site.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-white/10 dark:bg-slate-900/50">
              <Icon className="h-5 w-5 text-violet-500 dark:text-violet-300" />
              <h3 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.text}</p>
            </div>
          );
        })}
      </section>

      <p className="text-center text-[10px] text-slate-400">
        {tools.length} tools across {SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)).length} active suites · {SUITES_DATA.image ? 'NOVA TOOLS' : ''}
      </p>
    </div>
  );
};

export default VisualFinderPage;
