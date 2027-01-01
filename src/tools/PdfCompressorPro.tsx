import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Download, FileText, FolderArchive,
  Gauge, Image as ImageIcon, Info, Layers, Lock, RefreshCw, RotateCcw, ScanLine, Settings2, ShieldCheck,
  Sparkles, Trash2, Upload, X, XCircle, Zap, Minimize2, SlidersHorizontal, Eye,
} from 'lucide-react';
import { ProcessingProgress } from '../components/ProcessingProgress';
import {
  COMPRESSION_MODES, COMPRESSION_STAGES, DEFAULT_COMPRESSOR_SETTINGS, MAX_BATCH_FILES, MAX_PDF_BYTES,
  MAX_RASTER_PAGES, MODE_SETTINGS, TARGET_PRESETS, assessTarget, buildStrategyLadder, estimateOutputSize,
  formatBytes, normalizeSettings, targetBytesFromInput, uniqueArchiveName, buildZipStore,
  type CompressionMode, type CompressionOutcome, type CompressionProgress, type CompressionSettings,
  type PdfAnalysis, type PdfSizeUnit, type RasterTone,
} from '../utils/pdfCompressorModel';
import {
  CompressionCancelledError, analyzePdfBytes, renderPagePreview, runPdfBatch,
  type BatchFileState, type PagePreview, type CompressionResult,
} from '../utils/pdfCompressorEngine';

const MODE_ICONS: Record<CompressionMode, React.ReactNode> = {
  'maximum-quality': <ShieldCheck />,
  recommended: <Sparkles />,
  balanced: <SlidersHorizontal />,
  high: <Zap />,
  extreme: <Minimize2 />,
  custom: <Settings2 />,
};

type AnalysisSlot = 'loading' | PdfAnalysis | { error: string };

interface FileEntry {
  id: string;
  file: File;
}

const isAnalysis = (slot: AnalysisSlot | undefined): slot is PdfAnalysis =>
  Boolean(slot) && typeof slot === 'object' && 'pageCount' in (slot as PdfAnalysis);

function statusBadge(outcome: CompressionOutcome, hasTarget: boolean) {
  if (outcome.status === 'target-met') return { tone: 'success', label: 'Target achieved', icon: <CheckCircle2 /> };
  if (outcome.status === 'partial') {
    return hasTarget
      ? { tone: 'warning', label: 'Partial success', icon: <AlertTriangle /> }
      : { tone: 'success', label: 'Compressed', icon: <CheckCircle2 /> };
  }
  if (outcome.status === 'not-achievable') return { tone: 'danger', label: 'Target not achievable', icon: <XCircle /> };
  return { tone: 'neutral', label: hasTarget && outcome.targetReached ? 'Already under target' : 'Already optimized', icon: <Info /> };
}

/** Render a real head-to-head page preview: original on the left, compressed on the right. */
const QualityCompare: React.FC<{
  fileIndex: number;
  originalName: string;
  pageCount: number;
  originalBytes: Uint8Array;
  compressedBytes: Uint8Array;
  originalLabel: string;
  compressedLabel: string;
}> = ({ originalName, pageCount, originalBytes, compressedBytes, originalLabel, compressedLabel }) => {
  const [page, setPage] = useState(1);
  const [original, setOriginal] = useState<PagePreview | null>(null);
  const [compressed, setCompressed] = useState<PagePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    Promise.all([renderPagePreview(originalBytes, page), renderPagePreview(compressedBytes, page)])
      .then(([a, b]) => {
        if (requestId.current !== id) return;
        setOriginal(a);
        setCompressed(b);
      })
      .catch((err) => {
        if (requestId.current !== id) return;
        setError((err as Error)?.message || 'Previews could not be rendered in this browser.');
      })
      .finally(() => {
        if (requestId.current === id) setLoading(false);
      });
  }, [page, originalBytes, compressedBytes]);

  const safePage = Math.min(Math.max(1, page), Math.max(1, pageCount));
  return (
    <div className="pc2-compare">
      <div className="pc2-compare-controls">
        <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage <= 1 || loading} aria-label="Previous page preview">
          <ArrowLeft /> Previous page
        </button>
        <span className="pc2-compare-page">Page {safePage} of {pageCount}</span>
        <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={() => setPage(Math.min(pageCount, safePage + 1))} disabled={safePage >= pageCount || loading} aria-label="Next page preview">
          Next page <ArrowRight />
        </button>
        {loading && <span className="pc2-target-note">Rendering page {safePage}…</span>}
      </div>
      {error ? (
        <p className="pc2-compare-note">{error} Download the result to inspect it in your PDF viewer.</p>
      ) : (
        <div className="pc2-compare-grid">
          <div className="pc2-compare-pane">
            <div className="pc2-compare-label">Original <span>{originalLabel}</span></div>
            <div className="pc2-compare-frame">
              {loading || !original ? <span className="pc2-compare-empty">Rendering original page…</span> : <img src={original.dataUrl} alt={`Original ${originalName}, page ${safePage}`} />}
            </div>
          </div>
          <div className="pc2-compare-pane">
            <div className="pc2-compare-label">Compressed <span>{compressedLabel}</span></div>
            <div className="pc2-compare-frame">
              {loading || !compressed ? <span className="pc2-compare-empty">Rendering compressed page…</span> : <img src={compressed.dataUrl} alt={`Compressed ${originalName}, page ${safePage}`} />}
            </div>
          </div>
        </div>
      )}
      <p className="pc2-compare-note">
        Both pages are rendered live by the same PDF renderer at the same width, so differences you see come from compression only.
        Check small text, thin lines and photos on the page that matters most to you before downloading.
      </p>
    </div>
  );
};

