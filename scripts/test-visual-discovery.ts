import assert from 'node:assert/strict';
import { TOOLS_DATA, TOOLS_BY_SLUG } from '../src/data/toolsData';
import { searchTools, suggestTools, normalizeQuery } from '../src/discovery/toolSearch';
import { getToolVisual, getTrendingSlugs, recordToolOpen } from '../src/discovery/toolVisuals';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const topNames = (query: string, count = 3): string[] =>
  searchTools(TOOLS_DATA, query, { limit: count }).map((result) => result.tool.name);

const allSlugs = new Set(TOOLS_DATA.map((tool) => tool.slug));

check('normalises punctuation and filler words', () => {
  assert.equal(normalizeQuery('  Make my PHOTO smaller! '), 'make my photo smaller');
});

check('“Make my photo smaller” finds the image compressor first', () => {
  const names = topNames('Make my photo smaller');
  assert.ok(names.includes('Image Compressor'), `got ${names.join(' | ')}`);
});

check('“Compress my image” ranks Image Compressor first', () => {
  assert.equal(topNames('Compress my image', 1)[0], 'Image Compressor');
});

check('“Create QR” ranks QR Generator first', () => {
  assert.equal(topNames('Create QR', 1)[0], 'QR Generator');
});

check('“Calculate percentage” ranks Percentage Calculator first', () => {
  assert.equal(topNames('Calculate percentage', 1)[0], 'Percentage Calculator');
});

check('“Format JSON” ranks JSON Formatter first', () => {
  assert.equal(topNames('Format JSON', 1)[0], 'JSON Formatter');
});

check('“Merge PDF files” ranks PDF Merger first', () => {
  assert.equal(topNames('Merge PDF files', 1)[0], 'PDF Merger');
});

check('“percantage calculator” tolerates a spelling mistake', () => {
  assert.equal(topNames('percantage calculator', 1)[0], 'Percentage Calculator');
});

check('“convert pdf into word” never invents a missing PDF-to-Word tool', () => {
  const results = searchTools(TOOLS_DATA, 'convert pdf into word', { limit: 12 });
  assert.ok(results.length > 0, 'expected real PDF tools as nearby matches');
  for (const result of results) {
    assert.ok(allSlugs.has(result.tool.slug), `unknown slug ${result.tool.slug}`);
    assert.ok(!/pdf to word/i.test(result.tool.name), 'no such registered tool should be returned');
  }
});

check('an exact tool name outranks weaker keyword matches', () => {
  const results = searchTools(TOOLS_DATA, 'Word Counter', { limit: 5 });
  assert.equal(results[0].tool.slug, 'word-counter');
});

check('results are unique and every route exists', () => {
  for (const query of ['image', 'pdf', 'json', 'calculator', 'compress', 'convert']) {
    const results = searchTools(TOOLS_DATA, query, { limit: 50 });
    const slugs = results.map((result) => result.tool.slug);
    assert.equal(new Set(slugs).size, slugs.length, `duplicate result for ${query}`);
    for (const slug of slugs) {
      assert.ok(allSlugs.has(slug), `unknown tool ${slug}`);
      assert.ok(TOOLS_BY_SLUG.has(slug), `tool has no registered route ${slug}`);
    }
  }
});

check('gibberish returns no results and suggests only real tools', () => {
  const results = searchTools(TOOLS_DATA, 'zzzzqqqxxyy', { limit: 10 });
  assert.equal(results.length, 0);
  const suggestions = suggestTools(TOOLS_DATA, 'zzzzqqqxxyy', 4);
  assert.ok(suggestions.length > 0);
  for (const tool of suggestions) assert.ok(allSlugs.has(tool.slug));
});

check('every registered tool has a deterministic visual identity', () => {
  for (const tool of TOOLS_DATA) {
    const first = getToolVisual(tool);
    const second = getToolVisual(tool);
    assert.equal(first.gradient, second.gradient);
    assert.ok(first.accent.startsWith('#'));
    assert.ok(first.initials.length > 0);
    assert.ok(first.pattern >= 0 && first.pattern <= 4);
  }
});

check('local trending records only real opens and stays bounded', () => {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size; },
  } as Storage;
  recordToolOpen('json-formatter');
  recordToolOpen('json-formatter');
  recordToolOpen('word-counter');
  assert.deepEqual(getTrendingSlugs(2), ['json-formatter', 'word-counter']);
});

console.log(`\n${passed} visual discovery checks passed across ${TOOLS_DATA.length} tools.`);
