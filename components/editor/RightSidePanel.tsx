'use client';

import React from 'react';
import { useBuilderStore, findNodeParentAndIndex } from '@/stores/builder-store';
import { useEditorStore, SidePanelTab } from '@/stores/editor-store';
import { getComponentDefinition } from '@/components/registry';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { ContentTab } from './tabs/ContentTab';
import { DesignTab } from './tabs/DesignTab';
import { LayoutTab } from './tabs/LayoutTab';
import { DataTab } from './tabs/DataTab';
import { AdvancedTab } from './tabs/AdvancedTab';
import { HtmlCodeTab } from './tabs/HtmlCodeTab';
import { PageSettingsTab } from './tabs/PageSettingsTab';
import { ThemeSettingsTab } from './tabs/ThemeSettingsTab';
import { AnatomyDefaultsTab } from './tabs/AnatomyDefaultsTab';

export const RightSidePanel: React.FC = () => {
  const storeBlueprint = useBuilderStore((s) => s.blueprint);
  const storeCurrentPageId = useBuilderStore((s) => s.currentPageId);
  const storeSelectedComponentId = useBuilderStore((s) => s.selectedComponentId);
  const isSSR = typeof window === 'undefined';
  const ssrSnapshot = isSSR ? useBuilderStore.getState() : null;
  const selectComponent = useBuilderStore((s) => s.selectComponent);
  const findComponent = useBuilderStore((s) => s.findComponent);
  const updateComponentProps = useBuilderStore((s) => s.updateComponentProps);
  const updateComponentStyles = useBuilderStore((s) => s.updateComponentStyles);
  const updateComponentDataBinding = useBuilderStore((s) => s.updateComponentDataBinding);
  const updateComponentVisibility = useBuilderStore((s) => s.updateComponentVisibility);
  const updateComponentMeta = useBuilderStore((s) => s.updateComponentMeta);
  const resetComponentToDefault = useBuilderStore((s) => s.resetComponentToDefault);
  const updatePageSettings = useBuilderStore((s) => s.updatePageSettings);
  const updateTheme = useBuilderStore((s) => s.updateTheme);
  const duplicateComponent = useBuilderStore((s) => s.duplicateComponent);
  const removeComponent = useBuilderStore((s) => s.removeComponent);
  const moveComponentUp = useBuilderStore((s) => s.moveComponentUp);
  const moveComponentDown = useBuilderStore((s) => s.moveComponentDown);

  const hookSidePanelTab = useEditorStore((s) => s.sidePanelTab);
  const storeSidePanelTab = isSSR ? useEditorStore.getState().sidePanelTab : hookSidePanelTab;
  const setSidePanelTab = useEditorStore((s) => s.setSidePanelTab);
  const hookRightSidePanelCollapsed = useEditorStore((s) => s.isRightSidePanelCollapsed);
  const isRightSidePanelCollapsed = isSSR ? useEditorStore.getState().isRightSidePanelCollapsed : hookRightSidePanelCollapsed;
  const toggleRightSidePanel = useEditorStore((s) => s.toggleRightSidePanel);
  const isOverlayMode = useEditorStore((s) => s.isOverlayMode);

  const blueprint = ssrSnapshot ? ssrSnapshot.blueprint : storeBlueprint;
  const currentPageId = ssrSnapshot ? ssrSnapshot.currentPageId : storeCurrentPageId;
  const selectedComponentId = ssrSnapshot ? ssrSnapshot.selectedComponentId : storeSelectedComponentId;
  const sidePanelTab = storeSidePanelTab;
  const updateComponentResponsiveStyles = useBuilderStore((s) => s.updateComponentResponsiveStyles);

  const selectedNode = selectedComponentId ? findComponent(selectedComponentId, currentPageId) : null;
  const definition = selectedNode ? getComponentDefinition(selectedNode.type) : null;
  const currentPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];

  // Collapsed Sidebar Strip
  if (isRightSidePanelCollapsed) {
    return (
      <aside className="w-12 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col items-center py-3 gap-3 shrink-0 z-20 text-slate-700 dark:text-slate-300 transition-all shadow-xs">
        <button
          type="button"
          onClick={toggleRightSidePanel}
          title="Expand Right Panel"
          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs transition-colors cursor-pointer"
          aria-label="Expand inspector"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">chevron_left</span>
        </button>
        <div className="w-8 h-[1px] bg-slate-200 dark:bg-slate-800" />
        {selectedNode ? (
          <>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('content');
                toggleRightSidePanel();
              }}
              title="Content Tab"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'content'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">edit_note</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('design');
                toggleRightSidePanel();
              }}
              title="Design Tab"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'design'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">palette</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('layout');
                toggleRightSidePanel();
              }}
              title="Layout Tab"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'layout'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">aspect_ratio</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('data');
                toggleRightSidePanel();
              }}
              title="Data Tab"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'data'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">dataset</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('code');
                toggleRightSidePanel();
              }}
              title="HTML Code & Bootstrap"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'code'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">code_blocks</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('page');
                toggleRightSidePanel();
              }}
              title="Page Settings"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'page'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">description</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('theme');
                toggleRightSidePanel();
              }}
              title="Global Theme"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'theme'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">auto_awesome</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidePanelTab('anatomy');
                toggleRightSidePanel();
              }}
              title="Anatomy Defaults"
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${
                sidePanelTab === 'anatomy'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">account_balance</span>
            </button>
          </>
        )}
      </aside>
    );
  }


  // 1. Empty State (or Page / Theme settings when no component is selected)
  if (!selectedNode) {
    return (
      <aside
        className={`${
          isOverlayMode
            ? 'absolute right-0 top-12 bottom-0 z-30 shadow-2xl backdrop-blur-md bg-white/95 dark:bg-[#182235]/95'
            : 'relative'
        } w-72 xl:w-[340px] max-w-[92vw] border-l border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#182235] flex flex-col h-full z-20 shrink-0 text-slate-900 dark:text-slate-100 transition-all`}
      >
        <div className="h-12 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex gap-1.5 flex-1">
            <button
              onClick={() => setSidePanelTab('page')}
              className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors text-center ${
                sidePanelTab === 'page'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Page Settings
            </button>
            <button
              onClick={() => setSidePanelTab('theme')}
              className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors text-center ${
                sidePanelTab === 'theme'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Global Theme
            </button>
            <button
              onClick={() => setSidePanelTab('anatomy')}
              className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors text-center ${
                sidePanelTab === 'anatomy'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Anatomy
            </button>
          </div>
          <button
            type="button"
            onClick={toggleRightSidePanel}
            title="Collapse Inspector"
            className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 flex items-center justify-center text-xs transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">chevron_right</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {sidePanelTab === 'theme' ? (
            <ThemeSettingsTab
              theme={blueprint?.theme || { preset: 'royal-ivory-light', mode: 'light', colors: {}, typography: {}, layout: {} }}
              onUpdateTheme={updateTheme}
            />
          ) : sidePanelTab === 'anatomy' ? (
            <AnatomyDefaultsTab
              theme={blueprint?.theme || { preset: 'royal-ivory-light', mode: 'light', colors: {}, typography: {}, layout: {} }}
              onUpdateTheme={updateTheme}
            />
          ) : currentPage ? (
            <PageSettingsTab
              key={currentPageId}
              page={currentPage}
              onUpdatePage={(settings) => updatePageSettings(currentPageId, settings)}
              onMoveSection={(secId, dir) => {
                if (dir === 'up') moveComponentUp(currentPageId, secId);
                else moveComponentDown(currentPageId, secId);
              }}
            />
          ) : (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 space-y-3">
              <span className="material-symbols-outlined text-3xl block text-slate-400 notranslate" translate="no">touch_app</span>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-300">No Component Selected</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any section or block on the canvas to configure props, typography, colors, and layout.
              </p>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // 2. Component Inspector (When Component Selected)
  const selectedCaps = getComponentInspectorCapabilities(selectedNode);
  const COMPONENT_TABS = [
    { id: 'content' as SidePanelTab, label: 'Content', icon: 'edit_note', applicable: !selectedCaps.isStructuralSpacer },
    { id: 'design' as SidePanelTab, label: 'Design', icon: 'palette', applicable: true },
    { id: 'layout' as SidePanelTab, label: 'Layout', icon: 'space_dashboard', applicable: true },
    { id: 'data' as SidePanelTab, label: 'Data', icon: 'database', applicable: selectedCaps.canEditDataBinding },
    { id: 'code' as SidePanelTab, label: 'HTML', icon: 'code', applicable: selectedCaps.hasHtmlStudioSupport },
    { id: 'advanced' as SidePanelTab, label: 'Advanced', icon: 'tune', applicable: true },
  ];

  const activeComponentTab: SidePanelTab = ['content', 'design', 'layout', 'data', 'code', 'advanced'].includes(sidePanelTab)
    ? sidePanelTab
    : (selectedNode?.type === 'bootstrap-element' ? 'code' : 'content');

  return (
      <aside
        className={`${
          isOverlayMode
            ? 'absolute right-0 top-12 bottom-0 z-30 shadow-2xl backdrop-blur-md bg-white/95 dark:bg-[#182235]/95'
            : 'relative'
        } w-72 xl:w-[340px] max-w-[94vw] border-l border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#182235] flex flex-col h-full z-20 shrink-0 text-slate-900 dark:text-slate-100 transition-all`}
      >
        {/* Header */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/70">
          <div className="truncate mr-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {definition?.label || selectedNode.name}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 font-mono text-[11px] font-semibold border border-slate-300 dark:border-slate-700 shrink-0">
                {selectedNode.type}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => moveComponentUp(currentPageId, selectedNode.id)}
              disabled={Boolean(selectedNode.locked)}
              title={selectedNode.locked ? 'Locked component cannot be moved' : 'Move Component Up (Placement)'}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">arrow_upward</span>
            </button>
            <button
              onClick={() => moveComponentDown(currentPageId, selectedNode.id)}
              disabled={Boolean(selectedNode.locked)}
              title={selectedNode.locked ? 'Locked component cannot be moved' : 'Move Component Down (Placement)'}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">arrow_downward</span>
            </button>
            <button
              onClick={() => duplicateComponent(currentPageId, selectedNode.id)}
              title="Duplicate component"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">content_copy</span>
            </button>
            <button
              onClick={() => removeComponent(currentPageId, selectedNode.id)}
              disabled={Boolean(selectedNode.locked)}
              title={selectedNode.locked ? 'Locked component cannot be deleted' : 'Delete component'}
              className="p-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:bg-slate-800 transition-colors flex items-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">delete</span>
            </button>
            <button
              onClick={() => selectComponent(null)}
              title="Deselect component"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">close</span>
            </button>
            <button
              onClick={toggleRightSidePanel}
              title="Collapse Inspector"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors ml-0.5 flex items-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] notranslate" translate="no">chevron_right</span>
            </button>
          </div>
        </div>

        {/* Placement & Quick Add Actions Sub-bar */}
        <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-sm notranslate" translate="no">low_priority</span>
            <span>Placement:</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const curPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
                const placement = findNodeParentAndIndex(curPage?.sections || [], selectedNode.id);
                useEditorStore.getState().openAddSectionModal({
                  parentId: placement?.parentId ?? null,
                  targetIndex: placement ? placement.index : undefined,
                });
              }}
              className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              title="Insert new section above this component"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">vertical_align_top</span>
              <span>+ Before</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const curPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
                const placement = findNodeParentAndIndex(curPage?.sections || [], selectedNode.id);
                useEditorStore.getState().openAddSectionModal({
                  parentId: placement?.parentId ?? null,
                  targetIndex: placement ? placement.index + 1 : undefined,
                });
              }}
              className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              title="Insert new section below this component"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">vertical_align_bottom</span>
              <span>+ After</span>
            </button>
          </div>
        </div>

        {/* 6 Tabs Navigation - Fixed Equal Width with Icons */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1.5 gap-1">
          {COMPONENT_TABS.map((tab) => {
            const isActive = activeComponentTab === tab.id;
            const isInactive = !tab.applicable;
            return (
              <button
                key={tab.id}
                data-tab={tab.id}
                data-applicable={tab.applicable ? 'true' : 'false'}
                type="button"
                onClick={() => setSidePanelTab(tab.id)}
                title={
                  isInactive
                    ? `${tab.label} is not applicable to ${selectedNode.type}`
                    : `${tab.label} Settings`
                }
                className={`flex-1 min-w-0 overflow-hidden py-2 px-1 rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 font-bold shadow-xs border border-slate-200 dark:border-slate-700'
                    : isInactive
                      ? 'text-slate-400 dark:text-slate-600 opacity-45 hover:opacity-75'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="material-symbols-outlined text-base leading-none notranslate w-5 h-5 overflow-hidden flex items-center justify-center" translate="no">{tab.icon}</span>
                <span className="text-[11px] tracking-tight truncate w-full text-center mt-0.5 capitalize">{tab.id === 'code' ? 'HTML' : tab.id}</span>
              </button>
            );
          })}
        </div>

      {/* Active Tab Panel (keyed by selectedNode.id to guarantee zero cross-component state leaks) */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeComponentTab === 'content' && (
          <ContentTab
            key={selectedNode.id}
            node={selectedNode}
            pageId={currentPageId}
            onUpdateProps={(props) => updateComponentProps(currentPageId, selectedNode.id, props)}
            onUpdateStyles={(styles) => updateComponentStyles(currentPageId, selectedNode.id, styles)}
          />
        )}
        {activeComponentTab === 'design' && (
          <DesignTab
            key={selectedNode.id}
            node={selectedNode}
            onUpdateStyles={(styles) => updateComponentStyles(currentPageId, selectedNode.id, styles)}
            onUpdateProps={(props) => updateComponentProps(currentPageId, selectedNode.id, props)}
            onUpdateResponsiveStyles={(responsiveStyles) =>
              updateComponentResponsiveStyles(currentPageId, selectedNode.id, responsiveStyles)
            }
          />
        )}
        {activeComponentTab === 'layout' && (
          <LayoutTab
            key={selectedNode.id}
            node={selectedNode}
            onUpdateStyles={(styles) => updateComponentStyles(currentPageId, selectedNode.id, styles)}
            onUpdateProps={(props) => updateComponentProps(currentPageId, selectedNode.id, props)}
            onUpdateResponsiveStyles={(responsiveStyles) =>
              updateComponentResponsiveStyles(currentPageId, selectedNode.id, responsiveStyles)
            }
          />
        )}
        {activeComponentTab === 'data' && (
          <DataTab
            key={selectedNode.id}
            node={selectedNode}
            onUpdateDataBinding={(dataBinding) =>
              updateComponentDataBinding(currentPageId, selectedNode.id, dataBinding)
            }
          />
        )}
        {activeComponentTab === 'code' && (
          <HtmlCodeTab
            key={selectedNode.id}
            node={selectedNode}
            currentPageId={currentPageId}
            updateProps={updateComponentProps}
            updateStyles={updateComponentStyles}
          />
        )}
        {activeComponentTab === 'advanced' && (
          <AdvancedTab
            key={selectedNode.id}
            node={selectedNode}
            onUpdateVisibility={(visibility) =>
              updateComponentVisibility(currentPageId, selectedNode.id, visibility)
            }
            onUpdateStyles={(styles) =>
              updateComponentStyles(currentPageId, selectedNode.id, styles)
            }
            onUpdateMeta={(meta) => updateComponentMeta(currentPageId, selectedNode.id, meta)}
            onResetDefaults={() => resetComponentToDefault(currentPageId, selectedNode.id)}
            onDuplicate={() => duplicateComponent(currentPageId, selectedNode.id)}
            onDelete={() => removeComponent(currentPageId, selectedNode.id)}
          />
        )}
      </div>
    </aside>
  );
};
