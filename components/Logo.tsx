import React from 'react';

// PRINTA's mark: an ink tile with the blue P. Flat, no glow.
const Mark: React.FC<{ size: number; onInk?: boolean }> = ({ size, onInk }) => (
  <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" className="shrink-0">
    <rect width="60" height="60" rx="14" className={onInk ? 'fill-white' : 'fill-slate-900 dark:fill-white'} />
    <path d="M21 15H32C36.4183 15 40 18.5817 40 23C40 27.4183 36.4183 31 32 31H27V45H21V15Z" fill="#3B82F6" />
  </svg>
);

/** Mark and wordmark, for the home and sign-in screens. */
export const LogoFull: React.FC<{ className?: string; onInk?: boolean }> = ({ className = '', onInk }) => (
  <span role="img" aria-label="PRINTA" className={`inline-flex items-center gap-3 ${className}`}>
    <Mark size={40} onInk={onInk} />
    <span className={`text-[28px] leading-none font-semibold tracking-tight ${onInk ? 'text-white' : 'text-slate-900 dark:text-white'}`}>PRINTA</span>
  </span>
);

/** Compact mark and wordmark, for headers. */
export const LogoNavbar: React.FC<{ className?: string; onInk?: boolean }> = ({ className = '', onInk }) => (
  <span role="img" aria-label="PRINTA" className={`inline-flex items-center gap-2.5 ${className}`}>
    <Mark size={28} onInk={onInk} />
    <span className={`text-lg leading-none font-semibold tracking-tight ${onInk ? 'text-white' : 'text-slate-900 dark:text-white'}`}>PRINTA</span>
  </span>
);
