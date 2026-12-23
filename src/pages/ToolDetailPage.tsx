import React, { useEffect } from 'react';
import '../styles/nova-tool-redesign.css';
import {
  ArrowLeft, Star, ShieldCheck, Share2, Sparkles, ChevronRight, MessageSquare
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { ToolDispatcher } from '../tools/ToolDispatcher';
import { copyToClipboard } from '../utils/clipboard';
import { ToolRating } from '../components/ToolRating';
import { trackToolOpen } from '../utils/analytics';
import { getToolFaqs, getToolRelatedGuides, getToolRelatedTools } from '../utils/toolContent';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';
import { getToolBreadcrumb } from '../utils/toolBreadcrumb';
import { loadToolDetail, type ToolDetail } from '../data/toolDetails.generated';
import { ErrorBoundary } from '../components/ErrorBoundary';

interface ToolDetailPageProps {
  tool: ToolDefinition;
}

export const ToolDetailPage: React.FC<ToolDetailPageProps> = ({ tool: catalogTool }) => {
  const { navigate, isFavorite, toggleFavorite, addRecent } = useNova();
  const { tools: visibleTools, isAvailable } = usePublicToolCatalog();
  const [copiedShare, setCopiedShare] = React.useState<boolean>(false);
  const [shareFailed, setShareFailed] = React.useState<boolean>(false);
  const [details, setDetails] = React.useState<ToolDetail>({});
  const [detailStatus, setDetailStatus] = React.useState<'loading' | 'ready' | 'error'>('loading');

  // The catalog entry gives the page its title, route and tool code. Full guide
  // copy arrives in the tool's suite chunk so it never loads on other pages.
  useEffect(() => {
    let cancelled = false;
    setDetails({});
    setDetailStatus('loading');
    loadToolDetail(catalogTool.slug, catalogTool.suite).then(
      (detail) => {
        if (cancelled) return;
        setDetails(detail || {});
        setDetailStatus('ready');
      },
      (error) => {
        if (cancelled) return;
        console.error('[NOVA] tool detail load failed', { slug: catalogTool.slug, suite: catalogTool.suite, error });
        setDetailStatus('error');
      },
    );
    return () => { cancelled = true; };
  }, [catalogTool.slug, catalogTool.suite]);

  const tool: ToolDefinition = React.useMemo(
    () => ({ ...catalogTool, ...details }),
    [catalogTool, details],
  );

  // Record this tool in recently used & fire non-blocking analytics event
  useEffect(() => {
    addRecent(catalogTool.slug);
    trackToolOpen(catalogTool.slug, catalogTool.suite);
    // Route navigation already resets scroll position immediately. Do not start
    // a second smooth scroll here: it can fight the visitor's first wheel/touch
    // input while the tool page is mounting.
  }, [catalogTool.slug, catalogTool.suite, addRecent]);

  const suite = SUITES_DATA[tool.suite];
  const isFav = isFavorite(tool.slug);

  if (!isAvailable(tool.slug)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">This tool is temporarily unavailable</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">The NOVA Tools owner has temporarily disabled or hidden this tool. Please explore the available tools instead.</p>
          <button type="button" onClick={() => navigate('/tools')} className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white">Browse available tools</button>
        </div>
      </div>
    );
  }

  const suiteRoute = SUITE_ROUTE_BY_ID[tool.suite] || `/tools?suite=${suite.id}`;
  const toolBreadcrumb = getToolBreadcrumb(tool);
  const relatedTools = getToolRelatedTools(tool, visibleTools, 6);
  const relatedGuides = getToolRelatedGuides(tool, 3);
  const toolFaqs = getToolFaqs(tool);

  const handleShare = async () => {
    const copied = await copyToClipboard(window.location.href);
    setCopiedShare(copied);
    setShareFailed(!copied);
    window.setTimeout(() => {
      setCopiedShare(false);
      setShareFailed(false);
    }, 2000);
  };

  return (
    <div className="nova-tool-page space-y-7 sm:space-y-9" data-suite={tool.suite}>
      {/* Top Breadcrumb & Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
          <a
            href="/"
            onClick={(event) => { event.preventDefault(); navigate('/'); }}
            className="text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            Home
          </a>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <a
            href="/tools"
            onClick={(event) => { event.preventDefault(); navigate('/tools'); }}
            className="flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Tools
          </a>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <a
            href={toolBreadcrumb.path}
            onClick={(event) => { event.preventDefault(); navigate(toolBreadcrumb.path); }}
            className="font-medium hover:underline"
            style={{ color: suite.accentColor }}
          >
            {toolBreadcrumb.name}
          </a>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <span aria-current="page" className="text-slate-700 dark:text-slate-300 font-semibold">{tool.name}</span>
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm"
          >
            <Share2 className="w-3.5 h-3.5" />
            {copiedShare ? 'Link Copied!' : shareFailed ? 'Copy failed' : 'Share Tool'}
          </button>

          <button
            onClick={() => toggleFavorite(tool.slug)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm"
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`} />
            {isFav ? 'Favorited' : 'Favorite'}
          </button>
        </div>
      </div>

      {/* Hero Header for Tool */}
      <div className="tool-print-header relative isolate overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6"><div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 -z-10 h-40 w-40 rounded-full" style={{ background: 'radial-gradient(circle, rgba(139,92,246,.13) 0%, transparent 70%)' }} />
        <div className="space-y-1.5 sm:space-y-2">
          <div className="nova-enter flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}
            >
              {suite.name}
            </span>
            <div className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Browser-based tool</span>
            </div>
          </div>
          <h1 className="nova-enter text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {tool.name}
          </h1>
          <p className="nova-enter text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed" data-nova-enter="1">
            {tool.description}
          </p>
          <div className="nova-enter pt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400" data-nova-enter="2">
            <span>Community rating</span>
            <ToolRating slug={tool.slug} toolName={tool.name} />
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('nova:feedback:open', { detail: { slug: tool.slug } }))}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-violet-300/70 bg-violet-50 px-3 py-1.5 text-[11px] font-semibold text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-violet-500/20"
              aria-label={`Give feedback about ${tool.name}`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Give feedback
            </button>
          </div>
        </div>

        <div
          className="hidden sm:flex w-12 h-12 md:w-16 md:h-16 rounded-2xl items-center justify-center shrink-0 shadow-md"
          style={{ backgroundColor: `${suite.accentColor}20`, color: suite.accentColor }}
        >
          <Sparkles className="w-6 h-6 md:w-8 md:h-8" />
        </div>
      </div>

      {/* Main Tool Interface */}
      <section className="nova-tool-workbench" aria-label={`${tool.name} workspace`}>
        <h2 className="sr-only">Interactive {tool.name} workspace</h2>
        <div className="nova-enter mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-700/60 pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-600 dark:text-violet-300">NOVA WORKSPACE</p>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">Your tools, in one focused workspace</p>
          </div>
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">Runs in your browser</span>
        </div>
        <ErrorBoundary key={catalogTool.slug} inline toolName={tool.name}>
          <ToolDispatcher tool={tool} />
        </ErrorBoundary>
      </section>

      {/* Search-friendly, practical guide for this specific tool */}
      <article className="space-y-6 sm:space-y-8" aria-labelledby="tool-guide-title">
        <header className="max-w-3xl space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">Tool guide</p>
          <h2 id="tool-guide-title" className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            About the {tool.name}
          </h2>
          <p className="text-sm sm:text-base leading-7 text-slate-600 dark:text-slate-300">{tool.description}</p>
        </header>

        {detailStatus === 'loading' && (
          <p role="status" className="rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
            Loading the guide for {tool.name}…
          </p>
        )}
        {detailStatus === 'error' && (
          <p role="status" className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">
            The extra guide details could not load. The tool above still works; reload the page to try again.
          </p>
        )}

        {tool.whatItDoes && tool.whatItDoes.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">What this tool does</h3>
            <div className="space-y-3">
              {tool.whatItDoes.map((paragraph, index) => (
                <p key={index} className="text-sm leading-7 text-slate-600 dark:text-slate-300">{paragraph}</p>
              ))}
            </div>
          </section>
        )}

        {tool.howToUse && tool.howToUse.length > 0 && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/40 p-4 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">How to use the {tool.name}</h3>
            <ol className="space-y-3">
              {tool.howToUse.map((step, index) => (
                <li key={index} className="flex items-start gap-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {tool.example && (
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Example</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Input</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium text-slate-800 dark:text-slate-200">{tool.example.input}</p>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Expected output</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold text-slate-900 dark:text-white">{tool.example.output}</p>
              </div>
            </div>
            {tool.example.note && <p className="text-xs leading-6 text-slate-500 dark:text-slate-400">{tool.example.note}</p>}
          </section>
        )}

        {tool.howItWorks && (
          <section className="space-y-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">How it works</h3>
            <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{tool.howItWorks}</p>
          </section>
        )}

        {tool.useCases && tool.useCases.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Common use cases</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {tool.useCases.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </section>
        )}

        {tool.limitations && tool.limitations.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/15 sm:p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Limitations to know</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {tool.limitations.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </section>
        )}

        {tool.privacyInfo && (
          <section className="rounded-2xl border border-cyan-200/80 dark:border-cyan-900/60 bg-cyan-50/60 dark:bg-cyan-950/15 p-4 sm:p-5 space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white"><ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-300" />Data and privacy notes</h3>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{tool.privacyInfo}</p>
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">For site-wide analytics, advertising, and browser storage details, read the <button type="button" onClick={() => navigate('/privacy-policy')} className="font-semibold text-cyan-700 underline underline-offset-2 dark:text-cyan-300">Privacy Policy</button>.</p>
          </section>
        )}

        {toolFaqs.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Frequently asked questions</h3>
            <div className="space-y-2">
              {toolFaqs.map((faq, index) => (
                <details key={index} className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/40 p-4">
                  <summary className="cursor-pointer list-none pr-5 text-sm font-semibold text-slate-900 dark:text-white marker:hidden">
                    {faq.question}
                  </summary>
                  <p className="pt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </article>

      {/* Related Guides */}
      {relatedGuides.length > 0 && (
        <section className="space-y-3 sm:space-y-4 pt-4 sm:pt-6" aria-labelledby="tool-related-guides-heading">
          <h2 id="tool-related-guides-heading" className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Related guides
          </h2>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4">
            {relatedGuides.map((guide) => (
              <li key={guide.slug}>
                <a
                  href={'/guides/' + guide.slug}
                  onClick={(event) => { event.preventDefault(); navigate('/guides/' + guide.slug); }}
                  className="block h-full rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-3 sm:p-4 hover:border-violet-400/60 transition-all group"
                >
                  <span className="block text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-cyan-200 transition-colors">{guide.title}</span>
                  <span className="mt-1 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">{guide.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Related Suite Tools */}
      {relatedTools.length > 0 && (
        <div className="space-y-3 sm:space-y-4 pt-4 sm:pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Related Tools in {suite.name}
            </h2>
            <a
              href={suiteRoute}
              onClick={(event) => { event.preventDefault(); navigate(suiteRoute); }}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
            >
              Explore {suite.name} <ChevronRight className="w-3 h-3" />
            </a>
          </div>

          <ul className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {relatedTools.map((rt) => (
              <li key={rt.slug}>
                <a href={'/tools/' + rt.slug} onClick={(event) => { event.preventDefault(); navigate('/tools/' + rt.slug); }} className="block h-full p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-cyan-500/40 transition-all group">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors line-clamp-1">{rt.name}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 sm:line-clamp-2 mt-0.5">{rt.description}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
