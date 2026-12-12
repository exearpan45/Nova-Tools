import React, { useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Clock3, GitBranch, History,
  LayoutGrid, Search, ShieldCheck, Sparkles, Star, WandSparkles, X,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDES } from '../data/guidesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { searchTools } from '../discovery/toolSearch';
import { getTrendingSlugs } from '../discovery/toolVisuals';
import { VisualFinder } from '../components/VisualFinder';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { CategoryExplorer } from '../components/CategoryExplorer';
import type { ToolSuite } from '../types';

const studios = [
  { title: 'File Studio', description: 'Convert, inspect and organise documents and files.', path: '/file-studio', tag: 'FILES' },
  { title: 'Developer Lab', description: 'Format, validate and work with code and data.', path: '/developer-lab', tag: 'BUILD' },
  { title: 'Design Studio', description: 'Explore colours, gradients and visual utilities.', path: '/design-studio', tag: 'CREATE' },
  { title: 'QR Studio', description: 'Create QR codes for useful everyday sharing.', path: '/qr-studio', tag: 'SHARE' },
  { title: 'Focus Studio', description: 'Plan focus sessions and make time for deep work.', path: '/focus', tag: 'FOCUS' },
  { title: 'Learning Hub', description: 'Find practical walkthroughs and explanations.', path: '/learning-hub', tag: 'LEARN' },
  { title: 'NOVA Flow', description: 'Connect supported tools into repeatable workflows.', path: '/workflows', tag: 'FLOW' },
  { title: 'Browser Utilities', description: 'Explore helpful browser and device utilities.', path: '/browser-utilities', tag: 'INSPECT' },
];

const quickActions = [
  { slug: 'calculator' },
  { slug: 'image-compressor' },
  { slug: 'json-formatter' },
  { slug: 'word-counter' },
  { slug: 'qr-generator' },
  { slug: 'unit-converter' },
];

const homepageFaqs = [
  { question: 'What is NOVA Tools?', answer: 'NOVA Tools is a collection of browser-based utilities, studios, tool categories and workflows for everyday tasks such as working with files, images, text, code and calculations.' },
  { question: 'Are NOVA tools free to use?', answer: 'The public tools are available to use without a paid subscription. Some personal workspace features may ask you to sign in so your saved information can be associated with your account.' },
  { question: 'Are my files uploaded when I use a tool?', answer: 'Processing depends on the individual tool. Many utilities work locally in your browser, while some features may use external services. Check the Privacy information on a tool page before selecting sensitive files.' },
  { question: 'How do I find a particular tool?', answer: 'Use the Visual Finder on this page or open the complete Tools directory. You can search by tool name, task, keyword or a plain description of the job.' },
  { question: 'Does the Visual Finder use paid AI?', answer: 'No. It is a local search engine that reads the registered tool names, descriptions, keywords and synonyms. It cannot invent tools or routes.' },
  { question: 'Can I use NOVA on a phone?', answer: 'Yes. NOVA pages are designed to adapt to mobile and desktop screens. Some detailed editing tasks may be more comfortable on a larger display.' },
];

