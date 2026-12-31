import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Star, X } from 'lucide-react';

interface FeedbackConfig {
  toolFeedbackEnabled: boolean;
  allowToolComments: boolean;
  toolPromptDelayMs: number;
  toolPromptCooldownHours: number;
  websiteFeedbackEnabled: boolean;
  websiteExitIntentEnabled: boolean;
  websiteMinTimeOnPageMs: number;
  websiteCooldownDays: number;
}

const DEFAULT_CONFIG: FeedbackConfig = {
  toolFeedbackEnabled: true,
  allowToolComments: true,
  toolPromptDelayMs: 2500,
  toolPromptCooldownHours: 72,
  websiteFeedbackEnabled: true,
  websiteExitIntentEnabled: true,
  websiteMinTimeOnPageMs: 15000,
  websiteCooldownDays: 14,
};

const VOTER_KEY = 'nova-tools-rating-voter-id';
const TOOL_SENT_PREFIX = 'nova-tool-feedback-sent:';
const TOOL_PROMPT_PREFIX = 'nova-tool-feedback-prompt:';
const WEBSITE_SENT_KEY = 'nova-website-feedback-sent';
const USED_TOOL_KEY = 'nova-feedback-used-tool';

const TOOL_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'general', label: 'General feedback' },
  { value: 'praise', label: 'It worked well' },
  { value: 'bug', label: 'Something went wrong' },
  { value: 'feature', label: 'Missing a feature' },
  { value: 'other', label: 'Other' },
];

const WEBSITE_REASONS: Array<{ value: string; label: string }> = [
  { value: 'found-what-i-needed', label: 'I found what I needed' },
  { value: 'missing-tool', label: 'A tool I need is missing' },
  { value: 'too-slow', label: 'The site felt slow' },
  { value: 'confusing', label: 'The site was confusing' },
  { value: 'privacy', label: 'I have privacy concerns' },
  { value: 'other', label: 'Other reason' },
];

function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VOTER_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          });
      localStorage.setItem(VOTER_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

function readNumber(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* storage is optional */
  }
}

function deviceCategory(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width <= 767) return 'mobile';
  if (width <= 1024) return 'tablet';
  return 'desktop';
}

function emptyStars(rating: number, onPick: (value: number) => void, label: string) {
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onPick(value)}
          aria-label={`${value} star${value > 1 ? 's' : ''}`}
          aria-pressed={rating === value}
          className="rounded-lg p-1.5 transition hover:bg-[var(--nova-glow)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nova-primary)]"
        >
          <Star className={'h-7 w-7 ' + (rating >= value ? 'fill-amber-400 text-amber-400' : 'text-slate-600')} />
        </button>
      ))}
    </div>
  );
}

interface FeedbackProviderProps {
  path: string;
  toolName?: string;
}

