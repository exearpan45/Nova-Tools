import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { SuiteInfo, ToolDefinition } from '../types';
import { ToolIcon } from './ToolIcon';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';

interface SuiteVisualCardProps {
  suite: SuiteInfo;
  count: number;
  picks: ToolDefinition[];
  onOpenSuite: () => void;
  onOpenTool: (slug: string) => void;
}

export const SuiteVisualCard: React.FC<SuiteVisualCardProps> = ({ suite, count, picks, onOpenSuite, onOpenTool }) => {
  const suitePath = SUITE_ROUTE_BY_ID[suite.id] || `/tools?suite=${suite.id}`;
  return (
  <article
    className="nova-suite-visual-card group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 transition duration-300 hover:border-violet-300 dark:border-white/10 dark:bg-[#0C1425] sm:p-5"
    style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,.06)` }}
  >
    <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full opacity-40 transition group-hover:opacity-60" style={{ background: `radial-gradient(circle, ${suite.accentColor} 0%, transparent 70%)` }} />
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, transparent, ${suite.accentColor}, transparent)` }} />

    <div className="relative flex items-start justify-between gap-3">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: `${suite.accentColor}18`, color: suite.accentColor }}>
        <ToolIcon name={suite.icon} className="h-5 w-5" />
      </span>
      <span className="rounded-full px-2.5 py-1 text-[10px] font-bold tabular-nums" style={{ backgroundColor: `${suite.accentColor}16`, color: suite.accentColor }}>
        {count} {count === 1 ? 'tool' : 'tools'}
      </span>
    </div>

    <a
      href={suitePath}
      onClick={(event) => { event.preventDefault(); onOpenSuite(); }}
      className="relative mt-4 block text-left"
    >
      <h3 className="text-base font-extrabold tracking-tight text-slate-900 group-hover:text-violet-600 dark:text-white dark:group-hover:text-cyan-200">{suite.name}</h3>
      <p className="mt-1.5 line-clamp-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{suite.description}</p>
    </a>

    <div className="relative mt-3 space-y-1">
      {picks.slice(0, 3).map((tool) => (
        <a
          key={tool.slug}
          href={`/tools/${tool.slug}`}
          onClick={(event) => { event.preventDefault(); onOpenTool(tool.slug); }}
          className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-violet-600 dark:text-slate-300 dark:hover:bg-white/[.05] dark:hover:text-cyan-200"
        >
          <ToolIcon name={tool.icon} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{tool.name}</span>
        </a>
      ))}
      {picks.length === 0 && <p className="px-1.5 text-[11px] text-slate-400">No tools in this category yet.</p>}
    </div>

    <a
      href={suitePath}
      onClick={(event) => { event.preventDefault(); onOpenSuite(); }}
      className="relative mt-4 inline-flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-bold dark:border-white/[.06]"
      style={{ color: suite.accentColor }}
    >
      <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3 w-3" /> View all {suite.name} tools</span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
    </a>
  </article>
  );
};
