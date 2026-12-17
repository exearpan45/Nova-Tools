import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS_DATA } from '../src/data/toolsData';
import { SUITES_DATA } from '../src/data/suitesData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { GUIDES } from '../src/data/guidesData';
import { DEFAULT_WORKFLOWS } from '../src/data/workflowsData';
import { titleForPath } from '../src/utils/documentTitle';
import { getToolFaqs, getToolRelatedTools } from '../src/utils/toolContent';
import type { ToolSuite } from '../src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const BASE_URL = 'https://nova-tools-dun.vercel.app';

const CATEGORY_HUB_PATHS: Record<string, string> = {
  'Calculators': '/calculators', 'Converters': '/converters', 'Generators': '/generators',
  'Text Tools': '/text-tools', 'Developer Tools': '/developer-tools'
};

type StaticPage = { path: string; title: string; description: string; category?: string; suite?: ToolSuite; guideSlug?: string };

const STATIC_PAGES: StaticPage[] = [
  {
    path: '/dashboard',
    title: 'Command Dashboard — NOVA Tools',
    description: 'Personalized utility dashboard with pinned favorites, recent operations, and quick launchpad for 100+ browser-based tools.'
  },
  {
    path: '/workspace',
    title: 'Workspace & Notes — NOVA Tools',
    description: 'Private browser-local workspace with customizable widgets, clipboard snippets vault, collections, notes, tasks, and quick math calculations.'
  },
  {
    path: '/clipboard-vault',
    title: 'Clipboard & Snippets Vault — NOVA Tools',
    description: 'Save, categorize, edit, search, and export reusable code snippets, links, and templates directly in browser storage.'
  },
  {
    path: '/calculators',
    title: 'Free Online Calculators | NOVA Tools',
    description: 'Free online calculators for percentages, dates, discounts, grades, scientific maths and everyday calculations.',
    suite: 'calculators'
  },
  {
    path: '/converters',
    title: 'Free Online Converters | NOVA Tools',
    description: 'Free online unit, temperature, time, data and text converters with quick browser-based results.',
    category: 'Converters'
  },
  {
    path: '/generators',
    title: 'Free Online Generators | NOVA Tools',
    description: 'Free online generators for QR codes, passwords, UUIDs, random values, gradients and useful content.',
    category: 'Generators'
  },
  {
    path: '/text-tools',
    title: 'Free Online Text Tools | NOVA Tools',
    description: 'Free online text utilities to count, clean, compare, sort, transform and format text.',
    category: 'Text Tools'
  },
  {
    path: '/developer-tools',
    title: 'Free Online Developer Tools | NOVA Tools',
    description: 'Free online developer utilities for JSON, Base64, URLs, JWTs, regex, hashes and web development.',
    suite: 'developer'
  },
  {
    path: '/categories',
    title: 'Categories Explorer — NOVA Tools',
    description: 'Browse every curated NOVA utility suite covering images, PDFs, developer tools, calculators, security, data, design, writing and everyday tasks.'
  },
  {
    path: '/file-studio',
    title: 'File Studio & Batch Converter — NOVA Tools',
    description: 'Inspect file binary signatures, process batches of images and JSON locally, and download bundled ZIP archives with zero server uploads.'
  },
  {
    path: '/developer-lab',
    title: 'Developer Lab Workbench — NOVA Tools',
    description: 'Unified multi-tab developer workbench featuring a sandboxed Code Playground, JSON formatter, Regex tester, JWT decoder, and File Inspector.'
  },
  {
    path: '/design-studio',
    title: 'Design Studio Workbench — NOVA Tools',
    description: 'Create CSS gradients, box shadows, glassmorphism cards, WCAG-accessible palettes, SVG optimizations, and crisp favicons in your browser.'
  },
  {
    path: '/qr-studio',
    title: 'QR & Barcode Studio — NOVA Tools',
    description: 'Build branded QR codes for URLs, Wi-Fi, and vCards with logos, generate Code 128 barcodes, print sheets, or scan codes locally.'
  },
  {
    path: '/focus',
    title: 'Focus & Productivity Studio — NOVA Tools',
    description: 'Timestamp-accurate Pomodoro focus timer, countdown presets, stopwatch, Zen mode, and local session tracking.'
  },
  {
    path: '/learning-hub',
    title: 'Learning & Reference Hub — NOVA Tools',
    description: 'Searchable interactive references for HTML, CSS, JavaScript, Python, math formulas, unit constants, and keyboard shortcuts.'
  },
  {
    path: '/guides',
    title: 'Guides & Tutorials | NOVA Tools',
    description: 'Practical walkthroughs for PDFs, images, text, data, QR codes and everyday web tasks.'
  },
  {
    path: '/browser-utilities',
    title: 'Browser & Device Utilities — NOVA Tools',
    description: 'Inspect live viewport dimensions, test keyboard and mouse events, and audit browser localStorage and sessionStorage safely.'
  },
  {
    path: '/workflows',
    title: 'NOVA Flow Workflows — NOVA Tools',
    description: 'Automate multi-step file, PDF, image, JSON, and CSV pipelines directly in your browser with portable JSON workflow sharing.'
  },
  {
    path: '/changelog',
    title: "What's New & Changelog — NOVA Tools",
    description: 'Read the latest updates, release notes, and newly launched features in NOVA Tools 2.0.'
  },
  {
    path: '/settings',
    title: 'Settings & Preferences — NOVA Tools',
    description: 'Customize the NOVA Tools appearance, ambient lighting, accessibility, privacy preferences, backups, and workspace behavior.'
  },
  {
    path: '/favorites',
    title: 'Favorite Tools — NOVA Tools',
    description: 'Quickly open your pinned favorite utilities and manage your personal NOVA Tools collection.'
  },
  {
    path: '/recent',
    title: 'Recently Used Tools — NOVA Tools',
    description: 'Return to recently opened NOVA Tools utilities and continue your latest browser-based tasks.'
  },
  {
    path: '/visual-finder',
    title: 'NOVA Visual Finder — Describe the Task, Find the Tool',
    description: 'Describe what you want to do in plain words. NOVA Visual Finder searches every registered NOVA Tools utility by purpose, keyword, synonym and common spelling.'
  },
  {
    path: '/tools',
    title: 'All Tools — NOVA Tools',
    description: 'Explore free browser-based calculators, converters, PDF and image utilities, text tools, developer helpers, and everyday productivity tools.'
  },
  {
    path: '/about',
    title: 'About NOVA Tools — Mission & Philosophy',
    description: 'Learn about NOVA Tools, an independent collection of browser-based calculators, file utilities, text tools, and developer helpers created by Arpan Goswami.'
  },
  {
    path: '/creator',
    title: 'Meet the Creator — NOVA Tools',
    description: 'Meet Arpan Goswami, the creator and developer of NOVA Tools. Read about his interest in web development, software, artificial intelligence and practical digital products.'
  },
  {
    path: '/contact',
    title: 'Contact — NOVA Tools',
    description: 'Use the NOVA Tools contact form to report a bug, suggest a feature, share feedback, or send a general enquiry directly to the site maintainer.'
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy — NOVA Tools',
    description: 'Read how NOVA Tools handles browser-based tool inputs, locally saved preferences, hosting requests, analytics, advertising, and third-party services.'
  },
  {
    path: '/cookie-policy',
    title: 'Cookie Policy — NOVA Tools',
    description: 'Understand cookies, browser local storage, analytics, and advertising technologies that may be used while visiting NOVA Tools.'
  },
  {
    path: '/terms',
    title: 'Terms of Service — NOVA Tools',
    description: 'Review the terms for using NOVA Tools online utilities, including availability, accuracy, permitted use, and intellectual property.'
  },
  {
    path: '/disclaimer',
    title: 'Disclaimer — NOVA Tools',
    description: 'Read important limitations for NOVA Tools calculators, converters, file utilities, technical outputs, and general-purpose information.'
  },
  ...SUITE_LANDING_PAGES
    .filter((page) => page.path !== '/calculators' && page.path !== '/developer-tools')
    .map((page) => ({ path: page.path, title: page.title, description: page.description, suite: page.suite })),
  ...GUIDES.map((guide) => ({
    path: '/guides/' + guide.slug,
    title: guide.title + ' | NOVA Tools',
    description: guide.description,
    guideSlug: guide.slug
  }))
];

