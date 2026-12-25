import type { ToolDefinition, WorkflowDefinition } from '../types';
import { SUITES_DATA, SUITE_LIST } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from '../data/categoryLandingPages';
import { GUIDE_CATALOG } from '../data/guideCatalog.generated';
import { PRIMARY_NAV, SIDEBAR_SECTIONS } from '../config/navigation';
import {
  fuzzyMatch,
  getMeaningfulTokens,
  normalizeQuery,
  searchTools,
  suggestTools,
  synonymsFor,
  wordMatches,
  wordsOf,
} from './toolSearch';

export type GlobalSearchKind = 'tool' | 'studio' | 'suite' | 'workflow' | 'guide' | 'destination';

export interface GlobalSearchEntry {
  id: string;
  kind: GlobalSearchKind;
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  path: string;
  icon?: string;
  keywords?: string[];
  aliases?: string[];
  category?: string;
  toolSlug?: string;
  suite?: string;
  isFavorite?: boolean;
  isRecent?: boolean;
}

export interface GlobalSearchResult extends GlobalSearchEntry {
  score: number;
  reason: string;
  matched: string[];
}

export interface GlobalSearchScopeOptions {
  scope?: string;
  limit?: number;
}

interface DestinationSeed {
  path: string;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
  keywords: string;
  kind: 'studio' | 'destination';
}

/**
 * Non-tool destinations are real application routes. Tool results are never
 * listed here: they always come from the live public tool registry.
 */
