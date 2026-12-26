import { defineFaqs } from './defineFaqs';

export const WRITING_FAQS = defineFaqs({
  'readability-checker': [
    [
      'How is the Flesch Reading Ease score calculated?',
      'The tool counts words, sentences and estimated syllables, then applies 206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ words). The result is clamped to 0–100 and mapped to a difficulty label and estimated US grade level.',
    ],
    [
      'Why is the grade level only an estimate?',
      'Syllables are guessed from vowel groups rather than looked up in a dictionary, and Flesch Reading Ease is a rough guide for English prose. Treat the grade as a comparison aid, not an exact reading age or editorial verdict.',
    ],
    [
      'Can I check text in another language, code or a table?',
      'The score is designed for English prose. Other languages, code snippets, lists and tables break the word and sentence assumptions, so the number will not be meaningful. Use the word and sentence counts as general statistics for those inputs.',
    ],
    [
      'Does a high score mean my writing is good?',
      'No. A high score only means sentences and words are relatively short. It cannot judge accuracy, structure, tone or whether the content answers the reader. Use it alongside a careful read-through.',
    ],
    [
      'Does Readability Checker save my draft or send it to a server?',
      'The analysis runs in the browser tab as you type. The page does not send the text to a server or save it, so copy anything you want to keep before closing or reloading the tab.',
    ],
  ],
  'markdown-editor': [
    [
      'Which Markdown syntax does the live preview support?',
      'It recognises #, ## and ### headings, > blockquotes, **bold**, *italic*, inline code, lines that start with "- " for lists, and blank-line paragraphs. The preview is built with a lightweight pattern renderer rather than a full Markdown parser.',
    ],
    [
      'Can I add links, images, tables or fenced code blocks?',
      'No. Tables, images, links, fenced code blocks, numbered lists, nested lists and reference-style links are not rendered; their syntax stays as plain text in the preview. Use a full Markdown editor if you need those features.',
    ],
    [
      'Do the toolbar buttons format my selected text?',
      'No. The bold, italic, blockquote and inline-code buttons append a short sample snippet to the end of the document instead of wrapping the current selection. Move or edit the snippet after inserting it.',
    ],
    [
      'Is my Markdown document saved automatically?',
      'No. The editor keeps content only in the current page state, so a reload discards it. Copy the Markdown or use Copy HTML before leaving if you need to keep the result.',
    ],
    [
      'Why is the preview sanitised?',
      'Raw HTML and script-like content can be dangerous when inserted into a page. The preview HTML is passed through DOMPurify before display, and Copy HTML copies that sanitised markup for use in a CMS or email template.',
    ],
  ],
  'meeting-notes-formatter': [
    [
      'How do I mark action items in my notes?',
      'Start a line with "- [ ]", "Action:", "TODO:" or "Task:". The formatter moves these lines into the Action Items section as Markdown checkboxes while leaving the action text intact.',
    ],
    [
      'Can I assign an owner and due date to an action?',
      'Yes. Include @name or Owner: name to record the owner, and Due: value for a due date. The formatter removes those labels from the action text and adds a line such as "Owner: Ravi · Due: Thursday" after the checkbox item.',
    ],
    [
      'Which labels identify attendees and decisions?',
      'Lines beginning with Attendees:, Present: or Participants: add names split on commas or semicolons. Lines beginning with Decision: or Decided: become Decisions entries. A leading non-label line is used as the document title; other lines are kept under Notes.',
    ],
    [
      'What happens if my notes have no decisions or attendees?',
      'The output still includes every standard section and fills missing ones with "None recorded." It does not invent attendees, decisions or owners that were not in your input.',
    ],
    [
      'Does the formatter send my notes anywhere?',
      'No. The parsing runs in your browser tab. Your notes stay local, and the result can be copied or downloaded as a Markdown file from the output panel.',
    ],
  ],
});
