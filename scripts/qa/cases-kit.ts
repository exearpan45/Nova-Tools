import type { QaCase } from './tool-qa-cases';
import { KIT_SUITE_SLUGS } from './kit-case-data';
import { casesFor } from './kit-case-runner';

/**
 * Individual browser QA cases for the NOVA Kit suite: text, developer, data
 * and converter tools that run through KitRunner. Each case types that tool's
 * inputs, presses "Run tool" and checks the rendered output against compute().
 */
export const CASES: QaCase[] = casesFor(KIT_SUITE_SLUGS);
