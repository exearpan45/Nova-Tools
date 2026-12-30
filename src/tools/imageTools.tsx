import React, { useState, useRef, useEffect } from 'react';
import {
  Upload, Download, RefreshCw, Copy, Check, Sliders, Maximize2,
  Crop, Eye, Pipette, Palette, FlipHorizontal, RotateCw, Contrast,
  FileCode, Sparkles, FileImage, Image as ImageIcon
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { extractPaletteFromImageData } from '../utils/imagePalette';
import { sanitizeSvgPreview } from '../utils/safeHtml';
import { getImageTargetBytes } from '../utils/imageCompression';
import { validateImageFile } from '../utils/imageFile';
import { FileDropzone } from '../components/FileDropzone';
import { ProcessingProgress, type ProcessingProgressData } from '../components/ProcessingProgress';

interface ImageProps {
  toolSlug: string;
}

export const ImageTools: React.FC<ImageProps> = ({ toolSlug }) => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imgNaturalWidth, setImgNaturalWidth] = useState<number>(0);
  const [imgNaturalHeight, setImgNaturalHeight] = useState<number>(0);
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [inputMime, setInputMime] = useState<string>('');

  // Compression & conversion states
  const [quality, setQuality] = useState<number>(80);
  const [outputFormat, setOutputFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [processedSize, setProcessedSize] = useState<number>(0);
  const [processedWidth, setProcessedWidth] = useState<number>(0);
  const [processedHeight, setProcessedHeight] = useState<number>(0);
  const [processError, setProcessError] = useState<string>('');
  const formatPickedRef = useRef<boolean>(false);
  const [targetSizeValue, setTargetSizeValue] = useState<string>('100');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [targetSizeUnit, setTargetSizeUnit] = useState<'KB' | 'MB'>('KB');
  const [compressionMessage, setCompressionMessage] = useState<string>('');
  const [processProgress, setProcessProgress] = useState<ProcessingProgressData | null>(null);
  const processSequenceRef = useRef<number>(0);

  // Resize states
  const [resizeWidth, setResizeWidth] = useState<number>(800);
  const [resizeHeight, setResizeHeight] = useState<number>(600);
  const [lockAspect, setLockAspect] = useState<boolean>(true);

  // Rotation & Flip
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Filters
  const [blurVal, setBlurVal] = useState<number>(5);
  const [isGrayscale, setIsGrayscale] = useState<boolean>(false);

  // Color picker & Palette
  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);
  const [palette, setPalette] = useState<string[]>([]);

  // Base64 & SVG
  const [base64String, setBase64String] = useState<string>('');
  const [svgInput, setSvgInput] = useState<string>('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">\n  <circle cx="50" cy="50" r="40" fill="#3b82f6" />\n  <path d="M30 50 L45 65 L70 35" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none" />\n</svg>');

  const [copied, setCopied] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Set default format based on tool
  useEffect(() => {
    formatPickedRef.current = false;
    if (toolSlug === 'jpg-to-png' || toolSlug === 'webp-to-png') setOutputFormat('image/png');
    else if (toolSlug === 'png-to-jpg' || toolSlug === 'webp-to-jpg') setOutputFormat('image/jpeg');
    else if (toolSlug === 'jpg-to-webp' || toolSlug === 'png-to-webp') setOutputFormat('image/webp');
    else if (toolSlug === 'image-grayscale') setIsGrayscale(true);
  }, [toolSlug]);

  // Free the last preview URL when the tool closes.
  useEffect(() => () => {
    setProcessedUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  }, []);

  const handleFileUpload = async (selected: File[]) => {
    const file = selected[0];
    if (!file) return;
    const sequence = ++processSequenceRef.current;
    setIsProcessing(false);
    setProcessProgress(null);
    setProcessedUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setProcessedSize(0);
    setProcessedWidth(0);
    setProcessedHeight(0);
    setImgNaturalWidth(0);
    setImgNaturalHeight(0);
    setCompressionMessage('');
    setProcessError('');
    setImageFile(null);
    setImageSrc(null);
    setBase64String('');
    setPalette([]);
    setPickedColor(null);

    // Trust the file bytes, not the extension or MIME type.
    const checked = await validateImageFile(file, ['png', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'svg']);
    if (sequence !== processSequenceRef.current) return;
    if (!checked.ok) {
      setOriginalSize(0);
      setInputMime('');
      setProcessError(checked.error);
      return;
    }

    setImageFile(file);
    setOriginalSize(file.size);
    setInputMime(checked.kind === 'jpeg' ? 'image/jpeg' : `image/${checked.kind}`);
    // Keep the original format for the compressor so transparency and quality
    // are not lost by default. The user can still pick another format.
    if (!formatPickedRef.current && !toolSlug.includes('to-') && toolSlug !== 'image-format-converter') {
      if (checked.kind === 'png') setOutputFormat('image/png');
      else if (checked.kind === 'webp') setOutputFormat('image/webp');
      else if (checked.kind === 'jpeg') setOutputFormat('image/jpeg');
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (sequence !== processSequenceRef.current) return;
      const dataUrl = ev.target?.result as string;
      setImageSrc(dataUrl);

      const img = new Image();
      img.onload = () => {
        if (sequence !== processSequenceRef.current) return;
        setImgNaturalWidth(img.width);
        setImgNaturalHeight(img.height);
        setResizeWidth(img.width);
        setResizeHeight(img.height);
        setBase64String(dataUrl);
        extractPalette(img);
      };
      img.onerror = () => {
        if (sequence !== processSequenceRef.current) return;
        setImageFile(null);
        setImageSrc(null);
        setProcessError('This image could not be opened by your browser. Try JPG, PNG, WebP, GIF, BMP, AVIF or SVG.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      if (sequence !== processSequenceRef.current) return;
      setImageFile(null);
      setProcessError('This file could not be read. Try choosing it again.');
    };
    reader.readAsDataURL(file);
  };

  const cancelProcessing = () => {
    processSequenceRef.current += 1;
    setIsProcessing(false);
    setProcessProgress(null);
    if (toolSlug === 'image-compressor') {
      setCompressionMessage('Compression cancelled. No output was created for this attempt; the original image and any earlier result are unchanged.');
      setProcessError('');
    } else {
      setProcessError('Processing cancelled. Adjust the settings to try again.');
    }
  };

  const clampDimension = (value: number) => (Number.isFinite(value) && value > 0 ? Math.min(20000, Math.round(value)) : 1);

  const handleWidthChange = (w: number) => {
    const width = clampDimension(w);
    setResizeWidth(width);
    if (lockAspect && imgNaturalWidth > 0) {
      setResizeHeight(clampDimension((width / imgNaturalWidth) * imgNaturalHeight));
    }
  };

  const handleHeightChange = (h: number) => {
    const height = clampDimension(h);
    setResizeHeight(height);
    if (lockAspect && imgNaturalHeight > 0) {
      setResizeWidth(clampDimension((height / imgNaturalHeight) * imgNaturalWidth));
    }
  };

  const processCanvas = (sourceImg?: HTMLImageElement) => {
    const sequence = ++processSequenceRef.current;
    setIsProcessing(true);
    setProcessError('');
    setProcessProgress({
      stage: toolSlug === 'image-compressor' ? 'Preparing compression' : 'Preparing image',
      percent: null,
      detail: 'Reading image pixels',
    });
    const img = sourceImg || new Image();
    const run = async () => {
      const targetW = toolSlug === 'image-resizer' ? Math.max(1, Math.floor(resizeWidth)) : img.naturalWidth || img.width;
      const targetH = toolSlug === 'image-resizer' ? Math.max(1, Math.floor(resizeHeight)) : img.naturalHeight || img.height;
      const targetBytes = getImageTargetBytes(targetSizeValue, targetSizeUnit);
      if (toolSlug === 'image-compressor' && targetBytes === null) {
        setProcessError('Enter a valid target size greater than zero.');
        setProcessProgress(null);
        setIsProcessing(false);
        return;
      }
      const isTargetCompression = toolSlug === 'image-compressor';

      // The file already meets the target size: return it unchanged instead of
      // making a new, larger file and calling that compression. This is only
      // safe when the selected output format matches the real input format;
      // a format conversion must still run so the download extension is true.
      if (isTargetCompression && targetBytes !== null && imageFile && imageFile.size <= targetBytes && inputMime === outputFormat) {
        if (sequence !== processSequenceRef.current) return;
        setProcessedSize(imageFile.size);
        setProcessedWidth(img.naturalWidth || img.width);
        setProcessedHeight(img.naturalHeight || img.height);
        setCompressionMessage(`This image is already ${formatBytes(imageFile.size)}, below your ${targetSizeValue} ${targetSizeUnit} target. NOVA kept the original file, so quality is unchanged.`);
        setProcessError('');
        setProcessProgress(null);
        setIsProcessing(false);
        setProcessedUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return URL.createObjectURL(imageFile);
        });
        return;
      }

      let bestBlob: Blob | null = null;
      let bestWidth = targetW;
      let bestHeight = targetH;
      const baseQuality = Math.min(1, Math.max(0.1, quality / 100));
      // Keep compression responsive: four adaptive size passes are enough for
      // practical browser-side compression.
      const scaleSteps = isTargetCompression ? [1, 0.75, 0.5, 0.35] : [1];
      // PNG encoders ignore the quality argument, so retrying multiple qualities
      // only repeats the same expensive encode. JPEG/WebP use at most three passes.
      const qualitySteps = !isTargetCompression || outputFormat === 'image/png'
        ? [baseQuality]
        : [...new Set([baseQuality, Math.min(baseQuality, 0.55), Math.min(baseQuality, 0.3)])];
      const plannedAttempts = Math.max(1, scaleSteps.length * qualitySteps.length);
      let completedAttempts = 0;

      for (const scale of scaleSteps) {
        if (sequence !== processSequenceRef.current) return;
        const width = Math.max(1, Math.round(targetW * scale));
        const height = Math.max(1, Math.round(targetH * scale));
        const canvas = document.createElement('canvas');
        const swapped = rotation % 180 !== 0;
        canvas.width = swapped ? height : width;
        canvas.height = swapped ? width : height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create an image canvas.');
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        if (toolSlug === 'image-blur') ctx.filter = `blur(${blurVal}px)`;
        else if (toolSlug === 'image-grayscale' || isGrayscale) ctx.filter = 'grayscale(100%)';
        if (outputFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
        }
        ctx.drawImage(img, -width / 2, -height / 2, width, height);
        ctx.restore();

        for (const q of qualitySteps) {
          if (sequence !== processSequenceRef.current) {
            canvas.width = 0;
            canvas.height = 0;
            return;
          }
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outputFormat, q));
          if (sequence !== processSequenceRef.current) {
            canvas.width = 0;
            canvas.height = 0;
            return;
          }
          completedAttempts += 1;
          setProcessProgress({
            stage: isTargetCompression ? 'Trying quality and size' : 'Encoding image',
            percent: Math.min(99, Math.round((completedAttempts / plannedAttempts) * 100)),
            detail: blob
              ? `Encoded ${formatBytes(blob.size)} at ${width}×${height}px · quality ${Math.round(q * 100)}%`
              : `Encoding at ${width}×${height}px`,
          });
          if (!blob) continue;
          if (!bestBlob || blob.size < bestBlob.size) {
            bestBlob = blob;
            bestWidth = width;
            bestHeight = height;
          }
          if (!isTargetCompression || (targetBytes !== null && blob.size <= targetBytes)) {
            bestBlob = blob;
            bestWidth = width;
            bestHeight = height;
            break;
          }
        }
        // Release the scratch canvas early; large photos can hold tens of MB.
        canvas.width = 0;
        canvas.height = 0;
        if (bestBlob && (!isTargetCompression || (targetBytes !== null && bestBlob.size <= targetBytes))) break;
        if (!isTargetCompression) break;
      }

      if (sequence !== processSequenceRef.current || !bestBlob) {
        if (sequence === processSequenceRef.current) {
          setProcessProgress(null);
          setIsProcessing(false);
        }
        return;
      }
      setProcessedSize(bestBlob.size);
      // A 90°/270° rotation swaps the canvas dimensions; report the real output size.
      const dimsSwapped = rotation % 180 !== 0;
      setProcessedWidth(dimsSwapped ? bestHeight : bestWidth);
      setProcessedHeight(dimsSwapped ? bestWidth : bestHeight);
      setProcessError('');
      setCompressionMessage(isTargetCompression
        ? targetBytes !== null && bestBlob.size <= targetBytes
          ? `Target reached: ${formatBytes(bestBlob.size)} (target ${targetSizeValue} ${targetSizeUnit}). Dimensions may be reduced to meet the size.`
          : `Smallest result found: ${formatBytes(bestBlob.size)}. This image could not reach ${targetSizeValue} ${targetSizeUnit} with the selected format and browser encoder.`
        : '');
      setProcessedUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(bestBlob as Blob);
      });
      setProcessProgress(null);
      setIsProcessing(false);
    };

    const showError = (error: unknown) => {
      if (sequence !== processSequenceRef.current) return;
      setProcessError(error instanceof Error ? error.message : 'Could not process this image.');
      setProcessProgress(null);
      setIsProcessing(false);
    };
    if (sourceImg) {
      void run().catch(showError);
    } else if (imageSrc) {
      img.onload = () => { void run().catch(showError); };
      img.onerror = () => {
        if (sequence !== processSequenceRef.current) return;
        setProcessError('This image format could not be opened by your browser. Try JPG, PNG, or WebP.');
        setProcessProgress(null);
        setIsProcessing(false);
      };
      img.src = imageSrc;
    }
  };

  useEffect(() => {
    // The compressor runs only when the user explicitly presses its action button.
    // Other image tools keep their existing live-preview behavior.
    if (imageSrc && toolSlug !== 'image-compressor') {
      processCanvas();
    }
  }, [imageSrc, quality, outputFormat, resizeWidth, resizeHeight, rotation, flipH, flipV, blurVal, isGrayscale, targetSizeValue, targetSizeUnit, toolSlug]);

  const extractPalette = (img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, 100, 100);
    const data = ctx.getImageData(0, 0, 100, 100).data;
    setPalette(extractPaletteFromImageData(data, 4));
  };

  const handleEyedropperCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = ctx.getImageData(x, y, 1, 1).data;
    const hex = `#${((1 << 24) + (p[0] << 16) + (p[1] << 8) + p[2]).toString(16).slice(1)}`;
    const rgb = `rgb(${p[0]}, ${p[1]}, ${p[2]})`;

    // Calculate HSL
    const r = p[0] / 255;
    const g = p[1] / 255;
    const b = p[2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    const hsl = `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
    setPickedColor({ hex, rgb, hsl });
  };

  // Render canvas preview for eyedropper
  useEffect(() => {
    if (canvasRef.current && imageSrc) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);
      };
      img.src = imageSrc;
    }
  }, [imageSrc]);

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  // Special case: SVG previewer
  if (toolSlug === 'svg-previewer') {
    return (
      <div className="nova-image-tool" data-image-tool="svg-previewer">
        <div className="nova-image-split">
          <section className="nova-image-card">
            <header className="nova-image-card-head">
              <div className="nova-image-card-heading">
                <span className="nova-image-card-icon" aria-hidden="true"><FileCode /></span>
                <div className="min-w-0">
                  <p className="nova-image-kicker">Vector workspace</p>
                  <h3 className="nova-image-card-title">SVG source</h3>
                  <p className="nova-image-card-sub">Paste raw SVG markup. The preview updates as you type.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(svgInput)}
                className="nova-image-btn nova-image-btn--ghost"
              >
                {copied ? <Check /> : <Copy />}
                {copied ? 'Copied' : 'Copy SVG'}
              </button>
            </header>
            <textarea
              value={svgInput}
              aria-label="SVG source code"
              onChange={(e) => setSvgInput(e.target.value)}
              className="nova-image-code"
              placeholder="Paste raw <svg> code here..."
            />
          </section>
          <section className="nova-image-card nova-image-card--output">
            <header className="nova-image-card-head">
              <div className="nova-image-card-heading">
                <span className="nova-image-card-icon" aria-hidden="true"><Eye /></span>
                <div className="min-w-0">
                  <p className="nova-image-kicker">Live output</p>
                  <h3 className="nova-image-card-title">Scaled preview</h3>
                  <p className="nova-image-card-sub">Scripts and event handlers are removed before preview.</p>
                </div>
              </div>
            </header>
            <div
              role="img"
              aria-label="SVG live preview"
              className="nova-image-preview-body nova-image-preview-body--plain nova-image-preview-body--svg"
            >
              <div
                className="nova-image-svg-stage"
                dangerouslySetInnerHTML={{
                  __html: sanitizeSvgPreview(svgInput),
                }}
              />
            </div>
            <div className="nova-image-actions nova-image-actions--end">
              <a
                href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgInput)}`}
                download="vector-asset.svg"
                className="nova-image-btn nova-image-btn--primary"
              >
                <Download /> Download .svg
              </a>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="nova-image-tool" data-image-tool={toolSlug}>
      <FileDropzone
        inputId="image-tool-file"
        label={imageSrc ? 'Replace image' : 'Choose an image or drop it here'}
        hint="PNG, JPG, WebP, GIF, SVG or AVIF. The file stays on your device."
        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg"
        maxSizeBytes={50 * 1024 * 1024}
        compact={!!imageSrc}
        onFiles={(files) => handleFileUpload(files)}
      />
      {processError && (
        <div role="alert" className="nova-image-alert">{processError}</div>
      )}
      {imageSrc && (
        <>
          {/* Controls Bar */}
          <section className="nova-image-toolbar" aria-label="Image details and actions">
            <div className="nova-image-stats">
              <span className="nova-image-stat">
                Original: {imgNaturalWidth} × {imgNaturalHeight}px ({formatBytes(originalSize)})
              </span>
              {processedSize > 0 && (
                <span className="nova-image-stat nova-image-stat--good">
                  Output: {processedWidth > 0 ? `${processedWidth} × ${processedHeight}px · ` : ''}{formatBytes(processedSize)}
                  {originalSize > 0 && processedSize !== originalSize && (
                    <span className="nova-image-stat-note">
                      {processedSize < originalSize
                        ? `(${Math.round(((originalSize - processedSize) / originalSize) * 100)}% smaller)`
                        : `(${Math.round(((processedSize - originalSize) / originalSize) * 100)}% larger)`}
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="nova-image-actions">
              {toolSlug === 'image-compressor' && (
                <button
                  type="button"
                  data-action="primary"
                  onClick={() => processCanvas()}
                  disabled={isProcessing || getImageTargetBytes(targetSizeValue, targetSizeUnit) === null}
                  className="nova-image-btn nova-image-btn--primary"
                >
                  {isProcessing ? <RefreshCw className="animate-spin" /> : <Sparkles />}
                  {isProcessing ? 'Compressing image…' : processedUrl ? 'Compress Again' : 'Compress Image'}
                </button>
              )}
              <button
                type="button"
                data-action="reset"
                onClick={() => {
                  setQuality(80);
                  setRotation(0);
                  setFlipH(false);
                  setFlipV(false);
                  setBlurVal(5);
                  setIsGrayscale(toolSlug === 'image-grayscale');
                  setTargetSizeValue(toolSlug === 'image-compressor' ? '100' : targetSizeValue);
                  setCompressionMessage('');
                  if (imgNaturalWidth > 0) {
                    setResizeWidth(imgNaturalWidth);
                    setResizeHeight(imgNaturalHeight);
                  }
                  setProcessError('');
                }}
                className="nova-image-btn nova-image-btn--secondary"
              >
                Reset adjustments
              </button>
              <button
                type="button"
                onClick={() => {
                  if (processedUrl) URL.revokeObjectURL(processedUrl);
                  setImageFile(null);
                  setImageSrc(null);
                  setProcessedUrl(null);
                  setProcessedSize(0);
                  setProcessedWidth(0);
                  setProcessedHeight(0);
                  setProcessError('');
                  setCompressionMessage('');
                  setProcessProgress(null);
                }}
                className="nova-image-btn nova-image-btn--secondary"
              >
                Choose Another Image
              </button>
              {processedUrl && (
                <a
                  href={processedUrl}
                  download={`nova-${toolSlug}.${outputFormat.split('/')[1]}`}
                  className="nova-image-btn nova-image-btn--primary"
                >
                  <Download /> Download
                </a>
              )}
            </div>
          </section>

          {isProcessing && (
            <ProcessingProgress
              data={processProgress || { stage: toolSlug === 'image-compressor' ? 'Preparing compression' : 'Processing image', percent: null }}
              status="running"
              title={toolSlug === 'image-compressor' ? 'Compressing image' : 'Processing image'}
              onCancel={toolSlug === 'image-compressor' ? cancelProcessing : undefined}
              cancelLabel="Cancel compression"
              delayMs={250}
            />
          )}

          {compressionMessage && toolSlug === 'image-compressor' && !isProcessing && (
            <div role="status" className="nova-image-message">{compressionMessage}</div>
          )}

          {/* Tool Specific Config Controls */}
          {(toolSlug === 'image-compressor' || toolSlug === 'image-converter' || toolSlug.includes('to-')) && (
            <section className="nova-image-card">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><Sliders /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Output</p>
                    <h3 className="nova-image-card-title">{toolSlug === 'image-compressor' ? 'Compression settings' : 'Export settings'}</h3>
                    <p className="nova-image-card-sub">Lower quality makes a smaller file. PNG ignores the quality value and keeps every pixel.</p>
                  </div>
                </div>
                <span className="nova-image-stat">Quality <strong>{quality}%</strong></span>
              </header>
              <div>
                <label htmlFor="image-quality" className="nova-tool-field-label">Quality</label>
                <input
                  id="image-quality"
                  type="range"
                  min="10"
                  max="100"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="nova-image-range"
                />
              </div>
              {toolSlug === 'image-compressor' && (
                <div className="nova-image-subpanel">
                  <div className="nova-image-fields nova-image-fields--2">
                    <div>
                      <label htmlFor="image-target-size" className="nova-tool-field-label">Target file size</label>
                      <p className="nova-image-note">NOVA will lower quality and, if needed, image dimensions to get as close as possible.</p>
                      {outputFormat === 'image/png' && (
                        <p className="nova-image-note nova-image-note--warning mt-2">PNG is lossless, so a target size may not be reachable. Choose WebP or JPEG for a big size drop, or keep PNG to protect transparency.</p>
                      )}
                    </div>
                    <div className="flex min-w-0 w-full gap-2 items-center">
                      <input
                        id="image-target-size"
                        aria-label="Target image size"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="100"
                        value={targetSizeValue}
                        onChange={(e) => { setTargetSizeValue(e.target.value.replace(/[^0-9.]/g, '')); setCompressionMessage(''); }}
                        className="min-w-0 flex-1"
                      />
                      <select
                        aria-label="Target image size unit"
                        value={targetSizeUnit}
                        onChange={(e) => { setTargetSizeUnit(e.target.value as 'KB' | 'MB'); setCompressionMessage(''); }}
                        className="w-20 shrink-0"
                      >
                        <option value="KB">KB</option><option value="MB">MB</option>
                      </select>
                    </div>
                  </div>
                  <p className="nova-image-note">Set your target size above, then use the Compress Image button at the top of this panel. Your original image stays unchanged.</p>
                </div>
              )}
              <div className="nova-image-pills">
                <span className="nova-tool-field-label">Target format</span>
                {(['image/jpeg', 'image/png', 'image/webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={outputFormat === fmt}
                    onClick={() => { formatPickedRef.current = true; setOutputFormat(fmt); }}
                    className="nova-image-pill"
                  >
                    {fmt.split('/')[1]}
                  </button>
                ))}
              </div>
            </section>
          )}

          {toolSlug === 'image-resizer' && (
            <section className="nova-image-card">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><Maximize2 /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Dimensions</p>
                    <h3 className="nova-image-card-title">Output dimensions</h3>
                    <p className="nova-image-card-sub">Enter the pixel size. Keep the aspect ratio on to avoid stretching.</p>
                  </div>
                </div>
              </header>
              <div className="nova-image-fields nova-image-fields--2">
                <div>
                  <label htmlFor="image-resize-width" className="nova-tool-field-label">Width (px)</label>
                  <input
                    id="image-resize-width"
                    aria-label="Output width in pixels"
                    type="number"
                    value={resizeWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="image-resize-height" className="nova-tool-field-label">Height (px)</label>
                  <input
                    id="image-resize-height"
                    aria-label="Output height in pixels"
                    type="number"
                    value={resizeHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                  />
                </div>
              </div>
              <label className="nova-image-check">
                <input
                  type="checkbox"
                  checked={lockAspect}
                  onChange={(e) => setLockAspect(e.target.checked)}
                />
                Maintain aspect ratio
              </label>
              {(resizeWidth > imgNaturalWidth || resizeHeight > imgNaturalHeight) && (
                <p className="nova-image-note nova-image-note--warning">This size is larger than the original image ({imgNaturalWidth} × {imgNaturalHeight}px). The browser can scale it up, but it cannot add real detail.</p>
              )}
            </section>
          )}

          {(toolSlug === 'image-rotate' || toolSlug === 'image-flip') && (
            <section className="nova-image-card nova-image-card--flush">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><RotateCw /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Orientation</p>
                    <h3 className="nova-image-card-title">Rotate and flip</h3>
                    <p className="nova-image-card-sub">Turn the image in 90° steps or mirror it on either axis.</p>
                  </div>
                </div>
              </header>
              <div className="nova-image-actions">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="nova-image-btn nova-image-btn--secondary"
                >
                  <RotateCw /> Rotate 90° Clockwise
                </button>
                <button
                  type="button"
                  aria-pressed={flipH}
                  onClick={() => setFlipH((f) => !f)}
                  className="nova-image-btn nova-image-btn--secondary"
                >
                  <FlipHorizontal /> Flip Horizontal
                </button>
                <button
                  type="button"
                  aria-pressed={flipV}
                  onClick={() => setFlipV((f) => !f)}
                  className="nova-image-btn nova-image-btn--secondary"
                >
                  Flip Vertical
                </button>
              </div>
            </section>
          )}

          {toolSlug === 'image-blur' && (
            <section className="nova-image-card nova-image-card--flush">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><ImageIcon /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Filter</p>
                    <h3 className="nova-image-card-title">Blur Intensity</h3>
                    <p className="nova-image-card-sub">Higher values soften the image more.</p>
                  </div>
                </div>
                <span className="nova-image-stat"><strong>{blurVal}px</strong></span>
              </header>
              <input
                aria-label={`Blur intensity: ${blurVal} pixels`}
                type="range"
                min="1"
                max="40"
                value={blurVal}
                onChange={(e) => setBlurVal(Number(e.target.value))}
                className="nova-image-range"
              />
            </section>
          )}

          {/* Interactive Eyedropper / Palette Result */}
          {toolSlug === 'color-picker-image' && (
            <section className="nova-image-card">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><Pipette /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Sampler</p>
                    <h3 className="nova-image-card-title">Color picker</h3>
                    <p className="nova-image-card-sub">Click anywhere on the preview image below to inspect color values:</p>
                  </div>
                </div>
              </header>
              {pickedColor ? (
                <div className="nova-image-color-result">
                  <div
                    className="nova-image-color-chip"
                    style={{ backgroundColor: pickedColor.hex }}
                  />
                  <div className="nova-image-color-values">
                    <button
                      type="button"
                      onClick={() => handleCopy(pickedColor.hex)}
                      className="nova-image-color-value"
                      aria-label={`Copy HEX value ${pickedColor.hex}`}
                    >
                      <span>HEX:</span> {pickedColor.hex}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(pickedColor.rgb)}
                      className="nova-image-color-value"
                      aria-label={`Copy RGB value ${pickedColor.rgb}`}
                    >
                      <span>RGB:</span> {pickedColor.rgb}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(pickedColor.hsl)}
                      className="nova-image-color-value"
                      aria-label={`Copy HSL value ${pickedColor.hsl}`}
                    >
                      <span>HSL:</span> {pickedColor.hsl}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="nova-image-note">Click on the image to sample a color pixel.</p>
              )}
            </section>
          )}

          {toolSlug === 'color-palette-generator' && palette.length > 0 && (
            <section className="nova-image-card">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><Palette /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Palette</p>
                    <h3 className="nova-image-card-title">Extracted Color Palette</h3>
                    <p className="nova-image-card-sub">Select a swatch to copy its hex value.</p>
                  </div>
                </div>
              </header>
              <div className="nova-image-swatches">
                {palette.map((color, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCopy(color)}
                    className="nova-image-swatch"
                    aria-label={`Copy color ${color}`}
                  >
                    <span
                      className="nova-image-swatch-block"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-mono">{color}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {toolSlug === 'image-base64' && (
            <section className="nova-image-card">
              <header className="nova-image-card-head">
                <div className="nova-image-card-heading">
                  <span className="nova-image-card-icon" aria-hidden="true"><FileCode /></span>
                  <div className="min-w-0">
                    <p className="nova-image-kicker">Data URL</p>
                    <h3 className="nova-image-card-title">Base64 Data URL ({base64String.length.toLocaleString()} chars)</h3>
                    <p className="nova-image-card-sub">Copy this text to embed the image in HTML or CSS.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(base64String)}
                  className="nova-image-btn nova-image-btn--secondary"
                >
                  {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy Data URL'}
                </button>
              </header>
              <textarea
                readOnly
                aria-label="Base64 data URL"
                value={base64String}
                className="nova-image-base64"
              />
            </section>
          )}

          {/* Full-size before / after workspace */}
          <section className="nova-image-card nova-image-card--flush" aria-label="Full image preview comparison">
            <header className="nova-image-card-head">
              <div className="nova-image-card-heading">
                <span className="nova-image-card-icon" aria-hidden="true"><FileImage /></span>
                <div className="min-w-0">
                  <p className="nova-image-kicker">Compare</p>
                  <h3 className="nova-image-card-title">Full image preview</h3>
                  <p className="nova-image-card-sub">Original stays unchanged</p>
                </div>
              </div>
            </header>
            <div className="nova-image-preview-grid">
              <div className="nova-image-preview">
                <div className="nova-image-preview-head">
                  <span className="nova-image-preview-label">Original</span>
                  <span className="nova-image-preview-meta">{imgNaturalWidth} × {imgNaturalHeight}px · {formatBytes(originalSize)}</span>
                </div>
                <div className="nova-image-preview-body">
                  {imageSrc && <img src={imageSrc} alt="Original uploaded image full preview" />}
                </div>
                {imageSrc && (
                  <div className="nova-image-preview-foot">
                    <a href={imageSrc} target="_blank" rel="noreferrer">Open original at full size</a>
                  </div>
                )}
              </div>
              <div className="nova-image-preview nova-image-preview--output">
                <div className="nova-image-preview-head">
                  <span className="nova-image-preview-label">{toolSlug === 'color-picker-image' ? 'Color picker canvas' : 'Processed output'}</span>
                  {processedSize > 0 && <span className="nova-image-preview-meta nova-image-preview-meta--good">{formatBytes(processedSize)} output</span>}
                </div>
                <div className="nova-image-preview-body">
                  {toolSlug === 'color-picker-image' ? (
                    <canvas ref={canvasRef} onClick={handleEyedropperCanvasClick} aria-label="Click image to inspect a color" />
                  ) : processedUrl ? (
                    <img src={processedUrl} alt="Processed image full preview" />
                  ) : (
                    <div role="status">{toolSlug === 'image-compressor' ? 'Set your target size, then select Compress Image.' : 'Preparing preview…'}</div>
                  )}
                </div>
                {processedUrl && (
                  <div className="nova-image-preview-foot">
                    <a href={processedUrl} target="_blank" rel="noreferrer">Open processed image at full size</a>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
