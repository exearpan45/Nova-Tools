import type { ToolDefinition } from '../types';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../data/categoryLandingPages';

/**
 * Shared breadcrumb target for tool pages. It uses the visible suite landing
 * page when one exists, then a matching category hub, so visible breadcrumbs
 * and BreadcrumbList structured data always point to the same indexable page.
 */
export function getToolBreadcrumb(tool: Pick<ToolDefinition, 'suite' | 'category'>): { name: string; path: string } {
  const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === tool.suite);
  if (suitePage) return { name: suitePage.name, path: suitePage.path };
  if (tool.category === 'Calculators') return { name: 'Calculators', path: '/calculators' };
  if (tool.category === 'Developer Tools') return { name: 'Developer Tools', path: '/developer-tools' };
  const categoryPage = CATEGORY_LANDING_PAGES.find((page) => page.category === tool.category);
  if (categoryPage) return { name: tool.category ?? 'Tools', path: categoryPage.path };
  return { name: tool.category ?? 'Tools', path: '/categories' };
}
