import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen, Calculator, ChevronLeft, ChevronRight, Code2, Database, Globe, GraduationCap,
  Image, Palette, PenTool, QrCode, ShieldCheck, Sparkles, Timer, Type, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useNova } from '../context/NovaContext';
import { SUITE_LIST } from '../data/suitesData';
import { SUITE_ROUTE_BY_ID } from '../data/suiteLandingPages';
import { TOOL_CATALOG_BY_SLUG as TOOLS_BY_SLUG } from '../data/toolCatalog.generated';
import type { ToolSuite } from '../types';
import {
  SIDEBAR_SECTIONS,
  type SidebarBadgeKey,
  type SidebarNavItem,
  type SidebarNavSection,
} from '../config/navigation';

const SUITE_ICONS: Record<ToolSuite, LucideIcon> = {
  image: Image,
  pdf: BookOpen,
  text: Type,
  developer: Code2,
  student: GraduationCap,
  calculators: Calculator,
  web: Globe,
  design: Palette,
  security: ShieldCheck,
  data: Database,
  writing: PenTool,
  utility: Wrench,
  everyday: Wrench,
  kit: Sparkles,
};

interface ResolvedNavItem extends SidebarNavItem {
  badge?: number;
}

interface ResolvedNavSection extends Omit<SidebarNavSection, 'items'> {
  items: ResolvedNavItem[];
}

// Settings stays available from the top-bar control on desktop and the mobile
// dock, so it does not need a second entry inside the Explore sidebar/drawer.
const NON_SIDEBAR_PATHS = new Set(['/settings']);

export function visibleSidebarSections(sections: ResolvedNavSection[]): ResolvedNavSection[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !NON_SIDEBAR_PATHS.has(item.path)),
    }))
    .filter((section) => section.items.length > 0);
}

export function useResolvedSections(): ResolvedNavSection[] {
  const { favorites, recentTools, snippets } = useNova();
  return useMemo(() => {
    const counts: Record<SidebarBadgeKey, number> = {
      favorites: favorites.length,
      recent: recentTools.length,
      snippets: snippets.length,
    };
    const sections: ResolvedNavSection[] = [];
    for (const section of SIDEBAR_SECTIONS) {
      sections.push({
        ...section,
        items: section.items.map((item) => ({
          ...item,
          badge: item.badgeKey ? counts[item.badgeKey] : undefined,
        })),
      });
      if (section.id === 'studios') {
        sections.push({
          id: 'utilities',
          label: 'Utilities',
          items: SUITE_LIST.map((suite) => {
            const Icon = SUITE_ICONS[suite.id] || Sparkles;
            return {
              id: `suite-${suite.id}`,
              label: suite.name,
              icon: Icon,
              path: `/tools?suite=${suite.id}`,
              accent: suite.accentColor,
            };
          }),
        });
      }
    }
    return sections;
  }, [favorites.length, recentTools.length, snippets.length]);
}

export function isSidebarItemActive(item: SidebarNavItem, currentPath: string): boolean {
  const cleanPath = currentPath.split('#')[0] || '/';
  const [pathname, rawQuery = ''] = cleanPath.split('?');
  const params = new URLSearchParams(rawQuery);

  if (item.path === '/') return pathname === '/' || pathname === '';
  if (item.path === '/tools') return pathname === '/tools' && !params.get('suite');
  if (item.path === '/changelog') return pathname === '/changelog' || pathname === '/whats-new';
  if (item.path === '/guides') return pathname === '/guides' || pathname.startsWith('/guides/');

  if (item.path.startsWith('/tools?suite=')) {
    const suiteId = item.path.slice('/tools?suite='.length);
    if (pathname === '/tools' && params.get('suite') === suiteId) return true;
    if (SUITE_ROUTE_BY_ID[suiteId as ToolSuite] === pathname) return true;
    if (pathname.startsWith('/tools/')) {
      const activeTool = TOOLS_BY_SLUG.get(pathname.slice('/tools/'.length));
      return activeTool?.suite === suiteId;
    }
    return false;
  }

  return pathname === item.path || pathname.startsWith(`${item.path}/`);
}

interface SidebarNavProps {
  sections: ResolvedNavSection[];
  collapsed?: boolean;
  currentPath: string;
  onNavigate: (path: string) => void;
  onItemHover?: (label: string, element: HTMLElement) => void;
  onItemLeave?: () => void;
}

