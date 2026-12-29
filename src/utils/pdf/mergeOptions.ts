/**
 * Pure helpers for the PDF Bundle workflow (ordered merge list, output name).
 * Kept free of React and DOM APIs so they can be unit-tested in Node.
 */
import type { MergeResult } from './types';

export const DEFAULT_MERGE_FILENAME = 'merged-documents';
/** Upper bound for one bundle run. The engine's own limit is checked too. */
export const MAX_BUNDLE_FILES = 50;
const MAX_NAME_LENGTH = 80;

/**
 * Turn whatever the user typed into a safe download name that always ends in
 * `.pdf`. Path separators, control characters and the characters Windows
 * forbids are replaced with "-"; an empty name falls back to "merged-documents".
 */
export function normalisePdfOutputName(input: string): string {
  let base = (input || '').trim().replace(/\.pdf$/i, '');
  base = base
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\-\s]+|[.\-\s]+$/g, '')
    .trim();
  if (!base) base = DEFAULT_MERGE_FILENAME;
  if (base.length > MAX_NAME_LENGTH) base = base.slice(0, MAX_NAME_LENGTH).trim();
  return `${base}.pdf`;
}

/** Move one entry by one position up (-1) or down (+1). Out-of-range moves return an unchanged copy. */
export function movePdfFile<T>(files: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= files.length || target < 0 || target >= files.length) return [...files];
  const next = [...files];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Remove the entry at `index` (out-of-range indexes return an unchanged copy). */
export function removePdfFile<T>(files: T[], index: number): T[] {
  if (index < 0 || index >= files.length) return [...files];
  return files.filter((_, position) => position !== index);
}

export interface AppendResult<T> {
  files: T[];
  /** Files skipped because the same name + size + modified time is already listed. */
  duplicates: number;
  /** Files skipped because the list already holds MAX_BUNDLE_FILES entries. */
  overflow: number;
}

/**
 * Append newly chosen files to the merge list, keeping the existing order.
 * Identical files (same name, size and lastModified) are only listed once.
 */
export function appendPdfFiles<T extends { name: string; size: number; lastModified?: number }>(existing: T[], added: T[]): AppendResult<T> {
  const files = [...existing];
  const seen = new Set(existing.map((file) => `${file.name}|${file.size}|${file.lastModified ?? 0}`));
  let duplicates = 0;
  let overflow = 0;
  for (const file of added) {
    const key = `${file.name}|${file.size}|${file.lastModified ?? 0}`;
    if (seen.has(key)) { duplicates += 1; continue; }
    if (files.length >= MAX_BUNDLE_FILES) { overflow += 1; continue; }
    seen.add(key);
    files.push(file);
  }
  return { files, duplicates, overflow };
}

/** Short completion line shown under the success banner. */
export function describeMergeReport(result: Pick<MergeResult, 'fileCount' | 'pages' | 'verifiedPages' | 'outputBytes' | 'durationMs'>): string {
  const seconds = (result.durationMs / 1000).toFixed(1);
  return `${result.fileCount} files merged · ${result.pages} page${result.pages === 1 ? '' : 's'} · verified ${result.verifiedPages}/${result.pages} · ${formatOutputSize(result.outputBytes)} · ${seconds} s`;
}

function formatOutputSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
