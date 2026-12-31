import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home, LayoutGrid, Search, PanelsTopLeft, MoreHorizontal, X,
  LayoutDashboard, BookOpen, History, GitBranch, Star, Settings, Sparkles, Info, Mail,
  MessageSquare, FileText, ShieldCheck, Scale, Cookie, AlertTriangle, ChevronUp,
  type LucideIcon,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';

type SheetAction = 'astra' | 'feedback';

interface MoreItem {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  path?: string;
  action?: SheetAction;
  badge?: number;
}

interface MoreGroup {
  id: string;
  label: string;
  items: MoreItem[];
}

/** Fixed paths that make the "More" dock item active. */
const MORE_PATHS = new Set([
  '/dashboard', '/visual-finder', '/guides', '/workflows', '/favorites', '/recent',
  '/changelog', '/whats-new', '/settings', '/about', '/contact', '/feedback',
  '/privacy', '/privacy-policy', '/terms', '/disclaimer', '/cookie-policy',
]);

/**
 * NOVA mobile dock — five thumb-friendly destinations at every phone width:
 * Home, Explore, Search (centre), Workspace and More. More opens a sheet with
 * every secondary destination, grouped and keyboard accessible.
 *
 * The dock steps out of the way while the on-screen keyboard, the navigation
 * drawer, a modal dialog or search is open, and can be switched off entirely in
 * Settings → Navigation (the top-bar menu button always opens the drawer).
 */
