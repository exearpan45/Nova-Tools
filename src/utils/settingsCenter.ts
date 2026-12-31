import { DEFAULT_SETTINGS } from '../config/settingsDefaults';
import { SUITE_LIST } from '../data/suitesData';
import type { FontSizeId, ToolSuite, UserSettings } from '../types';

/* ────────────────────────────────────────────────────────────────────────────
 * Settings Center 2.0 — pure logic (no React, no DOM).
 * Everything here is deterministic and covered by scripts/test-mobile-experience.ts.
 * ──────────────────────────────────────────────────────────────────────────── */

export type SettingsCategoryId =
  | 'appearance'
  | 'navigation'
  | 'tools'
  | 'search'
  | 'privacy'
  | 'accessibility'
  | 'about';

export interface SettingsCategoryMeta {
  id: SettingsCategoryId;
  label: string;
  description: string;
  keywords: string[];
}

export interface SettingDefinition {
  key: keyof UserSettings;
  category: SettingsCategoryId;
  label: string;
  description: string;
  keywords: string[];
  /** Values the setting can take, for the controls and tests. */
  kind: 'hex' | 'enum' | 'boolean';
}

/** Valid accent presets offered in the Settings Center (all work on Pure Light). */
export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Indigo', hex: '#5B5FEF' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Sky', hex: '#38A6E8' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Rose', hex: '#F43F5E' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Slate', hex: '#64748B' },
  { name: 'Graphite', hex: '#8A877F' },
];

export const FONT_SIZE_OPTIONS: { id: FontSizeId; label: string; hint: string }[] = [
  { id: 'sm', label: 'Small', hint: 'More content per screen' },
  { id: 'md', label: 'Default', hint: 'Balanced reading size' },
  { id: 'lg', label: 'Large', hint: 'Larger body text' },
];

export const PERFORMANCE_OPTIONS: {
  id: 'auto' | 'low' | 'balanced' | 'full';
  name: string;
  description: string;
}[] = [
  { id: 'auto', name: 'Automatic', description: 'NOVA picks a mode from safe browser hints.' },
  { id: 'low', name: 'Low resource', description: 'Minimal effects, fastest tools.' },
  { id: 'balanced', name: 'Balanced', description: 'Normal animation and rendering.' },
  { id: 'full', name: 'Full experience', description: 'All visual effects and transitions.' },
];

export const SETTINGS_CATEGORIES: SettingsCategoryMeta[] = [
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Pure Light is NOVA’s only theme. Personalise accent, reading size, density and effects.',
    keywords: ['theme', 'colour', 'color', 'accent', 'font', 'text size', 'density', 'compact', 'ambient', 'performance', 'glass'],
  },
  {
    id: 'navigation',
    label: 'Navigation',
    description: 'Control the phone bottom dock. The navigation drawer always stays available from the top bar.',
    keywords: ['dock', 'bottom', 'mobile', 'phone', 'drawer', 'menu', 'badge', 'badges'],
  },
  {
    id: 'tools',
    label: 'Tools',
    description: 'Defaults for Explore and how tools behave on this device.',
    keywords: ['tools', 'category', 'suite', 'download', 'history', 'recent', 'default'],
  },
  {
    id: 'search',
    label: 'Search',
    description: 'What NOVA remembers between searches. Searches run locally against the tool registry.',
    keywords: ['search', 'recent', 'history', 'suggestions', 'keyboard'],
  },
  {
    id: 'privacy',
    label: 'Privacy & Data',
    description: 'Your files, history and settings stay in this browser. Export, import or clear them at any time.',
    keywords: ['privacy', 'data', 'backup', 'export', 'import', 'clear', 'delete', 'storage', 'local', 'confirm'],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    description: 'Motion, contrast, sound feedback and keyboard help.',
    keywords: ['accessibility', 'motion', 'reduced', 'contrast', 'sound', 'audio', 'keyboard', 'shortcuts', 'a11y'],
  },
  {
    id: 'about',
    label: 'About NOVA',
    description: 'Version, credits, install options and the guided tour.',
    keywords: ['about', 'version', 'credits', 'creator', 'install', 'pwa', 'offline', 'tour', 'whats new'],
  },
];

