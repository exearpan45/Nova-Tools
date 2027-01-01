/**
 * Shared UI plumbing for PDF tools that run through the PDF worker/client.
 *
 * usePdfJob() owns the busy / progress / cancel / error / report state for one
 * tool. Cancelling aborts the signal, which terminates the worker immediately,
 * so the promise settles quickly and the original file stays untouched.
 * PdfJobProgress, PdfJobError, PdfJobStatus and PdfJobReportCard render that
 * state with the same look and accessibility hooks across every tool.
 */
import React, { useCallback, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { isAbortError, PdfError, throwIfCancelled } from '../utils/pdf/errors';
import type { PdfProgress } from '../utils/pdf/types';

export interface PdfJobReport {
  label: string;
  originalBytes: number;
  outputBytes: number;
  verifiedPages: number;
  notes: string[];
  /** Optional labels for the two size columns. */
  originalLabel?: string;
  resultLabel?: string;
  /** Label for the page-count column (defaults to "Pages in result"). */
  pagesLabel?: string;
  /** Optional note shown under the report details. */
  footnote?: string;
}

/** Helpers handed to the task function of `usePdfJob().run`. */
export interface PdfJobRunContext {
  signal: AbortSignal;
  onProgress: (progress: PdfProgress) => void;
  /** Set the progress bar directly (for steps outside the engine). */
  setProgress: (percent: number, message?: string) => void;
  /** Throw PdfError('aborted') when the user pressed Cancel. */
  checkCancelled: () => void;
}

export interface PdfJobState {
  busy: boolean;
  percent: number | null;
  message: string;
  error: string | null;
  /** Success message set by the tool after a job finishes. */
  status: string;
  /** True after the user cancelled the last job (cleared on the next run or reset). */
  cancelled: boolean;
  report: PdfJobReport | null;
  run: <T>(task: (ctx: PdfJobRunContext) => Promise<T>) => Promise<T | undefined>;
  cancel: () => void;
  /** Abort any running job and clear every message/report. */
  reset: () => void;
  setError: (message: string | null) => void;
  setStatus: (message: string) => void;
  setReport: (report: PdfJobReport | null) => void;
}

export function usePdfJob(): PdfJobState {
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [cancelled, setCancelled] = useState(false);
  const [report, setReport] = useState<PdfJobReport | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPercent(null);
    setMessage('');
    setError(null);
    setStatus('');
    setCancelled(false);
    setReport(null);
  }, []);

  const run = useCallback(async <T,>(task: (ctx: PdfJobRunContext) => Promise<T>): Promise<T | undefined> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    setStatus('');
    setCancelled(false);
    setReport(null);
    setPercent(0);
    setMessage('Starting…');
    let succeeded = false;
    try {
      const result = await task({
        signal: controller.signal,
        onProgress: (progress: PdfProgress) => {
          if (controller.signal.aborted) return;
          if (progress.message) setMessage(progress.message);
          if (typeof progress.percent === 'number') setPercent(Math.max(0, Math.min(100, Math.round(progress.percent))));
        },
        setProgress: (value: number, text?: string) => {
          if (controller.signal.aborted) return;
          setPercent(Math.max(0, Math.min(100, Math.round(value))));
          if (text) setMessage(text);
        },
        checkCancelled: () => throwIfCancelled(controller.signal),
      });
      succeeded = true;
      return result;
    } catch (err: unknown) {
      if (isAbortError(err)) {
        // Cancelled by the user: not an error, and the original file is untouched.
        setPercent(null);
        setCancelled(true);
        return undefined;
      }
      // User-fixable problems arrive as PdfError with a ready-to-show message;
      // only log genuinely unexpected failures.
      if (!(err instanceof PdfError)) console.error('PDF operation failed:', (err as { stack?: string })?.stack || err);
      setPercent(null);
      setError((err as { message?: string })?.message || 'The PDF could not be processed.');
      return undefined;
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
      setMessage('');
      if (succeeded) setPercent(100);
    }
  }, []);

  return { busy, percent, message, error, status, cancelled, report, run, cancel, reset, setError, setStatus, setReport };
}

/** Neutral notice shown after the user cancels a job. */
export const PdfJobCancelled: React.FC<{ visible: boolean; children?: React.ReactNode }> = ({ visible, children }) =>
  visible ? (
    <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-white/5 dark:text-slate-300">
      {children ?? 'Cancelled. Nothing was saved and your original file was not changed.'}
    </p>
  ) : null;

/** 1 KB = 1024 B, matching the rest of the PDF tools. */
export function formatReportBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 2 : 1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CARD = 'rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/40';

export const PdfJobError: React.FC<{ message: string | null | undefined }> = ({ message }) =>
  message ? (
    <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
      {message}
    </div>
  ) : null;

export const PdfJobStatus: React.FC<{ message: string | null | undefined }> = ({ message }) =>
  message ? (
    <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-start gap-2 font-medium">
      <Check className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

export const PdfJobProgress: React.FC<{
  job: Pick<PdfJobState, 'busy' | 'percent' | 'message' | 'cancel'>;
  /** Used in the progressbar's accessible name, e.g. "Watermark". */
  label?: string;
}> = ({ job, label = 'Processing' }) => {
  if (!job.busy) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="progressbar"
        aria-label={`${label} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.percent ?? 0}
        className="h-2 min-w-[140px] flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
      >
        <div className="h-full rounded-full bg-rose-500 transition-[width] duration-200" style={{ width: `${job.percent ?? 0}%` }} />
      </div>
      <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">{job.percent ?? 0}%</span>
      <button
        type="button"
        onClick={job.cancel}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Cancel
      </button>
      {job.message && (
        <span role="status" aria-live="polite" className="w-full text-xs text-slate-600 dark:text-slate-300">{job.message}</span>
      )}
    </div>
  );
};

/**
 * Facts shown after a job settles. The data-* attributes expose the numbers to
 * tests so real output bytes can be checked without parsing display text.
 */
export const PdfJobReportCard: React.FC<{ report: PdfJobReport | null; footnote?: string }> = ({ report, footnote }) => {
  if (!report) return null;
  const pagesLabel = report.pagesLabel ?? 'Pages in result';
  return (
    <section
      aria-label="Result report"
      data-output-bytes={report.outputBytes}
      data-original-bytes={report.originalBytes}
      data-verified-pages={report.verifiedPages}
      className={CARD}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{report.label}</h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <Check className="h-3.5 w-3.5" /> Verified: {report.verifiedPages} page{report.verifiedPages === 1 ? '' : 's'} checked
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-slate-500 dark:text-slate-400">{report.originalLabel ?? 'Original'}</dt>
          <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatReportBytes(report.originalBytes)}</dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">{report.resultLabel ?? 'Result'}</dt>
          <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatReportBytes(report.outputBytes)}</dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">{pagesLabel}</dt>
          <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{report.verifiedPages}</dd>
        </div>
      </dl>
      {report.notes.length > 0 && (
        <ul className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          {report.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {report.footnote && <p className="text-[11px] text-slate-500 dark:text-slate-400">{report.footnote}</p>}
      {footnote && <p className="text-[11px] text-slate-500 dark:text-slate-400">{footnote}</p>}
    </section>
  );
};
