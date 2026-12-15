'use client';

import React, { useState, useEffect } from 'react';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import {
  SECTION_CATEGORIES,
  SectionCategory,
  validateNesting,
  canAcceptChildren,
} from '@/lib/schemas/nesting-rules';
import {
  SECTION_TEMPLATES,
  SectionTemplate,
  getSectionTemplates,
  createComponentFromTemplate,
} from '@/lib/editor/section-templates';

export const AddSectionModal: React.FC = () => {
  const storeBuilder = useBuilderStore();
  const editorStore = useEditorStore();
  const isSSR = typeof window === 'undefined';
  const builderState = isSSR ? useBuilderStore.getState() : storeBuilder;
  const editorState = isSSR ? useEditorStore.getState() : editorStore;

  const {
    blueprint,
    currentPageId,
    selectedComponentId,
    findComponent,
    addSection,
    addBlock,
  } = builderState;

  const {
    isAddSectionModalOpen,
    closeAddSectionModal,
    addSectionTarget,
  } = editorState;

  const [selectedCategory, setSelectedCategory] = useState<SectionCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [placement, setPlacement] = useState<'bottom' | 'top' | 'after_selected'>('bottom');

  const currentPage =
    blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];

  const targetParentId = addSectionTarget?.parentId || null;
  const targetParent = targetParentId ? findComponent(targetParentId, currentPageId) : null;
  const isAddingToContainer = !!targetParent && canAcceptChildren(targetParent.type);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAddSectionModalOpen) {
        closeAddSectionModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddSectionModalOpen, closeAddSectionModal]);

  if (!isAddSectionModalOpen) return null;

  const filteredTemplates = getSectionTemplates(selectedCategory, searchQuery);

  const handleSelectTemplate = (template: SectionTemplate) => {
    const componentNode = createComponentFromTemplate(template);

    if (isAddingToContainer && targetParentId) {
      // Validate nesting
      const validation = validateNesting(targetParent!.type, template.type);
      if (!validation.allowed) {
        alert(validation.reason || 'This block cannot be nested inside the selected container.');
        return;
      }
      addBlock(currentPageId, targetParentId, componentNode);
    } else {
      // Compute target index
      let targetIndex: number | undefined = addSectionTarget?.targetIndex;
      const sections = currentPage?.sections || [];

      if (targetIndex === undefined) {
        if (placement === 'top') {
          targetIndex = 0;
        } else if (placement === 'bottom') {
          targetIndex = sections.length;
        } else if (placement === 'after_selected' && selectedComponentId) {
          const foundIndex = sections.findIndex((s) => s.id === selectedComponentId);
          targetIndex = foundIndex !== -1 ? foundIndex + 1 : sections.length;
        }
      }

      addSection(currentPageId, componentNode, targetIndex);
    }

    if (template.type === 'bootstrap-element' || template.type === 'custom-html') {
      useEditorStore.getState().setSidePanelTab('code');
      useEditorStore.getState().setRightSidePanelCollapsed(false);
    }

    closeAddSectionModal();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-3 md:p-4 bg-black/80 backdrop-blur-md overflow-y-auto overscroll-contain animate-in fade-in duration-150"
      onClick={closeAddSectionModal}
    >
      <div
        className="relative w-full max-w-[calc(100vw-1rem)] sm:max-w-3xl md:max-w-4xl h-[min(88vh,calc(100dvh-1rem))] sm:h-[min(88vh,calc(100dvh-2rem))] max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] my-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 transition-colors"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-section-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 shrink-0">
          <div className="min-w-0 pr-2">
            <h2
              id="add-section-modal-title"
              className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 truncate"
            >
              <span className="material-symbols-outlined text-emerald-400 text-lg shrink-0">auto_awesome</span>
              <span className="truncate">
                {isAddingToContainer
                  ? `Add Block inside "${targetParent?.name || targetParent?.type}"`
                  : `Add Section to ${currentPage?.name || 'Page'}`}
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate hidden xs:block">
              {isAddingToContainer
                ? `Choose a child block to nest inside this layout container.`
                : `Select a handcrafted section template to add to your storefront.`}
            </p>
          </div>
          <button
            onClick={closeAddSectionModal}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors text-lg leading-none shrink-0"
            title="Close (Esc)"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Toolbar: Search, Category Tabs, Placement */}
        <div className="p-2.5 sm:p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2 sm:space-y-2.5 shrink-0">
          {/* Top row: Search + Placement */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2 sm:top-2.5 text-slate-400 text-sm">search</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sections (e.g. Hero, Grid, Carousel, FAQ)..."
                className="w-full pl-8 pr-8 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 focus:border-emerald-500 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none transition-colors"
                autoFocus
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 sm:top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-xs"
                >
                  <span className="material-symbols-outlined text-xs">close</span>
                </button>
              )}
            </div>

            {/* Placement options (only when inserting at top-level) */}
            {!isAddingToContainer && (
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-800 text-[11px] shrink-0 self-start sm:self-auto">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Position:</span>
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as any)}
                  className="bg-transparent text-emerald-600 dark:text-emerald-400 font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="bottom" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                    At Bottom
                  </option>
                  <option value="top" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                    At Top
                  </option>
                  {selectedComponentId && (
                    <option value="after_selected" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                      After Selected
                    </option>
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              onClick={() => setSelectedCategory('All')}
              className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${selectedCategory === 'All'
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
            >
              All Sections ({SECTION_TEMPLATES.length})
            </button>
            {SECTION_CATEGORIES.map((cat) => {
              const count = SECTION_TEMPLATES.filter((t) => t.category === cat).length;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${isSelected
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Templates Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-4 overscroll-contain">
          {filteredTemplates.length === 0 ? (
            <div className="py-12 sm:py-16 text-center text-slate-500">
              <span className="material-symbols-outlined text-4xl block mb-2 text-slate-400">search_off</span>
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">No matching sections found</p>
              <p className="text-xs text-slate-500 dark:text-slate-600 mt-1">Try another category or clear your search term.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
              {filteredTemplates.map((template) => {
                // If adding inside a container, check nesting validity
                const nestingCheck = isAddingToContainer && targetParent
                  ? validateNesting(targetParent.type, template.type)
                  : { allowed: true };

                const isForbidden = !nestingCheck.allowed;

                return (
                  <div
                    key={template.id}
                    className={`p-3.5 sm:p-4 rounded-xl border flex flex-col justify-between transition-all ${isForbidden
                        ? 'border-slate-200 dark:border-slate-800/40 bg-slate-50 dark:bg-slate-950/40 opacity-40 cursor-not-allowed'
                        : 'border-slate-200 dark:border-slate-800 bg-white hover:bg-slate-50 dark:bg-slate-900/60 dark:hover:bg-slate-900 hover:border-emerald-500/50 cursor-pointer shadow-xs group'
                      }`}
                    onClick={() => {
                      if (!isForbidden) handleSelectTemplate(template);
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 group-hover:scale-105 transition-transform flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700/60">
                            {/^[a-z0-9_]+$/i.test(template.icon.trim()) ? (
                              <span className="material-symbols-outlined text-xl text-emerald-500 dark:text-emerald-400 notranslate" translate="no">{template.icon}</span>
                            ) : (
                              <span className="text-xl">{template.icon}</span>
                            )}
                          </span>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate whitespace-nowrap">
                              {template.name}
                            </h3>
                            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider block truncate whitespace-nowrap">
                              {template.type}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold border border-slate-200 dark:border-slate-700/50 shrink-0">
                          {template.category}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {template.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between">
                      {isForbidden ? (
                        <span className="text-[10px] text-rose-500 dark:text-rose-400 font-medium">
                          ⚠️ {nestingCheck.reason}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors font-medium">
                          Click to insert →
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={isForbidden}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isForbidden) handleSelectTemplate(template);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isForbidden
                            ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                            : 'bg-emerald-500/10 group-hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 group-hover:text-slate-950 border border-emerald-500/30'
                          }`}
                      >
                        {isAddingToContainer ? '+ Add Block' : '+ Add Section'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 sm:px-6 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>{filteredTemplates.length} templates available</span>
          <span>Press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px]">Esc</kbd> to exit</span>
        </div>
      </div>
    </div>
  );
};
