/**
 * NOVA Workspace 2.0 — pure data model for the browser-local workspace.
 *
 * Tasks, note statistics, snippet filtering, collection management, tool
 * picker search over the real registry, widget arrangement and an undo/redo
 * history. No React, DOM or storage access lives here so every rule can be
 * unit-checked in scripts/test-workspace.ts.
 */
import type {
  ClipboardSnippet,
  ToolCollection,
  ToolDefinition,
  ToolSuite,
  WorkspaceWidgetConfig,
} from '../types';
import { TOOL_CATALOG, TOOL_CATALOG_BY_SLUG } from '../data/toolCatalog.generated';
import { SUITES_DATA, SUITE_LIST } from '../data/suitesData';

export type WorkspaceTab = 'overview' | 'notes' | 'tasks' | 'vault' | 'collections' | 'calc';

/* ══════════════════════════════════════════════════════════════════════════
 * 1. Shared list helpers
 * ══════════════════════════════════════════════════════════════════════════ */

/** Move an item to another index. Returns a new array; invalid moves return a copy. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= items.length ||
    to < 0 ||
    to >= items.length ||
    from === to
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Move an item one position up (-1) or down (+1). */
export function moveItemByDelta<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  return moveItem(items, index, index + delta);
}

/** Move the item with `sourceId` so it sits where `targetId` currently is. */
export function moveItemById<T extends { id: string }>(items: readonly T[], sourceId: string, targetId: string): T[] {
  if (sourceId === targetId) return [...items];
  const from = items.findIndex((item) => item.id === sourceId);
  const to = items.findIndex((item) => item.id === targetId);
  if (from === -1 || to === -1) return [...items];
  return moveItem(items, from, to);
}

/* ══════════════════════════════════════════════════════════════════════════
 * 2. Undo / redo history
 * ══════════════════════════════════════════════════════════════════════════ */

export interface HistoryEntry<T> {
  state: T;
  /** Name of the change that moved away from this state to the next one. */
  label: string;
}

export interface HistoryState<T> {
  past: HistoryEntry<T>[];
  present: T;
  future: HistoryEntry<T>[];
  /** Name of the change that produced `present` ('' for the initial state). */
  lastAction: string;
  lastKey?: string;
  lastAt?: number;
}

export interface CommitOptions {
  /** Human name shown in "Undid …" / "Redid …" feedback. */
  label?: string;
  /** Consecutive commits with the same key inside the window merge into one step. */
  mergeKey?: string;
  now?: number;
  mergeWindowMs?: number;
  /** Oldest undo steps are dropped beyond this limit. */
  limit?: number;
}

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [], lastAction: '' };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}

/** Record a new state. Identical references are ignored. */
export function commitHistory<T>(history: HistoryState<T>, next: T, options: CommitOptions = {}): HistoryState<T> {
  if (next === history.present) return history;
  const label = options.label ?? 'Change';
  const now = options.now ?? Date.now();
  const windowMs = options.mergeWindowMs ?? 1500;
  const limit = options.limit ?? 50;
  const canMerge =
    !!options.mergeKey &&
    history.lastKey === options.mergeKey &&
    history.lastAt !== undefined &&
    now - history.lastAt <= windowMs &&
    history.past.length > 0 &&
    history.future.length === 0;

  if (canMerge) {
    const past = [...history.past];
    past[past.length - 1] = { ...past[past.length - 1], label };
    return { ...history, past, present: next, lastAction: label, lastAt: now };
  }

  const past = [...history.past, { state: history.present, label }];
  while (past.length > limit) past.shift();
  return { past, present: next, future: [], lastAction: label, lastKey: options.mergeKey, lastAt: now };
}

/** Step back one change. The caller applies `present` of the returned state. */
export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const entry = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  const undoneLabel = history.lastAction || entry.label;
  const future = [{ state: history.present, label: undoneLabel }, ...history.future];
  return {
    past,
    present: entry.state,
    future,
    lastAction: past.length ? past[past.length - 1].label : '',
    lastKey: undefined,
    lastAt: undefined,
  };
}