const DESTINATION_SEEDS: DestinationSeed[] = [
  { path: '/workspace', title: 'NOVA Workspace & Dashboard', subtitle: 'Custom widgets, Clipboard Vault, notes, tasks and collections', badge: 'Workspace', color: '#06b6d4', keywords: 'workspace dashboard notes tasks collections widgets vault clipboard', kind: 'studio' },
  { path: '/clipboard-vault', title: 'Clipboard & Snippets Vault', subtitle: 'Save reusable text, code, links and prompts offline', badge: 'Studio', color: '#8b5cf6', keywords: 'clipboard vault snippets paste templates prompts snippets manager', kind: 'studio' },
  { path: '/file-studio', title: 'File Studio — Batch Converter & ZIP', subtitle: 'Multi-file type detection, image batch processing and ZIP archive export', badge: 'File Studio', color: '#3b82f6', keywords: 'file studio batch zip convert resize compress webp png archive', kind: 'studio' },
  { path: '/developer-lab', title: 'Developer Lab Workbench', subtitle: 'Code playground, JSON, regex, JWT decoder and File Inspector tabs', badge: 'Dev Lab', color: '#10b981', keywords: 'developer lab playground html css js json regex jwt inspector code', kind: 'studio' },
  { path: '/design-studio', title: 'Design Studio Workbench', subtitle: 'Gradients, shadows, glassmorphism, contrast checks, palettes and SVG tools', badge: 'Design Studio', color: '#ec4899', keywords: 'design studio palette contrast wcag svg favicon typography shadow glass', kind: 'studio' },
  { path: '/qr-studio', title: 'QR & Barcode Studio', subtitle: 'URL, Wi-Fi and vCard QR codes plus barcodes and scanner tools', badge: 'QR Studio', color: '#f59e0b', keywords: 'qr studio barcode code128 wifi vcard scanner logo printable', kind: 'studio' },
  { path: '/focus', title: 'Focus & Productivity Studio', subtitle: 'Pomodoro timer, countdown presets, stopwatch and focus sessions', badge: 'Focus Studio', color: '#f43f5e', keywords: 'focus pomodoro timer stopwatch countdown zen study', kind: 'studio' },
  { path: '/learning-hub', title: 'Learning & Reference Hub', subtitle: 'Searchable cheatsheets for HTML, CSS, JavaScript, Python, math and units', badge: 'Learning Hub', color: '#0ea5e9', keywords: 'learning hub reference cheatsheet html css javascript python math formulas study', kind: 'studio' },
  { path: '/browser-utilities', title: 'Browser & Device Utilities', subtitle: 'Viewport monitor, storage inspector, keyboard and mouse event testers', badge: 'Browser Utilities', color: '#14b8a6', keywords: 'browser utilities viewport dpr storage cookies keyboard mouse tester device', kind: 'studio' },
  { path: '/workflows', title: 'NOVA Flow — Automation Pipelines', subtitle: 'Build, run and save multi-step browser workflows', badge: 'Workflows', color: '#6366f1', keywords: 'workflows pipelines automation flow multi-step no-code tasks', kind: 'studio' },
  { path: '/visual-finder', title: 'NOVA Visual Finder', subtitle: 'Describe a task and find matching tools, studios and destinations', badge: 'Search', color: '#8b5cf6', keywords: 'visual finder search find discover assistant natural language', kind: 'destination' },
  { path: '/categories', title: 'Categories Explorer', subtitle: 'Browse all curated tool suites and platform capabilities', badge: 'Directory', color: '#a855f7', keywords: 'categories suites directory explore hubs category', kind: 'destination' },
  { path: '/guides', title: 'Guides & Tutorials', subtitle: 'Step-by-step guides for image, PDF, text and developer tasks', badge: 'Guides', color: '#0ea5e9', keywords: 'guides tutorials how to articles help learn', kind: 'destination' },
  { path: '/tools', title: 'All Tools Directory', subtitle: 'Browse every registered NOVA tool with search, filters and sorting', badge: 'Directory', color: '#7657ff', keywords: 'all tools directory browse catalog catalogue suites filter sort', kind: 'destination' },
  { path: '/dashboard', title: 'My Dashboard', subtitle: 'Your saved tools, recent activity and workspace shortcuts', badge: 'Dashboard', color: '#06b6d4', keywords: 'dashboard overview home account favorites recents', kind: 'destination' },
  { path: '/favorites', title: 'Favorite Tools', subtitle: 'Open the tools you saved for quick access', badge: 'Saved', color: '#f59e0b', keywords: 'favorites saved starred bookmarks', kind: 'destination' },
  { path: '/recent', title: 'Recently Used Tools', subtitle: 'Return to tools you opened recently', badge: 'History', color: '#0ea5e9', keywords: 'recent history last used tools', kind: 'destination' },
  { path: '/settings', title: 'Settings & Preferences', subtitle: 'Theme, accessibility, performance, search history and data controls', badge: 'Settings', color: '#64748b', keywords: 'settings preferences theme dark light amoled accessibility privacy backup', kind: 'destination' },
  { path: '/changelog', title: "What's New & Changelog", subtitle: 'Product updates, new tools and release notes', badge: 'Updates', color: '#8b5cf6', keywords: 'changelog whats new updates releases news', kind: 'destination' },
  { path: '/about', title: 'About NOVA Tools', subtitle: 'Learn how NOVA Tools works and what it stands for', badge: 'About', color: '#8b5cf6', keywords: 'about information mission privacy local tools', kind: 'destination' },
  { path: '/creator', title: 'About the Creator', subtitle: 'Meet the creator and read the story behind NOVA Tools', badge: 'About', color: '#ec4899', keywords: 'creator author founder story contact', kind: 'destination' },
  { path: '/contact', title: 'Help & Contact', subtitle: 'Send feedback, report a problem or ask a question', badge: 'Support', color: '#14b8a6', keywords: 'contact help support feedback message email', kind: 'destination' },
  { path: '/', title: 'NOVA Tools Home', subtitle: 'Start from the homepage and explore the tool catalogue', badge: 'Home', color: '#7657ff', keywords: 'home homepage start nova tools', kind: 'destination' },
  { path: '/privacy-policy', title: 'Privacy Policy', subtitle: 'Read how NOVA Tools handles data and browser storage', badge: 'Legal', color: '#64748b', keywords: 'privacy policy data cookies local storage', kind: 'destination' },
  { path: '/terms', title: 'Terms of Use', subtitle: 'Read the terms that apply when you use NOVA Tools', badge: 'Legal', color: '#64748b', keywords: 'terms use conditions legal agreement', kind: 'destination' },
  { path: '/cookie-policy', title: 'Cookie Policy', subtitle: 'Understand how cookies and local storage are used', badge: 'Legal', color: '#64748b', keywords: 'cookie policy consent tracking storage', kind: 'destination' },
  { path: '/disclaimer', title: 'Disclaimer', subtitle: 'Read the limitations and responsible-use notes', badge: 'Legal', color: '#64748b', keywords: 'disclaimer legal limitation liability', kind: 'destination' },
];

