/* eslint-disable react-hooks/rules-of-hooks -- registry renderer callbacks invoke hooks in host render scope by design; runtime behavior unchanged */
import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, detectSurfaceTone } from '../helpers';
import { bindAnnouncementBar, bindHeader, bindFooter } from '@/lib/data/binding';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { usePreviewCommerceStore } from '@/stores/preview-commerce-store';
import { sanitizeCustomHtml } from '@/lib/security/sanitize';
import { interpolateDataPlaceholders } from '@/lib/editor/data-binding';
import { buildScopedTypographyCss } from '@/lib/editor/scoped-typography-css';

// Helper to sanitize links so they don't produce double .html extensions
function formatStoreLink(rawHref: string | undefined): string {
  if (!rawHref || rawHref === '/' || rawHref === '#') return 'index.html';
  if (rawHref.startsWith('http://') || rawHref.startsWith('https://') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
    return rawHref;
  }
  const stripped = rawHref.replace(/^\/+/, '');
  if (stripped === 'story' || stripped === 'story.html') return 'about.html';
  if (stripped.endsWith('.html')) return stripped;
  return `${stripped}.html`;
}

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
  } catch {}
  const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
  return [initVal, () => { }];
}

function useSafeEffect(effect: React.EffectCallback, deps?: React.DependencyList): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof React.useEffect === 'function') {
      React.useEffect(effect, deps);
    }
  } catch {}
}

const CORE_ICON_SVGS: Record<string, string> = {
  person: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />',
  favorite: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />',
  shopping_cart: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />',
  search: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />',
  home: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />',
  storefront: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7l1.664-3.328A1 1 0 015.558 3h12.884a1 1 0 01.894.553L21 7M3 7h18M3 7v2a3 3 0 006 0V7m0 2a3 3 0 006 0V7m0 2a3 3 0 006 0V7M5 12v8a1 1 0 001 1h12a1 1 0 001-1v-8" />',
  auto_stories: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />',
  quiz: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />',
  mail: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />',
  chevron_right: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />',
  package_2: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />',
  support_agent: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />',
  arrow_forward: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />',
};

// Universal Helper: Render crisp inline SVG for core UI icons, Material Symbols, or emoji/unicode
export function renderSymbolOrEmoji(icon: string | undefined, defaultIcon: string = 'help', className?: string, style?: React.CSSProperties) {
  const current = icon || defaultIcon;
  const svgPath = CORE_ICON_SVGS[current];
  if (svgPath) {
    return (
      <svg
        className={`w-4 h-4 shrink-0 ${className || ''}`}
        style={{ display: 'inline-block', verticalAlign: 'middle', ...style }}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        dangerouslySetInnerHTML={{ __html: svgPath }}
      />
    );
  }
  if (/^[a-z0-9_]+$/i.test(current)) {
    return (
      <span
        className={`material-symbols-outlined ${className || ''}`}
        style={{ fontSize: 'inherit', verticalAlign: 'middle', lineHeight: 1, ...style }}
      >
        {current}
      </span>
    );
  }
  return <span className={className} style={style}>{current}</span>;
}

// Universal HTML Helper for static compilation
function renderSymbolHtml(icon: string | undefined, defaultIcon: string = 'help', extraClass?: string) {
  const current = icon || defaultIcon;
  if (/^[a-z0-9_]+$/i.test(current)) {
    return `<span class="material-symbols-outlined ${extraClass || ''}" style="font-size:inherit;line-height:1;vertical-align:middle;">${current}</span>`;
  }
  return current;
}

// ==============================================================================
// 1. ANNOUNCEMENT BAR (Multi-Item: HTML Components, Images, Icons, Texts, Promos, Countdown)
// ==============================================================================
export interface AnnouncementBarItem {
  id: string;
  kind?: 'text' | 'html' | 'image' | 'icon' | 'promo' | 'countdown';
  enabled?: boolean;
  slot?: 'auto' | 'left' | 'center' | 'right';
  text?: string;
  subtext?: string;
  textColor?: string;
  bgColor?: string;
  fontSize?: string;
  fontWeight?: string;
  italic?: boolean;
  underline?: boolean;
  textTransform?: 'none' | 'uppercase' | 'capitalize' | 'lowercase';
  letterSpacing?: string;
  padding?: string;
  borderRadius?: string;
  badgeText?: string;
  badgeBgColor?: string;
  badgeColor?: string;
  icon?: string;
  iconPosition?: 'left' | 'right' | 'top' | 'only';
  iconSize?: string;
  iconColor?: string;
  iconBgColor?: string;
  iconShape?: 'none' | 'circle' | 'rounded' | 'pill';
  imageUrl?: string;
  imageAlt?: string;
  imageWidth?: string;
  imageHeight?: string;
  imageFit?: 'cover' | 'contain' | 'fill';
  imageShape?: 'rounded' | 'circle' | 'square' | 'pill';
  imagePosition?: 'left' | 'right' | 'only';
  htmlMarkup?: string;
  customCss?: string;
  bootstrapClasses?: string;
  promoCode?: string;
  countdownTarget?: string;
  countdownLabel?: string;
  ctaText?: string;
  linkUrl?: string;
  ctaStyle?: 'link' | 'pill' | 'outline' | 'solid';
  ctaBgColor?: string;
  ctaTextColor?: string;
}

function getAnnouncementImageRadiusClass(shape?: string): string {
  if (shape === 'circle' || shape === 'pill') return 'rounded-full';
  if (shape === 'square') return 'rounded-none';
  return 'rounded-md';
}

function getAnnouncementIconFrameClass(shape?: string): string {
  if (shape === 'circle') return 'rounded-full p-1 inline-flex items-center justify-center';
  if (shape === 'pill') return 'rounded-full px-1.5 py-0.5 inline-flex items-center justify-center';
  if (shape === 'rounded') return 'rounded-md p-1 inline-flex items-center justify-center';
  return 'inline-flex items-center justify-center';
}

function formatAnnouncementSeparator(style?: string): string {
  if (style === 'none') return '';
  if (style === 'dot') return '•';
  if (style === 'pipe') return '|';
  if (style === 'dash') return '—';
  return '✦';
}

function computeCountdownParts(targetIso?: string): { days: string; hours: string; mins: string; secs: string; expired: boolean } {
  if (!targetIso) return { days: '00', hours: '12', mins: '00', secs: '00', expired: false };
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs)) return { days: '00', hours: '12', mins: '00', secs: '00', expired: false };
  const diff = Math.max(0, targetMs - Date.now());
  if (diff === 0) return { days: '00', hours: '00', mins: '00', secs: '00', expired: true };
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { days: pad(days), hours: pad(hours), mins: pad(mins), secs: pad(secs), expired: false };
}

export function normalizeAnnouncementItems(node: any, bound?: { message?: string; ctaText?: string; linkUrl?: string }): AnnouncementBarItem[] {
  const props = node?.props || {};
  const rawItems: AnnouncementBarItem[] = Array.isArray(props.items) && props.items.length > 0
    ? props.items.filter((it: any) => it && typeof it === 'object' && it.enabled !== false)
    : Array.isArray((props as any).announcements)
      ? (props as any).announcements.filter((it: any) => it && typeof it === 'object' && it.enabled !== false)
      : [];
  if (rawItems.length > 0) {
    return rawItems;
  }
  const message = props.message || bound?.message || props.text || '✨ Festive Offer: Free Express Shipping across India on orders over ₹1,999';
  const showCta = props.showCta !== false;
  const ctaText = showCta ? (props.ctaText !== undefined ? props.ctaText : bound?.ctaText) : '';
  const showBadge = props.showBadge !== false;
  const badgeText = showBadge ? props.badgeText : '';
  const fallbackItem: AnnouncementBarItem = {
    id: 'ann_primary_item',
    kind: props.htmlMarkup ? 'html' : (props.imageUrl && !message ? 'image' : 'text'),
    enabled: true,
    slot: 'center',
    text: message,
    badgeText: badgeText || '',
    icon: props.icon || '',
    iconPosition: props.iconPosition || 'left',
    iconSize: props.iconSize || '',
    iconColor: props.iconColor || '',
    imageUrl: props.imageUrl || '',
    imageAlt: props.imageAlt || 'Announcement visual',
    imageWidth: props.imageWidth || '28px',
    imageHeight: props.imageHeight || '28px',
    imageFit: props.imageFit || 'cover',
    imageShape: props.imageShape || 'rounded',
    imagePosition: props.imagePosition || 'left',
    htmlMarkup: props.htmlMarkup || '',
    ctaText: ctaText || '',
    linkUrl: props.linkUrl || bound?.linkUrl || '/shop',
    ctaStyle: props.ctaStyle || 'link',
  };
  return [fallbackItem];
}

