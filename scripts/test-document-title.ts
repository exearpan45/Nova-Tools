/**
 * Route-to-title check for the central document title manager.
 * Run: npx tsx scripts/test-document-title.ts
 */
import { titleForPath, DEFAULT_DOCUMENT_TITLE } from '../src/utils/documentTitle';
import { TOOLS_DATA } from '../src/data/toolsData';
import { GUIDES } from '../src/data/guidesData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';

let failures = 0;
const check = (label: string, actual: string, expected: string) => {
  if (actual !== expected) {
    failures += 1;
    console.error(`FAIL ${label}: expected "${expected}", got "${actual}"`);
  }
};

check('home', titleForPath('/'), 'NOVA Tools');
check('home with query', titleForPath('/?ref=x'), 'NOVA Tools');
check('trailing slash', titleForPath('/about/'), 'About');

const pages: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/workspace': 'Workspace',
  '/changelog': 'Changelog',
  '/converters': 'Converters',
  '/generators': 'Generators',
  '/text-tools': 'Text Tools',
  '/tools': 'Tools',
  '/guides': 'Guides',
  '/about': 'About',
  '/creator': 'Creator',
  '/contact': 'Contact',
  '/privacy-policy': 'Privacy',
  '/terms': 'Terms',
  '/cookie-policy': 'Cookies',
  '/disclaimer': 'Disclaimer',
  '/workflows': 'NOVA Flow',
  '/settings': 'Settings',
  '/favorites': 'Favorites',
  '/recent': 'Recently Used',
  '/visual-finder': 'Visual Finder',
};
for (const [path, expected] of Object.entries(pages)) check(path, titleForPath(path), expected);

check('unknown route', titleForPath('/not-a-real-route'), DEFAULT_DOCUMENT_TITLE);
check('unknown tool', titleForPath('/tools/not-a-real-tool'), DEFAULT_DOCUMENT_TITLE);

for (const tool of TOOLS_DATA) {
  check(`/tools/${tool.slug}`, titleForPath(`/tools/${tool.slug}`), tool.name);
}

for (const guide of GUIDES) {
  check(`/guides/${guide.slug}`, titleForPath(`/guides/${guide.slug}`), guide.title);
}

for (const page of SUITE_LANDING_PAGES) {
  check(page.path, titleForPath(page.path), page.name);
}

const titles = new Set([...TOOLS_DATA.map((tool) => tool.name)]);
if (titles.size !== TOOLS_DATA.length) {
  failures += 1;
  console.error(`FAIL: tool display names must be unique so tab titles stay unique (${TOOLS_DATA.length - titles.size} duplicate name(s)).`);
}

if (failures > 0) {
  console.error(`\n${failures} title check(s) failed.`);
  process.exit(1);
}

console.log(
  `PASS: ${TOOLS_DATA.length} tool routes, ${GUIDES.length} guide routes, ${SUITE_LANDING_PAGES.length} suite pages and ${Object.keys(pages).length} static pages resolve to their own exact tab title.`
);
