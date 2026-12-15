import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { NOVA_KIT_TOOLS } from '../src/data/novaKitToolsData';
import { TOOLS_DATA } from '../src/data/toolsData';
import { KIT_SPECS, NovaKitTools } from '../src/tools/novaKitTools';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

console.log('NOVA Workshop tool tests');

const registry = TOOLS_DATA.filter((tool) => tool.suite === 'kit');
ok(`registry has all ${NOVA_KIT_TOOLS.length} Workshop tools`, registry.length === NOVA_KIT_TOOLS.length);
ok('every Workshop tool has exactly one handler', registry.every((tool) => Boolean(KIT_SPECS[tool.slug])));
ok('no handler is orphaned', Object.keys(KIT_SPECS).every((slug) => registry.some((tool) => tool.slug === slug)));
ok('all ids and slugs are unique', new Set(registry.map((tool) => tool.id)).size === registry.length && new Set(registry.map((tool) => tool.slug)).size === registry.length);
ok('every tool has usable guide metadata', registry.every((tool) => tool.description.length >= 18 && (tool.howToUse?.length ?? 0) >= 2 && Boolean(tool.example) && Boolean(tool.privacyInfo)));

for (const [slug, spec] of Object.entries(KIT_SPECS)) {
  assert.ok(spec.fields.length > 0, `${slug} needs at least one field.`);
  const keys = spec.fields.map((field) => field.key);
  assert.equal(new Set(keys).size, keys.length, `${slug} has duplicate field keys.`);
}

const run = (slug: string, overrides: Record<string, string> = {}): string => {
  const spec = KIT_SPECS[slug];
  assert.ok(spec, `Missing spec for ${slug}`);
  const values = Object.fromEntries(spec.fields.map((field) => [field.key, field.value ?? '']));
  const output = spec.compute({ ...values, ...overrides });
  const text = typeof output === 'string' ? output : output.value;
  if (typeof output !== 'string' && output.error) assert.fail(`${slug} returned an error: ${output.value}`);
  return text;
};

// Text
assert.equal(run('camel-case-converter', { text: 'user profile_name' }), 'userProfileName');
assert.equal(run('snake-case-converter', { text: 'User ProfileName' }), 'user_profile_name');
assert.equal(run('kebab-case-converter', { text: 'Main CardTitle' }), 'main-card-title');
assert.equal(run('pascal-case-converter', { text: 'user profile card' }), 'UserProfileCard');
assert.equal(run('constant-case-converter', { text: 'api base url' }), 'API_BASE_URL');
assert.equal(run('reverse-lines', { text: 'a\nb\nc' }), 'c\nb\na');
assert.equal(run('remove-line-breaks', { text: 'a\nb\n\nc' }), 'a b c');
assert.ok(run('sort-lines-by-length', { text: 'ccc\nbb\na' }).startsWith('a\nbb\nccc'));
assert.ok(run('extract-numbers', { text: 'a 3 and 249.50' }).includes('Sum: 252.5'));
assert.ok(run('extract-hashtags', { text: '#NOVA #tools #NOVA' }).startsWith('#nova\n#tools'));
assert.ok(run('duplicate-word-remover', { text: 'This is is a test test.' }).startsWith('This is a test.'));
assert.ok(run('vowel-consonant-counter', { text: 'NOVA' }).includes('Vowels: 2'));
assert.ok(run('palindrome-checker', { text: 'Never odd or even' }).startsWith('Palindrome'));
assert.equal(run('nato-alphabet-converter', { text: 'NOVA 7' }), 'November Oscar Victor Alfa Seven');
assert.equal(run('tabs-to-spaces', { text: 'a\tb', width: '4' }), 'a    b');
assert.ok(run('text-to-json-array', { text: 'red\n"green"' }).includes('"red"'));
assert.equal(run('emoji-remover', { text: 'Great 🎉 work 🚀', tidy: 'true' }), 'Great work');
assert.equal(run('leetspeak-converter', { text: 'elite', direction: 'to', strength: 'basic' }), '3l173');
ok('text tools return correct output', true);

