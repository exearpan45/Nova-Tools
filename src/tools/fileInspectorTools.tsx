import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Binary, CheckCircle2, Copy, FileSearch, Fingerprint, Gauge, HardDrive, Info,
  RefreshCw, Scale, ShieldAlert, ShieldCheck, Timer, Trash2, Upload,
} from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { ToolPanel } from '../components/ToolUI';
import { ToolResultCopyButton } from '../components/tool-result/ToolResult';
import { inspectFileSignature, type SignatureInspection } from '../utils/fileSignatures';
import {
  DEFAULT_DIGEST_KEYS, DIGEST_ALGORITHMS, canUseWebCrypto, computeDigest, digestLabel, digestsMatch,
  diskBlocks, formatBytesExact, humanSize, parseExpectedDigest, sizeUnits, transferEstimates,
  type DigestAlgorithmKey,
} from '../utils/fileInspectors';

/**
 * Purpose-built interfaces for the three local file utilities:
 *   file-hash-checker  – Web Crypto digests, copy, expected-hash verification
 *   file-size-checker  – exact bytes, decimal + binary units, transfer estimates
 *   file-type-detector – real magic-byte detection, mismatch warnings
 *
 * Every tool works only on the bytes the browser already has: nothing is
 * uploaded, nothing is executed, and no result is invented.
 */

export const FILE_INSPECTOR_SLUGS = ['file-hash-checker', 'file-size-checker', 'file-type-detector'] as const;
export type FileInspectorSlug = (typeof FILE_INSPECTOR_SLUGS)[number];
export const isFileInspectorSlug = (slug: string): slug is FileInspectorSlug =>
  (FILE_INSPECTOR_SLUGS as readonly string[]).includes(slug);

/** Safety guard shared by the three tools (the whole file is read only for hashing). */
export const FILE_INSPECTOR_MAX_BYTES = 100 * 1024 * 1024;

const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400';
const CARD = 'rounded-xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-white/[0.03]';
const SUB = 'text-[11px] leading-5 text-slate-500 dark:text-slate-400';
const RESET_BTN = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:text-white disabled:opacity-50';

const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** One card listing the selected file with a clear button. */
const SelectedFile: React.FC<{ file: File; detail?: string; onClear: () => void; disabled?: boolean }> = ({ file, detail, onClear, disabled }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-white/10 dark:bg-white/5">
    <div className="min-w-0">
      <p className="break-all font-semibold text-slate-800 dark:text-slate-100">{file.name}</p>
      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
        {file.size.toLocaleString('en-US')} bytes · {formatBytesExact(file.size)}{detail ? ` · ${detail}` : ''}
      </p>
    </div>
    <button type="button" onClick={onClear} disabled={disabled} className={RESET_BTN} data-action="reset">
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Clear
    </button>
  </div>
);

/* ------------------------------------------------------------------ */
/* File Hash Checker                                                    */
/* ------------------------------------------------------------------ */

type HashRow = {
  key: DigestAlgorithmKey;
  id: string;
  label: string;
  hex: string;
  ms: number;
  note: string;
  legacy: boolean;
};

type Verification =
  | { state: 'off'; message: string }
  | { state: 'pending'; message: string }
  | { state: 'invalid'; message: string }
  | { state: 'match'; message: string; algorithm: string }
  | { state: 'mismatch'; message: string; algorithm: string };

