import React from 'react';
import { Home, Grid, Search, Star, LayoutDashboard, Settings } from 'lucide-react';
import { useNova } from '../context/NovaContext';

export const MobileNav: React.FC = () => {
  const { currentPath, navigate, setSearchOpen, favorites } = useNova();

  const navItems = [
    { id: 'home', label: 'Home', icon: Home, path: '/', action: () => navigate('/') },
    { id: 'tools', label: 'Tools', icon: Grid, path: '/tools', action: () => navigate('/tools') },
    { id: 'search', label: 'Search', icon: Search, action: () => setSearchOpen(true) },
    { id: 'quick', label: 'Quick', icon: Star, path: '/favorites', badge: favorites.length, action: () => navigate('/favorites') },
    {
      id: 'workspace',
      label: 'Workspace',
      icon: LayoutDashboard,
      path: '/workspace',
      action: () => navigate('/workspace'),
    },
    { id: 'settings', label: 'Settings', icon: Settings, path: '/settings', action: () => navigate('/settings') },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl px-1 flex items-center justify-between gap-0 shadow-[0_-8px_30px_rgba(2,8,23,0.12)] transition-colors select-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        minHeight: 'calc(58px + env(safe-area-inset-bottom, 0px))',
      }}
      aria-label="Mobile navigation"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.path && currentPath === item.path;

        return (
          <button
            key={item.id}
            type="button"
            onClick={item.action}
            aria-current={isActive ? 'page' : undefined}
            aria-label={item.id === 'quick' ? `Quick access to favorites${favorites.length ? `, ${favorites.length} saved tools` : ''}` : item.label}
            className={`flex flex-1 min-w-0 max-w-[88px] flex-col items-center justify-center h-[54px] px-0.5 rounded-xl text-[9px] min-[380px]:text-[10px] font-medium transition-all active:scale-95 relative ${
              isActive
                ? 'nova-accent-text font-bold'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <div className="relative">
              <Icon
                aria-hidden="true"
                className={`w-[17px] h-[17px] mb-0.5 transition-transform ${
                  isActive ? 'scale-110 stroke-[2.4]' : 'stroke-[1.8]'
                }`}
                style={isActive ? { color: 'var(--nova-accent)' } : undefined}
              />
              {item.badge !== undefined && item.badge > 0 && (
                <span className="nova-accent-bg absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 flex items-center justify-center text-[8px] font-mono font-bold rounded-full leading-none">
                  {item.badge}
                </span>
              )}
            </div>
            <span className="tracking-tight leading-none whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
