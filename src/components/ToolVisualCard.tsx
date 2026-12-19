import React, { useState } from 'react';
import { ArrowUpRight, Star, Sparkles } from 'lucide-react';
import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { ToolIcon } from './ToolIcon';
import { getToolVisual, ratingFallback, visualSurfaceStyle, type ToolRatingSummary } from '../discovery/toolVisuals';

interface ToolVisualCardProps {
  tool: ToolDefinition;
  onOpen: (slug: string) => void;
  favorite?: boolean;
  onToggleFavorite?: (slug: string) => void;
  rating?: ToolRatingSummary | null;
  reason?: string;
  compact?: boolean;
  /** Position in the current catalogue result set, 1-based. */
  position?: number;
}

export const ToolVisualCard: React.FC<ToolVisualCardProps> = ({
  tool,
  onOpen,
  favorite = false,
  onToggleFavorite,
  rating,
  reason,
  compact = false,
  position,
}) => {
  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
  const visual = getToolVisual(tool);
  const popularity = ratingFallback(tool, rating);
  const [imageFailed, setImageFailed] = useState(false);
  const illustration = tool.illustration;

  return (
    <article
      role="link"
      tabIndex={0}
      aria-label={`${tool.name} tool`}
      onClick={() => onOpen(tool.slug)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(tool.slug);
        }
      }}
      className={`nova-visual-card group relative flex h-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition duration-300 hover:-translate-y-1 hover:border-violet-400/60 hover:shadow-[0_18px_50px_-24px_rgba(118,87,255,.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-white/10 dark:bg-[#0C1425] ${compact ? '' : 'sm:min-h-[212px]'}`}
    >
      <div className="relative h-[86px] overflow-hidden" style={visualSurfaceStyle(tool)} aria-hidden="true">
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.09) 1px, transparent 1px)', backgroundSize: '26px 26px' }} />
        <span className="absolute -right-6 -top-10 h-24 w-24 rounded-full blur-2xl" style={{ backgroundColor: visual.glow }} />
        <span className="absolute bottom-3 right-4 text-[46px] font-black leading-none tracking-tighter text-white/[.08] select-none">{visual.initials}</span>
        {position !== undefined && (
          <span className="nova-card-position" aria-hidden="true">#{String(position).padStart(3, '0')}</span>
        )}
        <div className="absolute bottom-3 left-4 flex items-center gap-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-[#0B1222]/90 text-white shadow-lg backdrop-blur-md" style={{ color: visual.secondary }}>
            <ToolIcon name={tool.icon} className="h-5 w-5" />
          </span>
          <span className="rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.14em] text-white/80 backdrop-blur-sm">
            {suite.name}
          </span>
        </div>
        {illustration && !imageFailed && (
          <img
            src={illustration}
            alt=""
            loading="lazy"
            decoding="async"
            width={320}
            height={160}
            onError={() => setImageFailed(true)}
            className="absolute right-0 top-0 h-full w-[46%] object-cover opacity-70 mix-blend-luminosity"
          />
        )}
      </div>

      <div className={`flex flex-1 flex-col px-4 ${compact ? 'pb-3 pt-3.5' : 'pb-4 pt-4'}`}>
        <div className="nova-card-title-row flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-sm font-extrabold leading-5 tracking-tight text-slate-900 transition-colors group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">
            <a
              href={`/tools/${tool.slug}`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onOpen(tool.slug);
              }}
              className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {tool.name}
            </a>
          </h3>
          {onToggleFavorite && (
            <button
              type="button"
              aria-label={favorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
              title={favorite ? 'Remove from favorites' : 'Add to favorites'}
              onClick={(event) => {
                event.stopPropagation();
                onToggleFavorite(tool.slug);
              }}
              className="-mr-1 -mt-1 shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-amber-50 hover:text-amber-500 dark:text-slate-500 dark:hover:bg-amber-400/10"
            >
              <Star className={`h-3.5 w-3.5 ${favorite ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>
          )}
        </div>
        <p className="nova-card-description mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {tool.description}
        </p>
        {reason && (
          <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
            <Sparkles className="h-3 w-3 shrink-0" /> {reason}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-white/[.06]">
          <span className={`truncate text-[10px] font-bold ${popularity.kind === 'ratings' ? 'text-amber-600 dark:text-amber-300' : 'text-slate-400 dark:text-slate-500'}`}>
            {popularity.kind === 'ratings'
              ? `★ ${popularity.average.toFixed(1)} · ${popularity.count}`
              : popularity.kind === 'editorial'
                ? popularity.label
                : 'Free · Browser'}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-violet-600 dark:text-cyan-200">
            Open <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
