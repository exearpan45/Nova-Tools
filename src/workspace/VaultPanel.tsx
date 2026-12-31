import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Check, Copy, Download, Edit3, Search, Star, Trash2, Upload,
} from 'lucide-react';
import type { ClipboardSnippet } from '../types';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../utils/clipboard';
import {
  SNIPPET_CATEGORIES, filterSnippets, parseSnippetImport, snippetCounts,
  type SnippetSort,
} from './workspaceModel';

type SnippetFilter = 'All' | 'Favorites' | ClipboardSnippet['category'];

export interface VaultPanelProps {
  snippets: ClipboardSnippet[];
  onCreate: (input: { title: string; content: string; category: ClipboardSnippet['category'] }) => 'added' | 'duplicate';
  onUpdate: (
    id: string,
    patch: Partial<Pick<ClipboardSnippet, 'title' | 'content' | 'category' | 'favorite'>>,
  ) => boolean;
  onDelete: (id: string) => void;
  onClear: () => void;
  onImport: (items: ClipboardSnippet[], skipped: number, rejected: number) => void;
}

function prefersReducedMotion(): boolean {
  const root = document.documentElement;
  if (root.classList.contains('reduced-motion') || root.classList.contains('animations-off')) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(ts));
  } catch {
    return '';
  }
}

