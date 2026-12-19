import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Clock3, GitBranch, History,
  ChevronLeft, ChevronRight, LayoutGrid, Search, ShieldCheck, Sparkles, Star, WandSparkles,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDES } from '../data/guidesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { VisualFinder } from '../components/VisualFinder';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { CategoryExplorer } from '../components/CategoryExplorer';
import { LiveCatalog } from '../components/LiveCatalog';
import type { ToolSuite } from '../types';
import { CmsContentFeed } from '../components/CmsContentFeed';
import { ToolIcon } from '../components/ToolIcon';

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
  { question: 'Are NOVA tools free to use?', answer: 'The public tools are available without a paid subscription. No account is needed for the public tools, and workspace data stays in this browser.' },
  { question: 'Are my files uploaded when I use a tool?', answer: 'Processing depends on the individual tool. Many utilities work locally in your browser, while some features may use external services. Check the Privacy information on a tool page before selecting sensitive files.' },
  { question: 'How do I find a particular tool?', answer: 'Use the Visual Finder on this page or open the complete Tools directory. You can search by tool name, task, keyword or a plain description of the job.' },
  { question: 'Does the Visual Finder use paid AI?', answer: 'No. It is a local search engine that reads the registered tool names, descriptions, keywords and synonyms. It cannot invent tools or routes.' },
  { question: 'Can I use NOVA on a phone?', answer: 'Yes. NOVA pages are designed to adapt to mobile and desktop screens. Some detailed editing tasks may be more comfortable on a larger display.' },
];

