import { create } from 'zustand';
import {
  StoreBlueprint,
  storeBlueprintSchema,
  PageModel,
  ComponentNode,
  StyleOverride,
  DataBinding,
  Visibility,
  Theme,
} from '../lib/schemas/blueprint';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { generateUniqueId, cloneNodeWithUniqueIds } from '../lib/schemas/id-generator';
import { normalizeStoreBlueprint } from '../lib/schemas/blueprint-normalizer';
import { syncHtmlOverrideWithProps } from '../lib/schemas/html-prop-sync';
import { useEditorStore } from './editor-store';
import { fetchWithCsrf } from '@/lib/editor/builder-csrf';
import { getComponentDefinition } from '../components/registry';
import { validateNesting, MAX_NESTING_DEPTH } from '../lib/schemas/nesting-rules';
import { isTenantMatch, normalizeTenantStoreId } from '../lib/security/tenant';
import {
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isPlaceholderArtisanBrand,
  isSampleArtisanLogoPlaceholder,
} from '../lib/branding/store-branding';
import { sanitizeCollectionPropsForStore } from '../lib/security/tenant-placeholders';
import { adaptNodeStylesForMode } from '../lib/theme/presets';
import { applyStudioThemeToBlueprint } from '../lib/theme/studio-themes';

const deepCloneJson = <T,>(val: T): T => JSON.parse(JSON.stringify(val));

function ensureUniqueSubtreeIds(node: ComponentNode, existingIds: Set<string>): ComponentNode {
  const nextId = node.id && !existingIds.has(node.id)
    ? node.id
    : generateUniqueId(node.type || 'cmp');
  existingIds.add(nextId);
  return {
    ...deepCloneJson(node),
    id: nextId,
    children: (node.children || []).map((c) => ensureUniqueSubtreeIds(c, existingIds)),
    ...(node.subsections && node.subsections.length > 0
      ? { subsections: node.subsections.map((s) => ensureUniqueSubtreeIds(s, existingIds)) }
      : {}),
  };
}

function collectNodeIds(nodes: ComponentNode[], acc = new Set<string>()): Set<string> {
  for (const n of nodes) {
    acc.add(n.id);
    if (n.children && n.children.length > 0) collectNodeIds(n.children, acc);
    if (n.subsections && n.subsections.length > 0) collectNodeIds(n.subsections, acc);
  }
  return acc;
}

function getNodeDepth(nodes: ComponentNode[], targetId: string, depth: number = 0): number {
  for (const node of nodes) {
    if (node.id === targetId) return depth;
    if (node.children && node.children.length > 0) {
      const childDepth = getNodeDepth(node.children, targetId, depth + 1);
      if (childDepth !== -1) return childDepth;
    }
    if (node.subsections && node.subsections.length > 0) {
      const subDepth = getNodeDepth(node.subsections, targetId, depth + 1);
      if (subDepth !== -1) return subDepth;
    }
  }
  return -1;
}

function getSubtreeDepth(node: ComponentNode): number {
  const kids = [...(node.children || []), ...(node.subsections || [])];
  if (kids.length === 0) return 1;
  let maxChild = 0;
  for (const kid of kids) {
    maxChild = Math.max(maxChild, getSubtreeDepth(kid));
  }
  return 1 + maxChild;
}

function syncPageWithSections(page: PageModel, nextSections: ComponentNode[]): PageModel {
  return Array.isArray(page.sectionOrder) && page.sectionOrder.length > 0
    ? { ...page, sections: nextSections, sectionOrder: nextSections.map((s) => s.id) }
    : { ...page, sections: nextSections };
}

const SHARED_CHROME_TYPES = new Set(['header', 'footer', 'announcement-bar']);

function isIndependentChromeNode(node: ComponentNode): boolean {
  const p = node?.props || {};
  if (node.type === 'header') return Boolean(p._independentHeader);
  if (node.type === 'footer') return Boolean(p._independentFooter);
  if (node.type === 'announcement-bar') return Boolean(p._independentAnnouncement);
  return true;
}

/**
 * Propagates edits on shared storefront chrome (`header`, `footer`, `announcement-bar`) across all
 * pages that do not explicitly opt into page-independent chrome so Builder, Draft Preview, and
 * Published pages never diverge when edited from Home or any inner page.
 */
function syncSharedChromeAcrossPages(
  pages: PageModel[],
  sourcePageId: string | undefined,
  componentId: string,
  options?: { syncProps?: boolean; syncStyles?: boolean; syncResponsiveStyles?: boolean; syncMeta?: boolean; syncVisibility?: boolean; syncDataBinding?: boolean }
): PageModel[] {
  let sourceNode: ComponentNode | null = null;
  let resolvedSourcePageId = sourcePageId;
  if (sourcePageId) {
    const p = pages.find((pg) => pg.id === sourcePageId);
    if (p) sourceNode = findNodeRecursive(p.sections, componentId);
  }
  if (!sourceNode) {
    for (const pg of pages) {
      const found = findNodeRecursive(pg.sections, componentId);
      if (found) {
        sourceNode = found;
        resolvedSourcePageId = pg.id;
        break;
      }
    }
  }
  if (!sourceNode || !SHARED_CHROME_TYPES.has(sourceNode.type) || isIndependentChromeNode(sourceNode)) {
    return pages;
  }

  const chromeType = sourceNode.type;
  return pages.map((pg) => {
    if (pg.id === resolvedSourcePageId) return pg;
    let changed = false;
    const nextSections = (pg.sections || []).map((sec) => {
      if (sec.type !== chromeType || isIndependentChromeNode(sec)) return sec;
      changed = true;
      return {
        ...sec,
        ...(options?.syncProps
          ? {
              props: deepCloneJson(sourceNode!.props || {}),
              ...(sourceNode!.className !== undefined ? { className: sourceNode!.className } : {}),
              ...(Array.isArray(sourceNode!.children) ? { children: deepCloneJson(sourceNode!.children) } : {}),
            }
          : {}),
        ...(options?.syncStyles ? { styles: deepCloneJson(sourceNode!.styles || {}) } : {}),
        ...(options?.syncResponsiveStyles
          ? {
              responsiveStyles: sourceNode!.responsiveStyles
                ? deepCloneJson(sourceNode!.responsiveStyles)
                : undefined,
            }
          : {}),
        ...(options?.syncVisibility && sourceNode!.visibility
          ? { visibility: deepCloneJson(sourceNode!.visibility) }
          : {}),
        ...(options?.syncDataBinding
          ? {
              dataBinding: sourceNode!.dataBinding
                ? deepCloneJson(sourceNode!.dataBinding)
                : undefined,
            }
          : {}),
        ...(options?.syncMeta
          ? {
              className: sourceNode!.className,
              animation: sourceNode!.animation ? deepCloneJson(sourceNode!.animation) : undefined,
              conditionalVisibility: sourceNode!.conditionalVisibility,
              name: sourceNode!.name,
              locked: sourceNode!.locked,
              customAttributes: sourceNode!.customAttributes
                ? deepCloneJson(sourceNode!.customAttributes)
                : undefined,
            }
          : {}),
      };
    });
    return changed ? { ...pg, sections: nextSections } : pg;
  });
}

export function findNodeParentAndIndex(
  nodes: ComponentNode[],
  targetId: string,
  parentId: string | null = null
): { parentId: string | null; index: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.id === targetId) {
      return { parentId, index: i };
    }
    if (node.children && node.children.length > 0) {
      const nested = findNodeParentAndIndex(node.children, targetId, node.id);
      if (nested) return nested;
    }
    if (node.subsections && node.subsections.length > 0) {
      const nestedSub = findNodeParentAndIndex(node.subsections, targetId, node.id);
      if (nestedSub) return nestedSub;
    }
  }
  return null;
}

let pendingSilentSaveTimer: ReturnType<typeof setTimeout> | null = null;
let syncedBroadcastBlueprintRef: StoreBlueprint | null = null;
let syncedSavedBlueprintRef: StoreBlueprint | null = null;

function cancelPendingSilentSave() {
  if (pendingSilentSaveTimer) {
    clearTimeout(pendingSilentSaveTimer);
    pendingSilentSaveTimer = null;
  }
}

function markBlueprintSynced(bp: StoreBlueprint | null) {
  syncedBroadcastBlueprintRef = bp;
  syncedSavedBlueprintRef = bp;
}