const SUITE_PATH_BY_ID = new Map(SUITE_LANDING_PAGES.map((page) => [page.suite, page.path]));

function destinationId(path: string): string {
  const slug = path.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return `destination-${slug || 'home'}`;
}

function toolEntry(tool: ToolDefinition, favorites: string[] = []): GlobalSearchEntry {
  const functional = tool as ToolDefinition & { synonyms?: string[]; aliases?: string[]; tags?: string[] };
  const suite = SUITES_DATA[tool.suite];
  return {
    id: `tool-${tool.slug}`,
    kind: 'tool',
    title: tool.name,
    subtitle: tool.description,
    badge: suite?.name || tool.suite,
    accentColor: suite?.accentColor || '#7657ff',
    path: `/tools/${tool.slug}`,
    icon: tool.icon,
    keywords: [
      ...(tool.keywords || []),
      ...(functional.synonyms || []),
      ...(functional.aliases || []),
      ...(functional.tags || []),
      tool.category || '',
      suite?.name || tool.suite,
      suite?.description || '',
    ].filter(Boolean),
    aliases: [...(functional.synonyms || []), ...(functional.aliases || [])],
    category: tool.category || suite?.name || tool.suite,
    toolSlug: tool.slug,
    suite: tool.suite,
    isFavorite: favorites.includes(tool.slug),
  };
}

export function getToolSearchEntry(tool: ToolDefinition, favorites: string[] = []): GlobalSearchEntry {
  return toolEntry(tool, favorites);
}

