import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileImage, Image as ImageIcon, Images, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { ProcessingProgress, type ProcessingProgressData } from '../components/ProcessingProgress';
import { copyToClipboard } from '../utils/clipboard';
import { aspectRatio, readImageDpi } from '../utils/imageMeta';
import { imageExtension, sniffImageKind, validateImageFile } from '../utils/imageFile';
import { ToolField, ToolNotice, ToolPanel } from '../components/ToolUI';
import {
  ToolResultActions, ToolResultContainer, ToolResultCopyButton, ToolResultDownloadButton,
  ToolResultHeader, ToolResultMetadata, ToolResultPreview,
} from '../components/tool-result/ToolResult';

const PANEL = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-white/10 dark:bg-[#08080b]';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-black/40 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';
const BTN = 'nova-accent-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const BTN2 = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-[var(--nova-accent)] dark:border-white/10 dark:text-slate-200';

const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToolPanel tone="input">
    <div className={`${PANEL} !border-0 !bg-transparent !p-0 !shadow-none space-y-4`}>{children}</div>
  </ToolPanel>
);
const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => {
  if (React.isValidElement(children)) {
    return <ToolField label={label} hint={hint} children={children as React.ReactElement<Record<string, unknown>>} />;
  }
  return (
    <div className="nova-tool-field">
      <span className="nova-tool-field-label">{label}</span>
      {children}
      {hint && <p className="nova-tool-field-hint">{hint}</p>}
    </div>
  );
};
const ErrorNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToolNotice tone="error">{children}</ToolNotice>
);

