import React from 'react';
import { ArrowRight } from 'lucide-react';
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
    <article className="atlas-suite">
      <div className="atlas-suite-head">
        <span className="atlas-suite-icon" aria-hidden="true">
          <ToolIcon name={suite.icon} className="h-5 w-5" />
        </span>
        <span className="atlas-suite-count">{count} <small>tools</small></span>
      </div>

      <a
        href={suitePath}
        onClick={(event) => { event.preventDefault(); onOpenSuite(); }}
        className="atlas-suite-title"
      >
        <h3>{suite.name}</h3>
        <p>{suite.description}</p>
      </a>

      <div className="atlas-suite-picks">
        {picks.slice(0, 3).map((tool) => (
          <a
            key={tool.slug}
            href={`/tools/${tool.slug}`}
            onClick={(event) => { event.preventDefault(); onOpenTool(tool.slug); }}
          >
            <ToolIcon name={tool.icon} className="h-3.5 w-3.5 shrink-0" />
            <span>{tool.name}</span>
          </a>
        ))}
        {picks.length === 0 && <p className="atlas-suite-empty">No tools in this category yet.</p>}
      </div>

      <a
        href={suitePath}
        onClick={(event) => { event.preventDefault(); onOpenSuite(); }}
        className="atlas-suite-open"
      >
        <span>Open suite</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </article>
  );
};
