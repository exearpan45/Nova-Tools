/**
 * Small, dependency-free Markdown renderer for the writing tools.
 *
 * It handles the subset the NOVA markdown editor documents: ATX headings,
 * blockquotes, unordered and ordered lists (including nesting and blank lines
 * between items), paragraphs and inline bold/italic/code. Raw HTML in the
 * source is escaped, so the preview never shows markup the author typed as
 * HTML; the component still runs the result through DOMPurify as a second
 * layer.
 *
 * The earlier regex pipeline split paragraphs before turning "- item" lines
 * into list items, so a list item that followed a blank line was no longer at
 * the start of the string and stayed plain paragraph text. Parsing line by
 * line avoids that ordering problem.
 */

const CLASSES = {
  h1: 'text-2xl font-black text-slate-900 dark:text-white mb-4 pb-2 border-b border-slate-200 dark:border-slate-800',
  h2: 'text-lg font-bold text-slate-900 dark:text-white mt-6 mb-3',
  h3: 'text-base font-bold text-slate-900 dark:text-white mt-4 mb-2',
  p: 'my-3 text-slate-700 dark:text-slate-300 leading-relaxed',
  blockquote: 'border-l-4 border-sky-500 pl-4 py-1 italic my-4 text-slate-600 dark:text-slate-300',
  ul: 'my-3 ml-5 list-disc space-y-1 text-slate-700 dark:text-slate-300',
  ol: 'my-3 ml-5 list-decimal space-y-1 text-slate-700 dark:text-slate-300',
  li: 'pl-0.5',
  strong: 'font-bold text-slate-900 dark:text-white',
  em: 'italic',
  code: 'px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-sky-500 font-mono text-xs',
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Inline formatting. The input is plain text, so it is escaped first. */
export function renderMarkdownInline(raw: string): string {
  const codeSpans: string[] = [];
  let out = escapeHtml(raw);
  // Pull code spans out first so ** and * inside them stay literal.
  out = out.replace(/`([^`]+)`/g, (_match, code: string) => {
    codeSpans.push(`<code class="${CLASSES.code}">${code}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, `<strong class="${CLASSES.strong}">$1</strong>`);
  out = out.replace(/\*([^*]+)\*/g, `<em class="${CLASSES.em}">$1</em>`);
  out = out.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => codeSpans[Number(index)]);
  return out;
}

type ListType = 'ul' | 'ol';

interface ListFrame {
  indent: number;
  type: ListType;
}

const HEADING = /^(#{1,3})\s+(.*)$/;
const BLOCKQUOTE = /^>\s?(.*)$/;
const UNORDERED = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED = /^(\s*)\d+[.)]\s+(.*)$/;

/**
 * Render a Markdown document to an HTML string. The caller is responsible for
 * sanitising it before inserting it into the page.
 */
export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let paragraph: string[] = [];
  let quote: string[] = [];
  let listStack: ListFrame[] = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html += `<p class="${CLASSES.p}">${paragraph.map(renderMarkdownInline).join('\n')}</p>`;
    paragraph = [];
  };

  const flushQuote = () => {
    if (!quote.length) return;
    html += `<blockquote class="${CLASSES.blockquote}">${quote.map(renderMarkdownInline).join('<br>')}</blockquote>`;
    quote = [];
  };

  const closeLists = () => {
    while (listStack.length) {
      const frame = listStack.pop() as ListFrame;
      html += `</li></${frame.type}>`;
    }
  };

  const openList = (indent: number, type: ListType, content: string) => {
    listStack.push({ indent, type });
    html += `<${type} class="${CLASSES[type]}"><li class="${CLASSES.li}">${renderMarkdownInline(content)}`;
  };

  const addListItem = (indent: number, type: ListType, content: string) => {
    // Close lists that are indented deeper than this item.
    while (listStack.length && listStack[listStack.length - 1].indent > indent) {
      const frame = listStack.pop() as ListFrame;
      html += `</li></${frame.type}>`;
    }
    const top = listStack[listStack.length - 1];
    if (!top) {
      openList(indent, type, content);
    } else if (top.indent < indent) {
      // Nested list, opened inside the current list item.
      openList(indent, type, content);
    } else if (top.type !== type) {
      // Same indent but a different list type: finish this list and start another.
      listStack.pop();
      html += `</li></${top.type}>`;
      openList(indent, type, content);
    } else {
      // Sibling item in the same list.
      html += `</li><li class="${CLASSES.li}">${renderMarkdownInline(content)}`;
    }
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushParagraph();
      flushQuote();
      // Lists stay open across blank lines so loose lists keep their items.
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flushParagraph();
      flushQuote();
      closeLists();
      const level = heading[1].length;
      const body = renderMarkdownInline(heading[2]);
      if (level === 1) html += `<h2 class="${CLASSES.h1}">${body}</h2>`;
      else if (level === 2) html += `<h2 class="${CLASSES.h2}">${body}</h2>`;
      else html += `<h3 class="${CLASSES.h3}">${body}</h3>`;
      continue;
    }

    const quoted = BLOCKQUOTE.exec(line);
    if (quoted) {
      flushParagraph();
      closeLists();
      quote.push(quoted[1]);
      continue;
    }

    const unordered = UNORDERED.exec(line);
    const ordered = unordered ? null : ORDERED.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      flushQuote();
      const match = (unordered || ordered) as RegExpExecArray;
      const indent = match[1].replace(/\t/g, '  ').length;
      addListItem(indent, unordered ? 'ul' : 'ol', match[2]);
      continue;
    }

    // A plain line ends any quote or list and joins the current paragraph.
    flushQuote();
    closeLists();
    paragraph.push(line);
  }

  flushParagraph();
  flushQuote();
  closeLists();
  return html;
}