export const SETTING_DEFINITIONS: SettingDefinition[] = [
  {
    key: 'accentColor',
    category: 'appearance',
    label: 'Accent colour',
    description: 'Used for buttons, active states, focus rings and highlights across Pure Light.',
    keywords: ['accent', 'colour', 'color', 'brand', 'indigo', 'violet', 'custom'],
    kind: 'hex',
  },
  {
    key: 'fontSize',
    category: 'appearance',
    label: 'Text size',
    description: 'Scales body text across every page and tool.',
    keywords: ['font', 'text', 'size', 'small', 'large', 'reading'],
    kind: 'enum',
  },
  {
    key: 'compactMode',
    category: 'appearance',
    label: 'Compact UI mode',
    description: 'Tighter margins and padding for dense workspaces.',
    keywords: ['compact', 'density', 'spacing', 'tight'],
    kind: 'boolean',
  },
  {
    key: 'ambientLighting',
    category: 'appearance',
    label: 'Ambient lighting',
    description: 'Soft indigo and sky illumination behind page headers and cards.',
    keywords: ['ambient', 'lighting', 'glow', 'effects', 'background'],
    kind: 'boolean',
  },
  {
    key: 'performanceMode',
    category: 'appearance',
    label: 'Performance mode',
    description: 'Controls animation and blur budgets. No tool is ever disabled by a mode.',
    keywords: ['performance', 'low', 'balanced', 'full', 'automatic', 'speed', 'gpu', 'cpu'],
    kind: 'enum',
  },
  {
    key: 'animations',
    category: 'appearance',
    label: 'Interface animations',
    description: 'Page entrances, dock and drawer transitions and micro-interactions.',
    keywords: ['animation', 'motion', 'transition', 'effects', 'smooth'],
    kind: 'boolean',
  },
  {
    key: 'bottomNav',
    category: 'navigation',
    label: 'Bottom navigation dock',
    description: 'Show the five-item dock (Home, Explore, Search, Workspace, More) on phones. The drawer stays available from the top bar.',
    keywords: ['bottom', 'dock', 'navigation', 'phone', 'mobile', 'bar', 'hide'],
    kind: 'boolean',
  },
  {
    key: 'dockBadges',
    category: 'navigation',
    label: 'Dock count badges',
    description: 'Show a small count of saved tools on the More button in the dock.',
    keywords: ['dock', 'badge', 'badges', 'count', 'favorites', 'saved', 'more'],
    kind: 'boolean',
  },
  {
    key: 'defaultSuite',
    category: 'tools',
    label: 'Default tool category on Explore',
    description: 'The category preselected when you open Explore without a filter.',
    keywords: ['default', 'category', 'suite', 'explore', 'tools', 'start'],
    kind: 'enum',
  },
  {
    key: 'autoDownload',
    category: 'tools',
    label: 'Auto-download finished files',
    description: 'Download a result automatically as soon as processing finishes.',
    keywords: ['download', 'auto', 'save', 'file', 'result'],
    kind: 'boolean',
  },
  {
    key: 'keepHistory',
    category: 'tools',
    label: 'Track recently used tools',
    description: 'Keep a private, on-device list of tools you open.',
    keywords: ['history', 'recent', 'tools', 'track', 'privacy'],
    kind: 'boolean',
  },
  {
    key: 'keepSearchHistory',
    category: 'search',
    label: 'Save recent searches',
    description: 'Remember your last search queries on this device for quick reuse. Turn off to stop saving new queries.',
    keywords: ['search', 'recent', 'history', 'queries', 'save'],
    kind: 'boolean',
  },
  {
    key: 'confirmBeforeClearing',
    category: 'privacy',
    label: 'Confirm before clearing data',
    description: 'Ask before removing history, favorites or other stored data.',
    keywords: ['confirm', 'clear', 'delete', 'protect', 'safety'],
    kind: 'boolean',
  },
  {
    key: 'reducedMotion',
    category: 'accessibility',
    label: 'Reduce motion',
    description: 'Disables non-essential transitions, drawer slides and transforms. Your system setting is respected even when this is off.',
    keywords: ['motion', 'reduced', 'animation', 'vestibular', 'accessibility', 'transitions'],
    kind: 'boolean',
  },
  {
    key: 'highContrast',
    category: 'accessibility',
    label: 'High-contrast borders',
    description: 'Strengthens card boundaries and focus outlines.',
    keywords: ['contrast', 'borders', 'focus', 'outline', 'visibility', 'accessibility'],
    kind: 'boolean',
  },
  {
    key: 'soundEffects',
    category: 'accessibility',
    label: 'Sound feedback',
    description: 'Short synthesised click and success chimes for actions and timer alerts. Off by default.',
    keywords: ['sound', 'audio', 'chime', 'click', 'feedback', 'accessibility'],
    kind: 'boolean',
  },
];

