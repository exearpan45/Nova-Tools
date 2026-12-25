import assert from 'node:assert/strict';
import { TOOLS_DATA, TOOLS_BY_SLUG } from '../src/data/toolsData';
import { DEFAULT_WORKFLOWS } from '../src/data/workflowsData';
import { SUITE_LIST } from '../src/data/suitesData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../src/data/categoryLandingPages';
import { GUIDE_CATALOG } from '../src/data/guideCatalog.generated';
import { PRIMARY_NAV, SIDEBAR_SECTIONS } from '../src/config/navigation';
import {
  getMeaningfulTokens, normalizeQuery, searchTools, suggestTools,
} from '../src/discovery/toolSearch';
import {
  getAllSearchEntries, getDestinationEntries, getPopularToolEntries, getSearchScopeLabel,
  searchGlobal, suggestGlobal, suggestSearchQueries,
} from '../src/discovery/globalSearch';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const tools = TOOLS_DATA;
const workflows = DEFAULT_WORKFLOWS;
const toolByName = (name: string) => {
  const tool = tools.find((item) => item.name === name);
  assert.ok(tool, `Missing test tool "${name}"`);
  return tool;
};
const suitePath = (suiteId: string) => SUITE_LANDING_PAGES.find((page) => page.suite === suiteId)?.path || `/tools?suite=${suiteId}`;
const allEntries = getAllSearchEntries(tools, workflows);
const allPaths = new Set(allEntries.map((entry) => entry.path));

check('every registered tool is found by its exact name, with itself first', () => {
  const misses = tools.filter((tool) => searchTools(tools, tool.name, { limit: 5 })[0]?.tool.slug !== tool.slug);
  assert.deepEqual(misses.map((tool) => tool.slug), [], 'exact name misses');
});

check('every registered tool is discoverable by a partial name token', () => {
  const misses: string[] = [];
  for (const tool of tools) {
    const tokens = getMeaningfulTokens(tool.name).filter((token) => token.length >= 3);
    const token = tokens[0] || normalizeQuery(tool.name);
    if (!token) continue;
    const found = new Set(searchTools(tools, token, { limit: 500 }).map((result) => result.tool.slug));
    if (!found.has(tool.slug)) misses.push(`${tool.slug}[${token}]`);
  }
  assert.deepEqual(misses, [], 'partial name misses');
});

check('every tool is discoverable through its registered keywords', () => {
  const misses: string[] = [];
  for (const tool of tools) {
    const keyword = (tool.keywords || [])
      .map((value) => value.trim())
      .filter((value) => value.length >= 3 && getMeaningfulTokens(value).length > 0)[0];
    if (!keyword) continue;
    const found = new Set(searchTools(tools, keyword, { limit: 500 }).map((result) => result.tool.slug));
    if (!found.has(tool.slug)) misses.push(`${tool.slug}[${keyword}]`);
  }
  assert.deepEqual(misses, [], 'keyword misses');
});

