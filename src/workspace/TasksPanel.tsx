import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckSquare, Plus, Search, Trash2 } from 'lucide-react';
import {
  TASK_PRIORITIES, TASK_TEXT_MAX, filterTasks, taskCounts,
  type TaskPriority, type TaskSort, type TaskStatusFilter, type WorkspaceTask,
} from './workspaceModel';

export interface TasksPanelProps {
  tasks: WorkspaceTask[];
  onAdd: (text: string, priority: TaskPriority) => boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClearCompleted: () => void;
}

const STATUS_LABELS: Record<TaskStatusFilter, string> = {
  all: 'All',
  active: 'Open',
  completed: 'Completed',
};

export const TasksPanel: React.FC<TasksPanelProps> = ({
  tasks,
  onAdd,
  onToggle,
  onDelete,
  onClearCompleted,
}) => {
  const [text, setText] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [formError, setFormError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<TaskStatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [sort, setSort] = useState<TaskSort>('manual');
  const inputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => taskCounts(tasks), [tasks]);
  const visible = useMemo(
    () => filterTasks(tasks, { query, status, priority: priorityFilter, sort }),
    [tasks, query, status, priorityFilter, sort],
  );
  const filtersActive = query.trim() !== '' || status !== 'all' || priorityFilter !== 'all' || sort !== 'manual';

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim()) {
      setFormError('Type a task first, then add it.');
      inputRef.current?.focus();
      return;
    }
    const ok = onAdd(text, priority);
    if (!ok) {
      setFormError('That task could not be added. Check the text and try again.');
      return;
    }
    setText('');
    setFormError('');
  };

  const resetFilters = () => {
    setQuery('');
    setStatus('all');
    setPriorityFilter('all');
    setSort('manual');
  };

  return (
    <div className="w2-task-layout">
      <form className="w2-card w2-task-form" onSubmit={handleSubmit} noValidate aria-label="Add a task">
        <div className="w2-task-form-row">
          <div className="w2-task-input-wrap">
            <label className="w2-label" htmlFor="w2-task-input">New task</label>
            <input
              ref={inputRef}
              id="w2-task-input"
              type="text"
              className="w2-input"
              value={text}
              maxLength={TASK_TEXT_MAX}
              onChange={(event) => {
                setText(event.target.value);
                if (formError) setFormError('');
              }}
              placeholder="What needs doing?"
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? 'w2-task-error' : undefined}
            />
          </div>
          <div className="w2-field w2-task-priority">
            <span className="w2-label" id="w2-task-priority-label">Priority</span>
            <div className="w2-seg" role="group" aria-labelledby="w2-task-priority-label">
              {TASK_PRIORITIES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`w2-seg-btn w2-seg-btn--${option.id}${priority === option.id ? ' is-active' : ''}`}
                  onClick={() => setPriority(option.id)}
                  aria-pressed={priority === option.id}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="w2-btn w2-btn--primary w2-task-add">
            <Plus className="w2-ico" aria-hidden="true" /> Add task
          </button>
        </div>
        {formError && (
          <p className="w2-error" id="w2-task-error" role="alert">
            <AlertCircle className="w2-ico" aria-hidden="true" /> {formError}
          </p>
        )}
      </form>

      <div className="w2-card w2-stack w2-stack--tight">
        <div className="w2-toolbar">
          <div className="w2-search w2-search--grow">
            <Search className="w2-search-ico" aria-hidden="true" />
            <input
              type="search"
              className="w2-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks"
            />
          </div>
          <select
            className="w2-select w2-select--auto"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'all' | TaskPriority)}
            aria-label="Filter tasks by priority"
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
          <select
            className="w2-select w2-select--auto"
            value={sort}
            onChange={(event) => setSort(event.target.value as TaskSort)}
            aria-label="Sort tasks"
          >
            <option value="manual">Manual order</option>
            <option value="priority">Priority first</option>
            <option value="newest">Newest first</option>
            <option value="alpha">Title A–Z</option>
          </select>
        </div>

        <div className="w2-toolbar w2-toolbar--split">
          <div className="w2-chips" role="group" aria-label="Filter tasks by status">
            {(['all', 'active', 'completed'] as TaskStatusFilter[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`w2-chip${status === id ? ' is-active' : ''}`}
                onClick={() => setStatus(id)}
                aria-pressed={status === id}
              >
                {STATUS_LABELS[id]}{' '}
                <span className="w2-chip-count">
                  {id === 'all' ? counts.total : id === 'active' ? counts.active : counts.completed}
                </span>
              </button>
            ))}
          </div>
          {counts.completed > 0 && (
            <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm w2-btn--danger-text" onClick={onClearCompleted}>
              <Trash2 className="w2-ico" aria-hidden="true" /> Clear completed ({counts.completed})
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="w2-empty">
            <CheckSquare className="w2-empty-ico" aria-hidden="true" />
            <p className="w2-empty-title">
              {tasks.length === 0 ? 'No tasks yet' : 'No tasks match these filters'}
            </p>
            <p className="w2-empty-text">
              {tasks.length === 0
                ? 'Add your first task above. Tasks are saved in this browser and stay private to this device.'
                : 'Try a different search, status or priority.'}
            </p>
            {filtersActive && tasks.length > 0 && (
              <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={resetFilters}>
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <ul className="w2-list-reset w2-task-list" aria-label="Tasks">
            {visible.map((task) => (
              <li key={task.id} className={`w2-task${task.completed ? ' is-done' : ''}`} data-priority={task.priority}>
                <label className="w2-task-main">
                  <input
                    type="checkbox"
                    className="w2-check"
                    checked={task.completed}
                    onChange={() => onToggle(task.id)}
                  />
                  <span className="w2-task-text">{task.text}</span>
                </label>
                <span className="w2-prio" data-priority={task.priority}>{task.priority}</span>
                <button
                  type="button"
                  className="w2-iconbtn w2-iconbtn--sm w2-iconbtn--danger"
                  onClick={() => onDelete(task.id)}
                  aria-label={`Delete task: ${task.text}`}
                  title="Delete task"
                >
                  <Trash2 className="w2-ico" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
