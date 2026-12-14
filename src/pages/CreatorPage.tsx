import React from 'react';
import {
  ArrowUpRight, Brain, Code2, Cpu, Github, Globe, Layers, Mail,
  Palette, Sparkles, Terminal, Wand2
} from 'lucide-react';
import { CREATOR } from '../data/creatorData';

interface CreatorPageProps {
  onNavigate: (path: string) => void;
}

const pageClass = 'max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10 animate-page-enter';
const cardClass = 'rounded-2xl border border-slate-200/80 dark:border-white/[.07] bg-white/90 dark:bg-[#0b1020] p-5 sm:p-6';
const bodyClass = 'text-sm sm:text-[15px] leading-7 text-slate-600 dark:text-slate-300';

const SKILLS: { label: string; icon: React.ReactNode }[] = [
  { label: 'Python', icon: <Terminal className="h-4 w-4" /> },
  { label: 'HTML', icon: <Code2 className="h-4 w-4" /> },
  { label: 'Web development', icon: <Globe className="h-4 w-4" /> },
  { label: 'Software development', icon: <Layers className="h-4 w-4" /> },
  { label: 'UI/UX design', icon: <Palette className="h-4 w-4" /> },
  { label: 'Artificial intelligence', icon: <Brain className="h-4 w-4" /> },
  { label: 'Technology and innovation', icon: <Cpu className="h-4 w-4" /> },
];

const PHILOSOPHY = [
  { title: 'Build useful products', detail: 'A tool earns its place when it finishes a real task and is easy to understand.' },
  { title: 'Keep technology accessible', detail: 'Clear labels, readable text and a layout that works on a phone come first, not last.' },
  { title: 'Focus on performance', detail: 'Pages should open quickly and stay responsive, including on slower devices.' },
  { title: 'Improve continuously', detail: 'Small fixes, better wording and steady releases are more useful than one large rewrite.' },
  { title: 'Learn through experimentation', detail: 'New ideas are tested in small builds, then kept only when they solve a problem well.' },
];

