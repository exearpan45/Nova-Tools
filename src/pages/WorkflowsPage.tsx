import React, { useState, useRef, useEffect } from 'react';
import { FlowFeatureDeck } from '../components/NovaExperienceDecks';
import {
  Play, Plus, Trash2, Clock, Check, ChevronRight,
  Upload, Download, AlertCircle, RefreshCw, Copy, FileImage,
  ArrowUp, ArrowDown, X, Loader2
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { useToast } from '../context/ToastContext';
import { WorkflowDefinition, ToolSuite } from '../types';
import { SUITES_DATA } from '../data/suitesData';
import { TOOL_CATALOG as TOOLS_DATA } from '../data/toolCatalog.generated';
import { copyToClipboard } from '../utils/clipboard';
import { trackWorkflowExecuted } from '../utils/analytics';
import { FileDropzone } from '../components/FileDropzone';
import { ProcessingProgress, type ProcessingProgressData } from '../components/ProcessingProgress';
import { formatFileSize } from '../utils/fileHandoff';
import {
  MAX_BUNDLE_FILES, appendPdfFiles, describeMergeReport, movePdfFile, normalisePdfOutputName, removePdfFile,
} from '../utils/pdf/mergeOptions';

export const WorkflowsPage: React.FC = () => {
  const { workflows, addWorkflow, deleteWorkflow, pushNotification, triggerSound, currentPath } = useNova();
  const { showToast } = useToast();
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowDefinition | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  const [workflowInputFile, setWorkflowInputFile] = useState<File | null>(null);
  const [workflowPdfFiles, setWorkflowPdfFiles] = useState<File[]>([]);
  const [workflowInputText, setWorkflowInputText] = useState<string>('');
  const [executingStep, setExecutingStep] = useState<number>(-1);
  const [stepLogs, setStepLogs] = useState<Array<{ stepIndex: number; status: 'pending' | 'running' | 'done' | 'error'; message: string }>>([]);
  const [pipelineResult, setPipelineResult] = useState<{
    blobUrl?: string;
    textResult?: string;
    filename: string;
    originalSize?: number;
    finalSize?: number;
    /** Extra verified details for the completion panel (PDF bundle report). */
    detail?: string;
  } | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const runStartedAtRef = useRef<number>(0);

  useEffect(() => {
    if (executingStep < 0) return undefined;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - runStartedAtRef.current);
    }, 500);
    return () => window.clearInterval(timer);
  }, [executingStep]);

  // PDF Bundle workflow state
  const [pdfOutputName, setPdfOutputName] = useState<string>('merged-documents');
  const [pdfMergeProgress, setPdfMergeProgress] = useState<{ percent: number; message: string } | null>(null);
  const pdfAbortRef = useRef<AbortController | null>(null);

  // Local storage may contain workflows created by older app versions. Keep the
  // route render-safe when those saved records are incomplete or have stale suites.
  const safeWorkflows = Array.isArray(workflows)
    ? workflows.filter((wf) => wf && typeof wf.id === 'string' && typeof wf.title === 'string' && Array.isArray(wf.steps))
    : [];

  const [newTitle, setNewTitle] = useState<string>('');
  const [newDesc, setNewDesc] = useState<string>('');
  const [newSuite, setNewSuite] = useState<ToolSuite>('image');
  const [selectedToolSlugs, setSelectedToolSlugs] = useState<string[]>([]);

  const requestedWorkflowId = React.useMemo(() => {
    const search = (currentPath || '').includes('?') ? currentPath.split('?')[1].split('#')[0] : '';
    return new URLSearchParams(search).get('workflow');
  }, [currentPath]);

  const handleStartWorkflow = (wf: WorkflowDefinition) => {
    setActiveWorkflow(wf);
    setWorkflowInputFile(null);
    setWorkflowPdfFiles([]);
    setWorkflowInputText(
      wf.category === 'developer'
        ? '{\n  "name": "NOVA TOOLS",\n  "status": "ready",\n  "features": ["local", "fast", "secure"]\n}'
        : wf.category === 'data'
        ? 'id,name,role\n1,Alice,Engineer\n2,Bob,Designer\n1,Alice,Engineer\n'
        : ''
    );
    setExecutingStep(-1);
    setStepLogs([]);
    setPipelineResult(null);
    setPipelineError(null);
    setOpProgress(null);
    setOpStatus('running');
    setElapsedMs(0);
    setPdfOutputName('merged-documents');
    setPdfMergeProgress(null);
    pdfAbortRef.current?.abort();
  };

  // Search results open a specific workflow through the ?workflow= query parameter.
  useEffect(() => {
    if (!requestedWorkflowId) return;
    const requested = safeWorkflows.find((wf) => wf.id === requestedWorkflowId);
    if (requested && activeWorkflow?.id !== requested.id) {
      handleStartWorkflow(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedWorkflowId, workflows]);

  const handleImageFilesSelected = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setWorkflowInputFile(file);
    setPipelineError(null);
    setPipelineResult(null);
  };

  /** Validate and append PDFs to the merge list (keeps existing order, skips exact duplicates). */
  const addPdfFiles = (incoming: File[]) => {
    if (executingStep >= 0 || incoming.length === 0) return;
    const invalid = incoming.find((file) => file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'));
    if (invalid) {
      setPipelineError(`“${invalid.name}” is not a PDF. Only PDF files can be merged.`);
      return;
    }
    const { files, overflow } = appendPdfFiles(workflowPdfFiles, incoming);
    setWorkflowPdfFiles(files);
    setPipelineResult(null);
    setPdfMergeProgress(null);
    if (overflow > 0) {
      setPipelineError(`${overflow} file${overflow === 1 ? ' was' : 's were'} not added: this workflow merges up to ${MAX_BUNDLE_FILES} PDFs at a time.`);
    } else if (files.length > 0) {
      setPipelineError(null);
    }
  };

  const movePdf = (index: number, direction: -1 | 1) => {
    if (executingStep >= 0) return;
    setWorkflowPdfFiles((files) => movePdfFile(files, index, direction));
    setPipelineResult(null);
    setPdfMergeProgress(null);
  };

  const removePdf = (index: number) => {
    if (executingStep >= 0) return;
    setWorkflowPdfFiles((files) => removePdfFile(files, index));
    setPipelineResult(null);
    setPdfMergeProgress(null);
    setPipelineError(null);
  };

  const clearPdfs = () => {
    if (executingStep >= 0) return;
    setWorkflowPdfFiles([]);
    setPipelineResult(null);
    setPdfMergeProgress(null);
    setPipelineError(null);
  };

  const cancelPdfMerge = () => {
    pdfAbortRef.current?.abort();
  };

  useEffect(() => () => {
    pdfAbortRef.current?.abort();
    if (pipelineResult?.blobUrl) URL.revokeObjectURL(pipelineResult.blobUrl);
  }, [pipelineResult?.blobUrl]);

  const executePipeline = async () => {
    if (!activeWorkflow) return;
    setPipelineError(null);
    setPipelineResult(null);
    setOpStatus('running');
    setElapsedMs(0);
    runStartedAtRef.current = Date.now();
    setOpProgress({ stage: 'Preparing pipeline', percent: null, detail: activeWorkflow.title });

    const builtInWorkflowIds = new Set(['wf-web-image-optimizer', 'wf-pdf-bundle', 'wf-developer-cleaner', 'wf-data-pipeline']);
    const effectiveCategory = activeWorkflow.category;

    if (!builtInWorkflowIds.has(activeWorkflow.id) && !['image', 'pdf', 'developer', 'data'].includes(effectiveCategory)) {
      setPipelineError('Automatic memory execution is supported for Image, PDF, Developer JSON, and Data CSV flows.');
      setOpProgress(null);
      return;
    }

    const logs: Array<{ stepIndex: number; status: 'pending' | 'running' | 'done' | 'error'; message: string }> = activeWorkflow.steps.map((_, i) => ({
      stepIndex: i,
      status: 'pending',
      message: 'Waiting...',
    }));
    setStepLogs(logs);

    let currentStepIdx = 0;

    try {
      if (effectiveCategory === 'image') {
        if (!workflowInputFile) throw new Error('Please select an image file to begin this pipeline.');
        if (!workflowInputFile.type.startsWith('image/')) {
          throw new Error(`Incompatible format: Received ${workflowInputFile.type || 'unknown'}, expected PNG/JPG/WebP.`);
        }

        const originalSize = workflowInputFile.size;
        currentStepIdx = 0;
        setExecutingStep(0);
        setOpProgress({ stage: 'Decoding image', percent: null, detail: workflowInputFile.name });
        logs[0] = { stepIndex: 0, status: 'running', message: 'Scaling dimensions to max 1280px...' };
        setStepLogs([...logs]);

        const img = new Image();
        const objectUrl = URL.createObjectURL(workflowInputFile);
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = () => reject(new Error('Failed to decode image data.'));
          img.src = objectUrl;
        });

        const maxDim = 1280;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not initialize 2D canvas context.');
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objectUrl);

        logs[0] = { stepIndex: 0, status: 'done', message: `Scaled to ${w} × ${h}px` };
        setStepLogs([...logs]);

        currentStepIdx = Math.min(1, logs.length - 1);
        setExecutingStep(currentStepIdx);
        setOpProgress({ stage: 'Encoding WebP', percent: 70, detail: `${w}×${h}px, quality 80%`, fileIndex: 1, fileTotal: 1, fileName: workflowInputFile.name });
        logs[currentStepIdx] = { stepIndex: currentStepIdx, status: 'running', message: 'Compressing & encoding WebP...' };
        setStepLogs([...logs]);

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error('WebP encoding unavailable in this browser.'))),
            'image/webp',
            0.8
          );
        });

        const finalUrl = URL.createObjectURL(blob);
        logs[currentStepIdx] = { stepIndex: currentStepIdx, status: 'done', message: `Exported WebP (${Math.round(blob.size / 1024)} KB)` };
        setStepLogs([...logs]);
        setExecutingStep(-1);

        setPipelineResult({
          blobUrl: finalUrl,
          filename: `optimized-${workflowInputFile.name.replace(/\.[^/.]+$/, '')}.webp`,
          originalSize,
          finalSize: blob.size,
        });
        setOpStatus('success');
        setOpProgress({ stage: 'Pipeline complete', percent: 100, detail: `${Math.round(blob.size / 1024)} KB WebP ready to download` });
        trackWorkflowExecuted(activeWorkflow.id, 'success');
        triggerSound('success');
        pushNotification('Flow Completed', `${activeWorkflow.title} succeeded.`, 'success');
        return;
      }

      if (effectiveCategory === 'pdf') {
        if (workflowPdfFiles.length < 2) {
          throw new Error(workflowPdfFiles.length === 1
            ? 'Add at least one more PDF: merging needs two or more files.'
            : 'Add at least two PDF files to merge.');
        }
        const totalInputSize = workflowPdfFiles.reduce((sum, file) => sum + file.size, 0);
        setExecutingStep(0);
        setPdfMergeProgress({ percent: 0, message: `Preparing ${workflowPdfFiles.length} PDF documents…` });
        logs[0] = { stepIndex: 0, status: 'running', message: `Merging ${workflowPdfFiles.length} PDF documents…` };
        setStepLogs([...logs]);

        // Cancelling aborts the signal; runPdfJob terminates the worker immediately.
        pdfAbortRef.current?.abort();
        const controller = new AbortController();
        pdfAbortRef.current = controller;
        const [{ runPdfJob }, { isAbortError }] = await Promise.all([
          import('../utils/pdf/client'),
          import('../utils/pdf/errors'),
        ]);
        try {
          setOpProgress({ stage: 'Preparing PDF merge', percent: null, detail: `${workflowPdfFiles.length} PDF documents` });
          // Fresh bytes are read for every run; the File objects in the list are never modified.
          const inputs = await Promise.all(workflowPdfFiles.map(async (file) => ({
            name: file.name,
            bytes: await file.arrayBuffer(),
          })));
          const result = await runPdfJob('mergePdfs', { files: inputs }, {
            signal: controller.signal,
            onProgress: (progress) => {
              const percent = typeof progress.percent === 'number' ? progress.percent : 0;
              setPdfMergeProgress({ percent, message: progress.message });
              setOpProgress({ stage: 'Merging PDF documents', percent, detail: progress.message });
              logs[0] = { stepIndex: 0, status: 'running', message: progress.message };
              setStepLogs([...logs]);
            },
          });
          const filename = normalisePdfOutputName(pdfOutputName);
          const blob = new Blob([result.bytes], { type: 'application/pdf' });
          const blobUrl = URL.createObjectURL(blob);

          setPdfMergeProgress(null);
          setOpStatus('success');
          setOpProgress({ stage: 'Pipeline complete', percent: 100, detail: `Merged ${result.fileCount} PDFs into ${result.pages} verified pages` });
          logs[0] = { stepIndex: 0, status: 'done', message: `Merged ${result.fileCount} PDFs into ${result.pages} pages (verified ${result.verifiedPages}/${result.pages}) → ${filename}` };
          setStepLogs([...logs]);
          setExecutingStep(-1);
          setPipelineResult({
            blobUrl,
            filename,
            originalSize: totalInputSize,
            finalSize: result.outputBytes,
            detail: describeMergeReport(result),
          });
          trackWorkflowExecuted(activeWorkflow.id, 'success');
          triggerSound('success');
          pushNotification('PDF Flow Complete', `Merged ${result.fileCount} PDFs into ${result.pages} verified pages.`, 'success');
          return;
        } catch (mergeError) {
          if (isAbortError(mergeError) || controller.signal.aborted) {
            setPdfMergeProgress(null);
            logs[0] = { stepIndex: 0, status: 'error', message: 'Merge cancelled — no output was created' };
            setStepLogs([...logs]);
            setExecutingStep(-1);
            setPipelineError('Merge cancelled. No output file was created and your original PDFs are unchanged.');
            setOpStatus('error');
            setOpProgress({ stage: 'Merge cancelled', percent: null, detail: 'No output file was created. Your original PDFs are unchanged.' });
            trackWorkflowExecuted(activeWorkflow.id, 'error');
            return;
          }
          throw mergeError;
        } finally {
          if (pdfAbortRef.current === controller) pdfAbortRef.current = null;
        }      }

      if (effectiveCategory === 'developer') {
        const raw = workflowInputText.trim();
        if (!raw) throw new Error('Please input JSON text to execute this pipeline.');

        setExecutingStep(0);
        setOpProgress({ stage: 'Validating JSON syntax', percent: null, detail: `${raw.length} characters` });
        logs[0] = { stepIndex: 0, status: 'running', message: 'Validating JSON syntax...' };
        setStepLogs([...logs]);

        const parsed = JSON.parse(raw);
        logs[0] = { stepIndex: 0, status: 'done', message: 'JSON syntax valid' };
        setStepLogs([...logs]);

        if (logs[1]) {
          currentStepIdx = 1;
          setExecutingStep(1);
          logs[1] = { stepIndex: 1, status: 'done', message: `Formatted ${Object.keys(parsed).length} top-level keys` };
          setStepLogs([...logs]);
        }

        const minified = JSON.stringify(parsed);
        if (logs[2]) {
          currentStepIdx = 2;
          setExecutingStep(2);
          logs[2] = { stepIndex: 2, status: 'done', message: `Minified: ${raw.length} → ${minified.length} chars` };
          setStepLogs([...logs]);
        }

        setExecutingStep(-1);
        setPipelineResult({
          textResult: minified,
          filename: 'payload.min.json',
          originalSize: raw.length,
          finalSize: minified.length,
        });
        setOpStatus('success');
        setOpProgress({ stage: 'Pipeline complete', percent: 100, detail: `Minified JSON ready (${minified.length} characters)` });
        trackWorkflowExecuted(activeWorkflow.id, 'success');
        triggerSound('success');
        return;
      }

      if (effectiveCategory === 'data') {
        const raw = workflowInputText.trim();
        if (!raw) throw new Error('Please enter CSV rows to execute this pipeline.');

        setExecutingStep(0);
        setOpProgress({ stage: 'Cleaning CSV rows', percent: null, detail: `${raw.length} characters` });
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (lines.length < 2) throw new Error('CSV must contain a header row and at least one data row.');

        const uniqueLines = Array.from(new Set(lines));
        logs[0] = { stepIndex: 0, status: 'done', message: `Cleaned: ${lines.length} → ${uniqueLines.length} unique rows` };
        setStepLogs([...logs]);

        const headers = uniqueLines[0].split(',').map((h) => h.trim());
        const records = uniqueLines.slice(1).map((line) => {
          const values = line.split(',').map((v) => v.trim());
          const obj: Record<string, any> = {};
          headers.forEach((h, idx) => {
            const val = values[idx] ?? '';
            if (val !== '' && !isNaN(Number(val))) obj[h] = Number(val);
            else if (val.toLowerCase() === 'true') obj[h] = true;
            else if (val.toLowerCase() === 'false') obj[h] = false;
            else obj[h] = val;
          });
          return obj;
        });

        const jsonOut = JSON.stringify(records, null, 2);
        if (logs[1]) {
          logs[1] = { stepIndex: 1, status: 'done', message: `Generated ${records.length} JSON objects` };
          setStepLogs([...logs]);
        }
        setExecutingStep(-1);
        setPipelineResult({
          textResult: jsonOut,
          filename: 'dataset.json',
          originalSize: raw.length,
          finalSize: jsonOut.length,
        });
        setOpStatus('success');
        setOpProgress({ stage: 'Pipeline complete', percent: 100, detail: `${records.length} JSON objects ready` });
        trackWorkflowExecuted(activeWorkflow.id, 'success');
        triggerSound('success');
        return;
      }
    } catch (err: any) {
      setExecutingStep(-1);
      setPdfMergeProgress(null);
      setPipelineError(err?.message || 'An error occurred during pipeline execution.');
      setOpStatus('error');
      setOpProgress({ stage: 'Pipeline failed', percent: null, detail: err?.message || 'An error occurred during pipeline execution.' });
      trackWorkflowExecuted(activeWorkflow.id, 'error');
      logs[currentStepIdx] = {
        stepIndex: currentStepIdx,
        status: 'error',
        message: err.message || 'Step failed',
      };
      setStepLogs([...logs]);
    }
  };

  const exportWorkflowJson = (wf: WorkflowDefinition) => {
    const blob = new Blob([JSON.stringify(wf, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${wf.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.flow.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Workflow exported as schema-validated JSON.', 'success');
  };

  const handleImportWorkflowJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt);
        if (
          !parsed ||
          typeof parsed.title !== 'string' ||
          typeof parsed.category !== 'string' ||
          !Array.isArray(parsed.steps) ||
          parsed.steps.length === 0
        ) {
          showToast('Invalid workflow JSON schema.', 'error');
          return;
        }
        const sanitizedWf: WorkflowDefinition = {
          id: `wf-import-${Date.now()}`,
          title: parsed.title.slice(0, 80),
          description: typeof parsed.description === 'string' ? parsed.description.slice(0, 200) : 'Imported pipeline',
          category: (SUITES_DATA[parsed.category as ToolSuite] ? parsed.category : 'developer') as ToolSuite,
          icon: 'GitFork',
          estimatedTime: typeof parsed.estimatedTime === 'string' ? parsed.estimatedTime.slice(0, 24) : '< 30 sec',
          steps: parsed.steps
            .filter((s: any) => s && typeof s.toolSlug === 'string' && typeof s.name === 'string')
            .slice(0, 8)
            .map((s: any) => ({
              toolSlug: s.toolSlug,
              name: s.name,
              description: typeof s.description === 'string' ? s.description : '',
              inputHint: typeof s.inputHint === 'string' ? s.inputHint : 'Input',
              outputHint: typeof s.outputHint === 'string' ? s.outputHint : 'Output',
            })),
        };
        if (sanitizedWf.steps.length === 0) {
          showToast('Imported workflow contained no valid steps.', 'error');
          return;
        }
        addWorkflow(sanitizedWf);
        showToast(`Imported workflow "${sanitizedWf.title}".`, 'success');
      } catch {
        showToast('Failed to parse workflow JSON.', 'error');
      }
    });
    e.target.value = '';
  };

  const duplicateWorkflow = (wf: WorkflowDefinition) => {
    addWorkflow({
      ...wf,
      id: `wf-copy-${Date.now()}`,
      title: `${wf.title} (Copy)`,
    });
    showToast(`Duplicated "${wf.title}".`, 'success');
  };

  const handleCreateWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || selectedToolSlugs.length === 0) return;

    const steps = selectedToolSlugs.map((slug) => {
      const tool = TOOLS_DATA.find((t) => t.slug === slug);
      return {
        toolSlug: slug,
        name: tool?.name || slug,
        description: tool?.description || '',
        inputHint: 'Pipeline payload',
        outputHint: 'Transformed data stream',
      };
    });

    addWorkflow({
      id: `wf-${Date.now()}`,
      title: newTitle,
      description: newDesc || 'Custom automated tool sequence.',
      category: newSuite,
      icon: 'GitFork',
      estimatedTime: '< 30 sec',
      steps,
    });

    setIsCreating(false);
    setNewTitle('');
    setNewDesc('');
    setSelectedToolSlugs([]);
    showToast('Custom workflow saved.', 'success');
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">NOVA Flow</span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            Multi-Tool Workflow Pipelines
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Chain operations, duplicate or import validated JSON flows, and execute pipelines directly in browser RAM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <label className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center gap-1.5 hover:border-cyan-500">
            <Upload className="w-3.5 h-3.5" /> Import .JSON
            <input type="file" accept=".json" className="hidden" onChange={handleImportWorkflowJson} />
          </label>
          <button
            type="button"
            onClick={() => setIsCreating(!isCreating)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-sm flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> {isCreating ? 'Cancel' : 'New Workflow'}
          </button>
        </div>
      </div>

      <FlowFeatureDeck
        workflows={safeWorkflows}
        onCreate={() => setIsCreating(true)}
        onLaunch={handleStartWorkflow}
      />

      {/* Active Pipeline Execution Workbench */}
      {activeWorkflow && (
        <div className="p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-cyan-500/40 bg-white dark:bg-slate-900/70 shadow-xl space-y-6 animate-tool-enter">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Active Execution Pipeline ({activeWorkflow.steps.length} Steps)
              </span>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">{activeWorkflow.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeWorkflow.description}</p>
            </div>
            <button type="button" onClick={() => setActiveWorkflow(null)} className="text-xs font-semibold text-rose-500 hover:underline shrink-0">
              Close Workbench
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {activeWorkflow.steps.map((st, i) => {
              const log = stepLogs.find((l) => l.stepIndex === i);
              const isRunning = executingStep === i;
              const isDone = log?.status === 'done';
              const isError = log?.status === 'error';

              return (
                <div
                  key={i}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isError
                      ? 'border-rose-500 bg-rose-500/10'
                      : isRunning
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : isDone
                      ? 'border-emerald-500/60 bg-emerald-500/5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Step {i + 1}</span>
                    {isDone && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                    {isRunning && <RefreshCw className="w-3.5 h-3.5 text-cyan-500 animate-spin" />}
                    {isError && <AlertCircle className="w-3.5 h-3.5 text-rose-500" />}
                  </div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">{st.name}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{st.description}</p>
                  {log && <div className="mt-2 text-[10px] font-mono text-cyan-600 dark:text-cyan-400 truncate">{log.message}</div>}
                </div>
              );
            })}
          </div>

          {/* Pipeline Input */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
            {activeWorkflow.category === 'image' ? (
              <FileDropzone
                inputId="workflow-image-file"
                label={workflowInputFile ? workflowInputFile.name : 'Choose an image file or drop it here'}
                hint="PNG, JPG or WebP. Scaled to max 1280px and encoded to WebP locally."
                accept="image/*"
                maxSizeBytes={50 * 1024 * 1024}
                compact={!!workflowInputFile}
                onFiles={handleImageFilesSelected}
              />
            ) : activeWorkflow.category === 'pdf' ? (
              <div className="space-y-4" data-pdf-bundle>
                <FileDropzone
                  inputId="workflow-pdf-files"
                  label={workflowPdfFiles.length
                    ? `${workflowPdfFiles.length} PDF${workflowPdfFiles.length === 1 ? '' : 's'} in the merge list — choose or drop to add more`
                    : 'Choose or drop at least two PDF files to merge'}
                  hint={`PDFs only · up to ${MAX_BUNDLE_FILES} files · files stay in your browser`}
                  accept="application/pdf,.pdf"
                  multiple
                  maxSizeBytes={100 * 1024 * 1024}
                  compact={workflowPdfFiles.length > 0}
                  disabled={executingStep >= 0}
                  onFiles={addPdfFiles}
                />

                {workflowPdfFiles.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Merge order (top to bottom)</span>
                      <button
                        type="button"
                        onClick={clearPdfs}
                        disabled={executingStep >= 0}
                        data-action="clear-pdfs"
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 disabled:opacity-40"
                      >
                        Clear all
                      </button>
                    </div>
                    <ol className="space-y-1.5" data-pdf-list>
                      {workflowPdfFiles.map((file, index) => (
                        <li
                          key={`${file.name}-${file.size}-${file.lastModified}`}
                          data-pdf-item={file.name}
                          className="flex items-center gap-1.5 sm:gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-[11px] font-bold text-cyan-600 dark:text-cyan-400">{index + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{file.name}</p>
                            <p className="text-[10px] text-slate-400">{formatFileSize(file.size)}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Move ${file.name} up`}
                            onClick={() => movePdf(index, -1)}
                            disabled={index === 0 || executingStep >= 0}
                            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${file.name} down`}
                            onClick={() => movePdf(index, 1)}
                            disabled={index === workflowPdfFiles.length - 1 || executingStep >= 0}
                            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${file.name}`}
                            onClick={() => removePdf(index)}
                            disabled={executingStep >= 0}
                            className="p-2 rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-30"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="pdf-output-name" className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Output file name
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 focus-within:border-cyan-500">
                    <input
                      id="pdf-output-name"
                      type="text"
                      value={pdfOutputName}
                      onChange={(event) => setPdfOutputName(event.target.value)}
                      disabled={executingStep >= 0}
                      maxLength={80}
                      placeholder="merged-documents"
                      spellCheck={false}
                      autoComplete="off"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none disabled:opacity-60"
                    />
                    <span className="shrink-0 pr-3 text-xs font-mono text-slate-400">.pdf</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Saved as <span className="font-mono">{normalisePdfOutputName(pdfOutputName)}</span>. Unsafe characters are replaced with “-”.
                  </p>
                </div>

                {executingStep >= 0 && pdfMergeProgress && (
                  <div className="space-y-2 p-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5" data-pdf-progress>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 min-w-0 font-semibold text-cyan-700 dark:text-cyan-300">
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                        <span className="truncate">{pdfMergeProgress.message}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-cyan-700 dark:text-cyan-300">{Math.round(pdfMergeProgress.percent)}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="PDF merge progress"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(pdfMergeProgress.percent)}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-cyan-500/15"
                    >
                      <div className="h-full rounded-full bg-cyan-500 transition-[width] duration-200" style={{ width: `${Math.max(2, Math.min(100, pdfMergeProgress.percent))}%` }} />
                    </div>
                    <button
                      type="button"
                      data-action="cancel-pdf-merge"
                      onClick={cancelPdfMerge}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    >
                      <X className="h-3 w-3" /> Cancel merge
                    </button>
                  </div>
                )}
              </div>            ) : (
              <textarea
                value={workflowInputText}
                onChange={(e) => setWorkflowInputText(e.target.value)}
                rows={5}
                placeholder="Paste JSON or CSV payload here..."
                className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 dark:border-slate-800"
              />
            )}

            {pipelineError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pipelineError}</span>
                </div>
                <button type="button" onClick={executePipeline} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold shrink-0">
                  Retry Step
                </button>
              </div>
            )}

            {opProgress && (
              <ProcessingProgress
                data={opProgress}
                status={opStatus}
                title={opStatus === 'running' ? 'Running pipeline' : opStatus === 'success' ? 'Pipeline complete' : 'Pipeline failed'}
                elapsedMs={elapsedMs}
                delayMs={200}
              />
            )}

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Runs sequentially in client memory.</span>
              <button
                type="button"
                onClick={executePipeline}
                disabled={executingStep >= 0}
                className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{executingStep >= 0 ? 'Executing...' : activeWorkflow.category === 'pdf' ? 'Merge PDFs' : 'Run Pipeline'}</span>
              </button>
            </div>
          </div>

          {pipelineResult && (
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4" /> Pipeline Finished Successfully
                </span>
                {pipelineResult.originalSize && pipelineResult.finalSize && (
                  <span className="text-xs font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                    {Math.round(pipelineResult.originalSize / 1024)} KB → {Math.round(pipelineResult.finalSize / 1024)} KB
                  </span>
                )}
              </div>
              {pipelineResult.detail && (
                <p data-pipeline-detail className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">{pipelineResult.detail}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {pipelineResult.blobUrl && (
                  <a href={pipelineResult.blobUrl} download={pipelineResult.filename} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">
                    <Download className="w-3.5 h-3.5" /> Download {pipelineResult.filename}
                  </a>
                )}
                {pipelineResult.textResult && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        copyToClipboard(pipelineResult.textResult!);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Output'}</span>
                    </button>
                    <a
                      href={`data:text/plain;charset=utf-8,${encodeURIComponent(pipelineResult.textResult)}`}
                      download={pipelineResult.filename}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> Download {pipelineResult.filename}
                    </a>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Custom Builder */}
      {isCreating && (
        <form onSubmit={handleCreateWorkflow} className="p-5 sm:p-6 rounded-2xl border border-cyan-500/30 bg-white dark:bg-slate-900 shadow-lg space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Build a New Multi-Tool Flow</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-slate-400 block mb-1">Workflow Title</label>
              <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Web Image Optimizer" className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800" />
            </div>
            <div>
              <label className="font-bold text-slate-400 block mb-1">Suite Engine</label>
              <select value={newSuite} onChange={(e) => setNewSuite(e.target.value as ToolSuite)} className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                {Object.values(SUITES_DATA).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto p-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950/40">
            {TOOLS_DATA.filter((t) => t.suite === newSuite).map((tool) => {
              const isSelected = selectedToolSlugs.includes(tool.slug);
              return (
                <button
                  type="button"
                  key={tool.slug}
                  onClick={() => setSelectedToolSlugs(isSelected ? selectedToolSlugs.filter((s) => s !== tool.slug) : [...selectedToolSlugs, tool.slug])}
                  className={`p-2 rounded-lg text-xs font-semibold text-left truncate ${
                    isSelected ? 'bg-cyan-500 text-white' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tool.name}
                </button>
              );
            })}
          </div>

          <button type="submit" disabled={selectedToolSlugs.length === 0} className="px-5 py-2.5 rounded-xl bg-cyan-600 text-white font-bold text-xs">
            Save Workflow ({selectedToolSlugs.length} steps)
          </button>
        </form>
      )}

      {/* Workflow Cards Grid */}
      <h2 className="sr-only">Workflow templates</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {safeWorkflows.map((wf) => {
          const suite = SUITES_DATA[wf.category] || SUITES_DATA.utility;
          return (
            <div key={wf.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: suite.accentColor }}>
                    {suite.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {wf.estimatedTime}
                    </span>
                    <button type="button" onClick={() => duplicateWorkflow(wf)} className="p-1 text-slate-400 hover:text-cyan-500" title="Duplicate workflow">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => exportWorkflowJson(wf)} className="p-1 text-slate-400 hover:text-violet-500" title="Export JSON">
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {!DEFAULT_WORKFLOWS_IDS.includes(wf.id) && (
                      <button type="button" onClick={() => deleteWorkflow(wf.id)} className="p-1 text-slate-400 hover:text-rose-500" title="Delete workflow">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{wf.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{wf.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {wf.steps.map((st, i) => (
                    <React.Fragment key={i}>
                      <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {st.name}
                      </span>
                      {i < wf.steps.length - 1 && <ChevronRight className="w-3 h-3 text-slate-400" />}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Runs locally in browser</span>
                <button
                  type="button"
                  onClick={() => handleStartWorkflow(wf)}
                  className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Play className="w-3 h-3 fill-current" /> Launch Pipeline
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const DEFAULT_WORKFLOWS_IDS = [
  'wf-web-image-optimizer',
  'wf-pdf-bundle',
  'wf-developer-cleaner',
  'wf-data-pipeline',
];
