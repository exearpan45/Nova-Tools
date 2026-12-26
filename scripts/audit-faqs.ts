import fs from 'node:fs';
import path from 'node:path';
import type { FAQItem, ToolSuite } from '../src/types';
import { TOOLS_DATA } from '../src/data/toolsData';
import { TOOL_FAQS } from '../src/data/faqs';
import { HOMEPAGE_FAQS } from '../src/data/homepageFaqs';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../src/data/categoryLandingPages';
import { SUITE_PAGE_FAQS, CATEGORY_PAGE_FAQS, type SuitePageId } from '../src/data/pageFaqs';
import { getToolFaqs } from '../src/utils/toolFaqs';
import {
  buildHomeSchemas,
  buildToolSchemas,
  buildSuiteSchemas,
  buildCategoryLandingSchemas,
  buildStaticPageSchemas,
} from '../src/utils/seoStructuredData';

type FaqLocation = { page: string; kind: 'home' | 'tool' | 'suite' | 'category'; items: FAQItem[] };
const errors: string[] = [];
const warnings: string[] = [];
const fail = (message: string) => errors.push(message);
const SITE = 'https://nova-tools-dun.vercel.app';

const normalize = (value: string) => value.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ');
const answerKey = (value: string) => normalize(value).replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
const STOP_WORDS = new Set(['a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from', 'how', 'i', 'in', 'is', 'it', 'its', 'my', 'of', 'on', 'or', 'the', 'this', 'to', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'you', 'your', 'not', 'use', 'using', 'tool', 'tools']);
const tokens = (value: string) => new Set(
  normalize(value).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((word) => word.length > 2 && !STOP_WORDS.has(word)),
);
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
};

function validateList(label: string, items: FAQItem[], context: { min: number; max: number }) {
  if (!Array.isArray(items)) return fail(`${label}: FAQ list is not an array or is missing.`);
  if (items.length < context.min || items.length > context.max) {
    fail(`${label}: expected ${context.min}–${context.max} FAQs, found ${items.length}.`);
  }
  const seen = new Set<string>();
  items.forEach((faq, index) => {
    const question = typeof faq?.question === 'string' ? faq.question.trim() : '';
    const answer = typeof faq?.answer === 'string' ? faq.answer.trim() : '';
    if (!question) fail(`${label}: FAQ ${index + 1} has an empty question.`);
    if (!answer) fail(`${label}: FAQ ${index + 1} has an empty answer.`);
    if (question && !question.endsWith('?')) fail(`${label}: FAQ question does not end with a question mark: "${question}"`);
    if (answer && answer.length < 50) fail(`${label}: FAQ answer is too short for "${question}".`);
    if (answer && answer.length > 900) warnings.push(`${label}: answer is unusually long (${answer.length} chars) for "${question}".`);
    const key = normalize(question);
    if (key && seen.has(key)) fail(`${label}: duplicate question on the same page: "${question}".`);
    seen.add(key);
  });
}

/* 1. Tool mapping, missing and extra FAQ entries */
const toolSlugs = new Set(TOOLS_DATA.map((tool) => tool.slug));
const faqSlugs = Object.keys(TOOL_FAQS);
for (const slug of toolSlugs) {
  if (!TOOL_FAQS[slug]) fail(`Tool "${slug}" has no authored FAQ entry.`);
}
for (const slug of faqSlugs) {
  if (!toolSlugs.has(slug)) fail(`FAQ entry "${slug}" does not map to a registered visible tool.`);
}

const locations: FaqLocation[] = [];
locations.push({ page: '/', kind: 'home', items: HOMEPAGE_FAQS });
for (const tool of TOOLS_DATA) {
  const items = getToolFaqs(tool);
  if (!TOOL_FAQS[tool.slug]) fail(`getToolFaqs("${tool.slug}") has no authored list.`);
  locations.push({ page: `/tools/${tool.slug}`, kind: 'tool', items });
  if (tool.faqs && tool.faqs !== TOOL_FAQS[tool.slug]) fail(`Tool "${tool.slug}" still exposes a stale raw FAQ list.`);
}
const suiteIds = new Set<SuitePageId>(SUITE_LANDING_PAGES.map((page) => page.suite as SuitePageId));
for (const suite of suiteIds) {
  if (!SUITE_PAGE_FAQS[suite]) fail(`Suite "${suite}" has no authored page FAQ list.`);
}
for (const page of SUITE_LANDING_PAGES) {
  locations.push({ page: page.path, kind: 'suite', items: page.faqs });
}
for (const page of CATEGORY_LANDING_PAGES) {
  if (!CATEGORY_PAGE_FAQS[page.path]) fail(`Category "${page.path}" has no authored page FAQ list.`);
  locations.push({ page: page.path, kind: 'category', items: page.faqs });
}
if (SUITE_LANDING_PAGES.length !== 13) fail(`Expected 13 suite landing pages, found ${SUITE_LANDING_PAGES.length}.`);
if (Object.keys(SUITE_PAGE_FAQS).length !== 13) fail(`Expected FAQ lists for 13 suites, found ${Object.keys(SUITE_PAGE_FAQS).length}.`);
if (CATEGORY_LANDING_PAGES.length !== 3) fail(`Expected 3 category landing pages, found ${CATEGORY_LANDING_PAGES.length}.`);

