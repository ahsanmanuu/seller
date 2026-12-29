/* eslint-disable react-hooks/rules-of-hooks -- registry renderer callbacks invoke hooks in host render scope by design; runtime behavior unchanged */
import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, stripOuterLayoutStyles } from '../helpers';
import { buildScopedTypographyCss } from '@/lib/editor/scoped-typography-css';

function useSafeState<T>(initial: T | (() => T)): [T, (val: T | ((prev: T) => T)) => void] {
  if (typeof window === 'undefined') {
    const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
    return [initVal, () => {}];
  }
  try {
    if (typeof React.useState === 'function') {
      const res = React.useState(initial);
      if (Array.isArray(res) && res.length >= 2) return res;
    }
  } catch {}
  const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
  return [initVal, () => {}];
}

// ==============================================================================
// 13. BUTTON
// ==============================================================================
export const buttonDefinition: ComponentDefinition = {
  type: 'button',
  label: 'Action Button',
  category: 'engagement',
  defaultProps: {
    label: 'Explore Catalog',
    linkUrl: '/shop',
    variant: 'primary',
    size: 'md',
    buttonShape: 'rounded',
    icon: '',
    iconPosition: 'left',
    fullWidth: false,
    openInNewTab: false,
    hoverEffect: 'lift',
    blockAlign: 'left',
    ariaLabel: '',
  },
  defaultStyles: {
    borderRadius: '10px',
    fontWeight: '600',
  },
  editableControls: [
    { name: 'label', label: 'Button Text', type: 'text', category: 'props' },
    { name: 'linkUrl', label: 'Link URL', type: 'text', category: 'props' },
    { name: 'openInNewTab', label: 'Open Link in New Tab', type: 'boolean', category: 'props', defaultValue: false },
    {
      name: 'variant',
      label: 'Variant Style',
      type: 'select',
      options: [
        { label: 'Primary Solid / Gradient', value: 'primary' },
        { label: 'Secondary Slate', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost (Minimal)', value: 'ghost' },
        { label: 'Soft Tinted', value: 'soft' },
        { label: 'Danger / Urgent', value: 'danger' },
      ],
      category: 'props',
    },
    {
      name: 'size',
      label: 'Button Size',
      type: 'select',
      options: [
        { label: 'Extra Small (XS)', value: 'xs' },
        { label: 'Small (SM)', value: 'sm' },
        { label: 'Medium (MD)', value: 'md' },
        { label: 'Large (LG)', value: 'lg' },
        { label: 'Extra Large (XL)', value: 'xl' },
      ],
      category: 'props',
      defaultValue: 'md',
    },
    {
      name: 'buttonShape',
      label: 'Button Shape',
      type: 'select',
      options: [
        { label: 'Rounded', value: 'rounded' },
        { label: 'Pill (Capsule)', value: 'pill' },
        { label: 'Square (Sharp)', value: 'square' },
      ],
      category: 'props',
      defaultValue: 'rounded',
    },
    { name: 'icon', label: 'Button Icon (Material name or Emoji)', type: 'text', category: 'props', helper: 'e.g. arrow_forward, shopping_bag, bolt, ✨' },
    {
      name: 'iconPosition',
      label: 'Icon Placement',
      type: 'select',
      options: [
        { label: 'Left of Text', value: 'left' },
        { label: 'Right of Text', value: 'right' },
      ],
      category: 'props',
      defaultValue: 'left',
    },
    { name: 'fullWidth', label: 'Full Width (100%)', type: 'boolean', category: 'props', defaultValue: false },
    {
      name: 'blockAlign',
      label: 'Button Alignment',
      type: 'select',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
      category: 'props',
      defaultValue: 'left',
    },
    {
      name: 'hoverEffect',
      label: 'Hover Interaction',
      type: 'select',
      options: [
        { label: 'Subtle Lift', value: 'lift' },
        { label: 'Scale Pop', value: 'scale' },
        { label: 'Emerald Glow', value: 'glow' },
        { label: 'None', value: 'none' },
      ],
      category: 'props',
      defaultValue: 'lift',
    },
    { name: 'ariaLabel', label: 'Accessibility Label (Optional)', type: 'text', category: 'props' },
  ],
  dataBindingSlots: [],
  allowedParents: ['*'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const label = node.props.label || node.props.buttonText || node.props.ctaText || 'Click Here';
    const variant = node.props.variant || 'primary';
    const size = node.props.size || 'md';
    const buttonShape = node.props.buttonShape || 'rounded';
    const iconRaw = String(node.props.icon || '').trim();
    const iconPosition = node.props.iconPosition === 'right' ? 'right' : 'left';
    const fullWidth = Boolean(node.props.fullWidth);
    const openInNewTab = Boolean(node.props.openInNewTab || node.props.target === '_blank');
    const hoverEffect = node.props.hoverEffect || 'lift';
    const blockAlign = node.props.blockAlign || 'left';

    const sizeDefaults: Record<string, { padding: string; fontSize: string }> = {
      xs: { padding: '6px 12px', fontSize: '11px' },
      sm: { padding: '8px 16px', fontSize: '12px' },
      md: { padding: '10px 24px', fontSize: '13px' },
      lg: { padding: '13px 30px', fontSize: '15px' },
      xl: { padding: '16px 36px', fontSize: '16px' },
    };
    const sz = sizeDefaults[size] || sizeDefaults.md;

    const hasCustomBg = Boolean(
      node.styles?.backgroundColor || node.styles?.background || (node.styles as any)?.ctaBgColor
    );
    const resolvedBg =
      (node.styles as any)?.ctaBgColor ||
      node.styles?.backgroundColor ||
      (variant === 'primary' ? 'var(--color-primary, #10B981)' : undefined);
    const resolvedTextColor = (node.styles as any)?.ctaTextColor || node.styles?.color;
    const resolvedRadius =
      buttonShape === 'pill'
        ? '9999px'
        : buttonShape === 'square'
          ? '0px'
          : node.styles?.borderRadius || 'var(--radius-button, 10px)';

    const hasExplicitDesignBg = Boolean(
      node.styles?.background ||
      (node.styles?.backgroundColor && node.styles.backgroundColor !== 'var(--color-primary, #10B981)') ||
      node.styles?.ctaBgColor
    );
    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        ...node.styles,
        padding: node.styles?.padding || sz.padding,
        fontSize: node.styles?.fontSize || sz.fontSize,
        borderRadius: resolvedRadius,
        boxShadow: node.styles?.boxShadow || 'var(--shadow-button, none)',
        ...(resolvedBg && (hasExplicitDesignBg || (variant !== 'outline' && variant !== 'ghost'))
          ? { backgroundColor: resolvedBg }
          : {}),
        ...(resolvedTextColor ? { color: resolvedTextColor } : {}),
      })
    );

    const variantClass =
      variant === 'ghost'
        ? hasExplicitDesignBg
          ? 'hover:opacity-90 border border-transparent'
          : 'bg-transparent hover:bg-white/10 text-slate-200 border border-transparent'
        : variant === 'outline'
          ? hasExplicitDesignBg
            ? 'border-2 border-emerald-500/70 hover:opacity-90'
            : 'bg-transparent border-2 border-emerald-500/70 text-emerald-400 hover:bg-emerald-500/10'
          : variant === 'soft'
            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
            : variant === 'danger'
              ? 'bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-md shadow-rose-950/40'
              : variant === 'secondary'
                ? (hasCustomBg || hasExplicitDesignBg ? 'hover:opacity-90 text-slate-100 border border-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700')
                : hasCustomBg || hasExplicitDesignBg
                  ? 'hover:opacity-90 font-bold shadow-md shadow-emerald-950'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-950';

    const hoverClass =
      hoverEffect === 'scale'
        ? 'hover:scale-[1.03] active:scale-95'
        : hoverEffect === 'glow'
          ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-500/30 active:scale-95'
          : hoverEffect === 'none'
            ? ''
            : 'hover:-translate-y-0.5 active:scale-95';

    const iconEl = iconRaw ? (
      /^[a-z0-9_]+$/i.test(iconRaw) ? (
        <span className="material-symbols-outlined text-[1.15em] leading-none notranslate" translate="no">
          {iconRaw}
        </span>
      ) : (
        <span className="leading-none">{iconRaw}</span>
      )
    ) : null;

    const linkUrl = node.props.linkUrl || node.props.ctaLink || node.props.href;
    const alignClass =
      fullWidth
        ? 'w-full'
        : blockAlign === 'center'
          ? 'flex justify-center w-full'
          : blockAlign === 'right'
            ? 'flex justify-end w-full'
            : 'inline-block';

    if (linkUrl && typeof linkUrl === 'string' && linkUrl.trim() && linkUrl !== '#') {
      return (
        <div className={alignClass}>
          <a
            href={linkUrl}
            role="button"
            aria-label={node.props.ariaLabel || label}
            data-component-id={node.id}
            data-component-type={node.type}
            data-sovereign-id={node.id}
            data-sovereign-type={node.type}
            target={openInNewTab ? '_blank' : undefined}
            rel={openInNewTab ? 'noopener noreferrer' : undefined}
            style={customStyles}
            className={`btn no-underline inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${fullWidth ? 'w-full' : ''} ${variantClass} ${hoverClass}`}
          >
            {iconPosition === 'left' && iconEl}
            <span>{label}</span>
            {iconPosition === 'right' && iconEl}
          </a>
        </div>
      );
    }

    return (
      <div className={alignClass}>
        <button
          type="button"
          aria-label={node.props.ariaLabel || label}
          data-component-id={node.id}
          data-component-type={node.type}
          data-sovereign-id={node.id}
          data-sovereign-type={node.type}
          style={customStyles}
          className={`btn inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${fullWidth ? 'w-full' : ''} ${variantClass} ${hoverClass}`}
        >
          {iconPosition === 'left' && iconEl}
          <span>{label}</span>
          {iconPosition === 'right' && iconEl}
        </button>
      </div>
    );
  },
  exportTemplate: (node) => {
    const label = node.props.label || node.props.buttonText || node.props.ctaText || 'Action';
    const variant = node.props.variant || 'primary';
    const size = node.props.size || 'md';
    const buttonShape = node.props.buttonShape || 'rounded';
    const fullWidth = Boolean(node.props.fullWidth);
    const openInNewTab = Boolean(node.props.openInNewTab || node.props.target === '_blank');
    const blockAlign = node.props.blockAlign || 'left';
    const hoverEffect = node.props.hoverEffect || 'lift';
    const iconRaw = String(node.props.icon || '').trim();
    const iconPosition = node.props.iconPosition === 'right' ? 'right' : 'left';

    const sizeDefaults: Record<string, { padding: string; fontSize: string }> = {
      xs: { padding: '6px 12px', fontSize: '11px' },
      sm: { padding: '8px 16px', fontSize: '12px' },
      md: { padding: '10px 24px', fontSize: '13px' },
      lg: { padding: '13px 30px', fontSize: '15px' },
      xl: { padding: '16px 36px', fontSize: '16px' },
    };
    const sz = sizeDefaults[size] || sizeDefaults.md;

    const variantDefaults: Record<string, { bg: string; fg: string; border: string }> = {
      primary: { bg: '#10B981', fg: '#020617', border: '1px solid transparent' },
      secondary: { bg: '#1E293B', fg: '#F8FAFC', border: '1px solid #334155' },
      outline: { bg: 'transparent', fg: '#10B981', border: '2px solid #10B981' },
      ghost: { bg: 'transparent', fg: '#E2E8F0', border: '1px solid transparent' },
      soft: { bg: 'rgba(16,185,129,0.16)', fg: '#34D399', border: '1px solid rgba(16,185,129,0.35)' },
      danger: { bg: '#E11D48', fg: '#FFFFFF', border: '1px solid transparent' },
    };
    const vd = variantDefaults[variant] || variantDefaults.primary;
    const bg = (node.styles as any)?.ctaBgColor || node.styles?.backgroundColor || vd.bg;
    const fg = (node.styles as any)?.ctaTextColor || node.styles?.color || vd.fg;
    const radius =
      buttonShape === 'pill'
        ? '9999px'
        : buttonShape === 'square'
          ? '0px'
          : node.styles?.borderRadius || 'var(--radius-button, 10px)';
    const padding = node.styles?.padding || sz.padding;
    const fontSize = node.styles?.fontSize || sz.fontSize;
    const fontWeight = node.styles?.fontWeight || '700';
    const border = node.styles?.borderWidth
      ? `${node.styles.borderWidth} ${node.styles.borderStyle || 'solid'} ${node.styles.borderColor || '#10B981'}`
      : vd.border;
    const boxShadow = node.styles?.boxShadow || '0 2px 8px rgba(0,0,0,0.18)';
    const fontFamily = (node.styles as any)?.fontFamily ? `font-family:${(node.styles as any).fontFamily};` : '';
    const textTransform = (node.styles as any)?.textTransform ? `text-transform:${(node.styles as any).textTransform};` : '';
    const letterSpacing = (node.styles as any)?.letterSpacing ? `letter-spacing:${(node.styles as any).letterSpacing};` : '';

    const hoverClass =
      hoverEffect === 'scale'
        ? 'hover:scale-[1.03] active:scale-95'
        : hoverEffect === 'glow'
          ? 'hover:-translate-y-0.5 hover:shadow-lg active:scale-95'
          : hoverEffect === 'none'
            ? ''
            : 'hover:-translate-y-0.5 active:scale-95';

    const iconHtml = iconRaw
      ? (/^[a-z0-9_]+$/i.test(iconRaw)
          ? `<span class="material-symbols-outlined text-[1.15em] leading-none notranslate" translate="no">${iconRaw}</span>`
          : `<span>${iconRaw}</span>`)
      : '';

    const wrapClass = fullWidth
      ? 'w-full'
      : blockAlign === 'center'
        ? 'flex justify-center w-full'
        : blockAlign === 'right'
          ? 'flex justify-end w-full'
          : 'inline-block';

    const targetAttrs = openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    const ariaAttr = node.props.ariaLabel ? ` aria-label="${String(node.props.ariaLabel).replace(/"/g, '&quot;')}"` : '';
    return `<div class="${wrapClass}" data-component-id="${node.id}" data-component-type="button"><a href="${node.props.linkUrl || node.props.ctaLink || '#'}"${targetAttrs}${ariaAttr} style="background-color:${bg};color:${fg};border-radius:${radius};padding:${padding};font-size:${fontSize};font-weight:${fontWeight};border:${border};box-shadow:${boxShadow};${fontFamily}${textTransform}${letterSpacing}" class="btn inline-flex items-center justify-center gap-2 ${fullWidth ? 'w-full' : ''} transition-all hover:opacity-90 ${hoverClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 no-underline">${iconPosition === 'left' ? iconHtml : ''}<span>${label}</span>${iconPosition === 'right' ? iconHtml : ''}</a></div>`;
  },
};

