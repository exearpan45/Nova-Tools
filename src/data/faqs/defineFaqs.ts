import type { FAQItem } from '../../types';

export type FaqSeed = Record<string, ReadonlyArray<readonly [question: string, answer: string]>>;

/** Expands concise [question, answer] pairs into FAQItem records. */
export function defineFaqs(seed: FaqSeed): Record<string, FAQItem[]> {
  const result: Record<string, FAQItem[]> = {};
  for (const [slug, items] of Object.entries(seed)) {
    result[slug] = items.map(([question, answer]) => ({
      question: question.trim(),
      answer: answer.trim(),
    }));
  }
  return result;
}
