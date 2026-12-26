import type { FAQItem } from '../../types';
import { CALCULATORS_FAQS } from './calculators';
import { DATA_FAQS } from './data';
import { DESIGN_FAQS } from './design';
import { DEVELOPER_FAQS } from './developer';
import { IMAGE_FAQS } from './image';
import { KIT_FAQS } from './kit';
import { PDF_FAQS } from './pdf';
import { SECURITY_FAQS } from './security';
import { STUDENT_FAQS } from './student';
import { TEXT_FAQS } from './text';
import { UTILITY_FAQS } from './utility';
import { WEB_FAQS } from './web';
import { WRITING_FAQS } from './writing';

const SUITES = {
  calculators: CALCULATORS_FAQS,
  data: DATA_FAQS,
  design: DESIGN_FAQS,
  developer: DEVELOPER_FAQS,
  image: IMAGE_FAQS,
  kit: KIT_FAQS,
  pdf: PDF_FAQS,
  security: SECURITY_FAQS,
  student: STUDENT_FAQS,
  text: TEXT_FAQS,
  utility: UTILITY_FAQS,
  web: WEB_FAQS,
  writing: WRITING_FAQS,
} as const;

const merged: Record<string, FAQItem[]> = {};
for (const [suite, entries] of Object.entries(SUITES)) {
  for (const [slug, items] of Object.entries(entries)) {
    if (merged[slug]) throw new Error(`Duplicate FAQ suite entry for "${slug}" (found again in ${suite}).`);
    merged[slug] = items;
  }
}

/** Authored, tool-specific FAQs for every registered NOVA tool, keyed by slug. */
export const TOOL_FAQS: Readonly<Record<string, FAQItem[]>> = merged;
