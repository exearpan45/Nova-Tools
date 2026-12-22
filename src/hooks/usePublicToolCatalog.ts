import { useEffect, useMemo, useState } from 'react';
import { TOOL_CATALOG as TOOLS_DATA } from '../data/toolCatalog.generated';

export interface PublicToolOverride {
  slug: string;
  status: 'active' | 'disabled' | 'archived';
  visible: boolean;
  featured: boolean;
}

export interface PublicVisualOverride {
  slug: string;
  description?: string;
  keywords?: string[];
  synonyms?: string[];
  category?: string;
  icon?: string;
  illustration?: string;
}

export function usePublicToolCatalog() {
  const [overrides, setOverrides] = useState<Record<string, PublicToolOverride>>({});
  const [visuals, setVisuals] = useState<Record<string, PublicVisualOverride>>({});

  useEffect(() => {
    let active = true;
    fetch('/api/tool-overrides', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Tool settings unavailable');
        return response.json();
      })
      .then((payload: { overrides?: PublicToolOverride[] }) => {
        if (!active || !Array.isArray(payload.overrides)) return;
        const next: Record<string, PublicToolOverride> = {};
        for (const item of payload.overrides) {
          if (item && typeof item.slug === 'string') next[item.slug] = item;
        }
        setOverrides(next);
      })
      .catch(() => {
        // Fail open to the source registry if the admin settings endpoint is temporarily unavailable.
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/tool-visuals', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Visual settings unavailable');
        return response.json();
      })
      .then((payload: { visuals?: PublicVisualOverride[] }) => {
        if (!active || !Array.isArray(payload.visuals)) return;
        const next: Record<string, PublicVisualOverride> = {};
        for (const item of payload.visuals) {
          if (item && typeof item.slug === 'string') next[item.slug] = item;
        }
        setVisuals(next);
      })
      .catch(() => {
        // Visual overrides are optional. Keep the registry artwork when unavailable.
      });
    return () => { active = false; };
  }, []);

  const tools = useMemo(() => TOOLS_DATA
    .filter((tool) => {
      const override = overrides[tool.slug];
      return !override || (override.status === 'active' && override.visible);
    })
    .map((tool) => {
      const override = overrides[tool.slug];
      const visual = visuals[tool.slug];
      const merged = override ? { ...tool, featured: override.featured } : tool;
      if (!visual) return merged;
      return {
        ...merged,
        description: visual.description?.trim() || merged.description,
        keywords: visual.keywords && visual.keywords.length ? visual.keywords : merged.keywords,
        synonyms: visual.synonyms || merged.synonyms || [],
        category: visual.category?.trim() || merged.category,
        icon: visual.icon?.trim() || merged.icon,
        illustration: visual.illustration?.trim() || merged.illustration,
      };
    }), [overrides, visuals]);

  const isAvailable = (slug: string) => {
    const override = overrides[slug];
    return !override || (override.status === 'active' && override.visible);
  };

  return { tools, overrides, visuals, isAvailable };
}