/** Step forward one undone change. The caller applies `present` of the returned state. */
export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const [entry, ...rest] = history.future;
  const past = [...history.past, { state: history.present, label: entry.label }];
  return {
    past,
    present: entry.state,
    future: rest,
    lastAction: entry.label,
    lastKey: undefined,
    lastAt: undefined,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
 * 3. Tasks
 * ══════════════════════════════════════════════════════════════════════════ */

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatusFilter = 'all' | 'active' | 'completed';
export type TaskSort = 'manual' | 'priority' | 'newest' | 'alpha';

export interface WorkspaceTask {
  id: string;
  text: string;
  completed: boolean;
  priority: TaskPriority;
  createdAt: number;
}

export const TASK_TEXT_MAX = 240;
export const TASK_PRIORITIES: ReadonlyArray<{ id: TaskPriority; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];
const PRIORITY_WEIGHT: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

export function isTaskPriority(value: unknown): value is TaskPriority {
  return value === 'low' || value === 'medium' || value === 'high';
}

/** Validate untrusted task text: collapse whitespace, trim, cap length. */
export function cleanTaskText(text: unknown): string {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, TASK_TEXT_MAX);
}

export function createTask(
  text: string,
  priority: TaskPriority = 'medium',
  now: number = Date.now(),
  id?: string,
): WorkspaceTask | null {
  const clean = cleanTaskText(text);
  if (!clean) return null;
  return {
    id: id ?? `task-${now}-${Math.random().toString(36).slice(2, 7)}`,
    text: clean,
    completed: false,
    priority: isTaskPriority(priority) ? priority : 'medium',
    createdAt: now,
  };
}

/** Repair anything read from storage or an import file. Invalid rows are dropped. */
export function normalizeTasks(raw: unknown): WorkspaceTask[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkspaceTask[] = [];
  const seen = new Set<string>();
  raw.forEach((value, index) => {
    if (!value || typeof value !== 'object') return;
    const item = value as Record<string, unknown>;
    const text = cleanTaskText(item.text);
    if (!text) return;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `task-${index}`;
    while (seen.has(id)) id = `${id}-${index}`;
    seen.add(id);
    out.push({
      id,
      text,
      completed: item.completed === true,
      priority: isTaskPriority(item.priority) ? item.priority : 'medium',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : 0,
    });
  });
  return out;
}

export function addTaskToList(tasks: readonly WorkspaceTask[], task: WorkspaceTask): WorkspaceTask[] {
  return [task, ...tasks];
}

