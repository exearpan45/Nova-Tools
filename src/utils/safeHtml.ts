import DOMPurify from 'dompurify';

/** Shared DOMPurify options for the live SVG preview. */
export const SVG_PREVIEW_SANITIZE_OPTIONS = {
  USE_PROFILES: { svg: true, svgFilters: true },
  ADD_TAGS: ['use'],
  // The production CSP requires TrustedHTML for innerHTML assignments.
  RETURN_TRUSTED_TYPE: true,
};

type SanitizeFn = (dirty: string, config: typeof SVG_PREVIEW_SANITIZE_OPTIONS) => unknown;

function defaultSanitize(dirty: string, config: typeof SVG_PREVIEW_SANITIZE_OPTIONS): unknown {
  return DOMPurify.sanitize(dirty, config);
}

/**
 * Sanitizes SVG markup for dangerouslySetInnerHTML.
 * Returns TrustedHTML when the browser enforces Trusted Types, otherwise a string.
 */
export function sanitizeSvgPreview(rawSvg: string, sanitize: SanitizeFn = defaultSanitize): string {
  return sanitize(rawSvg, SVG_PREVIEW_SANITIZE_OPTIONS) as string;
}
