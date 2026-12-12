import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { getToolRating, setToolRating } from '../utils/storage';
import { useToast } from '../context/ToastContext';

interface ToolRatingProps {
  slug: string;
  toolName?: string;
}

interface RatingStats {
  average: number;
  count: number;
  userRating: number;
  hidden?: boolean;
}

const VOTER_ID_KEY = 'nova-tools-rating-voter-id';

function getVoterId(): string {
  try {
    let id = localStorage.getItem(VOTER_ID_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
          });
      localStorage.setItem(VOTER_ID_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

export const ToolRating: React.FC<ToolRatingProps> = ({ slug, toolName }) => {
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [stats, setStats] = useState<RatingStats>({ average: 0, count: 0, userRating: 0 });
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [hidden, setHidden] = useState<boolean>(false);
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    const voterId = getVoterId();
    if (!voterId) {
      setLoading(false);
      return;
    }

    fetch('/api/ratings?slug=' + encodeURIComponent(slug) + '&voterId=' + encodeURIComponent(voterId))
      .then(async (response) => {
        if (!response.ok) throw new Error('Ratings unavailable');
        return response.json();
      })
      .then(async (data: RatingStats) => {
        if (!active) return;
        setStats(data);
        setHidden(Boolean(data.hidden));
        setRating(data.userRating || 0);

        // Preserve an existing local rating by migrating it once to the shared system.
        const oldLocalRating = getToolRating(slug);
        if (!data.userRating && oldLocalRating >= 1 && oldLocalRating <= 5) {
          const migrated = await fetch('/api/ratings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug, voterId, rating: oldLocalRating }),
          });
          if (migrated.ok && active) {
            const updated = await migrated.json();
            setStats(updated);
            setRating(updated.userRating || oldLocalRating);
          }
        }
      })
      .catch(() => {
        if (active) showToast('Community ratings are temporarily unavailable.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [slug, showToast]);

  const handleRate = async (star: number) => {
    if (hidden) return;
    const voterId = getVoterId();
    if (!voterId || saving) return;
    const previousRating = rating;
    const previousStats = stats;
    const nextCount = previousRating > 0 ? stats.count : stats.count + 1;
    const nextAverage = nextCount > 0
      ? ((stats.average * stats.count) - (previousRating || 0) + star) / nextCount
      : star;
    // Optimistic update: the selected star and aggregate respond immediately.
    setRating(star);
    setStats({ ...stats, average: Number(nextAverage.toFixed(2)), count: nextCount, userRating: star });
    setToolRating(slug, star);
    setSaving(true);
    try {
      const response = await fetch('/api/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, voterId, rating: star }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save rating');
      setStats(data);
      setRating(data.userRating || star);
      setToolRating(slug, star);
      showToast('Your rating has been shared with the NOVA community.', 'success');
    } catch (error) {
      // Roll back the optimistic state if the server rejects the write.
      setRating(previousRating);
      setStats(previousStats);
      if (previousRating > 0) setToolRating(slug, previousRating);
      showToast(error instanceof Error ? error.message : 'Could not save rating.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (hidden) {
    return (
      <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400" role="status">
        Community ratings are temporarily unavailable for this tool.
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1" title={toolName ? 'Rate ' + toolName : 'Rate this tool'}>
      <div className="flex items-center gap-0.5" aria-label={rating ? 'Your rating: ' + rating + ' out of 5' : 'Rate this tool'}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => handleRate(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            disabled={saving || loading}
            className="p-0.5 rounded hover:scale-110 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60"
            aria-label={'Rate ' + star + ' star' + (star > 1 ? 's' : '')}
          >
            <Star className={'w-3.5 h-3.5 ' + ((hoverRating || rating) >= star
              ? 'fill-amber-400 text-amber-400'
              : 'text-neutral-300 dark:text-neutral-700')} />
          </button>
        ))}
      </div>
      <span className="text-[11px] font-mono font-semibold text-neutral-600 dark:text-neutral-300">
        {loading ? 'Loading…' : stats.count ? stats.average.toFixed(1) + ' (' + stats.count.toLocaleString() + ')' : 'No ratings yet'}
      </span>
      {rating > 0 && <span className="text-[10px] text-neutral-400">Your vote: {rating}/5</span>}
      {saving && <span className="text-[10px] text-neutral-400">Saving…</span>}
    </div>
  );
};