/* 2. Per-page content rules */
for (const location of locations) {
  const limits = location.kind === 'tool' ? { min: 3, max: 6 } : { min: 3, max: 8 };
  validateList(`${location.kind} ${location.page}`, location.items, limits);
}

/* 3. Global exact duplicate questions and answers */
const allQuestions = new Map<string, { page: string; question: string }>();
const allAnswers = new Map<string, { page: string; question: string }>();
for (const location of locations) {
  for (const faq of location.items) {
    const qKey = normalize(faq.question);
    const existingQ = allQuestions.get(qKey);
    if (existingQ) fail(`Exact duplicate question across pages: "${faq.question}" on ${existingQ.page} and ${location.page}.`);
    else allQuestions.set(qKey, { page: location.page, question: faq.question });
    const aKey = answerKey(faq.answer);
    if (aKey.length > 60) {
      const existingA = allAnswers.get(aKey);
      if (existingA) fail(`Repeated answer across pages: ${existingA.page} ("${existingA.question}") and ${location.page} ("${faq.question}").`);
      else allAnswers.set(aKey, { page: location.page, question: faq.question });
    }
  }
}

/* 4. Near-duplicate questions and answers (manual-review report; high similarity fails) */
const entries = locations.flatMap((location) => location.items.map((faq) => ({
  page: location.page,
  question: faq.question,
  qTokens: tokens(faq.question),
  aTokens: tokens(faq.answer),
})));
const nearQuestionPairs: { score: number; a: string; b: string }[] = [];
const nearAnswerPairs: { score: number; a: string; b: string }[] = [];
for (let i = 0; i < entries.length; i += 1) {
  for (let j = i + 1; j < entries.length; j += 1) {
    const a = entries[i];
    const b = entries[j];
    const qScore = jaccard(a.qTokens, b.qTokens);
    if (qScore >= 0.72) {
      nearQuestionPairs.push({ score: qScore, a: `${a.page} :: ${a.question}`, b: `${b.page} :: ${b.question}` });
      if (qScore >= 0.86) fail(`Near-duplicate questions (${qScore.toFixed(2)}): "${a.question}" (${a.page}) vs "${b.question}" (${b.page}).`);
    }
    if (a.page !== b.page || a.question !== b.question) {
      const aScore = jaccard(a.aTokens, b.aTokens);
      if (aScore >= 0.8) {
        nearAnswerPairs.push({ score: aScore, a: `${a.page} :: ${a.question}`, b: `${b.page} :: ${b.question}` });
        if (aScore >= 0.9) warnings.push(`Near-identical answers (${aScore.toFixed(2)}): ${a.page} "${a.question}" vs ${b.page} "${b.question}".`);
      }
    }
  }
}
nearQuestionPairs.sort((a, b) => b.score - a.score);
nearAnswerPairs.sort((a, b) => b.score - a.score);
if (nearQuestionPairs.length) {
  warnings.push(`Near-duplicate question candidates for manual review (${nearQuestionPairs.length}):\n` + nearQuestionPairs.slice(0, 12).map((pair) => `  ${pair.score.toFixed(2)} | ${pair.a} <> ${pair.b}`).join('\n'));
}
if (nearAnswerPairs.length) {
  warnings.push(`Similar answer candidates for manual review (${nearAnswerPairs.length}):\n` + nearAnswerPairs.slice(0, 8).map((pair) => `  ${pair.score.toFixed(2)} | ${pair.a} <> ${pair.b}`).join('\n'));
}