// Encodings and developer helpers
assert.equal(run('base32-encoder', { text: 'NOVA' }), 'JZHVMQI=');
assert.equal(run('base32-decoder', { text: 'JZHVMQI=' }), 'NOVA');
assert.equal(run('base58-encoder', { text: 'NOVA' }), '316gbA');
assert.equal(run('base58-decoder', { text: '316gbA' }), 'NOVA');
assert.equal(run('unicode-escape-converter', { text: 'café', direction: 'encode' }), 'caf\\u00e9');
assert.equal(run('unicode-escape-converter', { text: 'caf\\u00e9', direction: 'decode' }), 'café');
assert.equal(run('regex-escape', { text: 'a.b*c' }), 'a\\.b\\*c');
assert.equal(run('tsv-to-csv', { text: 'a\tb\n1\t2' }), 'a,b\n1,2');
assert.ok(run('csv-to-markdown-table', { text: 'name,qty\nPen,2' }).includes('| Pen | 2 |'));
assert.equal(run('html-minifier', { text: '<!-- x -->\n<div>\n  <p>Hi</p>\n</div>' }).split('\n\n')[0], '<div><p>Hi</p></div>');
assert.ok(run('cron-expression-helper', { text: '*/15 9-17 * * 1-5' }).includes('Next runs'));
assert.equal(run('cron-expression-helper', { text: '* * * * *' }).split('\n').filter((line) => line.startsWith('•')).length, 5);
assert.ok(run('css-specificity-calculator', { text: '#app .card a:hover' }).includes('(1, 2, 1)'));
assert.ok(run('mime-type-lookup', { text: 'webp' }).startsWith('.webp → image/webp'));
assert.ok(run('json-escape-unescape', { text: 'a"b', direction: 'escape' }).includes('\\"'));
assert.equal(run('json-escape-unescape', { text: 'a\\"b', direction: 'unescape' }), 'a"b');
assert.equal(run('query-string-to-json', { text: '?a=1&a=2' }), '{\n  "a": [\n    "1",\n    "2"\n  ]\n}');
assert.equal(run('json-to-query-string', { text: '{"q":"nova tools"}' }).split('\n')[0], 'q=nova+tools');
assert.ok(run('json-to-markdown-table', { text: '[{"a":1,"b":"x|y"}]' }).includes('x\\|y'));
assert.equal(run('json-to-xml', { text: '{"name":"NOVA"}', root: 'root' }), '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <name>NOVA</name>\n</root>');
assert.equal(run('xml-to-json', { text: '<a id="1"><b>x</b></a>' }), '{\n  "a": {\n    "@id": "1",\n    "b": "x"\n  }\n}');
assert.ok(run('svg-to-data-uri', { text: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }).startsWith('data:image/svg+xml,'));
ok('encoding and developer tools return correct output', true);

// Colour, design and time
assert.equal(run('rgb-to-hex', { r: '118', g: '87', b: '255' }).split('\n')[0], '#7657FF');
assert.ok(run('hex-to-hsl', { text: '#7657FF' }).includes('hsl(251, 100%, 67%)'));
assert.ok(run('wcag-contrast-checker', { foreground: '#000000', background: '#FFFFFF' }).startsWith('Contrast ratio: 21.00:1'));
assert.ok(run('color-shades-generator', { text: '#7657FF' }).split('\n').length === 11);
assert.equal(run('px-to-rem-converter', { value: '24', root: '16' }), '1.5rem');
assert.equal(run('px-to-rem-converter', { value: '1.5', root: '16', direction: 'rem-to-px' }), '24px');
assert.ok(run('aspect-ratio-calculator', { width: '1920', height: '1080' }).startsWith('Ratio: 16:9'));
assert.ok(run('date-add-days', { date: '2026-01-01', days: '30' }).startsWith('Result: 2026-01-31'));
assert.ok(run('week-number-calculator', { date: '2026-01-01' }).includes('ISO week: 1'));
assert.ok(run('leap-year-checker', { year: '2024' }).startsWith('2024 is a leap year'));
assert.ok(run('leap-year-checker', { year: '2100' }).startsWith('2100 is not a leap year'));
assert.ok(run('day-of-week-finder', { date: '2026-12-25' }).includes('Friday'));
assert.ok(run('timezone-converter', { when: '2026-01-15T10:00', from: 'Asia/Kolkata', to: 'Europe/London' }).includes('Difference: -5.5 hours'));
ok('colour and time tools return correct output', true);

