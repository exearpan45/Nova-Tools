import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, X, ArrowRight, Sparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { useToast } from '../context/ToastContext';
import { formatAcceptedTypes, handoffFilesToTool } from '../utils/fileHandoff';

function hasDraggedFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types || []).includes('Files');
}

export const SmartDropZone: React.FC = () => {
  const { navigate, currentPath, smartDropFile, setSmartDropFile } = useNova();
  const { showToast } = useToast();
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const handoffTimer = useRef<number | null>(null);
  const toolRoute = currentPath.split(/[?#]/, 1)[0].startsWith('/tools/');

  const stopHandoffWait = () => {
    if (handoffTimer.current !== null) {
      window.clearInterval(handoffTimer.current);
      handoffTimer.current = null;
    }
  };

  useEffect(() => stopHandoffWait, []);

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

      setSmartDropFile(files[0]);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [toolRoute, setSmartDropFile, showToast]);

  // Close the suggestion dialog with Escape.
  useEffect(() => {
    if (!smartDropFile) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSmartDropFile(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [smartDropFile, setSmartDropFile]);

  // Suggest tools based on the dropped file's extension and MIME type.
  const suggestions = useMemo(() => {
    if (!smartDropFile) return [];
    const name = smartDropFile.name.toLowerCase();
    const type = smartDropFile.type;

    if (type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif)$/.test(name)) {
      const supportsImageToPdf = type === 'image/jpeg' || type === 'image/png' || /\.(jpe?g|png)$/.test(name);
      return [
        { name: 'Compress Image', slug: 'image-compressor', desc: 'Reduce file size with an adjustable quality setting' },
        { name: 'Resize Image', slug: 'image-resizer', desc: 'Change pixel dimensions or scale' },
        ...(supportsImageToPdf ? [{ name: 'Convert Images to PDF', slug: 'jpg-to-pdf', desc: 'Place supported JPG and PNG images in a PDF' }] : []),
        { name: 'Check File Size', slug: 'file-size-checker', desc: 'Inspect exact bytes and file metadata' },
        { name: 'Calculate File Hash', slug: 'file-hash-checker', desc: 'Create a checksum to compare file integrity' },
      ];
    }

    if (type === 'application/pdf' || name.endsWith('.pdf')) {
      return [
        { name: 'Merge PDFs', slug: 'pdf-merger', desc: 'Combine multiple PDF documents' },
        { name: 'Split PDF', slug: 'pdf-splitter', desc: 'Split a document into smaller files' },
        { name: 'Extract Pages', slug: 'pdf-page-extractor', desc: 'Save selected pages by page number or range' },
        { name: 'Rotate Pages', slug: 'pdf-page-rotator', desc: 'Rotate PDF pages by a selected angle' },
        { name: 'Delete a Page', slug: 'pdf-page-deleter', desc: 'Remove a page and save the remaining document' },
      ];
    }

    if (name.endsWith('.json') || type === 'application/json') {
      return [
        { name: 'Format & Beautify JSON', slug: 'json-formatter', desc: 'Pretty print with indentation' },
        { name: 'Minify JSON Payload', slug: 'json-minifier', desc: 'Remove whitespace for APIs' },
        { name: 'Convert JSON to CSV', slug: 'json-to-csv', desc: 'Export tabular spreadsheet' },
        { name: 'Validate JSON Syntax', slug: 'json-validator', desc: 'Detect exact error line numbers' },
      ];
    }

    if (name.endsWith('.csv') || type.includes('csv')) {
      return [
        { name: 'View CSV Data', slug: 'csv-viewer', desc: 'Inspect rows and columns in a table' },
        { name: 'Convert CSV to JSON', slug: 'csv-to-json', desc: 'Convert tabular rows into structured JSON' },
        { name: 'Inspect File Size', slug: 'file-size-checker', desc: 'Check the exact file size and metadata' },
      ];
    }

    return [
      { name: 'File Hash & Checksum', slug: 'file-hash-checker', desc: 'Calculate SHA-256 / SHA-1 checksum' },
      { name: 'File Size & Speed Checker', slug: 'file-size-checker', desc: 'Calculate byte size and transfer speeds' },
      { name: 'Detect True File Type', slug: 'file-type-detector', desc: 'Inspect magic bytes signature' },
    ];
  }, [smartDropFile]);

  const deliverFileToTool = (file: File) => {
    stopHandoffWait();
    let attempts = 0;
    handoffTimer.current = window.setInterval(() => {
      attempts += 1;
      const workspace = document.querySelector('[data-tool-slug]') as HTMLElement | null;
      const input = workspace?.querySelector<HTMLInputElement>('input[type="file"]');
      if (workspace && input) {
        stopHandoffWait();
        const result = handoffFilesToTool(workspace, [file]);
        if (result.noFileInput) {
          showToast('This tool does not take file uploads. Copy the file contents into the input instead.', 'error');
        } else if (result.assigned === 0) {
          showToast(`This tool does not accept “${file.name}”. Accepted: ${formatAcceptedTypes(input.accept || '')}.`, 'error');
        }
        return;
      }
      if (attempts >= 60) {
        stopHandoffWait();
        showToast('The tool opened, but its file input did not become ready. Choose the file with the upload button.', 'info');
      }
    }, 120);
  };

  const openToolWithFile = (slug: string) => {
    const file = smartDropFile;
    setSmartDropFile(null);
    navigate(`/tools/${slug}`);
    if (file) deliverFileToTool(file);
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

      {/* Suggested Actions Modal when a file is dropped outside a tool */}
      {smartDropFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
          onClick={(event) => { if (event.target === event.currentTarget) setSmartDropFile(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="smart-drop-title"
            className="w-full max-w-lg space-y-6 overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 font-bold text-cyan-600 dark:text-cyan-400">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="smart-drop-title" className="max-w-[280px] truncate text-base font-bold text-slate-900 dark:text-white">
                    {smartDropFile.name}
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {(smartDropFile.size / 1024).toFixed(1)} KB · {smartDropFile.type || 'Custom file'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSmartDropFile(null)}
                aria-label="Close file suggestions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Suggested Actions for this File
              </span>
              <div className="space-y-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => openToolWithFile(s.slug)}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-cyan-500/5 transition-all text-left group"
                  >
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors block">
                        {s.name}
                      </span>
                      <span className="text-[11px] text-slate-400">{s.desc}</span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-500 transition-transform group-hover:translate-x-1" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
