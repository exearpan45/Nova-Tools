import type { ToolDefinition } from '../types';

/**
 * ATLAS workflow templates.
 *
 * Every registered tool resolves to exactly one interface template. The
 * template only decides presentation (stage attributes, labels and layout
 * emphasis); no tool logic, handler or data flow depends on it.
 */
export type ToolWorkflowTemplate = 'image' | 'pdf' | 'text' | 'code' | 'data' | 'calc' | 'generator';

export interface ToolWorkflowMeta {
  id: ToolWorkflowTemplate;
  /** Kicker shown above the workspace title. */
  label: string;
  /** Short chip shown next to the template label. */
  stageLabel: string;
  /** One-line explanation of what happens inside this workspace. */
  blurb: string;
}

export const TOOL_TEMPLATES: Record<ToolWorkflowTemplate, ToolWorkflowMeta> = {
  image: {
    id: 'image',
    label: 'Image workspace',
    stageLabel: 'Media',
    blurb: 'Load an image, adjust it in the panel, then compare and download the result. Nothing leaves this browser tab.',
  },
  pdf: {
    id: 'pdf',
    label: 'PDF workspace',
    stageLabel: 'Documents',
    blurb: 'Choose your documents, set the operation options, then process and download the finished files locally.',
  },
  text: {
    id: 'text',
    label: 'Text workspace',
    stageLabel: 'Writing',
    blurb: 'Write or paste your text, apply the tool, then copy or export the result.',
  },
  code: {
    id: 'code',
    label: 'Developer workspace',
    stageLabel: 'Code',
    blurb: 'Paste structured input, run the tool, then copy or download the formatted output.',
  },
  data: {
    id: 'data',
    label: 'Converter workspace',
    stageLabel: 'Data',
    blurb: 'Enter the value or upload a file, choose the units or format, and read the converted result.',
  },
  calc: {
    id: 'calc',
    label: 'Calculator workspace',
    stageLabel: 'Numbers',
    blurb: 'Set the values and read the result as it updates — keyboard friendly and instant.',
  },
  generator: {
    id: 'generator',
    label: 'Generator workspace',
    stageLabel: 'Live preview',
    blurb: 'Adjust the options, preview the result live, then copy or download it.',
  },
};

export const TOOL_TEMPLATE_IDS: ToolWorkflowTemplate[] = ['image', 'pdf', 'text', 'code', 'data', 'calc', 'generator'];

/** Purpose suites and the workflow template they belong to. */
const SUITE_TEMPLATE: Record<string, ToolWorkflowTemplate> = {
  image: 'image',
  pdf: 'pdf',
  text: 'text',
  writing: 'text',
  developer: 'code',
  data: 'data',
  utility: 'data',
  calculators: 'calc',
  student: 'calc',
  web: 'generator',
  design: 'generator',
  security: 'generator',
  kit: 'data',
};

/** NOVA Kit tools are grouped by their catalogue category instead of one batch. */
const KIT_CATEGORY_TEMPLATE: Record<string, ToolWorkflowTemplate> = {
  'Image Tools': 'image',
  'PDF Tools': 'pdf',
  'Text Tools': 'text',
  'Writing Tools': 'text',
  'Developer Tools': 'code',
  'Converters': 'data',
  'Calculators': 'calc',
  'Generators': 'generator',
};

/** Per-tool overrides where the suite default does not match the workflow. */
const SLUG_TEMPLATE: Record<string, ToolWorkflowTemplate> = {
  // Utility suite: timers, clocks and random pickers behave like calculators.
  'world-clock': 'calc',
  'countdown-timer': 'calc',
  'random-number': 'calc',
  'random-choice': 'calc',
  'random-date-generator': 'calc',
  'unit-converter': 'data',
  'number-to-words': 'data',
  // Kit generators that are really validators/checkers stay in the converter template.
  'card-number-validator': 'data',
  'iban-validator': 'data',
  'email-validator': 'data',
  // Developer-suite tools that are visual generators.
  'chart-generator': 'generator',
  'css-button-generator': 'generator',
  'open-graph-preview': 'generator',
  // Image generators that produce artwork rather than editing a photo.
  'image-sprite-sheet-generator': 'image',
  'responsive-image-generator': 'image',
};

export function getToolTemplate(
  tool: Pick<ToolDefinition, 'slug' | 'suite' | 'category'>,
): ToolWorkflowTemplate {
  const override = SLUG_TEMPLATE[tool.slug];
  if (override) return override;
  if (tool.suite === 'kit') return (tool.category && KIT_CATEGORY_TEMPLATE[tool.category]) || 'data';
  return (tool.suite && SUITE_TEMPLATE[tool.suite]) || 'data';
}

export function getToolTemplateMeta(
  tool: Pick<ToolDefinition, 'slug' | 'suite' | 'category'>,
): ToolWorkflowMeta {
  return TOOL_TEMPLATES[getToolTemplate(tool)];
}
