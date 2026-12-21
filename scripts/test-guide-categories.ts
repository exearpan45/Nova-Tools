/**
 * Guide category check: every guide must use one of the nine public
 * categories, and each category must have at least one guide.
 * Run: npx tsx scripts/test-guide-categories.ts
 */
import { GUIDE_CATEGORIES, GUIDES } from '../src/data/guidesData';
import { TOOLS_DATA } from '../src/data/toolsData';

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

// Every guide should lead to at least one real tool, and every contextual
// tool-to-guide or tool-to-tool link must point at a registered slug.
const guideSlugs = new Set(GUIDES.map((guide) => guide.slug));
const toolSlugs = new Set(TOOLS_DATA.map((tool) => tool.slug));
for (const guide of GUIDES) {
  if (!guide.relatedLinks.some((link) => link.path.startsWith('/tools/'))) {
    fail(`Guide "${guide.slug}" has no contextual link to a tool.`);
  }
  for (const link of guide.relatedLinks) {
    if (link.path.startsWith('/tools/') && !toolSlugs.has(link.path.slice('/tools/'.length))) {
      fail(`Guide "${guide.slug}" links to missing tool "${link.path}".`);
    }
  }
}
for (const tool of TOOLS_DATA) {
  for (const slug of tool.guideSlugs || []) {
    if (!guideSlugs.has(slug)) fail(`Tool "${tool.slug}" references missing guide "${slug}".`);
  }
  for (const slug of tool.relatedSlugs || []) {
    if (!toolSlugs.has(slug)) fail(`Tool "${tool.slug}" references missing related tool "${slug}".`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} guide category check(s) failed.`);
  process.exit(1);
}

console.log(
  `PASS: ${GUIDES.length} guides use the ${GUIDE_CATEGORIES.length} agreed categories, and each category has at least one guide.`
);
