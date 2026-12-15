import React from 'react';
import { ComponentNode, StyleOverride, DataBinding } from '@/lib/schemas/blueprint';

export type ComponentCategory =
  | 'navigation'
  | 'commerce'
  | 'media'
  | 'content'
  | 'engagement'
  | 'layout'
  | 'utility';

export type ControlType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'color'
  | 'image'
  | 'list'
  | 'nav-links'
  | 'icon'
  | 'collections'
  | 'slides';

export interface EditableControl {
  name: string;
  label: string;
  type: ControlType;
  options?: Array<{ label: string; value: any }>;
  defaultValue?: any;
  category?: 'props' | 'styles';
  helper?: string;
}

export interface ComponentRenderContext {
  node: ComponentNode;
  dataContext?: {
    products?: any[];
    inventory?: any[];
    orders?: any[];
    logistics?: any[];
    settings?: any;
    store?: any;
    [key: string]: any;
  };
  interactive?: boolean;
  selectedComponentId?: string | null;
  onSelectComponent?: (id: string) => void;
  renderChild?: (childNode: ComponentNode) => React.ReactNode;
  activeViewport?: 'desktop' | 'laptop' | 'tablet' | 'mobile';
}

export interface ComponentDefinition {
  type: string;
  label: string;
  category: ComponentCategory;
  defaultProps: Record<string, any>;
  defaultStyles: StyleOverride;
  editableControls: EditableControl[];
  dataBindingSlots: string[];
  allowedParents: string[];
  allowedChildren: string[];
  renderer: React.FC<ComponentRenderContext>;
  exportTemplate: (node: ComponentNode, data?: any) => string;
}

