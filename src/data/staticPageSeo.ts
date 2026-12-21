/**
 * Search metadata for static routes that are not tool, suite, category or
 * guide detail pages. This is the single source used by both the prerenderer
 * and the client-side title/metadata manager so the tab title never changes
 * after hydration.
 */
export interface StaticPageSeo {
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
  kind?: 'web' | 'collection' | 'application' | 'about' | 'contact';
  /** Visible fallback H1 when the title contains a brand suffix. */
  heading?: string;
}

export const STATIC_PAGES_SEO: StaticPageSeo[] = [
  {
    path: '/dashboard',
    title: 'Command Dashboard — NOVA Tools',
    description: 'Personalized utility dashboard with pinned favorites, recent operations, and quick launchpad for browser-based tools.',
    noindex: true,
  },
  {
    path: '/workspace',
    title: 'Workspace & Notes — NOVA Tools',
    description: 'Private browser-local workspace with customizable widgets, clipboard snippets vault, collections, notes, tasks, and quick math calculations.',
    noindex: true,
  },
  {
    path: '/clipboard-vault',
    title: 'Clipboard & Snippets Vault — NOVA Tools',
    description: 'Save, categorize, edit, search, and export reusable code snippets, links, and templates directly in browser storage.',
    noindex: true,
  },
  {
    path: '/categories',
    title: 'Categories Explorer — NOVA Tools',
    description: 'Browse every curated NOVA utility suite covering images, PDFs, developer tools, calculators, security, data, design, writing and everyday tasks.',
    kind: 'collection',
    heading: 'Find your starting point.',
  },
  {
    path: '/file-studio',
    title: 'File Studio & Batch Converter — NOVA Tools',
    description: 'Inspect file binary signatures, process batches of images and JSON locally, and download bundled ZIP archives with zero server uploads.',
    heading: 'Local Batch File Workbench',
  },
  {
    path: '/developer-lab',
    title: 'Developer Lab Workbench — NOVA Tools',
    description: 'Unified multi-tab developer workbench featuring a sandboxed Code Playground, JSON formatter, Regex tester, JWT decoder, and File Inspector.',
    heading: 'Sandboxed Code & Payload Workbench',
  },
  {
    path: '/design-studio',
    title: 'Design Studio Workbench — NOVA Tools',
    description: 'Create CSS gradients, box shadows, glassmorphism cards, WCAG-accessible palettes, SVG optimizations, and crisp favicons in your browser.',
    heading: 'CSS, Color, Typography & Vector Studio',
  },
  {
    path: '/qr-studio',
    title: 'QR & Barcode Studio — NOVA Tools',
    description: 'Build branded QR codes for URLs, Wi-Fi, and vCards with logos, generate Code 128 barcodes, print sheets, or scan codes locally.',
    heading: 'QR Generator, Barcodes & Scanner',
  },
  {
    path: '/focus',
    title: 'Focus & Productivity Studio — NOVA Tools',
    description: 'Timestamp-accurate Pomodoro focus timer, countdown presets, stopwatch, Zen mode, and local session tracking.',
    heading: 'Timestamp-Accurate Focus Timer',
  },
  {
    path: '/learning-hub',
    title: 'Learning & Reference Hub — NOVA Tools',
    description: 'Searchable interactive references for HTML, CSS, JavaScript, Python, math formulas, unit constants, and keyboard shortcuts.',
    heading: 'Developer & Academic Reference Center',
  },
  {
    path: '/guides',
    title: 'Practical How-To Guides & Tutorials | NOVA Tools',
    description: 'Step-by-step NOVA Tools guides for PDFs, images, CSV and JSON, text cleanup, QR codes, passwords and other everyday browser tasks.',
    kind: 'collection',
    heading: 'Guides & tutorials',
  },
  {
    path: '/browser-utilities',
    title: 'Browser & Device Utilities — NOVA Tools',
    description: 'Inspect live viewport dimensions, test keyboard and mouse events, and audit browser localStorage and sessionStorage safely.',
    heading: 'Environment, Input & Storage Inspector',
  },
  {
    path: '/workflows',
    title: 'NOVA Flow Workflows — NOVA Tools',
    description: 'Automate multi-step file, PDF, image, JSON, and CSV pipelines directly in your browser with portable JSON workflow sharing.',
    heading: 'Multi-Tool Workflow Pipelines',
  },
  {
    path: '/changelog',
    title: "What's New & Changelog — NOVA Tools",
    description: 'Read the latest updates, release notes, and newly launched features in NOVA Tools.',
    heading: 'Changelog & Platform Evolution',
  },
  {
    path: '/settings',
    title: 'Settings & Preferences — NOVA Tools',
    description: 'Customize the NOVA Tools appearance, ambient lighting, accessibility, privacy preferences, backups, and workspace behavior.',
    noindex: true,
  },
  {
    path: '/favorites',
    title: 'Favorite Tools — NOVA Tools',
    description: 'Quickly open your pinned favorite utilities and manage your personal NOVA Tools collection.',
    noindex: true,
  },
  {
    path: '/recent',
    title: 'Recently Used Tools — NOVA Tools',
    description: 'Return to recently opened NOVA Tools utilities and continue your latest browser-based tasks.',
    noindex: true,
  },
  {
    path: '/visual-finder',
    title: 'NOVA Visual Finder — Describe the Task, Find the Tool',
    description: 'Describe what you want to do in plain words. NOVA Visual Finder searches every registered NOVA Tools utility by purpose, keyword, synonym and common spelling.',
    kind: 'application',
    heading: 'Say what you need. We find the tool.',
  },
  {
    path: '/tools',
    title: 'All Free Online Tools — Search & Browse | NOVA Tools',
    description: 'Browse every NOVA Tools utility in one directory: free browser-based tools for images, PDFs, text, data, developer tasks, calculations and everyday work.',
    kind: 'collection',
    heading: 'All tools',
  },
  {
    path: '/about',
    title: 'About NOVA Tools — Mission & Philosophy',
    description: 'Learn about NOVA Tools, an independent collection of browser-based calculators, file utilities, text tools, and developer helpers created by Arpan Goswami.',
    kind: 'about',
    heading: 'About NOVA Tools',
  },
  {
    path: '/creator',
    title: 'Meet the Creator of NOVA Tools — Arpan Goswami',
    description: 'Meet Arpan Goswami, the creator and developer of NOVA Tools. Read about his work in web development, software, AI and practical digital products.',
    kind: 'about',
    heading: 'Meet the Creator',
  },
  {
    path: '/contact',
    title: 'Contact NOVA Tools — Bugs, Feedback & Enquiries',
    description: 'Use the NOVA Tools contact form to report a bug, suggest a feature, share feedback, or send a general enquiry directly to the site maintainer.',
    kind: 'contact',
    heading: 'Contact NOVA Tools',
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy — NOVA Tools',
    description: 'Read how NOVA Tools handles browser-based tool inputs, locally saved preferences, hosting requests, analytics, advertising, and third-party services.',
    heading: 'Privacy Policy',
  },
  {
    path: '/cookie-policy',
    title: 'Cookie Policy — NOVA Tools',
    description: 'Understand cookies, browser local storage, analytics, and advertising technologies that may be used while visiting NOVA Tools.',
    heading: 'Cookie Policy',
  },
  {
    path: '/terms',
    title: 'Terms of Service — NOVA Tools',
    description: 'Review the terms for using NOVA Tools online utilities, including availability, accuracy, permitted use, and intellectual property.',
    heading: 'Terms of Service',
  },
  {
    path: '/disclaimer',
    title: 'Disclaimer — NOVA Tools',
    description: 'Read important limitations for NOVA Tools calculators, converters, file utilities, technical outputs, and general-purpose information.',
    heading: 'Disclaimer',
  },
];

export const STATIC_PAGE_SEO_BY_PATH: Record<string, StaticPageSeo> = Object.fromEntries(
  STATIC_PAGES_SEO.map((page) => [page.path, page])
);

/** Redirected legacy routes still resolve in the SPA for client-side aliases. */
export const LEGACY_STATIC_TITLES: Record<string, string> = {
  '/whats-new': "What's New & Changelog — NOVA Tools",
  '/privacy': 'Privacy Policy — NOVA Tools',
};
