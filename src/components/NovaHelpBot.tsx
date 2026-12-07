import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, MessageCircle, ChevronRight, RotateCcw } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { TOOLS_DATA } from '../data/toolsData';
import { SUITE_LIST } from '../data/suitesData';
import { SUITE_LANDING_PAGES } from '../data/suiteLandingPages';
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

type AreaContext = { title: string; description: string; suite?: string; category?: string; guide?: boolean; workflows?: boolean; links?: { label: string; path: string }[] };\n\nconst AREA_CONTEXTS: Record<string, AreaContext> = {
  '/file-studio': { title: 'File Studio', description: 'File conversion, PDF and document workflows.', suite: 'pdf', links: [{ label: 'Open File Studio', path: '/file-studio' }] },
  '/developer-lab': { title: 'Developer Lab', description: 'Developer utilities, coding helpers and debugging tools.', suite: 'developer', category: 'Developer Tools', links: [{ label: 'Open Developer Lab', path: '/developer-lab' }] },
  '/design-studio': { title: 'Design Studio', description: 'Design, colour, image and visual creation utilities.', suite: 'image', links: [{ label: 'Open Design Studio', path: '/design-studio' }] },
  '/qr-studio': { title: 'QR Studio', description: 'QR creation and related code utilities.', category: 'Generators', links: [{ label: 'Open QR Studio', path: '/qr-studio' }] },
  '/focus': { title: 'Focus', description: 'Focus sessions, timers and study productivity tools.', suite: 'student', category: 'Student & Academic', links: [{ label: 'Open Focus', path: '/focus' }] },
  '/browser-utilities': { title: 'Browser Utilities', description: 'Useful browser-side helpers and web utilities.', links: [{ label: 'Browser Utilities', path: '/browser-utilities' }] },
  '/learning-hub': { title: 'Learning Hub', description: 'Learning guides, walkthroughs and practical tool workflows.', guide: true, links: [{ label: 'Browse Guides', path: '/guides' }] },
  '/guides': { title: 'Learning Guides', description: 'Step-by-step guides for using NOVA tools and workflows.', guide: true, links: [{ label: 'Browse Guides', path: '/guides' }] },
  '/workflows': { title: 'NOVA Flow', description: 'Workflow recipes that connect NOVA tools into step-by-step processes.', workflows: true, links: [{ label: 'Explore NOVA Flow', path: '/workflows' }] },
  '/categories': { title: 'Category Hub', description: 'Browse NOVA tools grouped by what they help you do.', links: [{ label: 'Browse Categories', path: '/categories' }] },
  '/tools': { title: 'Tool Catalogue', description: 'Explore the complete NOVA tool registry.', links: [{ label: 'Browse All Tools', path: '/tools' }] },
};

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