// ==============================================================================
// 15. TESTIMONIALS
// ==============================================================================
export const testimonialsDefinition: ComponentDefinition = {
  type: 'testimonials',
  label: 'Customer Testimonials',
  category: 'engagement',
  defaultProps: {
    title: 'Cherished by Connoisseurs Globally',
    layout: 'grid',
    columns: 3,
    showRatings: true,
    showAvatars: true,
    reviews: [
      {
        author: 'Maharaja Digvijay S.',
        location: 'Jaipur, Rajasthan',
        text: 'The weight of the pure brass Mayur Diya and the depth of the hand-chiseled detailing exceeded every expectation. An authentic royal heirloom.',
        rating: 5,
      },
      {
        author: 'Dr. Radhika K.',
        location: 'London, UK',
        text: 'Shipped to London with insured courier in pristine condition. Banarasi weave provenance cards verified authentic handloom.',
        rating: 5,
      },
      {
        author: 'Arjun & Meera V.',
        location: 'Bengaluru, India',
        text: 'Unmatched customer concierge. They answered every question regarding temple bronze alloy ratios with profound subject expertise.',
        rating: 5,
      },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      category: 'props',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      defaultValue: 'h2',
    },
    {
      name: 'layout',
      label: 'Display Layout',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Responsive Grid', value: 'grid' },
        { label: 'Horizontal Snap Slider', value: 'carousel' },
      ],
    },
    {
      name: 'columns',
      label: 'Columns (Desktop)',
      type: 'select',
      category: 'props',
      options: [
        { label: '2 Columns', value: 2 },
        { label: '3 Columns', value: 3 },
      ],
    },
    { name: 'showRatings', label: 'Show 5-Star Ratings', type: 'boolean', category: 'props' },
    { name: 'showAvatars', label: 'Show Reviewer Initials Avatar', type: 'boolean', category: 'props' },
    { name: 'reviews', label: 'Testimonials List', type: 'list', category: 'props' },
  ],
  dataBindingSlots: ['reviews.featured'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext, activeViewport }) => {
    const title = node.props.title || 'Client Testimonials';
    const layout = node.props.layout || 'grid';
    const columns = Number(node.props.columns) === 2 ? 2 : 3;
    const showRatings = node.props.showRatings !== false;
    const showAvatars = node.props.showAvatars !== false;
    const fallbackReviews = Array.isArray(testimonialsDefinition.defaultProps?.reviews)
      ? testimonialsDefinition.defaultProps.reviews
      : [];
    const contextReviews =
      node.dataBinding?.source === 'reviews' && Array.isArray((dataContext as any)?.reviews) && (dataContext as any).reviews.length > 0
        ? (dataContext as any).reviews
        : null;
    const rawReviews =
      contextReviews ||
      (Array.isArray(node.props.reviews) && node.props.reviews.length > 0
        ? node.props.reviews
        : Array.isArray(node.props.testimonials) && node.props.testimonials.length > 0
          ? node.props.testimonials
          : fallbackReviews);
    const reviews = rawReviews
      .filter((rev: any) => String(rev?.authorType || rev?.author_type || 'BUYER').toUpperCase() !== 'SELLER')
      .map((rev: any) => ({
        ...rev,
        text: rev?.text || rev?.quote || rev?.comment || rev?.statement || '',
        author: rev?.author || rev?.name || rev?.authorName || 'Verified Collector',
        location: rev?.location || rev?.role || rev?.city || rev?.authorLocation || 'India',
        avatarUrl: rev?.authorAvatarUrl || rev?.avatarUrl || rev?.photoUrl || '',
        verified: rev?.verified !== false,
      }));
    const customStyles = stripOuterLayoutStyles(convertStylesToCss(node.styles));
    const effectiveVp = activeViewport as string | undefined;
    const gridCls =
      layout === 'carousel'
        ? 'flex overflow-x-auto snap-x snap-mandatory gap-6 pb-2 no-scrollbar'
        : effectiveVp === 'mobile'
          ? 'grid grid-cols-1 gap-6'
          : effectiveVp === 'tablet'
            ? 'grid grid-cols-2 gap-6'
            : columns === 2
              ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
              : 'grid grid-cols-1 md:grid-cols-3 gap-6';

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-layout={layout}
        data-testimonial-scope="buyer"
        data-testimonial-feed="true"
        style={customStyles}
        className="w-full py-16 px-6 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Verified Buyer Reviews
            </span>
            {(() => {
              const rawTag = String(node.props.headingTag || 'h2').toLowerCase();
              const HeadingTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawTag) ? rawTag : 'h2') as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
              return (
                <HeadingTag
                  className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight break-words"
                  style={{ color: node.styles?.headingColor || undefined }}
                >
                  {title}
                </HeadingTag>
              );
            })()}
          </div>

          <div className={gridCls}>
            {reviews.map((rev: any, idx: number) => {
              const initials = String(rev.author || 'V')
                .split(/\s+/)
                .slice(0, 2)
                .map((s: string) => s[0] || '')
                .join('')
                .toUpperCase();
              return (
                <div
                  key={idx}
                  className={`${
                    layout === 'carousel' ? 'min-w-[280px] sm:min-w-[340px] snap-start shrink-0' : ''
                  } p-6 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col justify-between space-y-4 shadow-lg hover:border-slate-700 transition-colors`}
                  style={{
                    backgroundColor: node.styles?.cardBgColor || undefined,
                    borderColor: node.styles?.cardBorderColor || undefined,
                    borderRadius: node.styles?.cardRadius || undefined,
                    boxShadow: node.styles?.cardShadow || undefined,
                    padding: node.styles?.cardPadding || undefined,
                  }}
                >
                  <div className="space-y-3">
                    {showRatings && (
                      <div className="text-amber-400 text-sm">
                        {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating) || 5)))}
                      </div>
                    )}
                    <p
                      className="text-xs sm:text-sm text-slate-300 leading-relaxed italic break-words"
                      style={{ color: node.styles?.textColor || node.styles?.color || undefined }}
                    >
                      &ldquo;{rev.text}&rdquo;
                    </p>
                  </div>
                  <div className="border-t border-slate-800 pt-3 flex items-center gap-3">
                    {showAvatars && (
                      rev.avatarUrl ? (
                        <img
                          src={rev.avatarUrl}
                          alt={rev.author}
                          className="w-9 h-9 rounded-full object-cover border border-emerald-500/40 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initials || 'V'}
                        </div>
                      )
                    )}
                    <div className="min-w-0">
                      <div
                        className="font-semibold text-xs text-slate-100 truncate flex items-center gap-1"
                        style={{ color: node.styles?.headingColor || node.styles?.cardColor || undefined }}
                      >
                        <span className="truncate">{rev.author}</span>
                        {rev.verified && <span className="text-emerald-400 text-[10px]" title="Verified Buyer">✓</span>}
                      </div>
                      <div
                        className="text-[11px] text-slate-500 truncate"
                        style={{ color: node.styles?.mutedColor || undefined }}
                      >
                        {rev.location}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Customer Testimonials';
    const showRatings = node.props.showRatings !== false;
    const showAvatars = node.props.showAvatars !== false;
    const layout = node.props.layout || 'grid';
    const cols = Number(node.props.columns) === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3';
    const fallbackReviews = Array.isArray(testimonialsDefinition.defaultProps?.reviews)
      ? testimonialsDefinition.defaultProps.reviews
      : [];
    const reviews =
      Array.isArray(node.props.reviews) && node.props.reviews.length > 0
        ? node.props.reviews
        : Array.isArray(node.props.testimonials) && node.props.testimonials.length > 0
          ? node.props.testimonials
          : fallbackReviews;
    const cardStyleInline = [
      node.styles?.cardBgColor ? `background-color:${node.styles.cardBgColor};` : '',
      node.styles?.cardBorderColor ? `border-color:${node.styles.cardBorderColor};` : '',
      node.styles?.cardRadius ? `border-radius:${node.styles.cardRadius};` : '',
      node.styles?.cardPadding ? `padding:${node.styles.cardPadding};` : '',
    ].filter(Boolean).join('');
    const cards = reviews
      .filter((rev: any) => String(rev?.authorType || rev?.author_type || 'BUYER').toUpperCase() !== 'SELLER')
      .map((rev: any) => {
        const author = String(rev?.author || rev?.name || rev?.authorName || 'Verified Buyer');
        const initials = author.split(/\s+/).map((w: string) => w[0] || '').join('').slice(0, 2).toUpperCase();
        const stars = showRatings ? `<div class="text-amber-400 text-xs tracking-widest">${'★'.repeat(Math.max(1, Math.min(5, Number(rev?.rating) || 5)))}</div>` : '';
        const avatarUrl = String(rev?.authorAvatarUrl || rev?.avatarUrl || rev?.photoUrl || '').trim();
        const avatar = showAvatars
          ? (avatarUrl
              ? `<img src="${avatarUrl}" alt="${author}" class="w-9 h-9 rounded-full object-cover border border-emerald-500/40 shrink-0" />`
              : `<div class="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">${initials}</div>`)
          : '';
        return `<div class="${layout === 'carousel' ? 'shrink-0 w-80 snap-start ' : ''}p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4 transition-transform hover:-translate-y-0.5" style="${cardStyleInline}">${stars}<p class="text-sm text-slate-300 italic break-words">"${rev?.text || rev?.quote || rev?.statement || ''}"</p><div class="border-t border-slate-800 pt-3 flex items-center gap-3">${avatar}<div class="min-w-0"><div class="font-semibold text-xs text-slate-100 truncate">${author} <span class="text-emerald-400 text-[10px]">✓</span></div><div class="text-[11px] text-slate-400 truncate">${rev?.location || rev?.role || rev?.authorLocation || ''}</div></div></div></div>`;
      })
      .join('');
    const containerClass = layout === 'carousel' ? 'flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar' : `grid grid-cols-1 ${cols} gap-6`;
    return `<section class="testimonials py-16 px-6" data-testimonial-scope="buyer" data-testimonial-feed="true"><div class="max-w-6xl mx-auto space-y-8"><div class="text-center space-y-2"><span class="text-xs font-bold uppercase tracking-wider text-emerald-400">Verified Buyer Reviews</span><h2 class="text-2xl sm:text-3xl font-heading font-bold text-center break-words">${title}</h2></div><div class="${containerClass}" data-testimonial-grid="true">${cards}</div></div></section>`;
  },
};

