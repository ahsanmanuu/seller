import { ComponentNode } from './blueprint';

/**
 * Generate a unique ID with optional prefix.
 * e.g. generateUniqueId('node') -> 'node_1730900000000_a1b2c3'
 */
export function generateUniqueId(prefix: string = 'cmp'): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 8);
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'cmp';
  return `${cleanPrefix}_${timestamp}_${randomPart}`;
}

/**
 * Deeply clone a component node and its children, assigning fresh unique IDs to all nodes.
 */
export function cloneNodeWithUniqueIds(node: ComponentNode): ComponentNode {
  const newId = generateUniqueId(node.type || 'cmp');
  const clonedChildren = (node.children || []).map((child) => cloneNodeWithUniqueIds(child));
  const clonedSubsections = (node.subsections || []).map((sub) => cloneNodeWithUniqueIds(sub));

  return {
    ...JSON.parse(JSON.stringify(node)),
    id: newId,
    name: node.name.includes('(Copy)') ? node.name : `${node.name} (Copy)`,
    children: clonedChildren,
    ...(clonedSubsections.length > 0 ? { subsections: clonedSubsections } : {}),
  };
}

/**
 * Validates that all component IDs across all pages in a blueprint are globally unique.
 */
export function validateNoDuplicateIds(blueprint: { pages: Array<{ sections: ComponentNode[] }> }): {
  valid: boolean;
  duplicateIds: string[];
} {
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];

  function checkNode(node: ComponentNode) {
    if (seenIds.has(node.id)) {
      duplicateIds.push(node.id);
    } else {
      seenIds.add(node.id);
    }
    for (const child of node.children || []) {
      checkNode(child);
    }
    for (const sub of node.subsections || []) {
      checkNode(sub);
    }
  }

  for (const page of blueprint.pages || []) {
    for (const section of page.sections || []) {
      checkNode(section);
    }
  }

  return {
    valid: duplicateIds.length === 0,
    duplicateIds,
  };
}

