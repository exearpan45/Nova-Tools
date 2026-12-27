import type { QaCase } from './tool-qa-cases';
import { FILE_IMAGE_SLUGS, KIT3_SUITE_SLUGS } from './kit-case-data';
import { casesFor, imageFileCase } from './kit-case-runner';

/**
 * Individual browser QA cases for the second half of the NOVA Lab suite:
 * KitRunner tools plus the three image file-upload tools.
 */
export const CASES: QaCase[] = [
  ...casesFor(KIT3_SUITE_SLUGS),
  ...FILE_IMAGE_SLUGS.map((slug) => imageFileCase(slug)),
];
