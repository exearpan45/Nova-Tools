import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Compass, Cpu, Database,
  Download, Eye, FileText, Gauge, Heart, Info, Keyboard, Leaf, Palette, RotateCcw,
  Search, Share, ShieldCheck, Smartphone, Sparkles, Sliders, Trash2, Undo2, Upload, X, Zap,
  type LucideIcon,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { useToast } from '../context/ToastContext';
import { SUITE_LIST } from '../data/suitesData';
import type { FontSizeId, ToolSuite, UserSettings } from '../types';
import { currentPerformanceMode, MODE_EVENT, type PerformanceMode } from '../perf/performanceMode';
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
  normalizeSettings,
  pickSettingsChanges,
  resetCategoryInDraft,
  resetDraftToDefaults,
  searchSettings,
  settingKeysForCategory,
  type BackupInspection,
  type SettingDefinition,
  type SettingsCategoryId,
} from '../utils/settingsCenter';

const CATEGORY_ICONS: Record<SettingsCategoryId, LucideIcon> = {
  appearance: Palette,
  navigation: Compass,
  tools: Sliders,
  search: Search,
  privacy: ShieldCheck,
  accessibility: Accessibility,
  about: Info,
};

const PERF_ICONS: Record<(typeof PERFORMANCE_OPTIONS)[number]['id'], LucideIcon> = {
  auto: Zap,
  low: Leaf,
  balanced: Gauge,
  full: Sparkles,
};

const PREVIEW_FONT_PX: Record<FontSizeId, number> = { sm: 13, md: 14, lg: 16 };

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const DATA_STORE_KEYS = ['favorites', 'recent', 'snippets', 'focus', 'searches'] as const;
type DataStoreKey = (typeof DATA_STORE_KEYS)[number];

function definitionFor(key: keyof UserSettings): SettingDefinition | undefined {
  return SETTING_DEFINITIONS.find((def) => def.key === key);
}

