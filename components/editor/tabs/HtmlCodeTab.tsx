'use client';

import React, { useState, useEffect } from 'react';
import { ComponentNode } from '@/lib/schemas/blueprint';
import { BOOTSTRAP_CATALOG } from '@/lib/data/bootstrap-catalog';
import { getComponentDefinition } from '@/components/registry';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { generateUniqueId } from '@/lib/schemas/id-generator';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';
import { fetchWithCsrf } from '@/lib/editor/builder-csrf';

interface HtmlCodeTabProps {
  node: ComponentNode;
  currentPageId: string;
  updateProps: (pageId: string, nodeId: string, props: Record<string, any>) => void;
  updateStyles: (pageId: string, nodeId: string, styles: Record<string, any>) => void;
}

export const HtmlCodeTab: React.FC<HtmlCodeTabProps> = ({
  node,
  currentPageId,
  updateProps,
  updateStyles,
}) => {
  const htmlAccordion = useExclusiveAccordion('html_markup');
  const currentMarkup =
    node.props.htmlMarkup || node.props.rawHtml || node.props.html || '';
  const currentClasses = node.props.bootstrapClasses || '';
  const currentCss = node.props.customCss || '';
  const currentJs = node.props.customJs || '';
  const currentAttrs = {
    ...(typeof node.props?.customAttributes === 'object' && node.props.customAttributes !== null ? node.props.customAttributes : {}),
    ...(typeof node.customAttributes === 'object' && node.customAttributes !== null ? node.customAttributes : {}),
  };

  const [htmlCode, setHtmlCode] = useState(currentMarkup);
  const [bootstrapClasses, setBootstrapClasses] = useState(currentClasses);
  const [customCss, setCustomCss] = useState(currentCss);
  const [customJs, setCustomJs] = useState(currentJs);
  const [attributes, setAttributes] = useState<Array<{ key: string; value: string }>>(() => {
    if (typeof currentAttrs === 'object' && currentAttrs !== null) {
      return Object.entries(currentAttrs).map(([k, v]) => ({ key: k, value: String(v) }));
    }
    return [];
  });

  const [newAttrKey, setNewAttrKey] = useState('');
  const [newAttrVal, setNewAttrVal] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [customCompName, setCustomCompName] = useState(node.name || 'My Custom Element');
  const [isSaving, setIsSaving] = useState(false);
  const [autoSyncLive, setAutoSyncLive] = useState(true);

  const {
    moveComponentUp,
    moveComponentDown,
    duplicateComponent,
    removeComponent,
    updateComponentMeta,
  } = useBuilderStore();

  const formatHtmlSnippet = (raw: string) => {
    try {
      const tokens = raw.replace(/>\s*</g, '><').replace(/</g, '\n<').trim().split('\n');
      let indent = 0;
      return tokens
        .map((line) => {
          const trimmed = line.trim();
          if (/^<\//.test(trimmed)) indent = Math.max(0, indent - 1);
          const out = '  '.repeat(indent) + trimmed;
          if (/^<[^/!][^>]*[^/]>$/.test(trimmed) && !/<\/[^>]+>$/.test(trimmed) && !/^<(img|input|br|hr|meta|link)\b/i.test(trimmed)) {
            indent += 1;
          }
          return out;
        })
        .join('\n');
    } catch {
      return raw;
    }
  };

  const handleFormatAllCode = () => {
    setHtmlCode((prev: string) => formatHtmlSnippet(prev));
    setCustomCss((prev: string) => prev.replace(/;\s*/g, ';\n  ').replace(/\{\s*/g, ' {\n  ').replace(/\s*\}/g, '\n}\n').trim());
    setSaveStatus('Formatted HTML & CSS');
    setTimeout(() => setSaveStatus(null), 1800);
  };

  // Sync state if active node changes
  useEffect(() => {
    const existingHtml = node.props.htmlMarkup || node.props.rawHtml || node.props.html;
    if (existingHtml !== undefined && existingHtml !== null && existingHtml !== '') {
      setHtmlCode(existingHtml);
    } else {
      const def = getComponentDefinition(node.type);
      try {
        setHtmlCode(def?.exportTemplate ? def.exportTemplate(node) : '');
      } catch (_) {
        setHtmlCode('');
      }
    }
    setBootstrapClasses(node.props.bootstrapClasses || node.className || '');
    setCustomCss(node.props.customCss || '');
    setCustomJs(node.props.customJs || '');
    const activeAttrs = {
      ...(typeof node.props?.customAttributes === 'object' && node.props.customAttributes !== null ? node.props.customAttributes : {}),
      ...(typeof node.customAttributes === 'object' && node.customAttributes !== null ? node.customAttributes : {}),
    };
    if (Object.keys(activeAttrs).length > 0) {
      setAttributes(
        Object.entries(activeAttrs).map(([k, v]) => ({
          key: k,
          value: String(v),
        }))
      );
    } else {
      setAttributes([]);
    }
    setCustomCompName(node.name || 'My Custom Element');
  }, [
    node.id,
    node.type,
    node.name,
    node.className,
    node.props.htmlMarkup,
    node.props.rawHtml,
    node.props.html,
    node.props.bootstrapClasses,
    node.props.customCss,
    node.props.customJs,
    node.props.customAttributes,
    node.customAttributes,
  ]);

  useEffect(() => {
    setNewAttrKey('');
    setNewAttrVal('');
    setSaveStatus(null);
    setIsSaving(false);
  }, [node.id]);

  const handleApplyChanges = (silent = false) => {
    const attrMap: Record<string, string> = {};
    attributes.forEach((attr) => {
      if (attr.key.trim()) {
        attrMap[attr.key.trim()] = attr.value.trim();
      }
    });

    const isNativeHtmlBlock = node.type === 'bootstrap-element' || node.type === 'custom-html';
    updateProps(currentPageId, node.id, {
      htmlMarkup: htmlCode,
      rawHtml: htmlCode,
      html: htmlCode,
      ...(node.type === 'text-block' ? { content: htmlCode } : {}),
      hasHtmlOverride: !isNativeHtmlBlock,
      bootstrapClasses: bootstrapClasses.trim(),
      className: bootstrapClasses.trim(),
      customCss: customCss.trim(),
      customJs: customJs.trim(),
      customAttributes: attrMap,
    });
    updateComponentMeta(currentPageId, node.id, {
      className: bootstrapClasses.trim(),
      customAttributes: attrMap,
    });

    if (!silent) {
      setSaveStatus('Applied live to canvas');
      setTimeout(() => setSaveStatus(null), 2500);
    }
  };

  // Live debounced auto-sync when typing in HTML / Bootstrap / CSS / JS fields
  useEffect(() => {
    if (!autoSyncLive) return;
    const isDirtyMarkup =
      htmlCode !== (node.props.htmlMarkup || node.props.rawHtml || node.props.html || '');
    const isDirtyClasses =
      bootstrapClasses.trim() !== String(node.props.bootstrapClasses || node.className || '').trim();
    const isDirtyCss = customCss.trim() !== String(node.props.customCss || '').trim();
    const isDirtyJs = customJs.trim() !== String(node.props.customJs || '').trim();
    if (!isDirtyMarkup && !isDirtyClasses && !isDirtyCss && !isDirtyJs) return;

    const timer = setTimeout(() => {
      handleApplyChanges(true);
    }, 280);
    return () => clearTimeout(timer);
  }, [autoSyncLive, htmlCode, bootstrapClasses, customCss, customJs, node.id]);

  const handleRevertToDefault = () => {
    const shouldClearContent =
      node.type !== 'text-block' &&
      node.type !== 'custom-html' &&
      (Boolean(node.props?.hasHtmlOverride) ||
        node.props?.content === (node.props?.htmlMarkup || node.props?.rawHtml || node.props?.html));

    const revertedProps: Record<string, any> = {
      ...(node.props || {}),
      htmlMarkup: '',
      rawHtml: '',
      html: '',
      hasHtmlOverride: false,
      bootstrapClasses: '',
      className: '',
      customCss: '',
      customJs: '',
      customAttributes: {},
      ...(shouldClearContent ? { content: '' } : {}),
    };

    updateProps(currentPageId, node.id, {
      htmlMarkup: '',
      rawHtml: '',
      html: '',
      hasHtmlOverride: false,
      bootstrapClasses: '',
      className: '',
      customCss: '',
      customJs: '',
      customAttributes: {},
      ...(shouldClearContent ? { content: '' } : {}),
    });
    updateComponentMeta(currentPageId, node.id, {
      className: '',
      customAttributes: {},
    });
    const def = getComponentDefinition(node.type);
    const cleanNode: ComponentNode = {
      ...node,
      className: '',
      customAttributes: {},
      props: revertedProps,
    };
    try {
      setHtmlCode(def?.exportTemplate ? def.exportTemplate(cleanNode) : '');
    } catch (_) {
      setHtmlCode('');
    }
    setBootstrapClasses('');
    setCustomCss('');
    setCustomJs('');
    setAttributes([]);
    setSaveStatus('Reverted to default component template');
    setTimeout(() => setSaveStatus(null), 2500);
  };

  const handleAddAttribute = () => {
    if (!newAttrKey.trim()) return;
    const updated = [...attributes, { key: newAttrKey.trim(), value: newAttrVal.trim() }];
    setAttributes(updated);
    setNewAttrKey('');
    setNewAttrVal('');

    const attrMap: Record<string, string> = {};
    updated.forEach((a) => {
      if (a.key.trim()) attrMap[a.key.trim()] = a.value.trim();
    });
    updateProps(currentPageId, node.id, { customAttributes: attrMap });
    updateComponentMeta(currentPageId, node.id, { customAttributes: attrMap });
  };

  const handleRemoveAttribute = (index: number) => {
    const updated = attributes.filter((_, i) => i !== index);
    setAttributes(updated);
    const attrMap: Record<string, string> = {};
    updated.forEach((a) => {
      if (a.key.trim()) attrMap[a.key.trim()] = a.value.trim();
    });
    updateProps(currentPageId, node.id, { customAttributes: attrMap });
    updateComponentMeta(currentPageId, node.id, { customAttributes: attrMap });
  };

  const handlePresetInsert = (presetId: string) => {
    const tmpl = BOOTSTRAP_CATALOG.find((b) => b.id === presetId);
    if (!tmpl) return;
    setHtmlCode(tmpl.htmlMarkup);
    setBootstrapClasses(tmpl.bootstrapClasses);
    const presetCss = (tmpl as any).defaultCss || '';
    setCustomCss(presetCss);
    setCustomJs(tmpl.defaultJs || '');
    const newAttrs = Object.entries(tmpl.customAttributes || {}).map(([k, v]) => ({
      key: k,
      value: v,
    }));
    setAttributes(newAttrs);

    const isNativeHtmlNode = node.type === 'bootstrap-element' || node.type === 'custom-html';
    updateProps(currentPageId, node.id, {
      htmlMarkup: tmpl.htmlMarkup,
      rawHtml: tmpl.htmlMarkup,
      html: tmpl.htmlMarkup,
      ...(isNativeHtmlNode ? {} : { hasHtmlOverride: true }),
      bootstrapClasses: tmpl.bootstrapClasses,
      className: tmpl.bootstrapClasses,
      customCss: presetCss,
      customJs: tmpl.defaultJs || '',
      customAttributes: tmpl.customAttributes || {},
    });
    updateComponentMeta(currentPageId, node.id, {
      className: tmpl.bootstrapClasses,
      customAttributes: tmpl.customAttributes || {},
    });
    if (tmpl.defaultStyles && Object.keys(tmpl.defaultStyles).length > 0) {
      updateStyles(currentPageId, node.id, tmpl.defaultStyles);
    }
    setSaveStatus(`Loaded "${tmpl.name}"`);
    setTimeout(() => setSaveStatus(null), 2500);
  };

  const handleSaveToLibrary = async () => {
    setIsSaving(true);
    try {
      const attrMap: Record<string, string> = {};
      attributes.forEach((attr) => {
        if (attr.key.trim()) attrMap[attr.key.trim()] = attr.value.trim();
      });

      const storeId =
        useBuilderStore.getState().blueprint?.store?.slug ||
        (useBuilderStore.getState().blueprint?.store as any)?.id ||
        'artisancrafts';
      const res = await fetchWithCsrf('/api/builder/elements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          name: customCompName,
          category: 'custom',
          description: 'Saved custom element from builder inspector',
          icon: 'code_blocks',
          htmlMarkup: htmlCode,
          bootstrapClasses: bootstrapClasses.trim(),
          customCss: customCss.trim(),
          customJs: customJs.trim(),
          customAttributes: JSON.stringify(attrMap),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSaveStatus('Saved to Custom Palette!');
        try {
          if ('BroadcastChannel' in window) {
            const ch = new BroadcastChannel('sovereign_builder_sync');
            ch.postMessage({ type: 'CUSTOM_COMPONENTS_UPDATED', storeId });
            ch.close();
          }
        } catch {}
      } else {
        setSaveStatus(data.error || 'Failed to save');
      }
    } catch (e: any) {
      setSaveStatus(e.message || 'Save error');
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  const quickClasses = [
    { label: 'Card Base', cls: 'card shadow-sm border-0 rounded-4 p-4' },
    { label: 'Primary Btn', cls: 'btn btn-primary rounded-pill px-4' },
    { label: 'Outline Btn', cls: 'btn btn-outline-secondary rounded-pill' },
    { label: 'Surface Box', cls: 'p-3 bg-body-tertiary border rounded-3' },
    { label: 'Flex Center', cls: 'd-flex align-items-center justify-content-between' },
    { label: 'Shadow Glow', cls: 'shadow-lg border-primary' },
  ];

  return (
    <div className="space-y-4 text-xs">
      {/* Header Info Banner */}
      <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-500 text-base" translate="no">code_blocks</span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">HTML & Bootstrap Studio</span>
        </div>
        <div className="flex items-center gap-2">
          {saveStatus && (
            <span className="text-[10px] bg-emerald-500 text-slate-950 font-bold px-2 py-0.5 rounded-full animate-pulse">
              {saveStatus}
            </span>
          )}
          <label className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSyncLive}
              onChange={(e) => setAutoSyncLive(e.target.checked)}
              className="accent-emerald-500 w-3 h-3 rounded cursor-pointer"
            />
            <span>Live Sync</span>
          </label>
        </div>
      </div>

      {/* Resize, Alignment, Placement & Format Controls */}
      <AccordionGroup
        id="resize_align"
        title="Resize, Alignment & Placement"
        icon="tune"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleFormatAllCode}
            className="px-2.5 py-1 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-emerald-500 hover:text-slate-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1"
            title="Auto-format HTML & CSS code"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">format_indent_increase</span>
            <span>Format Code</span>
          </button>
        </div>

        {/* Resize: Width & Min-Height */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Width</label>
            <div className="flex flex-wrap gap-1">
              {['100%', '75%', '50%', 'auto'].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateStyles(currentPageId, node.id, { width: w })}
                  className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                    (node.styles?.width || '100%') === w
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Min Height</label>
            <div className="flex flex-wrap gap-1">
              {['auto', '120px', '240px', '360px'].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => updateStyles(currentPageId, node.id, { minHeight: h })}
                  className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                    (node.styles?.minHeight || 'auto') === h
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Alignment: Box Margin & Text Align */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Box Alignment</label>
            <div className="flex gap-1">
              {[
                { label: 'Left', margin: '0 auto 0 0' },
                { label: 'Center', margin: '0 auto' },
                { label: 'Right', margin: '0 0 0 auto' },
              ].map((al) => (
                <button
                  key={al.label}
                  type="button"
                  onClick={() => updateStyles(currentPageId, node.id, { margin: al.margin })}
                  className={`flex-1 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    node.styles?.margin === al.margin
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {al.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">Text Align</label>
            <div className="flex gap-1">
              {(['left', 'center', 'right'] as const).map((ta) => (
                <button
                  key={ta}
                  type="button"
                  onClick={() => updateStyles(currentPageId, node.id, { textAlign: ta })}
                  className={`flex-1 py-1 rounded text-[11px] font-semibold border capitalize cursor-pointer ${
                    node.styles?.textAlign === ta
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {ta}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Placement: Reorder, Duplicate & Delete */}
        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Placement</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveComponentUp(currentPageId, node.id)}
              title="Move Up"
              className="px-2 py-1 rounded bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">arrow_upward</span>Up
            </button>
            <button
              type="button"
              onClick={() => moveComponentDown(currentPageId, node.id)}
              title="Move Down"
              className="px-2 py-1 rounded bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">arrow_downward</span>Down
            </button>
            <button
              type="button"
              onClick={() => duplicateComponent(currentPageId, node.id)}
              title="Duplicate Component"
              className="px-2 py-1 rounded bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">content_copy</span>Copy
            </button>
            <button
              type="button"
              onClick={() => removeComponent(currentPageId, node.id)}
              title="Delete Component"
              className="px-2 py-1 rounded bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-0.5"
            >
              <span className="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
            </button>
          </div>
        </div>
      </AccordionGroup>

      {/* Quick Multi-HTML, Icon, Image, Position & Formatting Toolbox */}
      <AccordionGroup
        id="multi_html_toolbox"
        title="Insert Multi-HTML, Icons, Images & Positioning"
        icon="add_box"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              useEditorStore.getState().openIconGalleryModal((pickedIcon) => {
                const iconSnippet = `<span class="material-symbols-outlined align-middle me-1" style="font-size:18px;">${pickedIcon}</span>`;
                const nextHtml = htmlCode ? `${htmlCode}\n${iconSnippet}` : iconSnippet;
                setHtmlCode(nextHtml);
                if (autoSyncLive) {
                  const isNativeHtml = node.type === 'bootstrap-element' || node.type === 'custom-html';
                  updateProps(currentPageId, node.id, { htmlMarkup: nextHtml, rawHtml: nextHtml, html: nextHtml, ...(isNativeHtml ? {} : { hasHtmlOverride: true }) });
                }
              });
            }}
            className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">mood</span>
            <span>+ Insert Icon Tag</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const imgSnippet = `<img src="https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400" alt="Banner Visual" class="img-fluid rounded-3" style="max-height:120px;object-fit:cover;" />`;
              const nextHtml = htmlCode ? `${htmlCode}\n${imgSnippet}` : imgSnippet;
              setHtmlCode(nextHtml);
              if (autoSyncLive) {
                const isNativeHtml = node.type === 'bootstrap-element' || node.type === 'custom-html';
                updateProps(currentPageId, node.id, { htmlMarkup: nextHtml, rawHtml: nextHtml, html: nextHtml, ...(isNativeHtml ? {} : { hasHtmlOverride: true }) });
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/35 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">image</span>
            <span>+ Insert Image Tag</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const blockSnippet = `<div class="p-3 my-2 rounded-3 border bg-body-tertiary d-flex align-items-center justify-content-between gap-2">\n  <span><span class="material-symbols-outlined align-middle text-success me-1">verified</span><strong>Feature Callout:</strong> Editable HTML Block</span>\n  <a href="/shop" class="btn btn-sm btn-primary rounded-pill">Explore →</a>\n</div>`;
              const nextHtml = htmlCode ? `${htmlCode}\n${blockSnippet}` : blockSnippet;
              setHtmlCode(nextHtml);
              if (autoSyncLive) {
                const isNativeHtml = node.type === 'bootstrap-element' || node.type === 'custom-html';
                updateProps(currentPageId, node.id, { htmlMarkup: nextHtml, rawHtml: nextHtml, html: nextHtml, ...(isNativeHtml ? {} : { hasHtmlOverride: true }) });
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">add_box</span>
            <span>+ Append HTML Block</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const store = useBuilderStore.getState();
              const newHtmlNode: ComponentNode = {
                id: generateUniqueId('bs'),
                type: 'bootstrap-element',
                name: 'Additional HTML Component',
                props: {
                  title: 'Additional HTML Component',
                  htmlMarkup: '<div class="p-3 rounded-3 border bg-body-tertiary text-center"><strong>New HTML Component</strong> · Customize in HTML Studio</div>',
                  bootstrapClasses: '',
                  customCss: '',
                  customJs: '',
                },
                styles: { padding: '12px 16px' },
                children: [],
              };
              const inserted = store.addSection(currentPageId, newHtmlNode);
              if (inserted) store.selectComponent(inserted.id);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/35 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">library_add</span>
            <span>+ New HTML Section</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">Position</label>
            <select
              value={node.styles?.position || 'static'}
              onChange={(e) =>
                updateStyles(currentPageId, node.id, {
                  position: e.target.value === 'static' ? undefined : (e.target.value as any),
                })
              }
              className="w-full bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs"
            >
              <option value="static">Static</option>
              <option value="relative">Relative</option>
              <option value="sticky">Sticky</option>
              <option value="fixed">Fixed</option>
              <option value="absolute">Absolute</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">Font Size</label>
            <select
              value={node.styles?.fontSize || ''}
              onChange={(e) => updateStyles(currentPageId, node.id, { fontSize: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs"
            >
              <option value="">Default</option>
              <option value="12px">12px</option>
              <option value="14px">14px</option>
              <option value="16px">16px</option>
              <option value="18px">18px</option>
              <option value="24px">24px</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">Padding</label>
            <select
              value={node.styles?.padding || ''}
              onChange={(e) => updateStyles(currentPageId, node.id, { padding: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs"
            >
              <option value="">Default</option>
              <option value="4px 12px">Compact</option>
              <option value="12px 16px">Medium</option>
              <option value="24px">Spacious</option>
              <option value="0px">None (0px)</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* Preset Insert Quick Dropdown */}
      <AccordionGroup
        id="bootstrap_preset"
        title="Insert Bootstrap Preset Template"
        icon="widgets"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <select
          onChange={(e) => {
            if (e.target.value) handlePresetInsert(e.target.value);
            e.target.value = '';
          }}
          defaultValue=""
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs focus:ring-1 focus:ring-emerald-500"
        >
          <option value="" disabled>-- Select a template from catalog --</option>
          {BOOTSTRAP_CATALOG.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.category})
            </option>
          ))}
        </select>
      </AccordionGroup>

      {/* HTML Markup Editor */}
      <AccordionGroup
        id="html_markup"
        title="HTML Markup"
        badge="Bootstrap 6.0"
        icon="html"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <textarea
          value={htmlCode}
          onChange={(e) => setHtmlCode(e.target.value)}
          rows={9}
          placeholder="<div>...</div>"
          className="w-full font-mono text-[11px] leading-relaxed p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
          spellCheck={false}
        />
      </AccordionGroup>

      {/* Bootstrap Utility Classes */}
      <AccordionGroup
        id="bootstrap_classes"
        title="Bootstrap Utility Classes"
        icon="style"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <input
          type="text"
          value={bootstrapClasses}
          onChange={(e) => setBootstrapClasses(e.target.value)}
          placeholder="e.g. shadow-sm p-3 mb-2 rounded-3"
          className="w-full px-2.5 py-1.5 font-mono text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-emerald-500"
        />
        {/* Quick Utility Chips */}
        <div className="flex flex-wrap gap-1 mt-1.5">
          {quickClasses.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => {
                const combined = bootstrapClasses ? `${bootstrapClasses} ${q.cls}` : q.cls;
                setBootstrapClasses(combined);
              }}
              className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 text-[10px] font-mono transition-colors"
            >
              +{q.label}
            </button>
          ))}
        </div>
      </AccordionGroup>

      {/* Scoped CSS Editor */}
      <AccordionGroup
        id="scoped_css"
        title="Scoped Custom CSS"
        icon="css"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <textarea
          value={customCss}
          onChange={(e) => setCustomCss(e.target.value)}
          rows={4}
          placeholder=".sovereign-bootstrap-component button { transition: transform 0.2s ease; }"
          className="w-full font-mono text-[11px] leading-relaxed p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-sky-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
          spellCheck={false}
        />
      </AccordionGroup>

      {/* Interactive JavaScript */}
      <AccordionGroup
        id="interactive_js"
        title="Interactive JavaScript"
        icon="javascript"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <textarea
          value={customJs}
          onChange={(e) => setCustomJs(e.target.value)}
          rows={4}
          placeholder="// element.addEventListener('click', () => { ... });"
          className="w-full font-mono text-[11px] leading-relaxed p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-amber-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
          spellCheck={false}
        />
      </AccordionGroup>

      {/* Custom HTML Attributes Manager */}
      <AccordionGroup
        id="html_attributes"
        title="Custom HTML Attributes"
        badge={attributes.length}
        icon="tune"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >

        {attributes.length > 0 && (
          <div className="space-y-1 mb-2">
            {attributes.map((attr, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 p-1.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <div className="font-mono text-[10px] truncate flex-1">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{attr.key}</span>
                  <span className="text-slate-400">=&quot;</span>
                  <span className="text-slate-700 dark:text-slate-300">{attr.value}</span>
                  <span className="text-slate-400">&quot;</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAttribute(idx)}
                  className="text-slate-400 hover:text-rose-500 p-0.5 rounded cursor-pointer"
                  title="Remove attribute"
                >
                  <span className="material-symbols-outlined text-xs" translate="no">close</span>
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newAttrKey}
            onChange={(e) => setNewAttrKey(e.target.value)}
            placeholder="data-bs-toggle"
            className="flex-1 px-2 py-1 font-mono text-[10px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          />
          <input
            type="text"
            value={newAttrVal}
            onChange={(e) => setNewAttrVal(e.target.value)}
            placeholder="modal"
            className="flex-1 px-2 py-1 font-mono text-[10px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          />
          <button
            type="button"
            onClick={handleAddAttribute}
            className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[10px] cursor-pointer"
          >
            + Add
          </button>
        </div>
      </AccordionGroup>

      {/* Main Apply Button */}
      <div className="pt-2 space-y-2">
        <button
          type="button"
          onClick={() => handleApplyChanges(false)}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-sm" translate="no">sync</span>
          <span>Apply Changes to Canvas</span>
        </button>

        {(Boolean(node.props?.hasHtmlOverride) || Boolean(node.props?.htmlMarkup) || Boolean(node.props?.rawHtml) || Boolean(node.props?.html)) && (
          <button
            type="button"
            onClick={handleRevertToDefault}
            className="w-full py-1.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-[11px] border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-xs" translate="no">undo</span>
            <span>Revert to Default Component Template</span>
          </button>
        )}
      </div>

      {/* Save to Custom Palette Section */}
      <AccordionGroup
        id="save_palette"
        title="Save Component to Personal Palette"
        icon="bookmark"
        openKey={htmlAccordion.openKey}
        onToggle={htmlAccordion.toggle}
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={customCompName}
            onChange={(e) => setCustomCompName(e.target.value)}
            placeholder="Component Name..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs"
          />
          <button
            type="button"
            onClick={handleSaveToLibrary}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 font-semibold text-xs border border-emerald-500/30 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-xs" translate="no">bookmark</span>
            <span>{isSaving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </AccordionGroup>
    </div>
  );
};