export function toggleTaskInList(tasks: readonly WorkspaceTask[], id: string): WorkspaceTask[] {
  return tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function removeTaskFromList(tasks: readonly WorkspaceTask[], id: string): WorkspaceTask[] {
  return tasks.filter((task) => task.id !== id);
}

/** Rename a task. Blank text is rejected and returns the original list. */
export function renameTaskInList(tasks: readonly WorkspaceTask[], id: string, text: string): WorkspaceTask[] {
  const clean = cleanTaskText(text);
  if (!clean) return [...tasks];
  return tasks.map((task) => (task.id === id ? { ...task, text: clean } : task));
}

export function setTaskPriorityInList(tasks: readonly WorkspaceTask[], id: string, priority: TaskPriority): WorkspaceTask[] {
  if (!isTaskPriority(priority)) return [...tasks];
  return tasks.map((task) => (task.id === id ? { ...task, priority } : task));
}

export function clearCompletedTasks(tasks: readonly WorkspaceTask[]): WorkspaceTask[] {
  return tasks.filter((task) => !task.completed);
}

export interface TaskCounts {
  total: number;
  active: number;
  completed: number;
  highActive: number;
}

export function taskCounts(tasks: readonly WorkspaceTask[]): TaskCounts {
  let active = 0;
  let completed = 0;
  let highActive = 0;
  for (const task of tasks) {
    if (task.completed) completed += 1;
    else {
      active += 1;
      if (task.priority === 'high') highActive += 1;
    }
  }
  return { total: tasks.length, active, completed, highActive };
}

export interface TaskFilter {
  query?: string;
  status?: TaskStatusFilter;
  priority?: 'all' | TaskPriority;
  sort?: TaskSort;
}

export function filterTasks(tasks: readonly WorkspaceTask[], filter: TaskFilter = {}): WorkspaceTask[] {
  const query = (filter.query ?? '').trim().toLowerCase();
  const status = filter.status ?? 'all';
  const priority = filter.priority ?? 'all';
  const list = tasks.filter((task) => {
    if (status === 'active' && task.completed) return false;
    if (status === 'completed' && !task.completed) return false;
    if (priority !== 'all' && task.priority !== priority) return false;
    if (query && !task.text.toLowerCase().includes(query)) return false;
    return true;
  });
  if (!filter.sort || filter.sort === 'manual') return list;
  const copy = [...list];
  if (filter.sort === 'priority') {
    copy.sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] ||
        b.createdAt - a.createdAt,
    );
  } else if (filter.sort === 'newest') {
    copy.sort((a, b) => b.createdAt - a.createdAt);
  } else if (filter.sort === 'alpha') {
    copy.sort((a, b) => a.text.localeCompare(b.text, undefined, { sensitivity: 'base' }));
  }
  return copy;
}

/* ══════════════════════════════════════════════════════════════════════════
 * 4. Notes
 * ══════════════════════════════════════════════════════════════════════════ */

export interface NoteStats {
  words: number;
  characters: number;
  lines: number;
  readingMinutes: number;
}

export function noteStats(text: string): NoteStats {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  return {
    words,
    characters: text.length,
    lines,
    readingMinutes: words ? Math.max(1, Math.round(words / 200)) : 0,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
 * 5. Snippets (Clipboard Vault)
 * ══════════════════════════════════════════════════════════════════════════ */

export const SNIPPET_CATEGORIES: readonly ClipboardSnippet['category'][] = ['Code', 'Text', 'Links', 'Prompts', 'Other'];
export const SNIPPET_SORTS = ['updated', 'title', 'oldest'] as const;
export type SnippetSort = (typeof SNIPPET_SORTS)[number];
export const SNIPPET_CONTENT_MAX = 200_000;
export const IMPORT_ITEM_LIMIT = 500;

export function isSnippetCategory(value: unknown): value is ClipboardSnippet['category'] {
  return typeof value === 'string' && (SNIPPET_CATEGORIES as readonly string[]).includes(value);
}

export interface SnippetFilter {
  query?: string;
  category?: ClipboardSnippet['category'] | 'All';
  favoritesOnly?: boolean;
  sort?: SnippetSort;
}

export function filterSnippets(
  snippets: readonly ClipboardSnippet[],
  filter: SnippetFilter = {},
): ClipboardSnippet[] {
  const query = (filter.query ?? '').trim().toLowerCase();
  const category = filter.category ?? 'All';
  const list = snippets.filter((snippet) => {
    if (category !== 'All' && snippet.category !== category) return false;
    if (filter.favoritesOnly && !snippet.favorite) return false;
    if (!query) return true;
    return (
      snippet.title.toLowerCase().includes(query) ||
      snippet.content.toLowerCase().includes(query) ||
      snippet.category.toLowerCase().includes(query)
    );
  });
  const sort = filter.sort ?? 'updated';
  if (sort === 'title') {
    return [...list].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  }
  if (sort === 'oldest') {
    return [...list].sort((a, b) => a.createdAt - b.createdAt);
  }
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Counts per category plus `All` and `Favorites` for filter chips. */
export function snippetCounts(snippets: readonly ClipboardSnippet[]): {
  all: number;
  favorites: number;
  categories: Record<ClipboardSnippet['category'], number>;
} {
  const categories: Record<ClipboardSnippet['category'], number> = { Code: 0, Text: 0, Links: 0, Prompts: 0, Other: 0 };
  let favorites = 0;
  for (const snippet of snippets) {
    if (isSnippetCategory(snippet.category)) categories[snippet.category] += 1;
    if (snippet.favorite) favorites += 1;
  }
  return { all: snippets.length, favorites, categories };
}

export type SnippetImportResult =
  | { ok: true; snippets: ClipboardSnippet[]; skipped: number; rejected: number }
  | { ok: false; error: string };

function parseJsonBag(jsonText: string, key: string): { ok: true; list: unknown[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Choose a NOVA export file and try again." };
  }
  if (Array.isArray(parsed)) return { ok: true, list: parsed };
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>)[key])) {
    return { ok: true, list: (parsed as Record<string, unknown>)[key] as unknown[] };
  }
  return { ok: false, error: `Expected a JSON array of ${key} (or an object with a "${key}" array).` };
}