/* 5. Structured data must match the visible FAQ content exactly */
function faqEntitiesFromSchemas(schemas: Record<string, unknown>[], label: string): { question: string; answer: string }[] | null {
  const faqSchemas = schemas.filter((schema) => schema['@type'] === 'FAQPage');
  if (faqSchemas.length > 1) fail(`${label}: expected at most one FAQPage schema, found ${faqSchemas.length}.`);
  if (!faqSchemas.length) return null;
  const schema = faqSchemas[0] as {
    '@context'?: unknown;
    mainEntity?: { name?: string; acceptedAnswer?: { text?: string } }[];
  };
  if (!Array.isArray(schema.mainEntity)) {
    fail(`${label}: FAQPage schema has no mainEntity array.`);
    return [];
  }
  if (!schema['@context']) fail(`${label}: FAQPage schema is missing @context.`);
  return schema.mainEntity.map((entity) => ({
    question: String(entity.name ?? ''),
    answer: String(entity.acceptedAnswer?.text ?? ''),
  }));
}
function compareSchema(label: string, visible: FAQItem[], schemas: Record<string, unknown>[]) {
  try {
    JSON.stringify(schemas);
  } catch {
    fail(`${label}: structured data is not JSON-serialisable.`);
  }
  const schemaFaqs = faqEntitiesFromSchemas(schemas, label);
  if (!visible.length) {
    if (schemaFaqs) fail(`${label}: FAQPage schema exists but no visible FAQs are rendered.`);
    return;
  }
  if (!schemaFaqs) {
    fail(`${label}: visible FAQs exist but FAQPage schema is missing.`);
    return;
  }
  if (schemaFaqs.length !== visible.length) {
    fail(`${label}: FAQPage has ${schemaFaqs.length} questions but ${visible.length} are visible.`);
    return;
  }
  visible.forEach((faq, index) => {
    if (faq.question !== schemaFaqs[index].question) fail(`${label}: FAQ schema question ${index + 1} does not match visible text.`);
    if (faq.answer !== schemaFaqs[index].answer) fail(`${label}: FAQ schema answer ${index + 1} does not match visible text.`);
  });
}

compareSchema('homepage /', HOMEPAGE_FAQS, buildHomeSchemas(`${SITE}/`));
for (const tool of TOOLS_DATA) {
  compareSchema(`tool /tools/${tool.slug}`, getToolFaqs(tool), buildToolSchemas(tool, `${SITE}/tools/${tool.slug}`));
}
for (const page of SUITE_LANDING_PAGES) {
  compareSchema(`suite ${page.path}`, page.faqs, buildSuiteSchemas(page.suite, `${SITE}${page.path}`, page.description));
}
for (const page of CATEGORY_LANDING_PAGES) {
  compareSchema(`category ${page.path}`, page.faqs, buildCategoryLandingSchemas(page.path, `${SITE}${page.path}`, page.description));
}
for (const staticPath of ['/about', '/contact', '/guides', '/privacy-policy', '/tools', '/categories']) {
  const schemas = buildStaticPageSchemas(staticPath, 'NOVA Tools page', `${SITE}${staticPath}`);
  if (schemas.some((schema) => schema['@type'] === 'FAQPage')) fail(`Static page ${staticPath} has FAQPage schema without a visible FAQ section.`);
}

/* 6. Page config/JSON health and mobile FAQ CSS hooks */
for (const file of ['src/data/adminToolOverrides.json', 'package.json', 'tsconfig.json']) {
  const full = path.join(process.cwd(), file);
  if (!fs.existsSync(full)) fail(`Missing config file: ${file}`);
  else {
    try { JSON.parse(fs.readFileSync(full, 'utf8')); }
    catch { fail(`Invalid JSON in ${file}.`); }
  }
}
const cssFile = path.join(process.cwd(), 'src/styles/faq-accordion.css');
if (!fs.existsSync(cssFile)) fail('Missing shared FAQ accordion stylesheet.');
else {
  const css = fs.readFileSync(cssFile, 'utf8');
  for (const token of ['@media (max-width: 640px)', 'prefers-reduced-motion', ':focus-visible', 'details-content']) {
    if (!css.includes(token)) fail(`FAQ accordion CSS is missing expected responsive/accessibility rule: ${token}`);
  }
}
const componentFile = path.join(process.cwd(), 'src/components/FaqAccordion.tsx');
if (!fs.existsSync(componentFile) || !fs.readFileSync(componentFile, 'utf8').includes('<details')) {
  fail('Shared FaqAccordion component must use native <details> elements.');
}
for (const page of ['src/pages/HomePage.tsx', 'src/pages/CategoryHubPage.tsx', 'src/pages/ToolDetailPage.tsx']) {
  const source = fs.readFileSync(path.join(process.cwd(), page), 'utf8');
  if (!source.includes('FaqAccordion')) fail(`${page} does not use the shared FaqAccordion component.`);
}

const totalQuestions = locations.reduce((sum, location) => sum + location.items.length, 0);
console.log(`FAQ audit summary`);
console.log(`- Pages audited: ${locations.length} (1 homepage, ${TOOLS_DATA.length} tools, ${SUITE_LANDING_PAGES.length} suites, ${CATEGORY_LANDING_PAGES.length} category hubs)`);
console.log(`- Questions checked: ${totalQuestions}`);
console.log(`- Exact duplicate questions: ${errors.filter((error) => error.startsWith('Exact duplicate question')).length}`);
console.log(`- Near-question candidates: ${nearQuestionPairs.length}; similar-answer candidates: ${nearAnswerPairs.length}`);
console.log(`- Schema consistency: checked for all FAQ pages`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):\n${warnings.map((warning) => `- ${warning}`).join('\n')}`);
}
if (errors.length) {
  console.error(`\nFAQ audit failed with ${errors.length} error(s):\n${errors.map((error) => `- ${error}`).join('\n')}`);
  process.exit(1);
}
console.log('\nFAQ audit passed with no errors.');
