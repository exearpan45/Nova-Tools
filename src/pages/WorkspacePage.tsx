import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { WorkspaceFeatureDeck } from '../components/NovaExperienceDecks';
import {
  Calculator, CheckSquare, Clipboard, Download, FileText, FolderOpen, LayoutDashboard, Redo2, Undo2,
} from 'lucide-react';
import { DEFAULT_WIDGET_LAYOUT, useNova } from '../context/NovaContext';
import { useToast } from '../context/ToastContext';
import type { ClipboardSnippet, WorkspaceWidgetConfig } from '../types';
import {
  COLLECTION_LIMIT, addTaskToList, canRedo, canUndo, clearCompletedTasks, commitHistory,
  createCollection, createHistory, createTask, deleteCollectionFromList, duplicateCollectionInList,
  moveItemByDelta, moveItemById, normalizeTasks, redoHistory, removeTaskFromList, taskCounts,
  toggleTaskInList, undoHistory, updateCollectionInList,
  type HistoryState, type TaskPriority, type WorkspaceSnapshot, type WorkspaceTab, type WorkspaceTask,
} from '../workspace/workspaceModel';
import { DashboardPanel } from '../workspace/DashboardPanel';
import { VaultPanel } from '../workspace/VaultPanel';
import { CollectionsPanel } from '../workspace/CollectionsPanel';
import { NotesPanel } from '../workspace/NotesPanel';
import { TasksPanel } from '../workspace/TasksPanel';
import { ScratchpadPanel, type CalcEntry } from '../workspace/ScratchpadPanel';

interface WorkspacePageProps {
  initialTab?: WorkspaceTab;
}

const CALC_KEY = 'nova_workspace_calc';
const VALID_TABS: readonly WorkspaceTab[] = ['overview', 'notes', 'tasks', 'vault', 'collections', 'calc'];

function loadCalcHistory(): CalcEntry[] {
  try {
    const raw = localStorage.getItem(CALC_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .filter((item) => typeof item.expr === 'string' && typeof item.res === 'string')
      .slice(0, 10)
      .map((item, index) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `calc-${index}`,
        expr: item.expr as string,
        res: item.res as string,
        error: item.error === true,
        at: typeof item.at === 'number' && Number.isFinite(item.at) ? item.at : 0,
      }));
  } catch {
    return [];
  }
}

