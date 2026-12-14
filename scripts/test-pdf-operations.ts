/**
 * PDF operation checks: split plans and page-range parsing.
 * Run: npx tsx scripts/test-pdf-operations.ts
 */
import { buildSplitGroups } from '../src/utils/pdfSplitPlan';
import { parsePdfPageRanges } from '../src/utils/pdfPageRanges';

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

check('splitter combines 3 selected pages into one file', () => {
  equal(buildSplitGroups([0, 2, 4], false), [{ name: 'selected-pages.pdf', indices: [0, 2, 4] }]);
});

check('splitter creates one file per page in separate mode', () => {
  equal(buildSplitGroups([1, 4], true), [
    { name: 'page-2.pdf', indices: [1] },
    { name: 'page-5.pdf', indices: [4] },
  ]);
});

check('splitter rejects an empty selection', () => {
  let threw = false;
  try {
    buildSplitGroups([], false);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error('empty selection should throw');
});

check('deleter ranges expand to sorted zero-based pages', () => {
  equal(parsePdfPageRanges('1, 3-4', 5), [0, 2, 3]);
});

check('deleter ranges reject an out-of-range page', () => {
  let threw = false;
  try {
    parsePdfPageRanges('1, 9', 5);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error('out-of-range page should throw');
});

if (failures > 0) {
  console.error(`\n${failures} PDF operation check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: PDF split plans and page selections behave as expected.');
