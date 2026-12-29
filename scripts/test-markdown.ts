/**
 * Regression checks for the Markdown preview renderer used by the markdown
 * editor and readability checker.
 * Run: npx tsx scripts/test-markdown.ts
 */
import { renderMarkdown } from '../src/utils/markdown';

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

const expect = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

const count = (html: string, needle: string) => html.split(needle).length - 1;

check('renders consecutive unordered list items inside one list', () => {
  const html = renderMarkdown('- one\n- two\n- three');
  expect(/^<ul class="[^"]*list-disc[^"]*">/.test(html), 'expected a ul element, got ' + html);
  expect(count(html, '<li') === 3, 'expected 3 list items, got ' + count(html, '<li'));
  expect(html.includes('>one</li><li') && html.endsWith('three</li></ul>'), 'items should be list items: ' + html);
  expect(!html.includes('<p'), 'no paragraph should wrap the list: ' + html);
});

check('renders the first list item as a list item (regression)', () => {
  // The old regex pipeline split paragraphs first, so "- Item one" after a
  // blank line stopped being at the start of the string and stayed paragraph text.
  const html = renderMarkdown('# Title\n\n- Item one\n- Item two');
  expect(html.includes('>Item one</li>'), 'first item missing from a list item: ' + html);
  expect(html.includes('>Item two</li>'), 'second item missing from a list item: ' + html);
  expect(count(html, '<li') === 2, 'expected 2 list items');
  expect(!/<p[^>]*>[^<]*- Item one/.test(html), 'raw dash leaked into a paragraph: ' + html);
});

check('renders ordered lists with each item numbered by the browser', () => {
  const html = renderMarkdown('1. first\n2. second\n3. third');
  expect(html.startsWith('<ol class="'), 'expected an ol element, got ' + html);
  expect(count(html, '<li') === 3, 'expected 3 ordered items');
  expect(html.includes('>first</li>') && html.includes('>second</li>') && html.includes('>third</li>'), 'unexpected item text: ' + html);
  expect(!html.includes('<ul'), 'ordered list must not contain a ul');
});

check('keeps one list when blank lines sit between items', () => {
  const html = renderMarkdown('- a\n\n- b\n\n- c');
  expect(count(html, '<ul') === 1, 'expected a single list: ' + html);
  expect(count(html, '<li') === 3, 'expected 3 items: ' + html);
  expect(!html.includes('<p'), 'blank lines inside a list must not create paragraphs: ' + html);
});

check('separates a paragraph from a following list', () => {
  const html = renderMarkdown('Intro line\n\n- a\n- b\n\nOutro line');
  expect(html.includes('<p class="') && html.includes('>Intro line</p>'), 'missing intro paragraph: ' + html);
  expect(html.includes('>a</li>') && html.includes('>b</li>'), 'missing list items: ' + html);
  expect(/<\/ul><p class="[^"]*">Outro line<\/p>$/.test(html), 'outro should be a paragraph after the list: ' + html);
});

check('nests an unordered list inside its parent item', () => {
  const html = renderMarkdown('- a\n  - a1\n  - a2\n- b');
  const expected = /<ul class="[^"]*"><li[^>]*>a<ul class="[^"]*"><li[^>]*>a1<\/li><li[^>]*>a2<\/li><\/ul><\/li><li[^>]*>b<\/li><\/ul>$/;
  expect(expected.test(html), 'nested list structure was wrong: ' + html);
});

check('nests an ordered list inside an unordered item', () => {
  const html = renderMarkdown('- a\n  1. one\n  2. two\n- b');
  const expected = /<ul class="[^"]*"><li[^>]*>a<ol class="[^"]*"><li[^>]*>one<\/li><li[^>]*>two<\/li><\/ol><\/li><li[^>]*>b<\/li><\/ul>$/;
  expect(expected.test(html), 'mixed nested list structure was wrong: ' + html);
});

check('returns from a nested list to the outer list', () => {
  const html = renderMarkdown('1. one\n   - sub\n2. two');
  const expected = /<ol class="[^"]*"><li[^>]*>one<ul class="[^"]*"><li[^>]*>sub<\/li><\/ul><\/li><li[^>]*>two<\/li><\/ol>$/;
  expect(expected.test(html), 'return to outer list failed: ' + html);
});

check('renders headings, blockquotes, inline marks and paragraphs together', () => {
  const html = renderMarkdown('# Top\n\nHello **bold** and *soft* with `a*b*c`.\n\n> quoted line\n> second line\n\n## Sub\n\n### Small\n\nEnd');
  expect(html.includes('<h2 class="') && html.includes('>Top</h2>'), 'missing h2 for #: ' + html);
  expect(html.includes('>Sub</h2>'), 'missing h2 for ##: ' + html);
  expect(html.includes('<h3 class="') && html.includes('>Small</h3>'), 'missing h3: ' + html);
  expect(html.includes('<strong class="') && html.includes('>bold</strong>'), 'missing strong: ' + html);
  expect(html.includes('<em class="') && html.includes('>soft</em>'), 'missing em: ' + html);
  expect(html.includes('>a*b*c</code>'), 'code span content changed: ' + html);
  expect(html.includes('<blockquote class="') && html.includes('quoted line<br>second line</blockquote>'), 'blockquote wrong: ' + html);
  expect(html.endsWith('<p class="' + html.match(/<p class="([^"]*)"/)?.[1] + '">End</p>'), 'final paragraph missing: ' + html);
});

check('escapes raw HTML instead of rendering it', () => {
  const html = renderMarkdown('Hi <img src="x" onerror="alert(1)"><script>alert(1)</script>');
  expect(!html.includes('<img') && !html.includes('<script'), 'raw HTML leaked: ' + html);
  expect(html.includes('&lt;img src=&quot;x&quot; onerror=&quot;alert(1)&quot;&gt;'), 'img tag should be escaped text: ' + html);
  expect(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'script tag should be escaped text: ' + html);
});

check('does not format markers inside code spans', () => {
  const html = renderMarkdown('Use `**not bold**` here');
  expect(html.includes('>**not bold**</code>'), 'code span was formatted: ' + html);
  expect(!html.includes('<strong'), 'asterisks in code became bold: ' + html);
});

check('handles empty input and blank-only input', () => {
  expect(renderMarkdown('') === '', 'empty input should give empty HTML');
  expect(renderMarkdown('\n\n  \n') === '', 'blank input should give empty HTML');
});

check('handles Windows line endings and a nested list at the end of input', () => {
  const html = renderMarkdown('- a\r\n  - a1\r\n- b');
  expect(html.includes('>a1</li></ul></li><li'), 'nested list at end failed: ' + html);
  expect(html.endsWith('</ul>'), 'lists must be closed at end of input: ' + html);
});

check('closes every list when the document ends inside a nested list', () => {
  const html = renderMarkdown('- a\n  - b\n    1. c');
  expect(count(html, '<ul') === 2 && count(html, '<ol') === 1, 'expected 2 ul and 1 ol: ' + html);
  expect(count(html, '</ul>') === 2 && count(html, '</ol>') === 1, 'lists were not closed: ' + html);
  expect(count(html, '<li') === count(html, '</li>'), 'unbalanced li tags: ' + html);
});

if (failures > 0) {
  console.error(`\n${failures} markdown check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: markdown preview renders lists, nesting, inline marks and escapes HTML.');
