/**
 * Guide category check: every guide must use one of the nine public
 * categories, and each category must have at least one guide.
 * Run: npx tsx scripts/test-guide-categories.ts
 */
import { GUIDE_CATEGORIES, GUIDES } from '../src/data/guidesData';

const allowed = new Set<string>(GUIDE_CATEGORIES);
let failures = 0;
const fail = (message: string) => {
  failures += 1;
  console.error('FAIL ' + message);
};

for (const guide of GUIDES) {
  if (!allowed.has(guide.category)) {
    fail(`"${guide.slug}" uses unknown category "${guide.category}".`);
  }
}

for (const category of GUIDE_CATEGORIES) {
  const count = GUIDES.filter((guide) => guide.category === category).length;
  if (count === 0) fail(`Category "${category}" has no guides.`);
}

if (failures > 0) {
  console.error(`\n${failures} guide category check(s) failed.`);
  process.exit(1);
}

console.log(
  `PASS: ${GUIDES.length} guides use the ${GUIDE_CATEGORIES.length} agreed categories, and each category has at least one guide.`
);