// ==============================================================================
// 16. NEWSLETTER
// ==============================================================================
export const newsletterDefinition: ComponentDefinition = {
  type: 'newsletter',
  label: 'Newsletter Subscription',
  category: 'engagement',
  defaultProps: {
    title: 'Enter the SellerHub Circle',
    subtitle: 'Receive exclusive invitations to private guild drops, preview auctions, and artisan studio journals.',
    placeholder: 'Enter your email address...',
    buttonText: 'Request Access',
    successMessage: 'Welcome to the SellerHub Circle.',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '56px 24px',
    textAlign: 'center',
  },
  editableControls: [
    { name: 'title', label: 'Headline', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Subtitle', type: 'textarea', category: 'props' },
    { name: 'placeholder', label: 'Email Input Placeholder', type: 'text', category: 'props' },
    { name: 'buttonText', label: 'Submit Button Label', type: 'text', category: 'props' },
    { name: 'successMessage', label: 'Success Confirmation Message', type: 'text', category: 'props' },
  ],
  dataBindingSlots: ['store.newsletterSubscribers'],
  allowedParents: ['page', 'footer', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const [subscribedMsg, setSubscribedMsg] = useSafeState<string | null>(null);
    const title = node.props.title || 'Join Newsletter';
    const subtitle = node.props.subtitle || 'Stay informed with our latest news.';
    const placeholder = node.props.placeholder || 'Enter your email address...';
    const buttonText = node.props.buttonText || 'Subscribe';
    const successMessage = node.props.successMessage || 'Thank you for subscribing to our private guild dispatch.';
    const customStyles = stripOuterLayoutStyles(convertStylesToCss(node.styles));
    const alignClass =
      node.styles?.textAlign === 'left'
        ? 'text-left'
        : node.styles?.textAlign === 'right'
          ? 'text-right'
          : 'text-center';
    const ctaBg = (node.styles as any)?.ctaBgColor || (node.styles as any)?.accentColor;
    const ctaFg = (node.styles as any)?.ctaTextColor;

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        style={customStyles}
        className="w-full py-16 px-6"
      >
        <div className={`max-w-xl mx-auto space-y-4 ${alignClass}`}>
          <span
            className="text-xs font-bold uppercase tracking-wider text-amber-400"
            style={{ color: node.styles?.accentColor || undefined }}
          >
            Private Guild Dispatch
          </span>
          <h2
            className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight break-words"
            style={{ color: node.styles?.headingColor || undefined }}
          >
            {title}
          </h2>
          <p
            className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words"
            style={{ color: node.styles?.textColor || node.styles?.color || undefined }}
          >
            {subtitle}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubscribedMsg(successMessage);
            }}
            className="newsletter-form flex flex-col sm:flex-row gap-2 pt-2"
          >
            <label htmlFor={`newsletter-email-${node.id}`} className="sr-only">
              Email Address
            </label>
            <input
              id={`newsletter-email-${node.id}`}
              name="email"
              type="email"
              aria-label="Email address"
              placeholder={placeholder}
              required
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-400"
            />
            <button
              type="submit"
              style={
                ctaBg || ctaFg
                  ? { background: ctaBg || undefined, backgroundColor: ctaBg || undefined, color: ctaFg || '#020617' }
                  : undefined
              }
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs uppercase tracking-wider hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
            >
              {buttonText}
            </button>
          </form>
          <p className={`newsletter-success-msg text-xs text-emerald-400 font-semibold ${subscribedMsg ? '' : 'hidden'}`}>
            {subscribedMsg || successMessage}
          </p>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Stay in the Guild Loop';
    const subtitle = node.props.subtitle || 'Subscribe to receive private consignments and artisan stories.';
    const placeholder = node.props.placeholder || 'Enter your email address';
    const buttonText = node.props.buttonText || 'Subscribe';
    const successMessage = node.props.successMessage || 'Thank you for subscribing! Your updates are confirmed.';
    const ctaBg = (node.styles as any)?.ctaBgColor || (node.styles as any)?.accentColor || '#10B981';
    const ctaFg = (node.styles as any)?.ctaTextColor || '#020617';
    const radius = node.styles?.borderRadius || '12px';
    const alignClass = node.styles?.textAlign === 'left' ? 'mr-auto' : node.styles?.textAlign === 'right' ? 'ml-auto' : 'mx-auto';
    return `<section class="newsletter py-16 px-4 text-center bg-slate-900 border-y border-slate-800" style="${node.styles?.backgroundColor ? `background-color:${node.styles.backgroundColor};` : ''}border-radius:${radius};text-align:${node.styles?.textAlign || 'center'};">
      <div class="max-w-xl mx-auto space-y-4">
        <h2 class="text-2xl sm:text-3xl font-heading font-bold text-white" style="${node.styles?.headingColor ? `color:${node.styles.headingColor};` : ''}">${title}</h2>
        <p class="text-sm text-slate-400" style="${node.styles?.textColor ? `color:${node.styles.textColor};` : ''}">${subtitle}</p>
        <form class="newsletter-form flex flex-col sm:flex-row gap-2 pt-2 max-w-md ${alignClass}" onsubmit="event.preventDefault();">
          <input type="email" required aria-label="Email address" placeholder="${placeholder}" style="border-radius:${radius};" class="flex-1 bg-slate-950 border border-slate-700 px-4 py-2.5 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-400" />
          <button type="submit" style="background-color:${ctaBg};color:${ctaFg};border-radius:${radius};" class="px-5 py-2.5 font-bold text-xs shadow-md hover:opacity-95 transition-all cursor-pointer">${buttonText}</button>
        </form>
        <p class="newsletter-success-msg text-xs text-emerald-400 font-semibold hidden pt-2">✓ ${successMessage}</p>
      </div>
    </section>`;
  },
};

