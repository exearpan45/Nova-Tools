/**
 * Normalize a browser location or internal route to a stable pathname.
 * Query strings and fragments are intentionally excluded from route matching.
 */
export function normalizeRoutePath(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] || '/';
  const normalized = pathname.replace(/\/+$/, '') || '/';
  // Keep the PRD's image-to-PDF route working while retaining the existing
  // registered JPG/PNG converter slug as the canonical implementation.
  const aliases: Record<string, string> = {
    '/tools/image-to-pdf': '/tools/jpg-to-pdf',
  };
  return aliases[normalized] || normalized;
}
