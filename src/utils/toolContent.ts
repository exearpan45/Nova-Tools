import type { FAQItem, ToolDefinition } from '../types';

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
  const add = (question: string, answer: string) => {
    const q = question.trim();
    const a = answer.trim();
    const key = q.toLowerCase();
    if (!q || !a || seen.has(key)) return;
    seen.add(key);
    result.push({ question: q, answer: a });
  };

  for (const faq of tool.faqs || []) add(faq.question, faq.answer);

  if (result.length >= 5) return result;

  const what = (tool.whatItDoes || []).filter(Boolean);
  if (what.length || tool.description) {
    add(`What does ${tool.name} do?`, what.length ? what.join(' ') : tool.description);
  }
  if (result.length < 5 && tool.howToUse?.length) {
    add(`How do I use the ${tool.name}?`, tool.howToUse.map((step, index) => `${index + 1}. ${step}`).join(' '));
  }
  if (result.length < 5 && tool.example) {
    const note = tool.example.note ? ` ${tool.example.note}` : '';
    add(
      `What is an example of the ${tool.name}?`,
      `Input: ${tool.example.input}. Expected output: ${tool.example.output}.${note}`,
    );
  }
  if (result.length < 5 && tool.howItWorks) {
    add(`How does the ${tool.name} work?`, tool.howItWorks);
  }
  if (result.length < 5 && tool.privacyInfo) {
    add(`Does the ${tool.name} send my data to a server?`, tool.privacyInfo);
  }

  return result;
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
