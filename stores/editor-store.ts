import { create } from 'zustand';
import { StoreBlueprint } from '../lib/schemas/blueprint';

export type SidePanelTab = 'content' | 'design' | 'layout' | 'data' | 'advanced' | 'page' | 'theme' | 'anatomy' | 'code';
export type ResponsiveMode = 'desktop' | 'laptop' | 'tablet' | 'mobile';

export interface EditorStoreState {
  hoverComponentId: string | null;
  selectedComponentId: string | null;
  sidePanelTab: SidePanelTab;
  responsiveMode: ResponsiveMode;
  treeExpansion: Record<string, boolean>;
  undoHistory: StoreBlueprint[];
  redoHistory: StoreBlueprint[];
  isAddSectionModalOpen: boolean;
  addSectionTarget: { parentId: string | null; targetIndex?: number } | null;
  isAddPageModalOpen: boolean;
  isThemeStudioModalOpen: boolean;
  isIconGalleryModalOpen: boolean;
  iconGalleryTarget: { callback: (icon: string) => void; currentIcon?: string } | null;
  isLeftSidebarCollapsed: boolean;
  isRightSidePanelCollapsed: boolean;
  isOverlayMode: boolean;
  mobileActivePane: 'canvas' | 'tree' | 'inspector';

  // Actions
  setHoverComponentId: (id: string | null) => void;
  setSelectedComponentId: (id: string | null) => void;
  setSidePanelTab: (tab: SidePanelTab) => void;
  setResponsiveMode: (mode: ResponsiveMode) => void;
  toggleLeftSidebar: () => void;
  setLeftSidebarCollapsed: (collapsed: boolean) => void;
  toggleRightSidePanel: () => void;
  setRightSidePanelCollapsed: (collapsed: boolean) => void;
  toggleOverlayMode: () => void;
  setOverlayMode: (overlay: boolean) => void;
  setMobileActivePane: (pane: 'canvas' | 'tree' | 'inspector') => void;
  toggleTreeExpansion: (nodeId: string) => void;
  setTreeExpanded: (nodeId: string, expanded: boolean) => void;
  openAddSectionModal: (target?: { parentId?: string | null; targetIndex?: number }) => void;
  closeAddSectionModal: () => void;
  openAddPageModal: () => void;
  closeAddPageModal: () => void;
  openThemeStudioModal: () => void;
  closeThemeStudioModal: () => void;
  openIconGalleryModal: (callback: (icon: string) => void, currentIcon?: string) => void;
  closeIconGalleryModal: () => void;
  pushHistory: (blueprint: StoreBlueprint) => void;
  undo: (currentBlueprint: StoreBlueprint) => StoreBlueprint | null;
  redo: (currentBlueprint: StoreBlueprint) => StoreBlueprint | null;
  clearHistory: () => void;
}

export const useEditorStore = create<EditorStoreState>((set, get) => ({
  hoverComponentId: null,
  selectedComponentId: null,
  sidePanelTab: 'content',
  responsiveMode: 'desktop',
  treeExpansion: {},
  undoHistory: [],
  redoHistory: [],
  isAddSectionModalOpen: false,
  addSectionTarget: null,
  isAddPageModalOpen: false,
  isThemeStudioModalOpen: false,
  isIconGalleryModalOpen: false,
  iconGalleryTarget: null,
  isLeftSidebarCollapsed: false,
  isRightSidePanelCollapsed: false,
  isOverlayMode: false,
  mobileActivePane: 'canvas',

  setHoverComponentId: (id) => set({ hoverComponentId: id }),
  
  setSelectedComponentId: (id) => {
    set((state) => {
      const isComponentTab = ['content', 'design', 'layout', 'data', 'code', 'advanced'].includes(state.sidePanelTab);
      return {
        selectedComponentId: id,
        sidePanelTab: id ? (isComponentTab ? state.sidePanelTab : 'content') : 'page',
      };
    });
  },

  setSidePanelTab: (tab) => set({ sidePanelTab: tab }),

  setResponsiveMode: (mode) => set({ responsiveMode: mode }),

  toggleLeftSidebar: () => set((state) => ({ isLeftSidebarCollapsed: !state.isLeftSidebarCollapsed })),
  setLeftSidebarCollapsed: (collapsed) => set({ isLeftSidebarCollapsed: collapsed }),
  toggleRightSidePanel: () => set((state) => ({ isRightSidePanelCollapsed: !state.isRightSidePanelCollapsed })),
  setRightSidePanelCollapsed: (collapsed) => set({ isRightSidePanelCollapsed: collapsed }),
  toggleOverlayMode: () => set((state) => ({ isOverlayMode: !state.isOverlayMode })),
  setOverlayMode: (overlay) => set({ isOverlayMode: overlay }),
  setMobileActivePane: (pane) => set({ mobileActivePane: pane }),

  openAddSectionModal: (target) => {
    set({
      isAddSectionModalOpen: true,
      addSectionTarget: target
        ? { parentId: target.parentId || null, targetIndex: target.targetIndex }
        : null,
    });
  },

  closeAddSectionModal: () => {
    set({
      isAddSectionModalOpen: false,
      addSectionTarget: null,
    });
  },

  openAddPageModal: () => set({ isAddPageModalOpen: true }),
  closeAddPageModal: () => set({ isAddPageModalOpen: false }),
  openThemeStudioModal: () => set({ isThemeStudioModalOpen: true }),
  closeThemeStudioModal: () => set({ isThemeStudioModalOpen: false }),

  openIconGalleryModal: (callback, currentIcon) => {
    set({
      isIconGalleryModalOpen: true,
      iconGalleryTarget: { callback, currentIcon },
    });
  },
  closeIconGalleryModal: () => {
    set({
      isIconGalleryModalOpen: false,
      iconGalleryTarget: null,
    });
  },

  toggleTreeExpansion: (nodeId) => {
    set((state) => ({
      treeExpansion: {
        ...state.treeExpansion,
        [nodeId]: !state.treeExpansion[nodeId],
      },
    }));
  },

  setTreeExpanded: (nodeId, expanded) => {
    set((state) => ({
      treeExpansion: {
        ...state.treeExpansion,
        [nodeId]: expanded,
      },
    }));
  },

  pushHistory: (blueprint) => {
    set((state) => ({
      undoHistory: [...state.undoHistory.slice(-49), JSON.parse(JSON.stringify(blueprint))],
      redoHistory: [], // clear redo on new action
    }));
  },

  undo: (currentBlueprint) => {
    const { undoHistory, redoHistory } = get();
    if (undoHistory.length === 0) return null;

    const previous = undoHistory[undoHistory.length - 1];
    const newUndoHistory = undoHistory.slice(0, -1);

    set({
      undoHistory: newUndoHistory,
      redoHistory: [JSON.parse(JSON.stringify(currentBlueprint)), ...redoHistory.slice(0, 49)],
    });

    return JSON.parse(JSON.stringify(previous));
  },

  redo: (currentBlueprint) => {
    const { undoHistory, redoHistory } = get();
    if (redoHistory.length === 0) return null;

    const next = redoHistory[0];
    const newRedoHistory = redoHistory.slice(1);

    set({
      undoHistory: [...undoHistory, JSON.parse(JSON.stringify(currentBlueprint))],
      redoHistory: newRedoHistory,
    });

    return JSON.parse(JSON.stringify(next));
  },

  clearHistory: () => set({ undoHistory: [], redoHistory: [] }),
}));
