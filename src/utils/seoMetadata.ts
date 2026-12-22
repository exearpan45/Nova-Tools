import type { ToolDefinition, ToolSuite } from '../types';
import { TOOL_CATALOG_BY_SLUG } from '../data/toolCatalog.generated';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDE_CATALOG_BY_SLUG } from '../data/guideCatalog.generated';
import { CATEGORY_LANDING_BY_PATH } from '../data/categoryLandingPages';
import { STATIC_PAGE_SEO_BY_PATH, LEGACY_STATIC_TITLES } from '../data/staticPageSeo';
import { HOME_TITLE, HOME_DESCRIPTION, SITE_NAME, SITE_URL } from './seoConstants';

export type RouteSeoKind = 'home' | 'tool' | 'guide' | 'suite' | 'category' | 'static';

export interface RouteSeo {
  kind: RouteSeoKind;
  path: string;
  title: string;
  description: string;
  canonicalPath: string;
  noindex: boolean;
  tool?: ToolDefinition;
  suite?: ToolSuite;
  guideSlug?: string;
}

export function normalizeSeoPath(path: string): string {
  const clean = (path || '/').split(/[?#]/, 1)[0] || '/';
  return clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
}

/** Resolve complete search metadata for any registered route. */
export function getRouteSeo(path: string): RouteSeo | null {
  const normalized = normalizeSeoPath(path);

  if (normalized === '/') {
    return {
      kind: 'home',
      path: '/',
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      canonicalPath: '/',
      noindex: false,
    };
  }

  const staticPage = STATIC_PAGE_SEO_BY_PATH[normalized];
  if (staticPage) {
    return {
      kind: 'static',
      path: normalized,
      title: staticPage.title,
      description: staticPage.description,
      canonicalPath: normalized,
      noindex: Boolean(staticPage.noindex),
    };
  }

  const categoryPage = CATEGORY_LANDING_BY_PATH[normalized];
  if (categoryPage) {
    return {
      kind: 'category',
      path: normalized,
      title: categoryPage.seoTitle,
      description: categoryPage.description,
      canonicalPath: normalized,
      noindex: false,
    };
  }

  const suitePage = SUITE_LANDING_PAGES.find((page) => page.path === normalized);
  if (suitePage) {
    return {
      kind: 'suite',
      path: normalized,
      title: suitePage.title,
      description: suitePage.description,
      canonicalPath: normalized,
      noindex: false,
      suite: suitePage.suite,
    };
  }

  if (normalized.startsWith('/tools/')) {
    const slug = normalized.slice('/tools/'.length);
    const tool = TOOL_CATALOG_BY_SLUG.get(slug);
    if (!tool) return null;
    return {
      kind: 'tool',
      path: normalized,
      title: tool.seoTitle?.trim() || `${tool.name} — Free ${tool.category || 'Tool'} | ${SITE_NAME}`,
      description: tool.seoDescription?.trim() || tool.description,
      canonicalPath: normalized,
      noindex: false,
      tool,
    };
  }

  if (normalized.startsWith('/guides/')) {
    const slug = normalized.slice('/guides/'.length);
    const guide = GUIDE_CATALOG_BY_SLUG.get(slug);
    if (!guide) return null;
    return {
      kind: 'guide',
      path: normalized,
      title: `${guide.title} | ${SITE_NAME}`,
      description: guide.description,
      canonicalPath: normalized,
      noindex: false,
      guideSlug: guide.slug,
    };
  }

  if (LEGACY_STATIC_TITLES[normalized]) {
    const target = normalized === '/privacy' ? '/privacy-policy' : '/changelog';
    const targetSeo = STATIC_PAGE_SEO_BY_PATH[target];
    if (targetSeo) {
      return {
        kind: 'static',
        path: normalized,
        title: targetSeo.title,
        description: targetSeo.description,
        canonicalPath: target,
        noindex: false,
      };
    }
  }

  return null;
}

export function absoluteCanonical(canonicalPath: string): string {
  return `${SITE_URL}${canonicalPath === '/' ? '/' : canonicalPath.replace(/\/$/, '')}`;
}