export const MobileNav: React.FC = () => {
  const {
    currentPath, navigate, setSearchOpen, favorites, settings,
    mobileNavOpen, searchOpen, tourOpen, shortcutsOpen, notificationsOpen,
  } = useNova();
  const [moreOpen, setMoreOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [otherDialogOpen, setOtherDialogOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const pathname = (currentPath || '/').split('#')[0].split('?')[0] || '/';
  const isActive = (path?: string) =>
    Boolean(path && (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)));
  const showDock = settings.bottomNav !== false;
  const showBadges = settings.dockBadges !== false;
  const savedCount = favorites.length;

  // Step the dock out of the way while the on-screen keyboard is open so it
  // never sits on top of a focused field, then bring it back when typing ends.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => {
      const shrunk = window.innerHeight - viewport.height > 150;
      setKeyboardOpen(shrunk);
      if (shrunk) setMoreOpen(false);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  // Hide the dock when any other modal dialog (search, feedback, mini apps,
  // upload/confirm panels built on aria-modal) is in the DOM.
  useEffect(() => {
    const check = () => {
      const modal = document.querySelector('[aria-modal="true"]:not(#nova-dock-more)');
      setOtherDialogOpen(Boolean(modal));
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal'] });
    return () => observer.disconnect();
  }, []);

  // Close the sheet after navigating anywhere.
  useEffect(() => {
    setMoreOpen(false);
  }, [currentPath]);

  // Hidden when the user turned the dock off, so the sheet must not linger.
  useEffect(() => {
    if (!showDock) setMoreOpen(false);
  }, [showDock]);

  const closeMore = useCallback((restoreFocus = false) => {
    setMoreOpen(false);
    if (restoreFocus) window.setTimeout(() => moreButtonRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMore(true);
        return;
      }
      if (event.key !== 'Tab') return;
      const container = sheetRef.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      sheetRef.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) window.setTimeout(() => previousFocus.focus(), 0);
    };
  }, [moreOpen, closeMore]);

  const runAction = (action: SheetAction) => {
    closeMore();
    window.setTimeout(() => {
      if (action === 'astra') window.dispatchEvent(new CustomEvent('nova:open-assistant'));
      if (action === 'feedback') window.dispatchEvent(new CustomEvent('nova:feedback:open', { detail: {} }));
    }, 0);
  };

  const moreGroups: MoreGroup[] = [
    {
      id: 'explore',
      label: 'Explore',
      items: [
        { id: 'dashboard', label: 'Dashboard', hint: 'Your overview', icon: LayoutDashboard, path: '/dashboard' },
        { id: 'visual-finder', label: 'Visual Finder', hint: 'Describe the job, find the tool', icon: Sparkles, path: '/visual-finder' },
        { id: 'guides', label: 'Guides', hint: 'Step-by-step walkthroughs', icon: BookOpen, path: '/guides' },
        { id: 'workflows', label: 'NOVA Flow', hint: 'Chain tools into pipelines', icon: GitBranch, path: '/workflows' },
        { id: 'astra', label: 'ASTRA', hint: 'Ask the NOVA assistant', icon: MessageSquare, action: 'astra' },
      ],
    },
    {
      id: 'library',
      label: 'Your library',
      items: [
        { id: 'favorites', label: 'Favorites', hint: savedCount === 0 ? 'No saved tools yet' : `${savedCount} saved ${savedCount === 1 ? 'tool' : 'tools'}`, icon: Star, path: '/favorites', badge: savedCount },
        { id: 'recent', label: 'Recently used', hint: 'Pick up where you left off', icon: History, path: '/recent' },
        { id: 'changelog', label: 'What’s New', hint: 'Release notes', icon: FileText, path: '/changelog' },
      ],
    },
    {
      id: 'nova',
      label: 'NOVA & help',
      items: [
        { id: 'settings', label: 'Settings', hint: 'Appearance, dock, privacy', icon: Settings, path: '/settings' },
        { id: 'about', label: 'About NOVA', hint: 'Version and credits', icon: Info, path: '/about' },
        { id: 'contact', label: 'Help & Contact', hint: 'Questions and support', icon: Mail, path: '/contact' },
        { id: 'feedback', label: 'Send feedback', hint: 'Tell us what to improve', icon: MessageSquare, action: 'feedback' },
        { id: 'privacy', label: 'Privacy Policy', hint: 'How your data stays local', icon: ShieldCheck, path: '/privacy' },
        { id: 'terms', label: 'Terms of Use', hint: 'Using NOVA Tools', icon: Scale, path: '/terms' },
        { id: 'cookie-policy', label: 'Cookie Policy', hint: 'Local storage and consent', icon: Cookie, path: '/cookie-policy' },
        { id: 'disclaimer', label: 'Disclaimer', hint: 'Limits of browser tools', icon: AlertTriangle, path: '/disclaimer' },
      ],
    },
  ];

  const moreActive = MORE_PATHS.has(pathname) || Array.from(MORE_PATHS).some((path) => path !== '/whats-new' && pathname.startsWith(`${path}/`));
  const suppressed =
    keyboardOpen || mobileNavOpen || searchOpen || tourOpen || shortcutsOpen || notificationsOpen || otherDialogOpen;

  if (!showDock) return null;

  const dockItems: { id: string; label: string; icon: LucideIcon; path?: string; emphasis?: boolean; active: boolean; onClick: () => void; ariaLabel: string }[] = [
    { id: 'home', label: 'Home', icon: Home, path: '/', active: pathname === '/', onClick: () => navigate('/'), ariaLabel: 'Home' },
    { id: 'explore', label: 'Explore', icon: LayoutGrid, path: '/tools', active: isActive('/tools') || isActive('/categories'), onClick: () => navigate('/tools'), ariaLabel: 'Explore all tools' },
    {
      id: 'search', label: 'Search', icon: Search, emphasis: true, active: searchOpen,
      onClick: () => { closeMore(); setSearchOpen(true); }, ariaLabel: 'Search NOVA',
    },
    { id: 'workspace', label: 'Workspace', icon: PanelsTopLeft, path: '/workspace', active: isActive('/workspace'), onClick: () => navigate('/workspace'), ariaLabel: 'Workspace' },
    {
      id: 'more', label: 'More', icon: moreOpen ? X : MoreHorizontal, active: moreActive || moreOpen,
      onClick: () => setMoreOpen((open) => !open),
      ariaLabel: 'More navigation',
    },
  ];

  return (
    <nav
      className={`n26-dock md:hidden fixed inset-x-0 bottom-0 z-40 select-none nm-dock${suppressed ? ' is-suppressed' : ''}${moreOpen ? ' is-more-open' : ''}`}
      aria-label="Mobile navigation"
      aria-hidden={suppressed ? true : undefined}
    >
      {moreOpen && !suppressed && (
        <div className="n26-dock-layer nm-dock-layer">
          <button
            type="button"
            className="n26-dock-scrim"
            aria-label="Close more navigation"
            tabIndex={-1}
            onClick={() => closeMore(true)}
          />
          <div
            id="nova-dock-more"
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="More navigation"
            className="n26-dock-sheet nm-dock-sheet"
          >
            <div className="n26-dock-sheet-head nm-dock-sheet-head">
              <div>
                <p className="nm-dock-sheet-kicker">More in NOVA</p>
                <p className="nm-dock-sheet-title">Every destination, one tap away</p>
              </div>
              <button
                type="button"
                className="n26-dock-sheet-close"
                aria-label="Close more navigation"
                onClick={() => closeMore(true)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="nm-dock-sheet-body">
              {moreGroups.map((group) => (
                <section key={group.id} className="nm-dock-group" aria-label={group.label}>
                  <h3 className="nm-dock-group-title">{group.label}</h3>
                  <div className="nm-dock-group-grid">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = item.path ? isActive(item.path) || (item.path === '/changelog' && pathname === '/whats-new') : false;
                      const badge = showBadges && item.badge && item.badge > 0 ? item.badge : 0;
                      if (item.path) {
                        return (
                          <a
                            key={item.id}
                            href={item.path}
                            className={`n26-dock-sheet-item nm-dock-sheet-item${active ? ' is-active' : ''}`}
                            aria-current={active ? 'page' : undefined}
                            onClick={(event) => {
                              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                              event.preventDefault();
                              closeMore();
                              navigate(item.path as string);
                            }}
                          >
                            <span className="n26-dock-sheet-icon" aria-hidden="true"><Icon className="h-[18px] w-[18px]" /></span>
                            <span className="n26-dock-sheet-copy">
                              <strong>{item.label}{badge > 0 && <span className="nm-dock-sheet-badge"> · {badge}</span>}</strong>
                              <small>{item.hint}</small>
                            </span>
                          </a>
                        );
                      }
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="n26-dock-sheet-item nm-dock-sheet-item"
                          onClick={() => item.action && runAction(item.action)}
                        >
                          <span className="n26-dock-sheet-icon" aria-hidden="true"><Icon className="h-[18px] w-[18px]" /></span>
                          <span className="n26-dock-sheet-copy">
                            <strong>{item.label}</strong>
                            <small>{item.hint}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="n26-dock-surface nm-dock-surface">
        {dockItems.map((item) => {
          const Icon = item.icon;
          const badge = item.id === 'more' && showBadges && savedCount > 0 ? savedCount : 0;
          return (
            <button
              key={item.id}
              ref={item.id === 'more' ? moreButtonRef : undefined}
              type="button"
              onClick={item.onClick}
              aria-current={item.active && item.id !== 'more' ? 'page' : undefined}
              aria-label={item.id === 'more' ? `More navigation${badge ? `, ${badge} saved` : ''}` : item.ariaLabel}
              aria-haspopup={item.id === 'more' ? 'dialog' : undefined}
              aria-expanded={item.id === 'more' ? moreOpen : undefined}
              aria-controls={item.id === 'more' ? 'nova-dock-more' : undefined}
              className={`n26-dock-item${item.active ? ' is-active' : ''}${item.emphasis ? ' is-search' : ''}${item.id === 'more' && moreOpen ? ' is-open' : ''}`}
            >
              <span className="n26-dock-icon">
                <Icon aria-hidden="true" />
                {badge > 0 && (
                  <span className="n26-dock-badge" aria-hidden="true">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span className="n26-dock-label">{item.label}</span>
              {item.id === 'more' && (
                <ChevronUp className={`nm-dock-chevron${moreOpen ? ' is-open' : ''}`} size={11} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileNav;
