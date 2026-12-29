/**
 * Generates scripts/qa/kit-case-data.ts.
 *
 * KitRunner-style tools (NOVA Kit + Lab) are declarative: each tool exports a
 * spec with typed fields and a pure compute(values) function. This script runs
 * every spec's compute() with its default values (and, where safe, one variant
 * with a changed field) and records the exact output. The browser QA cases then
 * replay those inputs through the real UI and compare the rendered result with
 * the recorded output, so every tool still gets its own browser interaction.
 *
 * Run: npx tsx scripts/qa/gen-kit-case-data.ts
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { KIT_SPECS } from '../../src/tools/novaKitTools';
import { LAB_SPECS, FILE_SLUGS } from '../../src/tools/novaLabTools';

type Field = {
  key: string; label: string; kind: string; value?: string;
  options?: { value: string; label: string }[]; min?: number; max?: number;
};
type Spec = { fields: Field[]; compute: (values: Record<string, string>) => string | { value: string; label?: string; error?: boolean } };

interface Entry {
  title: string;
  inputs: Record<string, string>;
  expect: string;
  length: number;
  /** Present when compute() is not deterministic (random generators). */
  variable?: { suffix: string; minLength: number; maxLength: number };
}

/**
 * Outputs that cannot be produced by running compute() in Node.
 * - heading-structure-checker: compute() needs DOMParser, which only exists in the
 *   browser; in Node it returns the placeholder "Headings are parsed in the browser.".
 *   The value below is the exact output of the same compute() logic in a browser for
 *   the default HTML input (verified in Chromium: 116 characters).
 */
const BROWSER_OUTPUT_OVERRIDES: Record<string, string> = {
  'heading-structure-checker': [
    'H1: NOVA Tools',
    '  H2: Features',
    '    H3: Search',
    '  H2: FAQ',
    '',
    'Counts: H1 1, H2 2, H3 1',
    '',
    'No structural problems were found.',
  ].join('\n'),
};
const NODE_PLACEHOLDER = 'Headings are parsed in the browser.';
/** Random outputs vary in length, so allow some slack around the sampled runs. */
const VARIABLE_SLACK = 16;

const MAX_EXPECT = 400;

function defaults(spec: Spec): Record<string, string> {
  return Object.fromEntries(spec.fields.map((field) => [field.key, field.value ?? '']));
}

function evaluate(spec: Spec, values: Record<string, string>): string | null {
  try {
    const out = spec.compute(values);
    const result = typeof out === 'string' ? { value: out } : out;
    if (result.error) return null;
    return result.value;
  } catch {
    return null;
  }
}

function variants(spec: Spec, base: Record<string, string>): { values: Record<string, string>; note: string }[] {
  const list: { values: Record<string, string>; note: string }[] = [];
  for (const field of spec.fields) {
    if (field.kind === 'select' && field.options && field.options.length > 1) {
      const option = field.options.find((item) => item.value !== base[field.key]);
      if (option) list.push({ values: { ...base, [field.key]: option.value }, note: `${field.label} → ${option.label}` });
    } else if (field.kind === 'checkbox') {
      list.push({ values: { ...base, [field.key]: base[field.key] === 'true' ? 'false' : 'true' }, note: `toggle ${field.label}` });
    } else if (field.kind === 'number') {
      const current = Number(base[field.key]);
      const candidates = Number.isFinite(current) && base[field.key] !== ''
        ? [current === 0 ? 1 : Math.round(current * 1.5 * 100) / 100, current + 1, Math.max(Number(field.min ?? 0), 1)]
        : [1, 2];
      for (const candidate of candidates) {
        if (!Number.isFinite(candidate)) continue;
        if (field.min !== undefined && candidate < field.min) continue;
        if (field.max !== undefined && candidate > field.max) continue;
        const text = String(candidate);
        if (text === base[field.key]) continue;
        list.push({ values: { ...base, [field.key]: text }, note: `${field.label} → ${text}` });
        break;
      }
    } else if (field.kind === 'date') {
      if (base[field.key] !== '2026-03-15') list.push({ values: { ...base, [field.key]: '2026-03-15' }, note: `${field.label} → 2026-03-15` });
    } else if (field.kind === 'datetime') {
      if (base[field.key] !== '2026-03-15T10:30') list.push({ values: { ...base, [field.key]: '2026-03-15T10:30' }, note: `${field.label} → 2026-03-15T10:30` });
    }
  }
  return list;
}

const data: Record<string, Entry> = {};
const notes: string[] = [];
const problems: string[] = [];

