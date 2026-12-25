import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Clock3, GitBranch, History,
  ChevronLeft, ChevronRight, LayoutGrid, Search, ShieldCheck, Sparkles, Star, WandSparkles,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { HOMEPAGE_FAQS } from '../data/homepageFaqs';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDE_CATALOG as GUIDES } from '../data/guideCatalog.generated';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { VisualFinder } from '../components/VisualFinder';
import { ToolVisualCard } from '../components/ToolVisualCard';
import { CategoryExplorer } from '../components/CategoryExplorer';
import { LiveCatalog } from '../components/LiveCatalog';
import type { ToolSuite } from '../types';
import { CmsContentFeed } from '../components/CmsContentFeed';
import { ToolIcon } from '../components/ToolIcon';
import { getToolVisual, visualSurfaceStyle } from '../discovery/toolVisuals';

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

export const HomePage: React.FC = () => {
  const { tools } = usePublicToolCatalog();
  const { navigate, isFavorite, toggleFavorite, recentTools, clearRecent, workflows } = useNova();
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
  // Quick start never repeats a tool that is already shown in Recently used.
  const recentSlugSet = new Set(recentTools.slice(0, 4).map((item) => item.slug));
  const quickLaunch = [...quickActions.map(({ slug }) => slug), ...tools.map((tool) => tool.slug)]
    .filter((slug, index, list) => list.indexOf(slug) === index && !recentSlugSet.has(slug))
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
      <section className="nova-home-hero nova-foundation-hero relative isolate overflow-hidden rounded-[2rem] border border-violet-400/25 bg-[#070C18] text-white shadow-[0_30px_100px_-35px_rgba(69,75,190,.6)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="animate-ambient-glow absolute -right-24 -top-36 h-[30rem] w-[30rem] rounded-full" style={{ background: 'radial-gradient(circle, rgba(118,87,255,.34) 0%, transparent 68%)' }} />
          <div className="animate-ambient-glow absolute -bottom-56 left-[16%] h-[28rem] w-[28rem] rounded-full" style={{ background: 'radial-gradient(circle, rgba(0,217,255,.18) 0%, transparent 68%)' }} />
          <div className="absolute -right-10 bottom-[-7rem] h-[22rem] w-[22rem] rounded-full opacity-70" style={{ background: 'radial-gradient(circle, rgba(255,79,200,.13) 0%, transparent 68%)' }} />
          <svg className="nova-hero-orbit absolute right-[28%] top-[-8rem] hidden h-[32rem] w-[32rem] opacity-40 lg:block" viewBox="0 0 480 480" fill="none" aria-hidden="true">
            <circle cx="240" cy="240" r="168" stroke="url(#novaOrbitA)" strokeWidth="1" strokeDasharray="4 10" />
            <circle cx="240" cy="240" r="112" stroke="rgba(167,139,250,.28)" strokeWidth="1" />
            <path d="M72 240H408M240 72V408" stroke="rgba(125,211,252,.16)" strokeWidth="1" />
            <defs>
              <linearGradient id="novaOrbitA" x1="72" y1="72" x2="408" y2="408" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8B5CF6" />
                <stop offset="1" stopColor="#22D3EE" stopOpacity="0.2" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 opacity-[.1]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px)', backgroundSize: '42px 42px', maskImage: 'linear-gradient(to bottom, black, transparent 88%)' }} />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)] xl:gap-10">
          <div className="relative z-10 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-violet-400 to-cyan-400 text-white shadow-[0_8px_24px_-8px_rgba(118,87,255,.9)]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-black uppercase tracking-[.24em] text-white">NOVA Tools</span>
              <span className="hidden h-3.5 w-px bg-white/20 sm:inline-block" aria-hidden="true" />
              <span className="hidden text-[10px] font-semibold uppercase tracking-[.18em] text-violet-200/80 sm:inline">Your digital workspace</span>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5 sm:mt-4 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-300/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.13em] text-violet-200 sm:gap-2 sm:px-3 sm:text-[10px] sm:tracking-[.18em]">
                <WandSparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" /> Visual Finder 2.0
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/20 bg-cyan-300/[.08] px-2.5 py-1 text-[9px] font-semibold text-cyan-100 sm:px-3 sm:py-1.5 sm:text-[10px]">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,.8)]" aria-hidden="true" /> {totalTools} tools · no sign-up
              </span>
            </div>
            <h1 className="mt-3.5 max-w-2xl text-[2.35rem] font-extrabold leading-[1.02] tracking-[-.05em] sm:mt-4 sm:text-[3rem] lg:text-[3.25rem] xl:text-[3.6rem]">
              Find the tool{' '}
              <span className="block bg-gradient-to-r from-[#C4B5FD] via-[#7DD3FC] to-[#A78BFA] bg-clip-text text-transparent">that fits the job.</span>
            </h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-slate-300">
              {totalTools} private browser tools for images, PDFs, text, code and daily work. Describe the job — NOVA opens the right tool.
            </p>
            <div className="nova-hero-finder-wrap mt-4 sm:mt-5">
              <VisualFinder
                tools={tools}
                workflows={workflows}
                onOpen={(slug) => navigate(`/tools/${slug}`)}
                onOpenPath={(path) => navigate(path)}
                variant="hero"
                showAllLink
                onOpenAll={() => navigate('/visual-finder')}
              />
            </div>
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="/tools"
                onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); navigate('/tools'); }}
                className="nova-hero-cta inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-violet-500 to-cyan-500 px-5 py-3 text-xs font-extrabold text-white shadow-[0_14px_34px_-16px_rgba(118,87,255,.9)] transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:w-auto"
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" /> Browse all tools
              </a>
              <a
                href="/visual-finder"
                onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); navigate('/visual-finder'); }}
                className="nova-hero-cta nova-hero-cta-secondary inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-5 py-3 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:border-violet-200/35 hover:bg-white/[.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:w-auto"
              >
                <WandSparkles className="h-4 w-4 text-violet-200" aria-hidden="true" /> Open Visual Finder
              </a>
            </div>
            <div className="nova-hero-trust mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-cyan-300" aria-hidden="true" /> Private by default</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-violet-300" aria-hidden="true" /> Runs in your browser</span>
            </div>

            {spotlightTool && (() => {
              const visual = getToolVisual(spotlightTool);
              return (
                <button
                  type="button"
                  onClick={() => navigate(`/tools/${spotlightTool.slug}`)}
                  className="nova-hero-spotlight mt-3 flex w-full max-w-xl items-center gap-2.5 rounded-xl border border-violet-200/15 bg-gradient-to-r from-violet-300/[.09] via-white/[.035] to-cyan-300/[.07] p-2 text-left transition hover:border-cyan-200/35 hover:bg-white/[.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:p-2.5"
                  aria-label={`Open featured tool: ${spotlightTool.name}`}
                >
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10" style={visualSurfaceStyle(spotlightTool)}>
                    <span className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)', backgroundSize: '12px 12px' }} aria-hidden="true" />
                    <span className="relative text-violet-100" style={{ color: visual.secondary }}><ToolIcon name={spotlightTool.icon} className="h-4 w-4" /></span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[.17em] text-violet-200">
                      <Star className="h-3 w-3" aria-hidden="true" /> Featured tool
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-bold text-white sm:mt-1">{spotlightTool.name}</span>
                    <span className="mt-0.5 hidden truncate text-[10px] text-slate-400 sm:block">{spotlightTool.description}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-cyan-200" aria-hidden="true" />
                </button>
              );
            })()}

          </div>

          <div className="relative mx-auto hidden w-full min-w-0 max-w-[460px] xl:block">
            <div className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full" style={{ background: 'radial-gradient(circle, rgba(139,92,246,.18) 0%, transparent 70%)' }} aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-10 -left-8 h-44 w-44 rounded-full" style={{ background: 'radial-gradient(circle, rgba(34,211,238,.13) 0%, transparent 70%)' }} aria-hidden="true" />
            <section aria-label="Homepage live tool catalogue" className="relative overflow-hidden rounded-[1.75rem] border border-white/[.14] bg-[#0A1020] shadow-[0_28px_90px_-42px_rgba(0,217,255,.28),0_22px_70px_-42px_rgba(118,87,255,.48)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(118,87,255,.16),transparent_42%),linear-gradient(145deg,rgba(255,255,255,.035),transparent_45%)]" aria-hidden="true" />
              <div className="relative border-b border-white/[.09] px-4 pb-3.5 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-200/20 bg-violet-400/[.12] text-violet-200">
                      <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-violet-100/80">NOVA Workspace</p>
                      <p className="mt-1 text-xs font-medium text-slate-400">A live window into the tool library</p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/[.08] px-3 py-1.5 text-[10px] font-bold text-cyan-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,.8)]" aria-hidden="true" />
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
                  const visual = getToolVisual(tool);
                  return (
                    <button key={tool.slug} type="button" onClick={() => navigate(`/tools/${tool.slug}`)} className="group flex min-h-[74px] w-full items-center gap-3 rounded-xl border border-white/[.085] bg-[#111A2D]/90 px-3 py-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,.035)] transition duration-200 hover:-translate-y-0.5 hover:border-cyan-200/35 hover:bg-[#16233A] hover:shadow-[0_12px_30px_-22px_rgba(0,217,255,.38)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
                      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 shadow-inner" style={visualSurfaceStyle(tool)}>
                        <span className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)', backgroundSize: '12px 12px' }} aria-hidden="true" />
                        <span className="relative" style={{ color: visual.secondary }}><ToolIcon name={tool.icon} className="h-5 w-5" /></span>
                        <span className="absolute bottom-0.5 right-1 font-mono text-[8px] font-bold text-white/35" aria-hidden="true">{String(activeHeroPage * 3 + index + 1).padStart(2, '0')}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="block min-w-0 truncate text-[13px] font-extrabold leading-5 tracking-[-.015em] text-slate-50 transition-colors group-hover:text-cyan-100">{tool.name}</span>
                          {tool.featured && <span className="hidden shrink-0 rounded-full border border-violet-300/20 bg-violet-300/[.08] px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[.12em] text-violet-200 xl:inline-flex">Featured</span>}
                        </span>
                        <span className="mt-1 block overflow-hidden text-ellipsis text-[10px] leading-[1.5] text-slate-400 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">{tool.description}</span>
                        <span className="mt-1.5 inline-flex max-w-full items-center rounded-full border border-white/[.08] bg-white/[.035] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.12em] text-slate-400">{tool.category || suite.name}</span>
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

        <div className="relative mx-auto mt-5 grid max-w-6xl grid-cols-3 gap-3 border-t border-white/10 pt-4 sm:mt-7 sm:max-w-md sm:pt-5 lg:mx-0 xl:hidden">
          <div><div className="text-xl font-extrabold tracking-tight sm:text-3xl">{totalTools}</div><div className="mt-0.5 text-[9px] uppercase tracking-[.12em] text-slate-400 sm:mt-1 sm:text-[10px] sm:tracking-[.16em]">Browser tools</div></div>
          <div><div className="text-xl font-extrabold tracking-tight sm:text-3xl">{SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)).length}</div><div className="mt-0.5 text-[9px] uppercase tracking-[.12em] text-slate-400 sm:mt-1 sm:text-[10px] sm:tracking-[.16em]">Active suites</div></div>
          <div><div className="text-xl font-extrabold tracking-tight sm:text-3xl">{studios.length}</div><div className="mt-0.5 text-[9px] uppercase tracking-[.12em] text-slate-400 sm:mt-1 sm:text-[10px] sm:tracking-[.16em]">Studios</div></div>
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
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-700 dark:text-violet-300">Pick up where you stopped</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Recently used</h2>
            </div>
            {recent.length > 0 && (
              <button type="button" onClick={clearRecent} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400">
                <History className="h-3.5 w-3.5" /> Clear history
              </button>
            )}
          </div>
          {recent.length > 0 ? (
            <div className="grid auto-rows-fr gap-3 sm:grid-cols-2">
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
          <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="grid auto-rows-fr gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
          {HOMEPAGE_FAQS.map((faq) => (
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
        <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full" style={{ background: 'radial-gradient(circle, rgba(139,92,246,.22) 0%, transparent 70%)' }} />
        <div className="relative mx-auto max-w-2xl" data-nova-reveal="panel">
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