const SidebarNavList: React.FC<SidebarNavProps> = ({
  sections,
  collapsed = false,
  currentPath,
  onNavigate,
  onItemHover,
  onItemLeave,
}) => (
  <div>
    {sections.map((section, sectionIndex) => (
      <section key={section.id} aria-label={section.label}>
        {sectionIndex > 0 && <div className="nova-sidebar-divider" aria-hidden="true" />}
        {collapsed
          ? <span className="sr-only">{section.label}</span>
          : <span className="nova-sidebar-section-title">{section.label}</span>}
        <div className="space-y-1" role="list">
          {section.items.map((item) => {
            const Icon = item.icon;
            const isActive = isSidebarItemActive(item, currentPath);
            const badge = item.badge ?? 0;
            const accessibleLabel = `${item.label}${badge > 0 ? `, ${badge}` : ''}`;
            return (
              <div key={item.id} role="listitem">
                <a
                  href={item.path}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                    event.preventDefault();
                    onItemLeave?.();
                    onNavigate(item.path);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={collapsed ? accessibleLabel : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  className="nova-sidebar-link"
                  onMouseEnter={collapsed && onItemHover ? (event) => onItemHover(accessibleLabel, event.currentTarget) : undefined}
                  onMouseLeave={collapsed ? onItemLeave : undefined}
                  onFocus={collapsed && onItemHover ? (event) => onItemHover(accessibleLabel, event.currentTarget) : undefined}
                  onBlur={collapsed ? onItemLeave : undefined}
                >
                  <span
                    className="nova-sidebar-icon"
                    style={item.accent ? ({ '--icon-color': item.accent } as React.CSSProperties) : undefined}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {!collapsed && <span className="nova-sidebar-link-label">{item.label}</span>}
                  {!collapsed && badge > 0 && <span className="nova-sidebar-badge">{badge > 999 ? '999+' : badge}</span>}
                  {collapsed && badge > 0 && <span className="nova-sidebar-badge-dot" aria-hidden="true" />}
                </a>
              </div>
            );
          })}
        </div>
      </section>
    ))}
  </div>
);

interface TooltipState {
  label: string;
  top: number;
  left: number;
}

export const Sidebar: React.FC = () => {
  const { currentPath, navigate, sidebarCollapsed, toggleSidebar } = useNova();
  const allSections = useResolvedSections();
  const sections = useMemo(() => visibleSidebarSections(allSections), [allSections]);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    if (!sidebarCollapsed) setTooltip(null);
  }, [sidebarCollapsed]);

  const showTooltip = (label: string, element: HTMLElement) => {
    if (!sidebarCollapsed) return;
    const rect = element.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
  };

  const handleNavigate = (path: string) => {
    setTooltip(null);
    navigate(path);
  };

  return (
    <aside
      className={`nova-sidebar hidden md:flex flex-col shrink-0 fixed left-0 bottom-0 z-30 border-r transition-all duration-300 ${sidebarCollapsed ? 'w-20 nova-sidebar--collapsed' : 'w-64'}`}
      aria-label="Explore navigation"
      data-collapsed={sidebarCollapsed ? 'true' : 'false'}
    >
      <div className={`nova-sidebar-header flex h-12 shrink-0 items-center border-b ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'}`}>
        {!sidebarCollapsed && (
          <span className="nova-sidebar-kicker inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[.18em] text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-violet-500 dark:text-violet-300" aria-hidden="true" /> Explore NOVA
          </span>
        )}
        <button
          type="button"
          onClick={() => { setTooltip(null); toggleSidebar(); }}
          className="nova-sidebar-collapse"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <div
        className="nova-sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
        onScroll={() => setTooltip(null)}
      >
        <SidebarNavList
          sections={sections}
          collapsed={sidebarCollapsed}
          currentPath={currentPath}
          onNavigate={handleNavigate}
          onItemHover={showTooltip}
          onItemLeave={() => setTooltip(null)}
        />
      </div>

      {sidebarCollapsed && tooltip && (
        <div
          className="nova-sidebar-tooltip"
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
        >
          {tooltip.label}
        </div>
      )}
    </aside>
  );
};

