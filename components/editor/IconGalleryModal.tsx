'use client';

import React, { useState, useMemo } from 'react';
import { useEditorStore } from '@/stores/editor-store';

export interface IconPresetItem {
  icon: string; // Google Material Symbol identifier (e.g. "shopping_bag")
  name: string; // Human-friendly label
  category: 'commerce' | 'trust' | 'craft' | 'actions' | 'navigation' | 'contact' | 'user' | 'media';
  keywords: string[];
}

export const ICON_PRESETS: IconPresetItem[] = [
  // 1. Commerce & Shopping
  { icon: 'shopping_bag', name: 'Shopping Bag', category: 'commerce', keywords: ['bag', 'shopping', 'store', 'cart', 'buy'] },
  { icon: 'shopping_cart', name: 'Shopping Cart', category: 'commerce', keywords: ['cart', 'trolley', 'checkout', 'basket'] },
  { icon: 'storefront', name: 'Storefront Atelier', category: 'commerce', keywords: ['store', 'shop', 'market', 'boutique', 'merchant'] },
  { icon: 'payments', name: 'Secure Payments', category: 'commerce', keywords: ['pay', 'card', 'checkout', 'money', 'cash', 'upi'] },
  { icon: 'credit_card', name: 'Payment Card', category: 'commerce', keywords: ['card', 'visa', 'mastercard', 'debit', 'rupay'] },
  { icon: 'currency_rupee', name: 'Rupee Currency', category: 'commerce', keywords: ['rupee', 'inr', 'price', 'cost', 'money', 'amount'] },
  { icon: 'receipt_long', name: 'Tax Invoice', category: 'commerce', keywords: ['bill', 'receipt', 'invoice', 'gst', 'order'] },
  { icon: 'inventory_2', name: 'Stock Inventory', category: 'commerce', keywords: ['inventory', 'box', 'stock', 'archive', 'warehouse'] },
  { icon: 'local_shipping', name: 'Express Shipping', category: 'commerce', keywords: ['truck', 'shipping', 'delivery', 'courier', 'dispatch', 'fast'] },
  { icon: 'package_2', name: 'Parcel Package', category: 'commerce', keywords: ['package', 'box', 'parcel', 'dispatch'] },
  { icon: 'sell', name: 'Price Tag / Offer', category: 'commerce', keywords: ['tag', 'discount', 'sale', 'offer', 'deal', 'promo'] },
  { icon: 'loyalty', name: 'User Loyalty', category: 'commerce', keywords: ['tag', 'loyalty', 'reward', 'points', 'membership'] },
  { icon: 'redeem', name: 'Gift Voucher', category: 'commerce', keywords: ['gift', 'present', 'voucher', 'coupon', 'festive'] },
  { icon: 'account_balance_wallet', name: 'Digital Wallet', category: 'commerce', keywords: ['wallet', 'money', 'balance', 'credit'] },
  { icon: 'point_of_sale', name: 'Point of Sale', category: 'commerce', keywords: ['pos', 'counter', 'checkout', 'register'] },
  { icon: 'price_check', name: 'Price Verified', category: 'commerce', keywords: ['price', 'verified', 'check', 'fair', 'gi'] },
  { icon: 'qr_code_2', name: 'Instant QR Pay', category: 'commerce', keywords: ['qr', 'code', 'scan', 'upi', 'phonepe', 'gpay'] },
  { icon: 'paid', name: 'Gold Coin', category: 'commerce', keywords: ['coin', 'cash', 'gold', 'mohur', 'currency'] },
  { icon: 'shopping_basket', name: 'Artisan Basket', category: 'commerce', keywords: ['basket', 'carry', 'items', 'market'] },
  { icon: 'savings', name: 'Treasury Savings', category: 'commerce', keywords: ['savings', 'piggy', 'discount', 'vault'] },
  { icon: 'order_approve', name: 'Order Approved', category: 'commerce', keywords: ['order', 'approved', 'success', 'confirmed'] },
  { icon: 'local_offer', name: 'Special Promotion', category: 'commerce', keywords: ['offer', 'promo', 'festive', 'coupon'] },

  // 2. Trust & Badges
  { icon: 'verified', name: 'GI Tag Verified', category: 'trust', keywords: ['verified', 'authentic', 'gi tag', 'certified', 'badge', 'check'] },
  { icon: 'verified_user', name: 'Artisan Certified', category: 'trust', keywords: ['user', 'verified', 'artisan', 'master', 'guild'] },
  { icon: 'security', name: 'Shield Security', category: 'trust', keywords: ['shield', 'safe', 'protect', 'secure', 'guard'] },
  { icon: 'shield', name: 'Safe Checkout', category: 'trust', keywords: ['shield', 'insurance', 'safety', 'protection'] },
  { icon: 'workspace_premium', name: 'Imperial Heritage Guild', category: 'trust', keywords: ['premium', 'gold', 'award', 'medal', 'royal'] },
  { icon: 'military_tech', name: 'Honor Medal', category: 'trust', keywords: ['medal', 'ribbon', 'craft', 'distinction'] },
  { icon: 'gavel', name: 'Legal Provenance', category: 'trust', keywords: ['gavel', 'law', 'certified', 'heritage', 'authenticity'] },
  { icon: 'lock', name: '256-Bit SSL Secured', category: 'trust', keywords: ['lock', 'ssl', 'encryption', 'private', 'secure'] },
  { icon: 'lock_person', name: 'Privacy Guaranteed', category: 'trust', keywords: ['privacy', 'person', 'gdpr', 'secure'] },
  { icon: 'star', name: '5-Star Artisan Rating', category: 'trust', keywords: ['star', 'rating', 'review', 'top', 'grade', 'favorite'] },
  { icon: 'award_star', name: 'National Craft Award', category: 'trust', keywords: ['star', 'award', 'honor', 'distinction'] },
  { icon: 'grade', name: 'Grade A Distinction', category: 'trust', keywords: ['grade', 'star', 'quality', 'distinction'] },
  { icon: 'eco', name: '100% Organic & Pure', category: 'trust', keywords: ['eco', 'leaf', 'nature', 'sustainable', 'pure', 'green'] },
  { icon: 'health_and_safety', name: 'Hygienic Crafting', category: 'trust', keywords: ['health', 'safety', 'pure', 'sanitized'] },
  { icon: 'policy', name: 'SellerHub Guarantee', category: 'trust', keywords: ['policy', 'shield', 'assurance', 'promise'] },
  { icon: 'privacy_tip', name: 'Data Protection Tip', category: 'trust', keywords: ['privacy', 'info', 'safe', 'gdpr'] },
  { icon: 'thumb_up', name: 'User Endorsed', category: 'trust', keywords: ['like', 'recommend', 'approve', 'thumbs up'] },
  { icon: 'task_alt', name: 'Passed Guild QC', category: 'trust', keywords: ['qc', 'quality', 'check', 'approved', 'pass'] },

  // 3. Craft & Heritage
  { icon: 'palette', name: 'Color Palette Studio', category: 'craft', keywords: ['art', 'palette', 'paint', 'color', 'folk', 'madhubani'] },
  { icon: 'brush', name: 'Miniature Art Brush', category: 'craft', keywords: ['brush', 'paint', 'canvas', 'illustration'] },
  { icon: 'auto_awesome', name: 'Imperial Sparkle', category: 'craft', keywords: ['sparkle', 'magic', 'shine', 'brilliant', 'glow', 'ai'] },
  { icon: 'diamond', name: 'Kundan Gemstone', category: 'craft', keywords: ['diamond', 'gem', 'jewelry', 'crystal', 'precious', 'royal'] },
  { icon: 'draw', name: 'Hand-Drawn Motif', category: 'craft', keywords: ['draw', 'sketch', 'pattern', 'design', 'motif'] },
  { icon: 'handyman', name: 'Master Craftsman Tools', category: 'craft', keywords: ['tools', 'craft', 'maker', 'artisan', 'handyman'] },
  { icon: 'carpenter', name: 'Walnut Wood Carving', category: 'craft', keywords: ['wood', 'carpenter', 'carving', 'timber', 'furniture'] },
  { icon: 'precision_manufacturing', name: 'Moradabad Brass Casting', category: 'craft', keywords: ['brass', 'casting', 'metal', 'forge', 'bronze'] },
  { icon: 'color_lens', name: 'Jaipur Blue Pottery Glaze', category: 'craft', keywords: ['pottery', 'glaze', 'colors', 'ceramic'] },
  { icon: 'architecture', name: 'Heritage Architecture', category: 'craft', keywords: ['monument', 'temple', 'palace', 'heritage', 'ruler'] },
  { icon: 'design_services', name: 'Bespoke Commission', category: 'craft', keywords: ['custom', 'design', 'tailor', 'commission', 'bespoke'] },
  { icon: 'flare', name: 'Diya Flame / Zari Spark', category: 'craft', keywords: ['flame', 'diya', 'light', 'zari', 'gold', 'spark'] },
  { icon: 'interests', name: 'Tribal Geometric Forms', category: 'craft', keywords: ['shapes', 'tribal', 'dhokra', 'geometric'] },
  { icon: 'content_cut', name: 'Pashmina Shear & Loom', category: 'craft', keywords: ['scissors', 'fabric', 'loom', 'textile', 'pashmina', 'silk'] },
  { icon: 'auto_fix_high', name: 'Restoration Wand', category: 'craft', keywords: ['magic', 'restore', 'fix', 'polish'] },
  { icon: 'water_drop', name: 'Natural Vegetable Dyes', category: 'craft', keywords: ['drop', 'water', 'dye', 'indigo', 'natural'] },
  { icon: 'yard', name: 'Mysore Sandalwood Flora', category: 'craft', keywords: ['flora', 'plant', 'sandalwood', 'natural'] },

  // 4. Actions & Controls
  { icon: 'search', name: 'Search Catalog', category: 'actions', keywords: ['search', 'find', 'explore', 'lookup', 'magnifier'] },
  { icon: 'tune', name: 'Filter & Refine', category: 'actions', keywords: ['filter', 'tune', 'adjust', 'sliders', 'settings'] },
  { icon: 'filter_alt', name: 'Category Filter', category: 'actions', keywords: ['funnel', 'filter', 'sort', 'refine'] },
  { icon: 'favorite', name: 'Wishlist Loved', category: 'actions', keywords: ['heart', 'love', 'favorite', 'like', 'wishlist'] },
  { icon: 'favorite_border', name: 'Add to Wishlist', category: 'actions', keywords: ['heart', 'outline', 'save', 'wishlist'] },
  { icon: 'bookmark', name: 'Bookmark Creation', category: 'actions', keywords: ['bookmark', 'save', 'flag', 'remember'] },
  { icon: 'share', name: 'Share with Users', category: 'actions', keywords: ['share', 'social', 'forward', 'send'] },
  { icon: 'refresh', name: 'Sync & Refresh', category: 'actions', keywords: ['reload', 'refresh', 'sync', 'update'] },
  { icon: 'download', name: 'Download Certificate', category: 'actions', keywords: ['download', 'save', 'export', 'pdf'] },
  { icon: 'upload', name: 'Upload Provenance', category: 'actions', keywords: ['upload', 'file', 'import', 'media'] },
  { icon: 'content_copy', name: 'Copy Link / Token', category: 'actions', keywords: ['copy', 'duplicate', 'clipboard'] },
  { icon: 'delete', name: 'Remove Item', category: 'actions', keywords: ['delete', 'trash', 'remove', 'clear'] },
  { icon: 'edit', name: 'Customize / Edit', category: 'actions', keywords: ['edit', 'pencil', 'modify', 'write'] },
  { icon: 'add', name: 'Add New', category: 'actions', keywords: ['plus', 'add', 'create', 'new'] },
  { icon: 'remove', name: 'Reduce Count', category: 'actions', keywords: ['minus', 'remove', 'decrement'] },
  { icon: 'check_circle', name: 'Action Completed', category: 'actions', keywords: ['check', 'done', 'success', 'circle'] },
  { icon: 'cancel', name: 'Cancel / Dismiss', category: 'actions', keywords: ['cancel', 'close', 'dismiss', 'x'] },
  { icon: 'help', name: 'Customer Help', category: 'actions', keywords: ['help', 'faq', 'support', 'question'] },
  { icon: 'info', name: 'Provenance Info', category: 'actions', keywords: ['info', 'details', 'specifications'] },
  { icon: 'bolt', name: 'Lightning Dispatch', category: 'actions', keywords: ['fast', 'flash', 'lightning', 'instant'] },
  { icon: 'zoom_in', name: 'Zoom High-Res', category: 'actions', keywords: ['zoom', 'magnify', 'inspect', 'detail'] },
  { icon: 'visibility', name: 'View Item', category: 'actions', keywords: ['eye', 'view', 'show', 'preview'] },
  { icon: 'visibility_off', name: 'Hide Item', category: 'actions', keywords: ['hidden', 'eye', 'private', 'mask'] },
  { icon: 'rocket_launch', name: 'Launch / Publish', category: 'actions', keywords: ['rocket', 'launch', 'publish', 'deploy', 'live'] },
  { icon: 'save', name: 'Save Draft', category: 'actions', keywords: ['save', 'disk', 'store', 'preserve'] },

  // 5. Navigation & Layout
  { icon: 'home', name: 'Storefront Home', category: 'navigation', keywords: ['home', 'main', 'start', 'index'] },
  { icon: 'explore', name: 'Explore Collections', category: 'navigation', keywords: ['compass', 'discover', 'explore', 'catalog'] },
  { icon: 'dashboard', name: 'Seller Dashboard', category: 'navigation', keywords: ['dashboard', 'admin', 'panel', 'overview'] },
  { icon: 'menu', name: 'Navigation Menu', category: 'navigation', keywords: ['hamburger', 'menu', 'bars', 'nav'] },
  { icon: 'close', name: 'Close Menu', category: 'navigation', keywords: ['x', 'close', 'exit'] },
  { icon: 'arrow_forward', name: 'Next Step', category: 'navigation', keywords: ['arrow', 'next', 'forward', 'right'] },
  { icon: 'arrow_back', name: 'Previous Page', category: 'navigation', keywords: ['back', 'previous', 'return', 'left'] },
  { icon: 'arrow_upward', name: 'Scroll to Top', category: 'navigation', keywords: ['up', 'top', 'ascend'] },
  { icon: 'arrow_downward', name: 'Scroll Down', category: 'navigation', keywords: ['down', 'bottom', 'descend'] },
  { icon: 'expand_more', name: 'Expand Dropdown', category: 'navigation', keywords: ['chevron', 'dropdown', 'more', 'down'] },
  { icon: 'expand_less', name: 'Collapse Dropdown', category: 'navigation', keywords: ['chevron', 'collapse', 'less', 'up'] },
  { icon: 'chevron_right', name: 'Breadcrumb Forward', category: 'navigation', keywords: ['chevron', 'right', 'next'] },
  { icon: 'chevron_left', name: 'Breadcrumb Back', category: 'navigation', keywords: ['chevron', 'left', 'back'] },
  { icon: 'location_on', name: 'Craft Origin Pin', category: 'navigation', keywords: ['pin', 'map', 'origin', 'location', 'gps', 'city'] },
  { icon: 'map', name: 'Regional Artisan Map', category: 'navigation', keywords: ['map', 'route', 'region', 'cluster'] },
  { icon: 'near_me', name: 'Locate Nearest Atelier', category: 'navigation', keywords: ['near', 'gps', 'direction', 'distance'] },
  { icon: 'view_quilt', name: 'Masonry Gallery', category: 'navigation', keywords: ['grid', 'layout', 'tiles', 'quilt'] },
  { icon: 'grid_view', name: 'Product Grid', category: 'navigation', keywords: ['grid', 'columns', 'cards', 'matrix'] },
  { icon: 'view_agenda', name: 'List View', category: 'navigation', keywords: ['list', 'agenda', 'rows', 'feed'] },
  { icon: 'aspect_ratio', name: 'Aspect Ratio Ratio', category: 'navigation', keywords: ['ratio', 'screen', 'format', 'dimensions'] },

  // 6. User & Identity
  { icon: 'account_circle', name: 'User Profile', category: 'user', keywords: ['user', 'account', 'profile', 'avatar'] },
  { icon: 'person', name: 'Customer Sign In', category: 'user', keywords: ['person', 'user', 'sign in', 'login', 'auth'] },
  { icon: 'group', name: 'Artisan Guild Members', category: 'user', keywords: ['community', 'team', 'guild', 'members'] },
  { icon: 'badge', name: 'Master Artisan ID', category: 'user', keywords: ['id', 'card', 'badge', 'credential'] },
  { icon: 'fingerprint', name: 'Biometric Security', category: 'user', keywords: ['fingerprint', 'auth', 'passkey', 'security'] },
  { icon: 'login', name: 'Sign In Account', category: 'user', keywords: ['login', 'enter', 'door', 'access'] },
  { icon: 'logout', name: 'Sign Out Account', category: 'user', keywords: ['logout', 'exit', 'leave'] },
  { icon: 'manage_accounts', name: 'Account Settings', category: 'user', keywords: ['settings', 'preferences', 'profile', 'user'] },
  { icon: 'switch_account', name: 'Switch Atelier Profile', category: 'user', keywords: ['switch', 'change', 'profile', 'swap'] },

  // 7. Communication & Contact
  { icon: 'chat', name: 'Artisan Live Chat', category: 'contact', keywords: ['chat', 'message', 'conversation', 'talk'] },
  { icon: 'forum', name: 'Guild Discussion', category: 'contact', keywords: ['forum', 'community', 'discussion', 'replies'] },
  { icon: 'mail', name: 'Postal Dispatch Mail', category: 'contact', keywords: ['email', 'mail', 'letter', 'envelope', 'inquiry'] },
  { icon: 'call', name: 'Telephone Concierge', category: 'contact', keywords: ['phone', 'call', 'support', 'helpline', 'contact'] },
  { icon: 'support_agent', name: 'Dedicated Concierge', category: 'contact', keywords: ['concierge', 'agent', 'support', 'helpdesk', 'headset'] },
  { icon: 'mark_chat_unread', name: 'Unread User Message', category: 'contact', keywords: ['unread', 'chat', 'notification', 'badge'] },
  { icon: 'notifications', name: 'Dispatches & Alerts', category: 'contact', keywords: ['bell', 'alert', 'notice', 'announcement'] },
  { icon: 'send', name: 'Dispatch Enquiry', category: 'contact', keywords: ['send', 'submit', 'arrow', 'paperplane'] },
  { icon: 'question_answer', name: 'Craft Q&A', category: 'contact', keywords: ['qa', 'faq', 'answers', 'inquiries'] },
  { icon: 'headset_mic', name: 'Voice Concierge', category: 'contact', keywords: ['voice', 'headset', 'audio', 'call'] },

  // 8. Media & Showcase
  { icon: 'image', name: 'High-Res Photo', category: 'media', keywords: ['photo', 'picture', 'image', 'gallery', 'portrait'] },
  { icon: 'play_circle', name: 'Documentary Video', category: 'media', keywords: ['video', 'play', 'movie', 'documentary', 'reel'] },
  { icon: 'videocam', name: 'Atelier Livestream', category: 'media', keywords: ['camera', 'live', 'streaming', 'broadcast'] },
  { icon: 'smart_display', name: 'Interactive Display', category: 'media', keywords: ['screen', 'display', 'monitor', 'tv'] },
  { icon: 'photo_camera', name: 'Product Photography', category: 'media', keywords: ['camera', 'shutter', 'snapshot', 'photo'] },
  { icon: 'photo_library', name: 'Craft Photo Library', category: 'media', keywords: ['photos', 'album', 'gallery', 'collection'] },
  { icon: 'slideshow', name: 'Curated Slideshow', category: 'media', keywords: ['slideshow', 'carousel', 'presentation'] },
  { icon: '360', name: '360° Rotational View', category: 'media', keywords: ['360', 'rotate', 'spin', 'interactive', '3d'] },
];