/**
 * Validate a snippet import file. Accepts a plain array or an object with a
 * `snippets` array (e.g. a workspace backup). Duplicates of existing content
 * and duplicates inside the file are skipped. Nothing invalid is imported.
 */
export function parseSnippetImport(
  jsonText: string,
  existing: readonly ClipboardSnippet[],
  now: number = Date.now(),
  makeId?: (index: number) => string,
): SnippetImportResult {
  const bag = parseJsonBag(jsonText, 'snippets');
  if (!bag.ok) return bag;
  if (bag.list.length > IMPORT_ITEM_LIMIT) {
    return { ok: false, error: `That file has more than ${IMPORT_ITEM_LIMIT} entries. Split it into smaller files.` };
  }
  const seenContent = new Set(existing.map((snippet) => snippet.content.trim()));
  const seenIds = new Set(existing.map((snippet) => snippet.id));
  const snippets: ClipboardSnippet[] = [];
  let skipped = 0;
  let rejected = 0;

  bag.list.forEach((value, index) => {
    if (!value || typeof value !== 'object') {
      rejected += 1;
      return;
    }
    const item = value as Record<string, unknown>;
    const content = typeof item.content === 'string' ? item.content : '';
    const trimmed = content.trim();
    if (!trimmed || content.length > SNIPPET_CONTENT_MAX) {
      rejected += 1;
      return;
    }
    if (seenContent.has(trimmed)) {
      skipped += 1;
      return;
    }
    seenContent.add(trimmed);
    const category = isSnippetCategory(item.category) ? item.category : 'Other';
    const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim().slice(0, 120) : 'Imported Snippet';
    let id = makeId ? makeId(index) : `snip-import-${now}-${index}`;
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    snippets.push({
      id,
      title,
      content,
      category,
      favorite: item.favorite === true,
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : now,
      updatedAt: now,
    });
  });

  return { ok: true, snippets, skipped, rejected };
}

/* ══════════════════════════════════════════════════════════════════════════
 * 6. Tools (picker search over the real 331-tool registry)
 * ══════════════════════════════════════════════════════════════════════════ */

export const ALL_TOOLS = TOOL_CATALOG as unknown as ToolDefinition[];
export const COLLECTION_NAME_MAX = 60;
export const COLLECTION_DESC_MAX = 160;
export const COLLECTION_DEFAULT_DESC = 'Custom curated collection';
export const COLLECTION_SLUG_LIMIT = 40;
export const COLLECTION_LIMIT = 100;

export function isKnownToolSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && TOOL_CATALOG_BY_SLUG.has(slug);
}

export function toolName(slug: string): string {
  return TOOL_CATALOG_BY_SLUG.get(slug)?.name ?? slug;
}