for (const [slug, spec] of [...Object.entries(KIT_SPECS), ...Object.entries(LAB_SPECS)] as [string, Spec][]) {
  if (FILE_SLUGS.has(slug)) continue; // file-upload tools are covered by hand-written cases
  const base = defaults(spec);
  const baseOut = evaluate(spec, base);
  if (baseOut === null) { problems.push(`${slug}: default values produced an error`); continue; }
  let chosen = { values: base, note: 'default inputs', out: baseOut };
  for (const variant of variants(spec, base)) {
    const out = evaluate(spec, variant.values);
    if (out !== null && out !== baseOut) { chosen = { ...variant, out }; break; }
  }
  const clean = (value: string) => value.replace(/\r\n/g, '\n').trimEnd();
  const runs = [0, 1, 2].map(() => clean(evaluate(spec, chosen.values) ?? ''));
  const stable = runs.every((run) => run === runs[0]);
  const override = BROWSER_OUTPUT_OVERRIDES[slug];
  if (runs[0] === NODE_PLACEHOLDER && !override) problems.push(`${slug}: compute() needs a browser API and has no BROWSER_OUTPUT_OVERRIDES entry`);
  const out = override ?? runs[0];
  let variable: Entry['variable'];
  if (!override && !stable) {
    // Longest suffix shared by all sampled runs: the deterministic part of the
    // output (entropy notes, labels) while the random part sits before it.
    let shared = 0;
    const first = runs[0];
    while (shared < first.length && runs.every((run) => run.length > shared && run[run.length - 1 - shared] === first[first.length - 1 - shared])) shared += 1;
    const suffix = first.slice(first.length - shared);
    const lengths = runs.map((run) => run.length);
    variable = {
      suffix: suffix.length >= 16 ? suffix : '',
      minLength: Math.min(...lengths),
      maxLength: Math.max(...lengths),
    };
    notes.push(`${slug}: non-deterministic output (${lengths.join('/')} chars, stable suffix ${variable.suffix.length} chars)`);
  }
  data[slug] = {
    title: chosen.note === 'default inputs' ? `${spec.fields.length} default fields, run tool` : `Change ${chosen.note}, run tool`,
    inputs: chosen.values,
    expect: out.slice(0, MAX_EXPECT),
    length: out.length,
    ...(variable ? { variable } : {}),
  };
  if (chosen.note === 'default inputs') notes.push(`${slug}: only default values produced output`);
}

// --- suite membership -------------------------------------------------------
const KIT_KEYS = Object.keys(KIT_SPECS);
const SHARED_IN_KIT_SUITE = ['json-schema-generator', 'html-to-plain-text'];
const LAB_RUNNER_KEYS = Object.keys(LAB_SPECS).filter((slug) => !FILE_SLUGS.has(slug) && !SHARED_IN_KIT_SUITE.includes(slug));
const half = Math.ceil(LAB_RUNNER_KEYS.length / 2);
const KIT2_FILE_SLUGS = ['pdf-page-numberer', 'pdf-bates-numberer', 'pdf-page-size-report'];
const KIT3_FILE_SLUGS = ['image-crop-tool', 'image-dpi-resizer', 'image-format-converter'];
const missing = [...KIT_KEYS, ...SHARED_IN_KIT_SUITE, ...LAB_RUNNER_KEYS].filter((slug) => !data[slug]);
if (missing.length) throw new Error(`Missing generated cases: ${missing.join(', ')}`);

const file = `/**
 * AUTO-GENERATED by scripts/qa/gen-kit-case-data.ts — do not edit by hand.
 *
 * For every KitRunner tool this records the inputs the browser case enters and
 * the exact output its compute() function produced when the table was built.
 */
export interface KitCaseData {
  title: string;
  inputs: Record<string, string>;
  /** First ${MAX_EXPECT} characters of the expected output. */
  expect: string;
  /** Exact length of the expected output. */
  length: number;
  /**
   * Set for random generators: the case checks the stable suffix and a tolerant
   * length window instead of an exact string.
   */
  variable?: { suffix: string; minLength: number; maxLength: number };
}

/** Random outputs vary in length, so allow this much slack around the sampled runs. */
export const KIT_VARIABLE_SLACK = ${VARIABLE_SLACK};

export const KIT_CASE_DATA: Record<string, KitCaseData> = ${JSON.stringify(data, null, 2)};

/** NOVA Kit tools plus the two shared converters that belong to the Kit suite. */
export const KIT_SUITE_SLUGS: string[] = ${JSON.stringify([...KIT_KEYS, ...SHARED_IN_KIT_SUITE], null, 2).replace(/\n/g, '\n')};

/** NOVA Lab tools (first half) covered by KitRunner cases. */
export const KIT2_SUITE_SLUGS: string[] = ${JSON.stringify(LAB_RUNNER_KEYS.slice(0, half), null, 2).replace(/\n/g, '\n')};

/** NOVA Lab tools (second half) covered by KitRunner cases. */
export const KIT3_SUITE_SLUGS: string[] = ${JSON.stringify(LAB_RUNNER_KEYS.slice(half), null, 2).replace(/\n/g, '\n')};

/** Lab file-upload tools: first group needs a PDF, second group needs an image. */
export const FILE_PDF_SLUGS: string[] = ${JSON.stringify(KIT2_FILE_SLUGS)};
export const FILE_IMAGE_SLUGS: string[] = ${JSON.stringify(KIT3_FILE_SLUGS)};
`;
writeFileSync(resolve('scripts/qa/kit-case-data.ts'), file);
console.log(`kit-case-data: ${Object.keys(data).length} tools, ${notes.length} default-only, ${problems.length} problems; kit ${KIT_KEYS.length + SHARED_IN_KIT_SUITE.length}, kit2 ${LAB_RUNNER_KEYS.slice(0, half).length}+${KIT2_FILE_SLUGS.length} files, kit3 ${LAB_RUNNER_KEYS.slice(half).length}+${KIT3_FILE_SLUGS.length} files`);
for (const line of notes) console.log('  note:', line);
for (const line of problems) console.log('  PROBLEM:', line);
