'use client';

import React from 'react';

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export interface ViewportSwitcherProps {
  currentMode: ViewportMode;
  onModeChange: (mode: ViewportMode) => void;
  pages: Array<{ id: string; name: string; path: string }>;
  currentPageId: string;
  onPageChange: (pageId: string) => void;
}

export const ViewportSwitcher: React.FC<ViewportSwitcherProps> = ({
  currentMode,
  onModeChange,
  pages,
  currentPageId,
  onPageChange,
}) => {
  return (
    <div className="min-h-12 bg-[#0F172A] border-b border-slate-800 px-3 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs z-30 select-none">
      {/* Page Selector Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-md py-0.5 flex-1 min-w-0">
        <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider mr-1">
          Page:
        </span>
        {pages.map((p) => {
          const isActive = p.id === currentPageId;
          return (
            <button
              key={p.id}
              onClick={() => onPageChange(p.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      {/* Viewport Width Buttons */}
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
          <button
            onClick={() => onModeChange('desktop')}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
              currentMode === 'desktop'
                ? 'bg-slate-800 text-emerald-400 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Desktop View (1280px)"
          >
            <span>🖥️</span>
            <span className="hidden sm:inline">Desktop</span>
          </button>
          <button
            onClick={() => onModeChange('tablet')}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
              currentMode === 'tablet'
                ? 'bg-slate-800 text-emerald-400 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Tablet View (768px)"
          >
            <span>📱</span>
            <span className="hidden sm:inline">Tablet</span>
          </button>
          <button
            onClick={() => onModeChange('mobile')}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
              currentMode === 'mobile'
                ? 'bg-slate-800 text-emerald-400 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Mobile View (390px)"
          >
            <span>📲</span>
            <span className="hidden sm:inline">Mobile</span>
          </button>
        </div>
      </div>
    </div>
  );
};

