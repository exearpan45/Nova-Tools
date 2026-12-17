import { TOOLS_BY_SLUG } from '../data/toolsData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { GUIDES } from '../data/guidesData';

/**
 * Central browser tab title manager.
 *
 * One route = one tab title. The homepage is "NOVA Tools"; every other page
 * or tool shows only its own name. SEO titles stay in the prerendered HTML and
 * meta tags, so this file never touches descriptions, canonicals or JSON-LD.
 */

/** Exact tab titles for static routes. */
const ROUTE_TITLES: Record<string, string> = {
  '/': 'NOVA Tools',
  '/dashboard': 'Dashboard',
  '/workspace': 'Workspace',
  '/clipboard-vault': 'Workspace',
  '/categories': 'Categories',
  '/calculators': 'Calculators',
  '/converters': 'Converters',
  '/generators': 'Generators',
  '/text-tools': 'Text Tools',
  '/developer-tools': 'Developer Tools',
  '/file-studio': 'File Studio',
  '/developer-lab': 'Developer Lab',
  '/design-studio': 'Design Studio',
  '/qr-studio': 'QR Studio',
  '/focus': 'Focus Studio',
  '/learning-hub': 'Learning Hub',
  '/browser-utilities': 'Browser Utilities',
  '/changelog': 'Changelog',
  '/whats-new': "What's New",
  '/tools': 'Tools',
  '/visual-finder': 'Visual Finder',
  '/guides': 'Guides',
  '/workflows': 'NOVA Flow',
  '/favorites': 'Favorites',
  '/recent': 'Recently Used',
  '/settings': 'Settings',
  '/about': 'About',
  '/creator': 'Creator',
  '/contact': 'Contact',
  '/privacy': 'Privacy',
  '/privacy-policy': 'Privacy',
  '/terms': 'Terms',
  '/cookie-policy': 'Cookies',
  '/disclaimer': 'Disclaimer',
};

export const DEFAULT_DOCUMENT_TITLE = 'NOVA Tools';

/** Resolve the tab title for any path. Unknown paths fall back to NOVA Tools. */
export function titleForPath(path: string): string {
  const clean = (path || '/').split(/[?#]/, 1)[0] || '/';
  const normalized = clean.length > 1 ? clean.replace(/\/+$/, '') : clean;

  const direct = ROUTE_TITLES[normalized];
  if (direct) return direct;

  if (normalized.startsWith('/tools/')) {
    const slug = normalized.slice('/tools/'.length);
    const tool = TOOLS_BY_SLUG.get(slug);
    return tool?.name?.trim() || DEFAULT_DOCUMENT_TITLE;
  }

  if (normalized.startsWith('/guides/')) {
    const slug = normalized.slice('/guides/'.length);
    const guide = GUIDES.find((item) => item.slug === slug);
    return guide?.title?.trim() || 'Guides';
  }

  const suitePage = SUITE_LANDING_PAGES.find((page) => page.path === normalized);
  if (suitePage) return suitePage.name;

  return DEFAULT_DOCUMENT_TITLE;
}

/** Apply the title only when it changes, so no duplicate writes pile up. */
export function applyDocumentTitle(path: string): string {
  const title = titleForPath(path);
  if (typeof document !== 'undefined' && document.title !== title) {
    document.title = title;
  }
  return title;
}
