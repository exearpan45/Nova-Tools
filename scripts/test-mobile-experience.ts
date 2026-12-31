/**
 * Mobile Experience 2.0 + Settings Center 2.0 logic checks.
 * Covers persisted defaults, settings normalisation, draft diffing, category
 * resets, Settings Center search and backup inspection. No DOM required.
 * Run: npx tsx scripts/test-mobile-experience.ts
 */
import { DEFAULT_SETTINGS } from '../src/config/settingsDefaults';
import { SUITE_LIST } from '../src/data/suitesData';
import type { UserSettings } from '../src/types';
import {
  ACCENT_PRESETS,
  FONT_SIZE_OPTIONS,
  PERFORMANCE_OPTIONS,
  SETTINGS_CATEGORIES,
  SETTING_DEFINITIONS,
  categoryDefaults,
  categoryMatchesQuery,
  countPendingChanges,
  inspectBackup,
  isValidAccentHex,
  isValidDefaultSuite,
  normalizeAccentHex,
  normalizeSettings,
  pickSettingsChanges,
  resetCategoryInDraft,
  resetDraftToDefaults,
  searchSettings,
  settingKeysForCategory,
  settingMatchesQuery,
  settingsEqual,
} from '../src/utils/settingsCenter';

let failures = 0;
let checks = 0;
function check(condition: unknown, message: string) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error('FAIL:', message);
  }
}

/* ── 1. Defaults ──────────────────────────────────────────────────────── */
check(DEFAULT_SETTINGS.theme === 'light', 'default theme is pure light');
check(DEFAULT_SETTINGS.accentColor === '#5B5FEF', 'default accent is indigo #5B5FEF');
check(DEFAULT_SETTINGS.fontSize === 'md', 'default font size is md');
check(DEFAULT_SETTINGS.performanceMode === 'auto', 'default performance mode is auto');
check(DEFAULT_SETTINGS.bottomNav === true, 'bottom dock is on by default');
check(DEFAULT_SETTINGS.dockBadges === true, 'dock badges are on by default');
check(DEFAULT_SETTINGS.keepSearchHistory === true, 'search history is kept by default');
check(DEFAULT_SETTINGS.reducedMotion === false, 'reduce motion is off by default');
check(DEFAULT_SETTINGS.soundEffects === false, 'sound feedback is off by default');
check(isValidAccentHex(DEFAULT_SETTINGS.accentColor), 'default accent is a valid 6-digit hex');

for (const raw of [undefined, null, 'nope', 42, [], true, {}]) {
  check(settingsEqual(normalizeSettings(raw), DEFAULT_SETTINGS), `normalizeSettings(${JSON.stringify(raw)}) falls back to defaults`);
}

/* ── 2. Definition integrity ──────────────────────────────────────────── */
const categoryIds = new Set(SETTINGS_CATEGORIES.map((c) => c.id));
check(SETTINGS_CATEGORIES.length === 7, 'seven Settings Center categories');
check(
  ['appearance', 'navigation', 'tools', 'search', 'privacy', 'accessibility', 'about'].every((id) => categoryIds.has(id as never)),
  'all required categories are present (no Notifications category — NOVA has no push notifications)',
);
check(!categoryIds.has('notifications' as never), 'notifications category is omitted because it is not real');

const seenKeys = new Set<string>();
for (const def of SETTING_DEFINITIONS) {
  check(!seenKeys.has(def.key), `setting key ${def.key} is defined once`);
  seenKeys.add(def.key);
  check(categoryIds.has(def.category), `${def.key} belongs to a real category`);
  check(def.label.length > 2 && def.description.length > 10, `${def.key} has a label and description`);
  check(def.keywords.length >= 3, `${def.key} has search keywords`);
  check(def.key in DEFAULT_SETTINGS, `${def.key} exists in DEFAULT_SETTINGS`);
  const value = DEFAULT_SETTINGS[def.key];
  if (def.kind === 'hex') check(isValidAccentHex(value), `${def.key} default is a hex colour`);
  if (def.kind === 'boolean') check(typeof value === 'boolean', `${def.key} default is boolean`);
  if (def.kind === 'enum') check(typeof value === 'string', `${def.key} default is a string enum`);
}
for (const category of SETTINGS_CATEGORIES) {
  check(category.label.length > 2 && category.description.length > 10, `${category.id} has label and description`);
  const keys = settingKeysForCategory(category.id);
  if (category.id !== 'about') check(keys.length >= 1, `${category.id} has at least one setting`);
  if (category.id === 'about') check(keys.length === 0, 'about category has no settings (links and info only)');
  for (const key of keys) {
    check(DEFAULT_SETTINGS[key] === categoryDefaults(category.id)[key], `${category.id} defaults match DEFAULT_SETTINGS for ${key}`);
  }
}
check(seenKeys.size === SETTING_DEFINITIONS.length, 'no duplicate setting definitions');