function persistDraftEnvelopeClient(
  blueprint: StoreBlueprint,
  selectedPageId: string,
  dataSourceMode?: 'sample' | 'live' | 'snapshot',
  version?: number,
  lastEditedAt?: string
) {
  if (typeof window === 'undefined' || !blueprint?.store) return;
  const draftStoreId = normalizeTenantStoreId(blueprint.store.slug);
  const editedAt = lastEditedAt || new Date().toISOString();
  try {
    const savedEnvelope = {
      storeId: draftStoreId,
      blueprint,
      selectedPageId,
      ...(version !== undefined ? { version } : {}),
      lastEditedAt: editedAt,
      ...(dataSourceMode ? { dataSourceMode } : {}),
    };
    const workingEnvelope = {
      storeId: draftStoreId,
      blueprint,
      currentPageId: selectedPageId,
      ...(version !== undefined ? { version } : {}),
      timestamp: Date.now(),
    };
    localStorage.setItem(`sovereign_store_blueprint_${draftStoreId}`, JSON.stringify(savedEnvelope));
    localStorage.setItem(`sovereign_draft_working_blueprint_${draftStoreId}`, JSON.stringify(workingEnvelope));
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel('sovereign_builder_sync');
      ch.postMessage({
        type: 'DRAFT_UPDATED',
        storeId: draftStoreId,
        blueprint,
        currentPageId: selectedPageId,
        ...(version !== undefined ? { version } : {}),
      });
      ch.close();
    }
  } catch {}
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type PublishState = 'idle' | 'publishing' | 'published' | 'error';
export type PreviewMode = 'canvas' | 'isolated' | 'live';

export interface BuilderStoreState {
  blueprint: StoreBlueprint;
  currentPageId: string;
  selectedComponentId: string | null;
  dirty: boolean;
  saveState: SaveState;
  publishState: PublishState;
  previewMode: PreviewMode;
  savedVersion: number;
  lastSavedAt: string | null;
  dataSourceMode: 'sample' | 'live' | 'snapshot';
  hydrating: boolean;
  activeTenantSlug: string | null;

  // Navigation & Selection
  setCurrentPageId: (pageId: string) => void;
  selectComponent: (componentId: string | null) => void;
  setDirty: (dirty: boolean) => void;
  setSaveState: (state: SaveState) => void;
  setPublishState: (state: PublishState) => void;
  setPreviewMode: (mode: PreviewMode) => void;
  setDataSourceMode: (mode: 'sample' | 'live' | 'snapshot') => void;
  setHydrating: (hydrating: boolean, activeTenantSlug?: string | null) => void;
  resetBlueprint: (blueprint: StoreBlueprint) => void;
  resetToSample: () => void;

  // Persistence & Draft Management
  saveBlueprint: () => Promise<{ success: boolean; version?: number; lastEditedAt?: string; error?: string; validationErrors?: any[] }>;
  loadSavedBlueprint: (storeId?: string, version?: number) => Promise<boolean>;

  // Node Traversal Helpers
  findComponent: (componentId: string, pageId?: string) => ComponentNode | null;

  // Component Update Functions
  updateComponentProps: (pageId: string, componentId: string, props: Record<string, any>) => void;
  updateComponentStyles: (pageId: string, componentId: string, styles: Partial<StyleOverride>) => void;
  updateComponentResponsiveStyles: (pageId: string, componentId: string, responsiveStyles: Record<string, any>) => void;
  updateComponentDataBinding: (pageId: string, componentId: string, dataBinding?: DataBinding) => void;
  updateComponentVisibility: (pageId: string, componentId: string, visibility: Partial<Visibility>) => void;
  updateComponentMeta: (
    pageId: string,
    componentId: string,
    meta: Partial<Pick<ComponentNode, 'className' | 'customAttributes' | 'animation' | 'conditionalVisibility' | 'name'>>
  ) => void;
  resetComponentToDefault: (pageId: string, componentId: string) => boolean;
  
  // Page, Store Branding & Theme Settings
  updateStoreProfile: (
    storePatch: Partial<StoreBlueprint['store']>,
    options?: { syncChrome?: boolean }
  ) => void;
  updatePageSettings: (pageId: string, settings: Partial<Omit<PageModel, 'id' | 'sections'>>) => void;
  addPage: (pageInput: Partial<PageModel> & { name: string; path: string }) => PageModel;
  removePage: (pageId: string) => boolean;
  duplicatePage: (pageId: string) => PageModel | null;
  updateTheme: (theme: Partial<Theme>) => void;
  applyStudioTheme: (themeId: string, mode?: 'full' | 'style') => Promise<void>;

  // Structural Actions
  addSection: (pageId: string, section: Partial<ComponentNode> & { type: string; name: string }, targetIndex?: number) => ComponentNode;
  addBlock: (pageId: string, parentComponentId: string, block: Partial<ComponentNode> & { type: string; name: string }, targetIndex?: number) => ComponentNode | null;
  removeComponent: (pageId: string, componentId: string) => boolean;
  duplicateComponent: (pageId: string, componentId: string) => ComponentNode | null;
  moveComponentUp: (pageId: string, componentId: string) => boolean;
  moveComponentDown: (pageId: string, componentId: string) => boolean;
  reorderSection: (pageId: string, fromIndex: number, toIndex: number) => boolean;
  reorderBlock: (pageId: string, parentComponentId: string, fromIndex: number, toIndex: number) => boolean;
  moveComponent: (pageId: string, sourceId: string, targetParentId: string | null, targetIndex: number) => boolean;
  toggleComponentVisibility: (pageId: string, componentId: string) => void;
  toggleComponentLock: (pageId: string, componentId: string) => void;

  // Undo / Redo
  undo: () => boolean;
  redo: () => boolean;
}

// Recursive helper to find node in tree
function findNodeRecursive(nodes: ComponentNode[], targetId: string): ComponentNode | null {
  for (const node of nodes) {
    if (node.id === targetId) return node;
    if (node.children && node.children.length > 0) {
      const found = findNodeRecursive(node.children, targetId);
      if (found) return found;
    }
    if (node.subsections && node.subsections.length > 0) {
      const foundSub = findNodeRecursive(node.subsections, targetId);
      if (foundSub) return foundSub;
    }
  }
  return null;
}

// Recursive helper to update node in tree
function updateNodeRecursive(
  nodes: ComponentNode[],
  targetId: string,
  updater: (node: ComponentNode) => ComponentNode
): { updated: boolean; nodes: ComponentNode[] } {
  let updated = false;

  const nextNodes = nodes.map((node) => {
    if (node.id === targetId) {
      updated = true;
      return updater(node);
    }
    let nextNode = node;
    if (node.children && node.children.length > 0) {
      const result = updateNodeRecursive(node.children, targetId, updater);
      if (result.updated) {
        updated = true;
        nextNode = { ...nextNode, children: result.nodes };
      }
    }
    if (nextNode.subsections && nextNode.subsections.length > 0) {
      const subResult = updateNodeRecursive(nextNode.subsections, targetId, updater);
      if (subResult.updated) {
        updated = true;
        nextNode = { ...nextNode, subsections: subResult.nodes };
      }
    }
    return nextNode;
  });

  return { updated, nodes: nextNodes };
}

// Recursive helper to remove node from tree
function removeNodeRecursive(nodes: ComponentNode[], targetId: string): { removed: boolean; nodes: ComponentNode[] } {
  let removed = false;
  const filtered: ComponentNode[] = [];

  for (const node of nodes) {
    if (node.id === targetId) {
      removed = true;
      continue;
    }
    let nextNode = node;
    let changedChild = false;
    if (node.children && node.children.length > 0) {
      const result = removeNodeRecursive(node.children, targetId);
      if (result.removed) {
        removed = true;
        changedChild = true;
        nextNode = { ...nextNode, children: result.nodes };
      }
    }
    if (nextNode.subsections && nextNode.subsections.length > 0) {
      const subResult = removeNodeRecursive(nextNode.subsections, targetId);
      if (subResult.removed) {
        removed = true;
        changedChild = true;
        nextNode = { ...nextNode, subsections: subResult.nodes };
      }
    }
    filtered.push(changedChild ? nextNode : node);
  }

  return { removed, nodes: filtered };
}

// Recursive helper to check if an id is inside a node
function containsIdRecursive(node: ComponentNode, targetId: string): boolean {
  if (node.id === targetId) return true;
  for (const child of node.children || []) {
    if (containsIdRecursive(child, targetId)) return true;
  }
  for (const sub of node.subsections || []) {
    if (containsIdRecursive(sub, targetId)) return true;
  }
  return false;
}

/**
 * Universal Page & Layout Guardian:
 * 1. Merges all 11 canonical pages from sampleStoreBlueprint so pages like checkout, about, faq, account never vanish.
 * 2. Guarantees that EVERY page has a visible header at the top and a visible footer at the very end.
 * 3. Guarantees the Home page never has its core sections (hero, product-grid, header, story) stuck hidden.
 */
function ensureAllPagesAndChrome(blueprint: StoreBlueprint): StoreBlueprint {
  return normalizeStoreBlueprint(blueprint);
}

