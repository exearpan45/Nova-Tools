import React from 'react';
import { useNova } from '../context/NovaContext';

interface FooterProps {
  onNavigate?: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { navigate } = useNova();
  const handleNav = onNavigate || navigate;
  return (
    <footer className="w-full border-t border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#080D1C] mt-auto transition-colors no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          {/* Brand & Slogan */}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm tracking-tight text-neutral-900 dark:text-neutral-100">
                NOVA <span className="text-blue-700 dark:text-blue-300 font-medium">Tools</span>
              </span>
            </div>
            <p className="text-xs text-neutral-700 dark:text-neutral-300 mt-1">
              Simple tools. Done well.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-600 dark:text-neutral-400">
            <button
              id="footer-link-dashboard"
              onClick={() => handleNav('/dashboard')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Dashboard
            </button>
            <button
              id="footer-link-workspace"
              onClick={() => handleNav('/workspace')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Workspace
            </button>
            <button
              id="footer-link-changelog"
              onClick={() => handleNav('/changelog')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              What's New
            </button>
            <button
              id="footer-link-tools"
              onClick={() => handleNav('/tools')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Tools
            </button>
            <button
              id="footer-link-guides"
              onClick={() => handleNav('/guides')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Guides
            </button>
            <button
              id="footer-link-about"
              onClick={() => handleNav('/about')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              id="footer-link-contact"
              onClick={() => handleNav('/contact')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              id="footer-link-privacy"
              onClick={() => handleNav('/privacy-policy')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <button
              id="footer-link-terms"
              onClick={() => handleNav('/terms')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Terms
            </button>
            <button
              id="footer-link-cookies"
              onClick={() => handleNav('/cookie-policy')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Cookies
            </button>
            <button
              id="footer-link-disclaimer"
              onClick={() => handleNav('/disclaimer')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Disclaimer
            </button>
          </nav>
        </div>

        <div className="mt-6 pt-6 border-t border-neutral-100 dark:border-neutral-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-neutral-700 dark:text-neutral-300">
          <p>Created by Arpan Goswami</p>
          <p>© 2026 Copyright Arpan Goswami. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};
