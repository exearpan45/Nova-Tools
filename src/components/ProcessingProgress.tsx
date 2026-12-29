import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, LoaderCircle, X, XCircle } from 'lucide-react';

export interface ProcessingProgressData {
  /** Short label for the current real stage, for example "Compressing pages". */
  stage: string;
  /** Real percentage 0–100, or null when progress cannot be measured. */
  percent: number | null;
  detail?: string;
  fileIndex?: number;
  fileTotal?: number;
  fileName?: string;
  page?: number;
  pageTotal?: number;
}

export interface ProcessingProgressProps {
  data: ProcessingProgressData;
  status?: 'running' | 'success' | 'error' | 'cancelled';
  title?: string;
  elapsedMs?: number;
  onCancel?: () => void;
  cancelLabel?: string;
  resultNote?: string;
  /** Hide very fast operations until they last this long (default 250 ms). */
  delayMs?: number;
  className?: string;
}

export function formatElapsed(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const STATUS_TITLE: Record<NonNullable<ProcessingProgressProps['status']>, string> = {
  running: 'Working in your browser',
  success: 'Finished',
  error: 'Could not finish',
  cancelled: 'Cancelled',
};

/**
 * Shared progress surface for tools that do real, measurable asynchronous work.
 * It only shows values supplied by the caller; it never advances progress with a timer.
 */
export const ProcessingProgress: React.FC<ProcessingProgressProps> = ({
  data,
  status = 'running',
  title,
  elapsedMs,
  onCancel,
  cancelLabel = 'Cancel',
  resultNote,
  delayMs = 250,
  className = '',
}) => {
  const labelId = useId();
  const [visible, setVisible] = useState(delayMs <= 0 || status !== 'running');

  useEffect(() => {
    if (status !== 'running' || delayMs <= 0) {
      setVisible(true);
      return undefined;
    }
    setVisible(false);
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [status, delayMs]);

  if (!visible) return null;

  const determinate = status === 'running' && typeof data.percent === 'number' && Number.isFinite(data.percent);
  const percent = determinate ? Math.min(100, Math.max(0, Math.round(data.percent as number))) : null;
  const heading = title || STATUS_TITLE[status];
  const Icon = status === 'success' ? CheckCircle2 : status === 'error' ? XCircle : status === 'cancelled' ? X : LoaderCircle;
  const counts: string[] = [];
  if (typeof data.fileIndex === 'number' && typeof data.fileTotal === 'number' && data.fileTotal > 0) {
    counts.push(`File ${Math.min(data.fileIndex, data.fileTotal)} of ${data.fileTotal}${data.fileName ? `: ${data.fileName}` : ''}`);
  }
  if (typeof data.page === 'number' && typeof data.pageTotal === 'number' && data.pageTotal > 0) {
    counts.push(`Page ${Math.min(data.page, data.pageTotal)} of ${data.pageTotal}`);
  }
  const valueText = [
    data.stage,
    percent !== null ? `${percent}%` : 'progress amount not available',
    data.detail,
    ...counts,
  ].filter(Boolean).join('. ');

  return (
    <section
      className={`nova-progress nova-progress--${status} ${className}`.trim()}
      data-status={status}
      aria-labelledby={labelId}
      aria-busy={status === 'running' || undefined}
    >
      <div className="nova-progress-head">
        <span className="nova-progress-icon" aria-hidden="true">
          <Icon className={`nova-progress-icon-svg ${status === 'running' ? 'is-spinning' : ''}`.trim()} />
        </span>
        <div className="nova-progress-heading">
          <p id={labelId} className="nova-progress-title">{heading}</p>
          <p className="nova-progress-stage" role="status" aria-live="polite" aria-atomic="true">
            {data.stage}
            {percent !== null && status === 'running' ? <span className="nova-progress-percent"> · {percent}%</span> : null}
          </p>
        </div>
        {typeof elapsedMs === 'number' && elapsedMs >= 0 && status === 'running' && (
          <span className="nova-progress-elapsed" aria-label={`Elapsed time ${formatElapsed(elapsedMs)}`}>
            Elapsed {formatElapsed(elapsedMs)}
          </span>
        )}
      </div>

      {status === 'running' && (
        <div
          className={`nova-progress-track ${determinate ? 'is-determinate' : 'is-indeterminate'}`.trim()}
          role="progressbar"
          aria-label={`${heading}: ${data.stage}`}
          aria-valuemin={determinate ? 0 : undefined}
          aria-valuemax={determinate ? 100 : undefined}
          aria-valuenow={determinate ? percent ?? undefined : undefined}
          aria-valuetext={valueText}
        >
          <span
            className="nova-progress-fill"
            style={determinate ? { width: `${percent}%` } : undefined}
          />
        </div>
      )}

      {(data.detail || counts.length > 0 || data.fileName) && status === 'running' && (
        <div className="nova-progress-meta">
          {data.detail && <span className="nova-progress-detail">{data.detail}</span>}
          {counts.length > 0 && <span className="nova-progress-counts">{counts.join(' · ')}</span>}
        </div>
      )}

      {resultNote && (
        <p className={`nova-progress-note ${status === 'error' ? 'is-error' : ''}`.trim()}>
          {status === 'error' && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{resultNote}</span>
        </p>
      )}

      {onCancel && status === 'running' && (
        <div className="nova-progress-actions">
          <button type="button" className="nova-progress-cancel" onClick={onCancel}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>{cancelLabel}</span>
          </button>
        </div>
      )}
    </section>
  );
};
