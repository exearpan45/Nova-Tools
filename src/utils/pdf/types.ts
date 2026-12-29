/** Shared types for the PDF engine, its Web Worker and its client wrapper. */

export type PdfPhase = 'analyze' | 'pages' | 'merge' | 'image' | 'write' | 'lossless' | 'raster' | 'verify';

/** Progress event sent from engine → worker → UI. */
export interface PdfProgress {
  phase: PdfPhase;
  /** Short human-readable status for the status line. */
  message: string;
  /** Overall completion 0–100 when the engine can estimate it. */
  percent?: number;
  /** Raster probe number (1-based) and the maximum number of probes. */
  attempt?: number;
  attempts?: number;
  /** Pages rendered inside the current raster probe. */
  page?: number;
  pages?: number;
}

/** What an engine operation may use while it runs. */
export interface PdfJobContext {
  signal?: AbortSignal;
  onProgress?: (progress: PdfProgress) => void;
}

/** Useful facts about a PDF, read without changing it. */
export interface PdfInspection {
  pages: number;
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  /** Widest page in PDF points. */
  maxPageWidthPt: number;
  /** Tallest page in PDF points. */
  maxPageHeightPt: number;
}

export interface CompressRequest {
  bytes: ArrayBuffer;
  targetBytes: number;
  rasterize: boolean;
  /** Page limit for the raster path (memory safety). */
  maxRasterPages?: number;
}

export interface CompressAttempt {
  /** Index in the quality ladder (higher = smaller output). */
  index: number;
  scale: number;
  quality: number;
  bytes: number;
}

export interface CompressResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  pages: number;
  mode: 'lossless' | 'raster';
  /** True when the produced PDF was not smaller than the input, so the input is returned. */
  keptOriginal: boolean;
  targetBytes: number;
  targetReached: boolean;
  /** Raster probes that were run (empty in lossless mode). */
  attempts: CompressAttempt[];
  /** Page count re-read from the final bytes to prove the file opens. */
  verifiedPages: number;
  durationMs: number;
}

/** One input file handed to an engine operation (buffer is transferred, not copied). */
export interface PdfFileInput {
  name: string;
  bytes: ArrayBuffer;
}

/* --------------------------------- Merge --------------------------------- */

export interface MergeRequest {
  files: PdfFileInput[];
}

export interface MergeResult {
  bytes: ArrayBuffer;
  /** Sum of the input file sizes. */
  originalBytes: number;
  outputBytes: number;
  fileCount: number;
  pages: number;
  /** Page count re-read from the final bytes to prove the file opens. */
  verifiedPages: number;
  durationMs: number;
}

/* ------------------------- Extract / delete / rotate ---------------------- */

export type PageEditMode = 'extract' | 'delete' | 'rotate';

export interface PageEditRequest {
  bytes: ArrayBuffer;
  mode: PageEditMode;
  /** Zero-based page indices. For 'extract' the order is the output order. */
  pages: number[];
  /** Clockwise degrees for 'rotate' (90, 180 or 270). */
  angle?: number;
}

export interface PageEditResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  mode: PageEditMode;
  inputPages: number;
  /** Page count of the output. */
  pages: number;
  verifiedPages: number;
  /** Zero-based pages that were copied, removed or rotated (sorted, ascending). */
  touchedPages: number[];
  durationMs: number;
}

/* --------------------------------- Split ---------------------------------- */

export interface SplitGroupRequest {
  /** Download name of this output (without path characters). */
  name: string;
  /** Zero-based page indices in output order. */
  pages: number[];
}

export interface SplitRequest {
  bytes: ArrayBuffer;
  groups: SplitGroupRequest[];
}

export interface SplitOutput {
  name: string;
  bytes: ArrayBuffer;
  pages: number;
}

export interface SplitResult {
  outputs: SplitOutput[];
  originalBytes: number;
  /** Sum of all output sizes. */
  outputBytes: number;
  /** Sum of page counts re-read from every output to prove they open. */
  verifiedPages: number;
  durationMs: number;
}

/* ------------------------------ Images to PDF ----------------------------- */

export interface ImageInput {
  name: string;
  bytes: ArrayBuffer;
}

export interface ImagesToPdfRequest {
  images: ImageInput[];
  /** Page size: the image's own pixel size (1 px = 1 pt) or a paper size. */
  pageSize: 'original' | 'a4' | 'letter';
  orientation: 'auto' | 'portrait' | 'landscape';
  /** Margin around the image on paper sizes, in PDF points (72 pt = 1 inch). */
  marginPt: number;
  /** JPEG quality (0.3–1) used when an image has to be re-encoded. */
  quality: number;
}

export interface ImagesToPdfResult {
  bytes: ArrayBuffer;
  /** Sum of the input image sizes. */
  originalBytes: number;
  outputBytes: number;
  pages: number;
  verifiedPages: number;
  /** How many images were decoded and re-encoded (non-JPG/PNG, or rotated by EXIF). */
  reencoded: number;
  durationMs: number;
}

export interface ToolLimits {
  maxInputBytes: number;
  maxTotalBytes: number;
  maxFiles: number;
}

/* ---------------------- Inspect (read-only): counter, metadata ------------ */

export interface InspectPdfRequest {
  bytes: ArrayBuffer;
}

/** One distinct page geometry found in the document. */
export interface PdfPageSizeInfo {
  widthPt: number;
  heightPt: number;
  count: number;
  /** Pages in this group that carry a /Rotate entry (90, 180 or 270). */
  rotated: number;
}

export interface InspectPdfResult {
  originalBytes: number;
  pages: number;
  pageSizes: PdfPageSizeInfo[];
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  createdIso: string | null;
  modifiedIso: string | null;
  /** PDF header version, e.g. "1.7". */
  pdfVersion: string;
  durationMs: number;
}

/* --------------------------------- Watermark ------------------------------- */

export interface WatermarkRequest {
  bytes: ArrayBuffer;
  text: string;
  /** Font size in points (8–160). */
  fontSize: number;
  /** Opacity 0.02–1. */
  opacity: number;
  /** 45° counter-clockwise when true, horizontal when false. */
  diagonal: boolean;
}

export interface WatermarkResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  pages: number;
  /** Page count re-read from the saved bytes. */
  verifiedPages: number;
  /** Pages re-opened and found to contain the watermark text. */
  stampedPages: number;
  /** Pages whose font size was reduced so the text fits inside the page. */
  resizedPages: number;
  /** Font size used on the first page after fitting (points). */
  firstPageFontSize: number;
  durationMs: number;
}