/* ── 3. Accent presets and options ────────────────────────────────────── */
const presetHexes = ACCENT_PRESETS.map((p) => p.hex.toLowerCase());
check(new Set(presetHexes).size === ACCENT_PRESETS.length, 'accent presets are unique');
check(presetHexes.every((hex) => isValidAccentHex(hex)), 'every accent preset is a valid hex');
check(presetHexes.includes(DEFAULT_SETTINGS.accentColor.toLowerCase()), 'default accent is among the presets');
check(FONT_SIZE_OPTIONS.length === 3 && FONT_SIZE_OPTIONS.every((o) => ['sm', 'md', 'lg'].includes(o.id)), 'three font size options');
check(
  PERFORMANCE_OPTIONS.map((o) => o.id).join(',') === 'auto,low,balanced,full',
  'performance options cover auto, low, balanced, full',
);

/* ── 4. Normalisation of untrusted values ─────────────────────────────── */
check(normalizeAccentHex('#ABCDEF') === '#abcdef', 'accent hex is lower-cased');
check(normalizeAccentHex(' #12ab34 ') === '#12ab34', 'accent hex is trimmed');
check(normalizeAccentHex('#fff') === '#5B5FEF', '3-digit hex falls back to default');
check(normalizeAccentHex('red') === '#5B5FEF', 'named colour falls back to default');
check(normalizeAccentHex(123) === '#5B5FEF', 'numeric accent falls back to default');
check(normalizeAccentHex(null, '#8B5CF6') === '#8B5CF6', 'custom fallback accent is honoured');

for (const size of ['sm', 'md', 'lg'] as const) {
  check(normalizeSettings({ fontSize: size }).fontSize === size, `font size ${size} is preserved`);
}
check(normalizeSettings({ fontSize: 'xl' }).fontSize === 'md', 'unknown font size falls back to md');
check(normalizeSettings({ fontSize: 3 }).fontSize === 'md', 'numeric font size falls back to md');

check(normalizeSettings({ defaultSuite: 'image' }).defaultSuite === 'image', 'valid default suite is preserved');
check(normalizeSettings({ defaultSuite: 'all' }).defaultSuite === 'all', 'default suite all is preserved');
check(normalizeSettings({ defaultSuite: 'nonsense' }).defaultSuite === 'all', 'unknown default suite falls back to all');
check(isValidDefaultSuite('all') && isValidDefaultSuite(SUITE_LIST[0].id) && !isValidDefaultSuite('image;drop'), 'default suite validation');

for (const mode of ['auto', 'low', 'balanced', 'full'] as const) {
  check(normalizeSettings({ performanceMode: mode }).performanceMode === mode, `performance mode ${mode} is preserved`);
}
check(normalizeSettings({ performanceMode: 'turbo' }).performanceMode === 'auto', 'unknown performance mode falls back to auto');

check(normalizeSettings({ theme: 'amoled' }).theme === 'light', 'stored amoled theme resolves to light');
check(normalizeSettings({ theme: 'dark' }).theme === 'light', 'stored dark theme resolves to light');
check(normalizeSettings({ theme: 'system' }).theme === 'light', 'stored system theme resolves to light');

