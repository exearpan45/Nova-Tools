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

/* ---------------------------- Organise pages ------------------------------ */

export interface OrganizePageSpec {
  /** Zero-based index of the source page. The same page may appear more than once. */
  index: number;
  /** Clockwise rotation added on top of the source page rotation (0, 90, 180 or 270). */
  rotation?: 0 | 90 | 180 | 270;
}

export interface OrganizePagesRequest {
  bytes: ArrayBuffer;
  /** Output pages in their final order. */
  pages: OrganizePageSpec[];
}

export interface OrganizePagesResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  /** Pages in the source document. */
  inputPages: number;
  pages: number;
  /** Page count re-read from the saved bytes. */
  verifiedPages: number;
  /** Output pages rotated relative to their source page. */
  rotatedOutputs: number;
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

/* -------------------------- Metadata editor (document) -------------------- */

export interface PdfMetadataFields {
  title: string;
  author: string;
  subject: string;
  /** Comma-separated keywords, stored as one /Keywords text string. */
  keywords: string;
  creator: string;
  producer: string;
}

export interface EditMetadataRequest {
  bytes: ArrayBuffer;
  fields: PdfMetadataFields;
  /** Set /ModDate to the current time when the file is saved. */
  updateModifiedDate: boolean;
}

export interface EditMetadataResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  pages: number;
  /** Page count re-read from the saved bytes. */
  verifiedPages: number;
  /** Human labels of the fields that differ from the stored file ("Title", "Modified date"…). */
  changedFields: string[];
  /** True when the PDF also carries an XMP metadata stream (which this tool does not edit). */
  hasXmp: boolean;
  /** Values read back from the saved bytes. */
  stored: PdfMetadataFields & { modifiedIso: string | null; createdIso: string | null };
  durationMs: number;
}

/* ------------------------------ Page comparison ---------------------------- */

export interface CompareRequest {
  first: ArrayBuffer;
  second: ArrayBuffer;
}

export interface ComparePageGeometry {
  widthPt: number;
  heightPt: number;
  rotation: number;
}

export type ComparePageText = 'same' | 'different' | 'only-first' | 'only-second' | 'not-compared';

export interface ComparePageResult {
  /** 1-based page number. */
  page: number;
  /** Pages missing from one document have status 'only-first' or 'only-second'. */
  status: 'same' | 'different' | 'only-first' | 'only-second';
  first: ComparePageGeometry | null;
  second: ComparePageGeometry | null;
  /** Geometry differences on this page (empty when sizes and rotation match). */
  geometryDiffs: string[];
  text: ComparePageText;
  firstTextChars: number;
  secondTextChars: number;
}

export interface CompareFieldDiff {
  field: string;
  first: string;
  second: string;
}

export interface CompareResult {
  firstPages: number;
  secondPages: number;
  firstBytes: number;
  secondBytes: number;
  firstVersion: string;
  secondVersion: string;
  /** Metadata fields compared (Title … Modified) and those that differ. */
  metadataFieldsCompared: number;
  metadataDiffs: CompareFieldDiff[];
  pages: ComparePageResult[];
  /** Pages whose size or rotation differs, or that exist in only one file. */
  geometryDifferingPages: number;
  /** Pages whose normalised text differs, or that exist in only one file. */
  textDifferingPages: number;
  /** Pages present in both files with identical geometry and identical normalised text. */
  identicalPages: number;
  /** False when the text reader could not open a file, so text was not compared. */
  textCompared: boolean;
  textNote: string;
  durationMs: number;
}

/* ----------------------------- Blank page detector ------------------------- */

export interface BlankPagesRequest {
  bytes: ArrayBuffer;
}

export type PageScanKind = 'text' | 'image-only' | 'drawings-only' | 'likely-blank';

export interface BlankPagesResult {
  originalBytes: number;
  totalPages: number;
  /** Pages actually scanned (the first N when the document is very long). */
  pagesChecked: number;
  /** True when the document has more pages than the scan limit. */
  truncated: boolean;
  blankPages: number[];
  imageOnlyPages: number[];
  drawingOnlyPages: number[];
  /** Pages with selectable text (not listed individually; only counted). */
  textPageCount: number;
  durationMs: number;
}

/* --------------------------- Page numbering / Bates ------------------------- */

export type StampPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface StampLabel {
  /** 1-based page number in the document. */
  page: number;
  label: string;
}

export interface NumberPagesRequest {
  bytes: ArrayBuffer;
  /** 1-based pages to stamp, in any order (sorted and de-duplicated); omit for every page. */
  pages?: number[];
  /** Label template. `{n}` = current number, `{total}` = pages in the PDF, `{pages}` = pages stamped. */
  pattern: string;
  /** Number printed on the first stamped page. */
  start: number;
  /** Added for each following stamped page (default 1). */
  step?: number;
  position: StampPosition;
  /** Distance from the nearest page edges to the label, in points (6–144). */
  marginPt: number;
  /** Font size in points (5–48); reduced per page when the label would cross the margins. */
  fontSize: number;
}

