import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, MessageCircle, ChevronRight, RotateCcw } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { TOOLS_DATA } from '../data/toolsData';
import { SUITE_LIST } from '../data/suitesData';
import { GUIDES } from '../data/guidesData';
import { DEFAULT_WORKFLOWS } from '../data/workflowsData';

type ChatMessage = { id: number; role: 'user' | 'assistant'; text: string; links?: { label: string; path: string }[]; source?: string };

const SITE_FACTS = [
  { terms: ['favorite', 'favourite', 'pin', 'bookmark'], text: 'You can save tools to Favorites and reach them from the Favorites page. NOVA also has a Recently Used page and a homepage Quick Access area for pinned favourites.', links: [{ label: 'Open Favorites', path: '/favorites' }, { label: 'Recently Used', path: '/recent' }] },
  { terms: ['workspace', 'dashboard', 'personalize', 'widget'], text: 'NOVA includes a personal Dashboard and Workspace. The workspace supports saved collections, workflows, snippets and configurable widgets.', links: [{ label: 'Open Dashboard', path: '/dashboard' }, { label: 'Open Workspace', path: '/workspace' }] },
  { terms: ['workflow', 'pipeline', 'automation'], text: 'NOVA has workflow recipes that combine existing tools into step-by-step processes. Choose a workflow to see its tools and sequence.', links: [{ label: 'Explore Workflows', path: '/workflows' }] },
  { terms: ['guide', 'tutorial', 'learn', 'how to'], text: 'The Learning Guides explain practical workflows, with steps and links to the relevant NOVA tools.', links: [{ label: 'Browse Guides', path: '/guides' }, { label: 'Learning Hub', path: '/learning-hub' }] },
  { terms: ['privacy', 'upload', 'server', 'local', 'offline', 'data safe'], text: 'Many NOVA tools process files and inputs locally in your browser. The exact handling depends on the tool, so open its details and check the Privacy section before using sensitive information.', links: [{ label: 'Privacy Policy', path: '/privacy' }, { label: 'Browse Tools', path: '/tools' }] },
  { terms: ['theme', 'dark mode', 'light mode', 'setting'], text: 'You can adjust NOVA preferences in Settings, including theme and other workspace options.', links: [{ label: 'Open Settings', path: '/settings' }] },
  { terms: ['contact', 'support', 'feedback', 'report'], text: 'You can use NOVA’s Contact page to send feedback or report a website issue.', links: [{ label: 'Contact NOVA', path: '/contact' }] },
  { terms: ['about', 'who made', 'website', 'nova tools'], text: 'NOVA Tools is a browser-based collection of utilities, tool suites, studios and workflows. Use the tool catalogue or ask me for a specific task and I’ll look up matching tools from the live registry bundled with this site.', links: [{ label: 'About NOVA', path: '/about' }, { label: 'Explore all tools', path: '/tools' }] },
  { terms: ['image studio', 'pdf studio', 'file studio', 'developer lab', 'design studio', 'qr studio', 'focus', 'browser utilities'], text: 'NOVA includes dedicated workspaces and studios for files, development, design, QR creation, focus and browser utilities. Open the relevant area from the navigation to explore its features.', links: [{ label: 'File Studio', path: '/file-studio' }, { label: 'Developer Lab', path: '/developer-lab' }, { label: 'Design Studio', path: '/design-studio' }, { label: 'QR Studio', path: '/qr-studio' }, { label: 'Focus', path: '/focus' }] },
];

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tokens = (value: string) => normalize(value).split(/\s+/).filter((word) => word.length > 1);
const scoreText = (query: string, haystack: string) => {
  const q = normalize(query);
  const h = normalize(haystack);
  if (!q || !h) return 0;
  let score = h.includes(q) ? 8 : 0;
  for (const word of tokens(query)) if (h.includes(word)) score += word.length > 5 ? 2 : 1;
  return score;
};