// Calculators and security
assert.ok(run('tip-calculator', { bill: '2000', tip: '10', people: '4' }).includes('Each person: 550'));
assert.ok(run('cagr-calculator', { start: '100', end: '200', years: '10' }).startsWith('CAGR: 7.177%'));
assert.ok(run('roi-calculator', { cost: '10000', value: '12500' }).startsWith('ROI: 25%'));
assert.ok(run('break-even-calculator', { fixed: '50000', price: '500', variable: '300' }).startsWith('Break-even units: 250'));
assert.ok(run('inflation-calculator', { amount: '100', rate: '6', years: '10' }).includes('179.08'));
assert.ok(run('overtime-pay-calculator', { rate: '200', regular: '40', overtime: '5', multiplier: '1.5' }).includes('Total pay: 9,500'));
assert.ok(run('salary-to-hourly-calculator', { salary: '1200000', hours: '40', weeks: '52' }).includes('Hourly: 576.92'));
assert.ok(run('savings-goal-calculator', { goal: '100000', current: '20000', monthly: '5000', rate: '0' }).includes('16 months'));
assert.ok(run('standard-deviation-calculator', { text: '2, 4, 4, 4, 5, 5, 7, 9' }).includes('Standard deviation: 2'));
assert.ok(run('pace-calculator', { distance: '5', hours: '0', minutes: '25', seconds: '0' }).startsWith('Pace: 5:00 per km'));
assert.ok(run('electricity-cost-calculator', { watts: '1500', hours: '2', days: '30', rate: '8' }).includes('90 kWh'));
assert.ok(run('card-number-validator', { text: '4242 4242 4242 4242' }).startsWith('Luhn checksum: Valid'));
assert.ok(run('card-number-validator', { text: '4242 4242 4242 4241' }).startsWith('Luhn checksum: Invalid'));
assert.ok(run('iban-validator', { text: 'GB82 WEST 1234 5698 7654 32' }).includes('Result: Valid IBAN'));
assert.ok(run('iban-validator', { text: 'GB82 WEST 1234 5698 7654 31' }).includes('Result: Not a valid IBAN'));
assert.ok(run('email-validator', { text: 'hello@nova.tools' }).startsWith('Valid email syntax'));
assert.ok(run('email-validator', { text: 'hello@nova' }).startsWith('Invalid email syntax'));
assert.ok(run('seo-meta-length-checker', { title: 'NOVA Tools', description: 'Free tools.' }).includes('Title: 10 / 60 characters'));
assert.ok(run('hreflang-generator', { base: 'https://example.com/page', languages: 'en, hi' }).includes('hreflang="x-default"'));
assert.ok(run('passphrase-generator', { words: '5' }).split('\n')[0].split('-').length >= 5);
ok('calculator and security tools return correct output', true);

// Invalid input must fail with a message, not crash.
for (const slug of ['cagr-calculator', 'tip-calculator', 'date-add-days', 'standard-deviation-calculator', 'iban-validator']) {
  const spec = KIT_SPECS[slug];
  const values = Object.fromEntries(spec.fields.map((field) => [field.key, '']));
  assert.throws(() => spec.compute(values), `${slug} should reject empty input.`);
}
ok('empty input is rejected before a result is shown', true);

// Render every tool on the server; results run only in the browser.
let rendered = 0;
for (const tool of registry) {
  const html = renderToString(React.createElement(NovaKitTools, { toolSlug: tool.slug }));
  assert.ok(html.length > 200, `Tool ${tool.slug} rendered no usable markup.`);
  assert.ok(!html.includes('has no handler'), `Tool ${tool.slug} has no handler.`);
  rendered += 1;
}
ok(`all ${rendered} Workshop tools render`, true);

console.log(`NOVA Workshop tests passed: ${checks} checks, ${registry.length} tools.`);
