/**
 * Operation dispatcher shared by the Web Worker and the main-thread fallback.
 * Add new tools' operations to PdfOpMap (types.ts) and to this switch.
 */
import { comparePdfDocuments, detectBlankPages, editPdfMetadata } from './document';
import { compressPdf } from './engine';
import { PdfError } from './errors';
import { inspectPdf, watermarkPdf } from './inspect';
import { batesNumberPdf, numberPdfPages, reportPdfPageSizes } from './lab';
import { editPdfPages, imagesToPdf, mergePdfs, organizePdfPages, splitPdf } from './transform';
import type { PdfJobContext, PdfOp, PdfOpMap } from './types';

export async function runPdfOp<K extends PdfOp>(
  op: K,
  payload: PdfOpMap[K]['request'],
  ctx: PdfJobContext = {},
): Promise<PdfOpMap[K]['result']> {
  switch (op) {
    case 'compressPdf': {
      const request = payload as PdfOpMap['compressPdf']['request'];
      const result = await compressPdf(
        new Uint8Array(request.bytes),
        { targetBytes: request.targetBytes, rasterize: request.rasterize, maxRasterPages: request.maxRasterPages },
        ctx,
      );
      return result as PdfOpMap[K]['result'];
    }
    case 'mergePdfs': {
      const request = payload as PdfOpMap['mergePdfs']['request'];
      return (await mergePdfs(request.files, ctx)) as PdfOpMap[K]['result'];
    }
    case 'editPdfPages': {
      const request = payload as PdfOpMap['editPdfPages']['request'];
      const result = await editPdfPages(
        new Uint8Array(request.bytes),
        { mode: request.mode, pages: request.pages, angle: request.angle },
        ctx,
      );
      return result as PdfOpMap[K]['result'];
    }
    case 'splitPdf': {
      const request = payload as PdfOpMap['splitPdf']['request'];
      return (await splitPdf(new Uint8Array(request.bytes), request.groups, ctx)) as PdfOpMap[K]['result'];
    }
    case 'imagesToPdf': {
      const request = payload as PdfOpMap['imagesToPdf']['request'];
      return (await imagesToPdf(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'organizePdfPages': {
      const request = payload as PdfOpMap['organizePdfPages']['request'];
      return (await organizePdfPages(new Uint8Array(request.bytes), request.pages, ctx)) as PdfOpMap[K]['result'];
    }
    case 'inspectPdf': {
      const request = payload as PdfOpMap['inspectPdf']['request'];
      return (await inspectPdf(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'watermarkPdf': {
      const request = payload as PdfOpMap['watermarkPdf']['request'];
      return (await watermarkPdf(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'editPdfMetadata': {
      const request = payload as PdfOpMap['editPdfMetadata']['request'];
      return (await editPdfMetadata(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'comparePdfDocuments': {
      const request = payload as PdfOpMap['comparePdfDocuments']['request'];
      return (await comparePdfDocuments(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'detectBlankPages': {
      const request = payload as PdfOpMap['detectBlankPages']['request'];
      return (await detectBlankPages(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'numberPdfPages': {
      const request = payload as PdfOpMap['numberPdfPages']['request'];
      return (await numberPdfPages(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'batesNumberPdf': {
      const request = payload as PdfOpMap['batesNumberPdf']['request'];
      return (await batesNumberPdf(request, ctx)) as PdfOpMap[K]['result'];
    }
    case 'reportPdfPageSizes': {
      const request = payload as PdfOpMap['reportPdfPageSizes']['request'];
      return (await reportPdfPageSizes(request, ctx)) as PdfOpMap[K]['result'];
    }
    default:
      throw new PdfError('unsupported', `Unknown PDF operation: ${String(op)}`);
  }
}
