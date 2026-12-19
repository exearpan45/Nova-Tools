import type { FAQItem } from '../types';

/** Single source for homepage FAQs shown by React and the prerender fallback. */
export const HOMEPAGE_FAQS: FAQItem[] = [
  {
    question: 'What is NOVA Tools?',
    answer: 'NOVA Tools is a collection of browser-based utilities, studios, tool categories and workflows for everyday tasks such as working with files, images, text, code and calculations.',
  },
  {
    question: 'Are NOVA tools free to use?',
    answer: 'The public tools are available without a paid subscription. No account is needed for the public tools, and workspace data stays in this browser.',
  },
  {
    question: 'Are my files uploaded when I use a tool?',
    answer: 'Processing depends on the individual tool. Many utilities work locally in your browser, while some features may use external services. Check the Privacy information on a tool page before selecting sensitive files.',
  },
  {
    question: 'How do I find a particular tool?',
    answer: 'Use the Visual Finder on this page or open the complete Tools directory. You can search by tool name, task, keyword or a plain description of the job.',
  },
  {
    question: 'Does the Visual Finder use paid AI?',
    answer: 'No. It is a local search engine that reads the registered tool names, descriptions, keywords and synonyms. It cannot invent tools or routes.',
  },
  {
    question: 'Can I use NOVA on a phone?',
    answer: 'Yes. NOVA pages are designed to adapt to mobile and desktop screens. Some detailed editing tasks may be more comfortable on a larger display.',
  },
];