// ==============================================================================
// 17. CONTACT FORM
// ==============================================================================
export const contactFormDefinition: ComponentDefinition = {
  type: 'contact-form',
  label: 'Contact Form',
  category: 'engagement',
  defaultProps: {
    title: 'Consult with our Atelier Curators',
    subtitle: 'We assist with bespoke architectural orders, royal wedding gifts, and export inquiries.',
    recipientEmail: 'concierge@artisancrafts.in',
    showPhone: true,
    showMap: true,
    mapTitle: 'Atelier Workshop & Heritage Flagship',
    mapLocation: '',
    mapLat: undefined,
    mapLng: undefined,
    mapZoom: 14,
    mapHeight: 260,
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    maxWidth: '960px',
    padding: '32px 20px',
    borderRadius: '16px',
  },
  editableControls: [
    { name: 'title', label: 'Form Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Subtitle', type: 'textarea', category: 'props' },
    { name: 'recipientEmail', label: 'Destination Email', type: 'text', category: 'props' },
    { name: 'showPhone', label: 'Include Phone Field', type: 'boolean', category: 'props' },
    { name: 'showMap', label: 'Show OpenStreetMap Window', type: 'boolean', category: 'props', helper: 'Toggle interactive OpenStreetMap location display' },
    { name: 'mapTitle', label: 'Map Location Title', type: 'text', category: 'props' },
    { name: 'mapLocation', label: 'Physical Address', type: 'text', category: 'props' },
    { name: 'mapLat', label: 'Latitude Coordinate', type: 'number', category: 'props', defaultValue: 25.3176 },
    { name: 'mapLng', label: 'Longitude Coordinate', type: 'number', category: 'props', defaultValue: 82.9739 },
    { name: 'mapZoom', label: 'Map Zoom Level (1-18)', type: 'number', category: 'props', defaultValue: 14 },
    { name: 'mapHeight', label: 'Map Height (px)', type: 'number', category: 'props', defaultValue: 260 },
    { name: 'submitButtonText', label: 'Submit Button Text', type: 'text', category: 'props', defaultValue: 'Dispatch Inquiry →' },
  ],
  dataBindingSlots: ['store.contactEmail', 'settings.email', 'settings.address'],
  allowedParents: ['page', 'section-container', 'column-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const [submittedFeedback, setSubmittedFeedback] = useSafeState<string | null>(null);
    const title = node.props.title || 'Contact Concierge';
    const subtitle = node.props.subtitle;
    const recipientEmail =
      node.props.recipientEmail ||
      dataContext?.settings?.email ||
      dataContext?.store?.email ||
      dataContext?.store?.contactEmail ||
      'concierge@store.in';
    const showPhone = node.props.showPhone !== false;
    const showMap = node.props.showMap !== false;
    const stObj = (dataContext?.settings || {}) as Record<string, any>;
    const storeObj = (dataContext?.store || {}) as Record<string, any>;
    const storeAddrObj = typeof storeObj.address === 'object' && storeObj.address ? storeObj.address : {};
    const sellerCity = stObj.city || storeObj.city || storeAddrObj.city || '';
    const sellerState = stObj.state || storeObj.state || storeAddrObj.state || '';
    const sellerPincode = stObj.pincode || storeObj.pincode || storeAddrObj.pincode || '';
    const sellerCountry = stObj.country || storeObj.country || storeAddrObj.country || 'India';
    const sellerStreetAddr =
      (typeof stObj.address === 'string' && stObj.address.trim()) ||
      (typeof storeObj.address === 'string' && storeObj.address.trim()) ||
      storeAddrObj.street ||
      [sellerCity, sellerState, sellerPincode, sellerCountry].filter(Boolean).join(', ');
    const sellerLat = Number(stObj.latitude ?? storeObj.latitude ?? storeAddrObj.lat ?? storeAddrObj.coordinates?.lat);
    const sellerLng = Number(stObj.longitude ?? storeObj.longitude ?? storeAddrObj.lng ?? storeAddrObj.coordinates?.lng);
    const hasSellerCoords = Number.isFinite(sellerLat) && Number.isFinite(sellerLng) && (sellerLat !== 0 || sellerLng !== 0);

    const mapTitle = node.props.mapTitle || (storeObj.name ? `${storeObj.name} Store` : 'Store Location');
    const autoMapAddress = [sellerStreetAddr, sellerCity && !String(sellerStreetAddr).includes(sellerCity) ? sellerCity : '', sellerState && !String(sellerStreetAddr).includes(sellerState) ? sellerState : '', sellerPincode && !String(sellerStreetAddr).includes(sellerPincode) ? sellerPincode : ''].filter(Boolean).join(', ');
    const mapAddress = String(node.props.mapLocation || '').trim() || autoMapAddress || '';
    const rawLat = node.props.mapLat !== undefined && node.props.mapLat !== '' ? parseFloat(String(node.props.mapLat)) : NaN;
    const rawLng = node.props.mapLng !== undefined && node.props.mapLng !== '' ? parseFloat(String(node.props.mapLng)) : NaN;
    const mapLat = Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : (hasSellerCoords ? sellerLat : undefined);
    const mapLng = Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : (hasSellerCoords ? sellerLng : undefined);
    const mapZoom = Math.min(18, Math.max(1, parseInt(node.props.mapZoom, 10) || 14));
    const mapHeight = parseInt(node.props.mapHeight, 10) || 260;

    const safeLat = mapLat ?? 0;
    const safeLng = mapLng ?? 0;
    const bboxDelta = Math.max(0.002, Math.min(0.4, 180 / Math.pow(2, mapZoom)));
    const bbox = `${safeLng - bboxDelta}%2C${safeLat - bboxDelta}%2C${safeLng + bboxDelta}%2C${safeLat + bboxDelta}`;
    const mapEmbedUrl =
      mapLat !== undefined && mapLng !== undefined
        ? `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${safeLat}%2C${safeLng}`
        : '';
    const mapExternalUrl =
      mapLat !== undefined && mapLng !== undefined
        ? `https://www.openstreetmap.org/?mlat=${safeLat}&mlon=${safeLng}#map=${mapZoom}/${safeLat}/${safeLng}`
        : mapAddress
          ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(mapAddress)}`
          : 'https://www.openstreetmap.org/';
    const scopedTypoCss = buildScopedTypographyCss(node.id, node.styles);

    // Ensure container is wide enough for 2-column layout and doesn't get restricted by legacy 720px width
    const sanitizedStyles = { ...node.styles };
    if (sanitizedStyles.maxWidth === '720px' || !sanitizedStyles.maxWidth) {
      sanitizedStyles.maxWidth = '960px';
    }

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || '16px',
        boxShadow: node.styles.boxShadow || '0 10px 25px -5px rgba(0,0,0,0.3)',
        ...sanitizedStyles,
      })
    );

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-recipient-email={recipientEmail}
        style={customStyles}
        className="w-full max-w-5xl mx-auto my-8 sm:my-14 p-4 sm:p-8 rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl space-y-6 overflow-hidden"
      >
        {scopedTypoCss && <style dangerouslySetInnerHTML={{ __html: scopedTypoCss }} />}
        <div className="space-y-2 text-center sm:text-left">
          <span className="sh-eyebrow">Concierge &amp; Support</span>
          <h1
            style={{
              fontFamily: node.styles?.fontFamily,
              color: node.styles?.headingColor || undefined,
            }}
            className="font-heading text-2xl sm:text-3xl font-bold text-white break-words"
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="text-xs sm:text-sm text-slate-400 break-words max-w-2xl"
              style={{ color: node.styles?.mutedColor || undefined }}
            >
              {subtitle}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Form Side */}
          <div className="space-y-4">
            <div
              id="contact-feedback-box"
              className={`contact-feedback p-3 rounded-xl text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 ${
                submittedFeedback ? '' : 'hidden'
              }`}
            >
              {submittedFeedback}
            </div>

            <form
              data-contact-form="true"
              data-recipient-email={recipientEmail}
              id={`contact-form-${node.id}`}
              action="/api/contact"
              method="POST"
              onSubmit={(e) => {
                e.preventDefault();
                setSubmittedFeedback(`Inquiry dispatched cleanly to ${recipientEmail}.`);
              }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <label htmlFor={`contact-name-${node.id}`} className="text-[11px] font-semibold text-slate-300">
                  Your Full Name *
                </label>
                <input
                  id={`contact-name-${node.id}`}
                  name="fullName"
                  type="text"
                  required
                  placeholder="e.g. Priya Sharma"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor={`contact-email-${node.id}`} className="text-[11px] font-semibold text-slate-300">
                  Email Address *
                </label>
                <input
                  id={`contact-email-${node.id}`}
                  name="email"
                  type="email"
                  required
                  placeholder="priya@domain.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-emerald-500"
                />
              </div>

              {showPhone && (
                <div className="space-y-1">
                  <label htmlFor={`contact-phone-${node.id}`} className="text-[11px] font-semibold text-slate-300">
                    Phone / WhatsApp
                  </label>
                  <input
                    id={`contact-phone-${node.id}`}
                    name="phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor={`contact-topic-${node.id}`} className="text-[11px] font-semibold text-slate-300">
                  Inquiry Topic
                </label>
                <select
                  id={`contact-topic-${node.id}`}
                  name="topic"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="bespoke">Bespoke Artisan Commission</option>
                  <option value="corporate">Corporate / Wedding Bulk Gifting</option>
                  <option value="order_status">Existing Order &amp; Delivery</option>
                  <option value="export">International Export &amp; Custom Duty</option>
                  <option value="general">General Inquiries</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor={`contact-inquiry-${node.id}`} className="text-[11px] font-semibold text-slate-300">
                  Message &amp; Project Details *
                </label>
                <textarea
                  id={`contact-inquiry-${node.id}`}
                  name="inquiry"
                  rows={3}
                  required
                  placeholder="Describe your inquiry..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                {node.props.submitButtonText || 'Dispatch Inquiry →'}
              </button>
            </form>
          </div>

          {/* OpenStreetMap Window Side */}
          {showMap ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <span className="text-emerald-400">📍</span>
                    <span>{mapTitle}</span>
                  </div>
                  <a
                    href={mapExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-0.5"
                  >
                    Open Map ↗
                  </a>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{mapAddress || 'Auto-sync seller location from right panel'}</p>
                <div className="text-[10px] font-mono text-slate-500">
                  {mapLat !== undefined && mapLng !== undefined
                    ? `Coords: ${safeLat.toFixed(4)}, ${safeLng.toFixed(4)} | Zoom: ${mapZoom}x`
                    : 'Coords: Not set — click Fetch GPS or Auto-Map Seller Location'}
                </div>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-800 shadow-lg relative bg-slate-950">
                {mapEmbedUrl ? (
                  <iframe
                    title={mapTitle}
                    width="100%"
                    height={mapHeight}
                    style={{ border: 0 }}
                    loading="lazy"
                    src={mapEmbedUrl}
                  />
                ) : (
                  <div
                    style={{ height: mapHeight }}
                    className="flex flex-col items-center justify-center p-4 text-center text-slate-500 text-xs gap-2"
                  >
                    <span className="material-symbols-outlined text-2xl text-emerald-500/70">location_searching</span>
                    <span>No coordinates mapped yet. Use Auto-Map Seller Location or Fetch GPS in the Contact panel.</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col justify-center p-6 border border-dashed border-slate-800 rounded-xl text-center text-slate-500 space-y-2">
              <span className="text-2xl">🗺️</span>
              <p className="text-xs">Location Map Window is currently hidden in component settings.</p>
              <p className="text-[10px] text-slate-600">Toggle &quot;Show OpenStreetMap Window&quot; in the sidebar inspector to enable.</p>
            </div>
          )}
        </div>
      </div>
    );
  },
  exportTemplate: (node, dataContext) => {
    const showMap = node.props.showMap !== false;
    const stObj = (dataContext?.settings || {}) as Record<string, any>;
    const storeObj = (dataContext?.store || {}) as Record<string, any>;
    const storeAddrObj = typeof storeObj.address === 'object' && storeObj.address ? storeObj.address : {};
    const sellerLat = Number(stObj.latitude ?? storeObj.latitude ?? storeAddrObj.lat ?? storeAddrObj.coordinates?.lat);
    const sellerLng = Number(stObj.longitude ?? storeObj.longitude ?? storeAddrObj.lng ?? storeAddrObj.coordinates?.lng);
    const hasSellerCoords = Number.isFinite(sellerLat) && Number.isFinite(sellerLng) && (sellerLat !== 0 || sellerLng !== 0);
    const rawLat = node.props.mapLat !== undefined && node.props.mapLat !== '' ? parseFloat(String(node.props.mapLat)) : NaN;
    const rawLng = node.props.mapLng !== undefined && node.props.mapLng !== '' ? parseFloat(String(node.props.mapLng)) : NaN;
    const mapLat = Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : (hasSellerCoords ? sellerLat : undefined);
    const mapLng = Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : (hasSellerCoords ? sellerLng : undefined);
    const mapZoom = Math.min(18, Math.max(1, parseInt(node.props.mapZoom, 10) || 14));
    const mapHeight = parseInt(node.props.mapHeight, 10) || 260;
    const sellerAddr =
      (typeof stObj.address === 'string' && stObj.address.trim()) ||
      [stObj.city || storeObj.city, stObj.state || storeObj.state, stObj.pincode || storeObj.pincode, stObj.country || 'India'].filter(Boolean).join(', ');
    const mapAddress = String(node.props.mapLocation || '').trim() || sellerAddr || '';
    const mapTitle = node.props.mapTitle || (storeObj.name ? `${storeObj.name} Location` : 'Our Location');
    const submitLabel = node.props.submitButtonText || 'Send Inquiry';
    const scopedTypoCss = buildScopedTypographyCss(node.id, node.styles);

    const bboxDelta = Math.max(0.002, Math.min(0.4, 180 / Math.pow(2, mapZoom)));
    const safeMapLat = mapLat ?? 0;
    const safeMapLng = mapLng ?? 0;
    const bbox = `${safeMapLng - bboxDelta}%2C${safeMapLat - bboxDelta}%2C${safeMapLng + bboxDelta}%2C${safeMapLat + bboxDelta}`;
    const mapUrl =
      mapLat !== undefined && mapLng !== undefined
        ? `https://www.openstreetmap.org/?mlat=${safeMapLat}&mlon=${safeMapLng}#map=${mapZoom}/${safeMapLat}/${safeMapLng}`
        : mapAddress
          ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(mapAddress)}`
          : 'https://www.openstreetmap.org/';

    const formHtml = `
      <form id="contact-form-${node.id}" class="sovereign-contact-form rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-300 mb-1.5">Your Name</label>
            <input type="text" name="name" required placeholder="Full Name" class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
            <input type="email" name="email" required placeholder="you@example.com" class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-300 mb-1.5">Message / Inquiry</label>
          <textarea name="message" rows="4" required placeholder="How can we help you today?" class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"></textarea>
        </div>
        <button type="submit" class="btn-primary px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer">${submitLabel}</button>
        <p class="contact-form-status text-xs text-emerald-400 font-semibold hidden"></p>
      </form>
    `;

    const mapHtml =
      showMap && (mapLat !== undefined && mapLng !== undefined || mapAddress)
        ? `
        <div class="mt-6 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900/60 p-4 space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-white">📍 ${mapTitle}</span>
            <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="text-emerald-400 text-xs">Open Map ↗</a>
          </div>
          ${mapAddress ? `<p class="text-xs text-slate-400">${mapAddress}</p>` : ''}
          ${mapLat !== undefined && mapLng !== undefined ? `<iframe title="${mapTitle}" width="100%" height="${mapHeight}" style="border:0;border-radius:12px;" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${safeMapLat}%2C${safeMapLng}"></iframe>` : ''}
        </div>
      `
        : '';

    return `
      <section id="contact-form-section" data-component-id="${node.id}" data-component-type="${node.type}" class="py-12 px-4 max-w-4xl mx-auto">
        ${scopedTypoCss ? `<style>${scopedTypoCss}</style>` : ''}
        <h2 class="text-2xl sm:text-3xl font-heading font-bold text-white mb-2">${node.props.title || 'Contact Us'}</h2>
        <p class="text-slate-400 text-xs sm:text-sm mb-6">${node.props.subtitle || 'Send us a message and our team will respond promptly.'}</p>
        ${formHtml}
        ${mapHtml}
      </section>
    `;
  },
};

// ==============================================================================
// 18. FAQ
// ==============================================================================
export const faqDefinition: ComponentDefinition = {
  type: 'faq',
  label: 'FAQ Accordion',
  category: 'engagement',
  defaultProps: {
    title: 'Frequently Answered Questions',
    exclusiveAccordion: true,
    items: [
      {
        question: 'How do I authenticate Geographical Indication (GI) tagged pieces?',
        answer: 'Every piece is accompanied by a tamper-proof provenance seal and registered QR code linked directly to the corresponding Ministry of Commerce GI registry number.',
      },
      {
        question: 'What is your air transit and insured courier timeline?',
        answer: 'All orders undergo museum-grade multi-layer packaging and dispatch via BlueDart Air or DHL Express within 24-48 hours. Domestic transit takes 2-4 business days.',
      },
      {
        question: 'Do you accept bespoke architectural commissions?',
        answer: 'Yes, our guild master artisans regularly sculpt life-sized brass installations, temple bells, and hand-embroidered wall tapestries for bespoke residences.',
      },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      category: 'props',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      defaultValue: 'h2',
    },
    { name: 'exclusiveAccordion', label: 'Exclusive Single-Open Accordion', type: 'boolean', category: 'props', defaultValue: true, helper: 'Uses native <details name> so opening one item closes others' },
    { name: 'items', label: 'FAQ Questions & Answers', type: 'faq-items' as any, category: 'props' },
  ],
  dataBindingSlots: ['store.faqs'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    let livePolicies: Record<string, any> = {};
    try {
      const raw = dataContext?.settings?.policies;
      livePolicies = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
    } catch {
      livePolicies = {};
    }
    const liveFaqItems = Array.isArray(livePolicies.faqItems) && livePolicies.faqItems.length > 0
      ? livePolicies.faqItems
      : null;
    const title = node.props.title || livePolicies.faqTitle || 'Frequently Asked Questions';
    const propItems =
      Array.isArray(node.props.items) && node.props.items.length > 0
        ? node.props.items
        : Array.isArray(node.props.faqs) && node.props.faqs.length > 0
          ? node.props.faqs
          : null;
    const defaultItems = Array.isArray(faqDefinition.defaultProps?.items)
      ? faqDefinition.defaultProps.items
      : [];
    const items =
      node.dataBinding?.source === 'faqs'
        ? (liveFaqItems || propItems || defaultItems)
        : (propItems || liveFaqItems || defaultItems);
    const customStyles = stripOuterLayoutStyles(convertStylesToCss(node.styles));

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        style={customStyles}
        className="w-full py-16 px-6"
      >
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-3">
            <span className="sh-eyebrow">
              Assurance &amp; Transparency
            </span>
            <h1
              className="font-heading text-2xl sm:text-4xl font-bold text-white break-words"
              style={{ color: node.styles?.headingColor || undefined }}
            >
              {title}
            </h1>
            <p
              className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto"
              style={{ color: node.styles?.mutedColor || undefined }}
            >
              Quick answers on orders, shipping, returns, warranties, and payments.
            </p>
          </div>

          <div className="space-y-3">
            {items.map((item: any, idx: number) => (
              <details
                key={idx}
                name={node.props.exclusiveAccordion !== false ? `faq-${node.id}` : undefined}
                className="group rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition-all [&_summary::-webkit-details-marker]:hidden cursor-pointer"
                style={{
                  backgroundColor: node.styles?.cardBgColor || undefined,
                  borderColor: node.styles?.cardBorderColor || undefined,
                  borderRadius: node.styles?.cardRadius || undefined,
                  boxShadow: node.styles?.cardShadow || undefined,
                  padding: node.styles?.cardPadding || undefined,
                }}
              >
                <summary
                  className="flex items-center justify-between font-semibold text-xs sm:text-sm text-slate-100 select-none"
                  style={{ color: node.styles?.headingColor || node.styles?.cardColor || undefined }}
                >
                  <span className="pr-4">{item.question}</span>
                  <span
                    className="text-emerald-400 transition-transform group-open:rotate-180"
                    style={{ color: node.styles?.accentColor || undefined }}
                  >
                    ▼
                  </span>
                </summary>
                <p
                  className="mt-3 text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3 break-words"
                  style={{ color: node.styles?.textColor || node.styles?.color || undefined }}
                >
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const propItems =
      Array.isArray(node.props.items) && node.props.items.length > 0
        ? node.props.items
        : Array.isArray(node.props.faqs) && node.props.faqs.length > 0
          ? node.props.faqs
          : Array.isArray(faqDefinition.defaultProps?.items)
            ? faqDefinition.defaultProps.items
            : [];
    const cardStyleInline = [
      node.styles?.cardBgColor ? `background-color:${node.styles.cardBgColor};` : '',
      node.styles?.cardBorderColor ? `border-color:${node.styles.cardBorderColor};` : '',
      node.styles?.cardRadius ? `border-radius:${node.styles.cardRadius};` : '',
      node.styles?.cardPadding ? `padding:${node.styles.cardPadding};` : '',
    ].filter(Boolean).join('');
    const exclusive = node.props.exclusiveAccordion !== false;
    const nameAttr = exclusive ? ` name="faq-${node.id}"` : '';
    const listHtml = propItems
      .map(
        (it: any) =>
          `<details${nameAttr} class="faq-item sovereign-details rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden transition-all" style="${cardStyleInline}"><summary class="faq-question w-full flex items-center justify-between p-4 text-left font-semibold text-sm text-slate-100 cursor-pointer select-none"><span class="pr-4">${it.question || ''}</span><span class="faq-chevron text-emerald-400 transition-transform duration-200 material-symbols-outlined text-base">expand_more</span></summary><div class="faq-answer px-4 pb-4 text-xs text-slate-300 leading-relaxed pt-2 border-t border-slate-800/80 break-words">${it.answer || ''}</div></details>`
      )
      .join('');
    return `<section class="faq-accordion py-16 max-w-4xl mx-auto px-6"><div class="text-center space-y-2 mb-8"><span class="text-xs font-bold uppercase tracking-wider text-emerald-400">Assurance &amp; Transparency</span><h2 class="text-2xl sm:text-3xl font-heading font-bold break-words">${node.props.title || 'Frequently Asked Questions'}</h2></div><div class="space-y-3">${listHtml}</div></section>`;
  },
};

// ==============================================================================
// 19. STORE LOCATION & INTERACTIVE MAP
// ==============================================================================
export const storeMapDefinition: ComponentDefinition = {
  type: 'store-map',
  label: 'Flagship Atelier & Map',
  category: 'engagement',
  defaultProps: {
    title: 'Visit Our Atelier',
    subtitle: 'Visit us at our studio.',
    atelierName: '',
    address: '',
    phone: '',
    email: '',
    hours: '',
    directionsUrl: '',
    coordinates: '',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      category: 'props',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      defaultValue: 'h2',
    },
    { name: 'subtitle', label: 'Subtitle', type: 'textarea', category: 'props' },
    { name: 'atelierName', label: 'Atelier Name', type: 'text', category: 'props' },
    { name: 'address', label: 'Physical Address', type: 'textarea', category: 'props' },
    { name: 'phone', label: 'Phone Number', type: 'text', category: 'props' },
    { name: 'email', label: 'Email', type: 'text', category: 'props' },
    { name: 'hours', label: 'Operating Hours', type: 'text', category: 'props' },
    { name: 'directionsUrl', label: 'Google Maps Link', type: 'text', category: 'props' },
    { name: 'coordinates', label: 'Coordinates (lat, lng)', type: 'text', category: 'props' },
  ],
  dataBindingSlots: ['store.settings', 'store.contact'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || 'Visit Our Heritage Atelier & Foundry';
    const subtitle =
      node.props.subtitle ||
      'Witness master metalsmiths and textile artists in person at our flagship guildhouse.';
    const atelierName = node.props.atelierName || '';
    const address =
      dataContext?.settings?.address || node.props.address || '';
    const phone = node.props.phone || dataContext?.settings?.phone || '';
    const email = node.props.email || dataContext?.settings?.email || '';
    const hours = node.props.hours || '';
    const directionsUrl = node.props.directionsUrl || '';
    const coordinates = node.props.coordinates || '26.9239° N, 75.8267° E';

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 16px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        style={customStyles}
        className="w-full py-10 px-4 sm:py-16 sm:px-6 store-map-section overflow-hidden"
      >
        <div className="max-w-6xl mx-auto space-y-6 sm:space-y-10">
          <div className="text-center space-y-2 sm:space-y-3 max-w-2xl mx-auto">
            <span
              className="text-xs font-bold uppercase tracking-wider text-emerald-400"
              style={{ color: node.styles?.accentColor || undefined }}
            >
              PHYSICAL PRESENCE &amp; VISITS
            </span>
            <h2
              className="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight break-words"
              style={{ color: node.styles?.headingColor || undefined }}
            >
              {title}
            </h2>
            <p
              className="text-xs sm:text-sm text-slate-400 leading-relaxed break-words"
              style={{ color: node.styles?.mutedColor || node.styles?.textColor || undefined }}
            >
              {subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
            {/* Atelier Info Card */}
            <div
              className="lg:col-span-5 p-4 sm:p-8 rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur flex flex-col justify-between space-y-6 shadow-xl"
              style={{
                backgroundColor: node.styles?.cardBgColor || undefined,
                borderColor: node.styles?.cardBorderColor || undefined,
              }}
            >
              <div className="space-y-4 sm:space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-lg shrink-0">
                    🏛️
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-bold text-sm sm:text-base text-white break-words">
                      {atelierName}
                    </h3>
                    <span className="text-[11px] text-emerald-400 font-mono">
                      {coordinates}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-4 text-xs text-slate-300">
                  <div className="flex items-start gap-3">
                    <span className="text-base text-emerald-400 mt-0.5 shrink-0">📍</span>
                    <div>
                      <p className="font-semibold text-slate-200">Address</p>
                      <p className="text-slate-400 mt-0.5 leading-relaxed break-words">{address}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="text-base text-emerald-400 mt-0.5 shrink-0">🕒</span>
                    <div>
                      <p className="font-semibold text-slate-200">Hours of Exhibition</p>
                      <p className="text-slate-400 mt-0.5 leading-relaxed break-words">{hours}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="text-base text-emerald-400 mt-0.5 shrink-0">📞</span>
                    <div>
                      <p className="font-semibold text-slate-200">Direct Concierge</p>
                      <a
                        href={`tel:${phone}`}
                        className="text-emerald-400 hover:underline mt-0.5 inline-block font-mono"
                      >
                        {phone}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="text-base text-emerald-400 mt-0.5 shrink-0">✉️</span>
                    <div>
                      <p className="font-semibold text-slate-200">Curator Inquiries</p>
                      <a
                        href={`mailto:${email}`}
                        className="text-emerald-400 hover:underline mt-0.5 inline-block font-mono break-all"
                      >
                        {email}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row gap-3">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs uppercase tracking-wider text-center transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <span>Get Driving Directions</span>
                  <span>↗</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(address);
                      alert('Address copied to clipboard!');
                    }
                  }}
                  className="py-3 px-4 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
                  title="Copy address to clipboard"
                >
                  <span>📋</span>
                  <span>Copy</span>
                </button>
              </div>
            </div>

            {/* Interactive Vector / Embedded Map Container */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden relative min-h-[300px] sm:min-h-[360px] shadow-2xl flex flex-col">
              {/* Map Canvas / Simulated Interactive View */}
              <div className="relative w-full h-full flex-1 min-h-[280px] sm:min-h-[340px] bg-slate-950 overflow-hidden flex items-center justify-center">
                {/* Stylized Map Grid Texture */}
                <div
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'radial-gradient(#10b981 1px, transparent 1px), radial-gradient(#64748b 1px, #030712 1px)',
                    backgroundSize: '32px 32px',
                    backgroundPosition: '0 0, 16px 16px',
                  }}
                />

                {/* Simulated Street Grid Vectors */}
                <svg
                  className="absolute inset-0 w-full h-full opacity-40 pointer-events-none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <line x1="0" y1="20%" x2="100%" y2="25%" stroke="#334155" strokeWidth="3" />
                  <line x1="0" y1="55%" x2="100%" y2="50%" stroke="#10b981" strokeWidth="2" strokeDasharray="6 4" />
                  <line x1="0" y1="80%" x2="100%" y2="78%" stroke="#334155" strokeWidth="2" />
                  <line x1="25%" y1="0" x2="28%" y2="100%" stroke="#334155" strokeWidth="3" />
                  <line x1="50%" y1="0" x2="48%" y2="100%" stroke="#10b981" strokeWidth="2" strokeDasharray="6 4" />
                  <line x1="75%" y1="0" x2="72%" y2="100%" stroke="#334155" strokeWidth="2" />
                  {/* Landmark Outlines */}
                  <rect x="28%" y="30%" width="120" height="70" rx="8" fill="#1e293b" opacity="0.6" />
                  <rect x="55%" y="60%" width="140" height="60" rx="8" fill="#1e293b" opacity="0.6" />
                </svg>

                {/* Animated Pulsing Location Beacon Pin */}
                <div className="relative z-10 flex flex-col items-center animate-bounce-subtle">
                  <div className="relative flex items-center justify-center">
                    <span className="absolute w-12 h-12 rounded-full bg-emerald-500/30 animate-ping" />
                    <span className="absolute w-8 h-8 rounded-full bg-emerald-500/50" />
                    <div className="relative z-10 w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 border-2 border-white shadow-xl flex items-center justify-center text-slate-950 font-bold text-sm">
                      📍
                    </div>
                  </div>
                  <div className="mt-2 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-emerald-500/40 backdrop-blur shadow-xl text-center">
                    <span className="text-[11px] font-bold text-white block">
                      {atelierName}
                    </span>
                    <span className="text-[9px] text-emerald-400 font-mono">
                      {coordinates}
                    </span>
                  </div>
                </div>

                {/* Interactive Controls Overlay */}
                <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 hover:border-emerald-500 text-white text-[11px] font-medium flex items-center gap-1.5 transition-all shadow-md"
                  >
                    <span>View Live Map</span>
                    <span className="text-emerald-400">↗</span>
                  </a>
                </div>

                {/* Live Navigation Footer Bar */}
                <div className="absolute bottom-0 inset-x-0 p-2 sm:p-3 bg-slate-900/90 border-t border-slate-800/80 backdrop-blur flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 text-[10px] sm:text-[11px] text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{hours}</span>
                  </div>
                  <span className="font-mono text-emerald-400">{coordinates}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    return `<section class="store-map py-16 px-6 max-w-6xl mx-auto"><h2 class="text-3xl font-bold">${node.props.title || 'Our Atelier'}</h2></section>`;
  },
};


