/**
 * Automated SEO registry checks for NOVA Tools.
 *
 * Runs on the TypeScript registry and the committed sitemap, so it needs no
 * build output. Covers route completeness, sitemap validity, canonical
 * consistency, unique metadata, tool-page content depth and uniqueness,
 * structured data, robots rules and route normalisation.
 *
 * Run: npx tsx scripts/test-seo-registry.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TOOLS_DATA } from '../src/data/toolsData';
import { GUIDES } from '../src/data/guidesData';
import { STATIC_PAGES_SEO } from '../src/data/staticPageSeo';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../src/data/categoryLandingPages';
import { getIndexableRoutes, absoluteRouteUrl, REDIRECTED_ROUTES } from '../src/utils/seoRouteRegistry';
import { getRouteSeo, normalizeSeoPath } from '../src/utils/seoMetadata';
import { getToolFaqs } from '../src/utils/toolFaqs';
import { SITE_URL } from '../src/utils/seoConstants';
import {
  buildCategoryLandingSchemas,
  buildGuideSchemas,
  buildHomeSchemas,
  buildSuiteSchemas,
  buildToolSchemas,
  buildStaticPageSchemas,
} from '../src/utils/seoStructuredData';

const ROOT = path.resolve(import.meta.dirname, '..');
let checks = 0;
const pass = () => { checks += 1; };

// ---------------------------------------------------------------------------
// 1. Sitemap XML structure and registry completeness
// ---------------------------------------------------------------------------
const sitemapXml = fs.readFileSync(path.join(ROOT, 'public/sitemap.xml'), 'utf8');
assert.ok(sitemapXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'Sitemap XML declaration is missing.');
assert.ok(sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'), 'Sitemap namespace is missing.');
assert.ok(sitemapXml.trimEnd().endsWith('</urlset>'), 'Sitemap closing tag is missing.');
assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(sitemapXml), 'Sitemap contains an unescaped ampersand.');
assert.ok(!sitemapXml.includes('<lastmod>'), 'Sitemap emits lastmod dates without a reliable content timestamp.');
pass();

const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, 'Sitemap contains duplicate URLs.');
pass();

const registryRoutes = getIndexableRoutes();
const registryUrls = registryRoutes.map(absoluteRouteUrl);
assert.equal(new Set(registryUrls).size, registryUrls.length, 'Route registry contains duplicate URLs.');
assert.deepEqual(
  [...sitemapUrls].sort(),
  [...registryUrls].sort(),
  'public/sitemap.xml is out of date with the public route registry. Run npm run generate:sitemap.'
);
pass();

for (const route of registryRoutes) {
  assert.ok(route === '/' || !route.endsWith('/'), `Indexable route has a trailing slash: ${route}`);
  assert.ok(!/[?#]/.test(route), `Indexable route has a query or hash: ${route}`);
  pass();
}
for (const url of sitemapUrls) {
  assert.ok(url.startsWith(`${SITE_URL}/`), `Sitemap URL outside production origin: ${url}`);
  pass();
}

// Tools, guides and landing pages must all be in the sitemap.
const sitemapSet = new Set(sitemapUrls);
for (const tool of TOOLS_DATA) assert.ok(sitemapSet.has(`${SITE_URL}/tools/${tool.slug}`), `Tool missing from sitemap: ${tool.slug}`);
for (const guide of GUIDES) assert.ok(sitemapSet.has(`${SITE_URL}/guides/${guide.slug}`), `Guide missing from sitemap: ${guide.slug}`);
for (const page of SUITE_LANDING_PAGES) assert.ok(sitemapSet.has(`${SITE_URL}${page.path}`), `Suite page missing from sitemap: ${page.path}`);
for (const page of CATEGORY_LANDING_PAGES) assert.ok(sitemapSet.has(`${SITE_URL}${page.path}`), `Category page missing from sitemap: ${page.path}`);
for (const route of REDIRECTED_ROUTES) assert.ok(!sitemapSet.has(`${SITE_URL}${route}`), `Redirect source is in the sitemap: ${route}`);
for (const page of STATIC_PAGES_SEO.filter((entry) => entry.noindex)) {
  assert.ok(!sitemapSet.has(`${SITE_URL}${page.path}`), `Noindex page is in the sitemap: ${page.path}`);
}
pass();

// ---------------------------------------------------------------------------
// 2. robots.txt
// ---------------------------------------------------------------------------
const robots = fs.readFileSync(path.join(ROOT, 'public/robots.txt'), 'utf8');
assert.match(robots, /^User-agent:\s*\*$/m, 'robots.txt has no User-agent: * group.');
assert.match(robots, /^Allow:\s*\/\s*$/m, 'robots.txt does not allow the site root.');
assert.match(robots, /^Disallow:\s*\/api\/\s*$/m, 'robots.txt should disallow /api/.');
assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt does not point at the production sitemap.');
pass();

// ---------------------------------------------------------------------------
// 3. Canonical consistency and unique metadata for every indexable route
// ---------------------------------------------------------------------------
const titles = new Map<string, string>();
const descriptions = new Map<string, string>();
for (const route of registryRoutes) {
  const seo = getRouteSeo(route);
  assert.ok(seo, `Indexable route has no SEO metadata: ${route}`);
  assert.equal(seo.canonicalPath, route, `Canonical path mismatch for ${route}`);
  assert.equal(seo.noindex, false, `Indexable route is marked noindex: ${route}`);
  assert.ok(seo.title.length > 0 && seo.title.length <= 65, `Title length invalid (${seo.title.length}) for ${route}: ${seo.title}`);
  assert.ok(seo.description.length >= 50 && seo.description.length <= 160, `Description length invalid (${seo.description.length}) for ${route}`);
  assert.ok(!titles.has(seo.title), `Duplicate title "${seo.title}" on ${route} and ${titles.get(seo.title)}`);
  assert.ok(!descriptions.has(seo.description), `Duplicate description on ${route} and ${descriptions.get(seo.description)}`);
  titles.set(seo.title, route);
  descriptions.set(seo.description, route);
  pass();
}

// Private routes stay noindex and have no canonical path collision.
for (const page of STATIC_PAGES_SEO.filter((entry) => entry.noindex)) {
  const seo = getRouteSeo(page.path);
  assert.ok(seo && seo.noindex === true, `Private route must resolve as noindex: ${page.path}`);
}
pass();

// Query strings and trailing slashes always resolve to the same canonical route.
for (const [input, expected] of [
  ['/tools/calculator/', '/tools/calculator'],
  ['/tools/calculator?utm_source=x#top', '/tools/calculator'],
  ['/guides/create-unique-passwords/?ref=home', '/guides/create-unique-passwords'],
  ['/?q=pdf', '/'],
] as const) {
  assert.equal(normalizeSeoPath(input), expected, `Path normalisation failed for ${input}`);
  const seo = getRouteSeo(input);
  assert.ok(seo, `Route lookup failed for ${input}`);
  assert.equal(seo.canonicalPath, expected, `Canonical lookup failed for ${input}`);
  pass();
}

// ---------------------------------------------------------------------------
// 4. Individual tool page content: present, unique and genuinely deep
// ---------------------------------------------------------------------------
const shared = (label: string, values: Map<string, string>) => {
  for (const [value, slug] of values) {
    assert.ok(value.length > 0, `Empty ${label} on ${slug}`);
  }
};
const howItWorksSeen = new Map<string, string>();
const howToUseSeen = new Map<string, string>();
const privacySeen = new Map<string, string>();
const whatSeen = new Map<string, string>();
const faqQuestionSeen = new Map<string, string>();

for (const tool of TOOLS_DATA) {
  assert.ok(tool.seoTitle && tool.seoTitle.length <= 65, `Tool title invalid: ${tool.slug}`);
  assert.ok(!/Free Online Tool/i.test(tool.seoTitle || ''), `Generic legacy tool title: ${tool.slug}`);
  assert.ok(tool.seoDescription && tool.seoDescription.length >= 50 && tool.seoDescription.length <= 160, `Tool description invalid: ${tool.slug}`);
  assert.ok((tool.whatItDoes || []).length >= 1, `Missing whatItDoes: ${tool.slug}`);
  assert.ok((tool.howToUse || []).length >= 1, `Missing usage steps: ${tool.slug}`);
  assert.ok(tool.example?.input && tool.example?.output, `Missing worked example: ${tool.slug}`);
  assert.ok(tool.howItWorks && tool.howItWorks.length >= 20, `Missing howItWorks explanation: ${tool.slug}`);
  assert.ok(tool.privacyInfo && tool.privacyInfo.length >= 12, `Missing or very short privacy note: ${tool.slug}`);

  const faqs = getToolFaqs(tool);
  assert.ok(faqs.length >= 3, `Tool needs at least three FAQs: ${tool.slug}`);
  for (const faq of faqs) {
    assert.ok(faq.question.length > 0 && faq.answer.length > 20, `Incomplete FAQ on ${tool.slug}`);
    assert.ok(!faqQuestionSeen.has(faq.question), `Duplicate FAQ question on ${tool.slug} and ${faqQuestionSeen.get(faq.question)}`);
    faqQuestionSeen.set(faq.question, tool.slug);
  }

  const workText = `${tool.howItWorks}`.trim();
  const stepsText = (tool.howToUse || []).join(' | ');
  const whatText = (tool.whatItDoes || []).join(' ').trim();
  const privacyText = tool.privacyInfo.trim();
  for (const [label, value, seen] of [
    ['howItWorks', workText, howItWorksSeen],
    ['howToUse', stepsText, howToUseSeen],
    ['privacyInfo', privacyText, privacySeen],
    ['whatItDoes', whatText, whatSeen],
  ] as const) {
    assert.ok(!seen.has(value), `Duplicate ${label} copy on ${tool.slug} and ${seen.get(value)}`);
    seen.set(value, tool.slug);
  }
  shared('howItWorks', howItWorksSeen);
  pass();
}

// Most tool pages must carry the deeper fields, and none may be stub-level.
const thin = TOOLS_DATA.filter((tool) => {
  const text = [
    ...(tool.whatItDoes || []),
    ...(tool.howToUse || []),
    tool.howItWorks || '',
    ...(tool.useCases || []),
    ...(tool.limitations || []),
    tool.privacyInfo || '',
  ].join(' ');
  return text.split(/\s+/).filter(Boolean).length < 55;
});
assert.equal(thin.length, 0, `Thin tool pages remain (${thin.length}): ${thin.slice(0, 12).map((tool) => tool.slug).join(', ')}`);

// Every tool page must carry real use cases and limitations, and enough words
// overall. These floors are enforced for the whole registry, not a sample.
const withDepth = TOOLS_DATA.filter((tool) => (tool.useCases || []).length > 0 && (tool.limitations || []).length > 0);
assert.equal(withDepth.length, TOOLS_DATA.length, `Every tool needs use cases and limitations; ${TOOLS_DATA.length - withDepth.length} remain.`);

const useCaseSeen = new Map<string, string>();
const limitationSeen = new Map<string, string>();
const bulletSeen = new Map<string, string>();
for (const tool of TOOLS_DATA) {
  assert.ok((tool.useCases || []).length >= 2, `Tool needs at least two use cases: ${tool.slug}`);
  assert.ok((tool.limitations || []).length >= 2, `Tool needs at least two limitations: ${tool.slug}`);
  const text = [
    ...(tool.whatItDoes || []),
    ...(tool.howToUse || []),
    tool.howItWorks || '',
    ...(tool.useCases || []),
    ...(tool.limitations || []),
    tool.privacyInfo || '',
  ].join(' ');
  const depthWords = text.split(/\s+/).filter(Boolean).length;
  assert.ok(depthWords >= 100, `Tool page is below 100 words of page-specific content (${depthWords}): ${tool.slug}`);

  const useKey = (tool.useCases || []).join(' | ');
  const limitKey = (tool.limitations || []).join(' | ');
  assert.ok(!useCaseSeen.has(useKey), `Duplicate use cases copy on ${tool.slug} and ${useCaseSeen.get(useKey)}`);
  useCaseSeen.set(useKey, tool.slug);
  assert.ok(!limitationSeen.has(limitKey), `Duplicate limitations copy on ${tool.slug} and ${limitationSeen.get(limitKey)}`);
  limitationSeen.set(limitKey, tool.slug);
  for (const bullet of [...(tool.useCases || []), ...(tool.limitations || [])]) {
    assert.ok(bullet.trim().length >= 25, `Use case or limitation bullet is too short on ${tool.slug}: ${bullet}`);
    assert.ok(!bulletSeen.has(bullet), `Duplicate use case or limitation bullet on ${tool.slug} and ${bulletSeen.get(bullet)}`);
    bulletSeen.set(bullet, tool.slug);
  }
  pass();
}

// Every tool links to at least one existing guide, and every related tool
// slug resolves. This is the tool-to-guide side of internal linking.
const guideSlugSet = new Set(GUIDES.map((guide) => guide.slug));
const toolSlugSet = new Set(TOOLS_DATA.map((tool) => tool.slug));
for (const tool of TOOLS_DATA) {
  assert.ok((tool.guideSlugs || []).length >= 1, `Tool has no guide link: ${tool.slug}`);
  for (const slug of tool.guideSlugs || []) {
    assert.ok(guideSlugSet.has(slug), `Tool links to a missing guide (${slug}): ${tool.slug}`);
  }
  for (const slug of tool.relatedSlugs || []) {
    assert.ok(toolSlugSet.has(slug), `Tool links to a missing related tool (${slug}): ${tool.slug}`);
  }
  pass();
}
// Every guide must link back to at least one real tool page.
for (const guide of GUIDES) {
  const toolLinks = guide.relatedLinks.filter((link) => link.path.startsWith('/tools/'));
  assert.ok(toolLinks.length >= 1, `Guide has no tool link: ${guide.slug}`);
  for (const link of toolLinks) {
    assert.ok(toolSlugSet.has(link.path.replace('/tools/', '')), `Guide links to a missing tool (${link.path}): ${guide.slug}`);
  }
  pass();
}
const linkedGuides = new Set(TOOLS_DATA.flatMap((tool) => tool.guideSlugs || []));
assert.equal(linkedGuides.size, GUIDES.length, `Some guides are not linked from any tool: ${GUIDES.filter((guide) => !linkedGuides.has(guide.slug)).map((guide) => guide.slug).join(', ')}`);
pass();

// ---------------------------------------------------------------------------
// 5. Guide pages: real articles with valid internal links
// ---------------------------------------------------------------------------
const guideSlugs = new Set(GUIDES.map((guide) => guide.slug));
assert.equal(guideSlugs.size, GUIDES.length, 'Duplicate guide slug.');
const routeSet = new Set(registryRoutes);
const guideTitles = new Map<string, string>();
const guideDescriptions = new Map<string, string>();
for (const guide of GUIDES) {
  assert.ok(guide.sections.length >= 2, `Guide needs at least two sections: ${guide.slug}`);
  const words = guide.sections.map((section) => `${section.heading} ${section.paragraphs.join(' ')} ${(section.bullets || []).join(' ')}`).join(' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 140, `Guide is below the minimum depth (${words} words): ${guide.slug}`);
  assert.ok(!guideTitles.has(guide.title), `Duplicate guide title: ${guide.slug}`);
  guideTitles.set(guide.title, guide.slug);
  assert.ok(!guideDescriptions.has(guide.description), `Duplicate guide description: ${guide.slug}`);
  guideDescriptions.set(guide.description, guide.slug);
  assert.ok(guide.relatedLinks.length >= 2, `Guide has too few internal links: ${guide.slug}`);
  for (const link of guide.relatedLinks) {
    assert.ok(link.label.length > 0, `Guide link without anchor text: ${guide.slug}`);
    assert.ok(routeSet.has(link.path) || link.path.startsWith('https://'), `Guide links to a non-indexable route: ${guide.slug} -> ${link.path}`);
  }
  assert.ok(guide.relatedLinks.some((link) => link.path.startsWith('/tools/')), `Guide has no contextual tool link: ${guide.slug}`);
  assert.ok(guide.sections.every((section) => section.heading.length > 0 && section.paragraphs.length > 0), `Guide section is incomplete: ${guide.slug}`);
  pass();
}

// ---------------------------------------------------------------------------
// 6. Structured data: valid JSON-LD, complete breadcrumbs, no fake reviews
// ---------------------------------------------------------------------------
const assertSchemas = (label: string, schemas: Record<string, unknown>[]) => {
  assert.ok(schemas.length >= 1, `No structured data built for ${label}`);
  for (const schema of schemas) {
    assert.equal(schema['@context'], 'https://schema.org', `Missing @context on ${label}`);
    assert.ok(typeof schema['@type'] === 'string', `Missing @type on ${label}`);
    assert.ok(!schema.aggregateRating && !schema.review, `Invented rating or review markup on ${label}`);
    const serialized = JSON.stringify(schema);
    assert.ok(!/\\u0000/.test(serialized), `Unserialisable JSON-LD on ${label}`);
    if (schema['@type'] === 'BreadcrumbList') {
      const items = schema.itemListElement as Record<string, unknown>[];
      assert.ok(Array.isArray(items) && items.length >= 2, `BreadcrumbList needs at least two items on ${label}`);
      items.forEach((item, index) => {
        assert.ok(typeof item.name === 'string' && item.name.trim().length > 0, `Unnamed breadcrumb item on ${label}`);
        assert.ok(typeof item.item === 'string' && item.item.startsWith('https://'), `Breadcrumb item has no URL on ${label}`);
        assert.equal(item.position, index + 1, `Breadcrumb position is not sequential on ${label}`);
      });
    }
    if (schema['@type'] === 'FAQPage') {
      const questions = schema.mainEntity as Record<string, unknown>[];
      assert.ok(Array.isArray(questions) && questions.length >= 1, `Empty FAQPage on ${label}`);
      for (const question of questions) {
        assert.ok(typeof question.name === 'string' && question.name.trim().length > 0, `FAQ question without text on ${label}`);
        const answer = question.acceptedAnswer as Record<string, unknown>;
        assert.ok(typeof answer?.text === 'string' && answer.text.trim().length > 0, `FAQ answer without text on ${label}`);
      }
    }
  }
  pass();
};

assertSchemas('home', buildHomeSchemas(`${SITE_URL}/`));
for (const tool of TOOLS_DATA) assertSchemas(`tool ${tool.slug}`, buildToolSchemas(tool, `${SITE_URL}/tools/${tool.slug}`));
for (const guide of GUIDES) assertSchemas(`guide ${guide.slug}`, buildGuideSchemas(guide, `${SITE_URL}/guides/${guide.slug}`));
for (const page of SUITE_LANDING_PAGES) assertSchemas(`suite ${page.path}`, buildSuiteSchemas(page.suite, `${SITE_URL}${page.path}`, page.description));
for (const page of CATEGORY_LANDING_PAGES) assertSchemas(`category ${page.path}`, buildCategoryLandingSchemas(page.path, `${SITE_URL}${page.path}`, page.description));
for (const page of STATIC_PAGES_SEO.filter((entry) => !entry.noindex)) {
  assertSchemas(`page ${page.path}`, buildStaticPageSchemas(page.path, page.description, `${SITE_URL}${page.path}`));
}

console.log(
  `PASS: SEO registry checks (${checks} checks) — ${registryRoutes.length} indexable routes, ${TOOLS_DATA.length} tools, ${GUIDES.length} guides, ` +
  `${withDepth.length} tools with use cases and limitations.`
);
