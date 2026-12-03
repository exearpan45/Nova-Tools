import React from 'react';

interface NovaLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showText?: boolean;
  className?: string;
  animated?: boolean;
}

export const NovaLogo: React.FC<NovaLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  animated = false,
}) => {
  const sizeMap = {
    xs: { icon: 22, text: 'text-sm', gap: 'gap-2' },
    sm: { icon: 28, text: 'text-base', gap: 'gap-2' },
    md: { icon: 36, text: 'text-xl', gap: 'gap-2.5' },
    lg: { icon: 46, text: 'text-2xl', gap: 'gap-3' },
    xl: { icon: 58, text: 'text-3xl', gap: 'gap-3' },
    hero: { icon: 76, text: 'text-4xl md:text-5xl', gap: 'gap-3.5' },
  };
  const current = sizeMap[size];

  return (
    <div className={`inline-flex items-center ${current.gap} select-none ${className}`}>
      <img
        src="/nova-brand.svg?v=nova-brand-20261203-v3"
        alt=""
        aria-hidden="true"
        width={current.icon}
        height={current.icon}
        draggable={false}
        className={`shrink-0 rounded-[27%] shadow-lg shadow-violet-950/20 ring-1 ring-white/15 ${animated ? 'transition-transform duration-300 hover:-rotate-3 hover:scale-105' : ''}`}
      />

      {showText && (
        <span className={`inline-flex items-baseline whitespace-nowrap font-black tracking-[-.055em] text-slate-950 dark:text-white ${current.text}`}>
          NOVA<span className="ml-1 bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">Tools</span>
        </span>
      )}
    </div>
  );
};