export interface NumberPagesResult {
  bytes: ArrayBuffer;
  originalBytes: number;
  outputBytes: number;
  /** Pages in the whole document. */
  pages: number;
  /** Pages that received a label. */
  stampedPages: number;
  /** Page count re-read from the saved bytes. */
  verifiedPages: number;
  /** Stamped pages re-opened and found to contain their exact label. */
  verifiedStamps: number;
  /** Stamped pages that carry /Rotate 90, 180 or 270 (labels are drawn upright on them). */
  rotatedPages: number;
  /** Pages whose label was drawn smaller than requested so it fits inside the margins. */
  resizedPages: number;
  smallestSizePt: number;
  firstLabel: string;
  lastLabel: string;
  /** One entry per stamped page, in page order. */
  labels: StampLabel[];
  durationMs: number;
}

export interface BatesNumberRequest {
  bytes: ArrayBuffer;
  /** 1-based pages to stamp; omit for every page. */
  pages?: number[];
  prefix: string;
  suffix: string;
  /** Number printed on the first stamped page (padded with zeros to `digits`). */
  start: number;
  /** Zero-padding width (1–12). Longer numbers are never cut. */
  digits: number;
  /** Added for each following stamped page (default 1). */
  step?: number;
  position: StampPosition;
  marginPt: number;
  fontSize: number;
}

export type BatesNumberResult = NumberPagesResult;

/* ------------------------------ Page size report ---------------------------- */

export type PageOrientation = 'portrait' | 'landscape' | 'square';
export type PageRotation = 0 | 90 | 180 | 270;

export interface PageSizeEntry {
  page: number;
  /** MediaBox size in points, before rotation. */
  widthPt: number;
  heightPt: number;
  /** /Rotate normalised to 0, 90, 180 or 270 degrees clockwise. */
  rotation: PageRotation;
  /** Size as displayed (width and height swapped for 90 and 270). */
  displayWidthPt: number;
  displayHeightPt: number;
  widthMm: number;
  heightMm: number;
  orientation: PageOrientation;
  /** Nearest standard paper name within 1.5 mm, or "" when none matches. */
  paper: string;
}

export interface PageSizeGroup {
  widthPt: number;
  heightPt: number;
  rotation: PageRotation;
  widthMm: number;
  heightMm: number;
  orientation: PageOrientation;
  paper: string;
  /** Number of pages with exactly this MediaBox size and rotation. */
  count: number;
  /** 1-based page numbers in this group, in document order. */
  pages: number[];
}

export interface PageSizeReportResult {
  originalBytes: number;
  pages: number;
  perPage: PageSizeEntry[];
  /** Groups ordered by page count (largest first), then by size. */
  groups: PageSizeGroup[];
  /** Pages whose /Rotate is not 0. */
  rotatedPages: number;
  /** Pages whose size matches a standard paper within 1.5 mm. */
  standardPages: number;
  /** True when the document has more than one MediaBox size. */
  mixedSizes: boolean;
  /** Distinct paper names found, in group order (e.g. ["A4", "Letter"]); custom sizes are not listed. */
  paperNames: string[];
  durationMs: number;
}

/** Operation map: request/result payloads for every engine operation. */
export interface PdfOpMap {
  compressPdf: { request: CompressRequest; result: CompressResult };
  mergePdfs: { request: MergeRequest; result: MergeResult };
  editPdfPages: { request: PageEditRequest; result: PageEditResult };
  splitPdf: { request: SplitRequest; result: SplitResult };
  imagesToPdf: { request: ImagesToPdfRequest; result: ImagesToPdfResult };
  organizePdfPages: { request: OrganizePagesRequest; result: OrganizePagesResult };
  inspectPdf: { request: InspectPdfRequest; result: InspectPdfResult };
  watermarkPdf: { request: WatermarkRequest; result: WatermarkResult };
  editPdfMetadata: { request: EditMetadataRequest; result: EditMetadataResult };
  comparePdfDocuments: { request: CompareRequest; result: CompareResult };
  detectBlankPages: { request: BlankPagesRequest; result: BlankPagesResult };
  numberPdfPages: { request: NumberPagesRequest; result: NumberPagesResult };
  batesNumberPdf: { request: BatesNumberRequest; result: BatesNumberResult };
  reportPdfPageSizes: { request: InspectPdfRequest; result: PageSizeReportResult };
}

export type PdfOp = keyof PdfOpMap;

/** Message shapes exchanged with the worker. */
export interface WorkerJobMessage {
  id: number;
  op: PdfOp;
  payload: unknown;
}

export interface WorkerProgressMessage {
  id: number;
  type: 'progress';
  progress: PdfProgress;
}

export interface WorkerResultMessage {
  id: number;
  type: 'result';
  result: unknown;
}

export interface WorkerErrorMessage {
  id: number;
  type: 'error';
  code: string;
  message: string;
}

export interface WorkerCancelMessage {
  id: number;
  type: 'cancel';
}

export type WorkerInboundMessage = WorkerJobMessage | WorkerCancelMessage;
export type WorkerOutboundMessage = WorkerProgressMessage | WorkerResultMessage | WorkerErrorMessage;