export const useBuilderStore = create<BuilderStoreState>((set, get) => ({
  blueprint: ensureAllPagesAndChrome(sampleStoreBlueprint),
  currentPageId: 'page_home',
  selectedComponentId: null,
  dirty: false,
  saveState: 'idle',
  publishState: 'idle',
  previewMode: 'canvas',
  savedVersion: 1,
  lastSavedAt: null,
  dataSourceMode: 'sample',
  hydrating: false,
  activeTenantSlug: null,

  setCurrentPageId: (pageId) => {
    set({ currentPageId: pageId, selectedComponentId: null });
    useEditorStore.getState().setSelectedComponentId(null);
  },

  selectComponent: (componentId) => {
    set({ selectedComponentId: componentId });
    useEditorStore.getState().setSelectedComponentId(componentId);
    if (componentId && useEditorStore.getState().isRightSidePanelCollapsed) {
      useEditorStore.getState().setRightSidePanelCollapsed(false);
    }
  },

  setDirty: (dirty) => set({ dirty }),
  setSaveState: (state) => set({ saveState: state }),
  setPublishState: (state) => set({ publishState: state }),
  setPreviewMode: (mode) => set({ previewMode: mode }),
  setDataSourceMode: (mode) => set({ dataSourceMode: mode }),
  setHydrating: (hydrating, activeTenantSlug) =>
    set((state) => ({
      hydrating,
      ...(activeTenantSlug !== undefined ? { activeTenantSlug } : { activeTenantSlug: state.activeTenantSlug }),
    })),

  resetBlueprint: (blueprint) => {
    cancelPendingSilentSave();
    const enriched = ensureAllPagesAndChrome(blueprint);
    const cloned = JSON.parse(JSON.stringify(enriched));
    markBlueprintSynced(cloned);
    set({
      blueprint: cloned,
      currentPageId: enriched.pages[0]?.id || 'page_home',
      selectedComponentId: null,
      dirty: false,
      activeTenantSlug: enriched.store?.slug ? normalizeTenantStoreId(enriched.store.slug) : null,
    });
    useEditorStore.getState().clearHistory();
    useEditorStore.getState().setSelectedComponentId(null);
  },

  resetToSample: () => {
    get().resetBlueprint(sampleStoreBlueprint);
  },

  saveBlueprint: async () => {
    cancelPendingSilentSave();
    const { blueprint, currentPageId, dataSourceMode, activeTenantSlug } = get();
    const normalizedBlueprint = normalizeStoreBlueprint(blueprint);
    if (
      activeTenantSlug &&
      (!normalizedBlueprint.store?.slug ||
        isTenantMatch(normalizedBlueprint.store.slug, 'artisancrafts') ||
        !isTenantMatch(normalizedBlueprint.store.slug, activeTenantSlug))
    ) {
      normalizedBlueprint.store = {
        ...normalizedBlueprint.store,
        slug: activeTenantSlug,
      };
    }
    const validation = storeBlueprintSchema.safeParse(normalizedBlueprint);
    if (!validation.success) {
      const issueSummary = (validation.error.issues || [])
        .slice(0, 3)
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      set({ saveState: 'error' });
      return {
        success: false,
        error: `Validation failed: Invalid StoreBlueprint schema.${issueSummary ? ` (${issueSummary})` : ''}`,
        validationErrors: validation.error.issues || [],
      };
    }

    const targetStoreId = normalizeTenantStoreId(
      normalizedBlueprint.store?.slug || activeTenantSlug || normalizedBlueprint.store?.id
    );

    set({ saveState: 'saving' });

    try {
      let data: any;

      if (typeof window !== 'undefined') {
        const res = await fetch('/api/store/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: targetStoreId,
            blueprint: normalizedBlueprint,
            dataSourceMode,
            selectedPageId: currentPageId,
          }),
        });
        const json = await res.json();
        if (!json.success) {
          set({ saveState: 'error' });
          const errMessage = typeof json.error === 'string' ? json.error : json.error?.message || 'Save failed';
          const validationErrors = json.validationErrors || json.error?.details?.validationErrors;
          return { success: false, error: errMessage, validationErrors };
        }
        data = json.data;
        markBlueprintSynced(normalizedBlueprint);
        persistDraftEnvelopeClient(normalizedBlueprint, currentPageId, dataSourceMode, data.version, data.lastEditedAt);
      } else {
        // Node / test environment: dynamic import
        const { blueprintStorage } = await import('../lib/data/blueprint-storage');
        const res = await blueprintStorage.save({
          storeId: targetStoreId,
          blueprint: normalizedBlueprint,
          dataSourceMode,
          selectedPageId: currentPageId,
        });
        if (!res.success) {
          set({ saveState: 'error' });
          return res;
        }
        data = res;
        markBlueprintSynced(normalizedBlueprint);
      }

      set({
        blueprint: normalizedBlueprint,
        dirty: false,
        saveState: 'saved',
        savedVersion: data.version,
        lastSavedAt: data.lastEditedAt,
      });

      return {
        success: true,
        version: data.version,
        lastEditedAt: data.lastEditedAt,
      };
    } catch (err: any) {
      set({ saveState: 'error' });
      return { success: false, error: err.message };
    }
  },

  loadSavedBlueprint: async (storeId?: string, version?: number) => {
    cancelPendingSilentSave();
    try {
      let envelope: any = null;

      if (typeof window !== 'undefined') {
        const query = new URLSearchParams();
        if (storeId) query.set('storeId', storeId);
        if (version) query.set('version', version.toString());

        const res = await fetch(`/api/store/load?${query.toString()}`);
        const json = await res.json();
        if (json.success && json.data) {
          envelope = json.data;
        } else {
          // Fallback to tenant-matched scoped localStorage draft only
          const normalized = storeId ? normalizeTenantStoreId(storeId) : undefined;
          const scopedKey = normalized ? `sovereign_store_blueprint_${normalized}` : null;
          const candidateRaw = scopedKey ? localStorage.getItem(scopedKey) : null;
          if (candidateRaw) {
            const parsedLocal = JSON.parse(candidateRaw);
            const candidateStore = parsedLocal?.storeId || parsedLocal?.blueprint?.store?.slug;
            if (!normalized || isTenantMatch(candidateStore, normalized)) {
              envelope = parsedLocal;
            }
          }
        }
      } else {
        // Node / test environment
        const { blueprintStorage } = await import('../lib/data/blueprint-storage');
        const res = await blueprintStorage.load({ storeId, version });
        if (res.success && res.data) {
          envelope = res.data;
        }
      }

      if (envelope && envelope.blueprint) {
        const enrichedBlueprint = ensureAllPagesAndChrome(envelope.blueprint);
        markBlueprintSynced(enrichedBlueprint);
        const resolvedSlug = enrichedBlueprint.store?.slug
          ? normalizeTenantStoreId(enrichedBlueprint.store.slug)
          : (storeId ? normalizeTenantStoreId(storeId) : null);
        set({
          blueprint: enrichedBlueprint,
          currentPageId: envelope.selectedPageId || enrichedBlueprint.pages[0]?.id || 'page_home',
          dataSourceMode: envelope.dataSourceMode || 'sample',
          savedVersion: envelope.version || 1,
          lastSavedAt: envelope.lastEditedAt || null,
          dirty: false,
          saveState: 'saved',
          selectedComponentId: null,
          activeTenantSlug: resolvedSlug,
        });
        useEditorStore.getState().clearHistory();
        useEditorStore.getState().setSelectedComponentId(null);
        return true;
      }
 
      return false;
    } catch (err) {
      console.warn('[BuilderStore.loadSavedBlueprint] Error:', err);
      return false;
    }
  },

  findComponent: (componentId, pageId) => {
    const { blueprint, currentPageId } = get();
    const targetPageId = pageId || currentPageId;
    const page = blueprint.pages.find((p) => p.id === targetPageId);
    if (!page) return null;
    return findNodeRecursive(page.sections, componentId);
  },

  updateComponentProps: (pageId, componentId, props) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => {
        const incoming =
          node.type === 'header' && (props.menuLinks !== undefined || props.links !== undefined)
            ? { ...props, menuLinksEdited: true }
            : props;
        return {
          ...node,
          props: syncHtmlOverrideWithProps(node.props, incoming, node.type),
          className: props.className !== undefined ? props.className : (props.bootstrapClasses !== undefined ? props.bootstrapClasses : node.className),
        };
      });
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    // Fallback: If not found in target page, search universally across all pages
    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, (node) => ({
          ...node,
          props: syncHtmlOverrideWithProps(node.props, props, node.type),
          className: props.className !== undefined ? props.className : (props.bootstrapClasses !== undefined ? props.bootstrapClasses : node.className),
        }));
        return { ...page, sections: result.nodes };
      });
    }

    // Synchronize shared header, footer, and announcement-bar edits across all pages + align logo/name metadata
    const updatedPageId = pageId || currentPageId;
    nextPages = syncSharedChromeAcrossPages(nextPages, updatedPageId, componentId, { syncProps: true });

    const prevStoreLogo = blueprint.store?.logoUrl || '';
    const prevStoreName = blueprint.store?.name || '';
    const targetSlug = normalizeTenantStoreId(blueprint.store?.slug);

    if (props.logoUrl !== undefined) {
      nextPages = nextPages.map((page) =>
        (page as any)._independentHeader
          ? page
          : {
              ...page,
              sections: (page.sections || []).map((sec) =>
                sec.type === 'header' || sec.type === 'footer'
                  ? { ...sec, props: { ...sec.props, logoUrl: props.logoUrl } }
                  : sec
              ),
            }
      );
    }

    if (props.logoText !== undefined) {
      nextPages = nextPages.map((page) =>
        (page as any)._independentHeader
          ? page
          : {
              ...page,
              sections: (page.sections || []).map((sec) =>
                sec.type === 'header' ? { ...sec, props: { ...sec.props, logoText: props.logoText } } : sec
              ),
            }
      );
    }

    let nextStore = blueprint.store;
    if (nextStore && (props.logoUrl !== undefined || props.logoText !== undefined)) {
      const updatedFav =
        props.logoUrl !== undefined
          ? isGenericFaviconPlaceholder(nextStore.faviconUrl) || nextStore.faviconUrl === prevStoreLogo
            ? props.logoUrl
            : nextStore.faviconUrl
          : nextStore.faviconUrl;
      nextStore = {
        ...nextStore,
        ...(props.logoUrl !== undefined ? { logoUrl: props.logoUrl, faviconUrl: updatedFav } : {}),
        ...(props.logoText !== undefined &&
        props.logoText.trim() &&
        (!nextStore.name ||
          nextStore.name === targetSlug ||
          nextStore.name === prevStoreName ||
          isPlaceholderArtisanBrand(nextStore.name, targetSlug))
          ? { name: props.logoText.trim() }
          : {}),
      };
    }

    const updatedBlueprint = { ...blueprint, store: nextStore, pages: nextPages };
    set({ blueprint: updatedBlueprint, dirty: true });
    persistDraftEnvelopeClient(updatedBlueprint, pageId || currentPageId);

    if (typeof window !== 'undefined' && (props.logoUrl !== undefined || props.logoText !== undefined)) {
      try {
        fetchWithCsrf(`/api/data/settings?storeId=${encodeURIComponent(targetSlug)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: targetSlug,
            ...(nextStore?.name && nextStore.name !== prevStoreName ? { storeName: nextStore.name } : {}),
            ...(props.logoUrl !== undefined ? { logoUrl: props.logoUrl, faviconUrl: nextStore?.faviconUrl || '' } : {}),
          }),
        }).catch(() => {});
        if ('BroadcastChannel' in window) {
          const ch = new BroadcastChannel('sovereign_builder_sync');
          ch.postMessage({
            type: 'STORE_BRANDING_UPDATED',
            storeId: targetSlug,
            storeName: nextStore?.name,
            logoUrl: nextStore?.logoUrl,
            faviconUrl: nextStore?.faviconUrl,
          });
          ch.close();
        }
      } catch {}
    }
  },

  updateComponentStyles: (pageId, componentId, styles) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => ({
        ...node,
        styles: { ...node.styles, ...styles },
      }));
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, (node) => ({
          ...node,
          styles: { ...node.styles, ...styles },
        }));
        return { ...page, sections: result.nodes };
      });
    }

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, { syncStyles: true });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  updateComponentResponsiveStyles: (pageId, componentId, responsiveStyles) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const applyResponsive = (node: ComponentNode): ComponentNode => ({
      ...node,
      responsiveStyles: {
        ...(node.responsiveStyles || {}),
        ...responsiveStyles,
      },
    });

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, applyResponsive);
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, applyResponsive);
        return { ...page, sections: result.nodes };
      });
    }

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, { syncResponsiveStyles: true });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  updateComponentDataBinding: (pageId, componentId, dataBinding) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => ({
        ...node,
        dataBinding,
      }));
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, (node) => ({
          ...node,
          dataBinding,
        }));
        return { ...page, sections: result.nodes };
      });
    }

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, { syncDataBinding: true });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  updateComponentVisibility: (pageId, componentId, visibility) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => ({
        ...node,
        visibility: { ...node.visibility, ...visibility },
      }));
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, (node) => ({
          ...node,
          visibility: { ...node.visibility, ...visibility },
        }));
        return { ...page, sections: result.nodes };
      });
    }

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, { syncVisibility: true });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  updateComponentMeta: (pageId, componentId, meta) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const mergeMeta = (node: ComponentNode) => ({
      ...node,
      ...meta,
      ...(meta.customAttributes !== undefined
        ? {
            customAttributes: { ...meta.customAttributes },
            props: {
              ...(node.props || {}),
              customAttributes: { ...meta.customAttributes },
            },
          }
        : {}),
    });

    let updated = false;
    let nextPages = blueprint.pages.map((page) => {
      if (pageId && page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, mergeMeta);
      if (result.updated) updated = true;
      return { ...page, sections: result.nodes };
    });

    if (!updated) {
      nextPages = blueprint.pages.map((page) => {
        const result = updateNodeRecursive(page.sections, componentId, mergeMeta);
        return { ...page, sections: result.nodes };
      });
    }

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, { syncMeta: true });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  resetComponentToDefault: (pageId, componentId) => {
    const { blueprint, currentPageId } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    const targetNode = findNodeRecursive(page.sections, componentId);
    if (!targetNode || targetNode.locked) return false;

    const definition = getComponentDefinition(targetNode.type);
    if (!definition) return false;

    useEditorStore.getState().pushHistory(blueprint);

    let nextPages = blueprint.pages.map((p) => {
      if (p.id !== pageId) return p;
      const result = updateNodeRecursive(p.sections, componentId, (node) => ({
        ...node,
        props: deepCloneJson(definition.defaultProps || {}),
        styles: deepCloneJson(definition.defaultStyles || {}),
        className: undefined,
        customAttributes: undefined,
        animation: undefined,
        conditionalVisibility: undefined,
        responsiveStyles: undefined,
        dataBinding: undefined,
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      }));
      return { ...p, sections: result.nodes };
    });

    nextPages = syncSharedChromeAcrossPages(nextPages, pageId || currentPageId, componentId, {
      syncProps: true,
      syncStyles: true,
      syncVisibility: true,
      syncMeta: true,
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
    return true;
  },

  updateStoreProfile: (storePatch, options) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const prevStore = blueprint.store;
    const prevName = prevStore?.name || '';
    const prevLogo = prevStore?.logoUrl || '';
    const targetSlug = normalizeTenantStoreId(storePatch.slug || prevStore?.slug);
    const nextName = storePatch.name !== undefined ? storePatch.name : prevName;
    const nextLogo = storePatch.logoUrl !== undefined ? storePatch.logoUrl : prevLogo;
    const nextFavicon =
      storePatch.faviconUrl !== undefined
        ? storePatch.faviconUrl
        : storePatch.logoUrl !== undefined &&
            (isGenericFaviconPlaceholder(prevStore?.faviconUrl) || prevStore?.faviconUrl === prevLogo)
          ? storePatch.logoUrl
          : prevStore?.faviconUrl;

    const nextStore = {
      ...prevStore,
      ...storePatch,
      slug: targetSlug,
      name: nextName,
      logoUrl: nextLogo,
      faviconUrl: nextFavicon,
    };

    const syncChrome = options?.syncChrome !== false;
    const nextPages = syncChrome
      ? blueprint.pages.map((page) => {
          const updatedSections = (page.sections || []).map((sec) => {
            if (sec.type === 'header' && sec.props) {
              const p = { ...sec.props };
              if (storePatch.logoUrl !== undefined) p.logoUrl = storePatch.logoUrl;
              if (
                storePatch.name !== undefined &&
                (!p.logoText || p.logoText === prevName || isPlaceholderArtisanBrand(p.logoText, targetSlug))
              ) {
                p.logoText = nextName;
              }
              return { ...sec, props: p };
            }
            if (sec.type === 'footer' && sec.props) {
              const p = { ...sec.props };
              if (storePatch.logoUrl !== undefined) p.logoUrl = storePatch.logoUrl;
              if (
                storePatch.name !== undefined &&
                (!p.brandName || p.brandName === prevName || isPlaceholderArtisanBrand(p.brandName, targetSlug))
              ) {
                p.brandName = nextName;
              }
              if (
                storePatch.name !== undefined &&
                p.col1Heading &&
                (p.col1Heading === prevName || isPlaceholderArtisanBrand(p.col1Heading, targetSlug))
              ) {
                p.col1Heading = nextName;
              }
              return { ...sec, props: p };
            }
            return sec;
          });

          let updatedTitle = page.title;
          let updatedSeoTitle = page.seo?.title;
          if (storePatch.name !== undefined && nextName) {
            if (prevName && typeof updatedTitle === 'string' && updatedTitle.includes(prevName)) {
              updatedTitle = updatedTitle.replace(prevName, nextName);
            } else if (isPlaceholderArtisanBrand(updatedTitle, targetSlug)) {
              updatedTitle = formatBrowserTabTitle({
                pageTitle: updatedTitle,
                seoTitle: updatedSeoTitle,
                storeName: nextName,
                storeSlug: targetSlug,
                pageName: page.name,
                pagePath: page.path,
                category: nextStore.category,
              });
            }
            if (prevName && typeof updatedSeoTitle === 'string' && updatedSeoTitle.includes(prevName)) {
              updatedSeoTitle = updatedSeoTitle.replace(prevName, nextName);
            } else if (updatedSeoTitle && isPlaceholderArtisanBrand(updatedSeoTitle, targetSlug)) {
              updatedSeoTitle = updatedTitle;
            }
          }

          return {
            ...page,
            title: updatedTitle,
            seo: {
              ...(page.seo || {}),
              ...(updatedSeoTitle !== undefined ? { title: updatedSeoTitle } : {}),
            },
            sections: updatedSections,
          };
        })
      : blueprint.pages;

    const nextBlueprint = { ...blueprint, store: nextStore, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, currentPageId);

    if (typeof window !== 'undefined') {
      try {
        const curRaw = localStorage.getItem('sellerhub_current_store');
        if (curRaw) {
          const parsed = JSON.parse(curRaw);
          if (isTenantMatch(parsed?.slug || parsed?.id, targetSlug)) {
            parsed.name = nextName;
            if (nextLogo !== undefined && !isSampleArtisanLogoPlaceholder(nextLogo, targetSlug)) {
              parsed.logoUrl = nextLogo;
            }
            if (nextFavicon !== undefined) parsed.faviconUrl = nextFavicon;
            localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
          }
        }
      } catch {}

      fetchWithCsrf(`/api/data/settings?storeId=${encodeURIComponent(targetSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: targetSlug,
          ...(storePatch.name !== undefined ? { storeName: nextName } : {}),
          ...(storePatch.logoUrl !== undefined ? { logoUrl: nextLogo } : {}),
          ...(storePatch.faviconUrl !== undefined || storePatch.logoUrl !== undefined ? { faviconUrl: nextFavicon || '' } : {}),
        }),
      }).catch(() => {});

      try {
        if ('BroadcastChannel' in window) {
          const ch = new BroadcastChannel('sovereign_builder_sync');
          ch.postMessage({
            type: 'STORE_BRANDING_UPDATED',
            storeId: targetSlug,
            storeName: nextName,
            logoUrl: nextLogo,
            faviconUrl: nextFavicon,
          });
          ch.close();
        }
      } catch {}
    }
  },

  updatePageSettings: (pageId, settings) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const nextPages = blueprint.pages.map((page) => {
      if (page.id !== pageId) return page;
      return {
        ...page,
        ...settings,
        seo: { ...page.seo, ...settings.seo },
      };
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  addPage: (pageInput) => {
    const { blueprint } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const cleanPath = pageInput.path.startsWith('/') ? pageInput.path : `/${pageInput.path}`;
    const pageSlug = cleanPath.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'page';
    const pageId = pageInput.id || generateUniqueId(`page_${pageSlug}`);

    // Borrow header and footer from home page if available
    const homePage = blueprint.pages.find((p) => p.path === '/' || p.id === 'page_home') || blueprint.pages[0];
    const headerComponent = homePage?.sections.find((s) => s.type === 'header');
    const footerComponent = homePage?.sections.find((s) => s.type === 'footer');

    const defaultSections: ComponentNode[] = (pageInput.sections && pageInput.sections.length > 0)
      ? [
          ...(pageInput.sections.some((s) => s.type === 'header') ? [] : (headerComponent ? [cloneNodeWithUniqueIds(headerComponent)] : [])),
          ...pageInput.sections,
          ...(pageInput.sections.some((s) => s.type === 'footer') ? [] : (footerComponent ? [cloneNodeWithUniqueIds(footerComponent)] : [])),
        ]
      : [
          ...(headerComponent ? [cloneNodeWithUniqueIds(headerComponent)] : []),
          {
            id: generateUniqueId('sec_content'),
            type: 'rich-text',
            name: `${pageInput.name} Content`,
            props: {
              title: pageInput.title || pageInput.name,
              content: `<div class="py-12 px-6 max-w-4xl mx-auto"><h1 class="text-3xl font-bold mb-6">${pageInput.title || pageInput.name}</h1><p class="text-slate-300 leading-relaxed text-justify">Welcome to the ${pageInput.name} section of ${blueprint.store.name}. Content configured by sovereign merchant.</p></div>`,
            },
            styles: {
              padding: '48px 24px',
            },
            children: [],
          },
          ...(footerComponent ? [cloneNodeWithUniqueIds(footerComponent)] : []),
        ];

    const newPage: PageModel = {
      id: pageId,
      name: pageInput.name,
      path: cleanPath,
      title: pageInput.title || `${blueprint.store.name} - ${pageInput.name}`,
      seo: pageInput.seo || {
        title: pageInput.title || pageInput.name,
        description: `${pageInput.name} on ${blueprint.store.name}`,
      },
      layout: pageInput.layout || 'default',
      containerWidth: pageInput.containerWidth || '1280px',
      // Leave empty unless explicitly chosen so pages inherit Global Theme background dynamically
      backgroundColor: pageInput.backgroundColor || '',
      sections: defaultSections,
    };

    const nextPages = [...blueprint.pages, newPage];
    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({
      blueprint: nextBlueprint,
      currentPageId: newPage.id,
      selectedComponentId: null,
      dirty: true,
    });
    useEditorStore.getState().setSelectedComponentId(null);
    persistDraftEnvelopeClient(nextBlueprint, newPage.id);

    return newPage;
  },

  removePage: (pageId) => {
    const { blueprint, currentPageId } = get();
    // Protect homepage from deletion
    const target = blueprint.pages.find((p) => p.id === pageId);
    if (!target || target.path === '/' || target.id === 'page_home' || blueprint.pages.length <= 1) {
      return false;
    }

    useEditorStore.getState().pushHistory(blueprint);
    const nextPages = blueprint.pages.filter((p) => p.id !== pageId);
    const nextCurrentPageId = currentPageId === pageId ? nextPages[0].id : currentPageId;
    const nextBlueprint = { ...blueprint, pages: nextPages };

    set({
      blueprint: nextBlueprint,
      currentPageId: nextCurrentPageId,
      selectedComponentId: currentPageId === pageId ? null : get().selectedComponentId,
      dirty: true,
    });
    if (currentPageId === pageId) {
      useEditorStore.getState().setSelectedComponentId(null);
    }
    persistDraftEnvelopeClient(nextBlueprint, nextCurrentPageId);

    return true;
  },

  duplicatePage: (pageId) => {
    const { blueprint } = get();
    const sourcePage = blueprint.pages.find((p) => p.id === pageId);
    if (!sourcePage) return null;

    useEditorStore.getState().pushHistory(blueprint);

    const duplicatedSections = (sourcePage.sections || []).map((sec) => cloneNodeWithUniqueIds(sec));
    const newPath = `${sourcePage.path}-copy`.replace('//', '/');
    const newPageId = generateUniqueId(`page_${sourcePage.id}`);

    const duplicatedPage: PageModel = {
      ...JSON.parse(JSON.stringify(sourcePage)),
      id: newPageId,
      name: `${sourcePage.name} (Copy)`,
      path: newPath,
      title: `${sourcePage.title} (Copy)`,
      sections: duplicatedSections,
    };

    const nextPages = [...blueprint.pages, duplicatedPage];
    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({
      blueprint: nextBlueprint,
      currentPageId: duplicatedPage.id,
      selectedComponentId: null,
      dirty: true,
    });
    useEditorStore.getState().setSelectedComponentId(null);
    persistDraftEnvelopeClient(nextBlueprint, duplicatedPage.id);

    return duplicatedPage;
  },

  updateTheme: (themeUpdate) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const prevMode: 'light' | 'dark' = blueprint.theme.mode === 'light' ? 'light' : 'dark';
    const prevBg = blueprint.theme.colors?.background;
    const STOCK_BGS = new Set(['#090D16', '#0B0F19', '#0D0B18', '#0C130E', '#120A1E', '#160E08', '#FAF7F2', '#FFFFFF', '#FDFBF7', '#F8FAFC', '#F1F5F9']);

    const nextMode: 'light' | 'dark' = themeUpdate.mode || blueprint.theme.mode || 'dark';
    const nextTheme: Theme = {
      ...blueprint.theme,
      ...themeUpdate,
      mode: nextMode,
      colors: { ...blueprint.theme.colors, ...themeUpdate.colors },
      typography: { ...blueprint.theme.typography, ...themeUpdate.typography },
      layout: { ...blueprint.theme.layout, ...themeUpdate.layout },
      anatomyDefaults: themeUpdate.anatomyDefaults
        ? {
            ...blueprint.theme.anatomyDefaults,
            ...themeUpdate.anatomyDefaults,
            header: { ...blueprint.theme.anatomyDefaults?.header, ...themeUpdate.anatomyDefaults?.header },
            footer: { ...blueprint.theme.anatomyDefaults?.footer, ...themeUpdate.anatomyDefaults?.footer },
            productCard: { ...blueprint.theme.anatomyDefaults?.productCard, ...themeUpdate.anatomyDefaults?.productCard },
            productDetail: { ...blueprint.theme.anatomyDefaults?.productDetail, ...themeUpdate.anatomyDefaults?.productDetail },
            button: { ...blueprint.theme.anatomyDefaults?.button, ...themeUpdate.anatomyDefaults?.button },
            badge: { ...blueprint.theme.anatomyDefaults?.badge, ...themeUpdate.anatomyDefaults?.badge },
            card: { ...blueprint.theme.anatomyDefaults?.card, ...themeUpdate.anatomyDefaults?.card },
          }
        : blueprint.theme.anatomyDefaults,
      effects: themeUpdate.effects
        ? { ...(blueprint.theme.effects || {}), ...themeUpdate.effects }
        : blueprint.theme.effects,
    };

    const modeSwitched = Boolean(themeUpdate.mode && themeUpdate.mode !== prevMode);
    const adaptTreeForMode = (nodes: ComponentNode[]): ComponentNode[] =>
      nodes.map((n) => {
        const adaptedStyles = adaptNodeStylesForMode(n.styles as any, n.type, nextMode, nextTheme.colors as any);
        return {
          ...n,
          styles: (adaptedStyles || n.styles) as StyleOverride,
          ...(Array.isArray(n.children) && n.children.length > 0 ? { children: adaptTreeForMode(n.children) } : {}),
          ...(Array.isArray((n as any).subsections) && (n as any).subsections.length > 0
            ? { subsections: adaptTreeForMode((n as any).subsections) }
            : {}),
        };
      });

    // Release stale inherited page backgrounds that matched the previous global theme background
    // and adapt stock-template section/footer/header colors when switching between Light & Dark modes.
    const nextPages =
      themeUpdate.colors?.background !== undefined || themeUpdate.mode !== undefined
        ? blueprint.pages.map((p) => {
            const bg = (p.backgroundColor || '').trim();
            const nextPageBg = !bg || bg === prevBg || STOCK_BGS.has(bg.toUpperCase()) ? '' : p.backgroundColor;
            const nextSections = modeSwitched && Array.isArray(p.sections) ? adaptTreeForMode(p.sections) : p.sections;
            return {
              ...p,
              backgroundColor: nextPageBg,
              sections: nextSections,
            };
          })
        : blueprint.pages;

    const nextBlueprint = { ...blueprint, theme: nextTheme, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, currentPageId);
  },

  applyStudioTheme: async (themeId, mode = 'full') => {
    const { blueprint, currentPageId, saveBlueprint } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const themed = applyStudioThemeToBlueprint(blueprint, themeId, mode);
    const normalized = normalizeStoreBlueprint(themed);
    const nextPageId = normalized.pages.some((p) => p.id === currentPageId)
      ? currentPageId
      : normalized.pages[0]?.id || 'page_home';

    set({
      blueprint: normalized,
      currentPageId: nextPageId,
      selectedComponentId: null,
      dirty: true,
    });
    useEditorStore.getState().setSelectedComponentId(null);
    persistDraftEnvelopeClient(normalized, nextPageId);

    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('sellerhub_current_store');
        if (stored) {
          const parsed = JSON.parse(stored);
          parsed.themeId = normalized.theme?.preset || themeId;
          parsed.primaryColor = normalized.theme?.colors?.primary || parsed.primaryColor;
          localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
        }
      }
    } catch {}

    // Silently sync to backend (Prisma, Supabase store_themes/store_blueprints/stores, disk & published)
    try {
      await saveBlueprint();
    } catch {}
  },

  addSection: (pageId, sectionInput, targetIndex) => {
    const { blueprint, currentPageId } = get();
    const targetPage = blueprint.pages.find((p) => p.id === pageId);
    const existingIds = targetPage ? collectNodeIds(targetPage.sections) : new Set<string>();
    useEditorStore.getState().pushHistory(blueprint);

    const rawProps = deepCloneJson(sectionInput.props || {});
    const rawSection: ComponentNode = {
      id: sectionInput.id || generateUniqueId(sectionInput.type || 'sec'),
      type: sectionInput.type,
      name: sectionInput.name,
      props: sectionInput.type === 'collection-list'
        ? sanitizeCollectionPropsForStore(rawProps, blueprint.store)
        : rawProps,
      styles: deepCloneJson(sectionInput.styles || {}),
      ...(sectionInput.className ? { className: sectionInput.className } : {}),
      ...(sectionInput.customAttributes ? { customAttributes: deepCloneJson(sectionInput.customAttributes) } : {}),
      ...(sectionInput.animation ? { animation: deepCloneJson(sectionInput.animation) } : {}),
      ...(sectionInput.conditionalVisibility ? { conditionalVisibility: deepCloneJson(sectionInput.conditionalVisibility) } : {}),
      ...(sectionInput.responsiveStyles ? { responsiveStyles: deepCloneJson(sectionInput.responsiveStyles) } : {}),
      ...(sectionInput.dataBinding ? { dataBinding: deepCloneJson(sectionInput.dataBinding) } : {}),
      children: deepCloneJson(sectionInput.children || []),
      ...(sectionInput.subsections ? { subsections: deepCloneJson(sectionInput.subsections) } : {}),
      visibility: deepCloneJson(sectionInput.visibility || { desktop: true, tablet: true, mobile: true, hidden: false }),
      locked: sectionInput.locked ?? false,
    };
    const newSection = ensureUniqueSubtreeIds(rawSection, existingIds);

    const nextPages = blueprint.pages.map((page) => {
      if (page.id !== pageId) return page;
      const nextSections = [...page.sections];
      if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= nextSections.length) {
        nextSections.splice(targetIndex, 0, newSection);
      } else {
        nextSections.push(newSection);
      }
      return syncPageWithSections(page, nextSections);
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({
      blueprint: nextBlueprint,
      dirty: true,
      selectedComponentId: newSection.id,
    });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
    useEditorStore.getState().setSelectedComponentId(newSection.id);

    return newSection;
  },

  addBlock: (pageId, parentComponentId, blockInput, targetIndex) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return null;

    const parent = findNodeRecursive(page.sections, parentComponentId);
    if (!parent || parent.locked) return null;

    const parentDepth = getNodeDepth(page.sections, parentComponentId);
    const validation = validateNesting(parent.type, blockInput.type, parentDepth + 1);
    if (!validation.allowed) {
      console.warn(`[Nesting Validation Rejected]: ${validation.reason}`);
      return null;
    }

    useEditorStore.getState().pushHistory(blueprint);
    const existingIds = collectNodeIds(page.sections);

    const rawBlockProps = deepCloneJson(blockInput.props || {});
    const rawBlock: ComponentNode = {
      id: blockInput.id || generateUniqueId(blockInput.type || 'blk'),
      type: blockInput.type,
      name: blockInput.name,
      props: blockInput.type === 'collection-list'
        ? sanitizeCollectionPropsForStore(rawBlockProps, blueprint.store)
        : rawBlockProps,
      styles: deepCloneJson(blockInput.styles || {}),
      ...(blockInput.className ? { className: blockInput.className } : {}),
      ...(blockInput.customAttributes ? { customAttributes: deepCloneJson(blockInput.customAttributes) } : {}),
      ...(blockInput.animation ? { animation: deepCloneJson(blockInput.animation) } : {}),
      ...(blockInput.conditionalVisibility ? { conditionalVisibility: deepCloneJson(blockInput.conditionalVisibility) } : {}),
      ...(blockInput.responsiveStyles ? { responsiveStyles: deepCloneJson(blockInput.responsiveStyles) } : {}),
      ...(blockInput.dataBinding ? { dataBinding: deepCloneJson(blockInput.dataBinding) } : {}),
      children: deepCloneJson(blockInput.children || []),
      ...(blockInput.subsections ? { subsections: deepCloneJson(blockInput.subsections) } : {}),
      visibility: deepCloneJson(blockInput.visibility || { desktop: true, tablet: true, mobile: true, hidden: false }),
      locked: blockInput.locked ?? false,
    };
    const newBlock = ensureUniqueSubtreeIds(rawBlock, existingIds);

    let inserted = false;
    const nextPages = blueprint.pages.map((p) => {
      if (p.id !== pageId) return p;
      const result = updateNodeRecursive(p.sections, parentComponentId, (parentNode) => {
        const nextChildren = [...(parentNode.children || [])];
        if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= nextChildren.length) {
          nextChildren.splice(targetIndex, 0, newBlock);
        } else {
          nextChildren.push(newBlock);
        }
        inserted = true;
        return { ...parentNode, children: nextChildren };
      });
      return { ...p, sections: result.nodes };
    });

    if (inserted) {
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({
        blueprint: nextBlueprint,
        dirty: true,
        selectedComponentId: newBlock.id,
      });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      useEditorStore.getState().setSelectedComponentId(newBlock.id);
      return newBlock;
    }

    return null;
  },

  removeComponent: (pageId, componentId) => {
    const { blueprint, selectedComponentId } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    const nodeToRemove = findNodeRecursive(page.sections, componentId);
    if (!nodeToRemove) return false;

    // Guard against deleting locked components
    if (nodeToRemove.locked) {
      console.warn(`Cannot delete locked component: ${componentId}`);
      return false;
    }

    useEditorStore.getState().pushHistory(blueprint);

    let isSelectedRemoved = false;
    if (selectedComponentId && containsIdRecursive(nodeToRemove, selectedComponentId)) {
      isSelectedRemoved = true;
    }

    let removed = false;
    const nextPages = blueprint.pages.map((p) => {
      if (p.id !== pageId) return p;
      const result = removeNodeRecursive(p.sections, componentId);
      if (result.removed) removed = true;
      return syncPageWithSections(p, result.nodes);
    });

    if (removed) {
      const nextSelectedId = isSelectedRemoved ? null : selectedComponentId;
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({
        blueprint: nextBlueprint,
        dirty: true,
        selectedComponentId: nextSelectedId,
      });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      if (isSelectedRemoved) {
        useEditorStore.getState().setSelectedComponentId(null);
      }
    }

    return removed;
  },

  duplicateComponent: (pageId, componentId) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return null;

    const original = findNodeRecursive(page.sections, componentId);
    if (!original) return null;

    useEditorStore.getState().pushHistory(blueprint);
    const cloned = cloneNodeWithUniqueIds(original);
    cloned.locked = false; // ensure duplicated copy starts unlocked

    // Try duplicating top-level section
    const topIndex = page.sections.findIndex((s) => s.id === componentId);
    let nextPages = blueprint.pages;

    if (topIndex !== -1) {
      const nextSections = [...page.sections];
      nextSections.splice(topIndex + 1, 0, cloned);
      nextPages = blueprint.pages.map((p) => (p.id === pageId ? syncPageWithSections(p, nextSections) : p));
    } else {
      // Nested block duplicate
      nextPages = blueprint.pages.map((p) => {
        if (p.id !== pageId) return p;
        function insertSiblingRecursive(nodes: ComponentNode[]): ComponentNode[] {
          const res: ComponentNode[] = [];
          for (const item of nodes) {
            let nextItem = item;
            if (item.id !== componentId) {
              if (item.children && item.children.length > 0) {
                nextItem = { ...nextItem, children: insertSiblingRecursive(item.children) };
              }
              if (item.subsections && item.subsections.length > 0) {
                nextItem = { ...nextItem, subsections: insertSiblingRecursive(item.subsections) };
              }
            }
            res.push(nextItem);
            if (item.id === componentId) {
              res.push(cloned);
            }
          }
          return res;
        }
        return { ...p, sections: insertSiblingRecursive(p.sections) };
      });
    }

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({
      blueprint: nextBlueprint,
      dirty: true,
      selectedComponentId: cloned.id,
    });
    persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
    useEditorStore.getState().setSelectedComponentId(cloned.id);

    return cloned;
  },

  moveComponentUp: (pageId, componentId) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    // 1. Try top-level section move
    const topIndex = page.sections.findIndex((s) => s.id === componentId);
    if (topIndex > 0) {
      useEditorStore.getState().pushHistory(blueprint);
      const nextSections = [...page.sections];
      const [moved] = nextSections.splice(topIndex, 1);
      nextSections.splice(topIndex - 1, 0, moved);

      const nextPages = blueprint.pages.map((p) => (p.id === pageId ? syncPageWithSections(p, nextSections) : p));
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({ blueprint: nextBlueprint, dirty: true });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      return true;
    }

    // 2. Try nested block move inside parent container
    let movedNested = false;
    function moveUpRecursive(nodes: ComponentNode[]): ComponentNode[] {
      return nodes.map((node) => {
        let updatedNode = node;
        if (node.children && node.children.length > 0) {
          const childIdx = node.children.findIndex((c) => c.id === componentId);
          if (childIdx > 0) {
            movedNested = true;
            const nextChildren = [...node.children];
            const [moved] = nextChildren.splice(childIdx, 1);
            nextChildren.splice(childIdx - 1, 0, moved);
            return { ...node, children: nextChildren };
          }
          updatedNode = { ...updatedNode, children: moveUpRecursive(node.children) };
        }
        if (!movedNested && node.subsections && node.subsections.length > 0) {
          const subIdx = node.subsections.findIndex((c) => c.id === componentId);
          if (subIdx > 0) {
            movedNested = true;
            const nextSubs = [...node.subsections];
            const [moved] = nextSubs.splice(subIdx, 1);
            nextSubs.splice(subIdx - 1, 0, moved);
            return { ...updatedNode, subsections: nextSubs };
          }
          updatedNode = { ...updatedNode, subsections: moveUpRecursive(node.subsections) };
        }
        return updatedNode;
      });
    }

    const nextSections = moveUpRecursive(page.sections);
    if (movedNested) {
      useEditorStore.getState().pushHistory(blueprint);
      const nextPages = blueprint.pages.map((p) => (p.id === pageId ? { ...p, sections: nextSections } : p));
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({ blueprint: nextBlueprint, dirty: true });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      return true;
    }

    return false;
  },

  moveComponentDown: (pageId, componentId) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    // 1. Try top-level section move
    const topIndex = page.sections.findIndex((s) => s.id === componentId);
    if (topIndex !== -1 && topIndex < page.sections.length - 1) {
      useEditorStore.getState().pushHistory(blueprint);
      const nextSections = [...page.sections];
      const [moved] = nextSections.splice(topIndex, 1);
      nextSections.splice(topIndex + 1, 0, moved);

      const nextPages = blueprint.pages.map((p) => (p.id === pageId ? syncPageWithSections(p, nextSections) : p));
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({ blueprint: nextBlueprint, dirty: true });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      return true;
    }

    // 2. Try nested block move inside parent container
    let movedNested = false;
    function moveDownRecursive(nodes: ComponentNode[]): ComponentNode[] {
      return nodes.map((node) => {
        let updatedNode = node;
        if (node.children && node.children.length > 0) {
          const childIdx = node.children.findIndex((c) => c.id === componentId);
          if (childIdx !== -1 && childIdx < node.children.length - 1) {
            movedNested = true;
            const nextChildren = [...node.children];
            const [moved] = nextChildren.splice(childIdx, 1);
            nextChildren.splice(childIdx + 1, 0, moved);
            return { ...node, children: nextChildren };
          }
          updatedNode = { ...updatedNode, children: moveDownRecursive(node.children) };
        }
        if (!movedNested && node.subsections && node.subsections.length > 0) {
          const subIdx = node.subsections.findIndex((c) => c.id === componentId);
          if (subIdx !== -1 && subIdx < node.subsections.length - 1) {
            movedNested = true;
            const nextSubs = [...node.subsections];
            const [moved] = nextSubs.splice(subIdx, 1);
            nextSubs.splice(subIdx + 1, 0, moved);
            return { ...updatedNode, subsections: nextSubs };
          }
          updatedNode = { ...updatedNode, subsections: moveDownRecursive(node.subsections) };
        }
        return updatedNode;
      });
    }

    const nextSections = moveDownRecursive(page.sections);
    if (movedNested) {
      useEditorStore.getState().pushHistory(blueprint);
      const nextPages = blueprint.pages.map((p) => (p.id === pageId ? { ...p, sections: nextSections } : p));
      const nextBlueprint = { ...blueprint, pages: nextPages };
      set({ blueprint: nextBlueprint, dirty: true });
      persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
      return true;
    }

    return false;
  },

  reorderSection: (pageId, fromIndex, toIndex) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;
    if (
      fromIndex < 0 ||
      fromIndex >= page.sections.length ||
      toIndex < 0 ||
      toIndex >= page.sections.length ||
      fromIndex === toIndex
    ) {
      return false;
    }
    if (page.sections[fromIndex]?.locked) {
      return false;
    }

    useEditorStore.getState().pushHistory(blueprint);
    const nextSections = [...page.sections];
    const [moved] = nextSections.splice(fromIndex, 1);
    nextSections.splice(toIndex, 0, moved);

    const nextPages = blueprint.pages.map((p) => (p.id === pageId ? syncPageWithSections(p, nextSections) : p));
    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
    return true;
  },

  reorderBlock: (pageId, parentComponentId, fromIndex, toIndex) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    const parent = findNodeRecursive(page.sections, parentComponentId);
    if (!parent || parent.locked || !parent.children) return false;
    if (
      fromIndex < 0 ||
      fromIndex >= parent.children.length ||
      toIndex < 0 ||
      toIndex >= parent.children.length ||
      fromIndex === toIndex
    ) {
      return false;
    }
    if (parent.children[fromIndex]?.locked) {
      return false;
    }

    useEditorStore.getState().pushHistory(blueprint);
    const nextPages = blueprint.pages.map((p) => {
      if (p.id !== pageId) return p;
      const result = updateNodeRecursive(p.sections, parentComponentId, (parentNode) => {
        const nextChildren = [...(parentNode.children || [])];
        const [moved] = nextChildren.splice(fromIndex, 1);
        nextChildren.splice(toIndex, 0, moved);
        return { ...parentNode, children: nextChildren };
      });
      return { ...p, sections: result.nodes };
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
    return true;
  },

  moveComponent: (pageId, sourceId, targetParentId, targetIndex) => {
    const { blueprint } = get();
    const page = blueprint.pages.find((p) => p.id === pageId);
    if (!page) return false;

    const sourceNode = findNodeRecursive(page.sections, sourceId);
    if (!sourceNode || sourceNode.locked) return false;

    // Prevent dropping a container onto itself or any of its descendants (would destroy subtree)
    if (targetParentId && (targetParentId === sourceId || containsIdRecursive(sourceNode, targetParentId))) {
      return false;
    }

    // Validate target nesting and depth if moving into a container
    if (targetParentId) {
      const targetParent = findNodeRecursive(page.sections, targetParentId);
      if (!targetParent || targetParent.locked) return false;
      const targetDepth = getNodeDepth(page.sections, targetParentId);
      const sourceHeight = getSubtreeDepth(sourceNode);
      if (targetDepth + sourceHeight > MAX_NESTING_DEPTH) {
        console.warn(`[Nesting Depth Rejected on Move]: exceeds MAX_NESTING_DEPTH (${MAX_NESTING_DEPTH})`);
        return false;
      }
      const validation = validateNesting(targetParent.type, sourceNode.type, targetDepth + 1);
      if (!validation.allowed) {
        console.warn(`[Nesting Validation Rejected on Move]: ${validation.reason}`);
        return false;
      }
    }

    const sourceLocation = findNodeParentAndIndex(page.sections, sourceId);
    const normalizedTargetParentId = targetParentId || null;
    const adjustedTargetIndex =
      sourceLocation &&
      sourceLocation.parentId === normalizedTargetParentId &&
      sourceLocation.index < targetIndex
        ? Math.max(0, targetIndex - 1)
        : targetIndex;

    useEditorStore.getState().pushHistory(blueprint);

    // 1. Remove source from its current location without mutating source nodes in place
    let extracted: ComponentNode | null = null;
    function extractRecursive(nodes: ComponentNode[]): ComponentNode[] {
      const res: ComponentNode[] = [];
      for (const node of nodes) {
        if (node.id === sourceId) {
          extracted = node;
          continue;
        }
        if (node.children && node.children.length > 0) {
          res.push({
            ...node,
            children: extractRecursive(node.children),
            ...(node.subsections && node.subsections.length > 0 ? { subsections: extractRecursive(node.subsections) } : {}),
          });
        } else if (node.subsections && node.subsections.length > 0) {
          res.push({ ...node, subsections: extractRecursive(node.subsections) });
        } else {
          res.push(node);
        }
      }
      return res;
    }

    let modifiedSections = extractRecursive(page.sections);
    if (!extracted) return false;

    // 2. Insert into target location
    if (!normalizedTargetParentId) {
      // Top-level insert
      const insertIdx =
        adjustedTargetIndex >= 0 && adjustedTargetIndex <= modifiedSections.length
          ? adjustedTargetIndex
          : modifiedSections.length;
      modifiedSections.splice(insertIdx, 0, extracted);
    } else {
      // Insert inside target container
      const result = updateNodeRecursive(modifiedSections, normalizedTargetParentId, (parentNode) => {
        const children = [...(parentNode.children || [])];
        const insertIdx =
          adjustedTargetIndex >= 0 && adjustedTargetIndex <= children.length
            ? adjustedTargetIndex
            : children.length;
        children.splice(insertIdx, 0, extracted!);
        return { ...parentNode, children };
      });
      modifiedSections = result.nodes;
    }

    const nextPages = blueprint.pages.map((p) => (p.id === pageId ? syncPageWithSections(p, modifiedSections) : p));
    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || get().currentPageId);
    return true;
  },

  toggleComponentVisibility: (pageId, componentId) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const nextPages = blueprint.pages.map((page) => {
      if (page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => {
        const currentHidden = !!node.visibility?.hidden;
        return {
          ...node,
          visibility: {
            ...node.visibility,
            hidden: !currentHidden,
          },
        };
      });
      return { ...page, sections: result.nodes };
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  toggleComponentLock: (pageId, componentId) => {
    const { blueprint, currentPageId } = get();
    useEditorStore.getState().pushHistory(blueprint);

    const nextPages = blueprint.pages.map((page) => {
      if (page.id !== pageId) return page;
      const result = updateNodeRecursive(page.sections, componentId, (node) => ({
        ...node,
        locked: !node.locked,
      }));
      return { ...page, sections: result.nodes };
    });

    const nextBlueprint = { ...blueprint, pages: nextPages };
    set({ blueprint: nextBlueprint, dirty: true });
    persistDraftEnvelopeClient(nextBlueprint, pageId || currentPageId);
  },

  undo: () => {
    const { blueprint, currentPageId, selectedComponentId } = get();
    const previous = useEditorStore.getState().undo(blueprint);
    if (!previous) return false;

    const targetPage = previous.pages.find((p) => p.id === currentPageId) || previous.pages[0];
    const nextPageId = targetPage?.id || 'page_home';
    const nextSelected =
      selectedComponentId && targetPage && findNodeRecursive(targetPage.sections, selectedComponentId)
        ? selectedComponentId
        : null;

    set({
      blueprint: previous,
      currentPageId: nextPageId,
      selectedComponentId: nextSelected,
      dirty: true,
    });
    useEditorStore.getState().setSelectedComponentId(nextSelected);
    persistDraftEnvelopeClient(previous, nextPageId);
    return true;
  },

  redo: () => {
    const { blueprint, currentPageId, selectedComponentId } = get();
    const next = useEditorStore.getState().redo(blueprint);
    if (!next) return false;

    const targetPage = next.pages.find((p) => p.id === currentPageId) || next.pages[0];
    const nextPageId = targetPage?.id || 'page_home';
    const nextSelected =
      selectedComponentId && targetPage && findNodeRecursive(targetPage.sections, selectedComponentId)
        ? selectedComponentId
        : null;

    set({
      blueprint: next,
      currentPageId: nextPageId,
      selectedComponentId: nextSelected,
      dirty: true,
    });
    useEditorStore.getState().setSelectedComponentId(nextSelected);
    persistDraftEnvelopeClient(next, nextPageId);
    return true;
  },
}));