function injectSeoMetadata(template: string, title: string, description: string, canonicalUrl: string, tool?: (typeof TOOLS_DATA)[number], suite?: ToolSuite, guideSlug?: string): string {
  let html = template;

  // The tab title is the short route name (one route = one title). The richer
  // SEO phrasing stays in og:title, the description, canonical and JSON-LD.
  let tabTitle = 'NOVA Tools';
  try {
    tabTitle = titleForPath(new URL(canonicalUrl).pathname);
  } catch {
    tabTitle = 'NOVA Tools';
  }
  html = html.replace(/<title>.*?<\/title>/i, `<title>${tabTitle.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>`);

  // Replace meta description with a fully escaped attribute value so raw
  // angle brackets or ampersands cannot break crawler parsing.
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );

  // Replace canonical
  html = html.replace(
    /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/i,
    `<link rel="canonical" href="${canonicalUrl}" />`
  );

  // Replace OG URL
  html = html.replace(
    /<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:url" content="${canonicalUrl}" />`
  );

  // Replace OG Title
  html = html.replace(
    /<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );

  // Replace OG Description
  html = html.replace(
    /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );

  // Replace Twitter Title
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );

  // Replace Twitter Description
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  // Keep each prerendered page's Twitter URL aligned with its canonical.
  html = html.replace(
    /<meta\s+name="twitter:url"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonicalUrl}" />`
  );

  if (tool) {
    const category = tool.category || 'Tools';
    const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === tool.suite);
    const categoryPath = suitePage?.path || CATEGORY_HUB_PATHS[category] || '/categories';
    const breadcrumbName = suitePage?.name || category;
    const schemas: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: tool.name + ' - NOVA Tools',
        alternateName: tool.name + ' Online',
        url: canonicalUrl,
        description: tool.seoDescription || tool.description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires a modern browser with JavaScript enabled.',
        isAccessibleForFree: true,
        author: { '@type': 'Person', name: 'Arpan Goswami' },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        keywords: tool.keywords || [],
        featureList: tool.whatItDoes || []
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: breadcrumbName, item: BASE_URL + categoryPath },
          { '@type': 'ListItem', position: 3, name: tool.name, item: canonicalUrl }
        ]
      }
    ];

    const toolFaqs = getToolFaqs(tool);
    if (toolFaqs.length) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: toolFaqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer }
        }))
      });
    }

    const routeJsonLd = JSON.stringify(schemas).replace(/</g, '\\u003c');
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script type="application/ld+json">${routeJsonLd}</script>`
    );
  } else if (suite) {
    const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === suite);
    const suiteTools = TOOLS_DATA.filter((tool) => tool.suite === suite);
    const suiteName = suitePage?.name || SUITES_DATA[suite].name;
    const schemas: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: suiteName,
        url: canonicalUrl,
        description,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: suiteTools.map((tool, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: tool.name,
            url: BASE_URL + '/tools/' + tool.slug
          }))
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: 'Categories', item: BASE_URL + '/categories' },
          { '@type': 'ListItem', position: 3, name: suiteName, item: canonicalUrl }
        ]
      }
    ];
    if (suitePage?.faqs.length) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: suitePage.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer }
        }))
      });
    }
    const routeJsonLd = JSON.stringify(schemas).replace(/</g, '\\u003c');
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script type="application/ld+json">${routeJsonLd}</script>`
    );
  } else if (guideSlug) {
    const guide = GUIDES.find((item) => item.slug === guideSlug);
    if (guide) {
      const wordCount = guide.sections.flatMap((section) => [section.heading, ...section.paragraphs, ...(section.bullets || [])]).join(' ').split(' ').filter(Boolean).length;
      const schemas: Record<string, unknown>[] = [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: guide.title,
          description: guide.description,
          articleSection: guide.category,
          wordCount,
          mainEntityOfPage: canonicalUrl,
          author: { '@type': 'Organization', name: 'NOVA Tools' },
          publisher: { '@type': 'Organization', name: 'NOVA Tools', url: BASE_URL }
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
            { '@type': 'ListItem', position: 2, name: 'Guides', item: BASE_URL + '/guides' },
            { '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl }
          ]
        }
      ];
      const routeJsonLd = JSON.stringify(schemas).replace(/</g, String.fromCharCode(92) + 'u003c');
      const jsonLdStart = html.indexOf('<script type="application/ld+json">');
      if (jsonLdStart >= 0) {
        const jsonLdEnd = html.indexOf('</script>', jsonLdStart) + '</script>'.length;
        html = html.slice(0, jsonLdStart) + '<script type="application/ld+json">' + routeJsonLd + '</script>' + html.slice(jsonLdEnd);
      }
    }
  }

  return html;
}


function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character] || character);
}

const NOINDEX_ROUTES = new Set([
  '/dashboard', '/workspace', '/clipboard-vault', '/settings', '/favorites', '/recent'
]);

function withSeoFallback(template: string, content: string): string {
  return template.replace('<div id="root"></div>', '<div id="root" data-prerendered="true" aria-busy="true">' + content + '</div>');
}

function withNoindex(template: string): string {
  if (/<meta\s+name="robots"/i.test(template)) {
    return template.replace(/<meta\s+name="robots"[^>]*>/i, '<meta name="robots" content="noindex, follow" />');
  }
  return template.replace('</head>', '  <meta name="robots" content="noindex, follow" />\n  </head>');
}

