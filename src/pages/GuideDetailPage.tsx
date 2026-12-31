import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Clock,
  Copy, FileText, ListTree, Sparkles, Wrench,
} from 'lucide-react';
import { GUIDES } from '../data/guidesData';
import { TOOL_CATALOG_BY_SLUG } from '../data/toolCatalog.generated';
import { useNova } from '../context/NovaContext';
import { ToolIcon } from '../components/ToolIcon';
import {
  buildTableOfContents, getAdjacentGuides, getLibraryOrder, getRelatedGuides, headingId, readingMinutes,
} from '../utils/guideLibrary';

interface GuideDetailPageProps {
  slug: string;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Permission denied or insecure context — fall back below. */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

const ArticleCodeBlock: React.FC<{ code: string }> = ({ code }) => {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(code);
    setStatus(ok ? 'copied' : 'failed');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus('idle'), 2200);
  };

  return (
    <div className="nx-code">
      <div className="nx-code-head">
        <span>Example</span>
        <button
          type="button"
          className="nx-code-copy"
          data-copied={status === 'copied'}
          onClick={handleCopy}
          aria-label={status === 'copied' ? 'Example code copied' : 'Copy example code'}
        >
          {status === 'copied' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : 'Copy code'}
        </button>
      </div>
      <pre tabIndex={0} aria-label="Example code"><code>{code}</code></pre>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied' ? 'Code copied to clipboard.' : status === 'failed' ? 'Could not copy code automatically.' : ''}
      </span>
    </div>
  );
};

