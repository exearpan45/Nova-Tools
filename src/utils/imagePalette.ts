/**
 * Palette helpers for the image color tools.
 * Channels are quantized to 32-step buckets without overflowing 255.
 */

export function quantizePaletteChannel(value: number): number {
  const safe = Number.isFinite(value) ? Math.max(0, Math.min(255, Math.round(value))) : 0;
  return Math.min(255, Math.round(safe / 32) * 32);
}

export function rgbToHex(r: number, g: number, b: number): string {
  const part = (value: number) => {
    const safe = Number.isFinite(value) ? Math.max(0, Math.min(255, Math.round(value))) : 0;
    return safe.toString(16).padStart(2, '0');
  };
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function paletteColorFromRgb(r: number, g: number, b: number): string {
  return rgbToHex(
    quantizePaletteChannel(r),
    quantizePaletteChannel(g),
    quantizePaletteChannel(b),
  );
}

/**
 * Returns up to six most common palette colors from RGBA pixel data.
 * `pixelStep` matches the old loop step (4 pixels = 16 bytes).
 */
export function extractPaletteFromImageData(data: ArrayLike<number>, pixelStep = 4): string[] {
  const colors: Record<string, number> = {};
  const step = Math.max(1, Math.round(pixelStep));
  for (let pixel = 0; pixel * 4 + 2 < data.length; pixel += step) {
    const i = pixel * 4;
    const hex = paletteColorFromRgb(data[i], data[i + 1], data[i + 2]);
    colors[hex] = (colors[hex] || 0) + 1;
  }
  return Object.entries(colors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([hex]) => hex);
}
