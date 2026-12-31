import React from 'react';

interface NovaLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showText?: boolean;
  className?: string;
  animated?: boolean;
}

const BRAND_ASSET = '/nova-brand.svg?v=nova-experience-2';

/**
 * NOVA wordmark lockup. The tile is the canonical pure-light brand asset;
 * the wordmark stays live text so it inherits the surrounding typeface.
 */
export const NovaLogo: React.FC<NovaLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  animated = false,
}) => {
  const sizeMap = {
    xs: { icon: 24, text: 'text-sm', gap: 'gap-2' },
    sm: { icon: 30, text: 'text-base', gap: 'gap-2' },
    md: { icon: 38, text: 'text-xl', gap: 'gap-2.5' },
    lg: { icon: 48, text: 'text-2xl', gap: 'gap-3' },
    xl: { icon: 60, text: 'text-3xl', gap: 'gap-3' },
    hero: { icon: 80, text: 'text-4xl md:text-5xl', gap: 'gap-4' },
  };
  const current = sizeMap[size];

  return (
    <div className={`inline-flex items-center ${current.gap} select-none ${className}`}>
      <img
        src={BRAND_ASSET}
        alt=""
        aria-hidden="true"
        width={current.icon}
        height={current.icon}
        draggable={false}
        className={`shrink-0 rounded-[27%] shadow-[0_6px_18px_-6px_rgba(91,95,239,.55)] ring-1 ring-indigo-900/5 ${animated ? 'transition-transform duration-300 hover:-rotate-3 hover:scale-105 motion-reduce:transition-none' : ''}`}
      />

      {showText && (
        <span className={`inline-flex items-baseline whitespace-nowrap font-extrabold tracking-[-.045em] text-slate-950 ${current.text}`}>
          NOVA
          <span className="nova-logo-tools ml-1.5 text-[.56em] font-semibold uppercase tracking-[.18em] text-slate-500">Tools</span>
        </span>
      )}
    </div>
  );
};
