'use client';

import React from 'react';

export function useExclusiveAccordion(defaultOpenKey: string | null = null) {
  const [openKey, setOpenKey] = React.useState<string | null>(defaultOpenKey);

  const toggle = React.useCallback((key: string) => {
    setOpenKey((prev) => (prev === key ? null : key));
  }, []);

  const isOpen = React.useCallback((key: string) => openKey === key, [openKey]);

  return { openKey, setOpenKey, toggle, isOpen };
}

export interface AccordionGroupProps {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string | number;
  icon?: string;
  openKey: string | null;
  onToggle: (id: string) => void;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const AccordionGroup: React.FC<AccordionGroupProps> = ({
  id,
  title,
  subtitle,
  badge,
  icon,
  openKey,
  onToggle,
  children,
  className = '',
  bodyClassName = '',
}) => {
  const expanded = openKey === id;

  return (
    <div
      data-accordion-id={id}
      data-accordion-open={expanded ? 'true' : 'false'}
      className={`rounded-xl border transition-colors ${
        expanded
          ? 'border-emerald-500/50 bg-slate-50/80 dark:bg-slate-900/80 shadow-xs'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
      } ${className}`}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => onToggle(id)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer select-none rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="material-symbols-outlined text-base text-emerald-500 shrink-0 notranslate" translate="no">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </div>
            {subtitle && (
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && badge !== '' && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              {badge}
            </span>
          )}
          <span
            className={`material-symbols-outlined text-base text-slate-500 dark:text-slate-400 transition-transform duration-200 notranslate ${
              expanded ? 'rotate-180 text-emerald-500' : ''
            }`}
            translate="no"
          >
            expand_more
          </span>
        </div>
      </button>

      <div
        aria-hidden={!expanded}
        className={`border-slate-200/80 dark:border-slate-800/80 space-y-2.5 transition-all duration-200 ${bodyClassName} ${
          expanded
            ? 'px-3 pb-3 pt-2 border-t opacity-100'
            : 'px-3 py-0 border-t-0 max-h-0 overflow-hidden opacity-0 pointer-events-none select-none'
        }`}
      >
        {children}
      </div>
    </div>
  );
};
