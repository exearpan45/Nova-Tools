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
 * Single navigation registry for the Explore NOVA sidebar, the mobile drawer
 * and global search. Every destination is listed once here. Tool suite links
 * are appended from SUITE_LIST at render time, so a new suite appears
 * automatically and no suite count is hardcoded.
 */
export const SIDEBAR_SECTIONS: SidebarNavSection[] = [
  {
    id: 'main',
    label: 'Main',
    items: [
      { id: 'home', label: 'Home', icon: Home, path: '/' },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
      { id: 'tools', label: 'Explore Tools', icon: LayoutGrid, path: '/tools' },
      { id: 'visual-finder', label: 'Visual Finder', icon: Sparkles, path: '/visual-finder' },
      { id: 'categories', label: 'Categories', icon: Compass, path: '/categories' },
      { id: 'guides', label: 'Guides', icon: BookOpen, path: '/guides' },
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
