import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Star, Sparkles } from 'lucide-react';
import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { ToolIcon } from './ToolIcon';
import { getToolVisual, ratingFallback, visualSurfaceStyle, type ToolRatingSummary, type ToolVisual } from '../discovery/toolVisuals';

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

/**
 * Lightweight, deterministic inline SVG artwork. Every tool gets a different
 * motif position, palette and icon without downloading a single image.
 */
const ToolArtwork: React.FC<{ visual: ToolVisual }> = ({ visual }) => {
  const h = visual.seed;
  const variant = visual.pattern % 5;
  const x1 = 28 + (h % 54);
  const y1 = 26 + ((h >> 3) % 44);
  const x2 = 150 + ((h >> 5) % 138);
  const y2 = 24 + ((h >> 7) % 78);
  const r1 = 16 + ((h >> 9) % 22);
  const r2 = 9 + ((h >> 11) % 14);

  return (
    <svg
      viewBox="0 0 320 132"
      preserveAspectRatio="xMidYMid slice"
      className="nova-card-artwork pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke={visual.secondary} strokeWidth="1" strokeOpacity=".32">
        {variant === 0 && (
          <>
            <circle cx={x1} cy={y1} r={r1} />
            <circle cx={x1} cy={y1} r={r1 + 12} />
            <path d={`M0 ${y2} C ${x1} ${y2 - 22}, ${x2} ${y2 + 26}, 320 ${y2 - 8}`} />
            <path d={`M${x2} 0 L${x2} 132`} strokeDasharray="3 7" />
          </>
        )}
        {variant === 1 && (
          <>
            <path d={`M${x1 - 24} 0 L${x1 + 26} 132`} />
            <path d={`M${x1 + 30} 0 L${x1 + 80} 132`} />
            <path d={`M0 ${y1} L320 ${y1 - 18}`} />
            <circle cx={x2} cy={y2} r={r2} />
          </>
        )}
        {variant === 2 && (
          <>
            <circle cx={x1} cy="66" r={r1} />
            <ellipse cx={x1} cy="66" rx={r1 + 22} ry={Math.max(8, r2)} />
            <path d={`M${x2} ${y2} L${x2 + 34} ${y2 - 20} L${x2 + 68} ${y2}`} />
            <path d={`M${x2} ${y2} L${x2 + 34} ${y2 + 20} L${x2 + 68} ${y2}`} />
          </>
        )}
        {variant === 3 && (
          <>
            <path d={`M0 ${y1} Q ${x1} ${y1 - 30}, ${x2} ${y1 + 10} T 320 ${y1 - 10}`} />
            <path d={`M0 ${y2} Q ${x1 + 30} ${y2 + 24}, ${x2} ${y2 - 12} T 320 ${y2}`} />
            <circle cx={x1} cy={y1} r={r2} />
            <circle cx={x2} cy={y2} r="4" />
          </>
        )}
        {variant === 4 && (
          <>
            <rect x={x1 - 18} y={22} width={r1 + 18} height={r1 + 18} rx="8" transform={`rotate(${12 + (h % 24)} ${x1} 66)`} />
            <rect x={x1 - 2} y={40} width={r1 + 18} height={r1 + 18} rx="8" transform={`rotate(${-8 + (h % 16)} ${x1 + 16} 66)`} />
            <path d={`M${x2} 16 L${x2 + 38} 64 L${x2} 112`} />
            <circle cx={x2} cy="64" r="3" fill={visual.secondary} fillOpacity=".65" stroke="none" />
          </>
        )}
      </g>
      <circle cx={x2} cy={y2} r="2.4" fill={visual.secondary} fillOpacity=".7" />
      <circle cx={Math.max(18, x1 - 26)} cy="98" r="1.6" fill="#FFFFFF" fillOpacity=".45" />
    </svg>
  );
};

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
  const illustration = tool.illustration?.trim();

  // If an admin replaces an illustration at runtime, give the new image a fresh try.
  useEffect(() => {
    setImageFailed(false);
  }, [illustration]);

  const categoryLabel = tool.category || suite.name;

  return (
    <article
      data-tool-card={tool.slug}
      data-category={categoryLabel}
      className={`nova-visual-card ${compact ? 'nova-visual-card--compact' : 'nova-visual-card--full'} group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition duration-300 hover:border-violet-400/60 focus-within:border-violet-400/70 focus-within:ring-2 focus-within:ring-violet-500/35 dark:border-white/10 dark:bg-[#0C1425] ${compact ? '' : 'sm:min-h-[224px]'}`}
    >
      <div
        className="nova-card-art relative h-[92px] shrink-0 overflow-hidden"
        style={visualSurfaceStyle(tool)}
        data-artwork="generated"
        aria-hidden="true"
      >
        <ToolArtwork visual={visual} />
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)', backgroundSize: '26px 26px' }}
        />
        <span className="pointer-events-none absolute -right-6 -top-10 h-24 w-24 rounded-full" style={{ background: `radial-gradient(circle, ${visual.glow} 0%, transparent 70%)` }} />
        <span className="nova-card-initials pointer-events-none absolute bottom-2 right-4 select-none text-[46px] font-black leading-none tracking-tighter text-white/[.08]">{visual.initials}</span>
        {position !== undefined && (
          <span className="nova-card-position" aria-hidden="true">#{String(position).padStart(3, '0')}</span>
        )}
        <div className="absolute bottom-3 left-4 flex items-center gap-2">
          <span className="nova-card-icon flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-[#0B1222] text-white shadow-lg" style={{ color: visual.secondary }}>
            <ToolIcon name={tool.icon} className="h-5 w-5" />
          </span>
          <span className="nova-card-suite-pill rounded-full border border-white/15 bg-[#0B1222]/85 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.14em] text-white/80">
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
            height={180}
            onError={() => setImageFailed(true)}
            data-tool-illustration="true"
            className="nova-card-illustration pointer-events-none absolute right-0 top-0 h-full w-[52%] object-cover object-right opacity-70"
          />
        )}
      </div>

      <div className={`flex flex-1 flex-col px-4 ${compact ? 'pb-3 pt-3.5' : 'pb-4 pt-3.5'}`}>
        <p className="nova-card-category" title={categoryLabel}>{categoryLabel}</p>
        <div className="nova-card-title-row flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-sm font-extrabold leading-5 tracking-tight text-slate-900 transition-colors group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">
            <a
              href={`/tools/${tool.slug}`}
              aria-label={`Open ${tool.name} tool`}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                onOpen(tool.slug);
              }}
              className="nova-card-link rounded-sm outline-none"
            >
              {tool.name}
            </a>
          </h3>
          {onToggleFavorite && (
            <button
              type="button"
              aria-label={favorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
              aria-pressed={favorite}
              title={favorite ? 'Remove from favorites' : 'Add to favorites'}
              onClick={(event) => {
                event.stopPropagation();
                onToggleFavorite(tool.slug);
              }}
              className="nova-card-favorite relative z-[2] -mr-1 -mt-1 shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-amber-50 hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:text-slate-500 dark:hover:bg-amber-400/10"
            >
              <Star className={`h-3.5 w-3.5 ${favorite ? 'fill-amber-400 text-amber-400' : ''}`} aria-hidden="true" />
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
          <span className="nova-card-open inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-500/15 bg-violet-500/[.06] px-2 py-1 text-[10px] font-bold text-violet-700 transition group-hover:border-violet-500/40 group-hover:bg-violet-500 group-hover:text-white dark:border-violet-400/20 dark:bg-violet-400/[.08] dark:text-cyan-100 dark:group-hover:bg-violet-500 dark:group-hover:text-white">
            Open tool <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
};
