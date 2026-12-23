import React, { useState } from 'react';
import {
  Mail, ShieldCheck, FileText, Info, AlertTriangle, Lock, Database,
  Copy, ExternalLink, Sparkles, ArrowRight, CheckCircle2, Calculator,
  Image, Code2, Type, GraduationCap, Globe, Palette, Wrench, BookOpen,
  Cookie, ChevronRight, Clock, Hash
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../utils/clipboard';
import { SUITE_LIST } from '../data/suitesData';
import { TOOL_CATALOG as TOOLS_DATA } from '../data/toolCatalog.generated';

interface StaticPageProps {
  onNavigate: (path: string) => void;
}

const UPDATED = 'December 14, 2026';
const EMAIL = 'exe.arpan45@gmail.com';
const SITE = 'https://nova-tools-dun.vercel.app/';

const pageClass = 'max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10 animate-page-enter';
const headingClass = 'text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white';
const bodyClass = 'text-sm leading-7 text-slate-600 dark:text-slate-300';
const cardClass = 'rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/50 p-4 sm:p-5 shadow-sm';

const PageHero: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  readTime?: string;
}> = ({ eyebrow, title, subtitle, icon, readTime }) => (
  <header className="relative overflow-hidden rounded-3xl border border-violet-200/70 dark:border-violet-500/20 bg-gradient-to-br from-white via-violet-50/70 to-cyan-50/70 dark:from-[#10182b] dark:via-[#15142c] dark:to-[#0b1b2a] p-6 sm:p-9 shadow-lg shadow-violet-950/5 dark:shadow-black/20">
    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
    <div className="relative flex items-start gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">{icon}</div>
      <div className="min-w-0 space-y-2">
        <div className="flex items-center gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">{eyebrow}</p>
          {readTime && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Clock className="w-3 h-3 text-cyan-500" />
              {readTime}
            </span>
          )}
        </div>
        <h1 className={headingClass}>{title}</h1>
        <p className="max-w-3xl text-sm sm:text-base leading-7 text-slate-600 dark:text-slate-300">{subtitle}</p>
      </div>
    </div>
  </header>
);

const QuickNav: React.FC<{ items: { id: string; label: string }[] }> = ({ items }) => (
  <nav aria-label="Table of contents" className="flex flex-wrap items-center gap-1.5 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/40 text-xs">
    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-2 flex items-center gap-1">
      <Hash className="w-3 h-3" /> Jump to:
    </span>
    {items.map((item) => (
      <a
        key={item.id}
        href={`#${item.id}`}
        onClick={(e) => {
          e.preventDefault();
          const target = document.getElementById(item.id);
          if (target) {
            const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          }
        }}
        className="px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-slate-800 hover:border-violet-500/50 hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all font-medium"
      >
        {item.label}
      </a>
    ))}
  </nav>
);

const Section: React.FC<{ id?: string; title: string; children: React.ReactNode; description?: string }> = ({ id, title, children, description }) => (
  <section id={id} className="space-y-3 scroll-mt-24">
    <div className="space-y-1">
      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
        {title}
      </h2>
      {description && <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>}
    </div>
    {children}
  </section>
);

const Point: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className={cardClass}>
    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{children}</p>
  </div>
);

const PolicyText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className={bodyClass}>{children}</p>
);

const UpdatedNote = () => <p className="text-xs text-slate-500 dark:text-slate-400">Last updated: {UPDATED} · NOVA Tools</p>;