check('every tool is discoverable through a distinctive description word', () => {
  const misses: string[] = [];
  for (const tool of tools) {
    const word = (tool.description || '')
      .split(/[^A-Za-z0-9+#]+/)
      .map((value) => value.trim())
      .filter((value) => value.length >= 7 && getMeaningfulTokens(value).length > 0)[0];
    if (!word) continue;
    const found = new Set(searchTools(tools, word, { limit: 500 }).map((result) => result.tool.slug));
    if (!found.has(tool.slug)) misses.push(`${tool.slug}[${word}]`);
  }
  assert.deepEqual(misses, [], 'description misses');
});

check('every tool with synonyms or aliases is discoverable through those aliases', () => {
  const misses: string[] = [];
  for (const tool of tools) {
    const extras = [...(tool.synonyms || []), ...(tool.aliases || [])]
      .map((value) => value.trim())
      .filter((value) => value.length >= 3 && getMeaningfulTokens(value).length > 0);
    if (!extras.length) continue;
    const alias = extras[0];
    const found = new Set(searchTools(tools, alias, { limit: 500 }).map((result) => result.tool.slug));
    if (!found.has(tool.slug)) misses.push(`${tool.slug}[${alias}]`);
  }
  assert.deepEqual(misses, [], 'alias misses');
});

check('searching every active suite name finds every tool in that suite', () => {
  const failures: string[] = [];
  for (const suite of SUITE_LIST) {
    const inSuite = tools.filter((tool) => tool.suite === suite.id);
    if (!inSuite.length) continue;
    const found = new Set(searchTools(tools, suite.name, { limit: 500 }).map((result) => result.tool.slug));
    const missing = inSuite.filter((tool) => !found.has(tool.slug));
    if (missing.length) failures.push(`${suite.id}: ${missing.map((tool) => tool.slug).join(',')}`);
  }
  assert.deepEqual(failures, [], 'suite coverage failures');
});

check('suite category scopes return only that suite and include all of its tools', () => {
  for (const suite of SUITE_LIST) {
    const inSuite = tools.filter((tool) => tool.suite === suite.id);
    if (!inSuite.length) continue;
    const scoped = searchGlobal(tools, workflows, suite.name, { scope: suite.id, limit: 400 });
    assert.ok(scoped.every((result) => result.kind === 'tool' && result.suite === suite.id), `${suite.id} leaked another category`);
    const found = new Set(scoped.map((result) => result.toolSlug));
    for (const tool of inSuite) assert.ok(found.has(tool.slug), `${suite.name} scope missing ${tool.slug}`);
  }
});

check('partial names, keywords, descriptions and task phrases rank real matches first', () => {
  const cases: Array<[string, string]> = [
    ['compress', 'image-compressor'],
    ['json val', 'json-validator'],
    ['merge pdf files', 'pdf-merger'],
    ['Make my photo smaller', 'image-compressor'],
    ['beautify json', 'json-formatter'],
    ['shrink photo', 'image-compressor'],
    ['word count', 'word-counter'],
    ['create QR', 'qr-generator'],
    ['calculate percentage', 'percentage-calculator'],
    ['combine documents', 'pdf-merger'],
  ];
  for (const [query, expectedSlug] of cases) {
    const names = searchTools(tools, query, { limit: 6 }).map((result) => result.tool.slug);
    assert.ok(names.includes(expectedSlug), `"${query}" did not include ${expectedSlug}; got ${names.slice(0, 5).join(', ')}`);
  }
  assert.equal(searchTools(tools, 'Word Counter', { limit: 1 })[0]?.tool.slug, 'word-counter');
  assert.equal(searchTools(tools, 'Format JSON', { limit: 1 })[0]?.tool.slug, 'json-formatter');
});

check('reasonable typos are tolerated without inventing tools', () => {
  const typoQueries = ['percantage calculator', 'json formater', 'passwrod generator', 'image compresor'];
  for (const query of typoQueries) {
    const top = searchTools(tools, query, { limit: 3 })[0];
    assert.ok(top, `No result for typo "${query}"`);
    assert.ok(TOOLS_BY_SLUG.has(top.tool.slug), `Unknown slug for "${query}"`);
  }
  assert.equal(searchTools(tools, 'percantage calculator', { limit: 1 })[0]?.tool?.name, 'Percentage Calculator');
});

check('tool search results are unique, bounded by the registry and use canonical routes', () => {
  for (const query of ['image', 'pdf', 'json', 'calculator', 'compress', 'convert', 'a']) {
    const results = searchTools(tools, query, { limit: 500 });
    const slugs = results.map((result) => result.tool.slug);
    assert.equal(new Set(slugs).size, slugs.length, `duplicate tool results for ${query}`);
    for (const result of results) {
      assert.ok(TOOLS_BY_SLUG.has(result.tool.slug), `unknown tool ${result.tool.slug}`);
      assert.equal(result.tool.suite, TOOLS_BY_SLUG.get(result.tool.slug)?.suite, `tool suite mismatch for ${result.tool.slug}`);
    }
  }
});

check('unified search covers all tools, studios, suites, category hubs, workflows, guides and navigation', () => {
  assert.equal(allPaths.size, allEntries.length, 'duplicate destinations or tool paths');
  assert.equal(allEntries.length, tools.length + getDestinationEntries(tools, workflows).length);
  const destinations = getDestinationEntries(tools, workflows);
  assert.equal(new Set(destinations.map((entry) => entry.id)).size, destinations.length, 'duplicate destination ids');
  assert.equal(new Set(destinations.map((entry) => entry.path)).size, destinations.length, 'duplicate destination paths');

  // Every registered tool entry points to its canonical tool route.
  for (const tool of tools) {
    const entry = allEntries.find((item) => item.id === `tool-${tool.slug}`);
    assert.ok(entry, `No unified entry for tool ${tool.slug}`);
    assert.equal(entry.kind, 'tool');
    assert.equal(entry.path, `/tools/${tool.slug}`);
    assert.equal(entry.badge, suiteDisplayName(tool.suite));
    assert.equal(entry.title, tool.name);
  }

  // Every active suite has its real landing route.
  for (const suite of SUITE_LIST) {
    if (!tools.some((tool) => tool.suite === suite.id)) continue;
    const entry = destinations.find((item) => item.kind === 'suite' && item.suite === suite.id);
    assert.ok(entry, `No suite entry for ${suite.id}`);
    assert.equal(entry.path, suitePath(suite.id));
  }

  // Category landing hubs, workflows and guides use their real routes.
  for (const hub of CATEGORY_LANDING_PAGES) {
    const entry = destinations.find((item) => item.path === hub.path);
    assert.ok(entry, `Missing category hub ${hub.path}`);
    assert.equal(entry.title, hub.name);
  }
  for (const workflow of workflows) {
    const path = `/workflows?workflow=${encodeURIComponent(workflow.id)}`;
    const entry = destinations.find((item) => item.path === path);
    assert.ok(entry, `Missing workflow ${workflow.id}`);
    assert.equal(entry.kind, 'workflow');
    assert.ok(entry.keywords?.includes(workflow.title));
  }
  for (const guide of GUIDE_CATALOG) {
    const entry = destinations.find((item) => item.path === `/guides/${guide.slug}`);
    assert.ok(entry, `Missing guide ${guide.slug}`);
    assert.equal(entry.kind, 'guide');
  }

  // Every primary and sidebar navigation item is included.
  const navPaths = [...PRIMARY_NAV, ...SIDEBAR_SECTIONS.flatMap((section) => section.items)].map((item) => item.path);
  const destinationPaths = new Set(destinations.map((entry) => entry.path));
  for (const path of navPaths) assert.ok(destinationPaths.has(path), `Navigation destination missing from search: ${path}`);

  // Key studios and hubs exist with the paths used by the app router.
  const requiredPaths = [
    '/', '/workspace', '/clipboard-vault', '/file-studio', '/developer-lab', '/design-studio',
    '/qr-studio', '/focus', '/learning-hub', '/browser-utilities', '/workflows', '/visual-finder',
    '/categories', '/guides', '/tools', '/dashboard', '/favorites', '/recent', '/settings',
    '/changelog', '/about', '/creator', '/contact', '/privacy-policy', '/terms', '/cookie-policy', '/disclaimer',
  ];
  for (const path of requiredPaths) assert.ok(destinationPaths.has(path), `Required destination missing: ${path}`);
});

check('studios, hubs, suites, workflows and guides open their correct destinations from search', () => {
  const cases: Array<[string, string]> = [
    ['File Studio', '/file-studio'],
    ['Developer Lab', '/developer-lab'],
    ['Design Studio', '/design-studio'],
    ['QR Studio', '/qr-studio'],
    ['Focus Studio', '/focus'],
    ['Learning Hub', '/learning-hub'],
    ['Browser Utilities', '/browser-utilities'],
    ['NOVA Flow', '/workflows'],
    ['Visual Finder', '/visual-finder'],
    ['Snippets Vault', '/clipboard-vault'],
    ['Workspace', '/workspace'],
    ['What\'s New', '/changelog'],
    ['Help & Contact', '/contact'],
  ];
  for (const [query, expectedPath] of cases) {
    const top = searchGlobal(tools, workflows, query, { limit: 3 })[0];
    assert.ok(top, `No result for ${query}`);
    assert.equal(top.path, expectedPath, `"${query}" top result was ${top.kind}:${top.path}`);
  }

  for (const suite of SUITE_LIST) {
    if (!tools.some((tool) => tool.suite === suite.id)) continue;
    const top = searchGlobal(tools, workflows, suite.name, { limit: 3 })[0];
    assert.equal(top?.path, suitePath(suite.id), `Suite "${suite.name}" did not open its landing page`);
  }
  for (const hub of CATEGORY_LANDING_PAGES) {
    const top = searchGlobal(tools, workflows, hub.name, { limit: 3 })[0];
    assert.equal(top?.path, hub.path, `Category hub "${hub.name}" did not open ${hub.path}`);
  }
  for (const workflow of workflows) {
    const expected = `/workflows?workflow=${encodeURIComponent(workflow.id)}`;
    const top = searchGlobal(tools, workflows, workflow.title, { limit: 5 })[0];
    assert.equal(top?.kind, 'workflow', `Workflow "${workflow.title}" was not first`);
    assert.equal(top?.path, expected);
  }
  for (const guide of GUIDE_CATALOG) {
    const expected = `/guides/${guide.slug}`;
    const results = searchGlobal(tools, workflows, guide.title, { limit: 10 });
    assert.ok(
      results.some((result) => result.kind === 'guide' && result.path === expected),
      `Guide "${guide.title}" was not discoverable`,
    );
  }
});

check('the "Studios & Hubs" scope searches destinations only and scoped results stay in scope', () => {
  const studios = searchGlobal(tools, workflows, 'File Studio', { scope: 'studios', limit: 20 });
  assert.ok(studios.length > 0);
  assert.ok(studios.every((result) => result.kind !== 'tool'), 'studios scope returned tools');
  assert.equal(studios[0].path, '/file-studio');

  const imageScope = searchGlobal(tools, workflows, 'image', { scope: 'image', limit: 200 });
  assert.ok(imageScope.length > 0);
  assert.ok(imageScope.every((result) => result.kind === 'tool' && result.suite === 'image'));
  assert.equal(getSearchScopeLabel('image'), 'Image Studio');
  assert.equal(getSearchScopeLabel('all'), 'All');
  assert.equal(getSearchScopeLabel('studios'), 'Studios & Hubs');
});

check('empty searches show only real popular and featured tools', () => {
  assert.deepEqual(searchTools(tools, '   '), []);
  assert.deepEqual(searchGlobal(tools, workflows, ''), []);
  const popular = getPopularToolEntries(tools, 'all', 8);
  assert.equal(popular.length, 8);
  assert.ok(popular.every((entry) => TOOLS_BY_SLUG.has(entry.toolSlug || '')));
  const featured = tools.filter((tool) => tool.featured);
  if (featured.length) {
    assert.ok(popular.slice(0, Math.min(featured.length, 8)).every((entry) => entry.kind === 'tool' && TOOLS_BY_SLUG.get(entry.toolSlug || '')?.featured));
  }
  const imagePopular = getPopularToolEntries(tools, 'image', 20);
  assert.ok(imagePopular.length > 0);
  assert.ok(imagePopular.every((entry) => entry.suite === 'image'));
});

check('unmatched queries return no fake results and offer real suggestions', () => {
  const gibberish = 'zzzzqqqxxyy';
  assert.deepEqual(searchTools(tools, gibberish, { limit: 10 }), []);
  assert.deepEqual(searchGlobal(tools, workflows, gibberish, { limit: 10 }), []);

  const suggestions = suggestGlobal(tools, workflows, gibberish, { limit: 4 });
  assert.ok(suggestions.length > 0);
  for (const item of suggestions) {
    assert.ok(allPaths.has(item.path), `Suggestion path does not exist: ${item.path}`);
  }
  const toolSuggestions = suggestTools(tools, gibberish, 4);
  assert.equal(toolSuggestions.length, 4);
  for (const tool of toolSuggestions) assert.ok(TOOLS_BY_SLUG.has(tool.slug));

  const suggestedQueries = suggestSearchQueries(tools, 'percantage', 4);
  assert.ok(suggestedQueries.includes('Percentage Calculator'));
  const fallbackQueries = suggestSearchQueries(tools, gibberish, 4);
  assert.ok(fallbackQueries.length > 0);
  const realNames = new Set([...tools.map((tool) => tool.name), ...SUITE_LIST.map((suite) => suite.name)]);
  for (const query of fallbackQueries) assert.ok(realNames.has(query), `Fake suggested query: ${query}`);
});

check('unmatched typo suggestions stay unique and relevant', () => {
  const results = searchGlobal(tools, workflows, 'json formater', { limit: 10 });
  assert.ok(results.length > 0);
  assert.equal(results[0].title, 'JSON Formatter');
  const ids = results.map((result) => result.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate unified results');
  const directHit = searchGlobal(tools, workflows, 'recieve password', { limit: 10 });
  assert.ok(directHit.every((result) => allPaths.has(result.path)));
});

check('unified results never contain duplicate ids or paths across broad queries', () => {
  for (const query of ['image', 'pdf', 'json', 'tool', 'studio', 'guide', 'workflow', 'convert', 'compress']) {
    const results = searchGlobal(tools, workflows, query, { limit: 800 });
    const ids = results.map((result) => result.id);
    const paths = results.map((result) => result.path);
    assert.equal(new Set(ids).size, ids.length, `duplicate id for ${query}`);
    assert.equal(new Set(paths).size, paths.length, `duplicate path for ${query}`);
    assert.ok(results.length > 0, `no results for ${query}`);
  }
});

// Helper kept below the checks for readability.
function suiteDisplayName(suiteId: string): string {
  const suite = SUITE_LIST.find((item) => item.id === suiteId);
  if (!suite) throw new Error(`Unknown suite ${suiteId}`);
  return suite.name;
}

console.log(`\n${passed} Search 2.0 checks passed across ${tools.length} tools, ${allEntries.length - tools.length} destinations and ${workflows.length} workflows.`);