function saveBlob(filename: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const Out: React.FC<{ value: string; label?: string; filename?: string; mono?: boolean }> = ({ value, label = 'Result', filename = 'nova-result.txt', mono = true }) => {
  if (!value) return null;
  return (
    <ToolResultContainer status="success" label={label}>
      <ToolResultHeader title={label} status="success" statusLabel="Ready" headingLevel={3} />
      <ToolResultActions label={`${label} actions`}>
        <ToolResultCopyButton value={value} />
        <ToolResultDownloadButton value={value} filename={filename} />
      </ToolResultActions>
      <ToolResultPreview variant={mono ? 'code' : 'text'} output text={value} label={label} />
      <ToolResultMetadata items={[{ label: 'Characters', value: value.length.toLocaleString() }]} />
    </ToolResultContainer>
  );
};

const fmtSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const localIsoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const randomInt = (max: number) => {
  if (max <= 0) return 0;
  const limit = Math.floor(0xffffffff / max) * max;
  const buffer = new Uint32Array(1);
  let value = 0;
  do { crypto.getRandomValues(buffer); value = buffer[0]; } while (value >= limit);
  return value % max;
};

/* --------------------------------- images --------------------------------- */

export const Base64ToImageTool: React.FC = () => {
  const [raw, setRaw] = useState('');
  const [mime, setMime] = useState('image/png');
  const result = useMemo(() => {
    const value = raw.trim();
    if (!value) return null;
    if (value.length > 28_000_000) {
      return { error: 'This Base64 string is too long for the browser preview. Use an image smaller than about 20 MB.' };
    }
    const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
    const source = match ? value : `data:${mime};base64,${value.replace(/\s+/g, '')}`;
    const payload = source.slice(source.indexOf(',') + 1);
    let binary: string;
    try {
      binary = atob(payload);
    } catch {
      return { error: 'The Base64 text is not valid. Remove line breaks or check the characters.' };
    }
    // Decode the header only and confirm the bytes are a real PNG, JPEG, WebP or GIF.
    const prefix = binary.slice(0, 64);
    const bytes = new Uint8Array(prefix.length);
    for (let index = 0; index < prefix.length; index += 1) bytes[index] = prefix.charCodeAt(index);
    const kind = sniffImageKind(bytes);
    if (!kind || !['png', 'jpeg', 'webp', 'gif'].includes(kind)) {
      return { error: 'The decoded data is not a supported image. Use PNG, JPG, WebP or GIF.' };
    }
    return {
      source,
      type: `image/${kind}`,
      extension: imageExtension(kind),
    };
  }, [raw, mime]);
  return (
    <div className="nova-image-tool" data-image-tool="base64-to-image">
      <section className="nova-image-card">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><FileImage /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Decode</p>
              <h3 className="nova-image-card-title">Base64 to image</h3>
              <p className="nova-image-card-sub">Turn Base64 text or a data URL into a viewable, downloadable image. Decoding runs in your browser.</p>
            </div>
          </div>
        </header>
        <Field label="Base64 or data URL" hint="Paste raw Base64 text or a complete data:image/... URL.">
          <textarea className={INPUT} rows={7} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Image type for raw Base64">
          <select className={INPUT} value={mime} onChange={(e) => setMime(e.target.value)}>
            <option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/gif">GIF</option>
          </select>
        </Field>
        {result && 'error' in result && <ErrorNote>{result.error}</ErrorNote>}
        {result && 'source' in result && (
          <div className="nova-image-card nova-image-card--quiet">
            <div className="nova-image-preview-body nova-image-preview-body--plain">
              <img src={result.source} alt="Decoded preview" />
            </div>
            <div className="nova-image-actions">
              <a className="nova-image-btn nova-image-btn--secondary" href={result.source} download={`nova-image.${result.extension}`}><Download className="h-3.5 w-3.5" /> Download image</a>
              <button type="button" className="nova-image-btn nova-image-btn--secondary" onClick={() => setRaw('')}>Clear</button>
            </div>
          </div>
        )}
        <p className="nova-image-note">Large images become very long strings. If the browser slows down, decode a smaller file. The preview uses an image element, not raw HTML, so SVG markup is not executed.</p>
      </section>
    </div>
  );
};

export const FaviconGeneratorTool: React.FC = () => {
  const [source, setSource] = useState('');
  const [name, setName] = useState('');
  const [icons, setIcons] = useState<{ size: number; url: string; label: string }[]>([]);
  const [error, setError] = useState('');
  const fileSequence = useRef(0);
  const build = (dataUrl: string) => {
    const image = new Image();
    image.onload = () => {
      const sizes: [number, string][] = [[16, 'favicon-16x16.png'], [32, 'favicon-32x32.png'], [48, 'favicon-48x48.png'], [180, 'apple-touch-icon.png'], [192, 'pwa-192x192.png'], [512, 'pwa-512x512.png']];
      const next = sizes.map(([size, label]) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        if (context) {
          context.clearRect(0, 0, size, size);
          context.drawImage(image, 0, 0, size, size);
        }
        return { size, label, url: canvas.toDataURL('image/png') };
      });
      setIcons(next);
      setError('');
    };
    image.onerror = () => setError('That file could not be read as an image.');
    image.src = dataUrl;
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const sequence = ++fileSequence.current;
    setError('');
    // SVG needs text-header sniffing, so check real bytes instead of the MIME type.
    const checked = await validateImageFile(file, ['png', 'jpeg', 'webp', 'svg']);
    if (sequence !== fileSequence.current) return;
    if (!checked.ok) {
      setError(checked.error);
      setIcons([]);
      setSource('');
      return;
    }
    setName(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => {
      if (sequence !== fileSequence.current) return;
      const dataUrl = String(reader.result || '');
      setSource(dataUrl);
      build(dataUrl);
    };
    reader.onerror = () => {
      if (sequence !== fileSequence.current) return;
      setError('That file could not be read. Try choosing it again.');
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="nova-image-tool" data-image-tool="favicon-generator">
      <section className="nova-image-card">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><Images /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">App icons</p>
              <h3 className="nova-image-card-title">Favicon generator</h3>
              <p className="nova-image-card-sub">Create favicon, Apple touch and PWA icon sizes from one square image.</p>
            </div>
          </div>
        </header>
        <FileDropzone label="Square source image" hint="A square PNG or SVG logo works best. Every icon is generated in your browser." accept="image/png,image/jpeg,image/webp,image/svg+xml" maxSizeBytes={50 * 1024 * 1024} compact onFiles={([file]) => onFile(file)} />
        {error && <ErrorNote>{error}</ErrorNote>}
        {source && <img src={source} alt="Source preview" className="nova-image-thumb" />}
        {!!icons.length && (
          <div className="nova-image-icon-grid">
            {icons.map((icon) => (
              <div key={icon.size} className="nova-image-icon-card">
                <img src={icon.url} alt={`${icon.size} by ${icon.size} icon`} />
                <p className="nova-image-icon-size">{icon.size} × {icon.size}</p>
                <a className="nova-image-btn nova-image-btn--secondary" href={icon.url} download={name ? `${name}-${icon.label}` : icon.label}>Download</a>
              </div>
            ))}
          </div>
        )}
        <p className="nova-image-note">Download each size, or use the 512 px file as your web app manifest icon. Transparent PNG input keeps clean edges.</p>
      </section>
    </div>
  );
};

export const UnitPriceTool: React.FC = () => {
  const [priceA, setPriceA] = useState(10);
  const [qtyA, setQtyA] = useState(2);
  const [priceB, setPriceB] = useState(4);
  const [qtyB, setQtyB] = useState(0.5);
  const [unit, setUnit] = useState('kg');
  const perA = qtyA > 0 ? priceA / qtyA : NaN;
  const perB = qtyB > 0 ? priceB / qtyB : NaN;
  const cheaper = Number.isFinite(perA) && Number.isFinite(perB) ? (perA === perB ? 'Both offers cost the same per unit.' : perA < perB ? 'Offer A has the lower unit price.' : 'Offer B has the lower unit price.') : '';
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_100px]">
        <Field label="Offer A price"><input type="number" min={0} step="0.01" className={INPUT} value={priceA} onChange={(e) => setPriceA(Number(e.target.value) || 0)} /></Field>
        <Field label="Offer A quantity"><input type="number" min={0} step="0.01" className={INPUT} value={qtyA} onChange={(e) => setQtyA(Number(e.target.value) || 0)} /></Field>
        <Field label="Unit"><input className={INPUT} value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label="Offer B price"><input type="number" min={0} step="0.01" className={INPUT} value={priceB} onChange={(e) => setPriceB(Number(e.target.value) || 0)} /></Field>
        <Field label="Offer B quantity"><input type="number" min={0} step="0.01" className={INPUT} value={qtyB} onChange={(e) => setQtyB(Number(e.target.value) || 0)} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Offer A per {unit || 'unit'}</span><p className="text-2xl font-bold nova-accent-text">{Number.isFinite(perA) ? perA.toFixed(2) : '—'}</p></div>
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>Offer B per {unit || 'unit'}</span><p className="text-2xl font-bold nova-accent-text">{Number.isFinite(perB) ? perB.toFixed(2) : '—'}</p></div>
      </div>
      {cheaper && <p className="rounded-xl border border-emerald-300/50 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300">{cheaper}</p>}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Unit price = price ÷ quantity. Compare offers only when the quality and the unit are the same.</p>
    </Panel>
  );
};

interface ImageInfo {
  name: string;
  type: string;
  format: string;
  size: number;
  modified: string;
  width: number;
  height: number;
  ratio: string;
  dpi: string;
  preview: string;
}

