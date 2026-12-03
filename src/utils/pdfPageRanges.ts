/**
 * Parse a 1-based page selection such as "1, 3, 5-8" into zero-based indices.
 * Every token is validated so malformed or out-of-range selections cannot be
 * silently ignored while producing a partial PDF.
 */
export function parsePdfPageRanges(input: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error('The PDF does not contain any pages.');
  }

  const parts = input.split(',').map((part) => part.trim());
  if (parts.length === 0 || parts.some((part) => part.length === 0)) {
    throw new Error('Enter page numbers or ranges such as 1, 3, 5-8.');
  }

  const selected = new Set<number>();
  for (const part of parts) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) {
      throw new Error(`Invalid page selection "${part}". Use page numbers or ranges such as 1, 3, 5-8.`);
    }

    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end > pageCount) {
      throw new Error(`Page range "${part}" is outside the document (1-${pageCount}).`);
    }

    for (let page = start; page <= end; page += 1) {
      selected.add(page - 1);
    }
  }

  return [...selected].sort((a, b) => a - b);
}
