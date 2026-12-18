/* eslint-disable react-hooks/rules-of-hooks -- registry renderer callbacks invoke hooks in host render scope by design; runtime behavior unchanged */
/* eslint-disable @next/next/no-img-element */
import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, ImagePlaceholder, formatPrice, getSafeCustomAttributes, parseInlineCss, stripOuterLayoutStyles, resolveSurfaceTone } from '../helpers';
import { sanitizeCustomHtml } from '@/lib/security/sanitize';
import { interpolateDataPlaceholders } from '@/lib/editor/data-binding';

// Universal Helper: Safe useState that never throws in SSR / Static Markup Generation
function useSafeState<T>(initial: T | (() => T)): [T, (val: T | ((prev: T) => T)) => void] {
  if (typeof window === 'undefined') {
    const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
    return [initVal, () => { }];
  }
  try {
    if (typeof React.useState === 'function') {
      const res = React.useState(initial);
      if (Array.isArray(res) && res.length >= 2) {
        return res;
      }
    }
  } catch {
    // Fallback if useState throws or dispatcher is missing
  }
  const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
  return [initVal, () => { }];
}

// ==============================================================================
// 4. HERO
// ==============================================================================
export const heroDefinition: ComponentDefinition = {
  type: 'hero',
  label: 'Hero Banner',
  category: 'media',
  defaultProps: {
    title: 'Generational Craftsmanship for Living Royalty',
    subtitle: 'Explore authentic GI-tagged brassware, Banarasi silks, and tribal decor direct from generational masters.',
    ctaText: 'Shop SellerHub Collection',
    ctaLink: '/shop',
    badgeText: 'Festive Edition',
    imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200',
    bannerOpacity: 100,
    overlayOpacity: 0,
    textBackdrop: 'shadow',
    textPosition: 'center',
    bannerSizeMode: 'original',
    imageFocalPosition: 'center',
    bannerImages: [],
    bannerAutoRotate: true,
    videoUrl: '',
    enableScrollReveal: true,
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    color: 'var(--color-text, #F8FAFC)',
    padding: '80px 24px',
    textAlign: 'center',
  },
  editableControls: [
    { name: 'title', label: 'Headline (H1)', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Subtitle Description', type: 'textarea', category: 'props' },
    { name: 'ctaText', label: 'CTA Button Text', type: 'text', category: 'props' },
    { name: 'ctaLink', label: 'CTA Link Target', type: 'text', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'imageUrl', label: 'Background / Hero Image URL', type: 'image', category: 'props' },
    { name: 'videoUrl', label: 'Background Video URL (MP4/WebM)', type: 'text', category: 'props', helper: 'Optional ambient muted looping video background' },
    { name: 'enableScrollReveal', label: 'Enable Scroll Reveal Animation', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'bannerImages',
      label: 'Multiple Banner Images (Slider)',
      type: 'banner-images' as any,
      category: 'props',
      helper: 'Add multiple banner images to rotate in the hero section',
    },
    { name: 'bannerAutoRotate', label: 'Auto Rotate Multiple Banners', type: 'boolean', category: 'props' },
    {
      name: 'bannerSizeMode',
      label: 'Banner Image Dimensions',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Original Dimensions (No Crop)', value: 'original' },
        { label: 'Full-Bleed Cover', value: 'cover' },
        { label: 'Fit Inside (Contain)', value: 'contain' },
      ],
    },
    {
      name: 'bannerOpacity',
      label: 'Banner Visibility (%)',
      type: 'select',
      category: 'props',
      options: [
        { label: '100% (Pure Clarity)', value: 100 },
        { label: '90%', value: 90 },
        { label: '80%', value: 80 },
        { label: '70%', value: 70 },
        { label: '50%', value: 50 },
        { label: '30%', value: 30 },
      ],
    },
    {
      name: 'overlayOpacity',
      label: 'Dark Overlay Filter (%)',
      type: 'select',
      category: 'props',
      options: [
        { label: '0% (Clean Banner)', value: 0 },
        { label: '15% (Subtle)', value: 15 },
        { label: '30% (Medium)', value: 30 },
        { label: '50% (Dim)', value: 50 },
      ],
    },
    {
      name: 'textBackdrop',
      label: 'Text Backdrop Style',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Deep Shadow (100% Clear Banner)', value: 'shadow' },
        { label: 'Frosted Glass Badge', value: 'glass' },
        { label: 'Solid Dark Chip', value: 'solid' },
        { label: 'None', value: 'none' },
      ],
    },
    {
      name: 'textPosition',
      label: 'Headline Placement',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Center', value: 'center' },
        { label: 'Bottom Left', value: 'bottom-left' },
        { label: 'Bottom Center', value: 'bottom-center' },
      ],
    },
    {
      name: 'imageFocalPosition',
      label: 'Banner Image Focal Placement',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Center', value: 'center' },
        { label: 'Top', value: 'top' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
    },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
    { name: 'secondaryCtaText', label: 'Secondary Button Label (Optional)', type: 'text', category: 'props' },
    { name: 'secondaryCtaLink', label: 'Secondary Button Link', type: 'text', category: 'props' },
    { name: 'minHeight', label: 'Min Height (e.g. 420px)', type: 'text', category: 'styles' },
  ],
  dataBindingSlots: ['campaign.activeHero'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['badge', 'button'],
  renderer: ({ node, dataContext, activeViewport, renderChild }) => {
    const isMobile = activeViewport === 'mobile';
    const isTablet = activeViewport === 'tablet';
    const title = node.props.title || node.props.headline || (dataContext?.store?.name ? `${dataContext.store.name} — Signature Collection` : 'Generational Masterpieces');
    const subtitle = node.props.subtitle || node.props.subheadline || 'Bespoke handcrafts curated for living elegance.';
    const ctaText = node.props.ctaText || node.props.primaryCtaText || 'Explore Catalog';
    const secondaryCtaText = node.props.secondaryCtaText || '';
    const secondaryCtaLink = node.props.secondaryCtaLink || '/about';
    const badgeText = node.props.badgeText;
    const primaryImageUrl = node.props.imageUrl || node.props.backgroundUrl || node.props.bannerUrl || '';
    const videoUrl = node.props.videoUrl || '';

    const rawBannerList: string[] = [];
    if (Array.isArray(node.props.bannerImages)) {
      for (const entry of node.props.bannerImages) {
        const u = typeof entry === 'string' ? entry : entry?.url;
        if (u && typeof u === 'string' && u.trim() && !rawBannerList.includes(u.trim())) {
          rawBannerList.push(u.trim());
        }
      }
    }
    if (primaryImageUrl && !rawBannerList.includes(primaryImageUrl)) {
      rawBannerList.unshift(primaryImageUrl);
    }

    const [activeBannerIdx, setActiveBannerIdx] = useSafeState<number>(0);
    const safeIdx = rawBannerList.length > 0 ? activeBannerIdx % rawBannerList.length : 0;
    const imageUrl = rawBannerList[safeIdx] || primaryImageUrl;
    const bannerListKey = rawBannerList.join('|');

    if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      React.useEffect(() => {
        setActiveBannerIdx(0);
      }, [primaryImageUrl, bannerListKey, setActiveBannerIdx]);

      // eslint-disable-next-line react-hooks/rules-of-hooks
      React.useEffect(() => {
        if (rawBannerList.length <= 1 || node.props.bannerAutoRotate === false || String(node.props.bannerAutoRotate) === 'false') return;
        const timer = window.setInterval(() => {
          setActiveBannerIdx((prev) => (prev + 1) % rawBannerList.length);
        }, 4500);
        return () => window.clearInterval(timer);
      }, [rawBannerList.length, node.props.bannerAutoRotate, setActiveBannerIdx]);
    }

    const bannerOpacity =
      node.props.bannerOpacity !== undefined && node.props.bannerOpacity !== ''
        ? Number(node.props.bannerOpacity)
        : 100;
    const overlayOpacity =
      node.props.overlayOpacity !== undefined && node.props.overlayOpacity !== ''
        ? Number(node.props.overlayOpacity)
        : 0;
    const textBackdrop = node.props.textBackdrop || 'shadow';
    const textPosition = node.props.textPosition || 'center';
    const bannerSizeMode = node.props.bannerSizeMode || 'original';

    const customStyles = convertStylesToCss(node.styles);

    const backdropClass =
      textBackdrop === 'glass'
        ? 'backdrop-blur-md bg-slate-950/45 border border-white/15 p-6 sm:p-10 rounded-3xl shadow-2xl'
        : textBackdrop === 'solid'
          ? 'bg-slate-950/75 border border-white/10 p-6 sm:p-8 rounded-2xl shadow-xl'
          : textBackdrop === 'none'
            ? 'p-4 sm:p-6'
            : 'p-4 sm:p-6 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]';

    const positionClass =
      textPosition === 'bottom-left'
        ? 'items-start text-left justify-end'
        : textPosition === 'bottom-center'
          ? 'items-center text-center justify-end'
          : 'items-center text-center justify-center';

    const useOriginalImg = Boolean(imageUrl && !videoUrl) && bannerSizeMode === 'original';
    const hasExplicitPadding = Boolean(
      customStyles.padding || customStyles.paddingTop || customStyles.paddingBottom
    );
    const sectionStyle =
      useOriginalImg && !hasExplicitPadding
        ? {
          ...customStyles,
          padding: 0,
          paddingTop: 0,
          paddingBottom: 0,
          paddingLeft: 0,
          paddingRight: 0,
        }
        : customStyles;
    const bannerFocal = node.props.imageFocalPosition || node.styles?.objectPosition || 'center';
    const heroFit = (node.styles?.objectFit || node.props.objectFit || (bannerSizeMode === 'contain' ? 'contain' : 'cover')) as any;
    const heroAlign =
      node.props.alignment ||
      (textPosition === 'bottom-left' && (!node.styles?.textAlign || node.styles.textAlign === 'center')
        ? 'left'
        : node.styles?.textAlign || 'center');
    const heroCtaBg = node.styles?.ctaBgColor || node.styles?.accentColor || undefined;
    const heroCtaText = node.styles?.ctaTextColor || undefined;
    const heroAnimateAttr = node.props.enableScrollReveal ? 'fade-up' : undefined;

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type="hero"
        data-banner-mode={bannerSizeMode}
        data-has-banner={imageUrl || videoUrl ? 'true' : 'false'}
        {...(rawBannerList.length > 1
          ? {
              'data-hero-banners': JSON.stringify(rawBannerList),
              'data-banner-auto-rotate': String(node.props.bannerAutoRotate !== false),
            }
          : {})}
        {...(heroAnimateAttr ? { 'data-animate': heroAnimateAttr } : {})}
        style={sectionStyle}
        className={`hero-banner sovereign-hero relative w-full ${useOriginalImg
          ? 'p-0 min-h-[260px]'
          : `py-12 px-4 sm:py-20 sm:px-6 min-h-[340px] sm:min-h-[420px] flex flex-col ${positionClass}`
          } overflow-hidden border-b border-slate-800/60`}
      >
        {videoUrl ? (
          <video
            src={videoUrl}
            poster={imageUrl || undefined}
            autoPlay
            muted
            loop
            playsInline
            className="hero-banner-bg absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            style={{ opacity: bannerOpacity / 100, objectFit: heroFit, objectPosition: bannerFocal }}
          />
        ) : imageUrl && useOriginalImg ? (
          <img
            src={imageUrl}
            alt={title}
            className="hero-banner-img hero-banner-bg w-full h-auto block pointer-events-none select-none transition-opacity duration-300"
            style={{ width: '100%', height: 'auto', opacity: bannerOpacity / 100, objectFit: heroFit, objectPosition: bannerFocal }}
          />
        ) : imageUrl ? (
          <div
            className={`hero-banner-bg absolute inset-0 ${heroFit === 'contain' ? 'bg-contain bg-no-repeat' : 'bg-cover'} pointer-events-none transition-opacity duration-300`}
            style={{
              backgroundImage: `url("${imageUrl}")`,
              backgroundPosition: bannerFocal,
              opacity: bannerOpacity / 100,
            }}
          />
        ) : null}
        {(imageUrl || videoUrl) && overlayOpacity > 0 && (
          <div
            className="hero-scrim absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/40 to-slate-950/25 pointer-events-none"
            style={{ backgroundColor: `rgba(2, 6, 23, ${overlayOpacity / 100})` }}
          />
        )}
        {!(imageUrl || videoUrl) && overlayOpacity > 0 && (
          <div
            className="hero-scrim absolute inset-0 bg-slate-950 pointer-events-none transition-opacity duration-300"
            style={{ opacity: overlayOpacity / 100 }}
          />
        )}
        {rawBannerList.length > 1 && (
          <>
            <button
              type="button"
              data-hero-prev={node.id}
              onClick={(e) => {
                e.stopPropagation();
                setActiveBannerIdx((prev) => (prev - 1 + rawBannerList.length) % rawBannerList.length);
              }}
              aria-label="Previous banner"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-slate-950/55 hover:bg-slate-900/90 backdrop-blur-md text-white border border-white/20 hover:border-white/40 flex items-center justify-center cursor-pointer transition-all hover:scale-105 shadow-xl"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              data-hero-next={node.id}
              onClick={(e) => {
                e.stopPropagation();
                setActiveBannerIdx((prev) => (prev + 1) % rawBannerList.length);
              }}
              aria-label="Next banner"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-slate-950/55 hover:bg-slate-900/90 backdrop-blur-md text-white border border-white/20 hover:border-white/40 flex items-center justify-center cursor-pointer transition-all hover:scale-105 shadow-xl"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <div className="hero-indicator-dock absolute bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 shadow-2xl">
              <span
                data-hero-counter="true"
                className="text-[10px] font-mono font-semibold text-white/80 tabular-nums tracking-wider pr-2 border-r border-white/15"
              >
                {String(safeIdx + 1).padStart(2, '0')} / {String(rawBannerList.length).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-1.5">
                {rawBannerList.map((_, bIdx) => (
                  <button
                    key={bIdx}
                    type="button"
                    data-hero-dot={bIdx}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveBannerIdx(bIdx);
                    }}
                    aria-label={`Banner ${bIdx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      bIdx === safeIdx
                        ? 'w-7 bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.55)]'
                        : 'w-2 bg-white/35 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}
        <div
          className={`${useOriginalImg ? `hero-overlay-content absolute inset-x-0 top-0 h-full max-h-[600px] z-10 flex flex-col ${positionClass} p-4 sm:p-8` : 'hero-overlay-content relative z-10 w-full'}`}
        >
          <div
            className={`max-w-3xl mx-auto space-y-4 sm:space-y-5 transition-all ${backdropClass}`}
            style={{
              backgroundColor: node.styles?.cardBgColor || undefined,
              borderColor: node.styles?.cardBorderColor || undefined,
              borderRadius: node.styles?.cardRadius || undefined,
              boxShadow: node.styles?.cardShadow || undefined,
            }}
          >
            {badgeText && (
              <span
                data-badge-tag="true"
                className="sovereign-badge-tag inline-block px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold tracking-wide"
                style={{
                  backgroundColor: node.styles?.badgeBgColor || undefined,
                  color: node.styles?.badgeColor || node.styles?.accentColor || undefined,
                  borderColor:
                    node.styles?.badgeBorderColor ||
                    (node.styles?.accentColor ? `${node.styles.accentColor}40` : undefined),
                }}
              >
                {badgeText}
              </span>
            )}
            {(() => {
              const rawTag = String(node.props.headingTag || 'h1').toLowerCase();
              const HeroHeadingTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawTag) ? rawTag : 'h1') as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
              const tagColor = (node.styles as any)?.[`${HeroHeadingTag}Color`] || node.styles?.headingColor || undefined;
              const tagSize = (node.styles as any)?.[`${HeroHeadingTag}Size`] || node.styles?.fontSize || undefined;
              return (
                <HeroHeadingTag
                  className={`hero-overlay-title font-heading ${isMobile
                    ? 'text-2xl sm:text-3xl'
                    : isTablet
                      ? 'text-3xl sm:text-4xl'
                      : 'text-2xl sm:text-4xl md:text-5xl'
                    } font-bold tracking-tight ${imageUrl ? 'text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]' : ''} leading-tight break-words`}
                  style={{
                    ...(tagColor ? { color: tagColor } : {}),
                    fontFamily: node.styles?.fontFamily || undefined,
                    fontSize: tagSize,
                    fontWeight: ((node.styles as any)?.headingFontWeight || node.styles?.fontWeight) as any || undefined,
                    letterSpacing: node.styles?.letterSpacing || undefined,
                    lineHeight: node.styles?.lineHeight || undefined,
                    textTransform: (node.styles?.textTransform as any) || undefined,
                    textAlign: heroAlign as any,
                  }}
                >
                  {title}
                </HeroHeadingTag>
              );
            })()}
            <p
              className={`hero-overlay-subtitle text-xs sm:text-base ${imageUrl || videoUrl ? 'text-slate-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]' : 'text-slate-300'} max-w-2xl mx-auto leading-relaxed break-words`}
              style={{
                ...(node.styles?.textColor ? { color: node.styles.textColor } : {}),
                fontFamily: node.styles?.fontFamily || undefined,
                textAlign: heroAlign as any,
              }}
            >
              {subtitle}
            </p>
            <div
              className={`pt-2 w-full sm:w-auto flex flex-wrap gap-3 ${heroAlign === 'left' ? 'justify-start' : heroAlign === 'right' ? 'justify-end' : 'justify-center'}`}
            >
              <a
                href={node.props.ctaLink || node.props.primaryCtaUrl || 'shop.html'}
                style={
                  heroCtaBg || heroCtaText
                    ? {
                      background: heroCtaBg || undefined,
                      backgroundColor: heroCtaBg || undefined,
                      color: heroCtaText || '#020617',
                    }
                    : undefined
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs sm:text-sm shadow-xl shadow-emerald-950/50 cursor-pointer transition-all transform hover:-translate-y-0.5"
              >
                <span>{ctaText}</span>
                <span>→</span>
              </a>
              {secondaryCtaText && (
                <a
                  href={secondaryCtaLink}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm backdrop-blur-sm transition-all"
                >
                  <span>{secondaryCtaText}</span>
                </a>
              )}
            </div>
            {Array.isArray(node.children) && node.children.length > 0 && renderChild && (
              <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                {node.children.map((child: any) => renderChild(child))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const bannerOpacity =
      node.props.bannerOpacity !== undefined && node.props.bannerOpacity !== ''
        ? Number(node.props.bannerOpacity)
        : 100;
    const overlayOpacity =
      node.props.overlayOpacity !== undefined && node.props.overlayOpacity !== ''
        ? Number(node.props.overlayOpacity)
        : 0;
    const textBackdrop = node.props.textBackdrop || 'shadow';
    const bannerSizeMode = node.props.bannerSizeMode || 'original';
    const title = node.props.title || node.props.headline || '';
    const subtitle = node.props.subtitle || node.props.subheadline || '';
    const ctaText = node.props.ctaText || node.props.primaryCtaText || 'Shop Now';
    const ctaLink = node.props.ctaLink || node.props.primaryCtaUrl || '/shop';
    const imageUrl = node.props.imageUrl || node.props.backgroundUrl || node.props.bannerUrl || '';
    const bannerList: string[] = [];
    if (Array.isArray(node.props.bannerImages)) {
      for (const entry of node.props.bannerImages) {
        const u = typeof entry === 'string' ? entry : entry?.url;
        if (u && typeof u === 'string' && u.trim() && !bannerList.includes(u.trim())) bannerList.push(u.trim());
      }
    }
    if (imageUrl && !bannerList.includes(imageUrl)) bannerList.unshift(imageUrl);
    const firstImg = bannerList[0] || imageUrl;
    const backdropStyle =
      textBackdrop === 'glass'
        ? 'backdrop-filter: blur(12px); background: rgba(15, 23, 42, 0.45); border: 1px solid rgba(255,255,255,0.15); border-radius: 24px; padding: 32px;'
        : textBackdrop === 'solid'
          ? 'background: rgba(2, 6, 23, 0.78); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 28px;'
          : 'text-shadow: 0 4px 16px rgba(0,0,0,0.85); padding: 16px;';
    const bannersAttr = `${
      bannerList.length > 1 ? ` data-hero-banners='${JSON.stringify(bannerList).replace(/'/g, '&#39;')}'` : ''
    } data-banner-auto-rotate="${node.props.bannerAutoRotate !== false}"`;

    const textPosition = node.props.textPosition || 'center';
    const posFlex =
      textPosition === 'bottom-left'
        ? 'items-start text-left justify-end'
        : textPosition === 'bottom-center'
          ? 'items-center text-center justify-end'
          : 'items-center text-center justify-center';

    const hFont = node.styles?.fontFamily ? `font-family:${node.styles.fontFamily};` : '';
    const hSize = node.styles?.fontSize ? `font-size:${node.styles.fontSize};` : '';
    const hWeight = node.styles?.fontWeight ? `font-weight:${node.styles.fontWeight};` : '';
    const hAlign = node.styles?.textAlign ? `text-align:${node.styles.textAlign};` : '';
    const hTag = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(String(node.props.headingTag || '').toLowerCase())
      ? String(node.props.headingTag).toLowerCase()
      : 'h1';
    const tagColor = (node.styles as any)?.[`${hTag}Color`] || node.styles?.headingColor || '#FFFFFF';
    const rawTagSize = (node.styles as any)?.[`${hTag}Size`] || node.styles?.fontSize;
    const tagSize = rawTagSize
      ? `font-size:${/^\d+(\.\d+)?$/.test(String(rawTagSize).trim()) ? `${String(rawTagSize).trim()}px` : String(rawTagSize).trim()};`
      : hSize;
    const subColor = (node.styles as any)?.subtitleColor || node.styles?.mutedColor || node.styles?.textColor || node.styles?.color || '#F1F5F9';
    const hCtaBg = node.styles?.ctaBgColor || node.styles?.accentColor || '#10B981';
    const hCtaFg = node.styles?.ctaTextColor || '#020617';

    const videoUrl = String(node.props.videoUrl || '').trim();
    const animAttr = node.props.enableScrollReveal !== false ? ' data-animate="fade-up"' : '';
    const videoHtml = videoUrl
      ? `<video autoplay loop muted playsinline class="absolute inset-0 w-full h-full object-cover pointer-events-none select-none" style="opacity:${bannerOpacity / 100};" src="${videoUrl}"></video>`
      : '';

    if ((firstImg || videoUrl) && bannerSizeMode === 'original') {
      const scrimAlpha = overlayOpacity > 0 ? overlayOpacity / 100 : 0.32;
      return `<section class="hero-banner sovereign-hero relative w-full p-0 text-center overflow-hidden min-h-[260px]" data-banner-mode="original" data-has-banner="true" style="padding:${node.styles?.padding || '0'};background-color:${node.styles.backgroundColor || '#090D16'};${hFont}"${bannersAttr}${animAttr}>${videoHtml || `<img src="${firstImg}" alt="${title}" fetchpriority="high" decoding="async" class="hero-banner-img w-full h-auto block pointer-events-none select-none" style="width:100%;height:auto;opacity:${bannerOpacity / 100};" />`}<div class="hero-scrim absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/40 to-slate-950/25 pointer-events-none" style="background-color:rgba(2,6,23,${scrimAlpha});"></div><div class="hero-overlay-content absolute inset-0 z-10 flex flex-col ${posFlex} p-4 sm:p-8" style="position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;"><div class="max-w-3xl mx-auto" style="${backdropStyle}">${node.props.badgeText ? `<span class="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold mb-4">${node.props.badgeText}</span><br/>` : ''}<${hTag} class="hero-overlay-title sovereign-hero-title text-2xl sm:text-4xl md:text-5xl font-bold text-white mb-4 leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]" style="color:${tagColor};${hFont}${tagSize}${hWeight}${hAlign}">${title}</${hTag}><p class="hero-overlay-subtitle sovereign-hero-subtitle text-xs sm:text-base text-slate-100 mb-6 leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]" style="color:${subColor};${hFont}${hAlign}">${subtitle}</p><a href="${ctaLink}" class="btn-primary px-8 py-3 rounded-xl font-bold inline-block transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400" style="background-color:${hCtaBg};color:${hCtaFg};">${ctaText}</a></div></div></section>`;
    }

    const effectiveScrim = overlayOpacity > 0 ? overlayOpacity / 100 : (firstImg || videoUrl ? 0.42 : 0);
    return `<section class="hero-banner sovereign-hero relative py-20 px-6 min-h-[340px] sm:min-h-[420px] flex flex-col ${posFlex} overflow-hidden" data-banner-mode="${bannerSizeMode}" data-has-banner="${firstImg || videoUrl ? 'true' : 'false'}" style="background-color:${node.styles.backgroundColor || '#090D16'};${node.styles?.padding ? `padding:${node.styles.padding};` : ''}${hFont}"${bannersAttr}${animAttr}>${videoHtml || (firstImg ? `<div class="hero-banner-bg absolute inset-0 ${bannerSizeMode === 'contain' ? 'bg-contain bg-no-repeat' : 'bg-cover'} bg-center pointer-events-none" style="background-image:url('${firstImg}');opacity:${bannerOpacity / 100};"></div>` : '')}${effectiveScrim > 0 ? `<div class="hero-scrim absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/45 to-slate-950/25 pointer-events-none" style="background-color:rgba(2,6,23,${effectiveScrim});"></div>` : ''}<div class="hero-overlay-content relative z-10 max-w-3xl mx-auto w-full" style="${backdropStyle}">${node.props.badgeText ? `<span class="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold mb-4">${node.props.badgeText}</span><br/>` : ''}<${hTag} class="hero-overlay-title sovereign-hero-title text-2xl sm:text-4xl md:text-5xl font-bold text-white mb-4 leading-tight" style="color:${tagColor};${hFont}${tagSize}${hWeight}${hAlign}">${title}</${hTag}><p class="hero-overlay-subtitle sovereign-hero-subtitle text-xs sm:text-base text-slate-100 mb-6 leading-relaxed" style="color:${subColor};${hFont}${hAlign}">${subtitle}</p><a href="${ctaLink}" class="btn-primary px-8 py-3 rounded-xl font-bold inline-block transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400" style="background-color:${hCtaBg};color:${hCtaFg};">${ctaText}</a></div></section>`;
  },
};

// ==============================================================================
// 5. CAROUSEL
// ==============================================================================
// ==============================================================================
// 5. CAROUSEL (IMAGES & VIDEO CAROUSEL)
// ==============================================================================
const CarouselRenderer: React.FC<{ node: any; activeViewport?: 'desktop' | 'laptop' | 'tablet' | 'mobile' }> = ({ node, activeViewport }) => {
  const isMobileViewport = activeViewport === 'mobile';
  const slides = node.props.slides || [
    {
      title: 'Master Brass Artisans of Moradabad',
      subtitle: 'Generational sand-casting techniques preserving centuries of imperial craftsmanship.',
      imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
      mediaType: 'image',
      ctaText: 'Discover Brassware',
      ctaLink: 'shop.html',
    },
    {
      title: 'Pure Banarasi Katan Silks',
      subtitle: 'Woven with pure gold and silver zari threads by master weavers along the Ganges in Varanasi.',
      imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800',
      mediaType: 'image',
      ctaText: 'Explore Handlooms',
      ctaLink: 'shop.html',
    },
    {
      title: 'Jaipur Heritage Blue Pottery',
      subtitle: 'Egyptian-derived quartz glazing crafted by generational masters of Rajasthan.',
      imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=800',
      mediaType: 'image',
      ctaText: 'Acquire Ceramics',
      ctaLink: 'shop.html',
    },
  ];

  const [activeIndex, setActiveIndex] = useSafeState(0);
  const [isPaused, setIsPaused] = useSafeState(false);
  const totalSlides = slides.length || 1;
  const safeActiveIndex = activeIndex % totalSlides;

  const aspectRatio = node.props.aspectRatio || '16:9';
  const transitionEffect = node.props.transitionEffect || 'slide';
  const arrowsShape = node.props.arrowsShape || 'rounded-xl';
  const dotsStyle = node.props.dotsStyle || 'dots';
  const showArrows = node.props.showArrows !== false && node.props.showArrows !== 'false';
  const showDots = node.props.showDots !== false && node.props.showDots !== 'false';
  const rawAutoPlay = node.props.autoPlay !== undefined ? node.props.autoPlay : node.props.autoplay;
  const autoPlayEnabled = rawAutoPlay !== false && rawAutoPlay !== 'false';
  const rawInterval = Number(node.props.autoPlayInterval || node.props.interval);
  const autoPlayInterval = rawInterval > 0 ? rawInterval : 4500;
  const pauseOnHover = node.props.pauseOnHover !== false;
  const slideObjectFit = (node.styles?.objectFit || node.props.objectFit || 'cover') as any;
  const slideObjectPosition = (node.styles as any)?.objectPosition || 'center';

  if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (!autoPlayEnabled || (pauseOnHover && isPaused) || totalSlides <= 1) return;
      const id = window.setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % totalSlides);
      }, autoPlayInterval);
      return () => window.clearInterval(id);
    }, [autoPlayEnabled, autoPlayInterval, pauseOnHover, isPaused, totalSlides, setActiveIndex]);
  }

  const handleNext = () => setActiveIndex((prev) => (prev + 1) % totalSlides);
  const handlePrev = () => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);

  const customStyles = convertStylesToCss(node.styles);
  const trackBg = node.styles?.cardBgColor || customStyles.backgroundColor || undefined;
  const trackGradient = customStyles.background || undefined;
  const trackBorder = node.styles?.cardBorderColor || customStyles.borderColor || undefined;
  const trackRadius = node.styles?.cardRadius || customStyles.borderRadius || undefined;
  const trackPadding = node.styles?.cardPadding || undefined;
  const slideHeadingColor = (node.styles as any)?.h3Color || node.styles?.headingColor || '#FFFFFF';
  const slideTextColor = node.styles?.textColor || node.styles?.color || '#CBD5E1';
  const slideAccentColor = node.styles?.accentColor || '#10B981';
  const slideCtaBg = node.styles?.ctaBgColor || slideAccentColor;
  const slideCtaText = node.styles?.ctaTextColor || '#020617';

  const transitionClass =
    transitionEffect === 'fade'
      ? 'animate-in fade-in duration-500'
      : transitionEffect === 'zoom'
        ? 'animate-in zoom-in-95 fade-in duration-500'
        : 'animate-in fade-in slide-in-from-right-4 duration-300';

  const aspectClass =
    aspectRatio === '4:3'
      ? 'aspect-[4/3]'
      : aspectRatio === '21:9'
        ? 'aspect-[21/9]'
        : aspectRatio === '1:1'
          ? 'aspect-square'
          : 'aspect-[16/9]';

  const arrowBorderRadius =
    arrowsShape === 'rounded-full' || arrowsShape === 'capsule' || arrowsShape === 'minimal-ghost' || arrowsShape === 'solid-accent'
      ? '9999px'
      : arrowsShape === 'square'
        ? '0px'
        : arrowsShape === 'squircle'
          ? '30%'
          : arrowsShape === 'diamond'
            ? '6px'
            : '10px';
  const arrowShapeExtraClass =
    arrowsShape === 'capsule'
      ? 'w-11 h-8 rounded-full'
      : arrowsShape === 'diamond'
        ? 'w-8 h-8 rotate-45'
        : arrowsShape === 'minimal-ghost'
          ? 'w-8 h-8 rounded-full bg-transparent border-transparent hover:bg-white/10'
          : arrowsShape === 'solid-accent'
            ? 'w-8 h-8 rounded-full border-transparent shadow-md'
            : arrowsShape === 'squircle'
              ? 'w-8 h-8 rounded-2xl'
              : arrowsShape === 'rounded-full'
                ? 'w-8 h-8 rounded-full'
                : arrowsShape === 'square'
                  ? 'w-8 h-8 rounded-none'
                  : 'w-8 h-8 rounded-xl';
  const arrowSurfaceStyle: React.CSSProperties =
    arrowsShape === 'solid-accent'
      ? { borderRadius: arrowBorderRadius, backgroundColor: slideAccentColor, color: slideCtaText }
      : { borderRadius: arrowBorderRadius };

  return (
    <div
      data-component-id={node.id}
      data-component-type={node.type}
      data-transition={transitionEffect}
      data-autoplay={String(autoPlayEnabled)}
      data-autoplay-interval={String(autoPlayInterval)}
      data-dots-style={dotsStyle}
      data-accent-color={slideAccentColor}
      style={{
        ...customStyles,
        ...(trackRadius ? { borderRadius: trackRadius } : {}),
        ...(trackBorder ? { borderColor: trackBorder } : {}),
      }}
      onMouseEnter={() => pauseOnHover && setIsPaused(true)}
      onMouseLeave={() => pauseOnHover && setIsPaused(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label={node.props.title || 'Featured Slide Carousel'}
      className="sovereign-carousel w-full relative overflow-hidden rounded-2xl border border-slate-800"
    >
      {(node.props.showHeader || node.props.title) && (
        <div
          className={`max-w-6xl mx-auto mb-5 px-2 sm:px-1 space-y-1.5 ${
            (node.props.sectionAlign || node.styles?.textAlign) === 'center'
              ? 'text-center'
              : (node.props.sectionAlign || node.styles?.textAlign) === 'right'
                ? 'text-right'
                : 'text-left'
          }`}
        >
          {node.props.title &&
            (() => {
              const rawTag = String(node.props.headingTag || 'h2').toLowerCase();
              const SectionHeadingTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawTag) ? rawTag : 'h2') as
                | 'h1'
                | 'h2'
                | 'h3'
                | 'h4'
                | 'h5'
                | 'h6';
              return (
                <SectionHeadingTag
                  className="font-heading text-2xl sm:text-3xl font-bold tracking-tight break-words"
                  style={{
                    color: (node.styles as any)?.[`${SectionHeadingTag}Color`] || node.styles?.headingColor || '#FFFFFF',
                    fontSize: (node.styles as any)?.[`${SectionHeadingTag}Size`] || undefined,
                  }}
                >
                  {node.props.title}
                </SectionHeadingTag>
              );
            })()}
          {node.props.subtitle && (
            <p
              className="text-xs sm:text-sm leading-relaxed break-words"
              style={{ color: node.styles?.mutedColor || slideTextColor }}
            >
              {node.props.subtitle}
            </p>
          )}
        </div>
      )}
      <div className="carousel-slides-wrapper">
        {slides.map((slideItem: any, sIdx: number) => {
          const isCurrent = sIdx === safeActiveIndex;
          const itemHeadingColor = slideItem.headingColor || slideHeadingColor;
          const itemTextColor = slideItem.textColor || slideTextColor;
          const itemCtaBg = slideItem.ctaBgColor || slideCtaBg;
          const itemCtaText = slideItem.ctaTextColor || slideCtaText;
          const itemAlign = slideItem.textAlign || node.styles?.textAlign || undefined;
          const rawSlideTag = String(slideItem.headingTag || 'h3').toLowerCase();
          const SlideHeadingTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawSlideTag) ? rawSlideTag : 'h3') as
            | 'h1'
            | 'h2'
            | 'h3'
            | 'h4'
            | 'h5'
            | 'h6';
          return (
            <div
              key={sIdx}
              data-slide-index={sIdx}
              style={{
                ...(trackGradient ? { background: trackGradient } : {}),
                ...(trackBg ? { backgroundColor: trackBg } : {}),
                ...(trackPadding ? { padding: trackPadding } : {}),
                ...(trackRadius ? { borderRadius: trackRadius } : {}),
                ...(customStyles.boxShadow ? { boxShadow: customStyles.boxShadow } : {}),
                ...(customStyles.borderWidth ? { borderWidth: customStyles.borderWidth } : {}),
                ...(customStyles.borderStyle ? { borderStyle: customStyles.borderStyle } : {}),
                ...(trackBorder ? { borderColor: trackBorder } : {}),
              }}
              className={`carousel-slide ${isCurrent ? `block ${transitionClass}` : 'hidden'} carousel-track ${isCurrent ? 'flex' : ''} ${
                isMobileViewport ? 'flex-col p-3.5 gap-3.5' : 'flex-col md:flex-row gap-6 p-4 sm:p-8'
              } items-center ${trackBg || trackGradient ? '' : 'bg-slate-900/80'}`}
            >
              <div className={`${isMobileViewport ? 'w-full min-w-0' : 'w-full md:w-1/2 min-w-0'} relative`}>
                {(() => {
                  const sBadgePos = node.props.slideBadgePosition || 'above-title';
                  const hasMediaBadge = (Boolean(slideItem.badgeText) || node.props.showSlideBadge === true) && sBadgePos !== 'above-title';
                  if (!hasMediaBadge) return null;
                  const sBadgeStyle = node.props.slideBadgeStyle || 'pill';
                  const sBadgeSize = node.props.slideBadgeSize || 'sm';
                  const templateText = node.props.slideBadgeText
                    ? String(node.props.slideBadgeText).replace('{n}', String(sIdx + 1)).replace('{total}', String(totalSlides))
                    : `Slide ${sIdx + 1} of ${totalSlides}`;
                  const badgeRadiusCls = sBadgeStyle === 'square' ? 'rounded-none' : sBadgeStyle === 'rounded' ? 'rounded-md' : 'rounded-full';
                  const badgeSizeCls = sBadgeSize === 'xs' ? 'text-[9px] px-1.5 py-0.5' : sBadgeSize === 'md' ? 'text-xs px-3 py-1' : sBadgeSize === 'lg' ? 'text-sm px-4 py-1.5' : 'text-[11px] px-2.5 py-0.5';
                  const badgePosCls = sBadgePos === 'top-right-media' ? 'top-3 right-3' : sBadgePos === 'bottom-left-media' ? 'bottom-3 left-3' : 'top-3 left-3';
                  return (
                    <span
                      className={`absolute ${badgePosCls} z-20 font-bold uppercase tracking-wider border backdrop-blur-md ${badgeRadiusCls} ${badgeSizeCls}`}
                      style={{
                        color: node.styles?.badgeColor || slideAccentColor,
                        backgroundColor: sBadgeStyle === 'outline' ? 'transparent' : sBadgeStyle === 'solid' ? slideAccentColor : (node.styles?.badgeBgColor || `${slideAccentColor}cc`),
                        borderColor: node.styles?.badgeBorderColor || `${slideAccentColor}66`,
                      }}
                    >
                      {slideItem.badgeText || templateText}
                    </span>
                  );
                })()}
                {slideItem.mediaType === 'video' || slideItem.videoUrl ? (
                  <video
                    src={slideItem.videoUrl}
                    poster={slideItem.posterUrl || slideItem.imageUrl}
                    controls
                    autoPlay={isCurrent}
                    muted
                    loop
                    playsInline
                    style={{ objectFit: slideObjectFit, objectPosition: slideObjectPosition }}
                    className={`w-full h-48 sm:h-64 md:h-auto ${aspectClass} rounded-xl border border-slate-800 shadow-xl`}
                  />
                ) : slideItem.imageUrl ? (
                  <img
                    src={slideItem.imageUrl}
                    alt={slideItem.title || 'Slide Image'}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/images/placeholder.svg';
                    }}
                    style={{ objectFit: slideObjectFit, objectPosition: slideObjectPosition }}
                    className={`w-full h-48 sm:h-64 md:h-auto ${aspectClass} rounded-xl border border-slate-800 shadow-xl transition-all duration-300`}
                  />
                ) : (
                  <ImagePlaceholder label={slideItem.title} className={`w-full ${aspectClass}`} />
                )}
              </div>
              <div className={`${isMobileViewport ? 'w-full min-w-0' : 'w-full md:w-1/2 min-w-0'} space-y-4 ${itemAlign === 'center' ? 'text-center' : itemAlign === 'right' ? 'text-right' : ''}`}>
                {((Boolean(slideItem.badgeText) || node.props.showSlideBadge === true) && (node.props.slideBadgePosition || 'above-title') === 'above-title' || slideItem.mediaType === 'video' || slideItem.videoUrl) && (
                <div className={`flex items-center gap-2 ${itemAlign === 'center' ? 'justify-center' : itemAlign === 'right' ? 'justify-end' : ''}`}>
                  {(Boolean(slideItem.badgeText) || node.props.showSlideBadge === true) && (node.props.slideBadgePosition || 'above-title') === 'above-title' && (() => {
                    const sBadgeStyle = node.props.slideBadgeStyle || 'pill';
                    const sBadgeSize = node.props.slideBadgeSize || 'sm';
                    const templateText = node.props.slideBadgeText
                      ? String(node.props.slideBadgeText).replace('{n}', String(sIdx + 1)).replace('{total}', String(totalSlides))
                      : `Slide ${sIdx + 1} of ${totalSlides}`;
                    const badgeRadiusCls = sBadgeStyle === 'square' ? 'rounded-none' : sBadgeStyle === 'rounded' ? 'rounded-md' : 'rounded-full';
                    const badgeSizeCls = sBadgeSize === 'xs' ? 'text-[9px] px-1.5 py-0.5' : sBadgeSize === 'md' ? 'text-xs px-3 py-1' : sBadgeSize === 'lg' ? 'text-sm px-4 py-1.5' : 'text-[11px] px-2.5 py-0.5';
                    const badgeVisualStyle: React.CSSProperties =
                      sBadgeStyle === 'outline'
                        ? { color: node.styles?.badgeColor || slideAccentColor, backgroundColor: 'transparent', borderColor: node.styles?.badgeBorderColor || slideAccentColor }
                        : sBadgeStyle === 'solid'
                          ? { color: slideCtaText, backgroundColor: node.styles?.badgeBgColor || slideAccentColor, borderColor: node.styles?.badgeBorderColor || slideAccentColor }
                          : sBadgeStyle === 'glass'
                            ? { color: node.styles?.badgeColor || '#FFFFFF', backgroundColor: 'rgba(15,23,42,0.55)', borderColor: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }
                            : { color: node.styles?.badgeColor || slideAccentColor, backgroundColor: node.styles?.badgeBgColor || `${slideAccentColor}1a`, borderColor: node.styles?.badgeBorderColor || `${slideAccentColor}33` };
                    return (
                      <span
                        className={`inline-flex items-center whitespace-nowrap font-bold uppercase tracking-wider border ${badgeRadiusCls} ${badgeSizeCls}`}
                        style={badgeVisualStyle}
                      >
                        {slideItem.badgeText || templateText}
                      </span>
                    );
                  })()}
                  {(slideItem.mediaType === 'video' || slideItem.videoUrl) && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span>▶</span> Video Showcase
                    </span>
                  )}
                </div>
                )}
                <SlideHeadingTag
                  style={{
                    color: itemHeadingColor,
                    fontFamily: node.styles?.fontFamily || undefined,
                    fontSize: (node.styles as any)?.[`${SlideHeadingTag}Size`] || node.styles?.fontSize || undefined,
                    fontWeight: (node.styles?.fontWeight as any) || undefined,
                    textAlign: (itemAlign as any) || undefined,
                  }}
                  className="font-heading text-xl sm:text-3xl font-bold break-words leading-tight"
                >
                  {slideItem.title}
                </SlideHeadingTag>
                <p
                  style={{
                    color: itemTextColor,
                    fontFamily: node.styles?.fontFamily || undefined,
                    textAlign: (itemAlign as any) || undefined,
                  }}
                  className="text-xs sm:text-sm leading-relaxed break-words"
                >
                  {slideItem.subtitle || slideItem.description || ''}
                </p>
                {slideItem.ctaText && (
                  <div>
                    <a
                      href={slideItem.ctaLink || 'shop.html'}
                      style={{
                        backgroundColor: itemCtaBg,
                        color: itemCtaText,
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-lg transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      <span>{slideItem.ctaText}</span>
                      <span>→</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {(showArrows || showDots) && totalSlides > 1 && (
        <div className="flex items-center justify-center py-3 px-2 sm:px-4">
          <div className="carousel-indicator-dock inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 max-w-full px-3 py-1.5 rounded-2xl sm:rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 shadow-xl">
            {showArrows && (
              <button
                type="button"
                onClick={handlePrev}
                data-arrows-shape={arrowsShape}
                style={arrowSurfaceStyle}
                className={`carousel-prev ${arrowShapeExtraClass} ${
                  arrowsShape === 'minimal-ghost' || arrowsShape === 'solid-accent'
                    ? ''
                    : 'bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 hover:text-white'
                } flex items-center justify-center transition-all hover:scale-105 cursor-pointer`}
                aria-label="Previous slide"
              >
                <svg className={`w-3.5 h-3.5 ${arrowsShape === 'diamond' ? '-rotate-45' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            <span
              data-carousel-counter="true"
              className="text-[10px] font-mono font-semibold text-white/80 tabular-nums tracking-wider px-1.5"
            >
              {String(safeActiveIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
            </span>
            {showDots && dotsStyle !== 'fraction-only' && (
              <div className="carousel-dots-container flex items-center gap-1.5 px-1">
                {slides.map((sItem: any, idx: number) => {
                  const isActiveDot = safeActiveIndex === idx;
                  if (dotsStyle === 'numbers') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={
                          isActiveDot
                            ? { backgroundColor: slideAccentColor, color: slideCtaText }
                            : undefined
                        }
                        className={`carousel-dot text-[10px] font-mono px-2 py-0.5 rounded-full transition-all duration-300 cursor-pointer ${
                          isActiveDot
                            ? 'font-bold shadow-md scale-105'
                            : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  }
                  if (dotsStyle === 'bars') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={isActiveDot ? { backgroundColor: slideAccentColor } : undefined}
                        className={`carousel-dot h-1.5 transition-all duration-300 cursor-pointer rounded-full ${
                          isActiveDot
                            ? 'w-9 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                            : 'bg-white/25 w-4 hover:bg-white/55'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    );
                  }
                  if (dotsStyle === 'segmented') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={isActiveDot ? { backgroundColor: slideAccentColor } : undefined}
                        className={`carousel-dot h-1.5 w-6 rounded-sm transition-all duration-300 cursor-pointer ${
                          isActiveDot ? 'opacity-100 scale-y-125' : 'bg-white/25 hover:bg-white/50'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    );
                  }
                  if (dotsStyle === 'ring-dots') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={
                          isActiveDot
                            ? { borderColor: slideAccentColor, backgroundColor: `${slideAccentColor}33` }
                            : undefined
                        }
                        className={`carousel-dot w-3 h-3 rounded-full border-2 transition-all duration-300 cursor-pointer ${
                          isActiveDot ? 'scale-110' : 'border-white/40 bg-transparent hover:border-white/80'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    );
                  }
                  if (dotsStyle === 'diamonds') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={isActiveDot ? { backgroundColor: slideAccentColor } : undefined}
                        className={`carousel-dot w-2.5 h-2.5 rotate-45 rounded-[2px] transition-all duration-300 cursor-pointer ${
                          isActiveDot ? 'scale-125' : 'bg-white/30 hover:bg-white/65'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    );
                  }
                  if (dotsStyle === 'thumbnails') {
                    return (
                      <button
                        type="button"
                        key={idx}
                        data-dot-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        style={isActiveDot ? { borderColor: slideAccentColor } : undefined}
                        className={`carousel-dot w-7 h-5 rounded overflow-hidden border-2 transition-all duration-300 cursor-pointer ${
                          isActiveDot ? 'scale-110 opacity-100' : 'border-white/20 opacity-60 hover:opacity-100'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      >
                        <img
                          src={sItem.posterUrl || sItem.imageUrl || '/assets/images/placeholder.svg'}
                          alt={sItem.title || `Slide ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  }
                  return (
                    <button
                      type="button"
                      key={idx}
                      data-dot-index={idx}
                      onClick={() => setActiveIndex(idx)}
                      style={isActiveDot ? { backgroundColor: slideAccentColor } : undefined}
                      className={`carousel-dot h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        isActiveDot
                          ? 'w-7 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                          : 'w-2 bg-white/35 hover:bg-white/70'
                      }`}
                      aria-label={`Go to slide ${idx + 1}`}
                    />
                  );
                })}
              </div>
            )}
            {showArrows && (
              <button
                type="button"
                onClick={handleNext}
                data-arrows-shape={arrowsShape}
                style={arrowSurfaceStyle}
                className={`carousel-next ${arrowShapeExtraClass} ${
                  arrowsShape === 'minimal-ghost' || arrowsShape === 'solid-accent'
                    ? ''
                    : 'bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 hover:text-white'
                } flex items-center justify-center transition-all hover:scale-105 cursor-pointer`}
                aria-label="Next slide"
              >
                <svg className={`w-3.5 h-3.5 ${arrowsShape === 'diamond' ? '-rotate-45' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const carouselDefinition: ComponentDefinition = {
  type: 'carousel',
  label: 'Slide Carousel',
  category: 'media',
  defaultProps: {
    slides: [
      {
        title: 'Master Brass Artisans of Moradabad',
        subtitle: 'Generational sand-casting techniques preserving centuries of imperial craftsmanship.',
        imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
        mediaType: 'image',
        ctaText: 'Discover Brassware',
        ctaLink: 'shop.html',
      },
      {
        title: 'Pure Banarasi Katan Silks',
        subtitle: 'Woven with pure gold and silver zari threads by master weavers along the Ganges in Varanasi.',
        imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800',
        mediaType: 'image',
        ctaText: 'Explore Handlooms',
        ctaLink: 'shop.html',
      },
      {
        title: 'Jaipur Heritage Blue Pottery',
        subtitle: 'Egyptian-derived quartz glazing crafted by generational masters of Rajasthan.',
        imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=800',
        mediaType: 'image',
        ctaText: 'Acquire Ceramics',
        ctaLink: 'shop.html',
      },
    ],
    autoPlay: true,
    autoPlayInterval: 4500,
    showArrows: true,
    showDots: true,
    showSlideBadge: false,
    aspectRatio: '16:9',
    transitionEffect: 'slide',
    arrowsShape: 'rounded-xl',
    dotsStyle: 'dots',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'showHeader', label: 'Show Slider Section Header', type: 'boolean', category: 'props', defaultValue: false },
    { name: 'title', label: 'Slider Section Heading', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Slider Section Subheading', type: 'textarea', category: 'props' },
    {
      name: 'headingTag',
      label: 'Section Heading Level (H1–H6)',
      type: 'select',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      category: 'props',
      defaultValue: 'h2',
    },
    {
      name: 'sectionAlign',
      label: 'Header Alignment',
      type: 'select',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
      category: 'props',
      defaultValue: 'left',
    },
    { name: 'slides', label: 'Carousel Slides & Videos', type: 'slides', category: 'props', helper: 'Manage artisan image & video slides, titles, subtitles, and CTA links' },
    { name: 'autoPlay', label: 'Auto Rotate Slides', type: 'boolean', category: 'props' },
    { name: 'pauseOnHover', label: 'Pause Rotation on Hover', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'autoPlayInterval',
      label: 'Rotation Interval Speed',
      type: 'select',
      options: [
        { label: 'Fast (3.0 seconds)', value: 3000 },
        { label: 'Balanced (4.5 seconds)', value: 4500 },
        { label: 'Leisurely (7.0 seconds)', value: 7000 },
      ],
      category: 'props',
    },
    { name: 'showArrows', label: 'Show Prev/Next Arrows', type: 'boolean', category: 'props' },
    { name: 'showDots', label: 'Show Slide Indicators', type: 'boolean', category: 'props' },
    { name: 'showSlideBadge', label: 'Show "Slide X of Y" Badge Pill', type: 'boolean', category: 'props', defaultValue: false },
    { name: 'slideBadgeText', label: 'Slide Badge Text ({n}, {total})', type: 'text', category: 'props', helper: 'Optional template e.g. "Slide {n} of {total}" or "Featured"' },
    {
      name: 'slideBadgeStyle',
      label: 'Slide Badge Style',
      type: 'select',
      options: [
        { label: 'Pill Capsule', value: 'pill' },
        { label: 'Soft Rounded', value: 'rounded' },
        { label: 'Sharp Square', value: 'square' },
        { label: 'Outline Border', value: 'outline' },
        { label: 'Frosted Glass', value: 'glass' },
        { label: 'Solid Accent', value: 'solid' },
      ],
      category: 'props',
      defaultValue: 'pill',
    },
    {
      name: 'slideBadgePosition',
      label: 'Slide Badge Position',
      type: 'select',
      options: [
        { label: 'Above Title', value: 'above-title' },
        { label: 'Media Top-Left', value: 'top-left-media' },
        { label: 'Media Top-Right', value: 'top-right-media' },
        { label: 'Media Bottom-Left', value: 'bottom-left-media' },
      ],
      category: 'props',
      defaultValue: 'above-title',
    },
    {
      name: 'slideBadgeSize',
      label: 'Slide Badge Size',
      type: 'select',
      options: [
        { label: 'Extra Small (XS)', value: 'xs' },
        { label: 'Small (SM)', value: 'sm' },
        { label: 'Medium (MD)', value: 'md' },
        { label: 'Large (LG)', value: 'lg' },
      ],
      category: 'props',
      defaultValue: 'sm',
    },
    {
      name: 'aspectRatio',
      label: 'Media Aspect Ratio',
      type: 'select',
      options: [
        { label: '16:9 Cinematic Widescreen', value: '16:9' },
        { label: '4:3 Classic Standard', value: '4:3' },
        { label: '21:9 Ultra Panoramic', value: '21:9' },
        { label: '1:1 Square Balanced', value: '1:1' },
      ],
      category: 'props',
    },
    {
      name: 'transitionEffect',
      label: 'Transition Effect',
      type: 'select',
      options: [
        { label: 'Slide Smooth', value: 'slide' },
        { label: 'Fade Dissolve', value: 'fade' },
        { label: 'Zoom Focus', value: 'zoom' },
      ],
      category: 'props',
    },
    {
      name: 'arrowsShape',
      label: 'Navigation Arrows Shape',
      type: 'select',
      options: [
        { label: 'Rounded Square', value: 'rounded-xl' },
        { label: 'Circular Pill', value: 'rounded-full' },
        { label: 'Sharp Geometric', value: 'square' },
        { label: 'Apple Squircle', value: 'squircle' },
        { label: 'Wide Capsule', value: 'capsule' },
        { label: 'Diamond Rhombus', value: 'diamond' },
        { label: 'Minimal Ghost (Borderless)', value: 'minimal-ghost' },
        { label: 'Solid Accent Pill', value: 'solid-accent' },
      ],
      category: 'props',
    },
    {
      name: 'dotsStyle',
      label: 'Indicator Style',
      type: 'select',
      options: [
        { label: 'Expanding Dots Pill', value: 'dots' },
        { label: 'Wide Progress Bars', value: 'bars' },
        { label: 'Slide Numbers (1, 2, 3)', value: 'numbers' },
        { label: 'Segmented Track', value: 'segmented' },
        { label: 'Outlined Ring Dots', value: 'ring-dots' },
        { label: 'Diamond Markers', value: 'diamonds' },
        { label: 'Mini Slide Thumbnails', value: 'thumbnails' },
        { label: 'Counter Only (01 / 03)', value: 'fraction-only' },
      ],
      category: 'props',
    },
    {
      name: 'objectFit',
      label: 'Slide Image Fit',
      type: 'select',
      options: [
        { label: 'Cover (Fill Frame)', value: 'cover' },
        { label: 'Contain (Full Image)', value: 'contain' },
      ],
      category: 'styles',
    },
    { name: 'backgroundColor', label: 'Slider Background Color', type: 'color', category: 'styles' },
    { name: 'headingColor', label: 'Slide Heading Color', type: 'color', category: 'styles' },
    { name: 'textColor', label: 'Slide Narrative Color', type: 'color', category: 'styles' },
    { name: 'accentColor', label: 'Active Dot / Accent Color', type: 'color', category: 'styles' },
    { name: 'ctaBgColor', label: 'CTA Button Fill Color', type: 'color', category: 'styles' },
    { name: 'ctaTextColor', label: 'CTA Button Text Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['store.promotions'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['hero', 'image-with-text'],
  renderer: CarouselRenderer,
  exportTemplate: (node) => {
    const slides = node.props.slides || [
      {
        title: 'Generational Craftsmanship Spotlight',
        subtitle: 'Handpicked authentic creations from generational Indian master guilds.',
        imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
        mediaType: 'image',
        ctaText: 'Shop Creations',
        ctaLink: 'shop.html',
      },
    ];

    const aspectRatio = node.props.aspectRatio || '16:9';
    const aspectClass =
      aspectRatio === '4:3'
        ? 'aspect-[4/3]'
        : aspectRatio === '21:9'
          ? 'aspect-[21/9]'
          : aspectRatio === '1:1'
            ? 'aspect-square'
            : 'aspect-[16/9]';

    const arrowsShape = node.props.arrowsShape || 'rounded-xl';
    const arrowBorderRadius =
      arrowsShape === 'rounded-full'
        ? '9999px'
        : arrowsShape === 'square'
          ? '0px'
          : '10px';
    const arrowRadiusClass =
      arrowsShape === 'rounded-full'
        ? 'rounded-full'
        : arrowsShape === 'square'
          ? 'rounded-none'
          : 'rounded-xl';

    const dotsStyle = node.props.dotsStyle || 'dots';
    const transitionEffect = node.props.transitionEffect || 'slide';
    const showArrows = node.props.showArrows !== false;
    const showDots = node.props.showDots !== false;
    const autoPlayInterval = Number(node.props.autoPlayInterval) > 0 ? Number(node.props.autoPlayInterval) : 4500;
    const cTrackBg = node.styles?.cardBgColor ? `background-color:${node.styles.cardBgColor};` : '';
    const cTrackBorder = node.styles?.cardBorderColor ? `border-color:${node.styles.cardBorderColor};` : '';
    const cTrackRadius = node.styles?.cardRadius ? `border-radius:${node.styles.cardRadius};` : '';
    const cHeadingColor = node.styles?.headingColor || '#FFFFFF';
    const cTextColor = node.styles?.textColor || '#CBD5E1';
    const cAccent = node.styles?.accentColor || '#10B981';
    const cCtaBg = node.styles?.ctaBgColor || cAccent;
    const cCtaFg = node.styles?.ctaTextColor || '#020617';
    const cFont = node.styles?.fontFamily ? `font-family:${node.styles.fontFamily};` : '';

    const slidesHtml = slides
      .map((s: any, idx: number) => {
        const isVideo = s.mediaType === 'video' || s.videoUrl;
        const mediaHtml = isVideo
          ? `<video src="${s.videoUrl}" poster="${s.posterUrl || s.imageUrl || ''}" controls muted loop playsinline class="w-full ${aspectClass} object-cover rounded-xl border border-slate-800 shadow-xl"></video>`
          : `<img src="${s.imageUrl || 'assets/images/placeholder.svg'}" alt="${s.title}" class="w-full ${aspectClass} object-cover rounded-xl border border-slate-800 shadow-xl" />`;

        const videoBadge = isVideo
          ? '<span class="text-[10px] font-bold uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full inline-flex items-center gap-1"><span>▶</span> Video</span>'
          : '';

        return `
        <div class="carousel-slide ${idx === 0 ? 'block' : 'hidden'}" data-slide-index="${idx}">
          <div class="flex flex-col md:flex-row items-center gap-6 p-6 sm:p-10 bg-slate-900/80 rounded-2xl border border-slate-800" style="${cTrackBg}${cTrackBorder}${cTrackRadius}${cFont}">
            <div class="w-full md:w-1/2">
              ${mediaHtml}
            </div>
            <div class="w-full md:w-1/2 space-y-4">
              ${(s.badgeText || node.props.showSlideBadge === true || isVideo) ? `<div class="flex items-center gap-2">
                ${(s.badgeText || node.props.showSlideBadge === true) ? `<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block border" style="color:${cAccent};border-color:${cAccent}40;background-color:${cAccent}1a;">${s.badgeText || `Slide ${idx + 1} of ${slides.length}`}</span>` : ''}
                ${videoBadge}
              </div>` : ''}
              <h3 class="font-heading text-xl sm:text-3xl font-bold break-words" style="color:${cHeadingColor};">${s.title}</h3>
              <p class="text-xs sm:text-sm leading-relaxed break-words" style="color:${cTextColor};">${s.subtitle}</p>
              ${s.ctaText
            ? `<a href="${s.ctaLink || 'shop.html'}" style="background-color:${cCtaBg};color:${cCtaFg};" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-lg transition-opacity hover:opacity-90">${s.ctaText} →</a>`
            : ''
          }
            </div>
          </div>
        </div>
      `;
      })
      .join('');

    const dotsHtml = slides
      .map((_: any, idx: number) => {
        if (dotsStyle === 'numbers') {
          return `<button type="button" class="carousel-dot text-[10px] font-mono px-2 py-0.5 rounded-full transition-all duration-300 cursor-pointer ${idx === 0 ? 'bg-emerald-500 text-slate-950 font-bold shadow-md scale-105' : 'bg-white/10 text-slate-300'
            }" data-dot-index="${idx}">${idx + 1}</button>`;
        }
        if (dotsStyle === 'bars') {
          return `<button type="button" class="carousel-dot h-1.5 rounded-full transition-all duration-300 cursor-pointer ${idx === 0 ? 'bg-emerald-400 w-9' : 'bg-white/25 w-4'
            }" data-dot-index="${idx}" aria-label="Slide ${idx + 1}"></button>`;
        }
        return `<button type="button" class="carousel-dot h-2 rounded-full transition-all duration-300 cursor-pointer ${idx === 0 ? 'bg-emerald-400 w-7' : 'bg-white/35 w-2'
          }" data-dot-index="${idx}" aria-label="Slide ${idx + 1}"></button>`;
      })
      .join('');

    return `
      <div class="sovereign-carousel w-full relative overflow-hidden my-8" data-autoplay="${node.props.autoPlay !== false}" data-autoplay-interval="${autoPlayInterval}" data-transition="${transitionEffect}" data-dots-style="${dotsStyle}" data-accent-color="${cAccent}">
        <div class="carousel-slides-wrapper">
          ${slidesHtml}
        </div>
        ${showArrows || showDots ? `<div class="flex items-center justify-center pt-4"><div class="carousel-indicator-dock inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 shadow-xl">
          ${showArrows ? `<button type="button" data-arrows-shape="${arrowsShape}" style="border-radius:${arrowBorderRadius}" class="carousel-prev w-8 h-8 ${arrowRadiusClass} bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer" aria-label="Previous slide"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg></button>` : ''}
          <span data-carousel-counter="true" class="text-[10px] font-mono font-semibold text-white/80 tabular-nums tracking-wider px-1.5">01 / ${String(slides.length).padStart(2, '0')}</span>
          ${showDots ? `<div class="carousel-dots-container flex items-center gap-1.5 px-1">${dotsHtml}</div>` : ''}
          ${showArrows ? `<button type="button" data-arrows-shape="${arrowsShape}" style="border-radius:${arrowBorderRadius}" class="carousel-next w-8 h-8 ${arrowRadiusClass} bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer" aria-label="Next slide"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg></button>` : ''}
        </div></div>` : ''}
      </div>
    `;
  },
};

// ==============================================================================
// 6. IMAGE
// ==============================================================================
export const imageDefinition: ComponentDefinition = {
  type: 'image',
  label: 'Single Image',
  category: 'media',
  defaultProps: {
    src: '',
    alt: 'Handcrafted artisan creation',
    aspectRatio: 'auto',
    imageAlign: 'center',
    imageWidth: '100%',
    objectFit: 'cover',
    objectPosition: 'center',
    captionPosition: 'below',
    caption: '',
    linkUrl: '',
  },
  defaultStyles: {
    borderRadius: '12px',
    overflow: 'hidden',
  },
  editableControls: [
    { name: 'src', label: 'Image URL', type: 'image', category: 'props' },
    { name: 'alt', label: 'Alt Text', type: 'text', category: 'props' },
    { name: 'caption', label: 'Caption', type: 'text', category: 'props' },
    { name: 'linkUrl', label: 'Click Destination URL', type: 'text', category: 'props' },
    {
      name: 'imageAlign',
      label: 'Image Static Flow Placement',
      type: 'select',
      options: [
        { label: 'Full Width', value: 'full' },
        { label: 'Left Aligned (Static)', value: 'left' },
        { label: 'Centered (Static)', value: 'center' },
        { label: 'Right Aligned (Static)', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'imageWidth',
      label: 'Image Width Scale',
      type: 'select',
      options: [
        { label: '100% (Full Container)', value: '100%' },
        { label: '85% Wide', value: '85%' },
        { label: '75% Medium-Large', value: '75%' },
        { label: '50% Half Width', value: '50%' },
        { label: '33% Compact', value: '33%' },
        { label: 'Auto (Natural Width)', value: 'auto' },
      ],
      category: 'props',
    },
    {
      name: 'aspectRatio',
      label: 'Frame Aspect Ratio',
      type: 'select',
      options: [
        { label: 'Auto (Natural)', value: 'auto' },
        { label: '1:1 Square', value: '1/1' },
        { label: '4:3 Classic', value: '4/3' },
        { label: '16:9 Widescreen', value: '16/9' },
        { label: '21:9 Cinema Banner', value: '21/9' },
        { label: '3:4 Portrait', value: '3/4' },
      ],
      category: 'props',
    },
    {
      name: 'objectFit',
      label: 'Image Fit Mode',
      type: 'select',
      options: [
        { label: 'Cover (Crop to Fill)', value: 'cover' },
        { label: 'Contain (Full Image)', value: 'contain' },
        { label: 'Fill (Stretch)', value: 'fill' },
        { label: 'Scale Down', value: 'scale-down' },
        { label: 'Original Size (None)', value: 'none' },
      ],
      category: 'props',
    },
    {
      name: 'objectPosition',
      label: 'Image Focal Point',
      type: 'select',
      options: [
        { label: 'Center', value: 'center' },
        { label: 'Top', value: 'top' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
        { label: 'Top Left', value: 'top left' },
        { label: 'Top Right', value: 'top right' },
        { label: 'Bottom Left', value: 'bottom left' },
        { label: 'Bottom Right', value: 'bottom right' },
      ],
      category: 'props',
    },
    {
      name: 'captionPosition',
      label: 'Caption Placement',
      type: 'select',
      options: [
        { label: 'Below Image', value: 'below' },
        { label: 'Above Image', value: 'above' },
        { label: 'Overlay Bottom', value: 'overlay-bottom' },
      ],
      category: 'props',
    },
    { name: 'borderRadius', label: 'Border Radius', type: 'text', category: 'styles' },
  ],
  dataBindingSlots: ['product.featuredImage'],
  allowedParents: ['page', 'section-container', 'grid-container', 'column-container', 'image-with-text'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const src = node.props.src || node.props.imageUrl;
    const alt = node.props.alt || 'Artisan image';
    const caption = node.props.caption;
    const captionPos = node.props.captionPosition || 'below';
    const imageAlign = node.props.imageAlign || 'full';
    const imageWidth = imageAlign === 'full' ? '100%' : (node.props.imageWidth || node.styles?.width || '100%');
    const aspectRatio = node.props.aspectRatio && node.props.aspectRatio !== 'auto' ? node.props.aspectRatio : undefined;
    const objectFit = node.styles?.objectFit || node.props.objectFit || 'cover';
    const objectPosition = (node.styles as any)?.objectPosition || node.props.objectPosition || 'center';
    const linkUrl = node.props.linkUrl;

    const customStyles = convertStylesToCss(node.styles);
    const alignMarginStyle: React.CSSProperties =
      imageAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto' }
        : imageAlign === 'right'
        ? { marginLeft: 'auto', marginRight: '0' }
        : imageAlign === 'left'
        ? { marginLeft: '0', marginRight: 'auto' }
        : {};
    const figureStyle: React.CSSProperties = {
      width: imageWidth,
      maxWidth: '100%',
      ...alignMarginStyle,
      ...customStyles,
    };
    const imgStyle: React.CSSProperties = {
      objectFit: objectFit as any,
      objectPosition,
      ...(aspectRatio ? { aspectRatio, height: '100%' } : {}),
    };
    const captionEl = caption ? (
      <figcaption
        className={
          captionPos === 'overlay-bottom'
            ? 'absolute inset-x-0 bottom-0 bg-slate-950/75 backdrop-blur-xs text-white text-xs px-3 py-2 text-center'
            : 'text-[11px] text-center my-2 font-mono'
        }
        style={captionPos !== 'overlay-bottom' ? { color: node.styles?.mutedColor || 'var(--color-muted, #64748B)' } : undefined}
      >
        {caption}
      </figcaption>
    ) : null;

    const imgEl = src ? (
      <img
        src={src}
        alt={alt}
        style={imgStyle}
        className={`w-full ${aspectRatio ? 'h-full' : 'h-auto'} block`}
      />
    ) : (
      <ImagePlaceholder label={alt || 'Image Placeholder'} className="w-full h-56" />
    );

    return (
      <figure
        data-component-id={node.id}
        data-component-type={node.type}
        data-image-align={imageAlign}
        data-object-position={objectPosition}
        style={figureStyle}
        className="relative overflow-hidden"
      >
        {captionPos === 'above' && captionEl}
        {linkUrl ? (
          <a href={linkUrl} className="block w-full h-full">
            {imgEl}
          </a>
        ) : (
          imgEl
        )}
        {captionPos !== 'above' && captionEl}
      </figure>
    );
  },
  exportTemplate: (node) => {
    const src = node.props.src || node.props.imageUrl || '';
    const alt = node.props.alt || '';
    const imageAlign = node.props.imageAlign || 'full';
    const width = imageAlign === 'full' ? '100%' : (node.props.imageWidth || '100%');
    const margin = imageAlign === 'center' ? 'margin:0 auto;' : imageAlign === 'right' ? 'margin-left:auto;' : '';
    const fit = node.styles?.objectFit || node.props.objectFit || 'cover';
    const pos = (node.styles as any)?.objectPosition || node.props.objectPosition || 'center';
    return `<figure style="width:${width};max-width:100%;${margin}"><img src="${src}" alt="${alt}" style="width:100%;object-fit:${fit};object-position:${pos};" class="rounded-lg" /></figure>`;
  },
};

// ==============================================================================
// 7. IMAGE WITH TEXT
// ==============================================================================
export const imageWithTextDefinition: ComponentDefinition = {
  type: 'image-with-text',
  label: 'Image with Text',
  category: 'media',
  defaultProps: {
    eyebrowText: 'Featured Story',
    title: 'Generations of Provenance & Sacred Geometry',
    description: 'Every brass urli and handcrafted diya is cast from virgin copper and zinc alloys according to ancient Shilpa Shastra proportions, ensuring resonant acoustic clarity and lasting heirloom permanence.',
    imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
    imagePosition: 'left',
    imageFit: 'cover',
    imageFocalPosition: 'center',
    ctaText: 'Discover the Guild Story',
    ctaLink: '/story',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #FFFFFF)',
    color: 'var(--color-text, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'eyebrowText', label: 'Eyebrow Label', type: 'text', category: 'props' },
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'description', label: 'Body Text', type: 'textarea', category: 'props' },
    { name: 'imageUrl', label: 'Image URL', type: 'image', category: 'props' },
    {
      name: 'imagePosition',
      label: 'Image Static Placement',
      type: 'select',
      options: [
        { label: 'Left of Text', value: 'left' },
        { label: 'Right of Text', value: 'right' },
        { label: 'Top (Above Text)', value: 'top' },
        { label: 'Bottom (Below Text)', value: 'bottom' },
      ],
      category: 'props',
    },
    {
      name: 'imageFit',
      label: 'Image Fit Mode',
      type: 'select',
      options: [
        { label: 'Cover', value: 'cover' },
        { label: 'Contain', value: 'contain' },
        { label: 'Fill', value: 'fill' },
      ],
      category: 'props',
    },
    {
      name: 'imageFocalPosition',
      label: 'Image Focal Position',
      type: 'select',
      options: [
        { label: 'Center', value: 'center' },
        { label: 'Top', value: 'top' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
      category: 'props',
    },
    { name: 'ctaText', label: 'CTA Text', type: 'text', category: 'props' },
    { name: 'ctaLink', label: 'CTA Link URL', type: 'text', category: 'props' },
  ],
  dataBindingSlots: ['store.storyData'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['button', 'badge'],
  renderer: ({ node, renderChild }) => {
    const pos = node.props.imagePosition || 'left';
    const eyebrowText = node.props.eyebrowText !== undefined ? node.props.eyebrowText : 'Artisan Heritage';
    const title = node.props.title || node.props.headline || 'Our Generational Legacy';
    const description = node.props.description || node.props.subtitle || 'Authentic craft heritage handed down over generations.';
    const imageUrl = node.props.imageUrl || node.props.backgroundUrl || '';
    const ctaText = node.props.ctaText || node.props.primaryCtaText;
    const imgFit = node.styles?.objectFit || node.props.imageFit || 'cover';
    const imgPos = (node.styles as any)?.objectPosition || node.props.imageFocalPosition || 'center';
    const isStacked = pos === 'top' || pos === 'bottom';
    const layoutFlexClass =
      pos === 'right'
        ? 'md:flex-row-reverse'
        : pos === 'top'
        ? 'flex-col'
        : pos === 'bottom'
        ? 'flex-col-reverse'
        : 'md:flex-row';

    const customStyles = convertStylesToCss(node.styles);

    return (
      <article
        data-component-id={node.id}
        data-component-type={node.type}
        data-image-position={pos}
        style={customStyles}
        className="w-full py-16 px-6"
      >
        <div className={`max-w-6xl mx-auto flex flex-col ${layoutFlexClass} items-center gap-10`}>
          <div className={isStacked ? 'w-full' : 'w-full md:w-1/2'}>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={title}
                style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                className={`w-full ${imgFit === 'contain' ? 'h-auto max-h-96' : 'h-80 object-cover'} rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl`}
              />
            ) : (
              <ImagePlaceholder label={title} className="w-full h-80" />
            )}
          </div>
          <div className={`${isStacked ? 'w-full' : 'w-full md:w-1/2'} space-y-4 ${node.styles?.textAlign === 'center' ? 'text-center' : node.styles?.textAlign === 'right' ? 'text-right' : ''}`}>
            {eyebrowText && (
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: node.styles?.accentColor || 'var(--color-accent, #10B981)' }}
              >
                {eyebrowText}
              </span>
            )}
            <h2
              className="font-heading text-2xl sm:text-3xl font-bold leading-tight break-words"
              style={
                (node.styles?.headingColor || (node.styles as any)?.h2Color)
                  ? { color: node.styles?.headingColor || (node.styles as any)?.h2Color }
                  : undefined
              }
            >
              {title}
            </h2>
            <p
              className="text-xs sm:text-sm leading-relaxed break-words text-slate-400"
              style={
                (node.styles?.mutedColor || node.styles?.textColor || node.styles?.color)
                  ? { color: node.styles?.mutedColor || node.styles?.textColor || node.styles?.color }
                  : undefined
              }
            >
              {description}
            </p>
            {ctaText && (
              <div className="pt-2">
                <a
                  href={node.props.ctaLink || node.props.ctaUrl || 'about.html'}
                  className="inline-block px-5 py-2.5 rounded-xl border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10 font-semibold text-xs cursor-pointer transition-colors"
                  style={{
                    backgroundColor: (node.styles as any)?.ctaBgColor || undefined,
                    color: (node.styles as any)?.ctaTextColor || node.styles?.accentColor || undefined,
                  }}
                >
                  {ctaText} →
                </a>
              </div>
            )}
            {Array.isArray(node.children) && node.children.length > 0 && renderChild && (
              <div className="pt-3 flex flex-wrap items-center gap-3">
                {node.children.map((child: any) => renderChild(child))}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || node.props.headline || '';
    const description = node.props.description || node.props.subtitle || '';
    const imageUrl = node.props.imageUrl || node.props.backgroundUrl || '';
    return `<article class="image-with-text py-12 px-6"><div class="max-w-5xl mx-auto flex gap-8"><div><img src="${imageUrl}" class="rounded-xl w-96"/></div><div><h2 class="text-2xl font-bold">${title}</h2><p class="text-sm text-slate-300 mt-2">${description}</p></div></div></article>`;
  },
};

// ==============================================================================
// 14. RICH TEXT
// ==============================================================================
export const richTextDefinition: ComponentDefinition = {
  type: 'rich-text',
  label: 'Rich Text Block',
  category: 'content',
  defaultProps: {
    content: '<h3>Sacred Provenance</h3><p>Our brass pieces are crafted by third-generation metalsmiths using traditional sand-cast moulds. Each item is inspected for acoustic resonance and structural purity.</p>',
  },
  defaultStyles: {
    color: 'var(--color-text, #F8FAFC)',
    padding: '24px 0px',
  },
  editableControls: [
    { name: 'content', label: 'HTML / Text Content', type: 'textarea', category: 'props' },
    { name: 'headingColor', label: 'Heading Color', type: 'color', category: 'styles' },
    { name: 'textColor', label: 'Body Text Color', type: 'color', category: 'styles' },
    { name: 'linkColor', label: 'Link Color', type: 'color', category: 'styles' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
    { name: 'padding', label: 'Padding', type: 'text', category: 'styles', defaultValue: '24px 0px' },
  ],
  dataBindingSlots: ['store.aboutHtml', 'settings.policyHtml'],
  allowedParents: ['page', 'section-container', 'grid-container', 'column-container', 'announcement-bar', 'footer'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const content = node.props.content || dataContext?.settings?.policies?.aboutHtml || '<p>Enter text here...</p>';
    const sanitizedContent = sanitizeCustomHtml(content);
    const customStyles = stripOuterLayoutStyles(convertStylesToCss(node.styles));
    const surfaceTone = resolveSurfaceTone(node.styles);
    const st = (node.styles || {}) as Record<string, any>;
    const scopedRules = [
      st.headingColor ? `[data-sovereign-id="${node.id}"] h1,[data-sovereign-id="${node.id}"] h2,[data-sovereign-id="${node.id}"] h3,[data-sovereign-id="${node.id}"] h4,[data-sovereign-id="${node.id}"] h5,[data-sovereign-id="${node.id}"] h6{color:${st.headingColor};}` : '',
      (st.textColor || st.color) ? `[data-sovereign-id="${node.id}"] p,[data-sovereign-id="${node.id}"] li{color:${st.textColor || st.color};}` : '',
      st.mutedColor ? `[data-sovereign-id="${node.id}"] small,[data-sovereign-id="${node.id}"] .text-muted{color:${st.mutedColor};}` : '',
      (st.linkColor || st.accentColor) ? `[data-sovereign-id="${node.id}"] a{color:${st.linkColor || st.accentColor};}` : '',
    ].filter(Boolean).join('\n');

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        style={customStyles}
        className={`rich-text prose ${surfaceTone === 'light' ? '' : 'prose-invert'} max-w-none text-xs sm:text-sm leading-relaxed break-words`}
      >
        {scopedRules && <style dangerouslySetInnerHTML={{ __html: scopedRules }} />}
        <div dangerouslySetInnerHTML={{ __html: sanitizedContent }} />
      </div>
    );
  },
  exportTemplate: (node) => {
    const sanitizedContent = sanitizeCustomHtml(node.props.content || '');
    const cssObj = convertStylesToCss(node.styles);
    const styleAttr = Object.entries(cssObj)
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    return `<div class="rich-text max-w-3xl mx-auto py-6 leading-relaxed break-words" data-component-id="${node.id}"${styleAttr ? ` style="${styleAttr}"` : ''}>${sanitizedContent}</div>`;
  },
};

// ==============================================================================
// 22. CUSTOM HTML
// ==============================================================================
export const customHtmlDefinition: ComponentDefinition = {
  type: 'custom-html',
  label: 'Custom HTML Embed',
  category: 'content',
  defaultProps: {
    title: 'Custom HTML Embed',
    rawHtml: '<div class="p-4 rounded-lg border text-center">⭐ Verified Storefront Custom HTML Widget</div>',
    blockAlign: 'full',
    hoverEffect: 'none',
    bootstrapClasses: '',
    customCss: '',
    customJs: '',
  },
  defaultStyles: {
    padding: '16px 0px',
  },
  editableControls: [
    { name: 'title', label: 'Block Label', type: 'text', category: 'props' },
    {
      name: 'blockAlign',
      label: 'HTML Block Static Placement',
      type: 'select',
      options: [
        { label: 'Full Width', value: 'full' },
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'hoverEffect',
      label: 'Hover Interaction',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Subtle Lift', value: 'lift' },
        { label: 'Scale Pop', value: 'scale' },
        { label: 'Emerald Glow', value: 'glow' },
      ],
      category: 'props',
      defaultValue: 'none',
    },
    { name: 'backgroundColor', label: 'Container Background', type: 'color', category: 'styles' },
    { name: 'headingColor', label: 'Heading Color (H1–H6)', type: 'color', category: 'styles' },
    { name: 'textColor', label: 'Body Text Color', type: 'color', category: 'styles' },
    { name: 'fontSize', label: 'Text Font Size', type: 'text', category: 'styles' },
    { name: 'linkColor', label: 'Link Text Color', type: 'color', category: 'styles' },
    { name: 'linkFontSize', label: 'Link Text Size', type: 'text', category: 'styles' },
    { name: 'ctaBgColor', label: 'Inner Button Background', type: 'color', category: 'styles' },
    { name: 'ctaTextColor', label: 'Inner Button Text Color', type: 'color', category: 'styles' },
    { name: 'buttonFontSize', label: 'Inner Button Text Size', type: 'text', category: 'styles' },
    { name: 'padding', label: 'Inner Padding', type: 'text', category: 'styles', defaultValue: '16px 0px' },
    { name: 'borderRadius', label: 'Border Radius', type: 'text', category: 'styles' },
    { name: 'rawHtml', label: 'Raw HTML Markup', type: 'textarea', category: 'props' },
    { name: 'bootstrapClasses', label: 'Utility / Bootstrap Classes', type: 'text', category: 'props' },
    { name: 'customCss', label: 'Scoped Custom CSS', type: 'textarea', category: 'props' },
    { name: 'customJs', label: 'Interactive JavaScript', type: 'textarea', category: 'props' },
  ],
  dataBindingSlots: ['store.name', 'products.list', 'collections.list', 'settings.contact'],
  allowedParents: ['page', 'section-container', 'grid-container', 'column-container', 'announcement-bar'],
  allowedChildren: [],
  renderer: ({ node, dataContext, interactive = false }) => {
    const containerRef = typeof window !== 'undefined' && typeof React.useRef === 'function'
      ? React.useRef<HTMLDivElement>(null)
      : { current: null as HTMLDivElement | null };
    const rawHtml =
      node.props.htmlMarkup || node.props.rawHtml || node.props.html || '<!-- empty custom html -->';
    const interpolated = interpolateDataPlaceholders(rawHtml, dataContext, node.dataBinding);
    const sanitizedHtml = sanitizeCustomHtml(interpolated);
    const bootstrapClasses = node.props.bootstrapClasses || node.className || '';
    const customCss = String(node.props.customCss || '').replace(/<\/style/gi, '<\\/style');
    const customJs = node.props.customJs || '';
    const blockAlign = node.props.blockAlign || 'full';
    const st = (node.styles || {}) as Record<string, any>;
    const scopedOverrides = [
      (st.textColor || st.color) ? `[data-bootstrap-id="${node.id}"] p, [data-bootstrap-id="${node.id}"] span:not(.badge), [data-bootstrap-id="${node.id}"] li { color: ${st.textColor || st.color} !important; }` : '',
      st.fontSize ? `[data-bootstrap-id="${node.id}"] p, [data-bootstrap-id="${node.id}"] span:not(.badge):not([class*="material-symbols"]), [data-bootstrap-id="${node.id}"] li { font-size: ${/^\d+(\.\d+)?$/.test(String(st.fontSize).trim()) ? `${String(st.fontSize).trim()}px` : st.fontSize} !important; }` : '',
      st.headingColor ? `[data-bootstrap-id="${node.id}"] h1, [data-bootstrap-id="${node.id}"] h2, [data-bootstrap-id="${node.id}"] h3, [data-bootstrap-id="${node.id}"] h4, [data-bootstrap-id="${node.id}"] h5, [data-bootstrap-id="${node.id}"] h6 { color: ${st.headingColor} !important; }` : '',
      (st.linkColor || st.accentColor) ? `[data-bootstrap-id="${node.id}"] a:not(.btn):not([class*="btn-"]) { color: ${st.linkColor || st.accentColor} !important; }` : '',
      st.linkFontSize ? `[data-bootstrap-id="${node.id}"] a:not(.btn):not([class*="btn-"]) { font-size: ${/^\d+(\.\d+)?$/.test(String(st.linkFontSize).trim()) ? `${String(st.linkFontSize).trim()}px` : st.linkFontSize} !important; }` : '',
      (st.ctaBgColor || st.ctaTextColor || st.buttonFontSize) ? `[data-bootstrap-id="${node.id}"] .btn:not([class*="btn-outline-"]), [data-bootstrap-id="${node.id}"] button:not([class*="btn-outline-"]) { ${st.ctaBgColor ? `background-color:${st.ctaBgColor} !important;border-color:${st.ctaBgColor} !important;` : ''} ${st.ctaTextColor ? `color:${st.ctaTextColor} !important;` : ''} ${st.buttonFontSize ? `font-size:${/^\d+(\.\d+)?$/.test(String(st.buttonFontSize).trim()) ? `${String(st.buttonFontSize).trim()}px` : st.buttonFontSize} !important;` : ''} }` : '',
      (st.objectFit || st.objectPosition) ? `[data-bootstrap-id="${node.id}"] img { ${st.objectFit ? `object-fit:${st.objectFit};` : ''} ${st.objectPosition ? `object-position:${st.objectPosition};` : ''} }` : '',
      node.props.hoverEffect === 'lift' ? `[data-bootstrap-id="${node.id}"]{transition:transform 0.25s ease;} [data-bootstrap-id="${node.id}"]:hover{transform:translateY(-4px);}` : '',
      node.props.hoverEffect === 'scale' ? `[data-bootstrap-id="${node.id}"]{transition:transform 0.25s ease;} [data-bootstrap-id="${node.id}"]:hover{transform:scale(1.02);}` : '',
      node.props.hoverEffect === 'glow' ? `[data-bootstrap-id="${node.id}"]{transition:box-shadow 0.25s ease;} [data-bootstrap-id="${node.id}"]:hover{box-shadow:0 12px 32px -6px rgba(16,185,129,0.28);}` : '',
    ].filter(Boolean).join('\n');
    const safeCss = [customCss, scopedOverrides].filter(Boolean).join('\n');
    const alignStyles: React.CSSProperties =
      blockAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto', width: st.width || 'fit-content' }
        : blockAlign === 'right'
        ? { marginLeft: 'auto', marginRight: '0', width: st.width || 'fit-content' }
        : blockAlign === 'left'
        ? { marginLeft: '0', marginRight: 'auto', width: st.width || 'fit-content' }
        : {};
    const converted = stripOuterLayoutStyles(convertStylesToCss(node.styles));
    const parsedInline = stripOuterLayoutStyles(parseInlineCss(node.props?.customCssInline));
    const customStyles: React.CSSProperties = {
      ...alignStyles,
      ...converted,
      ...parsedInline,
    };
    const safeAttrs = getSafeCustomAttributes({
      ...(node.props?.customAttributes && typeof node.props.customAttributes === 'object' ? node.props.customAttributes : {}),
      ...(node.customAttributes && typeof node.customAttributes === 'object' ? node.customAttributes : {}),
    });

    if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
      React.useEffect(() => {
        if (!containerRef.current || !customJs || !customJs.trim()) return;
        let cleanupFn: void | (() => void);
        const sig = `${node.id}:${customJs}:${interpolated}`;
        if (containerRef.current.dataset.ssrJsRan !== '1' && containerRef.current.dataset.jsSig !== sig) {
          containerRef.current.dataset.jsSig = sig;
          try {
            const element = containerRef.current.firstElementChild;
            const fn = new Function('container', 'element', customJs);
            cleanupFn = fn(containerRef.current, element);
          } catch (err) {
            console.warn('Custom HTML script execution notice:', err);
          }
        }
        return () => {
          if (typeof cleanupFn === 'function') {
            try { cleanupFn(); } catch {}
          }
        };
      }, [node.id, interpolated, customJs, interactive, containerRef]);
    }

    return (
      <div
        ref={containerRef}
        data-component-id={node.id}
        data-component-type={node.type}
        data-bootstrap-id={node.id}
        {...safeAttrs}
        className={bootstrapClasses || undefined}
        style={customStyles}
      >
        {safeCss && <style dangerouslySetInnerHTML={{ __html: safeCss }} />}
        <div dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
        {!interactive && customJs && customJs.trim().length > 0 && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){function run(){try{var container=document.querySelector('[data-bootstrap-id="${node.id}"]')||document.querySelector('[data-component-id="${node.id}"]');if(!container||container.dataset.ssrJsRan==='1')return;container.dataset.ssrJsRan='1';var element=container.firstElementChild;var fn=new Function('container','element',${JSON.stringify(customJs)});fn(container,element);}catch(e){console.warn('Custom HTML runtime:',e);}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',run);}else{run();}})();`,
            }}
          />
        )}
      </div>
    );
  },
  exportTemplate: (node, dataContext) => {
    const rawHtml = node.props.htmlMarkup || node.props.rawHtml || node.props.html || '';
    const sanitized = sanitizeCustomHtml(interpolateDataPlaceholders(rawHtml, dataContext, node.dataBinding));
    const bootstrapClasses = node.props.bootstrapClasses || '';
    const customCss = String(node.props.customCss || '').replace(/<\/style/gi, '<\\/style');
    const customJs = node.props.customJs || '';
    const cssObj = convertStylesToCss(node.styles);
    const styleAttr = Object.entries(cssObj)
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    let output = `<div class="sovereign-custom-html ${bootstrapClasses}" data-bootstrap-id="${node.id}" data-component-id="${node.id}"${styleAttr ? ` style="${styleAttr}"` : ''}>`;
    if (customCss) output += `<style>${customCss}</style>\n`;
    output += `${sanitized}`;
    if (customJs && customJs.trim()) {
      output += `<script>(function(){try{var container=document.querySelector('[data-bootstrap-id="${node.id}"]')||document.querySelector('[data-component-id="${node.id}"]');var element=container&&container.firstElementChild;var fn=new Function('container','element',${JSON.stringify(customJs)});fn(container,element);}catch(e){console.error(e);}})();</script>`;
    }
    output += `</div>`;
    return output;
  },
};

// ==============================================================================
// 22b. ICON & GRAPHIC BOX (Standalone Builder Icon / Visual Callout Component)
// ==============================================================================
export const iconBoxDefinition: ComponentDefinition = {
  type: 'icon-box',
  label: 'Icon & Graphic Block',
  category: 'media',
  defaultProps: {
    icon: 'verified',
    title: 'Certified Craftsmanship',
    subtitle: 'Hand-selected authentic artifacts with insured nationwide delivery.',
    badgeText: '',
    imageUrl: '',
    linkUrl: '/shop',
    ctaText: '',
    iconPlacement: 'left',
    iconShape: 'circle',
    sectionAlign: 'left',
  },
  defaultStyles: {
    padding: '16px 20px',
    borderRadius: '12px',
    iconSize: '28px',
    iconColor: '#10B981',
    iconBgColor: 'rgba(16, 185, 129, 0.12)',
  },
  editableControls: [
    { name: 'icon', label: 'Icon Symbol / Emoji', type: 'icon', category: 'props' },
    { name: 'title', label: 'Heading / Label', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Supporting Description', type: 'textarea', category: 'props' },
    { name: 'imageUrl', label: 'Optional Accent Image', type: 'image', category: 'props' },
    { name: 'badgeText', label: 'Badge Label (Optional)', type: 'text', category: 'props' },
    { name: 'ctaText', label: 'Action Link Text', type: 'text', category: 'props' },
    { name: 'linkUrl', label: 'Link URL', type: 'text', category: 'props' },
    {
      name: 'iconPlacement',
      label: 'Icon Placement',
      type: 'select',
      options: [
        { label: 'Left (Leading)', value: 'left' },
        { label: 'Right (Trailing)', value: 'right' },
        { label: 'Top (Stacked)', value: 'top' },
        { label: 'Center (Standalone)', value: 'center' },
      ],
      category: 'props',
    },
    {
      name: 'iconShape',
      label: 'Icon Frame Shape',
      type: 'select',
      options: [
        { label: 'Circle', value: 'circle' },
        { label: 'Rounded Square', value: 'rounded' },
        { label: 'Pill', value: 'pill' },
        { label: 'Frameless', value: 'none' },
      ],
      category: 'props',
    },
  ],
  dataBindingSlots: ['store.name'],
  allowedParents: ['page', 'section-container', 'grid-container', 'column-container', 'announcement-bar', 'image-with-text'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const icon = node.props.icon || 'verified';
    const title = node.props.title || '';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '';
    const imageUrl = node.props.imageUrl || '';
    const linkUrl = node.props.linkUrl || '';
    const ctaText = node.props.ctaText || '';
    const placement = node.props.iconPlacement || node.styles?.iconPlacement || 'left';
    const iconShape = node.props.iconShape || node.styles?.iconShape || 'circle';
    const iconSize = node.styles?.iconSize || '28px';
    const iconColor = node.styles?.iconColor || 'var(--color-primary, #10B981)';
    const iconBgColor = node.styles?.iconBgColor || 'rgba(16, 185, 129, 0.12)';
    const align = node.props.sectionAlign || node.styles?.textAlign || 'left';
    const blockAlign = node.props.blockAlign || 'full';

    const customStyles = stripOuterLayoutStyles(convertStylesToCss(node.styles));
    const isMaterial = /^[a-z0-9_]+$/i.test(String(icon).trim());
    const frameClass =
      iconShape === 'circle'
        ? 'rounded-full p-2.5'
        : iconShape === 'squircle'
          ? 'rounded-[20px] p-2.5'
          : iconShape === 'rounded'
            ? 'rounded-xl p-2.5'
            : iconShape === 'pill'
              ? 'rounded-full px-4 py-2'
              : 'p-1';

    const iconNode = (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${frameClass}`}
        style={{
          backgroundColor: iconShape === 'none' || iconBgColor === 'transparent' ? 'transparent' : iconBgColor,
          color: iconColor,
        }}
      >
        {isMaterial ? (
          <span
            className="material-symbols-outlined leading-none notranslate"
            translate="no"
            style={{ fontSize: iconSize, color: iconColor }}
          >
            {icon}
          </span>
        ) : (
          <span style={{ fontSize: iconSize, lineHeight: 1 }}>{icon}</span>
        )}
      </span>
    );

    const isVertical = placement === 'top' || placement === 'center';
    const isReverse = placement === 'right';
    const flexDir = isVertical ? 'flex-col' : isReverse ? 'flex-row-reverse justify-between' : 'flex-row';
    const alignClass =
      align === 'center' || placement === 'center'
        ? 'items-center text-center justify-center'
        : align === 'right'
          ? 'items-end text-right justify-end'
          : isVertical
            ? 'items-start text-left'
            : 'items-center text-left';

    const blockAlignStyle: React.CSSProperties =
      blockAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto' }
        : blockAlign === 'right'
          ? { marginLeft: 'auto', marginRight: '0' }
          : blockAlign === 'left'
            ? { marginLeft: '0', marginRight: 'auto' }
            : {};

    const inner = (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={{ ...blockAlignStyle, ...customStyles }}
        className={`sovereign-icon-box flex ${flexDir} ${alignClass} gap-3 transition-all`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title || 'Icon visual'}
            style={{
              width: iconSize,
              height: iconSize,
              objectFit: (node.styles?.objectFit || node.props.objectFit || 'cover') as any,
              objectPosition: (node.styles as any)?.objectPosition || node.props.objectPosition || 'center',
            }}
            className={`shrink-0 ${iconShape === 'circle' ? 'rounded-full' : 'rounded-lg'}`}
          />
        ) : (
          iconNode
        )}
        {(title || subtitle || badgeText || ctaText) && (
          <div className="space-y-0.5 min-w-0">
            {badgeText && (
              <span
                className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-1"
                style={{
                  backgroundColor: node.styles?.badgeBgColor || 'rgba(16,185,129,0.15)',
                  color: node.styles?.badgeColor || '#10B981',
                }}
              >
                {badgeText}
              </span>
            )}
            {title && (
              <div
                className="font-bold text-sm leading-snug break-words"
                style={{ color: node.styles?.headingColor || node.styles?.color || 'var(--color-text, #F8FAFC)' }}
              >
                {title}
              </div>
            )}
            {subtitle && (
              <p
                className="text-xs leading-relaxed break-words opacity-85"
                style={{ color: node.styles?.mutedColor || node.styles?.textColor || 'var(--color-muted, #94A3B8)' }}
              >
                {subtitle}
              </p>
            )}
            {ctaText && linkUrl && (
              <a
                href={linkUrl}
                className="inline-block text-xs font-bold underline mt-1"
                style={{ color: (node.styles as any)?.ctaTextColor || node.styles?.accentColor || '#10B981' }}
              >
                {ctaText} →
              </a>
            )}
          </div>
        )}
      </div>
    );

    if (linkUrl && !ctaText) {
      return (
        <a href={linkUrl} className="block no-underline">
          {inner}
        </a>
      );
    }

    return inner;
  },
  exportTemplate: (node) => {
    const icon = node.props.icon || 'verified';
    const title = node.props.title || '';
    const subtitle = node.props.subtitle || '';
    return `<div class="sovereign-icon-box flex items-center gap-3 p-4 rounded-xl"><span class="material-symbols-outlined">${icon}</span><div><div class="font-bold">${title}</div><p class="text-xs opacity-80">${subtitle}</p></div></div>`;
  },
};

// ==============================================================================
// 26. VIDEO PRODUCT SHOWCASE
// ==============================================================================
export const videoShowcaseDefinition: ComponentDefinition = {
  type: 'video-showcase',
  label: 'Video Product Showcase',
  category: 'media',
  defaultProps: {
    title: 'Master Brass Artisan at the Crucible',
    subtitle: 'Witness the centuries-old lost-wax and sand-casting artistry from the master guilds of Moradabad.',
    badgeText: '🎬 Atelier Reel',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200',
    aspectRatio: '16:9',
    autoPlay: true,
    muted: true,
    loop: true,
    showControls: true,
    overlayTheme: 'dark-gradient',
    showProductCard: true,
    productId: 'sample_prod_1',
    productName: 'Handcrafted Brass Mayur Diya',
    productPrice: 149900,
    productComparePrice: 189900,
    productImage: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600',
    productCtaText: 'Acquire Creation',
    productLink: 'product.html?id=sample_prod_1',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
    borderRadius: '24px',
  },
  editableControls: [
    { name: 'title', label: 'Showcase Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Craft Narrative / Story', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'videoUrl', label: 'Video URL (MP4 / WebM / CDN)', type: 'text', category: 'props', helper: 'Enter direct video link or choose an artisan reel preset' },
    { name: 'posterUrl', label: 'Poster / Thumbnail Image', type: 'image', category: 'props' },
    {
      name: 'aspectRatio',
      label: 'Video Frame Shape & Ratio',
      type: 'select',
      category: 'props',
      options: [
        { label: '16:9 Cinematic Widescreen', value: '16:9' },
        { label: '9:16 Vertical Portrait Reel', value: '9:16' },
        { label: '4:3 Traditional Studio', value: '4:3' },
        { label: '1:1 Square Balanced', value: '1:1' },
      ],
    },
    { name: 'autoPlay', label: 'Auto Play Video', type: 'boolean', category: 'props' },
    { name: 'muted', label: 'Muted by Default', type: 'boolean', category: 'props' },
    { name: 'loop', label: 'Loop Video Continuously', type: 'boolean', category: 'props' },
    { name: 'showControls', label: 'Show Player Controls', type: 'boolean', category: 'props' },
    {
      name: 'overlayTheme',
      label: 'Video Overlay Style',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Dark Cinematic Gradient', value: 'dark-gradient' },
        { label: 'Frosted Glass Card', value: 'glass' },
        { label: 'Minimalist Clean', value: 'minimal' },
        { label: 'No Overlay', value: 'none' },
      ],
    },
    { name: 'showProductCard', label: 'Show Embedded Product Card', type: 'boolean', category: 'props' },
    { name: 'productName', label: 'Featured Product Name', type: 'text', category: 'props' },
    { name: 'productPrice', label: 'Price (in Paise / cents)', type: 'number', category: 'props' },
    { name: 'productComparePrice', label: 'Compare Price', type: 'number', category: 'props' },
    { name: 'productImage', label: 'Product Thumbnail URL', type: 'image', category: 'props' },
    { name: 'productCtaText', label: 'Product Button CTA', type: 'text', category: 'props' },
    { name: 'productLink', label: 'Product Page Link', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Section Background Color', type: 'color', category: 'styles' },
    { name: 'padding', label: 'Section Padding', type: 'text', category: 'styles' },
    { name: 'borderRadius', label: 'Container Corner Radius', type: 'text', category: 'styles' },
  ],
  dataBindingSlots: ['product.videoUrl', 'store.promotions'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || 'Master Artisan at the Crucible';
    const subtitle = node.props.subtitle || 'Generational handcrafting captured live in the atelier.';
    const badgeText = node.props.badgeText || '🎬 Atelier Reel';
    const videoUrl = node.props.videoUrl;
    const posterUrl = node.props.posterUrl;
    const aspectRatio = node.props.aspectRatio || '16:9';
    const autoPlay = node.props.autoPlay !== false;
    const muted = node.props.muted !== false;
    const loop = node.props.loop !== false;
    const showControls = node.props.showControls !== false;
    const showProductCard = node.props.showProductCard !== false;
    const productName = node.props.productName || 'Featured Masterpiece';
    const productPrice = node.props.productPrice || 149900;
    const productComparePrice = node.props.productComparePrice;
    const productImage = node.props.productImage;
    const productCtaText = node.props.productCtaText || 'Acquire Creation';
    const productLink = node.props.productLink || 'shop.html';
    const overlayTheme = node.props.overlayTheme || 'dark-gradient';
    const currency = dataContext?.settings?.currency || 'INR';

    const customStyles = convertStylesToCss(node.styles);
    const vHeadingColor = node.styles?.headingColor || '#FFFFFF';
    const vTextColor = node.styles?.textColor || '#CBD5E1';
    const overlayClass =
      overlayTheme === 'glass'
        ? 'bg-slate-900/65 backdrop-blur-2xl border-white/25'
        : overlayTheme === 'minimal'
          ? 'bg-slate-950/75 border-slate-700/60'
          : overlayTheme === 'none'
            ? 'bg-transparent border-transparent shadow-none'
            : 'bg-slate-900/90 backdrop-blur-xl border-slate-700/80';

    const aspectClass =
      aspectRatio === '9:16'
        ? 'aspect-[9/16] max-w-sm mx-auto'
        : aspectRatio === '4:3'
          ? 'aspect-[4/3] max-w-4xl mx-auto'
          : aspectRatio === '1:1'
            ? 'aspect-square max-w-md mx-auto'
            : 'aspect-[16/9] w-full';

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-12 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-bold uppercase tracking-wider">
                <span>▶</span> {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight break-words" style={{ color: vHeadingColor }}>
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm leading-relaxed break-words" style={{ color: vTextColor }}>
                {subtitle}
              </p>
            )}
          </div>

          {/* Video Container with Overlaid / Side Product Card */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 group">
            {videoUrl ? (
              <video
                src={videoUrl}
                poster={posterUrl}
                controls={showControls}
                autoPlay={autoPlay}
                muted={muted}
                loop={loop}
                playsInline
                className={`w-full ${aspectClass} object-cover`}
              />
            ) : (
              <div className={`w-full ${aspectClass} bg-slate-900 flex flex-col items-center justify-center text-slate-400 p-6`}>
                <span className="text-4xl mb-2">🎬</span>
                <p className="text-xs font-semibold">Video preview will appear here</p>
                <p className="text-[10px] text-slate-500 mt-1">Configure video URL in properties panel</p>
              </div>
            )}

            {/* Embedded Floating Glass Product Card */}
            {showProductCard && (
              <div className={`absolute bottom-4 right-4 sm:bottom-6 sm:right-6 max-w-xs w-full border rounded-2xl p-3 shadow-2xl text-white transition-all transform hover:scale-[1.02] ${overlayClass}`}>
                <div className="flex items-center gap-3">
                  {productImage && (
                    <img
                      src={productImage}
                      alt={productName}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="text-[9px] uppercase tracking-wider font-mono text-emerald-400 font-bold block">Featured in Reel</span>
                    <h4 className="text-xs font-bold text-white break-words">{productName}</h4>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-xs font-mono font-bold text-emerald-400">{formatPrice(productPrice, currency)}</span>
                      {productComparePrice && (
                        <span className="text-[10px] text-slate-400 line-through font-mono">{formatPrice(productComparePrice, currency)}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-2">
                  <a
                    href={productLink}
                    className="flex-1 text-center py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition shadow-xs cursor-pointer"
                  >
                    {productCtaText} →
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Master Artisan at the Crucible';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '🎬 Atelier Reel';
    const videoUrl = node.props.videoUrl || '';
    const posterUrl = node.props.posterUrl || '';
    const aspectRatio = node.props.aspectRatio || '16:9';
    const showProductCard = node.props.showProductCard !== false;
    const productName = node.props.productName || 'Handcrafted Masterpiece';
    const productPrice = node.props.productPrice || 149900;
    const productImage = node.props.productImage || '';
    const productCtaText = node.props.productCtaText || 'Acquire Creation';
    const productLink = node.props.productLink || 'shop.html';

    const aspectClass =
      aspectRatio === '9:16'
        ? 'aspect-[9/16] max-w-sm mx-auto'
        : aspectRatio === '4:3'
          ? 'aspect-[4/3] max-w-4xl mx-auto'
          : aspectRatio === '1:1'
            ? 'aspect-square max-w-md mx-auto'
            : 'aspect-[16/9] w-full';

    const productCardHtml = showProductCard
      ? `
        <div class="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 max-w-xs w-full bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 rounded-2xl p-3 shadow-2xl text-white">
          <div class="flex items-center gap-3">
            <img src="${productImage || 'assets/images/placeholder.svg'}" alt="${productName}" class="w-14 h-14 rounded-xl object-cover border border-slate-700 shrink-0" />
            <div class="min-w-0 flex-1">
              <span class="text-[9px] uppercase tracking-wider font-mono text-emerald-400 font-bold block">Featured in Reel</span>
              <h4 class="text-xs font-bold text-white break-words">${productName}</h4>
              <div class="flex items-baseline gap-1.5 mt-0.5">
                <span class="text-xs font-mono font-bold text-emerald-400">₹${(productPrice / 100).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
          <div class="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-2">
            <a href="${productLink}" class="flex-1 text-center py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition shadow-xs">${productCtaText} →</a>
            <button type="button" data-add-to-cart="true" data-id="${node.props.productId || 'sample_prod_1'}" data-name="${productName}" data-price="${productPrice}" data-image="${productImage}" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px] transition" title="Add to Cart">🛒</button>
          </div>
        </div>
      `
      : '';

    return `
      <section class="video-showcase-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};">
        <div class="max-w-6xl mx-auto space-y-6">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-bold uppercase tracking-wider"><span>▶</span> ${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>
          <div class="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
            <video src="${videoUrl}" poster="${posterUrl}" controls muted loop playsinline class="w-full ${aspectClass} object-cover"></video>
            ${productCardHtml}
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 27. VIDEO CARDS & REELS GRID
// ==============================================================================
export const videoCardsDefinition: ComponentDefinition = {
  type: 'video-cards',
  label: 'Shoppable Video Cards & Reels',
  category: 'media',
  defaultProps: {
    title: 'Shoppable Video Showcase & Live Reels',
    subtitle: 'Watch authentic product demos, unboxing reviews, and craftsmanship reels in action.',
    badgeText: '🔥 Trending Video Stories',
    columns: 4,
    aspectRatio: '9:16',
    autoPlay: false,
    muted: true,
    loop: true,
    textAlign: 'left',
    cardRadius: '16px',
    cards: [
      {
        id: 'reel_1',
        title: 'Lost-Wax Sand Casting Process',
        subtitle: 'Generational Moradabad brass casting live demo',
        badge: 'Craft Demo',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600',
        productName: 'Royal Peacock Brass Urli',
        productPrice: 349900,
        productImage: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200',
        ctaText: 'Acquire',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_2',
        title: '32-Point Diagnostics Test Run',
        subtitle: 'Hardware stress test & battery benchmark verified',
        badge: 'QC Lab',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=600',
        productName: 'ThinkPad X1 Carbon Gen 9',
        productPrice: 4299000,
        productImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=200',
        ctaText: 'Inspect',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_3',
        title: 'Zari Weaving on Traditional Looms',
        subtitle: 'Pure Katan Banarasi Silk master craftsmanship',
        badge: 'Artisan Story',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600',
        productName: 'Heritage Banarasi Brocade Saree',
        productPrice: 1250000,
        productImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=200',
        ctaText: 'Explore',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_4',
        title: 'Unboxing Grade A++ Certified Device',
        subtitle: 'Real customer unboxing & pristine chassis reveal',
        badge: 'Unboxing',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=600',
        productName: 'MacBook Pro M1 (16GB / 512GB)',
        productPrice: 6899000,
        productImage: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=200',
        ctaText: 'Shop Deal',
        ctaLink: 'shop.html',
      },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Section Badge', type: 'text', category: 'props' },
    {
      name: 'columns',
      label: 'Columns (Desktop)',
      type: 'select',
      category: 'props',
      options: [
        { label: '2 Columns (Large)', value: 2 },
        { label: '3 Columns (Balanced)', value: 3 },
        { label: '4 Columns (Reel Grid)', value: 4 },
        { label: '6 Columns (Compact Ticker)', value: 6 },
      ],
    },
    {
      name: 'aspectRatio',
      label: 'Video Aspect Ratio',
      type: 'select',
      category: 'props',
      options: [
        { label: '9:16 Vertical Portrait Reel', value: '9:16' },
        { label: '16:9 Landscape Widescreen', value: '16:9' },
        { label: '1:1 Balanced Square', value: '1:1' },
        { label: '4:3 Traditional', value: '4:3' },
      ],
    },
    { name: 'autoPlay', label: 'Autoplay On Hover / View', type: 'boolean', category: 'props' },
    { name: 'muted', label: 'Muted by Default', type: 'boolean', category: 'props' },
    { name: 'loop', label: 'Loop Continuously', type: 'boolean', category: 'props' },
    {
      name: 'textAlign',
      label: 'Card Text Alignment',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Center Aligned', value: 'center' },
      ],
    },
    { name: 'cardRadius', label: 'Card Corner Radius', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
    { name: 'cardBgColor', label: 'Card Background', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products', 'store.promotions'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext, activeViewport }) => {
    const title = node.props.title || 'Shoppable Video Showcase & Live Reels';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '🔥 Trending Reels';
    const columns = Number(node.props.columns) || 4;
    const aspectRatio = node.props.aspectRatio || '9:16';
    const autoPlay = Boolean(node.props.autoPlay);
    const muted = node.props.muted !== false;
    const loop = node.props.loop !== false;
    const textAlign = node.props.textAlign || 'left';
    const cardRadius = node.styles?.cardRadius || node.props.cardRadius || '16px';
    const currency = dataContext?.settings?.currency || 'INR';
    const effectiveViewport = activeViewport as string | undefined;

    const cards: Array<any> = Array.isArray(node.props.cards) && node.props.cards.length > 0
      ? node.props.cards
      : [
        {
          id: 'reel_1',
          title: 'Lost-Wax Sand Casting Process',
          subtitle: 'Moradabad brass casting live demo',
          badge: 'Craft Demo',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
          posterUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600',
          productName: 'Royal Peacock Brass Urli',
          productPrice: 349900,
          productImage: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200',
          ctaText: 'Acquire',
          ctaLink: 'shop.html',
        },
        {
          id: 'reel_2',
          title: '32-Point Diagnostics Test Run',
          subtitle: 'Hardware stress test verified',
          badge: 'QC Lab',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
          posterUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=600',
          productName: 'ThinkPad X1 Carbon Gen 9',
          productPrice: 4299000,
          productImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=200',
          ctaText: 'Inspect',
          ctaLink: 'shop.html',
        },
        {
          id: 'reel_3',
          title: 'Zari Weaving on Traditional Looms',
          subtitle: 'Pure Katan Banarasi Silk',
          badge: 'Artisan Story',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
          posterUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600',
          productName: 'Heritage Banarasi Saree',
          productPrice: 1250000,
          productImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=200',
          ctaText: 'Explore',
          ctaLink: 'shop.html',
        },
        {
          id: 'reel_4',
          title: 'Unboxing Grade A++ Certified Device',
          subtitle: 'Real customer unboxing reveal',
          badge: 'Unboxing',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
          posterUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=600',
          productName: 'MacBook Pro M1 (16GB)',
          productPrice: 6899000,
          productImage: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=200',
          ctaText: 'Shop Deal',
          ctaLink: 'shop.html',
        },
      ];

    const aspectClass =
      aspectRatio === '9:16'
        ? 'aspect-[9/16]'
        : aspectRatio === '4:3'
          ? 'aspect-[4/3]'
          : aspectRatio === '1:1'
            ? 'aspect-square'
            : 'aspect-[16/9]';

    const colClass =
      effectiveViewport === 'mobile'
        ? 'grid-cols-1 max-w-md'
        : effectiveViewport === 'tablet'
          ? 'grid-cols-2 max-w-4xl'
          : columns === 2
            ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl'
            : columns === 3
              ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 max-w-5xl'
              : columns === 6
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6 max-w-7xl'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 max-w-7xl';

    const customStyles = convertStylesToCss(node.styles);
    const sectionAlign = node.props.sectionAlign || node.styles?.textAlign || 'center';
    const headerAlignClass =
      sectionAlign === 'left' ? 'text-left' : sectionAlign === 'right' ? 'text-right ml-auto' : 'text-center mx-auto';

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Section Header */}
          <div className={`${headerAlignClass} max-w-2xl space-y-2`}>
            {badgeText && (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: node.styles?.badgeBgColor || undefined,
                  color: node.styles?.badgeColor || undefined,
                  borderColor: node.styles?.badgeBorderColor || undefined,
                }}
              >
                <span>▶</span> {badgeText}
              </span>
            )}
            <h2
              className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words"
              style={{ color: node.styles?.headingColor || undefined }}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words"
                style={{ color: node.styles?.textColor || node.styles?.mutedColor || undefined }}
              >
                {subtitle}
              </p>
            )}
          </div>

          {/* Video Cards Grid */}
          <div className={`grid gap-4 sm:gap-6 mx-auto ${colClass}`}>
            {cards.map((card, idx) => (
              <div
                key={card.id || idx}
                style={{
                  borderRadius: cardRadius,
                  backgroundColor: node.styles?.cardBgColor || undefined,
                  borderColor: node.styles?.cardBorderColor || undefined,
                  boxShadow: node.styles?.cardShadow || undefined,
                }}
                className="relative overflow-hidden bg-slate-950 border border-slate-800/90 shadow-xl group hover:border-emerald-500/50 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between"
              >
                {/* Media Container */}
                <div className={`relative w-full ${aspectClass} overflow-hidden bg-slate-900`}>
                  <video
                    src={card.videoUrl}
                    poster={card.posterUrl}
                    muted={muted}
                    loop={loop}
                    playsInline
                    autoPlay={autoPlay}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />

                  {/* Gradient Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/20 to-black/30 pointer-events-none" />

                  {/* Top Badge */}
                  {card.badge && (
                    <div className="absolute top-3 left-3 z-10">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-md text-emerald-400 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {card.badge}
                      </span>
                    </div>
                  )}

                  {/* Play Indicator Icon */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transform group-hover:scale-110 transition duration-300 shadow-lg">
                      <span className="material-symbols-outlined text-lg leading-none" translate="no">play_arrow</span>
                    </div>
                  </div>

                  {/* Text Overlay */}
                  <div className={`absolute bottom-3 left-3 right-3 z-10 space-y-1 text-${textAlign}`}>
                    <h3 className="font-bold text-xs sm:text-sm text-white drop-shadow-md break-words">
                      {card.title}
                    </h3>
                    {card.subtitle && (
                      <p className="text-[11px] text-slate-300 drop-shadow break-words leading-snug">
                        {card.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                {/* Attached Shoppable Product Mini-Card */}
                {card.productName && (
                  <div className="p-3 bg-slate-900/95 border-t border-slate-800/80 flex items-center gap-2.5">
                    {card.productImage && (
                      <img
                        src={card.productImage}
                        alt={card.productName}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[11px] font-bold text-slate-100 break-words">{card.productName}</h4>
                      <span className="text-[10px] font-mono font-bold text-emerald-400">
                        {formatPrice(card.productPrice || 0, currency)}
                      </span>
                    </div>
                    <a
                      href={card.ctaLink || 'shop.html'}
                      className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] transition shrink-0 cursor-pointer"
                    >
                      {card.ctaText || 'Buy'}
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Shoppable Video Showcase & Live Reels';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '🔥 Trending Reels';
    const columns = Number(node.props.columns) || 4;
    const aspectRatio = node.props.aspectRatio || '9:16';
    const autoPlay = Boolean(node.props.autoPlay);
    const muted = node.props.muted !== false;
    const loop = node.props.loop !== false;
    const textAlign = node.props.textAlign || 'left';
    const cardRadius = node.props.cardRadius || '16px';
    const cards = Array.isArray(node.props.cards) && node.props.cards.length > 0 ? node.props.cards : [
      {
        id: 'reel_1',
        title: 'Lost-Wax Sand Casting Process',
        subtitle: 'Moradabad brass casting live demo',
        badge: 'Craft Demo',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600',
        productName: 'Royal Peacock Brass Urli',
        productPrice: 349900,
        productImage: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200',
        ctaText: 'Acquire',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_2',
        title: '32-Point Diagnostics Test Run',
        subtitle: 'Hardware stress test verified',
        badge: 'QC Lab',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=600',
        productName: 'ThinkPad X1 Carbon Gen 9',
        productPrice: 4299000,
        productImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=200',
        ctaText: 'Inspect',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_3',
        title: 'Zari Weaving on Traditional Looms',
        subtitle: 'Pure Katan Banarasi Silk',
        badge: 'Artisan Story',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600',
        productName: 'Heritage Banarasi Saree',
        productPrice: 1250000,
        productImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=200',
        ctaText: 'Explore',
        ctaLink: 'shop.html',
      },
      {
        id: 'reel_4',
        title: 'Unboxing Grade A++ Certified Device',
        subtitle: 'Real customer unboxing reveal',
        badge: 'Unboxing',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
        posterUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=600',
        productName: 'MacBook Pro M1 (16GB)',
        productPrice: 6899000,
        productImage: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=200',
        ctaText: 'Shop Deal',
        ctaLink: 'shop.html',
      },
    ];

    const aspectClass =
      aspectRatio === '9:16'
        ? 'aspect-[9/16]'
        : aspectRatio === '4:3'
          ? 'aspect-[4/3]'
          : aspectRatio === '1:1'
            ? 'aspect-square'
            : 'aspect-[16/9]';

    const colClass =
      columns === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl'
        : columns === 3
          ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 max-w-5xl'
          : columns === 6
            ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6 max-w-7xl'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 max-w-7xl';

    const cardsHtml = cards
      .map((card: any) => {
        const productHtml = card.productName
          ? `
            <div class="p-3 bg-slate-900/95 border-t border-slate-800/80 flex items-center gap-2.5">
              ${card.productImage ? `<img src="${card.productImage}" alt="${card.productName}" class="w-10 h-10 rounded-lg object-cover border border-slate-700 shrink-0" />` : ''}
              <div class="min-w-0 flex-1">
                <h4 class="text-[11px] font-bold text-slate-100 break-words">${card.productName}</h4>
                <span class="text-[10px] font-mono font-bold text-emerald-400">₹${((card.productPrice || 0) / 100).toLocaleString('en-IN')}</span>
              </div>
              <a href="${card.ctaLink || 'shop.html'}" class="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] transition shrink-0">${card.ctaText || 'Buy'}</a>
            </div>
          `
          : '';

        return `
          <div class="video-card group relative overflow-hidden bg-slate-950 border border-slate-800/90 shadow-xl flex flex-col justify-between" style="border-radius:${cardRadius};" data-video-card="true">
            <div class="relative w-full ${aspectClass} overflow-hidden bg-slate-900 cursor-pointer">
              <video src="${card.videoUrl}" poster="${card.posterUrl}" ${muted ? 'muted' : ''} ${loop ? 'loop' : ''} ${autoPlay ? 'autoplay' : ''} playsinline class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"></video>
              <div class="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/20 to-black/30 pointer-events-none"></div>
              ${card.badge ? `<div class="absolute top-3 left-3 z-10"><span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-md text-emerald-400 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>${card.badge}</span></div>` : ''}
              <div class="video-play-btn absolute inset-0 flex items-center justify-center pointer-events-none">
                <div class="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transform group-hover:scale-110 transition duration-300 shadow-lg">
                  <span class="material-symbols-outlined text-lg leading-none" translate="no">play_arrow</span>
                </div>
              </div>
              <div class="absolute bottom-3 left-3 right-3 z-10 space-y-1 text-${textAlign}">
                <h3 class="font-bold text-xs sm:text-sm text-white drop-shadow-md break-words">${card.title}</h3>
                ${card.subtitle ? `<p class="text-[11px] text-slate-300 drop-shadow break-words leading-snug">${card.subtitle}</p>` : ''}
              </div>
            </div>
            ${productHtml}
          </div>
        `;
      })
      .join('\n');

    return `
      <section class="video-cards-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};">
        <div class="max-w-7xl mx-auto space-y-8">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            ${badgeText ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-bold uppercase tracking-wider"><span>▶</span> ${badgeText}</span>` : ''}
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>
          <div class="grid gap-4 sm:gap-6 mx-auto ${colClass}">
            ${cardsHtml}
          </div>
        </div>
      </section>
    `;
  },
};