const booleanKeys: (keyof UserSettings)[] = [
  'animations', 'compactMode', 'autoDownload', 'keepHistory', 'confirmBeforeClearing',
  'reducedMotion', 'highContrast', 'soundEffects', 'ambientLighting', 'bottomNav', 'dockBadges', 'keepSearchHistory',
];
const allFalse: Record<string, unknown> = {};
for (const key of booleanKeys) allFalse[key] = false;
const normalizedFalse = normalizeSettings(allFalse);
for (const key of booleanKeys) {
  check(normalizedFalse[key] === false, `${key}=false is preserved (not replaced by a truthy default)`);
  check(normalizeSettings({ [key]: 'false' })[key] === DEFAULT_SETTINGS[key], `${key} rejects string "false"`);
  check(normalizeSettings({ [key]: 1 })[key] === DEFAULT_SETTINGS[key], `${key} rejects number 1`);
  check(normalizeSettings({ [key]: null })[key] === DEFAULT_SETTINGS[key], `${key} rejects null`);
}
const withExtra = normalizeSettings({ ...DEFAULT_SETTINGS, injected: 'evil', __proto__: { polluted: true } }) as unknown as Record<string, unknown>;
check(!('injected' in withExtra), 'unknown keys are dropped during normalisation');
check(!('polluted' in withExtra), 'prototype keys are not copied through normalisation');
check(Object.keys(withExtra).length === Object.keys(DEFAULT_SETTINGS).length, 'normalised settings have exactly the known keys');

const validDraft: UserSettings = {
  ...DEFAULT_SETTINGS,
  accentColor: '#ABCDEF',
  fontSize: 'lg',
  compactMode: true,
  defaultSuite: 'image',
  keepSearchHistory: false,
  bottomNav: false,
  reducedMotion: true,
  performanceMode: 'low',
  theme: 'dark',
} as UserSettings;
const normalizedValid = normalizeSettings(validDraft);
check(normalizedValid.accentColor === '#abcdef', 'valid accent is preserved and lower-cased');
check(normalizedValid.fontSize === 'lg' && normalizedValid.compactMode === true && normalizedValid.defaultSuite === 'image', 'valid draft values survive normalisation');
check(normalizedValid.keepSearchHistory === false && normalizedValid.bottomNav === false && normalizedValid.reducedMotion === true, 'valid draft booleans survive normalisation');
check(normalizedValid.performanceMode === 'low' && normalizedValid.theme === 'light', 'draft performance survives; theme always light');

/* ── 5. Draft diffing, applying and resetting ─────────────────────────── */
check(settingsEqual(DEFAULT_SETTINGS, normalizeSettings({})), 'default equals normalised defaults');
check(countPendingChanges(DEFAULT_SETTINGS, DEFAULT_SETTINGS) === 0, 'no pending changes for identical settings');

const changedDraft: UserSettings = normalizeSettings({ ...DEFAULT_SETTINGS, accentColor: '#8B5CF6', bottomNav: false, fontSize: 'lg' });
check(!settingsEqual(DEFAULT_SETTINGS, changedDraft), 'changed draft is not equal to saved');
check(countPendingChanges(DEFAULT_SETTINGS, changedDraft) === 3, 'three pending changes counted');
const patch = pickSettingsChanges(DEFAULT_SETTINGS, changedDraft);
check(Object.keys(patch).sort().join(',') === 'accentColor,bottomNav,fontSize', 'patch contains only changed keys');
check(settingsEqual(normalizeSettings({ ...DEFAULT_SETTINGS, ...patch }), changedDraft), 'applying the patch reproduces the draft');
const appliedSaved = normalizeSettings({ ...DEFAULT_SETTINGS, ...patch });
check(countPendingChanges(appliedSaved, changedDraft) === 0, 'no pending changes after applying (saved baseline becomes the draft)');
check(countPendingChanges(DEFAULT_SETTINGS, appliedSaved) === 3, 'applied settings still differ from factory defaults until reset');

const navigationDraft = normalizeSettings({ ...DEFAULT_SETTINGS, bottomNav: false, dockBadges: false, compactMode: true, accentColor: '#22C55E' });
const afterAppearanceReset = resetCategoryInDraft(navigationDraft, 'appearance');
check(afterAppearanceReset.accentColor?.toLowerCase() === '#5b5fef' && afterAppearanceReset.compactMode === false, 'appearance reset restores appearance defaults');
check(afterAppearanceReset.bottomNav === false && afterAppearanceReset.dockBadges === false, 'appearance reset leaves navigation draft changes alone');
const afterNavigationReset = resetCategoryInDraft(navigationDraft, 'navigation');
check(afterNavigationReset.bottomNav === true && afterNavigationReset.dockBadges === true, 'navigation reset restores dock defaults');
check(afterNavigationReset.accentColor?.toLowerCase() === '#22c55e', 'navigation reset leaves appearance draft changes alone');
check(countPendingChanges(DEFAULT_SETTINGS, normalizeSettings({ ...changedDraft, accentColor: '#5b5fef' })) === 2, 'case-only accent difference counts as no change');
check(settingsEqual(resetCategoryInDraft(navigationDraft, 'privacy'), navigationDraft), 'resetting an unchanged category keeps the draft equal');

