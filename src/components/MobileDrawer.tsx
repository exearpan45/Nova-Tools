import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, BookOpen, Bot, ChevronDown, ChevronRight, Compass, Cookie, FileText, GitFork,
  History, Home, Info, LayoutDashboard, LayoutGrid, LifeBuoy, Mail, MessageSquare, PanelsTopLeft,
  Scale, Settings, ShieldCheck, Sparkles, Star, X,
  type LucideIcon,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { NovaLogo } from './NovaLogo';
import { AuthButtons } from '../auth/AuthButtons';
import { SIDEBAR_SECTIONS, type SidebarBadgeKey, type SidebarNavItem } from '../config/navigation';

type DrawerAction = 'astra' | 'feedback';

interface DrawerLink {
  id: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  path?: string;
  action?: DrawerAction;
  badge?: number;
  accent?: string;
}

interface DrawerGroupState {
  id: string;
  label: string;
  icon: LucideIcon;
  items: DrawerLink[];
  defaultOpen: boolean;
}

function cleanPath(currentPath: string): string {
  return (currentPath || '/').split('#')[0].split('?')[0] || '/';
}

/** Active-state rule for drawer links (handles nested tool, guide and legal routes). */
export function isDrawerPathActive(path: string | undefined, currentPath: string): boolean {
  if (!path) return false;
  const pathname = cleanPath(currentPath);
  if (path === '/') return pathname === '/';
  if (path === '/tools') return pathname === '/tools' || pathname.startsWith('/tools/');
  if (path === '/changelog') return pathname === '/changelog' || pathname === '/whats-new';
  if (path === '/guides') return pathname === '/guides' || pathname.startsWith('/guides/');
  if (path === '/privacy') return pathname === '/privacy' || pathname === '/privacy-policy';
  return pathname === path || pathname.startsWith(`${path}/`);
}

const PRIMARY_ITEMS: DrawerLink[] = [
  { id: 'home', label: 'Home', hint: 'Start page and quick finder', icon: Home, path: '/' },
  { id: 'dashboard', label: 'Dashboard', hint: 'Your overview and shortcuts', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'workspace', label: 'Workspace', hint: 'Notes, tasks, collections and snippets', icon: PanelsTopLeft, path: '/workspace' },
  { id: 'tools', label: 'All Tools', hint: 'Browse the full tool registry', icon: LayoutGrid, path: '/tools' },
  { id: 'visual-finder', label: 'Visual Finder', hint: 'Describe a job and get matched tools', icon: Sparkles, path: '/visual-finder' },
  { id: 'workflows', label: 'NOVA Flow', hint: 'Chain tools into repeatable pipelines', icon: GitFork, path: '/workflows' },
  { id: 'astra', label: 'ASTRA', hint: 'Ask the built-in NOVA assistant', icon: Bot, action: 'astra' },
  { id: 'guides', label: 'Guides', hint: 'Learning paths and step-by-step walkthroughs', icon: BookOpen, path: '/guides' },
];

const LIBRARY_ITEMS: DrawerLink[] = [
  { id: 'favorites', label: 'Favorites', hint: 'Tools you starred', icon: Star, path: '/favorites', badge: 0 },
  { id: 'recent', label: 'Recently used', hint: 'Resume a task', icon: History, path: '/recent', badge: 0 },
  { id: 'categories', label: 'Categories', hint: 'Browse by task category', icon: Compass, path: '/categories' },
];

const SUPPORT_ITEMS_BASE: DrawerLink[] = [
  { id: 'about', label: 'About NOVA', hint: 'Version, story and credits', icon: Info, path: '/about' },
  { id: 'changelog', label: 'What’s New', hint: 'Release notes', icon: FileText, path: '/changelog' },
  { id: 'contact', label: 'Help & Contact', hint: 'Questions and support', icon: Mail, path: '/contact' },
  { id: 'feedback', label: 'Send feedback', hint: 'Tell us what to improve', icon: MessageSquare, action: 'feedback' },
  { id: 'privacy', label: 'Privacy Policy', hint: 'How your data stays local', icon: ShieldCheck, path: '/privacy' },
  { id: 'terms', label: 'Terms of Use', hint: 'Using NOVA Tools', icon: Scale, path: '/terms' },
  { id: 'cookie-policy', label: 'Cookie Policy', hint: 'Local storage and consent', icon: Cookie, path: '/cookie-policy' },
  { id: 'disclaimer', label: 'Disclaimer', hint: 'Limits of browser-based tools', icon: AlertTriangle, path: '/disclaimer' },
];

interface DrawerGroupProps {
  group: DrawerGroupState;
  open: boolean;
  currentPath: string;
  onToggle: (id: string) => void;
  onNavigate: (path: string) => void;
  onAction: (action: DrawerAction) => void;
}