function answerQuery(raw: string, currentTool?: (typeof TOOLS_DATA)[number]): ChatMessage {
  const query = raw.trim();
  const q = normalize(query);
  if (currentTool && /\b(this tool|it|this|here|how|use|usage|steps|work|privacy|private|safe|upload|server|data|example|faq|specs|details|features)\b/.test(q)) {
    const asksHow = /how|use|usage|steps/.test(q);
    const asksPrivacy = /privacy|private|safe|upload|server|data/.test(q);
    const asksExample = /example|sample|demo/.test(q);
    const asksFaq = /faq|question/.test(q);
    let detail = currentTool.name + ': ' + currentTool.description;
    if (asksHow && currentTool.howToUse?.length) detail = 'How to use ' + currentTool.name + ':\n' + currentTool.howToUse.map((step, index) => (index + 1) + '. ' + step).join('\n');
    else if (asksPrivacy) detail = currentTool.privacyInfo || (currentTool.isLocal ? currentTool.name + ' is marked as browser-local in NOVA’s tool registry. Check the tool’s on-page privacy notes before submitting sensitive data.' : 'The registry does not provide a specific privacy statement for this tool. Check its privacy notes before entering sensitive information.');
    else if (asksExample && currentTool.example) detail = 'Example for ' + currentTool.name + ':\nInput: ' + currentTool.example.input + '\nOutput: ' + currentTool.example.output + (currentTool.example.note ? '\n' + currentTool.example.note : '');
    else if (asksFaq && currentTool.faqs?.length) detail = currentTool.faqs.map((faq) => 'Q: ' + faq.question + '\nA: ' + faq.answer).join('\n\n');
    else detail = currentTool.name + '\n' + currentTool.description + (currentTool.whatItDoes?.length ? '\n\nWhat it does:\n' + currentTool.whatItDoes.join('\n') : '') + (currentTool.howItWorks ? '\n\nHow it works: ' + currentTool.howItWorks : '');
    return { id: Date.now(), role: 'assistant', text: detail, links: [{ label: 'Open ' + currentTool.name, path: '/tools/' + currentTool.slug }], source: 'Current page context · ' + currentTool.slug };
  }

  const allFaqs = TOOLS_DATA.flatMap((tool) => (tool.faqs || []).map((faq) => ({ ...faq, tool })));
  const faqMatches = allFaqs.map((faq) => ({ ...faq, score: scoreText(query, faq.question + ' ' + faq.answer + ' ' + faq.tool.name + ' ' + faq.tool.keywords.join(' ')) })).sort((a, b) => b.score - a.score);
  if (faqMatches[0]?.score >= 7) {
    const match = faqMatches[0];
    return { id: Date.now(), role: 'assistant', text: match.answer, links: [{ label: 'Open ' + match.tool.name, path: '/tools/' + match.tool.slug }], source: 'Tool FAQ · ' + match.tool.name };
  }

  const toolMatches = TOOLS_DATA.map((tool) => {
    const searchable = [tool.name, tool.slug, tool.description, tool.category, tool.suite, ...(tool.keywords || []), ...(tool.whatItDoes || [])].join(' ');
    return { tool, score: scoreText(query, searchable) + (q.includes(normalize(tool.name)) ? 8 : 0) };
  }).sort((a, b) => b.score - a.score);
  const best = toolMatches.filter((item) => item.score >= 3).slice(0, 4);

  if (best.length && (best[0].score >= 5 || best.length > 1)) {
    const exact = best[0].tool;
    const asksHow = /how|use|steps|work|does it work|instructions/.test(q);
    const asksPrivacy = /privacy|private|safe|upload|server|data/.test(q);
    const asksExample = /example|sample|demo/.test(q);
    let text = '';
    if (asksHow && exact.howToUse?.length) text = 'Here’s how to use ' + exact.name + ':\n' + exact.howToUse.map((step, index) => (index + 1) + '. ' + step).join('\n');
    else if (asksPrivacy && exact.privacyInfo) text = exact.privacyInfo;
    else if (asksExample && exact.example) text = 'Example for ' + exact.name + ':\nInput: ' + exact.example.input + '\nOutput: ' + exact.example.output + (exact.example.note ? '\n' + exact.example.note : '');
    else text = exact.name + ': ' + exact.description + (exact.whatItDoes?.[0] ? '\n\n' + exact.whatItDoes[0] : '') + (exact.howItWorks ? '\n\nHow it works: ' + exact.howItWorks : '');
    const related = (exact.relatedSlugs || []).map((slug) => TOOLS_DATA.find((tool) => tool.slug === slug)).filter(Boolean).slice(0, 3);
    return { id: Date.now(), role: 'assistant', text, links: [{ label: 'Open ' + exact.name, path: '/tools/' + exact.slug }, ...related.map((tool) => ({ label: tool!.name, path: '/tools/' + tool!.slug }))], source: 'Tool registry · ' + exact.slug };
  }

  const factMatches = SITE_FACTS.map((fact) => ({ ...fact, score: fact.terms.reduce((total, term) => total + scoreText(query, term), 0) })).sort((a, b) => b.score - a.score);
  if (factMatches[0]?.score >= 2) return { id: Date.now(), role: 'assistant', text: factMatches[0].text, links: factMatches[0].links, source: 'NOVA website knowledge' };

  const suiteMatches = SUITE_LIST.map((suite) => ({ suite, score: scoreText(query, suite.name + ' ' + suite.description + ' ' + suite.id) })).sort((a, b) => b.score - a.score);
  if (suiteMatches[0]?.score >= 3) {
    const suite = suiteMatches[0].suite;
    const suiteTools = TOOLS_DATA.filter((tool) => tool.suite === suite.id).slice(0, 5);
    return { id: Date.now(), role: 'assistant', text: suite.name + ': ' + suite.description + '\n\nSome tools in this suite: ' + suiteTools.map((tool) => tool.name).join(', ') + '.', links: suiteTools.map((tool) => ({ label: tool.name, path: '/tools/' + tool.slug })), source: 'Suite registry · ' + suite.id };
  }

  const guideMatches = GUIDES.map((guide) => ({ guide, score: scoreText(query, guide.title + ' ' + guide.description + ' ' + guide.category) })).sort((a, b) => b.score - a.score);
  if (guideMatches[0]?.score >= 4) {
    const guide = guideMatches[0].guide;
    return { id: Date.now(), role: 'assistant', text: guide.title + '\n' + guide.description + '\n\n' + guide.sections.slice(0, 2).map((section) => section.heading + ': ' + section.paragraphs[0]).join('\n\n'), links: [{ label: 'Read guide', path: '/guides/' + guide.slug }, ...guide.relatedLinks.slice(0, 2)], source: 'Learning guide · ' + guide.slug };
  }

  const workflowMatches = DEFAULT_WORKFLOWS.map((workflow) => ({ workflow, score: scoreText(query, workflow.title + ' ' + workflow.description + ' ' + workflow.steps.map((step) => step.name + ' ' + step.description).join(' ')) })).sort((a, b) => b.score - a.score);
  if (workflowMatches[0]?.score >= 4) {
    const workflow = workflowMatches[0].workflow;
    return { id: Date.now(), role: 'assistant', text: workflow.title + ': ' + workflow.description + '\n\nSteps: ' + workflow.steps.map((step, index) => (index + 1) + '. ' + step.name + ' — ' + step.description).join('\n'), links: workflow.steps.map((step) => ({ label: step.name, path: '/tools/' + step.toolSlug })), source: 'Workflow registry · ' + workflow.id };
  }

  const suggestions = toolMatches.filter((item) => item.score > 0).slice(0, 3);
  return {
    id: Date.now(), role: 'assistant',
    text: 'I couldn’t find a reliable match in NOVA’s bundled website knowledge for that question. Try a tool name, task, category, privacy question, workflow or guide topic. I won’t invent an answer when the site data doesn’t support it.',
    links: [{ label: 'Browse all tools', path: '/tools' }, { label: 'Browse categories', path: '/categories' }, ...suggestions.map(({ tool }) => ({ label: tool.name, path: '/tools/' + tool.slug }))],
    source: 'No confident knowledge match',
  };
}