/** Read the file signature so the format is right even when the MIME type is empty. */
function detectFormat(bytes: Uint8Array): string {
  const starts = (values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'PNG';
  if (starts([0xff, 0xd8, 0xff])) return 'JPEG';
  if (starts([0x47, 0x49, 0x46, 0x38])) return 'GIF';
  if (starts([0x52, 0x49, 0x46, 0x46]) && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'WebP';
  if (starts([0x42, 0x4d])) return 'BMP';
  if (String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp') return 'AVIF or HEIF';
  return 'Unknown';
}

export const ImageMetadataTool: React.FC = () => {
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const previewRef = useRef<string | null>(null);

  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|avif|heic)$/i.test(file.name)) {
      setError('Choose an image file such as PNG, JPEG, WebP, GIF or AVIF.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('Use an image smaller than 50 MB.');
      return;
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const format = detectFormat(bytes);
    if (format === 'Unknown') {
      setError('This file does not look like a supported image.');
      return;
    }
    const dpi = readImageDpi(bytes);

    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const preview = URL.createObjectURL(file);
    previewRef.current = preview;
    const image = new Image();
    image.onload = () => setInfo({
      name: file.name,
      type: file.type || 'Not reported by the browser',
      format,
      size: file.size,
      modified: new Date(file.lastModified).toLocaleString(),
      width: image.naturalWidth,
      height: image.naturalHeight,
      ratio: aspectRatio(image.naturalWidth, image.naturalHeight),
      dpi: dpi ? `${dpi.x} × ${dpi.y} DPI (${dpi.source})` : 'Not stored in this file',
      preview,
    });
    image.onerror = () => {
      setError('The image dimensions could not be read. The file may be damaged.');
      URL.revokeObjectURL(preview);
      previewRef.current = null;
    };
    image.src = preview;
  };

  const report = info
    ? [
        `File: ${info.name}`,
        `Format: ${info.format}`,
        `MIME type: ${info.type}`,
        `Size: ${fmtSize(info.size)} (${info.size.toLocaleString()} bytes)`,
        `Dimensions: ${info.width} × ${info.height} px`,
        `Aspect ratio: ${info.ratio}`,
        `Megapixels: ${((info.width * info.height) / 1e6).toFixed(2)}`,
        `DPI: ${info.dpi}`,
        `Last modified: ${info.modified}`,
      ].join('\n')
    : '';

  const copyReport = async () => {
    if (!report) return;
    if (await copyToClipboard(report)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="nova-image-tool" data-image-tool="image-metadata-viewer">
      <section className="nova-image-card">
        <header className="nova-image-card-head">
          <div className="nova-image-card-heading">
            <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
            <div className="min-w-0">
              <p className="nova-image-kicker">Inspect</p>
              <h3 className="nova-image-card-title">Image metadata viewer</h3>
              <p className="nova-image-card-sub">See the file format, pixel size, aspect ratio and print resolution. The file stays on your device.</p>
            </div>
          </div>
        </header>
        <FileDropzone label="Image file" hint="PNG, JPEG, WebP, GIF, BMP or AVIF. The file stays on your device." accept="image/*" maxSizeBytes={50 * 1024 * 1024} compact onFiles={([file]) => onFile(file)} />
        {error && <ErrorNote>{error}</ErrorNote>}
        {info && (
          <div className="nova-image-card nova-image-card--quiet">
            <div className="nova-image-meta-layout">
              <img src={info.preview} alt={info.name} className="nova-image-thumb" />
              <dl className="nova-image-meta-grid">
                {[['File name', info.name], ['Format', info.format], ['Size', fmtSize(info.size)], ['Dimensions', `${info.width} × ${info.height}`], ['Aspect ratio', info.ratio], ['Megapixels', ((info.width * info.height) / 1e6).toFixed(2)], ['DPI', info.dpi], ['Last modified', info.modified]].map(([key, value]) => (
                  <div key={key} className="nova-image-meta"><dt>{key}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            </div>
            <div className="nova-image-actions">
              <button type="button" className="nova-image-btn nova-image-btn--secondary" onClick={copyReport}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy report'}
              </button>
              <a
                className="nova-image-btn nova-image-btn--secondary"
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(report)}`}
                download={`${info.name.replace(/\.[^.]+$/, '')}-metadata.txt`}
              >
                <Download className="h-3.5 w-3.5" /> Download report
              </a>
            </div>
          </div>
        )}
        <p className="nova-image-note">DPI is read from the PNG pHYs chunk, the JPEG JFIF header or the JPEG EXIF block. Camera EXIF fields such as GPS are not read or displayed.</p>
      </section>
    </div>
  );
};

/* ----------------------------------- pdf ---------------------------------- */

const loadPdfLib = () => import('pdf-lib');

export const PdfPageCountTool: React.FC = () => {
  const [result, setResult] = useState<{ pages: number; size: number; name: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(''); setResult(null);
    setOpStatus('running');
    setOpProgress({ stage: 'Opening PDF', percent: null, detail: file.name });
    try {
      const { PDFDocument } = await loadPdfLib();
      setOpProgress({ stage: 'Counting pages', percent: 70, detail: file.name });
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const pages = doc.getPageCount();
      setResult({ pages, size: file.size, name: file.name });
      setOpStatus('success');
      setOpProgress({ stage: 'Page count ready', percent: 100, detail: `${pages} page${pages === 1 ? '' : 's'}` });
    } catch {
      setError('This PDF could not be opened. It may be encrypted, damaged, or not a PDF file.');
      setOpStatus('error');
      setOpProgress({ stage: 'Could not open PDF', percent: null, detail: file.name });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel>
      <FileDropzone label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={50 * 1024 * 1024} compact onFiles={([file]) => onFile(file)} />
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Reading PDF' : opStatus === 'success' ? 'PDF read' : 'Could not read PDF'}
          delayMs={150}
        />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {result && (
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <span className={LABEL}>Page count</span>
          <p className="text-4xl font-bold nova-accent-text">{result.pages}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{result.name} · {fmtSize(result.size)}</p>
        </div>
      )}
    </Panel>
  );
};

export const PdfMetadataTool: React.FC = () => {
  const [rows, setRows] = useState<[string, string][]>([]);
  const [error, setError] = useState('');
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setRows([]);
    try {
      const { PDFDocument } = await loadPdfLib();
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const date = (value?: Date) => (value ? value.toLocaleString() : 'Not set');
      setRows([
        ['File name', file.name],
        ['Page count', String(doc.getPageCount())],
        ['Title', doc.getTitle() || 'Not set'],
        ['Author', doc.getAuthor() || 'Not set'],
        ['Subject', doc.getSubject() || 'Not set'],
        ['Creator', doc.getCreator() || 'Not set'],
        ['Producer', doc.getProducer() || 'Not set'],
        ['Created', date(doc.getCreationDate())],
        ['Modified', date(doc.getModificationDate())],
      ]);
    } catch {
      setError('This PDF metadata could not be read. The file may be encrypted or damaged.');
    }
  };
  return (
    <Panel>
      <FileDropzone label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={50 * 1024 * 1024} compact onFiles={([file]) => onFile(file)} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!!rows.length && (
        <dl className="divide-y divide-slate-100 text-xs dark:divide-white/5">
          {rows.map(([key, value]) => <div key={key} className="flex flex-wrap justify-between gap-2 py-2"><dt className="font-semibold text-slate-500 dark:text-slate-400">{key}</dt><dd className="text-right text-slate-800 dark:text-slate-100">{value}</dd></div>)}
        </dl>
      )}
    </Panel>
  );
};

export const PdfWatermarkTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('DRAFT');
  const [opacity, setOpacity] = useState(0.25);
  const [size, setSize] = useState(42);
  const [diagonal, setDiagonal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [opProgress, setOpProgress] = useState<ProcessingProgressData | null>(null);
  const [opStatus, setOpStatus] = useState<'running' | 'success' | 'error'>('running');
  const apply = async () => {
    if (!file) { setError('Choose a PDF file first.'); return; }
    if (!text.trim()) { setError('Enter the watermark text.'); return; }
    setBusy(true); setError('');
    setOpStatus('running');
    setOpProgress({ stage: 'Loading PDF', percent: null, detail: file.name });
    try {
      const { PDFDocument, StandardFonts, degrees, rgb } = await loadPdfLib();
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const color = rgb(0.55, 0.55, 0.6);
      const pages = doc.getPages();
      pages.forEach((page, index) => {
        setOpProgress({
          stage: 'Adding watermark to pages',
          percent: Math.min(95, Math.round((index / Math.max(1, pages.length)) * 90)),
          page: index + 1,
          pageTotal: pages.length,
          detail: file.name,
        });
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(text, size);
        const textHeight = font.heightAtSize(size);
        page.drawText(text, {
          x: (width - textWidth) / 2,
          y: (height - textHeight) / 2,
          size,
          font,
          color,
          opacity,
          rotate: diagonal ? degrees(45) : degrees(0),
        });
      });
      setOpProgress({ stage: 'Building watermarked PDF', percent: 96, detail: `${pages.length} page(s)` });
      const bytes = await doc.save();
      const output = new Uint8Array(bytes);
      saveBlob(file.name.replace(/\.pdf$/i, '') + '-watermarked.pdf', output, 'application/pdf');
      setOpStatus('success');
      setOpProgress({ stage: 'Watermarked PDF ready', percent: 100, detail: `${pages.length} page(s) watermarked and downloaded` });
    } catch {
      setError('The watermark could not be added. The PDF may be encrypted or damaged.');
      setOpStatus('error');
      setOpProgress({ stage: 'Watermark failed', percent: null, detail: 'The PDF may be encrypted or damaged.' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel>
      <FileDropzone label="PDF file" accept="application/pdf,.pdf" maxSizeBytes={50 * 1024 * 1024} compact onFiles={([file]) => setFile(file || null)} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Watermark text"><input className={INPUT} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label="Font size"><input type="number" min={8} max={160} className={INPUT} value={size} onChange={(e) => setSize(Math.min(160, Math.max(8, Number(e.target.value) || 42)))} /></Field>
        <Field label="Opacity"><input type="range" min={0.05} max={0.8} step={0.05} className="w-full" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></Field>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"><input type="checkbox" checked={diagonal} onChange={(e) => setDiagonal(e.target.checked)} /> Diagonal placement</label>
      {opProgress && (
        <ProcessingProgress
          data={opProgress}
          status={opStatus}
          title={opStatus === 'running' ? 'Adding watermark' : opStatus === 'success' ? 'Watermarked PDF ready' : 'Watermark failed'}
          delayMs={150}
        />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" className={BTN} onClick={apply} disabled={busy} data-action="primary">{busy ? 'Adding watermark…' : 'Add watermark and download'}</button>
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">Each page receives the same text, centred in the page. The result downloads as a new file; your original PDF is not changed.</p>
    </Panel>
  );
};

/* ---------------------------------- time ---------------------------------- */

const ZONES: { id: string; label: string }[] = [
  { id: 'UTC', label: 'UTC' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Sao_Paulo', label: 'São Paulo' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Paris', label: 'Paris' },
  { id: 'Europe/Berlin', label: 'Berlin' },
  { id: 'Africa/Cairo', label: 'Cairo' },
  { id: 'Africa/Lagos', label: 'Lagos' },
  { id: 'Asia/Dubai', label: 'Dubai' },
  { id: 'Asia/Kolkata', label: 'Kolkata' },
  { id: 'Asia/Singapore', label: 'Singapore' },
  { id: 'Asia/Shanghai', label: 'Shanghai' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Australia/Sydney', label: 'Sydney' },
  { id: 'Pacific/Auckland', label: 'Auckland' },
];

export const WorldClockTool: React.FC = () => {
  const [selected, setSelected] = useState<string[]>(['UTC', 'Europe/London', 'America/New_York', 'Asia/Kolkata']);
  const [now, setNow] = useState(() => new Date());
  const [addition, setAddition] = useState('Asia/Tokyo');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <Panel>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><Field label="Add a time zone"><select className={INPUT} value={addition} onChange={(e) => setAddition(e.target.value)}>{ZONES.map((zone) => <option key={zone.id} value={zone.id}>{zone.label} ({zone.id})</option>)}</select></Field></div>
        <button type="button" className={BTN} onClick={() => setSelected((prev) => prev.includes(addition) ? prev : [...prev, addition])}><Plus className="h-4 w-4" /> Add</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {selected.map((zone) => {
          const item = ZONES.find((entry) => entry.id === zone);
          const time = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
          const day = new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' }).format(now);
          return (
            <div key={zone} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{item?.label || zone}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{zone} · {day}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-bold nova-accent-text">{time}</span>
                <button type="button" aria-label={`Remove ${zone}`} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500" onClick={() => setSelected((prev) => prev.filter((value) => value !== zone))}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Times use your device clock and the browser time-zone database. They update every second while the page is open.</p>
    </Panel>
  );
};

export const CountdownTimerTool: React.FC = () => {
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [remaining, setRemaining] = useState(300);
  const [running, setRunning] = useState(false);
  const endRef = useRef(0);
  const total = Math.max(1, Math.floor(minutes) * 60 + Math.floor(seconds));
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setRunning(false);
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);
  const start = () => {
    const duration = remaining > 0 && remaining < total ? remaining : total;
    setRemaining(duration);
    endRef.current = Date.now() + duration * 1000;
    setRunning(true);
  };
  const reset = () => { setRunning(false); setRemaining(total); };
  const display = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  const percent = total ? Math.min(100, Math.max(0, ((total - remaining) / total) * 100)) : 0;
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Minutes"><input type="number" min={0} max={999} className={INPUT} value={minutes} onChange={(e) => { const next = Math.max(0, Number(e.target.value) || 0); setMinutes(next); if (!running) setRemaining(next * 60 + seconds); }} /></Field>
        <Field label="Seconds"><input type="number" min={0} max={59} className={INPUT} value={seconds} onChange={(e) => { const next = Math.min(59, Math.max(0, Number(e.target.value) || 0)); setSeconds(next); if (!running) setRemaining(minutes * 60 + next); }} /></Field>
      </div>
      <div className="rounded-2xl border border-slate-200 p-6 text-center dark:border-white/10">
        <p className="font-mono text-5xl font-bold nova-accent-text" role="timer" aria-live="off">{display}</p>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full nova-accent-bg transition-all" style={{ width: `${percent}%` }} /></div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{running ? 'Counting down' : remaining === 0 ? 'Time is up' : 'Ready'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} onClick={running ? () => setRunning(false) : start} data-action="primary">{running ? 'Pause' : 'Start'}</button>
        <button type="button" className={BTN2} onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">The timer stays accurate while this tab is open. Keep the page visible for the clearest moment-to-moment display.</p>
    </Panel>
  );
};

/* -------------------------------- generators ------------------------------- */

export const PinGeneratorTool: React.FC = () => {
  const [length, setLength] = useState(4);
  const [count, setCount] = useState(5);
  const [leadingZero, setLeadingZero] = useState(true);
  const [pins, setPins] = useState<string[]>([]);
  const generate = () => {
    const digits = Math.min(12, Math.max(4, Math.floor(length)));
    const amount = Math.min(50, Math.max(1, Math.floor(count)));
    const next = Array.from({ length: amount }, () => {
      let pin = '';
      for (let i = 0; i < digits; i += 1) pin += String(randomInt(10));
      if (!leadingZero && pin.startsWith('0')) pin = String(1 + randomInt(9)) + pin.slice(1);
      return pin;
    });
    setPins(next);
  };
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Digits (4–12)"><input type="number" min={4} max={12} className={INPUT} value={length} onChange={(e) => setLength(Number(e.target.value) || 4)} /></Field>
        <Field label="How many (1–50)"><input type="number" min={1} max={50} className={INPUT} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} /></Field>
        <label className="flex items-center gap-2 pt-6 text-xs font-medium text-slate-600 dark:text-slate-300"><input type="checkbox" checked={leadingZero} onChange={(e) => setLeadingZero(e.target.checked)} /> Allow a leading zero</label>
      </div>
      <button type="button" className={BTN} onClick={generate} data-action="primary">Generate PINs</button>
      <Out value={pins.join('\n')} label="PIN codes" filename="nova-pins.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Codes use the browser cryptographic random generator. Avoid a PIN that matches a birthday, year, or repeated pattern.</p>
    </Panel>
  );
};

const ADJECTIVES = ['swift', 'clever', 'silent', 'bright', 'cosmic', 'rapid', 'calm', 'bold', 'neon', 'lunar', 'solar', 'vivid', 'quiet', 'sharp', 'kind', 'frosty'];
const NOUNS = ['falcon', 'otter', 'comet', 'river', 'cipher', 'pixel', 'orbit', 'ember', 'willow', 'badger', 'harbor', 'sparrow', 'cedar', 'quartz', 'kite', 'beacon'];

export const UsernameGeneratorTool: React.FC = () => {
  const [count, setCount] = useState(6);
  const [separator, setSeparator] = useState('_');
  const [digits, setDigits] = useState(2);
  const [capitalize, setCapitalize] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const generate = () => {
    const amount = Math.min(50, Math.max(1, Math.floor(count)));
    const next = Array.from({ length: amount }, () => {
      const adjective = ADJECTIVES[randomInt(ADJECTIVES.length)];
      const noun = NOUNS[randomInt(NOUNS.length)];
      const first = capitalize ? adjective[0].toUpperCase() + adjective.slice(1) : adjective;
      const second = capitalize ? noun[0].toUpperCase() + noun.slice(1) : noun;
      const tail = digits > 0 ? separator + String(randomInt(10 ** digits)).padStart(digits, '0') : '';
      return `${first}${separator}${second}${tail}`;
    });
    setNames([...new Set(next)]);
  };
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="How many"><input type="number" min={1} max={50} className={INPUT} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} /></Field>
        <Field label="Separator"><select className={INPUT} value={separator} onChange={(e) => setSeparator(e.target.value)}><option value="_">Underscore</option><option value="-">Hyphen</option><option value=".">Dot</option><option value="">None</option></select></Field>
        <Field label="Trailing digits"><select className={INPUT} value={digits} onChange={(e) => setDigits(Number(e.target.value))}><option value={0}>None</option><option value={2}>2</option><option value={3}>3</option><option value={4}>4</option></select></Field>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"><input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} /> Capitalise each word</label>
      <button type="button" className={BTN} onClick={generate} data-action="primary">Generate usernames</button>
      <Out value={names.join('\n')} label="Username ideas" filename="nova-usernames.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Check that a username is available and acceptable for the service you plan to use.</p>
    </Panel>
  );
};

export const RandomDateTool: React.FC = () => {
  const today = localIsoDate(new Date());
  const [start, setStart] = useState('2020-01-01');
  const [end, setEnd] = useState(today);
  const [count, setCount] = useState(5);
  const [dates, setDates] = useState<string[]>([]);
  const [error, setError] = useState('');
  const generate = () => {
    const from = new Date(start + 'T00:00:00');
    const to = new Date(end + 'T00:00:00');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) { setError('Choose two valid dates.'); return; }
    const min = Math.min(from.getTime(), to.getTime());
    const max = Math.max(from.getTime(), to.getTime());
    const amount = Math.min(100, Math.max(1, Math.floor(count)));
    const unique = new Set<string>();
    let guard = 0;
    while (unique.size < amount && guard < amount * 50 && max > min) {
      const time = min + randomInt(Math.max(1, Math.floor((max - min) / 86400000) + 1)) * 86400000;
      unique.add(localIsoDate(new Date(time)));
      guard += 1;
    }
    setError('');
    setDates([...unique].sort());
  };
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Earliest date"><input type="date" className={INPUT} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Latest date"><input type="date" className={INPUT} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label="How many"><input type="number" min={1} max={100} className={INPUT} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} /></Field>
      </div>
      <button type="button" className={BTN} onClick={generate} data-action="primary">Generate dates</button>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Out value={dates.join('\n')} label="Random dates" filename="nova-random-dates.txt" />
    </Panel>
  );
};

/* ---------------------------------- web seo -------------------------------- */

export const SitemapGeneratorTool: React.FC = () => {
  const [urls, setUrls] = useState('https://example.com/\nhttps://example.com/about');
  const [changefreq, setChangefreq] = useState('monthly');
  const [priority, setPriority] = useState('0.8');
  const [out, setOut] = useState('');
  const [error, setError] = useState('');
  const build = () => {
    const list = urls.split(/\s+/).map((item) => item.trim()).filter(Boolean);
    if (!list.length) { setError('Add at least one URL.'); setOut(''); return; }
    const invalid = list.find((item) => {
      try { const url = new URL(item); return !/^https?:$/.test(url.protocol); } catch { return true; }
    });
    if (invalid) { setError(`This entry is not a complete http(s) URL: ${invalid}`); setOut(''); return; }
    const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const body = list.map((url) => `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`;
    setError('');
    setOut(xml);
  };
  return (
    <Panel>
      <Field label="URLs" hint="One complete URL per line. Only pages on the same site belong in one sitemap.">
        <textarea className={INPUT} rows={7} value={urls} onChange={(e) => setUrls(e.target.value)} spellCheck={false} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Change frequency"><select className={INPUT} value={changefreq} onChange={(e) => setChangefreq(e.target.value)}>{['daily', 'weekly', 'monthly', 'yearly'].map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>
        <Field label="Priority"><select className={INPUT} value={priority} onChange={(e) => setPriority(e.target.value)}>{['0.3', '0.5', '0.8', '1.0'].map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>
      </div>
      <div className="flex gap-2">
        <button type="button" className={BTN} onClick={build} data-action="primary">Build sitemap</button>
        <button type="button" className={BTN2} onClick={() => { setUrls(''); setOut(''); setError(''); }}>Clear</button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Out value={out} label="sitemap.xml" filename="sitemap.xml" />
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">Priority and change frequency are hints, not guarantees. Submit the file through your search console after you upload it.</p>
    </Panel>
  );
};

export const UtmBuilderTool: React.FC = () => {
  const [base, setBase] = useState('https://example.com/landing');
  const [source, setSource] = useState('newsletter');
  const [medium, setMedium] = useState('email');
  const [campaign, setCampaign] = useState('spring-launch');
  const [term, setTerm] = useState('');
  const [content, setContent] = useState('');
  const result = useMemo(() => {
    try {
      const url = new URL(base);
      if (!/^https?:$/.test(url.protocol)) return { error: 'Use a full http or https URL.' };
      if (!source.trim() || !medium.trim() || !campaign.trim()) return { error: 'Source, medium and campaign are required.' };
      const pairs: [string, string][] = [['utm_source', source], ['utm_medium', medium], ['utm_campaign', campaign], ['utm_term', term], ['utm_content', content]];
      pairs.forEach(([key, value]) => { if (value.trim()) url.searchParams.set(key, value.trim()); else url.searchParams.delete(key); });
      return { url: url.toString() };
    } catch {
      return { error: 'Enter a valid full URL, including https://.' };
    }
  }, [base, source, medium, campaign, term, content]);
  return (
    <Panel>
      <Field label="Destination URL"><input className={INPUT} value={base} onChange={(e) => setBase(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Source (required)"><input className={INPUT} value={source} onChange={(e) => setSource(e.target.value)} placeholder="newsletter" /></Field>
        <Field label="Medium (required)"><input className={INPUT} value={medium} onChange={(e) => setMedium(e.target.value)} placeholder="email" /></Field>
        <Field label="Campaign (required)"><input className={INPUT} value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="spring-launch" /></Field>
        <Field label="Term (optional)"><input className={INPUT} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
        <Field label="Content (optional)"><input className={INPUT} value={content} onChange={(e) => setContent(e.target.value)} /></Field>
      </div>
      {result.error ? <ErrorNote>{result.error}</ErrorNote> : <Out value={result.url || ''} label="Tagged link" filename="nova-utm-link.txt" />}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Existing query values with the same utm_ names are replaced. The link is encoded by the browser URL API.</p>
    </Panel>
  );
};

export const WordDensityTool: React.FC = () => {
  const [text, setText] = useState('NOVA Tools keeps small jobs quick. Paste an article to review its word density and repeated phrases.');
  const rows = useMemo(() => {
    const words = (text.toLowerCase().match(/[a-z0-9']+/g) || []);
    if (!words.length) return [];
    const counts = new Map<string, number>();
    words.forEach((word) => counts.set(word, (counts.get(word) || 0) + 1));
    return [...counts.entries()].map(([word, count]) => ({ word, count, density: (count / words.length) * 100 })).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, 20);
  }, [text]);
  return (
    <Panel>
      <Field label="Content"><textarea className={INPUT} rows={8} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      {rows.length ? (
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div key={row.word} className="flex items-center gap-3 text-xs">
              <span className="w-28 shrink-0 truncate font-mono text-slate-700 dark:text-slate-200">{row.word}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full nova-accent-bg" style={{ width: `${Math.min(100, row.density * 4)}%` }} /></div>
              <span className="w-24 shrink-0 text-right text-slate-500 dark:text-slate-400">{row.count} · {row.density.toFixed(2)}%</span>
            </div>
          ))}
        </div>
      ) : <p className="text-xs text-slate-500">Add text to see the most used words.</p>}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Density is the word count divided by all words. Very high values can signal repetitive copy; it is not a search-ranking promise.</p>
    </Panel>
  );
};

/* --------------------------------- encoding -------------------------------- */

export const Rot13Tool: React.FC = () => {
  const [text, setText] = useState('Hello NOVA');
  const out = useMemo(() => text.replace(/[a-z]/gi, (char) => {
    const base = char <= 'Z' ? 65 : 97;
    return String.fromCharCode(((char.charCodeAt(0) - base + 13) % 26) + base);
  }), [text]);
  return (
    <Panel>
      <Field label="Text (encoded or plain)"><textarea className={INPUT} rows={6} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <Out value={out} label="ROT13 result" filename="nova-rot13.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">ROT13 is a reversible letter substitution, not encryption. Applying it twice returns the original text.</p>
    </Panel>
  );
};

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '@': '.--.-.',
};

export const MorseTool: React.FC = () => {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [text, setText] = useState('NOVA tools');
  const [error, setError] = useState('');
  const out = useMemo(() => {
    if (!text.trim()) return '';
    if (mode === 'encode') {
      return text.toUpperCase().split('').map((char) => {
        if (char === ' ') return '/';
        return MORSE[char] || '';
      }).filter(Boolean).join(' ');
    }
    const reverse = Object.fromEntries(Object.entries(MORSE).map(([letter, code]) => [code, letter]));
    const decoded = text.trim().split(/\s+/).map((token) => token === '/' ? ' ' : reverse[token] || '').join('');
    if (!decoded.trim()) { setError('No valid Morse code was found. Use dots, dashes, spaces and / between words.'); return ''; }
    setError('');
    return decoded;
  }, [text, mode]);
  return (
    <Panel>
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode('encode')} className={mode === 'encode' ? BTN : BTN2}>Text → Morse</button>
        <button type="button" onClick={() => setMode('decode')} className={mode === 'decode' ? BTN : BTN2}>Morse → text</button>
      </div>
      <Field label={mode === 'encode' ? 'Plain text' : 'Morse code'}><textarea className={INPUT} rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Out value={out} label="Output" filename="nova-morse.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Letters are separated by a space and words by a slash. Unsupported symbols are skipped.</p>
    </Panel>
  );
};

export const TextToBinaryTool: React.FC = () => {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [text, setText] = useState('NOVA');
  const [error, setError] = useState('');
  const out = useMemo(() => {
    try {
      if (mode === 'encode') {
        const bytes = new TextEncoder().encode(text);
        return Array.from(bytes).map((byte) => byte.toString(2).padStart(8, '0')).join(' ');
      }
      const bits = text.replace(/[^01]/g, '');
      if (bits.length % 8 !== 0) { setError('The bit count must be a multiple of 8.'); return ''; }
      const bytes = new Uint8Array(bits.length / 8);
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
      setError('');
      return new TextDecoder().decode(bytes);
    } catch {
      setError('The binary input could not be decoded as UTF-8 text.');
      return '';
    }
  }, [text, mode]);
  return (
    <Panel>
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode('encode')} className={mode === 'encode' ? BTN : BTN2}>Text → binary</button>
        <button type="button" onClick={() => setMode('decode')} className={mode === 'decode' ? BTN : BTN2}>Binary → text</button>
      </div>
      <Field label={mode === 'encode' ? 'Text' : 'Binary'}><textarea className={INPUT} rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Out value={out} label="Output" filename="nova-binary.txt" />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Text is converted to UTF-8 bytes first, so accented letters and emoji survive a round trip.</p>
    </Panel>
  );
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
};

export const HmacTool: React.FC = () => {
  const [message, setMessage] = useState('NOVA Tools');
  const [secret, setSecret] = useState('');
  const [algorithm, setAlgorithm] = useState('SHA-256');
  const [format, setFormat] = useState<'hex' | 'base64'>('hex');
  const [out, setOut] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!secret) { setError('Enter a secret key.'); setOut(''); return; }
    setBusy(true);
    setError('');
    try {
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: algorithm }, false, ['sign']);
      const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
      setOut(format === 'hex' ? Array.from(signature).map((byte) => byte.toString(16).padStart(2, '0')).join('') : toBase64(signature));
    } catch {
      setError('HMAC could not be calculated in this browser.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel>
      <Field label="Message"><textarea className={INPUT} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
      <Field label="Secret key"><input className={INPUT} value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Hash algorithm"><select className={INPUT} value={algorithm} onChange={(e) => setAlgorithm(e.target.value)}>{['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map((name) => <option key={name} value={name}>{name}</option>)}</select></Field>
        <Field label="Output format"><select className={INPUT} value={format} onChange={(e) => setFormat(e.target.value as 'hex' | 'base64')}><option value="hex">Hexadecimal</option><option value="base64">Base64</option></select></Field>
      </div>
      <button type="button" className={BTN} onClick={run} disabled={busy} data-action="primary">{busy ? 'Calculating…' : 'Generate HMAC'}</button>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Out value={out} label="HMAC" filename="nova-hmac.txt" />
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">HMAC proves that a message came from someone who holds the same key. This page uses the browser Web Crypto API with your key kept in memory. Prefer SHA-256 or stronger for new work.</p>
    </Panel>
  );
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[i] = value >>> 0;
  }
  return table;
})();

export const Crc32Tool: React.FC = () => {
  const [text, setText] = useState('NOVA Tools');
  const out = useMemo(() => {
    const bytes = new TextEncoder().encode(text);
    let crc = 0xffffffff;
    bytes.forEach((byte) => { crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8); });
    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
  }, [text]);
  return (
    <Panel>
      <Field label="Text"><textarea className={INPUT} rows={6} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><span className={LABEL}>CRC-32 (hex)</span><p className="font-mono text-2xl font-bold nova-accent-text">{out}</p></div>
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">CRC-32 detects accidental changes. It does not protect against deliberate tampering; use SHA-256 for security checks.</p>
    </Panel>
  );
};

/* -------------------------------- productivity ------------------------------ */

type CheckItem = { id: string; text: string; done: boolean };
const readList = <T,>(key: string, fallback: T[]): T[] => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T[]) : fallback;
  } catch {
    return fallback;
  }
};

export const ChecklistMakerTool: React.FC = () => {
  const [items, setItems] = useState<CheckItem[]>(() => readList<CheckItem>('nova_everyday_checklist', []));
  const [draft, setDraft] = useState('');
  useEffect(() => { try { localStorage.setItem('nova_everyday_checklist', JSON.stringify(items)); } catch {} }, [items]);
  const add = () => {
    const value = draft.trim();
    if (!value) return;
    setItems((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: value, done: false }]);
    setDraft('');
  };
  const done = items.filter((item) => item.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  return (
    <Panel>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className={INPUT} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a checklist item" aria-label="New checklist item" />
        <button type="submit" className={BTN}><Plus className="h-4 w-4" /> Add</button>
      </form>
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400"><span>{done} of {items.length} done</span><span>{percent}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full nova-accent-bg" style={{ width: `${percent}%` }} /></div>
      </div>
      {items.length ? (
        <ul className="divide-y divide-slate-100 dark:divide-white/5">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              <input type="checkbox" checked={item.done} onChange={() => setItems((prev) => prev.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry))} aria-label={`Mark ${item.text}`} />
              <span className={`flex-1 text-sm ${item.done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}>{item.text}</span>
              <button type="button" aria-label={`Delete ${item.text}`} onClick={() => setItems((prev) => prev.filter((entry) => entry.id !== item.id))} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-slate-500">No items yet. Add the first task above.</p>}
      {items.length > 0 && <button type="button" className={BTN2} onClick={() => setItems([])}>Clear checklist</button>}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">The list is saved only in this browser. Clearing site data removes it.</p>
    </Panel>
  );
};

type PlanTask = { id: string; time: string; title: string; priority: 'low' | 'normal' | 'high'; done: boolean };

export const DailyPlannerTool: React.FC = () => {
  const [date, setDate] = useState(() => localIsoDate(new Date()));
  const [tasks, setTasks] = useState<PlanTask[]>(() => readList<PlanTask>('nova_everyday_planner', []));
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  useEffect(() => { try { localStorage.setItem('nova_everyday_planner', JSON.stringify(tasks)); } catch {} }, [tasks]);
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setTasks((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time, title: title.trim(), priority, done: false }]);
    setTitle('');
  };
  const sorted = [...tasks].sort((a, b) => a.time.localeCompare(b.time));
  const done = tasks.filter((task) => task.done).length;
  return (
    <Panel>
      <Field label="Plan date"><input type="date" className={INPUT} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <form className="grid gap-2 sm:grid-cols-[100px_1fr_130px_auto]" onSubmit={add}>
        <input type="time" className={INPUT} value={time} onChange={(e) => setTime(e.target.value)} aria-label="Task time" />
        <input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" aria-label="Task title" />
        <select className={INPUT} value={priority} onChange={(e) => setPriority(e.target.value as 'low' | 'normal' | 'high')} aria-label="Priority">
          <option value="low">Low priority</option><option value="normal">Normal</option><option value="high">High priority</option>
        </select>
        <button type="submit" className={BTN}><Plus className="h-4 w-4" /> Add</button>
      </form>
      {sorted.length ? (
        <ul className="space-y-1.5">
          {sorted.map((task) => (
            <li key={task.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-white/10">
              <input type="checkbox" checked={task.done} onChange={() => setTasks((prev) => prev.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))} aria-label={`Complete ${task.title}`} />
              <span className="w-14 font-mono text-xs text-slate-500 dark:text-slate-400">{task.time}</span>
              <span className={`flex-1 text-sm ${task.done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}>{task.title}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${task.priority === 'high' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300' : task.priority === 'low' ? 'bg-sky-500/10 text-sky-600 dark:text-sky-300' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'}`}>{task.priority}</span>
              <button type="button" aria-label={`Delete ${task.title}`} onClick={() => setTasks((prev) => prev.filter((item) => item.id !== task.id))} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-slate-500">No tasks for this list yet. Add one above.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>{done} of {tasks.length} tasks complete · {date}</span>
        <button type="button" className="font-semibold text-rose-500 hover:underline" onClick={() => setTasks([])}>Clear list</button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Tasks are stored in this browser only. The date label is for your own organisation.</p>
    </Panel>
  );
};
