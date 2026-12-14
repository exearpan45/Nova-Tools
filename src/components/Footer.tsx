import React from 'react';
import { Github, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';

interface FooterProps {
  onNavigate?: (path: string) => void;
}

interface FooterLink {
  id: string;
  label: string;
  path: string;
}

const EXPLORE: FooterLink[] = [
  { id: 'footer-link-dashboard', label: 'Dashboard', path: '/dashboard' },
  { id: 'footer-link-workspace', label: 'Workspace', path: '/workspace' },
  { id: 'footer-link-changelog', label: "What's New", path: '/changelog' },
  { id: 'footer-link-tools', label: 'Tools', path: '/tools' },
  { id: 'footer-link-guides', label: 'Guides', path: '/guides' },
];

const COMPANY: FooterLink[] = [
  { id: 'footer-link-about', label: 'About', path: '/about' },
  { id: 'footer-link-contact', label: 'Contact', path: '/contact' },
];

const LEGAL: FooterLink[] = [
  { id: 'footer-link-privacy', label: 'Privacy', path: '/privacy-policy' },
  { id: 'footer-link-terms', label: 'Terms', path: '/terms' },
  { id: 'footer-link-cookies', label: 'Cookies', path: '/cookie-policy' },
  { id: 'footer-link-disclaimer', label: 'Disclaimer', path: '/disclaimer' },
];

const linkClass =
  'inline-flex min-h-10 items-center rounded-md text-sm text-slate-600 transition-colors hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-400 dark:hover:text-violet-300';

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { navigate } = useNova();
  const handleNav = onNavigate || navigate;
  const year = new Date().getFullYear();

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    event.preventDefault();
    handleNav(path);
  };

  const renderColumn = (title: string, links: FooterLink[]) => (
    <nav aria-label={title} className="space-y-1.5">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-500">{title}</h2>
      <ul className="space-y-0.5">
        {links.map((link) => (
          <li key={link.id}>
            <a
              id={link.id}
              href={link.path}
              onClick={(event) => go(event, link.path)}
              className={linkClass}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <footer className="no-print mt-auto w-full border-t border-slate-200/80 bg-white dark:border-white/[.07] dark:bg-[#05070f]">
      <div className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-11 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:gap-x-10">
          {/* Brand */}
          <div className="col-span-2 space-y-3 md:col-span-4 lg:col-span-1">
            <a
              href="/"
              onClick={(event) => go(event, '/')}
              className="inline-flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              aria-label="NOVA Tools home"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-black tracking-tight text-slate-950 dark:text-white">
                NOVA <span className="text-violet-600 dark:text-violet-300">Tools</span>
              </span>
            </a>
            <p className="max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-400">
              A single place for practical browser tools: documents, images, text, developer utilities, calculations,
              guides and the NOVA workspace.
            </p>
            <p className="flex items-start gap-2 text-xs leading-5 text-slate-500 dark:text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
              Many tools run in your browser. Where a feature uses an external service, its page says so.
            </p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-500">
              <HeartHandshake className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
              Built and improved in public, one release at a time.
            </p>
          </div>

          {renderColumn('Explore', EXPLORE)}
          {renderColumn('Company', COMPANY)}
          {renderColumn('Legal', LEGAL)}
        </div>

        <div className="mt-9 flex flex-col gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500 dark:border-white/[.07] dark:text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} NOVA Tools. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href="/privacy-policy" onClick={(event) => go(event, '/privacy-policy')} className="inline-flex min-h-10 items-center hover:text-violet-600 dark:hover:text-violet-300">Privacy</a>
            <a href="/terms" onClick={(event) => go(event, '/terms')} className="inline-flex min-h-10 items-center hover:text-violet-600 dark:hover:text-violet-300">Terms</a>
            <a href="/cookie-policy" onClick={(event) => go(event, '/cookie-policy')} className="inline-flex min-h-10 items-center hover:text-violet-600 dark:hover:text-violet-300">Cookies</a>
            <a
              href="https://github.com/exearpan45/Nova-Tools"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 hover:text-violet-600 dark:hover:text-violet-300"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" /> Source
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
