import React from 'react';
import { Flame } from 'lucide-react';

/**
 * Ignite logo lockup matching ignitepm.com: orange flame + "IGNITE" in Montserrat Bold.
 * tone: 'light' (white text, for dark backgrounds) | 'dark' (near-black text).
 */
export default function IgniteWordmark({ tone = 'light', size = 'md', suffix = '', className = '' }) {
  const s = {
    sm: { icon: 'h-6 w-6', text: 'text-base', suffix: 'text-[10px]' },
    md: { icon: 'h-7 w-7', text: 'text-lg', suffix: 'text-[10px]' },
    lg: { icon: 'h-10 w-10', text: 'text-3xl', suffix: 'text-xs' },
  }[size] || {};
  const textColor = tone === 'light' ? 'text-white' : 'text-slate-900';
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Flame className={`${s.icon} text-[#fd7414] shrink-0`} strokeWidth={2.25} aria-hidden="true" />
      <span className={`font-display font-bold tracking-tight ${s.text} ${textColor}`}>IGNITE</span>
      {suffix ? (
        <span
          className={`hidden sm:inline font-display font-semibold uppercase tracking-[0.2em] ${s.suffix} ${
            tone === 'light' ? 'text-white/50' : 'text-slate-400'
          } border-l ${tone === 'light' ? 'border-white/15' : 'border-slate-200'} pl-2 ml-0.5`}
        >
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
