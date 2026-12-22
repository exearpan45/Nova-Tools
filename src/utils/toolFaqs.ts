import type { FAQItem, ToolDefinition } from '../types';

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
