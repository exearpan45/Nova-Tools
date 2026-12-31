import React, { useMemo, useState } from 'react';
import {
  AppWindow, ArrowDown, ArrowRight, ArrowUp, CheckSquare, Clipboard, Clock3, Download,
  Eye, EyeOff, FileText, FolderOpen, FolderPlus, GitFork, GripVertical, Plus, RotateCcw,
  Search, Star, X,
} from 'lucide-react';
import type {
  MiniAppId, RecentToolItem, ToolCollection, ToolDefinition, WorkflowDefinition,
  WorkspaceWidgetConfig,
} from '../types';
import { TOOL_CATALOG_BY_SLUG } from '../data/toolCatalog.generated';
import type { TaskCounts, WorkspaceTab } from './workspaceModel';
import { visibleWidgetCount } from './workspaceModel';

const STUDIOS: ReadonlyArray<{ label: string; path: string }> = [
  { label: 'File Studio', path: '/file-studio' },
  { label: 'Developer Lab', path: '/developer-lab' },
  { label: 'Design Studio', path: '/design-studio' },
  { label: 'QR Studio', path: '/qr-studio' },
  { label: 'NOVA Focus', path: '/focus' },
  { label: 'Learning Hub', path: '/learning-hub' },
];

const QUICK_ACTIONS: ReadonlyArray<{ tab: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { tab: 'notes', label: 'Write a note', icon: FileText },
  { tab: 'tasks', label: 'Add a task', icon: Plus },
  { tab: 'vault', label: 'Save a snippet', icon: Clipboard },
  { tab: 'collections', label: 'New collection', icon: FolderPlus },
];

export interface DashboardPanelProps {
  widgetLayout: WorkspaceWidgetConfig[];
  favorites: string[];
  recentTools: RecentToolItem[];
  workflows: WorkflowDefinition[];
  collections: ToolCollection[];
  snippetCount: number;
  taskCounts: TaskCounts;
  customize: boolean;
  onToggleCustomize: () => void;
  draggingWidgetId: WorkspaceWidgetConfig['id'] | null;
  onDragWidgetStart: (id: WorkspaceWidgetConfig['id'] | null) => void;
  onMoveWidget: (id: WorkspaceWidgetConfig['id'], direction: 'up' | 'down') => void;
  onToggleWidget: (id: WorkspaceWidgetConfig['id']) => void;
  onReorderWidgets: (sourceId: WorkspaceWidgetConfig['id'], targetId: WorkspaceWidgetConfig['id']) => void;
  onResetWidgets: () => void;
  onOpenTab: (tab: WorkspaceTab) => void;
  navigate: (path: string) => void;
  openMiniApp: (id: MiniAppId) => void;
  onExportBackup: () => void;
}

