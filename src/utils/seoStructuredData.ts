import type { ToolDefinition, ToolSuite } from '../types';
import { TOOL_CATALOG as TOOLS_DATA } from '../data/toolCatalog.generated';
import { GUIDE_CATALOG as GUIDES } from '../data/guideCatalog.generated';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { CATEGORY_LANDING_BY_PATH } from '../data/categoryLandingPages';
import { STATIC_PAGE_SEO_BY_PATH } from '../data/staticPageSeo';
import { HOMEPAGE_FAQS } from '../data/homepageFaqs';
import { getToolFaqs } from './toolFaqs';
import { getToolBreadcrumb } from './toolBreadcrumb';
import { HOME_DESCRIPTION, SITE_NAME, SITE_URL } from './seoConstants';

export { HOME_DESCRIPTION, HOME_TITLE, OG_IMAGE_PATH, SITE_NAME, SITE_URL } from './seoConstants';

type Schema = Record<string, unknown>;

const websiteRef = () => ({
  '@type': 'WebSite',
  name: SITE_NAME,
  url: `${SITE_URL}/`,
});

const faqSchema = (faqs: { question: string; answer: string }[]): Schema | null =>
  faqs.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      }
    : null;

const itemList = (items: { name: string; url: string }[]) => ({
  '@type': 'ItemList',
  numberOfItems: items.length,
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    url: item.url,
  })),
});

export function getSuitePath(suite: ToolSuite, fallbackCategory?: string): string {
  const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === suite);
  if (suitePage) return suitePage.path;
  if (fallbackCategory === 'Calculators') return '/calculators';
  if (fallbackCategory === 'Developer Tools') return '/developer-tools';
  return '/categories';
}

export function buildToolSchemas(tool: ToolDefinition, canonicalUrl: string): Schema[] {
  const toolBreadcrumb = getToolBreadcrumb(tool);

  const schemas: Schema[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${tool.name} - ${SITE_NAME}`,
      url: canonicalUrl,
      description: tool.seoDescription || tool.description,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      browserRequirements: 'Requires a modern browser with JavaScript enabled.',
      isAccessibleForFree: true,
      inLanguage: 'en',
      author: { '@type': 'Person', name: 'Arpan Goswami' },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      featureList: tool.whatItDoes || [],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools` },
        { '@type': 'ListItem', position: 3, name: toolBreadcrumb.name, item: `${SITE_URL}${toolBreadcrumb.path}` },
        { '@type': 'ListItem', position: 4, name: tool.name, item: canonicalUrl },
      ],
    },
  ];

  const faqs = faqSchema(getToolFaqs(tool));
  if (faqs) schemas.push(faqs);
  return schemas;
}

export function buildSuiteSchemas(suite: ToolSuite, canonicalUrl: string, description: string): Schema[] {
  const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === suite);
  const suiteName = suitePage?.name || suite;
  const suiteTools = TOOLS_DATA.filter((tool) => tool.suite === suite);
  const schemas: Schema[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: suiteName,
      url: canonicalUrl,
      description,
      inLanguage: 'en',
      isPartOf: websiteRef(),
      mainEntity: itemList(
        suiteTools.map((tool) => ({ name: tool.name, url: `${SITE_URL}/tools/${tool.slug}` })),
      ),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'All categories', item: `${SITE_URL}/categories` },
        { '@type': 'ListItem', position: 3, name: suiteName, item: canonicalUrl },
      ],
    },
  ];
  const faqs = faqSchema(suitePage?.faqs || []);
  if (faqs) schemas.push(faqs);
  return schemas;
}

export function buildGuideSchemas(guide: (typeof GUIDES)[number], canonicalUrl: string): Schema[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: guide.title,
      description: guide.description,
      articleSection: guide.category,
      inLanguage: 'en',
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/nova-brand.svg` },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` },
        { '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl },
      ],
    },
  ];
}

