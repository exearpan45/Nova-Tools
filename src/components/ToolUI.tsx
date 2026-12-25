import React, { useId } from 'react';
import { AlertTriangle, CheckCircle2, Info, LoaderCircle, XCircle } from 'lucide-react';

export type ToolPanelTone = 'input' | 'output' | 'neutral' | 'subtle';

export interface ToolPanelProps {
  children: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: ToolPanelTone;
  className?: string;
  bodyClassName?: string;
}

/** Shared section card for individual tool inputs and results. */
export const ToolPanel: React.FC<ToolPanelProps> = ({
  children,
  title,
  description,
  icon,
  actions,
  tone = 'neutral',
  className = '',
  bodyClassName = '',
}) => {
  const headingId = useId();
  return (
    <section
      className={`nova-tool-panel nova-tool-panel--${tone} ${className}`.trim()}
      aria-labelledby={title ? headingId : undefined}
    >
      {(title || description || actions) && (
        <header className="nova-tool-panel-head">
          <div className="nova-tool-panel-heading">
            {icon && <span className="nova-tool-panel-icon" aria-hidden="true">{icon}</span>}
            <div className="min-w-0">
              {title && <h3 id={headingId} className="nova-tool-panel-title">{title}</h3>}
              {description && <p className="nova-tool-panel-description">{description}</p>}
            </div>
          </div>
          {actions && <div className="nova-tool-panel-actions">{actions}</div>}
        </header>
      )}
      <div className={`nova-tool-panel-body ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
};

export interface ToolFieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: React.ReactElement<Record<string, unknown>>;
}

/** Label, hint, error and control in one accessible field group. */
export const ToolField: React.FC<ToolFieldProps> = ({ label, hint, error, className = '', children }) => {
  const generated = useId();
  const existingId = typeof children.props.id === 'string' ? children.props.id : '';
  const controlId = existingId || `nova-field-${generated.replace(/[:]/g, '')}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const existingDescribedBy = typeof children.props['aria-describedby'] === 'string'
    ? children.props['aria-describedby']
    : '';
  const describedBy = [existingDescribedBy, hintId, errorId].filter(Boolean).join(' ') || undefined;
  const control = React.cloneElement(children, {
    id: controlId,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : children.props['aria-invalid'],
  });
  return (
    <div className={`nova-tool-field ${className}`.trim()}>
      <label className="nova-tool-field-label" htmlFor={controlId}>{label}</label>
      {control}
      {hint && <p id={hintId} className="nova-tool-field-hint">{hint}</p>}
      {error && <p id={errorId} className="nova-tool-field-error" role="alert">{error}</p>}
    </div>
  );
};

export type ToolButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ToolButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ToolButtonVariant;
  icon?: React.ReactNode;
  action?: 'primary' | 'reset' | 'output';
}

export const ToolButton: React.FC<ToolButtonProps> = ({
  variant = 'secondary',
  icon,
  action,
  children,
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    data-action={action}
    className={`nova-tool-btn nova-tool-btn--${variant} ${className}`.trim()}
    {...props}
  >
    {icon && <span className="nova-tool-btn-icon" aria-hidden="true">{icon}</span>}
    {children}
  </button>
);

export type ToolNoticeTone = 'info' | 'success' | 'warning' | 'error';

export interface ToolNoticeProps {
  children: React.ReactNode;
  tone?: ToolNoticeTone;
  className?: string;
  title?: React.ReactNode;
}

const NOTICE_META: Record<ToolNoticeTone, { Icon: React.ElementType; role: 'status' | 'alert' }> = {
  info: { Icon: Info, role: 'status' },
  success: { Icon: CheckCircle2, role: 'status' },
  warning: { Icon: AlertTriangle, role: 'status' },
  error: { Icon: XCircle, role: 'alert' },
};

export const ToolNotice: React.FC<ToolNoticeProps> = ({ children, tone = 'info', className = '', title }) => {
  const { Icon, role } = NOTICE_META[tone];
  return (
    <div
      className={`nova-tool-notice nova-tool-notice--${tone} ${className}`.trim()}
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
    >
      <Icon className="nova-tool-notice-icon" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="nova-tool-notice-title">{title}</p>}
        <div className="nova-tool-notice-body">{children}</div>
      </div>
    </div>
  );
};

export const ToolBusyState: React.FC<{ label?: string; description?: string }> = ({
  label = 'Working on it…',
  description = 'The calculation stays in this browser tab.',
}) => (
  <div className="nova-tool-loading" role="status" aria-live="polite">
    <span className="nova-tool-loading-icon" aria-hidden="true"><LoaderCircle className="h-4 w-4" /></span>
    <div>
      <p className="nova-tool-loading-title">{label}</p>
      <p className="nova-tool-loading-description">{description}</p>
    </div>
  </div>
);
