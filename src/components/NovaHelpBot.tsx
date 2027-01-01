import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AstraFeatureDeck } from './NovaExperienceDecks';
import {
  Bot, X, Send, Sparkles, MessageCircle, ChevronRight, RotateCcw, Plus, Copy, Check,
  FileText, Calculator, Code2, Workflow, Paperclip, Square, History, Trash2, Pencil, Search, Download, Upload,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { TOOL_CATALOG, TOOL_CATALOG_BY_SLUG } from '../data/toolCatalog.generated';
import { loadToolDetail, type ToolDetail } from '../data/toolDetails.generated';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
import { getToolFaqs } from '../utils/toolFaqs';
import { copyToClipboard } from '../utils/clipboard';
import { runNovaAssistant, type AskMode, type DocContext } from '../features/askNova/assistant';
import { RichText } from '../features/askNova/RichText';
import {
  conversationToMarkdown, conversationsToBackup, mergeConversations, parseConversationsBackup,
  type StoredConversation, type StoredMessage,
} from '../features/askNova/conversations';

type ChatMessage = StoredMessage;
type Conversation = StoredConversation;

type AreaContext = { title: string; description: string; suite?: string; category?: string; guide?: boolean; workflows?: boolean; links?: { label: string; path: string }[] };

const AREA_CONTEXTS: Record<string, AreaContext> = {
  '/file-studio': { title: 'File Studio', description: 'File conversion, PDF and document workflows.', suite: 'pdf' },
  '/developer-lab': { title: 'Developer Lab', description: 'Developer utilities, coding helpers and debugging tools.', suite: 'developer', category: 'Developer Tools' },
  '/design-studio': { title: 'Design Studio', description: 'Design, colour, image and visual creation utilities.', suite: 'image' },
  '/qr-studio': { title: 'QR Studio', description: 'QR creation and related code utilities.', category: 'Generators' },
  '/focus': { title: 'Focus', description: 'Focus sessions, timers and study productivity tools.', suite: 'student' },
  '/browser-utilities': { title: 'Browser Utilities', description: 'Useful browser-side helpers and web utilities.' },
  '/learning-hub': { title: 'Learning Hub', description: 'Learning guides, walkthroughs and practical tool workflows.', guide: true },
  '/guides': { title: 'Learning Guides', description: 'Step-by-step guides for using NOVA tools and workflows.', guide: true },
  '/workflows': { title: 'NOVA Flow', description: 'Workflow recipes that connect NOVA tools into step-by-step processes.', workflows: true },
};

const STORAGE_KEY = 'nova_ask_conversations_v2';
const ANSWER_TIMEOUT_MS = 25_000;

/** Follow-up prompts that always map to a real local engine. */
const FOLLOW_UPS: { test: RegExp; prompts: string[] }[] = [
  { test: /tool|open|nova tools|registry/i, prompts: ['Explain the options in this tool', 'Show a related tool', 'How do I do this in NOVA Flow?'] },
  { test: /\*\*[\d,.]+\*\*|calculation|gst|emi|percent/i, prompts: ['Add 18% GST to that', 'What is 10% of that', 'Double it'] },
  { test: /json|code|error|regex|hash/i, prompts: ['Explain this code', 'Format the JSON again', 'Find the tool that does this'] },
  { test: /document|summar|key points|table|dataset|column|csv/i, prompts: ['Analyze this dataset', 'Export table as CSV', 'Extract the key points'] },
];

function followUpsFor(message: ChatMessage): string[] {
  const found = FOLLOW_UPS.find((entry) => entry.test.test(message.text));
  const fromLinks = (message.links || []).slice(0, 2).map((link) => link.label);
  return [...new Set([...(found ? found.prompts : []), ...fromLinks])].slice(0, 3);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('The request took too long. Try a shorter input or ask again.')), ms);
    promise.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (error) => { window.clearTimeout(timer); reject(error); },
    );
  });
}
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));
const welcome = (): ChatMessage => ({
  id: newId(),
  role: 'assistant',
  text: 'Hi, I’m **ASTRA**, your NOVA companion. I can help with maths, documents, data, code and everyday tasks. What would you like to work on?',
  meta: 'ASTRA',
  time: Date.now(),
});

const loadConversations = (): Conversation[] => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? (JSON.parse(stored) as Conversation[]) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item && Array.isArray(item.messages)) : [];
  } catch { return []; }
};

