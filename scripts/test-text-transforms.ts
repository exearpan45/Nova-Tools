/**
 * Text transform checks: title case, reverse, slug, dedupe, sort, replace, clean.
 * Run: npx tsx scripts/test-text-transforms.ts
 */
import { cleanText, dedupeLines, replaceText, reverseText, slugify, sortLines, titleCase } from '../src/utils/textTransforms';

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

check('title case keeps apostrophes inside words', () => {
  equal(titleCase("don't STOP the ROCK 'n' roll"), "Don't Stop The Rock 'n' Roll");
});

check('reverse keeps emoji and accents intact', () => {
  equal(reverseText('aé😀b'), 'b😀éa');
});

check('slug removes accents and punctuation', () => {
  equal(slugify('  Café déjà vu: 100% ready!  '), 'cafe-deja-vu-100-ready');
});

check('dedupe removes repeats and reports the count', () => {
  equal(dedupeLines('a\nb\na\nc\nb'), { text: 'a\nb\nc', kept: 3, removed: 2 });
});

check('dedupe can ignore case, trim and drop empty lines', () => {
  equal(dedupeLines('One\n one \n\nTwo', { ignoreCase: true, trim: true, dropEmpty: true }), { text: 'One\nTwo', kept: 2, removed: 2 });
});

check('sort A to Z ignores case and drops empty lines', () => {
  equal(sortLines('banana\n\nApple\ncherry', 'asc', { dropEmpty: true }), { text: 'Apple\nbanana\ncherry', count: 3 });
});

check('sort by length breaks ties alphabetically', () => {
  equal(sortLines('bbb\naa\ncc\nz', 'length').text, 'z\naa\ncc\nbbb');
});

check('shuffle keeps every line exactly once', () => {
  const source = 'a\nb\nc\nd\ne';
  const result = sortLines(source, 'shuffle');
  equal(result.count, 5);
  equal(result.text.split('\n').sort().join(''), 'abcde');
});

check('replace counts plain matches', () => {
  equal(replaceText('cat cat dog', 'cat', 'fox'), { text: 'fox fox dog', matches: 2, error: null });
});

check('replace can ignore case', () => {
  equal(replaceText('Cat cat CAT', 'cat', 'fox', { caseInsensitive: true }), { text: 'fox fox fox', matches: 3, error: null });
});

check('replace reports an invalid regular expression', () => {
  const result = replaceText('abc', '([', 'x', { regex: true });
  equal(result.text, 'abc');
  if (!result.error || !result.error.includes('not valid')) throw new Error('expected a clear regex error');
});

check('replace supports regex groups', () => {
  equal(replaceText('2026-12-14', '(\\d{4})-(\\d{2})-(\\d{2})', '$3/$2/$1', { regex: true }).text, '14/12/2026');
});

check('clean text strips tags, scripts and decodes entities', () => {
  equal(cleanText('<p>Hello&nbsp;<b>world</b> &amp; all</p><script>bad()</script>'), 'Hello world & all');
});

check('clean text normalises smart quotes and dashes', () => {
  equal(cleanText('“Hi” — it’s fine'), '"Hi" - it\'s fine');
});

if (failures > 0) {
  console.error(`\n${failures} text transform check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: text transforms behave as expected.');
