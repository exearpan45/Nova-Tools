/**
 * Premium Experience 2.0 checks: catalogue pagination, navigation registry
 * and shared result component exports.
 * Run: npx tsx scripts/test-premium-ui.ts
 */
import {
  CATALOG_PAGE_SIZE,
  getCatalogPageItems,
  paginateCatalog,
} from '../src/utils/catalogPagination';
import {
  PRIMARY_NAV,
  PRIMARY_NAV_PATHS,
  SIDEBAR_SECTIONS,
  isPrimaryNavActive,
} from '../src/config/navigation';
import { COMPANY, EXPLORE, LEGAL } from '../src/components/Footer';
import * as ToolResultComponents from '../src/components/tool-result/ToolResult';

let failures = 0;
const check = (label: string, run: () => void) => {
  try {
    run();
    console.log('ok   ' + label);
  } catch (error) {
    failures += 1;
    console.error('FAIL ' + label + ': ' + (error as Error).message);
  }
};
const equal = (actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
};
const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};

const tools = Array.from({ length: 331 }, (_, index) => ({ id: index + 1 }));

check('catalogue pagination covers every tool once with no gaps', () => {
  const first = paginateCatalog(tools, 1);
  equal(first.totalItems, 331);
  equal(first.totalPages, 21);
  equal(first.items.length, CATALOG_PAGE_SIZE);
  equal([first.from, first.to], [1, 16]);

  const seen: number[] = [];
  for (let page = 1; page <= first.totalPages; page += 1) {
    const current = paginateCatalog(tools, page);
    equal(current.page, page);
    equal(current.items.length, page === first.totalPages ? 11 : CATALOG_PAGE_SIZE);
    seen.push(...current.items.map((item) => item.id));
  }
  equal(seen.length, 331);
  equal(new Set(seen).size, 331);
  equal([seen[0], seen[seen.length - 1]], [1, 331]);
});

check('catalogue pagination clamps out-of-range pages and handles empty lists', () => {
  equal(paginateCatalog(tools, 0).page, 1);
  equal(paginateCatalog(tools, 999).page, 21);
  equal(paginateCatalog(tools, -4).page, 1);
  const empty = paginateCatalog([], 3);
  equal([empty.page, empty.totalPages, empty.from, empty.to, empty.items.length], [1, 1, 0, 0, 0]);
});

check('page number window stays short and keeps first, last and current pages', () => {
  const total = 21;
  for (let current = 1; current <= total; current += 1) {
    const items = getCatalogPageItems(total, current);
    const numbers = items.filter((item) => item.page !== null).map((item) => item.page as number);
    assert(numbers.length <= 7, `page ${current} shows too many page buttons`);
    assert(numbers.includes(1), `page ${current} is missing page 1`);
    assert(numbers.includes(total), `page ${current} is missing page ${total}`);
    assert(numbers.includes(current), `page ${current} is missing the current page`);
    assert(items.filter((item) => item.page === null).length <= 2, `page ${current} has too many gaps`);
    const keys = items.map((item) => item.key);
    equal(new Set(keys).size, keys.length);
  }
  equal(getCatalogPageItems(21, 1).map((item) => item.page), [1, 2, 3, 4, null, 21]);
  equal(getCatalogPageItems(21, 11).map((item) => item.page), [1, null, 10, 11, 12, null, 21]);
  equal(getCatalogPageItems(21, 21).map((item) => item.page), [1, null, 18, 19, 20, 21]);
  equal(getCatalogPageItems(7, 4).map((item) => item.page), [1, 2, 3, 4, 5, 6, 7]);
});

check('sidebar navigation registry keeps every existing destination', () => {
  const requiredPaths = [
    '/', '/tools', '/visual-finder', '/categories', '/workspace', '/workflows',
    '/file-studio', '/developer-lab', '/design-studio', '/qr-studio', '/focus', '/learning-hub',
    '/browser-utilities', '/clipboard-vault', '/favorites', '/recent', '/changelog', '/settings',
    '/contact', '/about',
  ];
  const items = SIDEBAR_SECTIONS.flatMap((section) => section.items);
  const paths = new Set(items.map((item) => item.path));
  for (const path of requiredPaths) assert(paths.has(path), `missing navigation destination ${path}`);
  const ids = items.map((item) => item.id);
  equal(new Set(ids).size, ids.length);
  equal(SIDEBAR_SECTIONS.map((section) => section.id), ['main', 'productivity', 'studios', 'account']);
});

check('primary navigation keeps the Day 1 destinations without duplicates', () => {
  const required = [
    ['Home', '/'],
    ['Dashboard', '/dashboard'],
    ['Tools', '/tools'],
    ['Workspace', '/workspace'],
    ['What\'s New', '/changelog'],
    ['Guides', '/guides'],
    ['About', '/about'],
    ['Contact', '/contact'],
  ] as const;
  equal(PRIMARY_NAV.map((item) => [item.label, item.path]), required.map(([label, path]) => [label, path]));
  equal(PRIMARY_NAV_PATHS.size, PRIMARY_NAV.length);
});

check('primary navigation active state handles nested and query routes', () => {
  assert(isPrimaryNavActive('/', '/'), 'home should be active on /');
  assert(!isPrimaryNavActive('/', '/tools'), 'home should not be active on /tools');
  assert(isPrimaryNavActive('/tools', '/tools/image-compressor'), 'tools should stay active on a tool page');
  assert(isPrimaryNavActive('/tools', '/tools?suite=image'), 'tools should stay active with a suite query');
  assert(isPrimaryNavActive('/guides', '/guides/some-guide'), 'guides should stay active on a guide page');
  assert(isPrimaryNavActive('/changelog', '/whats-new'), 'what\'s new should accept its alias');
  assert(!isPrimaryNavActive('/about', '/about-us/extra'), 'prefix matching should respect path boundaries');
});

check('footer groups keep required links, legal pages and no duplicate paths', () => {
  const all = [...EXPLORE, ...COMPANY, ...LEGAL];
  const paths = all.map((link) => link.path);
  equal(new Set(paths).size, paths.length);
  const requiredPaths = [
    '/dashboard', '/workspace', '/changelog', '/tools', '/guides', '/about', '/contact',
    '/privacy-policy', '/terms', '/cookie-policy', '/disclaimer', '/creator',
  ];
  for (const path of requiredPaths) assert(paths.includes(path), `missing footer destination ${path}`);
  for (const group of [EXPLORE, COMPANY, LEGAL]) {
    assert(group.length > 0, 'footer group should not be empty');
  }
});

check('shared result components are exported', () => {
  const names = [
    'ToolResultContainer', 'ToolResultHeader', 'ToolResultStatus', 'ToolResultPreview',
    'ToolResultActions', 'ToolResultMetadata', 'ToolResultEmptyState', 'ToolResultError',
    'ToolResultLoading', 'ToolResultFeedback', 'ToolResultCopyButton', 'ToolResultDownloadButton',
  ] as const;
  for (const name of names) {
    assert(Boolean(ToolResultComponents[name]), `missing shared result export ${name}`);
  }
});

if (failures > 0) {
  console.error(`${failures} Premium Experience check(s) failed.`);
  process.exit(1);
}
console.log('Premium Experience checks passed.');
