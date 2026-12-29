import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, X, ArrowRight, Sparkles, Loader2, ShieldAlert, FileSearch } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { useToast } from '../context/ToastContext';
import { formatAcceptedTypes, handoffFilesToTool } from '../utils/fileHandoff';
import {
  buildDropSuggestions,
  describeDetectionBasis,
  detectDroppedFiles,
  type DroppedFileDetection,
} from '../utils/dropRouting';

function hasDraggedFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types || []).includes('Files');
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Visible suggestions before the "Show all" toggle (keeps the dialog compact on phones). */
const VISIBLE_SUGGESTIONS = 6;

export const SmartDropZone: React.FC = () => {
  const { navigate, currentPath, smartDropFiles, setSmartDropFiles } = useNova();
  const { showToast } = useToast();
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const [detections, setDetections] = useState<DroppedFileDetection[] | null>(null);
  const [detecting, setDetecting] = useState<boolean>(false);
  const [showAll, setShowAll] = useState<boolean>(false);
  const handoffTimer = useRef<number | null>(null);
  const toolRoute = currentPath.split(/[?#]/, 1)[0].startsWith('/tools/');
  const open = smartDropFiles.length > 0;

  const stopHandoffWait = () => {
    if (handoffTimer.current !== null) {
      window.clearInterval(handoffTimer.current);
      handoffTimer.current = null;
    }
  };

  useEffect(() => stopHandoffWait, []);

  // Inspect dropped files once per drop: each file's first 512 bytes are read
  // a single time, and a newer drop (or closing the dialog) cancels stale work.
  useEffect(() => {
    setDetections(null);
    setShowAll(false);
    if (smartDropFiles.length === 0) {
      setDetecting(false);
      return undefined;
    }
    let cancelled = false;
    setDetecting(true);
    detectDroppedFiles(smartDropFiles)
      .then((result) => {
        if (cancelled) return;
        setDetections(result);
        setDetecting(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setDetections(smartDropFiles.map((file) => ({
          kind: 'unknown' as const,
          isPdf: false,
          label: 'Unknown file (from the file name or browser type)',
          basis: 'error' as const,
          detectedMime: '',
          browserMime: (file.type || '').toLowerCase(),
          extension: '',
          mismatch: [],
          error: error instanceof Error && error.message ? error.message : 'Inspection failed.',
          inspection: null,
        })));
        setDetecting(false);
      });
    return () => { cancelled = true; };
  }, [smartDropFiles]);

  useEffect(() => {
    const handleDragOver = (event: DragEvent) => {
      if (!hasDraggedFiles(event) || event.defaultPrevented) return;
      if (toolRoute) {
        const workspace = document.querySelector('[data-tool-slug]');
        if (!workspace?.querySelector('input[type="file"]')) return;
      }
      event.preventDefault();
      setIsDragActive(true);
    };

    const handleDragLeave = (event: DragEvent) => {
      event.preventDefault();
      if (event.relatedTarget === null) setIsDragActive(false);
    };

    const handleDrop = (event: DragEvent) => {
      // A tool with its own drop handler has already processed the drop.
      if (event.defaultPrevented) return;
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      setIsDragActive(false);
      const files = Array.from(event.dataTransfer?.files || []);
      if (files.length === 0) return;

      if (toolRoute) {
        const workspace = document.querySelector('[data-tool-slug]') as HTMLElement | null;
        if (workspace) {
          const result = handoffFilesToTool(workspace, files);
          if (result.noFileInput) {
            showToast('This tool does not take file uploads. Type or paste your input instead.', 'error');
          } else if (result.assigned === 0) {
            const input = workspace.querySelector<HTMLInputElement>('input[type="file"]');
            showToast(`This tool does not accept ${result.skipped.slice(0, 2).join(', ')}. Accepted: ${formatAcceptedTypes(input?.accept || '')}.`, 'error');
          } else if (result.skipped.length > 0) {
            showToast(`Loaded ${result.assigned} file(s). Skipped ${result.skipped.slice(0, 2).join(', ')}: file type not accepted.`, 'info');
          }
          if (result.assigned > 0) {
            const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            workspace.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          }
          return;
        }
      }

      setSmartDropFiles(files);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [toolRoute, setSmartDropFiles, showToast]);

  // Close the suggestion dialog with Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { stopHandoffWait(); setSmartDropFiles([]); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setSmartDropFiles]);

  const closeDialog = () => {
    stopHandoffWait();
    setSmartDropFiles([]);
  };

  const primary = detections?.[0] || null;
  const suggestions = useMemo(
    () => (detections ? buildDropSuggestions(detections, smartDropFiles) : []),
    [detections, smartDropFiles],
  );
  const firstFile = smartDropFiles[0];
  const totalBytes = smartDropFiles.reduce((sum, file) => sum + file.size, 0);
  const multi = smartDropFiles.length > 1;
  const visibleSuggestions = showAll ? suggestions : suggestions.slice(0, VISIBLE_SUGGESTIONS);

  /**
   * When a mis-named file really is a PDF (for example a PDF saved as
   * "scan.png"), PDF tools would reject it by extension. Hand them a renamed
   * copy with the same bytes and MIME type; the original file is untouched.
   */
  const filesForTool = (slug: string): File[] => {
    const pdfTool = slug.startsWith('pdf-');
    return smartDropFiles.map((file, index) => {
      const detection = detections?.[index];
      if (pdfTool && detection?.isPdf && !/\.pdf$/i.test(file.name)) {
        const base = file.name.replace(/\.[^./\\]+$/, '') || 'document';
        try {
          return new File([file], `${base}.pdf`, { type: 'application/pdf', lastModified: file.lastModified });
        } catch {
          return file;
        }
      }
      return file;
    });
  };

  const deliverFilesToTool = (files: File[], slug: string) => {
    stopHandoffWait();
    let attempts = 0;
    handoffTimer.current = window.setInterval(() => {
      attempts += 1;
      const workspace = document.querySelector('[data-tool-slug]') as HTMLElement | null;
      const input = workspace?.querySelector<HTMLInputElement>('input[type="file"]');
      if (workspace && input) {
        stopHandoffWait();
        const result = handoffFilesToTool(workspace, files);
        if (result.noFileInput) {
          showToast('This tool does not take file uploads. Copy the file contents into the input instead.', 'error');
        } else if (result.assigned === 0) {
          showToast(`This tool does not accept “${files[0].name}”. Accepted: ${formatAcceptedTypes(input.accept || '')}.`, 'error');
        } else if (result.skipped.length > 0) {
          showToast(`Loaded ${result.assigned} of ${files.length} file(s). ${result.skipped.length} skipped: not accepted by ${slug.replace(/-/g, ' ')}.`, 'info');
        }
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        workspace.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      if (attempts >= 60) {
        stopHandoffWait();
        showToast('The tool opened, but its file input did not become ready. Choose the file with the upload button.', 'info');
      }
    }, 120);
  };

  const openToolWithFile = (slug: string) => {
    if (!open) return;
    const files = filesForTool(slug);
    stopHandoffWait();
    setSmartDropFiles([]);
    navigate(`/tools/${slug}`);
    deliverFilesToTool(files, slug);
  };

  return (
    <>
      {/* Full-screen Drag Overlay */}
      {isDragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center border-4 border-dashed border-cyan-400 bg-cyan-950/80 p-6 backdrop-blur-sm">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-cyan-500/20 text-cyan-400">
            <Upload className="h-10 w-10" aria-hidden="true" />
          </div>
          <h2 className="mb-2 text-2xl font-black text-white">
            {toolRoute ? 'Drop file into this tool' : 'Drop file into NOVA Tools'}
          </h2>
          <p className="text-sm text-cyan-200">
            {toolRoute ? 'Loads into the open tool — files stay in your browser' : 'Instant client-side detection & tool suggestions'}
          </p>
        </div>
      )}

      {/* Suggested Actions Modal when files are dropped outside a tool */}
      {open && firstFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-md sm:p-4"
          onClick={(event) => { if (event.target === event.currentTarget) closeDialog(); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="smart-drop-title"
            data-smart-drop
            data-detecting={detecting ? 'true' : 'false'}
            data-kind={primary?.kind || ''}
            data-is-pdf={primary?.isPdf ? 'true' : 'false'}
            data-basis={primary?.basis || ''}
            data-mismatch-count={primary?.mismatch.length ?? 0}
            data-suggestion-slugs={suggestions.map((item) => item.slug).join(',')}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-6 sm:pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 font-bold text-cyan-600 dark:text-cyan-400">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 id="smart-drop-title" className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {multi ? `${smartDropFiles.length} files dropped` : firstFile.name}
                  </h3>
                  <span className="block truncate font-mono text-xs text-slate-400">
                    {multi ? `${formatBytes(totalBytes)} total · ${firstFile.name} + ${smartDropFiles.length - 1} more` : `${formatBytes(firstFile.size)} · ${firstFile.type || 'No browser type'}`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDialog}
                aria-label="Close file suggestions"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6 sm:pt-4">
              {/* Detected type — separate from the suggested actions below */}
              <section aria-label="Detected file type" className="space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Detected file
                </span>
                {detecting || !primary ? (
                  <div role="status" className="flex items-center gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-cyan-500" aria-hidden="true" />
                    <span>Checking the file signature…</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div
                      data-detected-label
                      className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <FileSearch className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" aria-hidden="true" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{primary.label}</p>
                        <p data-detection-basis className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                          {describeDetectionBasis(primary)}
                        </p>
                        {!primary.error && primary.browserMime && (
                          <p className="text-[11px] text-slate-400">Browser type: {primary.browserMime}</p>
                        )}
                      </div>
                    </div>
                    {(primary.mismatch.length > 0 || primary.error) && (
                      <div
                        role="alert"
                        data-detection-warning
                        className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300"
                      >
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="space-y-1">
                          {primary.mismatch.map((warning) => <p key={warning}>{warning}</p>)}
                          {primary.error && (
                            <p data-detection-error>The header check failed ({primary.error}). Suggestions below use the file name and browser type, not the content.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Suggested actions — shown once detection finishes; every suggestion opens a real tool */}
              <section aria-label="Suggested actions" className="space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Suggested actions{primary ? ` for ${primary.kind === 'unknown' ? 'this file' : primary.label.replace(/ \(.*\)$/, '').toLowerCase()}` : ''}
                </span>
                {detecting || !primary ? (
                  <div className="space-y-1.5" aria-hidden="true">
                    {[0, 1, 2].map((row) => (
                      <div key={row} className="h-[58px] animate-pulse rounded-xl border border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/50" />
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {visibleSuggestions.map((s) => (
                        <button
                          key={s.slug}
                          type="button"
                          data-suggestion={s.slug}
                          onClick={() => openToolWithFile(s.slug)}
                          className="group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition-all hover:border-cyan-500/60 hover:bg-cyan-500/5 dark:border-slate-800 dark:bg-slate-900/60"
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-slate-900 transition-colors group-hover:text-cyan-500 dark:text-white">
                              {s.name}
                            </span>
                            <span className="block text-[11px] leading-snug text-slate-400">{s.desc}</span>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-cyan-500" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                    {suggestions.length > VISIBLE_SUGGESTIONS && (
                      <button
                        type="button"
                        data-action="toggle-suggestions"
                        onClick={() => setShowAll((value) => !value)}
                        className="w-full rounded-lg px-2 py-1.5 text-[11px] font-semibold text-cyan-600 hover:bg-cyan-500/5 dark:text-cyan-400"
                      >
                        {showAll ? 'Show fewer tools' : `Show all ${suggestions.length} tools`}
                      </button>
                    )}
                  </>
                )}
              </section>

              <p className="text-[10px] leading-relaxed text-slate-400">
                Files stay in your browser. The type is read from the file’s first bytes; a detected format is not a safety verdict.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