export const HomePage: React.FC = () => {
  const { tools } = usePublicToolCatalog();
  const { navigate, setSearchOpen, isFavorite, toggleFavorite, recentTools, clearRecent } = useNova();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const totalTools = tools.length;

  const searchResults = useMemo(
    () => (catalogQuery.trim() ? searchTools(tools, catalogQuery, { suite: selectedSuite === 'all' ? undefined : selectedSuite, limit: 200 }) : []),
    [catalogQuery, selectedSuite, tools],
  );

  const catalogTools = useMemo(() => {
    const base = catalogQuery.trim()
      ? searchResults.map((result) => result.tool)
      : tools.filter((tool) => selectedSuite === 'all' || tool.suite === selectedSuite);
    if (catalogQuery.trim()) return base;
    return [...base].sort((a, b) =>
      Number(!!b.featured) - Number(!!a.featured)
      || Number(!!b.popular) - Number(!!a.popular)
      || a.name.localeCompare(b.name));
  }, [catalogQuery, searchResults, selectedSuite, tools]);

  const toolsBySlug = useMemo(() => new Map(tools.map((tool) => [tool.slug, tool])), [tools]);
  const recent = recentTools.slice(0, 4).map((item) => toolsBySlug.get(item.slug)).filter(Boolean);
  const quickLaunch = quickActions
    .map(({ slug }) => toolsBySlug.get(slug))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
    .slice(0, 6);
  const editorialPicks = useMemo(() => {
    const features = tools.filter((tool) => tool.featured);
    const popular = tools.filter((tool) => tool.popular && !tool.featured);
    return [...features, ...popular].slice(0, 4);
  }, [tools]);
  const trending = useMemo(() => {
    return getTrendingSlugs(4).map((slug) => toolsBySlug.get(slug)).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  }, [toolsBySlug]);

  const openSuite = (id: ToolSuite) => {
    const route = SUITE_LANDING_PAGES.find((page) => page.suite === id)?.path;
    navigate(route || `/tools?suite=${id}`);
  };

  return (
    <div className="nova-home-v2 min-w-0 space-y-12 pb-12 sm:space-y-16 animate-page-enter">
      {/* HERO */}
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-[#070C18] px-5 py-9 text-white shadow-[0_30px_100px_-35px_rgba(69,75,190,.6)] sm:px-8 sm:py-12 lg:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -right-20 -top-32 h-[28rem] w-[28rem] rounded-full bg-violet-600/30 blur-[105px]" />
          <div className="absolute -bottom-52 left-[22%] h-[26rem] w-[26rem] rounded-full bg-cyan-500/20 blur-[110px]" />
          <div className="absolute inset-0 opacity-[.1]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px)', backgroundSize: '42px 42px', maskImage: 'linear-gradient(to bottom, black, transparent 88%)' }} />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_.9fr]">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200">
                <Sparkles className="h-3.5 w-3.5" /> NOVA Visual Discovery 2.0
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> {totalTools} real tools
              </span>
            </div>
            <h1 className="mt-7 max-w-2xl text-[2.7rem] font-extrabold leading-[.98] tracking-[-.055em] sm:text-6xl lg:text-[4.2rem]">
              Find the tool
              <span className="block bg-gradient-to-r from-[#AFA0FF] via-[#73D8E7] to-[#A2E5C1] bg-clip-text text-transparent">that fits the job.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
              Describe the task in your own words. NOVA searches {totalTools} browser tools by purpose, keyword and synonym, then shows a visual card for each result.
            </p>
            <div className="mt-7">
              <VisualFinder
                tools={tools}
                onOpen={(slug) => navigate(`/tools/${slug}`)}
                variant="hero"
                showAllLink
                onOpenAll={() => navigate('/visual-finder')}
              />
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:-translate-y-0.5">
                <LayoutGrid className="h-4 w-4" /> Browse all tools
              </button>
              <button type="button" onClick={() => setSearchOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">
                <Search className="h-4 w-4" /> Quick search
              </button>
            </div>
          </div>

          <div className="relative mx-auto hidden w-full max-w-[520px] lg:block">
            <div className="absolute inset-x-6 top-4 h-[calc(100%-2rem)] rotate-[-5deg] rounded-3xl border border-white/10 bg-gradient-to-br from-violet-500/20 via-transparent to-cyan-400/10" aria-hidden="true" />
            <div className="relative rotate-[2deg] rounded-3xl border border-white/10 bg-[#0B1222]/80 p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[.2em] text-cyan-200/70">Live catalogue</span>
                <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[9px] font-semibold text-emerald-200">Synced</span>
              </div>
              <div className="mt-4 space-y-2">
                {editorialPicks.slice(0, 3).map((tool, index) => {
                  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
                  return (
                    <button key={tool.slug} type="button" onClick={() => navigate(`/tools/${tool.slug}`)} className="flex w-full items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.03] p-3 text-left transition hover:border-white/20 hover:bg-white/[.06]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-black" style={{ backgroundColor: `${suite.accentColor}22`, color: suite.accentColor }}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-white">{tool.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-slate-400">{tool.description}</span>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-cyan-200" />
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {SUITE_LIST.slice(0, 5).map((suite) => (
                  <span key={suite.id} className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-slate-300">{suite.name}</span>
                ))}
                <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-slate-300">+{Math.max(0, SUITE_LIST.length - 5)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-9 grid max-w-6xl grid-cols-3 gap-3 border-t border-white/10 pt-6 sm:max-w-xl lg:mx-0">
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{totalTools}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Tools</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)).length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Suites</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{studios.length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Studios</div></div>
        </div>
      </section>

      {/* RECENT + EDITOR PICKS */}
      <section className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-700 dark:text-emerald-300">Pick up where you stopped</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Recently used</h2>
            </div>
            {recent.length > 0 && (
              <button type="button" onClick={clearRecent} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400">
                <History className="h-3.5 w-3.5" /> Clear history
              </button>
            )}
          </div>
          {recent.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {recent.map((tool) => tool && (
                <ToolVisualCard key={tool.slug} tool={tool} compact onOpen={(slug) => navigate(`/tools/${slug}`)} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-5 py-8 text-center dark:border-white/15 dark:bg-slate-900/40">
              <Clock3 className="mx-auto h-5 w-5 text-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">No tools opened yet.</p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Open any tool and it appears here. History stays in this browser.</p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-amber-700 dark:text-amber-300">Editorially selected</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Popular picks</h2>
            </div>
            <span className="rounded-full border border-amber-300/40 bg-amber-400/10 px-2 py-1 text-[9px] font-bold text-amber-700 dark:text-amber-300">Curated list</span>
          </div>
          <div className="space-y-2">
            {editorialPicks.map((tool) => {
              const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
              return (
                <button key={tool.slug} type="button" onClick={() => navigate(`/tools/${tool.slug}`)} className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3 text-left transition hover:border-violet-300 hover:shadow-md dark:border-white/10 dark:bg-slate-900/55">
                  <span className="h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: suite.accentColor }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{tool.name}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-slate-500 dark:text-slate-400">{suite.name} · {tool.description}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-violet-500" />
                </button>
              );
            })}
            <p className="px-1 text-[10px] text-slate-400">Popular picks come from the editorial featured flags, not invented numbers.</p>
          </div>
        </div>
      </section>

      {/* TRENDING (real local usage only) */}
      {trending.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-800 dark:text-cyan-300">Your last 14 days</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Trending on this device</h2>
            </div>
            <span className="text-[10px] text-slate-400">Based on tools you opened locally. No site-wide counts are invented.</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trending.map((tool) => (
              <ToolVisualCard key={tool.slug} tool={tool} compact favorite={isFavorite(tool.slug)} onToggleFavorite={toggleFavorite} onOpen={(slug) => navigate(`/tools/${slug}`)} />
            ))}
          </div>
        </section>
      )}

      {/* QUICK START */}
      {quickLaunch.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-700 dark:text-violet-300">One click away</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Quick start</h2>
            </div>
            <button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">
              More tools <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {quickLaunch.map((tool) => (
              <ToolVisualCard key={tool.slug} tool={tool} compact onOpen={(slug) => navigate(`/tools/${slug}`)} />
            ))}
          </div>
        </section>
      )}

      {/* CATEGORIES */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">Explore by goal</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Visual category explorer</h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">Each suite shows its live tool count, a short explanation and a few useful starting points.</p>
          </div>
          <button type="button" onClick={() => navigate('/categories')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">
            All categories <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <CategoryExplorer tools={tools} limit={6} onOpenSuite={openSuite} onOpenTool={(slug) => navigate(`/tools/${slug}`)} />
      </section>

      {/* VISUAL DIRECTORY */}
      <section id="nova-tool-catalogue" className="scroll-mt-6 space-y-5">
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-violet-700 dark:text-violet-300">The complete collection</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Explore all {totalTools} tools.</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Search by task, keyword or name. Every card opens its real registered route.</p>
        </div>

        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg shadow-violet-950/5 focus-within:border-violet-400 dark:border-white/10 dark:bg-slate-900/80">
          <WandSparkles className="h-5 w-5 shrink-0 text-violet-500" />
          <input
            value={catalogQuery}
            onChange={(event) => { setCatalogQuery(event.target.value); setVisibleCount(12); }}
            placeholder="Try “make my photo smaller” or “convert pdf to word”…"
            aria-label="Search all NOVA tools"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          {catalogQuery && <button type="button" onClick={() => setCatalogQuery('')} aria-label="Clear catalogue search" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-4 w-4" /></button>}
          <span className="hidden text-[10px] font-semibold text-slate-400 sm:block">{catalogTools.length} matches</span>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => { setSelectedSuite('all'); setVisibleCount(12); }} className={`rounded-full border px-3.5 py-2 text-[11px] font-bold transition ${selectedSuite === 'all' ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300'}`}>
            All tools ({totalTools})
          </button>
          {SUITE_LIST.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            if (count === 0) return null;
            return (
              <button key={suite.id} type="button" onClick={() => { setSelectedSuite(suite.id); setVisibleCount(12); }} className={`rounded-full border px-3.5 py-2 text-[11px] font-bold transition ${selectedSuite === suite.id ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300'}`}>
                {suite.name} ({count})
              </button>
            );
          })}
        </div>

        {catalogTools.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {catalogTools.slice(0, visibleCount).map((tool) => (
              <ToolVisualCard key={tool.slug} tool={tool} favorite={isFavorite(tool.slug)} onToggleFavorite={toggleFavorite} onOpen={(slug) => navigate(`/tools/${slug}`)} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
            <p className="text-sm font-bold text-slate-800 dark:text-white">No tools match “{catalogQuery}”.</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try fewer words, a different task, or browse a category.</p>
            <button type="button" onClick={() => { setCatalogQuery(''); setSelectedSuite('all'); }} className="mt-3 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white">Clear filters</button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {visibleCount < catalogTools.length && (
            <button type="button" onClick={() => setVisibleCount((count) => count + 12)} className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-white px-5 py-2.5 text-xs font-bold text-violet-700 transition hover:bg-violet-50 dark:border-violet-400/30 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-400/10">
              Load more tools <ChevronDown className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700">
            Open full directory <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* STUDIOS */}
      <section className="space-y-5">
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">More than individual tools</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Explore the NOVA ecosystem</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {studios.map((studio) => (
            <button key={studio.path} type="button" onClick={() => navigate(studio.path)} className="group relative min-h-[140px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl dark:border-white/10 dark:bg-[#111827] dark:hover:border-white/20">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-extrabold tracking-[.2em] text-slate-500 dark:text-slate-400">{studio.tag}</span>
                <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
              </div>
              <h3 className="mt-8 text-sm font-extrabold text-slate-900 dark:text-white">{studio.title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-300">{studio.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* GUIDES + FLOW */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-6 dark:border-white/10 dark:bg-slate-900/55 sm:p-8">
          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-300"><BookOpen className="h-4 w-4" /><span className="text-[10px] font-bold uppercase tracking-[.2em]">Learn with NOVA</span></div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Learn how digital utilities work.</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{GUIDES.length} practical guides with walkthroughs and links to relevant tools.</p>
          <div className="mt-5 space-y-2">
            {GUIDES.slice(0, 3).map((guide) => (
              <button key={guide.slug} type="button" onClick={() => navigate(`/guides/${guide.slug}`)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/70 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:border-violet-300 dark:border-white/10 dark:text-slate-200">
                <span className="line-clamp-1">{guide.title}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => navigate('/guides')} className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-violet-600 dark:text-violet-300">Browse all guides <ArrowRight className="h-4 w-4" /></button>
        </div>
        <div className="rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-50/80 via-white to-violet-50/80 p-6 dark:from-[#0D2635] dark:via-[#11172A] dark:to-[#171334] sm:p-8">
          <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-300"><GitBranch className="h-4 w-4" /><span className="text-[10px] font-bold uppercase tracking-[.2em]">NOVA Flow</span></div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Make repeat tasks flow.</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Connect supported tools into step-by-step processes and keep related work together.</p>
          <div className="mt-5 rounded-2xl border border-white/70 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[.04]">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-cyan-700 dark:text-cyan-200"><Sparkles className="h-3.5 w-3.5" /> Built from registered tools only</div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">Each workflow step opens a real NOVA tool. No placeholder steps and no hidden automation.</p>
          </div>
          <button type="button" onClick={() => navigate('/workflows')} className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-cyan-700 dark:text-cyan-300">Explore NOVA Flow <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-4xl space-y-5">
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">Need to know</p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Frequently asked questions</h2>
        </div>
        <div className="space-y-2">
          {homepageFaqs.map((faq) => (
            <details key={faq.question} className="group rounded-xl border border-slate-200/80 bg-white/75 px-4 py-3 dark:border-white/10 dark:bg-slate-900/55">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-800 marker:hidden dark:text-slate-100">
                {faq.question}<ChevronDown className="h-4 w-4 shrink-0 text-violet-500 transition group-open:rotate-180" />
              </summary>
              <p className="max-w-3xl pb-1 pt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-[2rem] border border-violet-500/20 bg-gradient-to-br from-[#10182B] via-[#121C35] to-[#102B3B] px-6 py-10 text-center text-white sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-300/10 text-cyan-200"><WandSparkles className="h-7 w-7" /></span>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-4xl">Describe it. Find it. Use it.</h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">Open the Visual Finder, type the job in plain words, and start with a tool that actually exists.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => navigate('/visual-finder')} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-50">Open Visual Finder <ArrowRight className="h-4 w-4" /></button>
            <button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[.06] px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"><Search className="h-4 w-4" /> Browse the directory</button>
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[9px] font-semibold uppercase tracking-[.16em] text-slate-400">
            <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Free tools</span>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> No account needed</span>
            <span className="inline-flex items-center gap-1"><Star className="h-3 w-3" /> Real registry only</span>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