export const IconGalleryModal: React.FC = () => {
  const storeEditor = useEditorStore();
  const isSSR = typeof window === 'undefined';
  const { isIconGalleryModalOpen, iconGalleryTarget, closeIconGalleryModal } =
    isSSR ? useEditorStore.getState() : storeEditor;
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<
    'all' | 'commerce' | 'trust' | 'craft' | 'actions' | 'navigation' | 'contact' | 'user' | 'media'
  >('all');
  const [iconSize, setIconSize] = useState<number>(24);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  const filteredIcons = useMemo(() => {
    let list = ICON_PRESETS;
    if (activeCategory !== 'all') {
      list = list.filter((item) => item.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.icon.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    return list;
  }, [search, activeCategory]);

  const cleanCustomQuery = search.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const isCustomIconCandidate =
    cleanCustomQuery.length >= 2 &&
    !filteredIcons.some((item) => item.icon.toLowerCase() === cleanCustomQuery);

  if (!isIconGalleryModalOpen) return null;

  const handleSelect = (iconName: string) => {
    if (iconGalleryTarget?.callback) {
      try {
        iconGalleryTarget.callback(iconName);
      } catch (err) {
        console.error('Error invoking icon callback', err);
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(iconName).catch(() => {});
    }
    setCopiedToast(iconName);
    setTimeout(() => {
      closeIconGalleryModal();
      setCopiedToast(null);
    }, 450);
  };

  const handleSizeStep = (delta: number) => {
    setIconSize((prev) => Math.max(14, Math.min(64, prev + delta)));
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-3 md:p-4 overflow-y-auto overscroll-contain"
      onClick={closeIconGalleryModal}
    >
      <div
        className="relative w-full max-w-[calc(100vw-1rem)] sm:max-w-2xl md:max-w-3xl h-[min(88vh,calc(100dvh-1rem))] sm:h-[min(88vh,calc(100dvh-2rem))] max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] my-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Google Material Symbols Branding (Fixed Top) */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-4 py-2 sm:py-2.5 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-base sm:text-lg notranslate" translate="no">
                category
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm md:text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5 sm:gap-2 truncate">
                <span className="truncate">Google Material Icons Studio</span>
                {copiedToast && (
                  <span className="text-[10px] sm:text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 sm:px-2 py-0.5 rounded-full animate-pulse flex items-center gap-1 shrink-0">
                    <span className="material-symbols-outlined text-xs notranslate" translate="no">check</span>
                    <span>Applied: {copiedToast}</span>
                  </span>
                )}
              </h2>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate hidden xs:block">
                Official free Google Material Symbols. Adjust live size, search keywords, or type custom icon names.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeIconGalleryModal}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-2"
            aria-label="Close icon gallery"
          >
            <span className="material-symbols-outlined text-base sm:text-lg notranslate" translate="no">close</span>
          </button>
        </div>

        {/* Compact Sticky Controls Section (Search, Size, Categories) */}
        <div className="p-2 sm:p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2 shrink-0">
          {/* Search Bar */}
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2 text-slate-400 text-sm notranslate" translate="no">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 200+ Material Icons (e.g. shopping_bag, verified, shield, palette, local_shipping)..."
              className="w-full pl-9 pr-8 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs"
              >
                <span className="material-symbols-outlined text-sm notranslate" translate="no">cancel</span>
              </button>
            )}
          </div>

          {/* Size Slider & Preset Adjuster Controls */}
          <div className="flex items-center justify-between gap-2 p-1.5 sm:p-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs shrink-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="material-symbols-outlined text-slate-400 text-sm notranslate" translate="no">
                format_size
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">Size:</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 text-[10px]">
                {iconSize}px
              </span>
            </div>

            {/* Stepper Buttons (- and +) and Slider */}
            <div className="flex items-center gap-1.5 flex-1 min-w-[90px] max-w-[170px] sm:max-w-xs">
              <button
                type="button"
                onClick={() => handleSizeStep(-2)}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center text-xs transition cursor-pointer shrink-0"
                title="Decrease Icon Size (-2px)"
              >
                -
              </button>
              <input
                type="range"
                min={14}
                max={64}
                step={2}
                value={iconSize}
                onChange={(e) => setIconSize(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-1.5"
                aria-label="Adjust icon size slider"
              />
              <button
                type="button"
                onClick={() => handleSizeStep(2)}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center text-xs transition cursor-pointer shrink-0"
                title="Increase Icon Size (+2px)"
              >
                +
              </button>
            </div>

            {/* Quick Size Preset Pills (Hidden on ultra-small mobile screens to maintain single-row compactness) */}
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              {[16, 20, 24, 32, 40].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setIconSize(size)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition cursor-pointer ${
                    iconSize === size
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {size}px
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-0.5 text-xs no-scrollbar shrink-0">
            {[
              { id: 'all', label: 'All (200+)', icon: 'apps' },
              { id: 'commerce', label: 'Commerce', icon: 'shopping_bag' },
              { id: 'trust', label: 'Trust & Badges', icon: 'verified' },
              { id: 'craft', label: 'Art & Heritage', icon: 'palette' },
              { id: 'actions', label: 'Actions', icon: 'tune' },
              { id: 'navigation', label: 'Navigation', icon: 'explore' },
              { id: 'contact', label: 'Contact', icon: 'chat' },
              { id: 'user', label: 'User & Auth', icon: 'person' },
              { id: 'media', label: 'Media', icon: 'photo_camera' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id as any)}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer text-[11px] ${
                  activeCategory === cat.id
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-xs notranslate" translate="no">
                  {cat.icon}
                </span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Modal Body (Flex-1, Overflow-Y-Auto) */}
        <div className="flex-1 overflow-y-auto min-h-0 p-2.5 sm:p-3.5 space-y-2.5 sm:space-y-3 overscroll-contain">
          {/* Custom Icon Preview Card (If user searches a specific Material icon name) */}
          {isCustomIconCandidate && (
            <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/30">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div
                  className="flex items-center justify-center p-1.5 sm:p-2 rounded-xl bg-slate-900 border border-emerald-500/40 text-emerald-400 shrink-0"
                  style={{ width: `${Math.max(34, iconSize + 10)}px`, height: `${Math.max(34, iconSize + 10)}px` }}
                >
                  <span
                    className="material-symbols-outlined select-none notranslate"
                    translate="no"
                    style={{ fontSize: `${iconSize}px` }}
                  >
                    {cleanCustomQuery}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-wider text-emerald-500 font-mono">
                    Custom Material Icon
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white font-mono truncate">
                    &quot;{cleanCustomQuery}&quot;
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden xs:block truncate">
                    Rendered live via Google Material Symbols Outlined font
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelect(cleanCustomQuery)}
                className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-sm cursor-pointer shrink-0 ml-2"
              >
                Use &quot;{cleanCustomQuery}&quot;
              </button>
            </div>
          )}

          {/* Icons Grid with Dynamic Icon Size */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5 sm:gap-2 p-1.5 border border-slate-200 dark:border-slate-800/80 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
            {filteredIcons.map((item) => (
              <button
                key={item.icon + item.name}
                type="button"
                onClick={() => handleSelect(item.icon)}
                className="flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-white dark:bg-slate-800/60 hover:bg-emerald-500/10 transition-all group cursor-pointer text-slate-700 dark:text-slate-200 hover:text-emerald-500 dark:hover:text-emerald-400"
                title={`Click to pick '${item.icon}' (${item.name})`}
              >
                <div
                  className="flex items-center justify-center mb-1 group-hover:scale-115 transition-transform"
                  style={{ width: `${Math.max(28, iconSize)}px`, height: `${Math.max(28, iconSize)}px` }}
                >
                  <span
                    className="material-symbols-outlined select-none notranslate"
                    translate="no"
                    style={{ fontSize: `${iconSize}px` }}
                  >
                    {item.icon}
                  </span>
                </div>
                <span className="text-[10px] text-center group-hover:text-emerald-500 dark:group-hover:text-emerald-400 font-semibold line-clamp-1 w-full truncate">
                  {item.name}
                </span>
                <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300 truncate w-full text-center">
                  {item.icon}
                </span>
              </button>
            ))}

            {filteredIcons.length === 0 && !isCustomIconCandidate && (
              <div className="col-span-full py-8 sm:py-10 text-center space-y-2 text-slate-500 text-xs">
                <span className="material-symbols-outlined text-3xl notranslate" translate="no">search_off</span>
                <p>No matching preset icons found for &quot;{search}&quot;.</p>
                <p className="text-[10px] text-slate-400">
                  You can type any valid Google Material Symbol name to use it directly!
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer (Fixed Bottom) */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 border-t border-slate-200 dark:border-slate-800 text-xs shrink-0 bg-white dark:bg-[#0F172A]">
          <span className="text-slate-500 dark:text-slate-400 text-[10px] sm:text-[11px] flex items-center gap-1">
            <span className="material-symbols-outlined text-xs text-emerald-500 notranslate" translate="no">check_circle</span>
            <span className="truncate">Click any icon to assign it and copy to clipboard</span>
          </span>
          <button
            type="button"
            onClick={closeIconGalleryModal}
            className="px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition font-semibold cursor-pointer border border-slate-200 dark:border-slate-700 text-xs shrink-0 ml-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
