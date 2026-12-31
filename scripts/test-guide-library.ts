/**
 * Guide library checks: learning paths resolve to real guides, search ranking
 * is deterministic, and navigation helpers never link to missing content.
 * Run: npx tsx scripts/test-guide-library.ts
 */
import {
  LEARNING_PATHS,
  buildTableOfContents,
  categoryCounts,
  formatMinutes,
  getAdjacentGuides,
  getLearningPaths,
  getLibraryOrder,
  getRelatedGuides,
  getStarterGuides,
  readingMinutes,
  searchGuides,
  sortGuides,
} from '../src/utils/guideLibrary';
import { GUIDE_CATEGORIES, GUIDES } from '../src/data/guidesData';

let failures = 0;
let checks = 0;
function check(condition: unknown, message: string) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error('FAIL:', message);
  }
}

const slugs = new Set(GUIDES.map((guide) => guide.slug));
check(slugs.size === GUIDES.length, 'guide slugs are unique');

// Learning paths
const paths = getLearningPaths();
check(paths.length === LEARNING_PATHS.length, 'every learning path resolves with real guides');
for (const path of LEARNING_PATHS) {
  check(path.guideSlugs.length >= 3, `path "${path.id}" has at least three guides`);
  for (const slug of path.guideSlugs) check(slugs.has(slug), `path "${path.id}" references existing guide "${slug}"`);
}
for (const path of paths) {
  check(path.totalMinutes === path.guides.reduce((sum, guide) => sum + readingMinutes(guide), 0), `path "${path.id}" totals real reading minutes`);
}
check(new Set(paths.flatMap((path) => path.guides.map((guide) => guide.slug))).size >= 20, 'paths cover a broad part of the library');

// Reading time
check(readingMinutes({ readingTime: '4 min read' }) === 4, 'reading time parses minutes');
check(readingMinutes({ readingTime: 'unknown' }) === 0, 'unparseable reading time is zero');
check(formatMinutes(0) === 'Quick read', 'formatMinutes handles zero');
check(formatMinutes(75) === '1 hr 15 min read', 'formatMinutes handles hours');

// Categories
const counts = categoryCounts(GUIDES);
check(counts.length === GUIDE_CATEGORIES.length, 'one count per public category');
check(counts.every((entry) => entry.count > 0), 'every public category has at least one guide');
check(counts.reduce((sum, entry) => sum + entry.count, 0) === GUIDES.length, 'category counts sum to the library size');

// Search
check(searchGuides(GUIDES, '').length === GUIDES.length, 'empty query returns all guides');
const jsonResults = searchGuides(GUIDES, 'json');
check(jsonResults.length > 0 && jsonResults[0].title.toLowerCase().includes('json'), 'title match ranks first for "json"');
check(searchGuides(GUIDES, 'json').every((guide, index, list) => index === 0 || searchGuides(GUIDES, 'json').findIndex((g) => g.slug === guide.slug) === index), 'search results are unique');
check(searchGuides(GUIDES, 'pdf', 'PDF Tools').every((guide) => guide.category === 'PDF Tools'), 'category filter is respected');
check(searchGuides(GUIDES, 'pdf', 'Getting Started').every((guide) => guide.category === 'Getting Started'), 'category filter applies before search');
check(searchGuides(GUIDES, 'zzzz-no-such-term').length === 0, 'unmatched query returns no guides');
check(searchGuides(GUIDES, 'compress pdf').length > 0, 'multi-word query matches real guide content');
check(searchGuides(GUIDES, 'compress pdf')[0].slug === 'reduce-pdf-file-size', 'multi-word ranking prefers the PDF compression guide');
check(searchGuides(GUIDES, 'json').length === searchGuides(GUIDES, '  JSON  ').length, 'query is trimmed and case-insensitive');

// Sorting is deterministic and never mutates the source array.
const deepDives = sortGuides(GUIDES, 'longest');
check(deepDives.length === GUIDES.length && GUIDES[0].slug === 'convert-images-to-pdf', 'sorting does not mutate GUIDES');
check(readingMinutes(deepDives[0]) >= readingMinutes(deepDives[deepDives.length - 1]), 'longest-first sort is ordered');
check(sortGuides(GUIDES, 'shortest')[0].title.localeCompare(sortGuides(GUIDES, 'shortest')[0].title) === 0, 'shortest sort is stable');
check(sortGuides(GUIDES, 'az').every((guide, index, list) => index === 0 || list[index - 1].title.localeCompare(guide.title) <= 0), 'A-Z sort is alphabetical');

// Table of contents ids are unique and stable.
for (const guide of GUIDES) {
  const toc = buildTableOfContents(guide);
  check(toc.length === guide.sections.length, `TOC covers every section of "${guide.slug}"`);
  check(new Set(toc.map((item) => item.id)).size === toc.length, `TOC ids are unique in "${guide.slug}"`);
  check(toc.every((item) => item.id.startsWith('section-')), `TOC ids are prefixed in "${guide.slug}"`);
}

// Related guides
for (const guide of GUIDES) {
  const related = getRelatedGuides(guide);
  check(related.length <= 3, `related guides stay capped for "${guide.slug}"`);
  check(related.every((item) => item.slug !== guide.slug), `related guides exclude the current guide for "${guide.slug}"`);
  check(related.every((item) => slugs.has(item.slug)), `related guides exist for "${guide.slug}"`);
}

// Adjacent navigation follows the category-ordered library and never escapes it.
const ordered = getLibraryOrder();
check(ordered.length === GUIDES.length, 'library order keeps every guide');
check(ordered.every((guide, index) => index === 0 || (GUIDE_CATEGORIES.indexOf(ordered[index - 1].category as any) <= GUIDE_CATEGORIES.indexOf(guide.category as any))), 'library order groups by category order');
const first = getAdjacentGuides(ordered[0].slug);
check(first.previous === null && first.next?.slug === ordered[1].slug, 'first guide has no previous');
const last = getAdjacentGuides(ordered[ordered.length - 1].slug);
check(last.next === null && last.previous?.slug === ordered[ordered.length - 2].slug, 'last guide has no next');
const middle = getAdjacentGuides(ordered[5].slug);
check(middle.previous?.slug === ordered[4].slug && middle.next?.slug === ordered[6].slug, 'middle guide has both neighbours');
check(getAdjacentGuides('missing-guide').previous === null && getAdjacentGuides('missing-guide').next === null, 'unknown guide has no neighbours');

// Starter picks come from distinct real categories.
const starters = getStarterGuides();
check(starters.length === 3, 'three starter guides are picked');
check(new Set(starters.map((guide) => guide.category)).size === starters.length, 'starter guides come from distinct categories');

if (failures) {
  console.error(`\n${failures} of ${checks} guide library check(s) failed.`);
  process.exit(1);
}
console.log(`PASS: ${checks} guide library checks passed.`);
