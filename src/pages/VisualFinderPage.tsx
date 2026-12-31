import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Compass, Eraser, ListTree, Search, ShieldCheck, Sparkles, WandSparkles,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { usePublicToolCatalog } from '../hooks/usePublicToolCatalog';
import { SUITE_LIST } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { VisualFinder } from '../components/VisualFinder';
import { ToolIcon } from '../components/ToolIcon';
import {
  EMPTY_FINDER_CRITERIA,
  FINDER_INPUT_OPTIONS,
  FINDER_OUTPUT_OPTIONS,
  FINDER_PRESETS,
  activeCriteriaCount,
  buildDifferenceNotes,
  matchToolsForDiscovery,
  type FinderCriteria,
} from '../discovery/visualFinder';

const MAX_VISIBLE_MATCHES = 12;

export const VisualFinderPage: React.FC = () => {
  const { navigate, workflows } = useNova();
  const { tools } = usePublicToolCatalog();
  const [criteria, setCriteria] = useState<FinderCriteria>(EMPTY_FINDER_CRITERIA);
  const resultsRef = useRef<HTMLDivElement>(null);

  const follow = useCallback((event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(path);
  }, [navigate]);

  const openSuite = (id: string) => {
    const route = SUITE_LANDING_PAGES.find((page) => page.suite === id)?.path;
    navigate(route || `/tools?suite=${id}`);
  };

  const activeSuites = useMemo(
    () => SUITE_LIST.filter((suite) => tools.some((tool) => tool.suite === suite.id)),
    [tools],
  );

  const discovery = useMemo(
    () => matchToolsForDiscovery(tools, criteria, MAX_VISIBLE_MATCHES),
    [tools, criteria],
  );
  const differences = useMemo(() => buildDifferenceNotes(discovery.matches, 3), [discovery.matches]);
  const activeCount = activeCriteriaCount(criteria);

  const patch = (partial: Partial<FinderCriteria>) => setCriteria((current) => ({ ...current, ...partial }));
  const applyPreset = (preset: FinderCriteria) => {
    setCriteria(preset);
    window.requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  return (
    <div className="nx-page nx-finder-page">
      <header className="nx-hero">
        <div className="nx-hero-grid">
          <div>
            <span className="nx-eyebrow"><i className="nx-eyebrow-dot" aria-hidden="true" />NOVA Visual Finder · task-driven discovery</span>
            <h1 className="nx-title">Describe the job.<br /><em>Find the right tool.</em></h1>
            <p className="nx-lede">
              Type what you need in your own words. The finder searches all {tools.length} real NOVA tools by purpose,
              keyword and common spelling, then explains why each match fits — using only the tool’s own catalogue entry.
            </p>
            <div className="nx-finder">
              <VisualFinder
                tools={tools}
                workflows={workflows}
                variant="hero"
                onOpen={(slug) => navigate(`/tools/${slug}`)}
                onOpenPath={(path) => navigate(path)}
                placeholder="I want to reduce the size of my photo without losing quality…"
              />
            </div>
            <p className="nx-finder-note">
              <ShieldCheck size={14} aria-hidden="true" /> Local matching only. No files are uploaded, no paid AI service is called, and no tool is invented.
            </p>
          </div>

          <aside className="nx-hero-panel" aria-label="How discovery works">
            <p className="nx-panel-kicker">Guided discovery</p>
            <ul className="nx-panel-list">
              <li><span><Search size={15} aria-hidden="true" /></span><div><b>1 · Say it plainly</b><small>Use the quick search, or set a goal, category, input and result below.</small></div></li>
              <li><span><ListTree size={15} aria-hidden="true" /></span><div><b>2 · We read the registry</b><small>Names, descriptions, keywords and suites decide what matches.</small></div></li>
              <li><span><CheckCircle2 size={15} aria-hidden="true" /></span><div><b>3 · See the evidence</b><small>Every card lists the registry words that matched, and opens the real tool.</small></div></li>
            </ul>
            <div className="nx-panel-facts">
              <span><b>{tools.length}</b> tools indexed</span>
              <span><b>{activeSuites.length}</b> active suites</span>
              <span><b>{workflows.length}</b> workflows</span>
            </div>
          </aside>
        </div>
      </header>

      <section className="nx-section" id="discovery-lab" aria-labelledby="discovery-heading">
        <div className="nx-section-head">
          <div>
            <h2 className="nx-section-title" id="discovery-heading">Guided discovery</h2>
            <p className="nx-section-sub">Narrow by task category, the kind of file you have and the result you want. Results update as you choose.</p>
          </div>
          <button type="button" className="nx-btn nx-btn--ghost nx-btn--sm" onClick={() => setCriteria(EMPTY_FINDER_CRITERIA)} disabled={activeCount === 0}>
            <Eraser size={15} aria-hidden="true" /> Clear choices
          </button>
        </div>

        <div className="nx-chip-row" aria-label="Try a preset">
          {FINDER_PRESETS.map((preset) => (
            <button key={preset.label} type="button" className="nx-preset" onClick={() => applyPreset(preset.criteria)}>
              <Sparkles size={13} aria-hidden="true" /> {preset.label}
            </button>
          ))}
        </div>

        <div className="nx-discover-grid">
          <form className="nx-discover-form" aria-label="Discovery criteria" onSubmit={(event) => { event.preventDefault(); resultsRef.current?.scrollIntoView({ block: 'nearest' }); }}>
            <div className="nx-field">
              <label htmlFor="finder-goal">What are you trying to do?</label>
              <input
                id="finder-goal"
                type="text"
                value={criteria.goal}
                onChange={(event) => patch({ goal: event.target.value })}
                placeholder="e.g. compress a photo for my website"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div className="nx-field-row">
              <div className="nx-field">
                <label htmlFor="finder-suite">Task category</label>
                <select id="finder-suite" value={criteria.suite} onChange={(event) => patch({ suite: event.target.value })}>
                  <option value="any">Any category</option>
                  {activeSuites.map((suite) => (
                    <option key={suite.id} value={suite.id}>{suite.name}</option>
                  ))}
                </select>
              </div>
              <div className="nx-field">
                <label htmlFor="finder-input">Input you have</label>
                <select id="finder-input" value={criteria.input} onChange={(event) => patch({ input: event.target.value })}>
                  {FINDER_INPUT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>{option.label} — {option.hint}</option>
                  ))}
                </select>
              </div>
              <div className="nx-field">
                <label htmlFor="finder-output">Result you want</label>
                <select id="finder-output" value={criteria.output} onChange={(event) => patch({ output: event.target.value })}>
                  {FINDER_OUTPUT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>{option.label} — {option.hint}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="nx-field">
              <label htmlFor="finder-keywords">Extra keywords <span>(optional)</span></label>
              <input
                id="finder-keywords"
                type="text"
                value={criteria.keywords}
                onChange={(event) => patch({ keywords: event.target.value })}
                placeholder="e.g. pdf, qr, base64, duplicate"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <p className="nx-discover-foot">
              {activeCount > 0
                ? `${activeCount} ${activeCount === 1 ? 'choice' : 'choices'} set. Matches are ranked from the live registry below.`
                : 'Choose at least one field, or pick a preset above, to see matches.'}
            </p>
          </form>

          <div className="nx-discover-results" ref={resultsRef} aria-live="polite">
            {!discovery.hasCriteria ? (
              <div className="nx-empty" style={{ marginTop: 0 }}>
                <span className="nx-empty-icon"><Compass size={22} aria-hidden="true" /></span>
                <h3>Tell us what you have and what you need</h3>
                <p>Pick a task category, an input type or a result — or type a goal on the left. You can also use the quick search at the top of the page.</p>
              </div>
            ) : discovery.matches.length === 0 ? (
              <div className="nx-empty" style={{ marginTop: 0 }}>
                <span className="nx-empty-icon"><Search size={22} aria-hidden="true" /></span>
                <h3>No tools match those choices</h3>
                <p>{discovery.note}</p>
                <div style={{ marginTop: 14 }}>
                  <button type="button" className="nx-btn nx-btn--sm" onClick={() => setCriteria(EMPTY_FINDER_CRITERIA)}>Reset choices</button>
                </div>
              </div>
            ) : (
              <>
                <div className="nx-discover-summary">
                  <p>
                    <b>{discovery.matches.length}</b> {discovery.matches.length === 1 ? 'tool' : 'tools'} matched
                    {discovery.matches.length === MAX_VISIBLE_MATCHES ? ` (top ${MAX_VISIBLE_MATCHES})` : ''} from {discovery.considered} considered
                  </p>
                  {discovery.note && <p className="nx-discover-note">{discovery.note}</p>}
                </div>

                <div className="nx-match-list">
                  {discovery.matches.map((match) => {
                    const path = `/tools/${match.tool.slug}`;
                    return (
                      <a key={match.tool.slug} className="nx-match-card" href={path} onClick={(event) => follow(event, path)}>
                        <span className="nx-tool-link-icon"><ToolIcon name={match.tool.icon} className="h-[18px] w-[18px]" /></span>
                        <span className="nx-match-main">
                          <span className="nx-match-head">
                            <b>{match.tool.name}</b>
                            <span className="nx-guide-cat">{match.suiteName}</span>
                          </span>
                          <span className="nx-match-desc">{match.tool.description}</span>
                          <span className="nx-match-reasons">
                            {match.reasons.map((reason) => (
                              <span key={reason} className="nx-match-reason"><WandSparkles size={11} aria-hidden="true" /> {reason}</span>
                            ))}
                          </span>
                        </span>
                        <ArrowRight size={16} aria-hidden="true" className="nx-match-arrow" />
                      </a>
                    );
                  })}
                </div>

                {differences.length > 0 && (
                  <div className="nx-diff">
                    <h3>How the top matches differ</h3>
                    <p>Matched registry words that no other top match uses:</p>
                    <ul>
                      {differences.map((note) => (
                        <li key={note.slug}>
                          <b>{note.name}</b>
                          <span>{note.distinctive.map((term) => `“${term}”`).join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="nx-section" aria-labelledby="category-heading">
        <div className="nx-section-head">
          <div>
            <h2 className="nx-section-title" id="category-heading">Browse by task category</h2>
            <p className="nx-section-sub">Every suite is a real group in the NOVA registry, with its live tool count.</p>
          </div>
          <button type="button" className="nx-btn nx-btn--ghost nx-btn--sm" onClick={() => navigate('/categories')}>
            All categories <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="nx-suite-grid">
          {activeSuites.map((suite) => {
            const count = tools.filter((tool) => tool.suite === suite.id).length;
            return (
              <button key={suite.id} type="button" className="nx-suite-card" onClick={() => openSuite(suite.id)}>
                <span className="nx-tool-link-icon" style={{ background: `${suite.accentColor}16`, color: suite.accentColor }}>
                  <ToolIcon name={suite.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="nx-suite-main">
                  <b>{suite.name}</b>
                  <small>{count} {count === 1 ? 'tool' : 'tools'}</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default VisualFinderPage;