const freshDefaults = resetDraftToDefaults();
check(settingsEqual(freshDefaults, DEFAULT_SETTINGS), 'resetDraftToDefaults equals defaults');
check(freshDefaults !== DEFAULT_SETTINGS, 'resetDraftToDefaults returns a fresh object');
freshDefaults.accentColor = '#000000';
check(DEFAULT_SETTINGS.accentColor === '#5B5FEF', 'mutating a reset draft does not mutate DEFAULT_SETTINGS');

/* ── 6. Settings Center search ────────────────────────────────────────── */
const all = searchSettings('');
check(all.categoryIds.length === SETTINGS_CATEGORIES.length, 'empty query returns every category');
check(all.settingKeys.length === SETTING_DEFINITIONS.length, 'empty query returns every setting');
check(searchSettings('   ').categoryIds.length === SETTINGS_CATEGORIES.length, 'whitespace-only query behaves like empty');

const dockSearch = searchSettings('dock');
check(dockSearch.categoryIds.includes('navigation'), '"dock" finds the Navigation category');
check(dockSearch.settingKeys.includes('bottomNav') && dockSearch.settingKeys.includes('dockBadges'), '"dock" finds both dock settings');
check(!dockSearch.settingKeys.includes('accentColor'), '"dock" does not match accent colour');

const motionSearch = searchSettings('motion');
check(motionSearch.settingKeys.includes('reducedMotion'), '"motion" finds Reduce motion');
check(motionSearch.settingKeys.includes('animations'), '"motion" finds Interface animations via keywords');
check(motionSearch.categoryIds.includes('accessibility'), '"motion" surfaces the Accessibility category');

const sizeSearch = searchSettings('TEXT SIZE');
check(sizeSearch.settingKeys.includes('fontSize'), '"TEXT SIZE" is case-insensitive and finds Text size');
check(!sizeSearch.settingKeys.includes('bottomNav'), '"TEXT SIZE" does not match unrelated settings');

const colourSearch = searchSettings('colour');
check(colourSearch.settingKeys.includes('accentColor'), 'British spelling "colour" finds Accent colour');

check(searchSettings('indigo').settingKeys.includes('accentColor'), '"indigo" finds Accent colour via keywords');
check(searchSettings('recent searches').settingKeys.includes('keepSearchHistory'), 'multi-word query "recent searches" finds Save recent searches');
check(searchSettings('backup').categoryIds.includes('privacy'), '"backup" surfaces the Privacy & Data category');
check(searchSettings('privacy').categoryIds.includes('privacy'), 'category label matches itself');

const noneSearch = searchSettings('zzzz-not-a-setting');
check(noneSearch.categoryIds.length === 0 && noneSearch.settingKeys.length === 0, 'nonsense query returns nothing');
check(searchSettings('!!').settingKeys.length === 0, 'punctuation-only query returns nothing');

const accentDef = SETTING_DEFINITIONS.find((d) => d.key === 'accentColor')!;
check(settingMatchesQuery(accentDef, '') === true, 'every setting matches the empty query');
const privacyMeta = SETTINGS_CATEGORIES.find((c) => c.id === 'privacy')!;
check(categoryMatchesQuery(privacyMeta, 'local storage') === true, 'category keyword search works');
check(categoryMatchesQuery(privacyMeta, 'zzzz') === false, 'category non-match returns false');

/* ── 7. Backup inspection ─────────────────────────────────────────────── */
const invalidJson = inspectBackup('{ not json');
check(!invalidJson.ok, 'malformed JSON is rejected');
if (!invalidJson.ok) check(/valid JSON/i.test(invalidJson.error), 'malformed JSON error explains the problem');

