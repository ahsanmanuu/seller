'use client';

import React, { useState } from 'react';
import { ComponentNode, StyleOverride } from '@/lib/schemas/blueprint';
import { AnnouncementBarItem, normalizeAnnouncementItems } from '@/components/registry/definitions/navigation';
import { MediaUploadZone } from '../MediaUploadZone';
import { useEditorStore } from '@/stores/editor-store';
import { useBuilderStore } from '@/stores/builder-store';
import { generateUniqueId } from '@/lib/schemas/id-generator';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface AnnouncementBarStudioProps {
  node: ComponentNode;
  pageId: string;
  storeSlug: string;
  onUpdateProps: (props: Record<string, any>) => void;
  onUpdateStyles?: (styles: Partial<StyleOverride>) => void;
}

const HTML_SNIPPET_PRESETS = [
  {
    label: 'Flash Pill',
    html: '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] uppercase tracking-wider">⚡ Flash Offer</span>',
  },
  {
    label: 'Trust Shield',
    html: '<span class="inline-flex items-center gap-1 text-xs font-semibold"><span class="material-symbols-outlined text-sm text-emerald-300">verified</span><span>100% Authentic & Insured</span></span>',
  },
  {
    label: 'Promo Tag',
    html: '<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-white/30 bg-white/10 text-xs font-mono"><b>SAVE15</b> · Orders ₹999+</span>',
  },
  {
    label: 'Support Link',
    html: '<a href="contact.html" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold no-underline">💬 Live Concierge</a>',
  },
];

