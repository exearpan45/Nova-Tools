import React from 'react';

export interface ProgressStageItem {
  id: string;
  label: string;
}

export interface ProcessingProgressProps {
  /** Visible title, e.g. "Compressing report.pdf". */
  title: string;
  /** Ordered real processing stages. */
  stages: ProgressStageItem[];
  /** Id of the stage currently running. */
  currentStage: string;
  /** 0–1 measured progress inside the current stage, or null when it cannot be measured. */
  ratio: number | null;
  /** Factual description of the work right now. */
  detail: string;
  /** Optional pass label, e.g. "Pass 3 of 9". */
  pass?: string;
  /** 0-based index of the file in a batch and total files (1-based). */
  fileIndex?: number;
  fileCount?: number;
  /** Overall batch ratio 0–1 or null. */
  batchRatio?: number | null;
  /** Called when the user presses Cancel; the button is hidden when omitted. */
  onCancel?: () => void;
  cancelling?: boolean;
}

/**
 * Shared NOVA processing indicator. Determinate only when a real ratio is
 * supplied; otherwise renders an honest indeterminate bar. Stages are listed
 * so users can see what has finished and what is still ahead.
 */
export const ProcessingProgress: React.FC<ProcessingProgressProps> = ({
  title, stages, currentStage, ratio, detail, pass, fileIndex, fileCount, batchRatio, onCancel, cancelling,
}) => {
  const currentIndex = Math.max(0, stages.findIndex((stage) => stage.id === currentStage));
  const clamped = ratio === null ? null : Math.min(1, Math.max(0, ratio));
  const percent = clamped === null ? null : Math.round(clamped * 100);
  const batchPercent = batchRatio === null || batchRatio === undefined ? null : Math.round(Math.min(1, Math.max(0, batchRatio)) * 100);

  return (
    <section className="pp-card" aria-label="Processing progress">
      <div className="pp-head">
        <div className="pp-head-copy">
          <span className="pp-eyebrow">
            Processing{typeof fileIndex === 'number' && fileCount ? ` · file ${fileIndex + 1} of ${fileCount}` : ''}
          </span>
          <h3 className="pp-title">{title}</h3>
        </div>
        {onCancel && (
          <button type="button" className="pp-cancel" onClick={onCancel} disabled={cancelling}>
            {cancelling ? 'Cancelling…' : 'Cancel'}
          </button>
        )}
      </div>

      {batchPercent !== null && (
        <div className="pp-batch" aria-label={`Batch progress: ${batchPercent}%`}>
          <div className="pp-batch-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={batchPercent}>
            <span className="pp-batch-fill" style={{ width: `${batchPercent}%` }} />
          </div>
          <span className="pp-batch-label">{batchPercent}% of batch</span>
        </div>
      )}

      <div
        className={`pp-bar${percent === null ? ' is-indeterminate' : ''}`}
        role="progressbar"
        aria-label={`${stages[currentIndex]?.label ?? 'Processing'}${percent === null ? '' : `: ${percent}%`}`}
        aria-valuemin={percent === null ? undefined : 0}
        aria-valuemax={percent === null ? undefined : 100}
        aria-valuenow={percent === null ? undefined : percent}
        aria-valuetext={percent === null ? 'In progress, exact progress is not measurable' : `${percent}%`}
      >
        {percent === null
          ? <span className="pp-bar-indeterminate" />
          : <span className="pp-bar-fill" style={{ width: `${Math.max(2, percent)}%` }} />}
      </div>

      <div className="pp-now" role="status" aria-live="polite">
        <span className="pp-now-stage">{stages[currentIndex]?.label ?? 'Working'}</span>
        {percent !== null && <span className="pp-now-pct">{percent}%</span>}
        {pass && <span className="pp-now-pass">{pass}</span>}
      </div>
      <p className="pp-detail">{detail}</p>

      <ol className="pp-stages">
        {stages.map((stage, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'active' : 'todo';
          return (
            <li key={stage.id} className={`pp-stage is-${state}`} aria-current={state === 'active' ? 'step' : undefined}>
              <span className="pp-stage-dot" aria-hidden="true" />
              <span className="pp-stage-label">{stage.label}</span>
              {state === 'done' && <span className="pp-visually-hidden">(done)</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default ProcessingProgress;