function renderHomeSeoFallback(): string {
  const quickTools = ['calculator', 'image-compressor', 'json-formatter', 'word-counter', 'qr-generator', 'unit-converter']
    .map((slug) => TOOLS_DATA.find((tool) => tool.slug === slug))
    .filter((tool): tool is (typeof TOOLS_DATA)[number] => Boolean(tool));
  const featuredSuites = SUITE_LANDING_PAGES.map((page) => {
    const suiteTools = TOOLS_DATA.filter((tool) => tool.suite === page.suite);
    const featured = suiteTools.filter((tool) => tool.popular || tool.featured).slice(0, 4);
    return { page, tools: featured.length ? featured : suiteTools.slice(0, 4), count: suiteTools.length };
  }).filter((entry) => entry.count > 0);
  const studios = [
    { label: 'File Studio', path: '/file-studio', description: 'Convert, inspect and organise documents and files.' },
    { label: 'Developer Lab', path: '/developer-lab', description: 'Format, validate and work with code and data.' },
    { label: 'Design Studio', path: '/design-studio', description: 'Explore colours, gradients and visual utilities.' },
    { label: 'QR Studio', path: '/qr-studio', description: 'Create QR codes for useful everyday sharing.' },
    { label: 'Focus Studio', path: '/focus', description: 'Plan focus sessions and make room for deep work.' },
    { label: 'Learning Hub', path: '/learning-hub', description: 'Find practical walkthroughs and explanations.' },
    { label: 'NOVA Flow', path: '/workflows', description: 'Connect supported tools into repeatable workflows.' },
    { label: 'Browser Utilities', path: '/browser-utilities', description: 'Explore helpful browser and device utilities.' }
  ];
  const faqItems = [
    ['What is NOVA Tools?', 'A collection of browser-based utilities, studios, tool categories and workflows for everyday tasks.'],
    ['Are NOVA tools free to use?', 'The public tools are available to use without a paid subscription. Some personal workspace features may ask you to sign in.'],
    ['Are my files uploaded when I use a tool?', 'Processing depends on the individual tool. Many utilities work locally in your browser; check each tool’s Privacy information.'],
    ['How do I find a particular tool?', 'Use the homepage search or open the complete Tools directory to search by name, task or keyword.'],
    ['Can I use NOVA on a phone?', 'NOVA pages are designed to adapt to mobile and desktop screens.'],
    ['What is NOVA Flow?', 'NOVA Flow connects supported tools into step-by-step workflows.']
  ];
  const list = (items: typeof TOOLS_DATA) => items.map((tool) =>
    '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a> — ' + escapeHtml(tool.description) + '</li>'
  ).join('');
  const allTools = TOOLS_DATA.map((tool) =>
    '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a></li>'
  ).join('');
  const categoryHtml = featuredSuites.map(({ page, tools, count }) =>
    '<article><h3><a href="' + escapeHtml(page.path) + '">' + escapeHtml(page.name) + '</a> (' + count + ' tools)</h3><p>' + escapeHtml(page.description) + '</p><ul>' + list(tools) + '</ul></article>'
  ).join('');
  const studioHtml = studios.map((studio) =>
    '<li><a href="' + studio.path + '">' + escapeHtml(studio.label) + '</a> — ' + escapeHtml(studio.description) + '</li>'
  ).join('');
  const guidesHtml = GUIDES.slice(0, 6).map((guide) =>
    '<li><a href="/guides/' + escapeHtml(guide.slug) + '">' + escapeHtml(guide.title) + '</a> — ' + escapeHtml(guide.description) + '</li>'
  ).join('');
  const workflowsHtml = DEFAULT_WORKFLOWS.slice(0, 4).map((workflow) =>
    '<li><strong>' + escapeHtml(workflow.title) + '</strong> — ' + escapeHtml(workflow.description) + '</li>'
  ).join('');
  const faqHtml = faqItems.map(([question, answer]) =>
    '<details><summary>' + escapeHtml(question) + '</summary><p>' + escapeHtml(answer) + '</p></details>'
  ).join('');

  return '<div class="min-h-screen w-full"><div class="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">' +
    '<header aria-hidden="true" style="height:64px"></header><main class="space-y-10 pb-8">' +
    '<section><p>NOVA TOOLS · YOUR DIGITAL WORKSPACE</p><h1>NOVA Tools — Your tools. Reimagined.</h1>' +
    '<p>Compress, convert, calculate, create and organise with a growing collection of free tools, focused studios and useful workflows in one place.</p>' +
    '<p><a href="/tools">Explore all ' + TOOLS_DATA.length + ' tools</a> · <a href="/workflows">Explore NOVA Flow</a></p>' +
    '<h2>What would you like to do?</h2><p>Search tools by name, task or keyword from the interactive homepage search.</p>' +
    '<p>' + TOOLS_DATA.length + '+ tools · ' + SUITE_LANDING_PAGES.length + ' tool suites · ' + studios.length + ' studios and hubs</p></section>' +
    '<section><h2>Engineered for speed, privacy and simplicity</h2><ul><li>Fast by design — open a utility and get straight to the task.</li><li>Privacy-aware — many tools process data in your browser; check each tool’s privacy details.</li><li>Responsive layouts for desktop, tablet and phone.</li><li>Free to explore tools, studios and guided workflows.</li></ul></section>' +
    '<section><h2>Featured tools by category</h2>' + categoryHtml + '</section>' +
    '<section><h2>Explore all ' + TOOLS_DATA.length + ' tools</h2><p>Search the live tool registry by name, task or keyword and filter by suite.</p><ul>' + list(quickTools) + '</ul><details><summary>Browse the complete tool directory</summary><ul>' + allTools + '</ul></details></section>' +
    '<section><h2>Quick launcher for everyday tools</h2><ul>' + list(quickTools) + '</ul></section>' +
    '<section><h2>Browse tools by category</h2>' + categoryHtml + '</section>' +
    '<section><h2>Explore the NOVA ecosystem</h2><ul>' + studioHtml + '</ul></section>' +
    '<section><h2>Learn how digital utilities work</h2><ul>' + guidesHtml + '</ul><p><a href="/guides">Browse all guides</a></p></section>' +
    '<section><h2>NOVA Flow workflows</h2><ul>' + workflowsHtml + '</ul><p><a href="/workflows">Explore NOVA Flow</a></p></section>' +
    '<section><h2>Frequently asked questions</h2>' + faqHtml + '</section>' +
    '<section><h2>Make something useful today.</h2><p>Find a tool, explore a studio or start with a guided workflow.</p><p><a href="/tools">Explore tools</a> · <a href="/workflows">Explore NOVA Flow</a></p></section>' +
    '</main><footer aria-hidden="true" class="w-full border-t border-neutral-200/80 dark:border-neutral-800" style="min-height:184px"></footer></div></div>';
}

