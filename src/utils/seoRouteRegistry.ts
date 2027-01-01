import { TOOLS_DATA } from '../data/toolsData';
import { GUIDES } from '../data/guidesData';
import { STATIC_PAGES_SEO } from '../data/staticPageSeo';
import { CATEGORY_LANDING_PAGES } from '../data/categoryLandingPages';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { SITE_URL } from './seoConstants';

/**
 * Single source of truth for every public, indexable route on NOVA Tools.
 *
 * Both the sitemap generator and the automated SEO tests read this list, so a
 * route can never be added to one place and forgotten in the other.
 *
 * Rules:
 * - Only routes that return 200 with an indexable prerendered page belong here.
 * - Private or account-scoped routes (marked noindex in STATIC_PAGES_SEO) are
 *   excluded.
 * - Redirect sources (legacy aliases) are never listed.
 * - Paths have no trailing slash and no query string, matching the production
 *   canonical form.
 */
export function getIndexableRoutes(): string[] {
  const routes: string[] = [
    '/',
    ...STATIC_PAGES_SEO.filter((page) => !page.noindex).map((page) => page.path),
    ...SUITE_LANDING_PAGES.map((page) => page.path),
    ...CATEGORY_LANDING_PAGES.map((page) => page.path),
    ...GUIDES.map((guide) => `/guides/${guide.slug}`),
    ...TOOLS_DATA.map((tool) => `/tools/${tool.slug}`),
  ];

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const route of routes) {
    const clean = route === '/' ? '/' : route.replace(/\/+$/, '');
    if (seen.has(clean)) continue;
    seen.add(clean);
    unique.push(clean);
  }
  return unique;
}

/** Absolute canonical HTTPS URL for an indexable route. */
export function absoluteRouteUrl(route: string): string {
  return route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route.replace(/\/+$/, '')}`;
}

/** Routes that permanently redirect and must never appear in the sitemap. */
export const REDIRECTED_ROUTES = ['/whats-new', '/privacy', '/tools/image-to-pdf'] as const;
