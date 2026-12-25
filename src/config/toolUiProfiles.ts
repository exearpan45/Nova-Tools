import type { ToolDefinition } from '../types';

/**
 * Presentation profiles for individual tool workspaces.
 * They only choose spacing and result emphasis; tool behaviour is untouched.
 */
export type ToolUiProfile =
  | 'calculator'
  | 'code'
  | 'data'
  | 'document'
  | 'file'
  | 'picker'
  | 'text'
  | 'visual'
  | 'workspace';

const SUITE_PROFILES: Record<string, ToolUiProfile> = {
  calculators: 'calculator',
  data: 'data',
  design: 'visual',
  developer: 'code',
  image: 'file',
  kit: 'workspace',
  pdf: 'document',
  security: 'code',
  student: 'calculator',
  text: 'text',
  utility: 'picker',
  web: 'visual',
  writing: 'text',
};

const SLUG_PROFILES: Record<string, ToolUiProfile> = {
  'chart-generator': 'data',
  'code-playground': 'code',
  'color-picker-image': 'visual',
  'css-button-generator': 'visual',
  'css-gradient-generator': 'visual',
  'file-inspector': 'file',
  'glassmorphism-generator': 'visual',
  'gradient-generator': 'visual',
  'hex-color-tools': 'visual',
  'image-sprite-sheet-generator': 'visual',
  'open-graph-preview': 'visual',
  'periodic-table': 'data',
  'qr-generator': 'visual',
  'responsive-image-generator': 'visual',
  'robots-txt-generator': 'code',
  'svg-previewer': 'visual',
  'url-parser': 'code',
  'url-shortener-ui': 'code',
};

export function getToolUiProfile(tool: Pick<ToolDefinition, 'slug' | 'suite'>): ToolUiProfile {
  return SLUG_PROFILES[tool.slug] || SUITE_PROFILES[tool.suite] || 'workspace';
}
