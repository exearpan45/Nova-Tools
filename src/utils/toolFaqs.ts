import type { FAQItem, ToolDefinition } from '../types';
import { TOOL_FAQS } from '../data/faqs';

/**
 * Visible FAQs for a tool. Every registered tool has an authored, tool-specific
 * list in src/data/faqs; the same list feeds the FAQ section and FAQPage JSON-LD.
 * No generic template fallback is generated.
 */
export function getToolFaqs(tool: Pick<ToolDefinition, 'slug' | 'faqs'>): FAQItem[] {
  return TOOL_FAQS[tool.slug] ?? tool.faqs ?? [];
}