/** Build the complete set of non-tool searchable destinations from live registries. */
export function getDestinationEntries(tools: ToolDefinition[], workflows: WorkflowDefinition[] = []): GlobalSearchEntry[] {
  const entries: GlobalSearchEntry[] = [];
  const seenPaths = new Set<string>();
  const add = (entry: GlobalSearchEntry) => {
    if (seenPaths.has(entry.path)) return;
    seenPaths.add(entry.path);
    entries.push(entry);
  };

  // Curated studio and hub routes.
  for (const seed of DESTINATION_SEEDS) {
    add({
      id: destinationId(seed.path),
      kind: seed.kind,
      title: seed.title,
      subtitle: seed.subtitle,
      badge: seed.badge,
      accentColor: seed.color,
      path: seed.path,
      keywords: seed.keywords.split(/\s+/),
    });
  }

  // Guarantee every primary and sidebar navigation item is discoverable even
  // when a destination is added later without editing the seed list.
  for (const item of PRIMARY_NAV) {
    if (seenPaths.has(item.path)) continue;
    add({
      id: destinationId(item.path),
      kind: 'destination',
      title: item.label,
      subtitle: `Open ${item.label} in NOVA Tools`,
      badge: 'Navigate',
      accentColor: '#7657ff',
      path: item.path,
      keywords: ['navigation', 'destination', item.label],
    });
  }
  for (const section of SIDEBAR_SECTIONS) {
    for (const item of section.items) {
      if (seenPaths.has(item.path)) continue;
      add({
        id: destinationId(item.path),
        kind: section.id === 'studios' ? 'studio' : 'destination',
        title: item.label,
        subtitle: `Open ${item.label} in NOVA Tools`,
        badge: section.label,
        accentColor: '#7657ff',
        path: item.path,
        keywords: ['navigation', 'destination', section.label, item.label],
      });
    }
  }

  // Active suites use their crawlable landing page when it exists.
  const activeSuites = new Set(tools.map((tool) => tool.suite));
  for (const suite of SUITE_LIST) {
    if (!activeSuites.has(suite.id)) continue;
    const path = SUITE_PATH_BY_ID.get(suite.id) || `/tools?suite=${suite.id}`;
    add({
      id: `suite-${suite.id}`,
      kind: 'suite',
      title: suite.name,
      subtitle: suite.description,
      badge: 'Suite',
      accentColor: suite.accentColor,
      path,
      icon: suite.icon,
      keywords: [suite.id, suite.name, suite.description, 'suite', 'category', 'tools', 'tool collection'],
      category: suite.name,
      suite: suite.id,
    });
  }

  // Broad category landing hubs.
  for (const hub of CATEGORY_LANDING_PAGES) {
    add({
      id: `category-${hub.path.replace(/\W+/g, '-')}`,
      kind: 'destination',
      title: hub.name,
      subtitle: hub.description,
      badge: 'Hub',
      accentColor: '#a855f7',
      path: hub.path,
      keywords: [hub.category, hub.name, hub.description, 'hub', 'directory', 'tools', 'category'],
      category: hub.category,
    });
  }

  // Saved and built-in workflows come from the workspace state, not a static list.
  for (const workflow of workflows) {
    const suite = SUITES_DATA[workflow.category];
    const stepText = (workflow.steps || [])
      .map((step) => `${step.name} ${step.description} ${step.toolSlug}`)
      .join(' ');
    add({
      id: `workflow-${workflow.id}`,
      kind: 'workflow',
      title: workflow.title,
      subtitle: `${workflow.steps.length} automated step${workflow.steps.length === 1 ? '' : 's'} · ${workflow.description}`,
      badge: 'NOVA Flow',
      accentColor: '#6366f1',
      path: `/workflows?workflow=${encodeURIComponent(workflow.id)}`,
      keywords: [
        workflow.title,
        workflow.description,
        workflow.category,
        suite?.name || workflow.category,
        'workflow',
        'pipeline',
        'automation',
        'flow',
        stepText,
      ],
    });
  }

  // Lightweight generated guide summaries. Full article bodies stay lazy.
  for (const guide of GUIDE_CATALOG) {
    add({
      id: `guide-${guide.slug}`,
      kind: 'guide',
      title: guide.title,
      subtitle: guide.description,
      badge: 'Guide',
      accentColor: '#0ea5e9',
      path: `/guides/${guide.slug}`,
      keywords: [guide.category, guide.title, guide.description, 'guide', 'tutorial', 'how to', 'article'],
      category: guide.category,
    });
  }

  return entries;
}

const KIND_ORDER: Record<GlobalSearchKind, number> = {
  tool: 0,
  studio: 1,
  suite: 2,
  workflow: 3,
  guide: 4,
  destination: 5,
};

export function getAllSearchEntries(tools: ToolDefinition[], workflows: WorkflowDefinition[] = [], favorites: string[] = []): GlobalSearchEntry[] {
  const toolEntries = tools.map((tool) => toolEntry(tool, favorites));
  const destinationEntries = getDestinationEntries(tools, workflows);
  const seen = new Set<string>();
  return [...toolEntries, ...destinationEntries].filter((entry) => {
    if (seen.has(entry.id) || seen.has(entry.path)) return false;
    seen.add(entry.id);
    seen.add(entry.path);
    return true;
  });
}

interface FieldMatch {
  score: number;
  field: 'title' | 'keyword' | 'description' | 'category' | 'none';
  fuzzy: boolean;
}

function matchWords(words: string[], token: string, exact: number, prefix: number, fuzzy: number): { score: number; fuzzy: boolean } {
  let best = { score: 0, fuzzy: false };
  for (const word of words) {
    let score = 0;
    let isFuzzy = false;
    if (word === token || word === token.replace(/s$/, '') || word.replace(/s$/, '') === token) {
      score = exact;
    } else if (token.length >= 2 && word.startsWith(token)) {
      score = prefix;
    } else if (fuzzy > 0 && fuzzyMatch(token, word)) {
      score = fuzzy;
      isFuzzy = true;
    }
    if (score > best.score) best = { score, fuzzy: isFuzzy };
  }
  return best;
}

