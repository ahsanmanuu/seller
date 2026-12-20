'use client';

import React, { useState } from 'react';
import { AccordionGroup, useExclusiveAccordion } from './AccordionGroup';
import { useBuilderStore, findNodeParentAndIndex } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { ComponentNode } from '@/lib/schemas/blueprint';
import { isContainerComponent, validateNesting } from '@/lib/schemas/nesting-rules';
import { handleCanvasDropEvent, hasCanvasDragPayload } from '@/lib/editor/canvas-dnd';
import {
  SECTION_CATEGORIES,
  SectionCategory,
} from '@/lib/schemas/nesting-rules';
import {
  SECTION_TEMPLATES,
  SectionTemplate,
  createComponentFromTemplate,
} from '@/lib/editor/section-templates';
import {
  BOOTSTRAP_CATALOG,
  BOOTSTRAP_CATEGORIES,
  BootstrapElementTemplate,
} from '@/lib/data/bootstrap-catalog';
import { generateUniqueId } from '@/lib/schemas/id-generator';

export const LeftSidebar: React.FC = () => {
  const storeBuilder = useBuilderStore();
  const isSSR = typeof window === 'undefined';
  const builderState = isSSR ? useBuilderStore.getState() : storeBuilder;

  const {
    blueprint,
    currentPageId,
    setCurrentPageId,
    selectedComponentId,
    selectComponent,
    findComponent,
    addSection,
    addBlock,
    moveComponentUp,
    moveComponentDown,
    duplicateComponent,
    removeComponent,
    duplicatePage,
    removePage,
    reorderSection,
    toggleComponentVisibility,
    toggleComponentLock,
  } = builderState;

  const {
    setSidePanelTab,
    openAddSectionModal,
    openAddPageModal,
    isLeftSidebarCollapsed,
    toggleLeftSidebar,
    isOverlayMode,
  } = useEditorStore();

  const [activeTab, setActiveTab] = useState<'tree' | 'library' | 'elements'>('tree');
  const treeAccordion = useExclusiveAccordion('sections');
  const libraryAccordion = useExclusiveAccordion('lib_templates');
  const elementsAccordion = useExclusiveAccordion('el_bootstrap');
  const [libraryCategory, setLibraryCategory] = useState<SectionCategory | 'All'>('All');
  const [librarySearch, setLibrarySearch] = useState<string>('');
  const [elementCategory, setElementCategory] = useState<string>('all');
  const [elementSearch, setElementSearch] = useState<string>('');
  const [customElements, setCustomElements] = useState<any[]>([]);
  const [codeModalElement, setCodeModalElement] = useState<BootstrapElementTemplate | null>(null);
  const [activeCodeTab, setActiveCodeTab] = useState<'html' | 'css' | 'js'>('html');
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  // Fetch custom saved components (scoped to active store) + listen for realtime updates
  const refreshCustomElements = React.useCallback(() => {
    const activeStoreId = blueprint?.store?.slug || 'artisancrafts';
    fetch(`/api/builder/elements?storeId=${encodeURIComponent(activeStoreId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.customComponents) {
          setCustomElements(data.customComponents);
        }
      })
      .catch(() => {});
  }, [blueprint?.store?.slug]);

  React.useEffect(() => {
    if (activeTab === 'elements') {
      refreshCustomElements();
    }
  }, [activeTab, refreshCustomElements]);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('sovereign_builder_sync');
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'CUSTOM_COMPONENTS_UPDATED') {
          refreshCustomElements();
        }
      };
    } catch {}
    return () => {
      try { bc?.close(); } catch {}
    };
  }, [refreshCustomElements]);

  const categoryCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      all: BOOTSTRAP_CATALOG.length + customElements.length,
      custom: customElements.length,
    };
    BOOTSTRAP_CATALOG.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [customElements.length]);

  const handleAddBootstrapElement = (tmpl: BootstrapElementTemplate | any) => {
    let customAttrs = {};
    if (typeof tmpl.customAttributes === 'string') {
      try {
        customAttrs = JSON.parse(tmpl.customAttributes);
      } catch (e) {}
    } else if (typeof tmpl.customAttributes === 'object' && tmpl.customAttributes !== null) {
      customAttrs = tmpl.customAttributes;
    }

    const newNode: ComponentNode = {
      id: generateUniqueId('bs'),
      type: 'bootstrap-element',
      name: tmpl.name,
      props: {
        title: tmpl.name,
        htmlMarkup: tmpl.htmlMarkup,
        bootstrapClasses: tmpl.bootstrapClasses || '',
        customCss: tmpl.customCss || '',
        customJs: tmpl.defaultJs || tmpl.customJs || '',
        customAttributes: customAttrs,
      },
      styles: tmpl.defaultStyles ? { ...tmpl.defaultStyles } : { padding: '16px 0px' },
      children: [],
    };

    // If currently selected component is a container, nest inside it if nesting allows
    if (selectedComponentId) {
      const parent = findComponent(selectedComponentId, currentPageId);
      if (parent && isContainerComponent(parent.type) && validateNesting(parent.type, newNode.type).allowed) {
        const insertedBlock = addBlock(currentPageId, selectedComponentId, newNode);
        if (insertedBlock) {
          selectComponent(insertedBlock.id);
          setSidePanelTab('code');
          useEditorStore.getState().setRightSidePanelCollapsed(false);
          return;
        }
      }

      // Otherwise insert beside selected node inside its container or at page root
      const curPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
      const placement = curPage ? findNodeParentAndIndex(curPage.sections, selectedComponentId) : null;
      if (placement) {
        const insertedSibling = placement.parentId
          ? addBlock(currentPageId, placement.parentId, newNode, placement.index + 1)
          : addSection(currentPageId, newNode, placement.index + 1);
        if (insertedSibling) {
          selectComponent(insertedSibling.id);
          setSidePanelTab('code');
          useEditorStore.getState().setRightSidePanelCollapsed(false);
          return;
        }
      }
    }

    // Default: append as section to page
    const insertedSection = addSection(currentPageId, newNode);
    selectComponent(insertedSection.id);
    setSidePanelTab('code');
    useEditorStore.getState().setRightSidePanelCollapsed(false);
  };

  const currentPage =
    blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
  const sections = currentPage?.sections || [];

  // Drag and Drop Handlers for Tree Reordering & Tree -> Canvas drops
  const handleDragStart = (e: React.DragEvent, node: ComponentNode, index: number, depth: number, isLocked?: boolean) => {
    if (isLocked) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    if (depth === 0) {
      e.dataTransfer.setData('text/plain', String(index));
      setDraggedIndex(index);
    } else {
      setDraggedIndex(null);
    }
    e.dataTransfer.setData('application/sovereign-canvas-node', JSON.stringify({ id: node.id, type: node.type }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetId: string, index: number, isTopLevel: boolean) => {
    if (!isTopLevel && !hasCanvasDragPayload(e.dataTransfer.types)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/sovereign-section-template') || e.dataTransfer.types.includes('application/sovereign-html-element') ? 'copy' : 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, targetNode: ComponentNode, targetIndex: number, isTopLevel: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverIndex(null);

    if (
      e.dataTransfer.types.includes('application/sovereign-canvas-node') ||
      e.dataTransfer.types.includes('application/sovereign-section-template') ||
      e.dataTransfer.types.includes('application/sovereign-html-element')
    ) {
      const handled = handleCanvasDropEvent(e, targetNode);
      setDraggedIndex(null);
      if (handled) return;
    }

    if (isTopLevel && draggedIndex !== null && draggedIndex !== targetIndex) {
      reorderSection(currentPageId, draggedIndex, targetIndex);
    }
    setDraggedIndex(null);
  };

  // Recursive renderer for tree nodes and nested container children
  const renderTreeNode = (
    node: ComponentNode,
    index: number,
    depth: number = 0,
    parentContainerId?: string,
    siblingCount?: number
  ) => {
    const isSelected = selectedComponentId === node.id;
    const isContainer = isContainerComponent(node.type) || node.type === 'announcement-bar';
    const allNestedChildren = [
      ...(Array.isArray(node.children) ? node.children : []),
      ...(Array.isArray(node.subsections) ? node.subsections : []),
    ];
    const isHidden = !!node.visibility?.hidden;
    const isLocked = !!node.locked;
    const isTopLevel = depth === 0;
    const isDragTarget = isTopLevel && dragOverIndex === index;

    return (
      <div key={node.id} className="space-y-1">
        <div
          draggable={!isLocked}
          onDragStart={(e) => handleDragStart(e, node, index, depth, isLocked)}
          onDragOver={(e) => handleDragOver(e, node.id, index, isTopLevel)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, node, index, isTopLevel)}
          onMouseEnter={() => setHoveredNodeId(node.id)}
          onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
          onClick={(e) => {
            e.stopPropagation();
            selectComponent(node.id);
          }}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className={`group relative py-1.5 pr-2 rounded-lg flex flex-col gap-1 cursor-pointer border transition-all ${
            isDragTarget
              ? 'border-t-2 border-t-emerald-400 bg-emerald-50 dark:bg-emerald-950/20'
              : isSelected
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300 shadow-xs font-semibold'
              : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-emerald-500/40 text-slate-800 dark:text-slate-200 shadow-2xs'
          } ${isHidden ? 'opacity-50 italic' : ''}`}
        >
          {/* Top Row: Drag Handle / Index, Icon, Complete Name (never covered) */}
          <div className="flex items-center gap-1.5 w-full min-w-0">
            {isTopLevel && !isLocked && (
              <span
                className="text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 cursor-grab text-[11px] select-none flex items-center shrink-0"
                title="Drag to reorder section"
              >
                <span className="material-symbols-outlined text-xs notranslate" translate="no">drag_indicator</span>
              </span>
            )}
            {isTopLevel && (
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-mono w-3.5 text-right shrink-0">
                {index + 1}
              </span>
            )}
            {depth > 0 && (
              <span className="text-slate-400 dark:text-slate-500 text-[10px] shrink-0">└</span>
            )}
            <span
              className="font-semibold text-[11px] leading-snug text-slate-800 dark:text-slate-100 truncate whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0"
              title={node.name || node.type}
            >
              {node.name || node.type}
            </span>
            {isContainer && (
              <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/10 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-mono shrink-0 font-bold">
                box
              </span>
            )}
          </div>

          {/* Compact Non-Overlapping Quick Action Strip on Hover / Selection */}
          <div
            className={`items-center justify-end gap-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70 ${
              isSelected || hoveredNodeId === node.id
                ? 'flex'
                : 'hidden group-hover:flex group-focus-within:flex'
            }`}
          >
            {/* Add Block button for containers */}
            {isContainer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openAddSectionModal({ parentId: node.id });
                }}
                title="Add child block into container"
                className="w-5 h-5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-emerald-600 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[12px] notranslate" translate="no">add</span>
              </button>
            )}

            {/* Visibility Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleComponentVisibility(currentPageId, node.id);
              }}
              title={isHidden ? 'Show section' : 'Hide section'}
              className={`w-5 h-5 rounded transition-colors flex items-center justify-center cursor-pointer ${
                isHidden
                  ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">
                {isHidden ? 'visibility_off' : 'visibility'}
              </span>
            </button>

            {/* Lock Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleComponentLock(currentPageId, node.id);
              }}
              title={isLocked ? 'Unlock section' : 'Lock section'}
              className={`w-5 h-5 rounded transition-colors flex items-center justify-center cursor-pointer ${
                isLocked
                  ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">
                {isLocked ? 'lock' : 'lock_open'}
              </span>
            </button>

            {/* Accessible Move Up */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                moveComponentUp(currentPageId, node.id);
              }}
              disabled={index === 0 || isLocked}
              title="Move Up"
              className="w-5 h-5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">arrow_upward</span>
            </button>

            {/* Accessible Move Down */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                moveComponentDown(currentPageId, node.id);
              }}
              disabled={
                isLocked ||
                (isTopLevel
                  ? index === sections.length - 1
                  : siblingCount !== undefined
                    ? index >= siblingCount - 1
                    : false)
              }
              title="Move Down"
              className="w-5 h-5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">arrow_downward</span>
            </button>

            {/* Duplicate */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                duplicateComponent(currentPageId, node.id);
              }}
              title="Duplicate"
              className="w-5 h-5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">content_copy</span>
            </button>

            {/* Delete */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isLocked) {
                  removeComponent(currentPageId, node.id);
                }
              }}
              disabled={isLocked}
              title={isLocked ? 'Section is locked' : 'Delete'}
              className="w-5 h-5 rounded hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[12px] notranslate" translate="no">delete</span>
            </button>
          </div>

        </div>

        {/* Recursive Children & Subsections for Containers */}
        {allNestedChildren.length > 0 && (
          <div className="space-y-1">
            {allNestedChildren.map((child, childIdx) =>
              renderTreeNode(child, childIdx, depth + 1, node.id, allNestedChildren.length)
            )}
          </div>
        )}
      </div>
    );
  };

  const filteredLibraryTemplates = SECTION_TEMPLATES.filter((tmpl) => {
    const catOk = libraryCategory === 'All' ? true : tmpl.category === libraryCategory;
    if (!catOk) return false;
    const q = librarySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      tmpl.name.toLowerCase().includes(q) ||
      tmpl.type.toLowerCase().includes(q) ||
      tmpl.category.toLowerCase().includes(q) ||
      (tmpl.description || '').toLowerCase().includes(q)
    );
  });

  if (isLeftSidebarCollapsed) {
    return (
      <aside className="w-12 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col items-center py-3 gap-3 shrink-0 z-20 text-slate-700 dark:text-slate-300 transition-all shadow-xs">
        <button
          type="button"
          onClick={toggleLeftSidebar}
          title="Expand Left Panel"
          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs transition-colors cursor-pointer"
          aria-label="Expand sidebar"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">chevron_right</span>
        </button>
        <div className="w-8 h-[1px] bg-slate-200 dark:border-slate-800" />
        <button
          type="button"
          onClick={() => {
            setActiveTab('tree');
            toggleLeftSidebar();
          }}
          title={`Structure Tree (${sections.length} sections)`}
          className="relative w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">account_tree</span>
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-bold flex items-center justify-center">
            {sections.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('library');
            toggleLeftSidebar();
          }}
          title="Component Library"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-indigo-400 notranslate" translate="no">extension</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('elements');
            toggleLeftSidebar();
          }}
          title="HTML Elements & Bootstrap Palette"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-amber-500 notranslate" translate="no">code_blocks</span>
        </button>
        <button
          type="button"
          onClick={() => openAddSectionModal()}
          title="Add Section Modal"
          className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-base notranslate" translate="no">add</span>
        </button>
        <button
          type="button"
          onClick={() => openAddPageModal()}
          title="Add Page"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-slate-400 notranslate" translate="no">description</span>
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`${
        isOverlayMode
          ? 'absolute left-0 top-12 bottom-0 z-30 shadow-2xl backdrop-blur-md bg-white/95 dark:bg-[#182235]/95'
          : 'relative'
      } w-64 xl:w-72 border-r border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#182235] flex flex-col h-full z-20 shrink-0 text-xs text-slate-800 dark:text-slate-200 transition-all`}
    >
      {/* 3-Tab Switcher & Collapse Button */}
      <div className="h-12 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/60">
        <div className="grid grid-cols-3 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg flex-1 text-center font-semibold text-[11px]">
          <button
            type="button"
            onClick={() => setActiveTab('tree')}
            className={`py-1 rounded transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'tree'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">account_tree</span>
            <span className="whitespace-nowrap">Tree</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`py-1 rounded transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'library'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">add</span>
            <span className="whitespace-nowrap">Sections</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('elements')}
            className={`py-1 rounded transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'elements'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">code_blocks</span>
            <span className="whitespace-nowrap">HTML</span>
          </button>
        </div>
        <button
          type="button"
          onClick={toggleLeftSidebar}
          title="Collapse Sidebar"
          aria-label="Collapse Left Sidebar"
          className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 flex items-center justify-center text-xs transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">chevron_left</span>
        </button>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {activeTab === 'tree' ? (
          <>
            {/* Page List Section */}
            <AccordionGroup
              id="pages"
              title="Pages"
              badge={blueprint.pages.length}
              icon="description"
              openKey={treeAccordion.openKey}
              onToggle={treeAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => openAddPageModal()}
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                  title="Add new storefront page"
                >
                  <span className="material-symbols-outlined text-xs notranslate" translate="no">add</span> Add Page
                </button>
              </div>
              <div className="space-y-1">
                {blueprint.pages.map((p) => {
                  const isCurrent = p.id === currentPageId;
                  const isHome = p.path === '/' || p.id === 'page_home';
                  return (
                    <div
                      key={p.id}
                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors group ${
                        isCurrent
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCurrentPageId(p.id)}
                        className="flex items-center gap-2 truncate text-left flex-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-xs text-slate-400 notranslate" translate="no">description</span>
                        <span className="truncate text-xs">{p.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">{p.path}</span>
                      </button>

                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicatePage(p.id);
                          }}
                          className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700/50 flex items-center cursor-pointer"
                          title="Duplicate Page"
                        >
                          <span className="material-symbols-outlined text-xs notranslate" translate="no">content_copy</span>
                        </button>
                        {!isHome && blueprint.pages.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Delete page "${p.name}"?`)) {
                                removePage(p.id);
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-rose-500/10 flex items-center cursor-pointer"
                            title="Delete Page"
                          >
                            <span className="material-symbols-outlined text-xs notranslate" translate="no">delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </AccordionGroup>

            {/* Component Tree on Active Page - Theme Adaptive Card */}
            <AccordionGroup
              id="sections"
              title={`Sections on ${currentPage?.name || 'Page'}`}
              badge={sections.length}
              icon="account_tree"
              openKey={treeAccordion.openKey}
              onToggle={treeAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <button
                  onClick={() => openAddSectionModal({ parentId: null })}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-slate-950 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer border border-emerald-500/30 shrink-0"
                  title="Add new section to page"
                >
                  <span className="material-symbols-outlined text-xs notranslate" translate="no">add</span> Add Section +
                </button>
              </div>

              {sections.length === 0 ? (
                <div className="p-4 text-center border border-dashed border-slate-300 dark:border-slate-800 rounded-lg text-slate-500 text-xs bg-white dark:bg-slate-950/40">
                  No sections on this page. Click &quot;+ Add Section&quot; above to insert.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {sections.map((sec, idx) => renderTreeNode(sec, idx, 0))}
                </div>
              )}
            </AccordionGroup>

            {/* Settings Shortcuts */}
            <AccordionGroup
              id="shortcuts"
              title="Settings Shortcuts"
              subtitle="Page, Theme & Anatomy Defaults"
              icon="tune"
              openKey={treeAccordion.openKey}
              onToggle={treeAccordion.toggle}
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    selectComponent(null);
                    setSidePanelTab('page');
                  }}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left transition-colors"
                >
                  <span className="block font-semibold text-slate-800 dark:text-slate-200">Page Settings</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Route, SEO, Layout</span>
                </button>
                <button
                  onClick={() => {
                    selectComponent(null);
                    setSidePanelTab('theme');
                  }}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left transition-colors"
                >
                  <span className="block font-semibold text-slate-800 dark:text-slate-200">Global Theme</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Palette & fonts</span>
                </button>
                <button
                  onClick={() => {
                    selectComponent(null);
                    setSidePanelTab('anatomy');
                  }}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left col-span-2 transition-colors"
                >
                  <span className="block font-semibold text-slate-800 dark:text-slate-200">Component Anatomy Defaults</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Header, footer, product card, button & badge defaults</span>
                </button>
              </div>
            </AccordionGroup>
          </>
        ) : activeTab === 'library' ? (
          /* Component Library / Add Section Tab */
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Section Catalog ({filteredLibraryTemplates.length})
              </span>
              <button
                type="button"
                onClick={() => openAddSectionModal({ parentId: null })}
                className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
              >
                Open Full Modal ↗
              </button>
            </div>

            {/* Section Search Input */}
            <div className="relative">
              <span className="material-symbols-outlined text-sm text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none notranslate" translate="no">search</span>
              <input
                type="search"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                aria-label="Search section blocks"
                placeholder="Search hero, grid, FAQ, footer..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            {/* Category Filter Chips */}
            <AccordionGroup
              id="lib_filter"
              title="Category Filters"
              badge={libraryCategory}
              icon="filter_list"
              openKey={libraryAccordion.openKey}
              onToggle={libraryAccordion.toggle}
            >
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setLibraryCategory('All')}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                  libraryCategory === 'All'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                All
              </button>
              {SECTION_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setLibraryCategory(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    libraryCategory === cat
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            </AccordionGroup>

            {/* Template List */}
            <AccordionGroup
              id="lib_templates"
              title="Section Templates"
              badge={filteredLibraryTemplates.length}
              icon="widgets"
              openKey={libraryAccordion.openKey}
              onToggle={libraryAccordion.toggle}
            >
            <div className="space-y-2 pr-0.5">
              {filteredLibraryTemplates.map((tmpl) => (
                <div
                  key={tmpl.id}
                  draggable={true}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/sovereign-section-template', JSON.stringify(tmpl));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  className="p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 flex items-center justify-between hover:border-emerald-500/60 hover:shadow-xs transition-all group cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0 mr-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-base shrink-0 font-bold group-hover:scale-105 transition-transform">
                      {/^[a-z0-9_]+$/i.test(tmpl.icon.trim()) ? (
                        <span className="material-symbols-outlined text-lg notranslate" translate="no">{tmpl.icon}</span>
                      ) : (
                        <span>{tmpl.icon}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate whitespace-nowrap block group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {tmpl.name}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate whitespace-nowrap">
                        {tmpl.category} • {tmpl.type}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const node = createComponentFromTemplate(tmpl);
                      let inserted: ComponentNode | null = null;
                      if (selectedComponentId) {
                        const selectedNode = findComponent(selectedComponentId, currentPageId);
                        if (selectedNode && isContainerComponent(selectedNode.type) && validateNesting(selectedNode.type, node.type).allowed) {
                          inserted = addBlock(currentPageId, selectedComponentId, node);
                        }
                        if (!inserted) {
                          const curPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
                          const placement = curPage ? findNodeParentAndIndex(curPage.sections, selectedComponentId) : null;
                          if (placement) {
                            inserted = placement.parentId
                              ? addBlock(currentPageId, placement.parentId, node, placement.index + 1)
                              : addSection(currentPageId, node, placement.index + 1);
                          }
                        }
                      }
                      if (!inserted) {
                        inserted = addSection(currentPageId, node);
                      }
                      selectComponent(inserted.id);
                      setActiveTab('tree');
                      useEditorStore.getState().setRightSidePanelCollapsed(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shrink-0 shadow-xs cursor-pointer flex items-center gap-1"
                    title={`Add ${tmpl.name} to page`}
                  >
                    <span className="material-symbols-outlined text-xs notranslate" translate="no">add</span>
                    <span>Add</span>
                  </button>
                </div>
              ))}
            </div>
            </AccordionGroup>
          </div>
        ) : (
          /* HTML & Bootstrap Elements Palette Tab */
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Bootstrap 6 Elements & Code
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {BOOTSTRAP_CATALOG.length} Standard + {customElements.length} Custom
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {copiedNotification && (
                  <span className="text-[10px] bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full font-bold animate-pulse">
                    {copiedNotification}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleAddBootstrapElement({
                      id: 'blank_html',
                      name: 'Custom HTML / Bootstrap Block',
                      htmlMarkup:
                        '<div class="p-4 rounded-3 border bg-body-tertiary">\n  <h4 class="fw-bold mb-1">{{store.name}} Feature</h4>\n  <p class="mb-0 text-body-secondary small">Edit HTML, CSS, JS, Attributes & Data Binding in the Right Inspector.</p>\n</div>',
                      bootstrapClasses: '',
                      customCss: '',
                      defaultJs: '',
                      customAttributes: {},
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] cursor-pointer shrink-0"
                  title="Insert blank editable HTML / Bootstrap block"
                >
                  + Blank HTML
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <span className="material-symbols-outlined absolute left-2.5 top-2 text-xs text-slate-400" translate="no">search</span>
              <input
                type="text"
                value={elementSearch}
                onChange={(e) => setElementSearch(e.target.value)}
                placeholder="Search buttons, inputs, navbar, cards..."
                className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs focus:ring-1 focus:ring-emerald-500"
              />
              {elementSearch && (
                <button
                  type="button"
                  onClick={() => setElementSearch('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-200"
                >
                  <span className="material-symbols-outlined text-xs" translate="no">close</span>
                </button>
              )}
            </div>

            {/* Category Filter Chips */}
            <AccordionGroup
              id="el_filter"
              title="Element Categories"
              badge={elementCategory}
              icon="filter_list"
              openKey={elementsAccordion.openKey}
              onToggle={elementsAccordion.toggle}
            >
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
              {BOOTSTRAP_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.id] ?? 0;
                const isActive = elementCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setElementCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200/60 dark:border-slate-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xs" translate="no">{cat.icon}</span>
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950 font-bold'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            </AccordionGroup>

            {/* List of Filtered Elements */}
            <div className="space-y-2.5 pr-0.5">
              {/* Custom Elements First if selected or in all */}
              {(elementCategory === 'all' || elementCategory === 'custom') &&
                customElements.length > 0 && (
                  <AccordionGroup
                    id="el_custom"
                    title="Saved Custom Elements"
                    badge={customElements.length}
                    icon="star"
                    openKey={elementsAccordion.openKey}
                    onToggle={elementsAccordion.toggle}
                  >
                    {customElements
                      .filter((item) =>
                        !elementSearch
                          ? true
                          : item.name.toLowerCase().includes(elementSearch.toLowerCase()) ||
                            (item.description && item.description.toLowerCase().includes(elementSearch.toLowerCase()))
                      )
                      .map((item) => (
                        <div
                          key={item.id}
                          draggable={true}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/sovereign-html-element', JSON.stringify(item));
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:border-amber-500 transition-colors space-y-1.5 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 truncate">
                              <span className="material-symbols-outlined text-amber-500 text-base" translate="no">{item.icon || 'code_blocks'}</span>
                              <span className="font-semibold text-slate-900 dark:text-white truncate text-xs">{item.name}</span>
                            </div>
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-500 font-mono">Custom</span>
                          </div>
                          {item.description && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">{item.description}</p>
                          )}
                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleAddBootstrapElement(item)}
                              className="flex-1 py-1 px-2 rounded bg-amber-500 text-slate-950 font-bold text-[10px] hover:bg-amber-400 transition-colors cursor-pointer flex items-center justify-center gap-1"
                            >
                              <span>+ Add to Canvas</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCodeModalElement(item);
                                setActiveCodeTab('html');
                              }}
                              className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px] hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                              title="Inspect Code"
                            >
                              &lt;/&gt;
                            </button>
                          </div>
                        </div>
                      ))}
                  </AccordionGroup>
                )}

              {/* Bootstrap Catalog Elements */}
              {elementCategory !== 'custom' && (
                <AccordionGroup
                  id="el_bootstrap"
                  title="Bootstrap & HTML Elements"
                  badge={BOOTSTRAP_CATALOG.filter((item) => {
                    const matchCat = elementCategory === 'all' || item.category === elementCategory;
                    const matchSearch =
                      !elementSearch ||
                      item.name.toLowerCase().includes(elementSearch.toLowerCase()) ||
                      item.description.toLowerCase().includes(elementSearch.toLowerCase()) ||
                      item.tags.some((t) => t.toLowerCase().includes(elementSearch.toLowerCase())) ||
                      item.bootstrapClasses.toLowerCase().includes(elementSearch.toLowerCase());
                    return matchCat && matchSearch;
                  }).length}
                  icon="code_blocks"
                  openKey={elementsAccordion.openKey}
                  onToggle={elementsAccordion.toggle}
                >
                {BOOTSTRAP_CATALOG.filter((item) => {
                  const matchCat = elementCategory === 'all' || item.category === elementCategory;
                  const matchSearch =
                    !elementSearch ||
                    item.name.toLowerCase().includes(elementSearch.toLowerCase()) ||
                    item.description.toLowerCase().includes(elementSearch.toLowerCase()) ||
                    item.tags.some((t) => t.toLowerCase().includes(elementSearch.toLowerCase())) ||
                    item.bootstrapClasses.toLowerCase().includes(elementSearch.toLowerCase());
                  return matchCat && matchSearch;
                }).map((item) => (
                  <div
                    key={item.id}
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/sovereign-html-element', JSON.stringify(item));
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/50 transition-colors space-y-1.5 cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="material-symbols-outlined text-slate-400 text-xs shrink-0 notranslate" translate="no">drag_indicator</span>
                        <span className="material-symbols-outlined text-emerald-500 text-base shrink-0 notranslate" translate="no">{item.icon}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate text-xs">{item.name}</span>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase">{item.category}</span>
                    </div>

                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddBootstrapElement(item)}
                        className="flex-1 py-1 px-2.5 rounded bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-slate-950 font-bold text-[10px] border border-emerald-500/30 transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs" translate="no">add</span>
                        <span>Insert</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCodeModalElement(item);
                          setActiveCodeTab('html');
                        }}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[10px] border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        title="View & Inspect Code"
                      >
                        &lt;/&gt;
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(item.htmlMarkup);
                          setCopiedNotification(`Copied ${item.name}!`);
                          setTimeout(() => setCopiedNotification(null), 2000);
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                        title="Copy HTML Markup"
                      >
                        <span className="material-symbols-outlined text-xs" translate="no">content_copy</span>
                      </button>
                    </div>
                  </div>
                ))}
                </AccordionGroup>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Code Inspection & Copy Modal */}
      {codeModalElement && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-500 text-xl" translate="no">{codeModalElement.icon || 'code'}</span>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">{codeModalElement.name}</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Bootstrap 6 Component Code Inspector</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCodeModalElement(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" translate="no">close</span>
              </button>
            </div>

            {/* Code Tabs */}
            <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 px-3 pt-2 gap-2 text-xs font-mono">
              <button
                type="button"
                onClick={() => setActiveCodeTab('html')}
                className={`px-3 py-1.5 rounded-t-lg font-bold transition-colors cursor-pointer ${
                  activeCodeTab === 'html'
                    ? 'bg-slate-900 dark:bg-slate-900 text-emerald-400 border-t border-x border-slate-800'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                HTML Markup
              </button>
              <button
                type="button"
                onClick={() => setActiveCodeTab('css')}
                className={`px-3 py-1.5 rounded-t-lg font-bold transition-colors cursor-pointer ${
                  activeCodeTab === 'css'
                    ? 'bg-slate-900 dark:bg-slate-900 text-sky-400 border-t border-x border-slate-800'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Classes & CSS
              </button>
              <button
                type="button"
                onClick={() => setActiveCodeTab('js')}
                className={`px-3 py-1.5 rounded-t-lg font-bold transition-colors cursor-pointer ${
                  activeCodeTab === 'js'
                    ? 'bg-slate-900 dark:bg-slate-900 text-amber-400 border-t border-x border-slate-800'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                JavaScript
              </button>
            </div>

            {/* Code Content */}
            <div className="p-4 bg-slate-950 flex-1 overflow-y-auto">
              {activeCodeTab === 'html' && (
                <pre className="text-emerald-400 font-mono text-xs whitespace-pre-wrap leading-relaxed select-text">
                  {codeModalElement.htmlMarkup}
                </pre>
              )}
              {activeCodeTab === 'css' && (
                <div className="space-y-3 font-mono text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] block mb-1">Bootstrap Classes:</span>
                    <p className="text-sky-300 p-2 rounded bg-slate-900 border border-slate-800 select-text">
                      {codeModalElement.bootstrapClasses || '(none)'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block mb-1">Custom CSS:</span>
                    <pre className="text-sky-400 whitespace-pre-wrap select-text">
                      {(codeModalElement as any).customCss || '/* No custom CSS required */'}
                    </pre>
                  </div>
                </div>
              )}
              {activeCodeTab === 'js' && (
                <pre className="text-amber-300 font-mono text-xs whitespace-pre-wrap leading-relaxed select-text">
                  {codeModalElement.defaultJs || (codeModalElement as any).customJs || '// No interactive JavaScript script required'}
                </pre>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const textToCopy =
                    activeCodeTab === 'html'
                      ? codeModalElement.htmlMarkup
                      : activeCodeTab === 'css'
                      ? `${codeModalElement.bootstrapClasses}\n${(codeModalElement as any).customCss || ''}`
                      : codeModalElement.defaultJs || (codeModalElement as any).customJs || '';
                  navigator.clipboard.writeText(textToCopy);
                  setCopiedNotification('Copied to clipboard!');
                  setTimeout(() => setCopiedNotification(null), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-xs" translate="no">content_copy</span>
                <span>Copy Current Tab</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCodeModalElement(null)}
                  className="px-3 py-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAddBootstrapElement(codeModalElement);
                    setCodeModalElement(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-colors cursor-pointer"
                >
                  + Insert into Page
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom: Data Source Status Badges */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
        <span className="font-bold text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
          Connected Data Sources
        </span>
        <div className="flex flex-wrap gap-1">
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 text-[10px]">
            ● Products
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 text-[10px]">
            ● Inventory
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 text-[10px]">
            ● Orders
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 text-[10px]">
            ● Logistics
          </span>
        </div>
      </div>
    </aside>
  );
};