const VALID_FONT_SIZES: FontSizeId[] = ['sm', 'md', 'lg'];
const VALID_PERF = ['auto', 'low', 'balanced', 'full'] as const;
const VALID_SUITE_IDS = new Set<string>(SUITE_LIST.map((suite) => suite.id));

export function isValidAccentHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim());
}

export function normalizeAccentHex(value: unknown, fallback = DEFAULT_SETTINGS.accentColor): string {
  if (!isValidAccentHex(value)) return fallback;
  return value.trim().toLowerCase();
}

export function isValidDefaultSuite(value: unknown): value is ToolSuite | 'all' {
  return value === 'all' || (typeof value === 'string' && VALID_SUITE_IDS.has(value));
}

/**
 * Coerce any untrusted input (localStorage, imported backup) into a complete,
 * valid UserSettings object. Invalid or missing values fall back to defaults.
 * NOVA is pure light, so the resolved theme is always `light`.
 */
export function normalizeSettings(raw: unknown): UserSettings {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const base = DEFAULT_SETTINGS;
  const bool = (key: keyof UserSettings, fallback: boolean): boolean =>
    typeof input[key] === 'boolean' ? (input[key] as boolean) : fallback;

  return {
    theme: 'light',
    accentColor: normalizeAccentHex(input.accentColor, base.accentColor),
    fontSize: VALID_FONT_SIZES.includes(input.fontSize as FontSizeId)
      ? (input.fontSize as FontSizeId)
      : (base.fontSize as FontSizeId),
    animations: bool('animations', !!base.animations),
    compactMode: bool('compactMode', !!base.compactMode),
    defaultSuite: isValidDefaultSuite(input.defaultSuite)
      ? (input.defaultSuite as ToolSuite | 'all')
      : (base.defaultSuite as ToolSuite | 'all'),
    autoDownload: bool('autoDownload', !!base.autoDownload),
    keepHistory: bool('keepHistory', !!base.keepHistory),
    confirmBeforeClearing: bool('confirmBeforeClearing', !!base.confirmBeforeClearing),
    reducedMotion: bool('reducedMotion', !!base.reducedMotion),
    highContrast: bool('highContrast', !!base.highContrast),
    soundEffects: bool('soundEffects', !!base.soundEffects),
    ambientLighting: bool('ambientLighting', !!base.ambientLighting),
    performanceMode: VALID_PERF.includes(input.performanceMode as (typeof VALID_PERF)[number])
      ? (input.performanceMode as (typeof VALID_PERF)[number])
      : (base.performanceMode ?? 'auto'),
    bottomNav: bool('bottomNav', base.bottomNav !== false),
    dockBadges: bool('dockBadges', base.dockBadges !== false),
    keepSearchHistory: bool('keepSearchHistory', base.keepSearchHistory !== false),
  };
}

