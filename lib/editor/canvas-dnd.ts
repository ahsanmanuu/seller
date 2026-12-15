import { ComponentNode } from '@/lib/schemas/blueprint';
import { generateUniqueId } from '@/lib/schemas/id-generator';
import { canAcceptChildren, validateNesting } from '@/lib/schemas/nesting-rules';
import { createComponentFromTemplate } from '@/lib/editor/section-templates';
import { useBuilderStore, findNodeParentAndIndex } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';

export function hasCanvasDragPayload(types: readonly string[] | DOMStringList): boolean {
  const list = Array.from(types as any);
  return (
    list.includes('application/sovereign-html-element') ||
    list.includes('application/sovereign-section-template') ||
    list.includes('application/sovereign-canvas-node')
  );
}

export function buildHtmlElementNode(rawJson: string): ComponentNode | null {
  try {
    const tmpl = JSON.parse(rawJson);
    let customAttrs: Record<string, any> = {};
    if (typeof tmpl.customAttributes === 'string') {
      try {
        customAttrs = JSON.parse(tmpl.customAttributes);
      } catch {}
    } else if (tmpl.customAttributes && typeof tmpl.customAttributes === 'object') {
      customAttrs = tmpl.customAttributes;
    }

    return {
      id: generateUniqueId('bs'),
      type: 'bootstrap-element',
      name: tmpl.name || 'HTML Component',
      props: {
        title: tmpl.name || 'HTML Component',
        htmlMarkup: tmpl.htmlMarkup || '',
        bootstrapClasses: tmpl.bootstrapClasses || '',
        customCss: tmpl.customCss || '',
        customJs: tmpl.defaultJs || tmpl.customJs || '',
        customAttributes: customAttrs,
      },
      styles: tmpl.defaultStyles ? { ...tmpl.defaultStyles } : { padding: '16px 0px' },
      children: [],
    };
  } catch {
    return null;
  }
}

export function handleCanvasDropEvent(
  e: React.DragEvent,
  targetNode?: ComponentNode
): boolean {
  const htmlRaw = e.dataTransfer.getData('application/sovereign-html-element');
  const secRaw = e.dataTransfer.getData('application/sovereign-section-template');
  const canvasRaw = e.dataTransfer.getData('application/sovereign-canvas-node');
  if (!htmlRaw && !secRaw && !canvasRaw) return false;

  e.preventDefault();
  e.stopPropagation();

  const builderState = useBuilderStore.getState();
  const editorState = useEditorStore.getState();
  const { blueprint, currentPageId, selectedComponentId, findComponent, addSection, addBlock, moveComponent, selectComponent } = builderState;
  const curPage = blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];
  if (!curPage) return false;

  const rect = (e.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
  const dropAfter = rect ? e.clientY > rect.top + rect.height / 2 : true;

  // 1. Reorder / move an existing canvas node
  if (canvasRaw) {
    try {
      const parsed = JSON.parse(canvasRaw);
      const sourceId = parsed?.id;
      const sourceNode = sourceId ? findComponent(sourceId, currentPageId) : null;
      const sourceType = sourceNode?.type || parsed?.type;
      if (!sourceId || sourceId === targetNode?.id) return true;

      const inInnerZone = rect
        ? e.clientY > rect.top + rect.height * 0.2 && e.clientY < rect.bottom - rect.height * 0.2
        : true;
      if (targetNode && !targetNode.locked && canAcceptChildren(targetNode.type) && inInnerZone) {
        if (!sourceType || validateNesting(targetNode.type, sourceType).allowed) {
          if (moveComponent(currentPageId, sourceId, targetNode.id, targetNode.children?.length ?? 0)) {
            return true;
          }
        }
      }
      if (targetNode) {
        const placement = findNodeParentAndIndex(curPage.sections, targetNode.id);
        if (placement) {
          const insertIdx = dropAfter ? placement.index + 1 : placement.index;
          return moveComponent(currentPageId, sourceId, placement.parentId, insertIdx);
        }
      }
      return moveComponent(currentPageId, sourceId, null, curPage.sections.length);
    } catch {
      return false;
    }
  }

  // 2. Drop new HTML element or section template
  let newNode: ComponentNode | null = null;
  let isHtmlNode = false;
  if (htmlRaw) {
    newNode = buildHtmlElementNode(htmlRaw);
    isHtmlNode = Boolean(newNode);
  } else if (secRaw) {
    try {
      newNode = createComponentFromTemplate(JSON.parse(secRaw));
    } catch {}
  }
  if (!newNode) return false;

  let inserted: ComponentNode | null = null;
  if (targetNode) {
    if (!targetNode.locked && canAcceptChildren(targetNode.type) && validateNesting(targetNode.type, newNode.type).allowed) {
      inserted = addBlock(currentPageId, targetNode.id, newNode);
    }
    if (!inserted) {
      const placement = findNodeParentAndIndex(curPage.sections, targetNode.id);
      if (placement) {
        const insertIdx = dropAfter ? placement.index + 1 : placement.index;
        inserted = placement.parentId
          ? addBlock(currentPageId, placement.parentId, newNode, insertIdx)
          : addSection(currentPageId, newNode, insertIdx);
      } else {
        inserted = addSection(currentPageId, newNode);
      }
    }
  } else {
    const parent = selectedComponentId ? findComponent(selectedComponentId, currentPageId) : null;
    if (parent && !parent.locked && canAcceptChildren(parent.type) && validateNesting(parent.type, newNode.type).allowed) {
      inserted = addBlock(currentPageId, selectedComponentId!, newNode);
    }
    if (!inserted && selectedComponentId) {
      const placement = findNodeParentAndIndex(curPage.sections, selectedComponentId);
      if (placement) {
        inserted = placement.parentId
          ? addBlock(currentPageId, placement.parentId, newNode, placement.index + 1)
          : addSection(currentPageId, newNode, placement.index + 1);
      }
    }
    if (!inserted) {
      inserted = addSection(currentPageId, newNode);
    }
  }

  if (!inserted) return false;

  selectComponent(inserted.id);
  if (isHtmlNode) {
    editorState.setRightSidePanelCollapsed(false);
    editorState.setSidePanelTab('code');
  }
  return true;
}
