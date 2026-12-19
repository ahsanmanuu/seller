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
    <div className="min-h-12 bg-render-bg border-b border-render-border px-3 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs z-30 select-none text-render-text">
      {/* Page Selector Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-md py-0.5 flex-1 min-w-0">
        <span className="text-render-text-dim font-semibold uppercase text-[10px] tracking-wider mr-1">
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
                  ? 'bg-render-violet-light text-render-violet-dark border border-render-violet-border font-semibold'
                  : 'text-render-text-dim hover:text-render-text hover:bg-render-surface'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      {/* Viewport Width Buttons */}
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-render-surface border border-render-border rounded-lg p-0.5">
          <button
            onClick={() => onModeChange('desktop')}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
              currentMode === 'desktop'
                ? 'bg-render-surface text-render-violet-dark font-bold shadow-sm'
                : 'text-render-text-dim hover:text-render-text'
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
                ? 'bg-render-surface text-render-violet-dark font-bold shadow-sm'
                : 'text-render-text-dim hover:text-render-text'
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
                ? 'bg-render-surface text-render-violet-dark font-bold shadow-sm'
                : 'text-render-text-dim hover:text-render-text'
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