const COMPARED_KEYS: (keyof UserSettings)[] = [
  'theme',
  'accentColor',
  'fontSize',
  'animations',
  'compactMode',
  'defaultSuite',
  'autoDownload',
  'keepHistory',
  'confirmBeforeClearing',
  'reducedMotion',
  'highContrast',
  'soundEffects',
  'ambientLighting',
  'performanceMode',
  'bottomNav',
  'dockBadges',
  'keepSearchHistory',
];

/** Compare one setting value; accent colours are hex and compare case-insensitively. */
function settingValuesEqual(key: keyof UserSettings, a: unknown, b: unknown): boolean {
  if (key === 'accentColor') return String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
  return (a ?? null) === (b ?? null);
}

/** True when two settings objects are equivalent for every user-facing key. */
export function settingsEqual(a: UserSettings, b: UserSettings): boolean {
  return COMPARED_KEYS.every((key) => settingValuesEqual(key, a[key], b[key]));
}

/** Only the keys that differ between the saved settings and the draft. */
export function pickSettingsChanges(saved: UserSettings, draft: UserSettings): Partial<UserSettings> {
  const patch: Partial<UserSettings> = {};
  for (const key of COMPARED_KEYS) {
    if (!settingValuesEqual(key, saved[key], draft[key])) {
      // Each key is written back with its own type; the cast keeps this helper generic.
      (patch as Record<string, unknown>)[key] = draft[key];
    }
  }
  return patch;
}

/** Count of settings in the draft that differ from the saved values. */
export function countPendingChanges(saved: UserSettings, draft: UserSettings): number {
  return COMPARED_KEYS.filter((key) => !settingValuesEqual(key, saved[key], draft[key])).length;
}

/** Definition keys that belong to a category. */
export function settingKeysForCategory(category: SettingsCategoryId): (keyof UserSettings)[] {
  return SETTING_DEFINITIONS.filter((def) => def.category === category).map((def) => def.key);
}

/** Defaults only for the keys belonging to a category — used by "Reset section". */
export function categoryDefaults(category: SettingsCategoryId): Partial<UserSettings> {
  const out: Partial<UserSettings> = {};
  for (const key of settingKeysForCategory(category)) {
    (out as Record<string, unknown>)[key] = DEFAULT_SETTINGS[key];
  }
  return out;
}

/** Reset the whole draft to NOVA defaults (does not persist until applied). */
export function resetDraftToDefaults(): UserSettings {
  return { ...DEFAULT_SETTINGS };
}

/** Apply a category reset to a draft and re-validate the result. */
export function resetCategoryInDraft(draft: UserSettings, category: SettingsCategoryId): UserSettings {
  return normalizeSettings({ ...draft, ...categoryDefaults(category) });
}

function tokenize(query: string): string[] {
  return query.toLowerCase().trim().split(/\s+/).filter(Boolean);
}

function textMatches(haystack: string, tokens: string[]): boolean {
  const lower = haystack.toLowerCase();
  return tokens.every((token) => lower.includes(token));
}

/** True when a single setting matches every whitespace-separated search token. */
export function settingMatchesQuery(def: SettingDefinition, query: string): boolean {
  const tokens = tokenize(query);
  if (tokens.length === 0) return true;
  const category = SETTINGS_CATEGORIES.find((c) => c.id === def.category);
  const haystack = [def.label, def.description, def.key, category?.label || '', ...def.keywords].join(' ');
  return textMatches(haystack, tokens);
}

/** True when a category itself (label, description, keywords) matches the query. */
export function categoryMatchesQuery(meta: SettingsCategoryMeta, query: string): boolean {
  const tokens = tokenize(query);
  if (tokens.length === 0) return true;
  return textMatches([meta.label, meta.description, ...meta.keywords].join(' '), tokens);
}

