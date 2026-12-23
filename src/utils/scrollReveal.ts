/**
 * NOVA Motion & Scroll Reveal Engine 2.0.
 *
 * One shared intersection observer drives every route. Elements only become
 * translucent after this module starts successfully and only when they sit
 * below the first viewport. No scroll listener, no animation loop and no
 * third-party motion library is used.
 */
import { MODE_EVENT, currentPerformanceMode } from '../perf/performanceMode';

export type RevealMode = 'light' | 'balanced' | 'premium' | 'off';
export type RevealKind = 'card' | 'text' | 'panel';

export interface RevealTiming {
  /** Transition length in milliseconds. */
  duration: number;
  /** Vertical reveal distance in pixels for balanced/premium. */
  distance: number;
  /** Subtle card scale for premium; 1 disables it. */
  scale: number;
  /** Delay between sibling targets that enter in the same frame. */
  stagger: number;
  /** Maximum stagger steps so no card waits for long. */
  maxStaggerSteps: number;
}

/** Consistent timing tokens for every reveal, on every page. */
export const REVEAL_TIMING: Record<Exclude<RevealMode, 'off'>, RevealTiming> = {
  light: { duration: 140, distance: 0, scale: 1, stagger: 0, maxStaggerSteps: 0 },
  balanced: { duration: 300, distance: 12, scale: 1, stagger: 36, maxStaggerSteps: 4 },
  premium: { duration: 380, distance: 16, scale: 0.988, stagger: 46, maxStaggerSteps: 4 },
};

export const REVEAL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const MAX_ACTIVE_ANIMATIONS = 14;

export const REVEAL_MOTION_ATTR = 'data-nova-motion';
export const REVEAL_STATE_ATTR = 'data-nova-reveal-state';
export const REVEAL_KIND_ATTR = 'data-nova-reveal-kind';
export const REVEAL_CLASS = 'nova-reveal';

export function resolveRevealMode(
  performanceMode: 'low' | 'balanced' | 'full' | string,
  reducedMotion: boolean,
): RevealMode {
  if (reducedMotion) return 'off';
  if (performanceMode === 'low') return 'light';
  if (performanceMode === 'full') return 'premium';
  return 'balanced';
}

/** Cap stagger so the last card never waits behind a long queue. */
export function staggerDelayForIndex(index: number, timing: RevealTiming): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  if (timing.stagger <= 0 || timing.maxStaggerSteps <= 0) return 0;
  const step = Math.min(Math.floor(index), timing.maxStaggerSteps);
  return Math.max(0, step * timing.stagger);
}

export interface ScrollRevealController {
  refresh: () => void;
  destroy: () => void;
  getMode: () => RevealMode;
}

interface Candidate {
  el: HTMLElement;
  kind: RevealKind;
}

const HARD_EXCLUDE = [
  '.nova-tool-workbench',
  '[data-nova-reveal="off"]',
  '[role="dialog"]',
  'dialog',
  '.nova-skip-reveal',
].join(', ');

const TEXT_EXCLUDE = [
  HARD_EXCLUDE,
  'nav',
  'form',
  'button',
  'a',
  'summary',
  'label',
  '[role="status"]',
  '[role="alert"]',
  '[aria-live]',
  '.sr-only',
  '.nova-tool-page .tool-print-header',
  '[hidden]',
].join(', ');

const CARD_AUTO_SELECTOR = [
  '.nova-visual-card',
  '.nova-suite-visual-card',
  '.grid > article',
  '.grid > li',
  '.grid > button',
  '.grid > a',
  '.grid > div[class*="rounded-"]',
  'details',
  'footer .grid > *',
  'footer > div > div:last-child',
].join(', ');

const EXPLICIT_SELECTOR = [
  '[data-nova-reveal="card"]',
  '[data-nova-reveal="panel"]',
  '[data-nova-reveal="text"]',
].join(', ');

const TEXT_AUTO_SELECTOR = 'main h2, main h3, main p, main ul, main ol';

const MIN_PARAGRAPH_LENGTH = 24;
const MIN_CARD_HEIGHT = 44;
const MIN_CARD_BUTTON_HEIGHT = 72;

function getReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function readMode(): RevealMode {
  return resolveRevealMode(currentPerformanceMode(), getReducedMotion());
}

function asHtmlElement(node: Element): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement ? node : null;
}

function queryElements(root: ParentNode, selector: string): Element[] {
  const found: Element[] = [];
  if (typeof Element !== 'undefined' && root instanceof Element && root.matches(selector)) {
    found.push(root);
  }
  if (typeof (root as ParentNode).querySelectorAll === 'function') {
    found.push(...Array.from((root as ParentNode).querySelectorAll(selector)));
  }
  return found;
}

function inAllowedScope(el: Element): boolean {
  return Boolean(el.closest('main, footer'));
}

function normalizedText(el: Element): string {
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

function isExplicitlyHidden(el: Element): boolean {
  return Boolean(el.closest(HARD_EXCLUDE));
}

function isGridList(el: Element): boolean {
  return el.classList.contains('grid') || /(^|\s)grid(\s|$)/.test(el.className || '');
}

function hasBlockingAncestor(el: Element, localBlockers: Set<Element>): boolean {
  let node: Element | null = el.parentElement;
  while (node) {
    if (localBlockers.has(node) || node.hasAttribute(REVEAL_KIND_ATTR)) return true;
    node = node.parentElement;
  }
  return false;
}

function sortInDocumentOrder<T extends Element>(items: T[]): T[] {
  if (items.length < 2) return items;
  return items.sort((a, b) => {
    if (a === b) return 0;
    const position = a.compareDocumentPosition(b);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  });
}

function noopController(): ScrollRevealController {
  return { refresh: () => undefined, destroy: () => undefined, getMode: () => 'off' };
}

let activeController: ScrollRevealController | null = null;

/** Call after layout changes that do not add new DOM nodes (for example footer reveal). */
export function refreshScrollReveal(): void {
  activeController?.refresh();
}

/** Start the single shared reveal controller. Safe to call more than once. */
export function initScrollReveal(): ScrollRevealController {
  if (activeController) return activeController;
  if (typeof window === 'undefined' || typeof document === 'undefined') return noopController();
  if (typeof IntersectionObserver !== 'function' || typeof MutationObserver !== 'function') {
    return noopController();
  }

  const html = document.documentElement;
  let mode: RevealMode = readMode();
  let destroyed = false;
  let failed = false;
  let observer: IntersectionObserver | null = null;
  let mutationObserver: MutationObserver | null = null;
  let motionMedia: MediaQueryList | null = null;
  let failsafeTimer = 0;
  let scanFrame = 0;
  let scanTimer = 0;
  let scanScheduled = false;

  const seen = new WeakSet<HTMLElement>();
  const pending = new Set<HTMLElement>();
  const cleanupTimers = new Set<number>();
  const scanQueue = new Set<Element>();

  const timingFor = (value: RevealMode): RevealTiming =>
    value === 'off' ? REVEAL_TIMING.light : REVEAL_TIMING[value];

  function applyCssTokens(next: RevealMode): void {
    const timing = timingFor(next);
    html.style.setProperty('--nova-reveal-duration', `${timing.duration}ms`);
    html.style.setProperty('--nova-reveal-ease', REVEAL_EASE);
    html.style.setProperty('--nova-reveal-y', `${timing.distance}px`);
    html.style.setProperty('--nova-reveal-scale', `${timing.scale}`);
    html.style.setProperty('--nova-reveal-stagger', `${timing.stagger}ms`);
  }

  function setElementState(el: HTMLElement, state: 'pending' | 'revealed' | 'done'): void {
    if (el.getAttribute(REVEAL_STATE_ATTR) !== state) el.setAttribute(REVEAL_STATE_ATTR, state);
  }

  function finishImmediately(el: HTMLElement): void {
    if (!el.isConnected) {
      pending.delete(el);
      return;
    }
    setElementState(el, 'done');
    el.style.removeProperty('--nova-reveal-delay');
    pending.delete(el);
    observer?.unobserve(el);
  }

  function finishBatchLater(elements: HTMLElement[], waitMs: number): void {
    const timer = window.setTimeout(() => {
      cleanupTimers.delete(timer);
      for (const el of elements) {
        if (el.getAttribute(REVEAL_STATE_ATTR) === 'revealed') {
          setElementState(el, 'done');
          el.style.removeProperty('--nova-reveal-delay');
        }
      }
    }, waitMs);
    cleanupTimers.add(timer);
  }

  function revealAllImmediately(): void {
    for (const el of Array.from(pending)) finishImmediately(el);
    for (const timer of cleanupTimers) window.clearTimeout(timer);
    cleanupTimers.clear();
    const root = document.getElementById('root');
    if (root) {
      const revealed = root.querySelectorAll<HTMLElement>(`[${REVEAL_STATE_ATTR}="pending"], [${REVEAL_STATE_ATTR}="revealed"]`);
      for (const el of Array.from(revealed)) {
        setElementState(el, 'done');
        el.style.removeProperty('--nova-reveal-delay');
      }
    }
    pending.clear();
  }

  function stopObserving(): void {
    observer?.disconnect();
    observer = null;
    mutationObserver?.disconnect();
    mutationObserver = null;
    scanQueue.clear();
    scanScheduled = false;
    if (scanFrame) {
      window.cancelAnimationFrame(scanFrame);
      scanFrame = 0;
    }
    if (scanTimer) {
      window.clearTimeout(scanTimer);
      scanTimer = 0;
    }
  }

  function failSafe(): void {
    if (failed) return;
    failed = true;
    try {
      stopObserving();
      revealAllImmediately();
      if (failsafeTimer) {
        window.clearTimeout(failsafeTimer);
        failsafeTimer = 0;
      }
      html.setAttribute(REVEAL_MOTION_ATTR, 'off');
      mode = 'off';
    } catch {
      // The default CSS never hides content, so there is nothing else to undo.
    }
  }

  function ensureObserver(): boolean {
    if (observer) return true;
    try {
      observer = new IntersectionObserver(onIntersect, {
        root: null,
        // A large top margin reveals sections skipped by a jump to the bottom.
        rootMargin: '200000px 0px -6% 0px',
        threshold: 0,
      });
      return true;
    } catch {
      failSafe();
      return false;
    }
  }

  function groupKeyFor(el: HTMLElement, kind: RevealKind): Element | null {
    if (kind === 'card') return el.parentElement;
    return el.closest('section, article, header, footer') || el.parentElement;
  }

  function revealBatch(elements: HTMLElement[]): void {
    if (mode === 'off' || failed) {
      for (const el of elements) finishImmediately(el);
      return;
    }

    const timing = timingFor(mode);
    const visible: HTMLElement[] = [];
    const offscreen: HTMLElement[] = [];

    for (const el of elements) {
      if (!el.isConnected) {
        pending.delete(el);
        observer?.unobserve(el);
        continue;
      }
      if (el.getAttribute(REVEAL_STATE_ATTR) !== 'pending') {
        pending.delete(el);
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > (window.innerHeight || 0)) offscreen.push(el);
      else visible.push(el);
    }

    // Content that was jumped over is already outside the viewport. Show it at
    // once so scrolling back up never finds a blank section.
    for (const el of offscreen) finishImmediately(el);

    const orderedVisible = sortInDocumentOrder(visible);
    const animated = orderedVisible.slice(0, MAX_ACTIVE_ANIMATIONS);
    const remainder = orderedVisible.slice(MAX_ACTIVE_ANIMATIONS);
    for (const el of remainder) finishImmediately(el);

    const groups = new Map<string, Map<Element | null, HTMLElement[]>>();
    for (const el of animated) {
      const kind = (el.getAttribute(REVEAL_KIND_ATTR) as RevealKind) || 'text';
      const group = groupKeyFor(el, kind);
      let byKind = groups.get(kind);
      if (!byKind) {
        byKind = new Map<Element | null, HTMLElement[]>();
        groups.set(kind, byKind);
      }
      const list = byKind.get(group);
      if (list) list.push(el);
      else byKind.set(group, [el]);
    }

    let longestWait = timing.duration;
    for (const byKind of groups.values()) {
      for (const group of byKind.values()) {
        const ordered = sortInDocumentOrder(group);
        ordered.forEach((el, index) => {
          const delay = staggerDelayForIndex(index, timing);
          longestWait = Math.max(longestWait, timing.duration + delay);
          el.style.setProperty('--nova-reveal-delay', `${delay}ms`);
          setElementState(el, 'revealed');
          pending.delete(el);
        });
      }
    }

    if (animated.length > 0) finishBatchLater(animated, longestWait + 90);
  }

  function onIntersect(entries: IntersectionObserverEntry[]): void {
    try {
      if (failed || mode === 'off') return;
      const targets: HTMLElement[] = [];
      for (const entry of entries) {
        const el = asHtmlElement(entry.target);
        if (!el) continue;
        // The first callback reports isIntersecting=false for every target
        // below the viewport. Keep those observed until they actually enter.
        if (!entry.isIntersecting) continue;
        observer?.unobserve(el);
        if (pending.has(el)) targets.push(el);
      }
      if (targets.length > 0) revealBatch(targets);
    } catch {
      failSafe();
    }
  }

  function scheduleFailsafe(): void {
    if (failsafeTimer || failed) return;
    failsafeTimer = window.setTimeout(() => {
      failsafeTimer = 0;
      if (failed || mode === 'off') return;
      try {
        const trigger = (window.innerHeight || 0) * 0.94;
        for (const el of Array.from(pending)) {
          if (!el.isConnected) {
            pending.delete(el);
            observer?.unobserve(el);
            continue;
          }
          const rect = el.getBoundingClientRect();
          if (rect.width <= 1 && rect.height <= 1) continue;
          if (rect.top < trigger) finishImmediately(el);
        }
      } catch {
        failSafe();
      }
    }, 2500);
  }

  function collectCandidates(scanRoot: ParentNode): Candidate[] {
    const candidates = new Map<HTMLElement, RevealKind>();
    const localBlockers = new Set<Element>();

    const addCandidate = (el: HTMLElement, kind: RevealKind) => {
      if (seen.has(el) || candidates.has(el)) return;
      candidates.set(el, kind);
      localBlockers.add(el);
    };

    // 1. Explicit opt-in markers always win.
    for (const node of queryElements(scanRoot, EXPLICIT_SELECTOR)) {
      const el = asHtmlElement(node);
      if (!el || seen.has(el) || !inAllowedScope(el) || isExplicitlyHidden(el)) continue;
      if (el.closest(HARD_EXCLUDE)) continue;
      const marker = el.getAttribute('data-nova-reveal');
      const kind: RevealKind = marker === 'card' || marker === 'panel' || marker === 'text' ? marker : 'text';
      addCandidate(el, kind);
    }

    // 2. Cards, panels, list items and footer columns. Skip items already
    // inside an explicit block, a panel or another card so nested content
    // never gets a second hidden state (for example footer links in a column).
    for (const node of queryElements(scanRoot, CARD_AUTO_SELECTOR)) {
      const el = asHtmlElement(node);
      if (!el || seen.has(el) || candidates.has(el) || !inAllowedScope(el)) continue;
      if (isExplicitlyHidden(el) || el.closest('nav, form')) continue;
      if (hasBlockingAncestor(el, localBlockers)) continue;
      const kind: RevealKind = el.closest('footer') ? 'panel' : 'card';
      addCandidate(el, kind);
    }

    // 3. Headings, meaningful paragraphs and plain lists not inside a card.
    for (const node of queryElements(scanRoot, TEXT_AUTO_SELECTOR)) {
      const el = asHtmlElement(node);
      if (!el || seen.has(el) || candidates.has(el) || !inAllowedScope(el)) continue;
      if (hasBlockingAncestor(el, localBlockers) || el.closest(TEXT_EXCLUDE)) continue;

      const tag = el.tagName;
      if (tag === 'UL' || tag === 'OL') {
        if (isGridList(el)) continue;
        const role = el.getAttribute('role');
        if (role === 'tablist' || role === 'menu' || role === 'listbox') continue;
        if (normalizedText(el).length < MIN_PARAGRAPH_LENGTH) continue;
      } else if (tag === 'P') {
        if (normalizedText(el).length < MIN_PARAGRAPH_LENGTH) continue;
      } else if (normalizedText(el).length === 0) {
        continue;
      }

      addCandidate(el, 'text');
    }

    return Array.from(candidates, ([el, kind]) => ({ el, kind }));
  }

  function scanRoot(scanRoot: ParentNode): void {
    if (destroyed || failed || mode === 'off') return;
    if (!ensureObserver() || !observer) return;

    // Remove references to nodes that dynamic lists have already replaced.
    for (const el of Array.from(pending)) {
      if (!el.isConnected) {
        observer.unobserve(el);
        pending.delete(el);
      }
    }

    const candidates = collectCandidates(scanRoot);
    if (candidates.length === 0) return;

    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    const triggerLine = viewportHeight * 0.94;

    // Read pass: measure everything before any DOM write to avoid forced reflow.
    const decisions: { el: HTMLElement; kind: RevealKind; action: 'pending' | 'done' | 'skip' }[] = [];
    for (const { el, kind } of candidates) {
      if (!el.isConnected || seen.has(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 && rect.height <= 1) {
        // Hidden elements (for example an unrevealed footer) are revisited later.
        continue;
      }
      const tag = el.tagName;
      const isCard = kind === 'card';
      const isPanel = kind === 'panel';
      const isSmallButton = (tag === 'BUTTON' || tag === 'A') && !isCard && !isPanel
        && !el.classList.contains('nova-visual-card')
        && !el.classList.contains('nova-suite-visual-card')
        && !el.closest('footer')
        && rect.height < MIN_CARD_BUTTON_HEIGHT;
      if (rect.height < 20 || (isCard && !isPanel && rect.height < MIN_CARD_HEIGHT && tag !== 'DETAILS') || isSmallButton) {
        decisions.push({ el, kind, action: 'skip' });
      } else if (rect.top < triggerLine) {
        decisions.push({ el, kind, action: 'done' });
      } else {
        decisions.push({ el, kind, action: 'pending' });
      }
    }

    // Write pass: set markers and observe only elements below the first viewport.
    for (const { el, kind, action } of decisions) {
      seen.add(el);
      if (el.getAttribute(REVEAL_KIND_ATTR) !== kind) el.setAttribute(REVEAL_KIND_ATTR, kind);
      if (action === 'skip') continue;
      if (action === 'done') {
        setElementState(el, 'done');
        continue;
      }
      el.classList.add(REVEAL_CLASS);
      setElementState(el, 'pending');
      pending.add(el);
      observer.observe(el);
    }

    if (pending.size > 0) scheduleFailsafe();
  }

  function scanMainAndFooter(): void {
    const main = document.querySelector('main');
    if (main) scanRoot(main);
    const footer = document.querySelector('footer');
    if (footer) scanRoot(footer);
  }

  function flushScanQueue(): void {
    scanFrame = 0;
    scanTimer = 0;
    scanScheduled = false;
    if (destroyed || failed || mode === 'off') {
      scanQueue.clear();
      return;
    }
    const roots = Array.from(scanQueue);
    scanQueue.clear();
    try {
      for (const root of roots) {
        if (root.isConnected) scanRoot(root);
      }
      const footer = document.querySelector('footer');
      if (footer && footer.isConnected) scanRoot(footer);
    } catch {
      failSafe();
    }
  }

  function scheduleQueuedScan(): void {
    if (scanScheduled || destroyed || failed || mode === 'off') return;
    scanScheduled = true;
    if (typeof window.requestAnimationFrame === 'function') {
      scanFrame = window.requestAnimationFrame(flushScanQueue);
    } else {
      scanTimer = window.setTimeout(flushScanQueue, 16);
    }
  }

  function ensureMutationObserver(): void {
    if (mutationObserver || failed || mode === 'off') return;
    const target = document.getElementById('root') || document.body;
    if (!target) return;
    try {
      mutationObserver = new MutationObserver((mutations) => {
        if (destroyed || failed || mode === 'off') return;
        for (const mutation of mutations) {
          for (const node of Array.from(mutation.addedNodes)) {
            if (node.nodeType !== 1) continue;
            const el = node as Element;
            if (!el.isConnected) continue;
            if (el.closest('.nova-tool-workbench, [role="dialog"], dialog, [data-nova-reveal="off"]')) continue;
            if (el.matches('main, footer') || el.closest('main, footer')) scanQueue.add(el);
          }
        }
        if (scanQueue.size > 0) scheduleQueuedScan();
      });
      mutationObserver.observe(target, { childList: true, subtree: true });
    } catch {
      // Reveal still works for route changes through refresh(); content stays visible.
      mutationObserver = null;
    }
  }

  function refresh(): void {
    if (destroyed || failed || mode === 'off') return;
    try {
      scanMainAndFooter();
    } catch {
      failSafe();
    }
  }

  function applyMode(next: RevealMode): void {
    if (destroyed || failed) return;
    const previous = mode;
    mode = next;
    html.setAttribute(REVEAL_MOTION_ATTR, next);
    applyCssTokens(next);

    if (next === 'off') {
      stopObserving();
      revealAllImmediately();
      return;
    }

    // A downgrade to LIGHT stops pending motion at once. This keeps content
    // visible when the performance monitor lowers the visual budget mid-page.
    if (next === 'light' && previous !== 'light' && pending.size > 0) {
      revealAllImmediately();
    }

    ensureObserver();
    ensureMutationObserver();
    scanMainAndFooter();
  }

  function syncFromEnvironment(): void {
    if (destroyed || failed) return;
    const next = readMode();
    if (next !== mode) applyMode(next);
  }

  function onPerformanceMode(): void {
    syncFromEnvironment();
  }

  function onMotionPreference(): void {
    syncFromEnvironment();
  }

  // Initial setup.
  html.setAttribute(REVEAL_MOTION_ATTR, mode);
  applyCssTokens(mode);
  window.addEventListener(MODE_EVENT, onPerformanceMode);
  try {
    if (typeof window.matchMedia === 'function') {
      motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof motionMedia.addEventListener === 'function') {
        motionMedia.addEventListener('change', onMotionPreference);
      } else if (typeof (motionMedia as MediaQueryList & { addListener?: (cb: (e: MediaQueryListEvent) => void) => void }).addListener === 'function') {
        (motionMedia as MediaQueryList & { addListener: (cb: (e: MediaQueryListEvent) => void) => void }).addListener(onMotionPreference);
      }
    }
  } catch {
    motionMedia = null;
  }

  if (mode !== 'off') {
    try {
      ensureObserver();
      ensureMutationObserver();
      scanMainAndFooter();
    } catch {
      failSafe();
    }
  }

  const controller: ScrollRevealController = {
    refresh,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener(MODE_EVENT, onPerformanceMode);
      try {
        if (motionMedia) {
          if (typeof motionMedia.removeEventListener === 'function') {
            motionMedia.removeEventListener('change', onMotionPreference);
          } else if (typeof (motionMedia as MediaQueryList & { removeListener?: (cb: (e: MediaQueryListEvent) => void) => void }).removeListener === 'function') {
            (motionMedia as MediaQueryList & { removeListener: (cb: (e: MediaQueryListEvent) => void) => void }).removeListener(onMotionPreference);
          }
        }
      } catch {
        // Listener cleanup is best effort on restricted browsers.
      }
      if (failsafeTimer) {
        window.clearTimeout(failsafeTimer);
        failsafeTimer = 0;
      }
      stopObserving();
      revealAllImmediately();
      html.removeAttribute(REVEAL_MOTION_ATTR);
      html.style.removeProperty('--nova-reveal-duration');
      html.style.removeProperty('--nova-reveal-ease');
      html.style.removeProperty('--nova-reveal-y');
      html.style.removeProperty('--nova-reveal-scale');
      html.style.removeProperty('--nova-reveal-stagger');
      if (activeController === controller) activeController = null;
    },
    getMode: () => mode,
  };

  activeController = controller;
  return controller;
}
