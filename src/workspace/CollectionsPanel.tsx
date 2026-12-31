import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowDown, ArrowUp, Check, Copy, Edit3, FolderOpen, GripVertical, Search,
  Trash2, X,
} from 'lucide-react';
import type { ToolCollection, ToolSuite } from '../types';
import { useToast } from '../context/ToastContext';
import {
  COLLECTION_NAME_MAX, COLLECTION_SLUG_LIMIT, PICKER_SUITES, cleanCollectionName,
  filterCollections, moveItem, moveItemByDelta, searchToolsForPicker, suiteLabel, toolName,
} from './workspaceModel';

const PICKER_PAGE = 48;

export interface CollectionsPanelProps {
  collections: ToolCollection[];
  onCreate: (input: { name: string; description: string; toolSlugs: string[] }) => boolean;
  onUpdate: (id: string, patch: { name?: string; description?: string; toolSlugs?: string[] }) => boolean;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onReorder: (sourceId: string, targetId: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  navigate: (path: string) => void;
}

function prefersReducedMotion(): boolean {
  const root = document.documentElement;
  if (root.classList.contains('reduced-motion') || root.classList.contains('animations-off')) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CollectionsPanel: React.FC<CollectionsPanelProps> = ({
  collections,
  onCreate,
  onUpdate,
  onDelete,
  onDuplicate,
  onReorder,
  onMove,
  navigate,
}) => {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [slugs, setSlugs] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  const [toolQuery, setToolQuery] = useState('');
  const [toolSuite, setToolSuite] = useState<ToolSuite | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(PICKER_PAGE);

  const [colQuery, setColQuery] = useState('');
  const [dragCollectionId, setDragCollectionId] = useState<string | null>(null);
  const [dragToolIndex, setDragToolIndex] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchToolsForPicker(toolQuery, toolSuite), [toolQuery, toolSuite]);
  const visibleTools = results.slice(0, visibleCount);
  const filteredCollections = useMemo(() => filterCollections(collections, colQuery), [collections, colQuery]);
  const searching = colQuery.trim() !== '';
  const editingCollection = editingId ? collections.find((collection) => collection.id === editingId) ?? null : null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setSlugs([]);
    setFormError('');
  };

  const scrollFormIntoView = () => {
    formRef.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const startEdit = (collection: ToolCollection) => {
    setEditingId(collection.id);
    setName(collection.name);
    setDescription(collection.description);
    setSlugs([...collection.toolSlugs]);
    setFormError('');
    setConfirmDeleteId(null);
    scrollFormIntoView();
    window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 250);
  };

