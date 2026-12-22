export interface FileLike {
  name: string;
  type: string;
  size: number;
}

export interface FileValidationResult<T extends FileLike = FileLike> {
  accepted: T[];
  rejected: { file: T; reason: 'type' | 'size' }[];
}

/**
 * Check one file against an HTML accept string. Supports MIME types, media
 * wildcards such as image/, extensions such as .pdf, and the all-files wildcard.
 * Unknown or empty accept values allow the file so the tool can show its own
 * validation message.
 */
export function fileMatchesAccept(file: Pick<FileLike, 'name' | 'type'>, accept: string): boolean {
  const tokens = (accept || '')
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const fileName = file.name.toLowerCase();
  const fileType = (file.type || '').toLowerCase();

  return tokens.some((token) => {
    if (token === '*/*' || token === '*') return true;
    if (token.startsWith('.')) return fileName.endsWith(token);
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1);
      return fileType.startsWith(prefix);
    }
    return fileType === token;
  });
}

/** Validate file type and optional per-file size limit. */
export function validateFiles<T extends FileLike>(
  files: T[],
  accept = '',
  maxSizeBytes?: number,
): FileValidationResult<T> {
  const accepted: T[] = [];
  const rejected: FileValidationResult<T>['rejected'] = [];
  for (const file of files) {
    if (!fileMatchesAccept(file, accept)) {
      rejected.push({ file, reason: 'type' });
    } else if (maxSizeBytes !== undefined && file.size > maxSizeBytes) {
      rejected.push({ file, reason: 'size' });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}

export function formatAcceptedTypes(accept: string): string {
  const tokens = accept.split(',').map((token) => token.trim()).filter(Boolean);
  if (!tokens.length || tokens.includes('*/*')) return 'any file type';
  return tokens.map((token) => {
    if (token.startsWith('.')) return token.slice(1).toUpperCase();
    if (token.endsWith('/*')) return token.slice(0, -2).toUpperCase();
    return token;
  }).join(', ');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Put files into a native file input and notify React and plain listeners. */
export function assignFilesToInput(input: HTMLInputElement, files: File[]): boolean {
  if (typeof DataTransfer === 'undefined' || files.length === 0) return false;
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  try {
    input.files = transfer.files;
  } catch {
    return false;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

export interface ToolHandoffResult {
  assigned: number;
  skipped: string[];
  noFileInput: boolean;
}

/**
 * Deliver dropped files to the file inputs inside the open tool.
 *
 * Inputs are filled in DOM order. A single-file input receives one compatible
 * file; a multiple input receives every compatible file it can take. Files that
 * do not match an input's accept list are reported instead of silently lost.
 */
export function handoffFilesToTool(root: ParentNode, files: File[]): ToolHandoffResult {
  const inputs = [...root.querySelectorAll<HTMLInputElement>('input[type="file"]:not([disabled])')];
  if (inputs.length === 0) return { assigned: 0, skipped: files.map((file) => file.name), noFileInput: true };

  const remaining = [...files];
  let assigned = 0;
  for (const input of inputs) {
    if (remaining.length === 0) break;
    const accept = input.accept || '';
    const take = input.multiple ? remaining.length : 1;
    const selected: File[] = [];
    while (selected.length < take && remaining.length > 0) {
      const index = remaining.findIndex((file) => fileMatchesAccept(file, accept));
      if (index < 0) break;
      selected.push(remaining.splice(index, 1)[0]);
    }
    if (selected.length > 0 && assignFilesToInput(input, selected)) {
      assigned += selected.length;
    }
  }

  return {
    assigned,
    skipped: remaining.map((file) => file.name),
    noFileInput: false,
  };
}