const STATIC_SEO_CONTENT: Record<string, {
  intro: string;
  sections: { title: string; body: string }[];
  links?: { label: string; path: string }[];
}> = {
  '/about': {
    intro: 'NOVA Tools is an independent collection of browser-based utilities for everyday calculations, file tasks, text editing, design work, and developer workflows. The project focuses on clear interfaces, practical explanations, and tools that are easy to open without creating an account.',
    sections: [
      { title: 'A practical collection of utilities', body: 'The library brings together calculators, converters, text tools, image and PDF utilities, QR features, and developer helpers. Browse the catalogue by category or open an individual tool page to read its purpose, instructions, examples, and available frequently asked questions.' },
      { title: 'Browser-first processing', body: 'Many tools perform their calculations and file or text transformations directly in the browser. This can reduce the need to send working data to an application server, but it does not mean the website makes no network requests: hosting, analytics, advertising, and browser services may still be involved. Read the Privacy Policy for the site-wide details.' },
      { title: 'Continuous improvement', body: 'NOVA Tools is maintained as an evolving project. Feedback about confusing instructions, accessibility, mobile layouts, and reproducible bugs helps guide future improvements.' }
    ],
    links: [{ label: 'Browse all tools', path: '/tools' }, { label: 'Privacy Policy', path: '/privacy-policy' }, { label: 'Contact', path: '/contact' }]
  },
  '/browser-utilities': {
    intro: 'Browser Utilities collects small diagnostics and inspection features that help you understand the browser environment you are currently using. These tools are intended for troubleshooting and learning, not for changing system settings.',
    sections: [
      { title: 'Inspect your browser environment', body: 'Check viewport dimensions and other browser-visible details while testing responsive layouts. The information can help explain why a page looks different on a phone, tablet, or desktop display.' },
      { title: 'Test input events', body: 'Use the keyboard and mouse event utilities to observe supported browser events and understand how interactive pages respond to common input. These checks can help when debugging event handlers or testing a user interface.' },
      { title: 'Review browser storage', body: 'The storage inspector can help you examine localStorage and sessionStorage for the current site. Treat stored values as potentially sensitive and avoid sharing tokens, personal data, or private content from your browser.' },
      { title: 'Browser compatibility and safe testing', body: 'Browser diagnostics reflect the permissions and capabilities exposed by the current browser, so results can differ between browsers, private windows, and devices. Run tests on the page you are investigating and compare results across screen sizes when checking responsive behaviour. Storage inspection should be limited to data you understand; do not copy authentication tokens or private values into messages or screenshots.' }
    ],
    links: [{ label: 'Developer Lab', path: '/developer-lab' }, { label: 'All tools', path: '/tools' }]
  },
  '/categories': {
    intro: 'The NOVA Tools category explorer groups utilities by the kind of task they help complete. Use categories to narrow a large collection into a more useful starting point instead of searching through every tool individually.',
    sections: [
      { title: 'Find tools by task', body: 'Browse suites for calculators, converters, generators, text editing, developer workflows, images, PDFs, design, data, security, writing, and student or academic tasks. Each category page links to its individual tools.' },
      { title: 'Choose a dedicated tool page', body: 'A tool page provides a direct route to its interactive workspace. Where available, it also includes an explanation of what the tool does, instructions, an example, technical notes, privacy information, and frequently asked questions.' },
      { title: 'Use search when you know the task', body: 'If you already know what you want to do, open the full tools directory or use the site search to locate a matching utility by name or keyword.' }
    ],
    links: [{ label: 'All tools', path: '/tools' }, { label: 'Calculators', path: '/calculators' }, { label: 'Converters', path: '/converters' }, { label: 'Text tools', path: '/text-tools' }, { label: 'Developer tools', path: '/developer-tools' }]
  },
  '/visual-finder': {
    intro: 'NOVA Visual Finder is a local search tool that turns a plain-language description of a task into a short list of matching NOVA Tools utilities. It searches the registered tool catalogue by purpose, keyword, synonym and common spelling, so you can describe the job instead of guessing a tool name.',
    sections: [
      { title: 'Describe the task in your own words', body: 'Type a short phrase such as “compress an image”, “convert CSV to JSON” or “make a QR code”. The search reads the live tool registry and ranks tools whose names, descriptions and keywords fit the request. It runs local matching in your browser and does not use a hosted AI chat service.' },
      { title: 'Review the matching tools', body: 'Each result card shows the tool name, its suite and a short description of the job it handles. Open a card to use the tool, or choose the full tools directory when you want to browse by category. If the first phrase is too broad, add the file type or the result you need, such as “PDF” or “password”.' },
      { title: 'Browse when you want a starting point', body: 'The Visual Finder is most useful when you know the task but not the tool name. You can also open the Categories page to see each suite with its most-used tools, or read the Guides library for step-by-step walkthroughs that link to the tools used in each workflow.' }
    ],
    links: [{ label: 'Browse all tools', path: '/tools' }, { label: 'Explore categories', path: '/categories' }, { label: 'Read the guides', path: '/guides' }]
  },
  '/changelog': {
    intro: 'The NOVA Tools changelog records project updates as features, fixes, and interface improvements are released. It is the place to review what has changed rather than assuming that every tool has remained the same.',
    sections: [
      { title: 'What release notes cover', body: 'Entries may describe new utilities, improvements to existing workflows, accessibility and responsive-layout changes, performance work, and corrections to reported issues.' },
      { title: 'How to use the changelog', body: 'Read the latest entries to understand recent changes, then open the linked tool or section to try the updated experience. If you notice a regression, include the page URL, browser, steps to reproduce it, and the expected result in a bug report.' },
      { title: 'Release information', body: 'Only changes listed in the published release notes should be treated as confirmed updates. The changelog is maintained as the project evolves.' },
      { title: 'How to read an update entry', body: 'A useful release note identifies the affected page or tool and describes the change in plain language. When checking whether an issue has been fixed, open the current tool page and repeat the same steps that originally caused the problem. If the behaviour still differs from the note, send a concise report with the page URL and reproducible steps.' }
    ],
    links: [{ label: 'Explore tools', path: '/tools' }, { label: 'Report a bug', path: '/contact' }]
  },
  '/whats-new': {
    intro: 'What’s New highlights published NOVA Tools updates so visitors can discover recently added utilities and improvements without searching the entire catalogue.',
    sections: [
      { title: 'New tools and features', body: 'Updates may include new calculators, converters, file utilities, text helpers, design features, or changes to existing tool interfaces. Open an individual tool page for its current instructions and limitations.' },
      { title: 'Fixes and refinements', body: 'The project may also update accessibility, mobile usability, navigation, reliability, and performance. The changelog provides the ongoing record of published changes.' },
      { title: 'Share useful feedback', body: 'If a feature behaves unexpectedly, report the page address, the steps you followed, your browser, and the result you expected so the issue can be investigated.' },
      { title: 'Find the details behind a change', body: 'A feature announcement is a starting point, not a substitute for the instructions on the tool itself. Open the relevant page to see its current controls and examples. If an update changes a workflow you use regularly, test it with a non-sensitive sample first and report any unexpected behaviour with the browser and steps needed to reproduce it.' }
    ],
    links: [{ label: 'Read the changelog', path: '/changelog' }, { label: 'Browse all tools', path: '/tools' }, { label: 'Contact', path: '/contact' }]
  },
  '/creator': {
    intro: 'NOVA Tools is created and maintained by Arpan Goswami. He builds and refines the tools, the interfaces and the written guidance on the site.',
    sections: [
      { title: 'About the creator', body: 'Arpan Goswami is interested in technology, web development and software development. His work on NOVA Tools focuses on practical browser utilities that complete a small task quickly, with clear labels and instructions.' },
      { title: 'Skills and interests', body: 'The areas he works with include Python, HTML, web development, software development, interface design, artificial intelligence, and technology in general. These are working interests and skills, not claims of certification or formal qualification.' },
      { title: 'Connect', body: 'Verified profiles, the portfolio and the contact address are listed on the creator page. GitHub, Instagram and the portfolio open in a new browser tab so the current NOVA Tools page stays open.' },
      { title: 'How the project is built', body: 'The working principles are simple: build useful products, keep technology accessible, focus on performance, improve continuously, and learn through experimentation. Feedback about a confusing step or a broken page is used to plan the next release.' }
    ],
    links: [
      { label: 'GitHub profile', path: 'https://github.com/exearpan45' },
      { label: 'Instagram profile', path: 'https://www.instagram.com/_arpan.x/' },
      { label: 'Portfolio', path: 'https://exearpan45.github.io/exearpan45' },
      { label: 'About NOVA Tools', path: '/about' },
      { label: 'Contact', path: '/contact' }
    ]
  },
  '/contact': {
    intro: 'Use the NOVA Tools contact form to send a bug report, feature suggestion, feedback, or general enquiry directly to the site maintainer.',
    sections: [
      { title: 'Send a message', body: 'Choose a topic (bug report, feature suggestion, feedback, or general enquiry), provide your email address so the maintainer can reply, and describe the request. Your message is sent through Resend to the NOVA Tools inbox.' },
      { title: 'Helpful bug-report details', body: 'Include the name and URL of the affected tool, the steps that led to the problem, what you expected to happen, what happened instead, and any visible error message. Browser and device details can help reproduce the issue.' },
      { title: 'Email contact and privacy', body: 'If the form is unavailable, use exe.arpan45@gmail.com. The form sends the topic, message, email address, and optional name to the site maintainer through Resend. Do not include passwords, private documents, payment details, health information, or other sensitive information.' },
      { title: 'Response expectations', body: 'Messages are reviewed as time permits. A response time is not guaranteed, and feature suggestions are considered against usefulness, accessibility, reliability, and maintenance effort.' }
    ],
    links: [{ label: 'About NOVA Tools', path: '/about' }, { label: 'Browse tools', path: '/tools' }]
  },
  '/cookie-policy': {
    intro: 'This Cookie Policy explains the difference between browser cookies, local storage, and third-party scripts that may be used while visiting NOVA Tools.',
    sections: [
      { title: 'Cookies and similar technologies', body: 'Cookies are small pieces of data that a website or third-party service may store in a browser. They can support site functionality, analytics, advertising, or preference settings. Third-party services may use similar identifiers depending on their configuration and applicable consent choices.' },
      { title: 'Local storage', body: 'NOVA Tools uses browser local storage for selected preferences such as theme, favourites, recently used tools, and local ratings. Local storage is separate from cookies and normally remains in the browser profile until it is cleared.' },
      { title: 'Managing your choices', body: 'Use your browser privacy settings to clear cookies and site data or manage third-party cookie behaviour. Google also provides separate advertising and analytics controls. Blocking scripts or clearing storage may change how parts of the website behave.' }
    ],
    links: [{ label: 'Privacy Policy', path: '/privacy-policy' }, { label: 'Contact', path: '/contact' }]
  },
  '/design-studio': {
    intro: 'Design Studio brings visual styling helpers together for people creating web interfaces, prototypes, and reusable design assets. The tools provide interactive previews so you can adjust values before copying or exporting the result.',
    sections: [
      { title: 'CSS styling helpers', body: 'Create CSS gradients, box shadows, border-radius values, and glassmorphism effects. Adjust the available controls and inspect the live preview to see how the styles affect a sample component.' },
      { title: 'Colour and accessibility', body: 'Use palette and contrast utilities to explore colour combinations and check text/background contrast. Treat automated contrast results as a guide and verify the final design in its real context.' },
      { title: 'Export and reuse', body: 'Copy generated CSS or use the available SVG and favicon utilities to prepare assets for a project. Review generated code before adding it to a production website.' },
      { title: 'A simple design workflow', body: 'Start with the visual goal, adjust one property at a time, and compare the preview against the surrounding interface. Check colour contrast and readability at the sizes where people will actually use the design. Copy the generated CSS or exportable asset only after reviewing it, then test it in your own project because fonts, layout constraints, and browser rendering can affect the final appearance.' }
    ],
    links: [{ label: 'CSS Gradient Generator', path: '/tools/gradient-generator' }, { label: 'Box Shadow Generator', path: '/tools/box-shadow-generator' }, { label: 'Colour Palette Generator', path: '/tools/color-palette-generator' }]
  },
  '/developer-lab': {
    intro: 'Developer Lab is a browser-based workbench for common web development and debugging tasks. It brings several focused utilities into one place so you can inspect data, test snippets, and move between related tasks.',
    sections: [
      { title: 'Code and data utilities', body: 'The workbench includes a sandboxed code playground and developer helpers such as JSON formatting, regular-expression testing, JWT inspection, and file inspection. Each utility is intended for a specific development task.' },
      { title: 'Review output before use', body: 'Formatted data, decoded token contents, generated code, and file metadata should be checked before being copied into a project. Do not paste live secrets, production credentials, or private customer data into an online page.' },
      { title: 'Continue with individual tools', body: 'Open a dedicated tool page when you need its focused interface and usage guidance. The tools directory also includes URL, Base64, hash, and other developer utilities.' }
    ],
    links: [{ label: 'JSON Formatter', path: '/tools/json-formatter' }, { label: 'Regex Tester', path: '/tools/regex-tester' }, { label: 'Code Playground', path: '/tools/code-playground' }, { label: 'All developer tools', path: '/developer-tools' }]
  },
  '/disclaimer': {
    intro: 'NOVA Tools provides general-purpose calculators, converters, file utilities, and technical helpers. Outputs are intended to assist with routine tasks and should be checked before being used for consequential decisions.',
    sections: [
      { title: 'Accuracy and verification', body: 'Although the project aims to provide dependable results, no tool output is guaranteed to be complete, current, or suitable for every situation. Verify important calculations, units, generated files, and code independently.' },
      { title: 'Health and financial topics', body: 'Wellness or body-mass-index tools are informational and do not diagnose a condition or replace qualified healthcare advice. Financial, tax, and business calculations are not professional financial, accounting, investment, or tax advice.' },
      { title: 'Technical and security work', body: 'Check generated code and security-related outputs before using them in production. Keep backups of important files before editing or converting them, and do not treat a password or hash utility as a complete security system.' },
      { title: 'Use outputs with the right level of care', body: 'For everyday tasks, a calculator or converter can provide a convenient starting point. For important work, check the inputs, units, rounding rules, assumptions, and result using a trusted independent source. File conversions can also change formatting or metadata, so open the exported file before deleting or replacing the original. The person using a tool remains responsible for deciding whether its output is appropriate.' }
    ],
    links: [{ label: 'Terms of Service', path: '/terms' }, { label: 'Privacy Policy', path: '/privacy-policy' }]
  },
  '/file-studio': {
    intro: 'File Studio groups browser-based file inspection and batch-processing utilities. It is designed for common file tasks where you want to inspect local files and prepare outputs without sending the selected content to a NOVA application server.',
    sections: [
      { title: 'Inspect file information', body: 'File utilities can examine names, sizes, MIME information, and binary signatures to help identify what a file contains. A filename extension alone is not proof of a file’s true format.' },
      { title: 'Process supported files', body: 'The studio includes workflows for supported image and JSON processing, along with tools that can package selected outputs into downloadable ZIP archives. Available operations depend on the selected file type.' },
      { title: 'Keep original files safe', body: 'Review the generated output before replacing or sharing anything. Browser processing does not remove the need to keep backups of important source files.' },
      { title: 'File size, browser memory, and compatibility', body: 'Large files can require substantial memory while they are read, transformed, or packaged. If a task fails, try a smaller sample, check that the file is supported by the selected operation, and make sure the browser has enough available memory. A file extension is only a label; use the file inspection result and a trusted application to confirm an important document\'s actual format.' }
    ],
    links: [{ label: 'Image Compressor', path: '/tools/image-compressor' }, { label: 'PDF Merger', path: '/tools/pdf-merger' }, { label: 'File Inspector', path: '/tools/file-inspector' }]
  },
  '/focus': {
    intro: 'Focus Studio collects lightweight time and productivity utilities for study sessions, work intervals, and simple time tracking. The tools run in the browser and are intended to support a routine rather than enforce one.',
    sections: [
      { title: 'Pomodoro focus sessions', body: 'Use configurable work and break intervals to divide a task into manageable sessions. A timer can help you notice elapsed time, while the length of each session should suit the task and your own needs.' },
      { title: 'Countdown and stopwatch', body: 'Countdown presets help track a chosen time period, and the stopwatch provides elapsed-time measurement with start, pause, and reset controls.' },
      { title: 'Session history and Zen mode', body: 'Where available, local session tracking and a simplified Zen view can reduce interface distractions. Review browser storage settings if you want to clear locally saved preferences or history.' },
      { title: 'Make the timer fit the task', body: 'A timer is a flexible planning aid, not a measure of how much work someone should complete. Choose an interval that suits the activity, pause when needed, and adjust the next session if the task changes. Stopwatch and countdown features are useful for elapsed-time checks, while local session history can help you review how you organised a work period.' }
    ],
    links: [{ label: 'Pomodoro Timer', path: '/tools/pomodoro-timer' }, { label: 'Stopwatch', path: '/tools/stopwatch' }, { label: 'All tools', path: '/tools' }]
  },
  '/learning-hub': {
    intro: 'Learning Hub is a searchable reference area for common web, programming, mathematics, and computer-use topics. It is designed as a quick lookup companion rather than a replacement for full lessons or official documentation.',
    sections: [
      { title: 'Web and programming references', body: 'Browse concise references for HTML, CSS, JavaScript, and Python. Use them to recall syntax, terminology, and common patterns while working on a project or learning a new concept.' },
      { title: 'Math and unit references', body: 'The hub also brings together mathematical formulas, unit constants, and related reference material that can help with everyday study and technical work.' },
      { title: 'Keyboard shortcuts', body: 'Searchable shortcut references help you discover common browser and application key combinations. Shortcuts may vary by operating system, browser, or application version, so check the context in which you use them.' },
      { title: 'Use references alongside full explanations', body: 'Short reference notes are useful for recalling a definition, syntax pattern, formula, or shortcut, but they cannot cover every exception or version difference. When learning a new topic, use the hub to identify the term you need and then consult the relevant lesson, specification, or official documentation for complete explanations and examples.' }
    ],
    links: [{ label: 'Calculator', path: '/tools/calculator' }, { label: 'Unit Converter', path: '/tools/unit-converter' }, { label: 'Scientific Calculator', path: '/tools/scientific-calculator' }]
  },
  '/qr-studio': {
    intro: 'QR and Barcode Studio provides browser-based tools for creating and reading common QR and barcode formats. It brings together code creation, basic styling, and print-oriented workflows.',
    sections: [
      { title: 'Create QR codes', body: 'Generate QR codes for supported content such as URLs, Wi-Fi details, and contact cards. Review the encoded information carefully before sharing or printing a code.' },
      { title: 'Style and print', body: 'Where available, add a logo, adjust the appearance, or prepare printable sheets. Keep sufficient contrast and a clear margin around the code so scanners can read it reliably.' },
      { title: 'Barcode and scanning tools', body: 'The studio also includes Code 128 barcode generation and local scanning features. Test the final code with a real scanner before using it on labels or printed materials.' },
      { title: 'Check a code before sharing it', body: 'A QR code should be tested with a phone or scanner after it is generated, especially when it contains a long URL, contact details, or network information. Use strong foreground/background contrast and leave a clear quiet zone around the code. Do not place a logo or decoration over the data modules, and avoid printing sensitive connection details where unintended people could scan them.' }
    ],
    links: [{ label: 'QR Generator', path: '/tools/qr-generator' }, { label: 'All tools', path: '/tools' }]
  },
  '/terms': {
    intro: 'These Terms of Service describe the basic conditions for accessing and using the free browser utilities provided by NOVA Tools. By using the website, you remain responsible for how you use the tools and their outputs.',
    sections: [
      { title: 'Use of tools', body: 'Use the utilities for lawful, appropriate purposes and respect the rights of other people and third-party services. You are responsible for checking that your use of generated content, files, and code is permitted.' },
      { title: 'Accuracy and availability', body: 'Features may change, become temporarily unavailable, or contain errors. Verify results before relying on them for important, professional, production, or safety-critical work.' },
      { title: 'Intellectual property and limitations', body: 'Unless otherwise stated, NOVA Tools branding, original content, interface design, and original software are maintained by the project creator. Third-party libraries and assets remain subject to their own licences. The website is provided on an as-available basis to the extent permitted by applicable law.' }
    ],
    links: [{ label: 'Disclaimer', path: '/disclaimer' }, { label: 'Privacy Policy', path: '/privacy-policy' }, { label: 'Contact', path: '/contact' }]
  },
  '/workflows': {
    intro: 'NOVA Flow Workflows lets you connect supported browser-based file and data operations into a multi-step process. It is intended to reduce repetitive manual steps when handling compatible files.',
    sections: [
      { title: 'Build a multi-step pipeline', body: 'Create workflows using supported operations for files, PDFs, images, JSON, and CSV. A workflow can pass an output from one compatible step into the next, depending on the available operation types.' },
      { title: 'Run and inspect results', body: 'Review the configured steps before running a workflow, then inspect each result and the final output. Different input formats may require different operations, and unsupported combinations should be adjusted.' },
      { title: 'Share workflow definitions', body: 'Portable JSON workflow sharing makes it possible to export or import a workflow configuration. Review imported definitions before running them and keep copies of important source files.' },
      { title: 'Validate inputs and each processing step', body: 'A workflow is only as reliable as the input files and the operations selected for them. Confirm that each step accepts the previous step\'s output, inspect intermediate results when available, and verify the final file before sharing it. Keep an untouched copy of important source documents so you can recover if an operation produces an unexpected result.' }
    ],
    links: [{ label: 'File Studio', path: '/file-studio' }, { label: 'PDF Merger', path: '/tools/pdf-merger' }, { label: 'All tools', path: '/tools' }]
  }
};

