import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Download,
  FileArchive,
  FileText,
  Gauge,
  Info,
  RefreshCw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { FileDropzone } from './FileDropzone';
import { ProcessingProgress } from './ProcessingProgress';
import { ToolNotice } from './ToolUI';
import {
  COMPRESSION_MODES,
  PDF_TARGET_PRESETS,
  RASTER_PRESETS,
  STAGE_LABELS,
  describeCompressionOutcome,
  formatPdfBytes,
  getCompressionModeInfo,
  overallPercent,
  parseTargetBytes,
  type CompressionOutcome,
  type PdfCompressionMode,
  type PdfStageProgress,
  type PdfTargetUnit,
  type RasterPresetId,
} from '../utils/pdfCompression';
import { detectDeviceProfile, getDeviceHints } from '../utils/deviceCapability';
import {
  analyzePdfFile,
  compressPdfFile,
  isAbortError,
} from '../utils/pdfCompressorClient';
import type { PdfAnalysisSummary, PdfCompressionMeta } from '../utils/pdfCompressorProtocol';
import '../styles/pdf-compressor.css';

interface CompressorResult {
  outcome: CompressionOutcome;
  targetReached: boolean;
  resultUrl: string | null;
  resultFileName: string;
  outputBytes: number;
  originalBytes: number;
  targetBytes: number;
  targetLabel: string;
  durationMs: number;
  meta: PdfCompressionMeta | null;
  appliedRasterDpi?: number;
}

interface AnalysisState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  summary?: PdfAnalysisSummary;
  error?: string;
}

const MODE_ICON: Record<PdfCompressionMode, React.ElementType> = {
  lossless: FileArchive,
  smart: Sparkles,
  raster: Gauge,
};

