import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Copy,
  Download,
  Info,
  LoaderCircle,
  XCircle,
} from 'lucide-react';
import { copyToClipboard } from '../../utils/clipboard';

export type ToolResultTone = 'idle' | 'processing' | 'success' | 'warning' | 'error' | 'info';
export type ToolResultPreviewVariant = 'code' | 'text' | 'image' | 'document' | 'qr' | 'default';

const STATUS_META: Record<ToolResultTone, { label: string; Icon: React.ElementType }> = {
  idle: { label: 'Waiting for input', Icon: CircleDashed },
  processing: { label: 'Processing', Icon: LoaderCircle },
  success: { label: 'Completed', Icon: CheckCircle2 },
  warning: { label: 'Check the result', Icon: AlertTriangle },
  error: { label: 'Could not finish', Icon: XCircle },
  info: { label: 'Ready', Icon: Info },
};

interface ClassNameProps {
  className?: string;
}

export interface ToolResultContainerProps extends ClassNameProps {
  children: React.ReactNode;
  status?: ToolResultTone;
  label?: string;
  labelledBy?: string;
}

/** Root surface for every tool result. Uses live regions only while busy. */
export const ToolResultContainer: React.FC<ToolResultContainerProps> = ({
  children,
  status = 'idle',
  label,
  labelledBy,
  className = '',
}) => (
  <section
    className={`nova-result ${className}`.trim()}
    data-status={status}
    aria-label={label}
    aria-labelledby={labelledBy}
    aria-busy={status === 'processing' || undefined}
  >
    {children}
  </section>
);

export interface ToolResultStatusProps extends ClassNameProps {
  status: ToolResultTone;
  label?: string;
}

export const ToolResultStatus: React.FC<ToolResultStatusProps> = ({ status, label, className = '' }) => {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  return (
    <span className={`nova-result-status ${className}`.trim()} data-status={status}>
      <Icon
        className={`nova-result-status-icon ${status === 'processing' ? 'is-spinning' : ''}`.trim()}
        aria-hidden="true"
      />
      <span>{label || meta.label}</span>
    </span>
  );
};

export interface ToolResultHeaderProps extends ClassNameProps {
  title: string;
  description?: React.ReactNode;
  eyebrow?: string;
  status?: ToolResultTone;
  statusLabel?: string;
  actions?: React.ReactNode;
  headingLevel?: 2 | 3 | 4;
  icon?: React.ReactNode;
}

export const ToolResultHeader: React.FC<ToolResultHeaderProps> = ({
  title,
  description,
  eyebrow,
  status,
  statusLabel,
  actions,
  headingLevel = 3,
  icon,
  className = '',
}) => {
  const titleId = useId();
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  return (
    <header className={`nova-result-header ${className}`.trim()}>
      <div className="nova-result-header-copy">
        {eyebrow && <p className="nova-result-eyebrow">{eyebrow}</p>}
        <div className="nova-result-title-row">
          {icon && <span className="nova-result-title-icon" aria-hidden="true">{icon}</span>}
          <Heading id={titleId} className="nova-result-title">{title}</Heading>
        </div>
        {description && <p className="nova-result-description">{description}</p>}
      </div>
      {(status || actions) && (
        <div className="nova-result-header-side">
          {status && <ToolResultStatus status={status} label={statusLabel} />}
          {actions}
        </div>
      )}
    </header>
  );
};

export interface ToolResultPreviewProps extends ClassNameProps {
  children?: React.ReactNode;
  text?: string;
  variant?: ToolResultPreviewVariant;
  label?: string;
  /** Adds the data-action marker used by the workspace copy shortcut. */
  output?: boolean;
  maxHeight?: string;
}

export const ToolResultPreview: React.FC<ToolResultPreviewProps> = ({
  children,
  text,
  variant = 'default',
  label,
  output = false,
  maxHeight,
  className = '',
}) => {
  const isTextual = variant === 'code' || variant === 'text';
  return (
    <div
      className={`nova-result-preview ${className}`.trim()}
      data-variant={variant}
      data-action={output ? 'output' : undefined}
      role={label ? 'group' : undefined}
      aria-label={label}
      tabIndex={isTextual ? 0 : undefined}
      style={maxHeight ? { maxHeight } : undefined}
    >
      {text !== undefined
        ? (isTextual ? <pre>{text}</pre> : <div className="nova-result-plain">{text}</div>)
        : children}
    </div>
  );
};

export interface ToolResultActionsProps extends ClassNameProps {
  children: React.ReactNode;
  label?: string;
}

export const ToolResultActions: React.FC<ToolResultActionsProps> = ({ children, label = 'Result actions', className = '' }) => (
  <div className={`nova-result-actions ${className}`.trim()} role="toolbar" aria-label={label}>
    {children}
  </div>
);

