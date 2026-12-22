import type { ToolDefinition } from '../types';
import { GUIDES } from '../data/guidesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';

export { getToolFaqs } from './toolFaqs';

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
