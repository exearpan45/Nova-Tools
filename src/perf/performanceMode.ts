/**
 * NOVA performance modes.
 *
 * Browser APIs cannot report exact RAM. They can report coarse hints
 * (deviceMemory, hardwareConcurrency, connection, reduced-motion). We use
 * those hints plus a short frame sample to pick a visual budget, and we
 * always fall back to BALANCED when the signals are missing.
 */

export type PerformanceMode = 'low' | 'balanced' | 'full';
export type PerformancePreference = 'auto' | PerformanceMode;

export interface PerformanceSignals {
  memoryGB?: number;
  cores?: number;
  saveData: boolean;
  connectionType?: string;
  reducedMotion: boolean;
  viewportWidth?: number;
  coarsePointer?: boolean;
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

export const DEFAULT_PERFORMANCE_PREFERENCE: PerformancePreference = 'auto';

const SETTINGS_KEY = 'nova_v2_settings';
const MODE_EVENT = 'nova:performance-mode';

/** Read the coarse capability hints that browsers expose without prompts. */
export function readPerformanceSignals(): PerformanceSignals {
  if (typeof navigator === 'undefined') {
    return { saveData: false, reducedMotion: false };
  }
  const nav = navigator as NavigatorWithHints;
  const reducedMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const coarsePointer =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return {
    memoryGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    saveData: nav.connection?.saveData === true,
    connectionType: nav.connection?.effectiveType,
    reducedMotion,
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : undefined,
    coarsePointer,
  };
}

/**
 * Pick a mode from the hints. Thresholds follow the device profiles in the
 * compatibility brief: 2 GB phones, 4 GB laptops with 2-4 cores, and 8 GB+
 * machines with 8+ cores.
 */
export function choosePerformanceMode(signals: PerformanceSignals): PerformanceMode {
  if (signals.reducedMotion) return 'low';
  if (signals.saveData) return 'low';
  if (signals.connectionType && /(^|-)2g$/.test(signals.connectionType)) return 'low';

  const { memoryGB: memory, cores } = signals;
  const smallViewport = typeof signals.viewportWidth === 'number' && signals.viewportWidth <= 767;

  // Phones use the lightweight mobile rendering path even when the browser
  // hides memory/CPU hints (iOS Safari does not expose deviceMemory).
  if (signals.coarsePointer && smallViewport) return 'low';
  if (smallViewport && typeof memory === 'number' && memory <= 4) return 'low';
  if (typeof memory === 'number' && memory <= 2) return 'low';
  if (typeof memory === 'number' && memory <= 4 && (cores === undefined || cores <= 4)) return 'low';
  if (typeof memory === 'number' && memory >= 8 && cores !== undefined && cores >= 8) return 'full';

  if (memory === undefined && cores !== undefined) {
    if (cores <= 2) return 'low';
    if (cores >= 8 && !signals.saveData) return 'full';
  }

  return 'balanced';
}

let cachedAutoMode: PerformanceMode | undefined;

/** Resolve and cache the automatic choice (hints do not change during a visit). */
export function resolveAutoMode(force = false): PerformanceMode {
  if (cachedAutoMode && !force) return cachedAutoMode;
  try {
    cachedAutoMode = choosePerformanceMode(readPerformanceSignals());
  } catch {
    cachedAutoMode = 'balanced';
  }
  return cachedAutoMode;
}

/** Turn a saved preference into the concrete mode for this page. */
export function resolvePerformancePreference(
  preference: PerformancePreference | undefined,
): PerformanceMode {
  if (preference === 'low' || preference === 'balanced' || preference === 'full') return preference;
  return resolveAutoMode();
}

/** Apply the mode to <html> so CSS can lower its visual budget. */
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

/** Read the saved preference early, before React mounts, to avoid a visual flash. */
export function readSavedPerformancePreference(): PerformancePreference {
  if (typeof localStorage === 'undefined') return DEFAULT_PERFORMANCE_PREFERENCE;
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as {
      performanceMode?: PerformancePreference;
    };
    const value = parsed.performanceMode;
    if (value === 'low' || value === 'balanced' || value === 'full' || value === 'auto') return value;
  } catch {
    // Corrupted settings fall back to automatic mode.
  }
  return DEFAULT_PERFORMANCE_PREFERENCE;
}

/**
 * Sample animation frames for a short moment and lower the mode once when the
 * device clearly cannot hold a usable frame rate. It can only downgrade, never
 * upgrade, and it runs once per page load.
 */
export function sampleFrameBudget(onSlow: () => void): void {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
  const startedAt = performance.now();
  let frames = 0;
  let last = startedAt;
  let slowStreak = 0;

  const tick = (now: number) => {
    frames += 1;
    const delta = now - last;
    last = now;
    if (delta > 40) slowStreak += 1;

    if (now - startedAt < 700) {
      window.requestAnimationFrame(tick);
      return;
    }

    const fps = (frames * 1000) / (now - startedAt);
    if (fps < 40 || slowStreak >= 4) onSlow();
  };

  try {
    window.requestAnimationFrame(tick);
  } catch {
    // Frame sampling is optional; skip it on restricted browsers.
  }
}

/** Apply the saved/auto mode now and refine it with one frame sample. */
export function initPerformanceMode(): PerformanceMode {
  const preference = readSavedPerformancePreference();
  const mode = resolvePerformancePreference(preference);
  applyPerformanceMode(mode, preference === 'auto' ? 'auto' : 'manual');

  if (preference === 'auto' && mode !== 'low') {
    const refine = () => {
      sampleFrameBudget(() => applyPerformanceMode('low', 'auto'));
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof idle === 'function') idle(refine, { timeout: 3000 });
    else window.setTimeout(refine, 1800);
  }

  return mode;
}

export { MODE_EVENT };
