import { getRouteSeo } from './seoMetadata';
import { STATIC_PAGES_SEO } from '../data/staticPageSeo';
import { CATEGORY_LANDING_PAGES } from '../data/categoryLandingPages';
import { HOME_TITLE } from './seoConstants';

/**
 * Central browser tab title manager.
 *
 * One route = one search-ready title. The values come from the same shared
 * metadata source as the prerendered HTML, so the <title> never changes to a
 * shorter label after hydration.
 */
const ROUTE_TITLES: Record<string, string> = {
  '/': HOME_TITLE,
  ...Object.fromEntries(STATIC_PAGES_SEO.map((page) => [page.path, page.title])),
  ...Object.fromEntries(CATEGORY_LANDING_PAGES.map((page) => [page.path, page.seoTitle])),
  '/whats-new': "What's New & Changelog — NOVA Tools",
  '/privacy': 'Privacy Policy — NOVA Tools',
};

export const DEFAULT_DOCUMENT_TITLE = HOME_TITLE;

/** Resolve the document title for any path. Unknown paths fall back to NOVA Tools. */
export function titleForPath(path: string): string {
  const seo = getRouteSeo(path);
  if (seo) return seo.title;
  const clean = (path || '/').split(/[?#]/, 1)[0] || '/';
  const normalized = clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
  return ROUTE_TITLES[normalized] || DEFAULT_DOCUMENT_TITLE;
}

/** Apply the title only when it changes, so no duplicate writes pile up. */
export function applyDocumentTitle(path: string): string {
  const title = titleForPath(path);
  if (typeof document !== 'undefined' && document.title !== title) {
    document.title = title;
  }
  return title;
}
