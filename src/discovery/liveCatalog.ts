import type { ToolDefinition, ToolSuite } from '../types';
import { SUITE_LIST } from '../data/suitesData';
import { getTrendingSlugs } from './toolVisuals';

/**
 * Builds rotating catalogue collections from the live tool registry only.
 * Nothing here invents a tool, a count or a usage number.
 */
export type CatalogKind = 'featured' | 'popular' | 'trending' | 'suite' | 'random';

export interface CatalogCollection {
  id: string;
  kind: CatalogKind;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
  suite?: ToolSuite;
  tools: ToolDefinition[];
}

const SIZE = 6;

function uniqueTools(list: ToolDefinition[]): ToolDefinition[] {
  const seen = new Set<string>();
  const next: ToolDefinition[] = [];
  for (const tool of list) {
    if (seen.has(tool.slug)) continue;
    seen.add(tool.slug);
    next.push(tool);
  }
  return next;
}

function withFallback(primary: ToolDefinition[], pool: ToolDefinition[]): ToolDefinition[] {
  return uniqueTools([...primary, ...pool]).slice(0, SIZE);
}

/** Deterministic Fisher-Yates shuffle so a collection is stable for one visit. */
function shuffle<T>(items: T[], seed: number): T[] {
  const next = [...items];
  let state = seed || 1;
  for (let i = next.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const j = state % (i + 1);
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const editorialOrder = (a: ToolDefinition, b: ToolDefinition) =>
  Number(!!b.featured) - Number(!!a.featured)
  || Number(!!b.popular) - Number(!!a.popular)
  || a.name.localeCompare(b.name);

export function buildCatalogCollections(tools: ToolDefinition[], seed: number): CatalogCollection[] {
  if (tools.length === 0) return [];
  const sorted = [...tools].sort(editorialOrder);
  const collections: CatalogCollection[] = [];

  const featured = tools.filter((tool) => tool.featured);
  if (featured.length > 0) {
    collections.push({
      id: 'featured',
      kind: 'featured',
      eyebrow: 'Curated collection',
      title: 'Editor’s collection',
      description: 'Tools picked by the NOVA editors. The label comes from the editorial featured flag, not from invented usage numbers.',
      accent: '#8b5cf6',
      tools: withFallback(featured, sorted),
    });
  }

  const popular = tools.filter((tool) => tool.popular && !tool.featured);
  if (popular.length > 0) {
    collections.push({
      id: 'popular',
      kind: 'popular',
      eyebrow: 'Popular picks',
      title: 'Popular picks',
      description: 'Editorially marked popular tools from the live registry.',
      accent: '#f59e0b',
      tools: withFallback(popular, sorted),
    });
  }

  const trending = getTrendingSlugs(SIZE)
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter((tool): tool is ToolDefinition => Boolean(tool));
  if (trending.length >= 2) {
    collections.push({
      id: 'trending',
      kind: 'trending',
      eyebrow: 'This device only',
      title: 'Trending on this device',
      description: 'Based on tools you opened here in the last 14 days. NOVA does not invent site-wide counts.',
      accent: '#06b6d4',
      tools: withFallback(trending, sorted),
    });
  }

  const suites = SUITE_LIST
    .map((suite) => ({ suite, suiteTools: tools.filter((tool) => tool.suite === suite.id) }))
    .filter((entry) => entry.suiteTools.length > 0)
    .sort((a, b) => b.suiteTools.length - a.suiteTools.length);

  for (const { suite, suiteTools } of suites) {
    collections.push({
      id: `suite-${suite.id}`,
      kind: 'suite',
      eyebrow: 'Category collection',
      title: suite.name,
      description: suite.description,
      accent: suite.accentColor,
      suite: suite.id,
      tools: withFallback([...suiteTools].sort(editorialOrder), sorted),
    });
  }

  const random = shuffle(tools, seed).slice(0, SIZE);
  if (random.length > 0) {
    collections.push({
      id: 'random',
      kind: 'random',
      eyebrow: 'Random discovery',
      title: 'Discover something new',
      description: 'A different set of real registry tools, shuffled for this visit.',
      accent: '#ec4899',
      tools: random,
    });
  }

  return collections;
}