export const NovaHelpBot: React.FC = () => {
  const { navigate, currentPath } = useNova();
  const currentTool = currentPath.startsWith('/tools/') ? TOOLS_DATA.find((tool) => tool.slug === currentPath.slice('/tools/'.length)) : undefined;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 1, role: 'assistant', text: currentTool ? 'I’m viewing ' + currentTool.name + ' with you. I’ve loaded its description, usage steps, specifications, examples, privacy notes and FAQs where available. Ask me anything about this tool or the rest of NOVA.' : 'Hey! I’m NOVA Guide. Ask me what a tool does, how to use it, how it works, what happens to your data, or where to find a website feature. I search NOVA’s bundled tool, guide and workflow data locally—no external AI API.', source: 'NOVA Guide' }]);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toolCount = useMemo(() => TOOLS_DATA.length, []);

  useEffect(() => { if (open) { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); inputRef.current?.focus(); } }, [open, messages]);
  const send = (value = input) => {
    const question = value.trim();
    if (!question || busy) return;
    setMessages((current) => [...current, { id: Date.now(), role: 'user', text: question }]);
    setInput('');
    setBusy(true);
    window.setTimeout(() => {
      setMessages((current) => [...current, answerQuery(question, currentTool)]);
      setBusy(false);
    }, 120);
  };
  const reset = () => setMessages([{ id: Date.now(), role: 'assistant', text: currentTool ? 'Chat cleared. I’m still viewing ' + currentTool.name + '. Ask about its features, usage, privacy or FAQs.' : 'Chat cleared. What would you like to know about NOVA?', source: 'NOVA Guide' }]);

  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-3 sm:bottom-6 sm:right-6 z-[90] flex flex-col items-end gap-3">
      {open && (
        <section className="w-[calc(100vw-2rem)] max-w-[390px] h-[min(58dvh,520px)] min-h-[300px] max-h-[calc(100dvh-8.5rem)] sm:h-[min(70dvh,620px)] sm:min-h-[420px] sm:max-h-[calc(100dvh-7rem)] overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1528] shadow-[0_24px_80px_rgba(2,6,23,0.35)] flex flex-col" aria-label="NOVA Guide chat" role="dialog" aria-modal="false">
          <header className="px-4 py-3.5 bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center"><Bot className="w-5 h-5" /></div>
              <div className="min-w-0"><div className="font-bold text-sm">NOVA Guide</div><div className="text-[10px] text-white/80">{toolCount} tools · local website knowledge</div></div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={reset} className="p-2 rounded-xl hover:bg-white/15" aria-label="Clear chat" title="Clear chat"><RotateCcw className="w-4 h-4" /></button>
              <button onClick={() => setOpen(false)} className="p-2 rounded-xl hover:bg-white/15" aria-label="Close NOVA Guide"><X className="w-4 h-4" /></button>
            </div>
          </header>
          {currentTool && <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-800 bg-indigo-50/80 dark:bg-indigo-950/30 max-h-40 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 mb-1"><div className="text-[11px] font-bold text-indigo-700 dark:text-cyan-300">CURRENT TOOL · {currentTool.category || currentTool.suite}</div><span className="text-[9px] text-slate-500 dark:text-slate-400">{currentTool.requiresServer ? 'Server-assisted' : currentTool.isLocal ? 'Browser-local' : 'Tool details'}</span></div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{currentTool.name}</div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 mt-1">{currentTool.description}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button onClick={() => send('Explain how to use this tool')} className="text-[10px] rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 px-2 py-1 text-indigo-700 dark:text-cyan-300">How to use</button>
              <button onClick={() => send('Show specifications and features of this tool')} className="text-[10px] rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 px-2 py-1 text-indigo-700 dark:text-cyan-300">Specs & features</button>
              <button onClick={() => send('Show FAQs about this tool')} className="text-[10px] rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 px-2 py-1 text-indigo-700 dark:text-cyan-300">FAQs ({currentTool.faqs?.length || 0})</button>
            </div>
          </div>}
          <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50 dark:bg-[#080F20]">
            {messages.map((message) => (
              <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={message.role === 'user' ? 'max-w-[88%] rounded-2xl rounded-br-md bg-indigo-600 text-white px-3.5 py-2.5 text-[13px] whitespace-pre-wrap shadow-sm' : 'max-w-[94%] rounded-2xl rounded-bl-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3.5 py-3 text-[13px] whitespace-pre-wrap shadow-sm'}>
                  {message.role === 'assistant' && <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 dark:text-cyan-400 mb-2"><Sparkles className="w-3 h-3" /> NOVA GUIDE</div>}
                  {message.text}
                  {message.links && message.links.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{message.links.map((link) => <button key={link.path + link.label} onClick={() => { navigate(link.path); setOpen(false); }} className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-cyan-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20">{link.label}<ChevronRight className="w-3 h-3" /></button>)}</div>}
                  {message.source && <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">Source: {message.source}</div>}
                </div>
              </div>
            ))}
            {busy && <div className="text-xs text-slate-500 dark:text-slate-400 px-3 py-2">Checking NOVA’s website knowledge…</div>}
          </div>
          {messages.length <= 1 && <div className="px-3 pb-2 flex flex-wrap gap-1.5 bg-slate-50 dark:bg-[#080F20]">{['Find a PDF tool', 'How does privacy work?', 'Show developer tools', 'How do I use Calculator?'].map((prompt) => <button key={prompt} onClick={() => send(prompt)} className="text-[10px] px-2.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400">{prompt}</button>)}</div>}
          <form onSubmit={(event) => { event.preventDefault(); send(); }} className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] flex items-center gap-2">
            <input ref={inputRef} value={input} onChange={(event) => setInput(event.target.value)} placeholder={currentTool ? 'Ask about ' + currentTool.name + '…' : 'Ask anything about NOVA…'} className="min-w-0 flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/50 text-slate-900 dark:text-white placeholder:text-slate-500" aria-label="Ask NOVA Guide" />
            <button type="submit" disabled={!input.trim() || busy} className="w-11 h-11 shrink-0 rounded-xl bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-500 disabled:opacity-40" aria-label="Send message"><Send className="w-4 h-4" /></button>
          </form>
          <div className="px-3 pb-2 text-center text-[9px] text-slate-400 bg-white dark:bg-[#0D1528]">Answers are retrieved from NOVA’s bundled data, not generated by a cloud AI model.</div>
        </section>
      )}
      <button onClick={() => setOpen((value) => !value)} className="group flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-4 py-3 text-white shadow-[0_8px_30px_rgba(79,70,229,0.4)] hover:shadow-[0_10px_36px_rgba(6,182,212,0.45)] hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500" aria-label={open ? 'Close NOVA Guide' : 'Open NOVA Guide'}>
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
        <span className="text-sm font-bold hidden sm:inline">{open ? 'Close' : 'Ask NOVA'}</span>
        {!open && <span className="w-2 h-2 rounded-full bg-emerald-300 ring-2 ring-white/20" />}
      </button>
    </div>
  );
};

export default NovaHelpBot;