const DrawerGroup: React.FC<DrawerGroupProps> = ({ group, open, currentPath, onToggle, onNavigate, onAction }) => {
  const Icon = group.icon;
  const regionId = `nm-drawer-group-${group.id}`;
  return (
    <section className="nm-drawer-group" aria-label={group.label}>
      <button
        type="button"
        className={`nm-drawer-group-toggle${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => onToggle(group.id)}
      >
        <span className="nm-drawer-group-icon" aria-hidden="true"><Icon size={16} /></span>
        <span className="nm-drawer-group-label">{group.label}</span>
        <span className="nm-drawer-group-count">{group.items.length}</span>
        <ChevronDown size={16} aria-hidden="true" className="nm-drawer-group-chevron" />
      </button>
      <div id={regionId} className="nm-drawer-group-items" hidden={!open}>
        {group.items.map((item) => {
          const ItemIcon = item.icon;
          const active = isDrawerPathActive(item.path, currentPath);
          const badge = item.badge && item.badge > 0 ? item.badge : 0;
          if (item.path) {
            return (
              <a
                key={item.id}
                href={item.path}
                className={`nm-drawer-link nm-drawer-link--sub${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  event.preventDefault();
                  onNavigate(item.path as string);
                }}
              >
                <span className="nm-drawer-link-icon" aria-hidden="true" style={item.accent ? { color: item.accent } : undefined}>
                  <ItemIcon size={16} />
                </span>
                <span className="nm-drawer-link-copy">
                  <b>{item.label}</b>
                  {item.hint && <small>{item.hint}</small>}
                </span>
                {badge > 0 && <span className="nm-drawer-badge">{badge > 99 ? '99+' : badge}</span>}
                {active && <span className="nm-drawer-dot" aria-hidden="true" />}
              </a>
            );
          }
          return (
            <button
              key={item.id}
              type="button"
              className="nm-drawer-link nm-drawer-link--sub"
              onClick={() => item.action && onAction(item.action)}
            >
              <span className="nm-drawer-link-icon" aria-hidden="true"><ItemIcon size={16} /></span>
              <span className="nm-drawer-link-copy">
                <b>{item.label}</b>
                {item.hint && <small>{item.hint}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/**
 * NOVA mobile navigation drawer (below md). Slides in from the left with a
 * translucent backdrop, NOVA branding, grouped destinations, expandable
 * studio/legal groups, active indicator, focus trap, Escape and backdrop
 * dismissal, focus restoration and scroll lock, with account controls
 * available directly inside the mobile navigation.
 */
export const MobileSidebar: React.FC = () => {
  const { mobileNavOpen, setMobileNavOpen, currentPath, navigate, favorites, recentTools, snippets } = useNova();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const pathname = cleanPath(currentPath);

  const studiosItems = useMemo<DrawerLink[]>(() => {
    const section = SIDEBAR_SECTIONS.find((entry) => entry.id === 'studios');
    const counts: Record<SidebarBadgeKey, number> = {
      favorites: favorites.length,
      recent: recentTools.length,
      snippets: snippets.length,
    };
    return (section?.items || []).map((item: SidebarNavItem) => ({
      id: item.id,
      label: item.label,
      icon: item.icon,
      path: item.path,
      badge: item.badgeKey ? counts[item.badgeKey] : undefined,
    }));
  }, [favorites.length, recentTools.length, snippets.length]);

  const libraryItems = useMemo<DrawerLink[]>(
    () => LIBRARY_ITEMS.map((item) => ({
      ...item,
      badge: item.id === 'favorites' ? favorites.length : item.id === 'recent' ? recentTools.length : 0,
    })),
    [favorites.length, recentTools.length],
  );

  const groups: DrawerGroupState[] = useMemo(() => [
    {
      id: 'studios',
      label: 'Studios & hubs',
      icon: Sparkles,
      items: studiosItems,
      defaultOpen: studiosItems.some((item) => isDrawerPathActive(item.path, currentPath)),
    },
    {
      id: 'support',
      label: 'Help, legal & more',
      icon: LifeBuoy,
      items: SUPPORT_ITEMS_BASE,
      defaultOpen: SUPPORT_ITEMS_BASE.some((item) => isDrawerPathActive(item.path, currentPath)),
    },
  ], [studiosItems, currentPath]);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of groups) initial[group.id] = group.defaultOpen;
    return initial;
  });

  // Close the drawer whenever the route changes (clicking a link, back/forward).
  useEffect(() => {
    setMobileNavOpen(false);
  }, [currentPath, setMobileNavOpen]);

  // Each time the drawer opens, re-evaluate which groups should start expanded.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const next: Record<string, boolean> = {};
    for (const group of groups) {
      next[group.id] = group.items.some((item) => isDrawerPathActive(item.path, currentPath));
    }
    setOpenGroups((current) => ({ ...current, ...next }));
    // Only when opening; route changes close the drawer anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileNavOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const container = drawerRef.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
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

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      const previous = previousFocusRef.current;
      if (previous?.isConnected) window.setTimeout(() => previous.focus(), 0);
    };
  }, [mobileNavOpen, setMobileNavOpen]);

  if (!mobileNavOpen) return null;

  const close = () => setMobileNavOpen(false);
  const toggleGroup = (id: string) => setOpenGroups((current) => ({ ...current, [id]: !current[id] }));

  const handleNavigate = (path: string) => {
    setMobileNavOpen(false);
    navigate(path);
  };

  const handleAction = (action: DrawerAction) => {
    setMobileNavOpen(false);
    window.setTimeout(() => {
      if (action === 'astra') window.dispatchEvent(new CustomEvent('nova:open-assistant'));
      if (action === 'feedback') window.dispatchEvent(new CustomEvent('nova:feedback:open', { detail: {} }));
    }, 0);
  };

  const settingsActive = pathname === '/settings';

  return (
    <>
      <div className="nm-drawer-overlay" aria-hidden="true" onClick={close} />
      <div
        ref={drawerRef}
        id="nova-mobile-navigation"
        className="nm-drawer md:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="NOVA navigation"
      >
        <div className="nm-drawer-top">
          <a
            href="/"
            className="nm-drawer-brand"
            aria-label="NOVA Tools home"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              handleNavigate('/');
            }}
          >
            <NovaLogo size="md" showText />
          </a>
          <button
            ref={closeRef}
            type="button"
            className="nm-drawer-close"
            onClick={close}
            aria-label="Close navigation menu"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="nm-drawer-pin">
          <a
            href="/settings"
            className={`nm-drawer-settings${settingsActive ? ' is-active' : ''}`}
            aria-current={settingsActive ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              handleNavigate('/settings');
            }}
          >
            <span className="nm-drawer-settings-icon" aria-hidden="true"><Settings size={18} /></span>
            <span className="nm-drawer-settings-copy">
              <b>Settings Center</b>
              <small>Appearance, dock, privacy &amp; data</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </a>
        </div>

        <div className="nm-drawer-scroll">
          <nav aria-label="All NOVA destinations">
            <section className="nm-drawer-section" aria-labelledby="nm-drawer-primary-title">
              <h2 className="nm-drawer-section-title" id="nm-drawer-primary-title">Go to</h2>
              <div className="nm-drawer-list">
                {PRIMARY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isDrawerPathActive(item.path, currentPath);
                  if (item.path) {
                    return (
                      <a
                        key={item.id}
                        href={item.path}
                        className={`nm-drawer-link${active ? ' is-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                          event.preventDefault();
                          handleNavigate(item.path as string);
                        }}
                      >
                        <span className="nm-drawer-link-icon" aria-hidden="true"><Icon size={18} /></span>
                        <span className="nm-drawer-link-copy">
                          <b>{item.label}</b>
                          {item.hint && <small>{item.hint}</small>}
                        </span>
                        {active && <span className="nm-drawer-dot" aria-hidden="true" />}
                      </a>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="nm-drawer-link"
                      onClick={() => item.action && handleAction(item.action)}
                    >
                      <span className="nm-drawer-link-icon" aria-hidden="true"><Icon size={18} /></span>
                      <span className="nm-drawer-link-copy">
                        <b>{item.label}</b>
                        {item.hint && <small>{item.hint}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="nm-drawer-section" aria-labelledby="nm-drawer-library-title">
              <h2 className="nm-drawer-section-title" id="nm-drawer-library-title">Your library</h2>
              <div className="nm-drawer-list">
                {libraryItems.map((item) => {
                  const Icon = item.icon;
                  const active = isDrawerPathActive(item.path, currentPath);
                  const badge = item.badge && item.badge > 0 ? item.badge : 0;
                  return (
                    <a
                      key={item.id}
                      href={item.path}
                      className={`nm-drawer-link${active ? ' is-active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={(event) => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                        event.preventDefault();
                        handleNavigate(item.path as string);
                      }}
                    >
                      <span className="nm-drawer-link-icon" aria-hidden="true"><Icon size={18} /></span>
                      <span className="nm-drawer-link-copy">
                        <b>{item.label}</b>
                        {item.hint && <small>{item.hint}</small>}
                      </span>
                      {badge > 0 && <span className="nm-drawer-badge">{badge > 99 ? '99+' : badge}</span>}
                      {active && <span className="nm-drawer-dot" aria-hidden="true" />}
                    </a>
                  );
                })}
              </div>
            </section>

            {groups.map((group) => (
              <DrawerGroup
                key={group.id}
                group={group}
                open={Boolean(openGroups[group.id])}
                currentPath={currentPath}
                onToggle={toggleGroup}
                onNavigate={handleNavigate}
                onAction={handleAction}
              />
            ))}
          </nav>

          <div className="nm-drawer-account" aria-label="NOVA account">
          <AuthButtons />
        </div>

        <div className="nm-drawer-device" aria-label="Data stored on this device">
            <span className="nm-drawer-device-icon" aria-hidden="true"><ShieldCheck size={16} /></span>
            <div>
              <b>On this device only</b>
              <small>
                {favorites.length} saved {favorites.length === 1 ? 'tool' : 'tools'} · {recentTools.length} recently used · {snippets.length} {snippets.length === 1 ? 'snippet' : 'snippets'}.
                Your saved tools, recent activity and snippets on this device.
              </small>
            </div>
          </div>
        </div>

        <div className="nm-drawer-foot">
          <span>NOVA Tools · Pure Light</span>
          <span>Created and maintained by ARPAN GOSWAMI</span>
        </div>
      </div>
    </>
  );
};

export default MobileSidebar;
