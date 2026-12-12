import type { CSSProperties } from 'react';
import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';

export interface ToolVisual {
  accent: string;
  secondary: string;
  gradient: string;
  pattern: number;
  initials: string;
  glow: string;
}

const SECONDARY_BY_SUITE: Record<string, string> = {
  image: '#7DE2FF',
  pdf: '#FFB48A',
  text: '#FFD98A',
  developer: '#7BF1C6',
  student: '#B7A4FF',
  calculators: '#8AC8FF',
  web: '#7FF0E2',
  design: '#FFA6E0',
  security: '#FFA3A3',
  data: '#D3A6FF',
  writing: '#8FD0FF',
  everyday: '#8CF0D0',
  kit: '#C8A6FF',
  utility: '#B8F19A',
};

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getToolVisual(tool: Pick<ToolDefinition, 'slug' | 'name' | 'suite'>): ToolVisual {
  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
  const h = hash(tool.slug);
  const secondary = SECONDARY_BY_SUITE[tool.suite] || '#9FE8FF';
  const angle = 110 + (h % 90);
  return {
    accent: suite.accentColor,
    secondary,
    gradient: `linear-gradient(${angle}deg, ${suite.accentColor} 0%, ${secondary} 100%)`,
    pattern: h % 5,
    initials: tool.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() || '')
      .join(''),
    glow: `${suite.accentColor}33`,
  };
}

/**
 * Deterministic layered gradients give every tool a distinct visual surface
 * without downloading a single image. The tool icon sits on top.
 */
export function visualSurfaceStyle(tool: Pick<ToolDefinition, 'slug' | 'name' | 'suite'>): CSSProperties {
  const visual = getToolVisual(tool);
  const h = hash(tool.slug);
  const x1 = 18 + (h % 52);
  const y1 = 12 + ((h >> 3) % 46);
  const x2 = 56 + ((h >> 5) % 38);
  const y2 = 42 + ((h >> 7) % 44);
  return {
    backgroundImage: [
      `radial-gradient(circle at ${x1}% ${y1}%, ${visual.secondary}2E, transparent 46%)`,
      `radial-gradient(circle at ${x2}% ${y2}%, ${visual.accent}3D, transparent 52%)`,
      `linear-gradient(135deg, #0B1224 0%, #101A30 55%, #0A1020 100%)`,
    ].join(', '),
  };
}

export interface ToolRatingSummary { average: number; count: number }

export type PopularityState =
  | { kind: 'ratings'; average: number; count: number; label: string }
  | { kind: 'editorial'; label: 'Editor’s pick' | 'Popular pick' }
  | { kind: 'none' };

export function ratingFallback(
  tool: Pick<ToolDefinition, 'popular' | 'featured'>,
  rating?: ToolRatingSummary | null,
): PopularityState {
  if (rating && rating.count > 0) {
    return { kind: 'ratings', average: rating.average, count: rating.count, label: `${rating.average.toFixed(1)} rating` };
  }
  if (tool.featured) return { kind: 'editorial', label: 'Editor’s pick' };
  if (tool.popular) return { kind: 'editorial', label: 'Popular pick' };
  return { kind: 'none' };
}

const OPENS_KEY = 'nova_v2_tool_opens';

export function recordToolOpen(slug: string): void {
  try {
    const raw = localStorage.getItem(OPENS_KEY);
    const parsed: Record<string, number[]> = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    const cutoff = now - 14 * 86400_000;
    const next: Record<string, number[]> = {};
    for (const [key, times] of Object.entries(parsed)) {
      const recent = Array.isArray(times) ? times.filter((time) => typeof time === 'number' && time > cutoff) : [];
      if (recent.length) next[key] = recent.slice(-40);
    }
    next[slug] = [...(next[slug] || []), now].slice(-40);
    localStorage.setItem(OPENS_KEY, JSON.stringify(next));
  } catch {
    // Local usage is optional; storage failures must never block a tool.
  }
}

export function getTrendingSlugs(limit = 4): string[] {
  try {
    const raw = localStorage.getItem(OPENS_KEY);
    if (!raw) return [];
    const parsed: Record<string, number[]> = JSON.parse(raw);
    const cutoff = Date.now() - 14 * 86400_000;
    return Object.entries(parsed)
      .map(([slug, times]) => ({
        slug,
        count: Array.isArray(times) ? times.filter((time) => typeof time === 'number' && time > cutoff).length : 0,
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map((item) => item.slug);
  } catch {
    return [];
  }
}

export function clearToolUsage(): void {
  try {
    localStorage.removeItem(OPENS_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}
