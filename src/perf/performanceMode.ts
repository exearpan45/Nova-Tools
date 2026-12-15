/**
 * NOVA adaptive performance controller.
 * Uses conservative browser capability hints and a short runtime frame/long-task
 * sample. Browser RAM hints are approximate; this controller only reduces
 * decorative work and never disables tool functionality.
 */
export type PerformanceMode = 'low' | 'balanced' | 'full';
export type PerformancePreference = 'auto' | PerformanceMode;

export interface PerformanceSignals {
  memoryGB?: number;
  cores?: number;
  saveData: boolean;
  connectionType?: string;
  reducedMotion: boolean;
}
interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}
export const DEFAULT_PERFORMANCE_PREFERENCE: PerformancePreference = 'auto';
const SETTINGS_KEY = 'nova_v2_settings';
const MODE_EVENT = 'nova:performance-mode';

export function readPerformanceSignals(): PerformanceSignals {
  if (typeof navigator === 'undefined') return { saveData: false, reducedMotion: false };
  const nav = navigator as NavigatorWithHints;
  return {
    memoryGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    saveData: nav.connection?.saveData === true,
    connectionType: nav.connection?.effectiveType,
    reducedMotion: typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  };
}

/** Conservative tiers: budget hardware gets LOW before visual effects cause jank. */
export function choosePerformanceMode(signals: PerformanceSignals): PerformanceMode {
  if (signals.reducedMotion || signals.saveData || /(^|-)2g$/.test(signals.connectionType || '')) return 'low';
  const { memoryGB: memory, cores } = signals;
  if (typeof memory === 'number' && memory <= 4) return 'low';
  if (typeof cores === 'number' && cores <= 4 && (memory === undefined || memory <= 6)) return 'low';
  if (typeof memory === 'number' && memory >= 8 && typeof cores === 'number' && cores >= 8) return 'full';
  if (memory === undefined && cores !== undefined && cores >= 8) return 'full';
  return 'balanced';
}

let cachedAutoMode: PerformanceMode | undefined;
export function resolveAutoMode(force = false): PerformanceMode {
  if (cachedAutoMode && !force) return cachedAutoMode;
  try { cachedAutoMode = choosePerformanceMode(readPerformanceSignals()); }
  catch { cachedAutoMode = 'low'; }
  return cachedAutoMode;
}
export function resolvePerformancePreference(preference: PerformancePreference | undefined): PerformanceMode {
  if (preference === 'low' || preference === 'balanced' || preference === 'full') return preference;
  return resolveAutoMode();
}
export function applyPerformanceMode(mode: PerformanceMode, source: 'auto' | 'manual' = 'auto'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.dataset.perf === mode && root.dataset.perfSource === source) return;
  root.dataset.perf = mode;
  root.dataset.perfSource = source;
  if (mode === 'low' && source === 'auto') root.dataset.perfAutoLow = 'true';
  else delete root.dataset.perfAutoLow;
  window.dispatchEvent(new CustomEvent(MODE_EVENT, { detail: { mode, source } }));
}
export function currentPerformanceMode(): PerformanceMode {
  if (typeof document === 'undefined') return 'balanced';
  const value = document.documentElement.dataset.perf;
  return value === 'low' || value === 'full' ? value : 'balanced';
}
export function readSavedPerformancePreference(): PerformancePreference {
  if (typeof localStorage === 'undefined') return DEFAULT_PERFORMANCE_PREFERENCE;
  try {
    const value = (JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as { performanceMode?: PerformancePreference }).performanceMode;
    if (value === 'low' || value === 'balanced' || value === 'full' || value === 'auto') return value;
  } catch { /* Corrupt or unavailable settings use automatic mode. */ }
  return DEFAULT_PERFORMANCE_PREFERENCE;
}

/** Short, bounded FPS probe. No permanent animation loop is kept alive. */
export function sampleFrameBudget(onSlow: () => void): void {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
  const startedAt = performance.now();
  let frames = 0, last = startedAt, slowFrames = 0;
  const tick = (now: number) => {
    frames += 1;
    if (now - last > 45) slowFrames += 1;
    last = now;
    if (now - startedAt < 900) { window.requestAnimationFrame(tick); return; }
    if ((frames * 1000) / (now - startedAt) < 38 || slowFrames >= 5) onSlow();
  };
  try { window.requestAnimationFrame(tick); } catch { /* Optional enhancement. */ }
}

/** Downgrade automatically if the page becomes persistently unresponsive. */
function watchRuntimeResponsiveness(): void {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
  let longTasks = 0;
  let lastWindowStart = performance.now();
  try {
    const observer = new PerformanceObserver((list) => {
      longTasks += list.getEntries().length;
      const now = performance.now();
      if (now - lastWindowStart >= 12000) {
        if (longTasks >= 5 && document.documentElement.dataset.perfSource === 'auto') {
          applyPerformanceMode('low', 'auto');
        }
        longTasks = 0;
        lastWindowStart = now;
      }
    });
    observer.observe({ type: 'longtask', buffered: true });
  } catch { /* Long Task API is not supported in every browser. */ }
}

export function initPerformanceMode(): PerformanceMode {
  const preference = readSavedPerformancePreference();
  const mode = resolvePerformancePreference(preference);
  applyPerformanceMode(mode, preference === 'auto' ? 'auto' : 'manual');
  if (preference === 'auto') {
    watchRuntimeResponsiveness();
    if (mode !== 'low') {
      const refine = () => sampleFrameBudget(() => {
        if (document.documentElement.dataset.perfSource === 'auto') applyPerformanceMode('low', 'auto');
      });
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof idle === 'function') idle(refine, { timeout: 2500 });
      else window.setTimeout(refine, 1200);
    }
  }
  return mode;
}
export { MODE_EVENT };