export const VaultPanel: React.FC<VaultPanelProps> = ({
  snippets,
  onCreate,
  onUpdate,
  onDelete,
  onClear,
  onImport,
}) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ClipboardSnippet['category']>('Code');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SnippetFilter>('All');
  const [sort, setSort] = useState<SnippetSort>('updated');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  const counts = useMemo(() => snippetCounts(snippets), [snippets]);
  const filtered = useMemo(
    () =>
      filterSnippets(snippets, {
        query,
        category: filter === 'All' || filter === 'Favorites' ? 'All' : filter,
        favoritesOnly: filter === 'Favorites',
        sort,
      }),
    [snippets, query, filter, sort],
  );
  const filtersActive = query.trim() !== '' || filter !== 'All';

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setFormError('');
  };

  const clearFilters = () => {
    setQuery('');
    setFilter('All');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim()) {
      setFormError('Add some content before saving the snippet.');
      return;
    }
    if (editingId) {
      const ok = onUpdate(editingId, { title: title.trim() || 'Untitled Snippet', content, category });
      if (!ok) {
        setFormError('Another snippet already has exactly this content. Change it slightly or cancel the edit.');
        return;
      }
      resetForm();
      return;
    }
    const result = onCreate({ title: title.trim(), content, category });
    if (result === 'duplicate') {
      setFormError('An identical snippet is already in your vault.');
      return;
    }
    setTitle('');
    setContent('');
    setFormError('');
  };

  const startEdit = (snippet: ClipboardSnippet) => {
    setEditingId(snippet.id);
    setTitle(snippet.title);
    setContent(snippet.content);
    setCategory(snippet.category);
    setFormError('');
    formRef.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const handleCopy = (snippet: ClipboardSnippet) => {
    copyToClipboard(snippet.content);
    setCopiedId(snippet.id);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExport = () => {
    if (snippets.length === 0) return;
    const blob = new Blob([JSON.stringify(snippets, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'nova-clipboard-vault.json';
    anchor.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${snippets.length} snippet(s) as JSON.`, 'success');
  };

  const handleImport = (file: File) => {
    file
      .text()
      .then((text) => {
        const result = parseSnippetImport(text, snippets);
        if (!result.ok) {
          showToast(result.error, 'error');
          return;
        }
        if (result.snippets.length === 0) {
          showToast(
            result.skipped
              ? `Nothing new to import — ${result.skipped} duplicate(s) skipped${result.rejected ? `, ${result.rejected} invalid row(s) ignored` : ''}.`
              : 'No valid snippets were found in that file.',
            'info',
          );
          return;
        }
        onImport(result.snippets, result.skipped, result.rejected);
      })
      .catch(() => showToast('Could not read that file. Try again.', 'error'));
  };

  const filterChips: Array<{ id: SnippetFilter; label: string; count: number }> = [
    { id: 'All', label: 'All', count: counts.all },
    { id: 'Favorites', label: 'Starred', count: counts.favorites },
    ...SNIPPET_CATEGORIES.map((cat) => ({ id: cat as SnippetFilter, label: cat, count: counts.categories[cat] })),
  ];

  return (
    <div className="w2-grid">
      <form
        ref={formRef}
        className="w2-card w2-card--form"
        onSubmit={handleSubmit}
        noValidate
        aria-label={editingId ? 'Edit snippet' : 'Save a new snippet'}
      >
        <div className="w2-card-head">
          <div>
            <h2 className="w2-card-title">{editingId ? 'Edit snippet' : 'Save a snippet'}</h2>
            <p className="w2-card-sub">Manual save only — NOVA never reads your clipboard in the background.</p>
          </div>
        </div>
        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-snip-title">Title</label>
          <input
            id="w2-snip-title"
            type="text"
            className="w2-input"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Deploy command, short bio, license header"
          />
        </div>
        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-snip-category">Category</label>
          <select
            id="w2-snip-category"
            className="w2-select"
            value={category}
            onChange={(event) => setCategory(event.target.value as ClipboardSnippet['category'])}
          >
            {SNIPPET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-snip-content">Content</label>
          <textarea
            id="w2-snip-content"
            className="w2-textarea w2-textarea--mono"
            rows={6}
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              if (formError) setFormError('');
            }}
            placeholder="Paste or type the snippet content…"
            aria-invalid={formError ? true : undefined}
            aria-describedby={formError ? 'w2-snip-error' : undefined}
          />
        </div>
        {formError && (
          <p className="w2-error" id="w2-snip-error" role="alert">
            <AlertCircle className="w2-ico" aria-hidden="true" /> {formError}
          </p>
        )}
        <div className="w2-form-actions">
          <button type="submit" className="w2-btn w2-btn--primary w2-btn--grow">
            {editingId ? 'Update snippet' : 'Save snippet'}
          </button>
          {editingId && (
            <button type="button" className="w2-btn w2-btn--ghost" onClick={resetForm}>Cancel</button>
          )}
        </div>
      </form>

      <div className="w2-stack">
        <div className="w2-card w2-stack w2-stack--tight">
          <div className="w2-toolbar">
            <div className="w2-search w2-search--grow">
              <Search className="w2-search-ico" aria-hidden="true" />
              <input
                type="search"
                className="w2-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, content or category…"
                aria-label="Search snippets"
              />
            </div>
            <select
              className="w2-select w2-select--auto"
              value={sort}
              onChange={(event) => setSort(event.target.value as SnippetSort)}
              aria-label="Sort snippets"
            >
              <option value="updated">Recently updated</option>
              <option value="title">Title A–Z</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="w2-chips w2-chips--scroll" role="group" aria-label="Filter snippets by category">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`w2-chip${filter === chip.id ? ' is-active' : ''}`}
                onClick={() => setFilter(chip.id)}
                aria-pressed={filter === chip.id}
              >
                {chip.label} <span className="w2-chip-count">{chip.count}</span>
              </button>
            ))}
          </div>

          <div className="w2-toolbar w2-toolbar--split">
            <div className="w2-toolbar-actions">
              <button
                type="button"
                className="w2-btn w2-btn--ghost w2-btn--sm"
                onClick={handleExport}
                disabled={snippets.length === 0}
              >
                <Download className="w2-ico" aria-hidden="true" /> Export JSON
              </button>
              <label className="w2-btn w2-btn--ghost w2-btn--sm w2-filebtn">
                <Upload className="w2-ico" aria-hidden="true" /> Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  className="w2-visually-hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) handleImport(file);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>
            {snippets.length > 0 && (
              confirmClear ? (
                <div className="w2-confirm" role="group" aria-label="Confirm clearing the vault">
                  <span>Clear all {snippets.length} snippets?</span>
                  <button
                    type="button"
                    className="w2-btn w2-btn--danger w2-btn--sm"
                    onClick={() => {
                      onClear();
                      setConfirmClear(false);
                    }}
                  >
                    Clear all
                  </button>
                  <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm" onClick={() => setConfirmClear(false)}>
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="w2-btn w2-btn--ghost w2-btn--sm w2-btn--danger-text"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 className="w2-ico" aria-hidden="true" /> Clear all
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="w2-card w2-empty">
            <Search className="w2-empty-ico" aria-hidden="true" />
            <p className="w2-empty-title">
              {snippets.length === 0 ? 'Your vault is empty' : 'No snippets match these filters'}
            </p>
            <p className="w2-empty-text">
              {snippets.length === 0
                ? 'Save commands, prompts, links or boilerplate with the form to keep them one copy away.'
                : 'Try a different search term or category.'}
            </p>
            {filtersActive && (
              <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className="w2-list-reset w2-snippet-list" aria-label="Saved snippets">
            {filtered.map((snippet) => (
              <li key={snippet.id} className={`w2-card w2-snippet${editingId === snippet.id ? ' is-editing' : ''}`}>
                <div className="w2-snippet-head">
                  <div className="w2-snippet-meta">
                    <span className="w2-tag">{snippet.category}</span>
                    <h3 className="w2-snippet-title">{snippet.title}</h3>
                    {snippet.updatedAt > 0 && (
                      <span className="w2-snippet-date">
                        Updated {formatDate(snippet.updatedAt)}
                      </span>
                    )}
                  </div>
                  <div className="w2-snippet-actions">
                    <button
                      type="button"
                      className={`w2-iconbtn w2-iconbtn--sm${snippet.favorite ? ' is-on' : ''}`}
                      onClick={() => onUpdate(snippet.id, { favorite: !snippet.favorite })}
                      aria-pressed={snippet.favorite}
                      aria-label={snippet.favorite ? `Remove star from ${snippet.title}` : `Star ${snippet.title}`}
                      title={snippet.favorite ? 'Remove star' : 'Star snippet'}
                    >
                      <Star className="w2-ico" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="w2-iconbtn w2-iconbtn--sm"
                      onClick={() => startEdit(snippet)}
                      aria-label={`Edit ${snippet.title}`}
                      title="Edit snippet"
                    >
                      <Edit3 className="w2-ico" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="w2-btn w2-btn--soft w2-btn--sm"
                      onClick={() => handleCopy(snippet)}
                      aria-label={`Copy ${snippet.title}`}
                    >
                      {copiedId === snippet.id ? (
                        <><Check className="w2-ico" aria-hidden="true" /> Copied</>
                      ) : (
                        <><Copy className="w2-ico" aria-hidden="true" /> Copy</>
                      )}
                    </button>
                    <button
                      type="button"
                      className="w2-iconbtn w2-iconbtn--sm w2-iconbtn--danger"
                      onClick={() => onDelete(snippet.id)}
                      aria-label={`Delete ${snippet.title}`}
                      title="Delete snippet"
                    >
                      <Trash2 className="w2-ico" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <pre className="w2-snippet-body">{snippet.content}</pre>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
