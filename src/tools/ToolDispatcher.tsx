import React, { useEffect, useRef, useState } from 'react';
import { ToolDefinition, ToolSuite } from '../types';
import { RefreshCw } from 'lucide-react';
import { getToolUiProfile } from '../config/toolUiProfiles';
import { getToolTemplate } from '../config/toolWorkflows';
import { enhanceToolWorkspace } from './workspaceEnhancements';
import {
  ToolResultContainer, ToolResultError, ToolResultHeader, ToolResultLoading,
} from '../components/tool-result/ToolResult';
import { EVERYDAY_TOOLS } from '../data/everydayToolsData';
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

const EVERYDAY_TOOL_SLUGS = new Set(EVERYDAY_TOOLS.map((tool) => tool.slug));

/**
 * Most tools load by their catalog suite. Registry batches whose entries are
 * grouped into purpose-based suites (Lab, NOVA 3.0 and Everyday) keep their
 * handlers in one module, so their slugs must map back to that module.
 */
function resolveLoaderKey(tool: Pick<ToolDefinition, 'slug' | 'suite'>): string {
  if (NOVA3_TOOL_SLUGS.has(tool.slug)) return 'nova3';
  if (LAB_TOOL_SLUGS.has(tool.slug)) return 'lab';
  if (EVERYDAY_TOOL_SLUGS.has(tool.slug)) return 'everyday';
  return tool.suite as ToolSuite;
}

export function prefetchToolSuite(tool: Pick<ToolDefinition, 'slug' | 'suite'>): void {
  const loaderKey = resolveLoaderKey(tool);
  void (SUITE_LOADERS[loaderKey] ?? SUITE_LOADERS.developer)().catch(() => undefined);
}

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
  <ToolResultContainer status="processing" label={toolName ? `Loading ${toolName}` : 'Loading tool workspace'}>
    <ToolResultLoading
      label={toolName ? `Loading ${toolName}...` : 'Loading tool workspace...'}
      description={slow
        ? 'This is taking longer than usual. On a slow connection the tool code can take a while to arrive.'
        : 'The tool code is loading. Your inputs stay on this page.'}
    />
  </ToolResultContainer>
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
  const loaderKey = resolveLoaderKey(tool);
  const loader = SUITE_LOADERS[loaderKey] ?? SUITE_LOADERS.developer;

  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  const [state, setState] = useState<LoaderState>({ status: 'loading' });
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const uiProfile = getToolUiProfile(tool);
  const workflowTemplate = getToolTemplate(tool);

  // Complete missing accessible names on legacy controls after each tool
  // renders, including controls revealed by conditional UI state.
  useEffect(() => {
    if (state.status !== 'ready') return undefined;
    const root = workspaceRef.current;
    if (!root) return undefined;
    enhanceToolWorkspace(root);
    const observer = new MutationObserver(() => enhanceToolWorkspace(root));
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [state.status, slug]);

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
    <div
      ref={workspaceRef}
      className={`nova-suite-workspace nova-tool-stage nova-suite-${suite} atlas-stage--${workflowTemplate}`}
      data-tool-slug={slug}
      data-tool-profile={uiProfile}
      data-tool-template={workflowTemplate}
    >
      {state.status === 'loading' && <ToolLoadingFallback slow={slow} toolName={tool.name} />}

      {state.status === 'error' && (
        <ToolResultContainer status="error" label={`${tool.name} did not start`} className="mx-auto w-full max-w-xl">
          <ToolResultHeader
            title={`${tool.name} did not start`}
            description="The tool code did not load. No work was lost because the tool did not start."
            status="error"
            statusLabel="Not started"
            headingLevel={2}
          />
          <ToolResultError
            title="The tool could not start"
            message={state.message}
            action={(
              <button type="button" onClick={retry} className="nova-result-action">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          />
          <p className="m-0 text-[11px] text-slate-500 dark:text-slate-400">Retry reloads the page.</p>
        </ToolResultContainer>
      )}

      {state.status === 'ready' && state.Component && <state.Component toolSlug={slug} />}
    </div>
  );
};
