import { ToolDefinition } from '../types';

interface RouteSeoOptions {
  title: string;
  description: string;
  canonicalPath: string;
  tool?: ToolDefinition;
}

const BASE_URL = 'https://nova-tools-dun.vercel.app';

/**
 * Updates DOM head elements (title, meta description, canonical, OG tags, Twitter tags, JSON-LD)
 */
export function updatePageSeo(options: RouteSeoOptions): void {
  const { title, description, canonicalPath, tool } = options;

  // Keep exactly one title element and update it in place.
  const titleElements = document.head.querySelectorAll('title');
  const titleElement = titleElements[0] || document.createElement('title');
  titleElement.textContent = title;
  if (!titleElement.parentElement) document.head.appendChild(titleElement);
  titleElements.forEach((element, index) => { if (index > 0) element.remove(); });

  // 2. Helper to set or create meta tag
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

  // 3. Meta Description
  setMeta('meta[name="description"]', 'content', description);

  // 4. Canonical URL
  const canonicalMatches = document.head.querySelectorAll('link[rel="canonical"]');
  let canonicalEl = canonicalMatches[0] as HTMLLinkElement | undefined;
  canonicalMatches.forEach((element, index) => { if (index > 0) element.remove(); });
  const fullCanonicalUrl = `${BASE_URL}${canonicalPath === '/' ? '/' : canonicalPath.replace(/\/$/, '')}`;
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', fullCanonicalUrl);

  // 5. OpenGraph Tags
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:url"]', 'content', fullCanonicalUrl);
  setMeta('meta[property="og:type"]', 'content', tool ? 'article' : 'website');
  setMeta('meta[property="og:site_name"]', 'content', 'NOVA Tools');
  setMeta('meta[property="og:image"]', 'content', `${BASE_URL}/og-image.png`);
  setMeta('meta[property="og:image:type"]', 'content', 'image/png');
  setMeta('meta[property="og:image:secure_url"]', 'content', `${BASE_URL}/og-image.png`);
  setMeta('meta[property="og:image:alt"]', 'content', 'NOVA Tools — Simple tools. Done well.');
  setMeta('meta[property="og:image:width"]', 'content', '1200');
  setMeta('meta[property="og:image:height"]', 'content', '630');

  // 6. Twitter Card Tags
  setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image');
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', description);
  setMeta('meta[name="twitter:url"]', 'content', fullCanonicalUrl);
  setMeta('meta[name="twitter:image"]', 'content', `${BASE_URL}/og-image.png`);

  // 7. Dynamic JSON-LD Structured Data
  let jsonLdEl = document.getElementById('route-jsonld') as HTMLScriptElement | null;
  if (!jsonLdEl) {
    jsonLdEl = document.createElement('script');
    jsonLdEl.id = 'route-jsonld';
    jsonLdEl.type = 'application/ld+json';
    document.head.appendChild(jsonLdEl);
  }

  const schemas: any[] = [];

  if (tool) {
    // WebApplication schema for tool
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${tool.name} - NOVA Tools`,
      url: fullCanonicalUrl,
      description: tool.seoDescription || tool.description,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      browserRequirements: 'Requires JavaScript. Requires HTML5.',
      author: {
        '@type': 'Person',
        name: 'Arpan Goswami'
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      }
    });

    // BreadcrumbList schema
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${BASE_URL}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Tools',
          item: `${BASE_URL}/tools`
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: tool.name,
          item: fullCanonicalUrl
        }
      ]
    });

    // FAQPage schema if tool has FAQs
    if (tool.faqs && tool.faqs.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      });
    }
  } else if (canonicalPath === '/') {
    // WebSite schema for homepage
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'NOVA Tools',
      url: `${BASE_URL}/`,
      description: 'Free, fast, simple tools for everyday tasks. Calculations, conversions, text tools, developer utilities and more.',
      author: {
        '@type': 'Person',
        name: 'Arpan Goswami'
      }
    });
  } else {
    // BreadcrumbList for static pages
    const pageName = title.split('—')[0]?.trim() || title;
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${BASE_URL}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: pageName,
          item: fullCanonicalUrl
        }
      ]
    });
  }

  jsonLdEl.textContent = JSON.stringify(schemas.length === 1 ? schemas[0] : schemas, null, 2);
}
