import React, { useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Braces, Calculator, Check, ChevronDown,
  Clock3, Code2, FileImage, FileStack, GitBranch, Globe2, Image,
  Layers3, LockKeyhole, Palette, QrCode, Search, ShieldCheck, Sparkles,
  Star, Timer, Type, WandSparkles, Zap, X
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDES } from '../data/guidesData';
import { DEFAULT_WORKFLOWS } from '../data/workflowsData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import type { ToolSuite } from '../types';

const studios = [
  { title: 'File Studio', description: 'Convert, inspect and organise documents and files.', path: '/file-studio', icon: FileStack, tint: '#62B8FF', tag: 'FILES' },
  { title: 'Developer Lab', description: 'Format, validate and work with code and data.', path: '/developer-lab', icon: Code2, tint: '#75D6B0', tag: 'BUILD' },
  { title: 'Design Studio', description: 'Explore colours, gradients and visual utilities.', path: '/design-studio', icon: Palette, tint: '#D69AFF', tag: 'CREATE' },
  { title: 'QR Studio', description: 'Create QR codes for useful everyday sharing.', path: '/qr-studio', icon: QrCode, tint: '#F2BD72', tag: 'SHARE' },
  { title: 'Focus Studio', description: 'Plan focus sessions and make time for deep work.', path: '/focus', icon: Timer, tint: '#F08E9C', tag: 'FOCUS' },
  { title: 'Learning Hub', description: 'Find practical walkthroughs and explanations.', path: '/learning-hub', icon: BookOpen, tint: '#75B9E8', tag: 'LEARN' },
  { title: 'NOVA Flow', description: 'Connect supported tools into repeatable workflows.', path: '/workflows', icon: GitBranch, tint: '#A99AFF', tag: 'FLOW' },
  { title: 'Browser Utilities', description: 'Explore helpful browser and device utilities.', path: '/browser-utilities', icon: Globe2, tint: '#76C9C1', tag: 'INSPECT' },
];

const quickActions = [
  { slug: 'calculator' },
  { slug: 'image-compressor' },
  { slug: 'json-formatter' },
  { slug: 'word-counter' },
  { slug: 'qr-generator' },
  { slug: 'unit-converter' },
];
const benefits = [
  { icon: Zap, title: 'Fast by design', text: 'Open a utility and get straight to the task, without a complicated setup.' },
  { icon: LockKeyhole, title: 'Privacy-aware tools', text: 'Many utilities process data in your browser. Each tool explains its own data handling.' },
  { icon: SmartphoneIcon, title: 'Works across screens', text: 'Use NOVA on desktop, tablet or phone with responsive layouts.' },
  { icon: Sparkles, title: 'Free to explore', text: 'A growing collection of useful tools, studios and guided workflows.' },
];

function SmartphoneIcon(props: React.ComponentProps<typeof Globe2>) {
  return <Globe2 {...props} />;
}

const homepageFaqs = [
  { question: 'What is NOVA Tools?', answer: 'NOVA Tools is a collection of browser-based utilities, studios, tool categories and workflows for everyday tasks such as working with files, images, text, code and calculations.' },
  { question: 'Are NOVA tools free to use?', answer: 'The public tools are available to use without a paid subscription. Some personal workspace features may ask you to sign in so your saved information can be associated with your account.' },
  { question: 'Are my files uploaded when I use a tool?', answer: 'Processing depends on the individual tool. Many utilities work locally in your browser, while some features may use external services. Check the Privacy information on a tool page before selecting sensitive files.' },
  { question: 'How do I find a particular tool?', answer: 'Use the search field on this page or open the complete Tools directory. You can search by tool name, task or keyword, and browse by suite.' },
  { question: 'Can I use NOVA on a phone?', answer: 'Yes. NOVA pages are designed to adapt to mobile and desktop screens. Some detailed editing tasks may be more comfortable on a larger display.' },
  { question: 'What is NOVA Flow?', answer: 'NOVA Flow brings supported tools together into step-by-step workflows. The available automated processing depends on the workflow and its supported input types.' },
];