export const HomePage: React.FC = () => {
  const { tools } = usePublicToolCatalog();
  const { navigate, setSearchOpen, isFavorite, toggleFavorite, recentTools, clearRecent } = useNova();
  const totalTools = tools.length;
  const [heroPage, setHeroPage] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [trendingRefresh, setTrendingRefresh] = useState(0);
  const heroCatalogTools = useMemo(() => {
    const preferred = [...tools.filter((tool) => tool.featured), ...tools.filter((tool) => tool.popular)];
    const ordered = [...preferred, ...tools.filter((tool) => !preferred.some((item) => item.slug === tool.slug))];
    return ordered;
  }, [tools]);
  const heroPageCount = Math.max(1, Math.ceil(heroCatalogTools.length / 3));
  const activeHeroPage = heroPage % heroPageCount;
  const heroPageTools = heroCatalogTools.slice(activeHeroPage * 3, activeHeroPage * 3 + 3);
  const heroDotCount = Math.min(5, heroPageCount);
  const heroDotStart = Math.max(0, Math.min(activeHeroPage - Math.floor(heroDotCount / 2), heroPageCount - heroDotCount));
  const heroDotPages = Array.from({ length: heroDotCount }, (_, offset) => heroDotStart + offset);

  useEffect(() => {
    if (heroPaused || heroPageCount <= 1) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setHeroPage((page) => (page + 1) % heroPageCount), 5000);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroPageCount]);

  const toolsBySlug = useMemo(() => new Map(tools.map((tool) => [tool.slug, tool])), [tools]);
  const recent = recentTools.slice(0, 4).map((item) => toolsBySlug.get(item.slug)).filter(Boolean);
  // Recently used tools come first, then the fixed quick actions. Duplicates
  // are removed so the row never shows the same tool twice.
  const quickLaunch = [...new Set([...recentTools.slice(0, 3).map((item) => item.slug), ...quickActions.map(({ slug }) => slug)])]
    .map((slug) => toolsBySlug.get(slug))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
    .slice(0, 6);
  // Rotate the hero spotlight through real registered featured tools first,
  // then popular tools. If neither group exists, fall back to the full registry.
  const spotlightPool = useMemo(() => {
    const featured = tools.filter((tool) => tool.featured);
    const popular = tools.filter((tool) => tool.popular && !tool.featured);
    return featured.length || popular.length ? [...featured, ...popular] : tools;
  }, [tools]);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const spotlightTool = spotlightPool.length
    ? spotlightPool[spotlightIndex % spotlightPool.length]
    : undefined;

  useEffect(() => {
    if (spotlightPool.length <= 1) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((index) => (index + 1) % spotlightPool.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [spotlightPool.length]);
  const editorialPicks = useMemo(() => {
    const features = tools.filter((tool) => tool.featured);
    const popular = tools.filter((tool) => tool.popular && !tool.featured);
    return [...features, ...popular].slice(0, 4);
  }, [tools]);
  // Fresh discovery rotation per homepage visit; never uses this browser's local usage history.
  const freshPicks = useMemo(() => {
    const pool = [...tools];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 4);
  }, [tools, trendingRefresh]);

  const openSuite = (id: ToolSuite) => {
    const route = SUITE_LANDING_PAGES.find((page) => page.suite === id)?.path;
    navigate(route || `/tools?suite=${id}`);
  };

  return (
    <div className="nova-home-v2 min-w-0 space-y-12 pb-12 sm:space-y-16 animate-page-enter">
      {/* HERO */}
      <section className="nova-home-hero relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-[#070C18] px-5 py-9 text-white shadow-[0_30px_100px_-35px_rgba(69,75,190,.6)] sm:px-8 sm:py-12 lg:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="animate-ambient-glow absolute -right-20 -top-32 h-[28rem] w-[28rem] rounded-full bg-violet-600/30 blur-[105px]" />
          <div className="animate-ambient-glow absolute -bottom-52 left-[22%] h-[26rem] w-[26rem] rounded-full bg-cyan-500/20 blur-[110px]" />
          <div className="absolute inset-0 opacity-[.1]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px)', backgroundSize: '42px 42px', maskImage: 'linear-gradient(to bottom, black, transparent 88%)' }} />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.18fr_.82fr]">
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
            <div className="nova-hero-finder-wrap mt-6">
              <VisualFinder
                tools={tools}
                onOpen={(slug) => navigate(`/tools/${slug}`)}
                variant="hero"
                showAllLink
                onOpenAll={() => navigate('/visual-finder')}
              />
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href="/tools" onClick={(event) => { event.preventDefault(); navigate('/tools'); }} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:-translate-y-0.5">
                <LayoutGrid className="h-4 w-4" /> Browse all tools
              </a>
              <button type="button" onClick={() => setSearchOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">
                <Search className="h-4 w-4" /> Quick search
              </button>
            </div>

            {spotlightTool && (
              <button
                type="button"
                onClick={() => navigate(`/tools/${spotlightTool.slug}`)}
                className="nova-hero-spotlight mt-4 flex w-full max-w-xl items-center gap-2.5 rounded-xl border border-violet-200/15 bg-gradient-to-r from-violet-300/[.09] via-white/[.035] to-cyan-300/[.07] p-2.5 text-left transition hover:border-cyan-200/35 hover:bg-white/[.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                aria-label={`Open featured tool: ${spotlightTool.name}`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-200/15 bg-violet-300/10 text-violet-100">
                  <ToolIcon name={spotlightTool.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[.17em] text-violet-200">
                    <Star className="h-3 w-3" /> Featured tool
                  </span>
                  <span className="mt-1 block truncate text-sm font-bold text-white">{spotlightTool.name}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-slate-400">{spotlightTool.description}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-cyan-200" />
              </button>
            )}

            <div className="nova-hero-trust mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-[10px] font-semibold uppercase tracking-[.11em] text-slate-300">
              <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-300" /> Free public tools</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-300" /> No account needed</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-cyan-200" /> Processing varies by tool</span>
            </div>
            <p className="nova-hero-privacy mt-1.5 max-w-xl text-[11px] leading-5 text-slate-300">
              Many tools process locally in your browser; some use external services. Check a tool’s Privacy details before selecting sensitive files.
            </p>
          </div>

          <div className="relative mx-auto hidden w-full max-w-[450px] lg:block">
            <div className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full bg-violet-500/15 blur-3xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-10 -left-8 h-44 w-44 rounded-full bg-cyan-400/10 blur-3xl" aria-hidden="true" />
            <section aria-label="Homepage live tool catalogue" className="relative overflow-hidden rounded-[1.75rem] border border-white/[.14] bg-[#0A1020] shadow-[0_28px_90px_-42px_rgba(0,217,255,.28),0_22px_70px_-42px_rgba(118,87,255,.48)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(118,87,255,.16),transparent_42%),linear-gradient(145deg,rgba(255,255,255,.035),transparent_45%)]" aria-hidden="true" />
              <div className="relative border-b border-white/[.09] px-4 pb-3.5 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200/15 bg-cyan-300/[.08] text-cyan-200">
                      <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-cyan-100/75">NOVA · Live catalogue</p>
                      <p className="mt-1 text-xs font-medium text-slate-400">A live window into the tool library</p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[.08] px-3 py-1.5 text-[10px] font-bold text-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,.8)]" />
                    LIVE
                  </span>
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400">Discover your next useful tool</p>
                    <p className="mt-1 text-xl font-extrabold tracking-[-.04em] text-white">Explore the collection<span className="text-cyan-300">.</span></p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" aria-label="Previous homepage catalogue page" onClick={() => { setHeroPaused(true); setHeroPage((page) => (page - 1 + heroPageCount) % heroPageCount); }} disabled={heroPageCount <= 1} className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[.045] text-slate-300 transition hover:border-cyan-200/30 hover:bg-cyan-200/[.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Next homepage catalogue page" onClick={() => { setHeroPaused(true); setHeroPage((page) => (page + 1) % heroPageCount); }} disabled={heroPageCount <= 1} className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[.045] text-slate-300 transition hover:border-cyan-200/30 hover:bg-cyan-200/[.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div key={heroPage} className="relative space-y-2 px-3.5 py-3.5" onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)}>
                {heroPageTools.map((tool, index) => {
                  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
                  return (
                    <button key={tool.slug} type="button" onClick={() => navigate(`/tools/${tool.slug}`)} className="group flex min-h-[74px] w-full items-center gap-3 rounded-xl border border-white/[.085] bg-[#111A2D]/90 px-3 py-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,.035)] transition duration-200 hover:-translate-y-0.5 hover:border-cyan-200/35 hover:bg-[#16233A] hover:shadow-[0_12px_30px_-22px_rgba(0,217,255,.38)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[.85rem] border text-sm font-black tracking-tight shadow-inner" style={{ backgroundColor: `${suite.accentColor}18`, borderColor: `${suite.accentColor}42`, color: suite.accentColor }}>
                        {String(activeHeroPage * 3 + index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="block min-w-0 truncate text-[13px] font-extrabold leading-5 tracking-[-.015em] text-slate-50 transition-colors group-hover:text-cyan-100">{tool.name}</span>
                          {tool.featured && <span className="hidden shrink-0 rounded-full border border-violet-300/20 bg-violet-300/[.08] px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[.12em] text-violet-200 xl:inline-flex">Featured</span>}
                        </span>
                        <span className="mt-1 block overflow-hidden text-ellipsis text-[10px] leading-[1.5] text-slate-400 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">{tool.description}</span>
                        <span className="mt-1.5 inline-flex max-w-full items-center rounded-full border border-white/[.08] bg-white/[.035] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.12em] text-slate-400">{suite.name}</span>
                      </span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition group-hover:bg-cyan-300/10 group-hover:text-cyan-200">
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative border-t border-white/[.09] bg-[#080E1B]/75 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold text-slate-300">Page {activeHeroPage + 1} of {heroPageCount}</p>
                    <p className="mt-1 text-[9px] text-slate-500">Showing {heroPageTools.length} of {totalTools} registered tools</p>
                  </div>
                  <div className="flex items-center gap-1.5" aria-label="Choose catalogue page">
                    {heroDotPages.map((dotPage) => <button key={dotPage} type="button" aria-label={`Go to homepage catalogue page ${dotPage + 1}`} title={`Page ${dotPage + 1}`} aria-current={dotPage === activeHeroPage ? 'page' : undefined} onClick={() => { setHeroPaused(true); setHeroPage(dotPage); }} className={`h-2 rounded-full transition-all duration-200 ${dotPage === activeHeroPage ? 'w-7 bg-gradient-to-r from-violet-400 to-cyan-300 shadow-[0_0_12px_rgba(0,217,255,.25)]' : 'w-2 bg-white/20 hover:bg-white/45'}`} />)}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {SUITE_LIST.slice(0, 5).map((suite) => (
                    <span key={suite.id} className="rounded-full border border-white/[.09] bg-white/[.025] px-2.5 py-1 text-[9px] font-medium text-slate-400">{suite.name}</span>
                  ))}
                  {SUITE_LIST.length > 5 && <span className="rounded-full border border-white/[.09] bg-white/[.025] px-2.5 py-1 text-[9px] font-medium text-slate-500">+{SUITE_LIST.length - 5} more</span>}
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="mx-auto mt-9 grid max-w-6xl grid-cols-3 gap-3 border-t border-white/10 pt-6 sm:max-w-xl lg:mx-0">
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{totalTools}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Tools</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)).length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Suites</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{studios.length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Studios</div></div>
        </div>
      </section>

      <div className="nova-hero-section-bridge" aria-hidden="true">
        <span />
        <p>EXPLORE WHAT YOU CAN DO</p>
        <span />
      </div>

      <CmsContentFeed variant="home" />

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

      {/* FRESH PICKS (random selection per visit; not presented as usage data) */}
      {freshPicks.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-800 dark:text-cyan-300">Fresh discovery</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Explore something new</h2>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">A random selection from the live registry. It is not based on usage data.</p>
            </div>
            <button type="button" onClick={() => setTrendingRefresh((value) => value + 1)} className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/5 px-3 py-1.5 text-[10px] font-bold text-cyan-700 transition hover:bg-cyan-500/10 dark:text-cyan-300"><Sparkles className="h-3 w-3" /> Refresh picks</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {freshPicks.map((tool) => (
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
            <a href="/tools" onClick={(event) => { event.preventDefault(); navigate('/tools'); }} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">
              More tools <ArrowRight className="h-3.5 w-3.5" />
            </a>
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

      {/* LIVE CATALOGUE (auto-rotating collections + searchable directory) */}
      <LiveCatalog
        tools={tools}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onOpenTool={(slug) => navigate(`/tools/${slug}`)}
        onOpenSuite={openSuite}
      />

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
            <a href="/visual-finder" onClick={(event) => { event.preventDefault(); navigate('/visual-finder'); }} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-50">Open Visual Finder <ArrowRight className="h-4 w-4" /></a>
            <a href="/tools" onClick={(event) => { event.preventDefault(); navigate('/tools'); }} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[.06] px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"><Search className="h-4 w-4" /> Browse the directory</a>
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