function HashTool() {
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<DigestAlgorithmKey[]>([...DEFAULT_DIGEST_KEYS]);
  const [rows, setRows] = useState<HashRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [error, setError] = useState('');
  const [expected, setExpected] = useState('');
  const runRef = useRef(0);

  useEffect(() => () => { runRef.current += 1; }, []);

  const run = async (nextFile: File, keys: DigestAlgorithmKey[]) => {
    const token = ++runRef.current;
    setError('');
    setRows(null);
    if (keys.length === 0) {
      setBusy(false);
      setBusyLabel('');
      return;
    }
    if (!canUseWebCrypto()) {
      setBusy(false);
      setBusyLabel('');
      setError('Web Crypto is not available in this browser context, so no digest can be calculated. Open this page over HTTPS or on localhost.');
      return;
    }
    setBusy(true);
    setBusyLabel(`Reading ${nextFile.name}…`);
    try {
      // The file is read once; every selected algorithm hashes the same in-memory bytes.
      const buffer = await nextFile.arrayBuffer();
      if (token !== runRef.current) return;
      const out: HashRow[] = [];
      for (const key of keys) {
        const info = DIGEST_ALGORITHMS.find((item) => item.key === key);
        if (!info) continue;
        setBusyLabel(`Hashing with ${info.id}…`);
        const started = performance.now();
        const hex = await computeDigest(info.id, buffer);
        if (token !== runRef.current) return;
        out.push({ key, id: info.id, label: info.label, hex, ms: Math.max(0, Math.round(performance.now() - started)), note: info.note, legacy: info.legacy });
        setRows([...out]);
      }
      if (token === runRef.current) setBusy(false);
    } catch (err) {
      if (token !== runRef.current) return;
      setRows(null);
      setBusy(false);
      setError(errorText(err, 'The hash could not be calculated for this file.'));
    }
  };

  const clear = () => {
    runRef.current += 1;
    setFile(null);
    setRows(null);
    setBusy(false);
    setBusyLabel('');
    setError('');
    setExpected('');
  };

  const choose = (files: File[]) => {
    const next = files[0];
    if (!next) return;
    setFile(next);
    setRows(null);
    void run(next, selected);
  };

  const toggle = (key: DigestAlgorithmKey) => {
    const turnedOn = !selected.includes(key);
    const next = DIGEST_ALGORITHMS.map((item) => item.key)
      .filter((item) => (item === key ? turnedOn : selected.includes(item)));
    setSelected(next);
    if (file) void run(file, next);
    else { setRows(null); setError(''); }
  };

  const verification: Verification | null = useMemo(() => {
    const trimmed = expected.trim();
    if (!trimmed) return null;
    const parsed = parseExpectedDigest(trimmed);
    if (!parsed.ok) return { state: 'invalid', message: parsed.message };
    const info = DIGEST_ALGORITHMS.find((item) => item.id === parsed.algorithm);
    if (!info) return { state: 'invalid', message: 'That digest length is not supported.' };
    if (!selected.includes(info.key)) {
      return { state: 'off', message: `That looks like a ${info.id} digest. Turn on “${info.label}” above to compare it.` };
    }
    const row = rows?.find((item) => item.id === parsed.algorithm);
    if (!row) return { state: 'pending', message: `Waiting for the ${info.id} digest of this file…` };
    if (digestsMatch(parsed.hex, row.hex)) {
      return { state: 'match', algorithm: info.id, message: `Match. The file’s ${info.id} digest is exactly the value you pasted.` };
    }
    return { state: 'mismatch', algorithm: info.id, message: `No match. The file’s ${info.id} digest is “${row.hex}”, which differs from the value you pasted.` };
  }, [expected, rows, selected]);

  const selectedLabels = DIGEST_ALGORITHMS.filter((item) => selected.includes(item.key)).map((item) => item.label);

  return (
    <div className="space-y-5" data-file-tool="file-hash-checker">
      <ToolPanel
        tone="input"
        title="File Hash Checker"
        description="Calculate SHA-256, SHA-1, SHA-384 or SHA-512 digests from the real bytes of a local file, then compare them with a trusted checksum."
        icon={<Fingerprint className="h-4 w-4" />}
      >
        <div className="space-y-4">
          <FileDropzone
            inputId="file-hash-input"
            label={busy ? 'Hashing the current file…' : file ? 'Choose a different file' : 'Choose a file to hash'}
            hint="The file stays on your device. Nothing is uploaded."
            maxSizeBytes={FILE_INSPECTOR_MAX_BYTES}
            maxSizeLabel="100 MB"
            compact={Boolean(file)}
            disabled={busy}
            onFiles={choose}
          />
          {file && (
            <SelectedFile
              file={file}
              detail={busy ? busyLabel : rows ? `${rows.length} digest${rows.length === 1 ? '' : 's'} calculated` : undefined}
              onClear={clear}
              disabled={busy}
            />
          )}

          <fieldset className="space-y-2">
            <legend className={LABEL}>Algorithms to calculate</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {DIGEST_ALGORITHMS.map((item) => {
                const id = `file-hash-alg-${item.key}`;
                const on = selected.includes(item.key);
                return (
                  <label
                    key={item.key}
                    htmlFor={id}
                    className={
                      'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ' +
                      (on
                        ? 'border-rose-400/70 bg-rose-50/70 dark:border-rose-400/40 dark:bg-rose-500/10'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]')
                    }
                  >
                    <input
                      id={id}
                      type="checkbox"
                      checked={on}
                      disabled={busy}
                      onChange={() => toggle(item.key)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-rose-600"
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</span>
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">{item.bits} bits</span>
                        {item.legacy && (
                          <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">Not for security</span>
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] leading-4 text-slate-500 dark:text-slate-400">{item.note}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className={SUB}>
              {selected.length === 0
                ? 'Select at least one algorithm to calculate a digest.'
                : `Selected: ${selectedLabels.join(', ')}. Changing the selection recalculates the digests for the current file.`}
            </p>
          </fieldset>

          {busy && (
            <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-700 dark:text-sky-300">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              {busyLabel || 'Hashing…'} Large files are read in full, so this can take a few seconds.
            </p>
          )}
        </div>
      </ToolPanel>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {file && !busy && (!rows || rows.length === 0) && !error && selected.length === 0 && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>No algorithm is selected, so nothing was calculated. Tick at least one algorithm above.</span>
        </div>
      )}

      {rows && rows.length > 0 && (
        <ToolPanel tone="output" title="Digests" description={`Hex fingerprints of “${file?.name}”, calculated from all ${(file?.size ?? 0).toLocaleString('en-US')} bytes.`} icon={<HashGlyph />}>
          <div className="space-y-3">
            <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
              Calculated {rows.map((row) => row.id).join(' + ')} for “{file?.name}”. The file was read locally and never uploaded.
            </p>
            <div className="grid gap-3" aria-label="Hash results">
              {rows.map((row) => (
                <article key={row.key} className={CARD} data-hash={row.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-slate-900">
                        <Binary className="h-3 w-3" aria-hidden="true" /> {row.id}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{row.label}</h4>
                      {row.legacy && (
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">Legacy</span>
                      )}
                    </div>
                    <ToolResultCopyButton value={row.hex} label={`Copy ${row.id}`} copiedLabel={`${row.id} copied`} />
                  </div>
                  <code className="mt-2 block select-all break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[12px] leading-5 text-slate-800 dark:border-white/10 dark:bg-black/40 dark:text-slate-200">
                    {row.hex}
                  </code>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{row.hex.length} hex characters</span>
                    <span>{row.hex.length * 4} bits</span>
                    <span className="inline-flex items-center gap-1"><Timer className="h-3 w-3" aria-hidden="true" /> {row.ms} ms</span>
                    <span>{row.note}</span>
                  </p>
                </article>
              ))}
            </div>
          </div>
        </ToolPanel>
      )}

      {file && (
        <ToolPanel tone="neutral" title="Verify against an expected hash" description="Paste a digest from a download page, release notes or a checksum file to check whether this file is exactly that copy." icon={<Scale className="h-4 w-4" />}>
          <div className="space-y-2">
            <label htmlFor="file-hash-expected" className={LABEL}>Expected hash (optional)</label>
            <input
              id="file-hash-expected"
              type="text"
              value={expected}
              onChange={(event) => setExpected(event.target.value)}
              placeholder="Paste a SHA-256, SHA-1, SHA-384 or SHA-512 digest"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby="file-hash-expected-hint"
              className={`${INPUT} font-mono text-xs`}
            />
            <p id="file-hash-expected-hint" className={SUB}>
              Upper or lower case is fine; spaces, colons, dashes and a leading “sha256:” are ignored. The algorithm is inferred from the digest length (40, 64, 96 or 128 hex characters).
            </p>
            {verification && (
              <div
                role={verification.state === 'invalid' || verification.state === 'mismatch' ? 'alert' : 'status'}
                data-expected-state={verification.state}
                className={
                  'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ' +
                  (verification.state === 'match'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : verification.state === 'mismatch' || verification.state === 'invalid'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300')
                }
              >
                {verification.state === 'match'
                  ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  : verification.state === 'mismatch' || verification.state === 'invalid'
                    ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    : <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{verification.message}</span>
              </div>
            )}
            {expected.trim() && (
              <button type="button" onClick={() => setExpected('')} className="text-[11px] font-semibold text-slate-500 underline-offset-2 hover:underline dark:text-slate-400">
                Clear the expected hash
              </button>
            )}
          </div>
        </ToolPanel>
      )}

      <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[11px] leading-5 text-slate-500 sm:grid-cols-3 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
        <p><strong className="text-slate-700 dark:text-slate-200">Not encryption.</strong> A hash is a one-way fingerprint, not a key. It cannot be reversed or used to decrypt anything.</p>
        <p><strong className="text-slate-700 dark:text-slate-200">Matching is not a safety check.</strong> An identical digest shows the bytes match that source. It does not prove the file is free of malware.</p>
        <p><strong className="text-slate-700 dark:text-slate-200">Local and size-limited.</strong> Files up to 100 MB are hashed in this tab with Web Crypto. Larger files are refused rather than partially hashed.</p>
      </div>
    </div>
  );
}

/** Small hash icon that is not exported by name from every lucide build. */
const HashGlyph: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="15" x2="20" y2="15" />
    <line x1="10" y1="3" x2="8" y2="21" /><line x1="16" y1="3" x2="14" y2="21" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* File Size Checker                                                    */
/* ------------------------------------------------------------------ */

type SizeEntry = {
  id: string;
  name: string;
  size: number;
  mime: string;
  lastModified: string;
  order: number;
};

const MODIFIED_FORMAT = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function SizeTool() {
  const [entries, setEntries] = useState<SizeEntry[]>([]);
  const orderRef = useRef(0);

  const add = (files: File[]) => {
    const next = files.map((file) => {
      orderRef.current += 1;
      return {
        id: `size-entry-${orderRef.current}`,
        name: file.name,
        size: file.size,
        mime: file.type || 'application/octet-stream',
        lastModified: MODIFIED_FORMAT.format(new Date(file.lastModified)),
        order: orderRef.current,
      };
    });
    setEntries((current) => {
      const merged = [...current, ...next];
      if (merged.length > 100) {
        return merged.slice(0, 100);
      }
      return merged;
    });
  };

  const remove = (id: string) => setEntries((current) => current.filter((entry) => entry.id !== id));
  const clear = () => setEntries([]);

  const total = entries.reduce((sum, entry) => sum + entry.size, 0);
  const single = entries.length === 1 ? entries[0] : null;
  const units = useMemo(() => sizeUnits(total), [total]);
  const decimalUnits = units.filter((row) => row.system === 'Decimal (1,000)');
  const binaryUnits = units.filter((row) => row.system === 'Binary (1,024)');
  const transfers = useMemo(() => transferEstimates(total), [total]);
  const blocks = diskBlocks(total);
  const blockSpace = blocks * 4096;

  return (
    <div className="space-y-5" data-file-tool="file-size-checker">
      <ToolPanel
        tone="input"
        title="File Size Checker"
        description="See a file’s exact size in bytes, in decimal and binary units, plus how long it would take to transfer. Add several files to total them up."
        icon={<HardDrive className="h-4 w-4" />}
      >
        <div className="space-y-4">
          <FileDropzone
            inputId="file-size-input"
            label={entries.length === 0 ? 'Choose a file (or several) to measure' : 'Add more files'}
            hint="Only the size, name, MIME type and date reported by the browser are read. Nothing is uploaded."
            maxSizeBytes={FILE_INSPECTOR_MAX_BYTES}
            maxSizeLabel="100 MB per file"
            multiple
            compact={entries.length > 0}
            onFiles={add}
          />
          {entries.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className={LABEL}>{entries.length === 1 ? 'Measured file' : `Measured files (${entries.length})`}</span>
                <button type="button" onClick={clear} className={RESET_BTN} data-action="reset">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Clear all
                </button>
              </div>
              <ul className="space-y-2">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-white/10 dark:bg-white/5">
                    <div className="min-w-0">
                      <p className="break-all font-semibold text-slate-800 dark:text-slate-100">{entry.name}</p>
                      <p className="mt-0.5 font-mono text-slate-500 dark:text-slate-400">
                        {entry.size.toLocaleString('en-US')} bytes · {formatBytesExact(entry.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(entry.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
                      aria-label={`Remove ${entry.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </ToolPanel>

      {entries.length > 0 && (
        <>
          <ToolPanel
            tone="output"
            title={single ? 'Size breakdown' : `Total size of ${entries.length} files`}
            description="The exact byte count is the source of truth; every other value is derived from it."
            icon={<Gauge className="h-4 w-4" />}
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white sm:col-span-2 lg:col-span-1 dark:border-white/10 dark:bg-white/[0.06]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 dark:text-slate-400">Raw Bytes</span>
                  <p className="mt-1 break-all font-mono text-xl font-bold leading-tight sm:text-2xl" data-bytes={total}>
                    {total.toLocaleString('en-US')} bytes
                  </p>
                  <p className="mt-1 text-[11px] text-slate-300 dark:text-slate-400">Exact size reported by the browser</p>
                </div>
                <div className={CARD}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Human Readable (binary)</span>
                  <p className="mt-1 font-mono text-lg font-bold text-rose-600 dark:text-rose-400">{formatBytesExact(total)}</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Using 1 KB = 1,024 bytes</p>
                </div>
                <div className={CARD}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Human Readable (decimal)</span>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">{humanSize(total)}</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Using 1 KB = 1,000 bytes</p>
                </div>
                <div className={CARD}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">MIME Type</span>
                  <p className="mt-1 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {single ? single.mime : `${entries.length} files`}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400" title={single ? single.lastModified : undefined}>
                    {single ? `Last modified ${single.lastModified}` : 'See each file below'}
                  </p>
                </div>
              </div>

              {!single && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <caption className="sr-only">Size and details for each measured file</caption>
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-white/5 dark:text-slate-400">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-bold">File</th>
                        <th scope="col" className="px-3 py-2 font-bold">Exact size</th>
                        <th scope="col" className="px-3 py-2 font-bold">Readable</th>
                        <th scope="col" className="px-3 py-2 font-bold">MIME type</th>
                        <th scope="col" className="px-3 py-2 font-bold">Last modified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry) => (
                        <tr key={entry.id} className="border-t border-slate-200 dark:border-white/10">
                          <th scope="row" className="max-w-[220px] break-all px-3 py-2 font-semibold text-slate-800 dark:text-slate-100">{entry.name}</th>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-700 dark:text-slate-200">{entry.size.toLocaleString('en-US')} bytes</td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-700 dark:text-slate-200">{formatBytesExact(entry.size)}</td>
                          <td className="break-all px-3 py-2 font-mono text-slate-600 dark:text-slate-300">{entry.mime}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">{entry.lastModified}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold dark:border-white/20 dark:bg-white/5">
                        <th scope="row" className="px-3 py-2 text-slate-800 dark:text-slate-100">Total ({entries.length} files)</th>
                        <td className="whitespace-nowrap px-3 py-2 font-mono">{total.toLocaleString('en-US')} bytes</td>
                        <td className="whitespace-nowrap px-3 py-2 font-mono">{formatBytesExact(total)}</td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400" colSpan={2}>—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <div className={CARD}>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Binary className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" /> Decimal units (1,000-based)
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Used on storage packaging, network speeds and most operating systems.</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {decimalUnits.map((row) => (
                      <div key={row.unit} className="rounded-lg bg-slate-50 px-2 py-2.5 dark:bg-white/5">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{row.unit}</dt>
                        <dd className="mt-0.5 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className={CARD}>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <HardDrive className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" /> Binary units (1,024-based)
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Used by Windows Explorer, many file managers and the “Human Readable” figure above.</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {binaryUnits.map((row) => (
                      <div key={row.unit} className="rounded-lg bg-slate-50 px-2 py-2.5 dark:bg-white/5">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{row.unit}</dt>
                        <dd className="mt-0.5 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            tone="neutral"
            title="Transfer time and disk space"
            description="Estimates derived from the total byte count. Real-world results depend on your connection and file system."
            icon={<Timer className="h-4 w-4" />}
          >
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {transfers.map((item) => (
                  <div key={item.mbps} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/[0.03]">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">{item.display}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">at {item.speed} line rate</p>
                  </div>
                ))}
              </div>
              <p className={SUB}>
                Theoretical transfer time at full line speed (bits ÷ 8 ÷ speed). Real uploads and downloads are slower because of overhead, latency and server limits.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-white/10 dark:bg-white/5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  <HardDrive className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> Disk space (4 KiB blocks)
                </span>
                <span className="font-mono text-slate-700 dark:text-slate-200">
                  {blocks.toLocaleString('en-US')} block{blocks === 1 ? '' : 's'} · up to {formatBytesExact(blockSpace)}
                </span>
              </div>
              <p className={SUB}>
                Many file systems store a file in 4,096-byte blocks, so a small file can use more space than its byte count suggests. This is an estimate; the exact figure depends on the file system.
              </p>
            </div>
          </ToolPanel>
        </>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[11px] leading-5 text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
        <strong className="text-slate-700 dark:text-slate-200">What is read:</strong> only the name, byte size, browser-reported MIME type and last-modified date that the browser exposes for the file. The contents are never opened or uploaded. A MIME type reported by the browser comes from the file name, so it can be blank or wrong — use the File Type Detector to check the real bytes.
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* File Type Detector                                                   */
/* ------------------------------------------------------------------ */

const CATEGORY_STYLES: Record<string, string> = {
  image: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  document: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  archive: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  audio: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  video: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
  font: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  executable: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  text: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
  unknown: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
};

const BASIS_COPY: Record<SignatureInspection['basis'], { label: string; detail: string }> = {
  signature: { label: 'Binary signature', detail: 'Decided by the magic bytes at the start of the file.' },
  text: { label: 'Text heuristic', detail: 'No binary signature matched. The bytes read as text, so the format is inferred from that text — not from a binary signature.' },
  none: { label: 'No signature matched', detail: 'The first bytes match no known format and do not read as text.' },
};

function TypeTool() {
  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<SignatureInspection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tokenRef = useRef(0);

  useEffect(() => () => { tokenRef.current += 1; }, []);

  const inspect = async (next: File) => {
    const token = ++tokenRef.current;
    setBusy(true);
    setError('');
    setInspection(null);
    try {
      const result = await inspectFileSignature(next);
      if (token !== tokenRef.current) return;
      setInspection(result);
    } catch (err) {
      if (token !== tokenRef.current) return;
      setError(errorText(err, 'The first bytes of this file could not be read. It may have moved or become unavailable.'));
    } finally {
      if (token === tokenRef.current) setBusy(false);
    }
  };

  const choose = (files: File[]) => {
    const next = files[0];
    if (!next) return;
    setFile(next);
    void inspect(next);
  };

  const clear = () => {
    tokenRef.current += 1;
    setFile(null);
    setInspection(null);
    setBusy(false);
    setError('');
  };

  const lastModified = file ? MODIFIED_FORMAT.format(new Date(file.lastModified)) : '';
  const isEmpty = Boolean(file && file.size === 0);
  const mismatch = Boolean(inspection && (!inspection.extensionMatch || !inspection.mimeMatch));
  const verdict = !inspection
    ? null
    : isEmpty
      ? { tone: 'warning' as const, title: 'Empty file — nothing to detect', body: 'The file has 0 bytes, so there is no content to identify. Check that it was saved or downloaded completely.' }
      : !inspection.extensionMatch
        ? {
          tone: 'warning' as const,
          title: 'The file name does not match the content',
          body: `The name ends in ${inspection.extension ? `.${inspection.extension}` : 'a dot'}, but the first bytes are ${/^[aeiou]/i.test(inspection.detectedFormat) ? 'an' : 'a'} ${inspection.detectedFormat} (${inspection.detectedMime}). The bytes are what the file really contains; consider renaming it or checking where it came from.`,
        }
        : !inspection.mimeMatch
          ? {
            tone: 'warning' as const,
            title: 'The browser MIME type does not match the content',
            body: `The browser reported “${inspection.browserMime}”, but the bytes are ${/^[aeiou]/i.test(inspection.detectedFormat) ? 'an' : 'a'} ${inspection.detectedFormat} (${inspection.detectedMime}). The browser usually guesses from the extension; the detected value comes from the content.`,
          }
          : inspection.basis === 'none'
            ? { tone: 'info' as const, title: 'No known format matched', body: 'The first bytes match no known binary signature and are not readable text. The file may be compressed, encrypted or a format this detector does not know.' }
            : {
              tone: 'success' as const,
              title: 'The content matches the file name',
              body: `The first bytes identify a ${inspection.detectedFormat}. That agrees with the extension and the browser’s MIME type.`,
            };

  return (
    <div className="space-y-5" data-file-tool="file-type-detector">
      <ToolPanel
        tone="input"
        title="File Type Detector"
        description="Check what a file really is by reading its first bytes (magic numbers) instead of trusting its name or the browser’s guess."
        icon={<FileSearch className="h-4 w-4" />}
      >
        <div className="space-y-4">
          <FileDropzone
            inputId="file-type-input"
            label={busy ? 'Inspecting the current file…' : file ? 'Choose a different file' : 'Choose a file to identify'}
            hint="Only the first 512 bytes are read. Nothing is uploaded and nothing is executed."
            maxSizeBytes={FILE_INSPECTOR_MAX_BYTES}
            maxSizeLabel="100 MB"
            compact={Boolean(file)}
            disabled={busy}
            onFiles={choose}
          />
          {file && (
            <SelectedFile
              file={file}
              detail={busy ? 'Reading the first bytes…' : inspection ? `Read ${inspection.bytesRead} byte${inspection.bytesRead === 1 ? '' : 's'}` : undefined}
              onClear={clear}
              disabled={busy}
            />
          )}
          {busy && (
            <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-700 dark:text-sky-300">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Reading the first bytes of “{file?.name}”…
            </p>
          )}
        </div>
      </ToolPanel>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {file && inspection && !busy && verdict && (
        <>
          <ToolPanel tone="output" title="Detection result" description="What the bytes say versus what the file name and browser claim." icon={<FileSearch className="h-4 w-4" />}>
            <div className="space-y-4">
              <div
                role="status"
                data-verdict={verdict.tone}
                className={
                  'flex items-start gap-2.5 rounded-xl border p-3.5 ' +
                  (verdict.tone === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : verdict.tone === 'warning'
                      ? 'border-amber-500/30 bg-amber-500/10'
                      : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5')
                }
              >
                {verdict.tone === 'success'
                  ? <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  : verdict.tone === 'warning'
                    ? <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    : <Info className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />}
                <div className="min-w-0">
                  <p className={'text-sm font-bold ' + (verdict.tone === 'success' ? 'text-emerald-800 dark:text-emerald-200' : verdict.tone === 'warning' ? 'text-amber-800 dark:text-amber-200' : 'text-slate-800 dark:text-slate-100')}>{verdict.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-700 dark:text-slate-300">{verdict.body}</p>
                </div>
              </div>

              {inspection.warnings.length > 0 && (
                <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> {inspection.warnings.length === 1 ? 'One thing to check' : `${inspection.warnings.length} things to check`}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700 dark:text-slate-300">
                    {inspection.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                  </ul>
                </div>
              )}

              <div className="grid gap-3 lg:grid-cols-2">
                <section className={CARD} aria-label="Detected from content">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Detected from content</h4>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <p className="text-lg font-bold leading-tight text-slate-900 dark:text-white" data-detected-format>{inspection.detectedFormat}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${CATEGORY_STYLES[inspection.category] || CATEGORY_STYLES.unknown}`}>
                      {inspection.category}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300" data-basis={inspection.basis}>
                      {BASIS_COPY[inspection.basis].label}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{BASIS_COPY[inspection.basis].detail}</p>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Detected MIME</dt>
                      <dd className="break-all font-mono font-semibold text-slate-900 dark:text-white" data-detected-mime>{inspection.detectedMime}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">MIME Type</dt>
                      <dd className="break-all font-mono font-semibold text-slate-900 dark:text-white">{inspection.detectedMime}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Browser-reported MIME</dt>
                      <dd className="break-all font-mono text-slate-700 dark:text-slate-200">{inspection.browserMime || 'Not reported'}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">File extension</dt>
                      <dd className="font-mono text-slate-700 dark:text-slate-200">{inspection.extension ? `.${inspection.extension}` : 'None'}</dd>
                    </div>
                  </dl>
                </section>

                <section className={CARD} aria-label="File facts">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">File facts</h4>
                  <dl className="mt-2 space-y-1.5 text-xs">
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                      <dt className="text-slate-500 dark:text-slate-400">File name</dt>
                      <dd className="break-all font-semibold text-slate-900 dark:text-white">{file.name}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Size</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-100">{file.size.toLocaleString('en-US')} bytes ({formatBytesExact(file.size)})</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Last Modified</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-100">{lastModified}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Bytes read for the check</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-100">{inspection.bytesRead.toLocaleString('en-US')} of {file.size.toLocaleString('en-US')}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
                      <dt className="text-slate-500 dark:text-slate-400">Extension agrees with content</dt>
                      <dd className={'font-semibold ' + (inspection.extensionMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')}>
                        {inspection.extensionMatch ? 'Yes' : 'No'}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              <section className={CARD} aria-label="Magic bytes">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Magic bytes</h4>
                <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                  <div className="min-w-0 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-black/30">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Signature</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-slate-900 dark:text-white" data-signature-hex>{inspection.signatureHex || '—'}</dd>
                  </div>
                  <div className="min-w-0 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-black/30">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">First 16 bytes (hex)</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs text-slate-800 dark:text-slate-200">{inspection.headerHex || '—'}</dd>
                  </div>
                  <div className="min-w-0 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-black/30">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">First 16 bytes (ASCII)</dt>
                    <dd className="mt-0.5 overflow-x-auto whitespace-pre font-mono text-xs text-slate-800 dark:text-slate-200">{inspection.headerText || '—'}</dd>
                  </div>
                </dl>
                {inspection.note && (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span>{inspection.note}</span>
                  </p>
                )}
              </section>
            </div>
          </ToolPanel>
        </>
      )}

      <div className={'rounded-xl border p-3.5 text-[11px] leading-5 ' + (mismatch || isEmpty ? 'border-amber-500/25 bg-amber-500/5 text-slate-600 dark:text-slate-300' : 'border-slate-200 bg-slate-50/70 text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400')}>
        <strong className="text-slate-700 dark:text-slate-200">A detected format is not a safety verdict.</strong> A valid PDF, ZIP, image or document can still be malicious. This tool reads at most the first 512 bytes, never opens or executes the file, and never uploads it. “Content matches the name” only means the bytes agree with the extension.
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                           */
/* ------------------------------------------------------------------ */

export const FileInspectorTool: React.FC<{ toolSlug: string }> = ({ toolSlug }) => {
  if (toolSlug === 'file-hash-checker') return <HashTool />;
  if (toolSlug === 'file-size-checker') return <SizeTool />;
  if (toolSlug === 'file-type-detector') return <TypeTool />;
  return null;
};

export default FileInspectorTool;