export interface SettingsSearchResult {
  query: string;
  categoryIds: SettingsCategoryId[];
  settingKeys: (keyof UserSettings)[];
}

/**
 * Search the Settings Center. A category is visible when its own text matches
 * or when at least one of its settings matches. Within a visible category only
 * matching settings are shown.
 */
export function searchSettings(query: string): SettingsSearchResult {
  const trimmed = query.trim();
  const tokens = tokenize(trimmed);
  if (tokens.length === 0) {
    return {
      query: '',
      categoryIds: SETTINGS_CATEGORIES.map((c) => c.id),
      settingKeys: SETTING_DEFINITIONS.map((d) => d.key),
    };
  }
  const settingKeys = SETTING_DEFINITIONS.filter((def) => settingMatchesQuery(def, trimmed)).map((def) => def.key);
  const categoryIds = SETTINGS_CATEGORIES.filter((meta) => {
    if (categoryMatchesQuery(meta, trimmed)) return true;
    return SETTING_DEFINITIONS.some((def) => def.category === meta.id && settingMatchesQuery(def, trimmed));
  }).map((meta) => meta.id);
  return { query: trimmed, categoryIds, settingKeys };
}

/* ── Backup (import) inspection ─────────────────────────────────────────── */

export interface BackupSummary {
  app: string;
  version: string;
  exportedAt: string | null;
  counts: {
    favorites: number;
    recentTools: number;
    workflows: number;
    collections: number;
    snippets: number;
    focusSessions: number;
    hasSettings: boolean;
    hasWorkspaceNote: boolean;
    workspaceTasks: number;
  };
  settingsChanges: Partial<UserSettings>;
}

export type BackupInspection =
  | { ok: true; summary: BackupSummary }
  | { ok: false; error: string };

/**
 * Validate a backup file before it is offered for restore. Never throws.
 * Settings that would change are normalised so the preview matches what import applies.
 */
export function inspectBackup(jsonString: string, current: UserSettings = DEFAULT_SETTINGS): BackupInspection {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { ok: false, error: 'That file is not valid JSON. Choose a NOVA backup (.json) exported from Settings.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid backup format. Expected a JSON object exported from NOVA Tools.' };
  }
  const obj = parsed as Record<string, unknown>;
  const arr = (value: unknown) => (Array.isArray(value) ? value : []);
  const knownKeys = ['favorites', 'recentTools', 'settings', 'workflows', 'collections', 'snippets', 'widgetLayout', 'focusSessions', 'workspaceNote', 'workspaceTasks', 'app', 'version', 'exportedAt'];
  if (!knownKeys.some((key) => key in obj)) {
    return { ok: false, error: 'This JSON does not look like a NOVA backup. Nothing was imported.' };
  }
  const rawSettings = obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)
    ? (obj.settings as Record<string, unknown>)
    : null;
  const merged = rawSettings ? normalizeSettings({ ...current, ...rawSettings }) : normalizeSettings(current);
  const settingsChanges = rawSettings ? pickSettingsChanges(normalizeSettings(current), merged) : {};
  const counts = {
    favorites: arr(obj.favorites).length,
    recentTools: arr(obj.recentTools).length,
    workflows: arr(obj.workflows).length,
    collections: arr(obj.collections).length,
    snippets: arr(obj.snippets).length,
    focusSessions: arr(obj.focusSessions).length,
    hasSettings: Boolean(rawSettings),
    hasWorkspaceNote: typeof obj.workspaceNote === 'string' && obj.workspaceNote.length > 0,
    workspaceTasks: arr(obj.workspaceTasks).length,
  };
  return {
    ok: true,
    summary: {
      app: typeof obj.app === 'string' ? obj.app : 'Unknown app',
      version: typeof obj.version === 'string' ? obj.version : 'unknown',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null,
      counts,
      settingsChanges,
    },
  };
}
