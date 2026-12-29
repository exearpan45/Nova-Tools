import type { PdfCompressionMode, PdfStageProgress } from './pdfCompression';

export interface PdfAnalysisSummary {
  pageCount: number;
  imageCount: number;
  imageBytes: number;
  totalObjectCount: number;
  title: string;
  author: string;
  producer: string;
}

export type PdfCompressorRequest =
  | { type: 'analyze'; id: string; bytes: ArrayBuffer }
  | {
      type: 'compress';
      id: string;
      bytes: ArrayBuffer;
      mode: Exclude<PdfCompressionMode, 'raster'>;
      targetBytes: number;
      quality: number;
      maxDimension: number;
      maxPasses: number;
    }
  | { type: 'raster-start'; id: string; pageCount: number }
  | {
      type: 'raster-add';
      id: string;
      index: number;
      jpeg: ArrayBuffer;
      width: number;
      height: number;
      pageWidth: number;
      pageHeight: number;
    }
  | { type: 'raster-build'; id: string }
  | { type: 'raster-cancel'; id: string };

export interface PdfCompressionMeta {
  mode: PdfCompressionMode;
  originalBytes: number;
  outputBytes: number;
  pageCount: number;
  imageCount: number;
  optimizedImageCount: number;
  imageOptimizationSkipped: boolean;
  imageOptimizationReason?: string;
  attempts: number;
  appliedQuality?: number;
  appliedMaxDimension?: number;
}

export type PdfCompressorResponse =
  | { type: 'progress'; id: string; progress: PdfStageProgress }
  | { type: 'analyzed'; id: string; stats: PdfAnalysisSummary }
  | { type: 'result'; id: string; bytes: ArrayBuffer; meta: PdfCompressionMeta }
  | { type: 'error'; id: string; message: string; code?: 'encrypted' | 'invalid' | 'memory' | 'verification' | 'cancelled' | 'unknown' };