function renderStaticSeoFallback(title: string, description: string, category?: string, pagePath?: string, suite?: ToolSuite, guideSlug?: string): string {
  if (suite) {
    const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === suite);
    const suiteName = suitePage?.name || SUITES_DATA[suite].name;
    const suiteTools = TOOLS_DATA.filter((tool) => tool.suite === suite);
    const toolLinks = suiteTools.map((tool) =>
      '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a> — ' + escapeHtml(tool.description) + '</li>'
    ).join('');
    const faqHtml = (suitePage?.faqs || []).map((faq) =>
      '<section><h2>' + escapeHtml(faq.question) + '</h2><p>' + escapeHtml(faq.answer) + '</p></section>'
    ).join('');
    return '<main><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">All categories</a> / ' + escapeHtml(suiteName) + '</nav>' +
      '<h1>' + escapeHtml(suiteName) + '</h1><p>' + escapeHtml(description) + '</p>' +
      '<h2>Explore ' + escapeHtml(suiteName) + ' tools</h2><ul>' + toolLinks + '</ul>' +
      (faqHtml ? '<section><h2>Frequently asked questions</h2>' + faqHtml + '</section>' : '') +
      '<p><a href="/tools">Browse all NOVA Tools</a></p></article></main>';
  }
  const curatedPage = pagePath ? STATIC_SEO_CONTENT[pagePath] : undefined;
  if (curatedPage) {
    const sections = curatedPage.sections.map((section) =>
      '<section><h2>' + escapeHtml(section.title) + '</h2><p>' + escapeHtml(section.body) + '</p></section>'
    ).join('');
    const links = (curatedPage.links || []).map((link) =>
      '<li><a href="' + escapeHtml(link.path) + '">' + escapeHtml(link.label) + '</a></li>'
    ).join('');
    return '<main><article><h1>' + escapeHtml(title.replace(/ — NOVA Tools$/, '').replace(/ - NOVA Tools$/, '')) + '</h1>' +
      '<p>' + escapeHtml(curatedPage.intro) + '</p>' + sections +
      (links ? '<section><h2>Related pages and tools</h2><ul>' + links + '</ul></section>' : '') +
      '</article></main>';
  }
  if (pagePath === '/guides') {
    const guideLinks = GUIDES.map((guide) =>
      '<li><a href="/guides/' + escapeHtml(guide.slug) + '">' + escapeHtml(guide.title) + '</a> — ' + escapeHtml(guide.description) + '</li>'
    ).join('');
    return '<main><article><h1>Guides & tutorials</h1><p>' + escapeHtml(description) + '</p>' +
      '<h2>Browse ' + GUIDES.length + ' practical guides</h2><ul>' + guideLinks + '</ul>' +
      '<p><a href="/tools">Explore all NOVA Tools</a></p></article></main>';
  }
  if (guideSlug) {
    const guide = GUIDES.find((item) => item.slug === guideSlug);
    if (guide) {
      const sections = guide.sections.map((section) =>
        '<section><h2>' + escapeHtml(section.heading) + '</h2>' +
        section.paragraphs.map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join('') +
        (section.bullets?.length ? '<ul>' + section.bullets.map((item) => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>' : '') +
        (section.code ? '<pre><code>' + escapeHtml(section.code) + '</code></pre>' : '') + '</section>'
      ).join('');
      const related = guide.relatedLinks.map((link) =>
        '<li><a href="' + escapeHtml(link.path) + '">' + escapeHtml(link.label) + '</a></li>'
      ).join('');
      return '<main><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/guides">Guides</a> / ' + escapeHtml(guide.category) + '</nav>' +
        '<h1>' + escapeHtml(guide.title) + '</h1><p>' + escapeHtml(guide.description) + '</p>' +
        '<p>' + escapeHtml(guide.category) + ' · ' + escapeHtml(guide.readingTime) + '</p>' +
        sections + '<section><h2>Related NOVA Tools</h2><ul>' + related + '</ul></section></article></main>';
    }
  }
  if (category) {
    const categoryTools = TOOLS_DATA.filter((tool) => tool.category === category);
    return '<main><article><h1>' + escapeHtml(title.replace(/ — NOVA Tools$/, '').replace(/ - NOVA Tools$/, '')) + '</h1>' +
      '<p>' + escapeHtml(description) + '</p><h2>Browse ' + escapeHtml(category) + '</h2><ul>' +
      categoryTools.map((tool) => '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a> — ' + escapeHtml(tool.description) + '</li>').join('') +
      '</ul><p><a href="/tools">View all NOVA Tools</a></p></article></main>';
  }
  if (pagePath === '/privacy-policy' || pagePath === '/privacy') {
    return '<main><article><h1>Privacy Policy</h1><p>' + escapeHtml(description) + '</p>' +
      '<h2>Browser-based tools and information you enter</h2><p>Many NOVA Tools utilities process calculations, text, and supported files directly in your browser. The site and its hosting provider still receive ordinary network requests needed to deliver pages and assets.</p>' +
      '<h2>Google Analytics and Google AdSense</h2><p>NOVA Tools loads Google Analytics and Google AdSense. These third-party services may use cookies, device identifiers, and similar technologies to measure visits, deliver ads, limit repeated advertising, detect invalid traffic, and report performance. Depending on settings, consent requirements, and your region, they may process browser and device information, page activity, approximate location derived from network information, and advertising interactions. Google and its partners handle information under their own policies.</p>' +
      '<p>Review or change personalized advertising choices in <a href="https://adssettings.google.com/">Google Ads Settings</a>. Learn how Google uses information from sites and apps at <a href="https://policies.google.com/technologies/partner-sites">Google’s partner-sites policy</a>. You can also install the <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics opt-out browser add-on</a> where supported.</p>' +
      '<h2>Cookies and local storage</h2><p>NOVA Tools uses browser local storage for preferences such as theme, favourites, and recently used tools. Google Analytics, Google AdSense, and related third-party services may use cookies or similar technologies subject to provider configuration, browser controls, and applicable consent requirements. Clearing browser site data removes locally stored preferences and may clear cookies.</p>' +
      '<h2>Contact form and email delivery</h2><p>The Contact page collects the topic, message, email address, and optional name you submit. These details are sent through Resend to the site maintainer for the purpose of responding to your enquiry. NOVA Tools does not create a contact-message database. Resend processes delivery data under its own privacy and retention practices. Do not submit passwords, confidential files, payment details, health information, or other sensitive data.</p>' +
      '<h2>Choices and contact</h2><p>You can manage cookies and site data in your browser settings, block third-party cookies, and use Google’s advertising controls. Blocking scripts may affect analytics or advertising functionality. For privacy questions, contact <a href="mailto:exe.arpan45@gmail.com">exe.arpan45@gmail.com</a>.</p>' +
      '<p><a href="/cookie-policy">Read the Cookie Policy</a> · <a href="/about">About NOVA Tools</a> · <a href="/contact">Contact</a></p>' +
      '</article></main>';
  }
  const allTools = TOOLS_DATA.map((tool) => '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a></li>').join('');
  if (pagePath === '/tools') {
    return '<main><article><h1>All Free Online Tools</h1><p>' + escapeHtml(description) + '</p><h2>Browse all ' + TOOLS_DATA.length + ' tools</h2><ul>' + allTools + '</ul></article></main>';
  }
  const popular = TOOLS_DATA.filter((tool) => tool.popular).slice(0, 8);
  return '<main><article><h1>' + escapeHtml(title.replace(/ — NOVA Tools$/, '').replace(/ - NOVA Tools$/, '')) + '</h1>' +
    '<p>' + escapeHtml(description) + '</p><h2>Explore NOVA Tools</h2><ul>' +
    popular.map((tool) => '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a></li>').join('') +
    '</ul><p><a href="/tools">View all tools</a></p></article></main>';
}

function renderToolSeoFallback(tool: (typeof TOOLS_DATA)[number]): string {
  const paragraphs = (tool.whatItDoes || []).map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join('');
  const steps = (tool.howToUse || []).map((step) => '<li>' + escapeHtml(step) + '</li>').join('');
  const example = tool.example ? '<section><h2>Example</h2><p><strong>Input:</strong> ' + escapeHtml(tool.example.input) +
    '</p><p><strong>Expected output:</strong> ' + escapeHtml(tool.example.output) + '</p>' + (tool.example.note ? '<p>' + escapeHtml(tool.example.note) + '</p>' : '') + '</section>' : '';
  const howItWorks = tool.howItWorks ? '<section><h2>How it works</h2><p>' + escapeHtml(tool.howItWorks) + '</p></section>' : '';
  const faqItems = getToolFaqs(tool);
  const faqs = faqItems.map((faq) =>
    '<section><h3>' + escapeHtml(faq.question) + '</h3><p>' + escapeHtml(faq.answer) + '</p></section>'
  ).join('');
  const category = tool.category || 'Tools';
  const suitePage = SUITE_LANDING_PAGES.find((page) => page.suite === tool.suite);
  const categoryPath = suitePage?.path || CATEGORY_HUB_PATHS[category] || '/categories';
  const breadcrumbName = suitePage?.name || category;
  const uniqueRelated = getToolRelatedTools(tool, TOOLS_DATA, 6);
  const related = uniqueRelated.map((candidate) => '<li><a href="/tools/' + escapeHtml(candidate.slug) + '">' + escapeHtml(candidate.name) + '</a> — ' + escapeHtml(candidate.description) + '</li>').join('');
  const features = '<ul><li>Works in a modern web browser</li><li>No account required to open the tool</li><li>Free to use for everyday tasks</li></ul>';
  const privacy = tool.privacyInfo ? '<section><h2>Privacy and data</h2><p>' + escapeHtml(tool.privacyInfo) + '</p><p>Read the <a href="/privacy-policy">Privacy Policy</a> for site-wide analytics, advertising and browser storage details.</p></section>' : '';
  return '<main><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools">Tools</a> / <a href="' + categoryPath + '">' + escapeHtml(breadcrumbName) + '</a> / ' + escapeHtml(tool.name) + '</nav>' +
    '<h1>' + escapeHtml(tool.name) + '</h1><p>' + escapeHtml(tool.description) + '</p>' +
    '<section><h2>What this tool does</h2>' + (paragraphs || '<p>' + escapeHtml(tool.description) + '</p>') + '</section>' +
    (steps ? '<section><h2>How to use the ' + escapeHtml(tool.name) + '</h2><ol>' + steps + '</ol></section>' : '') +
    '<section><h2>Key features</h2>' + features + '</section>' + example + howItWorks + privacy + (faqs ? '<section><h2>Frequently asked questions</h2>' + faqs + '</section>' : '') +
    (related ? '<section><h2>Related tools</h2><ul>' + related + '</ul><p><a href="' + categoryPath + '">Explore all ' + escapeHtml(breadcrumbName) + ' tools</a> · <a href="/tools">Browse all NOVA Tools</a></p></section>' : '') +
  '</article></main>';
}

export function prerenderRoutes(): void {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('dist directory does not exist. Run vite build first.');
    process.exit(1);
  }

  const indexHtmlPath = path.resolve(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    console.error('dist/index.html not found.');
    process.exit(1);
  }

  const templateHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

  // Copy crawler and PWA assets explicitly into the final Vercel output.
  for (const asset of ['robots.txt', 'sitemap.xml', 'ads.txt', 'sw.js']) {
    const sourcePath = path.resolve(ROOT_DIR, 'public', asset);
    if (!fs.existsSync(sourcePath)) throw new Error('Required public asset is missing: ' + asset);
    fs.copyFileSync(sourcePath, path.resolve(DIST_DIR, asset));
  }

  // Keep semantic SEO HTML in the response, hidden only until React commits.
  fs.writeFileSync(indexHtmlPath, withSeoFallback(templateHtml, renderHomeSeoFallback()), 'utf-8');

  // 1. Preserve the dedicated SPA fallback when one exists.
  // This file is intentionally different from the prerendered app shell: it
  // redirects deep links back through index.html so refreshes on unprerendered
  // routes continue to work on static hosting.
  const fourOhFourPath = path.resolve(DIST_DIR, '404.html');
  const sourceFourOhFourPath = path.resolve(ROOT_DIR, 'public/404.html');
  if (fs.existsSync(sourceFourOhFourPath)) {
    fs.copyFileSync(sourceFourOhFourPath, fourOhFourPath);
    console.log('✓ Preserved public/404.html SPA fallback');
  } else {
    fs.writeFileSync(fourOhFourPath, templateHtml, 'utf-8');
    console.log('✓ Created dist/404.html fallback from app shell');
  }

  // 2. Prerender Static Pages
  for (const page of STATIC_PAGES) {
    const routeDir = path.resolve(DIST_DIR, page.path.replace(/^\//, ''));
    fs.mkdirSync(routeDir, { recursive: true });
    const canonicalUrl = `${BASE_URL}${page.path}`;
    let pageHtml = injectSeoMetadata(templateHtml, page.title, page.description, canonicalUrl, undefined, page.suite, page.guideSlug);
    pageHtml = withSeoFallback(pageHtml, renderStaticSeoFallback(page.title, page.description, page.category, page.path, page.suite, page.guideSlug));
    if (NOINDEX_ROUTES.has(page.path)) pageHtml = withNoindex(pageHtml);
    fs.writeFileSync(path.resolve(routeDir, 'index.html'), pageHtml, 'utf-8');
  }
  console.log(`✓ Prerendered ${STATIC_PAGES.length} static page routes`);

  // 3. Prerender Tools Pages
  const toolsBaseDir = path.resolve(DIST_DIR, 'tools');
  fs.mkdirSync(toolsBaseDir, { recursive: true });

  for (const tool of TOOLS_DATA) {
    const toolDir = path.resolve(toolsBaseDir, tool.slug);
    fs.mkdirSync(toolDir, { recursive: true });

    const title = tool.seoTitle || `Free Online ${tool.name} | NOVA Tools`;
    const description = tool.seoDescription || tool.description;
    const canonicalUrl = `${BASE_URL}/tools/${tool.slug}`;

    let toolHtml = injectSeoMetadata(templateHtml, title, description, canonicalUrl, tool);
    toolHtml = withSeoFallback(toolHtml, renderToolSeoFallback(tool));
    fs.writeFileSync(path.resolve(toolDir, 'index.html'), toolHtml, 'utf-8');
  }
  console.log(`✓ Prerendered ${TOOLS_DATA.length} tool routes with unique SEO metadata`);
}

prerenderRoutes();