const SectionHeading: React.FC<{ id: string; title: string; note?: string }> = ({ id, title, note }) => (
  <div className="space-y-1">
    <h2 id={id} className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>
    {note && <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">{note}</p>}
  </div>
);

export const CreatorPage: React.FC<CreatorPageProps> = ({ onNavigate }) => {
  const instagram = CREATOR.instagram.trim();

  return (
    <div className={pageClass}>
      {/* Hero */}
      <header className="relative overflow-hidden rounded-3xl border border-violet-200/70 dark:border-violet-500/20 bg-gradient-to-br from-white via-violet-50/70 to-cyan-50/70 dark:from-[#10182b] dark:via-[#15142c] dark:to-[#0b1b2a] p-6 sm:p-10 shadow-lg shadow-violet-950/5 dark:shadow-black/20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative space-y-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">
            Creator profile
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
            Meet the Creator
          </h1>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 text-xl font-black tracking-tight text-white shadow-lg shadow-violet-950/20"
            >
              AG
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-black tracking-[0.08em] text-slate-950 dark:text-white">
                {CREATOR.name}
              </p>
              <p className="mt-1 text-sm font-medium text-violet-600 dark:text-violet-300">{CREATOR.role}</p>
            </div>
          </div>
          <p className="max-w-3xl text-sm sm:text-base leading-7 text-slate-600 dark:text-slate-300">
            Hi, I am Arpan Goswami, the creator and developer behind NOVA Tools. I enjoy building digital products,
            exploring technology, and developing useful solutions that make everyday digital tasks simpler and more
            accessible.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={CREATOR.portfolio}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#10182b]"
            >
              View portfolio
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={`mailto:${CREATOR.email}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white/70 px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-violet-400 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:text-violet-300"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Email
            </a>
          </div>
        </div>
      </header>

      <section className="space-y-3">
        <SectionHeading id="about" title="About me" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={cardClass}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Technology and the web</h3>
            <p className={`mt-2 ${bodyClass}`}>
              My interest in technology started with curiosity about how websites and software work. That curiosity
              turned into a habit of building: reading documentation, testing ideas in small projects, and learning
              from what breaks.
            </p>
          </div>
          <div className={cardClass}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Building practical products</h3>
            <p className={`mt-2 ${bodyClass}`}>
              I like software that solves a small, concrete problem. NOVA Tools is my attempt to gather those
              everyday utilities into one place, with clear instructions and no unnecessary steps.
            </p>
          </div>
          <div className={cardClass}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Learning by doing</h3>
            <p className={`mt-2 ${bodyClass}`}>
              New technologies are part of the work. I explore languages, frameworks and AI-assisted workflows, then
              apply what holds up in a real build rather than adding a feature for its own sake.
            </p>
          </div>
          <div className={cardClass}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">A connection to NOVA Tools</h3>
            <p className={`mt-2 ${bodyClass}`}>
              I create and maintain NOVA Tools. The layout, the tool pages and the release notes are part of the same
              project I use and refine, so feedback about a confusing step or a broken page goes straight into the
              next improvement.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading
          id="skills"
          title="Skills and interests"
          note="Areas I work with and keep learning. No certificates or formal qualifications are claimed here."
        />
        <ul className="flex flex-wrap gap-2">
          {SKILLS.map((skill) => (
            <li
              key={skill.label}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <span className="text-violet-600 dark:text-violet-300" aria-hidden="true">{skill.icon}</span>
              {skill.label}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <SectionHeading id="connect" title="Connect" note="Open a profile or an email in one step. Every link opens the real destination." />
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={CREATOR.github}
            target="_blank"
            rel="noopener noreferrer"
            className={`${cardClass} group flex items-start gap-3 transition-colors hover:border-violet-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
              <Github className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                GitHub
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              <span className="mt-1 block break-words text-xs leading-5 text-slate-500 dark:text-slate-400">
                github.com/exearpan45
              </span>
            </span>
          </a>

          <a
            href={CREATOR.portfolio}
            target="_blank"
            rel="noopener noreferrer"
            className={`${cardClass} group flex items-start gap-3 transition-colors hover:border-violet-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                Portfolio
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              <span className="mt-1 block break-words text-xs leading-5 text-slate-500 dark:text-slate-400">
                exearpan45.github.io/exearpan45
              </span>
            </span>
          </a>

          <a
            href={`mailto:${CREATOR.email}`}
            className={`${cardClass} group flex items-start gap-3 transition-colors hover:border-violet-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="text-sm font-bold text-slate-900 dark:text-white">Email</span>
              <span className="mt-1 block break-words text-xs leading-5 text-slate-500 dark:text-slate-400">
                {CREATOR.email}
              </span>
            </span>
          </a>

          {instagram ? (
            <a
              href={instagram}
              target="_blank"
              rel="noopener noreferrer"
              className={`${cardClass} group flex items-start gap-3 transition-colors hover:border-violet-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  Instagram
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                </span>
                <span className="mt-1 block break-words text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {instagram.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                </span>
              </span>
            </a>
          ) : (
            <div className={`${cardClass} flex items-start gap-3 sm:col-span-2`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">Instagram</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                  No verified Instagram profile is listed yet. The card appears here once a confirmed account is added.
                </span>
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading id="philosophy" title="How I build" note="The working principles behind NOVA Tools." />
        <ul className="grid gap-3 sm:grid-cols-2">
          {PHILOSOPHY.map((item) => (
            <li key={item.title} className={cardClass}>
              <h3 className="flex items-start gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Wand2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" aria-hidden="true" />
                {item.title}
              </h3>
              <p className={`mt-1.5 ${bodyClass}`}>{item.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 text-sm dark:border-white/[.07] dark:bg-white/[.03] sm:p-6">
        <p className={bodyClass}>
          Want to report a problem, suggest a tool or ask a question? Use the{' '}
          <a
            href="/contact"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('/contact');
            }}
            className="font-semibold text-violet-600 underline-offset-2 hover:underline dark:text-violet-300"
          >
            contact page
          </a>{' '}
          or read more{' '}
          <a
            href="/about"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('/about');
            }}
            className="font-semibold text-violet-600 underline-offset-2 hover:underline dark:text-violet-300"
          >
            about NOVA Tools
          </a>
          .
        </p>
      </section>
    </div>
  );
};
