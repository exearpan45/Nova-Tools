import type { FAQItem, ToolSuite } from '../types';
import { SUITE_PAGE_FAQS } from './pageFaqs';

export interface SuiteLandingPage {
  suite: ToolSuite;
  path: string;
  name: string;
  title: string;
  description: string;
  faqs: FAQItem[];
}

const SUITE_LANDING_PAGE_BASE: Omit<SuiteLandingPage, 'faqs'>[] = [
  {
    suite: 'image',
    path: '/image-tools',
    name: 'Image Studio',
    title: 'Free Image Tools — Compress, Resize & Convert | NOVA Tools',
    description: 'Compress, resize, inspect and prepare images with free browser-based tools. Compare formats, adjust dimensions and export files locally without an account.',
  },
  {
    suite: 'pdf',
    path: '/pdf-tools',
    name: 'PDF & Files',
    title: 'Free PDF Tools — Merge, Split & Convert | NOVA Tools',
    description: 'Work with PDF files in your browser. Merge documents, extract or reorder pages, rotate pages, convert supported images to PDF and inspect local file details.',
  },
  {
    suite: 'text',
    path: '/text-typography-tools',
    name: 'Text & Typography',
    title: 'Text & Typography Tools — Count, Case & Sort | NOVA Tools',
    description: 'Count words and characters, change text case, clean whitespace, sort lines, compare text and make common writing transformations with browser-based utilities.',
  },
  {
    suite: 'developer',
    path: '/developer-tools',
    name: 'Developer Tools',
    title: 'Free Developer Tools — JSON, Regex & Base64 | NOVA Tools',
    description: 'Format JSON, encode Base64, inspect URLs, test regex, calculate hashes and use practical browser-based web development helpers.',
  },
  {
    suite: 'student',
    path: '/student-tools',
    name: 'Student & Academic',
    title: 'Free Student Tools — Study & Science Helpers | NOVA Tools',
    description: 'Use practical academic tools for grades, fractions, scientific calculations, periodic-table reference and study-session planning in your browser.',
  },
  {
    suite: 'calculators',
    path: '/calculators',
    name: 'Calculators',
    title: 'Free Online Calculators — Everyday Maths | NOVA Tools',
    description: 'Calculate percentages, discounts, dates, time intervals, grades and common mathematical values with clear browser-based calculators and worked inputs.',
  },
  {
    suite: 'web',
    path: '/web-network-tools',
    name: 'Web & Network',
    title: 'Free Web & Network Tools — URLs & QR Codes | NOVA Tools',
    description: 'Inspect and transform URLs, create QR codes, check colour contrast and prepare common website metadata with practical web and network utilities.',
  },
  {
    suite: 'design',
    path: '/design-css-tools',
    name: 'Design & CSS',
    title: 'Free Design & CSS Tools — Gradients & Colour | NOVA Tools',
    description: 'Create CSS gradients, box shadows, colour palettes and reusable visual styles with live previews and copy-ready browser-based design utilities.',
  },
  {
    suite: 'security',
    path: '/security-crypto-tools',
    name: 'Security & Crypto',
    title: 'Free Security Tools — Passwords, Hashes & Keys | NOVA Tools',
    description: 'Use browser-based security helpers for random password generation, password-strength feedback, checksums and local text encryption demonstrations.',
  },
  {
    suite: 'data',
    path: '/data-table-tools',
    name: 'Data & Tables',
    title: 'Free Data Tools — CSV, JSON & Table Converters | NOVA Tools',
    description: 'Inspect CSV tables and review rows, columns and values with a browser-based viewer. Related format conversions are available in Everyday Utility.',
  },
  {
    suite: 'writing',
    path: '/writing-markdown-tools',
    name: 'Writing & Markdown',
    title: 'Free Writing Tools — Readability & Markdown | NOVA Tools',
    description: 'Review text readability, inspect sentence statistics and prepare Markdown content with lightweight browser-based writing utilities.',
  },
  {
    suite: 'kit',
    path: '/workshop-tools',
    name: 'NOVA Workshop',
    title: 'NOVA Workshop — Free Converters & Checkers | NOVA Tools',
    description: 'Use practical browser tools for identifiers, JSON, XML, Base32, Base58, colour, time zones, pricing, pay and security checks.',
  },
  {
    suite: 'utility',
    path: '/everyday-utility-tools',
    name: 'Everyday Utility',
    title: 'Free Everyday Utility Tools — Converters & More | NOVA Tools',
    description: 'Convert common units, compare time values and generate random numbers with small, straightforward utilities for everyday tasks.',
  }
];

export const SUITE_LANDING_PAGES: SuiteLandingPage[] = SUITE_LANDING_PAGE_BASE.map((page) => ({
  ...page,
  faqs: SUITE_PAGE_FAQS[page.suite as keyof typeof SUITE_PAGE_FAQS],
}));

export const SUITE_ROUTE_BY_ID = Object.fromEntries(
  SUITE_LANDING_PAGES.map((page) => [page.suite, page.path])
) as Record<ToolSuite, string>;