export function buildCategoryLandingSchemas(path: string, canonicalUrl: string, description: string): Schema[] {
  const page = CATEGORY_LANDING_BY_PATH[path];
  if (!page) return buildStaticPageSchemas(path, description, canonicalUrl);
  const tools = TOOLS_DATA.filter((tool) => tool.category === page.category);
  const schemas: Schema[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: page.name,
      url: canonicalUrl,
      description,
      inLanguage: 'en',
      isPartOf: websiteRef(),
      mainEntity: itemList(
        tools.map((tool) => ({ name: tool.name, url: `${SITE_URL}/tools/${tool.slug}` })),
      ),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'All categories', item: `${SITE_URL}/categories` },
        { '@type': 'ListItem', position: 3, name: page.name, item: canonicalUrl },
      ],
    },
  ];
  const faqs = faqSchema(page.faqs);
  if (faqs) schemas.push(faqs);
  return schemas;
}

export function buildHomeSchemas(canonicalUrl: string): Schema[] {
  const schemas: Schema[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: HOME_DESCRIPTION,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      browserRequirements: 'Requires a modern browser with JavaScript enabled.',
      isAccessibleForFree: true,
      inLanguage: 'en',
      author: { '@type': 'Person', name: 'Arpan Goswami' },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ];
  const faqs = faqSchema(HOMEPAGE_FAQS);
  if (faqs) schemas.push(faqs);
  return schemas;
}

export function buildStaticPageSchemas(path: string, description: string, canonicalUrl: string): Schema[] {
  if (path === '/') return buildHomeSchemas(canonicalUrl);
  const meta = STATIC_PAGE_SEO_BY_PATH[path];
  const visibleName = meta?.heading || meta?.title?.replace(/\s+[—|-]\s+NOVA Tools$/, '') || SITE_NAME;

  if (path === '/tools') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'All tools',
        url: canonicalUrl,
        description,
        inLanguage: 'en',
        isPartOf: websiteRef(),
        mainEntity: itemList(
          TOOLS_DATA.map((tool) => ({ name: tool.name, url: `${SITE_URL}/tools/${tool.slug}` })),
        ),
      },
    ];
  }

  if (path === '/categories') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: visibleName,
        url: canonicalUrl,
        description,
        inLanguage: 'en',
        isPartOf: websiteRef(),
        mainEntity: itemList(
          SUITE_LANDING_PAGES.map((page) => ({ name: page.name, url: `${SITE_URL}${page.path}` })),
        ),
      },
    ];
  }

  if (path === '/guides') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Guides & tutorials',
        url: canonicalUrl,
        description,
        inLanguage: 'en',
        isPartOf: websiteRef(),
        mainEntity: itemList(
          GUIDES.map((guide) => ({ name: guide.title, url: `${SITE_URL}/guides/${guide.slug}` })),
        ),
      },
    ];
  }

  if (path === '/visual-finder') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'NOVA Visual Finder',
        url: canonicalUrl,
        description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires a modern browser with JavaScript enabled.',
        isAccessibleForFree: true,
        inLanguage: 'en',
        author: { '@type': 'Person', name: 'Arpan Goswami' },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ];
  }

  if (path === '/about' || path === '/creator') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: visibleName,
        url: canonicalUrl,
        description,
        inLanguage: 'en',
        isPartOf: websiteRef(),
        about: path === '/creator' ? { '@type': 'Person', name: 'Arpan Goswami' } : { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      },
    ];
  }

  if (path === '/contact') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: visibleName,
        url: canonicalUrl,
        description,
        inLanguage: 'en',
        isPartOf: websiteRef(),
      },
    ];
  }

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: visibleName,
      url: canonicalUrl,
      description,
      inLanguage: 'en',
      isPartOf: websiteRef(),
    },
  ];
}

export function buildRouteSchemas(input: {
  path: string;
  title: string;
  description: string;
  canonicalUrl: string;
  tool?: ToolDefinition;
  suite?: ToolSuite;
  guideSlug?: string;
}): Schema[] {
  const { path, description, canonicalUrl, tool, suite, guideSlug } = input;
  if (tool) return buildToolSchemas(tool, canonicalUrl);
  if (suite) return buildSuiteSchemas(suite, canonicalUrl, description);
  if (guideSlug || path.startsWith('/guides/')) {
    const slug = guideSlug || path.slice('/guides/'.length);
    const guide = GUIDES.find((item) => item.slug === slug);
    if (guide) return buildGuideSchemas(guide, canonicalUrl);
  }
  if (CATEGORY_LANDING_BY_PATH[path]) return buildCategoryLandingSchemas(path, canonicalUrl, description);
  return buildStaticPageSchemas(path, description, canonicalUrl);
}