export const announcementBarDefinition: ComponentDefinition = {
  type: 'announcement-bar',
  label: 'Announcement Bar',
  category: 'navigation',
  defaultProps: {
    message: '✨ Festive Offer: Free Express Shipping across India on orders over ₹1,999',
    icon: 'campaign',
    iconPosition: 'left',
    iconSize: '16px',
    badgeText: 'Live Offer',
    showBadge: true,
    linkUrl: '/shop',
    ctaText: 'Shop Sale',
    showCta: true,
    ctaStyle: 'link',
    contentAlignment: 'center',
    barPlacement: 'static',
    displayMode: 'marquee',
    closable: false,
    scrollMode: true,
    scrollSpeed: 20,
    pauseOnHover: true,
    direction: 'left',
    separatorStyle: 'sparkle',
    rotatorInterval: 4,
    showArrows: true,
    barHeight: 'auto',
    maxWidth: '100%',
    imageUrl: '',
    imageAlt: 'Announcement highlight',
    imagePosition: 'left',
    pinMediaStatic: true,
    imageWidth: '28px',
    imageHeight: '28px',
    imageFit: 'contain',
    imageShape: 'rounded',
    items: [],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-primary, #10B981)',
    color: 'var(--color-background, #090D16)',
    padding: '8px 16px',
    textAlign: 'center',
    fontSize: '13px',
    fontWeight: '600',
  },
  editableControls: [
    {
      name: 'displayMode',
      label: 'Bar Display & Static Mode',
      type: 'select',
      options: [
        { label: 'Continuous Scrolling Marquee', value: 'marquee' },
        { label: 'Static Single / Multi-Item Row', value: 'row' },
        { label: 'Static 3-Slot Split (Left / Center / Right)', value: 'split' },
        { label: 'Static Auto-Rotator Slider', value: 'rotator' },
        { label: 'Static Vertical Stacked Rows', value: 'stacked' },
      ],
      category: 'props',
    },
    { name: 'scrollMode', label: 'Scrolling Marquee Ticker', type: 'boolean', category: 'props' },
    { name: 'message', label: 'Announcement Message', type: 'text', category: 'props' },
    { name: 'icon', label: 'Leading Icon / Emoji', type: 'icon', category: 'props' },
    { name: 'imageUrl', label: 'Bar Image / Badge Thumbnail', type: 'image', category: 'props' },
    { name: 'showBadge', label: 'Show Badge Pill', type: 'boolean', category: 'props' },
    { name: 'badgeText', label: 'Badge / Pill Text', type: 'text', category: 'props' },
    { name: 'showCta', label: 'Show Action Link / Button', type: 'boolean', category: 'props' },
    { name: 'ctaText', label: 'CTA Text', type: 'text', category: 'props' },
    { name: 'linkUrl', label: 'Link URL', type: 'text', category: 'props' },
    {
      name: 'ctaStyle',
      label: 'CTA Style',
      type: 'select',
      options: [
        { label: 'Underlined Link', value: 'link' },
        { label: 'Pill Button', value: 'pill' },
        { label: 'Outlined Tag', value: 'outline' },
        { label: 'Solid Accent Button', value: 'solid' },
      ],
      category: 'props',
    },
    { name: 'scrollSpeed', label: 'Scroll Duration (seconds)', type: 'number', category: 'props' },
    { name: 'pauseOnHover', label: 'Pause on Hover', type: 'boolean', category: 'props' },
    {
      name: 'direction',
      label: 'Scroll Direction',
      type: 'select',
      options: [
        { label: 'Left to Right', value: 'right' },
        { label: 'Right to Left', value: 'left' },
      ],
      category: 'props',
    },
    {
      name: 'contentAlignment',
      label: 'Static Content Placement',
      type: 'select',
      options: [
        { label: 'Centered', value: 'center' },
        { label: 'Left Aligned', value: 'left' },
        { label: 'Right Aligned', value: 'right' },
        { label: 'Spread Apart (Left & Right)', value: 'between' },
        { label: 'Space Evenly Across Bar', value: 'evenly' },
      ],
      category: 'props',
    },
    {
      name: 'barPlacement',
      label: 'Bar Position Behavior',
      type: 'select',
      options: [
        { label: 'Normal Flow (Static)', value: 'static' },
        { label: 'Sticky at Top', value: 'sticky-top' },
        { label: 'Fixed at Top', value: 'fixed-top' },
        { label: 'Fixed at Bottom', value: 'fixed-bottom' },
        { label: 'Floating Top Pill', value: 'floating-top' },
        { label: 'Floating Bottom Pill', value: 'floating-bottom' },
      ],
      category: 'props',
    },
    {
      name: 'barHeight',
      label: 'Bar Minimum Height',
      type: 'select',
      options: [
        { label: 'Auto (Fit Content)', value: 'auto' },
        { label: 'Compact (32px)', value: '32px' },
        { label: 'Standard (44px)', value: '44px' },
        { label: 'Tall (56px)', value: '56px' },
        { label: 'Banner (72px)', value: '72px' },
      ],
      category: 'props',
    },
    {
      name: 'maxWidth',
      label: 'Inner Content Max Width',
      type: 'select',
      options: [
        { label: 'Full Bleed (100%)', value: '100%' },
        { label: 'Container Wide (1280px)', value: '1280px' },
        { label: 'Container Standard (1024px)', value: '1024px' },
        { label: 'Compact Centered (768px)', value: '768px' },
      ],
      category: 'props',
    },
    {
      name: 'separatorStyle',
      label: 'Item Separator Style',
      type: 'select',
      options: [
        { label: 'Sparkle (✦)', value: 'sparkle' },
        { label: 'Dot (•)', value: 'dot' },
        { label: 'Pipe (|)', value: 'pipe' },
        { label: 'Dash (—)', value: 'dash' },
        { label: 'None', value: 'none' },
      ],
      category: 'props',
    },
    { name: 'rotatorInterval', label: 'Auto-Rotator Interval (Seconds)', type: 'number', category: 'props' },
    { name: 'showArrows', label: 'Show Prev/Next Arrows in Rotator', type: 'boolean', category: 'props' },
    { name: 'closable', label: 'Allow Dismiss Button', type: 'boolean', category: 'props' },
    {
      name: 'dismissPersistence',
      label: 'Dismiss Memory',
      type: 'select',
      options: [
        { label: 'Remember This Visit (Session)', value: 'session' },
        { label: 'Remember Across Visits (Local)', value: 'persistent' },
      ],
      category: 'props',
    },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
    { name: 'color', label: 'Text Color', type: 'color', category: 'styles' },
    { name: 'ctaBgColor', label: 'Announcement CTA Button BG', type: 'color', category: 'styles' },
    { name: 'ctaTextColor', label: 'Announcement CTA Button Text', type: 'color', category: 'styles' },
    { name: 'fontSize', label: 'Font Size', type: 'text', category: 'styles', helper: 'e.g. 13px or 0.9rem' },
  ],
  dataBindingSlots: ['settings.announcementMessage', 'logistics.freeAbove'],
  allowedParents: ['page', 'header'],
  allowedChildren: ['custom-html', 'bootstrap-element', 'image', 'badge', 'button', 'rich-text', 'icon-box'],
  renderer: ({ node, dataContext, interactive, renderChild }) => {
      console.log('DEBUG: renderer called');
      const [dismissed, setDismissed] = useSafeState(false);
    const [activeSlide, setActiveSlide] = useSafeState(0);
    const [copiedPromo, setCopiedPromo] = useSafeState<string | null>(null);
    const [, setTick] = useSafeState(0);

    const bound = bindAnnouncementBar(dataContext?.settings, dataContext?.logistics);
    const rawItems = normalizeAnnouncementItems(node, bound);
    const displayMode: 'marquee' | 'row' | 'split' | 'rotator' | 'stacked' =
      (node.props.scrollMode === false || node.props.scrollMode === 'false') &&
      (!node.props.displayMode || node.props.displayMode === 'marquee')
        ? 'row'
        : node.props.displayMode || 'marquee';
    const scrollMode = displayMode === 'marquee';
    const scrollSpeed = Number(node.props.scrollSpeed) > 0 ? Number(node.props.scrollSpeed) : 20;
    const pauseOnHover = node.props.pauseOnHover !== false && node.props.pauseOnHover !== 'false';
    const direction = node.props.direction || 'left';
    const rotatorInterval = Number(node.props.rotatorInterval) > 0 ? Number(node.props.rotatorInterval) : 4;
    const showArrows = node.props.showArrows !== false;
    const closable = Boolean(node.props.closable);
    const contentAlignment = node.props.contentAlignment || node.styles?.textAlign || 'center';
    const barPlacement = node.props.barPlacement || 'static';
    const separatorChar = formatAnnouncementSeparator(node.props.separatorStyle);
    const barHeight = node.props.barHeight && node.props.barHeight !== 'auto' ? node.props.barHeight : undefined;
    const innerMaxWidth = node.props.maxWidth && node.props.maxWidth !== '100%' ? node.props.maxWidth : undefined;
    const hasCountdowns = rawItems.some((it) => it.kind === 'countdown' || Boolean(it.countdownTarget));

    if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
      React.useEffect(() => {
        if (displayMode !== 'rotator' || rawItems.length <= 1) return;
        const timer = window.setInterval(() => {
          setActiveSlide((prev) => (prev + 1) % rawItems.length);
        }, rotatorInterval * 1000);
        return () => window.clearInterval(timer);
      }, [displayMode, rawItems.length, rotatorInterval, setActiveSlide]);

      React.useEffect(() => {
        if (!hasCountdowns) return;
        const timer = window.setInterval(() => {
          setTick((t) => t + 1);
        }, 1000);
        return () => window.clearInterval(timer);
      }, [hasCountdowns, setTick]);
    }

    if (dismissed && !interactive) return null;

    const placementClasses =
      barPlacement === 'sticky-top'
        ? 'sticky top-0 z-40'
        : barPlacement === 'fixed-top'
          ? 'fixed top-0 left-0 right-0 z-50'
          : barPlacement === 'fixed-bottom'
            ? 'fixed bottom-0 left-0 right-0 z-50'
            : barPlacement === 'floating-top'
              ? 'sticky top-2 z-40 mx-auto max-w-6xl rounded-full shadow-lg'
              : barPlacement === 'floating-bottom'
                ? 'fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,1120px)] rounded-full shadow-xl'
                : 'relative';

    const staticAlignClasses =
      contentAlignment === 'left'
        ? 'justify-start text-left'
        : contentAlignment === 'right'
          ? 'justify-end text-right'
          : contentAlignment === 'between'
            ? 'justify-between text-left'
            : contentAlignment === 'evenly'
              ? 'justify-evenly text-center'
              : 'justify-center text-center';

    const customStyles = convertStylesToCss(node.styles);
    const rawTextSize = node.styles?.fontSize ?? node.props.textSize;
    const barFontSize =
      rawTextSize !== undefined && rawTextSize !== null && String(rawTextSize).trim() !== ''
        ? /^\d+(\.\d+)?$/.test(String(rawTextSize).trim())
          ? `${String(rawTextSize).trim()}px`
          : String(rawTextSize).trim()
        : '';
    const barSizeClass = barFontSize ? '' : 'text-xs md:text-sm';
    const isFloatingBar = barPlacement === 'floating-top' || barPlacement === 'floating-bottom';
    const barStyle: React.CSSProperties = {
      ...customStyles,
      ...(!isFloatingBar ? { width: '100%', maxWidth: '100%', marginLeft: 0, marginRight: 0 } : {}),
      ...(barFontSize ? { fontSize: barFontSize, ['--ann-font-size' as any]: barFontSize } : {}),
      ...(barHeight ? { minHeight: barHeight } : {}),
      ...(node.props.backgroundGradient ? { background: node.props.backgroundGradient } : {}),
      ...(node.props.backgroundImageUrl
        ? {
            backgroundImage: `url(${node.props.backgroundImageUrl})`,
            backgroundSize: node.styles?.objectFit || node.props.imageFit || 'cover',
            backgroundPosition: (node.styles as any)?.objectPosition || 'center',
          }
        : {}),
      ...(node.props.borderBottomColor ? { borderBottom: `1px solid ${node.props.borderBottomColor}` } : {}),
    };

    const badgeInlineStyle: React.CSSProperties = {
      ...(node.styles?.badgeBgColor ? { backgroundColor: node.styles.badgeBgColor } : {}),
      ...(node.styles?.badgeColor ? { color: node.styles.badgeColor } : {}),
      ...(node.styles?.badgeBorderColor ? { borderColor: node.styles.badgeBorderColor, borderWidth: '1px', borderStyle: 'solid' } : {}),
    };
    const ctaInlineStyle: React.CSSProperties = {
      ...(node.styles?.ctaBgColor ? { backgroundColor: node.styles.ctaBgColor } : {}),
      ...(node.styles?.ctaTextColor ? { color: node.styles.ctaTextColor } : {}),
    };
    const barIconDefaultSize = (node.styles as any)?.iconSize || node.props.iconSize || '16px';
    const barIconDefaultColor = (node.styles as any)?.iconColor || node.props.iconColor || undefined;
    const barCtaStyle = node.props.ctaStyle || 'link';

    const getCtaClass = (styleVariant?: string) => {
      const v = styleVariant || barCtaStyle;
      const szClass = barFontSize ? 'text-[0.92em]' : 'text-xs';
      if (v === 'solid') return `px-2.5 py-0.5 rounded-md bg-slate-950/90 text-white hover:opacity-90 shrink-0 font-bold ${szClass} no-underline transition-all`;
      if (v === 'pill') return `px-2.5 py-0.5 rounded-full bg-black/20 hover:bg-black/30 shrink-0 font-bold ${szClass} no-underline transition-colors`;
      if (v === 'outline') return `px-2.5 py-0.5 rounded border border-current/40 hover:bg-black/10 shrink-0 font-bold ${szClass} no-underline transition-colors`;
      return `underline hover:opacity-80 shrink-0 font-bold text-inherit ${szClass}`;
    };

    const pinMediaStatic = node.props.pinMediaStatic !== false;
    const barLeadImage = pinMediaStatic && node.props.imageUrl ? node.props.imageUrl : undefined;
    const barLeadIcon = pinMediaStatic && node.props.icon ? node.props.icon : undefined;
    const staticImgPos = node.props.imagePosition === 'right' ? 'right' : 'left';
    const staticIconPos = node.props.iconPosition === 'right' ? 'right' : 'left';
    const maxImgHeight = barHeight || '44px';

    const renderPinnedMedia = (side: 'left' | 'right') => {
      const showImg = Boolean(barLeadImage && staticImgPos === side);
      const showIcon = Boolean(barLeadIcon && staticIconPos === side);
      if (!showImg && !showIcon) return null;
      return (
        <div
          data-ann-static-media={side}
          className={`inline-flex items-center gap-2 shrink-0 z-10 ${side === 'left' ? 'pl-2 sm:pl-3' : 'pr-2 sm:pr-3'}`}
        >
          {showImg && (
            <img
              src={barLeadImage}
              alt={node.props.imageAlt || 'Announcement visual'}
              style={{
                width: node.props.imageWidth || '28px',
                height: node.props.imageHeight || '28px',
                maxWidth: '160px',
                maxHeight: maxImgHeight,
                objectFit: (node.props.imageFit || 'contain') as any,
              }}
              className={`shrink-0 ${getAnnouncementImageRadiusClass(node.props.imageShape)}`}
            />
          )}
          {showIcon && (
            <span
              className={getAnnouncementIconFrameClass((node.styles as any)?.iconShape)}
              style={{
                ...((node.styles as any)?.iconBgColor ? { backgroundColor: (node.styles as any).iconBgColor } : {}),
              }}
            >
              {renderSymbolOrEmoji(barLeadIcon!, 'campaign', 'leading-none shrink-0', {
                fontSize: barIconDefaultSize,
                color: barIconDefaultColor,
              })}
            </span>
          )}
        </div>
      );
    };

    const renderAnnouncementItem = (item: AnnouncementBarItem, keySuffix: string | number) => {
      const itemLink = item.linkUrl ? formatStoreLink(item.linkUrl) : '';
      const itemTextStyle: React.CSSProperties = {
        ...(item.textColor ? { color: item.textColor } : {}),
        ...(item.fontSize ? { fontSize: item.fontSize } : {}),
        ...(item.fontWeight ? { fontWeight: item.fontWeight } : {}),
        ...(item.italic ? { fontStyle: 'italic' } : {}),
        ...(item.underline ? { textDecoration: 'underline' } : {}),
        ...(item.textTransform ? { textTransform: item.textTransform } : {}),
        ...(item.letterSpacing ? { letterSpacing: item.letterSpacing } : {}),
      };
      const itemWrapStyle: React.CSSProperties = {
        ...(item.bgColor ? { backgroundColor: item.bgColor } : {}),
        ...(item.padding ? { padding: item.padding } : {}),
        ...(item.borderRadius ? { borderRadius: item.borderRadius } : {}),
      };

      const itemIconSize = item.iconSize || barIconDefaultSize;
      const itemIconColor = item.iconColor || barIconDefaultColor;
      const isPinnedBarIcon = Boolean(pinMediaStatic && barLeadIcon && item.icon === barLeadIcon && (!Array.isArray(node.props.items) || node.props.items.length === 0));
      const itemIconEl = item.icon && !isPinnedBarIcon ? (
        <span
          className={getAnnouncementIconFrameClass(item.iconShape || (node.styles as any)?.iconShape)}
          style={{
            ...(item.iconBgColor || (node.styles as any)?.iconBgColor
              ? { backgroundColor: item.iconBgColor || (node.styles as any)?.iconBgColor }
              : {}),
          }}
        >
          {renderSymbolOrEmoji(item.icon, 'campaign', 'leading-none shrink-0', {
            fontSize: itemIconSize,
            color: itemIconColor,
          })}
        </span>
      ) : null;

      const isPinnedBarImg = Boolean(pinMediaStatic && barLeadImage && item.imageUrl === barLeadImage && (!Array.isArray(node.props.items) || node.props.items.length === 0));
      const itemImgEl = item.imageUrl && !isPinnedBarImg ? (
        <img
          src={item.imageUrl}
          alt={item.imageAlt || item.text || 'Announcement media'}
          style={{
            width: item.imageWidth || node.props.imageWidth || '28px',
            height: item.imageHeight || node.props.imageHeight || '28px',
            maxWidth: '160px',
            maxHeight: maxImgHeight,
            objectFit: (item.imageFit || node.props.imageFit || 'contain') as any,
          }}
          className={`shrink-0 ${getAnnouncementImageRadiusClass(item.imageShape || node.props.imageShape)}`}
        />
      ) : null;

      const itemBadgeEl = item.badgeText ? (
        <span
          style={{
            ...badgeInlineStyle,
            ...(item.badgeBgColor ? { backgroundColor: item.badgeBgColor } : {}),
            ...(item.badgeColor ? { color: item.badgeColor } : {}),
          }}
          className="px-2 py-0.5 rounded-full bg-black/20 text-[11px] font-bold uppercase tracking-wider shrink-0"
        >
          {item.badgeText}
        </span>
      ) : null;

      if (item.kind === 'html' || (item.htmlMarkup && item.htmlMarkup.trim().length > 0 && !item.text)) {
        const interpolated = interpolateDataPlaceholders(item.htmlMarkup || '', dataContext, node.dataBinding);
        const sanitized = sanitizeCustomHtml(interpolated);
        const scopedCss = String(item.customCss || '').replace(/<\/style/gi, '<\\/style');
        return (
          <div
            key={`${item.id}_${keySuffix}`}
            data-ann-item-kind="html"
            data-ann-item-id={item.id}
            style={{ ...itemWrapStyle, ...itemTextStyle }}
            className={`sovereign-ann-html-item inline-flex items-center gap-2 shrink-0 ${item.bootstrapClasses || ''}`}
          >
            {scopedCss && <style dangerouslySetInnerHTML={{ __html: scopedCss }} />}
            <span className="inline-flex items-center gap-2" dangerouslySetInnerHTML={{ __html: sanitized }} />
            {item.ctaText && itemLink && (
              <a href={itemLink} style={ctaInlineStyle} className={getCtaClass(item.ctaStyle)}>
                {item.ctaText} →
              </a>
            )}
          </div>
        );
      }

      const cd = item.kind === 'countdown' || item.countdownTarget ? computeCountdownParts(item.countdownTarget) : null;
      const isVerticalIcon = item.iconPosition === 'top';

      return (
        <div
          key={`${item.id}_${keySuffix}`}
          data-ann-item-kind={item.kind || 'text'}
          data-ann-item-id={item.id}
          style={itemWrapStyle}
          className={`inline-flex ${isVerticalIcon ? 'flex-col' : 'items-center'} gap-2 ${displayMode === 'marquee' ? 'whitespace-nowrap' : 'flex-wrap'} ${contentAlignment === 'center' ? 'justify-center' : ''}`}
        >
          {item.imagePosition !== 'right' && itemImgEl}
          {itemBadgeEl}
          {(item.iconPosition === 'left' || item.iconPosition === 'top' || item.iconPosition === 'only' || !item.iconPosition) && itemIconEl}
          {item.iconPosition !== 'only' && item.imagePosition !== 'only' && (item.text || item.subtext) && (
            <span style={itemTextStyle} className="sovereign-ann-item-text leading-snug">
              {item.text && <span>{item.text}</span>}
              {item.subtext && <span className="opacity-80 ml-1.5 font-normal text-[0.92em]">{item.subtext}</span>}
            </span>
          )}
          {item.htmlMarkup && item.htmlMarkup.trim().length > 0 && item.text && (
            <span
              className={`sovereign-ann-inline-html inline-flex items-center ${item.bootstrapClasses || ''}`}
              dangerouslySetInnerHTML={{
                __html: sanitizeCustomHtml(interpolateDataPlaceholders(item.htmlMarkup, dataContext, node.dataBinding)),
              }}
            />
          )}
          {item.promoCode && (
            <button
              type="button"
              data-promo-copy={item.promoCode}
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  navigator.clipboard.writeText(item.promoCode || '').catch(() => {});
                }
                setCopiedPromo(item.id);
                if (typeof window !== 'undefined') {
                  window.setTimeout(() => setCopiedPromo(null), 1800);
                }
              }}
              title="Click to copy promo code"
              className="px-2 py-0.5 rounded border border-dashed border-current/60 bg-black/15 hover:bg-black/25 font-mono text-[11px] font-bold tracking-wider cursor-pointer inline-flex items-center gap-1 transition-colors"
            >
              <span>{copiedPromo === item.id ? 'COPIED ✓' : item.promoCode}</span>
            </button>
          )}
          {cd && (
            <span
              data-ann-countdown={item.countdownTarget || ''}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/20 font-mono text-[11px] font-bold tabular-nums"
            >
              {item.countdownLabel && <span className="font-sans font-semibold opacity-90 mr-0.5">{item.countdownLabel}</span>}
              <span>{cd.days}d</span>:<span>{cd.hours}h</span>:<span>{cd.mins}m</span>:<span>{cd.secs}s</span>
            </span>
          )}
          {item.iconPosition === 'right' && itemIconEl}
          {item.imagePosition === 'right' && itemImgEl}
          {item.ctaText && (
            <a
              href={itemLink || '#'}
              style={{
                ...ctaInlineStyle,
                ...(item.ctaBgColor ? { backgroundColor: item.ctaBgColor } : {}),
                ...(item.ctaTextColor ? { color: item.ctaTextColor } : {}),
              }}
              className={getCtaClass(item.ctaStyle)}
            >
              {item.ctaText} →
            </a>
          )}
        </div>
      );
    };

    const childBlocksEl =
      Array.isArray(node.children) && node.children.length > 0 && renderChild ? (
        <div className="sovereign-ann-children inline-flex items-center gap-2 flex-wrap">
          {node.children.map((child: any) => renderChild(child))}
        </div>
      ) : null;

    const dismissPersistence = node.props.dismissPersistence || 'session';
    useSafeEffect(() => {
      if (interactive || typeof window === 'undefined') return;
      try {
        const key = `sovereign_ann_dismissed_${node.id}`;
        const val = dismissPersistence === 'persistent'
          ? window.localStorage.getItem(key)
          : window.sessionStorage.getItem(key);
        if (val === '1') setDismissed(true);
      } catch {}
    }, [interactive, node.id, dismissPersistence]);

    const dismissButtonEl = closable ? (
      <button
        type="button"
        data-announcement-dismiss={node.id}
        onClick={() => {
          if (interactive) return;
          setDismissed(true);
          try {
            const key = `sovereign_ann_dismissed_${node.id}`;
            if (dismissPersistence === 'persistent') window.localStorage.setItem(key, '1');
            else window.sessionStorage.setItem(key, '1');
          } catch {}
        }}
        aria-label="Dismiss announcement"
        className="px-1.5 py-0.5 rounded text-xs opacity-75 hover:opacity-100 cursor-pointer shrink-0 z-10"
      >
        ✕
      </button>
    ) : null;

    if (scrollMode) {
      const marqueeRepeat = rawItems.length === 1 ? [0, 1, 2, 3] : [0, 1];
      return (
        <aside
          data-component-id={node.id}
          data-component-type={node.type}
          data-sovereign-id={node.id}
          data-display-mode="marquee"
          data-bar-placement={barPlacement}
          data-dismiss-persistence={dismissPersistence}
          role="region"
          aria-label="Store Announcement Ticker"
          style={barStyle}
          className={`sovereign-announcement-bar announcement-bar w-full ${barPlacement === 'floating-top' || barPlacement === 'floating-bottom' ? 'max-w-5xl mx-auto' : 'max-w-full'} ${barSizeClass} py-2 px-3 sm:px-4 overflow-hidden flex items-center justify-between gap-2 flex-wrap ${placementClasses}`}
        >
          <div className="sovereign-ticker-viewport w-full max-w-full min-w-0 overflow-hidden whitespace-nowrap flex items-center gap-2 px-2" style={innerMaxWidth ? { maxWidth: innerMaxWidth, margin: '0 auto' } : undefined}>
            {renderPinnedMedia('left')}
            <div className="flex-1 min-w-0 overflow-hidden whitespace-nowrap">
              <div
                className={`sovereign-ticker-track inline-flex items-center gap-6 whitespace-nowrap ${
                  pauseOnHover ? 'pause-on-hover hover:[animation-play-state:paused]' : ''
                }`}
                style={{
                  animation: `sovereign-marquee ${scrollSpeed}s linear infinite`,
                  animationDirection: direction === 'right' ? 'reverse' : 'normal',
                }}
              >
                {marqueeRepeat.map((rep) =>
                  rawItems.map((it, iIdx) => (
                    <div key={`${rep}_${iIdx}`} className="inline-flex items-center gap-4">
                      {renderAnnouncementItem(it, `${rep}_${iIdx}`)}
                      {separatorChar && <span className="opacity-45 text-xs select-none">{separatorChar}</span>}
                    </div>
                  ))
                )}
                {childBlocksEl}
              </div>
            </div>
            {renderPinnedMedia('right')}
            {dismissButtonEl && (
              <div className="shrink-0 pl-1 flex items-center">
                {dismissButtonEl}
              </div>
            )}
          </div>
        </aside>
      );
    }

    if (displayMode === 'rotator') {
      const safeIndex = rawItems.length > 0 ? activeSlide % rawItems.length : 0;
      const currentItem = rawItems[safeIndex] || rawItems[0];
      return (
        <aside
          data-component-id={node.id}
          data-component-type={node.type}
          data-sovereign-id={node.id}
          data-display-mode="rotator"
          data-bar-placement={barPlacement}
          data-dismiss-persistence={dismissPersistence}
          data-announcement-rotator={node.id}
          data-rotator-interval={rotatorInterval}
          role="region"
          aria-label="Store Announcement Slider"
          style={barStyle}
          className={`sovereign-announcement-bar announcement-bar w-full ${barPlacement === 'floating-top' || barPlacement === 'floating-bottom' ? 'max-w-5xl mx-auto' : 'max-w-full'} ${barSizeClass} py-2 px-3 sm:px-4 transition-colors flex-wrap ${placementClasses}`}
        >
          <div
            className="w-full mx-auto flex items-center justify-between gap-3"
            style={innerMaxWidth ? { maxWidth: innerMaxWidth } : undefined}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              {renderPinnedMedia('left')}
              {showArrows && rawItems.length > 1 && (
                <button
                  type="button"
                  data-ann-prev={node.id}
                  onClick={() => setActiveSlide((prev) => (prev - 1 + rawItems.length) % rawItems.length)}
                  aria-label="Previous announcement"
                  className="px-1.5 py-0.5 rounded hover:bg-black/15 text-xs font-bold cursor-pointer shrink-0"
                >
                  ‹
                </button>
              )}
            </div>
            <div className="flex-1 flex items-center justify-center gap-3 min-w-0 flex-wrap" data-ann-slides={node.id}>
              {rawItems.map((it, idx) => (
                <div
                  key={`${it.id}_${idx}`}
                  data-ann-slide-index={idx}
                  className={idx === safeIndex ? 'inline-flex items-center justify-center gap-2 flex-wrap' : 'hidden'}
                >
                  {renderAnnouncementItem(it, `rot_${idx}`)}
                </div>
              ))}
              {childBlocksEl}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {showArrows && rawItems.length > 1 && (
                <button
                  type="button"
                  data-ann-next={node.id}
                  onClick={() => setActiveSlide((prev) => (prev + 1) % rawItems.length)}
                  aria-label="Next announcement"
                  className="px-1.5 py-0.5 rounded hover:bg-black/15 text-xs font-bold cursor-pointer shrink-0"
                >
                  ›
                </button>
              )}
              {renderPinnedMedia('right')}
              {dismissButtonEl}
            </div>
          </div>
        </aside>
      );
    }

    if (displayMode === 'split') {
      const leftItems = rawItems.filter((it) => it.slot === 'left');
      const rightItems = rawItems.filter((it) => it.slot === 'right');
      const centerItems = rawItems.filter((it) => it.slot !== 'left' && it.slot !== 'right');
      return (
        <aside
          data-component-id={node.id}
          data-component-type={node.type}
          data-sovereign-id={node.id}
          data-display-mode="split"
          data-bar-placement={barPlacement}
          data-dismiss-persistence={dismissPersistence}
          role="region"
          aria-label="Store Announcement Split Bar"
          style={barStyle}
          className={`sovereign-announcement-bar announcement-bar w-full ${barPlacement === 'floating-top' || barPlacement === 'floating-bottom' ? 'max-w-5xl mx-auto' : 'max-w-full'} ${barSizeClass} py-2 px-3 sm:px-4 transition-colors flex-wrap ${placementClasses}`}
        >
          <div
            className="w-full mx-auto grid grid-cols-1 md:grid-cols-3 items-center gap-2 sm:gap-4"
            style={innerMaxWidth ? { maxWidth: innerMaxWidth } : undefined}
          >
            <div className="flex items-center justify-start gap-2.5 flex-wrap">
              {renderPinnedMedia('left')}
              {leftItems.map((it, idx) => renderAnnouncementItem(it, `left_${idx}`))}
            </div>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {centerItems.map((it, idx) => renderAnnouncementItem(it, `ctr_${idx}`))}
              {childBlocksEl}
            </div>
            <div className="flex items-center justify-end gap-2.5 flex-wrap">
              {rightItems.map((it, idx) => renderAnnouncementItem(it, `right_${idx}`))}
              {renderPinnedMedia('right')}
              {dismissButtonEl}
            </div>
          </div>
        </aside>
      );
    }

    const isStacked = displayMode === 'stacked';
    return (
      <aside
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-display-mode={displayMode}
        data-bar-placement={barPlacement}
        data-dismiss-persistence={dismissPersistence}
        role="region"
        aria-label="Store Announcement"
        style={barStyle}
        className={`sovereign-announcement-bar announcement-bar w-full ${barPlacement === 'floating-top' || barPlacement === 'floating-bottom' ? 'max-w-5xl mx-auto' : 'max-w-full'} ${barSizeClass} py-2 px-3 sm:px-4 transition-colors flex-wrap ${placementClasses}`}
      >
        <div
          className={`w-full mx-auto flex ${
            isStacked
              ? 'flex-col items-center justify-center gap-1.5'
              : `items-center ${staticAlignClasses} gap-3 sm:gap-4 flex-wrap`
          }`}
          style={innerMaxWidth ? { maxWidth: innerMaxWidth } : undefined}
        >
          {renderPinnedMedia('left')}
          {rawItems.map((it, idx) => (
            <React.Fragment key={`${it.id}_row_${idx}`}>
              {idx > 0 && !isStacked && separatorChar && (
                <span className="opacity-40 text-xs select-none hidden sm:inline">{separatorChar}</span>
              )}
              {renderAnnouncementItem(it, `row_${idx}`)}
            </React.Fragment>
          ))}
          {childBlocksEl}
          {renderPinnedMedia('right')}
          {dismissButtonEl}
        </div>
      </aside>
    );
  },
  exportTemplate: (node) => {
    const items = normalizeAnnouncementItems(node);
    const displayMode =
      node.props.displayMode ||
      (node.props.scrollMode === false || node.props.scrollMode === 'false' ? 'row' : 'marquee');
    const scrollMode = displayMode === 'marquee';
    const speed = node.props.scrollSpeed || 20;
    const pauseClass = node.props.pauseOnHover !== false ? 'pause-on-hover' : '';
    const dir = node.props.direction === 'right' ? 'reverse' : 'normal';
    const separatorChar = formatAnnouncementSeparator(node.props.separatorStyle);
    const barPlacement = node.props.barPlacement || 'static';
    const dismissPersistence = node.props.dismissPersistence || 'session';
    const cssObj = convertStylesToCss(node.styles);
    const bgHex = String((node.styles as any)?.backgroundColor || '#10B981').trim();
    const isDarkHex = /^#[0-9a-f]{6}$/i.test(bgHex)
      ? (0.299 * parseInt(bgHex.slice(1, 3), 16) + 0.587 * parseInt(bgHex.slice(3, 5), 16) + 0.114 * parseInt(bgHex.slice(5, 7), 16)) < 145
      : false;
    const autoText = (node.styles as any)?.color || (isDarkHex ? '#F8FAFC' : '#090D16');
    const styleStr = Object.entries({
      backgroundColor: '#10B981',
      color: autoText,
      ...(node.props.barHeight && node.props.barHeight !== 'auto' ? { minHeight: node.props.barHeight } : {}),
      ...cssObj,
      ...(barPlacement !== 'floating-top' && barPlacement !== 'floating-bottom'
        ? { width: '100%', maxWidth: '100%', marginLeft: '0', marginRight: '0' }
        : {}),
    })
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');

    const pinStatic = node.props.pinMediaStatic !== false;
    const staticImgPos = node.props.imagePosition === 'right' ? 'right' : 'left';
    const staticIconPos = node.props.iconPosition === 'right' ? 'right' : 'left';
    const leadImgUrl = pinStatic && node.props.imageUrl ? node.props.imageUrl : '';
    const leadIconName = pinStatic && node.props.icon ? node.props.icon : '';
    const renderExportStaticSide = (side: 'left' | 'right') => {
      const imgPart = leadImgUrl && staticImgPos === side
        ? `<img src="${leadImgUrl}" alt="${node.props.imageAlt || ''}" style="width:${node.props.imageWidth || '28px'};height:${node.props.imageHeight || '28px'};max-width:160px;max-height:44px;object-fit:${node.props.imageFit || 'contain'};" class="shrink-0 ${getAnnouncementImageRadiusClass(node.props.imageShape)}" />`
        : '';
      const iconPart = leadIconName && staticIconPos === side
        ? renderSymbolHtml(leadIconName, 'campaign')
        : '';
      if (!imgPart && !iconPart) return '';
      return `<span data-ann-static-media="${side}" class="inline-flex items-center gap-2 shrink-0">${imgPart}${iconPart}</span>`;
    };
    const leftStaticHtml = renderExportStaticSide('left');
    const rightStaticHtml = renderExportStaticSide('right');

    const itemHtmlList = items.map((it) => {
      if (it.kind === 'html' || (it.htmlMarkup && !it.text)) {
        const cleanHtml = sanitizeCustomHtml(it.htmlMarkup || '');
        const cta = it.ctaText ? ` <a href="${formatStoreLink(it.linkUrl || '#')}" class="underline font-bold">${it.ctaText} →</a>` : '';
        return `<span class="sovereign-ann-html-item inline-flex items-center gap-2">${cleanHtml}${cta}</span>`;
      }
      const skipPinnedImg = Boolean(leadImgUrl && it.imageUrl === leadImgUrl && (!Array.isArray(node.props.items) || node.props.items.length === 0));
      const img = it.imageUrl && !skipPinnedImg
        ? `<img src="${it.imageUrl}" alt="${it.imageAlt || ''}" style="width:${it.imageWidth || '28px'};height:${it.imageHeight || '28px'};max-width:160px;max-height:44px;object-fit:${it.imageFit || 'contain'};" class="rounded shrink-0" />`
        : '';
      const badge = it.badgeText
        ? `<span class="px-2 py-0.5 rounded-full bg-black/20 text-[11px] font-bold uppercase tracking-wider">${it.badgeText}</span>`
        : '';
      const promo = it.promoCode
        ? ` <span data-promo-copy="${it.promoCode}" class="px-2 py-0.5 rounded border border-dashed font-mono text-[11px] font-bold cursor-pointer">${it.promoCode}</span>`
        : '';
      const cta = it.ctaText
        ? ` <a href="${formatStoreLink(it.linkUrl || '#')}" class="underline font-bold">${it.ctaText} →</a>`
        : '';
      return `<span class="inline-flex items-center gap-2">${img}${badge}<span>${it.text || ''}</span>${promo}${cta}</span>`;
    });

    const dismissBtnHtml = node.props.closable
      ? `<button type="button" data-announcement-dismiss="true" aria-label="Dismiss announcement" class="ml-2 p-1 rounded-full hover:bg-black/15 transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center"><span class="material-symbols-outlined text-sm leading-none">close</span></button>`
      : '';

    const widthCls = barPlacement === 'floating-top' || barPlacement === 'floating-bottom' ? 'w-[calc(100%-24px)] max-w-5xl mx-auto' : 'w-full max-w-full';
    if (scrollMode) {
      const marqueeItems = itemHtmlList.length === 1 ? [itemHtmlList[0], itemHtmlList[0], itemHtmlList[0], itemHtmlList[0]] : [...itemHtmlList, ...itemHtmlList];
      const inner = marqueeItems
        .map((h) => `${h}${separatorChar ? ` <span class="opacity-40">${separatorChar}</span>` : ''}`)
        .join(' ');
      return `<aside role="banner" data-component-id="${node.id}" data-display-mode="marquee" data-bar-placement="${barPlacement}" data-dismiss-persistence="${dismissPersistence}" class="sovereign-announcement-bar announcement-bar ${widthCls} py-2 px-3 sm:px-4 text-sm font-semibold overflow-hidden flex items-center justify-between gap-2 flex-wrap" style="${styleStr}">
        ${leftStaticHtml}
        <div class="sovereign-ticker-viewport flex-1 min-w-0 overflow-hidden">
          <div class="sovereign-ticker-track ${pauseClass}" style="animation-duration:${speed}s;animation-direction:${dir};">
            ${inner} ${inner}
          </div>
        </div>
        ${rightStaticHtml}
        ${dismissBtnHtml}
      </aside>`;
    }

    if (displayMode === 'rotator') {
      const intervalSec = Number(node.props.rotatorInterval) || 4;
      const slidesHtml = itemHtmlList
        .map((h, idx) => `<div data-ann-slide-index="${idx}" class="${idx === 0 ? 'inline-flex' : 'hidden'} items-center justify-center gap-2 text-center">${h}</div>`)
        .join('');
      const prevBtn = node.props.showArrows !== false && itemHtmlList.length > 1
        ? `<button type="button" data-ann-prev="true" aria-label="Previous announcement" class="p-1 rounded hover:bg-black/15 cursor-pointer shrink-0 inline-flex items-center"><span class="material-symbols-outlined text-sm">chevron_left</span></button>`
        : '';
      const nextBtn = node.props.showArrows !== false && itemHtmlList.length > 1
        ? `<button type="button" data-ann-next="true" aria-label="Next announcement" class="p-1 rounded hover:bg-black/15 cursor-pointer shrink-0 inline-flex items-center"><span class="material-symbols-outlined text-sm">chevron_right</span></button>`
        : '';
      return `<aside role="banner" data-component-id="${node.id}" data-display-mode="rotator" data-announcement-rotator="true" data-rotator-interval="${intervalSec}" data-bar-placement="${barPlacement}" data-dismiss-persistence="${dismissPersistence}" class="sovereign-announcement-bar announcement-bar ${widthCls} py-2 px-3 sm:px-4 text-sm font-semibold flex items-center justify-center gap-3 flex-wrap" style="${styleStr}">${prevBtn}<div class="flex-1 flex items-center justify-center min-w-0">${slidesHtml}</div>${nextBtn}${dismissBtnHtml}</aside>`;
    }

    if (displayMode === 'stacked') {
      return `<aside role="banner" data-component-id="${node.id}" data-display-mode="stacked" data-bar-placement="${barPlacement}" data-dismiss-persistence="${dismissPersistence}" class="sovereign-announcement-bar announcement-bar ${widthCls} py-2 px-3 sm:px-4 text-sm font-semibold flex flex-col items-center justify-center gap-1.5 flex-wrap" style="${styleStr}">${itemHtmlList.join('')}${dismissBtnHtml}</aside>`;
    }

    return `<aside role="banner" data-component-id="${node.id}" data-display-mode="${displayMode}" data-bar-placement="${barPlacement}" data-dismiss-persistence="${dismissPersistence}" class="sovereign-announcement-bar announcement-bar ${widthCls} py-2 px-3 sm:px-4 text-center text-sm font-semibold flex items-center ${displayMode === 'split' ? 'justify-between' : 'justify-center'} gap-4 flex-wrap" style="${styleStr}">${itemHtmlList.join(separatorChar ? ` <span class="opacity-40">${separatorChar}</span> ` : ' ')}${dismissBtnHtml}</aside>`;
  },
};

