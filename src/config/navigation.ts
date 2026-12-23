import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  Clipboard,
  Code2,
  Compass,
  Cpu,
  FileText,
  GitFork,
  History,
  Home,
  Info,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  PanelsTopLeft,
  Palette,
  QrCode,
  Settings,
  Sparkles,
  Star,
  Timer,
} from 'lucide-react';

export type SidebarBadgeKey = 'favorites' | 'recent' | 'snippets';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  path: string;
  badgeKey?: SidebarBadgeKey;
  /** Optional accent for suite entries. */
  accent?: string;
}

export interface SidebarNavSection {
  id: 'main' | 'productivity' | 'studios' | 'utilities' | 'account';
  label: string;
  items: SidebarNavItem[];
}

/**
 * Single navigation registry for the desktop sidebar and the mobile drawer.
 * Every destination that existed in the earlier sidebar is kept here.
 * Tool suite links are appended from SUITE_LIST at render time, so a new
 * suite appears automatically and no suite count is hardcoded.
 */
/**
 * Primary top navigation. These destinations live in the top bar on desktop
 * and at the top of the mobile drawer, so the sidebar only holds secondary
 * discovery destinations. No destination is repeated inside the rendered nav.
 */
export const PRIMARY_NAV: SidebarNavItem[] = [
  { id: 'primary-home', label: 'Home', icon: Home, path: '/' },
  { id: 'primary-dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'primary-tools', label: 'Tools', icon: LayoutGrid, path: '/tools' },
  { id: 'primary-workspace', label: 'Workspace', icon: PanelsTopLeft, path: '/workspace' },
  { id: 'primary-changelog', label: "What's New", icon: FileText, path: '/changelog' },
  { id: 'primary-guides', label: 'Guides', icon: BookOpen, path: '/guides' },
  { id: 'primary-about', label: 'About', icon: Info, path: '/about' },
  { id: 'primary-contact', label: 'Contact', icon: Mail, path: '/contact' },
];

export const PRIMARY_NAV_PATHS = new Set(PRIMARY_NAV.map((item) => item.path));

/** True when a primary navigation item matches the current SPA route. */
export function isPrimaryNavActive(itemPath: string, currentPath: string): boolean {
  const cleanPath = (currentPath || '/').split('#')[0] || '/';
  const pathname = cleanPath.split('?')[0] || '/';
  if (itemPath === '/') return pathname === '/' || pathname === '';
  if (itemPath === '/tools') return pathname === '/tools' || pathname.startsWith('/tools/');
  if (itemPath === '/changelog') return pathname === '/changelog' || pathname === '/whats-new';
  if (itemPath === '/guides') return pathname === '/guides' || pathname.startsWith('/guides/');
  if (itemPath === '/workspace') return pathname === '/workspace' || pathname === '/clipboard-vault';
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

export const SIDEBAR_SECTIONS: SidebarNavSection[] = [
  {
    id: 'main',
    label: 'Main',
    items: [
      { id: 'home', label: 'Home', icon: Home, path: '/' },
      { id: 'tools', label: 'Explore Tools', icon: LayoutGrid, path: '/tools' },
      { id: 'visual-finder', label: 'Visual Finder', icon: Sparkles, path: '/visual-finder' },
      { id: 'categories', label: 'Categories', icon: Compass, path: '/categories' },
    ],
  },
  {
    id: 'productivity',
    label: 'Productivity',
    items: [
      { id: 'workspace', label: 'Workspace', icon: LayoutDashboard, path: '/workspace' },
      { id: 'workflows', label: 'NOVA Flow', icon: GitFork, path: '/workflows' },
    ],
  },
  {
    id: 'studios',
    label: 'Studios & Hubs',
    items: [
      { id: 'file-studio', label: 'File Studio', icon: Layers, path: '/file-studio' },
      { id: 'developer-lab', label: 'Developer Lab', icon: Code2, path: '/developer-lab' },
      { id: 'design-studio', label: 'Design Studio', icon: Palette, path: '/design-studio' },
      { id: 'qr-studio', label: 'QR Studio', icon: QrCode, path: '/qr-studio' },
      { id: 'focus', label: 'Focus Studio', icon: Timer, path: '/focus' },
      { id: 'learning-hub', label: 'Learning Hub', icon: BookOpen, path: '/learning-hub' },
      { id: 'browser-utilities', label: 'Browser Utils', icon: Cpu, path: '/browser-utilities' },
      { id: 'clipboard-vault', label: 'Snippets Vault', icon: Clipboard, path: '/clipboard-vault', badgeKey: 'snippets' },
    ],
  },
  {
    id: 'account',
    label: 'Account & Support',
    items: [
      { id: 'favorites', label: 'Favorites', icon: Star, path: '/favorites', badgeKey: 'favorites' },
      { id: 'recent', label: 'Recently Used', icon: History, path: '/recent', badgeKey: 'recent' },
      { id: 'changelog', label: "What's New", icon: FileText, path: '/changelog' },
      { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
      { id: 'contact', label: 'Help & Contact', icon: Mail, path: '/contact' },
      { id: 'about', label: 'About NOVA', icon: Info, path: '/about' },
    ],
  },
];
