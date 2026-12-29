import React, { useId, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { formatAcceptedTypes, formatFileSize, validateFiles } from '../utils/fileHandoff';

export interface FileDropzoneProps {
  accept?: string;
  multiple?: boolean;
  maxSizeBytes?: number;
  maxSizeLabel?: string;
  label?: string;
  hint?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  inputId?: string;
  onFiles: (files: File[]) => void;
}

/**
 * Shared upload control used by file-based tools.
 *
 * It provides click-to-upload, keyboard focus, drag-and-drop, type and size
 * validation, and a readable error message. Files stay in the browser; no
 * upload request is made.
 */
export const FileDropzone: React.FC<FileDropzoneProps> = ({
  accept = '',
  multiple = false,
  maxSizeBytes,
  maxSizeLabel,
  label = 'Choose a file',
  hint = 'The file stays on your device. Nothing is uploaded.',
  disabled = false,
  compact = false,
  className = '',
  inputId,
  onFiles,
}) => {
  const generatedId = useId();
  const id = inputId || `file-drop-${generatedId}`;
  const hintId = `${id}-hint`;
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');

  const handleFiles = (list: FileList | File[] | null) => {
    const files = list ? Array.from(list) : [];
    if (files.length === 0) return;
    const { accepted, rejected } = validateFiles(files, accept, maxSizeBytes);
    if (rejected.length > 0) {
      const names = rejected.slice(0, 3).map((item) => `“${item.file.name}”`).join(', ');
      const more = rejected.length > 3 ? ` and ${rejected.length - 3} more` : '';
      const reason = rejected[0].reason === 'size'
        ? `is too large. ${maxSizeLabel ? `Maximum size: ${maxSizeLabel}.` : `Maximum file size: ${formatFileSize(maxSizeBytes || 0)}.`}`
        : `is not a supported file type. Accepted: ${formatAcceptedTypes(accept)}.`;
      setError(`${names}${more} ${reason}`);
    } else {
      setError('');
    }
    if (accepted.length > 0) {
      const selected = multiple ? accepted : accepted.slice(0, 1);
      const totalBytes = selected.reduce((sum, file) => sum + file.size, 0);
      setSummary(
        selected.length === 1
          ? `Selected: ${selected[0].name} · ${formatFileSize(selected[0].size)}`
          : `Selected ${selected.length} files · ${formatFileSize(totalBytes)}`,
      );
      onFiles(selected);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDragEnter = (event: React.DragEvent<HTMLLabelElement>) => {
    // Always stop the browser from opening a dropped file outside the zone.
    event.preventDefault();
    if (disabled) return;
    dragDepth.current += 1;
    setDragging(true);
  };

  const onDragOver = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (disabled) return;
    event.dataTransfer.dropEffect = 'copy';
  };

  const onDragLeave = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (disabled) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };

  const onDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (disabled) return;
    handleFiles(event.dataTransfer.files);
  };

  const countSize = !dragging && summary ? ` ${summary}` : '';

  return (
    <div className={className}>
      <label
        htmlFor={id}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        data-dragging={dragging ? 'true' : undefined}
        aria-disabled={disabled || undefined}
        className={
          'nova-dropzone block ' +
          (compact ? 'p-3 sm:p-4 ' : 'p-5 sm:p-6 ') +
          (disabled ? 'cursor-not-allowed opacity-60 ' : 'cursor-pointer ') +
          (dragging ? 'is-dragging ' : '') +
          'focus-within:ring-2 focus-within:ring-cyan-500/50'
        }
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept || undefined}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          aria-describedby={hintId}
          data-action="input"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <span className="flex flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 shadow-inner dark:text-cyan-300" aria-hidden="true">
            <Upload className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
              {dragging ? (multiple ? 'Drop files here' : 'Drop file here') : label}
            </span>
            <span id={hintId} className="mt-0.5 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              {accept ? `Accepted: ${formatAcceptedTypes(accept)}. ` : ''}
              {maxSizeLabel ? `Max ${maxSizeLabel}. ` : maxSizeBytes ? `Max ${formatFileSize(maxSizeBytes)}. ` : ''}
              {hint}
              <span className="sr-only">{countSize}</span>
            </span>
            {!dragging && summary && (
              <span className="mt-1 block truncate text-[11px] font-medium text-cyan-700 dark:text-cyan-300" aria-hidden="true">
                {summary}
              </span>
            )}
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="nova-tool-notice nova-tool-notice--error mt-2">
          <X className="nova-tool-notice-icon" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
