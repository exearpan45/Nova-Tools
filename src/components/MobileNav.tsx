import React from 'react';
import { Home, Grid2X2, Search, Star, PanelsTopLeft, Settings } from 'lucide-react';
import { useNova } from '../context/NovaContext';

export const MobileNav: React.FC = () => {
  const { currentPath, navigate, setSearchOpen, favorites } = useNova();

  const navItems = [
    { id: 'home', label: 'Home', icon: Home, path: '/', action: () => navigate('/') },
    { id: 'tools', label: 'Explore', icon: Grid2X2, path: '/tools', action: () => navigate('/tools') },
    { id: 'search', label: 'Search', icon: Search, action: () => setSearchOpen(true) },
    { id: 'quick', label: 'Saved', icon: Star, path: '/favorites', badge: favorites.length, action: () => navigate('/favorites') },
    { id: 'workspace', label: 'Workspace', icon: PanelsTopLeft, path: '/workspace', action: () => navigate('/workspace') },
    { id: 'settings', label: 'Settings', icon: Settings, path: '/settings', action: () => navigate('/settings') },
  ];

  return (
    <nav
      className="nova-mobile-dock md:hidden fixed inset-x-0 bottom-0 z-40 px-2 pt-2 select-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
      aria-label="Mobile navigation"
    >
      <div className="nova-mobile-dock-surface mx-auto flex w-full max-w-xl items-center justify-around gap-0.5 rounded-[1.45rem] border px-1.5 py-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const pathname = (currentPath || '/').split('#')[0].split('?')[0] || '/';
          const isActive = Boolean(item.path && (
            item.path === '/'
              ? pathname === '/'
              : pathname === item.path || pathname.startsWith(item.path + '/')
          ));

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.id === 'quick'
                ? `Saved tools${favorites.length ? `, ${favorites.length} saved` : ''}`
                : item.label}
              className={`nova-mobile-dock-item group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0 py-2 text-[10px] font-semibold leading-none transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nova-accent)] focus-visible:ring-offset-2 ${isActive ? 'is-active' : ''}`}
            >
              <span className="relative flex h-6 items-center justify-center">
                {isActive && <span className="nova-mobile-dock-active-glow" aria-hidden="true" />}
                <Icon
                  aria-hidden="true"
                  className={`relative z-[1] h-[19px] w-[19px] transition-transform duration-200 ${isActive ? 'scale-110 stroke-[2.3]' : 'stroke-[1.8] group-hover:-translate-y-0.5'}`}
                />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="nova-mobile-dock-badge absolute -right-3 -top-1 z-[2] flex h-[15px] min-w-[15px] items-center justify-center rounded-full px-1 text-[8px] font-bold leading-none">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
              {isActive && <span className="nova-mobile-dock-indicator" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