export const PdfCompressorTool: React.FC = () => {
  const profile = useMemo(() => detectDeviceProfile(getDeviceHints()), []);

  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: 'idle' });

  const [mode, setMode] = useState<PdfCompressionMode>('smart');
  const [targetPreset, setTargetPreset] = useState<string>('500kb');
  const [customValue, setCustomValue] = useState<string>('500');
  const [customUnit, setCustomUnit] = useState<PdfTargetUnit>('KB');
  const [rasterPreset, setRasterPreset] = useState<RasterPresetId>('balanced');

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<PdfStageProgress | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResult] = useState<CompressorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [previewTab, setPreviewTab] = useState<'original' | 'result'>('original');

  const runSeqRef = useRef(0);
  const analysisSeqRef = useRef(0);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const resultUrlRef = useRef<string | null>(null);

  const activePreset = PDF_TARGET_PRESETS.find((preset) => preset.id === targetPreset) || PDF_TARGET_PRESETS[0];
  const targetValueText = targetPreset === 'custom' ? customValue : activePreset.value;
  const targetUnit = targetPreset === 'custom' ? customUnit : activePreset.unit;
  const targetBytes = parseTargetBytes(targetValueText, targetUnit);
  const modeInfo = getCompressionModeInfo(mode);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const revokeResultUrl = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearTimer();
    abortRef.current?.abort();
    analysisAbortRef.current?.abort();
    revokeResultUrl();
  }, [clearTimer, revokeResultUrl]);

  useEffect(() => {
    if (fileUrl) return () => URL.revokeObjectURL(fileUrl);
    return undefined;
  }, [fileUrl]);

  const startAnalysis = useCallback((next: File) => {
    analysisSeqRef.current += 1;
    const seq = analysisSeqRef.current;
    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;
    setAnalysis({ status: 'loading' });
    analyzePdfFile(next, controller.signal)
      .then((summary) => {
        if (seq !== analysisSeqRef.current) return;
        setAnalysis({ status: 'ready', summary });
      })
      .catch((caught) => {
        if (seq !== analysisSeqRef.current || isAbortError(caught)) return;
        setAnalysis({
          status: 'error',
          error: caught instanceof Error ? caught.message : 'This PDF could not be opened.',
        });
      });
  }, []);

  const resetOutputs = useCallback(() => {
    revokeResultUrl();
    setResult(null);
    setError(null);
    setCancelled(false);
    setCancelling(false);
    setProgress(null);
    setElapsedMs(0);
    setPreviewTab('original');
  }, [revokeResultUrl]);

  const validateAndPick = useCallback((files: File[]) => {
    const picked = files[0];
    if (!picked) return;
    runSeqRef.current += 1;
    abortRef.current?.abort();
    clearTimer();
    setRunning(false);
    resetOutputs();
    const looksLikePdf = picked.type === 'application/pdf' || /\.pdf$/i.test(picked.name);
    if (!looksLikePdf) {
      setFile(null);
      setFileUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return null;
      });
      setAnalysis({ status: 'error', error: 'Choose a PDF file (.pdf). Other file types cannot be compressed by this tool.' });
      return;
    }
    if (picked.size > profile.maxInputBytes) {
      setFile(null);
      setFileUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return null;
      });
      setAnalysis({
        status: 'error',
        error: `This file is ${formatPdfBytes(picked.size)}. On this device, PDF Compressor accepts files up to ${formatPdfBytes(profile.maxInputBytes)} to keep memory use safe.`,
      });
      return;
    }
    setFile(picked);
    setFileUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(picked);
    });
    startAnalysis(picked);
  }, [clearTimer, profile.maxInputBytes, resetOutputs, startAnalysis]);

  const cancelCompression = useCallback(() => {
    if (!abortRef.current || !running) return;
    // Show that the request was accepted immediately. Worker/PDF.js cleanup can
    // take longer than the click itself, especially during raster rendering.
    setCancelling(true);
    abortRef.current.abort();
  }, [running]);

  const alreadyUnderTargetResult = useCallback((picked: File, bytes: number, summary?: PdfAnalysisSummary): CompressorResult => {
    const outcome = describeCompressionOutcome({
      originalBytes: picked.size,
      outputBytes: picked.size,
      targetBytes: bytes,
      mode,
      usedOriginal: true,
      alreadyUnderTarget: true,
      pageCount: summary?.pageCount || 0,
      imageCount: summary?.imageCount,
      verified: true,
    });
    return {
      outcome,
      targetReached: true,
      resultUrl: null,
      resultFileName: picked.name,
      outputBytes: picked.size,
      originalBytes: picked.size,
      targetBytes: bytes,
      targetLabel: outcome.targetLabel,
      durationMs: 0,
      meta: null,
    };
  }, [mode]);

  const runCompression = useCallback(async () => {
    if (!file || !analysis.summary || running) return;
    if (targetBytes === null) {
      setError('Enter a target size greater than zero.');
      return;
    }
    if (analysis.status !== 'ready') return;

    resetOutputs();
    setError(null);

    if (file.size <= targetBytes) {
      setResult(alreadyUnderTargetResult(file, targetBytes, analysis.summary));
      setPreviewTab('original');
      return;
    }

    const seq = ++runSeqRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    startedAtRef.current = Date.now();
    setRunning(true);
    setElapsedMs(0);
    setProgress({ stage: 'reading', fraction: 0, detail: 'Opening the PDF file locally' });
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 200);

    try {
      const output = await compressPdfFile(file, {
        mode,
        targetBytes,
        rasterPreset,
        profile,
        signal: controller.signal,
        onProgress: (next) => {
          if (controller.signal.aborted || seq !== runSeqRef.current) return;
          setProgress(next);
        },
      });
      if (seq !== runSeqRef.current || controller.signal.aborted) return;

      const durationMs = Date.now() - startedAtRef.current;
      const compressedBytes = output.bytes.byteLength;
      const usedOriginal = compressedBytes >= file.size;
      const reportedOutputBytes = usedOriginal ? file.size : compressedBytes;
      const outcome = describeCompressionOutcome({
        originalBytes: file.size,
        outputBytes: reportedOutputBytes,
        targetBytes,
        mode,
        usedOriginal,
        alreadyUnderTarget: false,
        pageCount: output.meta.pageCount,
        imageCount: output.meta.imageCount,
        imageOptimizationSkipped: output.meta.imageOptimizationSkipped,
        maxRasterPages: profile.maxRasterPages,
        rasterDpi: output.appliedRasterDpi,
        verified: output.verificationPages === output.meta.pageCount,
      });

      let nextResultUrl: string | null = null;
      let resultFileName = file.name.replace(/\.pdf$/i, '') + '-compressed.pdf';
      if (!usedOriginal) {
        const blob = new Blob([output.bytes as unknown as BlobPart], { type: 'application/pdf' });
        nextResultUrl = URL.createObjectURL(blob);
        revokeResultUrl();
        resultUrlRef.current = nextResultUrl;
      } else {
        revokeResultUrl();
        resultFileName = file.name;
      }

      setElapsedMs(durationMs);
      setResult({
        outcome,
        targetReached: outcome.targetReached,
        resultUrl: nextResultUrl,
        resultFileName,
        outputBytes: reportedOutputBytes,
        originalBytes: file.size,
        targetBytes,
        targetLabel: outcome.targetLabel,
        durationMs,
        meta: { ...output.meta, outputBytes: reportedOutputBytes },
        appliedRasterDpi: output.appliedRasterDpi,
      });
      setProgress({ stage: 'ready', fraction: 1, detail: 'Output verified and ready to download' });
      setPreviewTab(nextResultUrl ? 'result' : 'original');
    } catch (caught) {
      if (seq !== runSeqRef.current) return;
      if (controller.signal.aborted || isAbortError(caught)) {
        revokeResultUrl();
        setResult(null);
        setCancelled(true);
        setProgress(null);
      } else {
        setError(caught instanceof Error ? caught.message : 'Compression failed. Try another PDF or a different mode.');
        setProgress(null);
      }
    } finally {
      if (seq === runSeqRef.current) {
        clearTimer();
        setRunning(false);
        setCancelling(false);
        abortRef.current = null;
      }
    }
  }, [alreadyUnderTargetResult, analysis, clearTimer, file, mode, profile, rasterPreset, resetOutputs, revokeResultUrl, running, targetBytes]);

  const progressData = useMemo(() => {
    if (!progress) return { stage: 'Working', percent: null as number | null };
    const percent = overallPercent(progress, mode);
    const percentForDisplay = progress.stage === 'ready' ? 100 : percent;
    const detailParts = [progress.detail];
    if (typeof progress.attempt === 'number' && typeof progress.totalAttempts === 'number' && progress.totalAttempts > 1) {
      // Detail text already includes the pass number for raster and image passes.
      void detailParts;
    }
    return {
      stage: STAGE_LABELS[progress.stage] || progress.stage,
      percent: percentForDisplay,
      detail: progress.detail,
      page: progress.page,
      pageTotal: progress.totalPages,
    };
  }, [mode, progress]);

  const effectivePreviewTab = result?.resultUrl && previewTab === 'result' ? 'result' : 'original';
  const previewUrl = effectivePreviewTab === 'result' ? result?.resultUrl || null : fileUrl;
  const effectiveFileName = effectivePreviewTab === 'result' ? result?.resultFileName || 'compressed.pdf' : file?.name || 'document.pdf';

  const canRun = !!file && analysis.status === 'ready' && targetBytes !== null && !running && !cancelling;
  const startLabel = running ? 'Compressing…' : result ? 'Compress again' : 'Compress PDF';

  return (
    <div className="nova-pdf-compressor space-y-5" data-pdf-compressor="true">
      <FileDropzone
        inputId="pdf-compressor-file"
        label={file ? 'Replace PDF' : 'Drop a PDF here or choose a file'}
        hint="Everything stays on this device. Nothing is uploaded."
        accept="application/pdf,.pdf"
        maxSizeBytes={profile.maxInputBytes}
        maxSizeLabel={formatPdfBytes(profile.maxInputBytes)}
        compact={!!file}
        disabled={running}
        onFiles={(files) => {
          revokeResultUrl();
          URL.revokeObjectURL(fileUrl || '');
          setFileUrl(null);
          setFile(null);
          resetOutputs();
          validateAndPick(files);
        }}
      />

      {!file && analysis.status === 'error' && analysis.error && (
        <ToolNotice tone="error" title="This PDF could not be opened">
          {analysis.error}
        </ToolNotice>
      )}

      {file && (
        <section className="nova-pdf-card" aria-label="Selected PDF details">
          <div className="nova-pdf-file-head">
            <span className="nova-pdf-file-icon" aria-hidden="true"><FileText className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="nova-pdf-file-name">{file.name}</p>
              <p className="nova-pdf-file-meta">
                {formatPdfBytes(file.size)}
                {typeof analysis.summary?.pageCount === 'number' ? ` · ${analysis.summary.pageCount} page${analysis.summary.pageCount === 1 ? '' : 's'}` : ''}
                {typeof analysis.summary?.imageCount === 'number' && analysis.summary.imageCount > 0
                  ? ` · ${analysis.summary.imageCount} embedded image${analysis.summary.imageCount === 1 ? '' : 's'} (${formatPdfBytes(analysis.summary.imageBytes)})`
                  : ''}
              </p>
              {analysis.summary?.title && (
                <p className="nova-pdf-file-title">Title: {analysis.summary.title.slice(0, 140)}</p>
              )}
            </div>
            <a href={fileUrl || '#'} download={file.name} className="nova-pdf-btn nova-pdf-btn--secondary">
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Original PDF</span>
            </a>
          </div>

          {analysis.status === 'loading' && (
            <p className="nova-pdf-inline-note" role="status" aria-live="polite">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              Reading the PDF structure to count pages and embedded images…
            </p>
          )}

          {analysis.status === 'error' && analysis.error && (
            <ToolNotice tone="error" title="This PDF could not be opened">
              <p>{analysis.error}</p>
              <p className="mt-2">Your original file is unchanged. Choose another PDF to compress.</p>
            </ToolNotice>
          )}
        </section>
      )}

      {file && analysis.status === 'ready' && analysis.summary && (
        <>
          <section className="nova-pdf-card" aria-label="Compression settings">
            <div className="nova-pdf-section-head">
              <div>
                <h3 className="nova-pdf-section-title">Target output size</h3>
                <p className="nova-pdf-section-subtitle">NOVA checks the real output bytes against this limit after compression.</p>
              </div>
              <span className="nova-pdf-target-badge">
                <Target className="h-4 w-4" aria-hidden="true" />
                {targetBytes !== null ? formatPdfBytes(targetBytes) : 'Choose a size'}
              </span>
            </div>

            <div className="nova-pdf-preset-row" role="group" aria-label="Target size presets">
              {PDF_TARGET_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="nova-pdf-chip"
                  aria-pressed={targetPreset === preset.id}
                  onClick={() => setTargetPreset(preset.id)}
                  disabled={running}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {targetPreset === 'custom' && (
              <div className="nova-pdf-custom-row">
                <label className="nova-pdf-label" htmlFor="pdf-target-custom">Custom target size</label>
                <div className="nova-pdf-custom-inputs">
                  <input
                    id="pdf-target-custom"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    className="nova-pdf-input"
                    value={customValue}
                    onChange={(event) => setCustomValue(event.target.value.replace(/[^0-9.]/g, ''))}
                    aria-describedby="pdf-target-help"
                    aria-invalid={targetBytes === null}
                    disabled={running}
                  />
                  <select
                    aria-label="Custom target unit"
                    className="nova-pdf-select"
                    value={customUnit}
                    onChange={(event) => setCustomUnit(event.target.value as PdfTargetUnit)}
                    disabled={running}
                  >
                    <option value="KB">KB</option>
                    <option value="MB">MB</option>
                  </select>
                </div>
              </div>
            )}

            <p id="pdf-target-help" className="nova-pdf-help" data-invalid={targetBytes === null ? 'true' : undefined}>
              {targetBytes === null
                ? 'Enter a target size greater than zero.'
                : targetBytes >= file.size
                  ? `Your target (${formatPdfBytes(targetBytes)}) is larger than the original file (${formatPdfBytes(file.size)}). NOVA will keep the original and report that no compression is needed.`
                  : `Target: ${formatPdfBytes(targetBytes)} (${targetBytes.toLocaleString()} bytes). Original: ${formatPdfBytes(file.size)}.`}
            </p>

            <fieldset className="nova-pdf-fieldset">
              <legend className="nova-pdf-section-title">Compression mode</legend>
              <div className="nova-pdf-mode-grid">
                {COMPRESSION_MODES.map((item) => {
                  const Icon = MODE_ICON[item.id];
                  const checked = mode === item.id;
                  return (
                    <label key={item.id} className="nova-pdf-mode" data-checked={checked ? 'true' : 'false'}>
                      <span className="nova-pdf-mode-top">
                        <input
                          type="radio"
                          name="pdf-compression-mode"
                          value={item.id}
                          checked={checked}
                          onChange={() => setMode(item.id)}
                          disabled={running}
                        />
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span className="nova-pdf-mode-name">{item.label}</span>
                      </span>
                      <span className="nova-pdf-mode-summary">{item.summary}</span>
                      <span className="nova-pdf-mode-tradeoff">
                        <strong>Trade-off:</strong> {item.tradeoff}
                      </span>
                      <span className="nova-pdf-mode-tag" data-tone={item.rasterizes ? 'warn' : 'safe'}>
                        {item.rasterizes ? 'Pages become images · text not selectable' : item.id === 'smart' ? 'Text stays selectable · photos re-encoded' : 'Text and images stay untouched'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {mode === 'raster' && (
              <div className="nova-pdf-raster-panel">
                <div className="nova-pdf-raster-head">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>
                    <strong>Rasterize pages is a quality trade-off.</strong> Each page becomes a JPEG picture. Text, links and search stop working. Good for scans and photo PDFs. On this device the limit is {profile.maxRasterPages} pages.
                  </p>
                </div>
                <fieldset className="nova-pdf-fieldset">
                  <legend className="nova-pdf-label">Raster quality preset</legend>
                  <div className="nova-pdf-raster-grid" role="group" aria-label="Raster quality preset">
                    {(Object.keys(RASTER_PRESETS) as RasterPresetId[]).map((id) => {
                      const preset = RASTER_PRESETS[id];
                      const active = rasterPreset === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          className="nova-pdf-raster-option"
                          aria-pressed={active}
                          onClick={() => setRasterPreset(id)}
                          disabled={running}
                        >
                          <span className="nova-pdf-raster-name">{preset.label}</span>
                          <span className="nova-pdf-raster-meta">{Math.min(preset.dpi, profile.rasterDpiCap)} DPI · JPEG {Math.round(preset.quality * 100)}%</span>
                          <span className="nova-pdf-raster-desc">{preset.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                {analysis.summary.pageCount > profile.maxRasterPages && (
                  <p className="nova-pdf-warning" role="alert">
                    This PDF has {analysis.summary.pageCount} pages. Rasterize pages is limited to {profile.maxRasterPages} pages on this device to prevent memory problems. Choose Smart image optimization or Lossless only.
                  </p>
                )}
              </div>
            )}

            <div className="nova-pdf-device-note">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                PDF analysis and compression run off the main UI thread in a Web Worker. Device profile: <strong>{profile.tier === 'low' ? 'low memory' : profile.tier === 'mid' ? 'balanced' : 'desktop'}</strong> (raster limit {profile.maxRasterPages} pages, up to {profile.rasterDpiCap} DPI, max file {formatPdfBytes(profile.maxInputBytes)}). PDF libraries load only after you pick a file.
              </span>
            </div>
          </section>

          <div className="nova-pdf-actions">
            <button
              type="button"
              className="nova-pdf-btn nova-pdf-btn--primary"
              onClick={() => void runCompression()}
              disabled={!canRun}
              aria-busy={running || undefined}
              data-action="primary"
            >
              {running ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              <span>{startLabel}</span>
            </button>
            <span className="nova-pdf-action-hint">
              {modeInfo.rasterizes
                ? `Rasterize pages · ${RASTER_PRESETS[rasterPreset].label} · target ${targetBytes !== null ? formatPdfBytes(targetBytes) : 'not set'}`
                : `${modeInfo.label} · target ${targetBytes !== null ? formatPdfBytes(targetBytes) : 'not set'}`}
            </span>
          </div>

          {running && (
            <ProcessingProgress
              data={cancelling
                ? { stage: 'Cancellation requested', percent: null, detail: 'NOVA is stopping the active worker and releasing PDF resources.' }
                : progressData}
              status={cancelling ? 'cancelled' : 'running'}
              title={cancelling ? 'Stopping compression' : 'Compressing PDF'}
              elapsedMs={cancelling ? undefined : elapsedMs}
              onCancel={cancelling ? undefined : cancelCompression}
              cancelLabel="Cancel compression"
              resultNote={cancelling ? 'Your original PDF is unchanged. Please wait while the current operation is released.' : undefined}
              delayMs={0}
            />
          )}

          {!running && cancelled && (
            <ProcessingProgress
              data={{ stage: 'Compression stopped', percent: null, detail: 'The worker and render tasks were stopped.' }}
              status="cancelled"
              title="Compression cancelled"
              delayMs={0}
              resultNote="No output was created. Your original PDF is unchanged. Press Compress PDF to try again."
            />
          )}

          {!running && error && (
            <ToolNotice tone="error" title="Compression failed">
              <p>{error}</p>
              <p className="mt-2">Your original PDF is unchanged and still available above.</p>
              <div className="mt-3">
                <button type="button" className="nova-pdf-btn nova-pdf-btn--secondary" onClick={() => void runCompression()} disabled={!canRun}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry compression</span>
                </button>
              </div>
            </ToolNotice>
          )}

          {!running && result && (
            <section
              className={`nova-pdf-result ${result.targetReached ? 'is-reached' : 'is-short'}`}
              aria-label="Compression result"
              data-target-reached={result.targetReached ? 'true' : 'false'}
            >
              <div className="nova-pdf-result-head">
                <span className="nova-pdf-result-icon" aria-hidden="true">
                  {result.targetReached ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <h3 className="nova-pdf-result-title">{result.outcome.headline}</h3>
                  <p className="nova-pdf-result-text" role="status" aria-live="polite">{result.outcome.explanation}</p>
                </div>
              </div>

              {result.outcome.warnings.length > 0 && (
                <ul className="nova-pdf-warning-list">
                  {result.outcome.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}

              <dl className="nova-pdf-metrics">
                <div>
                  <dt>Original size</dt>
                  <dd>{formatPdfBytes(result.originalBytes)}</dd>
                </div>
                <div>
                  <dt>Output size</dt>
                  <dd>{formatPdfBytes(result.outputBytes)}</dd>
                </div>
                <div>
                  <dt>Reduction</dt>
                  <dd>{result.outcome.reductionPercent >= 0 ? `${result.outcome.reductionPercent}% smaller` : 'No reduction'}</dd>
                </div>
                <div>
                  <dt>Target size</dt>
                  <dd>{formatPdfBytes(result.targetBytes)}</dd>
                </div>
                <div>
                  <dt>Target status</dt>
                  <dd className={result.targetReached ? 'is-good' : 'is-warn'}>
                    {result.targetReached ? (result.outputBytes === result.originalBytes && result.durationMs === 0 ? 'Already met' : 'Reached') : 'Not reached'}
                  </dd>
                </div>
                <div>
                  <dt>Pages</dt>
                  <dd>{result.meta?.pageCount ?? analysis.summary.pageCount}</dd>
                </div>
                <div>
                  <dt>Mode</dt>
                  <dd>{getCompressionModeInfo(result.meta?.mode || mode).label}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{(result.durationMs / 1000).toFixed(2)} s</dd>
                </div>
                {result.meta && result.meta.mode === 'smart' && result.meta.imageCount > 0 && (
                  <div>
                    <dt>Images optimized</dt>
                    <dd>{result.meta.optimizedImageCount} of {result.meta.imageCount}{result.meta.imageOptimizationSkipped ? ' (skipped)' : ''}</dd>
                  </div>
                )}
                {result.meta?.mode === 'raster' && result.appliedRasterDpi && (
                  <div>
                    <dt>Raster resolution</dt>
                    <dd>{result.appliedRasterDpi} DPI</dd>
                  </div>
                )}
              </dl>

              <div className="nova-pdf-downloads">
                {result.resultUrl && (
                  <a href={result.resultUrl} download={result.resultFileName} className="nova-pdf-btn nova-pdf-btn--primary" data-action="download-result">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Download compressed PDF</span>
                  </a>
                )}
                <a href={fileUrl || '#'} download={file?.name || 'original.pdf'} className="nova-pdf-btn nova-pdf-btn--secondary">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download original PDF</span>
                </a>
                <button type="button" className="nova-pdf-btn nova-pdf-btn--ghost" onClick={() => void runCompression()} disabled={!canRun}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
              <p className="nova-pdf-help">
                {result.resultUrl
                  ? 'The original file is never overwritten. Both downloads stay in your browser.'
                  : 'No compressed copy is offered because no smaller valid PDF was produced or none was needed. The original file is unchanged.'}
              </p>
            </section>
          )}
        </>
      )}

      {file && fileUrl && analysis.status === 'ready' && (
        <section className="nova-pdf-card" aria-label="PDF preview">
          <div className="nova-pdf-preview-head">
            <h3 className="nova-pdf-section-title">Preview</h3>
            <div className="nova-pdf-preview-tabs" role="tablist" aria-label="Preview source">
              <button
                type="button"
                role="tab"
                aria-selected={effectivePreviewTab === 'original'}
                className="nova-pdf-tab"
                onClick={() => setPreviewTab('original')}
              >
                Original
              </button>
              {result?.resultUrl && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectivePreviewTab === 'result'}
                  className="nova-pdf-tab"
                  onClick={() => setPreviewTab('result')}
                >
                  Compressed output
                </button>
              )}
            </div>
          </div>
          <p className="nova-pdf-preview-caption">{effectiveFileName}</p>
          {previewUrl && (
            <div className="nova-pdf-preview-frame">
              <iframe title={`${effectivePreviewTab === 'result' ? 'Compressed' : 'Original'} PDF preview`} src={previewUrl} className="nova-pdf-iframe" />
              <div className="nova-pdf-preview-foot">
                <a href={previewUrl} target="_blank" rel="noreferrer" className="nova-pdf-link">Open in a new tab</a>
              </div>
            </div>
          )}
          {!result && <p className="nova-pdf-help">The preview shows the original file until compression finishes.</p>}
        </section>
      )}

      {!file && (
        <div className="nova-pdf-empty-help">
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Choose one PDF up to {formatPdfBytes(profile.maxInputBytes)}. PDF Compressor keeps text and vectors in Lossless and Smart modes, and reports honestly when a strict target cannot be reached. Files never leave this browser.
          </p>
        </div>
      )}
    </div>
  );
};
