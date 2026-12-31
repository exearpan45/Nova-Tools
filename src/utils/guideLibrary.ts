import { GUIDE_CATEGORIES, GUIDES, type Guide } from '../data/guidesData';

export interface LearningPathDefinition {
  id: string;
  title: string;
  description: string;
  guideSlugs: string[];
}

export interface LearningPath extends LearningPathDefinition {
  guides: Guide[];
  totalMinutes: number;
}

/**
 * Editorial learning paths. Every slug is checked against the guide registry
 * by the UI helper and by scripts/test-guide-library.ts, so a path can never
 * show a guide that does not exist.
 */
export const LEARNING_PATHS: LearningPathDefinition[] = [
  {
    id: 'start-here',
    title: 'Start with NOVA',
    description: 'Find your way around, set up your workspace and understand where your data lives.',
    guideSlugs: [
      'getting-started-with-nova-tools',
      'create-a-daily-dashboard-routine',
      'organise-notes-and-tasks-in-workspace',
      'manage-local-data-and-performance',
    ],
  },
  {
    id: 'images-and-pdfs',
    title: 'Images & PDFs',
    description: 'Shrink, resize, combine and split everyday files without losing quality or originals.',
    guideSlugs: [
      'compress-images-for-web',
      'resize-images-without-distortion',
      'convert-images-to-pdf',
      'merge-pdf-files-in-order',
      'extract-pages-from-pdf',
      'reduce-pdf-file-size',
    ],
  },
  {
    id: 'data-and-code',
    title: 'Data & code',
    description: 'Format, convert and check structured data and web output before it ships.',
    guideSlugs: [
      'format-and-validate-json',
      'convert-csv-to-json',
      'turn-csv-data-into-a-chart',
      'format-sql-queries',
      'encode-urls-and-html-entities',
      'understand-http-status-codes',
    ],
  },
  {
    id: 'study-smarter',
    title: 'Study smarter',
    description: 'Plan focused sessions, sanity-check grades and handle everyday number work.',
    guideSlugs: [
      'plan-a-balanced-study-session',
      'use-study-tools-for-grades-and-revision',
      'calculate-percentages-ages-and-discounts',
      'how-bmi-is-calculated',
    ],
  },
  {
    id: 'work-safely-and-automate',
    title: 'Work safely & automate',
    description: 'Check files before sharing, chain repeatable steps and use ASTRA within its real limits.',
    guideSlugs: [
      'check-files-before-sharing',
      'create-unique-passwords',
      'chain-tools-with-nova-flow',
      'use-ask-nova-to-find-tools',
      'manage-local-data-and-performance',
    ],
  },
];

const CATEGORY_ORDER = new Map<string, number>(GUIDE_CATEGORIES.map((category, index) => [category, index]));

