import type { FAQItem } from '../types';
import { CATEGORY_PAGE_FAQS } from './pageFaqs';

/**
 * Broad, legacy category hubs (/converters, /generators, /text-tools).
 * Each one lists every tool in its category and has its own introduction,
 * FAQs and links so it does not compete with the curated suite pages.
 */
export interface CategoryLandingPage {
  path: string;
  category: 'Converters' | 'Generators' | 'Text Tools';
  name: string;
  seoTitle: string;
  description: string;
  overview: { heading: string; body: string }[];
  faqs: FAQItem[];
  relatedLinks: { label: string; path: string }[];
}

const CATEGORY_LANDING_PAGE_BASE: Omit<CategoryLandingPage, 'faqs'>[] = [
  {
    path: '/converters',
    category: 'Converters',
    name: 'All Converters',
    seoTitle: 'All Converters — Units, Files, Images & Data | NOVA Tools',
    description: 'Convert units, temperatures, data sizes, times, number bases, images and PDFs with free browser-based converters. No signup required.',
    overview: [
      {
        heading: 'One place for everyday conversions',
        body: 'This directory lists every NOVA Tools utility labelled as a converter, from unit, temperature, data-size and time conversion to image format changes, PDF creation and number-base conversion. Use the list to compare the available options and open the tool that matches the files or values you have.',
      },
      {
        heading: 'Choose the right converter',
        body: 'For simple unit and time conversions, open the Everyday Utility suite or use the dedicated converters below. For image and PDF work, open the Image Studio or PDF & Files suite to see related editing, compression and page-management tools.',
      },
    ],
    relatedLinks: [
      { label: 'Everyday Utility suite', path: '/everyday-utility-tools' },
      { label: 'Image Studio', path: '/image-tools' },
      { label: 'PDF & Files', path: '/pdf-tools' },
      { label: 'Data & Tables', path: '/data-table-tools' },
    ],
  },
  {
    path: '/generators',
    category: 'Generators',
    name: 'All Generators',
    seoTitle: 'Generators — Passwords, QR Codes & Random Tools | NOVA Tools',
    description: 'Generate passwords, passphrases, PINs, QR codes, UUIDs, random numbers, colours, placeholder text and more with free browser-based tools.',
    overview: [
      {
        heading: 'Generators and related checkers',
        body: 'This category gathers NOVA Tools generators alongside a few closely related validators and strength checkers. You can create passwords, passphrases, QR codes, UUIDs, random choices, placeholder text, colours and other values, or check an existing password, card number, IBAN or email format.',
      },
      {
        heading: 'Use the right tool for the risk',
        body: 'General generators such as the random number or lorem ipsum tools are suitable for everyday choices and mock-ups. For accounts and security-sensitive values, use the dedicated Password Generator or Passphrase Generator and follow the guidance on the tool page.',
      },
    ],
    relatedLinks: [
      { label: 'Security & Crypto suite', path: '/security-crypto-tools' },
      { label: 'Web & Network suite', path: '/web-network-tools' },
      { label: 'Design & CSS suite', path: '/design-css-tools' },
      { label: 'NOVA Workshop', path: '/workshop-tools' },
    ],
  },
  {
    path: '/text-tools',
    category: 'Text Tools',
    name: 'All Text Tools',
    seoTitle: 'All Text Tools — Count, Clean, Sort & Compare | NOVA Tools',
    description: 'Count words, change letter case, sort and deduplicate lines, compare text, extract emails and URLs, and clean copy with free browser-based text tools.',
    overview: [
      {
        heading: 'A broad directory of text utilities',
        body: 'This category lists every NOVA Tools utility labelled as a text tool, including counters, case converters, sorters, cleaners, duplicate removers, extractors and formatting helpers. It is the broadest view of text-related utilities on the site and includes tools grouped into other suites.',
      },
      {
        heading: 'Curated suites for focused work',
        body: 'For a shorter, curated collection for writing and typography, open the Text & Typography suite. For coding and data strings such as JSON, Base64 or URL encoding, browse the Developer Tools suite instead.',
      },
    ],
    relatedLinks: [
      { label: 'Text & Typography suite', path: '/text-typography-tools' },
      { label: 'Developer Tools suite', path: '/developer-tools' },
      { label: 'Writing & Markdown suite', path: '/writing-markdown-tools' },
      { label: 'Data & Tables suite', path: '/data-table-tools' },
    ],
  },
];

export const CATEGORY_LANDING_PAGES: CategoryLandingPage[] = CATEGORY_LANDING_PAGE_BASE.map((page) => ({
  ...page,
  faqs: CATEGORY_PAGE_FAQS[page.path],
}));

export const CATEGORY_LANDING_BY_PATH: Record<string, CategoryLandingPage> = Object.fromEntries(
  CATEGORY_LANDING_PAGES.map((page) => [page.path, page])
);
