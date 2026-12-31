import React, { useMemo } from 'react';
import {
  ArrowRight, ArrowUpRight, Bot, BookOpen, Compass, FileUp, GitBranch, LayoutGrid,
  PanelsTopLeft, ShieldCheck, Sparkles, UserRoundX, Zap,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST, SUITES_DATA } from '../data/suitesData';
import { HOMEPAGE_FAQS } from '../data/homepageFaqs';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';
import { GUIDE_CATALOG as GUIDES } from '../data/guideCatalog.generated';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { VisualFinder } from '../components/VisualFinder';
import { FaqAccordion } from '../components/FaqAccordion';
import { ToolIcon } from '../components/ToolIcon';

const POPULAR_SLUGS = [
  'pdf-compressor',
  'image-compressor',
  'image-resizer',
  'pdf-merger',
  'jpg-to-pdf',
];

const HERO_PROMPTS = [
  'Compress a PDF',
  'Resize an image',
  'Convert JPG to PDF',
  'Format JSON',
  'Create a QR code',
];

const SPACES = [
  {
    title: 'Workspace',
    kicker: 'Keep the thread',
    description: 'Notes, snippets, collections and tasks stay beside the tools you are using.',
    path: '/workspace',
    icon: PanelsTopLeft,
    linkLabel: 'Open Workspace',
    preview: 'workspace' as const,
  },
  {
    title: 'NOVA Flow',
    kicker: 'Chain the steps',
    description: 'Turn repeatable jobs into ordered pipelines built from registered NOVA tools.',
    path: '/workflows',
    icon: GitBranch,
    linkLabel: 'Open NOVA Flow',
    preview: 'flow' as const,
  },
  {
    title: 'Guides',
    kicker: 'Learn the move',
    description: 'Short, practical walkthroughs for the work behind the tools, with real examples.',
    path: '/guides',
    icon: BookOpen,
    linkLabel: 'Read the guides',
    preview: 'guides' as const,
  },
  {
    title: 'ASTRA',
    kicker: 'Ask in plain words',
    description: 'NOVA’s built-in companion answers maths, document, data and code questions and points you to the right tool.',
    path: '',
    icon: Bot,
    linkLabel: 'Open ASTRA',
    preview: 'astra' as const,
  },
];

/** Opens the ASTRA assistant panel (listener lives in NovaHelpBot). */
const openAstra = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('nova:open-assistant'));
  }
};