const ABOUT_OFFERS: { title: string; detail: string; path: string }[] = [
  { title: 'Online productivity tools', detail: 'Calculators, converters, generators and everyday helpers that answer a question or finish a small job quickly.', path: '/tools' },
  { title: 'PDF utilities', detail: 'Merge, split, compress, convert, rotate and inspect PDF documents, with the work done in your browser where possible.', path: '/pdf-tools' },
  { title: 'Image utilities', detail: 'Compress, resize, convert and prepare images for sharing or printing without a desktop editor.', path: '/image-tools' },
  { title: 'Text utilities', detail: 'Count, clean, compare, change case and reformat text for writing, study and data work.', path: '/text-tools' },
  { title: 'Developer utilities', detail: 'Format JSON, decode tokens, test regular expressions, hash values, encode data and inspect files.', path: '/developer-tools' },
  { title: 'NOVA Workspace', detail: 'One persistent space for notes, tasks, saved snippets, favourites, collections and recent tools on this device.', path: '/workspace' },
  { title: 'NOVA Flow', detail: 'Run supported tools in a sequence, such as compressing an image and producing a PDF, with a step-by-step log.', path: '/workflows' },
  { title: 'Ask NOVA AI', detail: 'A local assistant that calculates, reads documents, checks code and points you to the right tool using the live registry.', path: '/tools' },
  { title: 'Quick Actions', detail: 'Shortcuts to the tools you use most, plus recently used tools on the homepage and a global search (Ctrl/⌘ + K).', path: '/' },
];

export const AboutPage: React.FC<StaticPageProps> = ({ onNavigate }) => (
  <div className={pageClass}>
    <PageHero
      eyebrow="About the platform"
      title="About NOVA Tools"
      subtitle={`NOVA Tools brings useful digital tools and productivity features together in one accessible place. The platform currently lists ${TOOLS_DATA.length} tools across ${SUITE_LIST.length} suites.`}
      icon={<Sparkles className="h-5 w-5" />}
    />

    <Section id="mission" title="Our mission">
      <PolicyText>
        Most small digital jobs are spread across many single-purpose websites, each with its own layout, limits and
        distractions. NOVA Tools aims to make those capabilities accessible, simple and efficient in one place. Open a
        tool, give it the input it asks for, and get a result you can check. Nothing more is required.
      </PolicyText>
      <PolicyText>
        The same goal applies to the wider platform: keep tools fast enough for older phones and laptops, explain what
        each tool does, and keep the interface calm so the task stays in front of you.
      </PolicyText>
    </Section>

    <Section id="offers" title="What NOVA offers" description="Every item below exists in the current application. Select one to open it.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ABOUT_OFFERS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onNavigate(item.path)}
            className={cardClass + ' group text-left transition-colors hover:border-violet-300 dark:hover:border-violet-500/40'}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-bold text-slate-900 dark:text-white">
              {item.title}
              <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
            <span className="mt-1.5 block text-xs leading-5 text-slate-500 dark:text-slate-400">{item.detail}</span>
          </button>
        ))}
      </div>
    </Section>

    <Section id="approach" title="Our approach">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Point title="Accessibility">Pages use readable text, visible focus styles, labelled controls, keyboard-friendly navigation and screen-reader landmarks.</Point>
        <Point title="Simplicity">Each tool should explain its purpose, its inputs and its limits without unnecessary steps or hidden options.</Point>
        <Point title="Performance">Tools load only the code they need. A LOW visual budget is available for low-memory phones and older laptops, and it is chosen automatically by default.</Point>
        <Point title="Privacy">Where a feature can run in the browser, it does. When a feature sends data to an external service, its page says so. The Privacy Policy lists the services involved.</Point>
        <Point title="Continuous improvement">Every release adds tools, fixes and performance work. The What&apos;s New page lists these changes as they happen.</Point>
        <Point title="Cross-device compatibility">The layout adapts from small Android phones to large desktop screens, and it respects reduced-motion preferences.</Point>
      </div>
    </Section>

    <Section id="development" title="Platform development">
      <PolicyText>
        NOVA Tools is developed and maintained continuously by its creator. Features are added, measured and revised. A
        change is published only after it passes the project&apos;s automated checks, which cover route loading, tool
        behaviour, SEO output and the production build.
      </PolicyText>
      <PolicyText>
        Some tools rely on browser features. Results and available options can therefore differ between browsers and
        devices. When a tool has a limitation, the tool page and the Disclaimer say so rather than hiding it.
      </PolicyText>
    </Section>

    <Section id="get-in-touch" title="Get in touch">
      <PolicyText>
        Questions, bug reports and feature requests are welcome. Use the Contact page to send a message to the
        maintainer with the topic that fits best. Privacy questions can go to the same address.
      </PolicyText>
      <div className="flex flex-wrap gap-3">
        <button onClick={() => onNavigate('/contact')} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700">Contact NOVA <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
        <button onClick={() => onNavigate('/tools')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Explore all tools</button>
      </div>
    </Section>

    <p className="text-xs text-slate-500 dark:text-slate-400">
      Website: <a className="text-violet-600 hover:underline dark:text-violet-300" href={SITE}>{SITE}</a>
    </p>
  </div>
);