function scoreDestinationEntry(
  entry: GlobalSearchEntry,
  rawQuery: string,
  normalized: string,
  meaningful: string[],
): { score: number; reason: string; matched: string[]; matchedPrimary: number } | null {
  const titleNorm = normalizeQuery(entry.title);
  const titleWords = wordsOf(entry.title);
  const keywordWords = wordsOf([
    ...(entry.keywords || []),
    ...(entry.aliases || []),
    entry.badge,
    entry.category || '',
    entry.path.replace(/[/?#=&_-]+/g, ' '),
  ].join(' '));
  const categoryWords = wordsOf([entry.category || '', entry.badge].join(' '));
  const descriptionWords = wordsOf(entry.subtitle);
  const matched = new Set<string>();
  let score = 0;
  let reason = '';
  let fuzzyHits = 0;
  let nameHits = 0;
  let keywordHits = 0;
  let descriptionHits = 0;
  let categoryHits = 0;
  let matchedPrimary = 0;

  if (titleNorm === normalized) {
    score += 1400;
    reason = 'Exact title match';
    matched.add(entry.title);
  } else if (normalized.length >= 3 && titleNorm.startsWith(normalized)) {
    score += 700;
    reason = 'Title starts with your search';
  } else if (meaningful.length > 1 && titleNorm.includes(normalized)) {
    score += 600;
    reason = 'Title contains your search';
  } else if (meaningful.length > 0 && meaningful.every((token) => titleWords.some((word) => wordMatches(token, word)))) {
    score += 280;
    reason = 'All words match the title';
  }

  for (const token of meaningful) {
    const variants = [token, ...synonymsFor(token)];
    let best: FieldMatch = { score: 0, field: 'none', fuzzy: false };
    for (let index = 0; index < variants.length; index += 1) {
      const term = variants[index];
      const factor = index === 0 ? 1 : 0.58;
      const checks: Array<{ field: FieldMatch['field']; words: string[]; exact: number; prefix: number; fuzzy: number }> = [
        { field: 'title', words: titleWords, exact: 180, prefix: 130, fuzzy: 95 },
        { field: 'keyword', words: keywordWords, exact: 82, prefix: 58, fuzzy: 46 },
        { field: 'category', words: categoryWords, exact: 42, prefix: 30, fuzzy: 0 },
        { field: 'description', words: descriptionWords, exact: 26, prefix: 18, fuzzy: 14 },
      ];
      for (const check of checks) {
        const result = matchWords(check.words, term, check.exact, check.prefix, check.fuzzy);
        const weighted = Math.round(result.score * factor);
        if (weighted > best.score) {
          best = { score: weighted, field: check.field, fuzzy: result.fuzzy && index === 0 };
        }
      }
      if (index === 0 && best.score >= 45) break;
    }
    if (best.score <= 0) continue;
    matchedPrimary += 1;
    score += best.score;
    if (!matched.has(token)) matched.add(token);
    if (best.fuzzy) fuzzyHits += 1;
    if (best.field === 'title') nameHits += 1;
    else if (best.field === 'keyword') keywordHits += 1;
    else if (best.field === 'category') categoryHits += 1;
    else if (best.field === 'description') descriptionHits += 1;
  }

  if (matchedPrimary === 0) return null;
  const coverage = matchedPrimary / meaningful.length;
  score += Math.round(coverage * 100);
  if (matchedPrimary === meaningful.length) score += 40;

  if (!reason) {
    if (fuzzyHits > 0 && nameHits + keywordHits === fuzzyHits) reason = 'Close spelling match';
    else if (nameHits > 0) reason = 'Title match';
    else if (keywordHits > 0) reason = 'Keyword match';
    else if (categoryHits > 0) reason = 'Matches this category';
    else if (descriptionHits > 0) reason = 'Matches the description';
  }

  if (entry.kind === 'studio') score += 4;

  return { score, reason, matched: [...matched].filter(Boolean).slice(0, 3), matchedPrimary };
}

/**
 * Search the complete live tool registry and every non-tool destination.
 * Scope `all` includes everything; `studios` includes studios, hubs, suites,
 * workflows, guides and navigation destinations; any suite id searches tools
 * in that suite only.
 */
export function searchGlobal(
  tools: ToolDefinition[],
  workflows: WorkflowDefinition[],
  rawQuery: string,
  options: GlobalSearchScopeOptions = {},
): GlobalSearchResult[] {
  const normalized = normalizeQuery(rawQuery);
  if (!normalized) return [];
  const meaningful = getMeaningfulTokens(rawQuery);
  const scope = options.scope || 'all';
  const limit = Math.max(1, options.limit || 24);
  const toolScope = scope === 'all' ? undefined : scope === 'studios' ? '__none__' : scope;
  const isKnownSuite = SUITE_LIST.some((suite) => suite.id === scope);
  const results: GlobalSearchResult[] = [];
  const includeDestinations = scope === 'all' || scope === 'studios';
  const destinationMatches: Array<{ entry: GlobalSearchResult; matchedCount: number }> = [];

  if (includeDestinations) {
    for (const entry of getDestinationEntries(tools, workflows)) {
      const scored = scoreDestinationEntry(entry, rawQuery, normalized, meaningful);
      if (!scored) continue;
      destinationMatches.push({ entry: { ...entry, ...scored }, matchedCount: scored.matchedPrimary });
    }
  }

  // A destination title that matches every word (for example "File Studio" or
  // "QR Studio") should not be buried under hundreds of weak partial tool hits.
  const hasFullDestination = destinationMatches.some((item) =>
    item.matchedCount >= meaningful.length
    && (item.entry.score >= 500 || (normalized.length >= 3 && normalizeQuery(item.entry.title).startsWith(normalized))),
  );

  if (scope === 'all' || isKnownSuite) {
    const rawTools = searchTools(tools, rawQuery, { suite: toolScope, limit: Math.max(limit, 40) });
    const fullTools = meaningful.length > 1
      ? rawTools.filter((result) => (result.matchedCount || 0) >= meaningful.length)
      : [];
    const toolResults = fullTools.length > 0
      ? fullTools
      : hasFullDestination
        ? rawTools.slice(0, 8)
        : rawTools;
    for (const result of toolResults) {
      results.push({
        ...toolEntry(result.tool),
        score: result.score,
        reason: result.reason,
        matched: result.matched,
      });
    }
  }

  if (includeDestinations) {
    const fullDestinations = meaningful.length > 1
      ? destinationMatches.filter((item) => item.matchedCount >= meaningful.length)
      : destinationMatches;
    const chosenDestinations = fullDestinations.length > 0 ? fullDestinations : destinationMatches;
    for (const item of chosenDestinations) results.push(item.entry);
  }

  results.sort((a, b) =>
    b.score - a.score
    || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    || a.title.localeCompare(b.title),
  );

  const seen = new Set<string>();
  const unique: GlobalSearchResult[] = [];
  for (const result of results) {
    if (seen.has(result.id) || seen.has(result.path)) continue;
    seen.add(result.id);
    seen.add(result.path);
    unique.push(result);
    if (unique.length >= limit) break;
  }
  return unique;
}

/** Popular and featured tools for an empty search state. */
export function getPopularToolEntries(
  tools: ToolDefinition[],
  scope = 'all',
  limit = 8,
  favorites: string[] = [],
): GlobalSearchEntry[] {
  const pool = scope === 'all' || scope === 'studios'
    ? tools
    : tools.filter((tool) => tool.suite === scope);
  const indexed = pool.map((tool, index) => ({ tool, index }));
  indexed.sort((a, b) => {
    const aFav = favorites.includes(a.tool.slug) ? 1 : 0;
    const bFav = favorites.includes(b.tool.slug) ? 1 : 0;
    return bFav - aFav
      || Number(Boolean(b.tool.featured)) - Number(Boolean(a.tool.featured))
      || Number(Boolean(b.tool.popular)) - Number(Boolean(a.tool.popular))
      || a.index - b.index;
  });
  return indexed.slice(0, limit).map(({ tool }) => toolEntry(tool, favorites));
}

/** Real nearby results for a query with no direct hit. */
export function suggestGlobal(
  tools: ToolDefinition[],
  workflows: WorkflowDefinition[],
  rawQuery: string,
  options: GlobalSearchScopeOptions = {},
): GlobalSearchResult[] {
  const limit = Math.max(1, options.limit || 4);
  const scope = options.scope || 'all';
  const direct = searchGlobal(tools, workflows, rawQuery, { scope, limit });
  if (direct.length >= limit) return direct.slice(0, limit);

  const picked = new Map<string, GlobalSearchResult>();
  for (const entry of direct) picked.set(entry.id, entry);

  const tokens = getMeaningfulTokens(rawQuery);
  const suiteId = SUITE_LIST.some((suite) => suite.id === scope) ? scope : undefined;

  if (scope === 'all' || scope === 'studios') {
    const destinations = getDestinationEntries(tools, workflows).map((entry) => {
      const titleWords = wordsOf(entry.title);
      const keywordWords = wordsOf([...(entry.keywords || []), entry.badge].join(' '));
      let score = 0;
      for (const token of tokens) {
        if (titleWords.some((word) => wordMatches(token, word))) score += 24;
        else if (keywordWords.some((word) => wordMatches(token, word))) score += 10;
      }
      if (score > 0 && (entry.kind === 'studio' || entry.kind === 'suite')) score += 2;
      return { entry, score };
    }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
    for (const { entry } of destinations) {
      if (picked.size >= limit) break;
      if (picked.has(entry.id)) continue;
      picked.set(entry.id, { ...entry, score: 20, reason: 'Related destination', matched: [] });
    }
  }

  if (scope === 'all' || scope === 'studios' || suiteId) {
    const pool = suiteId ? tools.filter((tool) => tool.suite === suiteId) : tools;
    const toolSuggestions = suggestTools(pool.length ? pool : tools, rawQuery, limit + 4);
    for (const tool of toolSuggestions) {
      if (picked.size >= limit) break;
      const entry = toolEntry(tool);
      if (picked.has(entry.id)) continue;
      picked.set(entry.id, { ...entry, score: 10, reason: 'Nearby tool', matched: [] });
    }
  }

  return [...picked.values()].slice(0, limit);
}

/** Short, real search phrases for the "no exact match" state. */
export function suggestSearchQueries(tools: ToolDefinition[], rawQuery: string, limit = 4): string[] {
  const tokens = getMeaningfulTokens(rawQuery);
  const candidates = [
    ...tools.map((tool) => tool.name),
    ...SUITE_LIST.map((suite) => suite.name),
  ];
  const scored = candidates.map((title) => {
    const titleWords = wordsOf(title);
    let score = 0;
    for (const token of tokens) {
      if (titleWords.some((word) => wordMatches(token, word))) score += 20;
      if (fuzzyMatch(token, normalizeQuery(title))) score += 12;
    }
    return { title, score };
  }).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  const fallback = tools
    .map((tool, index) => ({ tool, index }))
    .sort((a, b) =>
      Number(Boolean(b.tool.featured)) - Number(Boolean(a.tool.featured))
      || Number(Boolean(b.tool.popular)) - Number(Boolean(a.tool.popular))
      || a.index - b.index,
    )
    .map(({ tool }) => tool.name);

  const seen = new Set<string>();
  const output: string[] = [];
  for (const title of [...scored.map((item) => item.title), ...fallback]) {
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(title);
    if (output.length >= limit) break;
  }
  return output;
}

/** Resolve a scope id to a short readable label. */
export function getSearchScopeLabel(scope: string): string {
  if (scope === 'all') return 'All';
  if (scope === 'studios') return 'Studios & Hubs';
  return SUITES_DATA[scope as keyof typeof SUITES_DATA]?.name || scope;
}
