import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Star, Sparkles } from 'lucide-react';
import type { ToolDefinition } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { ToolIcon } from './ToolIcon';
import { ratingFallback, type ToolRatingSummary } from '../discovery/toolVisuals';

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
 * ATLAS catalogue card: an index plate, a clear title and a short description.
 * Optional admin illustrations are still supported without changing tool data.
 */
export const ToolVisualCard: React.FC<ToolVisualCardProps> = ({
  tool,
  onOpen,
  favorite = false,
  onToggleFavorite,
  rating,
  reason,
  position,
}) => {
  const suite = SUITES_DATA[tool.suite] || SUITES_DATA.utility;
  const popularity = ratingFallback(tool, rating);
  const [imageFailed, setImageFailed] = useState(false);
  const illustration = tool.illustration?.trim();
  const categoryLabel = tool.category || suite.name;

  useEffect(() => {
    setImageFailed(false);
  }, [illustration]);

  const popularityLabel = popularity.kind === 'ratings'
    ? `Rated ${popularity.average.toFixed(1)} by ${popularity.count}`
    : popularity.kind === 'editorial'
      ? popularity.label
      : 'Free to use';

  return (
    <article
      data-tool-card={tool.slug}
      data-category={categoryLabel}
      className="atlas-vcard group cursor-pointer"
      tabIndex={0}
      aria-label={`Open ${tool.name} tool`}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('a, button')) return;
        onOpen(tool.slug);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(tool.slug);
        }
      }}
    >
      <div className="atlas-vcard-plate" aria-hidden="true">
        <span className="atlas-vcard-dots" />
        <span className="atlas-vcard-icon">
          <ToolIcon name={tool.icon} className="h-[21px] w-[21px]" />
        </span>
        <span className="atlas-vcard-mark">{String(tool.name).slice(0, 2).toUpperCase()}</span>
        {position !== undefined && (
          <span className="atlas-vcard-index">{String(position).padStart(3, '0')}</span>
        )}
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
            className="atlas-vcard-illustration"
          />
        )}
      </div>

      <div className="atlas-vcard-body">
        <div className="atlas-vcard-meta">
          <span className="atlas-vcard-cat" title={categoryLabel}>{suite.name}</span>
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
              className={`atlas-vcard-fav${favorite ? ' is-active' : ''}`}
            >
              <Star className={`h-3.5 w-3.5 ${favorite ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
          )}
        </div>

        <h3 className="atlas-vcard-title">
          <a
            href={`/tools/${tool.slug}`}
            aria-label={`Open ${tool.name} tool`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              onOpen(tool.slug);
            }}
          >
            {tool.name}
          </a>
        </h3>

        <p className="atlas-vcard-desc">{tool.description}</p>
        {reason && (
          <p className="atlas-vcard-reason">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" /> {reason}
          </p>
        )}

        <div className="atlas-vcard-foot">
          <span>{popularityLabel}</span>
          <span className="atlas-vcard-open">
            Open <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
};

export default ToolVisualCard;
