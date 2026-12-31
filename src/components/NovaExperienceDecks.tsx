import React from 'react';
import '../styles/nova-experience-3.css';
import {
  Sparkles, Calculator, FileText, Code2, Workflow, ArrowUpRight, CheckCircle2,
  StickyNote, ListTodo, FolderOpen, Clock3, WandSparkles, Play, Plus, Layers3,
} from 'lucide-react';
import type { AskMode } from '../features/askNova/assistant';
import type { WorkflowDefinition } from '../types';
import type { WorkspaceTab } from '../workspace/workspaceModel';

type AstraFeatureDeckProps = {
  onSelect: (mode: AskMode, prompt: string) => void;
};

export const AstraFeatureDeck: React.FC<AstraFeatureDeckProps> = ({ onSelect }) => {
  const cards: { mode: AskMode; title: string; description: string; prompt: string; icon: React.ReactNode; tag: string }[] = [
    { mode: 'calc', title: 'Math & reasoning', description: 'Work through calculations with clear steps.', prompt: 'Explain the solution step by step for: ', icon: <Calculator />, tag: 'CALCULATE' },
    { mode: 'docs', title: 'Document lab', description: 'Summarise, inspect and structure your content.', prompt: 'Help me analyse this document: ', icon: <FileText />, tag: 'ANALYSE' },
    { mode: 'dev', title: 'Code companion', description: 'Review code, explain errors and format data.', prompt: 'Review and explain this code: ', icon: <Code2 />, tag: 'DEVELOPER' },
    { mode: 'flow', title: 'Chain a workflow', description: 'Turn a multi-step task into a NOVA Flow.', prompt: 'Help me build a workflow to: ', icon: <Workflow />, tag: 'AUTOMATE' },
  ];
  return (
    <section className="nx-deck nx-astra-deck" aria-label="ASTRA capabilities">
      <div className="nx-deck-heading"><div><span className="nx-kicker">ASTRA TOOLKIT</span><h3>What are we working on?</h3></div><span className="nx-live"><i /> READY</span></div>
      <div className="nx-card-grid nx-card-grid--four">
        {cards.map((card) => (
          <button type="button" key={card.mode} className="nx-feature-card" onClick={() => onSelect(card.mode, card.prompt)}>
            <span className="nx-feature-icon">{card.icon}</span><span className="nx-feature-tag">{card.tag}</span>
            <strong>{card.title}</strong><span className="nx-feature-description">{card.description}</span>
            <span className="nx-card-action">Start <ArrowUpRight /></span>
          </button>
        ))}
      </div>
      <div className="nx-deck-foot"><Sparkles /> Runs with NOVA's available local tools and document features. No external AI service is implied.</div>
    </section>
  );
};

type WorkspaceFeatureDeckProps = {
  taskCount: number;
  completedCount: number;
  noteCount: number;
  snippetCount: number;
  collectionCount: number;
  workflowCount: number;
  onOpenTab: (tab: WorkspaceTab) => void;
  navigate: (path: string) => void;
  onExport: () => void;
};

export const WorkspaceFeatureDeck: React.FC<WorkspaceFeatureDeckProps> = ({
  taskCount, completedCount, noteCount, snippetCount, collectionCount, workflowCount, onOpenTab, navigate, onExport,
}) => (
  <section className="nx-deck nx-workspace-deck" aria-label="Workspace command centre">
    <div className="nx-deck-heading"><div><span className="nx-kicker">YOUR COMMAND CENTRE</span><h2>Pick up where you left off</h2><p>Your personal tools, organised in one place.</p></div><span className="nx-private"><CheckCircle2 /> DEVICE-SAVED</span></div>
    <div className="nx-metric-grid">
      <button type="button" className="nx-metric-card" onClick={() => onOpenTab('tasks')}><span className="nx-metric-icon"><ListTodo /></span><span className="nx-metric-value">{Math.max(0, taskCount - completedCount)}</span><span className="nx-metric-label">Open tasks</span><small>{completedCount} completed</small></button>
      <button type="button" className="nx-metric-card" onClick={() => onOpenTab('notes')}><span className="nx-metric-icon"><StickyNote /></span><span className="nx-metric-value">{noteCount}</span><span className="nx-metric-label">Notes</span><small>Personal workspace</small></button>
      <button type="button" className="nx-metric-card" onClick={() => onOpenTab('vault')}><span className="nx-metric-icon"><Layers3 /></span><span className="nx-metric-value">{snippetCount}</span><span className="nx-metric-label">Saved snippets</span><small>In your vault</small></button>
      <button type="button" className="nx-metric-card" onClick={() => onOpenTab('collections')}><span className="nx-metric-icon"><FolderOpen /></span><span className="nx-metric-value">{collectionCount}</span><span className="nx-metric-label">Collections</span><small>{workflowCount} saved flows</small></button>
    </div>
    <div className="nx-shortcut-row">
      <button type="button" onClick={() => onOpenTab('tasks')}><Plus /> Add a task</button>
      <button type="button" onClick={() => onOpenTab('notes')}><StickyNote /> Open notes</button>
      <button type="button" onClick={() => navigate('/focus')}><Clock3 /> Focus room</button>
      <button type="button" onClick={onExport}><ArrowUpRight /> Export backup</button>
    </div>
  </section>
);

type FlowFeatureDeckProps = {
  workflows: WorkflowDefinition[];
  onCreate: () => void;
  onLaunch: (workflow: WorkflowDefinition) => void;
};

export const FlowFeatureDeck: React.FC<FlowFeatureDeckProps> = ({ workflows, onCreate, onLaunch }) => (
  <section className="nx-deck nx-flow-deck" aria-label="NOVA Flow control centre">
    <div className="nx-deck-heading"><div><span className="nx-kicker">VISUAL AUTOMATION STUDIO</span><h2>Make every step count.</h2><p>Build repeatable browser-based pipelines from NOVA tools.</p></div><button type="button" className="nx-primary-action" onClick={onCreate}><Plus /> New flow</button></div>
    <div className="nx-flow-overview">
      <div className="nx-flow-overview-copy"><span className="nx-flow-orbit"><WandSparkles /></span><div><strong>{workflows.length} workflows in your library</strong><p>Choose a saved pipeline or create one from your own tool sequence.</p></div></div>
      <span className="nx-flow-local"><CheckCircle2 /> Browser-side execution</span>
    </div>
    {workflows.length > 0 ? (
      <div className="nx-flow-feature-list">
        {workflows.slice(0, 3).map((workflow) => (
          <article className="nx-flow-feature" key={workflow.id}>
            <div className="nx-flow-feature-top"><span className="nx-flow-index">{workflow.steps.length} STEPS</span><span>{workflow.estimatedTime}</span></div>
            <strong>{workflow.title}</strong><p>{workflow.description}</p>
            <div className="nx-flow-nodes">{workflow.steps.slice(0, 4).map((step, index) => <React.Fragment key={step.toolSlug + index}><span>{step.name}</span>{index < Math.min(workflow.steps.length, 4) - 1 && <i>→</i>}</React.Fragment>)}</div>
            <button type="button" onClick={() => onLaunch(workflow)}><Play /> Open pipeline</button>
          </article>
        ))}
      </div>
    ) : (
      <div className="nx-flow-empty"><Workflow /><div><strong>Your next workflow starts here</strong><p>Create a sequence and reuse it whenever you need it.</p></div><button type="button" onClick={onCreate}><Plus /> Create first flow</button></div>
    )}
  </section>
);
