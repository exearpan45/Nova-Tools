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
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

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
      onFiles(multiple ? accepted : accepted.slice(0, 1));
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };

  const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const onDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  return (
    <div className={className}>
      <div
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={
          'rounded-xl border-2 border-dashed transition-colors ' +
          (compact ? 'p-3 sm:p-4 ' : 'p-5 sm:p-6 ') +
          'focus-within:ring-2 focus-within:ring-cyan-500/50 ' +
          (disabled ? 'opacity-60 cursor-not-allowed ' : 'cursor-pointer ') +
          (dragging
            ? 'border-cyan-500 bg-cyan-500/10 dark:border-cyan-400'
            : 'border-slate-300 bg-slate-50/60 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900/30 dark:hover:border-cyan-400')
        }
        onClick={(event) => {
          if (disabled) return;
          // The label opens the native picker itself, so ignore its bubbled click.
          if ((event.target as HTMLElement).closest('label')) return;
          inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept || undefined}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          data-action="input"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-300" aria-hidden="true">
            <Upload className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <label htmlFor={id} className="block cursor-pointer text-sm font-semibold text-slate-900 dark:text-white">
              {dragging ? 'Drop file here' : label}
            </label>
            <span className="mt-0.5 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              {accept ? `Accepted: ${formatAcceptedTypes(accept)}. ` : ''}
              {maxSizeLabel ? `Max ${maxSizeLabel}. ` : maxSizeBytes ? `Max ${formatFileSize(maxSizeBytes)}. ` : ''}
              {hint}
            </span>
          </span>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 flex items-start gap-2 rounded-lg border border-rose-300/60 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300">
          <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
