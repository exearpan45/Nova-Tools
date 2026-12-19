import type { FAQItem } from '../types';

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

export const CATEGORY_LANDING_PAGES: CategoryLandingPage[] = [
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
    faqs: [
      {
        question: 'Are these converters free to use?',
        answer: 'Yes. The public converters can be opened without a paid plan or account. Each tool page explains its inputs, outputs and processing model.',
      },
      {
        question: 'Are my files uploaded when I convert them?',
        answer: 'Most file and text conversions run in your browser. Check the privacy section on the individual tool page before using sensitive documents.',
      },
      {
        question: 'Which converter should I use for units?',
        answer: 'Use the Unit Converter for length, mass, volume and similar measurements, the Temperature Converter for temperature scales, and the Data Converter for digital storage units.',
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
    faqs: [
      {
        question: 'Are generated passwords created in my browser?',
        answer: 'The password and passphrase generators run locally in your browser. Generated values are not sent to a server or saved to an account.',
      },
      {
        question: 'Which tools should I use for security-sensitive values?',
        answer: 'Use Password Generator or Memorable Passphrase Generator for account credentials. Random Number Generator is intended for ordinary draws and sampling, not cryptographic keys.',
      },
      {
        question: 'Do QR codes expire?',
        answer: 'A QR code created with the QR Generator encodes the content you enter. The code itself does not expire, but the destination URL or Wi-Fi details can stop working if they change.',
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
    faqs: [
      {
        question: 'Which text tools work offline in my browser?',
        answer: 'The text counters, converters, sorters, cleaners and extractors process pasted text locally in your browser. No text is uploaded by these tools.',
      },
      {
        question: 'What is the difference between All Text Tools and Text & Typography?',
        answer: 'This page lists every utility in the text category, including extras such as email and URL extractors. Text & Typography is a smaller curated suite focused on counting, case changes, sorting, cleaning and comparison.',
      },
      {
        question: 'Can I clean duplicate lines and extra spaces together?',
        answer: 'Yes. Use Remove Duplicate Lines to remove repeated entries, then Remove Extra Spaces to trim and collapse whitespace, or use Text Cleaner for combined cleanup.',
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

export const CATEGORY_LANDING_BY_PATH: Record<string, CategoryLandingPage> = Object.fromEntries(
  CATEGORY_LANDING_PAGES.map((page) => [page.path, page])
);
