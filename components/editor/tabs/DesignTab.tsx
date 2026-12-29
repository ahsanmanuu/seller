'use client';

import React from 'react';
import { ComponentNode, StyleOverride } from '@/lib/schemas/blueprint';
import { getComponentDefinition } from '@/components/registry';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface DesignTabProps {
  node: ComponentNode;
  onUpdateStyles: (styles: Partial<StyleOverride>) => void;
  onUpdateProps?: (props: Record<string, any>) => void;
  onUpdateResponsiveStyles?: (responsiveStyles: Record<string, any>) => void;
}

// Preset gradients for background
const GRADIENT_PRESETS = [
  { label: 'None (Solid / Inherit)', value: '' },
  { label: 'No Color Fill (Transparent)', value: 'transparent' },
  { label: 'Emerald Mint', value: 'linear-gradient(135deg, #10B981, #047857)' },
  { label: 'Royal Violet', value: 'linear-gradient(135deg, #8B5CF6, #4C1D95)' },
  { label: 'Sunset Amber', value: 'linear-gradient(135deg, #F59E0B, #B45309)' },
  { label: 'Midnight Slate', value: 'linear-gradient(135deg, #0F172A, #020617)' },
  { label: 'Rose Gold', value: 'linear-gradient(135deg, #F43F5E, #9F1239)' },
];

