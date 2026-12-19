import React from 'react';
import { Sparkles } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { CREATOR } from '../data/creatorData';

interface FooterProps {
  onNavigate?: (path: string) => void;
}

export interface FooterLink {
  id: string;
  label: string;
  path: string;
}

export const EXPLORE: FooterLink[] = [
  { id: 'footer-link-dashboard', label: 'Dashboard', path: '/dashboard' },
  { id: 'footer-link-workspace', label: 'Workspace', path: '/workspace' },
  { id: 'footer-link-changelog', label: "What's New", path: '/changelog' },
  { id: 'footer-link-tools', label: 'Tools', path: '/tools' },
  { id: 'footer-link-guides', label: 'Guides', path: '/guides' },
];

export const COMPANY: FooterLink[] = [
  { id: 'footer-link-about', label: 'About', path: '/about' },
  { id: 'footer-link-contact', label: 'Contact', path: '/contact' },
  { id: 'footer-link-creator', label: `Creator – ${CREATOR.displayName}`, path: CREATOR.path },
];

export const LEGAL: FooterLink[] = [
  { id: 'footer-link-privacy', label: 'Privacy', path: '/privacy-policy' },
  { id: 'footer-link-terms', label: 'Terms', path: '/terms' },
  { id: 'footer-link-cookies', label: 'Cookies', path: '/cookie-policy' },
  { id: 'footer-link-disclaimer', label: 'Disclaimer', path: '/disclaimer' },
];

const linkClass =
  'inline-flex min-h-8 items-center rounded-md px-1 text-[12px] leading-5 text-slate-600 transition-colors hover:bg-violet-500/[.06] hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-400 dark:hover:text-violet-300 sm:min-h-7';

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { navigate } = useNova();
  const handleNav = onNavigate || navigate;
  const year = new Date().getFullYear();

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    event.preventDefault();
    handleNav(path);
  };

  const renderColumn = (title: string, links: FooterLink[]) => (
    <details className="group border-b border-slate-200/70 py-1.5 last:border-0 dark:border-white/[.06] md:border-0 md:py-0">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 rounded-md text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 outline-none transition-colors hover:text-violet-500 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-400 md:min-h-0 md:cursor-default [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-base font-normal text-slate-400 transition-transform group-open:rotate-180 md:hidden" aria-hidden="true">⌄</span>
      </summary>
      <ul className="grid grid-cols-2 gap-x-3 pb-2 pt-1 md:mt-2 md:grid-cols-1 md:gap-0 md:pb-0 md:pt-0">
        {links.map((link) => (
          <li key={link.id}>
            <a id={link.id} href={link.path} onClick={(event) => go(event, link.path)} className={linkClass}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );

  return (
    <footer className="no-print mt-auto w-full border-t border-slate-200/80 bg-white dark:border-white/[.07] dark:bg-[#05070f]">
      <div className="mx-auto w-full max-w-7xl px-4 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-24 lg:px-8 lg:pb-6">
        <div className="grid grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-4 md:gap-y-0 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-x-8">
          {/* Brand */}
          <div className="col-span-1 space-y-1.5 pb-3 md:col-span-4 md:pb-4 lg:col-span-1 lg:pb-0">
            <a
              href="/"
              onClick={(event) => go(event, '/')}
              className="inline-flex items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              aria-label="NOVA Tools home"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="text-sm font-black tracking-tight text-slate-950 dark:text-white">
                NOVA <span className="text-violet-600 dark:text-violet-300">Tools</span>
              </span>
            </a>
            <p className="max-w-xs text-xs leading-5 text-slate-600 dark:text-slate-400">
              Practical browser tools for files, images, text, developers and everyday work.
            </p>
            <p className="max-w-xs text-[11px] leading-4 text-slate-500 dark:text-slate-500">
              Many tools run in your browser. Pages that use an external service say so.
            </p>
          </div>

          {renderColumn('Explore', EXPLORE)}
          {renderColumn('Company', COMPANY)}
          {renderColumn('Legal', LEGAL, true)}
        </div>

        <div className="mt-3 flex flex-col gap-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500 dark:border-white/[.07] dark:text-slate-500 sm:mt-4 sm:pt-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pr-44">
          <p className="max-w-3xl leading-5">
            © {year} NOVA Tools. All rights reserved. | Created and maintained by{' '}
            <a
              href={CREATOR.path}
              onClick={(event) => go(event, CREATOR.path)}
              className="underline-offset-2 transition-colors hover:text-violet-600 hover:underline dark:hover:text-violet-300"
            >
              {CREATOR.name}
            </a>
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0">
            <a href="/privacy-policy" onClick={(event) => go(event, '/privacy-policy')} className="inline-flex min-h-9 items-center hover:text-violet-600 dark:hover:text-violet-300 sm:min-h-7">Privacy</a>
            <a href="/terms" onClick={(event) => go(event, '/terms')} className="inline-flex min-h-9 items-center hover:text-violet-600 dark:hover:text-violet-300 sm:min-h-7">Terms</a>
            <a href="/cookie-policy" onClick={(event) => go(event, '/cookie-policy')} className="inline-flex min-h-9 items-center hover:text-violet-600 dark:hover:text-violet-300 sm:min-h-7">Cookies</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