const timeLabel = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function downloadTextFile(filename: string, text: string, type = 'text/plain;charset=utf-8') {
  if (!text) return;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const MODES: { id: AskMode; label: string; icon: React.ReactNode }[] = [
  { id: 'chat', label: 'Chat', icon: <Sparkles className="h-3 w-3" /> },
  { id: 'calc', label: 'Calculate', icon: <Calculator className="h-3 w-3" /> },
  { id: 'docs', label: 'Documents', icon: <FileText className="h-3 w-3" /> },
  { id: 'dev', label: 'Developer', icon: <Code2 className="h-3 w-3" /> },
  { id: 'flow', label: 'NOVA Flow', icon: <Workflow className="h-3 w-3" /> },
];

const placeholders: Record<AskMode, string> = {
  chat: 'Ask anything, or paste text to process…',
  calc: 'e.g. 18% GST on ₹2,500, EMI for ₹5,00,000 at 8.5% for 20 years',
  docs: 'Ask about the document, analyze a dataset, or export CSV…',
  dev: 'Paste code to review, explain or document, or an error…',
  flow: 'e.g. 20% discount on ₹4,999 then add 18% GST',
};

const starters: Record<AskMode, string[]> = {
  chat: ['Calculate 18% GST on ₹2,500', 'Mean, median and mode of 2, 4, 4, 5, 7, 9', 'integrate 3x^2 + 2x - 5', 'Solve 2x + 3y = 7 and x - y = 1', 'Probability of exactly 2 heads in 3 coin tosses', 'Debug: TypeError: Cannot read properties of undefined'],
  calc: ['EMI for ₹5,00,000 at 8.5% for 20 years', 'limit of (x^2 - 1)/(x - 1) as x -> 1', 'Solve 2x + 3y = 7 and x - y = 1', 'Convert 10 km to miles'],
  docs: ['Summarize this document', 'Analyze this dataset', 'Export table as CSV', 'Summarize pages 1-2', 'Find every occurrence of a name'],
  dev: ['Format JSON: {"name":"NOVA","tools":158}', 'Review this code: function add(a, b) { var sum = a == b; return sum; }', 'Document this code: def add(a, b): return a + b', 'Explain error: ModuleNotFoundError: No module named requests', 'Regex for an email address'],
  flow: ['20% discount on ₹4,999 then add 18% GST', 'Clean this text then count the words'],
};

export const NovaHelpBot: React.FC = () => {
  const { navigate, currentPath } = useNova();
  const toolPath = currentPath.split(/[?#]/, 1)[0];
  const currentToolBase = toolPath.startsWith('/tools/') ? TOOL_CATALOG_BY_SLUG.get(toolPath.slice('/tools/'.length)) : undefined;
  const suiteArea = SUITE_LANDING_PAGES.find((page) => page.path === toolPath);

  const [open, setOpen] = useState(false);
  const [mobileViewport, setMobileViewport] = useState<boolean>(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches);
  const [toolDetail, setToolDetail] = useState<ToolDetail>({});
  const [chatMode, setChatMode] = useState(!currentToolBase);
  const [activeTab, setActiveTab] = useState<'guide' | 'specs' | 'faqs'>('guide');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<AskMode>('chat');
  const [doc, setDoc] = useState<DocContext | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [docBusy, setDocBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string>(() => loadConversations()[0]?.id || '');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!input && inputRef.current) inputRef.current.style.height = 'auto';
  }, [input]);
  const fileRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  const runToken = useRef(0);
  const toolCount = useMemo(() => TOOL_CATALOG.length, []);
  const currentTool = currentToolBase ? { ...currentToolBase, ...toolDetail } : undefined;
  const currentToolFaqs = currentTool ? getToolFaqs(currentTool) : [];
  const currentArea: AreaContext | undefined = !currentTool ? AREA_CONTEXTS[toolPath] || (suiteArea ? { title: suiteArea.name, description: suiteArea.description, suite: suiteArea.suite } : undefined) : undefined;

  const openAssistant = () => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
    setChatMode(!currentTool);
  };

  const closeAssistant = () => {
    setOpen(false);
    const previous = previousFocusRef.current;
    if (previous?.isConnected) {
      window.setTimeout(() => previous.focus({ preventScroll: true }), 0);
    }
  };

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const updateViewport = () => setMobileViewport(query.matches);
    updateViewport();
    query.addEventListener?.('change', updateViewport);
    return () => query.removeEventListener?.('change', updateViewport);
  }, []);

  // Lets other surfaces (for example the homepage ASTRA panel) open the assistant.
  useEffect(() => {
    const requestOpen = () => openAssistant();
    window.addEventListener('nova:open-assistant', requestOpen);
    return () => window.removeEventListener('nova:open-assistant', requestOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath]);

  // Lock the page behind the mobile sheet without changing the desktop panel.
  useEffect(() => {
    if (!open || !mobileViewport) return undefined;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [open, mobileViewport]);

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const focusTimer = window.setTimeout(() => panel?.focus({ preventScroll: true }), 40);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAssistant();
        return;
      }
      if (event.key !== 'Tab' || !mobileViewport || !panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, mobileViewport]);

  useEffect(() => {
    if (!open || !currentToolBase) return undefined;
    let cancelled = false;
    loadToolDetail(currentToolBase.slug, currentToolBase.suite).then((detail) => {
      if (!cancelled) setToolDetail(detail || {});
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [open, currentToolBase?.slug, currentToolBase?.suite]);

  const active = conversations.find((conversation) => conversation.id === activeId) || conversations[0];
  const messages = active?.messages || [welcome()];
  const filteredConversations = useMemo(() => {
    const query = historyQuery.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      conversation.title.toLowerCase().includes(query)
      || conversation.messages.some((message) => message.text.toLowerCase().includes(query)),
    );
  }, [conversations, historyQuery]);
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant' && !message.error);
  const suggestions = !busy && lastAssistant ? followUpsFor(lastAssistant) : [];

  useEffect(() => {
    if (!conversations.length) {
      const first: Conversation = { id: newId(), title: 'New conversation', messages: [welcome()], updated: Date.now() };
      setConversations([first]);
      setActiveId(first.id);
    }
  }, [conversations.length]);

  useEffect(() => {
    if (typeof window === 'undefined' || !conversations.length) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, 20))); } catch { /* storage full or blocked */ }
  }, [conversations]);

  useEffect(() => {
    if (open && chatMode) {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }, [open, chatMode, messages, busy]);

  useEffect(() => {
    setChatMode(!currentTool);
    setActiveTab('guide');
  }, [currentTool?.slug]);

  const updateActive = (updater: (conversation: Conversation) => Conversation) => {
    setConversations((current) => current.map((conversation) => (conversation.id === (active?.id || '')) ? { ...updater(conversation), updated: Date.now() } : conversation));
  };

  const appendMessage = (message: ChatMessage) => {
    updateActive((conversation) => ({ ...conversation, messages: [...conversation.messages, message] }));
  };

  const addConversation = () => {
    const next: Conversation = { id: newId(), title: 'New conversation', messages: [welcome()], updated: Date.now() };
    setConversations((current) => [next, ...current].slice(0, 20));
    setActiveId(next.id);
    setHistoryOpen(false);
    setDoc(null);
    setSourceFile(null);
    setNotice(null);
  };

  const removeConversation = (id: string) => {
    setConversations((current) => {
      const next = current.filter((conversation) => conversation.id !== id);
      if (id === active?.id) {
        setActiveId(next[0]?.id || '');
        setDoc(null);
        setSourceFile(null);
        setNotice(null);
      }
      return next;
    });
  };

  const clearActive = () => {
    updateActive((conversation) => ({ ...conversation, title: 'New conversation', messages: [welcome()] }));
    setMode('chat');
    setDoc(null);
    setSourceFile(null);
    setNotice(null);
  };

  const stop = () => {
    runToken.current += 1;
    setBusy(false);
    setDocBusy(false);
    setNotice('Stopped.');
  };

  const send = async (value = input, forcedMode?: AskMode) => {
    const question = value.trim();
    const useMode = forcedMode || mode;
    if (!question || busy) return;
    if (useMode === 'docs' && !doc) { setNotice('Add a PDF, image, TXT, MD, CSV, JSON, DOCX or XLSX file first.'); return; }
    setChatMode(true);
    setMode(useMode);
    setInput('');
    setNotice(null);
    const userMessage: ChatMessage = { id: newId(), role: 'user', text: question, time: Date.now() };
    const conversationId = active?.id || '';
    setConversations((current) => current.map((conversation) => {
      if (conversation.id !== conversationId) return conversation;
      const isFirstUser = !conversation.messages.some((message) => message.role === 'user');
      return {
        ...conversation,
        title: isFirstUser ? question.slice(0, 48) : conversation.title,
        messages: [...conversation.messages, userMessage],
        updated: Date.now(),
      };
    }));
    setBusy(true);
    const token = ++runToken.current;
    const history = messages.filter((message) => !message.error).map((message) => ({ role: message.role, text: message.text }));
    try {
      const wantsPageExtract = /\b(?:extract|save|export|split)\b.*\bpages?\b|\bpages?\b.*\b(?:extract|save|export|split)\b/i.test(question);
      if (wantsPageExtract) {
        if (!sourceFile || !sourceFile.name.toLowerCase().endsWith('.pdf')) throw new Error('Upload a PDF first. I can create a separate PDF directly here.');
        const { extractPdfPages, matchPdfPageSpec } = await import('../features/askNova/documents');
        const pageSpec = matchPdfPageSpec(question);
        if (!pageSpec) throw new Error('Tell me the page number or range, for example: “Extract page 3” or “Extract pages 2-4”.');
        const extracted = await extractPdfPages(sourceFile, pageSpec);
        const url = URL.createObjectURL(extracted.blob);
        const base = sourceFile.name.replace(/\.pdf$/i, '');
        const name = base + '.pages-' + extracted.pages.join('-') + '.pdf';
        if (token !== runToken.current) { URL.revokeObjectURL(url); return; }
        appendMessage({ id: newId(), role: 'assistant', text: 'Extracted page(s) ' + extracted.pages.join(', ') + ' from a ' + extracted.totalPages + '-page PDF. Your new PDF is ready.', downloadUrl: url, downloadName: name, meta: 'PDF page extraction · processed locally in your browser', time: Date.now() });
        return;
      }
      const result = await withTimeout(runNovaAssistant(question, { mode: useMode, doc, history }), ANSWER_TIMEOUT_MS);
      if (token !== runToken.current) return;
      let downloadUrl: string | undefined;
      let downloadName: string | undefined;
      if (result.download && !result.error) {
        try {
          downloadUrl = URL.createObjectURL(new Blob([result.download.content], { type: result.download.mime }));
          downloadName = result.download.name;
        } catch { setNotice('The result was ready, but the download could not be prepared.'); }
      }
      appendMessage({
        id: newId(), role: 'assistant', text: result.text, steps: result.steps, links: result.links,
        meta: result.meta, error: result.error, time: Date.now(),
        downloadUrl, downloadName,
      });
    } catch (error) {
      if (token !== runToken.current) return;
      appendMessage({ id: newId(), role: 'assistant', text: `Something went wrong: ${error instanceof Error ? error.message : 'unknown error'}`, error: true, time: Date.now() });
    } finally {
      if (token === runToken.current) setBusy(false);
    }
  };

  const regenerate = () => {
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    if (lastUser) send(lastUser.text, mode);
  };

  /** Edit a sent question: drop it and every later message, then ask again. */
  const saveEdit = (message: ChatMessage) => {
    const text = editValue.trim();
    if (!text || busy || !active) return;
    const cut = active.messages.findIndex((item) => item.id === message.id);
    if (cut < 0) return;
    setEditingId(null);
    setConversations((current) => current.map((conversation) => (
      conversation.id === active.id
        ? { ...conversation, messages: conversation.messages.slice(0, cut), updated: Date.now() }
        : conversation
    )));
    window.setTimeout(() => send(text), 0);
  };

  const onFile = async (file: File | undefined) => {
    if (!file || busy) return;
    setDocBusy(true);
    setBusy(true);
    setNotice(null);
    try {
      const { extractDocument, documentScopeNote } = await import('../features/askNova/documents');
      const { doc: parsed, error } = await extractDocument(file);
      if (error || !parsed) {
        setNotice(error || 'The file could not be read.');
        return;
      }
      setDoc(parsed);
      setSourceFile(file);
      setMode('docs');
      setChatMode(true);
      const kindLabel = parsed.kind === 'PDF' && parsed.pages
        ? `PDF, ${parsed.pages} pages${parsed.indexedPages !== undefined && parsed.indexedPages < parsed.pages ? `, ${parsed.indexedPages} indexed` : ''}`
        : parsed.kind;
      const scopeNote = documentScopeNote(parsed);
      appendMessage({
        id: newId(), role: 'assistant',
        text: 'Loaded **' + parsed.name + '** (' + kindLabel + ', ' + parsed.text.length.toLocaleString() + ' extracted characters). You can ask questions, find names or phrases, extract contact details, summarize pages or a page range, compare two pages, count a keyword, list key points, analyze a dataset, calculate a column statistic, or export the table as CSV. For images, NOVA shows metadata and only the text this browser can detect. Spreadsheet files use the first worksheet.' + (scopeNote ? `\n\n${scopeNote}` : ''),
        meta: 'Document Assistant · processed in this browser',
        time: Date.now(),
      });
    } catch (error) {
      setNotice('The file could not be processed: ' + (error instanceof Error ? error.message : 'unknown error'));
    } finally {
      setDocBusy(false);
      setBusy(false);
    }
  };

  const copyMessage = async (message: ChatMessage) => {
    const value = [message.text, ...(message.steps || [])].join('\n\n');
    if (await copyToClipboard(value)) {
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const downloadAnswer = (message: ChatMessage) => {
    const body = [message.text, ...(message.steps?.length ? ['', '## Steps', ...message.steps.map((step) => `- ${step}`)] : [])].join('\n');
    downloadTextFile(`nova-answer-${new Date(message.time).toISOString().slice(0, 10)}.md`, body, 'text/markdown;charset=utf-8');
  };

  const exportConversations = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`nova-ask-backup-${stamp}.json`, conversationsToBackup(conversations), 'application/json;charset=utf-8');
    setNotice(`Downloaded a backup of ${conversations.length} conversation(s).`);
  };

  const exportCurrentConversation = () => {
    if (!active) return;
    const safeTitle = (active.title || 'conversation').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'conversation';
    downloadTextFile(`nova-ask-${safeTitle}.md`, conversationToMarkdown(active), 'text/markdown;charset=utf-8');
    setNotice('Downloaded this conversation as Markdown.');
  };

  const importBackupFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('The backup file is larger than 5 MB.');
      const imported = parseConversationsBackup(await file.text());
      setConversations((current) => mergeConversations(current, imported));
      setActiveId((current) => current || imported[0].id);
      setHistoryOpen(true);
      setNotice(`Imported ${imported.length} conversation(s). Your existing conversations are kept.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The backup file could not be read.');
    }
  };

  const tabClass = (tab: 'guide' | 'specs' | 'faqs') => 'flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ' + (activeTab === tab ? 'border-cyan-400 text-cyan-300 bg-cyan-400/5' : 'border-transparent text-slate-400 hover:text-slate-200');

  return (
    <>
      <>
        <button
          type="button"
          onClick={openAssistant}
          className={`nova-astra-float${open ? ' is-hidden' : ''}`}
          aria-label="Open ASTRA"
          aria-haspopup="dialog"
          aria-controls="nova-astra-panel"
          aria-expanded={open}
          aria-hidden={open || undefined}
          tabIndex={open ? -1 : undefined}
          title="Open ASTRA"
        >
          <span className="nova-astra-float-core" aria-hidden="true"><Bot className="h-[22px] w-[22px]" /></span>
          <span className="nova-astra-float-status" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={openAssistant}
          className={`fixed bottom-6 right-6 z-[90] group ${open ? 'hidden' : 'hidden md:flex'} h-auto w-auto items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-4 py-3 text-white shadow-[0_10px_32px_rgba(79,70,229,0.42)] ring-1 ring-white/15 transition-all hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500`}
          aria-label="Open ASTRA"
          aria-haspopup="dialog"
          aria-controls="nova-astra-panel"
          aria-expanded={open}
          aria-hidden={open || undefined}
          tabIndex={open ? -1 : undefined}
        >
          <MessageCircle className="h-5 w-5" /><span className="text-sm font-bold">ASTRA</span><span className="h-2 w-2 rounded-full bg-emerald-300 ring-2 ring-white/20" aria-hidden="true" />
        </button>
      </>

      {open && (
        <>
          <div className="nova-astra-backdrop" aria-hidden="true" onClick={() => closeAssistant()} />
          <div className="nova-astra-panel-wrap">
            <section ref={panelRef} id="nova-astra-panel" tabIndex={-1} className="nova-astra-panel pointer-events-auto flex w-full overflow-hidden rounded-[1.65rem] border border-violet-400/25 bg-[#080b16] shadow-[0_28px_90px_rgba(3,5,18,0.78),0_0_34px_rgba(124,58,237,0.12)] ring-1 ring-white/[0.04] flex-col text-slate-100 focus:outline-none" aria-label="ASTRA assistant" role="dialog" aria-modal={mobileViewport}>
              <div className="nova-astra-sheet-handle" aria-hidden="true" />
            <header className="shrink-0 px-4 pt-5 pb-3 md:pt-3 bg-gradient-to-r from-[#24134d] via-[#20205c] to-[#073c4b] border-b border-white/10 text-white flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-400/25 to-cyan-300/15 border border-white/20 shadow-inner flex items-center justify-center"><Bot className="w-4.5 h-4.5" /></div>
                <div className="min-w-0"><div className="font-bold text-sm">ASTRA</div><div className="text-[10px] text-white/80">Your NOVA companion</div></div>
              </div>
              <div className="flex items-center gap-0.5">
                {chatMode && <button onClick={addConversation} className="p-2 rounded-xl hover:bg-white/15" aria-label="New conversation" title="New conversation"><Plus className="w-4 h-4" /></button>}
                {chatMode && <button onClick={() => setHistoryOpen((value) => !value)} className="p-2 rounded-xl hover:bg-white/15" aria-label="Conversation history" title="History"><History className="w-4 h-4" /></button>}
                {chatMode && currentTool && <button onClick={() => setChatMode(false)} className="px-2 py-2 rounded-xl text-[11px] font-semibold hover:bg-white/15">Tool guide</button>}
                {chatMode && <button onClick={clearActive} className="p-2 rounded-xl hover:bg-white/15" aria-label="Clear conversation" title="Clear"><RotateCcw className="w-4 h-4" /></button>}
                <button onClick={() => closeAssistant()} className="p-2 rounded-xl hover:bg-white/15" aria-label="Close ASTRA" title="Close ASTRA"><X className="w-5 h-5" /></button>
              </div>
            </header>

            {historyOpen && chatMode && (
              <div className="shrink-0 border-b border-violet-400/10 bg-[#0d1426] px-3 pb-3 pt-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-400/10 text-violet-200"><History className="h-3.5 w-3.5" /></div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">Conversation history</div>
                      <div className="text-[9px] text-slate-500">{conversations.length} saved · up to 20 conversations</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setHistoryOpen(false)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white" aria-label="Close conversation history"><X className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#080d19] px-2.5 focus-within:border-violet-400/40 focus-within:ring-2 focus-within:ring-violet-400/10">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <input
                    value={historyQuery}
                    onChange={(event) => setHistoryQuery(event.target.value)}
                    placeholder="Search chats or messages…"
                    aria-label="Search conversations"
                    className="min-w-0 flex-1 bg-transparent py-2 text-[11px] text-slate-200 outline-none placeholder:text-slate-500"
                  />
                  {historyQuery && <button type="button" onClick={() => setHistoryQuery('')} className="rounded p-0.5 text-slate-500 hover:text-white" aria-label="Clear search"><X className="h-3 w-3" /></button>}
                </div>
                <div className="mb-2 grid grid-cols-3 gap-1.5">
                  <button type="button" onClick={exportConversations} className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border border-violet-400/15 bg-violet-400/[0.06] px-1.5 py-2 text-[9px] font-semibold text-violet-200 transition-colors hover:border-violet-300/30 hover:bg-violet-400/10"><Download className="h-3 w-3 shrink-0" />Backup</button>
                  <button type="button" onClick={() => backupRef.current?.click()} className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.025] px-1.5 py-2 text-[9px] font-semibold text-slate-300 transition-colors hover:bg-white/[0.07]"><Upload className="h-3 w-3 shrink-0" />Import</button>
                  <button type="button" onClick={exportCurrentConversation} disabled={!active} className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.025] px-1.5 py-2 text-[9px] font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] disabled:opacity-40"><FileText className="h-3 w-3 shrink-0" />Save .md</button>
                  <input ref={backupRef} type="file" accept=".json,application/json" className="hidden" aria-label="Import ASTRA backup" onChange={(event) => { importBackupFile(event.target.files?.[0]); event.target.value = ''; }} />
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,.2)_transparent]">
                  {filteredConversations.length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-3 py-4 text-center">
                      <Search className="mx-auto mb-1.5 h-4 w-4 text-slate-500" />
                      <p className="text-[10px] font-semibold text-slate-300">No matching conversations</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">Try another title or message keyword.</p>
                    </div>
                  )}
                  {filteredConversations.map((conversation) => (
                    <div key={conversation.id} className={`group flex items-center gap-2 rounded-xl border px-2 py-2 transition-colors ${conversation.id === active?.id ? 'border-cyan-400/20 bg-cyan-400/[0.08]' : 'border-transparent bg-white/[0.015] hover:border-white/[0.07] hover:bg-white/[0.045]'}`}>
                      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${conversation.id === active?.id ? 'bg-cyan-400/10 text-cyan-200' : 'bg-white/[0.04] text-slate-500'}`}><MessageCircle className="h-3.5 w-3.5" /></div>
                      {renaming === conversation.id ? (
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(event) => setRenameValue(event.target.value)}
                          onBlur={() => {
                            setConversations((current) => current.map((item) => item.id === conversation.id ? { ...item, title: renameValue.trim() || 'Untitled' } : item));
                            setRenaming(null);
                          }}
                          onKeyDown={(event) => { if (event.key === 'Enter') (event.target as HTMLInputElement).blur(); if (event.key === 'Escape') setRenaming(null); }}
                          className="min-w-0 flex-1 rounded-md border border-violet-400/30 bg-black/30 px-2 py-1.5 text-[11px] text-white outline-none focus:ring-2 focus:ring-violet-400/20"
                          aria-label="Rename conversation"
                        />
                      ) : (
                        <button onClick={() => { setActiveId(conversation.id); setDoc(null); setSourceFile(null); setNotice(null); setHistoryOpen(false); }} className="min-w-0 flex-1 text-left" aria-current={conversation.id === active?.id ? 'true' : undefined}>
                          <span className="block truncate text-[11px] font-semibold text-slate-100">{conversation.title || 'Untitled conversation'}</span>
                          <span className="mt-0.5 block text-[9px] text-slate-500">{conversation.messages.filter((message) => message.role === 'user').length} messages · {new Date(conversation.updated).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                        </button>
                      )}
                      {conversation.id === active?.id && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,.65)]" />}
                      <button onClick={() => { setRenaming(conversation.id); setRenameValue(conversation.title); }} className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-white/10 hover:text-cyan-300" aria-label="Rename conversation" title="Rename"><Pencil className="h-3 w-3" /></button>
                      <button onClick={() => removeConversation(conversation.id)} className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300" aria-label="Delete conversation" title="Delete"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chatMode && (
              <div className="shrink-0 flex gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[#0b1020] px-3 py-2 [scrollbar-width:none]">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { setMode(item.id); setNotice(null); }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${mode === item.id ? 'bg-gradient-to-r from-violet-500 to-cyan-400 text-white shadow-[0_3px_14px_rgba(124,58,237,0.22)]' : 'border border-white/10 bg-white/[0.025] text-slate-300 transition-colors hover:border-violet-400/30 hover:bg-violet-400/[0.08]'}`}
                    aria-pressed={mode === item.id}
                  >
                    {item.icon}{item.label}
                  </button>
                ))}
              </div>
            )}

            {chatMode && messages.length <= 1 && !doc && (
              <div className="shrink-0 border-b border-white/[0.06] bg-[#090e1c] px-3 pt-3">
                <AstraFeatureDeck onSelect={(selectedMode, prompt) => {
                  setMode(selectedMode);
                  setInput(prompt);
                  window.setTimeout(() => inputRef.current?.focus(), 50);
                }} />
              </div>
            )}

            {doc && chatMode && (
              <div className="shrink-0 flex items-center gap-2 border-b border-white/[0.06] bg-[#0d1426] px-3 py-2 text-[11px] text-slate-300">
                <FileText className="h-3 w-3 text-cyan-300" />
                <span className="min-w-0 flex-1 truncate">{doc.name} · {doc.kind}</span>
                <button onClick={() => { setDoc(null); setSourceFile(null); }} className="rounded px-1.5 py-0.5 text-slate-400 hover:bg-white/10" aria-label="Remove document">Remove</button>
              </div>
            )}

            {currentTool && !chatMode && (
              <>
                <div className="shrink-0 px-4 py-3 border-b border-slate-800 bg-[#0a172a]">
                  <div className="flex items-center justify-between gap-2 mb-1"><div className="text-[10px] font-bold tracking-wide text-cyan-300">CURRENT TOOL · {currentTool.category || currentTool.suite}</div><span className="text-[9px] text-slate-400">{currentTool.requiresServer ? 'Server-assisted' : currentTool.isLocal ? 'Client-side engine' : 'Tool details'}</span></div>
                  <h2 className="text-base font-bold text-white">{currentTool.name}</h2>
                  <p className="text-xs leading-relaxed text-slate-300 mt-1">{currentTool.description}</p>
                </div>
                <nav className="shrink-0 flex border-b border-slate-800 bg-[#080f1e]" aria-label="Tool information tabs">
                  <button className={tabClass('guide')} onClick={() => setActiveTab('guide')}>▤ Guide</button>
                  <button className={tabClass('specs')} onClick={() => setActiveTab('specs')}>▣ Specs</button>
                  <button className={tabClass('faqs')} onClick={() => setActiveTab('faqs')}>ⓘ FAQs</button>
                </nav>
                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4 bg-[#090e1c]">
                  {activeTab === 'guide' && <>
                    <p className="text-sm leading-relaxed text-slate-200">{currentTool.whatItDoes?.[0] || currentTool.description}</p>
                    <h3 className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">Step-by-step instructions</h3>
                    {(currentTool.howToUse || []).length ? (currentTool.howToUse || []).map((step, index) => <div key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 flex gap-3"><span className="w-6 h-6 shrink-0 rounded-lg bg-cyan-400/15 text-cyan-300 text-xs font-bold flex items-center justify-center">{index + 1}</span><p className="text-sm text-slate-200">{step}</p></div>) : <p className="text-sm text-slate-400">No step-by-step guide is listed for this tool yet.</p>}
                  </>}
                  {activeTab === 'specs' && <div className="space-y-3">
                    <p className="text-sm text-slate-200">{currentTool.description}</p>
                    {currentTool.whatItDoes?.length ? <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider mb-2">Features</h3><ul className="space-y-2">{currentTool.whatItDoes.map((item, index) => <li key={index} className="text-sm text-slate-300 flex gap-2"><span className="text-cyan-400">✦</span>{item}</li>)}</ul></div> : null}
                    {currentTool.howItWorks && <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider mb-1">How it works</h3><p className="text-sm text-slate-300">{currentTool.howItWorks}</p></div>}
                    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3"><h3 className="text-[11px] font-bold text-cyan-300 uppercase mb-1">Processing</h3><p className="text-sm text-slate-300">{currentTool.requiresServer ? 'This tool is marked as server-assisted in the NOVA registry.' : currentTool.isLocal ? 'This tool is marked as browser-local in the NOVA registry.' : 'Processing details are not specified.'}</p></div>
                    {currentTool.privacyInfo && <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase mb-1">Privacy</h3><p className="text-sm text-slate-300">{currentTool.privacyInfo}</p></div>}
                  </div>}
                  {activeTab === 'faqs' && <div className="space-y-3">
                    {currentToolFaqs.length ? currentToolFaqs.map((faq, index) => <details key={index} className="group rounded-xl border border-slate-700 bg-slate-900/70 p-3"><summary className="cursor-pointer text-sm font-semibold text-slate-100">{faq.question}</summary><p className="text-sm text-slate-300 mt-3 leading-relaxed">{faq.answer}</p></details>) : <p className="text-sm text-slate-400">No FAQs are listed for this tool yet.</p>}
                  </div>}
                </div>
                <div className="shrink-0 border-t border-slate-800 bg-[#0a172a] px-3 pt-3 pb-[max(0.8rem,env(safe-area-inset-bottom))]">
                  <button onClick={() => { setChatMode(true); window.setTimeout(() => inputRef.current?.focus(), 60); }} className="w-full rounded-xl bg-cyan-400 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300">Ask about {currentTool.name} or anything else</button>
                </div>
              </>
            )}

            {chatMode && (
              <>
                <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5 bg-[#090e1c] [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,.22)_transparent]">
                  {messages.filter((message) => !(messages.length === 1 && message.role === 'assistant')).map((message) => (
                    <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                      <div className={message.role === 'user' ? 'max-w-[90%] rounded-2xl rounded-br-md bg-gradient-to-br from-violet-600 to-indigo-600 px-3.5 py-3 text-sm leading-relaxed text-white shadow-[0_8px_24px_rgba(79,70,229,0.16)] whitespace-pre-wrap' : `max-w-[96%] rounded-2xl rounded-bl-md border px-3.5 py-3 text-sm leading-relaxed ${message.error ? 'border-rose-500/40 bg-rose-950/30' : 'border-violet-300/[0.12] bg-[#111827]/90 shadow-[0_8px_24px_rgba(0,0,0,0.14)]'}`}>
                        {message.role === 'assistant' && <div className="mb-1.5 flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-300"><Sparkles className="w-3 h-3" /> ASTRA</span><span className="text-[9px] text-slate-500">{timeLabel(message.time)}</span></div>}
                        {message.role === 'user' ? (
                          editingId === message.id ? (
                            <div className="space-y-2">
                              <textarea
                                autoFocus
                                value={editValue}
                                onChange={(event) => setEditValue(event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Escape') setEditingId(null);
                                  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); saveEdit(message); }
                                }}
                                rows={2}
                                aria-label="Edit your message"
                                className="w-full resize-none rounded-lg bg-black/25 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-white/40"
                              />
                              <div className="flex gap-1.5">
                                <button type="button" onClick={() => saveEdit(message)} className="rounded-md bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700">Save and resend</button>
                                <button type="button" onClick={() => setEditingId(null)} className="rounded-md border border-white/30 px-2.5 py-1 text-[11px] font-semibold text-white/90">Cancel</button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-2">
                              <span className="min-w-0 whitespace-pre-wrap">{message.text}</span>
                              {!busy && (
                                <button
                                  type="button"
                                  onClick={() => { setEditingId(message.id); setEditValue(message.text); }}
                                  className="mt-0.5 shrink-0 rounded p-1 text-white/60 hover:bg-white/15 hover:text-white"
                                  aria-label="Edit message"
                                  title="Edit and resend"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          )
                        ) : <RichText text={message.text} />}
                        {message.downloadUrl && message.downloadName && <a href={message.downloadUrl} download={message.downloadName} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300">Download {message.downloadName}</a>}
                        {message.steps && message.steps.length > 0 && (
                          <details className="mt-2 rounded-lg border border-slate-700/70 bg-black/20 px-2 py-1.5">
                            <summary className="cursor-pointer text-[10px] font-semibold text-slate-400">Show steps</summary>
                            <ol className="mt-1.5 space-y-1 pl-3 text-[11px] text-slate-300">{message.steps.map((step, index) => <li key={index} className="list-decimal">{step}</li>)}</ol>
                          </details>
                        )}
                        {message.links && message.links.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{message.links.map((link) => <button key={link.path + link.label} onClick={() => { navigate(link.path); setOpen(false); }} className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300">{link.label}<ChevronRight className="w-3 h-3" /></button>)}</div>}
                        {message.role === 'assistant' && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/60 pt-1.5">
                            <span className="text-[9px] text-slate-500">{message.meta || 'ASTRA'}</span>
                            <div className="flex items-center gap-1">
                              <button onClick={() => copyMessage(message)} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-300" aria-label="Copy response" title="Copy response">{copiedId === message.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}</button>
                              <button onClick={() => downloadAnswer(message)} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-300" aria-label="Download answer as Markdown" title="Download as .md"><Download className="h-3 w-3" /></button>
                              {message.id === messages[messages.length - 1]?.id && message.role === 'assistant' && <button onClick={regenerate} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-300" aria-label={message.error ? 'Retry response' : 'Regenerate response'} title={message.error ? 'Retry' : 'Regenerate'}><RotateCcw className="h-3 w-3" /></button>}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {busy && <div className="flex items-center gap-2 px-2 text-[11px] text-slate-400"><span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />{docBusy ? 'Reading the document…' : 'Thinking…'}</div>}
                  {notice && <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">{notice}</p>}
                </div>

                {messages.length <= 1 && (
                  <div className="shrink-0 border-t border-white/[0.04] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.12),transparent_68%),#090e1c] px-3 pb-3 pt-3">
                    <div className="mb-3 flex items-start gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/20 bg-gradient-to-br from-violet-500/20 to-cyan-400/10 text-cyan-200"><Sparkles className="h-4 w-4" /></div>
                      <div className="min-w-0"><div className="text-sm font-bold tracking-tight text-white">Hello, I’m ASTRA.</div><p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">Your NOVA companion for calculations, documents, code and everyday problem-solving.</p></div>
                    </div>
                    <div className="mb-2 flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,.6)]" /><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Pick a place to start</span></div>
                    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">{starters[mode].slice(0, 4).map((prompt) => <button key={prompt} onClick={() => send(prompt)} className="max-w-[230px] shrink-0 rounded-xl border border-violet-400/20 bg-gradient-to-br from-violet-500/[0.09] to-cyan-400/[0.04] px-3 py-2 text-left text-[10px] leading-relaxed text-slate-200 transition-colors hover:border-cyan-300/40 hover:bg-violet-500/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">{prompt}</button>)}</div>
                  </div>
                )}

                {suggestions.length > 0 && messages.length > 1 && (
                  <div className="shrink-0 px-3 pb-1.5 bg-[#07101f]">
                    <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">Follow up</div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map((prompt) => (
                        <button key={prompt} type="button" onClick={() => send(prompt)} className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-left text-[10px] text-violet-200 hover:bg-violet-500/20">{prompt}</button>
                      ))}
                    </div>
                  </div>
                )}

                <form onSubmit={(event) => { event.preventDefault(); send(); }} className="shrink-0 border-t border-white/[0.07] bg-[#0d1426] p-3 pb-[max(0.8rem,env(safe-area-inset-bottom))]">
                  <div className="flex items-end gap-1.5">
                    <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.txt,.md,.markdown,.csv,.json,.docx,.xlsx" className="hidden" onChange={(event) => { onFile(event.target.files?.[0]); event.target.value = ''; }} />
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={docBusy} className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.025] text-slate-300 transition-colors hover:border-violet-400/30 hover:bg-violet-400/10 disabled:opacity-40" aria-label="Upload document" title="Upload PDF, image, TXT, MD, CSV, JSON, DOCX or XLSX"><Paperclip className="h-4 w-4" /></button>
                    <textarea
                      ref={inputRef}
                      value={input}
                      rows={1}
                      onChange={(event) => setInput(event.target.value)}
                      onInput={(event) => {
                        const element = event.currentTarget;
                        element.style.height = 'auto';
                        element.style.height = Math.min(120, element.scrollHeight) + 'px';
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
                      }}
                      placeholder={placeholders[mode]}
                      className="max-h-[120px] min-h-[42px] min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-white/[0.07] bg-[#080d19] px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-400/15"
                      aria-label="Message ASTRA"
                      aria-keyshortcuts="Enter Shift+Enter"
                    />
                    {busy ? (
                      <button type="button" onClick={stop} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white" aria-label="Stop"><Square className="h-3.5 w-3.5" /></button>
                    ) : (
                      <button type="submit" disabled={!input.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-[0_5px_18px_rgba(99,102,241,0.25)] transition-transform hover:-translate-y-0.5 disabled:opacity-35 disabled:hover:translate-y-0" aria-label="Send message"><Send className="h-4 w-4" /></button>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
                    <span className="text-[9px] text-slate-500">Enter to send <span className="text-slate-700">·</span> Shift + Enter for a new line</span>
                    <span className="shrink-0 text-[9px] text-slate-600">{mode === 'chat' ? 'ASTRA chat' : MODES.find((item) => item.id === mode)?.label}</span>
                  </div>
                </form>
              </>
            )}
            </section>
          </div>
        </>
      )}
    </>
  );
};

export default NovaHelpBot;