// ==============================================================================
// 2. HEADER
// ==============================================================================
const HeaderRenderer: React.FC<{
  node: any;
  dataContext?: any;
  interactive?: boolean;
  selectedComponentId?: string | null;
  onSelectComponent?: (id: string) => void;
  activeViewport?: 'desktop' | 'tablet' | 'mobile' | 'laptop';
}> = ({ node, dataContext, interactive, selectedComponentId, onSelectComponent, activeViewport }) => {
  // Safe retrieval for SSR and static compilation (prevents useRef/useSyncExternalStore hook failures in renderToStaticMarkup)
  const isClient = typeof window !== 'undefined';
  const [hasMounted, setHasMounted] = useSafeState(false);
  const [buyerUser, setBuyerUser] = useSafeState<any>(() => (isClient ? useBuyerAuthStore.getState().user : null));
  const [isAuth, setIsAuth] = useSafeState<boolean>(() => (isClient ? useBuyerAuthStore.getState().isAuthenticated : false));
  const [liveCartCount, setLiveCartCount] = useSafeState<number>(() =>
    isClient ? usePreviewCommerceStore.getState().cart.reduce((s, c) => s + (c.quantity || 1), 0) : 0
  );
  const [liveWishlistCount, setLiveWishlistCount] = useSafeState<number>(() =>
    isClient ? usePreviewCommerceStore.getState().wishlist.length : 0
  );

  if (isClient && typeof React.useEffect === 'function') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      setHasMounted(true);
      const unsubAuth = useBuyerAuthStore.subscribe((st) => {
        setBuyerUser(st.user);
        setIsAuth(st.isAuthenticated);
      });
      const unsubCommerce = usePreviewCommerceStore.subscribe((st) => {
        setLiveCartCount(st.cart.reduce((s, c) => s + (c.quantity || 1), 0));
        setLiveWishlistCount(st.wishlist.length);
      });
      return () => {
        unsubAuth();
        unsubCommerce();
      };
    }, [setBuyerUser, setHasMounted, setIsAuth, setLiveCartCount, setLiveWishlistCount]);
  }

  const openAuthModal = (tab?: any) => {
    if (typeof window !== 'undefined') {
      useBuyerAuthStore.getState().openAuthModal(tab);
    }
  };

  // On-canvas interactive sub-element editor state (safe for SSR/publish)
  const [editingItem, setEditingItem] = useSafeState<'search' | 'signin' | 'cart' | 'wishlist' | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useSafeState(false);

  if (isClient && typeof React.useEffect === 'function') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (!interactive || (selectedComponentId && selectedComponentId !== node.id)) {
        setEditingItem(null);
      }
    }, [node.id, selectedComponentId, interactive, setEditingItem]);

    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (!isMobileMenuOpen) return;
      const handleOutsidePress = (e: Event) => {
        const target = e.target as HTMLElement | null;
        if (!target || typeof target.closest !== 'function') return;
        if (target.closest('.sovereign-mobile-drawer') || target.closest('.mobile-menu-btn')) {
          return;
        }
        setIsMobileMenuOpen(false);
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsMobileMenuOpen(false);
      };
      document.addEventListener('pointerdown', handleOutsidePress, true);
      document.addEventListener('mousedown', handleOutsidePress, true);
      document.addEventListener('click', handleOutsidePress, true);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('pointerdown', handleOutsidePress, true);
        document.removeEventListener('mousedown', handleOutsidePress, true);
        document.removeEventListener('click', handleOutsidePress, true);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isMobileMenuOpen, setIsMobileMenuOpen]);
  }

  // Viewport mode resolution (supports on-canvas builder simulation + published storefront)
  const isMobile = activeViewport === 'mobile';
  const isTablet = activeViewport === 'tablet';
  const isLaptop = (activeViewport as string) === 'laptop';
  const isDesktop = activeViewport === 'desktop' || isLaptop;
  const isExplicitViewport = Boolean(activeViewport);

  const mobileMenuBtnDisplayClass = isExplicitViewport
    ? (isMobile || isTablet ? 'flex' : 'hidden')
    : 'lg:hidden flex';

  const desktopNavDisplayClass = isExplicitViewport
    ? (isDesktop ? 'flex' : 'hidden')
    : 'hidden lg:flex';

  const topSearchDisplayClass = isExplicitViewport
    ? (isMobile ? 'hidden' : isTablet ? 'flex w-28 sm:w-36' : isLaptop ? 'flex w-36' : 'flex w-32 md:w-40 lg:w-48')
    : 'hidden md:flex w-32 md:w-40 lg:w-48';

  const mobileSearchRowClass = isExplicitViewport
    ? (isMobile ? 'flex' : 'hidden')
    : 'flex md:hidden';

  const iconShape = node.props.iconShape || 'pill';

  const actionLabelClass =
    iconShape === 'circle' || iconShape === 'simple'
      ? 'sr-only'
      : isExplicitViewport
        ? (isDesktop && !isLaptop ? 'inline' : 'sr-only')
        : 'hidden xl:inline';

  const updateProps = (patch: Record<string, any>) => {
    if (isClient) {
      const bState = useBuilderStore.getState();
      bState.updateComponentProps(bState.currentPageId, node.id, patch);
    }
  };

  const updateStyles = (patch: Record<string, any>) => {
    if (isClient) {
      const bState = useBuilderStore.getState();
      bState.updateComponentStyles(bState.currentPageId, node.id, patch);
    }
  };

  const openIconPicker = (field: string, current?: string) => {
    if (isClient) {
      const eState = useEditorStore.getState();
      eState.openIconGalleryModal((picked) => {
        updateProps({ [field]: picked });
      }, current);
    }
  };

  const bound = bindHeader(dataContext?.settings);
  const liveStoreName = String(dataContext?.settings?.storeName || dataContext?.store?.name || bound.storeName || '').trim();
  const rawPropLogoText = String(node.props.logoText || '').trim();
  const isPropPlaceholder =
    !rawPropLogoText ||
    (/^(artisancrafts|artisan crafts|sovereign store|my store)$/i.test(rawPropLogoText) &&
      Boolean(liveStoreName) &&
      !/artisancrafts/i.test(liveStoreName));
  const brandName =
    node.dataBinding?.source === 'settings'
      ? (liveStoreName || rawPropLogoText || 'Online Store')
      : (isPropPlaceholder ? (liveStoreName || rawPropLogoText || 'Online Store') : rawPropLogoText);
  const blueprintStoreLogo = hasMounted
    ? useBuilderStore.getState().blueprint?.store?.logoUrl
    : undefined;
  const logoUrl =
    node.props.logoUrl ||
    dataContext?.settings?.logoUrl ||
    dataContext?.store?.logoUrl ||
    blueprintStoreLogo ||
    bound.logoUrl;
  const logoHeight = node.props.logoHeight || 32;

  const showUserAccount = node.props.showUserAccount !== false;
  const showWishlist = node.props.showWishlist !== false;
  const rawMenuLinks = node.props.menuLinks || [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Story', href: '/about' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Contact', href: '/contact' },
  ];
  const links = showWishlist
    ? rawMenuLinks.filter((l: any) => {
        const lbl = String(l?.label || '').trim().toLowerCase();
        const hr = String(l?.href || '').trim().toLowerCase();
        return lbl !== 'wishlist' && hr !== '/wishlist' && hr !== 'wishlist.html' && !hr.endsWith('#wishlist');
      })
    : rawMenuLinks;
  const showCart = node.props.showCart !== false;
  const showSearch = node.props.showSearch !== false;
  const searchTransparent = node.props.searchTransparent !== false; // DEFAULT TRUE -> 100% transparent internal box!
  const searchIcon = node.props.searchIcon || 'search';
  const searchPlaceholder = node.props.searchPlaceholder || 'Search creations...';
  const signInIcon = node.props.signInIcon || 'person';
  const signInLabel = node.props.signInLabel || 'Sign In';
  const cartIcon = node.props.cartIcon || 'shopping_cart';
  const cartLabel = node.props.cartLabel || 'Cart';
  const wishlistIcon = node.props.wishlistIcon || 'favorite';
  const wishlistLabel = node.props.wishlistLabel || 'Wishlist';

  const iconStyle = node.props.iconStyle || 'outline';
  const menuAnimation = node.props.menuAnimation || 'hover-lift';
  const animClass =
    menuAnimation === 'hover-lift'
      ? 'menu-anim-hover-lift'
      : menuAnimation === 'hover-glow'
        ? 'menu-anim-hover-glow'
        : menuAnimation === 'underline-slide'
          ? 'menu-anim-underline-slide'
          : menuAnimation === 'pulse'
            ? 'menu-anim-pulse'
            : menuAnimation === 'bounce-sm'
              ? 'menu-anim-bounce-sm'
              : menuAnimation === 'magnetic-scale'
                ? 'menu-anim-magnetic-scale'
                : 'menu-anim-none';
  const customStyles = convertStylesToCss(node.styles);

  const navLayout = node.props.navLayout || 'left-inline';
  const logoPosition = node.props.logoPosition || 'left';
  const actionsPosition = node.props.actionsPosition || 'right';
  const actionsOrderList = String(node.props.actionsOrder || 'search-signin-wishlist-cart').split('-');
  const getActionOrder = (key: string) => {
    const idx = actionsOrderList.indexOf(key);
    return idx === -1 ? 9 : idx + 1;
  };
  const headerCtaText = node.props.headerCtaText || '';
  const headerCtaUrl = formatStoreLink(node.props.headerCtaUrl || '/shop');
  const navColor =
    node.styles?.navLinkColor ||
    (node.styles as any)?.linkColor ||
    node.styles?.textColor ||
    node.styles?.color ||
    '#CBD5E1';
  const navHoverColor =
    node.styles?.navHoverColor ||
    node.styles?.hoverColor ||
    node.styles?.accentColor ||
    '#10B981';
  const rawNavFontSize = node.styles?.navFontSize || node.styles?.fontSize;
  const navFontSize = rawNavFontSize
    ? (/^\d+(\.\d+)?$/.test(String(rawNavFontSize).trim()) ? `${String(rawNavFontSize).trim()}px` : String(rawNavFontSize).trim())
    : '13px';
  const navTextTransform = (
    node.styles?.navTextTransform && node.styles.navTextTransform !== 'none'
      ? node.styles.navTextTransform
      : node.styles?.textTransform || 'none'
  ) as any;
  const navFontWeight = node.styles?.navFontWeight || node.styles?.fontWeight || '500';
  const navGap = node.styles?.navGap || node.styles?.gap || '24px';
  const navActiveColor = node.styles?.navActiveColor || node.styles?.accentColor || '#10B981';
  const navActiveStyle = node.styles?.navActiveStyle || 'underline';
  const headerBackdrop = node.styles?.headerBackdrop || 'glass-blur';
  const headerBorderColor = node.styles?.headerBorderColor || node.styles?.borderColor;
  const headerShadow =
    node.styles?.headerShadow && node.styles.headerShadow !== 'none'
      ? node.styles.headerShadow
      : node.styles?.boxShadow;

  const dropdownBgColor = node.styles?.dropdownBgColor || undefined;
  const dropdownTextColor = node.styles?.dropdownTextColor || undefined;
  const dropdownHoverBg = node.styles?.dropdownHoverBg || undefined;
  const dropdownBorderColor = node.styles?.dropdownBorderColor || undefined;
  const dropdownRadius = node.styles?.dropdownRadius || '14px';
  const dropdownWidth = node.styles?.dropdownWidth || '240px';
  const dropdownPadding = node.styles?.dropdownPadding || '8px';
  const dropdownAlign = node.styles?.dropdownAlign || 'left';
  const dropdownAnimation = node.styles?.dropdownAnimation || 'fade-down';

  const drawerPosition = node.styles?.drawerPosition || 'left';
  const drawerWidth = node.styles?.drawerWidth || '300px';
  const drawerBgColor = node.styles?.drawerBgColor || undefined;
  const drawerTextColor = node.styles?.drawerTextColor || undefined;
  const drawerHoverBg = node.styles?.drawerHoverBg || undefined;
  const drawerBorderColor = node.styles?.drawerBorderColor || undefined;
  const drawerOverlayColor = node.styles?.drawerOverlayColor || undefined;
  const drawerPadding = node.styles?.drawerPadding || undefined;
  const drawerAnimation = node.styles?.drawerAnimation || 'slide';

  const popMenuPosition = node.styles?.popMenuPosition || 'auto';
  const popMenuWidth = node.styles?.popMenuWidth || '256px';
  const popMenuBgColor = node.styles?.popMenuBgColor || undefined;
  const popMenuTextColor = node.styles?.popMenuTextColor || undefined;
  const popMenuBorderColor = node.styles?.popMenuBorderColor || undefined;
  const popMenuRadius = node.styles?.popMenuRadius || '16px';
  const popMenuAnimation = node.styles?.popMenuAnimation || 'fade-scale';

  const brandColor =
    (node.styles as any)?.h1Color ||
    node.styles?.headingColor ||
    node.styles?.color ||
    undefined;
  const headerCtaBg = node.styles?.ctaBgColor || node.styles?.accentColor || '#10B981';
  const headerCtaFg = node.styles?.ctaTextColor || '#020617';
  const actionBtnBg = (node.styles as any)?.actionBtnBgColor || undefined;
  const actionBtnFg = (node.styles as any)?.actionBtnTextColor || undefined;
  const actionBtnBorder = (node.styles as any)?.actionBtnBorderColor || undefined;
  const actionBtnHoverBg = (node.styles as any)?.actionBtnHoverBgColor || undefined;
  const actionBtnHoverFg = (node.styles as any)?.actionBtnHoverTextColor || undefined;
  const searchBoxBg = (node.styles as any)?.searchBgColor || undefined;
  const searchBoxFg = (node.styles as any)?.searchTextColor || undefined;
  const searchBoxBorder = (node.styles as any)?.searchBorderColor || undefined;
  const badgeBgColor = node.styles?.badgeBgColor || undefined;
  const badgeFgColor = node.styles?.badgeColor || undefined;

  const actionBtnInlineStyle: React.CSSProperties | undefined =
    actionBtnBg || actionBtnFg || actionBtnBorder
      ? {
          ...(actionBtnBg ? { backgroundColor: actionBtnBg } : {}),
          ...(actionBtnFg ? { color: actionBtnFg } : {}),
          ...(actionBtnBorder ? { borderColor: actionBtnBorder } : {}),
        }
      : undefined;

  const searchBoxInlineStyle: React.CSSProperties | undefined =
    searchBoxBg || searchBoxFg || searchBoxBorder
      ? {
          ...(searchBoxBg ? { backgroundColor: searchBoxBg } : {}),
          ...(searchBoxFg ? { color: searchBoxFg } : {}),
          ...(searchBoxBorder ? { borderColor: searchBoxBorder } : {}),
        }
      : undefined;

  const countBadgeInlineStyle: React.CSSProperties | undefined =
    badgeBgColor || badgeFgColor
      ? {
          ...(badgeBgColor ? { backgroundColor: badgeBgColor } : {}),
          ...(badgeFgColor ? { color: badgeFgColor } : {}),
        }
      : undefined;

  const isDefaultThemeSurfaceBg =
    !customStyles.backgroundColor ||
    customStyles.backgroundColor === 'var(--color-surface, #0F172A)';
  const explicitCustomBg =
    customStyles.background ||
    (customStyles.backgroundColor &&
    customStyles.backgroundColor !== 'transparent' &&
    !(headerBackdrop === 'transparent' && isDefaultThemeSurfaceBg)
      ? customStyles.backgroundColor
      : undefined);
  const resolvedBackdropStyle: React.CSSProperties =
    customStyles.backgroundColor === 'transparent' || (headerBackdrop === 'transparent' && !explicitCustomBg)
      ? { backgroundColor: 'transparent', backdropFilter: 'none' }
      : customStyles.background
        ? {}
        : explicitCustomBg
          ? { backgroundColor: String(explicitCustomBg), ...(headerBackdrop === 'solid' ? { backdropFilter: 'none' } : {}) }
          : headerBackdrop === 'solid'
            ? { backdropFilter: 'none' }
            : {};

  const headerDynamicStyle: React.CSSProperties = {
    ...customStyles,
    ...resolvedBackdropStyle,
    ...(isMobileMenuOpen
      ? {
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          transform: 'none',
          filter: 'none',
        }
      : {}),
    ['--nav-hover-color' as any]: navHoverColor,
    ['--nav-active-color' as any]: navActiveColor,
    ['--link-color' as any]: navColor,
    ...(dropdownBgColor ? { ['--dropdown-bg' as any]: dropdownBgColor } : {}),
    ...(dropdownTextColor ? { ['--dropdown-color' as any]: dropdownTextColor } : {}),
    ...(dropdownHoverBg ? { ['--dropdown-hover-bg' as any]: dropdownHoverBg } : {}),
    ...(dropdownBorderColor ? { ['--dropdown-border' as any]: dropdownBorderColor } : {}),
    ...(drawerHoverBg ? { ['--drawer-hover-bg' as any]: drawerHoverBg } : {}),
    ...(drawerOverlayColor ? { ['--drawer-overlay' as any]: drawerOverlayColor } : {}),
    ...(actionBtnBg ? { ['--action-btn-bg' as any]: actionBtnBg } : {}),
    ...(actionBtnFg ? { ['--action-btn-color' as any]: actionBtnFg } : {}),
    ...(actionBtnBorder ? { ['--action-btn-border' as any]: actionBtnBorder } : {}),
    ...(actionBtnHoverBg ? { ['--action-btn-hover-bg' as any]: actionBtnHoverBg } : {}),
    ...(actionBtnHoverFg ? { ['--action-btn-hover-color' as any]: actionBtnHoverFg } : {}),
    ...(headerBorderColor ? { borderBottomColor: headerBorderColor } : {}),
    ...(headerShadow && headerShadow !== 'none' ? { boxShadow: headerShadow } : {}),
  };

  // Dynamic icon button classes based on seller's chosen shape and style
  const shapeClass =
    iconShape === 'simple'
      ? 'w-8 h-8 sm:w-9 sm:h-9 p-0 justify-center rounded-full bg-transparent border-transparent shadow-none'
      : iconShape === 'circle'
        ? 'w-8 h-8 sm:w-9 sm:h-9 p-0 justify-center rounded-full'
        : iconShape === 'rounded'
          ? 'rounded-xl px-2 sm:px-3 py-1 sm:py-1.5'
          : iconShape === 'square'
            ? 'rounded-md px-2 sm:px-3 py-1 sm:py-1.5'
            : 'rounded-full px-2 sm:px-3 py-1 sm:py-1.5';

  const getStyleClass = (isAccent?: boolean) => {
    if (iconShape === 'simple') {
      return isAccent
        ? 'bg-transparent hover:bg-emerald-500/10 text-emerald-400 border-transparent'
        : 'bg-transparent hover:bg-white/10 text-slate-200 border-transparent';
    }
    if (isAccent) {
      if (iconStyle === 'solid') return 'bg-emerald-800 hover:bg-emerald-700 text-white border-transparent';
      if (iconStyle === 'glass') return 'bg-emerald-950/60 hover:bg-emerald-900/60 backdrop-blur-md text-emerald-300 border border-emerald-700/60';
      if (iconStyle === 'minimal') return 'bg-transparent hover:bg-emerald-950/40 text-emerald-400 border-transparent';
      return 'bg-emerald-950/40 hover:bg-emerald-900/40 text-emerald-300 border border-emerald-800/60';
    }
    if (iconStyle === 'solid') return 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-transparent';
    if (iconStyle === 'glass') return 'bg-slate-900/60 hover:bg-slate-800/80 backdrop-blur-md text-slate-200 border border-slate-700/60';
    if (iconStyle === 'minimal') return 'bg-transparent hover:bg-slate-800/40 text-slate-300 border-transparent';
    return 'bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/70';
  };

  const searchShapeClass =
    iconShape === 'square'
      ? 'rounded-md'
      : iconShape === 'rounded'
        ? 'rounded-xl'
        : 'rounded-full';

  const searchBgClass = searchTransparent
    ? 'bg-transparent border border-white/20 hover:border-white/35 focus-within:border-emerald-500/80 focus-within:ring-1 focus-within:ring-emerald-500/30'
    : 'bg-slate-900/80 border border-slate-700/60 focus-within:border-emerald-500/80';

  return (
    <header
      data-component-id={node.id}
      data-component-type={node.type}
      data-sovereign-id={node.id}
      data-sovereign-type={node.type}
      data-nav-layout={navLayout}
      data-header-backdrop={headerBackdrop}
      data-nav-active-style={navActiveStyle}
      data-drawer-position={drawerPosition}
      data-dropdown-animation={dropdownAnimation}
      role="banner"
      style={headerDynamicStyle}
      className={`sovereign-header sovereign-header-${node.id} ${isMobileMenuOpen ? 'mobile-drawer-open z-[9995]' : 'z-[9990]'} w-full border-b border-slate-800/80 ${
        headerBackdrop === 'transparent' ? 'bg-transparent' : headerBackdrop === 'solid' ? 'bg-slate-900' : 'bg-slate-950/85'
      } ${navLayout === 'compact-minimal' ? 'px-3 sm:px-5 py-2 sm:py-2.5' : 'px-3 sm:px-6 py-2.5 sm:py-4'
        } flex flex-col transition-all ${node.props.sticky !== false
          ? headerBackdrop === 'glass-blur' && !isMobileMenuOpen
            ? 'sticky top-0 backdrop-blur-md'
            : 'sticky top-0'
          : headerBackdrop === 'glass-blur' && !isMobileMenuOpen
            ? 'relative backdrop-blur-md'
            : 'relative'
        }`}
    >
      <style dangerouslySetInnerHTML={{ __html: `.sovereign-header-${node.id} .sovereign-desktop-nav-link:hover, .sovereign-header[data-component-id="${node.id}"] .sovereign-desktop-nav-link:hover { color: ${navHoverColor} !important; } .sovereign-header-${node.id} .sovereign-desktop-nav-link.nav-link-active { color: ${navActiveColor} !important; font-weight: 700 !important; }${actionBtnHoverBg || actionBtnHoverFg ? ` .sovereign-header-${node.id} .sovereign-action-btn:hover, .sovereign-header[data-component-id="${node.id}"] .sovereign-action-btn:hover { ${actionBtnHoverBg ? `background-color: ${actionBtnHoverBg} !important; border-color: ${actionBtnHoverBg} !important;` : ''} ${actionBtnHoverFg ? `color: ${actionBtnHoverFg} !important;` : ''} }` : ''}` }} />
      <div className="w-full flex items-center justify-between gap-2 sm:gap-4">
        <div
          className={`flex items-center gap-2 sm:gap-4 lg:gap-8 min-w-0 ${logoPosition === 'center'
            ? 'flex-1 justify-between'
            : navLayout === 'center-nav' || navLayout === 'split-center-logo'
              ? 'flex-1'
              : ''
            } ${navLayout === 'split-center-logo' && logoPosition === 'left' ? 'justify-between mr-3' : ''} ${logoPosition === 'right' ? 'flex-1' : ''
            }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMobileMenuOpen(!isMobileMenuOpen);
            }}
            style={actionBtnInlineStyle}
            className={`mobile-menu-btn ${mobileMenuBtnDisplayClass === 'flex' ? 'flex' : mobileMenuBtnDisplayClass} sovereign-action-btn items-center justify-center w-8 h-8 sm:w-9 sm:h-9 text-slate-100 hover:text-white rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 shrink-0 cursor-pointer transition-colors`}
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen ? 'true' : 'false'}
          >
            {isMobileMenuOpen ? (
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
          {logoUrl ? (
            <a
              href="index.html"
              className={`flex items-center shrink-0 min-w-0 truncate max-w-[140px] sm:max-w-xs no-underline ${logoPosition === 'center'
                ? 'order-2 mx-auto'
                : logoPosition === 'right'
                  ? 'order-last ml-auto'
                  : 'order-1'
                }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt={brandName}
                style={{ height: `${logoHeight}px` }}
                className="w-auto object-contain cursor-pointer shrink-0"
              />
            </a>
          ) : (
            <a
              href="index.html"
              style={brandColor ? { color: brandColor } : undefined}
              className={`font-heading font-bold text-[15px] sm:text-lg md:text-xl tracking-tight text-white break-words leading-tight cursor-pointer no-underline truncate max-w-[140px] sm:max-w-xs ${logoPosition === 'center'
                ? 'order-2 mx-auto'
                : logoPosition === 'right'
                  ? 'order-last ml-auto'
                  : 'order-1'
                }`}
            >
              {brandName}
            </a>
          )}
          <nav
            aria-label="Primary Navigation"
            style={{ gap: navGap }}
            className={`sovereign-desktop-nav sovereign-nav-links ${desktopNavDisplayClass} items-center min-w-0 ${logoPosition === 'center' || logoPosition === 'right'
              ? 'order-1'
              : navLayout === 'center-nav'
                ? 'order-2 mx-auto justify-center'
                : 'order-2'
              }`}
          >
            {links.map((link: any, idx: number) => {
              const hasChildren = Array.isArray(link.children) && link.children.length > 0;
              const formattedHref = formatStoreLink(link.href);
              const isActiveRoute = (() => {
                if (!hasMounted || typeof window === 'undefined') return false;
                const curPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
                const rawTarget = String(link.href || '/').split('?')[0].split('#')[0].replace(/\.html$/i, '').replace(/\/+$/, '') || '/';
                const normCur = curPath.replace(/\.html$/i, '');
                if (rawTarget === '/' || rawTarget === '/index') {
                  return normCur === '/' || normCur === '/preview' || normCur === '/preview/index';
                }
                return normCur.endsWith(rawTarget) || normCur === rawTarget;
              })();
              if (!hasChildren) {
                return (
                  <a
                    key={idx}
                    href={formattedHref}
                    target={link.target || '_self'}
                    style={{
                      color: isActiveRoute ? navActiveColor : navColor,
                      fontSize: navFontSize,
                      textTransform: navTextTransform,
                      fontWeight: isActiveRoute ? '700' : navFontWeight,
                    }}
                    className={`sovereign-desktop-nav-link ${isActiveRoute ? 'nav-link-active' : ''} inline-flex items-center gap-1.5 text-xs xl:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${animClass}`}
                  >
                    <span>{link.label}</span>
                    {link.badge && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 leading-none">
                        {link.badge}
                      </span>
                    )}
                  </a>
                );
              }
              const ddAlignCls =
                dropdownAlign === 'center'
                  ? 'left-1/2 -translate-x-1/2'
                  : dropdownAlign === 'right'
                    ? 'right-0'
                    : 'left-0';
              return (
                <div
                  key={idx}
                  className={`sovereign-nav-item relative group inline-flex items-center`}
                  data-dropdown-animation={dropdownAnimation}
                >
                  <a
                    href={formattedHref}
                    target={link.target || '_self'}
                    aria-haspopup="true"
                    aria-expanded="false"
                    style={{
                      color: isActiveRoute ? navActiveColor : navColor,
                      fontSize: navFontSize,
                      textTransform: navTextTransform,
                      fontWeight: isActiveRoute ? '700' : navFontWeight,
                    }}
                    className={`sovereign-desktop-nav-link sovereign-dropdown-trigger ${isActiveRoute ? 'nav-link-active' : ''} inline-flex items-center gap-1 text-xs xl:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${animClass}`}
                  >
                    <span>{link.label}</span>
                    {link.badge && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 leading-none">
                        {link.badge}
                      </span>
                    )}
                    <span className="material-symbols-outlined text-[14px] leading-none transition-transform duration-200 group-hover:rotate-180">expand_more</span>
                  </a>
                  <div
                    role="menu"
                    style={{
                      width: dropdownWidth,
                      padding: dropdownPadding,
                      borderRadius: dropdownRadius,
                      backgroundColor: dropdownBgColor,
                      color: dropdownTextColor,
                      borderColor: dropdownBorderColor,
                    }}
                    className={`sovereign-nav-dropdown absolute top-full ${ddAlignCls} mt-2 z-[999] border border-slate-700/80 bg-slate-900/95 backdrop-blur-xl shadow-2xl`}
                  >
                    {link.children.map((sub: any, sIdx: number) => (
                      <a
                        key={sIdx}
                        role="menuitem"
                        href={formatStoreLink(sub.href)}
                        style={dropdownTextColor ? { color: dropdownTextColor } : undefined}
                        className={`sovereign-dropdown-item flex flex-col gap-0.5 px-3 py-2 rounded-xl text-xs font-medium ${dropdownTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors no-underline`}
                      >
                        <span className="font-semibold">{sub.label}</span>
                        {sub.description && <span className="text-[10px] opacity-70">{sub.description}</span>}
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        <div
          className={`flex items-center gap-1 sm:gap-2.5 text-slate-300 shrink-0 relative flex-nowrap ${
            actionsPosition === 'left'
              ? 'order-first mr-2'
              : actionsPosition === 'center'
                ? 'order-2 mx-auto'
                : ''
          }`}
        >
          {headerCtaText && (
            <a
              href={headerCtaUrl}
              style={{ backgroundColor: headerCtaBg, color: headerCtaFg, order: 0 }}
              className={`hidden sm:inline-flex items-center px-3 py-1.5 rounded-full font-bold text-xs transition-opacity hover:opacity-90 shrink-0 ${animClass}`}
            >
              {headerCtaText}
            </a>
          )}
          {/* Search Bar with Transparent Internal Box and On-Canvas Edit */}
          {showSearch && (
            <div className="relative" style={{ order: getActionOrder('search') }}>
              <div
                onClick={(e) => {
                  if (interactive) {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectComponent?.(node.id);
                    setEditingItem(editingItem === 'search' ? null : 'search');
                  }
                }}
                style={searchBoxInlineStyle}
                className={`${topSearchDisplayClass} items-center gap-2 ${searchBgClass} ${searchShapeClass} px-3 py-1.5 text-xs text-slate-300 sovereign-header-search sovereign-search-container ${animClass} ${interactive ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400/60 group' : 'cursor-text'
                  }`}
                title={interactive ? 'Click to edit Search Box on canvas (icon, placeholder, transparency)' : undefined}
              >
                <button
                  type="button"
                  aria-label="Search store"
                  onClick={(e) => {
                    if (interactive) {
                      e.preventDefault();
                      e.stopPropagation();
                      openIconPicker('searchIcon', searchIcon);
                    }
                  }}
                  className={interactive ? 'hover:scale-125 transition-transform cursor-pointer' : ''}
                  title={interactive ? 'Click to pick Search icon from gallery' : undefined}
                >
                  {renderSymbolOrEmoji(searchIcon, 'search', 'text-sm')}
                </button>
                <label htmlFor={`header-search-${node.id}`} className="sr-only">
                  Search creations
                </label>
                <input
                  id={`header-search-${node.id}`}
                  type="search"
                  aria-label="Search creations"
                  placeholder={searchPlaceholder}
                  readOnly={interactive}
                  className={`bg-transparent border-none outline-none text-xs text-inherit placeholder:opacity-100 w-full ${interactive ? 'cursor-pointer' : 'cursor-text'}`}
                />
                {interactive && (
                  <span className="opacity-0 group-hover:opacity-100 text-[10px] text-emerald-400 font-bold transition-opacity">
                    <span className="material-symbols-outlined text-xs leading-none">edit</span>
                  </span>
                )}
              </div>

              {/* On-Canvas Search Box Micro-Editor Popover */}
              {interactive && editingItem === 'search' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full left-0 mt-2 w-72 bg-slate-950/95 backdrop-blur-xl border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl z-[9999] text-xs space-y-3 animate-in fade-in zoom-in-95"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <span className="material-symbols-outlined text-sm text-emerald-400">search</span>
                      <span>Search Box Studio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="text-slate-400 hover:text-white text-xs p-1"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  {/* Icon Picker */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Icon Symbol</span>
                      <button
                        type="button"
                        onClick={() => openIconPicker('searchIcon', searchIcon)}
                        className="text-[10px] text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">category</span>
                        <span>Gallery</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {['search', 'manage_search', 'travel_explore', 'explore', 'sell', 'auto_awesome'].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => updateProps({ searchIcon: ic })}
                          className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center transition-colors cursor-pointer ${searchIcon === ic
                            ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          title={ic}
                        >
                          <span className="material-symbols-outlined text-sm">{ic}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Placeholder Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Placeholder Text</label>
                    <input
                      type="text"
                      value={searchPlaceholder}
                      onChange={(e) => updateProps({ searchPlaceholder: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                      placeholder="Search creations..."
                    />
                  </div>

                  {/* Transparent Box (No Fill) Toggle */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-200 block">Transparent Box</span>
                      <span className="text-[9px] text-slate-400">No background fill</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateProps({ searchTransparent: !searchTransparent })}
                      className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${searchTransparent
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                    >
                      {searchTransparent ? '✓ Transparent' : 'Filled Box'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Customer Auth / Sign In Button with Pop Menu & On-Canvas Edit */}
          {showUserAccount && (
            <div className="relative header-auth-container" id="header-auth-container" style={{ order: getActionOrder('signin') }}>
              <button
                type="button"
                id="header-auth-btn"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (interactive) {
                    onSelectComponent?.(node.id);
                    setEditingItem(editingItem === 'signin' ? null : 'signin');
                    return;
                  }
                  if (isAuth) {
                    const pop = document.getElementById('header-user-popmenu');
                    if (pop) {
                      const isHidden = pop.classList.toggle('hidden');
                      if (!isHidden) pop.classList.add('flex');
                      else pop.classList.remove('flex');
                    }
                  } else {
                    openAuthModal('signin');
                  }
                }}
                aria-label="Customer Account"
                aria-expanded="false"
                style={actionBtnInlineStyle}
                className={`header-auth-btn sovereign-action-btn flex items-center gap-1.5 ${shapeClass} ${getStyleClass(isAuth)} ${animClass} text-xs font-medium cursor-pointer transition-colors shadow-xs ${interactive ? 'hover:ring-2 hover:ring-emerald-400/60 group' : ''
                  }`}
                title={interactive ? 'Click to edit Sign In button on canvas (icon, label, shape)' : undefined}
              >
                <span
                  onClick={(e) => {
                    if (interactive) {
                      e.stopPropagation();
                      openIconPicker('signInIcon', signInIcon);
                    }
                  }}
                  className={`auth-icon ${interactive ? 'hover:scale-125 transition-transform' : ''}`}
                  title={interactive ? 'Click to pick Sign In icon from gallery' : undefined}
                >
                  {isAuth ? (
                    <span className="material-symbols-outlined text-base leading-none text-amber-300">workspace_premium</span>
                  ) : (
                    renderSymbolOrEmoji(signInIcon, 'person', 'text-base leading-none')
                  )}
                </span>
                <span id="header-auth-label" className={actionLabelClass}>
                  {isAuth && buyerUser?.name ? buyerUser.name.split(' ')[0] : signInLabel}
                </span>
                {isAuth && iconShape !== 'circle' && (
                  <span className="material-symbols-outlined text-xs text-slate-400 leading-none">arrow_drop_down</span>
                )}
                {interactive && (
                  <span className="opacity-0 group-hover:opacity-100 text-[10px] text-emerald-400 font-bold transition-opacity">
                    <span className="material-symbols-outlined text-xs leading-none">edit</span>
                  </span>
                )}
              </button>

              {/* On-Canvas Sign In Button Micro-Editor Popover */}
              {interactive && editingItem === 'signin' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 mt-2 w-72 bg-slate-950/95 backdrop-blur-xl border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl z-[9999] text-xs space-y-3 animate-in fade-in zoom-in-95"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <span className="material-symbols-outlined text-sm text-emerald-400">person</span>
                      <span>Sign In Button Studio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="text-slate-400 hover:text-white text-xs p-1"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  {/* Icon Picker */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Icon Symbol</span>
                      <button
                        type="button"
                        onClick={() => openIconPicker('signInIcon', signInIcon)}
                        className="text-[10px] text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">category</span>
                        <span>Gallery</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {['person', 'account_circle', 'workspace_premium', 'diamond', 'key', 'shield'].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => updateProps({ signInIcon: ic })}
                          className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center transition-colors cursor-pointer ${signInIcon === ic
                            ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          title={ic}
                        >
                          <span className="material-symbols-outlined text-sm">{ic}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Label Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Button Label</label>
                    <input
                      type="text"
                      value={signInLabel}
                      onChange={(e) => updateProps({ signInLabel: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                      placeholder="Sign In"
                    />
                  </div>

                  {/* Shape Selector */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Button Shape</label>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { id: 'pill', label: 'Pill' },
                        { id: 'rounded', label: 'Round' },
                        { id: 'square', label: 'Square' },
                        { id: 'circle', label: 'Circle' },
                      ].map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => updateProps({ iconShape: sh.id })}
                          className={`px-1.5 py-1 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${iconShape === sh.id
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button BG</span>
                      <input type="color" value={actionBtnBg?.startsWith('#') ? actionBtnBg : '#0F172A'} onChange={(e) => updateStyles({ actionBtnBgColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button Text</span>
                      <input type="color" value={actionBtnFg?.startsWith('#') ? actionBtnFg : '#E2E8F0'} onChange={(e) => updateStyles({ actionBtnTextColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                </div>
              )}

              {/* Interactive Pop Menu for Signed In User (only when not editing on canvas) */}
              {!interactive && (
                <div
                  id="header-user-popmenu"
                  data-popmenu-position={popMenuPosition}
                  data-popmenu-animation={popMenuAnimation}
                  style={{
                    width: popMenuWidth,
                    borderRadius: popMenuRadius,
                    backgroundColor: popMenuBgColor,
                    color: popMenuTextColor,
                    borderColor: popMenuBorderColor,
                  }}
                  className={`sovereign-popmenu absolute ${
                    popMenuPosition === 'left' || (popMenuPosition === 'auto' && actionsPosition === 'left')
                      ? 'left-0'
                      : popMenuPosition === 'center'
                        ? 'left-1/2 -translate-x-1/2'
                        : 'right-0'
                  } top-full mt-2 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl p-2 z-[9999] hidden flex-col font-sans transition-all duration-200 select-none`}
                >
                  <div className="p-3 border-b border-slate-800/80 bg-slate-950/50 rounded-xl mb-1.5 flex items-center gap-3">
                    <div id="popmenu-avatar" className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-sm flex items-center justify-center shrink-0">
                      {buyerUser?.name ? buyerUser.name.charAt(0).toUpperCase() : <span className="material-symbols-outlined text-base">person</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`text-xs font-bold truncate ${popMenuTextColor ? '' : 'text-white'}`} style={popMenuTextColor ? { color: popMenuTextColor } : undefined} id="popmenu-user-name">
                        {buyerUser?.name || 'Guest Visitor'}
                      </div>
                      <div className={`text-[10px] truncate ${popMenuTextColor ? 'opacity-75' : 'text-slate-400'}`} style={popMenuTextColor ? { color: popMenuTextColor } : undefined} id="popmenu-user-email">
                        {buyerUser?.email || 'Sign in to access your orders & wallet'}
                      </div>
                      {buyerUser?.name && (
                        <span className="verified-user-badge inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.2 rounded-full bg-emerald-950 border border-emerald-800 text-[9px] font-bold text-emerald-400 uppercase tracking-wider">
                          <span className="material-symbols-outlined text-[10px]">verified</span>
                          Verified User
                        </span>
                      )}
                    </div>
                  </div>

                  <a href="account.html#orders" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-emerald-400">package_2</span>
                    <span className="flex-1">My Orders &amp; Tracking</span>
                    <span id="popmenu-orders-badge" className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono text-emerald-400">0</span>
                  </a>
                  <a href="account.html#tickets" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-indigo-400">support_agent</span>
                    <span className="flex-1">Support &amp; Tickets</span>
                  </a>
                  <a href="account.html#warranty" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-teal-400">verified_user</span>
                    <span className="flex-1">Warranty Vault</span>
                  </a>
                  <a href="account.html#wallet" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-amber-400">account_balance_wallet</span>
                    <span className="flex-1">Wallet &amp; Transactions</span>
                    <span id="popmenu-wallet-badge" className="px-1.5 py-0.2 rounded-full bg-emerald-950 text-[10px] font-mono text-emerald-400">₹0</span>
                  </a>
                  <a href="account.html#reviews" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-yellow-400">reviews</span>
                    <span className="flex-1">Feedback &amp; Reviews</span>
                  </a>
                  <a href="account.html#addresses" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-sky-400">home</span>
                    <span className="flex-1">Delivery Address Book</span>
                  </a>
                  <a href="account.html#wishlist" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-rose-400">favorite</span>
                    <span className="flex-1">Saved Wishlist</span>
                  </a>
                  <a href="account.html#profile" style={popMenuTextColor ? { color: popMenuTextColor } : undefined} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${popMenuTextColor ? '' : 'text-slate-200 hover:text-white'} hover:bg-slate-800/80 transition-colors`}>
                    <span className="material-symbols-outlined text-base text-purple-400">manage_accounts</span>
                    <span className="flex-1">Profile &amp; Security</span>
                  </a>

                  <div className="border-t border-slate-800/80 my-1"></div>

                  <button
                    type="button"
                    id="popmenu-logout-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      if (typeof window !== 'undefined' && (window as any).SovereignAuth) {
                        (window as any).SovereignAuth.logout();
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 transition-colors cursor-pointer text-left"
                  >
                    <span className="material-symbols-outlined text-base text-rose-400">logout</span>
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Wishlist Button with Badge & On-Canvas Edit */}
          {showWishlist && (
            <div className="relative" style={{ order: getActionOrder('wishlist') }}>
              <a
                href="account.html#wishlist"
                id="header-wishlist-btn"
                onClick={(e) => {
                  if (interactive) {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectComponent?.(node.id);
                    setEditingItem(editingItem === 'wishlist' ? null : 'wishlist');
                  }
                }}
                aria-label="View Saved Wishlist"
                style={actionBtnInlineStyle}
                className={`header-wishlist-btn sovereign-action-btn relative flex items-center gap-1.5 ${shapeClass} ${getStyleClass(false)} ${animClass} text-xs font-medium cursor-pointer transition-colors shadow-xs ${interactive ? 'hover:ring-2 hover:ring-emerald-400/60 group' : ''
                  }`}
                title={interactive ? 'Click to edit Wishlist button on canvas (icon, label, shape)' : 'View Saved Wishlist'}
              >
                <span
                  onClick={(e) => {
                    if (interactive) {
                      e.stopPropagation();
                      openIconPicker('wishlistIcon', wishlistIcon);
                    }
                  }}
                  className={`wishlist-icon ${interactive ? 'hover:scale-125 transition-transform' : ''}`}
                  title={interactive ? 'Click to pick Wishlist icon from gallery' : undefined}
                >
                  {renderSymbolOrEmoji(wishlistIcon, 'favorite', 'text-base leading-none')}
                </span>
                <span className={actionLabelClass}>
                  {wishlistLabel}
                </span>
                <span style={countBadgeInlineStyle} className={`wishlist-badge w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ${iconShape === 'circle' || iconShape === 'simple' || isMobile ? 'absolute -top-1 -right-1' : ''}`}>
                  {liveWishlistCount}
                </span>
                {interactive && (
                  <span className="opacity-0 group-hover:opacity-100 text-[10px] text-emerald-400 font-bold transition-opacity">
                    <span className="material-symbols-outlined text-xs leading-none">edit</span>
                  </span>
                )}
              </a>

              {/* On-Canvas Wishlist Button Micro-Editor Popover */}
              {interactive && editingItem === 'wishlist' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 mt-2 w-72 bg-slate-950/95 backdrop-blur-xl border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl z-[9999] text-xs space-y-3 animate-in fade-in zoom-in-95"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <span className="material-symbols-outlined text-sm text-rose-400">favorite</span>
                      <span>Wishlist Button Studio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="text-slate-400 hover:text-white text-xs p-1"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  {/* Icon Picker */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Icon Symbol</span>
                      <button
                        type="button"
                        onClick={() => openIconPicker('wishlistIcon', wishlistIcon)}
                        className="text-[10px] text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">category</span>
                        <span>Gallery</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {['favorite', 'favorite_border', 'bookmark', 'star', 'savings', 'auto_awesome'].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => updateProps({ wishlistIcon: ic })}
                          className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center transition-colors cursor-pointer ${wishlistIcon === ic
                            ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          title={ic}
                        >
                          <span className="material-symbols-outlined text-sm">{ic}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Label Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Button Label</label>
                    <input
                      type="text"
                      value={wishlistLabel}
                      onChange={(e) => updateProps({ wishlistLabel: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                      placeholder="Wishlist"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button BG</span>
                      <input type="color" value={actionBtnBg?.startsWith('#') ? actionBtnBg : '#0F172A'} onChange={(e) => updateStyles({ actionBtnBgColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button Text</span>
                      <input type="color" value={actionBtnFg?.startsWith('#') ? actionBtnFg : '#E2E8F0'} onChange={(e) => updateStyles({ actionBtnTextColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shopping Cart Button & On-Canvas Edit */}
          {showCart && (
            <div className="relative" style={{ order: getActionOrder('cart') }}>
              <button
                type="button"
                onClick={(e) => {
                  if (interactive) {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectComponent?.(node.id);
                    setEditingItem(editingItem === 'cart' ? null : 'cart');
                  }
                }}
                aria-label="View shopping bag"
                style={actionBtnInlineStyle}
                className={`cart-icon-btn sovereign-action-btn relative flex items-center gap-1.5 ${shapeClass} ${getStyleClass(true)} ${animClass} text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${interactive ? 'hover:ring-2 hover:ring-emerald-400/60 group' : ''
                  }`}
                title={interactive ? 'Click to edit Cart button on canvas (icon, label, shape)' : undefined}
              >
                <span
                  onClick={(e) => {
                    if (interactive) {
                      e.stopPropagation();
                      openIconPicker('cartIcon', cartIcon);
                    }
                  }}
                  className={`cart-icon ${interactive ? 'hover:scale-125 transition-transform' : ''}`}
                  title={interactive ? 'Click to pick Cart icon from gallery' : undefined}
                >
                  {renderSymbolOrEmoji(cartIcon, 'shopping_cart', 'text-base leading-none')}
                </span>
                <span className={actionLabelClass}>
                  {cartLabel}
                </span>
                <span style={countBadgeInlineStyle} className={`cart-badge w-4 h-4 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center ${iconShape === 'circle' || iconShape === 'simple' || isMobile ? 'absolute -top-1 -right-1' : ''}`}>
                  {liveCartCount}
                </span>
                {interactive && (
                  <span className="opacity-0 group-hover:opacity-100 text-[10px] text-emerald-400 font-bold transition-opacity">
                    <span className="material-symbols-outlined text-xs leading-none">edit</span>
                  </span>
                )}
              </button>

              {/* On-Canvas Cart Button Micro-Editor Popover */}
              {interactive && editingItem === 'cart' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 mt-2 w-72 bg-slate-950/95 backdrop-blur-xl border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl z-[9999] text-xs space-y-3 animate-in fade-in zoom-in-95"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                      <span className="material-symbols-outlined text-sm text-emerald-400">shopping_cart</span>
                      <span>Cart Button Studio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="text-slate-400 hover:text-white text-xs p-1"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  {/* Icon Picker */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Icon Symbol</span>
                      <button
                        type="button"
                        onClick={() => openIconPicker('cartIcon', cartIcon)}
                        className="text-[10px] text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">category</span>
                        <span>Gallery</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {['shopping_cart', 'shopping_bag', 'shopping_basket', 'local_mall', 'package_2', 'featured_seasonal_and_gifts'].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => updateProps({ cartIcon: ic })}
                          className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center transition-colors cursor-pointer ${cartIcon === ic
                            ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          title={ic}
                        >
                          <span className="material-symbols-outlined text-sm">{ic}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Label Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Button Label</label>
                    <input
                      type="text"
                      value={cartLabel}
                      onChange={(e) => updateProps({ cartLabel: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                      placeholder="Cart"
                    />
                  </div>

                  {/* Shape Selector */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-300 block">Button Shape</label>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { id: 'pill', label: '💊 Pill' },
                        { id: 'rounded', label: '▢ Round' },
                        { id: 'square', label: '■ Square' },
                        { id: 'circle', label: '⚪ Circle' },
                      ].map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => updateProps({ iconShape: sh.id })}
                          className={`px-1.5 py-1 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${iconShape === sh.id
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button BG</span>
                      <input type="color" value={actionBtnBg?.startsWith('#') ? actionBtnBg : '#0F172A'} onChange={(e) => updateStyles({ actionBtnBgColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">Button Text</span>
                      <input type="color" value={actionBtnFg?.startsWith('#') ? actionBtnFg : '#E2E8F0'} onChange={(e) => updateStyles({ actionBtnTextColor: e.target.value })} className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Backdrop Overlay (closes drawer when clicking anywhere on screen) */}
      {isMobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            setIsMobileMenuOpen(false);
          }}
          style={{ backgroundColor: drawerOverlayColor || 'rgba(2, 6, 23, 0.45)' }}
          className="sovereign-mobile-drawer-backdrop fixed inset-0 z-[9996] backdrop-blur-[2px] transition-opacity"
        />
      )}
      {/* Mobile & Tablet Side Menu / Slide-Out Navigation Drawer */}
      <nav
        aria-label="Mobile Navigation Menu"
        data-drawer-position={drawerPosition}
        data-drawer-animation={drawerAnimation}
        style={{
          ['--drawer-width' as any]: drawerWidth,
          backgroundColor: drawerBgColor,
          color: drawerTextColor,
          borderColor: drawerBorderColor,
          padding: drawerPadding,
        }}
        className={`sovereign-mobile-drawer ${isMobileMenuOpen ? 'flex mobile-open' : 'hidden'} flex-col gap-1 pt-3 pb-3 px-2.5 sm:px-4 mt-2.5 border border-white/10 bg-slate-950/95 backdrop-blur-2xl rounded-2xl shadow-2xl transition-all duration-200 select-none z-[9998]`}
      >
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 px-2.5">
            Navigation Menu
          </div>
          {links.map((link: any, idx: number) => {
            const hrefLower = String(link.href || '').toLowerCase();
            const labelLower = String(link.label || '').toLowerCase();
            const navIcon =
              hrefLower.includes('shop') || labelLower.includes('shop')
                ? 'storefront'
                : hrefLower.includes('about') || labelLower.includes('story')
                  ? 'auto_stories'
                  : hrefLower.includes('faq') || labelLower.includes('faq')
                    ? 'quiz'
                    : hrefLower.includes('contact') || labelLower.includes('contact')
                      ? 'mail'
                      : hrefLower.includes('index') || hrefLower === '/' || labelLower.includes('home')
                        ? 'home'
                        : 'arrow_forward';
            const hasChildren = Array.isArray(link.children) && link.children.length > 0;
            if (hasChildren) {
              return (
                <details key={idx} className="sovereign-drawer-submenu rounded-xl overflow-hidden">
                  <summary style={drawerTextColor ? { color: drawerTextColor } : undefined} className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl ${drawerTextColor ? '' : 'text-slate-100 hover:text-white'} hover:bg-white/10 text-[13px] font-medium transition-colors cursor-pointer list-none`}>
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                        {renderSymbolOrEmoji(navIcon, 'arrow_forward', 'w-3.5 h-3.5')}
                      </span>
                      <span className="whitespace-nowrap truncate">{link.label}</span>
                    </span>
                    <span className="material-symbols-outlined text-base text-slate-400">expand_more</span>
                  </summary>
                  <div className="pl-11 pr-2 pb-2 space-y-1">
                    {link.children.map((sub: any, sIdx: number) => (
                      <a
                        key={sIdx}
                        href={formatStoreLink(sub.href)}
                        onClick={() => setIsMobileMenuOpen(false)}
                        style={drawerTextColor ? { color: drawerTextColor } : undefined}
                        className={`no-underline block px-2.5 py-1.5 rounded-lg text-xs ${drawerTextColor ? 'opacity-85' : 'text-slate-300 hover:text-white'} hover:bg-white/10 transition-colors`}
                      >
                        {sub.label}
                      </a>
                    ))}
                  </div>
                </details>
              );
            }
            return (
              <a
                key={idx}
                href={formatStoreLink(link.href)}
                target={link.target || '_self'}
                onClick={() => setIsMobileMenuOpen(false)}
                style={drawerTextColor ? { color: drawerTextColor } : undefined}
                className={`no-underline flex items-center justify-between w-full px-2.5 py-2 rounded-xl ${drawerTextColor ? '' : 'text-slate-100 hover:text-white'} hover:bg-white/10 text-[13px] font-medium transition-colors`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                    {renderSymbolOrEmoji(navIcon, 'arrow_forward', 'w-3.5 h-3.5')}
                  </span>
                  <span className="whitespace-nowrap truncate">{link.label}</span>
                </span>
                {renderSymbolOrEmoji('chevron_right', 'chevron_right', 'w-4 h-4 text-slate-400 shrink-0')}
              </a>
            );
          })}

          {/* Quick customer navigation inside mobile menu */}
          <div className="mt-2 pt-2.5 border-t border-white/10 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
            <a
              href="account.html#orders"
              onClick={() => setIsMobileMenuOpen(false)}
              className="no-underline py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-200 hover:text-white transition-all flex flex-col items-center gap-1.5"
            >
              {renderSymbolOrEmoji('package_2', 'package_2', 'w-4 h-4 text-emerald-400')}
              <span>Orders</span>
            </a>
            <a
              href="account.html#wishlist"
              onClick={() => setIsMobileMenuOpen(false)}
              className="no-underline py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-200 hover:text-white transition-all flex flex-col items-center gap-1.5"
            >
              {renderSymbolOrEmoji('favorite', 'favorite', 'w-4 h-4 text-rose-400')}
              <span>Wishlist</span>
            </a>
            <a
              href="contact.html"
              onClick={() => setIsMobileMenuOpen(false)}
              className="no-underline py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-200 hover:text-white transition-all flex flex-col items-center gap-1.5"
            >
              {renderSymbolOrEmoji('support_agent', 'support_agent', 'w-4 h-4 text-sky-400')}
              <span>Support</span>
            </a>
          </div>
        </nav>

      {/* Centered Mobile Search Bar Row */}
      {showSearch && (
        <div className={`w-full ${mobileSearchRowClass} justify-center pt-2.5 pb-0.5 px-1 sovereign-mobile-search-row`}>
          <div
            onClick={(e) => {
              if (interactive) {
                e.preventDefault();
                e.stopPropagation();
                setEditingItem(editingItem === 'search' ? null : 'search');
              }
            }}
            className={`flex items-center gap-2 ${searchBgClass} ${searchShapeClass} px-3 py-1.5 text-xs text-slate-300 w-full max-w-sm mx-auto sovereign-header-search sovereign-mobile-search-bar sovereign-search-container ${interactive ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400/60 group' : 'cursor-text'
              }`}
            title={interactive ? 'Click to edit Search Box on canvas (icon, placeholder, transparency)' : undefined}
          >
            <button
              type="button"
              onClick={(e) => {
                if (interactive) {
                  e.preventDefault();
                  e.stopPropagation();
                  openIconPicker('searchIcon', searchIcon);
                }
              }}
              className={interactive ? 'hover:scale-125 transition-transform cursor-pointer' : ''}
              title={interactive ? 'Click to pick Search icon from gallery' : undefined}
            >
              {renderSymbolOrEmoji(searchIcon, 'search', 'text-sm')}
            </button>
            <label htmlFor={`header-search-mobile-${node.id}`} className="sr-only">
              Search creations
            </label>
            <input
              id={`header-search-mobile-${node.id}`}
              type="search"
              aria-label="Search creations"
              placeholder={searchPlaceholder}
              readOnly={interactive}
              className={`bg-transparent border-none outline-none text-xs text-inherit placeholder:opacity-100 w-full ${interactive ? 'cursor-pointer' : 'cursor-text'}`}
            />
          </div>
        </div>
      )}
    </header>
  );
};

export const headerDefinition: ComponentDefinition = {
  type: 'header',
  label: 'Navigation Header',
  category: 'navigation',
  defaultProps: {
    logoText: 'ArtisanCrafts',
    logoUrl: '',
    logoHeight: 32,
    logoPosition: 'left',
    actionsPosition: 'right',
    actionsOrder: 'search-signin-wishlist-cart',
    sticky: true,
    showSearch: true,
    searchTransparent: true, // Transparent internal box by default!
    searchIcon: '🔍',
    searchPlaceholder: 'Search creations...',
    showCart: true,
    cartIcon: '🛒',
    cartLabel: 'Cart',
    showUserAccount: true,
    signInIcon: '👤',
    signInLabel: 'Sign In',
    showWishlist: true,
    wishlistIcon: '🤍',
    wishlistLabel: 'Wishlist',
    iconShape: 'pill',
    iconStyle: 'outline',
    menuAnimation: 'hover-lift',
    menuLinks: [
      { label: 'Home', href: '/' },
      { label: 'Shop', href: '/shop' },
      { label: 'Story', href: '/about' },
      { label: 'FAQ', href: '/faq' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    color: 'var(--color-text, #F8FAFC)',
    padding: '16px 24px',
  },
  editableControls: [
    { name: 'logoUrl', label: 'Brand Logo Image', type: 'image', category: 'props', helper: 'Upload store logo image (PNG, SVG, JPG)' },
    { name: 'logoText', label: 'Brand Logo Text', type: 'text', category: 'props', helper: 'Fallback text if no logo image is set' },
    { name: 'logoHeight', label: 'Logo Height (px)', type: 'number', category: 'props', defaultValue: 32 },
    {
      name: 'logoPosition',
      label: 'Logo Position',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Left (Classic)', value: 'left' },
        { label: 'Center (Brand Focus)', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
      defaultValue: 'left',
    },
    {
      name: 'actionsPosition',
      label: 'Sign In / Wishlist / Cart Side',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Right Side (Standard)', value: 'right' },
        { label: 'Left Side (Before Nav)', value: 'left' },
        { label: 'Center', value: 'center' },
      ],
      defaultValue: 'right',
    },
    {
      name: 'actionsOrder',
      label: 'Search / Sign In / Wishlist / Cart Order',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Search → Sign In → Wishlist → Cart', value: 'search-signin-wishlist-cart' },
        { label: 'Sign In → Wishlist → Cart → Search', value: 'signin-wishlist-cart-search' },
        { label: 'Wishlist → Cart → Sign In → Search', value: 'wishlist-cart-signin-search' },
        { label: 'Cart → Wishlist → Sign In → Search', value: 'cart-wishlist-signin-search' },
        { label: 'Search → Cart → Wishlist → Sign In', value: 'search-cart-wishlist-signin' },
      ],
      defaultValue: 'search-signin-wishlist-cart',
    },
    { name: 'menuLinks', label: 'Header Navigation Links', type: 'nav-links', category: 'props', helper: 'Edit, rename, reorder, format, and add custom navigation links' },

    // Search Bar Controls
    { name: 'showSearch', label: 'Show Search Bar', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'searchTransparent', label: 'Search Bar Transparent Box (No Fill)', type: 'boolean', category: 'props', defaultValue: true, helper: 'Remove background fill from search bar container' },
    { name: 'searchIcon', label: 'Search Bar Icon', type: 'icon', category: 'props', defaultValue: '🔍' },
    { name: 'searchPlaceholder', label: 'Search Placeholder Text', type: 'text', category: 'props', defaultValue: 'Search creations...' },

    // Sign In & Customer Account Controls
    { name: 'showUserAccount', label: 'Show Customer Sign-in / Account', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'signInIcon', label: 'Sign In Icon', type: 'icon', category: 'props', defaultValue: '👤' },
    { name: 'signInLabel', label: 'Sign In Button Text', type: 'text', category: 'props', defaultValue: 'Sign In' },

    // Shopping Cart Controls
    { name: 'showCart', label: 'Show Shopping Cart', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'cartIcon', label: 'Cart Icon', type: 'icon', category: 'props', defaultValue: '🛒' },
    { name: 'cartLabel', label: 'Cart Button Text', type: 'text', category: 'props', defaultValue: 'Cart' },

    // Saved Wishlist Controls
    { name: 'showWishlist', label: 'Show Saved Wishlist', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'wishlistIcon', label: 'Wishlist Icon', type: 'icon', category: 'props', defaultValue: '🤍' },
    { name: 'wishlistLabel', label: 'Wishlist Button Text', type: 'text', category: 'props', defaultValue: 'Wishlist' },

    {
      name: 'iconShape',
      label: 'Action Icons Shape',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Pill / Capsule (Rounded Full)', value: 'pill' },
        { label: 'Circular (Icon Button 36px)', value: 'circle' },
        { label: 'Simple Icon Only (No Circle)', value: 'simple' },
        { label: 'Rounded Rectangle (Smooth 12px)', value: 'rounded' },
        { label: 'Sharp Square (Modern 6px)', value: 'square' },
      ],
      defaultValue: 'pill',
    },
    {
      name: 'iconStyle',
      label: 'Action Icons Visual Style',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Subtle Outline Border', value: 'outline' },
        { label: 'Solid Surface (Slate)', value: 'solid' },
        { label: 'Frosted Glass Surface', value: 'glass' },
        { label: 'Minimalist Ghost (No Border)', value: 'minimal' },
      ],
      defaultValue: 'outline',
    },
    {
      name: 'menuAnimation',
      label: 'Menu Button Animation',
      type: 'select',
      category: 'props',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Hover Lift (Subtle upward glide)', value: 'hover-lift' },
        { label: 'Hover Glow (Emerald / Cyan neon aura)', value: 'hover-glow' },
        { label: 'Underline Slide (Animated sliding bottom border)', value: 'underline-slide' },
        { label: 'Rhythmic Pulse (Attention breathing effect)', value: 'pulse' },
        { label: 'Gentle Bounce (Spring playful bounce on hover)', value: 'bounce-sm' },
        { label: 'Magnetic Scale (Smooth 1.06x spring zoom)', value: 'magnetic-scale' },
      ],
      defaultValue: 'hover-lift',
      helper: 'Interactive motion effect for header navigation links and action buttons',
    },
    { name: 'sticky', label: 'Sticky Header', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'navLayout',
      label: 'Header Navigation Layout',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Classic Left (Logo + Links)', value: 'left-inline' },
        { label: 'Centered Navigation Bar', value: 'center-nav' },
        { label: 'Split Header (Logo Left, Links Right)', value: 'split-center-logo' },
        { label: 'Compact Minimal Bar', value: 'compact-minimal' },
      ],
      defaultValue: 'left-inline',
    },
    { name: 'headerCtaText', label: 'Header Highlight CTA Text', type: 'text', category: 'props', helper: 'Optional accent button in header (e.g. New Arrivals)' },
    { name: 'headerCtaUrl', label: 'Header Highlight CTA URL', type: 'text', category: 'props', defaultValue: '/shop' },
    { name: 'backgroundColor', label: 'Header Background Color', type: 'color', category: 'styles' },
    { name: 'navLinkColor', label: 'Navigation Link Color', type: 'color', category: 'styles', defaultValue: '#CBD5E1' },
    { name: 'navHoverColor', label: 'Navigation Hover / Accent Color', type: 'color', category: 'styles', defaultValue: '#10B981' },
    { name: 'navFontSize', label: 'Navigation Font Size (px)', type: 'number', category: 'styles', defaultValue: 13 },
    {
      name: 'navGap',
      label: 'Navigation Link Spacing',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Compact (12px)', value: '12px' },
        { label: 'Balanced (24px)', value: '24px' },
        { label: 'Spacious (32px)', value: '32px' },
        { label: 'Editorial (40px)', value: '40px' },
      ],
      defaultValue: '24px',
    },
    {
      name: 'navActiveColor',
      label: 'Active Page Link Color',
      type: 'color',
      category: 'styles',
      defaultValue: '#10B981',
    },
    {
      name: 'navActiveStyle',
      label: 'Active Link Indicator',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Single Bottom Line', value: 'underline' },
        { label: 'Soft Pill Highlight', value: 'pill' },
        { label: 'Minimal Dot', value: 'dot' },
        { label: 'Clean Text Only (No Line)', value: 'none' },
      ],
      defaultValue: 'underline',
    },
    {
      name: 'headerBackdrop',
      label: 'Header Surface & Backdrop',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Frosted Glass Blur', value: 'glass-blur' },
        { label: 'Solid Opaque Surface', value: 'solid' },
        { label: 'Transparent Overlay', value: 'transparent' },
      ],
      defaultValue: 'glass-blur',
    },
    { name: 'headerBorderColor', label: 'Header Bottom Border Color', type: 'color', category: 'styles', defaultValue: '#1E293B' },
    { name: 'ctaBgColor', label: 'Highlight CTA Button BG Color', type: 'color', category: 'styles', defaultValue: '#10B981' },
    { name: 'ctaTextColor', label: 'Highlight CTA Button Text Color', type: 'color', category: 'styles', defaultValue: '#020617' },
    { name: 'actionBtnBgColor', label: 'Action Buttons BG (Account / Wishlist / Cart / Menu)', type: 'color', category: 'styles' },
    { name: 'actionBtnTextColor', label: 'Action Buttons Text & Icon Color', type: 'color', category: 'styles' },
    { name: 'actionBtnBorderColor', label: 'Action Buttons Border Color', type: 'color', category: 'styles' },
    { name: 'actionBtnHoverBgColor', label: 'Action Buttons Hover BG Color', type: 'color', category: 'styles' },
    { name: 'actionBtnHoverTextColor', label: 'Action Buttons Hover Text Color', type: 'color', category: 'styles' },
    { name: 'searchBgColor', label: 'Search Box Background Color', type: 'color', category: 'styles' },
    { name: 'searchTextColor', label: 'Search Box Text & Icon Color', type: 'color', category: 'styles' },
    { name: 'searchBorderColor', label: 'Search Box Border Color', type: 'color', category: 'styles' },
    { name: 'badgeBgColor', label: 'Cart / Wishlist Count Badge BG Color', type: 'color', category: 'styles' },
    { name: 'badgeColor', label: 'Cart / Wishlist Count Badge Text Color', type: 'color', category: 'styles' },
    { name: 'headingColor', label: 'Brand Logo / Store Name Color', type: 'color', category: 'styles' },
    { name: 'dropdownHoverBg', label: 'Dropdown Item Hover BG Color', type: 'color', category: 'styles' },
    { name: 'drawerHoverBg', label: 'Mobile Drawer Item Hover BG Color', type: 'color', category: 'styles' },
    { name: 'drawerOverlayColor', label: 'Mobile Drawer Backdrop Color', type: 'color', category: 'styles' },
    {
      name: 'dropdownAlign',
      label: 'Dropdown Menu Alignment',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      defaultValue: 'left',
    },
    {
      name: 'dropdownWidth',
      label: 'Dropdown Menu Width',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Compact (200px)', value: '200px' },
        { label: 'Standard (240px)', value: '240px' },
        { label: 'Wide (320px)', value: '320px' },
      ],
      defaultValue: '240px',
    },
    {
      name: 'dropdownAnimation',
      label: 'Dropdown Open Animation',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Fade & Slide Down', value: 'fade-down' },
        { label: 'Zoom Scale', value: 'scale' },
        { label: 'Crisp Slide', value: 'slide' },
        { label: 'Instant (None)', value: 'none' },
      ],
      defaultValue: 'fade-down',
    },
    { name: 'dropdownBgColor', label: 'Dropdown Background Color', type: 'color', category: 'styles' },
    { name: 'dropdownTextColor', label: 'Dropdown Text Color', type: 'color', category: 'styles' },
    { name: 'dropdownBorderColor', label: 'Dropdown Border Color', type: 'color', category: 'styles' },
    {
      name: 'drawerPosition',
      label: 'Side Menu Position',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Slide from Left', value: 'left' },
        { label: 'Slide from Right', value: 'right' },
        { label: 'Top Dropdown', value: 'top-dropdown' },
      ],
      defaultValue: 'left',
    },
    {
      name: 'drawerWidth',
      label: 'Side Menu Width',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Compact (260px)', value: '260px' },
        { label: 'Balanced (300px)', value: '300px' },
        { label: 'Wide (360px)', value: '360px' },
        { label: 'Full Width', value: '100%' },
      ],
      defaultValue: '300px',
    },
    {
      name: 'drawerAnimation',
      label: 'Side Menu Animation',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Smooth Slide', value: 'slide' },
        { label: 'Soft Fade', value: 'fade' },
        { label: 'Zoom Scale', value: 'scale' },
      ],
      defaultValue: 'slide',
    },
    { name: 'drawerBgColor', label: 'Side Menu Background Color', type: 'color', category: 'styles' },
    { name: 'drawerTextColor', label: 'Side Menu Text Color', type: 'color', category: 'styles' },
    { name: 'drawerBorderColor', label: 'Side Menu Border Color', type: 'color', category: 'styles' },
    {
      name: 'popMenuPosition',
      label: 'Pop Menu Alignment',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Auto (Viewport Safe)', value: 'auto' },
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      defaultValue: 'auto',
    },
    {
      name: 'popMenuWidth',
      label: 'Pop Menu Width',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Compact (220px)', value: '220px' },
        { label: 'Standard (256px)', value: '256px' },
        { label: 'Wide (300px)', value: '300px' },
      ],
      defaultValue: '256px',
    },
    {
      name: 'popMenuAnimation',
      label: 'Pop Menu Animation',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Fade & Scale', value: 'fade-scale' },
        { label: 'Slide Down', value: 'slide-down' },
        { label: 'Instant (None)', value: 'none' },
      ],
      defaultValue: 'fade-scale',
    },
    { name: 'popMenuBgColor', label: 'Pop Menu Background Color', type: 'color', category: 'styles' },
    { name: 'popMenuTextColor', label: 'Pop Menu Text Color', type: 'color', category: 'styles' },
    { name: 'popMenuBorderColor', label: 'Pop Menu Border Color', type: 'color', category: 'styles' },
    {
      name: 'headerShadow',
      label: 'Header Elevation Shadow',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'None (Flat)', value: 'none' },
        { label: 'Soft Floating', value: '0 4px 20px rgba(0, 0, 0, 0.18)' },
        { label: 'Deep Elevated', value: '0 10px 30px rgba(0, 0, 0, 0.32)' },
      ],
      defaultValue: 'none',
    },
    {
      name: 'navTextTransform',
      label: 'Text Formatting Style',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Normal / Natural', value: 'none' },
        { label: 'UPPERCASE', value: 'uppercase' },
        { label: 'Capitalize Words', value: 'capitalize' },
      ],
      defaultValue: 'none',
    },
    {
      name: 'navFontWeight',
      label: 'Navigation Font Weight',
      type: 'select',
      category: 'styles',
      options: [
        { label: 'Regular (400)', value: '400' },
        { label: 'Medium (500)', value: '500' },
        { label: 'Semi-Bold (600)', value: '600' },
        { label: 'Bold (700)', value: '700' },
      ],
      defaultValue: '500',
    },
  ],
  dataBindingSlots: ['settings.storeName', 'store.name', 'store.logoUrl'],
  allowedParents: ['page'],
  allowedChildren: ['button', 'announcement-bar'],
  renderer: HeaderRenderer,
  exportTemplate: (node) => {
    const brand = node.props.logoText || 'Online Store';
    const brandColor = (node.styles as any)?.h1Color || node.styles?.headingColor || node.styles?.color;
    const logoImg = node.props.logoUrl
      ? `<img src="${node.props.logoUrl}" alt="${brand}" style="height:${node.props.logoHeight || 32}px;" class="w-auto object-contain cursor-pointer" />`
      : `<span class="text-xl font-bold font-heading text-white"${brandColor ? ` style="color:${brandColor};"` : ''}>${brand}</span>`;

    const showWishlistInExport = node.props.showWishlist !== false;
    const rawExportLinks = node.props.menuLinks || [
      { label: 'Home', href: 'index.html' },
      { label: 'Shop', href: 'shop.html' },
      { label: 'About', href: 'about.html' },
      { label: 'FAQ', href: 'faq.html' },
      { label: 'Contact', href: 'contact.html' },
    ];
    const links = showWishlistInExport
      ? rawExportLinks.filter((l: any) => {
          const lbl = String(l?.label || '').trim().toLowerCase();
          const hr = String(l?.href || '').trim().toLowerCase();
          return lbl !== 'wishlist' && hr !== '/wishlist' && hr !== 'wishlist.html' && !hr.endsWith('#wishlist');
        })
      : rawExportLinks;

    const menuAnimation = node.props.menuAnimation || 'hover-lift';
    const animClass =
      menuAnimation === 'hover-lift'
        ? 'menu-anim-hover-lift'
        : menuAnimation === 'hover-glow'
          ? 'menu-anim-hover-glow'
          : menuAnimation === 'underline-slide'
            ? 'menu-anim-underline-slide'
            : menuAnimation === 'pulse'
              ? 'menu-anim-pulse'
              : menuAnimation === 'bounce-sm'
                ? 'menu-anim-bounce-sm'
                : menuAnimation === 'magnetic-scale'
                  ? 'menu-anim-magnetic-scale'
                  : 'menu-anim-none';

    const navTransform =
      (node.styles as any)?.navTextTransform && (node.styles as any).navTextTransform !== 'none'
        ? (node.styles as any).navTextTransform
        : (node.styles as any)?.textTransform || 'none';
    const navColor =
      (node.styles as any)?.navLinkColor ||
      (node.styles as any)?.linkColor ||
      (node.styles as any)?.textColor ||
      (node.styles as any)?.color ||
      '#CBD5E1';
    const navHoverColor =
      (node.styles as any)?.navHoverColor ||
      (node.styles as any)?.hoverColor ||
      (node.styles as any)?.accentColor ||
      '#10B981';
    const rawNavSize = (node.styles as any)?.navFontSize || (node.styles as any)?.fontSize;
    const navSize = rawNavSize
      ? (/^\d+(\.\d+)?$/.test(String(rawNavSize).trim()) ? `${String(rawNavSize).trim()}px` : String(rawNavSize).trim())
      : '13px';
    const navWeight = (node.styles as any)?.navFontWeight || (node.styles as any)?.fontWeight || '500';
    const navGap = (node.styles as any)?.navGap || (node.styles as any)?.gap || '24px';

    const navHtml = links
      .map(
        (l: any) =>
          `<a href="${formatStoreLink(l.href)}" class="sovereign-desktop-nav-link ${animClass} text-xs xl:text-sm font-medium transition-colors whitespace-nowrap shrink-0" style="color:${navColor};font-size:${navSize};font-weight:${navWeight};text-transform:${navTransform};">${l.label}</a>`
      )
      .join('');

    const mobileDrawerLinksHtml = links
      .map(
        (l: any) =>
          `<a href="${formatStoreLink(l.href)}" class="flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-slate-200 hover:text-white hover:bg-slate-800/80 text-xs font-semibold transition-colors border-b border-slate-800/40 last:border-b-0"><span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-xs text-emerald-400">fiber_manual_record</span><span class="whitespace-nowrap">${l.label}</span></span><span class="material-symbols-outlined text-xs text-slate-500">chevron_right</span></a>`
      )
      .join('');

    const drawerPosition = (node.styles as any)?.drawerPosition || 'left';
    const drawerWidth = (node.styles as any)?.drawerWidth || '300px';
    const drawerAnimation = (node.styles as any)?.drawerAnimation || 'slide';
    const drawerBgColor = (node.styles as any)?.drawerBgColor || '';
    const drawerTextColor = (node.styles as any)?.drawerTextColor || '';
    const drawerBorderColor = (node.styles as any)?.drawerBorderColor || '';
    const drawerPadding = (node.styles as any)?.drawerPadding || '';
    const drawerInlineStyle = [
      `--drawer-width:${drawerWidth}`,
      drawerBgColor ? `background-color:${drawerBgColor}` : '',
      drawerTextColor ? `color:${drawerTextColor}` : '',
      drawerBorderColor ? `border-color:${drawerBorderColor}` : '',
      drawerPadding ? `padding:${drawerPadding}` : '',
    ].filter(Boolean).join(';');

    const mobileDrawerHtml = `
      <nav aria-label="Mobile Navigation Menu" data-drawer-position="${drawerPosition}" data-drawer-animation="${drawerAnimation}" style="${drawerInlineStyle}" class="sovereign-mobile-drawer hidden w-full flex-col gap-1 pt-3 pb-4 px-2 sm:px-4 mt-2 border-t border-slate-800/80 bg-slate-950/98 backdrop-blur-2xl rounded-2xl shadow-2xl transition-all duration-200 select-none z-[9998]">
        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 px-3">Navigation Menu</div>
        ${mobileDrawerLinksHtml}
        <div class="mt-2 pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold text-slate-300">
          <a href="account.html#orders" class="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 hover:text-white transition-colors flex flex-col items-center gap-1"><span class="material-symbols-outlined text-sm text-emerald-400">package_2</span><span>Orders</span></a>
          <a href="account.html#wishlist" class="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 hover:text-white transition-colors flex flex-col items-center gap-1"><span class="material-symbols-outlined text-sm text-rose-400">favorite</span><span>Wishlist</span></a>
          <a href="contact.html" class="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 hover:text-white transition-colors flex flex-col items-center gap-1"><span class="material-symbols-outlined text-sm text-sky-400">support_agent</span><span>Support</span></a>
        </div>
      </nav>`;

    const iconShape = node.props.iconShape || 'pill';
    const iconStyle = node.props.iconStyle || 'outline';
    const showWishlist = node.props.showWishlist !== false;
    const showSearch = node.props.showSearch !== false;
    const searchTransparent = node.props.searchTransparent !== false;
    const searchIcon = node.props.searchIcon || 'search';
    const searchPlaceholder = node.props.searchPlaceholder || 'Search creations...';
    const signInIcon = node.props.signInIcon || 'person';
    const signInLabel = node.props.signInLabel || 'Sign In';
    const cartIcon = node.props.cartIcon || 'shopping_cart';
    const cartLabel = node.props.cartLabel || 'Cart';
    const wishlistIcon = node.props.wishlistIcon || 'favorite';
    const wishlistLabel = node.props.wishlistLabel || 'Wishlist';

    const shapeClass =
      iconShape === 'simple'
        ? 'w-9 h-9 p-0 justify-center rounded-full bg-transparent border-transparent shadow-none'
        : iconShape === 'circle'
          ? 'w-9 h-9 p-0 justify-center rounded-full'
          : iconShape === 'rounded'
            ? 'rounded-xl px-2.5 sm:px-3 py-1.5'
            : iconShape === 'square'
              ? 'rounded-md px-2.5 sm:px-3 py-1.5'
              : 'rounded-full px-2.5 sm:px-3 py-1.5';

    const searchShapeClass =
      iconShape === 'square'
        ? 'rounded-md'
        : iconShape === 'rounded'
          ? 'rounded-xl'
          : 'rounded-full';

    const searchBoxBg = searchTransparent
      ? 'bg-transparent border border-white/20'
      : 'bg-slate-900/80 border border-slate-700/60';

    const authBtnStyle =
      iconStyle === 'solid'
        ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-transparent'
        : iconStyle === 'glass'
          ? 'bg-slate-900/60 hover:bg-slate-800/80 backdrop-blur-md text-slate-200 border border-slate-700/60'
          : iconStyle === 'minimal'
            ? 'bg-transparent hover:bg-slate-800/40 text-slate-300 border-transparent'
            : 'bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/70';

    const cartBtnStyle =
      iconStyle === 'solid'
        ? 'bg-emerald-800 hover:bg-emerald-700 text-white border-transparent'
        : iconStyle === 'glass'
          ? 'bg-emerald-950/60 hover:bg-emerald-900/60 backdrop-blur-md text-emerald-300 border border-emerald-700/60'
          : iconStyle === 'minimal'
            ? 'bg-transparent hover:bg-emerald-950/40 text-emerald-400 border-transparent'
            : 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/80';

    const searchHtml = showSearch
      ? `<div class="hidden md:flex items-center gap-2 ${searchBoxBg} ${searchShapeClass} px-3 py-1.5 text-xs text-slate-300 w-32 md:w-40 lg:w-48 sovereign-header-search sovereign-search-container"><span class="search-icon">${renderSymbolHtml(searchIcon, 'search')}</span><label for="header-search-box-input" class="sr-only">Search creations</label><input id="header-search-box-input" type="search" aria-label="Search creations" placeholder="${searchPlaceholder}" class="bg-transparent border-none outline-none text-xs text-inherit placeholder:opacity-100 w-full" /></div>`
      : '';

    const mobileSearchHtml = showSearch
      ? `<div class="w-full flex justify-center md:hidden pt-2.5 pb-0.5 px-1"><div class="flex items-center gap-2 ${searchBoxBg} ${searchShapeClass} px-3 py-1.5 text-xs text-slate-300 w-full max-w-sm mx-auto sovereign-header-search sovereign-search-container"><span class="search-icon">${renderSymbolHtml(searchIcon, 'search')}</span><label for="header-search-mobile-input" class="sr-only">Search creations</label><input id="header-search-mobile-input" type="search" aria-label="Search creations" placeholder="${searchPlaceholder}" class="bg-transparent border-none outline-none text-xs text-inherit placeholder:opacity-100 w-full" /></div></div>`
      : '';

    const wishlistHtml = showWishlist
      ? `<a href="account.html#wishlist" id="header-wishlist-btn" class="header-wishlist-btn relative flex items-center gap-1.5 ${shapeClass} ${authBtnStyle} text-xs font-medium cursor-pointer transition-colors shadow-xs p-1.5 sm:px-3 sm:py-1.5 shrink-0" title="View Saved Wishlist"><span class="wishlist-icon inline-flex items-center justify-center">${renderSymbolHtml(wishlistIcon, 'favorite')}</span><span class="${iconShape === 'circle' || iconShape === 'simple' ? 'sr-only' : 'hidden xl:inline'}">${wishlistLabel}</span><span class="wishlist-badge w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ${iconShape === 'circle' || iconShape === 'simple' ? 'absolute -top-1 -right-1' : ''}">0</span></a>`
      : '';

    const navLayout = node.props.navLayout || 'left-inline';
    const logoPosition = node.props.logoPosition || 'left';
    const actionsPosition = node.props.actionsPosition || 'right';
    const actionsOrderList = String(node.props.actionsOrder || 'search-signin-wishlist-cart').split('-');
    const getActionOrder = (key: string) => {
      const idx = actionsOrderList.indexOf(key);
      return idx === -1 ? 9 : idx + 1;
    };
    const headerCtaText = node.props.headerCtaText || '';
    const headerCtaUrl = formatStoreLink(node.props.headerCtaUrl || '/shop');
    const ctaBg = (node.styles as any)?.ctaBgColor || (node.styles as any)?.accentColor || '#10B981';
    const ctaFg = (node.styles as any)?.ctaTextColor || '#020617';
    const headerCtaHtml = headerCtaText
      ? `<a href="${headerCtaUrl}" style="background-color:${ctaBg};color:${ctaFg};" class="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full font-bold text-xs transition-opacity hover:opacity-90 shrink-0 ${animClass}">${headerCtaText}</a>`
      : '';
    const headerBackdrop = (node.styles as any)?.headerBackdrop || 'glass-blur';
    const headerBorder = ((node.styles as any)?.headerBorderColor || (node.styles as any)?.borderColor)
      ? `border-bottom-color:${(node.styles as any).headerBorderColor || (node.styles as any).borderColor};`
      : '';
    const rawHeaderShadow =
      (node.styles as any)?.headerShadow && (node.styles as any).headerShadow !== 'none'
        ? (node.styles as any).headerShadow
        : (node.styles as any)?.boxShadow;
    const headerShadow = rawHeaderShadow && rawHeaderShadow !== 'none' ? `box-shadow:${rawHeaderShadow};` : '';
    const headerFont = (node.styles as any)?.fontFamily ? `font-family:${(node.styles as any).fontFamily};` : '';
    const headerGrad = (node.styles as any)?.background ? `background:${(node.styles as any).background};` : '';
    const explicitBg = (node.styles as any)?.backgroundColor;
    const headerBg =
      explicitBg === 'transparent'
        ? 'transparent'
        : headerBackdrop === 'transparent' && !explicitBg && !headerGrad
          ? 'transparent'
          : headerBackdrop === 'solid'
            ? (explicitBg || '#0F172A')
            : (explicitBg || 'rgba(9, 13, 22, 0.85)');

    const authHtml = `<div class="relative header-auth-container" id="header-auth-container" style="order:${getActionOrder('signin')};"><a href="login.html" id="header-auth-btn" data-buyer-auth-trigger="true" class="header-auth-btn text-xs ${shapeClass} ${authBtnStyle} flex items-center gap-1.5 cursor-pointer p-1.5 sm:px-3 sm:py-1.5 shrink-0" title="Sign In">${renderSymbolHtml(signInIcon, 'person')} <span id="header-auth-label" class="${iconShape === 'circle' ? 'sr-only' : 'hidden xl:inline'}">${signInLabel}</span></a><div id="header-user-popmenu" class="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl p-2 z-[9999] hidden flex-col font-sans select-none"><div class="p-3 border-b border-slate-800/80 bg-slate-950/50 rounded-xl mb-1.5 flex items-center gap-3"><div id="popmenu-avatar" class="w-9 h-9 rounded-full aspect-square overflow-hidden bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-sm flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base">person</span></div><div class="min-w-0 flex-1"><div class="text-xs font-bold text-white truncate" id="popmenu-user-name">Guest Visitor</div><div class="text-[10px] text-slate-400 truncate" id="popmenu-user-email">Sign in to access your orders &amp; wallet</div><span id="popmenu-verified-badge" class="hidden items-center gap-1 mt-0.5 px-1.5 py-0.2 rounded-full bg-emerald-950 border border-emerald-800 text-[9px] font-bold text-emerald-400 uppercase tracking-wider"><span class="material-symbols-outlined text-[10px]">verified</span> Verified User</span></div></div><a href="account.html#orders" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-emerald-400">package_2</span><span class="flex-1">My Orders &amp; Tracking</span><span id="popmenu-orders-badge" class="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono text-emerald-400">0</span></a><a href="account.html#tickets" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-indigo-400">support_agent</span><span class="flex-1">Support &amp; Tickets</span></a><a href="account.html#warranty" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-teal-400">verified_user</span><span class="flex-1">Warranty Vault</span></a><a href="account.html#wallet" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-amber-400">account_balance_wallet</span><span class="flex-1">Wallet &amp; Transactions</span><span id="popmenu-wallet-badge" class="px-1.5 py-0.2 rounded-full bg-emerald-950 text-[10px] font-mono text-emerald-400">₹0</span></a><a href="account.html#reviews" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-yellow-400">reviews</span><span class="flex-1">Feedback &amp; Reviews</span></a><a href="account.html#addresses" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-sky-400">home</span><span class="flex-1">Delivery Address Book</span></a><a href="account.html#wishlist" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-rose-400">favorite</span><span class="flex-1">Saved Wishlist</span></a><a href="account.html#profile" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors"><span class="material-symbols-outlined text-base text-purple-400">manage_accounts</span><span class="flex-1">Profile &amp; Security</span></a><div class="border-t border-slate-800/80 my-1"></div><button type="button" id="popmenu-logout-btn" class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 transition-colors cursor-pointer text-left btn-signout"><span class="material-symbols-outlined text-base text-rose-400">logout</span><span>Sign Out</span></button></div></div>`;
    const cartBtnHtml = `<button type="button" aria-label="Shopping Cart" style="order:${getActionOrder('cart')};" class="cart-icon-btn relative text-xs ${shapeClass} ${cartBtnStyle} font-semibold flex items-center gap-1.5 cursor-pointer p-1.5 sm:px-3 sm:py-1.5 shrink-0"><span class="cart-icon inline-flex items-center justify-center">${renderSymbolHtml(cartIcon, 'shopping_cart')}</span> <span class="${iconShape === 'circle' || iconShape === 'simple' ? 'sr-only' : 'hidden xl:inline'}">${cartLabel}</span> <span class="cart-badge px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-mono text-[10px] font-bold leading-none">0</span></button>`;
    const navActiveColor = (node.styles as any)?.navActiveColor || navHoverColor;
    const navActiveStyle = (node.styles as any)?.navActiveStyle || 'underline';
    const searchOrderedHtml = showSearch
      ? searchHtml.replace('sovereign-search-container">', `sovereign-search-container" style="order:${getActionOrder('search')};">`)
      : '';
    const wishlistOrderedHtml = showWishlist
      ? wishlistHtml.replace('id="header-wishlist-btn"', `id="header-wishlist-btn" style="order:${getActionOrder('wishlist')};"`)
      : '';

    return `<header data-component-id="${node.id}" class="sovereign-header border-b border-slate-800 ${navLayout === 'compact-minimal' ? 'px-3 sm:px-5 py-2 sm:py-2.5' : 'px-3 sm:px-6 py-2.5 sm:py-4'} flex flex-col z-[9990] transition-all ${node.props.sticky !== false ? (headerBackdrop === 'glass-blur' ? 'sticky top-0 backdrop-blur-md' : 'sticky top-0') : (headerBackdrop === 'glass-blur' ? 'relative backdrop-blur-md' : 'relative')
      }" data-nav-layout="${navLayout}" data-logo-position="${logoPosition}" data-header-backdrop="${headerBackdrop}" data-nav-active-style="${navActiveStyle}" data-drawer-position="${drawerPosition}" role="banner" style="${headerGrad}background-color:${headerBg};--nav-hover-color:${navHoverColor};--nav-active-color:${navActiveColor};--link-color:${navColor};${headerBorder}${headerShadow}${headerFont}"><style>.sovereign-header[data-component-id="${node.id}"] .sovereign-desktop-nav-link:hover{color:${navHoverColor} !important;}.sovereign-header[data-component-id="${node.id}"] .sovereign-desktop-nav-link.nav-link-active{color:${navActiveColor} !important;font-weight:700 !important;}</style><div class="w-full flex items-center justify-between gap-2 sm:gap-4"><div class="flex items-center gap-2 sm:gap-4 lg:gap-8 min-w-0 ${logoPosition === 'center' ? 'flex-1 justify-between' : navLayout === 'center-nav' || navLayout === 'split-center-logo' ? 'flex-1' : ''} ${navLayout === 'split-center-logo' && logoPosition === 'left' ? 'justify-between mr-3' : ''} ${logoPosition === 'right' ? 'flex-1' : ''}"><button type="button" class="mobile-menu-btn flex lg:hidden items-center justify-center p-2 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 shrink-0 cursor-pointer transition-colors" aria-label="Toggle navigation menu" aria-expanded="false"><svg class="w-5 h-5 hamburger-icon-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg></button><a href="index.html" class="flex items-center min-w-0 truncate max-w-[140px] sm:max-w-xs ${logoPosition === 'center' ? 'order-2 mx-auto' : logoPosition === 'right' ? 'order-last ml-auto' : 'order-1'}">${logoImg}</a><nav aria-label="Primary Navigation" style="gap:${navGap};" class="sovereign-desktop-nav sovereign-nav-links hidden lg:flex items-center min-w-0 ${logoPosition === 'center' || logoPosition === 'right' ? 'order-1' : navLayout === 'center-nav' ? 'order-2 mx-auto justify-center' : 'order-2'}">${navHtml}</nav></div><div class="flex items-center gap-1.5 sm:gap-2.5 text-slate-300 shrink-0 flex-nowrap ${actionsPosition === 'left' ? 'order-first mr-2' : ''}">${headerCtaHtml}${searchOrderedHtml}${authHtml}${wishlistOrderedHtml}${cartBtnHtml}</div></div>${mobileDrawerHtml}${mobileSearchHtml}</header>`;
  },
};

// ==============================================================================
// 3. FOOTER
// ==============================================================================
export const footerDefinition: ComponentDefinition = {
  type: 'footer',
  label: 'Store Footer',
  category: 'navigation',
  defaultProps: {
    logoUrl: '',
    brandName: 'ArtisanCrafts by Priya',
    tagline: 'Generational Indian artistry, curated for sovereign living.',
    col1Subheading: 'Generational Indian artistry, curated for sovereign living.',
    col1Hidden: false,
    col2Heading: 'Explore',
    col2Subheading: 'Handcrafted collections',
    col2Hidden: false,
    col3Heading: 'Atelier Concierge',
    col3Subheading: 'Mon-Sat, 10am - 7pm IST',
    col3Hidden: false,
    col4Heading: 'Stay Updated',
    col4Subheading: 'Subscribe for artisan drops and VIP exhibition invitations.',
    col4Hidden: false,
    showNewsletter: true,
    showSocialLinks: true,
    instagramUrl: 'https://instagram.com',
    twitterUrl: 'https://x.com',
    facebookUrl: 'https://facebook.com',
    youtubeUrl: '',
    whatsappNumber: '+919876543210',
    linkedinUrl: '',
    contactEmail: 'concierge@artisancrafts.in',
    contactPhone: '+91 98765 43210',
    showLegalLinks: true,
    showPaymentBadges: true,
    newsletterLayout: 'stacked',
    footerLayout: '4-col',
    copyrightText: '© 2026 SellerHub Commerce. All rights reserved.',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    color: 'var(--color-muted, #94A3B8)',
    padding: '48px 24px',
    borderColor: 'var(--color-border, #1E293B)',
  },
  editableControls: [
    { name: 'logoUrl', label: 'Footer Brand Logo', type: 'image', category: 'props', helper: 'Upload store logo image for footer' },
    { name: 'brandName', label: 'Brand Name / Heading', type: 'text', category: 'props' },
    { name: 'col1Heading', label: 'Column 1 Heading Override', type: 'text', category: 'props' },
    { name: 'tagline', label: 'Brand Tagline / Subheading', type: 'textarea', category: 'props' },
    { name: 'col1Hidden', label: 'Hide Brand Column', type: 'boolean', category: 'props' },

    { name: 'col2Heading', label: 'Column 2 Heading', type: 'text', category: 'props', defaultValue: 'Explore' },
    { name: 'col2Subheading', label: 'Column 2 Subheading', type: 'text', category: 'props', defaultValue: 'Handcrafted collections' },
    { name: 'menuLinks', label: 'Footer Explore Links (Column 2)', type: 'nav-links', category: 'props', helper: 'Customize footer navigation links shown in Column 2' },
    { name: 'col2Hidden', label: 'Hide Column 2 (Explore)', type: 'boolean', category: 'props' },

    { name: 'col3Heading', label: 'Column 3 Heading', type: 'text', category: 'props', defaultValue: 'Atelier Concierge' },
    { name: 'col3Subheading', label: 'Column 3 Subheading', type: 'text', category: 'props', defaultValue: 'Mon-Sat, 10am - 7pm IST' },
    { name: 'contactEmail', label: 'Support Email', type: 'text', category: 'props' },
    { name: 'contactPhone', label: 'Support Phone', type: 'text', category: 'props' },
    { name: 'col3Hidden', label: 'Hide Column 3 (Concierge)', type: 'boolean', category: 'props' },

    { name: 'col4Heading', label: 'Column 4 Heading', type: 'text', category: 'props', defaultValue: 'Stay Updated' },
    { name: 'col4Subheading', label: 'Column 4 Subheading', type: 'text', category: 'props', defaultValue: 'Subscribe for artisan drops' },
    { name: 'showNewsletter', label: 'Display Newsletter Subscription Form', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'col4Hidden', label: 'Hide Column 4 (Newsletter)', type: 'boolean', category: 'props' },

    { name: 'showSocialLinks', label: 'Display Social Media Links', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'instagramUrl', label: 'Instagram Profile URL', type: 'text', category: 'props' },
    { name: 'twitterUrl', label: 'X (Twitter) URL', type: 'text', category: 'props' },
    { name: 'facebookUrl', label: 'Facebook Page URL', type: 'text', category: 'props' },
    { name: 'youtubeUrl', label: 'YouTube Channel URL', type: 'text', category: 'props' },
    { name: 'whatsappNumber', label: 'WhatsApp Number', type: 'text', category: 'props' },
    { name: 'linkedinUrl', label: 'LinkedIn Profile URL', type: 'text', category: 'props' },

    { name: 'showLegalLinks', label: 'Display Legal Links (Privacy, Terms, Insurance)', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showPaymentBadges', label: 'Show Payment & Security Trust Badges', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'newsletterLayout',
      label: 'Newsletter Form Layout',
      type: 'select',
      category: 'props',
      defaultValue: 'stacked',
      options: [
        { label: 'Stacked (Full-width button)', value: 'stacked' },
        { label: 'Inline (Side-by-side)', value: 'inline' },
      ],
    },
    {
      name: 'footerLayout',
      label: 'Footer Column Layout',
      type: 'select',
      category: 'props',
      defaultValue: '4-col',
      options: [
        { label: '4 Columns (Classic)', value: '4-col' },
        { label: '3 Columns (Compact)', value: '3-col' },
        { label: 'Centered Stack', value: 'centered' },
      ],
    },
    { name: 'copyrightText', label: 'Copyright Notice Text', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Footer Background Color', type: 'color', category: 'styles' },
    { name: 'headingColor', label: 'Footer Heading Color', type: 'color', category: 'styles', defaultValue: '#FFFFFF' },
    { name: 'textColor', label: 'Footer Body Text Color', type: 'color', category: 'styles', defaultValue: '#94A3B8' },
    { name: 'footerLinkColor', label: 'Footer Link Color', type: 'color', category: 'styles', defaultValue: '#CBD5E1' },
    { name: 'footerBorderColor', label: 'Footer Divider Border Color', type: 'color', category: 'styles', defaultValue: '#1E293B' },
    { name: 'accentColor', label: 'Link Hover & Accent Color', type: 'color', category: 'styles', defaultValue: '#10B981' },
    { name: 'ctaBgColor', label: 'Subscribe Button BG Color', type: 'color', category: 'styles', defaultValue: '#10B981' },
    { name: 'ctaTextColor', label: 'Subscribe Button Text Color', type: 'color', category: 'styles', defaultValue: '#020617' },
  ],
  dataBindingSlots: ['settings.storeName', 'settings.email', 'settings.phone', 'store.socialLinks', 'store.logoUrl'],
  allowedParents: ['page'],
  allowedChildren: ['newsletter', 'rich-text'],
  renderer: ({ node, dataContext }) => {
    const [hasMounted, setHasMounted] = useSafeState(false);
    if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      React.useEffect(() => {
        setHasMounted(true);
      }, [setHasMounted]);
    }
    const bound = bindFooter(dataContext?.settings);
    const liveFooterStoreName = String(dataContext?.settings?.storeName || dataContext?.store?.name || bound.storeName || '').trim();
    const rawFooterBrand = String(node.props.brandName || '').trim();
    const isFooterBrandPlaceholder =
      !rawFooterBrand ||
      (/^(artisancrafts|artisancrafts by priya|artisan crafts|sovereign store|my store)$/i.test(rawFooterBrand) &&
        Boolean(liveFooterStoreName) &&
        !/artisancrafts/i.test(liveFooterStoreName));
    const brandName = isFooterBrandPlaceholder
      ? (liveFooterStoreName || rawFooterBrand || 'Online Store')
      : rawFooterBrand;
    const blueprintStoreLogo = hasMounted
      ? useBuilderStore.getState().blueprint?.store?.logoUrl
      : undefined;
    const logoUrl = node.props.logoUrl || dataContext?.settings?.logoUrl || dataContext?.store?.logoUrl || blueprintStoreLogo;
    const contactEmail =
      node.props.contactEmail !== undefined
        ? node.props.contactEmail
        : dataContext?.settings?.email ||
          dataContext?.store?.contactEmail ||
          bound.email ||
          '';
    const contactPhone =
      node.props.contactPhone !== undefined
        ? node.props.contactPhone
        : dataContext?.settings?.phone ||
          dataContext?.store?.contactPhone ||
          bound.phone ||
          '';
    const tagline =
      node.props.tagline !== undefined
        ? node.props.tagline
        : node.props.col1Subheading !== undefined
          ? node.props.col1Subheading
          : 'Generational handcrafted heritage.';
    const copyright =
      node.props.copyrightText && node.props.copyrightText !== '© 2026 SellerHub Commerce. All rights reserved.'
        ? node.props.copyrightText
        : `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`;

    const col1Hidden = !!node.props.col1Hidden;
    const col2Hidden = !!node.props.col2Hidden;
    const col3Hidden = !!node.props.col3Hidden;
    const col4Hidden = !!node.props.col4Hidden;
    const showNewsletter = node.props.showNewsletter !== false;
    const showSocial = node.props.showSocialLinks !== false;
    const showLegal = node.props.showLegalLinks !== false;
    const showPaymentBadges = node.props.showPaymentBadges !== false;
    const newsletterLayout = node.props.newsletterLayout === 'inline' ? 'inline' : 'stacked';
    const footerLayout = node.props.footerLayout || '4-col';

    const col1Heading =
      node.props.col1Heading !== undefined && String(node.props.col1Heading).trim() !== ''
        ? node.props.col1Heading
        : brandName;
    const col2Heading = node.props.col2Heading !== undefined ? node.props.col2Heading : 'Explore';
    const col2Subheading = node.props.col2Subheading || '';
    const col2Links =
      Array.isArray(node.props.menuLinks) && node.props.menuLinks.length > 0
        ? node.props.menuLinks
        : Array.isArray(node.props.links) && node.props.links.length > 0
          ? node.props.links
          : [
              { label: 'Catalog & Shop', href: 'shop.html' },
              { label: 'Artisan Heritage Story', href: 'about.html' },
              { label: 'Frequently Asked Questions', href: 'faq.html' },
              { label: 'Concierge Support', href: 'contact.html' },
            ];
    const col3Heading = node.props.col3Heading !== undefined ? node.props.col3Heading : 'Atelier Concierge';
    const col3Subheading =
      node.props.col3Subheading !== undefined ? node.props.col3Subheading : 'Mon-Sat, 10am - 7pm IST';
    const col4Heading = node.props.col4Heading !== undefined ? node.props.col4Heading : 'Stay Updated';
    const col4Subheading =
      node.props.col4Subheading !== undefined
        ? node.props.col4Subheading
        : 'Subscribe for artisan drops and VIP exhibition invitations.';

    // Social Links (respect explicit empty strings cleared by seller in ContentTab)
    const social = dataContext?.store?.socialLinks || {};
    const instagramUrl = node.props.instagramUrl !== undefined ? node.props.instagramUrl : (social.instagram || '');
    const twitterUrl = node.props.twitterUrl !== undefined ? node.props.twitterUrl : (social.twitter || '');
    const facebookUrl = node.props.facebookUrl !== undefined ? node.props.facebookUrl : (social.facebook || '');
    const youtubeUrl = node.props.youtubeUrl !== undefined ? node.props.youtubeUrl : (social.youtube || '');
    const whatsapp = node.props.whatsappNumber !== undefined ? node.props.whatsappNumber : (social.whatsapp || '');
    const linkedinUrl = node.props.linkedinUrl !== undefined ? node.props.linkedinUrl : (social.linkedin || '');
    const sectionAlign = node.props.sectionAlign || node.styles?.textAlign || 'left';
    const sectionAlignClass =
      sectionAlign === 'center' ? 'text-center' : sectionAlign === 'right' ? 'text-right' : 'text-left';

    const customStyles = convertStylesToCss(node.styles);
    const footerTone = detectSurfaceTone(node.styles?.backgroundColor || (node.styles as any)?.background);
    const fHeadingColor =
      node.styles?.headingColor ||
      (node.styles as any)?.h3Color ||
      (node.styles as any)?.h4Color ||
      undefined;
    const fTextColor = node.styles?.textColor || node.styles?.color || node.styles?.mutedColor || undefined;
    const fLinkColor =
      node.styles?.footerLinkColor ||
      (node.styles as any)?.linkColor ||
      fTextColor ||
      undefined;
    const fAccentColor = node.styles?.accentColor || '#10B981';
    const fBorderColor = node.styles?.footerBorderColor || node.styles?.borderColor || undefined;
    const fCtaBg = node.styles?.ctaBgColor || fAccentColor;
    const fCtaFg = node.styles?.ctaTextColor || '#020617';

    return (
      <footer
        data-component-id={node.id}
        data-component-type={node.type}
        data-align={sectionAlign}
        {...(footerTone ? { 'data-surface-tone': footerTone } : {})}
        role="contentinfo"
        style={{
          ...customStyles,
          ...(fBorderColor ? { borderTopColor: fBorderColor } : {}),
          ...(fLinkColor ? { ['--footer-link-color' as any]: fLinkColor } : {}),
        }}
        className={`sovereign-footer sovereign-footer-${node.id} w-full border-t border-slate-800/80 px-4 sm:px-6 py-8 sm:py-12 text-slate-400 text-xs overflow-hidden`}
      >
        <style dangerouslySetInnerHTML={{ __html: `.sovereign-footer-${node.id} .footer-link:hover, .sovereign-footer[data-component-id="${node.id}"] .footer-link:hover { color: ${fAccentColor} !important; }` }} />
        <div
          className={`mx-auto w-full grid ${footerLayout === 'centered' ? 'grid-cols-1 max-w-2xl text-center' : footerLayout === '3-col' ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4'} gap-6 sm:gap-8 mb-8 ${footerLayout === 'centered' ? 'text-center' : sectionAlignClass}`}
          style={{ maxWidth: footerLayout === 'centered' ? '42rem' : 'var(--max-width, 1280px)' }}
        >
          {/* Column 1: Brand Info & Logo */}
          {!col1Hidden && (() => {
            const fLogoHeight = Number(node.props.footerLogoHeight) || 36;
            const fLogoWidth = node.props.footerLogoWidth ? String(node.props.footerLogoWidth) : 'auto';
            const fLogoFit = (node.props.footerLogoFit || 'contain') as 'contain' | 'cover' | 'fill';
            const fLogoShapeCls =
              node.props.footerLogoShape === 'circle'
                ? 'rounded-full'
                : node.props.footerLogoShape === 'pill'
                  ? 'rounded-full'
                  : node.props.footerLogoShape === 'square'
                    ? 'rounded-none'
                    : 'rounded-lg';
            const fLogoAlign = node.props.footerLogoAlign || (sectionAlign === 'center' ? 'center' : sectionAlign === 'right' ? 'right' : 'left');
            const fLogoAlignCls = fLogoAlign === 'center' ? 'justify-center' : fLogoAlign === 'right' ? 'justify-end' : 'justify-start';
            const fLogoBg = node.props.footerLogoBg || '';
            const fLogoPad = node.props.footerLogoPadding || (fLogoBg ? '6px 10px' : '0px');
            const fLogoBorder = node.props.footerLogoBorder ? `1px solid ${node.props.footerLogoBorder}` : undefined;
            const fLogoOpacity = node.props.footerLogoOpacity !== undefined ? Number(node.props.footerLogoOpacity) : 1;
            const fLogoShowText = node.props.footerLogoShowText !== false;
            const fLogoLink = formatStoreLink(node.props.footerLogoLink || 'index.html');
            const scopedFooterTypoCss = buildScopedTypographyCss(node.id, node.styles);
            return (
            <div className="h-full space-y-3">
              {scopedFooterTypoCss && <style dangerouslySetInnerHTML={{ __html: scopedFooterTypoCss }} />}
              {logoUrl && (
                <div className={`flex ${fLogoAlignCls}`}>
                  <a
                    href={fLogoLink}
                    className={`inline-flex items-center overflow-hidden mb-1 ${fLogoShapeCls}`}
                    style={{
                      backgroundColor: fLogoBg || undefined,
                      padding: fLogoPad,
                      border: fLogoBorder,
                      opacity: Number.isFinite(fLogoOpacity) ? fLogoOpacity : 1,
                    }}
                  >
                    <img
                      src={logoUrl}
                      alt={brandName}
                      style={{
                        height: `${fLogoHeight}px`,
                        width: fLogoWidth,
                        maxWidth: '220px',
                        objectFit: fLogoFit,
                      }}
                      className={fLogoShapeCls}
                    />
                  </a>
                </div>
              )}
              {fLogoShowText && (
                <h3
                  className="sovereign-footer-brand-name font-heading font-bold text-lg text-white"
                  style={{ color: fHeadingColor || undefined }}
                >
                  {col1Heading}
                </h3>
              )}
              <p
                className="text-slate-400 text-xs leading-relaxed max-w-md break-words"
                style={{ color: fTextColor || undefined }}
              >
                {tagline}
              </p>

              {/* Social Media Links with Real SVGs */}
              {showSocial && (
                <div className={`flex flex-wrap items-center gap-3 pt-3 ${sectionAlign === 'center' ? 'justify-center' : sectionAlign === 'right' ? 'justify-end' : 'justify-start'}`}>
                  {instagramUrl && (
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-pink-600/20 hover:text-pink-400 border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                      </svg>
                    </a>
                  )}
                  {twitterUrl && (
                    <a
                      href={twitterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="X (Twitter)"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 hover:text-white border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </a>
                  )}
                  {facebookUrl && (
                    <a
                      href={facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-blue-600/20 hover:text-blue-400 border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.374 14.5 5 15.69 5H18V0h-3.808C10.597 0 9 1.583 9 4.615V8z" />
                      </svg>
                    </a>
                  )}
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-emerald-600/20 hover:text-emerald-400 border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
                      </svg>
                    </a>
                  )}
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="LinkedIn"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-sky-600/20 hover:text-sky-400 border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                      </svg>
                    </a>
                  )}
                  {youtubeUrl && (
                    <a
                      href={youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="YouTube"
                      className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-rose-600/20 hover:text-rose-400 border border-slate-700/80 flex items-center justify-center transition-colors text-slate-300"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </a>
                  )}
                </div>
              )}
            </div>
            );
          })()}

          {/* Column 2: Explore Navigation */}
          {!col2Hidden && (
            <div className="h-full space-y-2">
              <h4
                className="footer-heading font-semibold text-slate-200 uppercase tracking-wider text-[11px]"
                style={fHeadingColor ? { color: fHeadingColor } : undefined}
              >
                {col2Heading}
              </h4>
              {col2Subheading && (
                <p className="text-[11px] text-slate-400 mb-2" style={fTextColor ? { color: fTextColor } : undefined}>{col2Subheading}</p>
              )}
              <ul className="space-y-1.5">
                {col2Links.map((lnk: any, lIdx: number) => (
                  <li key={lIdx}>
                    <a
                      href={formatStoreLink(lnk?.href || '/shop')}
                      target={lnk?.target || '_self'}
                      className="footer-link cursor-pointer transition-colors"
                      style={fLinkColor ? { color: fLinkColor } : undefined}
                    >
                      {lnk?.label || 'Link'}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Column 3: Atelier Concierge Contact */}
          {!col3Hidden && (
            <div className="h-full space-y-2">
              <h4
                className="footer-heading font-semibold text-slate-200 uppercase tracking-wider text-[11px]"
                style={fHeadingColor ? { color: fHeadingColor } : undefined}
              >
                {col3Heading}
              </h4>
              {col3Subheading && (
                <p className="footer-text text-[11px] text-slate-400" style={fTextColor ? { color: fTextColor } : undefined}>{col3Subheading}</p>
              )}
              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  className="footer-link block text-slate-400 break-words no-underline hover:underline"
                  style={fLinkColor ? { color: fLinkColor } : undefined}
                >
                  {contactEmail}
                </a>
              )}
              {contactPhone && (
                <a
                  href={`tel:${contactPhone.replace(/\s+/g, '')}`}
                  className="footer-link block text-slate-400 no-underline hover:underline"
                  style={fLinkColor ? { color: fLinkColor } : undefined}
                >
                  {contactPhone}
                </a>
              )}
              {footerLayout === '3-col' && !col4Hidden && showNewsletter && (
                <form
                  className={`newsletter-form flex gap-2 pt-2 ${newsletterLayout === 'inline' ? 'flex-col sm:flex-row items-stretch' : 'flex-col'}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const box = e.currentTarget.parentElement?.querySelector('.newsletter-success-msg');
                    if (box) box.classList.remove('hidden');
                  }}
                >
                  <input
                    type="email"
                    required
                    placeholder="Enter email for VIP updates..."
                    className="w-full min-w-0 flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: fCtaBg, color: fCtaFg }}
                    className={`${newsletterLayout === 'inline' ? 'sm:w-auto shrink-0 px-4' : 'w-full px-3'} py-1.5 rounded-xl font-bold text-xs shadow-xs transition-opacity hover:opacity-90 cursor-pointer`}
                  >
                    {newsletterLayout === 'inline' ? 'Subscribe' : 'Subscribe to Newsletter'}
                  </button>
                  <p className="newsletter-success-msg hidden text-[11px] font-semibold text-emerald-400 pt-1">
                    Subscribed! Thank you for joining.
                  </p>
                </form>
              )}
            </div>
          )}

          {/* Column 4: Newsletter & Club */}
          {!col4Hidden && !(footerLayout === '3-col' && !col1Hidden && !col2Hidden && !col3Hidden) && (
            <div className="h-full space-y-2.5">
              <h4
                className="footer-heading font-semibold text-slate-200 uppercase tracking-wider text-[11px]"
                style={fHeadingColor ? { color: fHeadingColor } : undefined}
              >
                {col4Heading}
              </h4>
              {col4Subheading && (
                <p className="text-[11px] text-slate-400 leading-relaxed" style={fTextColor ? { color: fTextColor } : undefined}>{col4Subheading}</p>
              )}
              {showNewsletter && (
                <form
                  className={`newsletter-form flex gap-2 pt-1 ${newsletterLayout === 'inline' ? 'flex-col sm:flex-row items-stretch' : 'flex-col'}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const box = e.currentTarget.parentElement?.querySelector('.newsletter-success-msg');
                    if (box) box.classList.remove('hidden');
                  }}
                >
                  <input
                    type="email"
                    required
                    placeholder="Enter email for VIP updates..."
                    className="w-full min-w-0 flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: fCtaBg, color: fCtaFg }}
                    className={`${newsletterLayout === 'inline' ? 'sm:w-auto shrink-0 px-4' : 'w-full px-3'} py-1.5 rounded-xl font-bold text-xs shadow-xs transition-opacity hover:opacity-90 cursor-pointer`}
                  >
                    {newsletterLayout === 'inline' ? 'Subscribe' : 'Subscribe to Newsletter'}
                  </button>
                  <p className="newsletter-success-msg hidden text-[11px] font-semibold text-emerald-400 pt-1">
                    Subscribed! Thank you for joining.
                  </p>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Bottom Bar: Copyright, Trust Badges & Legal */}
        <div
          className={`mx-auto w-full pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-slate-400 text-center sm:text-left footer-bottom ${footerLayout === 'centered' ? 'sm:flex-col' : ''}`}
          style={{
            maxWidth: 'var(--max-width, 1280px)',
            ...(fBorderColor ? { borderTopColor: fBorderColor } : {}),
          }}
        >
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div style={fTextColor ? { color: fTextColor } : undefined}>{copyright}</div>
            {showPaymentBadges && (
              <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Accepted payment methods">
                {['UPI', 'VISA', 'Mastercard', 'RuPay', 'COD', 'SSL'].map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide border border-slate-700/80 bg-slate-900/60 text-slate-300"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>
          {showLegal && (() => {
            let livePol: Record<string, any> = {};
            try {
              const raw = dataContext?.settings?.policies;
              livePol = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
            } catch {
              livePol = {};
            }
            const customFooterLinks = Array.isArray(livePol.customSections)
              ? livePol.customSections.filter((s: any) => s && s.title && s.status !== 'draft' && s.showInFooter !== false)
              : [];
            return (
              <div className="flex flex-wrap justify-center sm:justify-start gap-4">
                <a href="privacy.html" className="footer-link cursor-pointer transition-colors" style={fLinkColor ? { color: fLinkColor } : undefined}>{livePol.privacyTitle ? 'Privacy Policy' : 'Privacy Policy'}</a>
                <a href="terms.html" className="footer-link cursor-pointer transition-colors" style={fLinkColor ? { color: fLinkColor } : undefined}>Terms of Service</a>
                <a href="transit-insurance.html" className="footer-link cursor-pointer transition-colors" style={fLinkColor ? { color: fLinkColor } : undefined}>Transit Insurance</a>
                <a href="faq.html" className="footer-link cursor-pointer transition-colors" style={fLinkColor ? { color: fLinkColor } : undefined}>FAQ</a>
                {customFooterLinks.map((sec: any, idx: number) => {
                  const cleanSlug = String(sec.slug || sec.title || 'custom')
                    .toLowerCase()
                    .replace(/^\/+/, '')
                    .replace(/\.html$/i, '')
                    .replace(/[^a-z0-9-]+/g, '-') || 'custom-policy';
                  return (
                    <a key={sec.id || idx} href={`${cleanSlug}.html`} className="footer-link cursor-pointer transition-colors" style={fLinkColor ? { color: fLinkColor } : undefined}>
                      {sec.title}
                    </a>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </footer>
    );
  },
  exportTemplate: (node, dataContext) => {
    const brand = node.props.col1Heading || node.props.brandName || dataContext?.store?.name || dataContext?.settings?.storeName || 'Online Store';
    const resolvedFooterExportLogo =
      node.props.logoUrl ||
      dataContext?.settings?.logoUrl ||
      dataContext?.store?.logoUrl ||
      '';
    const fLogoHeight = Number(node.props.footerLogoHeight) || 36;
    const fLogoWidth = node.props.footerLogoWidth ? String(node.props.footerLogoWidth) : 'auto';
    const fLogoFit = node.props.footerLogoFit || 'contain';
    const fLogoShapeCls =
      node.props.footerLogoShape === 'circle'
        ? 'rounded-full'
        : node.props.footerLogoShape === 'pill'
          ? 'rounded-full'
          : node.props.footerLogoShape === 'square'
            ? 'rounded-none'
            : 'rounded-lg';
    const fLogoAlign = node.props.footerLogoAlign || (node.props.sectionAlign === 'center' ? 'center' : node.props.sectionAlign === 'right' ? 'right' : 'left');
    const fLogoAlignCls = fLogoAlign === 'center' ? 'justify-center' : fLogoAlign === 'right' ? 'justify-end' : 'justify-start';
    const fLogoBg = node.props.footerLogoBg || '';
    const fLogoPad = node.props.footerLogoPadding || (fLogoBg ? '6px 10px' : '0px');
    const fLogoBorder = node.props.footerLogoBorder ? `border:1px solid ${node.props.footerLogoBorder};` : '';
    const fLogoOpacity = node.props.footerLogoOpacity !== undefined ? Number(node.props.footerLogoOpacity) : 1;
    const fLogoShowText = node.props.footerLogoShowText !== false;
    const fLogoLink = formatStoreLink(node.props.footerLogoLink || 'index.html');
    const logoImg = resolvedFooterExportLogo
      ? `<div class="flex ${fLogoAlignCls}"><a href="${fLogoLink}" class="inline-flex items-center overflow-hidden mb-1 ${fLogoShapeCls}" style="${fLogoBg ? `background-color:${fLogoBg};` : ''}padding:${fLogoPad};${fLogoBorder}opacity:${Number.isFinite(fLogoOpacity) ? fLogoOpacity : 1};"><img src="${resolvedFooterExportLogo}" alt="${brand}" class="${fLogoShapeCls}" style="height:${fLogoHeight}px;width:${fLogoWidth};max-width:220px;object-fit:${fLogoFit};" /></a></div>`
      : '';
    const scopedFooterTypoCss = buildScopedTypographyCss(node.id, node.styles);
    const tagline =
      node.props.col1Subheading !== undefined
        ? node.props.col1Subheading
        : node.props.tagline !== undefined
          ? node.props.tagline
          : 'Generational handcrafted heritage.';
    const copyright =
      node.props.copyrightText !== undefined
        ? node.props.copyrightText
        : `© ${new Date().getFullYear()} ${brand}. All rights reserved.`;

    const col1Hidden = !!node.props.col1Hidden;
    const col2Hidden = !!node.props.col2Hidden;
    const col3Hidden = !!node.props.col3Hidden;
    const col4Hidden = !!node.props.col4Hidden;
    const showNewsletter = node.props.showNewsletter !== false;
    const showLegal = node.props.showLegalLinks !== false;
    const showSocial = node.props.showSocialLinks !== false;
    const showPaymentBadges = node.props.showPaymentBadges !== false;
    const newsletterLayout = node.props.newsletterLayout === 'inline' ? 'inline' : 'stacked';
    const footerLayout = node.props.footerLayout || '4-col';

    const col1Heading =
      node.props.col1Heading !== undefined && String(node.props.col1Heading).trim() !== ''
        ? node.props.col1Heading
        : brand;
    const col2Heading = node.props.col2Heading !== undefined ? node.props.col2Heading : 'Explore';
    const col2Subheading = node.props.col2Subheading || '';
    const col2Links =
      Array.isArray(node.props.menuLinks) && node.props.menuLinks.length > 0
        ? node.props.menuLinks
        : Array.isArray(node.props.links) && node.props.links.length > 0
          ? node.props.links
          : [
              { label: 'Catalog & Shop', href: 'shop.html' },
              { label: 'About Us', href: 'about.html' },
              { label: 'Frequently Asked Questions', href: 'faq.html' },
              { label: 'Support & Contact', href: 'contact.html' },
            ];
    const col3Heading = node.props.col3Heading !== undefined ? node.props.col3Heading : 'Customer Care';
    const col3Subheading =
      node.props.col3Subheading !== undefined ? node.props.col3Subheading : 'Mon-Sat, 10am - 7pm IST';
    const col4Heading = node.props.col4Heading !== undefined ? node.props.col4Heading : 'Stay Updated';
    const col4Subheading =
      node.props.col4Subheading !== undefined
        ? node.props.col4Subheading
        : 'Subscribe for new arrivals and exclusive store updates.';
    const contactEmail = node.props.contactEmail !== undefined ? node.props.contactEmail : 'support@store.com';
    const contactPhone = node.props.contactPhone !== undefined ? node.props.contactPhone : '+91 98765 43210';

    const fHeading = (node.styles as any)?.headingColor || (node.styles as any)?.h3Color || (node.styles as any)?.h4Color || 'var(--heading-color, var(--color-text, #F8FAFC))';
    const fText = (node.styles as any)?.textColor || (node.styles as any)?.color || (node.styles as any)?.mutedColor || 'var(--text-color, var(--color-muted, #94A3B8))';
    const fLink = (node.styles as any)?.footerLinkColor || (node.styles as any)?.linkColor || (node.styles as any)?.textColor || 'var(--footer-link-color, var(--color-muted, #CBD5E1))';
    const fAccent = (node.styles as any)?.accentColor || 'var(--color-primary, #10B981)';
    const fBorder = (node.styles as any)?.footerBorderColor || (node.styles as any)?.borderColor || 'var(--color-border, #1E293B)';
    const fBg = node.styles.backgroundColor || 'var(--color-surface, #0F172A)';
    const fGrad = (node.styles as any)?.background ? `background:${(node.styles as any).background};` : '';
    const fPad = node.styles.padding ? `padding:${node.styles.padding};` : '';
    const fFont = (node.styles as any)?.fontFamily ? `font-family:${(node.styles as any).fontFamily};` : '';
    const fCtaBg = (node.styles as any)?.ctaBgColor || fAccent;
    const fCtaFg = (node.styles as any)?.ctaTextColor || '#020617';
    const fAlign = footerLayout === 'centered' ? 'center' : (node.props.sectionAlign || node.styles?.textAlign || 'left');
    const fAlignClass = fAlign === 'center' ? 'text-center' : fAlign === 'right' ? 'text-right' : 'text-left';
    const fGridCols = footerLayout === 'centered'
      ? 'grid-cols-1 max-w-2xl'
      : footerLayout === '3-col'
        ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4';

    const socialIconClass = 'w-9 h-9 rounded-full border inline-flex items-center justify-center transition-all hover:-translate-y-0.5';
    const socialIconStyle = `border-color:${fBorder};color:${fLink};background:rgba(148,163,184,0.08);`;
    const socialLinksHtml = showSocial
      ? `<div class="flex flex-wrap items-center gap-2.5 pt-2 ${fAlign === 'center' ? 'justify-center' : fAlign === 'right' ? 'justify-end' : 'justify-start'}">${node.props.instagramUrl ? `<a href="${node.props.instagramUrl}" target="_blank" rel="noopener noreferrer" aria-label="Instagram" class="${socialIconClass} hover:text-pink-400" style="${socialIconStyle}"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></a>` : ''
      }${node.props.twitterUrl ? `<a href="${node.props.twitterUrl}" target="_blank" rel="noopener noreferrer" aria-label="X" class="${socialIconClass} hover:text-white" style="${socialIconStyle}"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>` : ''
      }${node.props.facebookUrl ? `<a href="${node.props.facebookUrl}" target="_blank" rel="noopener noreferrer" aria-label="Facebook" class="${socialIconClass} hover:text-blue-400" style="${socialIconStyle}"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4z"/></svg></a>` : ''
      }${node.props.linkedinUrl ? `<a href="${node.props.linkedinUrl}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" class="${socialIconClass} hover:text-sky-400" style="${socialIconStyle}"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z"/></svg></a>` : ''
      }${node.props.youtubeUrl ? `<a href="${node.props.youtubeUrl}" target="_blank" rel="noopener noreferrer" aria-label="YouTube" class="${socialIconClass} hover:text-rose-400" style="${socialIconStyle}"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42A2.5 2.5 0 0 0 2.42 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .42 4.81 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.42-4.81zM10 15V9l5.2 3z"/></svg></a>` : ''
      }${node.props.whatsappNumber ? `<a href="https://wa.me/${String(node.props.whatsappNumber).replace(/[^0-9]/g, '')}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" class="${socialIconClass} hover:text-emerald-400" style="${socialIconStyle}"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></a>` : ''
      }</div>`
      : '';

    const col2LinksHtml = col2Links
      .map(
        (lnk: any) =>
          `<li><a href="${formatStoreLink(lnk?.href || '/shop')}" class="footer-link transition-colors" style="color:${fLink};">${lnk?.label || 'Link'}</a></li>`
      )
      .join('');

    const newsletterFormClass = newsletterLayout === 'inline'
      ? 'newsletter-form flex flex-col sm:flex-row items-stretch gap-2 pt-1'
      : 'newsletter-form flex flex-col gap-2 pt-1';
    const newsletterBtnClass = newsletterLayout === 'inline'
      ? 'sm:w-auto shrink-0 px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition-opacity hover:opacity-90 cursor-pointer'
      : 'w-full px-3.5 py-2 rounded-xl font-bold text-xs shadow-xs transition-opacity hover:opacity-90 cursor-pointer';

    const col1Html = !col1Hidden ? `<div class="h-full space-y-3">${logoImg}${fLogoShowText ? `<p class="sovereign-footer-brand-name font-bold text-base" style="color:${fHeading};">${col1Heading}</p>` : ''}<p class="text-xs leading-relaxed" style="color:${fText};">${tagline}</p>${socialLinksHtml}</div>` : '';
    const col2Html = !col2Hidden ? `<div class="h-full space-y-2"><h4 class="font-semibold uppercase tracking-wider text-[11px]" style="color:${fHeading};">${col2Heading}</h4>${col2Subheading ? `<p class="text-[11px]" style="color:${fText};">${col2Subheading}</p>` : ''}<ul class="space-y-1.5 text-xs">${col2LinksHtml}</ul></div>` : '';
    const col3Html = !col3Hidden ? `<div class="h-full space-y-2"><h4 class="font-semibold uppercase tracking-wider text-[11px]" style="color:${fHeading};">${col3Heading}</h4>${col3Subheading ? `<p class="text-[11px]" style="color:${fText};">${col3Subheading}</p>` : ''}${contactEmail ? `<p class="text-xs break-words"><a href="mailto:${contactEmail}" class="footer-link transition-colors" style="color:${fLink};">${contactEmail}</a></p>` : ''}${contactPhone ? `<p class="text-xs"><a href="tel:${String(contactPhone).replace(/[^0-9+]/g, '')}" class="footer-link transition-colors" style="color:${fLink};">${contactPhone}</a></p>` : ''}</div>` : '';
    const col4Html = !col4Hidden ? `<div class="h-full space-y-2.5"><h4 class="font-semibold uppercase tracking-wider text-[11px]" style="color:${fHeading};">${col4Heading}</h4>${col4Subheading ? `<p class="text-[11px]" style="color:${fText};">${col4Subheading}</p>` : ''}${showNewsletter ? `<form class="${newsletterFormClass}" onsubmit="event.preventDefault();"><input type="email" required aria-label="Email address" placeholder="Enter email for VIP updates..." class="w-full min-w-0 flex-1 rounded-xl px-3 py-2 text-xs outline-none border transition-colors focus:border-emerald-500" style="background:rgba(15,23,42,0.08);border-color:${fBorder};color:${fHeading};" /><button type="submit" style="background-color:${fCtaBg};color:${fCtaFg};" class="${newsletterBtnClass}">Subscribe</button></form><p class="newsletter-success-msg text-[11px] text-emerald-400 font-semibold hidden pt-1">✓ Thank you for subscribing! Your updates are confirmed.</p>` : ''}</div>` : '';

    const paymentBadgesHtml = showPaymentBadges
      ? `<div class="sovereign-payment-badges flex flex-wrap items-center justify-center gap-1.5" aria-label="Accepted payment methods">${['UPI', 'VISA', 'Mastercard', 'RuPay', 'COD', 'SSL'].map((b) => `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide border" style="border-color:${fBorder};color:${fText};background:rgba(148,163,184,0.08);">${b}</span>`).join('')}</div>`
      : '';

    const legalHtml = showLegal ? `<div class="flex justify-center sm:justify-start flex-wrap gap-4 text-xs"><a href="privacy.html" class="footer-link transition-colors" style="color:${fLink};">Privacy Policy</a><a href="terms.html" class="footer-link transition-colors" style="color:${fLink};">Terms of Service</a><a href="transit-insurance.html" class="footer-link transition-colors" style="color:${fLink};">Transit Insurance</a><a href="faq.html" class="footer-link transition-colors" style="color:${fLink};">FAQ</a></div>` : '';

    return `<footer data-component-id="${node.id}" data-align="${fAlign}" data-footer-layout="${footerLayout}" class="sovereign-footer border-t px-4 sm:px-8 py-10 text-xs" style="${fGrad}background-color:${fBg};border-top-color:${fBorder};color:${fText};${fPad}${fFont}"><style>.sovereign-footer[data-component-id="${node.id}"] .footer-link:hover{color:${fAccent} !important;}${scopedFooterTypoCss}</style><div class="mx-auto w-full grid ${fGridCols} gap-8 mb-8 ${fAlignClass}" style="max-width:var(--max-width, 1280px);">${col1Html}${col2Html}${col3Html}${col4Html}</div><div class="mx-auto w-full pt-6 border-t flex flex-col ${footerLayout === 'centered' ? '' : 'sm:flex-row'} justify-between items-center gap-4 text-center sm:text-left footer-bottom" style="max-width:var(--max-width, 1280px);border-top-color:${fBorder};"><div class="flex flex-col sm:flex-row items-center gap-3"><div>${copyright}</div>${paymentBadgesHtml}</div>${legalHtml}</div></footer>`;
  },
};
