/**
 * Route-to-title check for the central document title manager.
 * Verifies that every route resolves to the same unique search-ready title
 * used by the prerendered HTML.
 * Run: npx tsx scripts/test-document-title.ts
 */
import { titleForPath, DEFAULT_DOCUMENT_TITLE } from '../src/utils/documentTitle';
import { HOME_TITLE } from '../src/utils/seoStructuredData';
import { TOOLS_DATA } from '../src/data/toolsData';
import { GUIDES } from '../src/data/guidesData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../src/data/categoryLandingPages';
import { STATIC_PAGES_SEO } from '../src/data/staticPageSeo';

let failures = 0;
const check = (label: string, actual: string, expected: string) => {
  if (actual !== expected) {
    failures += 1;
    console.error(`FAIL ${label}: expected "${expected}", got "${actual}"`);
  }
};

check('home', titleForPath('/'), HOME_TITLE);
check('home with query', titleForPath('/?ref=x'), HOME_TITLE);
check('trailing slash', titleForPath('/about/'), STATIC_PAGES_SEO.find((page) => page.path === '/about')!.title);
check('unknown route', titleForPath('/not-a-real-route'), DEFAULT_DOCUMENT_TITLE);
check('unknown tool', titleForPath('/tools/not-a-real-tool'), DEFAULT_DOCUMENT_TITLE);
check('legacy privacy alias', titleForPath('/privacy'), 'Privacy Policy — NOVA Tools');
check('legacy whats-new alias', titleForPath('/whats-new'), "What's New & Changelog — NOVA Tools");

for (const page of STATIC_PAGES_SEO) {
  check(page.path, titleForPath(page.path), page.title);
}

for (const page of CATEGORY_LANDING_PAGES) {
  check(page.path, titleForPath(page.path), page.seoTitle);
}

for (const tool of TOOLS_DATA) {
  check(`/tools/${tool.slug}`, titleForPath(`/tools/${tool.slug}`), tool.seoTitle?.trim() || '');
}

for (const guide of GUIDES) {
  check(`/guides/${guide.slug}`, titleForPath(`/guides/${guide.slug}`), `${guide.title} | NOVA Tools`);
}

for (const page of SUITE_LANDING_PAGES) {
  check(page.path, titleForPath(page.path), page.title);
}

const indexableTitles: { path: string; title: string }[] = [
  { path: '/', title: titleForPath('/') },
  ...STATIC_PAGES_SEO.filter((page) => !page.noindex).map((page) => ({ path: page.path, title: page.title })),
  ...SUITE_LANDING_PAGES.map((page) => ({ path: page.path, title: page.title })),
  ...CATEGORY_LANDING_PAGES.map((page) => ({ path: page.path, title: page.seoTitle })),
  ...GUIDES.map((guide) => ({ path: `/guides/${guide.slug}`, title: `${guide.title} | NOVA Tools` })),
  ...TOOLS_DATA.map((tool) => ({ path: `/tools/${tool.slug}`, title: tool.seoTitle?.trim() || '' })),
];
const seenTitles = new Map<string, string>();
for (const entry of indexableTitles) {
  if (!entry.title) {
    failures += 1;
    console.error(`FAIL ${entry.path}: empty title`);
  }
  const existing = seenTitles.get(entry.title);
  if (existing && existing !== entry.path) {
    failures += 1;
    console.error(`FAIL duplicate title "${entry.title}" on ${entry.path} and ${existing}`);
  }
  seenTitles.set(entry.title, entry.path);
  if (entry.title.length > 65) {
    failures += 1;
    console.error(`FAIL overly long title (${entry.title.length} chars) on ${entry.path}: ${entry.title}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} title check(s) failed.`);
  process.exit(1);
}

console.log(
  `PASS: ${TOOLS_DATA.length} tool routes, ${GUIDES.length} guide routes, ${SUITE_LANDING_PAGES.length} suite pages, ${CATEGORY_LANDING_PAGES.length} category hubs and ${STATIC_PAGES_SEO.length} static pages resolve to ${indexableTitles.length} unique search-ready document titles.`
);
