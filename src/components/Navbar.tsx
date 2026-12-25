import React, { useState, useRef, useEffect } from 'react';
import {
  Search, Sun, Moon, Menu, AppWindow,
  Calculator, StickyNote, Clock, Palette, ArrowLeftRight, Timer, FileText, Settings,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { NovaLogo } from './NovaLogo';
import { ScrollProgressBar } from './ScrollProgressBar';
import { MiniAppId } from '../types';
import { PRIMARY_NAV, isPrimaryNavActive } from '../config/navigation';

const isPlainLeftClick = (event: React.MouseEvent<HTMLAnchorElement>) =>
  !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0;

export const Navbar: React.FC = () => {
  const {
    currentPath,
    settings,
    updateSettings,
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

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'light' ? 'amoled' : 'light' });
  };

  const go = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    setMiniMenuOpen(false);
    navigate(path);
  };

  const miniAppOptions: { id: MiniAppId; label: string; icon: React.ElementType; color: string }[] = [
    { id: 'calculator', label: 'Calculator', icon: Calculator, color: 'text-cyan-500' },
    { id: 'notes', label: 'Quick Notes', icon: StickyNote, color: 'text-violet-500' },
    { id: 'timer', label: 'Mini Timer', icon: Clock, color: 'text-pink-500' },
    { id: 'color', label: 'Color Inspector', icon: Palette, color: 'text-emerald-500' },
    { id: 'converter', label: 'Unit Converter', icon: ArrowLeftRight, color: 'text-amber-500' },
    { id: 'stopwatch', label: 'Stopwatch', icon: Timer, color: 'text-sky-500' },
    { id: 'scratchpad', label: 'Quick Scratchpad', icon: FileText, color: 'text-indigo-500' },
  ];

  return (
    <header className="nova-topbar sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/92 backdrop-blur-xl transition-colors dark:border-slate-800/80 dark:bg-slate-950/92">
      <div className="nova-topbar-main mx-auto flex h-14 w-full max-w-[1600px] items-center gap-2 px-3 sm:gap-3 sm:px-5 lg:px-8">
        {/* Brand: NOVA logo is the single home link in the header. */}
        <a
          href="/"
          onClick={(event) => go(event, '/')}
          className="nova-topbar-brand inline-flex min-w-0 shrink-0 items-center rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          aria-label="NOVA Tools home"
        >
          <NovaLogo size="sm" showText />
        </a>

        {/* Desktop search entry */}
        <div className="ml-2 hidden flex-1 md:flex lg:ml-4">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="nova-search-trigger nova-hover-accent group flex w-full max-w-xs items-center justify-between rounded-xl border border-slate-200 bg-slate-100/70 px-3.5 py-2 text-xs text-slate-600 shadow-inner transition-all hover:bg-white dark:border-slate-800/90 dark:bg-slate-900/70 dark:hover:bg-slate-900 lg:max-w-md"
            aria-label="Search tools"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <span className="flex min-w-0 items-center gap-2.5 truncate">
              <Search className="h-4 w-4 shrink-0 text-violet-500 transition-colors group-hover:text-cyan-500" aria-hidden="true" />
              <span className="truncate text-slate-700 dark:text-slate-300">Search tools, studios, workflows…</span>
            </span>
            <kbd className="ml-2 hidden shrink-0 items-center gap-0.5 rounded-md border border-slate-300 bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:inline-flex">
              ⌘K
            </kbd>
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-2">
          {/* Mobile search entry */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="nova-search-trigger nova-topbar-control nova-hover-accent flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 text-slate-700 transition hover:bg-slate-200/70 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800/80 md:hidden"
            aria-label="Search tools"
            aria-keyshortcuts="Control+K Meta+K"
            title="Search tools"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Floating Mini Apps launcher */}
          <div className="relative hidden sm:block" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMiniMenuOpen((open) => !open)}
              className={`nova-topbar-control flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shadow-xs transition ${
                openMiniApps.length > 0
                  ? 'nova-accent-border nova-accent-text nova-accent-soft'
                  : 'nova-hover-accent border-slate-200 bg-slate-100/80 text-slate-700 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200'
              }`}
              aria-label="Open Mini Apps launcher"
              aria-haspopup="menu"
              aria-expanded={miniMenuOpen}
              title="Floating Mini Apps"
            >
              <AppWindow className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Mini Apps</span>
            </button>

            {miniMenuOpen && (
              <div
                className="animate-page-enter absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
                role="menu"
                aria-label="Floating Mini Apps"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  Floating Utilities
                </div>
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
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className={`h-3.5 w-3.5 ${opt.color}`} aria-hidden="true" />
                        <span>{opt.label}</span>
                      </span>
                      {active && <span className="text-[10px] font-bold text-cyan-500">Open</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="nova-topbar-control nova-hover-accent flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 text-slate-700 transition hover:bg-slate-200/70 active:scale-95 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800/80"
            aria-label={settings.theme === 'light' ? 'Use AMOLED dark mode' : 'Use light mode'}
            aria-pressed={settings.theme === 'light'}
            title={settings.theme === 'light' ? 'Use AMOLED dark mode' : 'Use light mode'}
          >
            {settings.theme !== 'light' ? (
              <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-cyan-600 transition-transform hover:-rotate-12 dark:text-cyan-400" aria-hidden="true" />
            )}
          </button>

          {/* Settings: active page indicator is exposed through aria-current. */}
          <a
            href="/settings"
            onClick={(event) => go(event, '/settings')}
            className={`nova-topbar-control nova-hover-accent hidden h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 md:flex ${
              pathname === '/settings'
                ? 'border-violet-400/60 bg-violet-500/10 text-violet-700 dark:border-violet-400/35 dark:text-violet-200'
                : 'border-slate-200 bg-slate-100/80 text-slate-700 hover:bg-slate-200/70 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800/80'
            }`}
            aria-label="Settings"
            aria-current={pathname === '/settings' ? 'page' : undefined}
            title="Settings"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="nova-hover-accent flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 text-slate-700 transition hover:bg-slate-200/70 active:scale-95 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800/80 md:hidden"
            aria-label="Open navigation menu"
            aria-controls="nova-mobile-navigation"
            aria-expanded={mobileNavOpen}
            title="Open navigation menu"
          >
            <Menu className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Desktop primary navigation row */}
      <nav className="nova-topbar-primary hidden border-t border-slate-200/70 dark:border-slate-800/70 md:block" aria-label="Primary navigation">
        <div className="mx-auto flex h-10 w-full max-w-[1600px] items-center gap-0.5 overflow-x-auto px-3 no-scrollbar sm:px-5 lg:px-8">
          {PRIMARY_NAV.map((item) => {
            const active = isPrimaryNavActive(item.path, currentPath);
            return (
              <a
                key={item.id}
                href={item.path}
                onClick={(event) => go(event, item.path)}
                className={`nova-topnav-link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                data-active={active ? 'true' : 'false'}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </nav>

      <ScrollProgressBar />
    </header>
  );
};