export const HomePage: React.FC = () => {
  const { tools: catalog } = usePublicToolCatalog();
  const toolsBySlug = useMemo(() => new Map(catalog.map((tool) => [tool.slug, tool])), [catalog]);
  const { navigate, setSearchOpen, isFavorite, toggleFavorite, recentTools, favorites } = useNova();
  const [heroQuery, setHeroQuery] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [selectedSuite, setSelectedSuite] = useState<ToolSuite | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const totalTools = catalog.length;

  const heroMatches = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (!q) return [];
    const words = q.split(/\s+/).filter(Boolean);
    return catalog.filter((tool) => {
      const haystack = [tool.name, tool.description, tool.slug, tool.category || '', ...tool.keywords].join(' ').toLowerCase();
      return words.every((word) => haystack.includes(word));
    }).slice(0, 5);
  }, [heroQuery, catalog]);

  const catalogTools = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return catalog.filter((tool) => {
      const suiteMatch = selectedSuite === 'all' || tool.suite === selectedSuite;
      const haystack = [tool.name, tool.description, tool.slug, tool.category || '', ...tool.keywords].join(' ').toLowerCase();
      const queryMatch = !q || q.split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
      return suiteMatch && queryMatch;
    }).sort((a, b) => Number(!!b.popular || !!b.featured) - Number(!!a.popular || !!a.featured) || a.name.localeCompare(b.name));
  }, [catalogQuery, selectedSuite, catalog]);

  const favoritePreview = favorites.slice(0, 6).map((slug) => toolsBySlug.get(slug)).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  const recentPreview = recentTools.slice(0, 4).map((item) => toolsBySlug.get(item.slug)).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  const quickLaunch = quickActions.map(({ slug }) => toolsBySlug.get(slug)).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool)).slice(0, 8);
  const featuredSuites = SUITE_LIST.map((suite) => {
    const suiteTools = catalog.filter((tool) => tool.suite === suite.id);
    const picks = suiteTools.filter((tool) => tool.popular || tool.featured).slice(0, 4);
    return { suite, tools: suiteTools, picks: picks.length ? picks : suiteTools.slice(0, 4) };
  }).filter((entry) => entry.tools.length > 0).slice(0, 6);
  const guidePreview = GUIDES.slice(0, 3);
  const workflowPreview = DEFAULT_WORKFLOWS.slice(0, 2);

  const openSuite = (suiteId: ToolSuite) => {
    const route = SUITE_LANDING_PAGES.find((page) => page.suite === suiteId)?.path;
    navigate(route || '/tools?suite=' + suiteId);
  };

  return (
    <div className="nova-home-v2 min-w-0 space-y-14 pb-10 sm:space-y-20 animate-page-enter">
      {/* HERO */}
      <section className="relative isolate -mx-1 overflow-hidden rounded-[2rem] border border-white/10 bg-[#080D1C] px-5 py-8 text-white shadow-[0_30px_100px_-35px_rgba(69,75,190,.6)] sm:mx-0 sm:px-8 sm:py-11 lg:px-12 lg:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -right-20 -top-32 h-[28rem] w-[28rem] rounded-full bg-violet-600/30 blur-[105px] animate-ambient-glow" />
          <div className="absolute -bottom-52 left-[25%] h-[26rem] w-[26rem] rounded-full bg-cyan-500/20 blur-[110px]" />
          <div className="absolute inset-0 opacity-[.11]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px)', backgroundSize: '42px 42px', maskImage: 'linear-gradient(to bottom, black, transparent 88%)' }} />
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-cyan-400/[.07] to-transparent" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200"><Sparkles className="h-3.5 w-3.5" /> NOVA TOOLS · YOUR DIGITAL WORKSPACE</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Browser-first utilities</span>
        </div>

        <div className="mt-8 grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-8">
          <div className="relative z-10">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[.24em] text-cyan-200/80">{totalTools}+ useful utilities · built for everyday work</p>
            <h1 className="max-w-3xl text-[2.8rem] font-extrabold leading-[.98] tracking-[-.06em] sm:text-6xl lg:text-[4.7rem]">
              Your tools.
              <span className="block bg-gradient-to-r from-[#AFA0FF] via-[#73D8E7] to-[#A2E5C1] bg-clip-text text-transparent">Reimagined.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">Compress, convert, calculate, create and organise — with a growing collection of free tools, focused studios and useful workflows in one place.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => document.getElementById('nova-tool-catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-cyan-50">Explore all tools <ArrowUpRight className="h-4 w-4" /></button>
              <button type="button" onClick={() => navigate('/workflows')} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[.06] px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10">Explore NOVA Flow <GitBranch className="h-4 w-4" /></button>
            </div>
            <div className="mt-8 max-w-2xl">
              <label htmlFor="nova-hero-search" className="mb-2 block text-[10px] font-bold uppercase tracking-[.18em] text-cyan-100/80">What would you like to do?</label>
              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#080D19]/75 px-4 py-3 shadow-2xl shadow-black/20 backdrop-blur-xl focus-within:border-cyan-300/60">
                <Search className="h-5 w-5 shrink-0 text-cyan-200" />
                <input id="nova-hero-search" value={heroQuery} onChange={(event) => setHeroQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && heroMatches[0]) navigate('/tools/' + heroMatches[0].slug); }} placeholder="Search tools by name, task or keyword..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
                {heroQuery && <button type="button" onClick={() => setHeroQuery('')} aria-label="Clear search" className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>}
                <kbd className="hidden rounded-md border border-white/10 bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-300 sm:block">Enter ↵</kbd>
              </div>
              {heroQuery && <div className="mt-2 overflow-hidden rounded-2xl border border-white/10 bg-[#0C1427]/95 shadow-2xl backdrop-blur-xl">
                {heroMatches.length ? heroMatches.map((tool) => <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="flex w-full items-center justify-between gap-3 border-b border-white/[.06] px-4 py-3 text-left last:border-0 hover:bg-white/[.06]"><span className="min-w-0"><span className="block truncate text-sm font-bold text-white">{tool.name}</span><span className="mt-0.5 block truncate text-xs text-slate-400">{tool.description}</span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-cyan-200" /></button>) : <div className="px-4 py-3 text-xs text-slate-400">No exact match yet. Try another keyword or open the full directory.</div>}
              </div>}
              <div className="mt-3 flex flex-wrap gap-2">
                {['Compress image', 'Merge PDF', 'Format JSON', 'Word counter'].map((hint) => <button key={hint} type="button" onClick={() => setHeroQuery(hint)} className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] text-slate-300 transition hover:border-cyan-200/40 hover:text-white">{hint}</button>)}
              </div>
            </div>
          </div>

          <div className="relative mx-auto flex min-h-[300px] w-full max-w-[520px] items-center justify-center sm:min-h-[390px]">
            <div className="absolute h-56 w-56 rounded-full border border-cyan-300/15 sm:h-72 sm:w-72" />
            <div className="absolute h-72 w-72 rounded-full border border-violet-300/15 [transform:rotateX(66deg)] sm:h-[26rem] sm:w-[26rem]" />
            <div className="absolute h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl sm:h-80 sm:w-80" />
            <div className="relative z-10 flex h-40 w-40 flex-col items-center justify-center rounded-full border border-cyan-200/30 bg-gradient-to-br from-cyan-300/20 via-blue-500/20 to-violet-500/30 text-center shadow-[0_0_90px_rgba(34,211,238,.2)] backdrop-blur-xl sm:h-52 sm:w-52">
              <div className="text-4xl font-black tracking-tight sm:text-5xl">{totalTools}+</div><div className="mt-1 text-[10px] font-bold uppercase tracking-[.2em] text-cyan-100">NOVA tools</div><div className="mt-2 text-[10px] text-slate-300">One useful universe</div>
            </div>
            {[
              { label: 'PDF & files', icon: FileStack, pos: 'left-0 top-[12%]', tint: '#F28B9A' },
              { label: 'Image tools', icon: Image, pos: 'right-0 top-[10%]', tint: '#55C8DF' },
              { label: 'Developer', icon: Braces, pos: 'left-1 bottom-[12%]', tint: '#76D6B0' },
              { label: 'Calculators', icon: Calculator, pos: 'right-0 bottom-[10%]', tint: '#A99AFF' },
              { label: 'Text tools', icon: Type, pos: 'left-[12%] top-[1%]', tint: '#F0B45B' },
              { label: 'QR & web', icon: QrCode, pos: 'right-[10%] bottom-[1%]', tint: '#7DC79B' },
            ].map((node) => { const Icon = node.icon; return <div key={node.label} className={'absolute ' + node.pos + ' z-20 flex items-center gap-2 rounded-xl border border-white/10 bg-[#10182B]/90 px-3 py-2 text-[10px] font-semibold text-slate-200 shadow-xl backdrop-blur-md'}><Icon className="h-4 w-4" style={{ color: node.tint }} />{node.label}</div>; })}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[.2em] text-cyan-100/60">Explore · Create · Get things done</div>
          </div>
        </div>

        <div className="mt-9 grid grid-cols-3 gap-3 border-t border-white/10 pt-6 sm:max-w-xl">
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{totalTools}+</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Tools</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{SUITE_LIST.length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Suites</div></div>
          <div><div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{studios.length}</div><div className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-400">Studios & hubs</div></div>
        </div>
      </section>

      {/* TRUST / BENEFITS */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {benefits.map((item) => { const Icon = item.icon; return <div key={item.title} className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/55 sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300"><Icon className="h-5 w-5" /></span><h2 className="mt-4 text-sm font-extrabold text-slate-900 dark:text-white">{item.title}</h2><p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.text}</p></div>; })}
      </section>

      {/* FEATURED BY CATEGORY */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-800 dark:text-cyan-300">Curated collections</p><h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Featured tools by category</h2><p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">A quick look at useful utilities across the NOVA tool universe.</p></div><button type="button" onClick={() => navigate('/categories')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">All categories <ArrowRight className="h-3.5 w-3.5" /></button></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {featuredSuites.map(({ suite, tools, picks }) => <article key={suite.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm dark:border-white/10 dark:bg-[#0E1729]/80">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 p-4 dark:border-white/10"><div><span className="text-[9px] font-bold uppercase tracking-[.2em]" style={{ color: suite.accentColor }}>Featured collection</span><h3 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">{suite.name}</h3><p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{suite.description}</p></div><span className="shrink-0 rounded-xl px-2.5 py-1.5 text-[10px] font-bold" style={{ color: suite.accentColor, backgroundColor: suite.accentColor + '18' }}>{tools.length} tools</span></div>
            <div className="divide-y divide-slate-100 px-4 dark:divide-white/[.06]">{picks.map((tool) => <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="group flex w-full items-center justify-between gap-3 py-3 text-left"><span className="min-w-0"><span className="block truncate text-xs font-bold text-slate-800 group-hover:text-violet-600 dark:text-slate-200 dark:group-hover:text-cyan-200">{tool.name}</span><span className="mt-0.5 block line-clamp-1 text-[10px] text-slate-500 dark:text-slate-400">{tool.description}</span></span><ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button>)}</div>
            <button type="button" onClick={() => openSuite(suite.id)} className="flex w-full items-center justify-between border-t border-slate-200/70 px-4 py-3 text-[11px] font-bold text-violet-600 hover:bg-violet-50/70 dark:border-white/10 dark:text-violet-300 dark:hover:bg-violet-400/[.06]">Explore all {suite.name} <ArrowRight className="h-3.5 w-3.5" /></button>
          </article>)}
        </div>
      </section>

      {/* COMPLETE TOOL CATALOGUE */}
      <section id="nova-tool-catalogue" className="scroll-mt-6 space-y-5">
        <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.24em] text-violet-700 dark:text-violet-300">The complete collection</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Explore all {totalTools} tools.</h2><p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Find the right utility by name, task or category. Search the live NOVA registry and open a tool directly.</p></div>
        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg shadow-violet-950/5 focus-within:border-violet-400 dark:border-white/10 dark:bg-slate-900/80"><Search className="h-5 w-5 shrink-0 text-violet-500" /><input value={catalogQuery} onChange={(event) => { setCatalogQuery(event.target.value); setVisibleCount(12); }} placeholder="Search tools, keywords or tasks..." aria-label="Search all NOVA tools" className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white" />{catalogQuery && <button type="button" onClick={() => setCatalogQuery('')} aria-label="Clear catalogue search" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-4 w-4" /></button>}<span className="hidden text-[10px] font-semibold text-slate-400 sm:block">{catalogTools.length} matches</span></div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => { setSelectedSuite('all'); setVisibleCount(12); }} className={'rounded-full border px-3.5 py-2 text-[11px] font-bold transition ' + (selectedSuite === 'all' ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300')}>All tools ({totalTools})</button>
          {SUITE_LIST.map((suite) => { const count = catalog.filter((tool) => tool.suite === suite.id).length; return <button key={suite.id} type="button" onClick={() => { setSelectedSuite(suite.id); setVisibleCount(12); }} className={'rounded-full border px-3.5 py-2 text-[11px] font-bold transition ' + (selectedSuite === suite.id ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-600/20' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300')}>{suite.name} ({count})</button>; })}
        </div>
        {catalogTools.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {catalogTools.slice(0, visibleCount).map((tool) => { const suite = SUITES_DATA[tool.suite]; const favorite = isFavorite(tool.slug); return <article key={tool.slug} className="group relative rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg dark:border-white/10 dark:bg-slate-900/65 dark:hover:border-violet-400/40"><div className="flex items-center justify-between gap-2"><span className="rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider" style={{ color: suite.accentColor, backgroundColor: suite.accentColor + '18' }}>{suite.name}</span><button type="button" onClick={() => toggleFavorite(tool.slug)} aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-500 dark:hover:bg-amber-400/10"><Star className={'h-4 w-4 ' + (favorite ? 'fill-amber-400 text-amber-400' : '')} /></button></div><button type="button" onClick={() => navigate('/tools/' + tool.slug)} className="mt-3 block w-full text-left"><h3 className="text-sm font-extrabold text-slate-900 group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">{tool.name}</h3><p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500 dark:text-slate-400">{tool.description}</p><span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 dark:text-violet-300">Open tool <ArrowRight className="h-3 w-3 transition group-hover:translate-x-1" /></span></button></article>; })}
        </div> : <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">No tools match this search. Try another keyword or choose a different category.</div>}
        <div className="flex flex-wrap items-center justify-center gap-3">{visibleCount < catalogTools.length && <button type="button" onClick={() => setVisibleCount((count) => count + 12)} className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-white px-5 py-2.5 text-xs font-bold text-violet-700 transition hover:bg-violet-50 dark:border-violet-400/30 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-400/10">Load more tools <ChevronDown className="h-4 w-4" /></button>}<button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700">Open full tools directory <ArrowRight className="h-4 w-4" /></button></div>
      </section>

      {/* QUICK LAUNCHER */}
      <section className="relative overflow-hidden rounded-[2rem] border border-violet-500/20 bg-gradient-to-br from-violet-50 via-white to-cyan-50 p-6 dark:from-[#171334] dark:via-[#10172A] dark:to-[#0D2635] sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative"><div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">One click away</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Quick launcher for everyday tools</h2><p className="mx-auto mt-2 max-w-xl text-sm text-slate-500 dark:text-slate-300">Jump straight into frequently used utilities without searching the whole catalogue.</p></div>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{quickLaunch.map((tool, index) => { const Icon = [Image, FileStack, FileImage, FileStack, Layers3, Image, FileImage, Type][index] || Zap; return <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/70 bg-white/80 p-3 text-left shadow-sm transition hover:-translate-y-1 hover:border-violet-300 hover:shadow-lg dark:border-white/10 dark:bg-white/[.06]"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300"><Icon className="h-5 w-5" /></span><span className="min-w-0"><span className="block truncate text-xs font-bold text-slate-800 dark:text-white">{tool.name}</span><span className="mt-0.5 block text-[10px] text-slate-500 dark:text-slate-400">Open tool <ArrowUpRight className="inline h-3 w-3" /></span></span></button>; })}</div>
        </div>
      </section>

      {/* CATEGORY DIRECTORY */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-800 dark:text-cyan-300">Find your starting point</p><h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Browse tools by category</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Every suite has its own focused collection and dedicated landing page.</p></div><button type="button" onClick={() => navigate('/categories')} className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-300">Browse all categories <ArrowRight className="h-3.5 w-3.5" /></button></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{SUITE_LIST.map((suite) => { const tools = catalog.filter((tool) => tool.suite === suite.id); const picks = tools.filter((tool) => tool.popular || tool.featured).slice(0, 4); const shown = picks.length ? picks : tools.slice(0, 4); return <article key={suite.id} className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 dark:border-white/10 dark:bg-slate-900/55"><button type="button" onClick={() => openSuite(suite.id)} className="flex w-full items-start justify-between gap-3 text-left"><span><span className="block text-sm font-extrabold text-slate-900 dark:text-white">{suite.name}</span><span className="mt-1 block text-[10px] leading-4 text-slate-500 dark:text-slate-400">{suite.description}</span></span><span className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold" style={{ color: suite.accentColor, backgroundColor: suite.accentColor + '18' }}>{tools.length}</span></button><div className="mt-3 space-y-1.5">{shown.map((tool) => <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="block w-full truncate text-left text-[11px] text-slate-600 transition hover:text-violet-600 dark:text-slate-300 dark:hover:text-cyan-200">· {tool.name}</button>)}</div><button type="button" onClick={() => openSuite(suite.id)} className="mt-4 inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 dark:text-violet-300">View all {suite.name} <ArrowRight className="h-3 w-3" /></button></article>; })}</div>
      </section>

      {/* STUDIO + FLOW ECOSYSTEM */}
      <section className="space-y-5">
        <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">More than individual tools</p><h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Explore the NOVA ecosystem</h2><p className="mx-auto mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">Purpose-built spaces for focused tasks, learning and connected workflows.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{studios.map((studio) => { const Icon = studio.icon; return <button key={studio.path} type="button" onClick={() => navigate(studio.path)} className="group relative min-h-[158px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl dark:border-white/10 dark:bg-[#111827] dark:hover:border-white/20"><div aria-hidden="true" className="absolute -right-10 -top-12 h-32 w-32 rounded-full opacity-[.12] blur-2xl transition group-hover:opacity-25" style={{ backgroundColor: studio.tint }} /><div className="relative flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: studio.tint + '1A', color: studio.tint }}><Icon className="h-5 w-5" /></span><span className="text-[9px] font-extrabold tracking-[.2em] text-slate-500 dark:text-slate-400">{studio.tag}</span></div><div className="relative mt-5"><h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{studio.title}</h3><p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-300">{studio.description}</p></div><ArrowUpRight className="absolute bottom-5 right-5 h-4 w-4 text-slate-400 transition group-hover:-translate-y-1 group-hover:translate-x-1" /></button>; })}</div>
      </section>

      {/* PERSONAL QUICK ACCESS */}
      {favoritePreview.length > 0 && <section className="space-y-4"><div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-amber-700 dark:text-amber-300">Your personal launchpad</p><h2 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Pinned quick access</h2></div><button type="button" onClick={() => navigate('/favorites')} className="text-xs font-bold text-violet-600 dark:text-violet-300">Manage pins <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></button></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">{favoritePreview.map((tool) => <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="flex min-w-0 items-center gap-2 rounded-xl border border-amber-200/70 bg-white/85 p-3 text-left shadow-sm dark:border-amber-300/15 dark:bg-slate-900/65"><Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" /><span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{tool.name}</span></button>)}</div></section>}
      {recentPreview.length > 0 && <section className="space-y-4"><div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-emerald-700 dark:text-emerald-300">Pick up where you stopped</p><h2 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Recently used</h2></div><button type="button" onClick={() => navigate('/recent')} className="text-xs font-bold text-violet-600 dark:text-violet-300">View history <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></button></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{recentPreview.map((tool) => <button key={tool.slug} type="button" onClick={() => navigate('/tools/' + tool.slug)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/80 p-4 text-left dark:border-white/10 dark:bg-slate-900/60"><span className="min-w-0"><span className="block truncate text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">{SUITES_DATA[tool.suite].name}</span><span className="mt-1 block truncate text-sm font-bold text-slate-800 dark:text-white">{tool.name}</span></span><Clock3 className="h-4 w-4 shrink-0 text-slate-400" /></button>)}</div></section>}

      {/* LEARNING + WORKFLOWS */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-6 dark:border-white/10 dark:bg-slate-900/55 sm:p-8"><div className="flex items-center gap-2 text-violet-600 dark:text-violet-300"><BookOpen className="h-4 w-4" /><span className="text-[10px] font-bold uppercase tracking-[.2em]">Learn with NOVA</span></div><h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Learn how digital utilities work.</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{GUIDES.length} practical guides with walkthroughs and links to relevant tools.</p><div className="mt-5 space-y-2">{guidePreview.map((guide) => <button key={guide.slug} type="button" onClick={() => navigate('/guides/' + guide.slug)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/70 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:border-violet-300 dark:border-white/10 dark:text-slate-200"><span className="line-clamp-1">{guide.title}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0" /></button>)}</div><button type="button" onClick={() => navigate('/guides')} className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-violet-600 dark:text-violet-300">Browse all guides <ArrowRight className="h-4 w-4" /></button></div>
        <div className="rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-50/80 via-white to-violet-50/80 p-6 dark:from-[#0D2635] dark:via-[#11172A] dark:to-[#171334] sm:p-8"><div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-300"><GitBranch className="h-4 w-4" /><span className="text-[10px] font-bold uppercase tracking-[.2em]">NOVA Flow</span></div><h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">Make repeat tasks flow.</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Connect supported tools into step-by-step processes and keep related work together.</p><div className="mt-5 space-y-3">{workflowPreview.map((workflow) => <div key={workflow.id} className="rounded-xl border border-white/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[.04]"><h3 className="text-xs font-bold text-slate-800 dark:text-white">{workflow.title}</h3><p className="mt-1 text-[10px] leading-4 text-slate-500 dark:text-slate-400">{workflow.description}</p><div className="mt-2 flex flex-wrap gap-1.5">{workflow.steps.map((step) => <span key={step.toolSlug} className="rounded-md bg-cyan-500/10 px-2 py-1 text-[9px] font-semibold text-cyan-700 dark:text-cyan-200">{step.name}</span>)}</div></div>)}</div><button type="button" onClick={() => navigate('/workflows')} className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-cyan-700 dark:text-cyan-300">Explore NOVA Flow <ArrowRight className="h-4 w-4" /></button></div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-4xl space-y-5"><div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-violet-700 dark:text-violet-300">Need to know</p><h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Frequently asked questions</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">A few quick answers about using NOVA Tools.</p></div><div className="space-y-2">{homepageFaqs.map((faq) => <details key={faq.question} className="group rounded-xl border border-slate-200/80 bg-white/75 px-4 py-3 dark:border-white/10 dark:bg-slate-900/55"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-800 marker:hidden dark:text-slate-100">{faq.question}<ChevronDown className="h-4 w-4 shrink-0 text-violet-500 transition group-open:rotate-180" /></summary><p className="max-w-3xl pb-1 pt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">{faq.answer}</p></details>)}</div></section>

      {/* CLOSING CTA */}
      <section className="relative overflow-hidden rounded-[2rem] border border-violet-500/20 bg-gradient-to-br from-[#10182B] via-[#121C35] to-[#102B3B] px-6 py-10 text-center text-white shadow-[0_25px_80px_-35px_rgba(34,211,238,.25)] sm:px-10 sm:py-14"><div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" /><div className="pointer-events-none absolute -right-16 -bottom-24 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl" /><div className="relative mx-auto max-w-2xl"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-300/10 text-cyan-200"><Sparkles className="h-7 w-7" /></span><p className="mt-5 text-[10px] font-bold uppercase tracking-[.24em] text-cyan-200">Built to make files feel simple</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">Make something useful today.</h2><p className="mt-3 text-sm leading-6 text-slate-300">Find a tool, explore a studio or start with a guided workflow. Your next task is only a click away.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => navigate('/tools')} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-50">Explore tools <ArrowRight className="h-4 w-4" /></button><button type="button" onClick={() => setSearchOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[.06] px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"><Search className="h-4 w-4" /> Open quick search</button></div><div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[9px] font-semibold uppercase tracking-[.16em] text-slate-400"><span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Free tools</span><span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Tool-level privacy details</span><span className="inline-flex items-center gap-1"><WandSparkles className="h-3 w-3" /> Everyday utility</span></div></div></section>
    </div>
  );
};

export default HomePage;