  const toggleTool = (slug: string) => {
    setFormError('');
    setSlugs((previous) => {
      if (previous.includes(slug)) return previous.filter((item) => item !== slug);
      if (previous.length >= COLLECTION_SLUG_LIMIT) {
        showToast(`A collection can hold up to ${COLLECTION_SLUG_LIMIT} tools.`, 'info');
        return previous;
      }
      return [...previous, slug];
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!cleanCollectionName(name)) {
      setFormError('Give the collection a name first.');
      nameRef.current?.focus();
      return;
    }
    if (slugs.length === 0) {
      setFormError('Pick at least one tool for this collection.');
      return;
    }
    const ok = editingId
      ? onUpdate(editingId, { name, description, toolSlugs: slugs })
      : onCreate({ name, description, toolSlugs: slugs });
    if (!ok) {
      setFormError(editingId ? 'That collection could not be updated.' : 'That collection could not be created.');
      return;
    }
    resetForm();
  };

  return (
    <div className="w2-grid">
      <form
        ref={formRef}
        className="w2-card w2-card--form"
        onSubmit={handleSubmit}
        noValidate
        aria-label={editingId ? 'Edit collection' : 'Create a new collection'}
      >
        <div className="w2-card-head">
          <div>
            <h2 className="w2-card-title">{editingId ? 'Edit collection' : 'New collection'}</h2>
            <p className="w2-card-sub">
              {editingId
                ? 'Change the name, description or tools, then save your changes.'
                : 'Group the tools you use together. A collection can hold up to 40 tools.'}
            </p>
          </div>
        </div>

        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-col-name">Name</label>
          <input
            ref={nameRef}
            id="w2-col-name"
            type="text"
            className="w2-input"
            value={name}
            maxLength={COLLECTION_NAME_MAX}
            onChange={(event) => {
              setName(event.target.value);
              if (formError) setFormError('');
            }}
            placeholder="e.g. Client launch checklist"
            aria-invalid={formError ? true : undefined}
            aria-describedby={formError ? 'w2-col-error' : undefined}
          />
        </div>

        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-col-desc">Description <span className="w2-optional">(optional)</span></label>
          <input
            id="w2-col-desc"
            type="text"
            className="w2-input"
            value={description}
            maxLength={160}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this collection for?"
          />
        </div>

        <div className="w2-field">
          <span className="w2-label" id="w2-picker-label">Add tools</span>
          <div className="w2-picker">
            <div className="w2-search">
              <Search className="w2-search-ico" aria-hidden="true" />
              <input
                type="search"
                className="w2-input"
                value={toolQuery}
                onChange={(event) => {
                  setToolQuery(event.target.value);
                  setVisibleCount(PICKER_PAGE);
                }}
                placeholder="Search all tools by name, use or keyword…"
                aria-label="Search tools to add"
              />
            </div>
            <select
              className="w2-select"
              value={toolSuite}
              onChange={(event) => {
                setToolSuite(event.target.value as ToolSuite | 'all');
                setVisibleCount(PICKER_PAGE);
              }}
              aria-label="Filter tools by suite"
            >
              {PICKER_SUITES.map((suite) => (
                <option key={suite.id} value={suite.id}>{suite.name}</option>
              ))}
            </select>
            <div className="w2-picker-list" role="group" aria-labelledby="w2-picker-label">
              {visibleTools.map((tool) => {
                const picked = slugs.includes(tool.slug);
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    className={`w2-picker-item${picked ? ' is-picked' : ''}`}
                    onClick={() => toggleTool(tool.slug)}
                    aria-pressed={picked}
                  >
                    <span className="w2-picker-check" aria-hidden="true">{picked && <Check className="w2-ico" />}</span>
                    <span className="w2-picker-copy">
                      <span className="w2-picker-name">{tool.name}</span>
                      <span className="w2-picker-suite">{suiteLabel(tool.suite)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="w2-picker-status" role="status">
              {results.length === 0
                ? 'No tools match that search. Try a different word or suite.'
                : `Showing ${visibleTools.length} of ${results.length} tool${results.length === 1 ? '' : 's'}`}
            </p>
            {visibleTools.length < results.length && (
              <button
                type="button"
                className="w2-btn w2-btn--ghost w2-btn--sm w2-btn--grow"
                onClick={() => setVisibleCount((count) => count + PICKER_PAGE)}
              >
                Show {Math.min(PICKER_PAGE, results.length - visibleTools.length)} more
              </button>
            )}
          </div>
        </div>

        <div className="w2-picked">
          <div className="w2-picked-head">
            <span className="w2-label">Selected tools ({slugs.length})</span>
            {slugs.length > 1 && <span className="w2-muted-note">Drag or use arrows to set the order</span>}
          </div>
          {slugs.length === 0 ? (
            <p className="w2-picked-empty">No tools selected yet. Pick from the list above.</p>
          ) : (
            <ol className="w2-picked-list">
              {slugs.map((slug, index) => (
                <li
                  key={slug}
                  className={`w2-picked-row${dragToolIndex === index ? ' is-dragging' : ''}`}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', String(index));
                    event.dataTransfer.effectAllowed = 'move';
                    setDragToolIndex(index);
                  }}
                  onDragEnd={() => setDragToolIndex(null)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragToolIndex !== null && dragToolIndex !== index) {
                      setSlugs((previous) => moveItem(previous, dragToolIndex, index));
                    }
                    setDragToolIndex(null);
                  }}
                >
                  <GripVertical className="w2-ico w2-drag" aria-hidden="true" />
                  <span className="w2-picked-index" aria-hidden="true">{index + 1}</span>
                  <span className="w2-picked-name">{toolName(slug)}</span>
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm"
                    onClick={() => setSlugs((previous) => moveItemByDelta(previous, index, -1))}
                    disabled={index === 0}
                    aria-label={`Move ${toolName(slug)} up`}
                  >
                    <ArrowUp className="w2-ico" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm"
                    onClick={() => setSlugs((previous) => moveItemByDelta(previous, index, 1))}
                    disabled={index === slugs.length - 1}
                    aria-label={`Move ${toolName(slug)} down`}
                  >
                    <ArrowDown className="w2-ico" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm w2-iconbtn--danger"
                    onClick={() => toggleTool(slug)}
                    aria-label={`Remove ${toolName(slug)} from the collection`}
                  >
                    <X className="w2-ico" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        {formError && (
          <p className="w2-error" id="w2-col-error" role="alert">
            <AlertCircle className="w2-ico" aria-hidden="true" /> {formError}
          </p>
        )}

        <div className="w2-form-actions">
          <button type="submit" className="w2-btn w2-btn--primary w2-btn--grow">
            {editingId ? 'Save changes' : `Create collection (${slugs.length} selected)`}
          </button>
          {editingId && (
            <button type="button" className="w2-btn w2-btn--ghost" onClick={resetForm}>Cancel</button>
          )}
        </div>
      </form>

      <div className="w2-stack">
        <div className="w2-card w2-toolbar w2-toolbar--flush">
          <div className="w2-search w2-search--grow">
            <Search className="w2-search-ico" aria-hidden="true" />
            <input
              type="search"
              className="w2-input"
              value={colQuery}
              onChange={(event) => setColQuery(event.target.value)}
              placeholder="Search collections or the tools inside them…"
              aria-label="Search collections"
            />
          </div>
          <span className="w2-muted-note">
            {searching ? `${filteredCollections.length} of ${collections.length} shown` : `${collections.length} collection${collections.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {collections.length === 0 ? (
          <div className="w2-card w2-empty">
            <FolderOpen className="w2-empty-ico" aria-hidden="true" />
            <p className="w2-empty-title">No collections yet</p>
            <p className="w2-empty-text">
              Use the form to group tools you reach for together — for example everything needed to prepare a PDF for print.
            </p>
          </div>
        ) : filteredCollections.length === 0 ? (
          <div className="w2-card w2-empty">
            <Search className="w2-empty-ico" aria-hidden="true" />
            <p className="w2-empty-title">No collections match “{colQuery.trim()}”</p>
            <p className="w2-empty-text">Search looks at the name, description and the tools inside each collection.</p>
            <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => setColQuery('')}>
              Clear search
            </button>
          </div>
        ) : (
          <ul className="w2-list-reset w2-collection-grid" aria-label="Your collections">
            {filteredCollections.map((collection) => {
              const realIndex = collections.findIndex((item) => item.id === collection.id);
              const isDragging = dragCollectionId === collection.id;
              const isEditing = editingId === collection.id;
              return (
                <li
                  key={collection.id}
                  className={`w2-card w2-collection${isDragging ? ' is-dragging' : ''}${isEditing ? ' is-editing' : ''}`}
                  draggable={!searching}
                  onDragStart={(event) => {
                    if (searching) return;
                    event.dataTransfer.setData('text/plain', collection.id);
                    event.dataTransfer.effectAllowed = 'move';
                    setDragCollectionId(collection.id);
                  }}
                  onDragEnd={() => setDragCollectionId(null)}
                  onDragOver={(event) => {
                    if (searching) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!searching && dragCollectionId && dragCollectionId !== collection.id) {
                      onReorder(dragCollectionId, collection.id);
                    }
                    setDragCollectionId(null);
                  }}
                >
                  <div className="w2-collection-head">
                    <div className="w2-collection-title-row">
                      {!searching && (
                        <span className="w2-drag w2-drag--handle" title="Drag to reorder" aria-hidden="true">
                          <GripVertical className="w2-ico" />
                        </span>
                      )}
                      <h3 className="w2-collection-name">{collection.name}</h3>
                      <span className="w2-count">{collection.toolSlugs.length} tools</span>
                    </div>
                    <p className="w2-collection-desc">{collection.description}</p>
                  </div>

                  <div className="w2-chips">
                    {collection.toolSlugs.map((slug) => (
                      <button
                        key={slug}
                        type="button"
                        className="w2-chip w2-chip--tool"
                        onClick={() => navigate(`/tools/${slug}`)}
                        title={`Open ${toolName(slug)}`}
                      >
                        {toolName(slug)}
                      </button>
                    ))}
                  </div>

                  {confirmDeleteId === collection.id ? (
                    <div className="w2-confirm w2-confirm--card" role="group" aria-label={`Confirm deleting ${collection.name}`}>
                      <span>Delete “{collection.name}”?</span>
                      <button
                        type="button"
                        className="w2-btn w2-btn--danger w2-btn--sm"
                        onClick={() => {
                          onDelete(collection.id);
                          setConfirmDeleteId(null);
                          if (editingId === collection.id) resetForm();
                        }}
                      >
                        Delete
                      </button>
                      <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm" onClick={() => setConfirmDeleteId(null)}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <div className="w2-collection-actions">
                      <button type="button" className="w2-btn w2-btn--soft w2-btn--sm" onClick={() => startEdit(collection)}>
                        <Edit3 className="w2-ico" aria-hidden="true" /> Edit
                      </button>
                      <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm" onClick={() => onDuplicate(collection.id)}>
                        <Copy className="w2-ico" aria-hidden="true" /> Duplicate
                      </button>
                      <button
                        type="button"
                        className="w2-btn w2-btn--ghost w2-btn--sm w2-btn--danger-text"
                        onClick={() => setConfirmDeleteId(collection.id)}
                      >
                        <Trash2 className="w2-ico" aria-hidden="true" /> Delete
                      </button>
                      {!searching && (
                        <span className="w2-collection-move">
                          <button
                            type="button"
                            className="w2-iconbtn w2-iconbtn--sm"
                            onClick={() => onMove(collection.id, -1)}
                            disabled={realIndex <= 0}
                            aria-label={`Move ${collection.name} earlier`}
                            title="Move earlier"
                          >
                            <ArrowUp className="w2-ico" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="w2-iconbtn w2-iconbtn--sm"
                            onClick={() => onMove(collection.id, 1)}
                            disabled={realIndex === -1 || realIndex >= collections.length - 1}
                            aria-label={`Move ${collection.name} later`}
                            title="Move later"
                          >
                            <ArrowDown className="w2-ico" aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!searching && collections.length > 1 && (
          <p className="w2-muted-note w2-hint-line">
            Tip: drag a collection card onto another to reorder your list. Collection order is saved on this device.
            {editingCollection ? ` Editing “${editingCollection.name}”.` : ''}
          </p>
        )}
      </div>
    </div>
  );
};