const arrayBackup = inspectBackup('[1,2,3]');
check(!arrayBackup.ok, 'JSON array is rejected as a backup');
const emptyObject = inspectBackup('{}');
check(!emptyObject.ok, 'empty object is rejected as a backup');
if (!emptyObject.ok) check(/Nothing was imported/i.test(emptyObject.error), 'rejected backup states nothing was imported');
check(!inspectBackup('null').ok && !inspectBackup('"text"').ok, 'null and string backups are rejected');

const exported = {
  app: 'NOVA TOOLS',
  version: '2.2.0',
  exportedAt: '2026-12-30T10:00:00.000Z',
  favorites: ['image-compressor', 'pdf-merger'],
  recentTools: [{ slug: 'qr-generator' }],
  settings: { accentColor: '#22C55E', bottomNav: false, fontSize: 'huge', theme: 'amoled', unknown: true },
  workflows: [{ id: 'w1' }],
  collections: [],
  snippets: ['a', 'b', 'c'],
  focusSessions: [],
  workspaceNote: 'hello',
  workspaceTasks: [{ id: 1 }],
};
const good = inspectBackup(JSON.stringify(exported), DEFAULT_SETTINGS);
check(good.ok, 'valid backup is accepted');
if (good.ok) {
  const s = good.summary;
  check(s.app === 'NOVA TOOLS' && s.version === '2.2.0', 'backup app and version are reported');
  check(s.exportedAt === '2026-12-30T10:00:00.000Z', 'backup export date is reported');
  check(s.counts.favorites === 2 && s.counts.recentTools === 1 && s.counts.collections === 0 && s.counts.snippets === 3, 'backup list counts are accurate');
  check(s.counts.workflows === 1 && s.counts.focusSessions === 0 && s.counts.workspaceTasks === 1, 'backup workflow/task counts are accurate');
  check(s.counts.hasSettings === true && s.counts.hasWorkspaceNote === true, 'backup flags for settings and notes are accurate');
  check(s.settingsChanges.accentColor === '#22c55e', 'backup accent is normalised in the preview');
  check(s.settingsChanges.bottomNav === false, 'backup dock preference is shown as a change');
  check(!('fontSize' in s.settingsChanges), 'invalid backed-up font size is ignored, not shown as a change');
  check(!('theme' in s.settingsChanges), 'dark theme in a backup cannot override Pure Light');
  check(Object.keys(s.settingsChanges).length === 2, 'only real settings changes are listed');
}

const sameSettings = inspectBackup(JSON.stringify({ settings: { ...DEFAULT_SETTINGS, accentColor: '#5b5fef', theme: 'dark' } }), DEFAULT_SETTINGS);
check(sameSettings.ok, 'backup with only settings is accepted');
if (sameSettings.ok) {
  check(Object.keys(sameSettings.summary.settingsChanges).length === 0, 'unchanged settings produce no pending changes');
  check(sameSettings.summary.counts.hasSettings === true, 'settings flag is true when settings exist');
}

const minimal = inspectBackup(JSON.stringify({ favorites: [] }));
check(minimal.ok, 'minimal backup with only favorites is accepted');
if (minimal.ok) {
  check(minimal.summary.app === 'Unknown app' && minimal.summary.version === 'unknown' && minimal.summary.exportedAt === null, 'missing metadata falls back safely');
  check(minimal.summary.counts.hasSettings === false, 'missing settings flag is false');
}

const previewFromCurrent = inspectBackup(JSON.stringify({ settings: { ...DEFAULT_SETTINGS, compactMode: true, keepSearchHistory: false } }), DEFAULT_SETTINGS);
if (previewFromCurrent.ok) {
  check(previewFromCurrent.summary.settingsChanges.compactMode === true, 'compact mode change from backup is detected');
  check(previewFromCurrent.summary.settingsChanges.keepSearchHistory === false, 'search history change from backup is detected');
  check(Object.keys(previewFromCurrent.summary.settingsChanges).length === 2, 'exactly the two changed settings are detected');
}

if (failures) {
  console.error(`\n${failures} of ${checks} Mobile Experience 2.0 check(s) failed.`);
  process.exit(1);
}
console.log(`PASS: ${checks} Mobile Experience 2.0 (settings logic) checks passed.`);