export interface ToolResultMetadataItem {
  label: string;
  value: React.ReactNode;
}

export interface ToolResultMetadataProps extends ClassNameProps {
  items: ToolResultMetadataItem[];
  label?: string;
}

export const ToolResultMetadata: React.FC<ToolResultMetadataProps> = ({ items, label = 'Result details', className = '' }) => {
  if (!items.length) return null;
  return (
    <dl className={`nova-result-metadata ${className}`.trim()} aria-label={label}>
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
};

export interface ToolResultEmptyStateProps extends ClassNameProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const ToolResultEmptyState: React.FC<ToolResultEmptyStateProps> = ({
  title = 'No result yet',
  description = 'Add or choose an input to see the result here.',
  icon,
  action,
  className = '',
}) => (
  <div className={`nova-result-state nova-result-empty ${className}`.trim()}>
    <span className="nova-result-state-icon" aria-hidden="true">{icon || <CircleDashed className="h-4 w-4" />}</span>
    <div className="nova-result-state-copy">
      <p className="nova-result-state-title">{title}</p>
      <p className="nova-result-state-description">{description}</p>
      {action && <div className="nova-result-state-action">{action}</div>}
    </div>
  </div>
);

export interface ToolResultErrorProps extends ClassNameProps {
  title?: string;
  message: React.ReactNode;
  action?: React.ReactNode;
}

export const ToolResultError: React.FC<ToolResultErrorProps> = ({
  title = 'The tool could not finish',
  message,
  action,
  className = '',
}) => (
  <div className={`nova-result-state nova-result-state-error ${className}`.trim()} role="alert">
    <span className="nova-result-state-icon" aria-hidden="true"><AlertTriangle className="h-4 w-4" /></span>
    <div className="nova-result-state-copy">
      <p className="nova-result-state-title">{title}</p>
      <p className="nova-result-state-description">{message}</p>
      {action && <div className="nova-result-state-action">{action}</div>}
    </div>
  </div>
);

export interface ToolResultLoadingProps extends ClassNameProps {
  label?: string;
  description?: string;
}

export const ToolResultLoading: React.FC<ToolResultLoadingProps> = ({
  label = 'Processing…',
  description,
  className = '',
}) => (
  <div className={`nova-result-state nova-result-loading ${className}`.trim()} role="status" aria-live="polite">
    <span className="nova-result-state-icon" aria-hidden="true">
      <LoaderCircle className="nova-result-spin h-4 w-4" />
    </span>
    <div className="nova-result-state-copy">
      <p className="nova-result-state-title">{label}</p>
      {description && <p className="nova-result-state-description">{description}</p>}
    </div>
  </div>
);

export interface ToolResultFeedbackProps extends ClassNameProps {
  message?: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
  live?: 'polite' | 'assertive';
}

/** Real status text for copy, download and processing messages. It never invents a result. */
export const ToolResultFeedback: React.FC<ToolResultFeedbackProps> = ({
  message,
  tone = 'info',
  live = 'polite',
  className = '',
}) => {
  if (!message) return null;
  return (
    <p
      className={`nova-result-feedback ${className}`.trim()}
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={live}
    >
      {message}
    </p>
  );
};

export interface ToolResultActionButtonProps extends ClassNameProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  disabled?: boolean;
}

export const ToolResultCopyButton: React.FC<ToolResultActionButtonProps> = ({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  disabled,
  className = '',
}) => {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const handleCopy = async () => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    setState(ok ? 'copied' : 'failed');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setState('idle'), 1800);
  };

  const text = state === 'copied' ? copiedLabel : state === 'failed' ? 'Copy failed' : label;
  const Icon = state === 'copied' ? Check : Copy;

  return (
    <>
      <button
        type="button"
        className={`nova-result-action ${className}`.trim()}
        onClick={handleCopy}
        disabled={disabled || !value}
        data-copy-state={state}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{text}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'copied' ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed' : ''}
      </span>
    </>
  );
};

export interface ToolResultDownloadButtonProps extends ClassNameProps {
  value: string | Blob;
  filename: string;
  mime?: string;
  label?: string;
  disabled?: boolean;
}

export const ToolResultDownloadButton: React.FC<ToolResultDownloadButtonProps> = ({
  value,
  filename,
  mime = 'text/plain;charset=utf-8',
  label = 'Download',
  disabled,
  className = '',
}) => {
  const handleDownload = () => {
    const blob = value instanceof Blob ? value : new Blob([value], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <button
      type="button"
      className={`nova-result-action ${className}`.trim()}
      onClick={handleDownload}
      disabled={disabled || (typeof value === 'string' && !value)}
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
};

/** A compact clock mark for tools that show processing time from a real timer. */
export const ToolResultTime: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="nova-result-time"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{children}</span>
);