function answerQuery(raw: string, currentTool?: (typeof TOOLS_DATA)[number], currentArea?: AreaContext): ChatMessage {
  const query = raw.trim();
  const q = normalize(query);
  if (currentTool && /\b(this tool|it|this|here|how|use|usage|steps|work|privacy|private|safe|upload|server|data|example|faq|specs|details|features)\b/.test(q)) {
    const asksHow = /how|use|usage|steps/.test(q);
    const asksPrivacy = /privacy|private|safe|upload|server|data/.test(q);
    const asksExample = /example|sample|demo/.test(q);
    const asksFaq = /faq|question/.test(q);
    let detail = currentTool.name + ': ' + currentTool.description;
    if (asksHow && currentTool.howToUse?.length) detail = 'How to use ' + currentTool.name + ':\n' + (currentTool.howToUse || []).map((step, index) => (index + 1) + '. ' + step).join('\n');
    else if (asksPrivacy) detail = currentTool.privacyInfo || (currentTool.isLocal ? currentTool.name + ' is marked as browser-local in NOVA’s tool registry. Check the tool’s on-page privacy notes before submitting sensitive data.' : 'The registry does not provide a specific privacy statement for this tool. Check its privacy notes before entering sensitive information.');
    else if (asksExample && currentTool.example) detail = 'Example for ' + currentTool.name + ':\nInput: ' + currentTool.example.input + '\nOutput: ' + currentTool.example.output + (currentTool.example.note ? '\n' + currentTool.example.note : '');
    else if (asksFaq && currentTool.faqs?.length) detail = currentTool.faqs.map((faq) => 'Q: ' + faq.question + '\nA: ' + faq.answer).join('\n\n');
    else detail = currentTool.name + '\n' + currentTool.description + (currentTool.whatItDoes?.length ? '\n\nWhat it does:\n' + currentTool.whatItDoes.join('\n') : '') + (currentTool.howItWorks ? '\n\nHow it works: ' + currentTool.howItWorks : '');
    return { id: Date.now(), role: 'assistant', text: detail, links: [{ label: 'Open ' + currentTool.name, path: '/tools/' + currentTool.slug }], source: 'Current page context · ' + currentTool.slug };
  }

  if (currentArea && /\\b(this area|this studio|this hub|this flow|here|what can i do|what is this|what does this|overview)\\b/.test(q)) {
    const areaTools = currentArea.workflows
      ? DEFAULT_WORKFLOWS.flatMap((workflow) => workflow.steps.map((step) => TOOLS_DATA.find((tool) => tool.slug === step.toolSlug))).filter((tool): tool is (typeof TOOLS_DATA)[number] => Boolean(tool))
      : TOOLS_DATA.filter((tool) => (currentArea.suite && tool.suite === currentArea.suite) || (currentArea.category && tool.category === currentArea.category));
    const uniqueTools = areaTools.filter((tool, index, all) => all.findIndex((item) => item.slug === tool.slug) === index).slice(0, 6);
    const workflowText = currentArea.workflows ? '\\n\\nAvailable flows: ' + DEFAULT_WORKFLOWS.slice(0, 5).map((workflow) => workflow.title).join(', ') + '.' : '';
    return { id: Date.now(), role: 'assistant', text: currentArea.title + ': ' + currentArea.description + workflowText + (uniqueTools.length ? '\\n\\nRelevant tools: ' + uniqueTools.map((tool) => tool.name).join(', ') : '') + '\\n\\nI can help find a tool, explain its features, or guide you through a workflow.', links: [...(currentArea.links || []), ...uniqueTools.slice(0, 4).map((tool) => ({ label: tool.name, path: '/tools/' + tool.slug }))], source: 'NOVA area context · ' + currentArea.title };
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
  // Context paths include query strings and hashes; resolve the tool from pathname only.
  const toolPath = currentPath.split(/[?#]/, 1)[0];
  const currentTool = toolPath.startsWith('/tools/') ? TOOLS_DATA.find((tool) => tool.slug === toolPath.slice('/tools/'.length)) : undefined;
  const suiteArea = SUITE_LANDING_PAGES.find((page) => page.path === toolPath);
  const currentArea: AreaContext | undefined = !currentTool ? AREA_CONTEXTS[toolPath] || (suiteArea ? { title: suiteArea.name, description: suiteArea.description, suite: suiteArea.suite } : undefined) || (
    toolPath.startsWith('/calculators') ? { title: 'Calculators Hub', description: 'Calculation tools for everyday, academic and technical tasks.', category: 'Calculators' } :
    toolPath.startsWith('/converters') ? { title: 'Converters Hub', description: 'Convert values, units, formats and data with NOVA tools.', category: 'Converters' } :
    toolPath.startsWith('/generators') ? { title: 'Generators Hub', description: 'Create useful outputs with NOVA generator tools.', category: 'Generators' } :
    toolPath.startsWith('/developer-tools') ? { title: 'Developer Tools Hub', description: 'Utilities for coding, data formatting and web development.', category: 'Developer Tools' } :
    toolPath.startsWith('/text-tools') ? { title: 'Text Tools Hub', description: 'Clean, compare, transform and format text.', category: 'Text Tools' } :
    undefined
  ) : undefined;
  const [open, setOpen] = useState(false);
  const [chatMode, setChatMode] = useState(!currentTool);
  const [activeTab, setActiveTab] = useState<'guide' | 'specs' | 'faqs'>('guide');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 1, role: 'assistant', text: currentTool ? 'I’m viewing ' + currentTool.name + ' with you. Ask me about this tool or anything else in NOVA.' : currentArea ? 'You’re in ' + currentArea.title + '. ' + currentArea.description + ' Ask about this area or anything else in NOVA.' : 'Hey! I’m NOVA Guide. Ask about any tool, guide, workflow or website feature. I search NOVA’s bundled data locally—no external AI API.', source: currentTool ? 'NOVA Guide · Tool context' : currentArea ? 'NOVA Guide · ' + currentArea.title : 'NOVA Guide' }]);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toolCount = useMemo(() => TOOLS_DATA.length, []);

  // Suggest real tools from the registry, ranked by what the visitor is typing
  // or by the current tool's related/category metadata. Never show generic prompt chips.
  const suggestedTools = useMemo(() => {
    const query = input.trim();
    if (query) {
      return TOOLS_DATA
        .map((tool) => ({
          tool,
          score: scoreText(query, [tool.name, tool.description, tool.category, tool.suite, ...(tool.keywords || [])].join(' ')),
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
        .slice(0, 4)
        .map((item) => item.tool);
    }
    if (currentTool) {
      const related = (currentTool.relatedSlugs || [])
        .map((slug) => TOOLS_DATA.find((tool) => tool.slug === slug))
        .filter((tool): tool is (typeof TOOLS_DATA)[number] => Boolean(tool));
      const sameCategory = TOOLS_DATA.filter((tool) =>
        tool.slug !== currentTool.slug && tool.category === currentTool.category
      );
      return [...related, ...sameCategory.filter((tool) => !related.some((item) => item.slug === tool.slug))]
        .slice(0, 4);
    }
    if (currentArea?.workflows) {
      const workflowToolSlugs = DEFAULT_WORKFLOWS.flatMap((workflow) => workflow.steps.map((step) => step.toolSlug));
      return workflowToolSlugs.map((slug) => TOOLS_DATA.find((tool) => tool.slug === slug)).filter((tool): tool is (typeof TOOLS_DATA)[number] => Boolean(tool)).filter((tool, index, all) => all.findIndex((item) => item.slug === tool.slug) === index).slice(0, 4);
    }
    if (currentArea?.guide) {
      const guideToolSlugs = GUIDES.flatMap((guide) => guide.relatedLinks.map((link) => link.path.split('/tools/')[1]).filter(Boolean));
      const guideTools = guideToolSlugs.map((slug) => TOOLS_DATA.find((tool) => tool.slug === slug)).filter((tool): tool is (typeof TOOLS_DATA)[number] => Boolean(tool));
      return [...guideTools, ...TOOLS_DATA.filter((tool) => tool.category === 'Student & Academic')].filter((tool, index, all) => all.findIndex((item) => item.slug === tool.slug) === index).slice(0, 4);
    }
    if (currentArea?.suite || currentArea?.category) {
      const scoped = TOOLS_DATA.filter((tool) => (currentArea.suite && tool.suite === currentArea.suite) || (currentArea.category && tool.category === currentArea.category));
      return scoped.slice(0, 4);
    }
    return TOOLS_DATA.slice(0, 4);
  }, [input, currentTool?.slug]);


  useEffect(() => {
    if (open && chatMode) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [open, chatMode, messages]);

  useEffect(() => {
    setChatMode(!currentTool);
    setActiveTab('guide');
  }, [currentTool?.slug]);

  const send = (value = input) => {
    const question = value.trim();
    if (!question || busy) return;
    setChatMode(true);
    setMessages((current) => [...current, { id: Date.now(), role: 'user', text: question }]);
    setInput('');
    setBusy(true);
    window.setTimeout(() => {
      setMessages((current) => [...current, answerQuery(question, currentTool, currentArea)]);
      setBusy(false);
    }, 120);
  };
  const reset = () => setMessages([{ id: Date.now(), role: 'assistant', text: currentTool ? 'Chat cleared. I’m still viewing ' + currentTool.name + '. Ask about its features, usage, privacy or FAQs.' : 'Chat cleared. What would you like to know about NOVA?', source: 'NOVA Guide' }]);

  const tabClass = (tab: 'guide' | 'specs' | 'faqs') => 'flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ' + (activeTab === tab ? 'border-cyan-400 text-cyan-300 bg-cyan-400/5' : 'border-transparent text-slate-400 hover:text-slate-200');

  return (
    <>
      {!open && <button onClick={() => { setOpen(true); setChatMode(!currentTool); }} className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-3 sm:bottom-6 sm:right-6 z-[90] group flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-4 py-3 text-white shadow-[0_8px_30px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500" aria-label="Open NOVA Guide">
        <MessageCircle className="w-5 h-5" /><span className="text-sm font-bold hidden sm:inline">Ask NOVA</span><span className="w-2 h-2 rounded-full bg-emerald-300 ring-2 ring-white/20" />
      </button>}

      {open && <div className="pointer-events-none fixed z-[110] bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-3 w-[calc(100vw-1.5rem)] max-w-[400px] sm:top-4 sm:bottom-4 sm:right-4 sm:w-[min(460px,calc(100vw-2rem))]">
        <section className="pointer-events-auto w-full h-[min(68dvh,600px)] min-h-[340px] sm:h-full sm:max-h-[860px] overflow-hidden rounded-3xl border border-slate-700/80 bg-[#07101f] shadow-[0_24px_80px_rgba(2,6,23,0.65)] flex flex-col text-slate-100" aria-label="NOVA Guide assistant" role="dialog" aria-modal="false">
          <header className="shrink-0 px-4 pt-3 sm:pt-[max(0.8rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700 text-white flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center"><Bot className="w-5 h-5" /></div>
              <div className="min-w-0"><div className="font-bold text-sm">NOVA Guide</div><div className="text-[10px] text-white/80">{toolCount} tools · local website knowledge</div></div>
            </div>
            <div className="flex items-center gap-1">
              {chatMode && currentTool && <button onClick={() => setChatMode(false)} className="px-2.5 py-2 rounded-xl text-xs font-semibold hover:bg-white/15">Tool guide</button>}
              {chatMode && <button onClick={reset} className="p-2 rounded-xl hover:bg-white/15" aria-label="Clear chat" title="Clear chat"><RotateCcw className="w-4 h-4" /></button>}
              <button onClick={() => setOpen(false)} className="p-2 rounded-xl hover:bg-white/15" aria-label="Close NOVA Guide"><X className="w-5 h-5" /></button>
            </div>
          </header>

          {currentTool && !chatMode && <>
            <div className="shrink-0 px-4 py-3 border-b border-slate-800 bg-[#0a172a]">
              <div className="flex items-center justify-between gap-2 mb-1"><div className="text-[10px] font-bold tracking-wide text-cyan-300">CURRENT TOOL · {currentTool.category || currentTool.suite}</div><span className="text-[9px] text-slate-400">{currentTool.requiresServer ? 'Server-assisted' : currentTool.isLocal ? '100% Client-Side Engine' : 'Tool details'}</span></div>
              <h2 className="text-base font-bold text-white">{currentTool.name}</h2>
              <p className="text-xs leading-relaxed text-slate-300 mt-1">{currentTool.description}</p>
            </div>
            <nav className="shrink-0 flex border-b border-slate-800 bg-[#080f1e]" aria-label="Tool information tabs">
              <button className={tabClass('guide')} onClick={() => setActiveTab('guide')}><span>▤</span> Guide</button>
              <button className={tabClass('specs')} onClick={() => setActiveTab('specs')}><span>▣</span> Specs</button>
              <button className={tabClass('faqs')} onClick={() => setActiveTab('faqs')}><span>ⓘ</span> FAQs</button>
            </nav>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4 bg-[#07101f]">
              {activeTab === 'guide' && <>
                <p className="text-sm leading-relaxed text-slate-200">{currentTool.whatItDoes?.[0] || currentTool.description}</p>
                <h3 className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">Step-by-step instructions</h3>
                {(currentTool.howToUse || []).length ? (currentTool.howToUse || []).map((step, index) => <div key={index} className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 flex gap-3"><span className="w-6 h-6 shrink-0 rounded-lg bg-cyan-400/15 text-cyan-300 text-xs font-bold flex items-center justify-center">{index + 1}</span><p className="text-sm text-slate-200">{step}</p></div>) : <p className="text-sm text-slate-400">A step-by-step guide is not listed for this tool yet. You can ask NOVA Guide for the available details.</p>}
              </>}
              {activeTab === 'specs' && <div className="space-y-3">
                <p className="text-sm text-slate-200">{currentTool.description}</p>
                {currentTool.whatItDoes?.length ? <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider mb-2">Features</h3><ul className="space-y-2">{currentTool.whatItDoes.map((item, index) => <li key={index} className="text-sm text-slate-300 flex gap-2"><span className="text-cyan-400">✦</span>{item}</li>)}</ul></div> : null}
                {currentTool.howItWorks && <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider mb-1">How it works</h3><p className="text-sm text-slate-300">{currentTool.howItWorks}</p></div>}
                <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3"><h3 className="text-[11px] font-bold text-cyan-300 uppercase mb-1">Processing</h3><p className="text-sm text-slate-300">{currentTool.requiresServer ? 'This tool is marked as server-assisted in the NOVA registry.' : currentTool.isLocal ? 'This tool is marked as browser-local in the NOVA registry.' : 'Processing details are not specified in the NOVA registry.'}</p></div>
                {currentTool.privacyInfo && <div><h3 className="text-[11px] font-bold text-cyan-300 uppercase mb-1">Privacy</h3><p className="text-sm text-slate-300">{currentTool.privacyInfo}</p></div>}
                {currentTool.example && <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3"><h3 className="text-[11px] font-bold text-cyan-300 uppercase mb-2">Example</h3><p className="text-xs text-slate-400">Input</p><p className="text-sm text-slate-200 whitespace-pre-wrap">{currentTool.example.input}</p><p className="text-xs text-slate-400 mt-2">Output</p><p className="text-sm text-slate-200 whitespace-pre-wrap">{currentTool.example.output}</p></div>}
              </div>}
              {activeTab === 'faqs' && <div className="space-y-3">
                {(currentTool.faqs || []).length ? (currentTool.faqs || []).map((faq, index) => <details key={index} className="group rounded-xl border border-slate-700 bg-slate-900/70 p-3"><summary className="cursor-pointer text-sm font-semibold text-slate-100">{faq.question}</summary><p className="text-sm text-slate-300 mt-3 leading-relaxed">{faq.answer}</p></details>) : <p className="text-sm text-slate-400">No FAQs are listed for this tool yet. Ask a question below and NOVA will search its available website knowledge.</p>}
              </div>}
            </div>
            <div className="shrink-0 border-t border-slate-800 bg-[#0a172a] px-3 pt-3 pb-[max(0.8rem,env(safe-area-inset-bottom))] space-y-2">
              <form onSubmit={(event) => { event.preventDefault(); setChatMode(true); send(); }} className="flex items-center gap-2">
                <input ref={inputRef} value={input} onFocus={() => { setChatMode(true); window.setTimeout(() => inputRef.current?.focus(), 80); }} onChange={(event) => setInput(event.target.value)} placeholder={'Ask about ' + currentTool.name + '…'} className="min-w-0 flex-1 rounded-xl bg-slate-900 px-3.5 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-400/40 text-white placeholder:text-slate-500" aria-label={'Ask about ' + currentTool.name} />
                <button type="submit" disabled={!input.trim() || busy} className="w-11 h-11 shrink-0 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center hover:bg-cyan-300 disabled:opacity-40" aria-label="Send message"><Send className="w-4 h-4" /></button>
              </form>
              <div className="flex items-center justify-between gap-3">
                <button onClick={() => navigate('/tools')} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">⌘ Explore {currentTool.category || 'Tools'}</button>
                <button onClick={() => { setChatMode(true); window.setTimeout(() => inputRef.current?.focus(), 60); }} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">Open full chat <ChevronRight className="inline w-3 h-3" /></button>
              </div>
            </div>
          </>}

          {chatMode && <>
            <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-[#07101f]">
              {messages.map((message) => <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={message.role === 'user' ? 'max-w-[90%] rounded-2xl rounded-br-md bg-indigo-600 text-white px-3.5 py-3 text-sm whitespace-pre-wrap' : 'max-w-[96%] rounded-2xl rounded-bl-md border border-slate-700 bg-slate-900/90 text-slate-100 px-3.5 py-3 text-sm whitespace-pre-wrap'}>
                  {message.role === 'assistant' && <div className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-300 mb-2"><Sparkles className="w-3 h-3" /> NOVA GUIDE</div>}
                  {message.text}
                  {message.links && message.links.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{message.links.map((link) => <button key={link.path + link.label} onClick={() => { navigate(link.path); setOpen(false); }} className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300">{link.label}<ChevronRight className="w-3 h-3" /></button>)}</div>}
                  {message.source && <div className="mt-2 pt-2 border-t border-slate-700 text-[10px] text-slate-400">Source: {message.source}</div>}
                </div>
              </div>)}
              {busy && <div className="text-xs text-slate-400 px-3 py-2">Checking NOVA’s website knowledge…</div>}
            </div>
            {messages.length <= 1 && suggestedTools.length > 0 && <div className="shrink-0 px-3 pb-2 bg-[#07101f]">
              <div className="text-[10px] font-semibold tracking-wide uppercase text-slate-500 mb-1.5">{input.trim() ? 'Matching tools' : currentTool ? 'Related tools' : 'Explore tools'}</div>
              <div className="flex flex-wrap gap-1.5">{suggestedTools.map((tool) => <button key={tool.slug} onClick={() => { navigate('/tools/' + tool.slug); setOpen(false); }} className="text-[10px] px-2.5 py-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/5 text-cyan-200 hover:bg-cyan-500/15">{tool.name}</button>)}</div>
            </div>}
            <form onSubmit={(event) => { event.preventDefault(); send(); }} className="shrink-0 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-800 bg-[#0a172a] flex items-center gap-2">
              <input ref={inputRef} value={input} onFocus={() => setChatMode(true)} onChange={(event) => setInput(event.target.value)} placeholder={currentTool ? 'Ask about ' + currentTool.name + '…' : currentArea ? 'Ask about ' + currentArea.title + '…' : 'Ask anything about NOVA…'} className="min-w-0 flex-1 rounded-xl bg-slate-900 px-3.5 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-400/40 text-white placeholder:text-slate-500" aria-label="Ask NOVA Guide" />
              <button type="submit" disabled={!input.trim() || busy} className="w-11 h-11 shrink-0 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center hover:bg-cyan-300 disabled:opacity-40" aria-label="Send message"><Send className="w-4 h-4" /></button>
            </form>
            <div className="shrink-0 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] text-center text-[9px] text-slate-500 bg-[#0a172a]">Answers are retrieved from NOVA’s bundled data, not generated by a cloud AI model.</div>
          </>}
        </section>
      </div>}
    </>
  );
};

export default NovaHelpBot;