export const DashboardPanel: React.FC<DashboardPanelProps> = ({
  widgetLayout,
  favorites,
  recentTools,
  workflows,
  collections,
  snippetCount,
  taskCounts,
  customize,
  onToggleCustomize,
  draggingWidgetId,
  onDragWidgetStart,
  onMoveWidget,
  onToggleWidget,
  onReorderWidgets,
  onResetWidgets,
  onOpenTab,
  navigate,
  openMiniApp,
  onExportBackup,
}) => {
  const [favQuery, setFavQuery] = useState('');

  const favoriteTools = useMemo(() => {
    const all = favorites
      .map((slug) => TOOL_CATALOG_BY_SLUG.get(slug))
      .filter((tool): tool is ToolDefinition => Boolean(tool));
    const q = favQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter((tool) => `${tool.name} ${tool.suite} ${tool.slug}`.toLowerCase().includes(q));
  }, [favorites, favQuery]);

  const shownFavorites = favQuery.trim() ? favoriteTools.slice(0, 24) : favoriteTools.slice(0, 8);
  const hasHiddenFavorites = favoriteTools.length > shownFavorites.length;

  const renderWidget = (widget: WorkspaceWidgetConfig) => {
    if (!widget.visible) return null;

    switch (widget.id) {
      case 'welcome':
        return (
          <section key={widget.id} className="w2-hero" aria-label="Workspace quick actions">
            <div className="w2-hero-copy">
              <span className="w2-eyebrow">Personal workspace</span>
              <h2 className="w2-hero-title">One space. Ready to work.</h2>
              <p className="w2-hero-text">
                Keep notes, tasks, snippets and tool collections together. Everything here is stored in this browser
                only — nothing is uploaded.
              </p>
              <div className="w2-hero-actions">
                {QUICK_ACTIONS.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.tab}
                      type="button"
                      className="w2-btn w2-btn--ghost w2-btn--sm"
                      onClick={() => onOpenTab(action.tab)}
                    >
                      <Icon className="w2-ico" aria-hidden="true" />
                      {action.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="w2-hero-side">
              <button type="button" className="w2-btn w2-btn--primary" onClick={onExportBackup}>
                <Download className="w2-ico" aria-hidden="true" /> Export backup
              </button>
              <button type="button" className="w2-btn w2-btn--ghost" onClick={() => openMiniApp('calculator')}>
                <AppWindow className="w2-ico" aria-hidden="true" /> Open mini apps
              </button>
            </div>
          </section>
        );

      case 'stats':
        return (
          <section key={widget.id} className="w2-stats" aria-label="Workspace at a glance">
            <button type="button" className="w2-stat" onClick={() => navigate('/favorites')}>
              <span className="w2-stat-icon w2-stat-icon--amber"><Star className="w2-ico" aria-hidden="true" /></span>
              <span className="w2-stat-label">Favorites</span>
              <span className="w2-stat-value">{favorites.length}</span>
              <span className="w2-stat-hint">Pinned tools</span>
            </button>
            <button type="button" className="w2-stat" onClick={() => navigate('/recent')}>
              <span className="w2-stat-icon w2-stat-icon--sky"><Clock3 className="w2-ico" aria-hidden="true" /></span>
              <span className="w2-stat-label">Recent tools</span>
              <span className="w2-stat-value">{recentTools.length}</span>
              <span className="w2-stat-hint">Last 20 opens</span>
            </button>
            <button type="button" className="w2-stat" onClick={() => onOpenTab('vault')}>
              <span className="w2-stat-icon w2-stat-icon--violet"><Clipboard className="w2-ico" aria-hidden="true" /></span>
              <span className="w2-stat-label">Saved snippets</span>
              <span className="w2-stat-value">{snippetCount}</span>
              <span className="w2-stat-hint">In your vault</span>
            </button>
            <button type="button" className="w2-stat" onClick={() => onOpenTab('tasks')}>
              <span className="w2-stat-icon w2-stat-icon--emerald"><CheckSquare className="w2-ico" aria-hidden="true" /></span>
              <span className="w2-stat-label">Open tasks</span>
              <span className="w2-stat-value">{taskCounts.active}</span>
              <span className="w2-stat-hint">
                {taskCounts.active ? `${taskCounts.highActive} high priority` : taskCounts.completed ? `${taskCounts.completed} done` : 'Nothing pending'}
              </span>
            </button>
          </section>
        );

      case 'quick-launch':
        return (
          <section key={widget.id} className="w2-card" aria-label="Quick launch studios">
            <div className="w2-card-head">
              <div>
                <h2 className="w2-card-title">Jump into a studio</h2>
                <p className="w2-card-sub">Purpose-built hubs for common multi-step jobs.</p>
              </div>
            </div>
            <div className="w2-studio-grid">
              {STUDIOS.map((studio) => (
                <button key={studio.path} type="button" className="w2-studio" onClick={() => navigate(studio.path)}>
                  <span>{studio.label}</span>
                  <ArrowRight className="w2-ico" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        );

      case 'favorites':
        return (
          <section key={widget.id} className="w2-card" aria-label="Favorite tools">
            <div className="w2-card-head">
              <div>
                <h2 className="w2-card-title">Favorite tools <span className="w2-count">{favorites.length}</span></h2>
                <p className="w2-card-sub">Pinned tools for one-tap access.</p>
              </div>
              <button type="button" className="w2-link" onClick={() => navigate('/favorites')}>Manage all</button>
            </div>
            {favorites.length > 0 && (
              <div className="w2-search w2-widget-search">
                <Search className="w2-search-ico" aria-hidden="true" />
                <input
                  type="search"
                  className="w2-input"
                  value={favQuery}
                  onChange={(event) => setFavQuery(event.target.value)}
                  placeholder="Filter favorites…"
                  aria-label="Filter favorite tools"
                />
              </div>
            )}
            {favorites.length === 0 ? (
              <div className="w2-empty w2-empty--inline">
                <Star className="w2-empty-ico" aria-hidden="true" />
                <p className="w2-empty-title">No favorites yet</p>
                <p className="w2-empty-text">Tap the star on any tool to pin it here.</p>
                <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => navigate('/tools')}>
                  Browse all tools
                </button>
              </div>
            ) : favoriteTools.length === 0 ? (
              <div className="w2-empty w2-empty--inline">
                <p className="w2-empty-title">No favorites match “{favQuery.trim()}”</p>
                <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => setFavQuery('')}>Clear filter</button>
              </div>
            ) : (
              <>
                <div className="w2-tile-grid">
                  {shownFavorites.map((tool) => (
                    <button
                      key={tool.slug}
                      type="button"
                      className="w2-tile"
                      onClick={() => navigate(`/tools/${tool.slug}`)}
                    >
                      <span className="w2-tile-name">{tool.name}</span>
                      <span className="w2-tile-meta">{tool.suite}</span>
                    </button>
                  ))}
                </div>
                {hasHiddenFavorites && (
                  <p className="w2-more-hint">
                    Showing {shownFavorites.length} of {favoriteTools.length}.{' '}
                    <button type="button" className="w2-link" onClick={() => navigate('/favorites')}>See all favorites</button>
                  </p>
                )}
              </>
            )}
          </section>
        );

      case 'recent':
        return (
          <section key={widget.id} className="w2-card" aria-label="Recently used tools">
            <div className="w2-card-head">
              <div>
                <h2 className="w2-card-title">Recently used</h2>
                <p className="w2-card-sub">Tools you opened most recently on this device.</p>
              </div>
              <button type="button" className="w2-link" onClick={() => navigate('/recent')}>View all</button>
            </div>
            {recentTools.length > 0 ? (
              <div className="w2-tile-grid">
                {recentTools.slice(0, 4).map((recent) => (
                  <button
                    key={recent.slug}
                    type="button"
                    className="w2-tile"
                    onClick={() => navigate(`/tools/${recent.slug}`)}
                  >
                    <span className="w2-tile-name">{recent.name}</span>
                    <span className="w2-tile-meta">{recent.suite}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="w2-empty w2-empty--inline">
                <Clock3 className="w2-empty-ico" aria-hidden="true" />
                <p className="w2-empty-title">Nothing here yet</p>
                <p className="w2-empty-text">Open any tool and it will show up here for quick return.</p>
              </div>
            )}
          </section>
        );

      case 'collections':
        return (
          <section key={widget.id} className="w2-card" aria-label="Tool collections">
            <div className="w2-card-head">
              <div>
                <h2 className="w2-card-title">Collections <span className="w2-count">{collections.length}</span></h2>
                <p className="w2-card-sub">Your own curated groups of tools.</p>
              </div>
              <button type="button" className="w2-link" onClick={() => onOpenTab('collections')}>Create or edit</button>
            </div>
            {collections.length === 0 ? (
              <div className="w2-empty w2-empty--inline">
                <FolderOpen className="w2-empty-ico" aria-hidden="true" />
                <p className="w2-empty-title">No collections yet</p>
                <p className="w2-empty-text">Group the tools you use together into a collection.</p>
                <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => onOpenTab('collections')}>
                  Create a collection
                </button>
              </div>
            ) : (
              <div className="w2-collection-preview-grid">
                {collections.slice(0, 4).map((collection) => (
                  <div key={collection.id} className="w2-collection-preview">
                    <div className="w2-collection-preview-head">
                      <span className="w2-collection-preview-name">{collection.name}</span>
                      <span className="w2-collection-preview-count">{collection.toolSlugs.length} tools</span>
                    </div>
                    <div className="w2-chips">
                      {collection.toolSlugs.slice(0, 4).map((slug) => (
                        <button
                          key={slug}
                          type="button"
                          className="w2-chip w2-chip--tool"
                          onClick={() => navigate(`/tools/${slug}`)}
                        >
                          {TOOL_CATALOG_BY_SLUG.get(slug)?.name ?? slug}
                        </button>
                      ))}
                      {collection.toolSlugs.length > 4 && (
                        <span className="w2-chip w2-chip--more">+{collection.toolSlugs.length - 4} more</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case 'workflows':
        return (
          <section key={widget.id} className="w2-card" aria-label="Saved workflows">
            <div className="w2-card-head">
              <div>
                <h2 className="w2-card-title">NOVA Flow <span className="w2-count">{workflows.length}</span></h2>
                <p className="w2-card-sub">Multi-step tool pipelines you have saved.</p>
              </div>
              <button type="button" className="w2-link" onClick={() => navigate('/workflows')}>Open NOVA Flow</button>
            </div>
            {workflows.length === 0 ? (
              <div className="w2-empty w2-empty--inline">
                <GitFork className="w2-empty-ico" aria-hidden="true" />
                <p className="w2-empty-title">No workflows yet</p>
                <p className="w2-empty-text">Chain tools together in NOVA Flow and save the pipeline here.</p>
                <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => navigate('/workflows')}>
                  Build a workflow
                </button>
              </div>
            ) : (
              <div className="w2-flow-grid">
                {workflows.slice(0, 4).map((workflow) => (
                  <button
                    key={workflow.id}
                    type="button"
                    className="w2-flow"
                    onClick={() => navigate('/workflows')}
                  >
                    <span className="w2-flow-title">{workflow.title}</span>
                    <span className="w2-flow-steps">{workflow.steps.map((step) => step.name).join(' → ')}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="w2-stack">
      <div className="w2-toolbar">
        <span className="w2-muted-note">
          {visibleWidgetCount(widgetLayout)} of {widgetLayout.length} dashboard widgets visible
        </span>
        <div className="w2-toolbar-actions">
          {customize && (
            <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm" onClick={onResetWidgets}>
              <RotateCcw className="w2-ico" aria-hidden="true" /> Reset layout
            </button>
          )}
          <button
            type="button"
            className={`w2-btn w2-btn--sm ${customize ? 'w2-btn--primary' : 'w2-btn--ghost'}`}
            onClick={onToggleCustomize}
            aria-expanded={customize}
          >
            {customize ? 'Done customising' : 'Customise widgets'}
          </button>
        </div>
      </div>

      {customize && (
        <section className="w2-card w2-customize" aria-label="Customise dashboard widgets">
          <div className="w2-customize-head">
            <GripVertical className="w2-ico" aria-hidden="true" />
            <div>
              <h2 className="w2-card-title">Arrange your dashboard</h2>
              <p className="w2-card-sub">
                Drag a widget onto another to reorder it, or use the arrow buttons. The eye button shows or hides it.
              </p>
            </div>
          </div>
          <ul className="w2-widget-list">
            {widgetLayout.map((widget, index) => (
              <li
                key={widget.id}
                className={`w2-widget-row${draggingWidgetId === widget.id ? ' is-dragging' : ''}${widget.visible ? '' : ' is-hidden'}`}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', widget.id);
                  event.dataTransfer.effectAllowed = 'move';
                  onDragWidgetStart(widget.id);
                }}
                onDragEnd={() => onDragWidgetStart(null)}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (draggingWidgetId && draggingWidgetId !== widget.id) onReorderWidgets(draggingWidgetId, widget.id);
                  onDragWidgetStart(null);
                }}
              >
                <span className="w2-widget-index" aria-hidden="true">{index + 1}</span>
                <span className="w2-widget-name">{widget.label}</span>
                <span className="w2-widget-state">{widget.visible ? 'Visible' : 'Hidden'}</span>
                <div className="w2-widget-actions">
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm"
                    onClick={() => onMoveWidget(widget.id, 'up')}
                    disabled={index === 0}
                    aria-label={`Move ${widget.label} up`}
                  >
                    <ArrowUp className="w2-ico" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm"
                    onClick={() => onMoveWidget(widget.id, 'down')}
                    disabled={index === widgetLayout.length - 1}
                    aria-label={`Move ${widget.label} down`}
                  >
                    <ArrowDown className="w2-ico" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`w2-iconbtn w2-iconbtn--sm${widget.visible ? ' is-on' : ''}`}
                    onClick={() => onToggleWidget(widget.id)}
                    aria-pressed={widget.visible}
                    aria-label={`${widget.visible ? 'Hide' : 'Show'} ${widget.label}`}
                  >
                    {widget.visible ? <Eye className="w2-ico" aria-hidden="true" /> : <EyeOff className="w2-ico" aria-hidden="true" />}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {widgetLayout.every((widget) => !widget.visible) && !customize ? (
        <div className="w2-empty w2-card">
          <X className="w2-empty-ico" aria-hidden="true" />
          <p className="w2-empty-title">Every widget is hidden</p>
          <p className="w2-empty-text">Use “Customise widgets” above to bring back the ones you want.</p>
          <button type="button" className="w2-btn w2-btn--primary w2-btn--sm" onClick={onToggleCustomize}>
            Customise widgets
          </button>
        </div>
      ) : (
        widgetLayout.map((widget) => renderWidget(widget))
      )}
    </div>
  );
};