export const FeedbackProvider: React.FC<FeedbackProviderProps> = ({ path, toolName }) => {
  const toolSlug = useMemo(() => {
    if (!path.startsWith('/tools/')) return '';
    return path.slice('/tools/'.length).split(/[/?#]/)[0];
  }, [path]);

  const [config, setConfig] = useState<FeedbackConfig>(DEFAULT_CONFIG);
  const [modal, setModal] = useState<'tool' | 'website' | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [category, setCategory] = useState('general');
  const [reason, setReason] = useState('found-what-i-needed');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [showReasonDetails, setShowReasonDetails] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const promptTimer = useRef<number | null>(null);
  const pageEnteredAt = useRef<number>(Date.now());
  const armedOnHide = useRef<number>(0);
  const modalOpen = modal !== null;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    fetch('/api/feedback', { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { config?: Partial<FeedbackConfig> } | null) => {
        if (active && data?.config) setConfig({ ...DEFAULT_CONFIG, ...data.config });
      })
      .catch(() => {
        /* defaults stay in place when the endpoint is unreachable */
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    pageEnteredAt.current = Date.now();
    setModal(null);
    setDone(false);
    setError('');
    setRating(0);
    setComment('');
    if (promptTimer.current) {
      window.clearTimeout(promptTimer.current);
      promptTimer.current = null;
    }
  }, [path]);

  const markToolUsed = useCallback(() => {
    try {
      sessionStorage.setItem(USED_TOOL_KEY, '1');
    } catch {
      /* session storage is optional */
    }
  }, []);

  const openToolPrompt = useCallback((manual = false) => {
    if (!toolSlug || !config.toolFeedbackEnabled) return;
    if (modalOpen) return;
    const sentAt = readNumber(TOOL_SENT_PREFIX + toolSlug);
    const cooldownMs = config.toolPromptCooldownHours * 3600_000;
    if (sentAt && Date.now() - sentAt < cooldownMs) return;
    const lastPrompt = readNumber(TOOL_PROMPT_PREFIX + toolSlug);
    // Automatic prompts respect the configured cooldown. An explicit visitor
    // request from the visible "Give feedback" button must always be honoured.
    if (!manual && lastPrompt && Date.now() - lastPrompt < cooldownMs) return;
    writeNumber(TOOL_PROMPT_PREFIX + toolSlug, Date.now());
    setRating(0);
    setComment('');
    setCategory('general');
    setError('');
    setDone(false);
    setModal('tool');
  }, [toolSlug, config.toolFeedbackEnabled, config.toolPromptCooldownHours, modalOpen]);

  const signalToolSuccess = useCallback(() => {
    if (!toolSlug || !config.toolFeedbackEnabled) return;
    markToolUsed();
    if (promptTimer.current) window.clearTimeout(promptTimer.current);
    promptTimer.current = window.setTimeout(() => {
      promptTimer.current = null;
      openToolPrompt();
    }, Math.max(500, config.toolPromptDelayMs));
  }, [toolSlug, config.toolFeedbackEnabled, config.toolPromptDelayMs, markToolUsed, openToolPrompt]);

  useEffect(() => {
    if (!toolSlug || !config.toolFeedbackEnabled) return;
    const onManualFeedback = (event: Event) => {
      const detail = (event as CustomEvent<{ slug?: string }>).detail;
      if (detail?.slug && detail.slug !== toolSlug) return;
      openToolPrompt(true);
    };
    window.addEventListener('nova:feedback:open', onManualFeedback as EventListener);
    return () => window.removeEventListener('nova:feedback:open', onManualFeedback as EventListener);
  }, [toolSlug, config.toolFeedbackEnabled, openToolPrompt]);

  useEffect(() => {
    if (!toolSlug || !config.toolFeedbackEnabled) return;

    let lastSignal = 0;
    const fire = (event?: Event) => {
      const detail = (event as CustomEvent<{ slug?: string }> | undefined)?.detail;
      if (detail?.slug && detail.slug !== toolSlug) return;
      const now = Date.now();
      if (now - lastSignal < 1200) return;
      lastSignal = now;
      signalToolSuccess();
    };

    const onScratchpad = (event: Event) => fire(event);
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const primary = target.closest('[data-action="primary"]');
      if (primary) fire();
    };

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (!(node instanceof HTMLElement)) continue;
          const output = node.matches('[data-action="output"]')
            ? node
            : node.querySelector('[data-action="output"]');
          const download = node.matches('a[download]') ? node : node.querySelector('a[download]');
          const blobImage = node.matches('img[src^="blob:"]') ? node : node.querySelector('img[src^="blob:"]');
          if (
            (output instanceof HTMLElement && (output.textContent || '').trim().length > 0) ||
            download ||
            blobImage
          ) {
            fire();
            return;
          }
        }
      }
    });

    window.addEventListener('nova:scratchpad:update', onScratchpad);
    document.addEventListener('click', onClick, true);
    const root = document.querySelector('main') || document.body;
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('nova:scratchpad:update', onScratchpad);
      document.removeEventListener('click', onClick, true);
      observer.disconnect();
      if (promptTimer.current) {
        window.clearTimeout(promptTimer.current);
        promptTimer.current = null;
      }
    };
  }, [toolSlug, config.toolFeedbackEnabled, signalToolSuccess]);

  const canShowWebsiteFeedback = useCallback(() => {
    if (!config.websiteFeedbackEnabled || !config.websiteExitIntentEnabled) return false;
    if (path === '/feedback' || path.startsWith('/admin')) return false;
    try {
      if (sessionStorage.getItem(USED_TOOL_KEY) === '1') return false;
    } catch {
      /* ignore */
    }
    if (toolSlug) return false;
    if (Date.now() - pageEnteredAt.current < config.websiteMinTimeOnPageMs) return false;
    const sentAt = readNumber(WEBSITE_SENT_KEY);
    if (sentAt && Date.now() - sentAt < config.websiteCooldownDays * 86400_000) return false;
    return true;
  }, [
    config.websiteFeedbackEnabled,
    config.websiteExitIntentEnabled,
    config.websiteMinTimeOnPageMs,
    config.websiteCooldownDays,
    path,
    toolSlug,
  ]);

  const openWebsitePrompt = useCallback(() => {
    if (modalOpen || !canShowWebsiteFeedback()) return;
    writeNumber(WEBSITE_SENT_KEY, Date.now());
    setRating(0);
    setComment('');
    setReason('found-what-i-needed');
    setError('');
    setDone(false);
    setShowReasonDetails(false);
    setModal('website');
  }, [modalOpen, canShowWebsiteFeedback]);

  useEffect(() => {
    const onMouseOut = (event: MouseEvent) => {
      if (event.clientY > 4) return;
      const related = event.relatedTarget as Node | null;
      if (related) return;
      if (canShowWebsiteFeedback()) openWebsitePrompt();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        armedOnHide.current = Date.now();
        return;
      }
      if (armedOnHide.current && Date.now() - armedOnHide.current > 3000) {
        armedOnHide.current = 0;
        if (canShowWebsiteFeedback()) openWebsitePrompt();
      }
    };

    document.addEventListener('mouseout', onMouseOut);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('mouseout', onMouseOut);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [canShowWebsiteFeedback, openWebsitePrompt]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(null);
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => closeRef.current?.focus(), 40);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen]);

  const close = () => {
    setModal(null);
    setBusy(false);
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (rating < 1) {
      setError('Choose a star rating to continue.');
      return;
    }
    const visitorId = getVisitorId();
    if (!visitorId) {
      setError('Your browser blocked local storage. Feedback needs a temporary visitor ID.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const payload = modal === 'tool'
        ? {
            type: 'tool',
            slug: toolSlug,
            rating,
            comment: config.allowToolComments ? comment.trim().slice(0, 2000) : '',
            category,
            visitorId,
            pagePath: path,
            device: deviceCategory(),
          }
        : {
            type: 'website',
            helpfulness: rating,
            reason,
            comment: comment.trim().slice(0, 2000),
            visitorId,
            pagePath: path,
            device: deviceCategory(),
          };
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not send feedback.');
      if (modal === 'tool') writeNumber(TOOL_SENT_PREFIX + toolSlug, Date.now());
      setDone(true);
      setModal(null);
      window.setTimeout(() => setDone(false), 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send feedback.');
    } finally {
      setBusy(false);
    }
  };

  if (!modal && !done) return null;

  if (done) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[220] flex justify-center px-4 sm:bottom-6" role="status" aria-live="polite">
        <div className="nova-feedback-toast pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-emerald-400/25 bg-[var(--nova-surface)]/95 px-4 py-3 text-[var(--nova-text-primary)] shadow-2xl backdrop-blur-xl">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10"><CheckCircle2 className="h-5 w-5 text-emerald-400" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Feedback submitted</span>
            <span className="mt-0.5 block text-xs text-[var(--nova-text-secondary)]">Thanks for helping NOVA grow.</span>
          </span>
          <button type="button" onClick={() => setDone(false)} aria-label="Dismiss notification" className="shrink-0 rounded-lg p-1.5 text-[var(--nova-text-secondary)] transition hover:bg-[var(--nova-surface-elevated)] hover:text-[var(--nova-text-primary)]"><X className="h-4 w-4" /></button>
        </div>
      </div>
    );
  }

  const title = modal === 'tool'
    ? `How was ${toolName || 'this tool'}?`
    : 'Before you go, can you help us?';
  const subtitle = modal === 'tool'
    ? 'Your rating helps other visitors pick the right tool.'
    : 'Your feedback helps us improve NOVA Tools. This takes about ten seconds.';

  return (
    <div
      className="nova-feedback-backdrop fixed inset-0 z-[200] flex items-end justify-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-md sm:items-center sm:p-5 dark:bg-slate-950/75"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) close();
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="nova-feedback-title" className="nova-feedback-dialog relative my-auto w-full max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-[var(--nova-surface)] text-[var(--nova-text-primary)] shadow-2xl dark:shadow-[0_30px_100px_-30px_rgba(0,0,0,.9)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-br from-[var(--nova-primary)]/10 via-[var(--nova-secondary)]/10 to-transparent" />
        <div className="relative flex items-start justify-between gap-4 border-b border-[var(--nova-border)] px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--nova-primary)]/20 bg-[var(--nova-glow)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--nova-primary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--nova-secondary)] shadow-[0_0_12px_var(--nova-secondary)]" />
              NOVA Experience
            </div>
            <h2 id="nova-feedback-title" className="text-xl font-bold tracking-tight text-[var(--nova-text-primary)] sm:text-2xl">{title}</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--nova-text-secondary)]">{subtitle}</p>
          </div>
          <button ref={closeRef} type="button" onClick={close} disabled={busy} aria-label="Close feedback" className="shrink-0 rounded-xl border border-[var(--nova-border)] bg-[var(--nova-surface-elevated)] p-2 text-[var(--nova-text-secondary)] transition hover:border-[var(--nova-primary)]/40 hover:text-[var(--nova-text-primary)] disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </div>
        {done ? (
          <div className="relative px-6 py-12 text-center sm:px-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10"><CheckCircle2 className="h-8 w-8 text-emerald-300" /></div>
            <p className="mt-5 text-lg font-bold text-[var(--nova-text-primary)]">Thanks for helping NOVA grow.</p>
            <p className="mt-2 text-sm text-[var(--nova-text-secondary)]">Your feedback has been received successfully.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="relative space-y-5 px-5 py-5 sm:px-7 sm:py-6">
            <div className="rounded-2xl border border-[var(--nova-border)] bg-[var(--nova-surface-elevated)]/75 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--nova-text-primary)]">{modal === 'tool' ? 'Rate this tool' : 'How helpful was your visit?'}</p>
                <span className="text-[11px] text-[var(--nova-text-secondary)]">Select 1–5 stars</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1">{emptyStars(rating, setRating, modal === 'tool' ? 'Tool rating' : 'Website helpfulness')}</div>
              <p className="mt-2 text-[11px] text-[var(--nova-text-secondary)]" aria-live="polite">{rating ? ['','Not great','Could be better','It was okay','Really helpful','Excellent'][rating] : 'Your rating helps us prioritize improvements.'}</p>
            </div>
            {modal === 'website' && (
              <div>
                <label htmlFor="nova-feedback-reason" className="mb-2 block text-xs font-semibold text-[var(--nova-text-primary)]">What best describes your visit?</label>
                <div className="relative">
                  <select id="nova-feedback-reason" value={reason} onChange={(event) => { setReason(event.target.value); setShowReasonDetails(true); }} className="w-full appearance-none rounded-xl border border-[var(--nova-border)] bg-[var(--nova-surface)] px-4 py-3 pr-10 text-sm text-[var(--nova-text-primary)] outline-none transition focus:border-[var(--nova-primary)] focus:ring-2 focus:ring-[var(--nova-glow)]">
                    {WEBSITE_REASONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--nova-text-secondary)]" />
                </div>
              </div>
            )}
            {modal === 'tool' && (
              <div>
                <label htmlFor="nova-feedback-category" className="mb-2 block text-xs font-semibold text-[var(--nova-text-primary)]">Feedback type</label>
                <div className="relative">
                  <select id="nova-feedback-category" value={category} onChange={(event) => setCategory(event.target.value)} className="w-full appearance-none rounded-xl border border-[var(--nova-border)] bg-[var(--nova-surface)] px-4 py-3 pr-10 text-sm text-[var(--nova-text-primary)] outline-none transition focus:border-[var(--nova-primary)] focus:ring-2 focus:ring-[var(--nova-glow)]">
                    {TOOL_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--nova-text-secondary)]" />
                </div>
              </div>
            )}
            {modal === 'tool' && !config.allowToolComments ? null : (
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="nova-feedback-comment" className="text-xs font-semibold text-[var(--nova-text-primary)]">Anything else? <span className="font-normal text-[var(--nova-text-secondary)]">(optional)</span></label>
                  <span className="text-[10px] tabular-nums text-[var(--nova-text-secondary)]">{comment.length}/2000</span>
                </div>
                <textarea id="nova-feedback-comment" rows={3} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder={modal === 'tool' ? 'What worked well, or what should we improve?' : 'Share an idea that would make NOVA better…'} className="w-full resize-y rounded-xl border border-[var(--nova-border)] bg-[var(--nova-surface)] px-4 py-3 text-sm leading-6 text-[var(--nova-text-primary)] outline-none transition placeholder:text-[var(--nova-text-secondary)] focus:border-[var(--nova-primary)] focus:ring-2 focus:ring-[var(--nova-glow)]" />
              </div>
            )}
            {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-600 dark:text-rose-300">{error}</p>}
            <div className="flex flex-col-reverse gap-3 border-t border-[var(--nova-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={close} disabled={busy} className="min-h-11 rounded-xl px-4 text-sm font-medium text-[var(--nova-text-secondary)] transition hover:bg-[var(--nova-surface-elevated)] hover:text-[var(--nova-text-primary)] disabled:opacity-40">Maybe later</button>
              <button type="submit" disabled={busy || rating < 1} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--nova-primary)] px-5 text-sm font-bold text-white shadow-lg shadow-[var(--nova-glow)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45">
                {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />Sending…</> : 'Send feedback'}
              </button>
            </div>
            <p className="text-[10px] leading-5 text-[var(--nova-text-secondary)]">No account needed. We store your rating, optional comment, device type and page using a random visitor ID.</p>
            {showReasonDetails && modal === 'website' && <span className="sr-only" aria-live="polite">Reason updated.</span>}
          </form>
        )}
      </div>
    </div>
  );
};
