import React from 'react';
import { Github, Globe, Instagram, Mail } from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { CREATOR } from '../data/creatorData';
import { NovaLogo } from './NovaLogo';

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
  { id: 'footer-link-privacy', label: 'Privacy Policy', path: '/privacy-policy' },
  { id: 'footer-link-terms', label: 'Terms', path: '/terms' },
  { id: 'footer-link-cookies', label: 'Cookies', path: '/cookie-policy' },
  { id: 'footer-link-disclaimer', label: 'Disclaimer', path: '/disclaimer' },
];

const linkClass =
  'inline-flex min-h-8 items-center rounded-md px-1 text-[12px] leading-5 text-slate-600 transition-colors hover:bg-violet-500/[.06] hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-400 dark:hover:text-violet-300 sm:min-h-7';

const socialClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-violet-400/70 hover:bg-violet-500/[.06] hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-white/10 dark:bg-white/[.035] dark:text-slate-300 dark:hover:border-violet-400/50 dark:hover:text-violet-200';

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { navigate } = useNova();
  const handleNav = onNavigate || navigate;
  const year = new Date().getFullYear();
  const instagram = CREATOR.instagram.trim();

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    handleNav(path);
  };

  const renderColumn = (title: string, links: FooterLink[]) => (
    <div>
      <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{title}</h2>
      <ul className="mt-2.5 space-y-0.5">
        {links.map((link) => (
          <li key={link.id}>
            <a id={link.id} href={link.path} onClick={(event) => go(event, link.path)} className={linkClass}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="no-print mt-auto w-full border-t border-slate-200/80 bg-white dark:border-white/[.07] dark:bg-[#05070f]">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-violet-500/50 to-cyan-400/30" aria-hidden="true" />
      <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pb-24 lg:px-8 lg:pb-7">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_2.1fr] lg:gap-12">
          {/* Brand + existing verified creator links */}
          <div className="min-w-0">
            <a
              href="/"
              onClick={(event) => go(event, '/')}
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              aria-label="NOVA Tools home"
            >
              <NovaLogo size="sm" showText />
            </a>
            <p className="mt-3 max-w-sm text-xs leading-5 text-slate-600 dark:text-slate-400">
              Practical browser tools for files, images, text, developers and everyday work.
            </p>
            <p className="mt-2 max-w-sm text-[11px] leading-5 text-slate-500 dark:text-slate-500">
              Built and maintained by {CREATOR.displayName}.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Creator and social links">
              <a
                href={CREATOR.github}
                target="_blank"
                rel="noopener noreferrer"
                className={socialClass}
                aria-label={`${CREATOR.displayName} on GitHub (opens in a new tab)`}
                title="GitHub"
              >
                <Github className="h-4 w-4" aria-hidden="true" />
              </a>
              {instagram && (
                <a
                  href={instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={socialClass}
                  aria-label={`${CREATOR.displayName} on Instagram (opens in a new tab)`}
                  title={`Instagram ${CREATOR.instagramHandle}`}
                >
                  <Instagram className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              <a
                href={CREATOR.portfolio}
                target="_blank"
                rel="noopener noreferrer"
                className={socialClass}
                aria-label={`${CREATOR.displayName} portfolio (opens in a new tab)`}
                title="Portfolio"
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={`mailto:${CREATOR.email}`}
                className={socialClass}
                aria-label={`Email ${CREATOR.displayName}`}
                title="Email"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3">
            {renderColumn('Explore', EXPLORE)}
            {renderColumn('Company', COMPANY)}
            {renderColumn('Legal', LEGAL)}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-slate-200/80 pt-4 text-[11px] text-slate-500 dark:border-white/[.07] dark:text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="max-w-3xl leading-5">© {year} NOVA Tools. All rights reserved.</p>
          <p className="leading-5">Browser-based utilities · Private by design where tools run locally.</p>
        </div>
      </div>
    </footer>
  );
};
