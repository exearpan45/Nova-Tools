import React, { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { Check, Copy, Download, Eye, Pencil } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { renderMarkdown } from '../utils/markdown';
import { noteStats } from './workspaceModel';

export interface NotesPanelProps {
  note: string;
  onChange: (text: string) => void;
}

export const NotesPanel: React.FC<NotesPanelProps> = ({ note, onChange }) => {
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const stats = useMemo(() => noteStats(note), [note]);
  const previewHtml = useMemo(() => {
    if (!note.trim()) return '';
    try {
      return DOMPurify.sanitize(renderMarkdown(note));
    } catch {
      return '';
    }
  }, [note]);

  const handleCopy = () => {
    copyToClipboard(note);
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleExport = () => {
    if (!note.trim()) return;
    const blob = new Blob([note], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `nova-notes-${new Date().toISOString().slice(0, 10)}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="w2-card w2-notes" aria-label="Workspace note">
      <div className="w2-notes-bar">
        <div className="w2-notes-tabs" role="tablist" aria-label="Note view">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'write'}
            className={`w2-seg-btn${mode === 'write' ? ' is-active' : ''}`}
            onClick={() => setMode('write')}
          >
            <Pencil className="w2-ico" aria-hidden="true" /> Write
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            className={`w2-seg-btn${mode === 'preview' ? ' is-active' : ''}`}
            onClick={() => setMode('preview')}
          >
            <Eye className="w2-ico" aria-hidden="true" /> Preview
          </button>
        </div>
        <div className="w2-toolbar-actions">
          <button
            type="button"
            className="w2-btn w2-btn--ghost w2-btn--sm"
            onClick={handleCopy}
            disabled={!note}
          >
            {copied ? <Check className="w2-ico" aria-hidden="true" /> : <Copy className="w2-ico" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            className="w2-btn w2-btn--primary w2-btn--sm"
            onClick={handleExport}
            disabled={!note.trim()}
          >
            <Download className="w2-ico" aria-hidden="true" /> Export .md
          </button>
        </div>
      </div>

      {mode === 'write' ? (
        <textarea
          value={note}
          onChange={(event) => onChange(event.target.value)}
          placeholder={'Start writing…\n\nMarkdown works here: # headings, **bold**, *italic*, lists, > quotes and `code`.'}
          aria-label="Workspace note"
          className="w2-notes-area"
          spellCheck
        />
      ) : (
        <div className="w2-notes-preview" role="tabpanel" aria-label="Markdown preview">
          {previewHtml ? (
            <div className="w2-prose" dangerouslySetInnerHTML={{ __html: previewHtml }} />
          ) : (
            <p className="w2-picked-empty">Nothing to preview yet. Switch to Write and add some text.</p>
          )}
        </div>
      )}

      <div className="w2-notes-foot">
        <span className="w2-saved"><span className="w2-saved-dot" aria-hidden="true" /> Saved automatically on this device</span>
        <span className="w2-muted-note">
          {stats.words} {stats.words === 1 ? 'word' : 'words'} · {stats.characters} {stats.characters === 1 ? 'character' : 'characters'} · {stats.lines} {stats.lines === 1 ? 'line' : 'lines'}
          {stats.words > 0 ? ` · ~${stats.readingMinutes} min read` : ''}
        </span>
      </div>
    </section>
  );
};
