import React, { useEffect, useState } from 'react';
import { ToolDefinition, ToolSuite } from '../types';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { LAB_TOOL_SLUGS } from '../data/novaLabToolsData';
import { NOVA3_TOOL_SLUGS } from '../data/nova3ToolsData';

type ToolComponent = React.ComponentType<{ toolSlug: string }>;
type SuiteModule = { default: ToolComponent };

/**
 * One loader per suite. Opening a tool downloads only its own suite chunk;
 * heavy libraries inside those chunks (pdf-lib, pdf.js, QR, SVG parsing) stay
 * lazy or are imported on demand inside the tool that needs them.
 */
const SUITE_LOADERS: Record<string, () => Promise<SuiteModule>> = {
  image: () => import('./imageTools').then((m) => ({ default: m.ImageTools })),
  pdf: () => import('./pdfTools').then((m) => ({ default: m.PdfTools })),
  text: () => import('./textTools').then((m) => ({ default: m.TextTools })),
  developer: () => import('./developerTools').then((m) => ({ default: m.DeveloperTools })),
  student: () => import('./studentTools').then((m) => ({ default: m.StudentTools })),
  calculators: () => import('./calculatorTools').then((m) => ({ default: m.CalculatorTools })),
  web: () => import('./webTools').then((m) => ({ default: m.WebTools })),
  design: () => import('./designTools').then((m) => ({ default: m.DesignTools })),
  security: () => import('./securityTools').then((m) => ({ default: m.SecurityTools })),
  data: () => import('./dataTools').then((m) => ({ default: m.DataTools })),
  writing: () => import('./writingTools').then((m) => ({ default: m.WritingTools })),
  utility: () => import('./utilityTools').then((m) => ({ default: m.UtilityTools })),
  everyday: () => import('./everydayTools').then((m) => ({ default: m.EverydayTools })),
  kit: () => import('./novaKitTools').then((m) => ({ default: m.NovaKitTools })),
  lab: () => import('./novaLabTools').then((m) => ({ default: m.NovaLabTools })),
  nova3: () => import('./nova3Tools').then((m) => ({ default: m.Nova3Tools })),
};

const LOAD_TIMEOUT_MS = 15_000;
const SLOW_HINT_MS = 6_000;
const RETRY_DELAY_MS = 700;
const MAX_ATTEMPTS = 2;

function friendlyLoadMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/timed? ?out|took too long/i.test(message)) {
    return 'The tool code did not arrive in time. Your connection may be slow.';
  }
  if (/dynamically imported module|importing a module script failed|Loading chunk|network|fetch/i.test(message)) {
    return 'The tool code could not be downloaded. Check your connection and try again.';
  }
  return 'The tool could not start. Try again, and reload the page if it keeps failing.';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Tool module load timed out after ${ms} ms.`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function reportToolLoadFailure(slug: string, suite: string, error: unknown, attempt: number) {
  // Local observability only: no beacon, no third-party endpoint.
  console.error('[NOVA] tool load failed', { slug, suite, attempt, error });
  window.dispatchEvent(
    new CustomEvent('nova:tool-load-error', { detail: { slug, suite, attempt, message: String(error) } }),
  );
}

const ToolLoadingFallback: React.FC<{ slow?: boolean; toolName?: string }> = ({ slow, toolName }) => (
  <div className="flex flex-col items-center justify-center space-y-3 p-12 text-center" role="status" aria-live="polite">
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-500">
      <RefreshCw className="h-5 w-5 animate-spin" />
    </div>
    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
      {toolName ? `Loading ${toolName}...` : 'Loading tool workspace...'}
    </span>
    {slow && (
      <span className="max-w-xs text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        This is taking longer than usual. On a slow connection the tool code can take a while to arrive.
      </span>
    )}
  </div>
);

interface ToolDispatcherProps {
  tool: ToolDefinition;
}

interface LoaderState {
  status: 'loading' | 'ready' | 'error';
  Component?: ToolComponent;
  message?: string;
}

export const ToolDispatcher: React.FC<ToolDispatcherProps> = ({ tool }) => {
  const { suite, slug } = tool;
  const loaderKey = NOVA3_TOOL_SLUGS.has(slug) ? 'nova3' : LAB_TOOL_SLUGS.has(slug) ? 'lab' : (suite as ToolSuite);
  const loader = SUITE_LOADERS[loaderKey] ?? SUITE_LOADERS.developer;

  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  const [state, setState] = useState<LoaderState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    setSlow(false);

    const slowTimer = window.setTimeout(() => {
      if (!cancelled) setSlow(true);
    }, SLOW_HINT_MS);

    withTimeout(loader(), LOAD_TIMEOUT_MS).then(
      (module) => {
        if (cancelled) return;
        window.clearTimeout(slowTimer);
        if (!module?.default) {
          setState({ status: 'error', message: 'The tool module was empty. Try again.' });
          return;
        }
        setState({ status: 'ready', Component: module.default });
      },
      (error) => {
        if (cancelled) return;
        window.clearTimeout(slowTimer);
        reportToolLoadFailure(slug, loaderKey, error, attempt);
        if (attempt + 1 < MAX_ATTEMPTS) {
          window.setTimeout(() => {
            if (!cancelled) setAttempt((value) => value + 1);
          }, RETRY_DELAY_MS);
          return;
        }
        setState({ status: 'error', message: friendlyLoadMessage(error) });
      },
    );

    return () => {
      cancelled = true;
      window.clearTimeout(slowTimer);
    };
  }, [loaderKey, slug, attempt]);

  /**
   * A failed dynamic import stays rejected for the life of the document, so an
   * in-place retry cannot fetch it again. A reload rebuilds the module map and
   * fetches the chunk with normal HTTP caching, which is the reliable retry.
   */
  const retry = () => {
    setState({ status: 'loading' });
    window.location.reload();
  };

  return (
    <div className={`nova-suite-workspace nova-suite-${suite}`} data-tool-slug={slug}>
      {state.status === 'loading' && <ToolLoadingFallback slow={slow} toolName={tool.name} />}

      {state.status === 'error' && (
        <div className="w-full space-y-4 rounded-2xl border border-slate-200/80 bg-neutral-50/50 p-6 text-center dark:border-neutral-800/80 dark:bg-[#18181b]/50">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {tool.name} did not start
            </h2>
            <p className="mx-auto max-w-md text-xs text-neutral-500 dark:text-neutral-400">{state.message}</p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Retry reloads the page.</p>
        </div>
      )}

      {state.status === 'ready' && state.Component && <state.Component toolSlug={slug} />}
    </div>
  );
};