export const GuideDetailPage: React.FC<GuideDetailPageProps> = ({ slug }) => {
  const { navigate } = useNova();
  const guide = useMemo(() => GUIDES.find((item) => item.slug === slug), [slug]);
  const articleRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState('');

  const toc = useMemo(() => (guide ? buildTableOfContents(guide) : []), [guide]);
  const adjacent = useMemo(() => getAdjacentGuides(slug, GUIDES), [slug]);
  const relatedGuides = useMemo(() => (guide ? getRelatedGuides(guide, GUIDES, 3) : []), [guide]);
  const libraryIndex = useMemo(() => getLibraryOrder(GUIDES).findIndex((item) => item.slug === slug), [slug]);
  const toolLinks = useMemo(() => (guide ? guide.relatedLinks.map((link) => {
    const match = /^\/tools\/([^/?#]+)/.exec(link.path);
    const toolSlug = match?.[1];
    const catalogTool = toolSlug ? TOOL_CATALOG_BY_SLUG.get(toolSlug) : undefined;
    return { ...link, toolSlug, catalogTool };
  }) : []), [guide]);

  const follow = useCallback((event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(path);
  }, [navigate]);

  // Reading progress + active table-of-contents entry, driven by one rAF-throttled scroll listener.
  useEffect(() => {
    if (!guide) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const article = articleRef.current;
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const viewport = window.innerHeight || document.documentElement.clientHeight;
      const total = Math.max(rect.height - viewport * 0.45, 1);
      const scrolled = Math.min(Math.max(-rect.top + viewport * 0.12, 0), total);
      const pct = Math.round((scrolled / total) * 100);
      const clamped = Math.min(100, Math.max(0, pct));
      if (barRef.current) barRef.current.style.width = `${clamped}%`;
      setProgress(clamped);

      const sections = Array.from(article.querySelectorAll<HTMLElement>('[data-nx-section]'));
      let current = sections[0]?.id || '';
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 150) current = section.id;
        else break;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [guide, slug]);

  // Reset scroll state if the slug changes without a remount (prev/next navigation).
  useEffect(() => {
    setProgress(0);
    setActiveId(toc[0]?.id || '');
    if (barRef.current) barRef.current.style.width = '0%';
  }, [slug, toc]);

  if (!guide) {
    return (
      <div className="nx-page">
        <div className="nx-empty" style={{ marginTop: 24 }}>
          <span className="nx-empty-icon"><BookOpen size={22} aria-hidden="true" /></span>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.03em' }}>Guide not found</h1>
          <p>This guide is not in the NOVA library. Browse the learning hub for other walkthroughs, or search tools directly.</p>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <a className="nx-btn nx-btn--sm" href="/guides" onClick={(event) => follow(event, '/guides')}><ArrowLeft size={14} aria-hidden="true" /> Browse all guides</a>
            <a className="nx-btn nx-btn--ghost nx-btn--sm" href="/tools" onClick={(event) => follow(event, '/tools')}><Wrench size={14} aria-hidden="true" /> Explore tools</a>
          </div>
        </div>
      </div>
    );
  }

  const minutes = readingMinutes(guide);
  const activeIndex = Math.max(0, toc.findIndex((item) => item.id === activeId));

  return (
    <div className="nx-page nx-guide-detail">
      <div className="nx-read-progress" aria-hidden="true"><i ref={barRef} /></div>

      <nav aria-label="Breadcrumb" className="nx-crumbs">
        <a href="/" onClick={(event) => follow(event, '/')}>Home</a>
        <ChevronRight size={13} aria-hidden="true" />
        <a href="/guides" onClick={(event) => follow(event, '/guides')}>Guides</a>
        <ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">{guide.title}</span>
      </nav>

      <header className="nx-article-hero">
        <div className="nx-meta-row" style={{ marginTop: 0 }}>
          <a
            className="nx-meta-pill nx-meta-pill--accent"
            href="/guides"
            onClick={(event) => follow(event, '/guides')}
            aria-label={`More guides in ${guide.category}`}
          >
            <Sparkles size={13} aria-hidden="true" /> {guide.category}
          </a>
          <span className="nx-meta-pill"><Clock size={13} aria-hidden="true" /> {guide.readingTime}</span>
          <span className="nx-meta-pill"><ListTree size={13} aria-hidden="true" /> {guide.sections.length} sections</span>
          {libraryIndex >= 0 && (
            <span className="nx-meta-pill">Guide {libraryIndex + 1} of {GUIDES.length}</span>
          )}
        </div>
        <h1>{guide.title}</h1>
        <p>{guide.description}</p>
        <div className="nx-meta-row" aria-label="Reading progress">
          <span className="nx-meta-pill" aria-live="off">
            <BookOpen size={13} aria-hidden="true" /> About {minutes || 3} min · {progress}% read
          </span>
          <span className="nx-meta-pill">Part of the NOVA learning hub</span>
        </div>
      </header>

      <div className="nx-article-layout">
        <article className="nx-article-main" ref={articleRef}>
          <details className="nx-toc-mobile">
            <summary>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><ListTree size={16} aria-hidden="true" /> On this page</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <nav aria-label="Table of contents">
              <ol>
                {toc.map((item, index) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`}>
                      {index + 1}. {item.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </details>

          {guide.sections.map((section, index) => {
            const id = headingId(section.heading, index);
            return (
              <section
                key={id}
                id={id}
                data-nx-section
                className="nx-article-section"
                aria-labelledby={`${id}-heading`}
              >
                <h2 id={`${id}-heading`}>
                  <span className="nx-step-num" aria-hidden="true">{index + 1}</span>
                  <span>{section.heading}</span>
                </h2>
                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex}>{paragraph}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul>
                    {section.bullets.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                  </ul>
                )}
                {section.code && <ArticleCodeBlock code={section.code} />}
              </section>
            );
          })}

          <nav className="nx-prevnext" aria-label="Previous and next guide">
            {adjacent.previous ? (
              <a href={`/guides/${adjacent.previous.slug}`} onClick={(event) => follow(event, `/guides/${adjacent.previous!.slug}`)}>
                <small><ChevronLeft size={13} aria-hidden="true" /> Previous guide</small>
                <b>{adjacent.previous.title}</b>
              </a>
            ) : (
              <span className="nx-prevnext-spacer" aria-hidden="true" />
            )}
            {adjacent.next ? (
              <a
                className="nx-prevnext--next"
                href={`/guides/${adjacent.next.slug}`}
                onClick={(event) => follow(event, `/guides/${adjacent.next!.slug}`)}
              >
                <small>Next guide <ChevronRight size={13} aria-hidden="true" /></small>
                <b>{adjacent.next.title}</b>
              </a>
            ) : (
              <a
                className="nx-prevnext--next"
                href="/guides"
                onClick={(event) => follow(event, '/guides')}
              >
                <small>End of this route <ChevronRight size={13} aria-hidden="true" /></small>
                <b>Back to the learning hub</b>
              </a>
            )}
          </nav>

          <section className="nx-related" aria-labelledby="related-tools-heading">
            <h2 id="related-tools-heading">Tools used in this guide</h2>
            <p className="nx-related-sub">Open the exact tools referenced above — they run in your browser unless a page says otherwise.</p>
            <div className="nx-tool-links">
              {toolLinks.map((link) => {
                const catalogTool = link.catalogTool;
                return (
                  <a
                    key={link.path}
                    className="nx-tool-link"
                    href={link.path}
                    onClick={(event) => follow(event, link.path)}
                  >
                    <span className="nx-tool-link-icon">
                      {catalogTool ? <ToolIcon name={catalogTool.icon} className="h-[18px] w-[18px]" /> : <FileText size={17} aria-hidden="true" />}
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <b>{link.label}</b>
                      <small>{catalogTool ? 'Tool · opens directly' : 'Browse related hub'}</small>
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </section>

          {relatedGuides.length > 0 && (
            <section className="nx-related" aria-labelledby="related-guides-heading">
              <h2 id="related-guides-heading">Read next</h2>
              <p className="nx-related-sub">Guides that share a topic or the same tools as this one.</p>
              <div className="nx-related-guides">
                {relatedGuides.map((item) => (
                  <a
                    key={item.slug}
                    className="nx-related-guide"
                    href={`/guides/${item.slug}`}
                    onClick={(event) => follow(event, `/guides/${item.slug}`)}
                  >
                    <span style={{ minWidth: 0 }}>
                      <b>{item.title}</b>
                      <small>{item.category} · {item.readingTime}</small>
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          )}

          <div className="nx-end-links">
            <a className="nx-btn nx-btn--ghost nx-btn--sm" href="/guides" onClick={(event) => follow(event, '/guides')}>
              <ArrowLeft size={14} aria-hidden="true" /> All guides
            </a>
            <a className="nx-btn nx-btn--ghost nx-btn--sm" href="/tools" onClick={(event) => follow(event, '/tools')}>
              <Wrench size={14} aria-hidden="true" /> Explore all tools
            </a>
            <a className="nx-btn nx-btn--ghost nx-btn--sm" href="/visual-finder" onClick={(event) => follow(event, '/visual-finder')}>
              <Sparkles size={14} aria-hidden="true" /> Find a tool for your task
            </a>
          </div>
        </article>

        <aside className="nx-toc-desktop" aria-label="Table of contents">
          <p className="nx-toc-title"><ListTree size={14} aria-hidden="true" /> On this page</p>
          <nav aria-label="Guide sections">
            <ol className="nx-toc-list">
              {toc.map((item, index) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    aria-current={activeId === item.id ? 'true' : undefined}
                    onClick={() => setActiveId(item.id)}
                  >
                    <i aria-hidden="true">{String(index + 1).padStart(2, '0')}</i>
                    <span>{item.label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="nx-toc-progress">
            <span>Section {activeIndex + 1} of {toc.length}</span>
            <b>{progress}% read</b>
          </div>
        </aside>
      </div>
    </div>
  );
};