export const DesignTab: React.FC<DesignTabProps> = ({
  node,
  onUpdateStyles,
  onUpdateProps,
  onUpdateResponsiveStyles,
}) => {
  const [activeViewportKey, setActiveViewportKey] = React.useState<'desktop' | 'tablet' | 'mobile'>('mobile');
  const [activeHeadingTag, setActiveHeadingTag] = React.useState<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'>('h2');
  const [gradAngle, setGradAngle] = React.useState<string>('135deg');
  const [gradStart, setGradStart] = React.useState<string>('#0F172A');
  const [gradEnd, setGradEnd] = React.useState<string>('#064E3B');
  React.useEffect(() => {
    setActiveViewportKey('mobile');
  }, [node.id]);
  const styles = node.styles || {};
  const props = node.props || {};

  const handleStyleChange = (key: keyof StyleOverride, value: any) => {
    onUpdateStyles({
      ...styles,
      [key]: value,
    });
  };

  const caps = getComponentInspectorCapabilities(node);
  const isButtonComponent = node.type === 'button';
  const isBadgeComponent = node.type === 'badge';
  const definition = getComponentDefinition(node.type);
  const styleControls = (definition?.editableControls || []).filter((c) => c.category === 'styles');
  const styleControlNames = new Set(styleControls.map((c) => c.name));
  const isProductCardLike = node.type === 'product-grid' || node.type === 'product-card';
  const hasAnyVariationSection =
    (isButtonComponent && onUpdateProps) ||
    (isBadgeComponent && onUpdateProps) ||
    caps.hasBadgeSupport ||
    caps.hasImageFit;

  const defaultDesignGroup = isProductCardLike
    ? 'product_card_studio'
    : styleControls.length > 0
      ? 'component_styles'
      : caps.hasTypography
        ? 'typography'
        : 'surface';
  const designAccordion = useExclusiveAccordion(defaultDesignGroup);

  return (
    <div className="space-y-2.5 text-xs">
      {caps.isHtmlComponent && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-amber-500 text-[11px]">
            <span className="material-symbols-outlined text-sm" translate="no">code_blocks</span>
            <span>Custom HTML Block Styling</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Irrelevant card, icon, and badge controls are hidden for raw HTML blocks. Use the wrapper Background, Border, and Opacity below, or edit scoped CSS in the HTML tab.
          </p>
        </div>
      )}

      {/* 0a. Product Card Shape, Formatting & CTA Quick Studio */}
      {isProductCardLike && onUpdateProps && (
        <AccordionGroup
          id="product_card_studio"
          title="Product Card Shape & Formatting"
          badge="Live Style"
          icon="style"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">Card Visual Theme</label>
              <select
                value={props.cardStyle || 'bordered'}
                onChange={(e) => onUpdateProps({ ...props, cardStyle: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer text-[11px]"
              >
                <option value="bordered">Bordered Classic</option>
                <option value="minimal">Minimalist Clean</option>
                <option value="elevated">Soft Elevated</option>
                <option value="artisanal">Artisanal Rounded</option>
                <option value="glass">Glassmorphic Frost</option>
                <option value="outlined-bold">Sharp Editorial</option>
                <option value="neo-brutalist">Neo Brutalist</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">Media / Image Shape</label>
              <select
                value={props.imageShape || 'square'}
                onChange={(e) => onUpdateProps({ ...props, imageShape: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer text-[11px]"
              >
                <option value="square">1:1 Square</option>
                <option value="portrait">3:4 Portrait</option>
                <option value="landscape">4:3 Landscape</option>
                <option value="tall">2:3 Editorial Tall</option>
                <option value="rounded-2xl">Soft Rounded</option>
                <option value="squircle">Squircle Frame</option>
                <option value="circle">Circle Frame</option>
                <option value="arched">Atelier Arch</option>
                <option value="pill">Pill Capsule</option>
              </select>
            </div>
          </div>

          {/* Card Corner Presets */}
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300 font-medium">Card Corner Shape</label>
            <div className="grid grid-cols-5 gap-1">
              {[
                { label: 'Sharp', val: '0px' },
                { label: 'Soft', val: '10px' },
                { label: 'Round', val: '18px' },
                { label: 'Squircle', val: '28px' },
                { label: 'Pill', val: '36px' },
              ].map((shape) => {
                const active = (styles.cardRadius || styles.borderRadius || '') === shape.val;
                return (
                  <button
                    key={shape.label}
                    type="button"
                    onClick={() =>
                      onUpdateStyles({ ...styles, cardRadius: shape.val, borderRadius: shape.val })
                    }
                    className={`py-1 px-1 rounded text-[10px] font-semibold border transition cursor-pointer ${active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-500/50'
                      }`}
                  >
                    {shape.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">Card Shadow</label>
              <select
                value={styles.cardShadow || ''}
                onChange={(e) => handleStyleChange('cardShadow', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer text-[11px]"
              >
                <option value="">Theme Default</option>
                <option value="none">Flat (None)</option>
                <option value="0 2px 10px rgba(0,0,0,0.12)">Soft Lift</option>
                <option value="0 10px 28px rgba(0,0,0,0.22)">Elevated Floating</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">Card Padding</label>
              <select
                value={styles.cardPadding || ''}
                onChange={(e) => handleStyleChange('cardPadding', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer text-[11px]"
              >
                <option value="">Default (16px)</option>
                <option value="10px">Compact (10px)</option>
                <option value="16px">Standard (16px)</option>
                <option value="22px">Spacious (22px)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">CTA Button Bg</label>
              <div className="flex gap-1.5 items-center">
                <input
                  type="color"
                  value={styles.ctaBgColor?.startsWith('#') ? styles.ctaBgColor : '#10B981'}
                  onChange={(e) => handleStyleChange('ctaBgColor', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.ctaBgColor || ''}
                  onChange={(e) => handleStyleChange('ctaBgColor', e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">CTA Text Color</label>
              <div className="flex gap-1.5 items-center">
                <input
                  type="color"
                  value={styles.ctaTextColor?.startsWith('#') ? styles.ctaTextColor : '#FFFFFF'}
                  onChange={(e) => handleStyleChange('ctaTextColor', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.ctaTextColor || ''}
                  onChange={(e) => handleStyleChange('ctaTextColor', e.target.value)}
                  placeholder="#FFFFFF"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>
          </div>
        </AccordionGroup>
      )}

      {/* 0. Component-Specific Style Controls (Navigation, Announcement, Cards, etc.) */}
      {styleControls.length > 0 && (
        <AccordionGroup
          id="component_styles"
          title={`${definition?.label || node.type} Styles`}
          badge={styleControls.length}
          icon="tune"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >
          {styleControls.map((ctrl) => {
            const rawVal = (styles as Record<string, any>)[ctrl.name];
            const val = rawVal !== undefined ? rawVal : ctrl.defaultValue ?? '';

            if (ctrl.type === 'color') {
              const isTransparent = val === 'transparent';
              const fallbackHex = typeof ctrl.defaultValue === 'string' && ctrl.defaultValue.startsWith('#') ? ctrl.defaultValue : '#0F172A';
              return (
                <div key={ctrl.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-700 dark:text-slate-300 font-medium">{ctrl.label}</label>
                    <button
                      type="button"
                      onClick={() => handleStyleChange(ctrl.name as keyof StyleOverride, isTransparent ? '' : 'transparent')}
                      className="text-[10px] text-slate-500 hover:text-emerald-500 cursor-pointer"
                    >
                      {isTransparent ? 'Reset' : 'Transparent'}
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={typeof val === 'string' && val.startsWith('#') ? val : fallbackHex}
                      onChange={(e) => handleStyleChange(ctrl.name as keyof StyleOverride, e.target.value)}
                      className="w-8 h-8 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={String(val)}
                      onChange={(e) => handleStyleChange(ctrl.name as keyof StyleOverride, e.target.value)}
                      placeholder={fallbackHex}
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>
              );
            }

            if (ctrl.type === 'number') {
              return (
                <div key={ctrl.name} className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300 font-medium">{ctrl.label}</label>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) => handleStyleChange(ctrl.name as keyof StyleOverride, e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
              );
            }

            if (ctrl.type === 'select' && ctrl.options) {
              return (
                <div key={ctrl.name} className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300 font-medium">{ctrl.label}</label>
                  <select
                    value={String(val)}
                    onChange={(e) => {
                      const matched = ctrl.options?.find((opt) => String(opt.value) === e.target.value);
                      handleStyleChange(ctrl.name as keyof StyleOverride, matched ? matched.value : e.target.value);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    {ctrl.options.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }

            return (
              <div key={ctrl.name} className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300 font-medium">{ctrl.label}</label>
                <input
                  type="text"
                  value={String(val)}
                  onChange={(e) => handleStyleChange(ctrl.name as keyof StyleOverride, e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 outline-none"
                />
              </div>
            );
          })}
        </AccordionGroup>
      )}
      {/* 1. Typography Section */}
      {caps.hasTypography && (
        <AccordionGroup
          id="typography"
          title="Typography & Face Style"
          icon="text_fields"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >

          {/* Font Family / Face Style */}
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Font Face / Typeface</label>
            <select
              value={styles.fontFamily || ''}
              onChange={(e) => handleStyleChange('fontFamily', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer font-sans"
            >
              <option value="">Default (Inherit from Theme)</option>
              <option value="'Playfair Display', serif">Playfair Display (Luxury Serif)</option>
              <option value="'Cinzel', serif">Cinzel (Royal Heritage Serif)</option>
              <option value="'Cormorant Garamond', serif">Cormorant Garamond (Artisanal Serif)</option>
              <option value="'Outfit', sans-serif">Outfit (Modern Clean Sans)</option>
              <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta Sans (SellerHub Tech)</option>
              <option value="'Inter', sans-serif">Inter (Precision Sans)</option>
              <option value="'Space Grotesk', sans-serif">Space Grotesk (Modern Brutalist)</option>
              <option value="'Syne', sans-serif">Syne (High-Fashion Geometric)</option>
              <option value="'Montserrat', sans-serif">Montserrat (Bold Classic)</option>
              <option value="'Caveat', cursive">Caveat (Artisan Handwriting)</option>
              <option value="ui-monospace, monospace">Monospace (Terminal / Code)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {!styleControlNames.has('fontSize') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-slate-700 dark:text-slate-300">Font Size</label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const cur = parseInt(String(styles.fontSize || '14px'), 10) || 14;
                        handleStyleChange('fontSize', `${Math.max(9, cur - 1)}px`);
                      }}
                      className="px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold cursor-pointer"
                      title="Decrease Font Size"
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = parseInt(String(styles.fontSize || '14px'), 10) || 14;
                        handleStyleChange('fontSize', `${Math.min(96, cur + 1)}px`);
                      }}
                      className="px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold cursor-pointer"
                      title="Increase Font Size"
                    >
                      A+
                    </button>
                  </div>
                </div>
                <select
                  value={styles.fontSize || ''}
                  onChange={(e) => handleStyleChange('fontSize', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="">Default</option>
                  {styles.fontSize &&
                    !['10px', '11px', '12px', '13px', '14px', '15px', '16px', '18px', '20px', '24px', '32px', '48px', '64px'].includes(String(styles.fontSize)) && (
                      <option value={styles.fontSize}>{styles.fontSize} (Custom)</option>
                    )}
                  <option value="10px">10px (Micro)</option>
                  <option value="11px">11px (Tiny)</option>
                  <option value="12px">12px (Compact)</option>
                  <option value="13px">13px (Small)</option>
                  <option value="14px">14px (Body)</option>
                  <option value="15px">15px (Normal)</option>
                  <option value="16px">16px (Standard)</option>
                  <option value="18px">18px (Medium)</option>
                  <option value="20px">20px (Subheading)</option>
                  <option value="24px">24px (Large)</option>
                  <option value="32px">32px (X-Large)</option>
                  <option value="48px">48px (Hero)</option>
                  <option value="64px">64px (Display)</option>
                </select>
                <input
                  type="text"
                  value={styles.fontSize || ''}
                  onChange={(e) => handleStyleChange('fontSize', e.target.value)}
                  placeholder="Custom e.g. 14px or 1.1rem"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Font Weight</label>
              <select
                value={String(styles.fontWeight || '')}
                onChange={(e) => handleStyleChange('fontWeight', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Default</option>
                <option value="400">Regular (400)</option>
                <option value="500">Medium (500)</option>
                <option value="600">Semibold (600)</option>
                <option value="700">Bold (700)</option>
                <option value="800">Extrabold (800)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Text Align</label>
              <select
                value={styles.textAlign || 'left'}
                onChange={(e) => handleStyleChange('textAlign', e.target.value as any)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
                <option value="justify">Justify</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Text Transform</label>
              <select
                value={styles.textTransform || 'none'}
                onChange={(e) => handleStyleChange('textTransform', e.target.value as any)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="none">None</option>
                <option value="uppercase">UPPERCASE</option>
                <option value="capitalize">Capitalize</option>
                <option value="lowercase">lowercase</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Letter Spacing</label>
              <select
                value={styles.letterSpacing || ''}
                onChange={(e) => handleStyleChange('letterSpacing', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Normal (0)</option>
                <option value="-0.02em">Tight (-0.02em)</option>
                <option value="0.05em">Wide (0.05em)</option>
                <option value="0.1em">Spaced (0.1em)</option>
                <option value="0.2em">Expanded (0.2em)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Line Height</label>
              <select
                value={styles.lineHeight || ''}
                onChange={(e) => handleStyleChange('lineHeight', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Normal (1.5)</option>
                <option value="1">Tight (1.0)</option>
                <option value="1.25">Snug (1.25)</option>
                <option value="1.6">Relaxed (1.6)</option>
                <option value="2">Loose (2.0)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Font Style</label>
              <select
                value={(styles as any).fontStyle || 'normal'}
                onChange={(e) => handleStyleChange('fontStyle' as any, e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="normal">Normal</option>
                <option value="italic">Italic</option>
                <option value="oblique">Oblique</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Text Decoration</label>
              <select
                value={(styles as any).textDecoration || 'none'}
                onChange={(e) => handleStyleChange('textDecoration' as any, e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="none">None</option>
                <option value="underline">Underline</option>
                <option value="line-through">Strikethrough</option>
                <option value="overline">Overline</option>
                <option value="underline overline">Underline + Overline</option>
              </select>
            </div>
          </div>

          {/* Text Decoration Details (Style, Color, Thickness) */}
          {Boolean((styles as any).textDecoration && (styles as any).textDecoration !== 'none') && (
            <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">Line Style</label>
                <select
                  value={(styles as any).textDecorationStyle || 'solid'}
                  onChange={(e) => handleStyleChange('textDecorationStyle' as any, e.target.value)}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                >
                  <option value="solid">Solid</option>
                  <option value="double">Double</option>
                  <option value="dotted">Dotted</option>
                  <option value="dashed">Dashed</option>
                  <option value="wavy">Wavy</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">Line Color</label>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={(styles as any).textDecorationColor?.startsWith('#') ? (styles as any).textDecorationColor : '#10B981'}
                    onChange={(e) => handleStyleChange('textDecorationColor' as any, e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                  />
                  {(styles as any).textDecorationColor && (
                    <button
                      type="button"
                      onClick={() => handleStyleChange('textDecorationColor' as any, '')}
                      className="text-[9px] text-rose-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">Thickness</label>
                <select
                  value={(styles as any).textDecorationThickness || ''}
                  onChange={(e) => handleStyleChange('textDecorationThickness' as any, e.target.value)}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                >
                  <option value="">Auto</option>
                  <option value="1px">1px</option>
                  <option value="2px">2px</option>
                  <option value="3px">3px</option>
                  <option value="4px">4px</option>
                </select>
              </div>
            </div>
          )}

          {/* Individual Heading Levels (H1 – H6) Controls */}
          <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Individual Headings (H1–H6)
              </label>
              <select
                value={String((styles as any).headingFontWeight || '')}
                onChange={(e) => handleStyleChange('headingFontWeight' as any, e.target.value)}
                className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                title="Heading Font Weight"
              >
                <option value="">Weight: Auto</option>
                <option value="400">400</option>
                <option value="500">500</option>
                <option value="600">600</option>
                <option value="700">700</option>
                <option value="800">800</option>
                <option value="900">900</option>
              </select>
            </div>

            <div className="grid grid-cols-6 gap-1">
              {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((tag) => {
                const hasCustom = Boolean((styles as any)[`${tag}Size`] || (styles as any)[`${tag}Color`] || (styles as any)[`${tag}TextDecoration`]);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveHeadingTag(tag)}
                    className={`py-1 rounded text-[10px] font-bold uppercase border cursor-pointer transition-colors ${
                      activeHeadingTag === tag
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : hasCustom
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {(() => {
              const sizeKey = `${activeHeadingTag}Size` as keyof StyleOverride;
              const colorKey = `${activeHeadingTag}Color` as keyof StyleOverride;
              const decKey = `${activeHeadingTag}TextDecoration` as keyof StyleOverride;
              const curSize = String((styles as any)[sizeKey] || '');
              const curColor = String((styles as any)[colorKey] || '');
              const curDec = String((styles as any)[decKey] || 'none');
              return (
                <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 uppercase">{activeHeadingTag} Size</span>
                      <div className="flex gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const n = parseInt(curSize || '20', 10) || 20;
                            handleStyleChange(sizeKey, `${Math.max(10, n - 2)}px`);
                          }}
                          className="px-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[9px] font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const n = parseInt(curSize || '20', 10) || 20;
                            handleStyleChange(sizeKey, `${Math.min(96, n + 2)}px`);
                          }}
                          className="px-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[9px] font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={curSize}
                      onChange={(e) => handleStyleChange(sizeKey, e.target.value)}
                      placeholder="e.g. 24px"
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 uppercase block">{activeHeadingTag} Color</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={curColor.startsWith('#') ? curColor : '#F8FAFC'}
                        onChange={(e) => handleStyleChange(colorKey, e.target.value)}
                        className="w-7 h-7 rounded cursor-pointer border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                      />
                      {curColor && (
                        <button
                          type="button"
                          onClick={() => handleStyleChange(colorKey, '')}
                          className="text-[9px] text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 uppercase block">{activeHeadingTag} Line</span>
                    <select
                      value={curDec}
                      onChange={(e) => handleStyleChange(decKey, e.target.value === 'none' ? '' : e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="none">None</option>
                      <option value="underline">Underline</option>
                      <option value="line-through">Strike</option>
                      <option value="overline">Overline</option>
                    </select>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Individual Paragraph (P) Customization — Header, Footer, Cards, Slider, All Sections */}
          {caps.canEditParagraph && (
            <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Individual Paragraph (&lt;p&gt;) Style
                </label>
                {(Boolean((styles as any).pSize) || Boolean((styles as any).pColor)) && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStyles({
                        ...styles,
                        pSize: '',
                        pColor: '',
                        pFontWeight: '',
                        pFontFamily: '',
                        pLineHeight: '',
                        pTextDecoration: '',
                      } as any)
                    }
                    className="text-[9px] text-rose-500 hover:underline cursor-pointer"
                  >
                    Reset P
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-500 block">P Size</span>
                  <input
                    type="text"
                    value={String((styles as any).pSize || '')}
                    onChange={(e) => handleStyleChange('pSize' as any, e.target.value)}
                    placeholder="14px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">P Color</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={String((styles as any).pColor || '').startsWith('#') ? (styles as any).pColor : '#94A3B8'}
                      onChange={(e) => handleStyleChange('pColor' as any, e.target.value)}
                      className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={String((styles as any).pColor || '')}
                      onChange={(e) => handleStyleChange('pColor' as any, e.target.value)}
                      placeholder="#94A3B8"
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] font-mono outline-none"
                    />
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">P Weight</span>
                  <select
                    value={String((styles as any).pFontWeight || '')}
                    onChange={(e) => handleStyleChange('pFontWeight' as any, e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] outline-none"
                  >
                    <option value="">Auto</option>
                    <option value="400">400</option>
                    <option value="500">500</option>
                    <option value="600">600</option>
                    <option value="700">700</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">P Line H.</span>
                  <select
                    value={String((styles as any).pLineHeight || '')}
                    onChange={(e) => handleStyleChange('pLineHeight' as any, e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] outline-none"
                  >
                    <option value="">Auto</option>
                    <option value="1.2">1.2</option>
                    <option value="1.4">1.4</option>
                    <option value="1.6">1.6</option>
                    <option value="1.8">1.8</option>
                    <option value="2">2.0</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">P Line</span>
                  <select
                    value={String((styles as any).pTextDecoration || 'none')}
                    onChange={(e) => handleStyleChange('pTextDecoration' as any, e.target.value === 'none' ? '' : e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] outline-none"
                  >
                    <option value="none">None</option>
                    <option value="underline">Underline</option>
                    <option value="line-through">Strike</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">P Font</span>
                  <select
                    value={String((styles as any).pFontFamily || '')}
                    onChange={(e) => handleStyleChange('pFontFamily' as any, e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] outline-none"
                  >
                    <option value="">Inherit</option>
                    <option value="'Inter', sans-serif">Inter</option>
                    <option value="'Outfit', sans-serif">Outfit</option>
                    <option value="'Plus Jakarta Sans', sans-serif">Jakarta</option>
                    <option value="'Playfair Display', serif">Playfair</option>
                    <option value="'Cormorant Garamond', serif">Cormorant</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Individual Card Text Customization (Title, Price, Subtitle) */}
          {(node.type === 'product-card' ||
            node.type === 'product-grid' ||
            node.type === 'collection-list' ||
            node.type === 'category-tile' ||
            node.type === 'video-cards' ||
            node.type.includes('card')) && (
            <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 block">
                Card Individual Text Styles
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Title Size</span>
                  <input
                    type="text"
                    value={String((styles as any).cardTitleSize || '')}
                    onChange={(e) => handleStyleChange('cardTitleSize' as any, e.target.value)}
                    placeholder="16px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Title Color</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={(styles as any).cardTitleColor?.startsWith('#') ? (styles as any).cardTitleColor : '#F8FAFC'}
                      onChange={(e) => handleStyleChange('cardTitleColor' as any, e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                    />
                    {(styles as any).cardTitleColor && (
                      <button type="button" onClick={() => handleStyleChange('cardTitleColor' as any, '')} className="text-[9px] text-rose-500 cursor-pointer">×</button>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Title Line</span>
                  <select
                    value={(styles as any).cardTitleDecoration || 'none'}
                    onChange={(e) => handleStyleChange('cardTitleDecoration' as any, e.target.value === 'none' ? '' : e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="none">None</option>
                    <option value="underline">Underline</option>
                    <option value="line-through">Strike</option>
                    <option value="overline">Overline</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Price Size</span>
                  <input
                    type="text"
                    value={String((styles as any).cardPriceSize || '')}
                    onChange={(e) => handleStyleChange('cardPriceSize' as any, e.target.value)}
                    placeholder="14px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Price Color</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={(styles as any).cardPriceColor?.startsWith('#') ? (styles as any).cardPriceColor : '#10B981'}
                      onChange={(e) => handleStyleChange('cardPriceColor' as any, e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                    />
                    {(styles as any).cardPriceColor && (
                      <button type="button" onClick={() => handleStyleChange('cardPriceColor' as any, '')} className="text-[9px] text-rose-500 cursor-pointer">×</button>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Price Line</span>
                  <select
                    value={(styles as any).cardPriceDecoration || 'none'}
                    onChange={(e) => handleStyleChange('cardPriceDecoration' as any, e.target.value === 'none' ? '' : e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1 py-1 text-[10px] text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="none">None</option>
                    <option value="underline">Underline</option>
                    <option value="line-through">Strike</option>
                    <option value="overline">Overline</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Meta / Subtitle Size</span>
                  <input
                    type="text"
                    value={String((styles as any).cardSubtitleSize || '')}
                    onChange={(e) => handleStyleChange('cardSubtitleSize' as any, e.target.value)}
                    placeholder="11px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Meta / Subtitle Color</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={(styles as any).cardSubtitleColor?.startsWith('#') ? (styles as any).cardSubtitleColor : '#94A3B8'}
                      onChange={(e) => handleStyleChange('cardSubtitleColor' as any, e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                    />
                    {(styles as any).cardSubtitleColor && (
                      <button type="button" onClick={() => handleStyleChange('cardSubtitleColor' as any, '')} className="text-[9px] text-rose-500 cursor-pointer">×</button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Text Colors Grid */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Primary Text Color</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={
                    styles.textColor?.startsWith('#')
                      ? styles.textColor
                      : styles.color?.startsWith('#')
                        ? styles.color
                        : '#F8FAFC'
                  }
                  onChange={(e) =>
                    onUpdateStyles({
                      ...styles,
                      color: e.target.value,
                      textColor: e.target.value,
                    })
                  }
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.textColor || styles.color || ''}
                  onChange={(e) =>
                    onUpdateStyles({
                      ...styles,
                      color: e.target.value,
                      textColor: e.target.value,
                    })
                  }
                  placeholder="#F8FAFC"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Heading Color</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={styles.headingColor?.startsWith('#') ? styles.headingColor : '#FFFFFF'}
                  onChange={(e) => handleStyleChange('headingColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.headingColor || ''}
                  onChange={(e) => handleStyleChange('headingColor', e.target.value)}
                  placeholder="#FFFFFF"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Muted / Subtitle Color</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={styles.mutedColor?.startsWith('#') ? styles.mutedColor : '#94A3B8'}
                  onChange={(e) => handleStyleChange('mutedColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.mutedColor || ''}
                  onChange={(e) => handleStyleChange('mutedColor', e.target.value)}
                  placeholder="#94A3B8"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Accent / Price Color</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={styles.accentColor?.startsWith('#') ? styles.accentColor : '#10B981'}
                  onChange={(e) => handleStyleChange('accentColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={styles.accentColor || ''}
                  onChange={(e) => handleStyleChange('accentColor', e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Link Color & Universal Button Colors */}
          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 block">Link Color</label>
              <div className="flex gap-1 items-center">
                <input
                  type="color"
                  value={(styles as any).linkColor?.startsWith('#') ? (styles as any).linkColor : '#10B981'}
                  onChange={(e) => handleStyleChange('linkColor' as any, e.target.value)}
                  className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={(styles as any).linkColor || ''}
                  onChange={(e) => handleStyleChange('linkColor' as any, e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 block">Button BG</label>
              <div className="flex gap-1 items-center">
                <input
                  type="color"
                  value={styles.ctaBgColor?.startsWith('#') ? styles.ctaBgColor : '#10B981'}
                  onChange={(e) => handleStyleChange('ctaBgColor', e.target.value)}
                  className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={styles.ctaBgColor || ''}
                  onChange={(e) => handleStyleChange('ctaBgColor', e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 block">Button Text</label>
              <div className="flex gap-1 items-center">
                <input
                  type="color"
                  value={styles.ctaTextColor?.startsWith('#') ? styles.ctaTextColor : '#FFFFFF'}
                  onChange={(e) => handleStyleChange('ctaTextColor', e.target.value)}
                  className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={styles.ctaTextColor || ''}
                  onChange={(e) => handleStyleChange('ctaTextColor', e.target.value)}
                  placeholder="#FFFFFF"
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                />
              </div>
            </div>
          </div>

          {/* Button & Link Text Sizing across Sections, Subsections & HTML */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 block">Button Text Size</label>
              <input
                type="text"
                value={String((styles as any).buttonFontSize || '')}
                onChange={(e) => handleStyleChange('buttonFontSize' as any, e.target.value)}
                placeholder="e.g. 13px"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 font-mono text-[10px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 block">Link Text Size</label>
              <input
                type="text"
                value={String((styles as any).linkFontSize || '')}
                onChange={(e) => handleStyleChange('linkFontSize' as any, e.target.value)}
                placeholder="e.g. 13px"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 font-mono text-[10px]"
              />
            </div>
          </div>

          {/* Sections & Subsections: H1–H6 Sizing, Tag Level & Custom Coloring */}
          <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                H1 – H6 Sizes &amp; Custom Colors
              </span>
              {onUpdateProps && (
                <select
                  value={props.headingTag || ''}
                  onChange={(e) => onUpdateProps({ headingTag: e.target.value || undefined })}
                  className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                  title="Heading Tag Level for this section / subsection"
                >
                  <option value="">Tag: Auto</option>
                  <option value="h1">Tag: H1</option>
                  <option value="h2">Tag: H2</option>
                  <option value="h3">Tag: H3</option>
                  <option value="h4">Tag: H4</option>
                  <option value="h5">Tag: H5</option>
                  <option value="h6">Tag: H6</option>
                </select>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1">
              {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((tag) => {
                const hasCustom = Boolean((styles as any)[`${tag}Size`] || (styles as any)[`${tag}Color`]);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveHeadingTag(tag)}
                    className={`py-1 rounded-md border text-[10px] font-bold uppercase cursor-pointer transition-all relative ${
                      activeHeadingTag === tag
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-xs'
                        : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
                    }`}
                  >
                    {tag}
                    {hasCustom && (
                      <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {(() => {
              const sizeKey = `${activeHeadingTag}Size` as keyof StyleOverride;
              const colorKey = `${activeHeadingTag}Color` as keyof StyleOverride;
              const curSize = String((styles as any)[sizeKey] || '');
              const curColor = String((styles as any)[colorKey] || '');
              return (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-500 font-semibold uppercase block">
                      {activeHeadingTag} Size
                    </label>
                    <select
                      value={curSize}
                      onChange={(e) => handleStyleChange(sizeKey, e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-[10px]"
                    >
                      <option value="">Default ({activeHeadingTag.toUpperCase()})</option>
                      {['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '36px', '42px', '48px', '56px', '64px'].map((px) => (
                        <option key={px} value={px}>{px}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={curSize}
                      onChange={(e) => handleStyleChange(sizeKey, e.target.value)}
                      placeholder="Custom e.g. 28px or 2rem"
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[10px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] text-slate-500 font-semibold uppercase">
                        {activeHeadingTag} Custom Color
                      </label>
                      {curColor && (
                        <button
                          type="button"
                          onClick={() => handleStyleChange(colorKey, '')}
                          className="text-[9px] text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex gap-1.5 items-center">
                      <input
                        type="color"
                        value={curColor.startsWith('#') ? curColor : '#FFFFFF'}
                        onChange={(e) => handleStyleChange(colorKey, e.target.value)}
                        className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={curColor}
                        onChange={(e) => handleStyleChange(colorKey, e.target.value)}
                        placeholder="#FFFFFF or var(...)"
                        className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 font-mono text-[10px]"
                      />
                    </div>
                    <div className="flex items-center gap-1 pt-0.5">
                      {['#FFFFFF', '#0F172A', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6'].map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          onClick={() => handleStyleChange(colorKey, sw)}
                          style={{ backgroundColor: sw }}
                          className="w-3.5 h-3.5 rounded-full border border-slate-400/50 cursor-pointer hover:scale-125 transition-transform"
                          title={`Set ${activeHeadingTag.toUpperCase()} color to ${sw}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </AccordionGroup>
      )}

      {/* 2. Colors & Surfaces & Gradients */}
      <AccordionGroup
        id="surface"
        title="Surface & Background"
        icon="palette"
        openKey={designAccordion.openKey}
        onToggle={designAccordion.toggle}
      >

        {/* Card Surface Fill Color */}
        {caps.isCardComponent && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-slate-700 dark:text-slate-300 font-semibold">Card Surface Fill Color</label>
              {styles.cardBgColor === 'transparent' && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Transparent (No Fill)
                </span>
              )}
            </div>
            <div className="flex gap-2 items-center">
              <div className="relative shrink-0">
                <input
                  type="color"
                  value={styles.cardBgColor?.startsWith('#') ? styles.cardBgColor : '#0F172A'}
                  onChange={(e) => handleStyleChange('cardBgColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                {styles.cardBgColor === 'transparent' && (
                  <div
                    className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                    title="No color fill"
                  >
                    <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                  </div>
                )}
              </div>
              <input
                type="text"
                value={styles.cardBgColor || ''}
                onChange={(e) => handleStyleChange('cardBgColor', e.target.value)}
                placeholder="#0F172A or transparent"
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  handleStyleChange(
                    'cardBgColor',
                    styles.cardBgColor === 'transparent' ? '' : 'transparent'
                  )
                }
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer shrink-0 ${styles.cardBgColor === 'transparent'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                title="Set card surface to transparent / no fill"
              >
                <span className="material-symbols-outlined text-xs">block</span>
                <span>No Fill</span>
              </button>
            </div>
            {/* Card Swatches */}
            <div className="flex items-center gap-1 pt-0.5">
              {[
                { label: 'Slate', value: '#0F172A' },
                { label: 'Dark', value: '#020617' },
                { label: 'White', value: '#FFFFFF' },
                { label: 'Cream', value: '#FDFBF7' },
                { label: 'Emerald', value: '#064E3B' },
                { label: 'Violet', value: '#2E1065' },
                { label: 'Amber', value: '#451A03' },
              ].map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => handleStyleChange('cardBgColor', swatch.value)}
                  style={{ backgroundColor: swatch.value }}
                  className="w-4 h-4 rounded-full border border-slate-400/40 hover:scale-125 transition-transform cursor-pointer shrink-0 shadow-xs"
                  title={`Set card fill to ${swatch.label} (${swatch.value})`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Section / Container Background Color */}
        {!styleControlNames.has('backgroundColor') && (
          <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center justify-between">
              <label className="text-slate-700 dark:text-slate-300">Section Background Color</label>
              {styles.backgroundColor === 'transparent' && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Transparent (No Fill)
                </span>
              )}
            </div>
            <div className="flex gap-2 items-center">
              <div className="relative shrink-0">
                <input
                  type="color"
                  value={styles.backgroundColor?.startsWith('#') ? styles.backgroundColor : '#0F172A'}
                  onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                {styles.backgroundColor === 'transparent' && (
                  <div
                    className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                    title="No color fill"
                  >
                    <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                  </div>
                )}
              </div>
              <input
                type="text"
                value={styles.backgroundColor || ''}
                onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
                placeholder="#0F172A, transparent, or var(--color-surface)"
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
            {/* Quick No Color Fill Option */}
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleStyleChange(
                    'backgroundColor',
                    styles.backgroundColor === 'transparent' ? '' : 'transparent'
                  )
                }
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${styles.backgroundColor === 'transparent'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                title="Remove color fill (Set transparent background)"
              >
                <span className="material-symbols-outlined text-xs">block</span>
                <span>No Color Fill (Transparent)</span>
                {styles.backgroundColor === 'transparent' && <span className="material-symbols-outlined text-xs">check</span>}
              </button>
              {styles.backgroundColor && (
                <button
                  type="button"
                  onClick={() => handleStyleChange('backgroundColor', '')}
                  className="px-2 py-1 rounded-md text-[10px] font-medium bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  title="Reset to theme default"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {/* Optional Gradient Picker + Custom 2-Stop Gradient Builder */}
        <div className="space-y-1.5">
          <label className="text-slate-700 dark:text-slate-300">Gradient (Preset or Custom)</label>
          <select
            value={styles.background || ''}
            onChange={(e) => handleStyleChange('background', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            {GRADIENT_PRESETS.map((g) => (
              <option key={g.label} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5 pt-0.5">
            <select
              value={gradAngle}
              onChange={(e) => setGradAngle(e.target.value)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px]"
            >
              <option value="90deg">90° →</option>
              <option value="135deg">135° ↘</option>
              <option value="180deg">180° ↓</option>
              <option value="45deg">45° ↗</option>
            </select>
            <input
              type="color"
              value={gradStart}
              onChange={(e) => setGradStart(e.target.value)}
              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
              title="Gradient Start Color"
            />
            <input
              type="color"
              value={gradEnd}
              onChange={(e) => setGradEnd(e.target.value)}
              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
              title="Gradient End Color"
            />
            <button
              type="button"
              onClick={() => handleStyleChange('background', `linear-gradient(${gradAngle}, ${gradStart}, ${gradEnd})`)}
              className="flex-1 py-1 px-2 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 border border-emerald-500/30 text-[10px] font-bold cursor-pointer"
            >
              Apply Custom Gradient
            </button>
          </div>
        </div>

        {/* Opacity Slider */}
        {(() => {
          const rawOpacity =
            styles.opacity !== undefined && (styles.opacity as unknown) !== ''
              ? Number(styles.opacity)
              : 1;
          const normalizedOpacity = Number.isFinite(rawOpacity)
            ? rawOpacity > 1
              ? Math.min(1, rawOpacity / 100)
              : Math.max(0, rawOpacity)
            : 1;
          return (
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-slate-700 dark:text-slate-300">Opacity</label>
                <span className="font-mono text-slate-500 dark:text-slate-400 text-[11px]">
                  {Math.round(normalizedOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={normalizedOpacity}
                onChange={(e) => handleStyleChange('opacity', parseFloat(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          );
        })()}
      </AccordionGroup>

      {/* 3. Borders & Curvature */}
      <AccordionGroup
        id="borders"
        title="Borders & Shape"
        icon="rounded_corner"
        openKey={designAccordion.openKey}
        onToggle={designAccordion.toggle}
      >

        <div className="grid grid-cols-2 gap-2">
          {!styleControlNames.has('borderRadius') && (
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Corner Radius</label>
              <select
                value={styles.borderRadius || ''}
                onChange={(e) => handleStyleChange('borderRadius', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Default</option>
                <option value="0px">Square (0px)</option>
                <option value="4px">Subtle (4px)</option>
                <option value="8px">Medium (8px)</option>
                <option value="12px">Rounded (12px)</option>
                <option value="16px">Large (16px)</option>
                <option value="24px">Extra Large (24px)</option>
                <option value="9999px">Pill / Circle</option>
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Border Width</label>
            <select
              value={styles.borderWidth || ''}
              onChange={(e) => handleStyleChange('borderWidth', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">None / 0px</option>
              <option value="1px">1px Thin</option>
              <option value="2px">2px Standard</option>
              <option value="4px">4px Bold</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Border Style</label>
            <select
              value={styles.borderStyle || 'solid'}
              onChange={(e) => handleStyleChange('borderStyle', e.target.value as any)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
              <option value="double">Double</option>
              <option value="none">None</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Border Color</label>
            <div className="flex gap-2 items-center">
              <input
                type="color"
                value={styles.borderColor?.startsWith('#') ? styles.borderColor : '#1E293B'}
                onChange={(e) => handleStyleChange('borderColor', e.target.value)}
                className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
              />
              <input
                type="text"
                value={styles.borderColor || ''}
                onChange={(e) => handleStyleChange('borderColor', e.target.value)}
                placeholder="#1E293B"
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Card Border Color */}
        {caps.isCardComponent && (
          <>
            <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
              <label className="text-slate-700 dark:text-slate-300 font-semibold">Card Border Color</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={styles.cardBorderColor?.startsWith('#') ? styles.cardBorderColor : '#1E293B'}
                  onChange={(e) => handleStyleChange('cardBorderColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={styles.cardBorderColor || ''}
                  onChange={(e) => handleStyleChange('cardBorderColor', e.target.value)}
                  placeholder="#1E293B"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            {/* Card Padding & Card Shadow */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Card Padding</label>
                <select
                  value={styles.cardPadding || ''}
                  onChange={(e) => handleStyleChange('cardPadding', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="">Default (Inherit)</option>
                  <option value="8px">Compact (8px)</option>
                  <option value="16px">Standard (16px)</option>
                  <option value="24px">Comfortable (24px)</option>
                  <option value="32px">Spacious (32px)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Card Shadow</label>
                <select
                  value={styles.cardShadow || ''}
                  onChange={(e) => handleStyleChange('cardShadow', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="">Default</option>
                  <option value="none">None</option>
                  <option value="0 1px 3px rgba(0,0,0,0.3)">Small (sm)</option>
                  <option value="0 4px 6px rgba(0,0,0,0.4)">Medium (md)</option>
                  <option value="0 10px 15px rgba(0,0,0,0.5)">Large (lg)</option>
                  <option value="0 20px 25px rgba(0,0,0,0.6)">Deep Elevation</option>
                  <option value="0 0 20px rgba(16,185,129,0.3)">Emerald Glow</option>
                </select>
              </div>
            </div>
          </>
        )}

        {/* Box Shadow */}
        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Section Box Shadow</label>
          <select
            value={styles.boxShadow || ''}
            onChange={(e) => handleStyleChange('boxShadow', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="">None</option>
            <option value="0 1px 3px rgba(0,0,0,0.3)">Small (sm)</option>
            <option value="0 4px 6px rgba(0,0,0,0.4)">Medium (md)</option>
            <option value="0 10px 15px rgba(0,0,0,0.5)">Large (lg)</option>
            <option value="0 20px 25px rgba(0,0,0,0.6)">Extra Large (xl)</option>
            <option value="0 0 20px rgba(16,185,129,0.3)">Emerald Glow</option>
          </select>
        </div>
      </AccordionGroup>

      {/* 4. Interactive Hover & Micro-Animations */}
      {caps.supportsHoverDynamics && (
        <AccordionGroup
          id="hover_dynamics"
          title="Interactive Hover & Dynamics"
          badge="Micro-UX"
          icon="animation"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Hover Scale</label>
              <select
                value={styles.hoverScale || ''}
                onChange={(e) => handleStyleChange('hoverScale', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">None (1.0x)</option>
                <option value="scale(1.02)">Subtle (1.02x)</option>
                <option value="scale(1.05)">Medium (1.05x)</option>
                <option value="scale(1.08)">Prominent (1.08x)</option>
                <option value="scale(0.98)">Press-in (0.98x)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Transition Speed</label>
              <select
                value={styles.transitionDuration || ''}
                onChange={(e) => handleStyleChange('transitionDuration', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Default (200ms)</option>
                <option value="150ms">Fast (150ms)</option>
                <option value="250ms">Smooth (250ms)</option>
                <option value="350ms">Graceful (350ms)</option>
                <option value="500ms">Slow / Cinematic (500ms)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-slate-700 dark:text-slate-300">Hover Background</label>
              {styles.hoverBackgroundColor === 'transparent' && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Transparent (No Fill)
                </span>
              )}
            </div>
            <div className="flex gap-2 items-center">
              <div className="relative shrink-0">
                <input
                  type="color"
                  value={styles.hoverBackgroundColor?.startsWith('#') ? styles.hoverBackgroundColor : '#047857'}
                  onChange={(e) => handleStyleChange('hoverBackgroundColor', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                {styles.hoverBackgroundColor === 'transparent' && (
                  <div
                    className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                    title="No color fill"
                  >
                    <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                  </div>
                )}
              </div>
              <input
                type="text"
                value={styles.hoverBackgroundColor || ''}
                onChange={(e) => handleStyleChange('hoverBackgroundColor', e.target.value)}
                placeholder="e.g. #059669, transparent, or rgba(...)"
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  handleStyleChange(
                    'hoverBackgroundColor',
                    styles.hoverBackgroundColor === 'transparent' ? '' : 'transparent'
                  )
                }
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${styles.hoverBackgroundColor === 'transparent'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                title="Set hover background to transparent / no fill"
              >
                <span className="material-symbols-outlined text-xs">block</span>
                <span>No Color Fill</span>
                {styles.hoverBackgroundColor === 'transparent' && <span className="material-symbols-outlined text-xs">check</span>}
              </button>
              {styles.hoverBackgroundColor && (
                <button
                  type="button"
                  onClick={() => handleStyleChange('hoverBackgroundColor', '')}
                  className="px-1.5 py-0.5 rounded text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear hover background"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Hover Text Color</label>
              <div className="flex gap-1.5 items-center">
                <input
                  type="color"
                  value={styles.hoverColor?.startsWith('#') ? styles.hoverColor : '#FFFFFF'}
                  onChange={(e) => handleStyleChange('hoverColor', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={styles.hoverColor || ''}
                  onChange={(e) => handleStyleChange('hoverColor', e.target.value)}
                  placeholder="#FFF"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Hover Border Color</label>
              <div className="flex gap-1.5 items-center">
                <input
                  type="color"
                  value={styles.hoverBorderColor?.startsWith('#') ? styles.hoverBorderColor : '#10B981'}
                  onChange={(e) => handleStyleChange('hoverBorderColor', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={styles.hoverBorderColor || ''}
                  onChange={(e) => handleStyleChange('hoverBorderColor', e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Hover Shadow Lift</label>
            <select
              value={styles.hoverBoxShadow || ''}
              onChange={(e) => handleStyleChange('hoverBoxShadow', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">None (Maintain Flat)</option>
              <option value="0 10px 25px -5px rgba(0,0,0,0.5)">Soft Lift Shadow</option>
              <option value="0 20px 30px -10px rgba(0,0,0,0.6)">Deep Elevation</option>
              <option value="0 0 25px rgba(16,185,129,0.45)">Emerald Ambient Aura</option>
              <option value="0 0 25px rgba(245,158,11,0.45)">Amber Golden Aura</option>
              <option value="0 0 30px rgba(139,92,246,0.45)">Royal Violet Aura</option>
            </select>
          </div>
        </AccordionGroup>
      )}

      {/* 5. Icon Style, Shape & Placement */}
      {caps.hasIconSupport && (
        <AccordionGroup
          id="icons"
          title="Icon Styling & Geometry"
          badge="Icons"
          icon="interests"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Icon Style</label>
              <select
                value={styles.iconStyle || ''}
                onChange={(e) => handleStyleChange('iconStyle', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Default (Inherit)</option>
                <option value="minimal">Minimalist Stroke</option>
                <option value="filled">Solid Fill</option>
                <option value="duotone">Duotone Heritage</option>
                <option value="glowing">Neon / Glowing</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Icon Placement</label>
              <select
                value={styles.iconPlacement || 'left'}
                onChange={(e) => handleStyleChange('iconPlacement', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="left">Left (Leading)</option>
                <option value="right">Right (Trailing)</option>
                <option value="top">Top (Stacked)</option>
                <option value="center">Center / Standalone</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Icon Shape / Frame</label>
              <select
                value={styles.iconShape || ''}
                onChange={(e) => handleStyleChange('iconShape', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">None (Frameless)</option>
                <option value="circle">Perfect Circle</option>
                <option value="rounded">Rounded Square</option>
                <option value="squircle">Squircle Smooth</option>
                <option value="pill">Pill Capsule</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Icon Size</label>
              <select
                value={styles.iconSize || ''}
                onChange={(e) => handleStyleChange('iconSize', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="">Default (20px)</option>
                <option value="16px">16px (Small)</option>
                <option value="20px">20px (Regular)</option>
                <option value="24px">24px (Medium)</option>
                <option value="32px">32px (Large)</option>
                <option value="48px">48px (Hero / Prominent)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Icon Color</label>
              <div className="flex gap-1.5 items-center">
                <input
                  type="color"
                  value={styles.iconColor?.startsWith('#') ? styles.iconColor : '#10B981'}
                  onChange={(e) => handleStyleChange('iconColor', e.target.value)}
                  className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={styles.iconColor || ''}
                  onChange={(e) => handleStyleChange('iconColor', e.target.value)}
                  placeholder="#10B981"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 dark:text-slate-300">Icon Frame Background</label>
                {styles.iconBgColor === 'transparent' && (
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    No Fill
                  </span>
                )}
              </div>
              <div className="flex gap-1.5 items-center">
                <div className="relative shrink-0">
                  <input
                    type="color"
                    value={styles.iconBgColor?.startsWith('#') ? styles.iconBgColor : '#064E3B'}
                    onChange={(e) => handleStyleChange('iconBgColor', e.target.value)}
                    className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                  />
                  {styles.iconBgColor === 'transparent' && (
                    <div
                      className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                      title="No color fill"
                    >
                      <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  value={styles.iconBgColor || ''}
                  onChange={(e) => handleStyleChange('iconBgColor', e.target.value)}
                  placeholder="#064E3B or transparent"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    handleStyleChange(
                      'iconBgColor',
                      styles.iconBgColor === 'transparent' ? '' : 'transparent'
                    )
                  }
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${styles.iconBgColor === 'transparent'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  title="Transparent / No background fill for icon"
                >
                  <span className="material-symbols-outlined text-xs">block</span>
                  <span>No Color Fill</span>
                  {styles.iconBgColor === 'transparent' && <span className="material-symbols-outlined text-xs">check</span>}
                </button>
                {styles.iconBgColor && (
                  <button
                    type="button"
                    onClick={() => handleStyleChange('iconBgColor', '')}
                    className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    title="Clear icon background"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </AccordionGroup>
      )}

      {/* 4. Specialized Component Styles (Button, Badge/Tag, Image Fit) */}
      {hasAnyVariationSection && (
        <AccordionGroup
          id="variations"
          title="Badges, Tags & Element Variations"
          icon="category"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >

          {isButtonComponent && onUpdateProps && (
            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Button Style</label>
                <select
                  value={props.variant || props.buttonStyle || 'primary'}
                  onChange={(e) => onUpdateProps({ ...props, buttonStyle: e.target.value, variant: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="primary">Primary (Solid / Gradient)</option>
                  <option value="secondary">Secondary (Solid Slate)</option>
                  <option value="outline">Outline Border</option>
                  <option value="ghost">Ghost / Subtle</option>
                  <option value="soft">Soft Tinted</option>
                  <option value="danger">Danger / Urgent</option>
                </select>
              </div>
              {node.type === 'button' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Size</label>
                    <select
                      value={props.size || 'md'}
                      onChange={(e) => onUpdateProps({ ...props, size: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="xs">XS</option>
                      <option value="sm">SM</option>
                      <option value="md">MD</option>
                      <option value="lg">LG</option>
                      <option value="xl">XL</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Shape</label>
                    <select
                      value={props.buttonShape || 'rounded'}
                      onChange={(e) => onUpdateProps({ ...props, buttonShape: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="rounded">Rounded</option>
                      <option value="pill">Pill</option>
                      <option value="square">Square</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {isBadgeComponent && onUpdateProps && (
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Badge Style</label>
              <select
                value={props.variant || 'emerald'}
                onChange={(e) => onUpdateProps({ ...props, variant: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="emerald">Emerald / Success</option>
                <option value="amber">Amber / Warning</option>
                <option value="cyan">Cyan / Info</option>
                <option value="purple">Purple / Royal</option>
                <option value="danger">Danger / Red</option>
              </select>
            </div>
          )}

          {/* Badge / Tag Colors & Transparent Background Setting */}
          {caps.hasBadgeSupport && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 dark:text-slate-300 font-semibold">
                  Badge / Tag Background Color
                </label>
                {styles.badgeBgColor === 'transparent' && (
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Transparent (No Fill)
                  </span>
                )}
              </div>
              <div className="flex gap-2 items-center">
                <div className="relative shrink-0">
                  <input
                    type="color"
                    value={styles.badgeBgColor?.startsWith('#') ? styles.badgeBgColor : '#064E3B'}
                    onChange={(e) => handleStyleChange('badgeBgColor', e.target.value)}
                    className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                  />
                  {styles.badgeBgColor === 'transparent' && (
                    <div
                      className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                      title="Transparent badge background"
                    >
                      <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  value={styles.badgeBgColor || ''}
                  onChange={(e) => handleStyleChange('badgeBgColor', e.target.value)}
                  placeholder="#064E3B or transparent"
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleStyleChange(
                      'badgeBgColor',
                      styles.badgeBgColor === 'transparent' ? '' : 'transparent'
                    )
                  }
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer shrink-0 ${styles.badgeBgColor === 'transparent'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  title="Set badge/tag background to transparent / no fill"
                >
                  <span className="material-symbols-outlined text-xs">block</span>
                  <span>Transparent</span>
                </button>
              </div>
              <div className="flex items-center gap-1 pt-0.5">
                {[
                  { label: 'Transparent', value: 'transparent' },
                  { label: 'Emerald', value: '#064E3B' },
                  { label: 'Mint', value: '#D1FAE5' },
                  { label: 'Amber', value: '#451A03' },
                  { label: 'Slate', value: '#1E293B' },
                  { label: 'White', value: '#FFFFFF' },
                  { label: 'Rose', value: '#881337' },
                ].map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => handleStyleChange('badgeBgColor', swatch.value)}
                    style={{ backgroundColor: swatch.value === 'transparent' ? 'transparent' : swatch.value }}
                    className="w-4 h-4 rounded-full border border-slate-400/50 hover:scale-125 transition-transform cursor-pointer shrink-0 shadow-xs flex items-center justify-center text-[8px]"
                    title={`Set badge background to ${swatch.label}`}
                  >
                    {swatch.value === 'transparent' ? '∅' : null}
                  </button>
                ))}
                {styles.badgeBgColor && (
                  <button
                    type="button"
                    onClick={() => handleStyleChange('badgeBgColor', '')}
                    className="ml-auto text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Badge Text Color</label>
                  <div className="flex gap-1.5 items-center">
                    <input
                      type="color"
                      value={styles.badgeColor?.startsWith('#') ? styles.badgeColor : '#6EE7B7'}
                      onChange={(e) => handleStyleChange('badgeColor', e.target.value)}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={styles.badgeColor || ''}
                      onChange={(e) => handleStyleChange('badgeColor', e.target.value)}
                      placeholder="#6EE7B7"
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Badge Border Color</label>
                  <div className="flex gap-1.5 items-center">
                    <input
                      type="color"
                      value={styles.badgeBorderColor?.startsWith('#') ? styles.badgeBorderColor : '#10B981'}
                      onChange={(e) => handleStyleChange('badgeBorderColor', e.target.value)}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={styles.badgeBorderColor || ''}
                      onChange={(e) => handleStyleChange('badgeBorderColor', e.target.value)}
                      placeholder="#10B981 or transparent"
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {caps.hasImageFit && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Image Object Fit</label>
                <select
                  value={styles.objectFit || props.objectFit || 'cover'}
                  onChange={(e) => {
                    handleStyleChange('objectFit', e.target.value as any);
                    if (onUpdateProps) onUpdateProps({ objectFit: e.target.value });
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="cover">Cover (Fill & Crop)</option>
                  <option value="contain">Contain (Full Aspect)</option>
                  <option value="fill">Fill (Stretch)</option>
                  <option value="none">Original Size</option>
                  <option value="scale-down">Scale Down</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Image Focal Position</label>
                <select
                  value={(styles as any).objectPosition || props.objectPosition || 'center'}
                  onChange={(e) => {
                    handleStyleChange('objectPosition' as any, e.target.value);
                    if (onUpdateProps) onUpdateProps({ objectPosition: e.target.value, imageFocalPosition: e.target.value });
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="top left">Top Left</option>
                  <option value="top right">Top Right</option>
                  <option value="bottom left">Bottom Left</option>
                  <option value="bottom right">Bottom Right</option>
                </select>
              </div>
            </div>
          )}
        </AccordionGroup>
      )}

      {/* Placement & Breakpoint Responsive Styles */}
      {onUpdateProps && caps.hasPlacementSupport && (
        <AccordionGroup
          id="placement"
          title="Section & Element Placement"
          icon="align_horizontal_center"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Section Alignment</label>
              <select
                value={props.sectionAlign || 'left'}
                onChange={(e) => {
                  onUpdateProps({ sectionAlign: e.target.value });
                  handleStyleChange('textAlign', e.target.value as any);
                }}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            {node.type === 'announcement-bar' && (
              <>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Bar Display Mode</label>
                  <select
                    value={props.displayMode || (props.scrollMode === false ? 'row' : 'marquee')}
                    onChange={(e) => onUpdateProps({ displayMode: e.target.value, scrollMode: e.target.value === 'marquee' })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="marquee">Scrolling Ticker</option>
                    <option value="row">Static Row</option>
                    <option value="split">Static 3-Slot Split</option>
                    <option value="rotator">Auto-Rotator Slider</option>
                    <option value="stacked">Static Stacked Rows</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Bar Placement</label>
                  <select
                    value={props.barPlacement || 'static'}
                    onChange={(e) => onUpdateProps({ barPlacement: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="static">Static Flow</option>
                    <option value="sticky-top">Sticky Top</option>
                    <option value="fixed-top">Fixed Top</option>
                    <option value="fixed-bottom">Fixed Bottom</option>
                    <option value="floating-top">Floating Top Pill</option>
                    <option value="floating-bottom">Floating Bottom Pill</option>
                  </select>
                </div>
              </>
            )}
            {node.type !== 'image-with-text' && (node.type === 'image' || props.imageUrl !== undefined || props.src !== undefined) && (
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Image Static Flow</label>
                <select
                  value={props.imageAlign || props.imagePosition || 'full'}
                  onChange={(e) => onUpdateProps({ imageAlign: e.target.value, imagePosition: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="full">Full Width</option>
                  <option value="left">Left (Static)</option>
                  <option value="center">Center (Static)</option>
                  <option value="right">Right (Static)</option>
                </select>
              </div>
            )}
            {(node.type === 'custom-html' || node.type === 'bootstrap-element' || node.type === 'icon-box' || node.type === 'button' || node.type === 'badge') && (
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Block Flow Placement</label>
                <select
                  value={props.blockAlign || 'full'}
                  onChange={(e) => onUpdateProps({ blockAlign: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="full">Full Width</option>
                  <option value="left">Left Aligned</option>
                  <option value="center">Centered</option>
                  <option value="right">Right Aligned</option>
                </select>
              </div>
            )}
            {(node.type === 'collection-list' || node.type === 'product-grid' || node.type === 'product-card' || node.type === 'category-tile') && (
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Card Placing</label>
                <select
                  value={props.cardAlignment || props.cardPosition || 'left'}
                  onChange={(e) => onUpdateProps({ cardAlignment: e.target.value, cardPosition: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            )}
            {node.type === 'header' && (
              <>
                <div className="col-span-2 p-2 rounded-lg bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Navigation &amp; Header Button Colors
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStyles({
                          actionBtnBgColor: '',
                          actionBtnTextColor: '',
                          actionBtnBorderColor: '',
                          actionBtnHoverBgColor: '',
                          actionBtnHoverTextColor: '',
                          ctaBgColor: '',
                          ctaTextColor: '',
                        } as any)
                      }
                      className="text-[10px] text-slate-500 hover:text-rose-500 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-600 dark:text-slate-400 block">Action Buttons BG</label>
                      <div className="flex gap-1 items-center">
                        <input
                          type="color"
                          value={(styles as any).actionBtnBgColor?.startsWith('#') ? (styles as any).actionBtnBgColor : '#0F172A'}
                          onChange={(e) => onUpdateStyles({ actionBtnBgColor: e.target.value } as any)}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={(styles as any).actionBtnBgColor || ''}
                          onChange={(e) => onUpdateStyles({ actionBtnBgColor: e.target.value } as any)}
                          placeholder="#0F172A"
                          className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-600 dark:text-slate-400 block">Action Buttons Text</label>
                      <div className="flex gap-1 items-center">
                        <input
                          type="color"
                          value={(styles as any).actionBtnTextColor?.startsWith('#') ? (styles as any).actionBtnTextColor : '#E2E8F0'}
                          onChange={(e) => onUpdateStyles({ actionBtnTextColor: e.target.value } as any)}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={(styles as any).actionBtnTextColor || ''}
                          onChange={(e) => onUpdateStyles({ actionBtnTextColor: e.target.value } as any)}
                          placeholder="#E2E8F0"
                          className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-600 dark:text-slate-400 block">CTA Button BG</label>
                      <div className="flex gap-1 items-center">
                        <input
                          type="color"
                          value={styles.ctaBgColor?.startsWith('#') ? styles.ctaBgColor : '#10B981'}
                          onChange={(e) => onUpdateStyles({ ctaBgColor: e.target.value })}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={styles.ctaBgColor || ''}
                          onChange={(e) => onUpdateStyles({ ctaBgColor: e.target.value })}
                          placeholder="#10B981"
                          className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-600 dark:text-slate-400 block">CTA Button Text</label>
                      <div className="flex gap-1 items-center">
                        <input
                          type="color"
                          value={styles.ctaTextColor?.startsWith('#') ? styles.ctaTextColor : '#020617'}
                          onChange={(e) => onUpdateStyles({ ctaTextColor: e.target.value })}
                          className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={styles.ctaTextColor || ''}
                          onChange={(e) => onUpdateStyles({ ctaTextColor: e.target.value })}
                          placeholder="#020617"
                          className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Logo Placement</label>
                  <select
                    value={props.logoPosition || 'left'}
                    onChange={(e) => onUpdateProps({ logoPosition: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Actions Placement</label>
                  <select
                    value={props.actionsPosition || 'right'}
                    onChange={(e) => onUpdateProps({ actionsPosition: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Side Menu Position</label>
                  <select
                    value={styles.drawerPosition || 'left'}
                    onChange={(e) => onUpdateStyles({ drawerPosition: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="left">Slide from Left</option>
                    <option value="right">Slide from Right</option>
                    <option value="top-dropdown">Top Dropdown</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Side Menu Width</label>
                  <select
                    value={styles.drawerWidth || '300px'}
                    onChange={(e) => onUpdateStyles({ drawerWidth: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="260px">Compact (260px)</option>
                    <option value="300px">Balanced (300px)</option>
                    <option value="360px">Wide (360px)</option>
                    <option value="100%">Full Screen</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Dropdown Animation</label>
                  <select
                    value={styles.dropdownAnimation || 'fade-down'}
                    onChange={(e) => onUpdateStyles({ dropdownAnimation: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="fade-down">Fade &amp; Slide Down</option>
                    <option value="scale">Zoom Scale</option>
                    <option value="slide">Crisp Slide</option>
                    <option value="none">Instant (No Motion)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Pop Menu Position</label>
                  <select
                    value={styles.popMenuPosition || 'auto'}
                    onChange={(e) => onUpdateStyles({ popMenuPosition: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="auto">Auto (Viewport Safe)</option>
                    <option value="left">Align Left</option>
                    <option value="center">Align Center</option>
                    <option value="right">Align Right</option>
                  </select>
                </div>
              </>
            )}
          </div>
        </AccordionGroup>
      )}

      {onUpdateResponsiveStyles && (
        <AccordionGroup
          id="responsive"
          title="Responsive Overrides"
          badge={activeViewportKey}
          icon="devices"
          openKey={designAccordion.openKey}
          onToggle={designAccordion.toggle}
        >
          <div className="flex items-center justify-end">
            <div className="flex gap-1">
              {(['desktop', 'tablet', 'mobile'] as const).map((bp) => (
                <button
                  key={bp}
                  type="button"
                  onClick={() => setActiveViewportKey(bp)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize cursor-pointer border ${activeViewportKey === bp
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  {bp}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const bpStyles = (node.responsiveStyles?.[activeViewportKey] || {}) as Record<string, any>;
            const updateBpStyle = (key: string, value: string) => {
              const nextBp = { ...bpStyles };
              if (!value) {
                delete nextBp[key];
              } else {
                nextBp[key] = value;
              }
              onUpdateResponsiveStyles({
                ...(node.responsiveStyles || {}),
                [activeViewportKey]: nextBp,
              });
            };
            return (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Font Size ({activeViewportKey})</label>
                  <input
                    type="text"
                    value={bpStyles.fontSize || ''}
                    onChange={(e) => updateBpStyle('fontSize', e.target.value)}
                    placeholder="e.g. 14px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Padding ({activeViewportKey})</label>
                  <input
                    type="text"
                    value={bpStyles.padding || ''}
                    onChange={(e) => updateBpStyle('padding', e.target.value)}
                    placeholder="e.g. 16px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Text Align ({activeViewportKey})</label>
                  <select
                    value={bpStyles.textAlign || ''}
                    onChange={(e) => updateBpStyle('textAlign', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="">Inherit</option>
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Display ({activeViewportKey})</label>
                  <select
                    value={bpStyles.display || ''}
                    onChange={(e) => updateBpStyle('display', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="">Inherit</option>
                    <option value="block">Block</option>
                    <option value="flex">Flex</option>
                    <option value="grid">Grid</option>
                    <option value="none">Hide on {activeViewportKey}</option>
                  </select>
                </div>
              </div>
            );
          })()}
        </AccordionGroup>
      )}
    </div>
  );
};