export const WorkspacePage: React.FC<WorkspacePageProps> = ({ initialTab = 'overview' }) => {
  const {
    triggerSound,
    favorites,
    recentTools,
    workflows,
    collections,
    replaceCollections,
    snippets,
    replaceSnippets,
    widgetLayout,
    replaceWidgetLayout,
    navigate,
    openMiniApp,
    exportUserData,
  } = useNova();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    VALID_TABS.includes(initialTab) ? initialTab : 'overview',
  );
  const [customizeWidgets, setCustomizeWidgets] = useState(false);
  const [dragWidgetId, setDragWidgetId] = useState<WorkspaceWidgetConfig['id'] | null>(null);

  /* ── Browser-local data owned by the page ─────────────────────────────── */
  const [noteContent, setNoteContent] = useState<string>(() => {
    try {
      return localStorage.getItem('nova_workspace_note') ?? '';
    } catch {
      return '';
    }
  });

  const [tasks, setTasks] = useState<WorkspaceTask[]>(() => {
    try {
      const stored = localStorage.getItem('nova_workspace_tasks');
      return stored ? normalizeTasks(JSON.parse(stored)) : [];
    } catch {
      return [];
    }
  });

  const [calcHistory, setCalcHistory] = useState<CalcEntry[]>(loadCalcHistory);

  useEffect(() => {
    try {
      localStorage.setItem('nova_workspace_note', noteContent);
    } catch {}
  }, [noteContent]);

  useEffect(() => {
    try {
      localStorage.setItem('nova_workspace_tasks', JSON.stringify(tasks));
    } catch {}
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(CALC_KEY, JSON.stringify(calcHistory));
    } catch {}
  }, [calcHistory]);

  /* ── Undo / redo across tasks, notes, snippets, collections and widgets ── */
  const [history, setHistory] = useState<HistoryState<WorkspaceSnapshot>>(() =>
    createHistory<WorkspaceSnapshot>({
      tasks,
      note: noteContent,
      snippets,
      collections,
      widgets: widgetLayout,
    }),
  );

  const applySnapshot = useCallback(
    (snapshot: WorkspaceSnapshot) => {
      setTasks(snapshot.tasks);
      setNoteContent(snapshot.note);
      replaceSnippets(snapshot.snippets);
      replaceCollections(snapshot.collections);
      replaceWidgetLayout(snapshot.widgets);
    },
    [replaceSnippets, replaceCollections, replaceWidgetLayout],
  );

  /** Record one undoable change and write only the slices it touches. */
  const commit = (label: string, patch: Partial<WorkspaceSnapshot>, mergeKey?: string) => {
    const base: WorkspaceSnapshot = {
      tasks,
      note: noteContent,
      snippets,
      collections,
      widgets: widgetLayout,
    };
    const next = { ...base, ...patch };
    setHistory((previous) => commitHistory(previous, next, { label, mergeKey }));
    if (patch.tasks) setTasks(patch.tasks);
    if (patch.note !== undefined) setNoteContent(patch.note);
    if (patch.snippets) replaceSnippets(patch.snippets);
    if (patch.collections) replaceCollections(patch.collections);
    if (patch.widgets) replaceWidgetLayout(patch.widgets);
  };

  const handleUndo = () => {
    if (!canUndo(history)) return;
    const label = history.lastAction;
    const next = undoHistory(history);
    applySnapshot(next.present);
    setHistory(next);
    triggerSound('click');
    showToast(label ? `Undid: ${label}` : 'Undone', 'info');
  };

  const handleRedo = () => {
    if (!canRedo(history)) return;
    const label = history.future[0].label;
    const next = redoHistory(history);
    applySnapshot(next.present);
    setHistory(next);
    triggerSound('click');
    showToast(label ? `Redid: ${label}` : 'Redone', 'info');
  };

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) outside text fields, where the
  // browser's own text undo should keep working.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (key === 'y' || event.shiftKey) {
        if (!canRedo(history)) return;
        event.preventDefault();
        handleRedo();
      } else {
        if (!canUndo(history)) return;
        event.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  /* ── Notes ────────────────────────────────────────────────────────────── */
  const handleNoteChange = (text: string) => commit('Edited note', { note: text }, 'note');

  /* ── Tasks ────────────────────────────────────────────────────────────── */
  const handleAddTask = (text: string, priority: TaskPriority) => {
    const task = createTask(text, priority);
    if (!task) return false;
    commit('Added task', { tasks: addTaskToList(tasks, task) });
    triggerSound('click');
    return true;
  };

  const handleToggleTask = (id: string) => {
    commit('Toggled task', { tasks: toggleTaskInList(tasks, id) });
  };

  const handleDeleteTask = (id: string) => {
    commit('Deleted task', { tasks: removeTaskFromList(tasks, id) });
    triggerSound('delete');
    showToast('Task deleted. Undo is available.', 'info');
  };

  const handleClearCompletedTasks = () => {
    const next = clearCompletedTasks(tasks);
    if (next.length === tasks.length) return;
    commit('Cleared completed tasks', { tasks: next });
    showToast('Completed tasks cleared. Undo is available.', 'info');
  };

  /* ── Clipboard Vault ──────────────────────────────────────────────────── */
  const handleCreateSnippet = (input: {
    title: string;
    content: string;
    category: ClipboardSnippet['category'];
  }): 'added' | 'duplicate' => {
    const key = input.content.trim();
    if (!key) return 'duplicate';
    if (snippets.some((snippet) => snippet.content.trim() === key)) return 'duplicate';
    const now = Date.now();
    const item: ClipboardSnippet = {
      id: `snip-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: input.title.trim().slice(0, 120) || `Snippet (${input.category})`,
      content: input.content,
      category: input.category,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    commit('Saved snippet', { snippets: [item, ...snippets] });
    triggerSound('success');
    showToast('Snippet saved to your local vault.', 'success');
    return 'added';
  };

  const handleUpdateSnippet = (
    id: string,
    patch: Partial<Pick<ClipboardSnippet, 'title' | 'content' | 'category' | 'favorite'>>,
  ): boolean => {
    const current = snippets.find((snippet) => snippet.id === id);
    if (!current) return false;
    if (patch.content !== undefined) {
      const trimmed = patch.content.trim();
      if (!trimmed) return false;
      if (snippets.some((snippet) => snippet.id !== id && snippet.content.trim() === trimmed)) {
        showToast('Another snippet already has that content.', 'info');
        return false;
      }
    }
    const now = Date.now();
    const next = snippets.map((snippet) =>
      snippet.id === id
        ? {
            ...snippet,
            ...patch,
            title: patch.title !== undefined ? patch.title.trim().slice(0, 120) || snippet.title : snippet.title,
            updatedAt: now,
          }
        : snippet,
    );
    const onlyFavorite = Object.keys(patch).length === 1 && patch.favorite !== undefined;
    const label = onlyFavorite ? (patch.favorite ? 'Starred snippet' : 'Removed snippet star') : 'Edited snippet';
    commit(label, { snippets: next });
    return true;
  };

  const handleDeleteSnippet = (id: string) => {
    commit('Deleted snippet', { snippets: snippets.filter((snippet) => snippet.id !== id) });
    showToast('Snippet deleted. Undo is available.', 'info');
  };

  const handleClearSnippets = () => {
    if (snippets.length === 0) return;
    commit('Cleared vault', { snippets: [] });
    showToast('Vault cleared. Undo is available.', 'info');
  };

  const handleImportSnippets = (items: ClipboardSnippet[], skipped: number, rejected: number) => {
    if (items.length === 0) return;
    commit(`Imported ${items.length} snippet${items.length === 1 ? '' : 's'}`, {
      snippets: [...items, ...snippets],
    });
    triggerSound('success');
    const extra = [
      skipped ? `${skipped} duplicate${skipped === 1 ? '' : 's'} skipped` : '',
      rejected ? `${rejected} invalid row${rejected === 1 ? '' : 's'} ignored` : '',
    ]
      .filter(Boolean)
      .join(', ');
    showToast(
      `Imported ${items.length} snippet${items.length === 1 ? '' : 's'}${extra ? ` (${extra})` : ''}. Undo is available.`,
      'success',
    );
  };

  /* ── Collections ──────────────────────────────────────────────────────── */
  const handleCreateCollection = (input: { name: string; description: string; toolSlugs: string[] }) => {
    if (collections.length >= COLLECTION_LIMIT) {
      showToast(`You have reached ${COLLECTION_LIMIT} collections. Delete one before adding another.`, 'info');
      return false;
    }
    const created = createCollection(input);
    if (!created) return false;
    commit('Created collection', { collections: [created, ...collections] });
    triggerSound('success');
    showToast(`Collection “${created.name}” created.`, 'success');
    return true;
  };

  const handleUpdateCollection = (
    id: string,
    patch: { name?: string; description?: string; toolSlugs?: string[] },
  ) => {
    const target = collections.find((collection) => collection.id === id);
    if (!target) return false;
    const next = updateCollectionInList(collections, id, patch);
    const updated = next.find((collection) => collection.id === id);
    if (!updated) return false;
    const unchanged =
      updated.name === target.name &&
      updated.description === target.description &&
      updated.toolSlugs.join('|') === target.toolSlugs.join('|');
    if (unchanged) return true;
    commit('Updated collection', { collections: next });
    showToast('Collection updated. Undo is available.', 'success');
    return true;
  };

  const handleDeleteCollection = (id: string) => {
    const target = collections.find((collection) => collection.id === id);
    commit('Deleted collection', { collections: deleteCollectionFromList(collections, id) });
    showToast(target ? `Deleted “${target.name}”. Undo is available.` : 'Collection deleted.', 'info');
  };

  const handleDuplicateCollection = (id: string) => {
    const next = duplicateCollectionInList(collections, id);
    if (next.length === collections.length) return;
    commit('Duplicated collection', { collections: next });
    showToast('Collection duplicated. Undo is available.', 'success');
  };

  const handleReorderCollections = (sourceId: string, targetId: string) => {
    const next = moveItemById(collections, sourceId, targetId);
    if (next.every((collection, index) => collection.id === collections[index]?.id)) return;
    commit('Reordered collections', { collections: next });
  };

  const handleMoveCollection = (id: string, delta: -1 | 1) => {
    const index = collections.findIndex((collection) => collection.id === id);
    if (index === -1) return;
    const next = moveItemByDelta(collections, index, delta);
    if (next.every((collection, i) => collection.id === collections[i]?.id)) return;
    commit('Reordered collections', { collections: next });
  };

  /* ── Dashboard widgets ────────────────────────────────────────────────── */
  const handleToggleWidget = (id: WorkspaceWidgetConfig['id']) => {
    commit('Changed widget visibility', {
      widgets: widgetLayout.map((widget) => (widget.id === id ? { ...widget, visible: !widget.visible } : widget)),
    });
  };

  const handleMoveWidget = (id: WorkspaceWidgetConfig['id'], direction: 'up' | 'down') => {
    const index = widgetLayout.findIndex((widget) => widget.id === id);
    if (index === -1) return;
    const next = moveItemByDelta(widgetLayout, index, direction === 'up' ? -1 : 1);
    if (next.every((widget, i) => widget.id === widgetLayout[i]?.id)) return;
    commit('Reordered widgets', { widgets: next });
  };

  const handleReorderWidgets = (
    sourceId: WorkspaceWidgetConfig['id'],
    targetId: WorkspaceWidgetConfig['id'],
  ) => {
    const next = moveItemById(widgetLayout, sourceId, targetId);
    if (next.every((widget, index) => widget.id === widgetLayout[index]?.id)) return;
    commit('Reordered widgets', { widgets: next });
  };

  const handleResetWidgets = () => {
    const next = DEFAULT_WIDGET_LAYOUT.map((widget) => ({ ...widget }));
    commit('Reset widget layout', { widgets: next });
    showToast('Widget layout reset. Undo is available.', 'info');
  };

  /* ── Scratchpad ───────────────────────────────────────────────────────── */
  const handleRecordCalc = (entry: CalcEntry) => {
    setCalcHistory((previous) => [entry, ...previous].slice(0, 10));
    triggerSound(entry.error ? 'beep' : 'success');
  };

  const counts = useMemo(() => taskCounts(tasks), [tasks]);

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'vault', label: 'Vault', icon: Clipboard, count: snippets.length },
    { id: 'collections', label: 'Collections', icon: FolderOpen, count: collections.length },
    { id: 'notes', label: 'Notes', icon: FileText },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, count: counts.active },
    { id: 'calc', label: 'Scratchpad', icon: Calculator },
  ];

  const handleTabKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === activeTab);
    if (index === -1) return;
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`w2-tab-${nextTab.id}`)?.focus();
  };

  const undoTitle = canUndo(history)
    ? `Undo${history.lastAction ? `: ${history.lastAction}` : ''} (Ctrl+Z)`
    : 'Nothing to undo';
  const redoTitle = canRedo(history)
    ? `Redo: ${history.future[0].label} (Ctrl+Shift+Z)`
    : 'Nothing to redo';

  return (
    <div className="w2-page">
      <header className="w2-head">
        <div className="w2-head-copy">
          <span className="w2-eyebrow">NOVA Workspace</span>
          <h1 className="w2-title">Your workspace</h1>
          <p className="w2-lede">
            Notes, tasks, snippets, collections and quick tools — saved in this browser only.
          </p>
        </div>
        <div className="w2-head-actions">
          <div className="w2-history" role="group" aria-label="Workspace history">
            <button
              type="button"
              className="w2-iconbtn"
              onClick={handleUndo}
              disabled={!canUndo(history)}
              aria-label={undoTitle}
              title={undoTitle}
            >
              <Undo2 className="w2-ico" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="w2-iconbtn"
              onClick={handleRedo}
              disabled={!canRedo(history)}
              aria-label={redoTitle}
              title={redoTitle}
            >
              <Redo2 className="w2-ico" aria-hidden="true" />
            </button>
          </div>
          <button type="button" className="w2-btn w2-btn--ghost" onClick={exportUserData}>
            <Download className="w2-ico" aria-hidden="true" /> Export backup
          </button>
        </div>
      </header>

      <div className="w2-subbar">
        <div className="w2-tabs" role="tablist" aria-label="Workspace sections" onKeyDown={handleTabKeys}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`w2-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className={`w2-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon className="w2-ico" aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="w2-tab-count">{tab.count}</span>
                )}
              </button>
            );
          })}
        </div>
        <span className="w2-saved">
          <span className="w2-saved-dot" aria-hidden="true" /> Saved on this device
        </span>
      </div>

      {activeTab === 'overview' && (
        <WorkspaceFeatureDeck
          taskCount={counts.total}
          completedCount={counts.completed}
          noteCount={noteContent.trim() ? 1 : 0}
          snippetCount={snippets.length}
          collectionCount={collections.length}
          workflowCount={workflows.length}
          onOpenTab={setActiveTab}
          navigate={navigate}
          onExport={exportUserData}
        />
      )}

      <section
        id={`w2-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`w2-tab-${activeTab}`}
        className="w2-panel"
        tabIndex={-1}
      >
        {activeTab === 'overview' && (
          <DashboardPanel
            widgetLayout={widgetLayout}
            favorites={favorites}
            recentTools={recentTools}
            workflows={workflows}
            collections={collections}
            snippetCount={snippets.length}
            taskCounts={counts}
            customize={customizeWidgets}
            onToggleCustomize={() => setCustomizeWidgets((value) => !value)}
            draggingWidgetId={dragWidgetId}
            onDragWidgetStart={setDragWidgetId}
            onMoveWidget={handleMoveWidget}
            onToggleWidget={handleToggleWidget}
            onReorderWidgets={handleReorderWidgets}
            onResetWidgets={handleResetWidgets}
            onOpenTab={setActiveTab}
            navigate={navigate}
            openMiniApp={openMiniApp}
            onExportBackup={exportUserData}
          />
        )}

        {activeTab === 'vault' && (
          <VaultPanel
            snippets={snippets}
            onCreate={handleCreateSnippet}
            onUpdate={handleUpdateSnippet}
            onDelete={handleDeleteSnippet}
            onClear={handleClearSnippets}
            onImport={handleImportSnippets}
          />
        )}

        {activeTab === 'collections' && (
          <CollectionsPanel
            collections={collections}
            onCreate={handleCreateCollection}
            onUpdate={handleUpdateCollection}
            onDelete={handleDeleteCollection}
            onDuplicate={handleDuplicateCollection}
            onReorder={handleReorderCollections}
            onMove={handleMoveCollection}
            navigate={navigate}
          />
        )}

        {activeTab === 'notes' && <NotesPanel note={noteContent} onChange={handleNoteChange} />}

        {activeTab === 'tasks' && (
          <TasksPanel
            tasks={tasks}
            onAdd={handleAddTask}
            onToggle={handleToggleTask}
            onDelete={handleDeleteTask}
            onClearCompleted={handleClearCompletedTasks}
          />
        )}

        {activeTab === 'calc' && (
          <ScratchpadPanel entries={calcHistory} onRecord={handleRecordCalc} onClear={() => setCalcHistory([])} />
        )}
      </section>
    </div>
  );
};
