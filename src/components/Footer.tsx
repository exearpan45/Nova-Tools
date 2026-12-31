import React from 'react';
import { ArrowUpRight, Github, Globe, Instagram, Mail } from 'lucide-react';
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
    <div className="atlas-footer-col">
      <h2>{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.id}>
            <a id={link.id} href={link.path} onClick={(event) => go(event, link.path)}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="atlas-footer no-print mt-auto w-full">
      <div className="atlas-footer-inner">
        <div className="atlas-footer-top">
          <div className="atlas-footer-brand">
            <a
              href="/"
              onClick={(event) => go(event, '/')}
              aria-label="NOVA Tools home"
            >
              <NovaLogo size="sm" showText />
            </a>
            <p>
              A composed browser toolkit for files, images, text, code and everyday work.
            </p>
            <div className="atlas-social" role="group" aria-label="Creator and social links">
              <a
                href={CREATOR.github}
                target="_blank"
                rel="noopener noreferrer"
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
                aria-label={`${CREATOR.displayName} portfolio (opens in a new tab)`}
                title="Portfolio"
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={`mailto:${CREATOR.email}`}
                aria-label={`Email ${CREATOR.displayName}`}
                title="Email"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="atlas-footer-statement">
            <p>Less hunting.<br />More finishing.</p>
            <a href="/tools" onClick={(event) => go(event, '/tools')}>
              Find a tool <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <nav aria-label="Footer navigation" className="atlas-footer-nav">
            {renderColumn('Explore', EXPLORE)}
            {renderColumn('Company', COMPANY)}
            {renderColumn('Legal', LEGAL)}
          </nav>
        </div>

        <div className="atlas-footer-bottom">
          <p>© {year} NOVA Tools. All rights reserved.</p>
          <p>Created and maintained by ARPAN GOSWAMI. Browser-based utilities, private by design where tools run locally.</p>
        </div>
      </div>
    </footer>
  );
};