function prefersReducedMotionNow(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    favorites,
    recentTools,
    collections,
    snippets,
    focusSessions,
    recentSearches,
    clearFavorites,
    clearRecent,
    clearSnippets,
    clearFocusSessions,
    clearRecentSearches,
    exportUserData,
    importUserData,
    pwaInstallPrompt,
    installPwa,
    setTourOpen,
    setShortcutsOpen,
    setMobileNavOpen,
    navigate,
  } = useNova();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<UserSettings>(() => normalizeSettings(settings));
  const [savedStamp, setSavedStamp] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [pendingClear, setPendingClear] = useState<string | null>(null);
  const [resolvedPerf, setResolvedPerf] = useState<PerformanceMode>(currentPerformanceMode);
  const [importPreview, setImportPreview] = useState<{ name: string; text: string; inspection: Extract<BackupInspection, { ok: true }> } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const savedTimer = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Saved settings are the baseline. Applying, importing or resetting produces a
  // new settings object, which re-syncs the draft to the persisted values.
  useEffect(() => {
    setDraft(normalizeSettings(settings));
  }, [settings]);

  useEffect(() => {
    const onMode = (event: Event) => {
      const detail = (event as CustomEvent<{ mode: PerformanceMode }>).detail;
      if (detail?.mode) setResolvedPerf(detail.mode);
    };
    window.addEventListener(MODE_EVENT, onMode);
    return () => window.removeEventListener(MODE_EVENT, onMode);
  }, []);

  useEffect(() => () => {
    if (savedTimer.current) window.clearTimeout(savedTimer.current);
  }, []);

  // Keep the draft valid if another tab changed storage and the page regains focus.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'nova_v2_settings' || !event.newValue) return;
      try {
        setDraft(normalizeSettings(JSON.parse(event.newValue)));
      } catch {
        /* ignore malformed cross-tab writes */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const saved = useMemo(() => normalizeSettings(settings), [settings]);
  const pendingCount = useMemo(() => countPendingChanges(saved, draft), [saved, draft]);
  const dirty = pendingCount > 0;

  const search = useMemo(() => searchSettings(query), [query]);
  const trimmedQuery = query.trim();
  const searching = trimmedQuery.length > 0;

  const patchDraft = (partial: Partial<UserSettings>) => {
    setDraft((current) => normalizeSettings({ ...current, ...partial }));
    setJustSaved(false);
  };

  const applyChanges = () => {
    const patch = pickSettingsChanges(saved, draft);
    if (Object.keys(patch).length === 0) return;
    updateSettings(patch);
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setSavedStamp(stamp);
    setJustSaved(true);
    showToast('Settings saved on this device.', 'success');
    if (savedTimer.current) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setJustSaved(false), 4000);
  };

  const discardChanges = () => {
    setDraft(normalizeSettings(saved));
    setJustSaved(false);
  };

  const resetAllDrafts = () => {
    setDraft(resetDraftToDefaults());
    setJustSaved(false);
  };

  const resetCategory = (category: SettingsCategoryId, label: string) => {
    setDraft((current) => resetCategoryInDraft(current, category));
    setJustSaved(false);
    showToast(`${label} set to NOVA defaults in the draft. Press Apply changes to save.`, 'info');
  };

  const jumpToCategory = (category: SettingsCategoryId) => {
    const target = document.getElementById(`ns-cat-${category}`);
    if (!target) return;
    const reduce = Boolean(draft.reducedMotion) || prefersReducedMotionNow();
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
  };

  const settingVisible = (key: keyof UserSettings, category: SettingsCategoryId): boolean => {
    if (!search.categoryIds.includes(category)) return false;
    if (!searching) return true;
    const meta = SETTINGS_CATEGORIES.find((c) => c.id === category);
    if (meta && categoryMatchesQuery(meta, trimmedQuery)) return true;
    return search.settingKeys.includes(key);
  };

  const visibleCategories = SETTINGS_CATEGORIES.filter((meta) => search.categoryIds.includes(meta.id));
  const visibleSettingCount = useMemo(() => {
    if (!searching) return SETTING_DEFINITIONS.length;
    let count = 0;
    for (const category of search.categoryIds) {
      const meta = SETTINGS_CATEGORIES.find((c) => c.id === category);
      const wholeCategory = meta ? categoryMatchesQuery(meta, trimmedQuery) : false;
      count += SETTING_DEFINITIONS.filter(
        (def) => def.category === category && (wholeCategory || search.settingKeys.includes(def.key)),
      ).length;
    }
    return count;
  }, [search, searching, trimmedQuery]);

  /* ── Local data clearing (existing behaviour preserved) ─────────────── */
  const executeClear = (key: string) => {
    switch (key) {
      case 'recent':
        clearRecent();
        showToast('Cleared recent tool history.', 'success');
        break;
      case 'favorites':
        clearFavorites();
        showToast('Cleared pinned favorites.', 'success');
        break;
      case 'snippets':
        clearSnippets();
        showToast('Cleared Clipboard Vault snippets.', 'success');
        break;
      case 'focus':
        clearFocusSessions();
        showToast('Cleared Focus Studio session history.', 'success');
        break;
      case 'searches':
        clearRecentSearches();
        showToast('Cleared recent search history.', 'success');
        break;
      case 'all':
        clearRecent();
        clearFavorites();
        clearSnippets();
        clearFocusSessions();
        clearRecentSearches();
        localStorage.removeItem('nova_v2_favorites');
        localStorage.removeItem('nova_v2_settings');
        localStorage.removeItem('novatools_theme');
        localStorage.removeItem('nova_workspace_note');
        localStorage.removeItem('nova_workspace_tasks');
        window.location.reload();
        break;
    }
    setPendingClear(null);
  };

  const requestClear = (key: string) => {
    if (!saved.confirmBeforeClearing) {
      executeClear(key);
      return;
    }
    setPendingClear(key);
  };

  const dataStores: { key: DataStoreKey; label: string; count: number; hint: string }[] = [
    { key: 'favorites', label: 'Pinned favorites', count: favorites.length, hint: 'Tools you starred' },
    { key: 'recent', label: 'Recent tools', count: recentTools.length, hint: 'Tools you opened' },
    { key: 'snippets', label: 'Clipboard snippets', count: snippets.length, hint: 'Snippets Vault entries' },
    { key: 'focus', label: 'Focus sessions', count: focusSessions.length, hint: 'Focus Studio history' },
    { key: 'searches', label: 'Search history', count: recentSearches.length, hint: 'Recent search queries' },
  ];

  /* ── Backup import: inspect first, then restore on confirmation ─────── */
  const handleBackupFile = (file: File | undefined | null) => {
    setImportError(null);
    setImportStatus(null);
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setImportPreview(null);
      setImportError('That backup is larger than 5 MB. Nothing was imported.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setImportPreview(null);
      setImportError('The file could not be read. Nothing was imported.');
    };
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const inspection = inspectBackup(text, saved);
      if (!inspection.ok) {
        setImportPreview(null);
        setImportError(inspection.error);
        showToast(inspection.error, 'error');
        return;
      }
      setImportPreview({ name: file.name, text, inspection });
    };
    reader.readAsText(file);
  };

  const confirmImport = () => {
    if (!importPreview) return;
    const res = importUserData(importPreview.text);
    setImportPreview(null);
    setImportStatus(res.message);
    showToast(res.message, res.success ? 'success' : 'error');
  };

  const dismissImport = () => {
    setImportPreview(null);
    setImportError(null);
  };

  /* ── Reusable control renderers ─────────────────────────────────────── */
  const renderResetButton = (category: SettingsCategoryId, label: string) => {
    if (settingKeysForCategory(category).length === 0) return null;
    const defaults = categoryDefaults(category);
    const atDefaults = settingKeysForCategory(category).every((key) => {
      if (key === 'accentColor') return String(draft.accentColor).toLowerCase() === String(defaults.accentColor).toLowerCase();
      return (draft[key] ?? null) === (defaults[key] ?? null);
    });
    return (
      <button
        type="button"
        className="ns-btn ns-btn--ghost ns-btn--sm"
        onClick={() => resetCategory(category, label)}
        disabled={atDefaults}
        title={atDefaults ? 'This section already uses NOVA defaults.' : `Reset ${label} to NOVA defaults`}
      >
        <RotateCcw size={14} aria-hidden="true" /> Reset section
      </button>
    );
  };

  const renderToggle = (key: keyof UserSettings, checked: boolean, onChange: (value: boolean) => void) => {
    const def = definitionFor(key);
    if (!def) return null;
    const labelId = `ns-${key}-label`;
    const descId = `ns-${key}-desc`;
    return (
      <div className="ns-row" key={key} data-setting={key}>
        <div className="ns-row-copy">
          <span className="ns-row-label" id={labelId}>{def.label}</span>
          <p className="ns-row-desc" id={descId}>{def.description}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={labelId}
          aria-describedby={descId}
          className={`ns-switch${checked ? ' is-on' : ''}`}
          onClick={() => onChange(!checked)}
        >
          <span className="ns-switch-thumb" aria-hidden="true" />
        </button>
      </div>
    );
  };

  const renderSettingBlock = (key: keyof UserSettings, category: SettingsCategoryId, content: React.ReactNode) => {
    if (!settingVisible(key, category)) return null;
    return <React.Fragment key={key}>{content}</React.Fragment>;
  };

  /* ── Category bodies ────────────────────────────────────────────────── */
  const appearanceBody = (
    <>
      {renderSettingBlock('accentColor', 'appearance', (
        <div className="ns-block" data-setting="accentColor">
          <div className="ns-block-head">
            <span className="ns-row-label" id="ns-accent-label">Accent colour</span>
            <span className="ns-hex" aria-live="polite">{draft.accentColor.toUpperCase()}</span>
          </div>
          <p className="ns-row-desc">Used for buttons, active states, focus rings and highlights across Pure Light.</p>
          <div className="ns-swatches" role="group" aria-labelledby="ns-accent-label">
            {ACCENT_PRESETS.map((color) => {
              const selected = draft.accentColor.toLowerCase() === color.hex.toLowerCase();
              return (
                <button
                  key={color.hex}
                  type="button"
                  className={`ns-swatch${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  aria-label={`${color.name} accent (${color.hex})`}
                  title={`${color.name} · ${color.hex}`}
                  onClick={() => patchDraft({ accentColor: color.hex })}
                >
                  <span className="ns-swatch-dot" style={{ background: color.hex }} aria-hidden="true" />
                  {selected && <Check size={13} aria-hidden="true" />}
                </button>
              );
            })}
            <label className="ns-swatch ns-swatch--custom" title="Custom accent colour">
              <input
                type="color"
                value={draft.accentColor}
                onChange={(event) => {
                  const next = event.target.value;
                  if (/^#[0-9a-f]{6}$/i.test(next)) patchDraft({ accentColor: next });
                }}
                aria-label="Custom accent colour"
              />
              <span className="ns-swatch-custom-copy">Custom</span>
            </label>
          </div>
          <p className="ns-hint">Custom colours must be a 6-digit hex value. If you paste an invalid value it is ignored.</p>
        </div>
      ))}

      {renderSettingBlock('fontSize', 'appearance', (
        <div className="ns-block" data-setting="fontSize">
          <span className="ns-row-label" id="ns-fontsize-label">Text size</span>
          <p className="ns-row-desc">Scales body text across every page and tool.</p>
          <div className="ns-seg" role="group" aria-labelledby="ns-fontsize-label">
            {FONT_SIZE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`ns-seg-btn${draft.fontSize === option.id ? ' is-selected' : ''}`}
                aria-pressed={draft.fontSize === option.id}
                title={option.hint}
                onClick={() => patchDraft({ fontSize: option.id })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      {renderSettingBlock('compactMode', 'appearance', renderToggle('compactMode', Boolean(draft.compactMode), (value) => patchDraft({ compactMode: value })))}
      {renderSettingBlock('ambientLighting', 'appearance', renderToggle('ambientLighting', Boolean(draft.ambientLighting), (value) => patchDraft({ ambientLighting: value })))}

      {renderSettingBlock('performanceMode', 'appearance', (
        <div className="ns-block" data-setting="performanceMode">
          <span className="ns-row-label" id="ns-perf-label">Performance mode</span>
          <p className="ns-row-desc">Controls animation and blur budgets. No tool is ever disabled by a mode.</p>
          <div className="ns-option-grid" role="group" aria-labelledby="ns-perf-label">
            {PERFORMANCE_OPTIONS.map((option) => {
              const Icon = PERF_ICONS[option.id];
              const selected = (draft.performanceMode ?? 'auto') === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`ns-option${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => patchDraft({ performanceMode: option.id })}
                >
                  <span className="ns-option-icon" aria-hidden="true"><Icon size={16} /></span>
                  <span className="ns-option-copy">
                    <b>{option.name}</b>
                    <small>{option.description}</small>
                  </span>
                  {selected && <Check size={15} aria-hidden="true" className="ns-option-check" />}
                </button>
              );
            })}
          </div>
          <p className="ns-hint" role="status">
            Active right now: <b>{resolvedPerf.toUpperCase()}</b>
            {(saved.performanceMode ?? 'auto') === 'auto' ? ' (chosen automatically)' : ' (chosen by you)'}.
            Browsers do not report exact memory, so NOVA uses memory, CPU core and connection hints, plus one frame-rate sample.
          </p>
        </div>
      ))}

      {renderSettingBlock('animations', 'appearance', renderToggle('animations', Boolean(draft.animations), (value) => patchDraft({ animations: value })))}

      {settingVisible('accentColor', 'appearance') && (
        <div className="ns-preview" aria-label="Preview of appearance changes">
          <div className="ns-preview-head">
            <span className="ns-preview-title"><Eye size={14} aria-hidden="true" /> Live preview</span>
            <span className="ns-preview-state">{dirty ? 'Showing your unsaved draft' : 'Showing your saved appearance'}</span>
          </div>
          <div
            className="ns-preview-stage"
            data-density={draft.compactMode ? 'compact' : 'comfortable'}
            data-ambient={draft.ambientLighting ? 'on' : 'off'}
            data-contrast={draft.highContrast ? 'high' : 'normal'}
            style={{ '--ns-pv-accent': draft.accentColor, fontSize: `${PREVIEW_FONT_PX[draft.fontSize]}px` } as React.CSSProperties}
          >
            <div className="ns-preview-card">
              <span className="ns-preview-chip"><Sparkles size={11} aria-hidden="true" /> {draft.reducedMotion ? 'Motion reduced' : 'Motion on'}</span>
              <b className="ns-preview-h">Image Compressor</b>
              <p className="ns-preview-p">Compress JPG, PNG and WebP images in your browser. This sample text scales with the Text size control.</p>
              <div className="ns-preview-actions">
                <span className="ns-preview-btn">Primary action</span>
                <span className="ns-preview-btn ns-preview-btn--ghost">Secondary</span>
                <span className="ns-preview-focus">Focus ring</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const navigationBody = (
    <>
      {renderSettingBlock('bottomNav', 'navigation', renderToggle('bottomNav', draft.bottomNav !== false, (value) => patchDraft({ bottomNav: value })))}
      {renderSettingBlock('dockBadges', 'navigation', renderToggle('dockBadges', draft.dockBadges !== false, (value) => patchDraft({ dockBadges: value })))}
      <div className="ns-note">
        <p>
          <b>How phone navigation works.</b> The bottom dock always offers Home, Explore, Search, Workspace and More.
          More opens the full list of destinations. The menu button in the top bar always opens the navigation drawer,
          even when the dock is hidden.
        </p>
        <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm ns-mobile-only" onClick={() => setMobileNavOpen(true)}>
          Open navigation drawer <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </>
  );

  const toolsBody = (
    <>
      {renderSettingBlock('defaultSuite', 'tools', (
        <div className="ns-block" data-setting="defaultSuite">
          <label className="ns-row-label" htmlFor="ns-default-suite">Default tool category on Explore</label>
          <p className="ns-row-desc">The category preselected when you open Explore without a filter.</p>
          <select
            id="ns-default-suite"
            className="ns-select"
            value={draft.defaultSuite}
            onChange={(event) => {
              const value = event.target.value;
              patchDraft({ defaultSuite: (value === 'all' ? 'all' : value) as ToolSuite | 'all' });
            }}
          >
            <option value="all">All tools (default)</option>
            {SUITE_LIST.map((suite) => (
              <option key={suite.id} value={suite.id}>{suite.name}</option>
            ))}
          </select>
        </div>
      ))}
      {renderSettingBlock('autoDownload', 'tools', renderToggle('autoDownload', Boolean(draft.autoDownload), (value) => patchDraft({ autoDownload: value })))}
      {renderSettingBlock('keepHistory', 'tools', renderToggle('keepHistory', Boolean(draft.keepHistory), (value) => patchDraft({ keepHistory: value })))}
    </>
  );

  const searchBody = (
    <>
      {renderSettingBlock('keepSearchHistory', 'search', renderToggle('keepSearchHistory', draft.keepSearchHistory !== false, (value) => patchDraft({ keepSearchHistory: value })))}
      {settingVisible('keepSearchHistory', 'search') && (
        <div className="ns-inline-action">
          <div>
            <b className="ns-row-label">Recent searches</b>
            <p className="ns-row-desc">{recentSearches.length === 0 ? 'No search queries are stored on this device.' : `${recentSearches.length} ${recentSearches.length === 1 ? 'query is' : 'queries are'} stored on this device.`}</p>
          </div>
          <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => requestClear('searches')} disabled={recentSearches.length === 0}>
            <Trash2 size={14} aria-hidden="true" /> Clear search history
          </button>
        </div>
      )}
      {settingVisible('keepSearchHistory', 'search') && (
        <div className="ns-note">
          <p>
            <b>Local search only.</b> Search runs entirely in your browser against the NOVA tool registry, so
            turning off recent searches does not affect what you can find. Open search anywhere with{' '}
            <kbd className="ns-kbd">⌘K</kbd> / <kbd className="ns-kbd">Ctrl K</kbd>.
          </p>
        </div>
      )}
    </>
  );

  const privacyBody = (
    <>
      {renderSettingBlock('confirmBeforeClearing', 'privacy', renderToggle('confirmBeforeClearing', Boolean(draft.confirmBeforeClearing), (value) => patchDraft({ confirmBeforeClearing: value })))}

      {settingVisible('confirmBeforeClearing', 'privacy') && (
        <>
          <div className="ns-block">
            <div className="ns-block-head">
              <span className="ns-row-label">Backup &amp; restore</span>
              <span className="ns-badge"><Database size={12} aria-hidden="true" /> 100% browser-local</span>
            </div>
            <p className="ns-row-desc">
              NOVA Tools does not upload files, favorites or workspace records to an external database. Export your
              favorite tools, collections, snippets, workflows, notes and settings to one JSON file. Import inspects
              the file first and shows what would change before anything is restored.
            </p>
            <div className="ns-actions">
              <button type="button" className="ns-btn ns-btn--primary" onClick={() => { exportUserData(); setImportStatus('Backup downloaded.'); }}>
                <Download size={15} aria-hidden="true" /> Export backup (.json)
              </button>
              <label className="ns-btn ns-btn--ghost ns-file-btn">
                <Upload size={15} aria-hidden="true" /> <span>Choose backup to import</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(event) => {
                    handleBackupFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>

            {importError && (
              <p className="ns-alert ns-alert--error" role="alert">{importError}</p>
            )}
            {importStatus && !importError && (
              <p className="ns-alert ns-alert--ok" role="status">{importStatus}</p>
            )}

            {importPreview && (
              <div className="ns-import" role="group" aria-label="Backup import preview">
                <div className="ns-import-head">
                  <div>
                    <b>Ready to restore from {importPreview.name}</b>
                    <small>
                      {importPreview.inspection.summary.app} · v{importPreview.inspection.summary.version}
                      {importPreview.inspection.summary.exportedAt ? ` · exported ${new Date(importPreview.inspection.summary.exportedAt).toLocaleString()}` : ''}
                    </small>
                  </div>
                  <button type="button" className="ns-icon-btn" aria-label="Dismiss import preview" onClick={dismissImport}>
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <ul className="ns-import-list">
                  <li><b>{importPreview.inspection.summary.counts.favorites}</b> favorites</li>
                  <li><b>{importPreview.inspection.summary.counts.recentTools}</b> recent tools</li>
                  <li><b>{importPreview.inspection.summary.counts.collections}</b> collections</li>
                  <li><b>{importPreview.inspection.summary.counts.snippets}</b> snippets</li>
                  <li><b>{importPreview.inspection.summary.counts.workflows}</b> workflows</li>
                  <li><b>{importPreview.inspection.summary.counts.focusSessions}</b> focus sessions</li>
                  <li><b>{importPreview.inspection.summary.counts.workspaceTasks}</b> workspace tasks</li>
                  <li><b>{Object.keys(importPreview.inspection.summary.settingsChanges).length}</b> settings changes</li>
                </ul>
                <p className="ns-hint">
                  Restoring replaces the matching lists above on this device. Your unsaved draft in this Settings Center is discarded.
                  {Object.keys(importPreview.inspection.summary.settingsChanges).length > 0 && (
                    <> Settings that differ from yours: {Object.keys(importPreview.inspection.summary.settingsChanges).join(', ')}.</>
                  )}
                </p>
                <div className="ns-actions">
                  <button type="button" className="ns-btn ns-btn--primary" onClick={confirmImport}>
                    <CheckCircle2 size={15} aria-hidden="true" /> Restore backup
                  </button>
                  <button type="button" className="ns-btn ns-btn--ghost" onClick={dismissImport}>Cancel</button>
                </div>
              </div>
            )}
          </div>

          <div className="ns-block">
            <span className="ns-row-label">Stored data on this device</span>
            <p className="ns-row-desc">Clear one category at a time. {saved.confirmBeforeClearing ? 'You will be asked to confirm each clear.' : 'Confirmation is currently off, so clears happen immediately.'}</p>
            <div className="ns-store-grid">
              {dataStores.map((store) => (
                <div key={store.key} className="ns-store">
                  <div className="ns-store-top">
                    <span className="ns-store-count">{store.count}</span>
                    <span className="ns-store-label"><b>{store.label}</b><small>{store.hint}</small></span>
                  </div>
                  {pendingClear === store.key ? (
                    <div className="ns-store-confirm" role="group" aria-label={`Confirm clearing ${store.label}`}>
                      <span>Clear {store.label.toLowerCase()}?</span>
                      <div className="ns-actions ns-actions--tight">
                        <button type="button" className="ns-btn ns-btn--danger ns-btn--sm" onClick={() => executeClear(store.key)}>Confirm clear</button>
                        <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => setPendingClear(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="ns-btn ns-btn--ghost ns-btn--sm"
                      disabled={store.count === 0}
                      onClick={() => requestClear(store.key)}
                      aria-label={`Clear ${store.label.toLowerCase()}${store.count === 0 ? ' (nothing stored)' : ''}`}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Clear
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="ns-note ns-note--quiet">
            <p>
              <b>No accounts, no notifications.</b> NOVA has no sign-in, so there is no profile to edit here. It also
              does not send push notifications or marketing email, so there are no notification preferences to set.
              Collections ({collections.length}), snippets and workspace data stay in this browser only.
            </p>
          </div>
        </>
      )}
    </>
  );

  const accessibilityBody = (
    <>
      {renderSettingBlock('reducedMotion', 'accessibility', renderToggle('reducedMotion', Boolean(draft.reducedMotion), (value) => patchDraft({ reducedMotion: value })))}
      {renderSettingBlock('highContrast', 'accessibility', renderToggle('highContrast', Boolean(draft.highContrast), (value) => patchDraft({ highContrast: value })))}
      {renderSettingBlock('soundEffects', 'accessibility', renderToggle('soundEffects', Boolean(draft.soundEffects), (value) => patchDraft({ soundEffects: value })))}
      {settingVisible('reducedMotion', 'accessibility') && (
        <div className="ns-note">
          <p>
            <b>System motion setting is always respected.</b> If your device asks for reduced motion, NOVA turns off
            drawer slides, page entrances and large transforms even when the switch above is off. The page is also
            usable at 200% zoom: content reflows in one column and nothing is pinned outside the viewport.
          </p>
        </div>
      )}
      {settingVisible('reducedMotion', 'accessibility') && (
        <div className="ns-inline-action">
          <div>
            <b className="ns-row-label">Learn NOVA your way</b>
            <p className="ns-row-desc">Replay the guided tour or review every keyboard shortcut.</p>
          </div>
          <div className="ns-actions">
            <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => setTourOpen(true)}>
              <Compass size={14} aria-hidden="true" /> Start guided tour
            </button>
            <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => setShortcutsOpen(true)}>
              <Keyboard size={14} aria-hidden="true" /> Keyboard shortcuts
            </button>
          </div>
        </div>
      )}
    </>
  );

  const aboutBody = (
    <>
      <div className="ns-about-grid">
        <div className="ns-about-card">
          <span className="ns-about-kicker"><Heart size={13} aria-hidden="true" /> About NOVA Tools</span>
          <p className="ns-about-title">One Space. Infinite Possibilities.</p>
          <p className="ns-row-desc">
            NOVA Tools is an all-in-one workstation where every utility runs directly in your browser. Calculations,
            image transformations and PDF edits happen in memory on your device without server latency.
          </p>
          <p className="ns-about-credit">Created and maintained by <b>ARPAN GOSWAMI</b></p>
          <p className="ns-hint">Version 2.2.0 · © 2026 Arpan Goswami. All rights reserved.</p>
        </div>

        <div className="ns-about-card">
          <span className="ns-about-kicker"><Smartphone size={13} aria-hidden="true" /> Install NOVA Tools</span>
          {pwaInstallPrompt ? (
            <>
              <p className="ns-row-desc">Your browser supports one-click installation for offline-ready access.</p>
              <div className="ns-actions">
                <button type="button" className="ns-btn ns-btn--primary" onClick={installPwa}>
                  <Download size={15} aria-hidden="true" /> Install NOVA Tools
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="ns-row-desc">
                On iPhone or iPad Safari, tap <b>Share</b> and choose <b>Add to Home Screen</b>. On desktop Chrome or
                Edge, use the install icon in the address bar.
              </p>
              <p className="ns-hint"><Share size={13} aria-hidden="true" /> The install prompt appears here only when your browser offers it.</p>
            </>
          )}
        </div>
      </div>

      <div className="ns-inline-action">
        <div>
          <b className="ns-row-label">Keep exploring</b>
          <p className="ns-row-desc">Guides, release notes and the people behind NOVA.</p>
        </div>
        <div className="ns-actions">
          <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => navigate('/guides')}>
            <BookOpen size={14} aria-hidden="true" /> Guides
          </button>
          <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => navigate('/changelog')}>
            <FileText size={14} aria-hidden="true" /> What’s New
          </button>
          <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => navigate('/about')}>
            <Info size={14} aria-hidden="true" /> About page
          </button>
          <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={() => navigate('/browser-utilities')}>
            <Cpu size={14} aria-hidden="true" /> Storage inspector
          </button>
        </div>
      </div>

      <div className="ns-danger">
        <div>
          <b className="ns-row-label">Reset all local preferences &amp; data</b>
          <p className="ns-row-desc">Removes favorites, history, snippets, focus sessions, search history and every NOVA setting on this device, then reloads the page. Exported backups are not affected.</p>
        </div>
        {pendingClear === 'all' ? (
          <div className="ns-actions" role="group" aria-label="Confirm full reset">
            <button type="button" className="ns-btn ns-btn--danger" onClick={() => executeClear('all')}>
              <Trash2 size={15} aria-hidden="true" /> Confirm full reset
            </button>
            <button type="button" className="ns-btn ns-btn--ghost" onClick={() => setPendingClear(null)}>Cancel</button>
          </div>
        ) : (
          <button type="button" className="ns-btn ns-btn--danger-ghost" onClick={() => requestClear('all')}>
            <Trash2 size={15} aria-hidden="true" /> Reset all local data
          </button>
        )}
      </div>
    </>
  );

  const CATEGORY_BODIES: Record<SettingsCategoryId, React.ReactNode> = {
    appearance: appearanceBody,
    navigation: navigationBody,
    tools: toolsBody,
    search: searchBody,
    privacy: privacyBody,
    accessibility: accessibilityBody,
    about: aboutBody,
  };

  return (
    <div className="ns-page nm-page-enter">
      <header className="ns-hero">
        <div className="ns-hero-main">
          <span className="nx-eyebrow"><i className="nx-eyebrow-dot" aria-hidden="true" />Settings Center · Pure Light</span>
          <h1 className="ns-title">Settings, made clear.</h1>
          <p className="ns-lede">
            Change how NOVA looks and behaves on this device. Nothing here is decorative: every control changes real
            behaviour and is saved in your browser. Adjustments show as a draft first, so you can preview them and
            apply when you are ready.
          </p>
        </div>

        <div className="ns-hero-tools">
          <div className="ns-search">
            <Search size={17} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search settings — e.g. dock, motion, backup, text size"
              aria-label="Search settings"
              autoComplete="off"
              spellCheck={false}
            />
            {query && (
              <button type="button" className="ns-search-clear" aria-label="Clear settings search" onClick={() => { setQuery(''); searchInputRef.current?.focus(); }}>
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="ns-search-count" role="status" aria-live="polite">
            {searching
              ? visibleSettingCount === 0
                ? `No settings match “${trimmedQuery}”.`
                : `${visibleSettingCount} ${visibleSettingCount === 1 ? 'setting' : 'settings'} match “${trimmedQuery}” in ${visibleCategories.length} ${visibleCategories.length === 1 ? 'category' : 'categories'}.`
              : `${SETTING_DEFINITIONS.length} settings across ${SETTINGS_CATEGORIES.length} categories.`}
          </p>
          <p className="ns-save-status" role="status" aria-live="polite">
            {dirty
              ? `${pendingCount} unsaved ${pendingCount === 1 ? 'change' : 'changes'} — previewed below, not saved yet.`
              : justSaved
                ? `All changes saved${savedStamp ? ` at ${savedStamp}` : ''}.`
                : 'All changes saved.'}
          </p>
        </div>
      </header>

      <div className="ns-layout">
        <nav className="ns-rail" aria-label="Settings categories">
          {visibleCategories.length === 0 ? (
            <p className="ns-rail-empty">No categories match.</p>
          ) : (
            <ul className="ns-rail-list">
              {visibleCategories.map((meta) => {
                const Icon = CATEGORY_ICONS[meta.id];
                const count = SETTING_DEFINITIONS.filter((def) => {
                  if (def.category !== meta.id) return false;
                  if (!searching) return true;
                  return categoryMatchesQuery(meta, trimmedQuery) || search.settingKeys.includes(def.key);
                }).length;
                return (
                  <li key={meta.id}>
                    <button type="button" className="ns-rail-link" onClick={() => jumpToCategory(meta.id)}>
                      <span className="ns-rail-icon" aria-hidden="true"><Icon size={16} /></span>
                      <span className="ns-rail-label">{meta.label}</span>
                      {searching && <span className="ns-rail-count">{count}</span>}
                      <ChevronRight size={14} aria-hidden="true" className="ns-rail-chevron" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <div className="ns-main">
          {visibleCategories.length === 0 && (
            <div className="ns-empty">
              <span className="ns-empty-icon" aria-hidden="true"><Search size={22} /></span>
              <h2>No settings match “{trimmedQuery}”</h2>
              <p>Try a different word such as “dock”, “motion”, “accent”, “backup” or “text”. Or clear the search to see every category.</p>
              <div className="ns-actions ns-actions--center">
                <button type="button" className="ns-btn ns-btn--primary ns-btn--sm" onClick={() => { setQuery(''); searchInputRef.current?.focus(); }}>
                  Clear search
                </button>
              </div>
            </div>
          )}

          {visibleCategories.map((meta) => {
            const Icon = CATEGORY_ICONS[meta.id];
            const body = CATEGORY_BODIES[meta.id];
            const showAllBody = !searching || categoryMatchesQuery(meta, trimmedQuery);
            const hasVisibleSetting = showAllBody || SETTING_DEFINITIONS.some(
              (def) => def.category === meta.id && search.settingKeys.includes(def.key),
            );
            return (
              <section
                key={meta.id}
                id={`ns-cat-${meta.id}`}
                className="ns-section"
                aria-labelledby={`ns-cat-${meta.id}-title`}
                tabIndex={-1}
              >
                <div className="ns-section-head">
                  <div className="ns-section-title-wrap">
                    <span className="ns-section-icon" aria-hidden="true"><Icon size={19} /></span>
                    <div>
                      <h2 className="ns-section-title" id={`ns-cat-${meta.id}-title`}>{meta.label}</h2>
                      <p className="ns-section-sub">{meta.description}</p>
                    </div>
                  </div>
                  {renderResetButton(meta.id, meta.label)}
                </div>
                <div className="ns-section-body">
                  {hasVisibleSetting ? body : <p className="ns-hint">No settings in this category match your search.</p>}
                </div>
              </section>
            );
          })}

          {searching && visibleCategories.length > 0 && visibleSettingCount === 0 && (
            <p className="ns-hint ns-hint--center">
              Categories above matched by name, but none of their individual settings match “{trimmedQuery}”.
            </p>
          )}
        </div>
      </div>

      <div className={`ns-savebar${dirty ? ' is-visible' : ''}`} aria-hidden={dirty ? undefined : true}>
        <div className="ns-savebar-inner">
          <p className="ns-savebar-copy">
            <b>{pendingCount} unsaved {pendingCount === 1 ? 'change' : 'changes'}</b>
            <span>Preview is shown in Appearance. Saved settings stay unchanged until you press Apply.</span>
          </p>
          <div className="ns-actions ns-actions--tight">
            <button type="button" className="ns-btn ns-btn--ghost" onClick={discardChanges} disabled={!dirty}>
              <Undo2 size={15} aria-hidden="true" /> Discard
            </button>
            <button type="button" className="ns-btn ns-btn--primary" onClick={applyChanges} disabled={!dirty}>
              <Check size={15} aria-hidden="true" /> Apply changes
            </button>
          </div>
        </div>
      </div>

      <div className="ns-footer-actions">
        <p className="ns-hint">
          Pure Light is the only theme. Restoring defaults never touches your files, favorites or workspace data until you press Apply.
        </p>
        <button type="button" className="ns-btn ns-btn--ghost ns-btn--sm" onClick={resetAllDrafts} disabled={!dirty && countPendingChanges(normalizeSettings({}), draft) === 0}>
          <RotateCcw size={14} aria-hidden="true" /> Restore all defaults in draft
        </button>
      </div>
    </div>
  );
};

export { SettingsPage };
export default SettingsPage;
