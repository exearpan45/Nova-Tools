import type { QaCase } from './tool-qa-cases';
import { FILE_PDF_SLUGS, KIT2_SUITE_SLUGS } from './kit-case-data';
import { casesFor, pdfFileCase } from './kit-case-runner';

/**
 * Individual browser QA cases for the first half of the NOVA Lab suite:
 * KitRunner tools plus the three PDF file-upload tools.
 */
export const CASES: QaCase[] = [
  ...casesFor(KIT2_SUITE_SLUGS),
  ...FILE_PDF_SLUGS.map((slug) => pdfFileCase(slug)),
];
