import { useEffect, useMemo, useState } from 'react';
import { TOOLS_DATA } from '../data/toolsData';

export interface PublicToolOverride {
  slug: string;
  status: 'active' | 'disabled' | 'archived';
  visible: boolean;
  featured: boolean;
}

export function usePublicToolCatalog() {
  const [overrides, setOverrides] = useState<Record<string, PublicToolOverride>>({});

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

  const tools = useMemo(() => TOOLS_DATA
    .filter((tool) => {
      const override = overrides[tool.slug];
      return !override || (override.status === 'active' && override.visible);
    })
    .map((tool) => {
      const override = overrides[tool.slug];
      return override ? { ...tool, featured: override.featured } : tool;
    }), [overrides]);

  const isAvailable = (slug: string) => {
    const override = overrides[slug];
    return !override || (override.status === 'active' && override.visible);
  };

  return { tools, overrides, isAvailable };
}
