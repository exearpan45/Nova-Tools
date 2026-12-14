import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck } from 'lucide-react';
import { useNova } from '../context/NovaContext';

const STORAGE_KEY = 'nova_consent_v1';
type Choice = 'all' | 'essential';

function readChoice(): Choice | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'all' || value === 'essential' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Small consent bar for the optional Google Analytics and AdSense scripts.
 * Essential browser storage (theme, favourites, workspace data) never needs
 * consent here because it is required for the requested feature to work.
 */
export const ConsentBanner: React.FC = () => {
  const { navigate } = useNova();
  const [choice, setChoice] = useState<Choice | null>(() => readChoice());

  useEffect(() => {
    if (choice) window.dispatchEvent(new CustomEvent('nova:consent', { detail: { choice } }));
  }, [choice]);

  if (choice) return null;

  const save = (value: Choice) => {
    try { localStorage.setItem(STORAGE_KEY, value); } catch { /* storage blocked */ }
    window.dispatchEvent(new CustomEvent('nova:consent', { detail: { choice: value } }));
    setChoice(value);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and analytics choice"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-[95] px-3 sm:bottom-5 sm:px-5"
    >
      <div className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/97 p-3.5 shadow-xl backdrop-blur-sm dark:border-white/10 dark:bg-[#0b1020]/97 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
            <Cookie className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Your cookie choice</p>
            <p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
              Essential storage keeps your theme, favourites and workspace data. Optional Google Analytics and AdSense
              load only if you accept them.{' '}
              <button type="button" onClick={() => navigate('/cookie-policy')} className="font-semibold text-violet-600 underline underline-offset-2 dark:text-violet-300">
                Cookie Policy
              </button>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => save('essential')}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:flex-none"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Essential only
          </button>
          <button
            type="button"
            onClick={() => save('all')}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700 sm:flex-none"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
};
