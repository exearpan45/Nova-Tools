import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS_DATA } from '../src/data/toolsData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const BASE_URL = 'https://nova-tools-dun.vercel.app';

const CATEGORY_HUB_PATHS: Record<string, string> = {
  'Calculators': '/calculators', 'Converters': '/converters', 'Generators': '/generators',
  'Text Tools': '/text-tools', 'Developer Tools': '/developer-tools'
};

const STATIC_PAGES = [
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
    description: 'Free online calculators for percentages, dates, BMI, discounts, grades, scientific maths and everyday calculations.',
    category: 'Calculators'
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
    category: 'Developer Tools'
  },
  {
    path: '/categories',
    title: 'Categories Explorer — NOVA Tools',
    description: 'Browse all 12 curated utility suites covering images, PDFs, developer tools, calculators, security, data, design, and writing.'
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
    path: '/whats-new',
    title: "What's New — NOVA Tools",
    description: 'Explore recent NOVA Tools updates, improvements, and newly available features.'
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
    path: '/contact',
    title: 'Contact — NOVA Tools',
    description: 'Contact NOVA Tools to report a bug, suggest a new online utility, share accessibility feedback, or ask a question about the website.'
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy — NOVA Tools',
    description: 'Read how NOVA Tools handles browser-based tool inputs, locally saved preferences, hosting requests, analytics, advertising, and third-party services.'
  },
  {
    path: '/privacy',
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
  }
];

function injectSeoMetadata(template: string, title: string, description: string, canonicalUrl: string, tool?: (typeof TOOLS_DATA)[number]): string {
  let html = template;

  // Replace title
  html = html.replace(/<title>.*?<\/title>/i, `<title>${title}</title>`);

  // Replace meta description
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    `<meta name="description" content="${description.replace(/"/g, '&quot;')}" />`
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
    `<meta property="og:title" content="${title.replace(/"/g, '&quot;')}" />`
  );

  // Replace OG Description
  html = html.replace(
    /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:description" content="${description.replace(/"/g, '&quot;')}" />`
  );

  // Replace Twitter Title
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}" />`
  );

  // Replace Twitter Description
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}" />`
  );

  // Keep each prerendered page's Twitter URL aligned with its canonical.
  html = html.replace(
    /<meta\s+name="twitter:url"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonicalUrl}" />`
  );

  if (tool) {
    const category = tool.category || 'Tools';
    const categoryPath = CATEGORY_HUB_PATHS[category] || '/categories';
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
          { '@type': 'ListItem', position: 2, name: category, item: BASE_URL + categoryPath },
          { '@type': 'ListItem', position: 3, name: tool.name, item: canonicalUrl }
        ]
      }
    ];

    if (tool.faqs?.length) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map((faq) => ({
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
  const links = TOOLS_DATA.map((tool) =>
    '<li><a href="/tools/' + escapeHtml(tool.slug) + '">' + escapeHtml(tool.name) + '</a> — ' + escapeHtml(tool.description) + '</li>'
  ).join('');
  const categories = [
    { label: 'Calculators', path: '/calculators' },
    { label: 'Converters', path: '/converters' },
    { label: 'Generators', path: '/generators' },
    { label: 'Text Tools', path: '/text-tools' },
    { label: 'Developer Tools', path: '/developer-tools' }
  ];
  return '<main><article><h1>NOVA Tools — Free Online Tools, Calculators and Converters</h1>' +
    '<p>Use free browser-based calculators, converters, PDF and image utilities, text tools, QR tools and developer helpers. NOVA Tools is designed for quick everyday tasks without requiring an account.</p>' +
    '<h2>Explore all ' + TOOLS_DATA.length + ' free online tools</h2><ul>' + links + '</ul>' +
    '<h2>Browse tool categories</h2><ul>' + categories.map((category) => '<li><a href="' + category.path + '">' + escapeHtml(category.label) + '</a></li>').join('') + '</ul>' +
    '<p><a href="/tools">Browse all ' + TOOLS_DATA.length + ' tools</a> · <a href="/about">About NOVA Tools</a> · <a href="/contact">Contact</a></p>' +
  '</article></main>';
}

function renderStaticSeoFallback(title: string, description: string, category?: string, pagePath?: string): string {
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
    '</p><p><strong>Output:</strong> ' + escapeHtml(tool.example.output) + '</p><p>' + escapeHtml(tool.example.note) + '</p></section>' : '';
  const howItWorks = tool.howItWorks ? '<section><h2>How it works</h2><p>' + escapeHtml(tool.howItWorks) + '</p></section>' : '';
  const faqs = (tool.faqs || []).map((faq) =>
    '<section><h3>' + escapeHtml(faq.question) + '</h3><p>' + escapeHtml(faq.answer) + '</p></section>'
  ).join('');
  const category = tool.category || 'Tools';
  const categoryPath = CATEGORY_HUB_PATHS[category] || '/categories';
  const relatedCandidates = [
    ...(tool.relatedSlugs || []).map((slug) => TOOLS_DATA.find((candidate) => candidate.slug === slug)),
    ...TOOLS_DATA.filter((candidate) => candidate.category === tool.category),
    ...TOOLS_DATA.filter((candidate) => candidate.suite === tool.suite),
    ...TOOLS_DATA.filter((candidate) => candidate.popular)
  ].filter((candidate): candidate is (typeof TOOLS_DATA)[number] => candidate !== undefined && candidate.slug !== tool.slug);
  const uniqueRelated = [...new Map(relatedCandidates.map((candidate) => [candidate.slug, candidate])).values()].slice(0, 6);
  const related = uniqueRelated.map((candidate) => '<li><a href="/tools/' + escapeHtml(candidate.slug) + '">' + escapeHtml(candidate.name) + '</a></li>').join('');
  const features = '<ul><li>Works in a modern web browser</li><li>No account required to open the tool</li>' + (tool.privacyInfo ? '<li>' + escapeHtml(tool.privacyInfo) + '</li>' : '') + '</ul>';
  return '<main><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="' + categoryPath + '">' + escapeHtml(category) + '</a> / ' + escapeHtml(tool.name) + '</nav>' +
    '<h1>' + escapeHtml(tool.name) + '</h1><p>' + escapeHtml(tool.description) + '</p>' +
    '<section><h2>What this tool does</h2>' + (paragraphs || '<p>' + escapeHtml(tool.description) + '</p>') + '</section>' +
    (steps ? '<section><h2>How to use the ' + escapeHtml(tool.name) + '</h2><ol>' + steps + '</ol></section>' : '') +
    '<section><h2>Key features</h2>' + features + '</section>' + example + howItWorks + (faqs ? '<section><h2>Frequently asked questions</h2>' + faqs + '</section>' : '') +
    (related ? '<section><h2>Related tools</h2><ul>' + related + '</ul></section>' : '') +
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
    const canonicalUrl = page.path === '/privacy' ? `${BASE_URL}/privacy-policy` : `${BASE_URL}${page.path}`;
    let pageHtml = injectSeoMetadata(templateHtml, page.title, page.description, canonicalUrl);
    pageHtml = withSeoFallback(pageHtml, renderStaticSeoFallback(page.title, page.description, (page as typeof page & { category?: string }).category, page.path));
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
