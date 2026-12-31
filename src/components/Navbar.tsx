import React, { useState, useRef, useEffect } from 'react';
import {
  Search, Menu, AppWindow,
  Calculator, StickyNote, Clock, Palette, ArrowLeftRight, Timer, FileText, Settings,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { NovaLogo } from './NovaLogo';
import { ScrollProgressBar } from './ScrollProgressBar';
import { MiniAppId } from '../types';
import { AuthButtons } from '../auth/AuthButtons';

const isPlainLeftClick = (event: React.MouseEvent<HTMLAnchorElement>) =>
  !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0;

const PRIMARY_NAV = [
  { label: 'Home', path: '/' },
  { label: 'Tools', path: '/tools' },
  { label: 'Categories', path: '/categories' },
  { label: 'Workspace', path: '/workspace' },
  { label: 'Guides', path: '/guides' },
];

const isNavActive = (pathname: string, path: string) => {
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
};

export const Navbar: React.FC = () => {
  const {
    currentPath,
    setSearchOpen,
    navigate,
    openMiniApp,
    openMiniApps,
    mobileNavOpen,
    setMobileNavOpen,
  } = useNova();

  const [miniMenuOpen, setMiniMenuOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pathname = (currentPath || '/').split('#')[0].split('?')[0] || '/';

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMiniMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMiniMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    setMiniMenuOpen(false);
  }, [currentPath]);

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    setMiniMenuOpen(false);
    navigate(path);
  };

  const miniAppOptions: { id: MiniAppId; label: string; icon: React.ElementType }[] = [
    { id: 'calculator', label: 'Calculator', icon: Calculator },
    { id: 'notes', label: 'Quick Notes', icon: StickyNote },
    { id: 'timer', label: 'Mini Timer', icon: Clock },
    { id: 'color', label: 'Color Inspector', icon: Palette },
    { id: 'converter', label: 'Unit Converter', icon: ArrowLeftRight },
    { id: 'stopwatch', label: 'Stopwatch', icon: Timer },
    { id: 'scratchpad', label: 'Quick Scratchpad', icon: FileText },
  ];

  return (
    <header className="atlas-topbar sticky top-0 z-40 w-full">
      <div className="atlas-topbar-inner">
        <a
          href="/"
          onClick={(event) => go(event, '/')}
          className="atlas-brand"
          aria-label="NOVA Tools home"
        >
          <NovaLogo size="sm" showText />
        </a>

        <nav className="atlas-nav" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(pathname, item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(event) => go(event, item.path)}
                className={`atlas-nav-link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="atlas-search-trigger"
          aria-label="Search tools"
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Search NOVA</span>
          <kbd>⌘K</kbd>
        </button>

        <div className="atlas-top-actions">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="atlas-icon-btn atlas-search-mobile"
            aria-label="Search tools"
            aria-keyshortcuts="Control+K Meta+K"
            title="Search tools"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="relative hidden sm:block" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMiniMenuOpen((open) => !open)}
              className={`atlas-mini-btn${openMiniApps.length > 0 ? ' is-live' : ''}`}
              aria-label="Open Mini Apps launcher"
              aria-haspopup="menu"
              aria-expanded={miniMenuOpen}
              title="Floating Mini Apps"
            >
              <AppWindow className="h-4 w-4" aria-hidden="true" />
              <span>Mini apps</span>
              {openMiniApps.length > 0 && <b>{openMiniApps.length}</b>}
            </button>

            {miniMenuOpen && (
              <div className="atlas-menu" role="menu" aria-label="Floating Mini Apps">
                <div className="atlas-menu-label">Floating utilities</div>
                {miniAppOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = openMiniApps.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        openMiniApp(opt.id);
                        setMiniMenuOpen(false);
                      }}
                      className="atlas-menu-item"
                    >
                      <span><Icon className="h-4 w-4" aria-hidden="true" /> {opt.label}</span>
                      {active && <small>Open</small>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <a
            href="/settings"
            onClick={(event) => go(event, '/settings')}
            className={`atlas-icon-btn atlas-settings-link${pathname === '/settings' ? ' is-active' : ''}`}
            aria-label="Settings"
            aria-current={pathname === '/settings' ? 'page' : undefined}
            title="Settings"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </a>

          <AuthButtons />

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="atlas-icon-btn atlas-menu-btn"
            aria-label="Open navigation menu"
            aria-controls="nova-mobile-navigation"
            aria-expanded={mobileNavOpen}
            title="Open navigation menu"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <ScrollProgressBar />
    </header>
  );
};