export const PdfCompressorPro: React.FC = () => {
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, AnalysisSlot>>({});
  const [analysisTab, setAnalysisTab] = useState<string | null>(null);
  const [settings, setSettings] = useState<CompressionSettings>(() => ({ ...DEFAULT_COMPRESSOR_SETTINGS }));
  const [targetEnabled, setTargetEnabled] = useState(true);
  const [targetValue, setTargetValue] = useState('500');
  const [targetUnit, setTargetUnit] = useState<PdfSizeUnit>('KB');
  const [presetKey, setPresetKey] = useState('custom');
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [progress, setProgress] = useState<CompressionProgress | null>(null);
  const [runningIndex, setRunningIndex] = useState(0);
  const [runningCount, setRunningCount] = useState(0);
  const [batchStates, setBatchStates] = useState<BatchFileState[]>([]);
  const [resultUrls, setResultUrls] = useState<Record<number, string>>({});
  const [openCompare, setOpenCompare] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const originalBytesRef = useRef<Record<string, Uint8Array>>({});
  const resultBytesRef = useRef<Record<number, Uint8Array>>({});
  const urlsRef = useRef<string[]>([]);
  const entriesRef = useRef<FileEntry[]>([]);
  entriesRef.current = entries;

  useEffect(() => () => {
    abortRef.current?.abort();
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const revokeResultUrls = useCallback(() => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
    resultBytesRef.current = {};
    setResultUrls({});
  }, []);

  const targetBytes = targetEnabled ? targetBytesFromInput(Number(targetValue), targetUnit) : null;
  const targetInvalid = targetEnabled && targetBytes === null;
  const hasTarget = targetBytes !== null;

  const activeEntry = entries.find((entry) => entry.id === analysisTab) ?? entries[0] ?? null;
  const activeSlot = activeEntry ? analyses[activeEntry.id] : undefined;
  const activeAnalysis = isAnalysis(activeSlot) ? activeSlot : null;

  const ladder = useMemo(() => buildStrategyLadder(settings), [settings]);
  const estimate = useMemo(() => (activeAnalysis ? estimateOutputSize(activeAnalysis, settings) : null), [activeAnalysis, settings]);
  const assessment = useMemo(() => (activeAnalysis ? assessTarget(targetBytes, activeAnalysis, settings) : null), [activeAnalysis, targetBytes, settings]);

  /* ── File intake & analysis ───────────────────────────────────────────── */

  const analyzeEntry = useCallback(async (entry: FileEntry) => {
    setAnalyses((prev) => ({ ...prev, [entry.id]: 'loading' }));
    try {
      const bytes = new Uint8Array(await entry.file.arrayBuffer());
      originalBytesRef.current[entry.id] = bytes;
      const result = await analyzePdfBytes(bytes, entry.file.name, { detectText: true });
      setAnalyses((prev) => ({ ...prev, [entry.id]: result }));
    } catch (error) {
      const raw = (error as Error)?.message ?? '';
      let message = 'This file could not be read as a PDF. It may be damaged or incomplete.';
      if (/encrypt|password/i.test(raw)) message = 'This PDF is password-protected. Remove its password first — encrypted PDFs cannot be rewritten.';
      else if (/not a PDF|%PDF-|no pdf header/i.test(raw)) message = 'This file is not a PDF (it has no %PDF- header).';
      else if (/empty/i.test(raw)) message = 'This file is empty.';
      else if (/Cannot read|undefined|PDFDict|Expected instance|TypeError|is not a function/i.test(raw)) message = 'This file could not be read as a PDF. It may be damaged or incomplete.';
      else if (raw) message = raw;
      setAnalyses((prev) => ({ ...prev, [entry.id]: { error: message } }));
    }
  }, []);

  const handleFiles = useCallback((fileList: File[]) => {
    if (running) return;
    setUploadError(null);
    setFileNotice(null);
    if (fileList.length === 0) return;
    const existing = entriesRef.current;
    const seen = new Set(existing.map((entry) => `${entry.file.name}|${entry.file.size}|${entry.file.lastModified}`));
    const accepted: FileEntry[] = [];
    const problems: string[] = [];
    let duplicates = 0;
    let overLimit = 0;
    fileList.forEach((file) => {
      const looksPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      if (!looksPdf) {
        problems.push(`"${file.name}" is not a PDF file.`);
        return;
      }
      if (file.size <= 0) {
        problems.push(`"${file.name}" is empty.`);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        problems.push(`"${file.name}" is ${formatBytes(file.size)} — above the ${formatBytes(MAX_PDF_BYTES, 0)} browser limit.`);
        return;
      }
      const key = `${file.name}|${file.size}|${file.lastModified}`;
      if (seen.has(key)) {
        duplicates += 1;
        return;
      }
      if (existing.length + accepted.length >= MAX_BATCH_FILES) {
        overLimit += 1;
        return;
      }
      seen.add(key);
      accepted.push({ id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`, file });
    });
    if (problems.length > 0) setUploadError(problems.join(' '));
    const notices: string[] = [];
    if (duplicates > 0) notices.push(`${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped.`);
    if (overLimit > 0) notices.push(`Batch limit is ${MAX_BATCH_FILES} PDFs per run — ${overLimit} extra file${overLimit === 1 ? '' : 's'} not added.`);
    if (notices.length > 0) setFileNotice(notices.join(' '));
    if (accepted.length === 0) return;
    setEntries((prev) => [...prev, ...accepted]);
    setAnalysisTab((prev) => prev ?? accepted[0].id);
    setBatchStates([]);
    revokeResultUrls();
    setOpenCompare(null);
    accepted.forEach((entry) => { void analyzeEntry(entry); });
  }, [running, analyzeEntry, revokeResultUrls]);

  const removeEntry = (id: string) => {
    if (running) return;
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    setAnalyses((prev) => { const next = { ...prev }; delete next[id]; return next; });
    delete originalBytesRef.current[id];
    setBatchStates([]);
    revokeResultUrls();
    setOpenCompare(null);
    if (analysisTab === id) setAnalysisTab(null);
  };

  const clearAll = () => {
    if (running) return;
    abortRef.current?.abort();
    setEntries([]);
    setAnalyses({});
    setAnalysisTab(null);
    setBatchStates([]);
    setOpenCompare(null);
    setProgress(null);
    setRunError(null);
    setUploadError(null);
    setFileNotice(null);
    originalBytesRef.current = {};
    revokeResultUrls();
    if (inputRef.current) inputRef.current.value = '';
  };

  /* ── Settings ─────────────────────────────────────────────────────────── */

  const chooseMode = (mode: CompressionMode) => {
    if (running) return;
    if (mode === 'custom') {
      setSettings((prev) => ({ ...prev, mode: 'custom' }));
    } else {
      setSettings({ ...MODE_SETTINGS[mode] });
    }
  };

  const patchSettings = (patch: Partial<CompressionSettings>) => {
    if (running) return;
    // Any manual change leaves the preset behind and becomes an explicit Custom configuration.
    setSettings((prev) => normalizeSettings({ ...prev, ...patch, mode: 'custom' }));
  };

  const chooseTargetPreset = (label: string, value: number, unit: PdfSizeUnit) => {
    if (running) return;
    setTargetEnabled(true);
    setPresetKey(label);
    setTargetValue(String(value));
    setTargetUnit(unit);
  };

  /* ── Run ──────────────────────────────────────────────────────────────── */

  const runCompression = async () => {
    if (running || entries.length === 0) return;
    if (targetInvalid) {
      setRunError('Enter a target size between 8 KB and 500 MB, or switch the target off.');
      return;
    }
    const files = entries.map((entry) => entry.file);
    const controller = new AbortController();
    abortRef.current = controller;
    revokeResultUrls();
    setRunError(null);
    setBatchStates(files.map((file, index) => ({ fileIndex: index, fileName: file.name, status: 'queued' })));
    setRunning(true);
    setCancelling(false);
    setRunningCount(files.length);
    setRunningIndex(0);
    setOpenCompare(null);
    setProgress({ stage: 'loading', ratio: null, detail: `Preparing ${files.length} file${files.length === 1 ? '' : 's'}`, pass: `File 1 of ${files.length}` });

    try {
      const finalStates = await runPdfBatch(files, settings, {
        targetBytes,
        signal: controller.signal,
        onFileUpdate: (index, state) => {
          setBatchStates((prev) => {
            const next = [...prev];
            next[index] = state;
            return next;
          });
        },
        onProgress: (index, p) => {
          setRunningIndex(index);
          setProgress({ ...p, pass: `${p.pass ? `${p.pass} · ` : ''}File ${index + 1} of ${files.length}` });
        },
      });
      const urls: Record<number, string> = {};
      finalStates.forEach((state) => {
        if (state.status === 'done' && state.result) {
          resultBytesRef.current[state.fileIndex] = state.result.bytes;
          const blob = new Blob([state.result.bytes as unknown as BlobPart], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          urlsRef.current.push(url);
          urls[state.fileIndex] = url;
        }
      });
      setResultUrls(urls);
      setBatchStates(finalStates);
      const firstDone = finalStates.find((state) => state.status === 'done');
      if (firstDone) setOpenCompare(firstDone.fileIndex);
    } catch (error) {
      if (error instanceof CompressionCancelledError) {
        setFileNotice('Compression was cancelled. Files already finished stay available.');
      } else {
        const raw = (error as Error)?.message ?? '';
        const safe = !raw || /Cannot read|undefined|PDFDict|Expected instance|TypeError|is not a function/i.test(raw)
          ? 'Compression failed unexpectedly. No files were changed and nothing was uploaded. Try again, or use a smaller batch.'
          : raw;
        setRunError(safe);
      }
    } finally {
      abortRef.current = null;
      setRunning(false);
      setCancelling(false);
    }
  };

  const cancelRun = () => {
    if (!abortRef.current) return;
    setCancelling(true);
    abortRef.current.abort();
  };

  const compressAnother = () => {
    clearAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const downloadAll = () => {
    const used = new Set<string>();
    const entriesForZip = batchStates
      .filter((state) => state.status === 'done' && resultBytesRef.current[state.fileIndex])
      .map((state) => ({
        name: uniqueArchiveName(state.result?.outputName ?? `${state.fileName}-compressed.pdf`, used),
        data: resultBytesRef.current[state.fileIndex],
      }));
    if (entriesForZip.length === 0) return;
    const archive = buildZipStore(entriesForZip);
    const blob = new Blob([archive as unknown as BlobPart], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'nova-compressed-pdfs.zip';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /* ── Derived result facts ─────────────────────────────────────────────── */

  const doneCount = batchStates.filter((state) => state.status === 'done').length;
  const failedCount = batchStates.filter((state) => state.status === 'error').length;
  const cancelledCount = batchStates.filter((state) => state.status === 'cancelled').length;
  const hasFinishedRun = !running && batchStates.length > 0 && batchStates.some((state) => state.status !== 'queued');
  const activeCompareState = openCompare !== null ? batchStates[openCompare] : undefined;
  const activeCompareEntry = openCompare !== null ? entries[openCompare] : undefined;
  const activeCompareResult: CompressionResult | undefined = activeCompareState?.result;
  const originalPreviewBytes = openCompare !== null && activeCompareEntry
    ? originalBytesRef.current[activeCompareEntry.id] ?? null
    : null;
  const compareAvailable = Boolean(
    activeCompareState?.status === 'done' && activeCompareResult && originalPreviewBytes &&
    activeCompareResult.outcome.keptOriginal === false && resultBytesRef.current[openCompare as number],
  );

  const settingDisabled = running;
  const imageControlsDisabled = settingDisabled || !settings.optimizeImages;
  const rasterControlsDisabled = settingDisabled || !settings.allowRasterize;

  /* ── Render ───────────────────────────────────────────────────────────── */

  return (
    <div className="pc2" data-pdf-compressor="2.0">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="pp-visually-hidden"
        aria-label="Choose PDF files"
        onChange={(event) => {
          handleFiles(Array.from(event.target.files || []));
          event.target.value = '';
        }}
      />

      <header className="pc2-head">
        <span className="pc2-eyebrow"><FileText width={13} height={13} /> PDF Compressor 2.0</span>
        <h2 className="pc2-title">Compress PDFs to the size you need.</h2>
        <p className="pc2-lede">
          Set a target file size, choose how far the compressor may go, and see the real result for every pass it tries.
          Text, page order and page sizes are checked before anything is offered for download.
        </p>
        <span className="pc2-privacy"><Lock /> Runs entirely in this browser tab. Your PDFs are never uploaded — NOVA Tools has no server-side file processing.</span>
      </header>

      {entries.length === 0 ? (
        <div
          className={`pc2-drop${dragging ? ' is-drag' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Add PDF files: choose files or drop them here"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFiles(Array.from(event.dataTransfer?.files || []));
          }}
        >
          <span className="pc2-drop-icon"><Upload /></span>
          <h3 className="pc2-drop-title">Drop PDF files here</h3>
          <p className="pc2-drop-text">Analyze first, then compress to a target size or simply to the smallest reliable file your settings allow.</p>
          <span className="pc2-drop-cta"><Upload /> Choose PDF files</span>
          <p className="pc2-drop-limit">PDF only · up to {MAX_BATCH_FILES} files per batch · {formatBytes(MAX_PDF_BYTES, 0)} per file · rasterization up to {MAX_RASTER_PAGES} pages</p>
        </div>
      ) : (
        <section className="pc2-card" aria-label="Loaded PDF files">
          <div className="pc2-card-head">
            <div>
              <h3 className="pc2-card-title"><Layers /> Loaded files <span className="pc2-badge">{entries.length} of {MAX_BATCH_FILES}</span></h3>
              <p className="pc2-card-sub">Files stay in this tab's memory only. Remove or replace them any time before compressing.</p>
            </div>
            <div className="pc2-file-actions" style={{ marginTop: 0 }}>
              <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={() => inputRef.current?.click()} disabled={running || entries.length >= MAX_BATCH_FILES}>
                <Upload /> Add more
              </button>
              <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={clearAll} disabled={running}>
                <Trash2 /> Clear all
              </button>
            </div>
          </div>
          <ul className="pc2-files">
            {entries.map((entry, index) => {
              const slot = analyses[entry.id];
              const state = batchStates[index];
              const pageCount = isAnalysis(slot) ? slot.pageCount : null;
              return (
                <li key={entry.id} className="pc2-file">
                  <span className="pc2-file-ico"><FileText /></span>
                  <div className="pc2-file-copy">
                    <span className="pc2-file-name" title={entry.file.name}>{entry.file.name}</span>
                    <span className="pc2-file-meta">
                      {formatBytes(entry.file.size)}
                      {pageCount !== null ? ` · ${pageCount} page${pageCount === 1 ? '' : 's'}` : slot === 'loading' ? ' · analyzing…' : ''}
                      {state?.status === 'running' && state.progress ? ` · ${COMPRESSION_STAGES.find((s) => s.id === state.progress?.stage)?.label ?? 'Working'}` : ''}
                    </span>
                  </div>
                  {state && state.status !== 'queued' && (
                    <span className={`pc2-file-state is-${state.status === 'error' ? 'error' : state.status === 'done' ? 'done' : ''}`}>
                      {state.status === 'running' ? 'Compressing' : state.status === 'done' ? 'Done' : state.status === 'error' ? 'Failed' : state.status === 'cancelled' ? 'Cancelled' : ''}
                    </span>
                  )}
                  <button type="button" className="pc2-iconbtn" aria-label={`Remove ${entry.file.name}`} title="Remove file" onClick={() => removeEntry(entry.id)} disabled={running}>
                    <X />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {uploadError && <div className="pc2-error" role="alert"><AlertTriangle /> <span>{uploadError}</span></div>}
      {fileNotice && <p className="pc2-target-note" role="status">{fileNotice}</p>}

      {/* ── 2. Analysis ── */}
      {entries.length > 0 && activeEntry && (
        <section className="pc2-card" aria-label="Document analysis">
          <div className="pc2-card-head">
            <div>
              <h3 className="pc2-card-title"><span className="pc2-step-no">2</span> Document analysis</h3>
              <p className="pc2-card-sub">Measured from the file itself before any compression starts — nothing here is guessed.</p>
            </div>
          </div>

          {entries.length > 1 && (
            <div className="pc2-file-tabs" role="tablist" aria-label="Analyzed files">
              {entries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={entry.id === activeEntry.id}
                  className={`pc2-file-tab${entry.id === activeEntry.id ? ' is-active' : ''}`}
                  onClick={() => setAnalysisTab(entry.id)}
                  title={entry.file.name}
                >
                  {entry.file.name}
                </button>
              ))}
            </div>
          )}

          {activeSlot === 'loading' || activeSlot === undefined ? (
            <div className="pc2-analyzing" role="status"><span className="pc2-spinner" aria-hidden="true" /> Analyzing {activeEntry.file.name} — reading pages, images, fonts and text layer…</div>
          ) : 'error' in (activeSlot as object) && !isAnalysis(activeSlot) ? (
            <div className="pc2-error" role="alert"><XCircle /> <span>{(activeSlot as { error: string }).error}</span></div>
          ) : activeAnalysis ? (
            <>
              <div className="pc2-facts">
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Original size</span>
                  <span className="pc2-fact-value">{formatBytes(activeAnalysis.originalBytes)}</span>
                  <span className="pc2-fact-hint">{activeAnalysis.originalBytes.toLocaleString()} bytes</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Pages</span>
                  <span className="pc2-fact-value">{activeAnalysis.pageCount}</span>
                  <span className="pc2-fact-hint">{activeAnalysis.pageSizes.length} distinct page size{activeAnalysis.pageSizes.length === 1 ? '' : 's'}</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">PDF version</span>
                  <span className="pc2-fact-value">{activeAnalysis.pdfVersion ? `%PDF-${activeAnalysis.pdfVersion}` : 'Unknown'}</span>
                  <span className="pc2-fact-hint">from the file header</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Page dimensions</span>
                  <span className="pc2-fact-value">
                    {activeAnalysis.pageSizes.slice(0, 2).map((size) => `${size.width}×${size.height} pt${size.count > 1 ? ` ×${size.count}` : ''}`).join(' · ') || '—'}
                  </span>
                  <span className="pc2-fact-hint">points (72 pt = 1 inch){activeAnalysis.pageSizes.length > 2 ? ` · +${activeAnalysis.pageSizes.length - 2} more sizes` : ''}</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Embedded images</span>
                  <span className="pc2-fact-value">{activeAnalysis.imageCount}</span>
                  <span className="pc2-fact-hint">{formatBytes(activeAnalysis.imageStreamBytes)} of image streams · {activeAnalysis.jpegImageCount} JPEG re-encodable</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Font objects</span>
                  <span className="pc2-fact-value">{activeAnalysis.fontCount}</span>
                  <span className="pc2-fact-hint">stored in {formatBytes(activeAnalysis.otherStreamBytes)} of non-image streams</span>
                </div>
                <div className="pc2-fact">
                  <span className="pc2-fact-label">Selectable text</span>
                  <span className="pc2-fact-value">
                    {activeAnalysis.hasTextLayer ? 'Detected' : activeAnalysis.textSampledPages > 0 ? 'Not found' : 'Not inspected'}
                  </span>
                  <span className="pc2-fact-hint">
                    {activeAnalysis.textSampledPages > 0
                      ? `${activeAnalysis.textCharacters.toLocaleString()} characters on ${activeAnalysis.textSampledPages} sampled page${activeAnalysis.textSampledPages === 1 ? '' : 's'}`
                      : 'the text layer could not be inspected in this browser'}
                  </span>
                </div>
              </div>

              <div className="pc2-badges">
                {activeAnalysis.looksScanned && <span className="pc2-badge pc2-badge--scanned"><ScanLine /> Scanned-document pattern</span>}
                {activeAnalysis.imageHeavy && <span className="pc2-badge pc2-badge--image"><ImageIcon /> Image-heavy</span>}
                {activeAnalysis.hasTextLayer && <span className="pc2-badge pc2-badge--text"><FileText /> Text layer detected</span>}
                {!activeAnalysis.imageHeavy && !activeAnalysis.looksScanned && <span className="pc2-badge pc2-badge--plain">Mostly text / vector content</span>}
                {activeAnalysis.jpegImageCount === 0 && <span className="pc2-badge pc2-badge--plain">No re-encodable JPEG images</span>}
              </div>

              {activeAnalysis.notes.length > 0 && (
                <ul className="pc2-notes">
                  {activeAnalysis.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
              )}
              <p className="pc2-estimate">
                <strong>Compression opportunity:</strong>{' '}
                {activeAnalysis.imageStreamBytes > activeAnalysis.originalBytes * 0.05
                  ? `${Math.round((activeAnalysis.imageStreamBytes / activeAnalysis.originalBytes) * 100)}% of the file is embedded images — re-encoding or rasterizing them is the main opportunity.`
                  : 'This PDF is mostly text, fonts and vector drawing. Without embedded photos or scanned pages, lossless restructuring can only save a small percentage.'}
              </p>
            </>
          ) : null}
        </section>
      )}

      {/* ── 3. Configuration ── */}
      {entries.length > 0 && (
        <section className="pc2-card" aria-label="Compression settings">
          <div className="pc2-card-head">
            <div>
              <h3 className="pc2-card-title"><span className="pc2-step-no">3</span> Compression settings</h3>
              <p className="pc2-card-sub">Pick a mode first. Every control below maps to a real pass in the engine — nothing is a cosmetic switch.</p>
            </div>
          </div>

          <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }} disabled={running}>
            <legend className="pc2-field-label">Compression mode</legend>
            <div className="pc2-modes" role="radiogroup" aria-label="Compression mode">
              {COMPRESSION_MODES.map((mode) => (
                <label key={mode.id} className={`pc2-mode${settings.mode === mode.id ? ' is-active' : ''}`}>
                  <input type="radio" name="pc2-mode" value={mode.id} checked={settings.mode === mode.id} onChange={() => chooseMode(mode.id)} />
                  <span className="pc2-mode-name">{MODE_ICONS[mode.id]} {mode.label}</span>
                  <span className="pc2-mode-summary">{mode.summary}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="pc2-opt-group">
            <span className="pc2-field-label" id="pc2-target-label">Target file size</span>
            <div className="pc2-chips" role="group" aria-labelledby="pc2-target-label">
              <button
                type="button"
                className={`pc2-chip${!targetEnabled ? ' is-active' : ''}`}
                aria-pressed={!targetEnabled}
                onClick={() => { setTargetEnabled(false); setPresetKey('none'); }}
                disabled={running}
              >
                No target — smallest reliable
              </button>
              {TARGET_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`pc2-chip${targetEnabled && presetKey === preset.label ? ' is-active' : ''}`}
                  aria-pressed={targetEnabled && presetKey === preset.label}
                  onClick={() => chooseTargetPreset(preset.label, preset.value, preset.unit)}
                  disabled={running}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="pc2-target-row">
              <label className={`pc2-target-input${targetEnabled ? '' : ' is-disabled'}`}>
                <input
                  type="number"
                  inputMode="decimal"
                  min={targetUnit === 'MB' ? 0.01 : 8}
                  max={targetUnit === 'MB' ? 500 : 512000}
                  step="any"
                  value={targetValue}
                  disabled={!targetEnabled || running}
                  aria-label="Custom target size"
                  aria-invalid={targetInvalid || undefined}
                  onChange={(event) => { setTargetValue(event.target.value); setPresetKey('custom'); }}
                />
                <select
                  value={targetUnit}
                  disabled={!targetEnabled || running}
                  aria-label="Target size unit"
                  onChange={(event) => { setTargetUnit(event.target.value as PdfSizeUnit); setPresetKey('custom'); }}
                >
                  <option value="KB">KB</option>
                  <option value="MB">MB</option>
                </select>
              </label>
              {targetEnabled && targetBytes !== null && (
                <span className="pc2-target-note">= {formatBytes(targetBytes)} ({targetBytes.toLocaleString()} bytes)</span>
              )}
              {targetEnabled && (
                <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={() => { setPresetKey('custom'); setTargetValue('500'); setTargetUnit('KB'); }} disabled={running}>
                  Reset to 500 KB
                </button>
              )}
            </div>
            {targetInvalid && <p className="pc2-target-error" role="alert">Enter a target between 8 KB and 500 MB — or choose “No target”.</p>}
            {assessment && (
              <div className={`pc2-assess is-${assessment.level}`} role="status">
                {assessment.level === 'unlikely' ? <AlertTriangle /> : assessment.level === 'stretch' ? <Gauge /> : <Info />}
                <span>{assessment.message}</span>
              </div>
            )}
          </div>

          <details className="pc2-details" open={settings.mode === 'custom'}>
            <summary><ChevronRight /> Advanced customization <span className="pc2-target-note" style={{ fontWeight: 500 }}>· editing any option switches the mode to Custom</span></summary>

            <div className="pc2-opt-group">
              <p className="pc2-opt-legend">PDF optimization</p>
              <div className="pc2-opt-grid">
                <label className="pc2-toggle">
                  <input type="checkbox" checked={settings.keepMetadata} disabled={settingDisabled} onChange={(event) => patchSettings({ keepMetadata: event.target.checked })} />
                  <span className="pc2-toggle-copy">
                    <span className="pc2-toggle-title">Preserve document metadata</span>
                    <span className="pc2-toggle-desc">Keeps title, author, subject, keywords, creator and producer. Turn off to strip them from the output.</span>
                  </span>
                </label>
                <div className="pc2-toggle" style={{ cursor: 'default' }}>
                  <CheckCircle2 width={17} height={17} style={{ color: 'var(--pc-green)', flexShrink: 0, marginTop: 2 }} />
                  <span className="pc2-toggle-copy">
                    <span className="pc2-toggle-title">Optimize PDF structure (always on)</span>
                    <span className="pc2-toggle-desc">Every pass re-writes the file with compressed object streams, which removes redundant cross-reference tables. This is lossless.</span>
                  </span>
                </div>
              </div>
              <p className="pc2-caveat"><Info /> Passes that only rewrite the file or re-encode images keep bookmarks, links, annotations and form fields intact. Rasterizing pages replaces them with flat images, so bookmarks, links and forms are lost — the Results panel warns you whenever that happened.</p>
            </div>

            <div className="pc2-opt-group">
              <p className="pc2-opt-legend">Embedded image optimization</p>
              <div className="pc2-opt-grid">
                <label className="pc2-toggle">
                  <input type="checkbox" checked={settings.optimizeImages} disabled={settingDisabled} onChange={(event) => patchSettings({ optimizeImages: event.target.checked })} />
                  <span className="pc2-toggle-copy">
                    <span className="pc2-toggle-title">Re-encode embedded JPEG images</span>
                    <span className="pc2-toggle-desc">Decodes each large RGB JPEG image object and re-encodes it at the quality and resolution below. Text stays selectable. Images with transparency masks, CMYK or non-JPEG formats are left untouched.</span>
                  </span>
                </label>
              </div>
              <div className="pc2-range-grid">
                <label className="pc2-range">
                  <span className="pc2-range-head">JPEG quality <span className="pc2-range-value">{Math.round(settings.imageQuality * 100)}%</span></span>
                  <input type="range" min={30} max={95} step={1} value={Math.round(settings.imageQuality * 100)} disabled={imageControlsDisabled} onChange={(event) => patchSettings({ imageQuality: Number(event.target.value) / 100 })} aria-label="Embedded image JPEG quality" />
                  <span className="pc2-range-hint">Lower quality shrinks photos more but adds blocky artefacts around edges.</span>
                </label>
                <label className="pc2-range">
                  <span className="pc2-range-head">Resolution cap <span className="pc2-range-value">{settings.imageMaxDpi} DPI</span></span>
                  <input type="range" min={72} max={300} step={2} value={settings.imageMaxDpi} disabled={imageControlsDisabled} onChange={(event) => patchSettings({ imageMaxDpi: Number(event.target.value) })} aria-label="Embedded image resolution cap" />
                  <span className="pc2-range-hint">Assumes images are placed at 150 DPI; a 110 DPI cap scales stored pixels to about 73%. Lower = smaller and softer.</span>
                </label>
              </div>
              <div className="pc2-opt-grid" style={{ marginTop: 8 }}>
                <label className={`pc2-toggle${imageControlsDisabled ? ' is-disabled' : ''}`}>
                  <input type="checkbox" checked={settings.imageGrayscale} disabled={imageControlsDisabled} onChange={(event) => patchSettings({ imageGrayscale: event.target.checked })} />
                  <span className="pc2-toggle-copy">
                    <span className="pc2-toggle-title">Grayscale re-encoded images</span>
                    <span className="pc2-toggle-desc">Removes colour from re-encoded photos. Good for scans and documents; not for colour photos. Stored as 3-channel JPEG, so expect modest extra savings.</span>
                  </span>
                </label>
              </div>
            </div>

            <div className="pc2-opt-group">
              <p className="pc2-opt-legend">Page rasterization (fallback)</p>
              <div className="pc2-opt-grid">
                <label className="pc2-toggle">
                  <input type="checkbox" checked={settings.allowRasterize} disabled={settingDisabled} onChange={(event) => patchSettings({ allowRasterize: event.target.checked })} />
                  <span className="pc2-toggle-copy">
                    <span className="pc2-toggle-title">Allow rasterizing pages</span>
                    <span className="pc2-toggle-desc">Renders each page to a JPEG image, giving the deepest compression and reliably reaching small targets. Text stops being selectable, and links, bookmarks and form fields are removed. Up to {MAX_RASTER_PAGES} pages.</span>
                  </span>
                </label>
              </div>
              <div className="pc2-range-grid">
                <label className="pc2-range">
                  <span className="pc2-range-head">Starting resolution <span className="pc2-range-value">{settings.rasterDpi} DPI</span></span>
                  <input type="range" min={72} max={300} step={2} value={settings.rasterDpi} disabled={rasterControlsDisabled} onChange={(event) => patchSettings({ rasterDpi: Math.max(Number(event.target.value), settings.rasterMinDpi) })} aria-label="Rasterization starting DPI" />
                  <span className="pc2-range-hint">72 DPI = original page size; 150 DPI = crisp on screen; 300 DPI = print.</span>
                </label>
                <label className="pc2-range">
                  <span className="pc2-range-head">Starting JPEG quality <span className="pc2-range-value">{Math.round(settings.rasterQuality * 100)}%</span></span>
                  <input type="range" min={25} max={90} step={1} value={Math.round(settings.rasterQuality * 100)} disabled={rasterControlsDisabled} onChange={(event) => patchSettings({ rasterQuality: Number(event.target.value) / 100 })} aria-label="Rasterization starting JPEG quality" />
                  <span className="pc2-range-hint">The first raster pass uses this quality; later passes step down toward the floor.</span>
                </label>
                <label className="pc2-range">
                  <span className="pc2-range-head">Lowest allowed resolution <span className="pc2-range-value">{settings.rasterMinDpi} DPI</span></span>
                  <input type="range" min={36} max={150} step={2} value={settings.rasterMinDpi} disabled={rasterControlsDisabled} onChange={(event) => patchSettings({ rasterMinDpi: Math.min(Number(event.target.value), settings.rasterDpi) })} aria-label="Rasterization minimum DPI floor" />
                  <span className="pc2-range-hint">The engine never goes below this — it reports “not achievable” instead of destroying readability.</span>
                </label>
                <label className="pc2-range">
                  <span className="pc2-range-head">Lowest allowed JPEG quality <span className="pc2-range-value">{Math.round(settings.rasterMinQuality * 100)}%</span></span>
                  <input type="range" min={20} max={90} step={1} value={Math.round(settings.rasterMinQuality * 100)} disabled={rasterControlsDisabled} onChange={(event) => patchSettings({ rasterMinQuality: Number(event.target.value) / 100 })} aria-label="Rasterization minimum JPEG quality floor" />
                  <span className="pc2-range-hint">Quality floor for the strongest raster pass.</span>
                </label>
              </div>
              <div className="pc2-opt-group" style={{ marginTop: 10 }}>
                <span className="pc2-field-label">Rasterized page colour</span>
                <div className="pc2-seg" role="group" aria-label="Rasterized page colour">
                  {(['color', 'grayscale', 'monochrome'] as RasterTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      className={settings.rasterTone === tone ? 'is-active' : ''}
                      aria-pressed={settings.rasterTone === tone}
                      disabled={rasterControlsDisabled}
                      onClick={() => patchSettings({ rasterTone: tone })}
                    >
                      {tone === 'color' ? 'Colour' : tone === 'grayscale' ? 'Grayscale' : 'Monochrome (B&W)'}
                    </button>
                  ))}
                </div>
                <p className="pc2-caveat" style={{ marginTop: 8 }}><Info /> Monochrome thresholds pixels to pure black or white — smallest for text scans, unsuitable for photos or coloured charts.</p>
              </div>
            </div>
          </details>
        </section>
      )}

      {/* ── 4. Plan preview ── */}
      {entries.length > 0 && activeAnalysis && (
        <section className="pc2-card" aria-label="Compression plan preview">
          <div className="pc2-card-head">
            <div>
              <h3 className="pc2-card-title"><span className="pc2-step-no">4</span> What will run</h3>
              <p className="pc2-card-sub">The engine tries these passes in order and stops the moment your target is met or the quality floor is reached.</p>
            </div>
          </div>
          <ul className="pc2-plan">
            <li><CheckCircle2 /> Pass 1 · Lossless structure optimization ({activeAnalysis.pageCount} page{activeAnalysis.pageCount === 1 ? '' : 's'}){settings.keepMetadata ? '' : ' + metadata removed'}</li>
            <li className={settings.optimizeImages && activeAnalysis.jpegImageCount > 0 ? '' : 'is-off'}>
              {settings.optimizeImages && activeAnalysis.jpegImageCount > 0 ? <CheckCircle2 /> : <X />}
              {settings.optimizeImages
                ? activeAnalysis.jpegImageCount > 0
                  ? `Embedded JPEG re-encoding · ${activeAnalysis.jpegImageCount} candidate image${activeAnalysis.jpegImageCount === 1 ? '' : 's'} · up to ${ladder.filter((s) => s.kind === 'images').length} passes`
                  : 'Embedded JPEG re-encoding — no compatible RGB JPEG images found, will be skipped'
                : 'Embedded JPEG re-encoding — off'}
            </li>
            <li className={settings.allowRasterize ? '' : 'is-off'}>
              {settings.allowRasterize ? <CheckCircle2 /> : <X />}
              {settings.allowRasterize
                ? `Page rasterization fallback · ${ladder.filter((s) => s.kind === 'raster').length} passes · ${settings.rasterTone} · floors ${settings.rasterMinDpi} DPI / ${Math.round(settings.rasterMinQuality * 100)}% quality${activeAnalysis.pageCount > MAX_RASTER_PAGES ? ' — will be skipped (over page limit)' : ''}`
                : 'Page rasterization — off (text stays selectable)'}
            </li>
          </ul>
          {estimate?.available && (
            <p className="pc2-estimate">
              <strong>Rough output estimate:</strong> about {formatBytes(estimate.floorBytes)} – {formatBytes(estimate.typicalBytes)} with these settings.{' '}
              {hasTarget && targetBytes !== null
                ? targetBytes < estimate.floorBytes
                  ? ` Your ${formatBytes(targetBytes)} target is below that range.`
                  : targetBytes >= estimate.typicalBytes
                    ? ` Your ${formatBytes(targetBytes)} target sits inside a comfortable range.`
                    : ` Your ${formatBytes(targetBytes)} target is inside the range and may need the stronger passes.`
                : ''}{' '}
              {estimate.basis}
            </p>
          )}
          {hasTarget && targetBytes !== null && activeAnalysis.originalBytes <= targetBytes && (
            <p className="pc2-estimate"><strong>Note:</strong> the original is already under your target. The smallest valid candidate the settings allow is still returned — the original is never replaced by a larger file.</p>
          )}
        </section>
      )}

      {runError && <div className="pc2-error" role="alert"><XCircle /> <span>{runError}</span></div>}

      {/* ── 5. Compress action ── */}
      {entries.length > 0 && (
        <div className="pc2-actions">
          <button
            type="button"
            className="pc2-btn pc2-btn--primary"
            onClick={runCompression}
            disabled={running || targetInvalid || entries.length === 0}
            aria-busy={running || undefined}
            data-pdf-run="true"
            data-action="primary"
          >
            {running ? <RefreshCw className="pc2-spin" /> : <Minimize2 />}
            {running ? 'Compressing in this tab…' : entries.length > 1 ? `Compress ${entries.length} PDFs` : 'Compress PDF'}
          </button>
          <span className="pc2-actions-note">
            {running ? 'Processing uses this tab’s CPU — keep it open.' : 'Originals are never modified. Nothing is uploaded or stored.'}
          </span>
        </div>
      )}

      {/* ── 6. Progress ── */}
      {running && progress && (
        <ProcessingProgress
          title={entries[runningIndex]?.file.name ?? 'Compressing PDF'}
          data={{
            stage: COMPRESSION_STAGES.find((stage) => stage.id === progress.stage)?.label ?? progress.stage,
            percent: typeof progress.ratio === 'number' ? progress.ratio * 100 : null,
            detail: [progress.detail, progress.pass].filter(Boolean).join(' · '),
            fileIndex: runningIndex + 1,
            fileTotal: runningCount,
          }}
          status="running"
          onCancel={cancelRun}
          cancelLabel={cancelling ? 'Cancelling…' : 'Cancel'}
          delayMs={0}
        />
      )}

      {/* ── 7. Results ── */}
      {hasFinishedRun && (
        <section className="pc2-card" aria-label="Compression results">
          <div className="pc2-card-head">
            <div>
              <h3 className="pc2-card-title"><span className="pc2-step-no">5</span> Results</h3>
              <p className="pc2-card-sub">
                {doneCount} of {batchStates.length} file{batchStates.length === 1 ? '' : 's'} compressed
                {failedCount > 0 ? ` · ${failedCount} failed` : ''}{cancelledCount > 0 ? ` · ${cancelledCount} cancelled` : ''}.
                Each output was re-opened and checked for page count before being offered here.
              </p>
            </div>
          </div>

          {batchStates.length > 1 && doneCount > 0 && (
            <div className="pc2-batch-bar" style={{ marginBottom: 12 }}>
              <div className="pc2-batch-copy">
                <span className="pc2-batch-title">Batch finished — {doneCount} compressed file{doneCount === 1 ? '' : 's'} ready</span>
                <span className="pc2-batch-sub">Download them together as an uncompressed ZIP archive, or grab each one below.</span>
              </div>
              <button type="button" className="pc2-btn pc2-btn--primary pc2-btn--sm" onClick={downloadAll}>
                <FolderArchive /> Download all (.zip)
              </button>
            </div>
          )}

          <div className="pc2-results">
            {batchStates.map((state) => {
              if (state.status === 'queued') return null;
              const result = state.result;
              if (state.status === 'error' || state.status === 'cancelled' || !result) {
                return (
                  <article key={state.fileIndex} className="pc2-result is-error">
                    <div className="pc2-result-head">
                      <span className="pc2-result-name"><FileText /><span>{state.fileName}</span></span>
                      <span className={`pc2-status pc2-status--${state.status === 'cancelled' ? 'neutral' : 'danger'}`}>
                        {state.status === 'cancelled' ? <Info /> : <XCircle />} {state.status === 'cancelled' ? 'Cancelled' : 'Failed'}
                      </span>
                    </div>
                    <p className="pc2-result-detail">
                      {state.status === 'cancelled'
                        ? 'You cancelled this file before it finished. The original is untouched.'
                        : state.error ?? 'This file could not be compressed.'}
                      {batchStates.length > 1 && state.status === 'error' ? ' Other files in the batch were not affected.' : ''}
                    </p>
                  </article>
                );
              }
              const outcome = result.outcome;
              const badge = statusBadge(outcome, outcome.targetBytes !== null);
              const selected = openCompare === state.fileIndex;
              const meterPercent = outcome.percentOfTarget !== null ? Math.min(100, Math.max(2, outcome.percentOfTarget > 100 ? 100 : outcome.percentOfTarget)) : null;
              const over = outcome.percentOfTarget !== null && outcome.percentOfTarget > 100;
              return (
                <article key={state.fileIndex} className={`pc2-result${selected ? ' is-selected' : ''}`}>
                  <div className="pc2-result-head">
                    <span className="pc2-result-name"><FileText /><span title={state.fileName}>{state.fileName}</span></span>
                    <span className={`pc2-status pc2-status--${badge.tone}`}>{badge.icon} {badge.label}</span>
                  </div>

                  <div>
                    <p className="pc2-result-headline">{outcome.headline}</p>
                    <p className="pc2-result-detail">{outcome.detail}</p>
                  </div>

                  <div className="pc2-metrics">
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">Original</span>
                      <span className="pc2-metric-value">{formatBytes(outcome.originalBytes)}</span>
                      <span className="pc2-metric-hint">unchanged on disk</span>
                    </div>
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">Compressed</span>
                      <span className="pc2-metric-value">{formatBytes(outcome.outputBytes)}</span>
                      <span className="pc2-metric-hint">{outcome.outputBytes.toLocaleString()} bytes</span>
                    </div>
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">Space saved</span>
                      <span className={`pc2-metric-value${outcome.savedBytes > 0 ? ' is-good' : ''}`}>{formatBytes(Math.max(0, outcome.savedBytes))}</span>
                      <span className="pc2-metric-hint">{outcome.savedPercent}% smaller{outcome.keptOriginal ? ' · original kept' : ''}</span>
                    </div>
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">Target</span>
                      <span className="pc2-metric-value">{outcome.targetBytes !== null ? formatBytes(outcome.targetBytes) : 'None'}</span>
                      <span className="pc2-metric-hint">{outcome.targetBytes === null ? 'smallest valid result returned' : outcome.differenceBytes !== null && outcome.differenceBytes <= 0 ? `${formatBytes(Math.abs(outcome.differenceBytes))} under` : `${formatBytes(outcome.differenceBytes ?? 0)} over`}</span>
                    </div>
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">% of target</span>
                      <span className={`pc2-metric-value${outcome.percentOfTarget !== null ? (over ? ' is-bad' : ' is-good') : ''}`}>
                        {outcome.percentOfTarget !== null ? `${outcome.percentOfTarget}%` : '—'}
                      </span>
                      <span className="pc2-metric-hint">{outcome.percentOfTarget !== null ? 'output ÷ target (≤100% = met)' : 'no target set'}</span>
                    </div>
                    <div className="pc2-metric">
                      <span className="pc2-metric-label">Pages verified</span>
                      <span className="pc2-metric-value">{result.analysis.pageCount}</span>
                      <span className="pc2-metric-hint">{outcome.attempts} pass{outcome.attempts === 1 ? '' : 'es'} run</span>
                    </div>
                  </div>

                  {meterPercent !== null && (
                    <div className="pc2-meter" aria-label={`Target achievement: output is ${outcome.percentOfTarget}% of the target size`}>
                      <div className="pc2-meter-track">
                        <span className={`pc2-meter-fill${outcome.targetReached ? ' is-met' : ' is-over'}`} style={{ width: `${meterPercent}%` }} />
                      </div>
                      <div className="pc2-meter-labels">
                        <span>0 B</span>
                        <span>{outcome.targetReached ? `${outcome.percentOfTarget}% of target — achieved` : `${outcome.percentOfTarget}% of target — ${formatBytes(Math.abs(outcome.differenceBytes ?? 0))} over`}</span>
                        <span>{formatBytes(outcome.targetBytes ?? 0)} target</span>
                      </div>
                    </div>
                  )}

                  {!outcome.textPreserved && (
                    <p className="pc2-warning"><AlertTriangle /> Pages were rasterized to reach this size: text is no longer selectable or searchable, and links, bookmarks and form fields were removed. If you need them, re-run allowing only image optimization.</p>
                  )}
                  {outcome.textPreserved && !outcome.keptOriginal && (
                    <p className="pc2-result-detail">Text, links and structure were preserved — only the file structure{result.passesTried.some((line) => line.includes('image') && !line.includes('skipped')) ? ' and embedded images' : ''} were rewritten.</p>
                  )}
                  {outcome.keptOriginal && outcome.targetBytes !== null && !outcome.targetReached && (
                    <p className="pc2-warning"><AlertTriangle /> The original file was kept because no permitted pass made it smaller. To reach {formatBytes(outcome.targetBytes)}, try a stronger mode, enable image optimization, or allow page rasterization.</p>
                  )}

                  <div className="pc2-result-actions">
                    <a
                      href={resultUrls[state.fileIndex] ?? undefined}
                      download={result.outputName}
                      className="pc2-btn pc2-btn--primary pc2-btn--sm"
                      aria-disabled={!resultUrls[state.fileIndex]}
                    >
                      <Download /> Download compressed PDF
                    </a>
                    {compareAvailable && (
                      <button
                        type="button"
                        className="pc2-btn pc2-btn--ghost pc2-btn--sm"
                        aria-expanded={selected}
                        onClick={() => setOpenCompare(selected ? null : state.fileIndex)}
                      >
                        <Eye /> {selected ? 'Hide quality comparison' : 'Compare quality'}
                      </button>
                    )}
                    {batchStates.length === 1 && (
                      <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={compressAnother}>
                        <RotateCcw /> Compress another file
                      </button>
                    )}
                  </div>

                  <details className="pc2-passes">
                    <summary><ChevronRight /> Passes attempted in order ({result.passesTried.length} recorded · {result.passCount} planned)</summary>
                    <ol>
                      {result.passesTried.map((line, index) => <li key={index}>{line}</li>)}
                    </ol>
                  </details>

                  {compareAvailable && selected && openCompare !== null && activeCompareEntry && originalPreviewBytes && resultBytesRef.current[openCompare] && (
                    <QualityCompare
                      fileIndex={openCompare}
                      originalName={activeCompareEntry.file.name}
                      pageCount={result.analysis.pageCount}
                      originalBytes={originalPreviewBytes}
                      compressedBytes={resultBytesRef.current[openCompare]}
                      originalLabel={formatBytes(outcome.originalBytes)}
                      compressedLabel={formatBytes(outcome.outputBytes)}
                    />
                  )}
                </article>
              );
            })}
          </div>

          <div className="pc2-result-actions" style={{ marginTop: 14 }}>
            <button type="button" className="pc2-btn pc2-btn--ghost pc2-btn--sm" onClick={compressAnother}>
              <RotateCcw /> Compress another file
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default PdfCompressorPro;
