import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS_DATA } from '../src/data/toolsData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const BASE_URL = 'https://nova-tools-dun.vercel.app';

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
    const schemas: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: \`${tool.name} - NOVA Tools\`,
        alternateName: \`${tool.name} Online\`,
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
          { '@type': 'ListItem', position: 2, name: 'All Tools', item: BASE_URL + '/tools' },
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
      \`<script type="application/ld+json">\${routeJsonLd}</script>\`
    );
  }

  return html;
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
    const pageHtml = injectSeoMetadata(templateHtml, page.title, page.description, canonicalUrl);
    fs.writeFileSync(path.resolve(routeDir, 'index.html'), pageHtml, 'utf-8');
  }
  console.log(`✓ Prerendered ${STATIC_PAGES.length} static page routes`);

  // 3. Prerender Tools Pages
  const toolsBaseDir = path.resolve(DIST_DIR, 'tools');
  fs.mkdirSync(toolsBaseDir, { recursive: true });

  for (const tool of TOOLS_DATA) {
    const toolDir = path.resolve(toolsBaseDir, tool.slug);
    fs.mkdirSync(toolDir, { recursive: true });

    const title = tool.seoTitle || `${tool.name} — NOVA Tools`;
    const description = tool.seoDescription || tool.description;
    const canonicalUrl = `${BASE_URL}/tools/${tool.slug}`;

    const toolHtml = injectSeoMetadata(templateHtml, title, description, canonicalUrl, tool);
    fs.writeFileSync(path.resolve(toolDir, 'index.html'), toolHtml, 'utf-8');
  }
  console.log(`✓ Prerendered ${TOOLS_DATA.length} tool routes with unique SEO metadata`);
}

prerenderRoutes();