export const ContactPage: React.FC<StaticPageProps> = () => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [category, setCategory] = useState('bug');
  const [subject, setSubject] = useState('');
  const [ticketId, setTicketId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleCopyEmail = async () => {
    const ok = await copyToClipboard(EMAIL);
    if (ok) {
      setCopied(true);
      showToast('Email address copied to clipboard', 'copied');
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    setSent(false);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, subject, name, email, message, website }),
      });
      const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string; error?: string; ticketId?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Your message could not be sent. Please try again.');
      }
      setSent(true);
      setTicketId(result.ticketId || '');
      setSubject('');
      setName('');
      setEmail('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/70 dark:text-white';
  const topics = [
    { value: 'bug', label: 'Bug report' },
    { value: 'feature', label: 'Suggest a feature' },
    { value: 'feedback', label: 'Share feedback' },
    { value: 'general', label: 'General enquiry' },
    { value: 'support', label: 'Technical support' },
    { value: 'partnership', label: 'Business & collaboration' },
    { value: 'privacy', label: 'Privacy / legal' },
  ];

  return (
    <div className={pageClass}>
      <PageHero eyebrow="Support & feedback" title="Contact NOVA Tools" subtitle="Send a message directly from this page. Choose a topic, explain what you need, and it will be sent to the NOVA Tools maintainer." icon={<Mail className="h-5 w-5" />} />
      <section className={cardClass + ' flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Direct email</p>
          <a href={'mailto:' + EMAIL} className="mt-1 block break-all text-lg sm:text-xl font-bold text-violet-600 hover:underline dark:text-violet-300">{EMAIL}</a>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">You can also email directly if the form is unavailable. Please do not include passwords, private documents, or other sensitive information.</p>
        </div>
        <button onClick={handleCopyEmail} type="button" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Copy className="h-4 w-4" />{copied ? 'Copied' : 'Copy email'}</button>
      </section>

      <Section title="Send a message" description="The form sends your message to the NOVA Tools inbox. Your email address is used only so the maintainer can reply.">
        <form onSubmit={handleSubmit} className={cardClass + ' space-y-4'} aria-describedby="contact-form-note">
          <div>
            <label htmlFor="contact-category" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">What is this about? <span className="text-rose-500" aria-hidden="true">*</span></label>
            <select id="contact-category" value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass}>
              {topics.map((topic) => <option key={topic.value} value={topic.value}>{topic.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="contact-subject" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Subject <span className="text-rose-500" aria-hidden="true">*</span></label>
            <input id="contact-subject" required minLength={3} maxLength={180} value={subject} onChange={(event) => setSubject(event.target.value)} className={fieldClass} placeholder="A short summary of your message" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Full name <span className="text-rose-500" aria-hidden="true">*</span></label>
              <input id="contact-name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="name" className={fieldClass} placeholder="Your full name" />
            </div>
            <div>
              <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Email address <span className="text-rose-500" aria-hidden="true">*</span></label>
              <input id="contact-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} autoComplete="email" className={fieldClass} placeholder="you@example.com" />
            </div>
          </div>
          <div>
            <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Message <span className="text-rose-500" aria-hidden="true">*</span></label>
            <textarea id="contact-message" required minLength={10} maxLength={5000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} className={fieldClass + ' resize-y'} placeholder="Tell us what happened or what you would like to see…" />
            <p className="mt-1 text-right text-[11px] text-slate-400">{message.length}/5000</p>
          </div>

          <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Leave this field empty</label>
            <input id="contact-website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
          </div>

          <p id="contact-form-note" className="text-xs leading-5 text-slate-500 dark:text-slate-400">Do not send passwords, payment details, health information, or confidential files. Messages are processed by Resend to deliver them to the site maintainer.</p>

          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
          {sent && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">{'Your message has been received and saved in the NOVA inbox. Thanks for helping improve NOVA Tools!' }{ticketId && <span className="mt-1 block font-mono font-semibold">Reference ID: {ticketId}</span>}</p>}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-[11px] text-slate-400">Messages are reviewed as time permits; a response is not guaranteed.</span>
            <button type="submit" disabled={sending} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/15 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60">
              {sending ? 'Sending…' : 'Send message'} <Mail className="h-4 w-4" />
            </button>
          </div>
        </form>
      </Section>

      <Section title="How to report a bug" description="A clear report is easier to check and fix.">
        <ul className="space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />The name and link of the tool you were using.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />The steps that led to the issue and the result you expected.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />Your browser and device type, plus any error message that appeared.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />Where possible, a small non-confidential sample that reproduces the problem.</li>
        </ul>
      </Section>

      <Section title="How to request a feature" description="Describe the task, not only the interface.">
        <ul className="space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />Explain the job you want to finish and what currently blocks it.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />Say which existing tool or suite is closest to the request.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />Add an example input and the output you would expect. Do not send confidential files.</li>
        </ul>
      </Section>

      <Section title="How messages are handled">
        <PolicyText>
          Messages are saved to the NOVA inbox and may also be sent by email through Resend. The inbox is reviewed as
          time permits. Messages are not monitored around the clock, and a reply or a response time is not guaranteed.
          Messages that are abusive, automated or unrelated may be ignored. The form accepts a limited number of
          messages from one network in a short period; if you reach that limit, wait before trying again.
        </PolicyText>
        <div className="flex flex-wrap gap-3 pt-1">
          <a href="/privacy-policy" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:underline dark:text-violet-300"><ShieldCheck className="h-4 w-4" /> Privacy Policy</a>
          <a href="/terms" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:underline dark:text-violet-300"><FileText className="h-4 w-4" /> Terms of Service</a>
        </div>
      </Section>
    </div>
  );
};

export const PrivacyPage: React.FC<StaticPageProps> = ({ onNavigate }) => {
  const navItems = [
    { id: 'data-in-tools', label: '1. Tool Inputs' },
    { id: 'browser-storage', label: '2. Local Storage' },
    { id: 'analytics-ads', label: '3. Analytics & Ads' },
    { id: 'cookies-tech', label: '4. Cookies' },
    { id: 'retention-choices', label: '5. Data Retention' },
    { id: 'children-sensitive', label: '6. Children' },
    { id: 'privacy-contact', label: '7. Contact' },
  ];

  return (
    <div className={pageClass}>
      <PageHero
        eyebrow="Your information"
        title="Privacy Policy"
        subtitle="This policy explains what NOVA Tools processes locally, what browser preferences may be saved, and how third-party services such as analytics and advertising fit into the experience."
        icon={<ShieldCheck className="h-5 w-5" />}
        readTime="4 min read"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <UpdatedNote />
        <span className="text-xs text-slate-500 dark:text-slate-400">Scroll down to track reading progress</span>
      </div>

      <QuickNav items={navItems} />

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
        <p className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
          <Lock className="h-4 w-4" /> Browser-first processing
        </p>
        <p className="mt-2 text-sm leading-6 text-emerald-950/80 dark:text-emerald-100/80">
          Many utilities perform calculations or file/text transformations on your device. This does not mean every request made while visiting the website is local: the site also loads hosting resources and third-party analytics or advertising scripts.
        </p>
      </div>

      <Section id="data-in-tools" title="1. Information you enter into tools">
        <PolicyText>For tools implemented to run in the browser, calculations and transformations are performed on your device and the entered content is not intentionally uploaded to a NOVA Tools application server. This can include numbers, text, JSON, and supported file operations. Processing details can differ by tool, so check the individual tool page and avoid using any online utility for highly confidential material unless you have verified its behaviour.</PolicyText>
        <PolicyText>Normal website traffic still requires network requests to retrieve the site and its assets. Your hosting provider and network may process technical request information as part of delivering and securing the website.</PolicyText>
      </Section>

      <Section id="browser-storage" title="2. Preferences stored in your browser">
        <PolicyText>NOVA Tools may use browser local storage to remember interface preferences such as theme, favourites, recently used tools, and local ratings. This information is stored in the browser profile on your device and is not automatically shared between devices. Clearing site data in your browser can remove these preferences.</PolicyText>
      </Section>

      <Section id="analytics-ads" title="3. Analytics, advertising, and third parties">
        <PolicyText>The website loads Google Analytics and Google AdSense scripts. These services may process information such as device/browser details, approximate location derived from network information, page visits, advertising interactions, identifiers, or cookie data, depending on the service configuration, your settings, and applicable consent requirements. Google and other providers process data under their own policies.</PolicyText>
        <PolicyText>Third-party scripts may make requests directly to their providers. NOVA Tools does not control every data practice of those external services. Review the providers’ current privacy and advertising controls if you want more detail about their processing.</PolicyText>
        <PolicyText>You can review or change personalized advertising choices in <a className="font-semibold text-violet-600 hover:underline dark:text-violet-300" href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Google Ads Settings</a>. Google explains how information is used on partner sites in its <a className="font-semibold text-violet-600 hover:underline dark:text-violet-300" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">partner-sites privacy information</a>. Where supported, you can also install the <a className="font-semibold text-violet-600 hover:underline dark:text-violet-300" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">Google Analytics opt-out browser add-on</a>.</PolicyText>
      </Section>

      <Section id="cookies-tech" title="4. Cookies and similar technologies">
        <PolicyText>The application uses local storage for selected preferences. Google Analytics, advertising services, the browser, or the hosting layer may use cookies or similar technologies. The exact technologies and duration can vary with browser settings, consent choices, and third-party configuration. See the Cookie Policy for a focused explanation.</PolicyText>
        <button onClick={() => onNavigate('/cookie-policy')} className="inline-flex items-center gap-2 text-sm font-semibold text-violet-600 hover:underline dark:text-violet-300">
          <Cookie className="h-4 w-4" /> Read the Cookie Policy <ArrowRight className="h-4 w-4" />
        </button>
      </Section>

      <Section id="retention-choices" title="5. Data retention and your choices">
        <PolicyText>Preferences saved in local storage remain until you clear them or the browser removes them. Technical logs and third-party data are handled according to the relevant hosting or service provider’s retention practices. You can clear site data in browser settings, adjust available ad/analytics controls, or use browser privacy features. Blocking scripts may affect some site functions or advertising.</PolicyText>
      </Section>

      <Section id="children-sensitive" title="6. Children and sensitive information">
        <PolicyText>NOVA Tools is a general-purpose utility website, not a service designed to collect sensitive personal information. The Contact form collects the topic, message, and email address you provide (plus an optional name) and sends them through Resend to the site maintainer. Do not submit passwords, confidential files, health records, payment details, or other sensitive data. Resend processes the message to provide email delivery under its own privacy and retention practices.</PolicyText>
      </Section>

      <Section id="privacy-contact" title="7. Contact">
        <PolicyText>For privacy questions, contact the site maintainer at <a className="font-semibold text-violet-600 hover:underline dark:text-violet-300" href={'mailto:' + EMAIL}>{EMAIL}</a>. NOVA Tools may update this policy when the site or its services change. The updated date above indicates the latest editorial revision.</PolicyText>
      </Section>
    </div>
  );
};

export const CookiePolicyPage: React.FC<StaticPageProps> = ({ onNavigate }) => {
  const navItems = [
    { id: 'what-technologies', label: '1. What Technologies Do' },
    { id: 'does-nova-use', label: '2. Does NOVA Use Cookies?' },
    { id: 'manage-choices', label: '3. Managing Choices' },
  ];

  return (
    <div className={pageClass}>
      <PageHero
        eyebrow="Browser storage explained"
        title="Cookie Policy"
        subtitle="Learn the difference between cookies, local storage, and third-party scripts that may be used while visiting NOVA Tools."
        icon={<Cookie className="h-5 w-5" />}
        readTime="2 min read"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <UpdatedNote />
        <span className="text-xs text-slate-500 dark:text-slate-400">Scroll to track reading progress</span>
      </div>

      <QuickNav items={navItems} />

      <Section id="what-technologies" title="What these technologies do">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Point title="Cookies">Small pieces of data a website or third-party service may store in your browser. They can support functionality, measurement, advertising, or preferences.</Point>
          <Point title="Local storage">NOVA Tools uses browser local storage for selected preferences such as theme, favourites, recent tools, and local ratings. It is separate from cookies and usually remains until cleared.</Point>
          <Point title="Third-party scripts">Google Analytics and Google AdSense are loaded by the site. Depending on their settings and your consent choices, these services may use cookies or similar identifiers.</Point>
        </div>
      </Section>

      <Section id="does-nova-use" title="Does NOVA Tools use cookies?">
        <PolicyText>The application’s own preferences are primarily saved through local storage, rather than a first-party tracking cookie. However, third-party analytics and advertising scripts are present and may use cookies or similar technologies. For that reason, we do not claim that no cookies or tracking technologies can ever be used on the site.</PolicyText>
      </Section>

      <Section id="manage-choices" title="How to manage your choices">
        <PolicyText>You can clear cookies and site data through your browser’s privacy settings. Many browsers also allow you to block third-party cookies or clear data for one website. Google provides separate controls for some Google account, advertising, and analytics settings. The exact options depend on your browser, region, and whether you are signed in to a provider.</PolicyText>
        <PolicyText>Blocking cookies or third-party scripts can change how analytics, advertising, or some embedded features work. Your browser’s local storage can usually be removed through the same site-data settings.</PolicyText>
      </Section>

      <Section title="Related policy">
        <button onClick={() => onNavigate('/privacy-policy')} className="inline-flex items-center gap-2 text-sm font-semibold text-violet-600 hover:underline dark:text-violet-300">
          <ShieldCheck className="h-4 w-4" /> Read the full Privacy Policy <ArrowRight className="h-4 w-4" />
        </button>
      </Section>
    </div>
  );
};

export const TermsPage: React.FC<StaticPageProps> = () => {
  const navItems = [
    { id: 'use-of-tools', label: '1. Use of Tools' },
    { id: 'responsibilities', label: '2. Your Responsibilities' },
    { id: 'accuracy-avail', label: '3. Accuracy & Availability' },
    { id: 'third-party', label: '4. Third Parties' },
    { id: 'intellectual-prop', label: '5. IP & Rights' },
    { id: 'prohibited', label: '6. Prohibited Use' },
    { id: 'no-warranty', label: '7. No Warranty' },
    { id: 'limitations', label: '8. Limits & Changes' },
  ];

  return (
    <div className={pageClass}>
      <PageHero
        eyebrow="Using the website"
        title="Terms of Service"
        subtitle="These terms describe the basic conditions for accessing and using the free utilities provided by NOVA Tools."
        icon={<FileText className="h-5 w-5" />}
        readTime="3 min read"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <UpdatedNote />
        <span className="text-xs text-slate-500 dark:text-slate-400">Scroll to track reading progress</span>
      </div>

      <QuickNav items={navItems} />

      <Section id="use-of-tools" title="1. Use of the tools">
        <PolicyText>NOVA Tools provides general-purpose browser utilities for everyday, educational, and productivity tasks. You are responsible for how you use the results and for ensuring that your use complies with applicable laws and third-party rights.</PolicyText>
      </Section>

      <Section id="responsibilities" title="2. Your responsibilities">
        <PolicyText>You are responsible for the files you select and the outputs you keep. Keep a copy of every original file before a conversion, merge, compression or other operation that changes or replaces it. Do not use the service for material you do not have the right to process.</PolicyText>
        <PolicyText>NOVA Tools does not provide accounts with passwords. Data such as notes, tasks, favourites and preferences is stored in your own browser. Clearing browser data removes it, and it is your responsibility to export anything you need to keep.</PolicyText>
      </Section>

      <Section id="accuracy-avail" title="3. Accuracy and availability">
        <PolicyText>We aim to make tools useful and reliable, but features may change, be unavailable, or contain errors. You should independently verify outputs before relying on them for important decisions, production systems, safety-critical work, or professional advice.</PolicyText>
        <PolicyText>The service may be interrupted for maintenance, hosting changes or updates. Some tools depend on browser features that are not available on every device.</PolicyText>
      </Section>

      <Section id="third-party" title="4. Third-party services">
        <PolicyText>Hosting, database, email delivery, analytics and advertising are provided by external services. Their availability and practices are outside NOVA Tools&apos control. The Privacy Policy and Cookie Policy describe the services currently in use.</PolicyText>
      </Section>

      <Section id="intellectual-prop" title="5. Intellectual property">
        <PolicyText>Unless otherwise stated, NOVA Tools branding, original site content, interface design, and original software are maintained by Arpan Goswami. Do not misrepresent the site or remove applicable notices. Third-party libraries and assets remain subject to their respective licenses.</PolicyText>
      </Section>

      <Section id="prohibited" title="6. Prohibited use">
        <PolicyText>Do not use NOVA Tools to break the law, to process material you have no right to use, to attack or overload the service, to attempt unauthorised access, or to distribute malware. Automated bulk requests that disrupt the service are not permitted, and the contact form has its own rate limit.</PolicyText>
      </Section>

      <Section id="no-warranty" title="7. No warranty">
        <PolicyText>The website and its tools are provided on an “as available” basis, without a guarantee that every feature will be uninterrupted, error-free, or suitable for a particular purpose, to the extent permitted by applicable law.</PolicyText>
      </Section>

      <Section id="limitations" title="8. Limits and changes">
        <PolicyText>To the extent permitted by applicable law, NOVA Tools is not responsible for losses arising from reliance on unverified outputs or temporary service interruptions. Nothing in these terms excludes liability that cannot legally be excluded. These terms may be updated as the project evolves.</PolicyText>
      </Section>

      <p className={bodyClass}>
        Questions about these terms? Contact <a className="text-violet-600 hover:underline dark:text-violet-300" href={'mailto:' + EMAIL}>{EMAIL}</a>.
      </p>
    </div>
  );
};

export const DisclaimerPage: React.FC<StaticPageProps> = () => {
  const navItems = [
    { id: 'gen-info', label: 'General Info' },
    { id: 'health-wellness', label: 'Health' },
    { id: 'financial-tax', label: 'Financial' },
    { id: 'scientific-eng', label: 'Scientific' },
    { id: 'files-security', label: 'Security' },
    { id: 'ai-output', label: 'Ask NOVA' },
    { id: 'availability', label: 'Availability' },
  ];

  return (
    <div className={pageClass}>
      <PageHero
        eyebrow="Important information"
        title="Disclaimer"
        subtitle="NOVA Tools provides general-purpose calculations and utilities. Review these limitations before relying on any output for a consequential decision."
        icon={<AlertTriangle className="h-5 w-5" />}
        readTime="2 min read"
      />
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-900/60 dark:bg-amber-950/20">
        <p className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
          <Info className="h-4 w-4" /> Verify important results independently
        </p>
        <p className="mt-2 text-sm leading-6 text-amber-950/80 dark:text-amber-100/80">
          Tools are designed to assist with routine tasks, not replace professional judgement, official records, or independent validation.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <UpdatedNote />
        <span className="text-xs text-slate-500 dark:text-slate-400">Scroll to track reading progress</span>
      </div>

      <QuickNav items={navItems} />

      <Section id="gen-info" title="General information">
        <PolicyText>Descriptions, calculations, conversions, generated content, and other outputs are provided for general informational and productivity purposes. Although we work to keep the tools dependable, we do not guarantee that every output will be accurate, complete, current, or suitable for your particular circumstances.</PolicyText>
      </Section>

      <Section id="health-wellness" title="Health and wellness">
        <PolicyText>Any body-mass-index or wellness-related calculator is educational and informational only. It does not diagnose a condition, assess an individual’s full health, or replace a qualified healthcare professional. Do not use an online result as the sole basis for medical, nutrition, or treatment decisions.</PolicyText>
      </Section>

      <Section id="financial-tax" title="Financial, tax, and business calculations">
        <PolicyText>Arithmetic, percentage, discount, profit, or other financial calculations are general-purpose aids, not financial, investment, accounting, or tax advice. Check assumptions, rounding, applicable rules, and results with an appropriate professional before making significant decisions.</PolicyText>
      </Section>

      <Section id="scientific-eng" title="Scientific, engineering, and technical work">
        <PolicyText>Unit converters, data tools, code utilities, and related features are intended for convenience. Independently verify critical values, units, algorithms, generated code, and security-sensitive outputs before using them in production, laboratory, engineering, or safety-critical environments.</PolicyText>
      </Section>

      <Section id="files-security" title="Files, generated content, and security">
        <PolicyText>Review generated files and outputs before sharing or using them. A browser-based password generator or hashing utility is not a complete security system, and no tool can guarantee that a device, browser, or copied output is secure. Keep backups of important source files before performing destructive edits or conversions.</PolicyText>
      </Section>

      <Section id="ai-output" title="Ask NOVA and generated answers">
        <PolicyText>Ask NOVA runs local engines in your browser. It can calculate, read an uploaded document, review code and find tools in the NOVA registry. No language model is connected, so general-knowledge answers are not produced. Its replies can still be incomplete or wrong. Check any number, quotation or file result before you rely on it.</PolicyText>
      </Section>

      <Section id="availability" title="Availability and maintenance">
        <PolicyText>The site is updated as the project develops. A tool may be changed, temporarily unavailable, or removed if it cannot be maintained safely. A failed or slow load is a fault in the service, not something this disclaimer excuses. If a tool does not work, report it through the Contact page.</PolicyText>
      </Section>

      <Section title="External services and links">
        <PolicyText>The website may load third-party analytics and advertising services or link to external websites. NOVA Tools does not control all external content, availability, or privacy practices. Review the relevant provider’s terms and policies when using those services.</PolicyText>
      </Section>

      <Section title="Appropriate use">
        <PolicyText>Use the tools for the tasks they describe. Do not use them to break a licence, to bypass the security of a file, to process another person&apos;s private data without permission, or as a substitute for a qualified professional. You remain responsible for the input you provide and the output you keep.</PolicyText>
      </Section>
    </div>
  );
};
