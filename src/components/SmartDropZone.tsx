import React, { useState, useEffect, useRef } from 'react';
import { Upload, X, ArrowRight, Sparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { filterFilesForAccept } from '../utils/fileDrop';

function dispatchFilesToActiveTool(files: File[]): boolean {
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>('main input[type="file"]:not(:disabled)'),
  );

  let selectedInput: HTMLInputElement | undefined;
  let acceptedFiles: File[] = [];

  for (const input of inputs) {
    if (!input.accept.trim()) continue;
    const matches = filterFilesForAccept(files, input.accept);
    if (matches.length > 0) {
      selectedInput = input;
      acceptedFiles = matches;
      break;
    }
  }

  if (!selectedInput && inputs.length === 1 && !inputs[0].accept.trim()) {
    selectedInput = inputs[0];
    acceptedFiles = files;
  }

  if (!selectedInput || acceptedFiles.length === 0) return false;

  try {
    const transfer = new DataTransfer();
    const filesToAssign = selectedInput.multiple ? acceptedFiles : acceptedFiles.slice(0, 1);
    filesToAssign.forEach((file) => transfer.items.add(file));
    selectedInput.files = transfer.files;
    selectedInput.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  } catch (error) {
    console.error('[NOVA] Could not route dropped files to the active tool.', error);
    return false;
  }
}

export const SmartDropZone: React.FC = () => {
  const { navigate, currentPath, smartDropFile, setSmartDropFile } = useNova();
  const pendingFileRef = useRef<File | null>(null);
  const [isDragActive, setIsDragActive] = useState<boolean>(false);

  useEffect(() => {
    const handleDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      setIsDragActive(true);
    };

    const handleDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) setIsDragActive(false);
    };

    const handleDrop = (event: DragEvent) => {
      setIsDragActive(false);
      const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
      if (droppedFiles.length === 0) return;

      // Let a drop directly on a native file input follow the browser's normal
      // file-input path. Intercept drops elsewhere so the active tool can use
      // its existing React onChange handler.
      const target = event.target;
      if (target instanceof Element && target.closest('input[type="file"]')) return;

      event.preventDefault();

      if (dispatchFilesToActiveTool(droppedFiles)) {
        setSmartDropFile(null);
        return;
      }

      // On non-tool pages, keep the existing file-to-tool suggestion experience.
      setSmartDropFile(droppedFiles[0]);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [setSmartDropFile]);

  // A file dropped on the global landing overlay is kept while the selected
  // tool's lazy-loaded module mounts, then delivered to its native file input.
  useEffect(() => {
    const file = pendingFileRef.current;
    const routePath = currentPath.split(/[?#]/, 1)[0];
    if (!file || !routePath.startsWith('/tools/')) return;

    let attempts = 0;
    const interval = window.setInterval(() => {
      if (dispatchFilesToActiveTool([file])) {
        pendingFileRef.current = null;
        window.clearInterval(interval);
        return;
      }

      attempts += 1;
      if (attempts >= 50) {
        pendingFileRef.current = null;
        setSmartDropFile(file);
        window.clearInterval(interval);
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [currentPath, setSmartDropFile]);

  const suggestions = React.useMemo(() => {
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

  const openToolWithFile = (slug: string) => {
    pendingFileRef.current = smartDropFile;
    setSmartDropFile(null);
    navigate(`/tools/${slug}`);
  };

  return (
    <>
      {isDragActive && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center border-4 border-dashed border-cyan-400 bg-cyan-950/80 p-6 text-center backdrop-blur-md pointer-events-none animate-pulse">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-cyan-500/20 text-cyan-400">
            <Upload className="h-10 w-10 animate-bounce" />
          </div>
          <h2 className="mb-2 text-2xl font-black text-white">Drop files into NOVA Tools</h2>
          <p className="text-sm text-cyan-200">Files are routed to the active tool when it supports uploads.</p>
        </div>
      )}

      {smartDropFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
          <div className="w-full max-w-lg space-y-6 overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 font-bold text-cyan-600 dark:text-cyan-400">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="max-w-[280px] truncate text-base font-bold text-slate-900 dark:text-white">{smartDropFile.name}</h3>
                  <span className="text-xs font-mono text-slate-400">
                    {(smartDropFile.size / 1024).toFixed(1)} KB · {smartDropFile.type || 'Custom file'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSmartDropFile(null)}
                aria-label="Close file suggestions"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">Suggested actions for this file</span>
              <div className="space-y-1.5">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.slug}
                    type="button"
                    onClick={() => openToolWithFile(suggestion.slug)}
                    className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition-all hover:border-cyan-500/60 hover:bg-cyan-500/5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <span>
                      <span className="block text-xs font-bold text-slate-900 transition-colors group-hover:text-cyan-500 dark:text-white">{suggestion.name}</span>
                      <span className="text-[11px] text-slate-400">{suggestion.desc}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition-all group-hover:translate-x-1 group-hover:text-cyan-500" />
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