// Client-side auto-sync: Automatically persist working draft, broadcast to live preview tabs,
// and silently auto-save dirty blueprint edits to Prisma DB + Supabase in the background.
if (typeof window !== 'undefined') {
  useBuilderStore.subscribe((state) => {
    if (window.location.pathname.startsWith('/preview')) return;
    if (state.hydrating) return;
    if (state.blueprint === syncedBroadcastBlueprintRef) return;
    syncedBroadcastBlueprintRef = state.blueprint;
    const draftStoreId = normalizeTenantStoreId(
      state.blueprint?.store?.slug || state.activeTenantSlug
    );

    try {
      const workingPayload = JSON.stringify({
        storeId: draftStoreId,
        blueprint: state.blueprint,
        currentPageId: state.currentPageId,
        version: state.savedVersion,
        timestamp: Date.now(),
      });
      localStorage.setItem(`sovereign_draft_working_blueprint_${draftStoreId}`, workingPayload);
    } catch {}
    try {
      const storePayload = JSON.stringify({
        storeId: draftStoreId,
        blueprint: state.blueprint,
        selectedPageId: state.currentPageId,
        version: state.savedVersion,
        lastEditedAt: new Date().toISOString(),
        dataSourceMode: state.dataSourceMode,
      });
      localStorage.setItem(`sovereign_store_blueprint_${draftStoreId}`, storePayload);
    } catch {}
    try {
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sovereign_builder_sync');
        ch.postMessage({
          type: 'DRAFT_UPDATED',
          storeId: draftStoreId,
          blueprint: state.blueprint,
          currentPageId: state.currentPageId,
          version: state.savedVersion,
        });
        ch.close();
      }
    } catch {}

    if (
      state.dirty &&
      state.blueprint !== syncedSavedBlueprintRef &&
      typeof fetch === 'function' &&
      process.env.NODE_ENV !== 'test'
    ) {
      const targetBlueprint = state.blueprint;
      const targetPageId = state.currentPageId;
      const targetMode = state.dataSourceMode;
      const validation = storeBlueprintSchema.safeParse(targetBlueprint);
      if (!validation.success) return;

      cancelPendingSilentSave();
      pendingSilentSaveTimer = setTimeout(async () => {
        const curState = useBuilderStore.getState();
        if (curState.hydrating || curState.blueprint !== targetBlueprint) return;
        try {
          const storeId = normalizeTenantStoreId(
            targetBlueprint.store?.slug || curState.activeTenantSlug || targetBlueprint.store?.id
          );
          const res = await fetch('/api/store/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storeId,
              blueprint: targetBlueprint,
              dataSourceMode: targetMode,
              selectedPageId: targetPageId,
            }),
          });
          if (!res.ok) return;
          const json = await res.json();
          if (json?.success && json?.data) {
            syncedSavedBlueprintRef = targetBlueprint;
            useBuilderStore.setState((cur) =>
              cur.blueprint === targetBlueprint
                ? {
                    dirty: false,
                    saveState: 'saved',
                    savedVersion: json.data.version,
                    lastSavedAt: json.data.lastEditedAt,
                  }
                : {
                    savedVersion: json.data.version,
                    lastSavedAt: json.data.lastEditedAt,
                  }
            );
          }
        } catch {}
      }, 650);
    }
  });
}
