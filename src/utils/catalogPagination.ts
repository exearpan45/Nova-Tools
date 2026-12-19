/** Shared, deterministic pagination for the Live Catalogue. */
export const CATALOG_PAGE_SIZE = 16;

export interface CatalogPage<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  /** First visible item number, 1-based. Zero when the list is empty. */
  from: number;
  /** Last visible item number, 1-based. Zero when the list is empty. */
  to: number;
}

export interface CatalogPageItem {
  key: string;
  /** A page number, or null for an ellipsis gap. */
  page: number | null;
}

export function paginateCatalog<T>(items: T[], requestedPage: number, pageSize = CATALOG_PAGE_SIZE): CatalogPage<T> {
  const size = Math.max(1, Math.floor(pageSize) || CATALOG_PAGE_SIZE);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const rawPage = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1;
  const page = Math.min(Math.max(1, rawPage), totalPages);
  const start = (page - 1) * size;
  const pageItems = items.slice(start, start + size);
  return {
    items: pageItems,
    page,
    totalPages,
    totalItems,
    from: totalItems === 0 ? 0 : start + 1,
    to: totalItems === 0 ? 0 : start + pageItems.length,
  };
}

/**
 * Compact page list with numbers and at most two ellipsis gaps.
 * Always includes the first page, the last page and a small window around
 * the current page, so the list never needs a long row of dots.
 */
export function getCatalogPageItems(totalPages: number, currentPage: number): CatalogPageItem[] {
  const total = Math.max(1, Math.floor(totalPages) || 1);
  const current = Math.min(Math.max(1, Math.floor(currentPage) || 1), total);
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => ({ key: `page-${index + 1}`, page: index + 1 }));
  }

  const wanted = new Set<number>([1, total, current, current - 1, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((value) => wanted.add(value));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((value) => wanted.add(value));

  const pages = [...wanted].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
  const result: CatalogPageItem[] = [];
  pages.forEach((page, index) => {
    if (index > 0 && page - pages[index - 1] > 1) {
      result.push({ key: `gap-${pages[index - 1]}-${page}`, page: null });
    }
    result.push({ key: `page-${page}`, page });
  });
  return result;
}
