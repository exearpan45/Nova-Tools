import React, { useEffect } from 'react';
import '../styles/nova-tool-redesign.css';
import '../styles/nova-tool-studio.css';
import '../styles/nova-editorial.css';
import '../styles/nova-workspace.css';
import '../styles/nova-atlas.css';
import '../styles/nova-atlas-tools.css';
import {
  AlertTriangle, ArrowLeft, BookOpen, ChevronRight, Clock, FileCode, Gauge, HelpCircle,
  Layers, Lightbulb, ListOrdered, LockKeyhole, MessageSquare, Share2, ShieldCheck, Sparkles,
  Star, Wrench,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { ToolDispatcher } from '../tools/ToolDispatcher';
import { copyToClipboard } from '../utils/clipboard';
import { ToolRating } from '../components/ToolRating';
import { ToolIcon } from '../components/ToolIcon';
import { trackToolOpen } from '../utils/analytics';
import { getToolFaqs, getToolRelatedGuides, getToolRelatedTools } from '../utils/toolContent';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';
import { getToolBreadcrumb } from '../utils/toolBreadcrumb';
import { loadToolDetail, type ToolDetail } from '../data/toolDetails.generated';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { FaqAccordion } from '../components/FaqAccordion';
import { getToolUiProfile } from '../config/toolUiProfiles';
import { getToolTemplateMeta } from '../config/toolWorkflows';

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
  const uiProfile = getToolUiProfile(tool);
  const workflow = getToolTemplateMeta(catalogTool);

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

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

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
    <div className="nova-tool-page space-y-7 sm:space-y-9" data-suite={tool.suite} data-tool-ui={uiProfile}>
      {/* Breadcrumb and page actions */}
      <div className="nova-tool-topbar">
        <nav aria-label="Breadcrumb">
          <a href="/" onClick={(event) => { event.preventDefault(); navigate('/'); }}>
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a href="/tools" onClick={(event) => { event.preventDefault(); navigate('/tools'); }}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Tools
          </a>
          <span aria-hidden="true">/</span>
          <a
            href={toolBreadcrumb.path}
            onClick={(event) => { event.preventDefault(); navigate(toolBreadcrumb.path); }}
            style={{ color: suite.accentColor }}
          >
            {toolBreadcrumb.name}
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{tool.name}</span>
        </nav>

        <div className="nova-tool-topbar-actions">
          <button
            type="button"
            onClick={handleShare}
            className="nova-tool-action-btn"
            aria-label={`Share ${tool.name}`}
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-live="polite">{copiedShare ? 'Link copied' : shareFailed ? 'Copy failed' : 'Share tool'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleFavorite(tool.slug)}
            aria-pressed={isFav}
            aria-label={isFav ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
            className={`nova-tool-action-btn ${isFav ? 'is-active' : ''}`.trim()}
          >
            <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`} aria-hidden="true" />
            <span>{isFav ? 'Favorited' : 'Favorite'}</span>
          </button>
        </div>
      </div>

      {/* Tool hero header */}
      <header className="tool-print-header nova-tool-header" data-tool-page-header>
        <div className="nova-tool-header-main">
          <div className="nova-tool-header-copy">
            <div className="nova-tool-header-eyebrow nova-enter">
              <span
                className="nova-tool-pill nova-tool-pill--suite"
                style={{ color: suite.accentColor, borderColor: `${suite.accentColor}44`, backgroundColor: `${suite.accentColor}16` }}
              >
                {suite.name}
              </span>
              <span className="nova-tool-pill nova-tool-pill--success">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Browser-based tool
              </span>
              <span className="nova-tool-pill">
                <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                Free to use
              </span>
            </div>

            <div className="nova-tool-title-row">
              <span className="nova-tool-header-icon" aria-hidden="true">
                <ToolIcon name={tool.icon} className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <h1 id="tool-page-title" className="nova-enter">{tool.name}</h1>
                <p className="nova-tool-header-description nova-enter" data-tool-description>
                  {tool.description}
                </p>
              </div>
            </div>

            <div className="nova-tool-header-meta nova-enter" data-nova-enter="2">
              <span>Community rating</span>
              <ToolRating slug={tool.slug} toolName={tool.name} />
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('nova:feedback:open', { detail: { slug: tool.slug } }))}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-violet-300/70 bg-violet-50 px-3 py-1.5 text-[11px] font-semibold text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-violet-500/20"
                aria-label={`Give feedback about ${tool.name}`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Give feedback
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Guide below the workspace
              </span>
            </div>
          </div>

          <div className="nova-tool-header-art" aria-hidden="true">
            <ToolIcon name={tool.icon} className="h-10 w-10" />
          </div>
        </div>
      </header>

      {/* Section shortcuts */}
      <nav className="nova-tool-quicknav" aria-label={`${tool.name} page sections`}>
        <button type="button" onClick={() => scrollToSection('tool-workspace')}>
          <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Workspace
        </button>
        <button type="button" onClick={() => scrollToSection('tool-guide')}>
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Guide
        </button>
        {toolFaqs.length > 0 && (
          <button type="button" onClick={() => scrollToSection('tool-faqs')}>
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" /> FAQ
          </button>
        )}
        {relatedTools.length > 0 && (
          <button type="button" onClick={() => scrollToSection('tool-related')}>
            <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Related tools
          </button>
        )}
      </nav>

      {/* Main tool interface */}
      <section id="tool-workspace" className="nova-tool-workbench" aria-labelledby="tool-workspace-title" data-tool-workspace data-workflow-template={workflow.id}>
        <div className="nova-tool-workspace-head nova-enter">
          <div className="nova-tool-workspace-heading">
            <span className="nova-tool-workspace-icon" aria-hidden="true">
              <Wrench className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="nova-tool-workspace-kicker">{workflow.label}</p>
              <h2 id="tool-workspace-title" className="nova-tool-workspace-title">{tool.name}</h2>
              <p className="nova-tool-workspace-subtitle">{workflow.blurb}</p>
            </div>
          </div>
          <div className="nova-tool-workspace-chips">
            <span className="nova-tool-workspace-chip nova-tool-workspace-chip--success">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Runs in your browser
            </span>
            <span className="nova-tool-workspace-chip">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {workflow.stageLabel} · {suite.name}
            </span>
          </div>
        </div>
        <ErrorBoundary key={catalogTool.slug} inline toolName={tool.name}>
          <ToolDispatcher tool={tool} />
        </ErrorBoundary>
      </section>

      {/* Search-friendly, practical guide for this specific tool */}
      <article id="tool-guide" className="nova-tool-guide" aria-labelledby="tool-guide-title">
        <header className="nova-tool-guide-header">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">Tool guide</p>
            <h2 id="tool-guide-title">About the {tool.name}</h2>
            <p>{tool.description}</p>
          </div>
          <span className="nova-tool-pill">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Help &amp; tips
          </span>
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
          <section className="nova-tool-guide-card">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><BookOpen className="h-4 w-4" /></span>
              <h3>What this tool does</h3>
            </div>
            <div className="space-y-3">
              {tool.whatItDoes.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        )}

        {tool.howToUse && tool.howToUse.length > 0 && (
          <section className="nova-tool-guide-card">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><ListOrdered className="h-4 w-4" /></span>
              <h3>How to use the {tool.name}</h3>
            </div>
            <ol className="nova-tool-guide-steps">
              {tool.howToUse.map((step, index) => (
                <li key={index} className="nova-tool-guide-step">
                  <span className="nova-tool-guide-step-number" aria-hidden="true">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {tool.example && (
          <section className="nova-tool-guide-card">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><Lightbulb className="h-4 w-4" /></span>
              <h3>Example</h3>
            </div>
            <div className="nova-tool-example-grid">
              <div className="nova-tool-example-block">
                <p className="nova-tool-example-label">Input</p>
                <p className="nova-tool-example-value">{tool.example.input}</p>
              </div>
              <div className="nova-tool-example-block nova-tool-example-block--output">
                <p className="nova-tool-example-label">Expected output</p>
                <p className="nova-tool-example-value">{tool.example.output}</p>
              </div>
            </div>
            {tool.example.note && <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">{tool.example.note}</p>}
          </section>
        )}

        {tool.howItWorks && (
          <section className="nova-tool-guide-card">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><FileCode className="h-4 w-4" /></span>
              <h3>How it works</h3>
            </div>
            <p>{tool.howItWorks}</p>
          </section>
        )}

        {tool.useCases && tool.useCases.length > 0 && (
          <section className="nova-tool-guide-card">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><Sparkles className="h-4 w-4" /></span>
              <h3>Common use cases</h3>
            </div>
            <ul className="list-disc space-y-2 pl-5">
              {tool.useCases.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </section>
        )}

        {tool.limitations && tool.limitations.length > 0 && (
          <section className="nova-tool-guide-card nova-tool-guide-card--warning">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" style={{ color: 'var(--nova-warning)' }} aria-hidden="true"><AlertTriangle className="h-4 w-4" /></span>
              <h3>Limitations to know</h3>
            </div>
            <ul className="list-disc space-y-2 pl-5">
              {tool.limitations.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </section>
        )}

        {tool.privacyInfo && (
          <section className="nova-tool-guide-card nova-tool-guide-card--privacy">
            <div className="nova-tool-guide-card-head">
              <span className="nova-tool-guide-card-icon" style={{ color: 'var(--nova-info)' }} aria-hidden="true"><LockKeyhole className="h-4 w-4" /></span>
              <h3>Data and privacy notes</h3>
            </div>
            <p>{tool.privacyInfo}</p>
            <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
              For site-wide analytics, advertising, and browser storage details, read the{' '}
              <button type="button" onClick={() => navigate('/privacy-policy')} className="font-semibold text-cyan-700 underline underline-offset-2 dark:text-cyan-300">
                Privacy Policy
              </button>.
            </p>
          </section>
        )}

        {toolFaqs.length > 0 && (
          <section id="tool-faqs" className="nova-tool-guide-card space-y-3">
            <div className="nova-tool-guide-card-head !mb-1">
              <span className="nova-tool-guide-card-icon" aria-hidden="true"><HelpCircle className="h-4 w-4" /></span>
              <h3>Frequently asked questions</h3>
            </div>
            <FaqAccordion items={toolFaqs} />
          </section>
        )}
      </article>

      {/* Related guides */}
      {relatedGuides.length > 0 && (
        <section className="space-y-3 sm:space-y-4 pt-2 sm:pt-3" aria-labelledby="tool-related-guides-heading">
          <h2 id="tool-related-guides-heading" className="nova-tool-related-title">Related guides</h2>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
            {relatedGuides.map((guide) => (
              <li key={guide.slug}>
                <a
                  href={'/guides/' + guide.slug}
                  onClick={(event) => { event.preventDefault(); navigate('/guides/' + guide.slug); }}
                  className="nova-tool-nav-card group"
                >
                  <span className="nova-tool-nav-card-icon" aria-hidden="true"><BookOpen className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 transition-colors group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">{guide.title}</span>
                    <span className="mt-1 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">{guide.description}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Related suite tools */}
      {relatedTools.length > 0 && (
        <section id="tool-related" className="space-y-3 sm:space-y-4 pt-2 sm:pt-3" aria-labelledby="tool-related-tools-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="tool-related-tools-heading" className="nova-tool-related-title">
              Related tools in {suite.name}
            </h2>
            <a
              href={suiteRoute}
              onClick={(event) => { event.preventDefault(); navigate(suiteRoute); }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-cyan-300"
            >
              Explore {suite.name} <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-3.5">
            {relatedTools.map((rt) => (
              <li key={rt.slug}>
                <a
                  href={'/tools/' + rt.slug}
                  onClick={(event) => { event.preventDefault(); navigate('/tools/' + rt.slug); }}
                  className="nova-tool-nav-card group"
                >
                  <span className="nova-tool-nav-card-icon" aria-hidden="true"><ToolIcon name={rt.icon} className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 transition-colors group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">{rt.name}</span>
                    <span className="mt-0.5 block text-[11px] leading-5 text-slate-500 dark:text-slate-400 line-clamp-1 sm:line-clamp-2">{rt.description}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
