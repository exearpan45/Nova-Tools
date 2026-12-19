import { buildRouteSchemas, OG_IMAGE_PATH, SITE_NAME, SITE_URL } from './seoStructuredData';
import { absoluteCanonical, type RouteSeo } from './seoMetadata';

/**
 * Script text assignment is a Trusted Types sink under the production CSP.
 * Use the site's existing policy when it exposes createScript, otherwise try
 * to create an allowed policy. If that fails, return the raw text and let the
 * caller fall back without crashing the tool UI.
 */
function trustedScriptText(value: string): string {
  const win = window as unknown as {
    trustedTypes?: {
      createPolicy?: (name: string, rules: { createScript?: (input: string) => string }) => {
        createScript?: (input: string) => unknown;
      };
    };
    __novaTrustedTypes?: { createScript?: (input: string) => unknown };
  };
  if (!win.trustedTypes) return value;
  const existing = win.__novaTrustedTypes;
  if (existing && typeof existing.createScript === 'function') {
    return existing.createScript(value) as string;
  }
  try {
    const policy = win.trustedTypes.createPolicy?.('nova', { createScript: (input: string) => input });
    if (policy && typeof policy.createScript === 'function') {
      return policy.createScript(value) as string;
    }
  } catch {
    // Fall through to the raw value; the assignment below is guarded too.
  }
  return value;
}

/**
 * Updates DOM head elements (meta description, canonical, OG, Twitter, robots
 * and route JSON-LD) for the active route. The browser tab title is owned by
 * utils/documentTitle.ts so there is only one writer for <title>.
 */
export function updatePageSeo(seo: RouteSeo): void {
  const { title, description, canonicalPath, noindex, path, tool, suite, guideSlug } = seo;

  const setMeta = (selector: string, attr: string, value: string) => {
    const matches = document.querySelectorAll(selector);
    let el = matches[0] as HTMLMetaElement | null;
    matches.forEach((element, index) => { if (index > 0) element.remove(); });
    if (!el) {
      el = document.createElement('meta');
      const isProperty = selector.includes('property=');
      const attrName = isProperty ? 'property' : 'name';
      const attrVal = selector.split(`${attrName}="`)[1]?.replace('"]', '') || '';
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[name="robots"]', 'content', noindex ? 'noindex, follow' : 'index, follow');

  const canonicalMatches = document.head.querySelectorAll('link[rel="canonical"]');
  let canonicalEl = canonicalMatches[0] as HTMLLinkElement | undefined;
  canonicalMatches.forEach((element, index) => { if (index > 0) element.remove(); });
  const fullCanonicalUrl = absoluteCanonical(canonicalPath);
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', fullCanonicalUrl);

  const isArticle = Boolean(tool) || seo.kind === 'guide';
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:url"]', 'content', fullCanonicalUrl);
  setMeta('meta[property="og:type"]', 'content', isArticle ? 'article' : 'website');
  setMeta('meta[property="og:site_name"]', 'content', SITE_NAME);
  setMeta('meta[property="og:image"]', 'content', `${SITE_URL}${OG_IMAGE_PATH}`);
  setMeta('meta[property="og:image:type"]', 'content', 'image/png');
  setMeta('meta[property="og:image:secure_url"]', 'content', `${SITE_URL}${OG_IMAGE_PATH}`);
  setMeta('meta[property="og:image:alt"]', 'content', 'NOVA Tools — free online tools and guides');
  setMeta('meta[property="og:image:width"]', 'content', '1200');
  setMeta('meta[property="og:image:height"]', 'content', '630');

  setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image');
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', description);
  setMeta('meta[name="twitter:url"]', 'content', fullCanonicalUrl);
  setMeta('meta[name="twitter:image"]', 'content', `${SITE_URL}${OG_IMAGE_PATH}`);
  setMeta('meta[name="twitter:image:alt"]', 'content', 'NOVA Tools — free online tools and guides');

  let jsonLdEl = document.getElementById('route-jsonld') as HTMLScriptElement | null;
  if (!jsonLdEl) {
    jsonLdEl = document.head.querySelector('script[type="application/ld+json"]') as HTMLScriptElement | null;
    if (jsonLdEl) jsonLdEl.id = 'route-jsonld';
  }
  if (!jsonLdEl) {
    jsonLdEl = document.createElement('script');
    jsonLdEl.id = 'route-jsonld';
    jsonLdEl.type = 'application/ld+json';
    document.head.appendChild(jsonLdEl);
  }

  const schemas = buildRouteSchemas({
    path: canonicalPath,
    title,
    description,
    canonicalUrl: fullCanonicalUrl,
    tool,
    suite,
    guideSlug,
  });
  if (schemas.length === 0) return;
  const jsonLdPayload = JSON.stringify(schemas.length === 1 ? schemas[0] : schemas, null, 2);
  try {
    jsonLdEl.textContent = trustedScriptText(jsonLdPayload) as unknown as string;
  } catch {
    // Keep the tool usable even if a browser blocks dynamic script text.
    // The prerendered JSON-LD block remains in the document head.
  }
}