export function suiteLabel(suite: ToolSuite): string {
  return SUITES_DATA[suite]?.name ?? suite;
}

export const PICKER_SUITES: ReadonlyArray<{ id: ToolSuite | 'all'; name: string }> = [
  { id: 'all', name: 'All suites' },
  ...SUITE_LIST.map((suite) => ({ id: suite.id, name: suite.name })),
];

/**
 * Search the complete registry by name, suite, description, keywords,
 * synonyms, aliases and tags. Every whitespace-separated token must match.
 * Name matches rank above keyword matches, which rank above description.
 */
export function searchToolsForPicker(query: string, suite: ToolSuite | 'all' = 'all'): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return suite === 'all' ? ALL_TOOLS : ALL_TOOLS.filter((tool) => tool.suite === suite);
  }
  const scored: Array<{ tool: ToolDefinition; score: number; index: number }> = [];
  ALL_TOOLS.forEach((tool, index) => {
    if (suite !== 'all' && tool.suite !== suite) return;
    const name = tool.name.toLowerCase();
    const keywords = [
      ...(tool.keywords ?? []),
      ...(tool.synonyms ?? []),
      ...(tool.aliases ?? []),
    ]
      .join(' ')
      .toLowerCase();
    const rest = [tool.slug, tool.description, ...(tool.tags ?? []), tool.category ?? '', suiteLabel(tool.suite)]
      .join(' ')
      .toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (name === token) score += 100;
      else if (name.startsWith(token)) score += 60;
      else if (name.includes(token)) score += 40;
      else if (keywords.includes(token)) score += 25;
      else if (rest.includes(token)) score += 10;
      else return;
    }
    scored.push({ tool, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.tool);
}

/* ══════════════════════════════════════════════════════════════════════════
 * 7. Collections
 * ══════════════════════════════════════════════════════════════════════════ */

/** Trim, drop unknown or duplicate slugs, keep the pick order. */
export function cleanSlugList(slugs: readonly unknown[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const slug of slugs) {
    if (typeof slug !== 'string' || !TOOL_CATALOG_BY_SLUG.has(slug) || seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

export function cleanCollectionName(name: unknown): string {
  return String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, COLLECTION_NAME_MAX);
}

export function cleanCollectionDescription(description: unknown): string {
  const clean = String(description ?? '').replace(/\s+/g, ' ').trim().slice(0, COLLECTION_DESC_MAX);
  return clean || COLLECTION_DEFAULT_DESC;
}

export function createCollection(
  input: { name: string; description?: string; toolSlugs: readonly string[] },
  now: number = Date.now(),
  id?: string,
): ToolCollection | null {
  const name = cleanCollectionName(input.name);
  const toolSlugs = cleanSlugList(input.toolSlugs).slice(0, COLLECTION_SLUG_LIMIT);
  if (!name || toolSlugs.length === 0) return null;
  return {
    id: id ?? `col-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    description: cleanCollectionDescription(input.description),
    toolSlugs,
    createdAt: now,
  };
}

/** Repair collections read from storage or a backup. Unknown tools are dropped. */
export function normalizeCollections(raw: unknown): ToolCollection[] {
  if (!Array.isArray(raw)) return [];
  const out: ToolCollection[] = [];
  const seenIds = new Set<string>();
  raw.forEach((value, index) => {
    if (!value || typeof value !== 'object') return;
    const item = value as Record<string, unknown>;
    const name = cleanCollectionName(item.name);
    if (!name) return;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `col-${index}`;
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    const slugs = Array.isArray(item.toolSlugs) ? cleanSlugList(item.toolSlugs) : [];
    out.push({
      id,
      name,
      description: cleanCollectionDescription(item.description),
      toolSlugs: slugs.slice(0, COLLECTION_SLUG_LIMIT),
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : 0,
    });
  });
  return out;
}

export interface CollectionPatch {
  name?: string;
  description?: string;
  toolSlugs?: readonly string[];
}

/** Apply a patch to one collection. Invalid fields are ignored, not saved. */
export function updateCollectionInList(
  collections: readonly ToolCollection[],
  id: string,
  patch: CollectionPatch,
): ToolCollection[] {
  return collections.map((collection) => {
    if (collection.id !== id) return collection;
    const next: ToolCollection = { ...collection };
    if (patch.name !== undefined) {
      const name = cleanCollectionName(patch.name);
      if (name) next.name = name;
    }
    if (patch.description !== undefined) next.description = cleanCollectionDescription(patch.description);
    if (patch.toolSlugs !== undefined) {
      next.toolSlugs = cleanSlugList(patch.toolSlugs).slice(0, COLLECTION_SLUG_LIMIT);
    }
    return next;
  });
}

export function deleteCollectionFromList(collections: readonly ToolCollection[], id: string): ToolCollection[] {
  return collections.filter((collection) => collection.id !== id);
}

/** Copy a collection and place it right after the original. */
export function duplicateCollectionInList(
  collections: readonly ToolCollection[],
  id: string,
  now: number = Date.now(),
): ToolCollection[] {
  const index = collections.findIndex((collection) => collection.id === id);
  if (index === -1) return [...collections];
  const source = collections[index];
  const suffix = ' copy';
  const base = source.name.slice(0, COLLECTION_NAME_MAX - suffix.length);
  let name = `${base}${suffix}`;
  const names = new Set(collections.map((collection) => collection.name.toLowerCase()));
  let counter = 2;
  while (names.has(name.toLowerCase())) {
    const tag = ` copy ${counter}`;
    name = `${source.name.slice(0, COLLECTION_NAME_MAX - tag.length)}${tag}`;
    counter += 1;
  }
  const copy: ToolCollection = {
    ...source,
    id: `col-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    toolSlugs: [...source.toolSlugs],
    createdAt: now,
  };
  const next = [...collections];
  next.splice(index + 1, 0, copy);
  return next;
}

export function addToolToCollection(collection: ToolCollection, slug: string): ToolCollection {
  if (!isKnownToolSlug(slug) || collection.toolSlugs.includes(slug) || collection.toolSlugs.length >= COLLECTION_SLUG_LIMIT) {
    return collection;
  }
  return { ...collection, toolSlugs: [...collection.toolSlugs, slug] };
}

export function removeToolFromCollection(collection: ToolCollection, slug: string): ToolCollection {
  if (!collection.toolSlugs.includes(slug)) return collection;
  return { ...collection, toolSlugs: collection.toolSlugs.filter((item) => item !== slug) };
}

export function moveToolInCollection(collection: ToolCollection, from: number, to: number): ToolCollection {
  const next = moveItem(collection.toolSlugs, from, to);
  if (next.every((slug, index) => slug === collection.toolSlugs[index])) return collection;
  return { ...collection, toolSlugs: next };
}

/** Collections whose name, description or tool names contain every query token. */
export function filterCollections(collections: readonly ToolCollection[], query: string): ToolCollection[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...collections];
  return collections.filter((collection) => {
    const haystack = [
      collection.name,
      collection.description,
      ...collection.toolSlugs.map((slug) => TOOL_CATALOG_BY_SLUG.get(slug)?.name ?? slug),
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export type CollectionImportResult =
  | { ok: true; collections: ToolCollection[]; skipped: number; rejected: number }
  | { ok: false; error: string };

/**
 * Validate a collections import file (array or `{ collections: [...] }`).
 * Entries need a name and at least one tool that exists in the registry.
 * Duplicate ids or names (case-insensitive) inside the file/current list are skipped.
 */
export function parseCollectionsImport(
  jsonText: string,
  existing: readonly ToolCollection[],
  now: number = Date.now(),
  makeId?: (index: number) => string,
): CollectionImportResult {
  const bag = parseJsonBag(jsonText, 'collections');
  if (!bag.ok) return bag;
  if (bag.list.length > IMPORT_ITEM_LIMIT) {
    return { ok: false, error: `That file has more than ${IMPORT_ITEM_LIMIT} collections. Split it into smaller files.` };
  }
  const seenIds = new Set(existing.map((collection) => collection.id));
  const seenNames = new Set(existing.map((collection) => collection.name.toLowerCase()));
  const collections: ToolCollection[] = [];
  let skipped = 0;
  let rejected = 0;

  bag.list.forEach((value, index) => {
    if (!value || typeof value !== 'object') {
      rejected += 1;
      return;
    }
    const item = value as Record<string, unknown>;
    const name = cleanCollectionName(item.name);
    const slugs = Array.isArray(item.toolSlugs) ? cleanSlugList(item.toolSlugs).slice(0, COLLECTION_SLUG_LIMIT) : [];
    if (!name || slugs.length === 0) {
      rejected += 1;
      return;
    }
    const wantedId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    if ((wantedId && seenIds.has(wantedId)) || seenNames.has(name.toLowerCase())) {
      skipped += 1;
      return;
    }
    let id = wantedId || (makeId ? makeId(index) : `col-import-${now}-${index}`);
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    seenNames.add(name.toLowerCase());
    collections.push({
      id,
      name,
      description: cleanCollectionDescription(item.description),
      toolSlugs: slugs,
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : now,
    });
  });

  return { ok: true, collections, skipped, rejected };
}

/* ══════════════════════════════════════════════════════════════════════════
 * 8. Tasks import
 * ══════════════════════════════════════════════════════════════════════════ */

export type TaskImportResult =
  | { ok: true; tasks: WorkspaceTask[]; skipped: number; rejected: number }
  | { ok: false; error: string };

/** Validate a tasks import file (array or `{ tasks: [...] }`). Duplicate text is skipped. */
export function parseTasksImport(
  jsonText: string,
  existing: readonly WorkspaceTask[],
  now: number = Date.now(),
  makeId?: (index: number) => string,
): TaskImportResult {
  const bag = parseJsonBag(jsonText, 'tasks');
  if (!bag.ok) return bag;
  if (bag.list.length > IMPORT_ITEM_LIMIT) {
    return { ok: false, error: `That file has more than ${IMPORT_ITEM_LIMIT} tasks. Split it into smaller files.` };
  }
  const seenText = new Set(existing.map((task) => task.text.toLowerCase()));
  const seenIds = new Set(existing.map((task) => task.id));
  const tasks: WorkspaceTask[] = [];
  let skipped = 0;
  let rejected = 0;

  bag.list.forEach((value, index) => {
    if (!value || typeof value !== 'object') {
      rejected += 1;
      return;
    }
    const item = value as Record<string, unknown>;
    const text = cleanTaskText(item.text);
    if (!text) {
      rejected += 1;
      return;
    }
    if (seenText.has(text.toLowerCase())) {
      skipped += 1;
      return;
    }
    seenText.add(text.toLowerCase());
    let id = makeId ? makeId(index) : `task-import-${now}-${index}`;
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    tasks.push({
      id,
      text,
      completed: item.completed === true,
      priority: isTaskPriority(item.priority) ? item.priority : 'medium',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : now,
    });
  });

  return { ok: true, tasks, skipped, rejected };
}

/* ══════════════════════════════════════════════════════════════════════════
 * 9. Workspace snapshot used by undo / redo
 * ══════════════════════════════════════════════════════════════════════════ */

export interface WorkspaceSnapshot {
  tasks: WorkspaceTask[];
  note: string;
  snippets: ClipboardSnippet[];
  collections: ToolCollection[];
  widgets: WorkspaceWidgetConfig[];
}

export function visibleWidgetCount(widgets: readonly WorkspaceWidgetConfig[]): number {
  return widgets.filter((widget) => widget.visible).length;
}
