import type {
  ImageRecompressInput,
  ImageRecompressResult,
  ImageRecompressor,
} from './pdfImageOptimization';

/** Inflate a zlib-wrapped FlateDecode stream with the browser DecompressionStream. */
async function inflateZlib(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') throw new Error('DecompressionStream is not available.');
  const stream = new DecompressionStream('deflate');
  const writer = stream.writable.getWriter();
  const readPromise = new Response(stream.readable).arrayBuffer();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();
  return new Uint8Array(await readPromise);
}

function supportsOffscreenCanvas(): boolean {
  if (typeof OffscreenCanvas === 'undefined') return false;
  if (typeof createImageBitmap !== 'function') return false;
  return typeof OffscreenCanvas.prototype.convertToBlob === 'function';
}

function scaleDimensions(width: number, height: number, maxDimension: number) {
  const longest = Math.max(width, height);
  const ratio = longest > maxDimension && maxDimension > 0 ? maxDimension / longest : 1;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: ratio < 1,
  };
}

async function encodeJpeg(canvas: OffscreenCanvas, quality: number): Promise<Uint8Array> {
  // Some browsers reject quality values outside (0, 1].
  const safeQuality = Math.min(1, Math.max(0.05, quality));
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: safeQuality });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Browser recompressor used inside the PDF compression worker.
 * It uses OffscreenCanvas and createImageBitmap so decoding and JPEG encoding
 * do not touch the page DOM. Returns null for images it cannot decode safely.
 */
export function createBrowserImageRecompressor(): ImageRecompressor {
  return {
    async canRecompress() {
      return supportsOffscreenCanvas() && typeof DecompressionStream === 'function';
    },

    async recompress(input: ImageRecompressInput): Promise<ImageRecompressResult | null> {
      if (!supportsOffscreenCanvas()) return null;
      const target = scaleDimensions(input.width, input.height, input.maxDimension);
      let canvas: OffscreenCanvas | null = null;
      let bitmap: ImageBitmap | null = null;

      try {
        if (input.filter === 'DCTDecode') {
          const blob = new Blob([input.bytes as unknown as BlobPart], { type: 'image/jpeg' });
          try {
            bitmap = target.scaled
              ? await createImageBitmap(blob, {
                  resizeWidth: target.width,
                  resizeHeight: target.height,
                  resizeQuality: 'high',
                })
              : await createImageBitmap(blob);
          } catch {
            // Older engines may reject resize options. Decode at full size and scale on canvas.
            bitmap = await createImageBitmap(blob);
          }
          const width = target.scaled ? target.width : (bitmap.width || input.width);
          const height = target.scaled ? target.height : (bitmap.height || input.height);
          canvas = new OffscreenCanvas(width, height);
          const context = canvas.getContext('2d');
          if (!context) return null;
          context.imageSmoothingEnabled = true;
          context.imageSmoothingQuality = 'high';
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, width, height);
          context.drawImage(bitmap, 0, 0, width, height);
        } else {
          const raw = await inflateZlib(input.bytes);
          const channels = input.colorSpace === 'DeviceGray' ? 1 : 3;
          const expected = input.width * input.height * channels;
          if (raw.length < expected) return null;
          const source = new OffscreenCanvas(input.width, input.height);
          const sourceContext = source.getContext('2d');
          if (!sourceContext) return null;
          const imageData = sourceContext.createImageData(input.width, input.height);
          const pixels = imageData.data;
          if (channels === 1) {
            for (let index = 0, pixel = 0; index < expected; index += 1, pixel += 4) {
              const value = raw[index];
              pixels[pixel] = value;
              pixels[pixel + 1] = value;
              pixels[pixel + 2] = value;
              pixels[pixel + 3] = 255;
            }
          } else {
            for (let index = 0, pixel = 0; index < expected; index += 3, pixel += 4) {
              pixels[pixel] = raw[index];
              pixels[pixel + 1] = raw[index + 1];
              pixels[pixel + 2] = raw[index + 2];
              pixels[pixel + 3] = 255;
            }
          }
          sourceContext.putImageData(imageData, 0, 0);
          canvas = new OffscreenCanvas(target.width, target.height);
          const context = canvas.getContext('2d');
          if (!context) {
            source.width = 0;
            source.height = 0;
            return null;
          }
          context.imageSmoothingEnabled = true;
          context.imageSmoothingQuality = 'high';
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, target.width, target.height);
          context.drawImage(source, 0, 0, target.width, target.height);
          source.width = 0;
          source.height = 0;
        }

        const bytes = await encodeJpeg(canvas, input.quality);
        return {
          bytes,
          width: canvas.width,
          height: canvas.height,
          colorSpace: 'DeviceRGB',
        };
      } catch {
        return null;
      } finally {
        if (bitmap) {
          try {
            bitmap.close();
          } catch {
            // ignore close failures
          }
        }
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
        }
      }
    },
  };
}
