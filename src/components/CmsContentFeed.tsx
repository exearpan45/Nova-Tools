import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Megaphone, BookOpen, FileText, Sparkles } from 'lucide-react';

type CmsEntry = {
  id: string;
  title: string;
  slug: string;
  type: 'announcement' | 'changelog' | 'guide' | 'page';
  excerpt?: string;
  body?: string;
  featured?: boolean;
  status?: 'published' | 'unpublished';
  publishedAt: string;
};

type CmsContentFeedProps = {
  variant?: 'home' | 'timeline';
};

const typeLabel: Record<CmsEntry['type'], string> = {
  announcement: 'Announcement',
  changelog: 'Changelog',
  guide: 'Guide',
  page: 'Page',
};

const typeIcon = (type: CmsEntry['type']) => {
  if (type === 'announcement') return Megaphone;
  if (type === 'guide') return BookOpen;
  if (type === 'page') return FileText;
  return Sparkles;
};

export const CmsContentFeed: React.FC<CmsContentFeedProps> = ({ variant = 'timeline' }) => {
  const [items, setItems] = useState<CmsEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`/cms/index.json?refresh=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) {
          if (active) setItems([]);
          return;
        }
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error('Invalid public CMS index');
        const valid = (data as CmsEntry[])
          .filter((item) => item && typeof item.slug === 'string' && typeof item.title === 'string' && item.status !== 'unpublished')
          .sort((a, b) => Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || ''));
        if (active) setItems(valid);
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoaded(true);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const visibleItems = variant === 'home' ? items.filter((item) => item.featured !== false).slice(0, 3) : items;
  if (!loaded || visibleItems.length === 0) return null;

  return (
    <section className={variant === 'home' ? 'space-y-4' : 'space-y-5'} aria-labelledby={variant === 'home' ? 'nova-cms-home-title' : 'nova-cms-timeline-title'}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-600 dark:text-cyan-300">Published by Developer</div>
          <h2 id={variant === 'home' ? 'nova-cms-home-title' : 'nova-cms-timeline-title'} className="mt-1 text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {variant === 'home' ? 'Latest from NOVA' : 'Latest announcements & updates'}
          </h2>
        </div>
        {variant === 'home' && (
          <a href="/changelog" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline">
            All updates <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
      <div className={variant === 'home' ? 'grid gap-3 md:grid-cols-3' : 'space-y-4'}>
        {visibleItems.map((item) => {
          const Icon = typeIcon(item.type);
          return (
            <article key={item.id || item.slug} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                  <Icon className="h-3 w-3" /> {typeLabel[item.type] || 'Update'}
                </span>
                <time className="text-[10px] text-slate-400" dateTime={item.publishedAt}>
                  {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : ''}
                </time>
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
              {item.excerpt && <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">{item.excerpt}</p>}
              {variant === 'timeline' && item.body && (
                <div className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                  {item.body}
                </div>
              )}
              <div className="mt-3 text-[10px] text-slate-400">Published by Developer</div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