export const HomePage: React.FC = () => {
  const { tools } = usePublicToolCatalog();
  const { navigate, workflows } = useNova();

  const toolsBySlug = useMemo(() => new Map(tools.map((tool) => [tool.slug, tool])), [tools]);

  const activeSuites = useMemo(
    () => SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)),
    [tools],
  );

  const suiteCounts = useMemo(() => {
    const counts = new Map<string, number>();
    tools.forEach((tool) => counts.set(tool.suite, (counts.get(tool.suite) || 0) + 1));
    return counts;
  }, [tools]);

  const suiteSamples = useMemo(() => {
    const samples = new Map<string, string[]>();
    activeSuites.forEach((suite) => {
      const picks = tools
        .filter((tool) => tool.suite === suite.id)
        .sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)));
      samples.set(suite.id, picks.slice(0, 2).map((tool) => tool.name));
    });
    return samples;
  }, [activeSuites, tools]);

  const popularTools = useMemo(
    () => POPULAR_SLUGS
      .map((slug) => toolsBySlug.get(slug))
      .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool)),
    [toolsBySlug],
  );

  const spotlightTool = popularTools.find((tool) => tool.slug === 'pdf-compressor') || popularTools[0];
  const popularRest = popularTools.filter((tool) => tool.slug !== spotlightTool?.slug).slice(0, 4);

  const deckLead = spotlightTool || tools[0];
  const deckPair = useMemo(() => {
    const preferred = ['image-compressor', 'image-resizer', 'pdf-merger', 'jpg-to-pdf']
      .map((slug) => toolsBySlug.get(slug))
      .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
    return (preferred.length >= 2 ? preferred : tools.filter((tool) => tool.slug !== deckLead?.slug)).slice(0, 2);
  }, [deckLead?.slug, tools, toolsBySlug]);

  const recentlyAdded = useMemo(() => [...tools].slice(-4).reverse(), [tools]);

  const recommendedTools = useMemo(() => {
    const shown = new Set([...POPULAR_SLUGS, ...recentlyAdded.map((tool) => tool.slug)]);
    const preferred = [
      ...tools.filter((tool) => tool.featured && !shown.has(tool.slug)),
      ...tools.filter((tool) => tool.popular && !tool.featured && !shown.has(tool.slug)),
      ...tools.filter((tool) => !shown.has(tool.slug)),
    ];
    return preferred
      .filter((tool, index, list) => list.findIndex((item) => item.slug === tool.slug) === index)
      .slice(0, 4);
  }, [recentlyAdded, tools]);

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(path);
  };

  const suiteFor = (tool: (typeof tools)[number]) => SUITES_DATA[tool.suite] || SUITES_DATA.utility;

  const renderToolCard = (tool: (typeof tools)[number]) => {
    const suite = suiteFor(tool);
    return (
      <a
        key={tool.slug}
        href={`/tools/${tool.slug}`}
        onClick={(event) => go(event, `/tools/${tool.slug}`)}
        className="atlas-tool"
      >
        <span className="atlas-tool-head">
          <span className="atlas-tool-icon" aria-hidden="true">
            <ToolIcon name={tool.icon} className="h-[19px] w-[19px]" />
          </span>
          <span className="atlas-tool-suite">{suite.name}</span>
          <ArrowUpRight className="atlas-tool-arrow h-4 w-4" aria-hidden="true" />
        </span>
        <span className="atlas-tool-name">{tool.name}</span>
        <span className="atlas-tool-desc">{tool.description}</span>
        <span className="atlas-tool-open">Open tool <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
      </a>
    );
  };

  return (
    <div className="atlas-home">
      {/* Hero */}
      <section className="atlas-hero" aria-labelledby="home-title">
        <div className="atlas-hero-copy">
          <p className="atlas-hero-badge">
            <span className="atlas-pulse" aria-hidden="true" />
            {tools.length} browser tools <i aria-hidden="true" /> {activeSuites.length} suites <i aria-hidden="true" /> no sign-up
          </p>
          <h1 id="home-title">
            <span>The whole toolbox,</span>
            <span className="atlas-hero-solid">within reach.</span>
          </h1>
          <p className="atlas-hero-lede">
            Compress, convert, edit and calculate without hunting through menus. NOVA puts
            {` ${tools.length}`} focused browser tools in one composed, private workspace.
          </p>

          <div className="atlas-hero-search">
            <VisualFinder
              tools={tools}
              workflows={workflows}
              onOpen={(slug) => navigate(`/tools/${slug}`)}
              onOpenPath={(path) => navigate(path)}
              variant="hero"
              placeholder="Describe the job — “make this PDF smaller”"
              prompts={HERO_PROMPTS}
              showAllLink
              onOpenAll={() => navigate('/tools')}
            />
          </div>

          <div className="atlas-hero-actions">
            <a href="/tools" onClick={(event) => go(event, '/tools')} className="atlas-btn atlas-btn--solid">
              <LayoutGrid className="h-4 w-4" aria-hidden="true" /> Browse all tools
            </a>
            <a href="/visual-finder" onClick={(event) => go(event, '/visual-finder')} className="atlas-btn atlas-btn--line">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Open Visual Finder
            </a>
          </div>

          <ul className="atlas-trust" aria-label="Why use NOVA Tools">
            <li><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Most tools run in your browser</li>
            <li><Zap className="h-4 w-4" aria-hidden="true" /> No account needed</li>
            <li><UserRoundX className="h-4 w-4" aria-hidden="true" /> Nothing to install</li>
          </ul>
        </div>

        <div className="n26-window" aria-label="NOVA workspace preview">
          <span className="n26-window-plate" aria-hidden="true" />
          <div className="n26-window-chrome">
            <span className="n26-window-dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="n26-window-url">nova / workspace preview</span>
            <span className="n26-window-local"><i aria-hidden="true" /> Local</span>
          </div>

          <div className="n26-window-body">
            <aside className="n26-rail" aria-label="Suites in the library">
              <p className="n26-rail-label">Library</p>
              {activeSuites.slice(0, 6).map((suite) => {
                const route = SUITE_ROUTE_BY_ID[suite.id] || `/tools?suite=${suite.id}`;
                return (
                  <a
                    key={suite.id}
                    href={route}
                    onClick={(event) => go(event, route)}
                    className="n26-rail-item"
                  >
                    <ToolIcon name={suite.icon} className="h-4 w-4" />
                    <span>{suite.name}</span>
                    <b>{suiteCounts.get(suite.id) || 0}</b>
                  </a>
                );
              })}
              <a href="/tools" onClick={(event) => go(event, '/tools')} className="n26-rail-all">
                All {tools.length} tools <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </aside>

            <div className="n26-stage">
              {deckLead && (
                <a
                  href={`/tools/${deckLead.slug}`}
                  onClick={(event) => go(event, `/tools/${deckLead.slug}`)}
                  className="n26-lead"
                >
                  <span className="n26-lead-head">
                    <span className="n26-lead-icon" aria-hidden="true">
                      <ToolIcon name={deckLead.icon} className="h-5 w-5" />
                    </span>
                    <span className="n26-lead-title">
                      <small>{suiteFor(deckLead).name} · interface preview</small>
                      <strong>{deckLead.name}</strong>
                    </span>
                    <span className="n26-lead-open" aria-hidden="true"><ArrowUpRight className="h-4 w-4" /></span>
                  </span>
                  <span className="n26-lead-drop">
                    <span className="n26-lead-drop-icon" aria-hidden="true"><FileUp className="h-5 w-5" /></span>
                    <span className="n26-lead-drop-copy">
                      <strong>Drop a file, or open the live tool</strong>
                      <small>{deckLead.description}</small>
                    </span>
                    <span className="n26-lead-drop-go" aria-hidden="true"><ArrowRight className="h-4 w-4" /></span>
                  </span>
                  <span className="n26-lead-facts">
                    <span><i aria-hidden="true" /> Runs in your browser</span>
                    <span><i aria-hidden="true" /> No sign-up</span>
                    <span><i aria-hidden="true" /> Free to use</span>
                  </span>
                </a>
              )}

              <div className="n26-pair">
                {deckPair.map((tool) => (
                  <a
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    onClick={(event) => go(event, `/tools/${tool.slug}`)}
                    className="n26-mini"
                  >
                    <span className="n26-mini-icon" aria-hidden="true">
                      <ToolIcon name={tool.icon} className="h-[18px] w-[18px]" />
                    </span>
                    <span className="n26-mini-copy">
                      <strong>{tool.name}</strong>
                      <small>{suiteFor(tool).name}</small>
                    </span>
                    <span className="n26-mini-arrow" aria-hidden="true"><ArrowUpRight className="h-3.5 w-3.5" /></span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="n26-window-foot">
            <span><strong>{tools.length}</strong> tools indexed</span>
            <span><strong>{activeSuites.length}</strong> active suites</span>
            <button type="button" onClick={() => navigate('/tools')}>
              See every tool <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <nav className="atlas-jump" aria-label="On this page">
        <span>On this page</span>
        <a href="#popular-tools">Popular</a>
        <a href="#recently-added">Recently added</a>
        <a href="#recommended">Recommended</a>
        <a href="#categories">Categories</a>
        <a href="#all-tools">All tools</a>
      </nav>

      {/* Popular tools */}
      <section id="popular-tools" className="atlas-section" aria-labelledby="popular-title">
        <div className="atlas-section-head">
          <div>
            <p className="atlas-section-index"><span>{String(popularTools.length).padStart(2, '0')}</span> tools to start with</p>
            <h2 id="popular-title">Popular right now</h2>
            <p>The everyday jobs people bring to NOVA most often.</p>
          </div>
          <a href="/tools" onClick={(event) => go(event, '/tools')} className="atlas-text-link">
            View all tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        {spotlightTool ? (
          <div className="atlas-bento">
            <a
              href={`/tools/${spotlightTool.slug}`}
              onClick={(event) => go(event, `/tools/${spotlightTool.slug}`)}
              className="atlas-spotlight"
            >
              <span className="atlas-spotlight-meta">
                <span>{suiteFor(spotlightTool).name}</span>
                <span>Spotlight tool</span>
              </span>
              <span className="atlas-spotlight-glyph" aria-hidden="true">
                <ToolIcon name={spotlightTool.icon} className="h-9 w-9" />
              </span>
              <span className="atlas-spotlight-name">{spotlightTool.name}</span>
              <span className="atlas-spotlight-desc">{spotlightTool.description}</span>
              <span className="atlas-spotlight-action">
                Open workspace <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="atlas-spotlight-rule" aria-hidden="true" />
              <span className="atlas-spotlight-note">Runs locally in your browser. Files stay on this device.</span>
            </a>
            <div className="atlas-bento-grid">
              {popularRest.map((tool) => renderToolCard(tool))}
            </div>
          </div>
        ) : (
          <div className="atlas-empty">
            <strong>The catalogue is loading.</strong>
            <span>Registered tools appear here as soon as the library is ready.</span>
          </div>
        )}
      </section>

      {/* Recently added as a ledger, not another card grid */}
      <section id="recently-added" className="atlas-section" aria-labelledby="recent-title">
        <div className="atlas-ledger-layout">
          <div className="atlas-ledger-intro">
            <p className="atlas-section-index"><span>{String(recentlyAdded.length).padStart(2, '0')}</span> newest entries</p>
            <h2 id="recent-title">Fresh in the library</h2>
            <p>
              The latest additions to the active tool registry. New utilities land here first,
              ready to open without an account.
            </p>
            <a href="/tools?sort=az" onClick={(event) => go(event, '/tools')} className="atlas-text-link">
              Explore the full index <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          <div className="atlas-ledger">
            {recentlyAdded.length > 0 ? recentlyAdded.map((tool, index) => {
              const suite = suiteFor(tool);
              return (
                <a
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  onClick={(event) => go(event, `/tools/${tool.slug}`)}
                  className="atlas-ledger-row"
                >
                  <span className="atlas-ledger-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="atlas-ledger-icon" aria-hidden="true"><ToolIcon name={tool.icon} className="h-5 w-5" /></span>
                  <span className="atlas-ledger-copy">
                    <strong>{tool.name}</strong>
                    <small>{tool.description}</small>
                  </span>
                  <span className="atlas-ledger-suite">{suite.name}</span>
                  <span className="atlas-ledger-go" aria-hidden="true"><ArrowUpRight className="h-4 w-4" /></span>
                </a>
              );
            }) : (
              <div className="atlas-empty">
                <strong>Nothing new to show yet.</strong>
                <span>New tools will appear here as soon as they are added.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recommended tools */}
      <section id="recommended" className="atlas-section" aria-labelledby="recommended-title">
        <div className="atlas-section-head">
          <div>
            <p className="atlas-section-index"><span>{String(recommendedTools.length).padStart(2, '0')}</span> editor picks</p>
            <h2 id="recommended-title">Worth a place on your desk</h2>
            <p>Useful, distinct tools from across the library — not just the usual suspects.</p>
          </div>
          <a href="/visual-finder" onClick={(event) => go(event, '/visual-finder')} className="atlas-text-link">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Describe a task instead
          </a>
        </div>
        {recommendedTools.length > 0 ? (
          <div className="atlas-tool-grid">
            {recommendedTools.map((tool) => renderToolCard(tool))}
          </div>
        ) : (
          <div className="atlas-empty">
            <strong>Recommendations are on the way.</strong>
            <span>Explore the full library while this shelf is being curated.</span>
          </div>
        )}
      </section>

      {/* Categories */}
      <section id="categories" className="atlas-section" aria-labelledby="categories-title">
        <div className="atlas-section-head">
          <div>
            <p className="atlas-section-index"><span>{String(activeSuites.length).padStart(2, '0')}</span> focused collections</p>
            <h2 id="categories-title">Start with a category</h2>
            <p>{`Every tool belongs to one of ${activeSuites.length} working suites. Pick the territory closest to the job.`}</p>
          </div>
          <a href="/categories" onClick={(event) => go(event, '/categories')} className="atlas-text-link">
            Open category explorer <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <div className="atlas-category-grid">
          {activeSuites.map((suite, index) => {
            const count = suiteCounts.get(suite.id) || 0;
            const route = SUITE_ROUTE_BY_ID[suite.id] || `/tools?suite=${suite.id}`;
            const samples = suiteSamples.get(suite.id) || [];
            return (
              <a
                key={suite.id}
                href={route}
                onClick={(event) => go(event, route)}
                className={`atlas-category${index === 0 ? ' atlas-category--feature' : ''}`}
              >
                <span className="atlas-category-top">
                  <span className="atlas-category-icon" aria-hidden="true">
                    <ToolIcon name={suite.icon} className="h-5 w-5" />
                  </span>
                  <span className="atlas-category-count">{count}<small>tools</small></span>
                </span>
                <span className="atlas-category-name">{suite.name}</span>
                <span className="atlas-category-desc">{suite.description}</span>
                {samples.length > 0 && (
                  <span className="atlas-category-samples">
                    {samples.map((sample) => <span key={sample}>{sample}</span>)}
                  </span>
                )}
                <span className="atlas-category-open">
                  Browse suite <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </section>

      {/* All tools — a porcelain interruption */}
      <section id="all-tools" className="atlas-all" aria-labelledby="all-tools-title">
        <div className="atlas-all-main">
          <p className="atlas-all-label"><Compass className="h-4 w-4" aria-hidden="true" /> The complete index</p>
          <h2 id="all-tools-title"><span>{tools.length}</span> tools. One address.</h2>
          <p>
            Search by name or describe the task, filter by suite, sort the list, and open any
            registered tool directly. Nothing is hidden behind a sign-up.
          </p>
          <div className="atlas-all-actions">
            <a href="/tools" onClick={(event) => go(event, '/tools')} className="atlas-btn atlas-btn--ink">
              Explore all tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href="/categories" onClick={(event) => go(event, '/categories')} className="atlas-btn atlas-btn--line-ink">
              View categories
            </a>
          </div>
        </div>
        <div className="atlas-all-index" aria-label="Suites in the library">
          {activeSuites.map((suite, index) => {
            const route = SUITE_ROUTE_BY_ID[suite.id] || `/tools?suite=${suite.id}`;
            return (
              <a key={suite.id} href={route} onClick={(event) => go(event, route)} className="atlas-all-row">
                <span className="atlas-all-row-num">{String(index + 1).padStart(2, '0')}</span>
                <span className="atlas-all-row-name">{suite.name}</span>
                <span className="atlas-all-row-count">{suiteCounts.get(suite.id) || 0}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </section>

      {/* Spaces for longer work */}
      <section className="atlas-section" aria-labelledby="spaces-title">
        <div className="atlas-section-head">
          <div>
            <p className="atlas-section-index"><span>04</span> spaces for longer work</p>
            <h2 id="spaces-title">When one tool is not the whole job</h2>
            <p>Keep context, chain steps, ask ASTRA, and learn the method without leaving NOVA.</p>
          </div>
        </div>
        <div className="n26-space-grid">
          {SPACES.map((space) => {
            const Icon = space.icon;
            const inner = (
              <>
                <span className="atlas-space-copy">
                  <span className="atlas-space-kicker"><Icon className="h-4 w-4" aria-hidden="true" /> {space.kicker}</span>
                  <span className="atlas-space-name">{space.title}</span>
                  <span className="atlas-space-desc">{space.description}</span>
                  <span className="atlas-space-link">{space.linkLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                </span>
                <span className="atlas-space-visual" aria-hidden="true">
                  {space.preview === 'workspace' && (
                    <span className="atlas-viz-workspace">
                      <i /><i /><i />
                      <b /><b />
                    </span>
                  )}
                  {space.preview === 'flow' && (
                    <span className="atlas-viz-flow">
                      <i>1</i><em /><i>2</i><em /><i>3</i>
                    </span>
                  )}
                  {space.preview === 'guides' && (
                    <span className="atlas-viz-guides">
                      <b /><i /><i /><i />
                      <b /><i /><i />
                    </span>
                  )}
                  {space.preview === 'astra' && (
                    <span className="n26-viz-astra">
                      <span className="n26-viz-astra-q">How do I shrink a PDF?</span>
                      <span className="n26-viz-astra-a">Open PDF Compressor — your file stays on this device.</span>
                      <span className="n26-viz-astra-dots"><i /><i /><i /></span>
                    </span>
                  )}
                </span>
              </>
            );

            if (space.preview === 'astra') {
              return (
                <button
                  key={space.title}
                  type="button"
                  onClick={openAstra}
                  className={`atlas-space atlas-space--${space.preview} n26-space n26-space--astra`}
                >
                  {inner}
                </button>
              );
            }

            return (
              <a
                key={space.path}
                href={space.path}
                onClick={(event) => go(event, space.path)}
                className={`atlas-space atlas-space--${space.preview} n26-space n26-space--${space.preview}`}
              >
                {inner}
              </a>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="atlas-section atlas-faq" aria-labelledby="faq-title">
        <div className="atlas-faq-intro">
          <p className="atlas-section-index"><span>?</span> straight answers</p>
          <h2 id="faq-title">Before you open your first tool</h2>
          <p>
            How NOVA works, what stays on your device, and how to find the right utility quickly.
          </p>
          <a href="/about" onClick={(event) => go(event, '/about')} className="atlas-text-link">
            About NOVA Tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          {GUIDES.length > 0 && (
            <div className="atlas-faq-guides">
              <p>Popular guides</p>
              <ul>
                {GUIDES.slice(0, 3).map((guide) => (
                  <li key={guide.slug}>
                    <a href={`/guides/${guide.slug}`} onClick={(event) => go(event, `/guides/${guide.slug}`)}>
                      <span>{guide.title}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="atlas-faq-list">
          <FaqAccordion items={HOMEPAGE_FAQS} />
        </div>
      </section>
    </div>
  );
};

export default HomePage;
