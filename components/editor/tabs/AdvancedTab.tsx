'use client';

import React from 'react';
import { ComponentNode, Visibility, StyleOverride } from '@/lib/schemas/blueprint';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface AdvancedTabProps {
  node: ComponentNode;
  onUpdateVisibility: (visibility: Partial<Visibility>) => void;
  onUpdateStyles: (styles: Partial<StyleOverride>) => void;
  onUpdateMeta?: (meta: Partial<Pick<ComponentNode, 'className' | 'customAttributes' | 'animation' | 'conditionalVisibility' | 'name'>>) => void;
  onResetDefaults?: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const ANIMATION_OPTIONS = [
  { label: 'None (Static)', value: 'none' },
  { label: 'Fade In', value: 'fade-in' },
  { label: 'Slide Up', value: 'slide-up' },
  { label: 'Zoom In', value: 'zoom-in' },
  { label: 'Subtle Pulse', value: 'pulse' },
];

const CONDITIONAL_VISIBILITY_OPTIONS = [
  { label: 'Always Visible (Default)', value: 'always' },
  { label: 'Logged-in Customer Only', value: 'logged_in' },
  { label: 'Cart Has Items (>0)', value: 'cart_not_empty' },
];

export const AdvancedTab: React.FC<AdvancedTabProps> = ({
  node,
  onUpdateVisibility,
  onUpdateStyles,
  onUpdateMeta,
  onResetDefaults,
  onDuplicate,
  onDelete,
}) => {
  const visibility = node.visibility || { desktop: true, tablet: true, mobile: true, hidden: false };
  const customCss = node.styles?.customCss || '';
  const className = node.className || '';
  const animation = node.animation || 'none';
  const conditionalVisibility = node.conditionalVisibility || 'always';
  const caps = getComponentInspectorCapabilities(node);

  const customAttrsObj = {
    ...(typeof node.props?.customAttributes === 'object' && node.props.customAttributes !== null ? node.props.customAttributes : {}),
    ...(typeof node.customAttributes === 'object' && node.customAttributes !== null ? node.customAttributes : {}),
  };
  const [attrKeyInput, setAttrKeyInput] = React.useState('');
  const [attrValInput, setAttrValInput] = React.useState('');
  const advAccordion = useExclusiveAccordion('adv_visibility');

  const handleAddCustomAttr = () => {
    const cleanKey = attrKeyInput.trim();
    if (!cleanKey) return;
    const nextAttrs = { ...customAttrsObj, [cleanKey]: attrValInput.trim() };
    onUpdateMeta?.({ customAttributes: nextAttrs });
    setAttrKeyInput('');
    setAttrValInput('');
  };

  const handleRemoveCustomAttr = (k: string) => {
    const nextAttrs = { ...customAttrsObj };
    delete nextAttrs[k];
    onUpdateMeta?.({ customAttributes: nextAttrs });
  };

  const handleDeviceToggle = (device: 'desktop' | 'tablet' | 'mobile') => {
    onUpdateVisibility({
      ...visibility,
      [device]: visibility[device] === false ? true : false,
    });
  };

  const handleHiddenToggle = () => {
    onUpdateVisibility({
      ...visibility,
      hidden: !visibility.hidden,
    });
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* 1. Component ID */}
      <AccordionGroup
        id="adv_id"
        title="Component Node ID"
        icon="fingerprint"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={node.id}
            className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 select-all"
          />
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(node.id)}
            className="px-2.5 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Copy
          </button>
        </div>
      </AccordionGroup>

      {/* 2. Custom CSS Classes */}
      <AccordionGroup
        id="adv_classes"
        title="CSS Classes"
        icon="style"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        <input
          type="text"
          value={className}
          onChange={(e) => onUpdateMeta?.({ className: e.target.value })}
          placeholder="e.g. shadow-lg hover:scale-105 transition-all"
          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500"
        />
        <p className="text-[10px] text-slate-500">Custom utility classes appended to the component wrapper.</p>
      </AccordionGroup>

      {/* 2b. Custom HTML Attributes */}
      <AccordionGroup
        id="adv_attrs"
        title="HTML Attributes (data-*, aria-*, id, role)"
        badge={Object.keys(customAttrsObj).length}
        icon="tune"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        {Object.entries(customAttrsObj).length > 0 && (
          <div className="space-y-1">
            {Object.entries(customAttrsObj).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 font-mono text-[10px]">
                <span className="truncate text-slate-800 dark:text-slate-200">
                  <strong className="text-emerald-500">{k}</strong>=&quot;{String(v)}&quot;
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveCustomAttr(k)}
                  className="text-rose-500 hover:text-rose-400 font-bold px-1 cursor-pointer"
                  title="Remove attribute"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={attrKeyInput}
            onChange={(e) => setAttrKeyInput(e.target.value)}
            placeholder="data-track"
            className="w-1/2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
          />
          <input
            type="text"
            value={attrValInput}
            onChange={(e) => setAttrValInput(e.target.value)}
            placeholder="hero-cta"
            className="w-1/2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
          />
          <button
            type="button"
            onClick={handleAddCustomAttr}
            className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-500 font-bold text-[10px] border border-emerald-500/30 cursor-pointer shrink-0"
          >
            + Add
          </button>
        </div>
      </AccordionGroup>

      {/* 3. Responsive Device Visibility */}
      <AccordionGroup
        id="adv_visibility"
        title="Device Visibility"
        icon="devices"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        <div className="space-y-2">
          <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <span className="material-symbols-outlined text-base">desktop_windows</span> Desktop (&gt;1024px)
            </span>
            <input
              type="checkbox"
              checked={visibility.desktop !== false}
              onChange={() => handleDeviceToggle('desktop')}
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <span className="material-symbols-outlined text-base">tablet</span> Tablet (768px - 1024px)
            </span>
            <input
              type="checkbox"
              checked={visibility.tablet !== false}
              onChange={() => handleDeviceToggle('tablet')}
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <span className="material-symbols-outlined text-base">smartphone</span> Mobile (&lt;768px)
            </span>
            <input
              type="checkbox"
              checked={visibility.mobile !== false}
              onChange={() => handleDeviceToggle('mobile')}
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="flex items-center gap-2 text-rose-300 font-semibold">
              <span className="material-symbols-outlined text-base text-rose-400">visibility_off</span> Hide Component Completely
            </span>
            <input
              type="checkbox"
              checked={Boolean(visibility.hidden)}
              onChange={handleHiddenToggle}
              className="accent-rose-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </AccordionGroup>

      {/* 4. Animation & Conditional Visibility */}
      <AccordionGroup
        id="adv_behaviors"
        title="Behaviors & Logic"
        icon="animation"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >

        <div className="space-y-1">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Entrance Animation (Optional)</label>
          <select
            value={animation}
            onChange={(e) => onUpdateMeta?.({ animation: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            {ANIMATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Conditional Visibility</label>
          <select
            value={conditionalVisibility}
            onChange={(e) => onUpdateMeta?.({ conditionalVisibility: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            {CONDITIONAL_VISIBILITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </AccordionGroup>

      {/* 5. Custom Inline CSS */}
      <AccordionGroup
        id="adv_inline_css"
        title="Custom Inline CSS"
        icon="css"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        <textarea
          rows={3}
          value={customCss}
          onChange={(e) => onUpdateStyles({ ...node.styles, customCss: e.target.value })}
          placeholder="e.g. filter: drop-shadow(0 4px 6px #000);"
          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none resize-none"
        />
      </AccordionGroup>

      {/* 6. Structural Operations (Reset Defaults, Duplicate, Delete) */}
      <AccordionGroup
        id="adv_actions"
        title="Structural Operations"
        icon="build"
        openKey={advAccordion.openKey}
        onToggle={advAccordion.toggle}
      >
        {onResetDefaults && (
          <button
            type="button"
            onClick={onResetDefaults}
            className="w-full py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/50 dark:hover:bg-amber-900/70 dark:text-amber-200 dark:border-amber-700/70 font-semibold transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">restart_alt</span> Reset to Component Defaults
          </button>
        )}

        <button
          type="button"
          onClick={onDuplicate}
          className="w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700 font-semibold transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">content_copy</span> Duplicate Component
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="w-full py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/50 dark:hover:bg-rose-900/70 dark:text-rose-200 dark:border-rose-700/70 font-semibold transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">delete</span> Delete Component
        </button>
      </AccordionGroup>
    </div>
  );
};