export function readingMinutes(guide: Pick<Guide, 'readingTime'>): number {
  const match = /(\d+)/.exec(guide.readingTime);
  const minutes = match ? Number(match[1]) : 0;
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
}

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return 'Quick read';
  if (minutes < 60) return `${minutes} min read`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} hr ${rest} min read` : `${hours} hr read`;
}

function guideHaystack(guide: Guide): { title: string; body: string; category: string } {
  const sectionText = guide.sections
    .map((section) => [section.heading, ...section.paragraphs, ...(section.bullets || []), section.code || ''].join(' '))
    .join(' ');
  return {
    title: guide.title.toLowerCase(),
    body: `${guide.description} ${sectionText}`.toLowerCase(),
    category: guide.category.toLowerCase(),
  };
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

/**
 * Guide search with deterministic relevance:
 * title phrase > title tokens > description/section tokens > category.
 * Every query token must appear somewhere, so multi-word queries stay precise.
 * Empty queries keep the original editorial order.
 */
export function searchGuides(guides: Guide[], rawQuery: string, category = 'All topics'): Guide[] {
  const query = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  const tokens = query.split(' ').filter((token) => token.length > 1);
  const scoped = guides.filter((guide) => category === 'All topics' || guide.category === category);
  if (!tokens.length) return scoped;

  const scored: { guide: Guide; score: number; index: number }[] = [];
  scoped.forEach((guide, index) => {
    const { title, body, category: guideCategory } = guideHaystack(guide);
    let score = 0;
    let matchedAll = true;
    for (const token of tokens) {
      const titleHits = countOccurrences(title, token);
      const bodyHits = countOccurrences(body, token);
      const categoryHits = countOccurrences(guideCategory, token);
      if (!titleHits && !bodyHits && !categoryHits) {
        matchedAll = false;
        break;
      }
      score += titleHits * 12 + bodyHits * 3 + categoryHits * 6;
      if (title.split(' ').some((word) => word === token)) score += 8;
    }
    if (!matchedAll) return;
    if (title.includes(query)) score += 20;
    scored.push({ guide, score, index });
  });

  return scored.sort((a, b) => b.score - a.score || a.index - b.index).map((item) => item.guide);
}

export function categoryCounts(guides: Guide[]): { category: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const guide of guides) counts.set(guide.category, (counts.get(guide.category) || 0) + 1);
  return GUIDE_CATEGORIES.map((category) => ({ category, count: counts.get(category) || 0 }));
}

/** Resolve learning paths against the real registry, dropping any unknown slug. */
export function getLearningPaths(guides: Guide[] = GUIDES): LearningPath[] {
  const bySlug = new Map(guides.map((guide) => [guide.slug, guide]));
  return LEARNING_PATHS.map((path) => {
    const resolved = path.guideSlugs
      .map((slug) => bySlug.get(slug))
      .filter((guide): guide is Guide => Boolean(guide));
    return {
      ...path,
      guides: resolved,
      totalMinutes: resolved.reduce((sum, guide) => sum + readingMinutes(guide), 0),
    };
  }).filter((path) => path.guides.length > 0);
}

export function sortGuides(guides: Guide[], sort: 'recommended' | 'shortest' | 'longest' | 'az'): Guide[] {
  const copy = [...guides];
  if (sort === 'shortest') return copy.sort((a, b) => readingMinutes(a) - readingMinutes(b) || a.title.localeCompare(b.title));
  if (sort === 'longest') return copy.sort((a, b) => readingMinutes(b) - readingMinutes(a) || a.title.localeCompare(b.title));
  if (sort === 'az') return copy.sort((a, b) => a.title.localeCompare(b.title));
  return copy;
}

/** Guides that share a category or a destination with the current guide. */
export function getRelatedGuides(guide: Guide, guides: Guide[] = GUIDES, limit = 3): Guide[] {
  const ownPaths = new Set(guide.relatedLinks.map((link) => link.path));
  const ownWords = new Set(
    `${guide.title} ${guide.description}`
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 4),
  );
  return guides
    .filter((candidate) => candidate.slug !== guide.slug)
    .map((candidate, index) => {
      let score = 0;
      if (candidate.category === guide.category) score += 6;
      for (const link of candidate.relatedLinks) if (ownPaths.has(link.path)) score += 2;
      const candidateWords = `${candidate.title} ${candidate.description}`
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 4);
      for (const word of candidateWords) if (ownWords.has(word)) score += 1;
      return { candidate, score, index };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.candidate);
}

/** Previous/next guide in the library, grouped by the agreed category order. */
export function getLibraryOrder(guides: Guide[] = GUIDES): Guide[] {
  return [...guides].sort((a, b) => {
    const categoryDelta = (CATEGORY_ORDER.get(a.category) ?? 99) - (CATEGORY_ORDER.get(b.category) ?? 99);
    return categoryDelta;
  });
}

export function getAdjacentGuides(slug: string, guides: Guide[] = GUIDES): { previous: Guide | null; next: Guide | null } {
  const ordered = getLibraryOrder(guides);
  const index = ordered.findIndex((guide) => guide.slug === slug);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? ordered[index - 1] : null,
    next: index < ordered.length - 1 ? ordered[index + 1] : null,
  };
}

export function headingId(heading: string, index: number): string {
  const slug = heading
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  return `section-${index + 1}${slug ? `-${slug}` : ''}`;
}

export function buildTableOfContents(guide: Guide): { id: string; label: string }[] {
  return guide.sections.map((section, index) => ({ id: headingId(section.heading, index), label: section.heading }));
}

export function getGuideBySlug(slug: string, guides: Guide[] = GUIDES): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

/** Starter picks: one strong guide per category, in display order. */
export function getStarterGuides(guides: Guide[] = GUIDES, limit = 3): Guide[] {
  const picks: Guide[] = [];
  for (const category of GUIDE_CATEGORIES) {
    const candidate = guides.find((guide) => guide.category === category);
    if (candidate) picks.push(candidate);
    if (picks.length >= limit) break;
  }
  return picks;
}
