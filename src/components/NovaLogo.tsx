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
  const gradientId = React.useId().replace(/:/g, '');

  return (
    <div className={`inline-flex items-center ${current.gap} select-none ${className}`}>
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-[27%] shadow-lg shadow-violet-950/20 ring-1 ring-white/15 ${animated ? 'transition-transform duration-300 hover:-rotate-3 hover:scale-105' : ''}`}
        style={{
          width: current.icon,
          height: current.icon,
          background: 'linear-gradient(145deg, #17243f 0%, #101426 58%, #21153d 100%)',
        }}
        aria-hidden="true"
      >
        <svg width={current.icon * 0.78} height={current.icon * 0.78} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id={`nova-mark-gradient-${gradientId}`} x1="8" y1="7" x2="39" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#72F0F2" />
              <stop offset=".48" stopColor="#8B83FF" />
              <stop offset="1" stopColor="#D99BFF" />
            </linearGradient>
            <linearGradient id={`nova-mark-orbit-${gradientId}`} x1="10" y1="36" x2="39" y2="11" gradientUnits="userSpaceOnUse">
              <stop stopColor="#42D8E8" />
              <stop offset="1" stopColor="#B99AFF" />
            </linearGradient>
          </defs>
          <path d="M11 36V12.5C11 10.57 13.38 9.67 14.65 11.12L33.35 32.48C34.62 33.93 37 33.03 37 31.1V12" stroke={`url(#nova-mark-gradient-${gradientId})`} strokeWidth="6.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 39.5C17.5 41.5 30.5 37.5 39 8.5" stroke={`url(#nova-mark-orbit-${gradientId})`} strokeWidth="1.8" strokeLinecap="round" opacity=".9" />
          <circle cx="38.5" cy="8.5" r="3" fill="#B9F7FF" />
          <circle cx="38.5" cy="8.5" r="5.5" stroke="#72EAF4" strokeOpacity=".28" />
        </svg>
      </span>

      {showText && (
        <span className={`inline-flex items-baseline whitespace-nowrap font-black tracking-[-.055em] text-slate-950 dark:text-white ${current.text}`}>
          NOVA<span className="ml-1 bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">Tools</span>
        </span>
      )}
    </div>
  );
};
