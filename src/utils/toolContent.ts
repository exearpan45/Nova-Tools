import type { FAQItem, ToolDefinition } from '../types';
import { GUIDES } from '../data/guidesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';

const GENERIC_HOW_TO_STEPS = [
  'Open the tool interface.',
  'Enter or select the required input.',
  'Review the result and use the available copy or download action.',
];

function isGenericHowTo(steps: string[] | undefined): boolean {
  return Boolean(
    steps && steps.length === GENERIC_HOW_TO_STEPS.length &&
    steps.every((step, index) => step === GENERIC_HOW_TO_STEPS[index]),
  );
}

/**
 * Build the visible FAQ list for a tool.
 *
 * Authored FAQs always come first. When a tool has fewer than five FAQs, the
 * remaining entries are built from that tool's own description, steps, example,
 * method and privacy note. Nothing is invented: every answer uses text already
 * present on the tool page, and the same list feeds both the visible FAQ
 * section and FAQPage structured data.
 */
export function getToolFaqs(tool: ToolDefinition): FAQItem[] {
  const result: FAQItem[] = [];
  const seen = new Set<string>();
  const add = (question: string, answer: string, minimumLength = 0) => {
    const q = question.trim();
    const a = answer.trim();
    const key = q.toLowerCase();
    if (!q || !a || a.length < minimumLength || seen.has(key)) return;
    seen.add(key);
    result.push({ question: q, answer: a });
  };

  for (const faq of tool.faqs || []) add(faq.question, faq.answer);

  if (result.length >= 5) return result;

  // Generated FAQs must add useful tool-specific detail. Very short notes and
  // legacy placeholder instructions are skipped rather than repeated across pages.
  const what = (tool.whatItDoes || []).filter(Boolean);
  if (what.length || tool.description) {
    add(`What does ${tool.name} do?`, what.length ? what.join(' ') : tool.description, 40);
  }
  if (result.length < 5 && tool.howToUse?.length && !isGenericHowTo(tool.howToUse)) {
    add(`How do I use the ${tool.name}?`, tool.howToUse.map((step, index) => `${index + 1}. ${step}`).join(' '), 40);
  }
  if (result.length < 5 && tool.example) {
    const note = tool.example.note ? ` ${tool.example.note}` : '';
    add(
      `What is an example of the ${tool.name}?`,
      `Input: ${tool.example.input}. Expected output: ${tool.example.output}.${note}`,
      40,
    );
  }
  if (result.length < 5 && tool.howItWorks) {
    add(`How does the ${tool.name} work?`, tool.howItWorks, 40);
  }
  if (result.length < 5 && tool.privacyInfo) {
    add(`Does the ${tool.name} send my data to a server?`, tool.privacyInfo, 40);
  }

  return result;
}

/**
 * Pick up to three genuinely related guides for a tool: explicit guideSlugs
 * come first, then guides that link to the tool itself, then guides that link
 * to the tool's suite page.
 */
export function getToolRelatedGuides(tool: ToolDefinition, limit = 3): (typeof GUIDES)[number][] {
  const suitePath = SUITE_LANDING_PAGES.find((page) => page.suite === tool.suite)?.path;
  const toolPath = `/tools/${tool.slug}`;
  const bySlug = new Map(GUIDES.map((guide) => [guide.slug, guide]));
  const ordered: (typeof GUIDES)[number][] = [];
  const seen = new Set<string>();
  const push = (guide: (typeof GUIDES)[number] | undefined) => {
    if (!guide || seen.has(guide.slug) || ordered.length >= limit) return;
    seen.add(guide.slug);
    ordered.push(guide);
  };

  for (const slug of tool.guideSlugs || []) push(bySlug.get(slug));
  const scored = GUIDES.map((guide, index) => {
    const paths = guide.relatedLinks.map((link) => link.path);
    let score = 0;
    if (paths.includes(toolPath)) score += 10;
    if (suitePath && paths.includes(suitePath)) score += 5;
    return { guide, score, index };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  for (const entry of scored) push(entry.guide);
  return ordered;
}

/**
 * Pick up to six useful related tools: explicit related slugs first, then the
 * same category, the same suite and popular tools. The current tool is excluded
 * and order is stable so the client page and prerendered HTML agree.
 */
export function getToolRelatedTools(tool: ToolDefinition, allTools: ToolDefinition[], limit = 6): ToolDefinition[] {
  const bySlug = new Map(allTools.map((candidate) => [candidate.slug, candidate]));
  const ordered: ToolDefinition[] = [];
  const seen = new Set<string>([tool.slug]);
  const push = (candidate: ToolDefinition | undefined) => {
    if (!candidate || seen.has(candidate.slug) || ordered.length >= limit) return;
    seen.add(candidate.slug);
    ordered.push(candidate);
  };

  for (const slug of tool.relatedSlugs || []) push(bySlug.get(slug));
  for (const candidate of allTools) if (candidate.category === tool.category) push(candidate);
  for (const candidate of allTools) if (candidate.suite === tool.suite) push(candidate);
  for (const candidate of allTools) if (candidate.popular) push(candidate);

  return ordered;
}