export const AnnouncementBarStudio: React.FC<AnnouncementBarStudioProps> = ({
  node,
  pageId,
  storeSlug,
  onUpdateProps,
  onUpdateStyles,
}) => {
  const props = node.props || {};
  const styles = node.styles || {};
  const openIconGalleryModal = useEditorStore((s) => s.openIconGalleryModal);
  const addBlock = useBuilderStore((s) => s.addBlock);
  const selectComponent = useBuilderStore((s) => s.selectComponent);

  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const studioAccordion = useExclusiveAccordion('ab_mode');

  const displayMode: 'marquee' | 'row' | 'split' | 'rotator' | 'stacked' =
    props.displayMode
      ? props.displayMode
      : props.scrollMode === false || props.scrollMode === 'false'
        ? 'row'
        : 'marquee';

  const currentItems: AnnouncementBarItem[] = Array.isArray(props.items) && props.items.length > 0
    ? props.items
    : [];

  const effectivePreviewItems = normalizeAnnouncementItems(node);

  const commitItems = (nextItems: AnnouncementBarItem[]) => {
    const primary = nextItems.find((it) => it.enabled !== false) || nextItems[0];
    onUpdateProps({
      items: nextItems,
      ...(primary?.text !== undefined ? { message: primary.text } : {}),
      ...(primary?.icon !== undefined ? { icon: primary.icon } : {}),
      ...(primary?.badgeText !== undefined ? { badgeText: primary.badgeText } : {}),
      ...(primary?.ctaText !== undefined ? { ctaText: primary.ctaText } : {}),
      ...(primary?.linkUrl !== undefined ? { linkUrl: primary.linkUrl } : {}),
      ...(primary?.imageUrl !== undefined ? { imageUrl: primary.imageUrl } : {}),
    });
  };

  const ensureSeededItems = (): AnnouncementBarItem[] => {
    if (currentItems.length > 0) return [...currentItems];
    return effectivePreviewItems.map((it, idx) => ({
      ...it,
      id: it.id && it.id !== 'ann_primary_item' ? it.id : `ann_item_${Date.now()}_${idx}`,
    }));
  };

  const handleAddItem = (kind: AnnouncementBarItem['kind']) => {
    const base = ensureSeededItems();
    const id = `ann_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let newItem: AnnouncementBarItem;
    if (kind === 'html') {
      newItem = {
        id,
        kind: 'html',
        enabled: true,
        slot: 'auto',
        htmlMarkup: HTML_SNIPPET_PRESETS[0].html,
        bootstrapClasses: '',
        customCss: '',
      };
    } else if (kind === 'image') {
      newItem = {
        id,
        kind: 'image',
        enabled: true,
        slot: 'left',
        imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200',
        imageAlt: 'Featured Offer',
        imageWidth: '28px',
        imageHeight: '28px',
        imageFit: 'cover',
        imageShape: 'circle',
        imagePosition: 'left',
        text: 'Featured Collection Live',
      };
    } else if (kind === 'icon') {
      newItem = {
        id,
        kind: 'icon',
        enabled: true,
        slot: 'auto',
        icon: 'verified',
        iconPosition: 'left',
        iconSize: '18px',
        iconShape: 'circle',
        text: '100% Authentic & Insured Delivery',
      };
    } else if (kind === 'promo') {
      newItem = {
        id,
        kind: 'promo',
        enabled: true,
        slot: 'right',
        icon: 'redeem',
        text: 'Extra 10% Off First Order',
        promoCode: 'WELCOME10',
        ctaText: 'Shop Now',
        linkUrl: '/shop',
        ctaStyle: 'pill',
      };
    } else if (kind === 'countdown') {
      const target = new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16);
      newItem = {
        id,
        kind: 'countdown',
        enabled: true,
        slot: 'center',
        icon: 'bolt',
        text: 'Festive Flash Sale Ends In',
        countdownLabel: 'Ends in',
        countdownTarget: target,
        ctaText: 'Claim Deal',
        linkUrl: '/shop',
      };
    } else {
      newItem = {
        id,
        kind: 'text',
        enabled: true,
        slot: 'auto',
        text: `Announcement #${base.length + 1}: New Arrivals Now Live`,
        badgeText: 'New',
        ctaText: 'Explore',
        linkUrl: '/shop',
      };
    }
    const next = [...base, newItem];
    commitItems(next);
    setExpandedItemId(id);
  };

  const handleUpdateItem = (idx: number, patch: Partial<AnnouncementBarItem>) => {
    const list = ensureSeededItems();
    list[idx] = { ...list[idx], ...patch };
    commitItems(list);
  };

  const handleMoveItem = (idx: number, dir: -1 | 1) => {
    const list = ensureSeededItems();
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    commitItems(list);
  };

  const handleDuplicateItem = (idx: number) => {
    const list = ensureSeededItems();
    const copy: AnnouncementBarItem = {
      ...JSON.parse(JSON.stringify(list[idx])),
      id: `ann_copy_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    };
    list.splice(idx + 1, 0, copy);
    commitItems(list);
    setExpandedItemId(copy.id);
  };

  const handleRemoveItem = (idx: number) => {
    const list = ensureSeededItems().filter((_, i) => i !== idx);
    onUpdateProps({ items: list });
  };

  const handleInsertChildBlock = (childType: 'custom-html' | 'image' | 'icon-box' | 'button') => {
    const defaultsByType: Record<string, { name: string; props: Record<string, any>; styles: Record<string, any> }> = {
      'custom-html': {
        name: 'Bar HTML Snippet',
        props: {
          title: 'Bar HTML Snippet',
          rawHtml: '<span class="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">✨ Custom HTML Widget</span>',
        },
        styles: { padding: '0px 4px', display: 'inline-flex' },
      },
      image: {
        name: 'Bar Badge Image',
        props: {
          src: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200',
          alt: 'Announcement graphic',
          imageAlign: 'left',
          imageWidth: '32px',
          objectFit: 'cover',
        },
        styles: { width: '32px', height: '32px', borderRadius: '9999px' },
      },
      'icon-box': {
        name: 'Bar Icon Callout',
        props: { icon: 'verified', title: 'Insured Delivery', subtitle: '', iconShape: 'none' },
        styles: { padding: '0px 6px', iconSize: '18px' },
      },
      button: {
        name: 'Bar CTA Button',
        props: { label: 'Shop Sale', linkUrl: '/shop', variant: 'secondary' },
        styles: { padding: '4px 12px', fontSize: '11px', borderRadius: '9999px' },
      },
    };
    const cfg = defaultsByType[childType];
    const child: ComponentNode = {
      id: generateUniqueId(childType),
      type: childType,
      name: cfg.name,
      props: cfg.props,
      styles: cfg.styles,
      children: [],
      visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      locked: false,
    };
    const inserted = addBlock(pageId, node.id, child);
    if (inserted) {
      selectComponent(inserted.id);
    }
  };

  const displayedList = currentItems.length > 0 ? currentItems : effectivePreviewItems;

  return (
    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-3">
      <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
        <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-1.5">
          <span className="material-symbols-outlined text-sm notranslate" translate="no">campaign</span>
          <span>Announcement Bar Multi-Element Studio</span>
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-bold">
          {displayedList.length} {displayedList.length === 1 ? 'Item' : 'Items'}
        </span>
      </div>

      {/* 1. Display Mode (Static vs Marquee vs Split vs Rotator vs Stacked) */}
      <AccordionGroup
        id="ab_mode"
        title="Bar Mode (Static & Dynamic)"
        badge={displayMode}
        icon="view_stream"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'marquee', label: 'Ticker', icon: 'animation' },
            { id: 'row', label: 'Static Row', icon: 'view_stream' },
            { id: 'split', label: '3-Slot Split', icon: 'view_column' },
            { id: 'rotator', label: 'Slider', icon: 'slideshow' },
            { id: 'stacked', label: 'Stacked', icon: 'view_agenda' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                onUpdateProps({
                  displayMode: m.id,
                  scrollMode: m.id === 'marquee',
                })
              }
              className={`py-1.5 px-1 rounded-lg border text-[10px] flex flex-col items-center gap-0.5 cursor-pointer transition-all ${
                displayMode === m.id
                  ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold shadow-xs'
                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
              }`}
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">{m.icon}</span>
              <span className="truncate w-full text-center">{m.label}</span>
            </button>
          ))}
        </div>
      </AccordionGroup>

      {/* 1b. Announcement Bar Text Size, Formatting & Colors */}
      <AccordionGroup
        id="ab_text_colors"
        title="Text Size & Colors"
        icon="palette"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
        <div className="flex items-center justify-end">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const cur = parseInt(String(props.textSize || styles.fontSize || '13px'), 10) || 13;
                const next = `${Math.max(9, cur - 1)}px`;
                onUpdateProps({ textSize: next });
                onUpdateStyles?.({ fontSize: next });
              }}
              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[10px] font-bold cursor-pointer"
              title="Decrease bar text size"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => {
                const cur = parseInt(String(props.textSize || styles.fontSize || '13px'), 10) || 13;
                const next = `${Math.min(36, cur + 1)}px`;
                onUpdateProps({ textSize: next });
                onUpdateStyles?.({ fontSize: next });
              }}
              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[10px] font-bold cursor-pointer"
              title="Increase bar text size"
            >
              A+
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <div>
            <label className="text-[10px] text-slate-500 block mb-0.5">Text Size Preset</label>
            <select
              value={String(props.textSize || styles.fontSize || '13px')}
              onChange={(e) => {
                onUpdateProps({ textSize: e.target.value });
                onUpdateStyles?.({ fontSize: e.target.value });
              }}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[11px]"
            >
              {['10px', '11px', '12px', '13px', '14px', '16px', '18px', '20px', '24px', '28px'].map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-0.5">Custom Size</label>
            <input
              type="text"
              value={String(props.textSize || styles.fontSize || '')}
              onChange={(e) => {
                onUpdateProps({ textSize: e.target.value });
                onUpdateStyles?.({ fontSize: e.target.value });
              }}
              placeholder="14px / 1rem"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-0.5">Weight</label>
            <select
              value={String(styles.fontWeight || '600')}
              onChange={(e) => onUpdateStyles?.({ fontWeight: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[11px]"
            >
              <option value="400">Regular</option>
              <option value="500">Medium</option>
              <option value="600">Semibold</option>
              <option value="700">Bold</option>
              <option value="800">Extrabold</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={String(styles.backgroundColor || '').startsWith('#') ? String(styles.backgroundColor) : '#10B981'}
              onChange={(e) => onUpdateStyles?.({ backgroundColor: e.target.value })}
              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
              title="Bar Background Color"
            />
            <input
              type="text"
              value={styles.backgroundColor || ''}
              onChange={(e) => onUpdateStyles?.({ backgroundColor: e.target.value })}
              placeholder="Bar BG (#10B981)"
              className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={String(styles.color || '').startsWith('#') ? String(styles.color) : '#090D16'}
              onChange={(e) => onUpdateStyles?.({ color: e.target.value, textColor: e.target.value })}
              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
              title="Bar Text Color"
            />
            <input
              type="text"
              value={styles.color || ''}
              onChange={(e) => onUpdateStyles?.({ color: e.target.value, textColor: e.target.value })}
              placeholder="Text Color"
              className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
            />
          </div>
        </div>
      </AccordionGroup>

      {/* 2. Bar Position, Placement, Sizing & Alignment */}
      <AccordionGroup
        id="ab_placement"
        title="Position, Placement, Sizing & Alignment"
        icon="align_horizontal_center"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Bar Placement</label>
          <select
            value={props.barPlacement || 'static'}
            onChange={(e) => onUpdateProps({ barPlacement: e.target.value })}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="static">Static Flow (Default)</option>
            <option value="sticky-top">Sticky Top</option>
            <option value="fixed-top">Fixed Top Overlay</option>
            <option value="fixed-bottom">Fixed Bottom Banner</option>
            <option value="floating-top">Floating Top Pill</option>
            <option value="floating-bottom">Floating Bottom Pill</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Content Alignment</label>
          <select
            value={props.contentAlignment || 'center'}
            onChange={(e) => {
              onUpdateProps({ contentAlignment: e.target.value });
              onUpdateStyles?.({ textAlign: e.target.value === 'between' || e.target.value === 'evenly' ? 'center' : (e.target.value as any) });
            }}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="center">Center</option>
            <option value="left">Left Aligned</option>
            <option value="right">Right Aligned</option>
            <option value="between">Space Between</option>
            <option value="evenly">Space Evenly</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Bar Height</label>
          <select
            value={props.barHeight || 'auto'}
            onChange={(e) => onUpdateProps({ barHeight: e.target.value })}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="auto">Auto</option>
            <option value="32px">Compact (32px)</option>
            <option value="44px">Standard (44px)</option>
            <option value="56px">Tall (56px)</option>
            <option value="72px">Large Banner (72px)</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Item Separator</label>
          <select
            value={props.separatorStyle || 'sparkle'}
            onChange={(e) => onUpdateProps({ separatorStyle: e.target.value })}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="sparkle">Sparkle (✦)</option>
            <option value="dot">Dot (•)</option>
            <option value="pipe">Pipe (|)</option>
            <option value="dash">Dash (—)</option>
            <option value="none">None</option>
          </select>
        </div>
      </div>
      </AccordionGroup>

      {/* Mode-specific controls & Dismiss */}
      <AccordionGroup
        id="ab_ticker_controls"
        title="Ticker & Dismiss Controls"
        icon="speed"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
      <div className="grid grid-cols-2 gap-2 items-center">
        {displayMode === 'marquee' ? (
          <>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Ticker Speed (sec)</label>
              <input
                type="number"
                min={4}
                max={90}
                value={Number(props.scrollSpeed) || 20}
                onChange={(e) => onUpdateProps({ scrollSpeed: Number(e.target.value) || 20 })}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px]"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Direction</label>
              <select
                value={props.direction || 'left'}
                onChange={(e) => onUpdateProps({ direction: e.target.value })}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px]"
              >
                <option value="left">Right to Left</option>
                <option value="right">Left to Right</option>
              </select>
            </div>
          </>
        ) : displayMode === 'rotator' ? (
          <>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Slide Interval (sec)</label>
              <input
                type="number"
                min={2}
                max={30}
                value={Number(props.rotatorInterval) || 4}
                onChange={(e) => onUpdateProps({ rotatorInterval: Number(e.target.value) || 4 })}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px]"
              />
            </div>
            <label className="flex items-center gap-1.5 text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer pt-3">
              <input
                type="checkbox"
                checked={props.showArrows !== false}
                onChange={(e) => onUpdateProps({ showArrows: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>Show Prev / Next Arrows</span>
            </label>
          </>
        ) : (
          <div>
            <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Max Inner Width</label>
            <select
              value={props.maxWidth || '100%'}
              onChange={(e) => onUpdateProps({ maxWidth: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-[11px]"
            >
              <option value="100%">Full Width (100%)</option>
              <option value="1280px">Wide Container (1280px)</option>
              <option value="1024px">Standard (1024px)</option>
              <option value="768px">Compact (768px)</option>
            </select>
          </div>
        )}
        <label className="flex items-center gap-1.5 text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(props.closable)}
            onChange={(e) => onUpdateProps({ closable: e.target.checked })}
            className="accent-emerald-500"
          />
          <span>Allow Dismiss (✕)</span>
        </label>
        {displayMode === 'marquee' && (
          <label className="flex items-center gap-1.5 text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={props.pauseOnHover !== false}
              onChange={(e) => onUpdateProps({ pauseOnHover: e.target.checked })}
              className="accent-emerald-500"
            />
            <span>Pause on Hover</span>
          </label>
        )}
      </div>
      </AccordionGroup>

      {/* 3. Bar Lead / Background Image & Lead Icon */}
      <AccordionGroup
        id="ab_media"
        title="Bar Image & Background Media"
        icon="image"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => openIconGalleryModal((picked) => onUpdateProps({ icon: picked }), props.icon || 'campaign')}
            className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 text-[10px] font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">mood</span>
            <span>Lead Icon: {props.icon || 'Pick'}</span>
          </button>
        </div>
        <MediaUploadZone
          label="Lead Bar Image / Mini Logo"
          value={props.imageUrl || ''}
          onChange={(url) => onUpdateProps({ imageUrl: url })}
          assetType="media"
          storeId={storeSlug}
          accept="image/*"
        />
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Static Image Position
            </label>
            <select
              value={props.imagePosition || 'left'}
              onChange={(e) => onUpdateProps({ imagePosition: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="left">Static Left</option>
              <option value="right">Static Right</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Icon Position
            </label>
            <select
              value={props.iconPosition || 'left'}
              onChange={(e) => onUpdateProps({ iconPosition: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Image Width (max 160px)
            </label>
            <input
              type="text"
              value={props.imageWidth || '28px'}
              onChange={(e) => onUpdateProps({ imageWidth: e.target.value })}
              placeholder="28px"
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Image Height (max 44px)
            </label>
            <input
              type="text"
              value={props.imageHeight || '28px'}
              onChange={(e) => onUpdateProps({ imageHeight: e.target.value })}
              placeholder="28px"
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Image Fit
            </label>
            <select
              value={props.imageFit || 'contain'}
              onChange={(e) => onUpdateProps({ imageFit: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="contain">Contain (No Crop)</option>
              <option value="cover">Cover (Fill)</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
              Image Shape
            </label>
            <select
              value={props.imageShape || 'rounded'}
              onChange={(e) => onUpdateProps({ imageShape: e.target.value })}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="rounded">Rounded</option>
              <option value="circle">Circle</option>
              <option value="square">Square</option>
              <option value="pill">Pill</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer pt-0.5">
          <input
            type="checkbox"
            checked={props.pinMediaStatic !== false}
            onChange={(e) => onUpdateProps({ pinMediaStatic: e.target.checked })}
            className="rounded border-slate-400 accent-emerald-500"
          />
          <span>Keep bar image &amp; icon static (don&apos;t scroll with marquee text)</span>
        </label>
        <MediaUploadZone
          label="Full Bar Background Image (Optional)"
          value={props.backgroundImageUrl || ''}
          onChange={(url) => onUpdateProps({ backgroundImageUrl: url })}
          assetType="banners"
          storeId={storeSlug}
          accept="image/*"
        />
      </AccordionGroup>

      {/* 4. Multi-Item Content Builder (Texts, HTML Components, Images, Icons, Promos, Countdowns) */}
      <AccordionGroup
        id="ab_items"
        title="Bar Elements"
        badge={displayedList.length}
        icon="list_alt"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
        {currentItems.length === 0 && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => commitItems(ensureSeededItems())}
              className="text-[10px] text-emerald-500 hover:underline font-semibold cursor-pointer"
            >
              Enable Multi-Item Edit
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {[
            { kind: 'text', label: '+ Text', icon: 'title' },
            { kind: 'html', label: '+ HTML Component', icon: 'code' },
            { kind: 'image', label: '+ Image', icon: 'image' },
            { kind: 'icon', label: '+ Icon', icon: 'verified' },
            { kind: 'promo', label: '+ Promo Code', icon: 'confirmation_number' },
            { kind: 'countdown', label: '+ Countdown', icon: 'timer' },
          ].map((btn) => (
            <button
              key={btn.kind}
              type="button"
              onClick={() => handleAddItem(btn.kind as AnnouncementBarItem['kind'])}
              className="px-2 py-1 rounded-lg bg-white dark:bg-slate-950 hover:bg-emerald-500 hover:text-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">{btn.icon}</span>
              <span>{btn.label}</span>
            </button>
          ))}
        </div>

        {/* Item Cards */}
        <div className="space-y-2">
          {displayedList.map((item, idx) => {
            const isOpen = expandedItemId === item.id || (displayedList.length === 1 && currentItems.length > 0);
            const itemTitle =
              item.kind === 'html'
                ? `HTML Component #${idx + 1}`
                : item.text || item.promoCode || item.badgeText || `Item #${idx + 1}`;
            return (
              <div
                key={item.id || idx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
              >
                <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/70">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentItems.length === 0) commitItems(ensureSeededItems());
                      setExpandedItemId(isOpen ? null : item.id);
                    }}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono text-[9px] uppercase font-bold shrink-0">
                      {item.kind || 'text'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {itemTitle}
                    </span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveItem(idx, -1)}
                      className="p-1 text-slate-400 hover:text-emerald-400 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <span className="material-symbols-outlined text-xs notranslate" translate="no">arrow_upward</span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === displayedList.length - 1}
                      onClick={() => handleMoveItem(idx, 1)}
                      className="p-1 text-slate-400 hover:text-emerald-400 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <span className="material-symbols-outlined text-xs notranslate" translate="no">arrow_downward</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateItem(idx)}
                      className="p-1 text-slate-400 hover:text-sky-400 cursor-pointer"
                      title="Duplicate Item"
                    >
                      <span className="material-symbols-outlined text-xs notranslate" translate="no">content_copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1 text-rose-500 hover:text-rose-400 cursor-pointer"
                      title="Remove Item"
                    >
                      <span className="material-symbols-outlined text-xs notranslate" translate="no">delete</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="p-2.5 space-y-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                    {/* Kind & Slot */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5">Element Type</label>
                        <select
                          value={item.kind || 'text'}
                          onChange={(e) => handleUpdateItem(idx, { kind: e.target.value as any })}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px]"
                        >
                          <option value="text">Text &amp; CTA</option>
                          <option value="html">Custom HTML Component</option>
                          <option value="image">Image &amp; Caption</option>
                          <option value="icon">Icon + Label</option>
                          <option value="promo">Promo Code Chip</option>
                          <option value="countdown">Countdown Timer</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5">Static Split Slot</label>
                        <select
                          value={item.slot || 'auto'}
                          onChange={(e) => handleUpdateItem(idx, { slot: e.target.value as any })}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px]"
                        >
                          <option value="auto">Auto Flow</option>
                          <option value="left">Left Slot</option>
                          <option value="center">Center Slot</option>
                          <option value="right">Right Slot</option>
                        </select>
                      </div>
                    </div>

                    {/* Text & Formatting */}
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-0.5">Announcement Text</label>
                      <input
                        type="text"
                        value={item.text || ''}
                        onChange={(e) => handleUpdateItem(idx, { text: e.target.value })}
                        placeholder="e.g. Free Express Shipping on orders above ₹1,999"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={item.fontSize || ''}
                        onChange={(e) => handleUpdateItem(idx, { fontSize: e.target.value })}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                        title="Item Font Size"
                      >
                        <option value="">Size: Inherit Bar</option>
                        <option value="10px">10px (XS)</option>
                        <option value="11px">11px (Tiny)</option>
                        <option value="12px">12px (Compact)</option>
                        <option value="13px">13px (Small)</option>
                        <option value="14px">14px (Normal)</option>
                        <option value="16px">16px (Medium)</option>
                        <option value="18px">18px (Large)</option>
                        <option value="20px">20px (XL)</option>
                        <option value="24px">24px (2XL)</option>
                        <option value="28px">28px (Display)</option>
                      </select>
                      <select
                        value={item.fontWeight || ''}
                        onChange={(e) => handleUpdateItem(idx, { fontWeight: e.target.value })}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                        title="Item Font Weight"
                      >
                        <option value="">Weight: Auto</option>
                        <option value="400">Regular</option>
                        <option value="600">Semibold</option>
                        <option value="700">Bold</option>
                        <option value="800">Extrabold</option>
                      </select>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateItem(idx, { italic: !item.italic })}
                          className={`flex-1 rounded border text-[10px] italic font-serif cursor-pointer ${
                            item.italic ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold' : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                          }`}
                          title="Italic"
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateItem(idx, { underline: !item.underline })}
                          className={`flex-1 rounded border text-[10px] underline cursor-pointer ${
                            item.underline ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold' : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                          }`}
                          title="Underline"
                        >
                          U
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateItem(idx, {
                              textTransform: item.textTransform === 'uppercase' ? 'none' : 'uppercase',
                            })
                          }
                          className={`flex-1 rounded border text-[9px] font-bold cursor-pointer ${
                            item.textTransform === 'uppercase' ? 'bg-emerald-500 text-slate-950 border-emerald-500' : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                          }`}
                          title="UPPERCASE"
                        >
                          AA
                        </button>
                      </div>
                    </div>

                    {/* Item Colors */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={item.textColor?.startsWith('#') ? item.textColor : '#FFFFFF'}
                          onChange={(e) => handleUpdateItem(idx, { textColor: e.target.value })}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={item.textColor || ''}
                          onChange={(e) => handleUpdateItem(idx, { textColor: e.target.value })}
                          placeholder="Text color"
                          className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={item.bgColor?.startsWith('#') ? item.bgColor : '#064E3B'}
                          onChange={(e) => handleUpdateItem(idx, { bgColor: e.target.value })}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={item.bgColor || ''}
                          onChange={(e) => handleUpdateItem(idx, { bgColor: e.target.value })}
                          placeholder="Chip BG"
                          className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>

                    {/* HTML Markup Section (for html kind or optional inline HTML) */}
                    <div className="space-y-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-amber-500">HTML Component Markup</label>
                        <div className="flex gap-1 flex-wrap">
                          {HTML_SNIPPET_PRESETS.map((sn) => (
                            <button
                              key={sn.label}
                              type="button"
                              onClick={() => handleUpdateItem(idx, { htmlMarkup: sn.html })}
                              className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[9px] font-semibold cursor-pointer hover:bg-amber-500/25"
                            >
                              +{sn.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        value={item.htmlMarkup || ''}
                        onChange={(e) => handleUpdateItem(idx, { htmlMarkup: e.target.value })}
                        placeholder="<span class='badge'>Custom HTML Widget</span>"
                        className="w-full bg-slate-950 text-emerald-400 font-mono text-[10px] p-2 rounded border border-slate-700 outline-none"
                        spellCheck={false}
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={item.bootstrapClasses || ''}
                          onChange={(e) => handleUpdateItem(idx, { bootstrapClasses: e.target.value })}
                          placeholder="Bootstrap classes"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
                        />
                        <input
                          type="text"
                          value={item.customCss || ''}
                          onChange={(e) => handleUpdateItem(idx, { customCss: e.target.value })}
                          placeholder="Scoped CSS"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>

                    {/* Image Controls */}
                    <div className="space-y-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                      <MediaUploadZone
                        label="Item Image / Thumbnail"
                        value={item.imageUrl || ''}
                        onChange={(url) => handleUpdateItem(idx, { imageUrl: url })}
                        assetType="media"
                        storeId={storeSlug}
                        accept="image/*"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        <input
                          type="text"
                          value={item.imageWidth || '28px'}
                          onChange={(e) => handleUpdateItem(idx, { imageWidth: e.target.value })}
                          placeholder="W: 28px"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
                          title="Image Width"
                        />
                        <input
                          type="text"
                          value={item.imageHeight || '28px'}
                          onChange={(e) => handleUpdateItem(idx, { imageHeight: e.target.value })}
                          placeholder="H: 28px"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
                          title="Image Height"
                        />
                        <select
                          value={item.imageShape || 'rounded'}
                          onChange={(e) => handleUpdateItem(idx, { imageShape: e.target.value as any })}
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 text-[10px]"
                        >
                          <option value="rounded">Rounded</option>
                          <option value="circle">Circle</option>
                          <option value="square">Square</option>
                          <option value="pill">Pill</option>
                        </select>
                        <select
                          value={item.imagePosition || 'left'}
                          onChange={(e) => handleUpdateItem(idx, { imagePosition: e.target.value as any })}
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 text-[10px]"
                        >
                          <option value="left">Img Left</option>
                          <option value="right">Img Right</option>
                          <option value="only">Img Only</option>
                        </select>
                      </div>
                    </div>

                    {/* Icon Controls */}
                    <div className="grid grid-cols-4 gap-1.5 items-center">
                      <button
                        type="button"
                        onClick={() => openIconGalleryModal((picked) => handleUpdateItem(idx, { icon: picked }), item.icon || 'campaign')}
                        className="col-span-2 px-2 py-1 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-[10px] font-semibold cursor-pointer truncate"
                      >
                        Icon: {item.icon || 'Choose Icon'}
                      </button>
                      <select
                        value={item.iconPosition || 'left'}
                        onChange={(e) => handleUpdateItem(idx, { iconPosition: e.target.value as any })}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="top">Top</option>
                        <option value="only">Icon Only</option>
                      </select>
                      <select
                        value={item.iconSize || '16px'}
                        onChange={(e) => handleUpdateItem(idx, { iconSize: e.target.value })}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                      >
                        <option value="14px">14px</option>
                        <option value="16px">16px</option>
                        <option value="20px">20px</option>
                        <option value="24px">24px</option>
                        <option value="32px">32px</option>
                      </select>
                    </div>

                    {/* Promo Code & Countdown & Badge & CTA */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={item.promoCode || ''}
                        onChange={(e) => handleUpdateItem(idx, { promoCode: e.target.value.toUpperCase() })}
                        placeholder="Promo Code (e.g. SAVE15)"
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
                      />
                      <input
                        type="text"
                        value={item.badgeText || ''}
                        onChange={(e) => handleUpdateItem(idx, { badgeText: e.target.value })}
                        placeholder="Badge Pill (e.g. LIVE)"
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[10px]"
                      />
                    </div>
                    {(item.kind === 'countdown' || item.countdownTarget) && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={item.countdownLabel || ''}
                          onChange={(e) => handleUpdateItem(idx, { countdownLabel: e.target.value })}
                          placeholder="Timer label (Ends in)"
                          className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[10px]"
                        />
                        <input
                          type="datetime-local"
                          value={item.countdownTarget ? item.countdownTarget.slice(0, 16) : ''}
                          onChange={(e) => handleUpdateItem(idx, { countdownTarget: e.target.value })}
                          className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[10px]"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={item.ctaText || ''}
                        onChange={(e) => handleUpdateItem(idx, { ctaText: e.target.value })}
                        placeholder="CTA Label"
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[10px]"
                      />
                      <input
                        type="text"
                        value={item.linkUrl || ''}
                        onChange={(e) => handleUpdateItem(idx, { linkUrl: e.target.value })}
                        placeholder="/shop"
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
                      />
                      <select
                        value={item.ctaStyle || 'link'}
                        onChange={(e) => handleUpdateItem(idx, { ctaStyle: e.target.value as any })}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                      >
                        <option value="link">Link</option>
                        <option value="pill">Pill</option>
                        <option value="outline">Outline</option>
                        <option value="solid">Solid</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </AccordionGroup>

      {/* Nested Child Components inside Announcement Bar */}
      <AccordionGroup
        id="ab_nest"
        title="Nest Standalone Canvas Blocks"
        icon="add_box"
        openKey={studioAccordion.openKey}
        onToggle={studioAccordion.toggle}
      >
        <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => handleInsertChildBlock('custom-html')}
              className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 text-[10px] font-semibold cursor-pointer"
            >
              + Nest HTML Block
            </button>
            <button
              type="button"
              onClick={() => handleInsertChildBlock('image')}
              className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-[10px] font-semibold cursor-pointer"
            >
              + Nest Image Block
            </button>
            <button
              type="button"
              onClick={() => handleInsertChildBlock('icon-box')}
              className="px-2 py-1 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 border border-indigo-500/30 text-[10px] font-semibold cursor-pointer"
            >
              + Nest Icon Block
            </button>
            <button
              type="button"
              onClick={() => handleInsertChildBlock('button')}
              className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[10px] font-semibold cursor-pointer"
            >
              + Nest Button
            </button>
          </div>
      </AccordionGroup>
    </div>
  );
};
