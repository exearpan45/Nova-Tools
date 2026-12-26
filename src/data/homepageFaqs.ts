import type { FAQItem } from '../types';

/** Single source for homepage FAQs shown by React, prerender and FAQPage JSON-LD. */
export const HOMEPAGE_FAQS: FAQItem[] = [
  {
    question: 'What is NOVA Tools?',
    answer: 'NOVA Tools is a browser-based collection of free utilities for everyday work with files, images, PDFs, text, code, data and calculations. Tools are grouped into suites, studios and guided workflows, and open directly in a modern browser without installing an app.',
  },
  {
    question: 'Do I need an account or a paid plan to use NOVA Tools?',
    answer: 'No. The public tools can be opened and used without signing in or choosing a paid plan. NOVA does not have password-based accounts; favourites, preferences and workspace notes or tasks are kept in this browser’s local storage instead.',
  },
  {
    question: 'Do NOVA tools upload the files and text I enter?',
    answer: 'It depends on the tool. Many text, data, image, PDF and calculator utilities process inputs locally in your browser tab, while a few features need a network request or external service to do their job. Each tool page states its processing and privacy behaviour, so check it before using sensitive material.',
  },
  {
    question: 'How do I find the right tool for a task?',
    answer: 'Use the Tools directory search with a tool name, task or keyword, browse the curated suites from the home page, or open the Visual Finder. You can also start from a studio such as File Studio or Developer Lab, or follow a NOVA Flow workflow to a registered tool.',
  },
  {
    question: 'How does the Visual Finder choose tools?',
    answer: 'The Visual Finder is a local search engine that matches your plain-language query against registered tool names, descriptions, keywords and synonyms. It is not generative AI, cannot invent tools or routes, and only returns tools that actually exist in the NOVA catalog.',
  },
  {
    question: 'Does NOVA work on phones and with a keyboard?',
    answer: 'Layouts adapt from small phone screens to wide desktops. Buttons, form fields and the FAQ accordions use native controls that work with a keyboard, and motion is reduced when your system asks for it. Long code, data or design editing is usually more comfortable on a larger screen.',
  },
  {
    question: 'Can I rely on NOVA results for financial, medical or legal decisions?',
    answer: 'NOVA tools are general-purpose helpers, not professional advice. Calculators, conversions and checkers use the values and assumptions you enter, so verify important results against authoritative sources or a qualified professional before acting on them.',
  },
];
